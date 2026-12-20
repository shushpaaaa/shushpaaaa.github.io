/* ============================================================================
 * MatrixLab Admin & Test Portal — Shared Supabase REST Client & Math UI Helpers
 * Zero external CDN dependencies (works cleanly in Mainland China without VPN)
 * ============================================================================ */
(() => {
  "use strict";

  const E = window.MatrixEngine;
  const { Frac } = E;
  const SESSION_KEY = "matrixlab-admin-session-v1";
  const LOCAL_CFG_KEY = "matrixlab-supabase-cfg-v1";

  // --------------------------------------------------------------------------
  // Supabase Configuration & Native Fetch Client
  // --------------------------------------------------------------------------
  function getSupabaseConfig() {
    const fileCfg = window.MATRIX_ADMIN_CONFIG || {};
    let localCfg = {};
    try {
      const raw = localStorage.getItem(LOCAL_CFG_KEY);
      if (raw) localCfg = JSON.parse(raw) || {};
    } catch (_) {}
    const url = String(fileCfg.supabaseUrl || localCfg.supabaseUrl || "").trim().replace(/\/+$/, "");
    const anonKey = String(fileCfg.supabaseAnonKey || localCfg.supabaseAnonKey || "").trim();
    const fromFile = Boolean(fileCfg.supabaseUrl && fileCfg.supabaseAnonKey);
    return { url, anonKey, configured: Boolean(url && anonKey), fromFile };
  }

  function saveLocalSupabaseConfig(url, anonKey) {
    try {
      localStorage.setItem(LOCAL_CFG_KEY, JSON.stringify({
        supabaseUrl: String(url || "").trim().replace(/\/+$/, ""),
        supabaseAnonKey: String(anonKey || "").trim(),
      }));
    } catch (_) {}
  }

  function loadSession() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function saveSession(sess) {
    try {
      if (!sess) localStorage.removeItem(SESSION_KEY);
      else localStorage.setItem(SESSION_KEY, JSON.stringify(sess));
    } catch (_) {}
  }

  async function authSignIn(email, password) {
    const cfg = getSupabaseConfig();
    if (!cfg.configured) throw new Error("Supabase URL and anon key are not configured yet.");
    const res = await fetch(`${cfg.url}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: {
        apikey: cfg.anonKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ email: String(email).trim(), password }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error_description || data.msg || data.message || "Invalid email or password.");
    }
    const session = {
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      expires_at: Date.now() + ((data.expires_in || 3600) - 60) * 1000,
      user: data.user,
    };
    saveSession(session);
    return session;
  }

  async function authRefresh(session) {
    const cfg = getSupabaseConfig();
    if (!cfg.configured || !session || !session.refresh_token) return null;
    const res = await fetch(`${cfg.url}/auth/v1/token?grant_type=refresh_token`, {
      method: "POST",
      headers: {
        apikey: cfg.anonKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ refresh_token: session.refresh_token }),
    });
    if (!res.ok) {
      saveSession(null);
      return null;
    }
    const data = await res.json().catch(() => ({}));
    const next = {
      access_token: data.access_token,
      refresh_token: data.refresh_token || session.refresh_token,
      expires_at: Date.now() + ((data.expires_in || 3600) - 60) * 1000,
      user: data.user || session.user,
    };
    saveSession(next);
    return next;
  }

  async function ensureValidSession() {
    const sess = loadSession();
    if (!sess || !sess.access_token) return null;
    if (sess.expires_at && Date.now() > sess.expires_at) {
      return await authRefresh(sess);
    }
    return sess;
  }

  async function authSignOut() {
    const cfg = getSupabaseConfig();
    const sess = loadSession();
    saveSession(null);
    if (cfg.configured && sess && sess.access_token) {
      try {
        await fetch(`${cfg.url}/auth/v1/logout`, {
          method: "POST",
          headers: {
            apikey: cfg.anonKey,
            Authorization: `Bearer ${sess.access_token}`,
          },
        });
      } catch (_) {}
    }
  }

  async function sbRest(path, opts = {}) {
    const cfg = getSupabaseConfig();
    if (!cfg.configured) throw new Error("Supabase is not configured.");
    const { method = "GET", body = null, auth = false, prefer = null } = opts;
    const headers = {
      apikey: cfg.anonKey,
    };
    if (auth) {
      const sess = await ensureValidSession();
      if (!sess) throw new Error("Session expired. Please sign in again.");
      headers["Authorization"] = `Bearer ${sess.access_token}`;
    } else if (cfg.anonKey.startsWith("eyJ")) {
      // Legacy JWT anon keys require Bearer header; new sb_publishable_* keys use apikey only
      headers["Authorization"] = `Bearer ${cfg.anonKey}`;
    }
    if (body !== null) headers["Content-Type"] = "application/json";
    if (prefer) headers["Prefer"] = prefer;

    const res = await fetch(`${cfg.url}/rest/v1/${path}`, {
      method,
      headers,
      body: body !== null ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    let parsed = null;
    try { parsed = text ? JSON.parse(text) : null; } catch (_) { parsed = text; }

    if (!res.ok) {
      if (res.status === 401 && auth) {
        const refreshed = await authRefresh(loadSession());
        if (refreshed) return sbRest(path, opts);
        saveSession(null);
      }
      const msg = (parsed && (parsed.message || parsed.hint || parsed.details || parsed.error)) || `Request failed (${res.status})`;
      const err = new Error(msg);
      err.status = res.status;
      err.code = parsed && parsed.code;
      throw err;
    }
    return parsed;
  }

  // --------------------------------------------------------------------------
  // Exact BigInt Frac Serialization + Public/Private Question Splitting
  // --------------------------------------------------------------------------
  function serializeVal(val) {
    if (val instanceof Frac) return { __frac: val.toStr() };
    if (typeof val === "bigint") return val.toString();
    if (Array.isArray(val)) return val.map(serializeVal);
    if (val && typeof val === "object") {
      const out = {};
      for (const [k, v] of Object.entries(val)) out[k] = serializeVal(v);
      return out;
    }
    return val;
  }

  function hydrateVal(val) {
    if (Array.isArray(val)) return val.map(hydrateVal);
    if (val && typeof val === "object") {
      if (typeof val.__frac === "string") return Frac.parse(val.__frac);
      const out = {};
      for (const [k, v] of Object.entries(val)) out[k] = hydrateVal(v);
      return out;
    }
    return val;
  }

  function encodeUtf8Base64(str) {
    if (typeof TextEncoder !== "undefined" && typeof btoa === "function") {
      const bytes = new TextEncoder().encode(str);
      let bin = "";
      for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
      return btoa(bin);
    }
    return Buffer.from(str, "utf8").toString("base64");
  }

  function decodeUtf8Base64(b64) {
    if (typeof TextDecoder !== "undefined" && typeof atob === "function") {
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return new TextDecoder().decode(bytes);
    }
    return Buffer.from(b64, "base64").toString("utf8");
  }

  // Strip expected solutions & derivations so students NEVER receive answer keys in Network tab.
  // When opts.includeVerifier is true (admin enabled per-question attempts / "done until right"),
  // attach an encoded verifier so the portal can check attempts live and reveal the exact answer only once exhausted.
  function stripQuestionForStudent(q, opts = {}) {
    const pub = {
      id: q.id,
      genId: q.genId,
      topic: q.topic,
      section: q.section,
      difficulty: q.difficulty,
      title: q.title,
      prompt: q.prompt,
      ruleBadge: q.ruleBadge || null,
      given: serializeVal(q.given || []),
      answerType: q.answerType,
      answerLabel: q.answerLabel || null,
      answerLabels: q.answerLabels || null,
      ...(q.orthoTargets ? { hasOrthoTargets: true } : {}),
    };
    if (q.answerType === "choice") {
      pub.choices = Array.isArray(q.choices)
        ? q.choices.map(c => (typeof c === "string" ? { id: c, label: c } : { id: c.id, label: c.label }))
        : [
            { id: "yes", label: "Yes, it is a subspace" },
            { id: "no", label: "No, not a subspace" },
          ];
    } else if (q.answerType === "vector") {
      pub.answerLen = q.expected.length;
    } else if (q.answerType === "matrix") {
      pub.answerRows = q.expected.length;
      pub.answerCols = q.expected[0].length;
    } else if (q.answerType === "multi_matrix") {
      pub.matrixShapes = q.expectedMatrices.map(sp => ({
        label: sp.label,
        rows: sp.data.length,
        cols: sp.data[0].length,
        ...(sp.isScalar ? { isScalar: true } : {}),
      }));
    }
    if (opts && opts.includeVerifier) {
      const payload = {
        expected: q.expected !== undefined ? serializeVal(q.expected) : undefined,
        expectedText: q.expectedText || undefined,
        expectedMatrices: q.expectedMatrices ? serializeVal(q.expectedMatrices) : undefined,
        A_num: q.A_num ? serializeVal(q.A_num) : undefined,
        b_num: q.b_num ? serializeVal(q.b_num) : undefined,
        unorderedPair: q.unorderedPair ? true : undefined,
        unorderedSet: q.unorderedSet ? true : undefined,
        targetLambda: q.targetLambda ? serializeVal(q.targetLambda) : undefined,
        eigenVals: q.eigenVals ? serializeVal(q.eigenVals) : undefined,
        orthoTargets: q.orthoTargets ? serializeVal(q.orthoTargets) : undefined,
        explanation: q.explanation || "",
      };
      pub._verify = encodeUtf8Base64(JSON.stringify(payload));
    }
    return pub;
  }

  function unpackVerifier(q) {
    if (!q) return q;
    if (q.expected !== undefined || (Array.isArray(q.expectedMatrices) && q.expectedMatrices.length)) {
      return q;
    }
    if (typeof q._verify === "string" && q._verify) {
      try {
        const parsed = hydrateVal(JSON.parse(decodeUtf8Base64(q._verify)));
        return {
          ...q,
          ...(parsed.expected !== undefined ? { expected: parsed.expected } : {}),
          ...(parsed.expectedText ? { expectedText: parsed.expectedText } : {}),
          ...(parsed.expectedMatrices !== undefined ? { expectedMatrices: parsed.expectedMatrices } : {}),
          ...(parsed.A_num !== undefined ? { A_num: parsed.A_num } : {}),
          ...(parsed.b_num !== undefined ? { b_num: parsed.b_num } : {}),
          ...(parsed.unorderedPair ? { unorderedPair: true } : {}),
          ...(parsed.unorderedSet ? { unorderedSet: true } : {}),
          ...(parsed.targetLambda !== undefined ? { targetLambda: parsed.targetLambda } : {}),
          ...(parsed.eigenVals !== undefined ? { eigenVals: parsed.eigenVals } : {}),
          ...(parsed.orthoTargets !== undefined ? { orthoTargets: parsed.orthoTargets } : {}),
          ...(parsed.explanation ? { explanation: parsed.explanation } : {}),
        };
      } catch (_) {}
    }
    return q;
  }

  function emptyAnswerFor(q) {
    if (q.answerType === "choice" || q.answerType === "b_equation") return [[""]];
    if (q.answerType === "scalar") return [[""]];
    if (q.answerType === "pair") return [["", ""]];
    if (q.answerType === "vector") {
      const len = q.answerLen || (q.expected ? q.expected.length : 3);
      return [Array(len).fill("")];
    }
    if (q.answerType === "multi_matrix") {
      const shapes = q.matrixShapes || (q.expectedMatrices || []).map(sp => ({ rows: sp.data.length, cols: sp.data[0].length }));
      return shapes.map(sp => Array.from({ length: sp.rows }, () => Array(sp.cols).fill("")));
    }
    const m = q.answerRows || (q.expected ? q.expected.length : 2);
    const n = q.answerCols || (q.expected ? q.expected[0].length : 2);
    return Array.from({ length: m }, () => Array(n).fill(""));
  }

  function hasAnyInput(raw) {
    if (!Array.isArray(raw)) return String(raw || "").trim() !== "";
    return raw.some(item => hasAnyInput(item));
  }

  // --------------------------------------------------------------------------
  // Math HTML Formatting & Bracketed Matrix Rendering (Identical to MatrixLab)
  // --------------------------------------------------------------------------
  function escapeHtml(s) {
    return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function formatMathHtml(s) {
    let out = escapeHtml(s);
    out = out.replace(/_\{([^{}]+)\}/g, "<sub>$1</sub>");
    out = out.replace(/\^\{([^{}]+)\}/g, "<sup>$1</sup>");
    out = out.replace(/\^\(([^()]+)\)/g, "<sup>$1</sup>");
    out = out.replace(/([A-Za-z0-9)ℝᵀ⁻¹λΛαβγμ])\^(-?\d+|[A-Za-z]+)/g, "$1<sup>$2</sup>");
    out = out.replace(/(?<![A-Za-z_λ])([A-Za-zλ])_(\d+(?:,\d+)?|[ijkmnprsf])(?![A-Za-z0-9_])/g, "$1<sub>$2</sub>");
    return out;
  }

  function plainMathLabel(s) {
    return String(s ?? "").replace(/_\{([^{}]+)\}/g, " $1").replace(/\^\{([^{}]+)\}/g, "^$1");
  }

  function fmt(f, decimal = false) {
    if (f instanceof Frac) return f.toStr(decimal);
    if (f && typeof f === "object" && typeof f.__frac === "string") return Frac.parse(f.__frac).toStr(decimal);
    return String(f ?? "");
  }

  function renderMatrix(M, opts = {}) {
    if (!Array.isArray(M) || !M.length) return "";
    const m = M.length, n = M[0].length;
    const { label = "", decimal = false } = opts;
    const cells = [];
    for (let i = 0; i < m; i++) {
      for (let j = 0; j < n; j++) {
        const rawCell = M[i][j];
        const cls = ["mat-cell"];
        if (typeof rawCell === "string") {
          const trimmed = rawCell.trim();
          const isZeroVal = /^-?0(?:\.0+)?$/.test(trimmed);
          const isSym = /[a-hj-zA-Z]/.test(trimmed);
          if (isSym) cls.push("sym-var");
          else if (isZeroVal) cls.push("zero");
          cells.push(`<span class="${cls.join(" ")}">${escapeHtml(rawCell)}</span>`);
        } else {
          const val = rawCell instanceof Frac ? rawCell : Frac.parse(rawCell && rawCell.__frac ? rawCell.__frac : rawCell);
          if (val.isZero()) cls.push("zero");
          cells.push(`<span class="${cls.join(" ")}">${escapeHtml(val.toStr(decimal))}</span>`);
        }
      }
    }
    const lblHtml = label ? `<span class="mat-label">${formatMathHtml(label)} =</span>` : "";
    return `<div class="mat-wrap">${lblHtml}<div class="mat-frame" style="grid-template-columns: repeat(${n}, auto);">${cells.join("")}</div></div>`;
  }

  function renderVector(v, label = "", decimal = false) {
    if (!Array.isArray(v)) return "";
    return renderMatrix(v.map(x => [x]), { label, decimal });
  }

  function renderGiven(given, decimal = false) {
    if (!given || !given.length) return "";
    return `<div class="eq-flow">${given.map(g =>
      g.type === "vector" ? renderVector(g.data, g.label, decimal) : renderMatrix(g.data, { label: g.label, decimal })
    ).join("")}</div>`;
  }

  function rawChunkToLatex(chunk) {
    if (!chunk) return "";
    let s = String(chunk)
      .replace(/[−–—]/g, "-")
      .replace(/₁/g, "1").replace(/₂/g, "2").replace(/₃/g, "3")
      .replace(/[×·]/g, "*")
      .replace(/([#$%&{}^~\\])/g, "")
      .replace(/[bB]_([123])/g, "b_$1")
      .replace(/[bB]([123])/g, "b_$1")
      .replace(/_(?![123])/g, "\\_")
      .replace(/\*/g, "\\cdot ");
    s = s.replace(/(^|[^0-9_])(\d+)\/(\d+)(?![0-9])/g, "$1\\tfrac{$2}{$3}");
    return s;
  }

  function renderLatexSnippet(chunk) {
    if (!chunk) return "";
    const tex = rawChunkToLatex(chunk);
    if (typeof window !== "undefined" && window.katex) {
      try {
        return window.katex.renderToString(tex, { throwOnError: false, displayMode: false });
      } catch (_) {}
    }
    return escapeHtml(chunk)
      .replace(/[bB]_?([123])/g, "<i>b</i><sub>$1</sub>")
      .replace(/-/g, "−")
      .replace(/\*/g, "·");
  }

  function renderDesmosBeqHtml(raw, selStart = null, selEnd = null) {
    const val = String(raw || "");
    if (!val) {
      const ph = renderLatexSnippet("b3 = 2b1 + b2");
      return `<span class="beq-caret"></span><span class="beq-placeholder">${ph}</span>`;
    }
    const len = val.length;
    const s = typeof selStart === "number" ? Math.max(0, Math.min(len, selStart)) : len;
    const e = typeof selEnd === "number" ? Math.max(s, Math.min(len, selEnd)) : s;
    if (s !== e) {
      return renderLatexSnippet(val.slice(0, s))
        + `<span class="beq-sel">${renderLatexSnippet(val.slice(s, e))}</span>`
        + renderLatexSnippet(val.slice(e));
    }
    return renderLatexSnippet(val.slice(0, s))
      + `<span class="beq-caret"></span>`
      + renderLatexSnippet(val.slice(s));
  }

  function syncDesmosBeqDOM(el, clearGrade = false) {
    if (!el || !el.dataset || !el.dataset.beqLayer) return;
    const layer = document.getElementById(el.dataset.beqLayer);
    if (!layer) return;
    layer.innerHTML = renderDesmosBeqHtml(el.value, el.selectionStart, el.selectionEnd);
    if (clearGrade) {
      const wrap = el.closest(".beq-desmos");
      if (wrap) wrap.classList.remove("correct", "wrong");
    }
  }

  let beqLayerSeq = 0;

  function renderRawMatrix(rawGrid, opts = {}) {
    const { label = "", cellStates = null, showDiff = false } = opts;
    const m = rawGrid.length, n = (rawGrid[0] || []).length;
    const cells = [];
    for (let i = 0; i < m; i++) {
      for (let j = 0; j < n; j++) {
        const raw = rawGrid[i] && rawGrid[i][j] !== undefined ? String(rawGrid[i][j]).trim() : "";
        const txt = raw === "" ? "—" : raw;
        const cls = ["mat-cell"];
        if (raw === "" || raw === "0") cls.push("zero");
        if (showDiff && cellStates && cellStates[i] && cellStates[i][j] === false) cls.push("cell-wrong");
        else if (showDiff && cellStates && cellStates[i] && cellStates[i][j] === true) cls.push("cell-right");
        cells.push(`<span class="${cls.join(" ")}">${escapeHtml(txt)}</span>`);
      }
    }
    const lblHtml = label ? `<span class="mat-label">${formatMathHtml(label)} =</span>` : "";
    return `<div class="mat-wrap">${lblHtml}<div class="mat-frame" style="grid-template-columns: repeat(${n}, auto);">${cells.join("")}</div></div>`;
  }

  function renderUserSolution(q, raw, grade) {
    if (!hasAnyInput(raw)) {
      return `<div class="mono-block" style="color:var(--text-muted);">No answer entered</div>`;
    }
    const ok = Boolean(grade && grade.correct);
    const showDiff = Boolean(grade && !grade.correct && grade.cellStates);
    if (q.answerType === "choice") {
      const mChoice = (q.choices || []).find(c => (typeof c === "string" ? c : c.id) === raw[0][0]);
      const lbl = mChoice ? (typeof mChoice === "string" ? mChoice : mChoice.label) : String(raw[0][0] || "—");
      return `<span class="status-pill ${ok ? "pos" : "neg"}">${formatMathHtml(lbl)}</span>`;
    }
    if (q.answerType === "b_equation") {
      const txt = (raw && raw[0] && raw[0][0]) ? String(raw[0][0]).trim() : "—";
      const rendered = txt === "—" ? "—" : renderLatexSnippet(txt);
      return `<div class="mono-block ${ok ? "is-pos-text" : (grade ? "is-neg-text" : "")}" style="font-size:15px;">${rendered}</div>`;
    }
    if (q.answerType === "scalar") {
      const val = (raw && raw[0] && raw[0][0]) ? String(raw[0][0]).trim() : "—";
      return `<div class="mono-block">${formatMathHtml(q.answerLabel || "Answer")} = ${escapeHtml(val)}</div>`;
    }
    if (q.answerType === "pair") {
      const v0 = (raw && raw[0] && raw[0][0]) ? String(raw[0][0]).trim() : "—";
      const v1 = (raw && raw[0] && raw[0][1]) ? String(raw[0][1]).trim() : "—";
      const labels = q.answerLabels || ["a", "b"];
      return `<div class="mono-block">${formatMathHtml(labels[0])} = ${escapeHtml(v0)}  ·  ${formatMathHtml(labels[1])} = ${escapeHtml(v1)}</div>`;
    }
    if (q.answerType === "vector") {
      const vec = (raw && raw[0]) || [];
      const colGrid = vec.map(v => [v]);
      const colStates = showDiff && grade.cellStates[0] ? grade.cellStates[0].map(st => [st]) : null;
      return renderRawMatrix(colGrid, { label: q.answerLabel || "x", cellStates: colStates, showDiff });
    }
    if (q.answerType === "multi_matrix") {
      const shapes = q.expectedMatrices || q.matrixShapes || [];
      return shapes.map((sp, k) => {
        const rows = sp.data ? sp.data.length : sp.rows;
        const cols = sp.data ? sp.data[0].length : sp.cols;
        const mat = (raw && raw[k]) || Array.from({ length: rows }, () => Array(cols).fill(""));
        const mStates = showDiff && grade.cellStates[k] ? grade.cellStates[k] : null;
        if (sp.isScalar && rows === 1 && cols === 1) {
          const val = (mat[0] && mat[0][0] !== undefined && String(mat[0][0]).trim() !== "") ? String(mat[0][0]).trim() : "—";
          const badCls = (showDiff && mStates && mStates[0] && mStates[0][0] === false) ? " is-neg-text" : "";
          return `<div class="mono-block${badCls}">${formatMathHtml(sp.label)} = ${escapeHtml(val)}</div>`;
        }
        return renderRawMatrix(mat, { label: sp.label, cellStates: mStates, showDiff });
      }).join("");
    }
    return renderRawMatrix(raw, { label: q.answerLabel || "Answer", cellStates: showDiff ? grade.cellStates : null, showDiff });
  }

  function renderExpectedSolution(q, decimal = false) {
    if (q.answerType === "choice") {
      const m = (q.choices || []).find(c => (typeof c === "string" ? c : c.id) === q.expected);
      const lbl = m ? (typeof m === "string" ? m : m.label) : String(q.expected ?? "");
      return `<div class="mono-block">${formatMathHtml(lbl)}</div>`;
    }
    if (q.answerType === "b_equation") {
      const txt = q.expectedText || (E.formatBExprFrac && q.expected ? E.formatBExprFrac(q.expected) : String(q.expected ?? ""));
      return `<div class="mono-block" style="font-size:15px;">${renderLatexSnippet(txt)}</div>`;
    }
    if (q.answerType === "scalar") {
      return `<div class="mono-block">${formatMathHtml(q.answerLabel || "Answer")} = ${escapeHtml(fmt(q.expected, decimal))}</div>`;
    }
    if (q.answerType === "pair") {
      return `<div class="mono-block">${formatMathHtml(q.answerLabels[0])} = ${escapeHtml(fmt(q.expected[0], decimal))}  ·  ${formatMathHtml(q.answerLabels[1])} = ${escapeHtml(fmt(q.expected[1], decimal))}</div>`;
    }
    if (q.answerType === "vector") {
      return renderVector(q.expected, q.answerLabel || "x", decimal);
    }
    if (q.answerType === "multi_matrix") {
      return (q.expectedMatrices || []).map(sp =>
        sp.isScalar
          ? `<div class="mono-block">${formatMathHtml(sp.label)} = ${escapeHtml(fmt(sp.data[0][0], decimal))}</div>`
          : renderMatrix(sp.data, { label: sp.label, decimal })
      ).join("");
    }
    return renderMatrix(q.expected, { label: q.answerLabel || "Answer", decimal });
  }

  function renderAnswerInputs(q, raw, readonly = false, grade = null) {
    const ro = readonly ? "readonly" : "";
    if (q.answerType === "choice") {
      const picked = (raw && raw[0] && raw[0][0]) || "";
      const choices = Array.isArray(q.choices) && q.choices.length
        ? q.choices
        : [
            { id: "yes", label: "Yes, it is a subspace" },
            { id: "no", label: "No, not a subspace" },
          ];
      const dis = readonly ? "disabled" : "";
      const btns = choices.map(c => {
        const cid = typeof c === "string" ? c : c.id;
        const clbl = typeof c === "string" ? c : c.label;
        const isSel = picked === cid;
        const cls = ["choice-btn"];
        if (grade) {
          if (isSel) cls.push(grade.correct ? "correct" : "wrong");
          else if (readonly && q.expected !== undefined && cid === q.expected) cls.push("correct");
        } else if (isSel) {
          cls.push("selected");
        }
        return `<button type="button" class="${cls.join(" ")}" data-test-choice="${escapeHtml(cid)}" ${dis}><span class="choice-radio" aria-hidden="true"></span><span>${formatMathHtml(clbl)}</span></button>`;
      }).join("");
      const gridCls = choices.length === 3 ? "choice-grid cols-3" : (choices.length === 4 ? "choice-grid cols-2-wide" : "choice-grid");
      return `<div class="${gridCls}" role="radiogroup" aria-label="Answer choice">${btns}</div>`;
    }
    if (q.answerType === "multi_matrix") {
      const shapes = q.matrixShapes || (q.expectedMatrices || []).map(sp => ({ label: sp.label, rows: sp.data.length, cols: sp.data[0].length, isScalar: Boolean(sp.isScalar) }));
      const blocks = shapes.map((sp, k) => {
        if (sp.isScalar && sp.rows === 1 && sp.cols === 1) {
          const val = (raw && raw[k] && raw[k][0] && raw[k][0][0]) || "";
          const cls = grade && grade.cellStates ? (grade.cellStates[k][0][0] ? "mat-cell-input correct" : "mat-cell-input wrong") : "mat-cell-input";
          return `<div class="mat-wrap"><span class="mat-label">${formatMathHtml(sp.label)} =</span><input type="text" class="${cls}" style="width:68px;" data-test-mcell="${k}:0:0" value="${escapeHtml(val)}" aria-label="${escapeHtml(plainMathLabel(sp.label))}" ${ro}></div>`;
        }
        const cells = [];
        for (let i = 0; i < sp.rows; i++) {
          for (let j = 0; j < sp.cols; j++) {
            const val = (raw && raw[k] && raw[k][i] && raw[k][i][j]) || "";
            const cls = grade && grade.cellStates ? (grade.cellStates[k][i][j] ? "mat-cell-input correct" : "mat-cell-input wrong") : "mat-cell-input";
            cells.push(`<input type="text" class="${cls}" style="width:48px;" data-test-mcell="${k}:${i}:${j}" value="${escapeHtml(val)}" aria-label="${escapeHtml(plainMathLabel(sp.label))} row ${i + 1} col ${j + 1}" ${ro}>`);
          }
        }
        return `<div class="mat-wrap"><span class="mat-label">${formatMathHtml(sp.label)} =</span><div class="mat-frame" style="grid-template-columns: repeat(${sp.cols}, 48px);">${cells.join("")}</div></div>`;
      });
      return `<div class="eq-flow" style="gap:20px;">${blocks.join("")}</div>`;
    }
    if (q.answerType === "b_equation") {
      const val = (raw && raw[0] && raw[0][0]) || "";
      const layerId = `test-beq-layer-${++beqLayerSeq}`;
      const wrapCls = ["beq-desmos", grade ? (grade.correct ? "correct" : "wrong") : "", readonly ? "is-readonly" : ""].filter(Boolean).join(" ");
      return `
        <div>
          <div class="${wrapCls}">
            <div class="beq-katex-layer" id="${layerId}">${renderDesmosBeqHtml(val)}</div>
            <input type="text" class="beq-native-input" data-test-cell="0:0" data-beq-input="1" data-beq-layer="${layerId}" value="${escapeHtml(val)}" autocomplete="off" spellcheck="false" aria-label="Solvability condition equation in b1, b2, b3" ${ro}>
          </div>
          <div class="beq-hint-line">Any equivalent form works (order, sides of =, sign flips, multiples)</div>
        </div>
      `;
    }
    if (q.answerType === "scalar") {
      const val = (raw && raw[0] && raw[0][0]) || "";
      const cls = grade && grade.cellStates ? (grade.cellStates[0][0] ? "mat-cell-input correct" : "mat-cell-input wrong") : "mat-cell-input";
      return `
        <div class="mat-wrap">
          <span class="mat-label">${formatMathHtml(q.answerLabel || "Answer")} =</span>
          <input type="text" class="${cls}" style="width:112px;" data-test-cell="0:0" value="${escapeHtml(val)}" placeholder="e.g. 3/2" ${ro}>
        </div>
      `;
    }
    if (q.answerType === "pair") {
      const arr = (raw && raw[0]) || ["", ""];
      return `
        <div class="eq-flow">
          ${[0, 1].map(idx => {
            const cls = grade && grade.cellStates ? (grade.cellStates[0][idx] ? "mat-cell-input correct" : "mat-cell-input wrong") : "mat-cell-input";
            return `
              <div class="mat-wrap">
                <span class="mat-label">${formatMathHtml(q.answerLabels[idx])} =</span>
                <input type="text" class="${cls}" style="width:76px;" data-test-cell="0:${idx}" value="${escapeHtml(arr[idx] || "")}" ${ro}>
              </div>
            `;
          }).join("")}
        </div>
      `;
    }
    if (q.answerType === "vector") {
      const len = q.answerLen || (q.expected ? q.expected.length : 3);
      const arr = (raw && raw[0]) || Array(len).fill("");
      const cells = [];
      for (let i = 0; i < len; i++) {
        const cls = grade && grade.cellStates ? (grade.cellStates[0][i] ? "mat-cell-input correct" : "mat-cell-input wrong") : "mat-cell-input";
        cells.push(`<input type="text" class="${cls}" data-test-cell="0:${i}" value="${escapeHtml(arr[i] || "")}" aria-label="Entry ${i + 1}" ${ro}>`);
      }
      return `
        <div class="mat-wrap">
          <span class="mat-label">${formatMathHtml(q.answerLabel || "x")} =</span>
          <div class="mat-frame" style="grid-template-columns: 60px;">${cells.join("")}</div>
        </div>
      `;
    }
    const m = q.answerRows || (q.expected ? q.expected.length : 2);
    const n = q.answerCols || (q.expected ? q.expected[0].length : 2);
    const cells = [];
    for (let i = 0; i < m; i++) {
      for (let j = 0; j < n; j++) {
        const val = (raw && raw[i] && raw[i][j]) || "";
        const cls = grade && grade.cellStates ? (grade.cellStates[i][j] ? "mat-cell-input correct" : "mat-cell-input wrong") : "mat-cell-input";
        cells.push(`<input type="text" class="${cls}" data-test-cell="${i}:${j}" value="${escapeHtml(val)}" aria-label="Row ${i + 1} col ${j + 1}" ${ro}>`);
      }
    }
    return `
      <div class="mat-wrap">
        <span class="mat-label">${formatMathHtml(q.answerLabel || "Answer")} =</span>
        <div class="mat-frame" style="grid-template-columns: repeat(${n}, 60px);">${cells.join("")}</div>
      </div>
    `;
  }

  function formatUserAnswerText(q, raw) {
    if (!hasAnyInput(raw)) return "No answer entered";
    if (q.answerType === "choice") {
      const val = String((raw && raw[0] && raw[0][0]) || "");
      const m = (q.choices || []).find(c => (typeof c === "string" ? c : c.id) === val);
      return m ? (typeof m === "string" ? m : m.label) : val;
    }
    if (q.answerType === "b_equation") {
      return String((raw && raw[0] && raw[0][0]) || "—");
    }
    if (q.answerType === "scalar") return String(raw[0][0] || "—");
    if (q.answerType === "pair") {
      const labels = q.answerLabels || ["a", "b"];
      return `${labels[0]} = ${raw[0][0] || "—"}, ${labels[1]} = ${raw[0][1] || "—"}`;
    }
    if (q.answerType === "vector") return `[ ${(raw[0] || []).map(v => v || "—").join(", ")} ]ᵀ`;
    if (q.answerType === "multi_matrix") {
      const shapes = q.expectedMatrices || q.matrixShapes || [];
      return shapes.map((sp, k) =>
        sp.isScalar
          ? `${sp.label} = ${(raw[k] && raw[k][0] && raw[k][0][0]) || "—"}`
          : `${sp.label} =\n` + ((raw[k] || []).map(r => `  [ ${r.map(v => v || "—").join("  ")} ]`).join("\n"))
      ).join("\n");
    }
    return (raw || []).map(r => `[ ${r.map(v => v || "—").join("  ")} ]`).join("\n");
  }

  function answerPromptLabel(q) {
    if (!q) return "Your answer (exact integer or fraction such as -3/2)";
    if (q.answerType === "b_equation") return "Write the solvability condition on (b₁, b₂, b₃)";
    if (q.answerType === "choice") {
      if (q.topic === "eigen") return "Select the exact answer (eigenvalues, eigenvectors & theorems)";
      if (q.genId === "col_space_q") return "Select the exact answer about C(A)";
      if (q.genId === "axb_cases") return "Select the exact number of solutions for Ax = b";
      if (q.genId === "indep_basis_q") return "Select the exact verdict on independence, span, or basis";
      if (q.genId === "sub_check") return "Select your verdict (test zero, scaling, and addition)";
      return "Select the exact answer";
    }
    if (q.genId === "complete_basis") return "Enter ANY vector v₃ with det([v₁, v₂, v₃]) ≠ 0";
    if (q.genId === "basis_3spaces") return "Enter any valid basis for each space (exact integers or fractions)";
    if (q.orthoTargets || q.hasOrthoTargets) return "Enter ANY non-zero vector w perpendicular to both u and v";
    if (q.topic === "eigen") return "Your answer (exact integer, decimal, or fraction such as 1/2 or 0.5)";
    return "Your answer (exact integer or fraction such as -3/2)";
  }

  function formatDuration(sec) {
    const s = Math.max(0, Math.floor(Number(sec) || 0));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
  }

  function slugify(str) {
    return String(str || "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48);
  }

  function randomSlug() {
    const chars = "abcdefghjkmnpqrstuvwxyz23456789";
    let out = "quiz-";
    for (let i = 0; i < 6; i++) out += chars[Math.floor(Math.random() * chars.length)];
    return out;
  }

  function buildShareUrl(slug) {
    const origin = window.location.origin === "null" ? "https://olzhas.app" : window.location.origin;
    const base = window.location.pathname.includes("/matrix/")
      ? window.location.pathname.split("/matrix/")[0] + "/matrix/test/"
      : "/matrix/test/";
    return `${origin}${base}?s=${encodeURIComponent(slug)}`;
  }

  function toggleThemeSeamless() {
    const cur = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
    const next = cur === "dark" ? "light" : "dark";
    const apply = () => {
      document.documentElement.setAttribute("data-theme", next);
      try { localStorage.setItem("matrixlab-theme", next); } catch (_) {}
    };
    const reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (typeof document.startViewTransition === "function" && !reduceMotion) {
      document.startViewTransition(apply);
    } else {
      apply();
    }
  }

  if (typeof document !== "undefined") {
    const syncActiveBeq = () => {
      const ae = document.activeElement;
      if (ae && ae.dataset && ae.dataset.beqLayer) syncDesmosBeqDOM(ae, false);
    };
    document.addEventListener("selectionchange", syncActiveBeq);
    document.addEventListener("keyup", e => {
      if (e.target && e.target.dataset && e.target.dataset.beqLayer) syncDesmosBeqDOM(e.target, false);
    });
    document.addEventListener("focusin", e => {
      if (e.target && e.target.dataset && e.target.dataset.beqLayer) syncDesmosBeqDOM(e.target, false);
    });
  }

  window.MatrixAdminShared = {
    getSupabaseConfig,
    saveLocalSupabaseConfig,
    loadSession,
    saveSession,
    ensureValidSession,
    authSignIn,
    authSignOut,
    sbRest,
    serializeVal,
    hydrateVal,
    stripQuestionForStudent,
    unpackVerifier,
    emptyAnswerFor,
    hasAnyInput,
    escapeHtml,
    formatMathHtml,
    plainMathLabel,
    fmt,
    renderMatrix,
    renderVector,
    renderGiven,
    renderRawMatrix,
    renderUserSolution,
    renderExpectedSolution,
    renderAnswerInputs,
    renderDesmosBeqHtml,
    syncDesmosBeqDOM,
    formatUserAnswerText,
    answerPromptLabel,
    formatDuration,
    slugify,
    randomSlug,
    buildShareUrl,
    toggleThemeSeamless,
  };
})();
