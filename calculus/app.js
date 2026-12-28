/* CalculusLab — Interactive UI Controller, HiDPI Canvases, Drills, Exam Mode & Docs */
(function () {
  "use strict";

  const E = window.CalculusEngine;
  const D = window.CalculusDocs;
  if (!E || !D) return;

  const LS_THEME = "calculuslab-theme";
  const LS_SAVED = "calculuslab-saved-v1";
  const LS_EXAM_HIST = "calculuslab-exam-history-v1";
  const LS_EXAM_ACTIVE = "calculuslab-exam-active-v1";

  const MODE_META = {
    functions: { title: "Functions & grapher", sub: "Transformations, difference quotient and composite domains" },
    algebra: { title: "Algebra & equations", sub: "Quadratics, radical checks, absolute inequalities and complex a + bi" },
    geometry: { title: "Lines & circles", sub: "Distance, lines, right triangles and circles" },
    polynomials: { title: "Polynomial studio", sub: "Vertex form, synthetic & long division, zeros and Descartes' Rule" },
    rationals: { title: "Rational analyzer", sub: "Holes, asymptotes, discriminant extrema and sign charts" },
    explog: { title: "Exp & logarithms", sub: "Inverses, exact logs and extraneous-root checks" },
    trig: { title: "Trig & unit circle", sub: "Unit circle, waves, key points and inverse trig" },
    analytic: { title: "Analytic trig", sub: "Sum/difference, k·sin(x + α), double/half-angle and trig equations" },
    drills: { title: "Practice drills", sub: "No-calculator drills by topic and difficulty" },
    docs: { title: "Documentation", sub: "Reference guides for Miller & Gerken §1.1–§6.5" }
  };

  // =========================================================================
  // 1. APPLICATION STATE
  // =========================================================================
  const state = {
    mode: "functions",
    fmt: "exact", // 'exact' | 'dec'
    stepIdx: 99,
    returnMode: null,

    // Instrument states (isolated per sub-mode so switching tabs never corrupts parameters)
    func: {
      exprs: [
        { id: 1, raw: "f(x) = -1/2(x - 2)^2 + 3", visible: true, colorIdx: 0 },
        { id: 2, raw: "", visible: true, colorIdx: 1 }
      ],
      nextId: 3,
      activeId: 1,
      params: {},
      view: { cx: 0, cy: 0, xSpan: 16 },
      showSecant: false,
      evalX: 1,
      dqH: 0.5
    },
    alg: { raw: "2x^2 - 5x - 3 = 0" },
    geo: { raw: "x^2 + y^2 + 10x - 6y + 25 = 0" },
    poly: { tab: "graph", raw: "3x^3 + 25x^2 + 42x - 40", customSynC: "" },
    rat: { tab: "graph", raw: "(2x^2 - 3x - 5)/(x^2 + 1)" },
    exp: { raw: "log_2(x) + log_2(x - 3) = 2" },
    trig: { raw: "150°", deg: 150, r: 6, snapSpecial: true },
    atrig: { raw: "2sin(2x) - sqrt(3) = 0" },

    // Drills
    drillDiff: "normal",
    drillKind: "c1_complex",
    drillOpen: false,
    drillSearchQuery: "",
    drillActiveIdx: 0,
    drillQ: null,
    drillRaw: {},
    drillChecked: false,
    drillGrade: null,
    drillInvalid: {},
    drillPrecheckMsg: "",
    drillShowSol: false,

    // Docs
    docsQuery: "",
    docsCat: "all",
    docsActiveId: "func-transforms",

    // Saved presets
    saved: [],

    // Exam Mode
    exam: {
      open: false,
      pausedForDocs: false,
      confirmExit: false,
      restoredNotice: false,
      shareUrl: "",
      shareCopied: false,
      shareBusy: false,
      sharedView: null,
      phase: "setup", // 'setup' | 'active' | 'summary'
      selectedSubtypes: new Set(E.DRILL_TOPICS.map((t) => t.id)),
      openTopicDd: null,
      difficulty: "normal",
      count: 8,
      customCountOpen: false,
      timerMin: 0, // 0 = No limit
      customTimerOpen: false,
      maxAttempts: 0, // 0 = Off (1 try)
      customAttemptsOpen: false,
      gradingMode: "instant", // 'instant' (Step-by-step) | 'end' (Grade at end)
      hintsOn: true,
      questions: [],
      answers: [],
      flagged: [],
      attemptsUsed: [],
      lastWrongTry: [],
      grades: [],
      invalidMap: {},
      precheckMsg: "",
      showHint: {},
      currentIdx: 0,
      startedAt: 0,
      elapsedSec: 0,
      remainingSec: 0,
      timerHandle: null,
      history: [],
      viewingHistIdx: null
    }
  };

  // Load persisted data
  try {
    const sv = JSON.parse(localStorage.getItem(LS_SAVED) || "[]");
    if (Array.isArray(sv)) state.saved = sv.slice(0, 6);
  } catch (_) {}
  try {
    const eh = JSON.parse(localStorage.getItem(LS_EXAM_HIST) || "[]");
    if (Array.isArray(eh)) state.exam.history = eh.slice(0, 20);
  } catch (_) {}

  // =========================================================================
  // 2. HTML & KATEX RENDERING HELPERS
  // =========================================================================
  function esc(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderTex(tex, displayMode = false, trusted = false) {
    const clean = String(tex ?? "");
    if (window.katex && typeof window.katex.renderToString === "function") {
      try {
        return window.katex.renderToString(clean, { displayMode, throwOnError: false, strict: false, trust: trusted });
      } catch (_) {}
    }
    return `<span class="mono-fallback">${esc(clean)}</span>`;
  }

  function renderRichText(str) {
    const raw = String(str ?? "");
    // Split display math $$...$$ first, then inline $...$, plus **bold** and `code`
    const blocks = raw.split(/(\$\$[\s\S]+?\$\$)/g);
    return blocks.map((blk) => {
      if (blk.startsWith("$$") && blk.endsWith("$$") && blk.length > 4) {
        return `<div class="katex-block-wrap">${renderTex(blk.slice(2, -2).trim(), true)}</div>`;
      }
      const inlines = blk.split(/(\$[^$\n]+?\$)/g);
      return inlines.map((part) => {
        if (part.startsWith("$") && part.endsWith("$") && part.length > 2) {
          return renderTex(part.slice(1, -1).trim(), false);
        }
        return esc(part)
          .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
          .replace(/`([^`]+)`/g, `<code class="keycap">$1</code>`);
      }).join("");
    }).join("");
  }

  function methodStripHtml(mode) {
    const docs = D.getDocsForMode(mode);
    if (!docs.length) return "";
    return `
      <div class="method-strip">
        <span>Guides:</span>
        ${docs.map((g, i) => `${i > 0 ? '<span aria-hidden="true">·</span>' : ""}<button type="button" class="method-pill" data-open-doc="${esc(g.id)}">${esc(g.shortTitle || g.title.split(":")[0])}</button>`).join("")}
      </div>
    `;
  }

  // Clean direct derivation list (no useless 4-button stepper on short 2-4 step proofs)
  function stepsListHtml(steps) {
    if (!steps || !steps.length) return "";
    return `
      <div class="step-list">
        ${steps.map((s, idx) => `
          <div class="step-card">
            <div class="step-row-head">
              <span>${esc(s.title)}</span>
              <span class="step-num">${idx + 1}</span>
            </div>
            <div class="step-body">${renderTex(s.tex, false)}</div>
          </div>
        `).join("")}
      </div>
    `;
  }

  function stepperHtml(steps) {
    if (!steps || !steps.length) return "";
    if (steps.length <= 3) return stepsListHtml(steps);
    const active = Math.max(0, Math.min(state.stepIdx, steps.length - 1));
    return `
      <div class="stepper-bar">
        <div class="stepper-controls">
          <button type="button" class="btn" data-step-go="0">Start</button>
          <button type="button" class="btn" data-step-go="${Math.max(0, active - 1)}">Prev</button>
          <button type="button" class="btn" data-step-go="${Math.min(steps.length - 1, active + 1)}">Next</button>
          <button type="button" class="btn" data-step-go="${steps.length - 1}">Final</button>
        </div>
        <span class="step-counter">Step ${active + 1} / ${steps.length}</span>
      </div>
      <div class="step-list">
        ${steps.map((s, idx) => `
          <button type="button" class="step-row${idx === active ? " active" : idx > active ? " dim" : ""}" data-step-go="${idx}">
            <div class="step-row-head">
              <span>${esc(s.title)}</span>
              <span class="step-num">${idx + 1}</span>
            </div>
            <div class="step-body">${renderTex(s.tex, false)}</div>
          </button>
        `).join("")}
      </div>
    `;
  }

  // =========================================================================
  // 3. HIDPI DRAFTING CANVAS HELPERS (Retina-Sharp, Theme-Aware)
  // =========================================================================
  function getThemeColors() {
    const cs = getComputedStyle(document.documentElement);
    return {
      bg: cs.getPropertyValue("--bg-page").trim() || "#fafafa",
      grid: cs.getPropertyValue("--canvas-grid").trim() || "rgba(23,23,23,0.07)",
      axis: cs.getPropertyValue("--canvas-axis").trim() || "rgba(23,23,23,0.28)",
      text: cs.getPropertyValue("--text-muted").trim() || "#737373",
      primary: cs.getPropertyValue("--text-primary").trim() || "#171717",
      accent: cs.getPropertyValue("--accent").trim() || "#1d4ed8",
      pos: cs.getPropertyValue("--pos").trim() || "#16a34a",
      neg: cs.getPropertyValue("--neg").trim() || "#dc2626",
      warn: cs.getPropertyValue("--warn").trim() || "#b45309"
    };
  }

  function setupHiDPICanvas(canvas) {
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(240, rect.width || 600);
    const h = Math.max(200, rect.height || 340);
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h };
  }

  function drawGridAndAxes(ctx, w, h, xMin, xMax, yMin, yMax, C, xTickStep = 1, yTickStep = 1, piLabels = false) {
    const toX = (x) => ((x - xMin) / (xMax - xMin)) * w;
    const toY = (y) => h - ((y - yMin) / (yMax - yMin)) * h;

    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, w, h);

    // Grid lines
    ctx.strokeStyle = C.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    const xStart = Math.ceil(xMin / xTickStep) * xTickStep;
    for (let x = xStart; x <= xMax + 1e-9; x += xTickStep) {
      const px = Math.round(toX(x)) + 0.5;
      ctx.moveTo(px, 0); ctx.lineTo(px, h);
    }
    const yStart = Math.ceil(yMin / yTickStep) * yTickStep;
    for (let y = yStart; y <= yMax + 1e-9; y += yTickStep) {
      const py = Math.round(toY(y)) + 0.5;
      ctx.moveTo(0, py); ctx.lineTo(w, py);
    }
    ctx.stroke();

    // Axes
    ctx.strokeStyle = C.axis;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    const ox = toX(0), oy = toY(0);
    if (ox >= 0 && ox <= w) { ctx.moveTo(ox, 0); ctx.lineTo(ox, h); }
    if (oy >= 0 && oy <= h) { ctx.moveTo(0, oy); ctx.lineTo(w, oy); }
    ctx.stroke();

    // Tick labels
    ctx.fillStyle = C.text;
    ctx.font = `11px "IBM Plex Mono", monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    const labelY = Math.max(4, Math.min(h - 16, oy + 5));
    for (let x = xStart; x <= xMax + 1e-9; x += xTickStep) {
      if (Math.abs(x) < 1e-6) continue;
      const px = toX(x);
      if (px < 18 || px > w - 18) continue;
      let lbl;
      if (piLabels) {
        const k = Math.round(x / (Math.PI / 2));
        if (k % 2 === 0) lbl = k === 2 ? "π" : k === -2 ? "-π" : `${k / 2}π`;
        else lbl = k === 1 ? "π/2" : k === -1 ? "-π/2" : `${k}π/2`;
      } else {
        lbl = String(Number(x.toFixed(2)));
      }
      ctx.fillText(lbl, px, labelY);
    }
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    const labelX = Math.max(24, Math.min(w - 6, ox - 6));
    for (let y = yStart; y <= yMax + 1e-9; y += yTickStep) {
      if (Math.abs(y) < 1e-6) continue;
      const py = toY(y);
      if (py < 12 || py > h - 12) continue;
      ctx.fillText(String(Number(y.toFixed(2))), labelX, py);
    }
    return { toX, toY };
  }

  function plotCurve(ctx, evalFn, xMin, xMax, yMin, yMax, toX, toY, color, lineWidth = 2, dashed = false) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    if (dashed) ctx.setLineDash([5, 5]);
    ctx.beginPath();
    const samples = 520;
    let penDown = false;
    let prevY = NaN;
    const spanY = yMax - yMin;
    for (let i = 0; i <= samples; i++) {
      const x = xMin + (i / samples) * (xMax - xMin);
      const y = evalFn(x);
      if (!Number.isFinite(y) || Math.abs(y) > Math.max(Math.abs(yMin), Math.abs(yMax)) * 6) {
        penDown = false; prevY = NaN; continue;
      }
      if (penDown && Number.isFinite(prevY) && Math.abs(y - prevY) > spanY * 0.75) {
        penDown = false;
      }
      const px = toX(x), py = toY(y);
      if (!penDown) { ctx.moveTo(px, py); penDown = true; }
      else ctx.lineTo(px, py);
      prevY = y;
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawPoint(ctx, px, py, color, hollow = false, bg = "#ffffff", r = 4.5) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fillStyle = hollow ? bg : color;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = color;
    ctx.stroke();
    ctx.restore();
  }

  function positionHoverPill(pill, px, py, w, h, htmlContent, avoidZoomBar = false) {
    if (!pill) return;
    pill.innerHTML = htmlContent;
    const pw = pill.offsetWidth || 96;
    const ph = pill.offsetHeight || 24;
    const gap = 12;
    let top = py - gap - ph;
    if (top < 8) top = Math.min(h - ph - 8, py + 14);
    const rightMargin = (avoidZoomBar && top < 120) ? 52 : 8;
    const left = Math.max(8, Math.min(w - rightMargin - pw, px - pw / 2));
    pill.style.transform = `translate3d(${Math.round(left)}px, ${Math.round(top)}px, 0)`;
    pill.classList.add("visible");
  }

  // Live crosshair hover readout floating directly above the curve dot
  function attachCurveHover(canvas, { xMin, xMax, yMin, yMax, evalFn, repaintBase, piX = false }) {
    if (!canvas) return;
    const shell = canvas.parentElement;
    if (!shell) return;
    let pill = shell.querySelector(".canvas-hover-pill");
    if (!pill) {
      pill = document.createElement("div");
      pill.className = "canvas-hover-pill";
      shell.appendChild(pill);
    }
    canvas._hoverCfg = { xMin, xMax, yMin, yMax, evalFn, repaintBase, piX, pill };
    if (canvas.dataset.hoverBound) return;
    canvas.dataset.hoverBound = "1";

    canvas.addEventListener("pointermove", (ev) => {
      const cfg = canvas._hoverCfg;
      if (!cfg) return;
      const rect = canvas.getBoundingClientRect();
      const rx = (ev.clientX - rect.left) / rect.width;
      const x = cfg.xMin + rx * (cfg.xMax - cfg.xMin);
      const y = cfg.evalFn(x);
      cfg.repaintBase();
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = rect.width;
      const h = rect.height;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const C = getThemeColors();
      const px = ((x - cfg.xMin) / (cfg.xMax - cfg.xMin)) * w;
      ctx.save();
      ctx.strokeStyle = C.axis;
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.moveTo(px, 0); ctx.lineTo(px, h); ctx.stroke();
      ctx.restore();
      const xStr = cfg.piX ? `${E.formatNumberClean(x / Math.PI, 2)}π` : E.formatNumberClean(x, 2);
      const yStr = Number.isFinite(y) ? E.formatNumberClean(y, 3) : "undefined";
      let anchorY = Math.max(24, Math.min(h - 24, ev.clientY - rect.top));
      if (Number.isFinite(y) && y >= cfg.yMin && y <= cfg.yMax) {
        anchorY = h - ((y - cfg.yMin) / (cfg.yMax - cfg.yMin)) * h;
        drawPoint(ctx, px, anchorY, C.accent, false, C.bg, 4.5);
      }
      positionHoverPill(cfg.pill, px, anchorY, w, h, `(${esc(xStr)}, ${esc(yStr)})`, false);
    });

    canvas.addEventListener("pointerleave", () => {
      const cfg = canvas._hoverCfg;
      if (!cfg) return;
      cfg.pill.classList.remove("visible");
      cfg.repaintBase();
    });
  }

  // ---- Desmos-Style Interactive Grapher Canvas (Native Theme Tokens Only) ----
  function getCurveColors() {
    const C = getThemeColors();
    return [C.accent, C.primary, C.pos, C.warn, C.neg, C.text];
  }

  function niceGridStep(span, targetTicks = 8) {
    const rough = span / targetTicks;
    const pow = Math.pow(10, Math.floor(Math.log10(Math.max(1e-9, rough))));
    const norm = rough / pow;
    if (norm < 1.5) return 1 * pow;
    if (norm < 3.5) return 2 * pow;
    if (norm < 7.5) return 5 * pow;
    return 10 * pow;
  }

  function formatAxisNum(v, step) {
    if (Math.abs(v) < step * 1e-6) return "0";
    const dec = step < 1 ? Math.min(4, Math.ceil(-Math.log10(step)) + 1) : 0;
    return String(Number(v.toFixed(dec)));
  }

  function getDesmosBounds(w, h) {
    const v = state.func.view;
    const xSpan = Math.max(0.02, Math.min(2000, v.xSpan));
    const ySpan = xSpan * (h / Math.max(1, w));
    return {
      xMin: v.cx - xSpan / 2,
      xMax: v.cx + xSpan / 2,
      yMin: v.cy - ySpan / 2,
      yMax: v.cy + ySpan / 2,
      xSpan,
      ySpan
    };
  }

  function paintDesmosCanvas(hoverState = null) {
    const canvas = document.getElementById("desmos-canvas");
    const setup = setupHiDPICanvas(canvas);
    if (!setup) return null;
    const { ctx, w, h } = setup;
    const C = getThemeColors();
    const palette = getCurveColors();
    const B = getDesmosBounds(w, h);
    const toX = (x) => ((x - B.xMin) / B.xSpan) * w;
    const toY = (y) => h - ((y - B.yMin) / B.ySpan) * h;
    const fromX = (px) => B.xMin + (px / w) * B.xSpan;
    const fromY = (py) => B.yMin + ((h - py) / h) * B.ySpan;

    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, w, h);

    // Adaptive major + minor gridlines (square aspect)
    const step = niceGridStep(B.xSpan, Math.max(6, Math.round(w / 95)));
    const minorStep = step / 4;

    // Minor grid
    ctx.strokeStyle = C.grid;
    ctx.lineWidth = 0.6;
    ctx.globalAlpha = 0.55;
    const xMinStart = Math.ceil(B.xMin / minorStep) * minorStep;
    for (let x = xMinStart; x <= B.xMax + minorStep * 0.1; x += minorStep) {
      const px = toX(x);
      ctx.beginPath(); ctx.moveTo(px, 0); ctx.lineTo(px, h); ctx.stroke();
    }
    const yMinStart = Math.ceil(B.yMin / minorStep) * minorStep;
    for (let y = yMinStart; y <= B.yMax + minorStep * 0.1; y += minorStep) {
      const py = toY(y);
      ctx.beginPath(); ctx.moveTo(0, py); ctx.lineTo(w, py); ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Major grid
    ctx.strokeStyle = C.grid;
    ctx.lineWidth = 1.1;
    const xMajStart = Math.ceil(B.xMin / step) * step;
    for (let x = xMajStart; x <= B.xMax + step * 0.1; x += step) {
      const px = toX(x);
      ctx.beginPath(); ctx.moveTo(px, 0); ctx.lineTo(px, h); ctx.stroke();
    }
    const yMajStart = Math.ceil(B.yMin / step) * step;
    for (let y = yMajStart; y <= B.yMax + step * 0.1; y += step) {
      const py = toY(y);
      ctx.beginPath(); ctx.moveTo(0, py); ctx.lineTo(w, py); ctx.stroke();
    }

    // Axes
    ctx.strokeStyle = C.axis;
    ctx.lineWidth = 1.5;
    if (B.yMin <= 0 && B.yMax >= 0) {
      const y0 = toY(0);
      ctx.beginPath(); ctx.moveTo(0, y0); ctx.lineTo(w, y0); ctx.stroke();
    }
    if (B.xMin <= 0 && B.xMax >= 0) {
      const x0 = toX(0);
      ctx.beginPath(); ctx.moveTo(x0, 0); ctx.lineTo(x0, h); ctx.stroke();
    }

    // Axis numbers (clamped cleanly inside edges when panned off-axis)
    ctx.fillStyle = C.text;
    ctx.font = `11px "IBM Plex Mono", monospace`;
    const axisY = Math.max(16, Math.min(h - 14, toY(0) + 14));
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (let x = xMajStart; x <= B.xMax + step * 0.1; x += step) {
      if (Math.abs(x) < step * 1e-6) continue;
      const px = toX(x);
      if (px < 24 || px > w - 24) continue;
      ctx.fillText(formatAxisNum(x, step), px, axisY);
    }
    const axisX = Math.max(28, Math.min(w - 14, toX(0) - 8));
    ctx.textAlign = "right";
    for (let y = yMajStart; y <= B.yMax + step * 0.1; y += step) {
      if (Math.abs(y) < step * 1e-6) continue;
      const py = toY(y);
      if (py < 14 || py > h - 14) continue;
      ctx.fillText(formatAxisNum(y, step), axisX, py);
    }

    // Compile & plot all visible curves
    const { compiled } = E.compileExpressionList(state.func.exprs, state.func.params);
    for (const c of compiled) {
      if (!c.visible || !c.evalFn) continue;
      const col = palette[c.colorIdx % palette.length];
      const isAct = c.id === state.func.activeId;
      plotCurve(ctx, c.evalFn, B.xMin, B.xMax, B.yMin, B.yMax, toX, toY, col, isAct ? 2.5 : 2, false);
    }

    // Auto-detected key points (zeros, intercepts, extrema, intersections)
    const keyPts = E.findKeyPointsInView(compiled, B.xMin, B.xMax, B.yMin, B.yMax);
    for (const kp of keyPts) {
      const px = toX(kp.x), py = toY(kp.y);
      const isHovered = hoverState?.keyPt && hoverState.keyPt.x === kp.x && hoverState.keyPt.y === kp.y;
      drawPoint(ctx, px, py, isHovered ? C.accent : C.text, !isHovered, C.bg, isHovered ? 5.5 : 3.8);
    }

    // Optional Secant / Derivative interactive overlay on active curve
    const activeCompiled = compiled.find((c) => c.id === state.func.activeId && c.evalFn) || compiled.find((c) => c.visible && c.evalFn);
    let secantHandle = null;
    if (state.func.showSecant && activeCompiled) {
      const f = activeCompiled.evalFn;
      const x0 = Number(state.func.evalX) || 0;
      const dh = Math.abs(Number(state.func.dqH)) < 0.005 ? 0.01 : Number(state.func.dqH);
      const y0 = f(x0);
      const y1 = f(x0 + dh);
      if (Number.isFinite(y0) && Number.isFinite(y1)) {
        const m = (y1 - y0) / dh;
        plotCurve(ctx, (x) => y0 + m * (x - x0), B.xMin, B.xMax, B.yMin, B.yMax, toX, toY, C.pos, 1.6, false);
        const hx = toX(x0), hy = toY(y0);
        secantHandle = { px: hx, py: hy, x0, y0 };
        drawPoint(ctx, toX(x0 + dh), toY(y1), C.pos, false, C.bg, 4.5);
        drawPoint(ctx, hx, hy, C.primary, false, C.bg, 6);
      }
    }

    // Active hover trace crosshair/dot (for both curve trace and snapped key points)
    if (hoverState && hoverState.keyPt) {
      const px = toX(hoverState.keyPt.x), py = toY(hoverState.keyPt.y);
      ctx.save();
      ctx.strokeStyle = C.axis;
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.moveTo(px, 0); ctx.lineTo(px, h); ctx.stroke();
      ctx.restore();
      drawPoint(ctx, px, py, C.accent, false, C.bg, 5.5);
    } else if (hoverState && hoverState.trace) {
      const { x, y, color } = hoverState.trace;
      const px = toX(x), py = toY(y);
      ctx.save();
      ctx.strokeStyle = C.axis;
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.moveTo(px, 0); ctx.lineTo(px, h); ctx.stroke();
      ctx.restore();
      drawPoint(ctx, px, py, color || C.accent, false, C.bg, 5);
    }

    canvas._desmosMeta = { w, h, B, toX, toY, fromX, fromY, compiled, keyPts, secantHandle, palette };
    return canvas._desmosMeta;
  }

  function bindDesmosCanvas() {
    const canvas = document.getElementById("desmos-canvas");
    if (!canvas || canvas.dataset.desmosBound) return;
    canvas.dataset.desmosBound = "1";
    const pill = document.getElementById("desmos-hover-pill");

    let mode = null; // 'pan' | 'dragX0'
    let dragStart = null;

    const hitTest = (clientX, clientY) => {
      const meta = canvas._desmosMeta;
      if (!meta) return {};
      const rect = canvas.getBoundingClientRect();
      const px = clientX - rect.left;
      const py = clientY - rect.top;
      // 1. Secant x0 handle priority
      if (meta.secantHandle && Math.hypot(px - meta.secantHandle.px, py - meta.secantHandle.py) < 14) {
        return { onHandle: true, px, py };
      }
      // 2. Snap to key point within 16px
      let bestKp = null, bestD = 16;
      for (const kp of meta.keyPts) {
        const d = Math.hypot(px - meta.toX(kp.x), py - meta.toY(kp.y));
        if (d < bestD) { bestD = d; bestKp = kp; }
      }
      if (bestKp) return { keyPt: bestKp, px, py };
      // 3. Snap to nearest visible curve within 20px
      const x = meta.fromX(px);
      let bestCurve = null, bestCy = 20;
      for (const c of meta.compiled) {
        if (!c.visible || !c.evalFn) continue;
        const y = c.evalFn(x);
        if (!Number.isFinite(y)) continue;
        const d = Math.abs(py - meta.toY(y));
        if (d < bestCy) {
          bestCy = d;
          bestCurve = { x, y, color: meta.palette[c.colorIdx % meta.palette.length], expr: c };
        }
      }
      return { trace: bestCurve, px, py };
    };

    canvas.addEventListener("pointerdown", (ev) => {
      const meta = canvas._desmosMeta;
      if (!meta) return;
      const hit = hitTest(ev.clientX, ev.clientY);
      canvas.setPointerCapture(ev.pointerId);
      if (hit.onHandle) {
        mode = "dragX0";
        canvas.classList.add("panning");
      } else {
        mode = "pan";
        if (pill) pill.classList.remove("visible");
        dragStart = { clientX: ev.clientX, clientY: ev.clientY, cx: state.func.view.cx, cy: state.func.view.cy, xSpan: meta.B.xSpan, ySpan: meta.B.ySpan, w: meta.w, h: meta.h };
        canvas.classList.add("panning");
      }
    });

    canvas.addEventListener("pointermove", (ev) => {
      const meta = canvas._desmosMeta;
      if (!meta) return;
      if (mode === "dragX0") {
        const rect = canvas.getBoundingClientRect();
        const x = meta.fromX(ev.clientX - rect.left);
        state.func.evalX = Math.round(x * 20) / 20;
        refreshDesmosLive();
        if (pill) {
          const active = meta.compiled.find((c) => c.id === state.func.activeId && c.evalFn) || meta.compiled.find((c) => c.visible && c.evalFn);
          const y = active ? active.evalFn(state.func.evalX) : NaN;
          if (Number.isFinite(y)) {
            const label = `<span class="hover-pill-tag">x₀</span>(${E.formatNumberClean(state.func.evalX, 2)}, ${E.formatNumberClean(y, 3)})`;
            positionHoverPill(pill, meta.toX(state.func.evalX), meta.toY(y), meta.w, meta.h, label, true);
          }
        }
        return;
      }
      if (mode === "pan" && dragStart) {
        const dxPx = ev.clientX - dragStart.clientX;
        const dyPx = ev.clientY - dragStart.clientY;
        state.func.view.cx = dragStart.cx - (dxPx / dragStart.w) * dragStart.xSpan;
        state.func.view.cy = dragStart.cy + (dyPx / dragStart.h) * dragStart.ySpan;
        paintDesmosCanvas();
        return;
      }
      // Hover inspection — tooltip floats directly above the dot
      const hit = hitTest(ev.clientX, ev.clientY);
      canvas.classList.toggle("on-point", Boolean(hit.onHandle || hit.keyPt));
      if (hit.keyPt) {
        paintDesmosCanvas({ keyPt: hit.keyPt });
        const dpx = meta.toX(hit.keyPt.x);
        const dpy = meta.toY(hit.keyPt.y);
        const html = `<span class="hover-pill-tag">${esc(hit.keyPt.kind)}</span>(${E.formatNumberClean(hit.keyPt.x, 3)}, ${E.formatNumberClean(hit.keyPt.y, 3)})`;
        positionHoverPill(pill, dpx, dpy, meta.w, meta.h, html, true);
      } else if (hit.trace) {
        paintDesmosCanvas({ trace: hit.trace });
        const dpx = meta.toX(hit.trace.x);
        const dpy = meta.toY(hit.trace.y);
        const html = `(${E.formatNumberClean(hit.trace.x, 3)}, ${E.formatNumberClean(hit.trace.y, 3)})`;
        positionHoverPill(pill, dpx, dpy, meta.w, meta.h, html, true);
      } else {
        paintDesmosCanvas();
        if (pill) pill.classList.remove("visible");
      }
    });

    const endDrag = () => {
      if (!mode) return;
      mode = null;
      dragStart = null;
      canvas.classList.remove("panning");
    };
    canvas.addEventListener("pointerup", endDrag);
    canvas.addEventListener("pointercancel", endDrag);
    canvas.addEventListener("pointerleave", () => {
      if (!mode) {
        if (pill) pill.classList.remove("visible");
        paintDesmosCanvas();
      }
    });

    // Cursor-centered zoom on wheel / trackpad pinch
    canvas.addEventListener("wheel", (ev) => {
      ev.preventDefault();
      const meta = canvas._desmosMeta;
      if (!meta) return;
      const rect = canvas.getBoundingClientRect();
      const rx = (ev.clientX - rect.left) / rect.width;
      const ry = (ev.clientY - rect.top) / rect.height;
      const worldX = meta.B.xMin + rx * meta.B.xSpan;
      const worldY = meta.B.yMax - ry * meta.B.ySpan;
      const factor = Math.exp(Math.max(-0.35, Math.min(0.35, ev.deltaY * 0.0018)));
      const nextXSpan = Math.max(0.04, Math.min(1200, state.func.view.xSpan * factor));
      const nextYSpan = nextXSpan * (meta.h / Math.max(1, meta.w));
      state.func.view.xSpan = nextXSpan;
      state.func.view.cx = worldX - (rx - 0.5) * nextXSpan;
      state.func.view.cy = worldY + (ry - 0.5) * nextYSpan;
      paintDesmosCanvas();
    }, { passive: false });
  }

  function paintGeometryCanvas(res) {
    const canvas = document.getElementById("geo-canvas");
    const setup = setupHiDPICanvas(canvas);
    if (!setup || !res || res.error || res.empty) return;
    const { ctx, w, h } = setup;
    const C = getThemeColors();
    // Square aspect ratio
    let ySpan = 16;
    let cx = 0, cy = 0;
    if (res.kind === "circle") {
      cx = res.h.val();
      cy = res.k.val();
      const rad = res.r2.isPos() ? res.radiusNum : 4;
      ySpan = Math.max(12, Math.ceil(rad * 3.2));
      if (res.hasExt) {
        const dx = Math.abs(res.px.val() - cx), dy = Math.abs(res.py.val() - cy);
        ySpan = Math.max(ySpan, Math.ceil(Math.max(dx, dy) * 2.6));
      }
    } else if (res.hasP3) {
      cx = (res.x1.val() + res.x2.val() + res.x3.val()) / 3;
      cy = (res.y1.val() + res.y2.val() + res.y3.val()) / 3;
    } else {
      cx = (res.x1.val() + res.x2.val()) / 2;
      cy = (res.y1.val() + res.y2.val()) / 2;
    }
    const xSpan = ySpan * (w / h);
    const xMin = cx - xSpan / 2, xMax = cx + xSpan / 2;
    const yMin = cy - ySpan / 2, yMax = cy + ySpan / 2;
    const step = ySpan <= 16 ? 2 : ySpan <= 36 ? 5 : 10;
    const { toX, toY } = drawGridAndAxes(ctx, w, h, xMin, xMax, yMin, yMax, C, step, step);

    if (res.kind === "circle") {
      const pxC = toX(res.h.val()), pyC = toY(res.k.val());
      if (res.r2.isPos()) {
        const pxR = (res.radiusNum / (xMax - xMin)) * w;
        ctx.save();
        ctx.strokeStyle = C.accent;
        ctx.lineWidth = 2.25;
        ctx.beginPath();
        ctx.arc(pxC, pyC, pxR, 0, Math.PI * 2);
        ctx.stroke();
        if (res.hasExt) {
          const pxP = toX(res.px.val()), pyP = toY(res.py.val());
          ctx.strokeStyle = C.text;
          ctx.setLineDash([4, 4]);
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.moveTo(pxC, pyC); ctx.lineTo(pxP, pyP);
          ctx.stroke();
          ctx.restore();
          drawPoint(ctx, pxP, pyP, C.pos, false, C.bg, 4.5);
        } else {
          ctx.restore();
        }
      }
      if (!res.r2.isNeg()) drawPoint(ctx, pxC, pyC, C.accent, false, C.bg, 4.5);
    } else {
      // Main line P1-P2
      if (res.mFrac) {
        plotCurve(ctx, (x) => res.mFrac.val() * x + res.bFrac.val(), xMin, xMax, yMin, yMax, toX, toY, C.accent, 2.25);
        if (res.hasP3) {
          plotCurve(ctx, (x) => res.mFrac.val() * x + res.bPar.val(), xMin, xMax, yMin, yMax, toX, toY, C.pos, 1.4, true);
          if (res.mPerp) {
            plotCurve(ctx, (x) => res.mPerp.val() * x + res.bPerp.val(), xMin, xMax, yMin, yMax, toX, toY, C.warn, 1.4, true);
          }
        }
      } else {
        // Vertical line x = x1
        const vx = toX(res.x1.val());
        ctx.save();
        ctx.strokeStyle = C.accent;
        ctx.lineWidth = 2.25;
        ctx.beginPath(); ctx.moveTo(vx, 0); ctx.lineTo(vx, h); ctx.stroke();
        if (res.hasP3) {
          ctx.strokeStyle = C.pos;
          ctx.lineWidth = 1.4;
          ctx.setLineDash([5, 5]);
          const vx3 = toX(res.x3.val());
          ctx.beginPath(); ctx.moveTo(vx3, 0); ctx.lineTo(vx3, h); ctx.stroke();
          ctx.strokeStyle = C.warn;
          const vy3 = toY(res.y3.val());
          ctx.beginPath(); ctx.moveTo(0, vy3); ctx.lineTo(w, vy3); ctx.stroke();
        }
        ctx.restore();
      }
      if (res.hasP3 && !res.isLineEq) {
        ctx.save();
        ctx.strokeStyle = C.primary;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(toX(res.x1.val()), toY(res.y1.val()));
        ctx.lineTo(toX(res.x2.val()), toY(res.y2.val()));
        ctx.lineTo(toX(res.x3.val()), toY(res.y3.val()));
        ctx.closePath();
        ctx.stroke();
        ctx.restore();
      }
      if (!res.isLineEq) {
        drawPoint(ctx, toX(res.x1.val()), toY(res.y1.val()), C.accent, false, C.bg, 5);
        drawPoint(ctx, toX(res.x2.val()), toY(res.y2.val()), C.accent, false, C.bg, 5);
        drawPoint(ctx, toX(res.midX.val()), toY(res.midY.val()), C.primary, true, C.bg, 4);
      }
      if (res.hasP3) {
        drawPoint(ctx, toX(res.x3.val()), toY(res.y3.val()), C.pos, false, C.bg, 5);
      }
    }
  }

  function paintPolyCanvas(res, skipBind = false) {
    const canvas = document.getElementById("poly-canvas");
    const setup = setupHiDPICanvas(canvas);
    if (!setup || !res || res.error) return;
    const { ctx, w, h } = setup;
    const C = getThemeColors();
    const xMin = -7, xMax = 7;
    let maxAbs = 8;
    for (let x = -5; x <= 5; x += 0.5) {
      const y = Math.abs(E.evalPolyNum(res.P, x));
      if (Number.isFinite(y) && y < 120) maxAbs = Math.max(maxAbs, y);
    }
    const yLim = Math.min(80, Math.max(8, Math.ceil(maxAbs / 5) * 5));
    const yStep = yLim <= 12 ? 2 : yLim <= 30 ? 5 : 10;
    const evalFn = (x) => E.evalPolyNum(res.P, x);
    const { toX, toY } = drawGridAndAxes(ctx, w, h, xMin, xMax, -yLim, yLim, C, 1, yStep);
    plotCurve(ctx, evalFn, xMin, xMax, -yLim, yLim, toX, toY, C.accent, 2.25);

    for (const r of res.allRoots) {
      if (r.val !== null && Number.isFinite(r.val)) {
        drawPoint(ctx, toX(r.val), toY(0), C.pos, false, C.bg, 5);
      }
    }
    if (res.vertexInfo) {
      drawPoint(ctx, toX(res.vertexInfo.h.val()), toY(res.vertexInfo.k.val()), C.warn, false, C.bg, 5);
    }
    if (!skipBind) {
      attachCurveHover(canvas, { xMin, xMax, yMin: -yLim, yMax: yLim, evalFn, repaintBase: () => paintPolyCanvas(res, true) });
    }
  }

  function paintRationalCanvas(res, skipBind = false) {
    const canvas = document.getElementById("rat-canvas");
    const setup = setupHiDPICanvas(canvas);
    if (!setup || !res || res.error) return;
    const { ctx, w, h } = setup;
    const C = getThemeColors();
    const xMin = -8, xMax = 8, yMin = -7, yMax = 7;
    const { toX, toY } = drawGridAndAxes(ctx, w, h, xMin, xMax, yMin, yMax, C, 2, 2);

    ctx.save();
    ctx.strokeStyle = C.neg;
    ctx.lineWidth = 1.4;
    ctx.setLineDash([5, 5]);
    for (const va of res.vas) {
      if (va.val !== null) {
        const px = toX(va.val);
        ctx.beginPath(); ctx.moveTo(px, 0); ctx.lineTo(px, h); ctx.stroke();
      }
    }
    ctx.restore();

    if (res.asymPoly) {
      plotCurve(ctx, (x) => E.evalPolyNum(res.asymPoly, x), xMin, xMax, yMin, yMax, toX, toY, C.warn, 1.5, true);
    }

    plotCurve(ctx, res.evalFn, xMin, xMax, yMin, yMax, toX, toY, C.accent, 2.25);

    for (const hole of res.holes) {
      drawPoint(ctx, toX(hole.x.val()), toY(hole.y.val()), C.accent, true, C.bg, 5);
    }
    for (const cr of res.crossings) {
      drawPoint(ctx, toX(cr.x.val()), toY(cr.y.val()), C.pos, false, C.bg, 5);
    }
    if (!skipBind) {
      attachCurveHover(canvas, { xMin, xMax, yMin, yMax, evalFn: res.evalFn, repaintBase: () => paintRationalCanvas(res, true) });
    }
  }

  function updateUnitCircleLive(deg) {
    state.trig.deg = deg;
    const r = Number(state.trig.r) || 6;
    const nextRaw = r !== 6 ? `${deg}°, r = ${r}` : `${deg}°`;
    state.trig.raw = nextRaw;
    const u = E.analyzeUnitCircle(deg, r, state.fmt);
    paintUnitCircleCanvas(u);
    const inp = document.querySelector('[data-free-input="trig"]');
    if (inp && document.activeElement !== inp) {
      inp.value = nextRaw;
      syncFreeMathField("trig");
    }
    const dms = document.getElementById("unit-dms-quad");
    if (dms) dms.textContent = `${u.dmsStr} · ${u.quadrant}`;
    const radEl = document.getElementById("unit-rad-val");
    if (radEl) radEl.innerHTML = renderTex(u.radTex);
    const cotEl = document.getElementById("unit-coterm-val");
    if (cotEl) cotEl.innerHTML = `Coterm: ${renderTex(u.cotermRadTex)}`;
    const refEl = document.getElementById("unit-ref-val");
    if (refEl) refEl.innerHTML = renderTex(u.refRadTex);
    const refDegEl = document.getElementById("unit-ref-deg");
    if (refDegEl) refDegEl.textContent = `${E.formatNumberClean(u.refDeg, 1)}°`;
    const tbody = document.getElementById("unit-ratios-tbody");
    if (tbody) {
      tbody.innerHTML = `
        <tr><td class="mono">sin θ</td><td>${renderTex(u.vals.sin)}</td><td class="mono">csc θ</td><td>${renderTex(u.vals.csc)}</td></tr>
        <tr><td class="mono">cos θ</td><td>${renderTex(u.vals.cos)}</td><td class="mono">sec θ</td><td>${renderTex(u.vals.sec)}</td></tr>
        <tr><td class="mono">tan θ</td><td>${renderTex(u.vals.tan)}</td><td class="mono">cot θ</td><td>${renderTex(u.vals.cot)}</td></tr>
      `;
    }
    const arcEl = document.getElementById("unit-arc-banner");
    if (arcEl) {
      arcEl.innerHTML = renderRichText(`Arc length $s = r\\theta \\approx ${E.formatNumberClean(u.arcLen, 3)}$ · Sector area $A = \\frac{1}{2}r^2\\theta \\approx ${E.formatNumberClean(u.sectorArea, 3)}$`);
    }
  }

  function paintUnitCircleCanvas(u) {
    const canvas = document.getElementById("unit-canvas");
    const setup = setupHiDPICanvas(canvas);
    if (!setup || !u) return;
    const { ctx, w, h } = setup;
    const C = getThemeColors();
    const cx = w / 2, cy = h / 2;
    const radPx = Math.min(w, h) * 0.38;

    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = C.axis;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(cx - radPx * 1.25, cy); ctx.lineTo(cx + radPx * 1.25, cy);
    ctx.moveTo(cx, cy - radPx * 1.25); ctx.lineTo(cx, cy + radPx * 1.25);
    ctx.stroke();

    ctx.strokeStyle = C.primary;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, radPx, 0, Math.PI * 2);
    ctx.stroke();

    for (const sp of E.SPECIAL_ANGLES) {
      const a = (sp.deg * Math.PI) / 180;
      const sx = cx + Math.cos(a) * radPx;
      const sy = cy - Math.sin(a) * radPx;
      ctx.fillStyle = C.axis;
      ctx.beginPath();
      ctx.arc(sx, sy, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    const px = cx + u.cVal * radPx;
    const py = cy - u.sVal * radPx;

    ctx.save();
    ctx.strokeStyle = C.accent;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, radPx * 0.24, 0, -u.cotermRad, true);
    ctx.stroke();

    ctx.strokeStyle = C.pos;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(px, cy); ctx.stroke();

    ctx.strokeStyle = C.warn;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(px, cy); ctx.lineTo(px, py); ctx.stroke();

    ctx.strokeStyle = C.accent;
    ctx.lineWidth = 2.25;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(px, py); ctx.stroke();
    ctx.restore();

    drawPoint(ctx, px, py, C.accent, false, C.bg, 6.5);

    ctx.fillStyle = C.text;
    ctx.font = `11px "IBM Plex Mono", monospace`;
    ctx.textAlign = "center";
    ctx.fillText("Q1 · All +", cx + radPx * 0.78, cy - radPx * 0.88);
    ctx.fillText("Q2 · Sin +", cx - radPx * 0.78, cy - radPx * 0.88);
    ctx.fillText("Q3 · Tan +", cx - radPx * 0.78, cy + radPx * 0.94);
    ctx.fillText("Q4 · Cos +", cx + radPx * 0.78, cy + radPx * 0.94);

    // Bind silky 120fps pointer drag ONCE without ever tearing down the canvas DOM
    if (!canvas.dataset.dragBound) {
      canvas.dataset.dragBound = "1";
      let dragging = false;
      const updateFromEvent = (ev) => {
        const rect = canvas.getBoundingClientRect();
        const x = ev.clientX - rect.left - rect.width / 2;
        const y = -(ev.clientY - rect.top - rect.height / 2);
        let deg = (Math.atan2(y, x) * 180) / Math.PI;
        if (deg < 0) deg += 360;
        if (state.trig.snapSpecial && !ev.shiftKey) {
          let best = deg, bestD = 7;
          for (const sp of E.SPECIAL_ANGLES) {
            const d = Math.min(Math.abs(sp.deg - deg), Math.abs(sp.deg + 360 - deg));
            if (d < bestD) { bestD = d; best = sp.deg; }
          }
          deg = Math.round(best);
        } else {
          deg = Math.round(deg);
        }
        if (deg === 360) deg = 0;
        if (deg !== state.trig.deg) updateUnitCircleLive(deg);
      };
      canvas.addEventListener("pointerdown", (ev) => {
        dragging = true;
        canvas.setPointerCapture(ev.pointerId);
        updateFromEvent(ev);
      });
      canvas.addEventListener("pointermove", (ev) => { if (dragging) updateFromEvent(ev); });
      const end = () => { dragging = false; };
      canvas.addEventListener("pointerup", end);
      canvas.addEventListener("pointercancel", end);
    }
  }

  function paintWaveCanvas(wRes, skipBind = false) {
    const canvas = document.getElementById("wave-canvas");
    const setup = setupHiDPICanvas(canvas);
    if (!setup || !wRes || wRes.error) return;
    const { ctx, w, h } = setup;
    const C = getThemeColors();
    const xMin = -Math.PI, xMax = 3 * Math.PI;
    const yLim = Math.max(5, Math.ceil(Math.abs(wRes.aF.val()) + Math.abs(wRes.dF.val()) + 1));
    const { toX, toY } = drawGridAndAxes(ctx, w, h, xMin, xMax, -yLim, yLim, C, Math.PI / 2, yLim > 6 ? 2 : 1, true);
    plotCurve(ctx, wRes.evalFn, xMin, xMax, -yLim, yLim, toX, toY, C.accent, 2.25);
    for (const kp of wRes.keyPoints) {
      if (Number.isFinite(kp.yNum) && kp.xNum >= xMin && kp.xNum <= xMax) {
        drawPoint(ctx, toX(kp.xNum), toY(kp.yNum), C.pos, false, C.bg, 5);
      }
    }
    if (!skipBind) {
      attachCurveHover(canvas, { xMin, xMax, yMin: -yLim, yMax: yLim, evalFn: wRes.evalFn, piX: true, repaintBase: () => paintWaveCanvas(wRes, true) });
    }
  }

  // =========================================================================
  // 4. INSTRUMENT RENDERERS (8 Instruments)
  // =========================================================================
  function renderParamSlidersHtml(freeParams) {
    if (!freeParams.length) return "";
    return `
      <div class="expr-params-box">
        ${freeParams.map((p) => {
          if (!Object.prototype.hasOwnProperty.call(state.func.params, p)) state.func.params[p] = 1;
          const val = Number(state.func.params[p]);
          const min = -5, max = 5;
          const pct = Math.max(0, Math.min(100, ((val - min) / (max - min)) * 100));
          return `
            <div class="param-slider-item" data-param-box="${esc(p)}">
              <div class="param-slider-head">
                <span>${esc(p)} = <strong data-param-val="${esc(p)}">${E.formatNumberClean(val, 2)}</strong></span>
                <span class="param-slider-bounds">−5 … 5</span>
              </div>
              <div class="param-track" data-param-track="${esc(p)}" data-pmin="${min}" data-pmax="${max}">
                <div class="param-rail">
                  <div class="param-fill" data-param-fill="${esc(p)}" style="left:${Math.min(50, pct)}%;width:${Math.abs(pct - 50)}%"></div>
                </div>
                <div class="param-thumb" data-param-thumb="${esc(p)}" style="left:${pct}%"></div>
              </div>
            </div>
          `;
        }).join("")}
      </div>
    `;
  }

  function bindParamSliders() {
    document.querySelectorAll("[data-param-track]").forEach((track) => {
      if (track.dataset.bound) return;
      track.dataset.bound = "1";
      const p = track.dataset.paramTrack;
      const min = Number(track.dataset.pmin);
      const max = Number(track.dataset.pmax);
      const updateAt = (clientX) => {
        const rect = track.getBoundingClientRect();
        const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
        const raw = min + ratio * (max - min);
        const snapped = Math.round(raw * 10) / 10;
        if (state.func.params[p] !== snapped) {
          state.func.params[p] = snapped;
          const pct = ((snapped - min) / (max - min)) * 100;
          const valEl = document.querySelector(`[data-param-val="${p}"]`);
          const fillEl = document.querySelector(`[data-param-fill="${p}"]`);
          const thumbEl = document.querySelector(`[data-param-thumb="${p}"]`);
          if (valEl) valEl.textContent = E.formatNumberClean(snapped, 2);
          if (fillEl) { fillEl.style.left = `${Math.min(50, pct)}%`; fillEl.style.width = `${Math.abs(pct - 50)}%`; }
          if (thumbEl) thumbEl.style.left = `${pct}%`;
          refreshDesmosLive();
        }
      };
      let dragging = false;
      track.addEventListener("pointerdown", (ev) => {
        dragging = true;
        track.classList.add("dragging");
        track.setPointerCapture(ev.pointerId);
        updateAt(ev.clientX);
      });
      track.addEventListener("pointermove", (ev) => { if (dragging) updateAt(ev.clientX); });
      const end = () => { dragging = false; track.classList.remove("dragging"); };
      track.addEventListener("pointerup", end);
      track.addEventListener("pointercancel", end);
    });
  }

  function renderFuncStatsHtml(compiled, keyPts) {
    const valid = compiled.filter((c) => c.evalFn);
    if (!valid.length) return "";
    const active = valid.find((c) => c.id === state.func.activeId) || valid.find((c) => c.visible) || valid[0];
    const palette = getCurveColors();
    const info = E.analyzePrecalcFunction(active);
    if (info.error) return "";

    const activeKps = (keyPts || []).filter((k) => k.exprId === active.id);
    const zeros = activeKps.filter((k) => k.kind === "Zero").slice(0, 4);
    const extrema = activeKps.filter((k) => k.kind === "Local max" || k.kind === "Local min").slice(0, 2);
    const zeroText = zeros.length ? zeros.map((z) => E.formatNumberClean(z.x, 2)).join(", ") : "None in view";
    const yIntText = Number.isFinite(info.yInt) ? `y(0) = ${E.formatNumberClean(info.yInt, 2)}` : "No y-int";
    const extText = extrema.length
      ? extrema.map((e) => `${e.kind === "Local max" ? "Max" : "Min"} (${E.formatNumberClean(e.x, 2)}, ${E.formatNumberClean(e.y, 2)})`).join(" · ")
      : "None in view";

    let asymValHtml = `<span class="fn-spec-val muted">None</span>`;
    if (info.vaTex || info.haTex) {
      const lines = [];
      if (info.vaTex) lines.push(`<div class="fn-spec-val">VA: ${renderTex(info.vaTex)}</div>`);
      if (info.haTex) lines.push(`<div class="${lines.length ? "fn-spec-sub" : "fn-spec-val"}">HA: ${renderTex(info.haTex)}</div>`);
      asymValHtml = lines.join("");
    }

    let periodHtml = `<span class="fn-spec-val muted">—</span>`;
    if (info.isPeriodic) {
      const ampLine = info.amplitudeTex
        ? `<span class="fn-spec-sub">Amp = ${renderTex(info.amplitudeTex)}</span>`
        : `<span class="fn-spec-sub">Unbounded</span>`;
      periodHtml = `<div class="fn-spec-val accent">T = ${renderTex(info.periodTex)}</div>${ampLine}`;
    }

    const pillsHtml = valid.map((c) => {
      const col = palette[c.colorIdx % palette.length];
      const isAct = c.id === active.id;
      return `
        <button type="button" class="fn-pill${isAct ? " active" : ""}" data-expr-select="${c.id}">
          <span class="fn-pill-dot" style="background:${col}"></span>
          <span class="fn-pill-tex">${renderTex(c.tex)}</span>
        </button>
      `;
    }).join("");

    const guidesInline = D.getDocsForMode("functions").slice(0, 3).map((g) =>
      `<button type="button" class="method-pill" data-open-doc="${esc(g.id)}">${esc(g.shortTitle || g.title)}</button>`
    ).join(`<span class="method-sep">·</span>`);

    return `
      <div class="fn-inspector">
        <div class="fn-inspector-head">
          <div class="fn-pill-strip" role="tablist" aria-label="Select function to inspect">${pillsHtml}</div>
          <div class="fn-inspector-guides"><span>Guides:</span>${guidesInline}</div>
        </div>
        <div class="fn-spec-grid">
          <div class="fn-spec-cell">
            <span class="fn-spec-label">Domain</span>
            <div class="fn-spec-val">${renderTex(info.domainTex)}</div>
          </div>
          <div class="fn-spec-cell">
            <span class="fn-spec-label">Range</span>
            <div class="fn-spec-val">${renderTex(info.rangeTex)}</div>
          </div>
          <div class="fn-spec-cell">
            <span class="fn-spec-label">Asymptotes</span>
            ${asymValHtml}
          </div>
          <div class="fn-spec-cell">
            <span class="fn-spec-label">Period &amp; amplitude</span>
            ${periodHtml}
          </div>
          <div class="fn-spec-cell">
            <span class="fn-spec-label">Zeros &amp; y-intercept</span>
            <div class="fn-spec-val${zeros.length ? "" : " muted"}">${esc(zeroText)}</div>
            <span class="fn-spec-sub">${esc(yIntText)}</span>
          </div>
          <div class="fn-spec-cell">
            <span class="fn-spec-label">Local extrema</span>
            <div class="fn-spec-val${extrema.length ? "" : " muted"}">${esc(extText)}</div>
          </div>
          <div class="fn-spec-cell">
            <span class="fn-spec-label">End behavior</span>
            <div class="fn-spec-val">${renderTex(info.endBehaviorTex)}</div>
          </div>
          <div class="fn-spec-cell">
            <span class="fn-spec-label">Symmetry</span>
            <div class="fn-spec-val ${info.symmetry === "Neither" ? "muted" : "pos"}">${esc(info.symmetry)}</div>
          </div>
        </div>
      </div>
    `;
  }

  function renderFuncSecantCardHtml(compiled) {
    if (!state.func.showSecant) return "";
    const active = compiled.find((c) => c.id === state.func.activeId && c.evalFn) || compiled.find((c) => c.visible && c.evalFn);
    if (!active) return "";
    const info = E.analyzeFreeExpression(active, state.func.evalX, state.func.dqH);
    const pct = ((info.dh + 2) / 4) * 100;
    return `
      <div class="card">
        <div class="card-header" style="margin-bottom:12px;">
          <h2 class="card-title">Difference quotient &amp; secant line (§2.8)</h2>
          <span class="mono-inline" id="dq-slope-readout">x₀ = ${E.formatNumberClean(info.x0, 2)} · Secant = ${E.formatNumberClean(info.secantSlope, 4)} · f'(x₀) ≈ ${E.formatNumberClean(info.tangentEst, 4)}</span>
        </div>
        <div class="grid-2">
          <div class="dq-scrubber">
            <div class="dq-scrubber-head">
              <span class="param-label">Scrub h → 0</span>
              <span class="dq-readout" id="dq-h-badge">h = ${E.formatNumberClean(info.dh, 2)}</span>
            </div>
            <div class="dq-track" id="dq-h-track" role="slider" tabindex="0" aria-label="Difference quotient step h" aria-valuemin="-2" aria-valuemax="2" aria-valuenow="${info.dh}">
              <div class="dq-rail">
                <div class="dq-fill" id="dq-h-fill" style="left:${Math.min(50, pct)}%;width:${Math.abs(pct - 50)}%"></div>
                <div class="dq-zero-mark"></div>
              </div>
              <div class="dq-thumb" id="dq-h-thumb" style="left:${pct}%"></div>
              <div class="dq-ticks">
                ${[-2, -1.5, -1, -0.5, 0, 0.5, 1, 1.5, 2].map((v) => {
                  const p = ((v + 2) / 4) * 100;
                  const major = Number.isInteger(v);
                  const lbl = v > 0 ? `+${v}` : String(v);
                  return `<div class="dq-tick${major ? " major" : ""}" style="left:${p}%">${major ? `<span class="dq-tick-label" data-dq-snap="${v}">${lbl}</span>` : ""}</div>`;
                }).join("")}
              </div>
            </div>
          </div>
          <div class="data-table-wrap">
            <table class="data-table">
              <thead><tr><th>Step h</th><th class="mono">(f(x₀+h) − f(x₀)) / h</th></tr></thead>
              <tbody id="dq-table-body">
                ${info.dqTable.map((row) => `<tr><td class="mono">${row.h}</td><td class="mono">${E.formatNumberClean(row.slope, 5)}</td></tr>`).join("")}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  function paintEmptyGridCanvas(canvasId, xMin = -8, xMax = 8, yMin = -6, yMax = 6) {
    const canvas = document.getElementById(canvasId);
    const setup = setupHiDPICanvas(canvas);
    if (!setup) return;
    const { ctx, w, h } = setup;
    const C = getThemeColors();
    drawGridAndAxes(ctx, w, h, xMin, xMax, yMin, yMax, C, 2, 2);
  }

  function renderExprMathDisplay(raw, caretPos, placeholder) {
    const s = String(raw || "");
    if (!s) {
      const caret = caretPos !== null ? `<span class="katex-caret"></span>` : "";
      return `${caret}<span class="expr-placeholder">${esc(placeholder)}</span>`;
    }
    const tex = E.partialExprToTex(s, caretPos);
    return renderTex(tex, false, true);
  }

  function syncExprMathField(id) {
    const inp = document.querySelector(`[data-expr-input="${id}"]`);
    const disp = document.querySelector(`[data-expr-display="${id}"]`);
    if (!inp || !disp) return;
    const focused = document.activeElement === inp;
    const selAll = focused && inp.value.length > 0 && inp.selectionStart === 0 && inp.selectionEnd === inp.value.length;
    const caretPos = focused ? (inp.selectionStart ?? inp.value.length) : null;
    disp.classList.toggle("is-all-selected", selAll);
    disp.innerHTML = renderExprMathDisplay(inp.value, caretPos, inp.dataset.placeholder || "Type a function...");
    // Keep caret smoothly scrolled into view for long formulas
    if (focused) {
      const caretEl = disp.querySelector(".katex-caret");
      if (caretEl) {
        const field = disp.parentElement;
        if (field) {
          const cr = caretEl.getBoundingClientRect();
          const fr = field.getBoundingClientRect();
          if (cr.right > fr.right - 8) field.scrollLeft += (cr.right - fr.right + 20);
          else if (cr.left < fr.left + 8) field.scrollLeft -= (fr.left - cr.left + 20);
        }
      }
    }
  }

  function refreshDesmosLive() {
    const meta = paintDesmosCanvas();
    const { compiled, freeParams } = E.compileExpressionList(state.func.exprs, state.func.params);
    for (const c of compiled) {
      syncExprMathField(c.id);
      const errDot = document.querySelector(`[data-expr-err="${c.id}"]`);
      if (errDot) {
        const inp = document.querySelector(`[data-expr-input="${c.id}"]`);
        const isTyping = document.activeElement === inp;
        const showErr = Boolean(c.error && !c.empty && !isTyping);
        errDot.hidden = !showErr;
        if (showErr) errDot.title = c.error;
      }
    }
    // Sync parameter sliders only if the detected parameter names changed
    const paramsHost = document.getElementById("expr-params-host");
    if (paramsHost) {
      const key = freeParams.join(",");
      if (paramsHost.dataset.paramKey !== key) {
        paramsHost.dataset.paramKey = key;
        paramsHost.innerHTML = renderParamSlidersHtml(freeParams);
        bindParamSliders();
      }
    }
    const statsHost = document.getElementById("func-stats-host");
    if (statsHost) statsHost.innerHTML = renderFuncStatsHtml(compiled, meta?.keyPts || []);
    if (state.func.showSecant) {
      const active = compiled.find((c) => c.id === state.func.activeId && c.evalFn) || compiled.find((c) => c.visible && c.evalFn);
      if (active) {
        const info = E.analyzeFreeExpression(active, state.func.evalX, state.func.dqH);
        const sr = document.getElementById("dq-slope-readout");
        if (sr) sr.textContent = `x₀ = ${E.formatNumberClean(info.x0, 2)} · Secant = ${E.formatNumberClean(info.secantSlope, 4)} · f'(x₀) ≈ ${E.formatNumberClean(info.tangentEst, 4)}`;
        const tb = document.getElementById("dq-table-body");
        if (tb) tb.innerHTML = info.dqTable.map((row) => `<tr><td class="mono">${row.h}</td><td class="mono">${E.formatNumberClean(row.slope, 5)}</td></tr>`).join("");
      }
    }
  }

  function renderFunctionsMode() {
    const f = state.func;
    const palette = getCurveColors();
    const { compiled, freeParams } = E.compileExpressionList(f.exprs, f.params);

    const rowsHtml = compiled.map((c, idx) => {
      const col = palette[c.colorIdx % palette.length];
      const isAct = c.id === f.activeId;
      const ph = "Expression";
      return `
        <div class="expr-row${isAct ? " active" : ""}" data-expr-row="${c.id}">
          <div class="expr-gutter">
            <span class="expr-idx">${idx + 1}</span>
            <button type="button" class="expr-vis-btn${c.visible ? "" : " hidden-curve"}" style="color:${col}" data-expr-vis="${c.id}" aria-label="Toggle visibility"></button>
          </div>
          <div class="expr-body">
            <div class="expr-math-field">
              <div class="expr-math-display" data-expr-display="${c.id}">${renderExprMathDisplay(c.raw, null, ph)}</div>
              <input type="text" class="expr-native-input" data-expr-input="${c.id}" data-placeholder="${esc(ph)}" value="${esc(c.raw)}" aria-label="Expression ${idx + 1}" autocomplete="off" spellcheck="false">
            </div>
            <span class="expr-err-dot" data-expr-err="${c.id}" title="${esc(c.error || "")}" ${c.error && !c.empty ? "" : "hidden"}>!</span>
            ${f.exprs.length > 1 ? `<button type="button" class="expr-del-btn" data-expr-del="${c.id}" aria-label="Delete expression">×</button>` : ""}
          </div>
        </div>
      `;
    }).join("");

    const html = `
      <div class="desmos-shell">
        <aside class="expr-panel">
          <div class="expr-panel-head">
            <span class="expr-panel-title">Expressions</span>
            <div class="segmented" role="group" aria-label="Secant overlay">
              <button type="button" class="seg-btn${!f.showSecant ? " active" : ""}" data-action="secant-off">Graph</button>
              <button type="button" class="seg-btn${f.showSecant ? " active" : ""}" data-action="secant-on">Secant</button>
            </div>
          </div>
          <div class="expr-list" id="expr-list">${rowsHtml}</div>
          <div id="expr-params-host" data-param-key="${esc(freeParams.join(","))}">${renderParamSlidersHtml(freeParams)}</div>
          <div class="expr-footer">
            <button type="button" class="expr-add-btn" data-action="expr-add">+ Add expression</button>
          </div>
        </aside>

        <div class="desmos-viewport">
          <canvas class="desmos-canvas" id="desmos-canvas"></canvas>
          <div class="canvas-hover-pill" id="desmos-hover-pill"></div>
          <div class="desmos-zoom-bar">
            <button type="button" class="desmos-zoom-btn" data-desmos-zoom="in" aria-label="Zoom in">+</button>
            <button type="button" class="desmos-zoom-btn" data-desmos-zoom="out" aria-label="Zoom out">−</button>
            <button type="button" class="desmos-zoom-btn" data-desmos-zoom="reset" aria-label="Reset view">
              <svg viewBox="0 0 24 24"><path d="M3 10.5L12 3l9 7.5"/><path d="M5 9.5V20h14V9.5"/></svg>
            </button>
          </div>
        </div>
      </div>

      <div id="func-secant-host">${renderFuncSecantCardHtml(compiled)}</div>
      <div id="func-stats-host"></div>
    `;

    return {
      html,
      afterRender: () => {
        const meta = paintDesmosCanvas();
        bindDesmosCanvas();
        bindParamSliders();
        if (f.showSecant) bindDqScrubber();
        const statsHost = document.getElementById("func-stats-host");
        if (statsHost) statsHost.innerHTML = renderFuncStatsHtml(compiled, meta?.keyPts || []);
      }
    };
  }

  function updateDqLive(rawVal) {
    let v = Math.max(-2, Math.min(2, Number(rawVal)));
    if (Math.abs(v) < 0.01) v = v < 0 ? -0.01 : 0.01;
    v = Math.round(v * 100) / 100;
    state.func.dqH = v;
    const pct = ((v + 2) / 4) * 100;
    const fill = document.getElementById("dq-h-fill");
    const thumb = document.getElementById("dq-h-thumb");
    const track = document.getElementById("dq-h-track");
    if (fill) { fill.style.left = `${Math.min(50, pct)}%`; fill.style.width = `${Math.abs(pct - 50)}%`; }
    if (thumb) thumb.style.left = `${pct}%`;
    if (track) track.setAttribute("aria-valuenow", String(v));
    const b = document.getElementById("dq-h-badge");
    if (b) b.textContent = `h = ${E.formatNumberClean(v, 2)}`;
    refreshDesmosLive();
  }

  function bindDqScrubber() {
    const track = document.getElementById("dq-h-track");
    if (!track || track.dataset.bound) return;
    track.dataset.bound = "1";
    const setFromClientX = (clientX, fine = false) => {
      const rect = track.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      const raw = -2 + ratio * 4;
      const step = fine ? 0.01 : 0.05;
      let snapped = Math.round(raw / step) * step;
      if (Math.abs(snapped) < 0.01) snapped = raw < 0 ? -0.01 : 0.01;
      if (Math.abs(snapped - state.func.dqH) >= 0.005) updateDqLive(snapped);
    };
    let dragging = false;
    track.addEventListener("pointerdown", (ev) => {
      const snapEl = ev.target.closest("[data-dq-snap]");
      if (snapEl) {
        const targetV = Number(snapEl.dataset.dqSnap);
        updateDqLive(targetV === 0 ? (state.func.dqH < 0 ? -0.01 : 0.01) : targetV);
        return;
      }
      dragging = true;
      track.classList.add("dragging");
      track.setPointerCapture(ev.pointerId);
      setFromClientX(ev.clientX, ev.shiftKey);
    });
    track.addEventListener("pointermove", (ev) => { if (dragging) setFromClientX(ev.clientX, ev.shiftKey); });
    const end = () => { dragging = false; track.classList.remove("dragging"); };
    track.addEventListener("pointerup", end);
    track.addEventListener("pointercancel", end);
    track.addEventListener("keydown", (ev) => {
      const step = ev.shiftKey ? 0.01 : 0.05;
      if (ev.key === "ArrowLeft" || ev.key === "ArrowDown") {
        ev.preventDefault();
        let next = state.func.dqH - step;
        if (Math.abs(next) < 0.009) next = -step;
        updateDqLive(next);
      } else if (ev.key === "ArrowRight" || ev.key === "ArrowUp") {
        ev.preventDefault();
        let next = state.func.dqH + step;
        if (Math.abs(next) < 0.009) next = step;
        updateDqLive(next);
      } else if (ev.key === "Home") {
        ev.preventDefault();
        updateDqLive(-2);
      } else if (ev.key === "End") {
        ev.preventDefault();
        updateDqLive(2);
      }
    });
  }

  // ---- Shared Free-Form Real-Time KaTeX Input Bar (Algebra, Polynomials, Rationals) ----
  function renderFreeMathCardHtml({ tool, raw, placeholder, badge }) {
    return `
      <div class="free-math-card">
        <div class="free-math-row">
          <svg class="free-math-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
          <div class="free-math-field">
            <div class="free-math-display" data-free-display="${esc(tool)}">${renderExprMathDisplay(raw, null, placeholder)}</div>
            <input type="text" class="expr-native-input" data-free-input="${esc(tool)}" data-placeholder="${esc(placeholder)}" value="${esc(raw)}" aria-label="${esc(placeholder)}" autocomplete="off" spellcheck="false">
          </div>
          <div class="free-math-meta">
            <span class="free-math-badge" data-free-badge="${esc(tool)}" ${badge ? "" : "hidden"}>${esc(badge || "")}</span>
            <button type="button" class="free-math-clear" data-free-clear="${esc(tool)}" aria-label="Clear expression" ${raw ? "" : "hidden"}>×</button>
          </div>
        </div>
      </div>
    `;
  }

  function syncFreeMathField(tool) {
    const inp = document.querySelector(`[data-free-input="${tool}"]`);
    const disp = document.querySelector(`[data-free-display="${tool}"]`);
    if (!inp || !disp) return;
    const focused = document.activeElement === inp;
    const selAll = focused && inp.value.length > 0 && inp.selectionStart === 0 && inp.selectionEnd === inp.value.length;
    const caretPos = focused ? (inp.selectionStart ?? inp.value.length) : null;
    disp.classList.toggle("is-all-selected", selAll);
    disp.innerHTML = renderExprMathDisplay(inp.value, caretPos, inp.dataset.placeholder || "Type math...");
    const clr = document.querySelector(`[data-free-clear="${tool}"]`);
    if (clr) clr.hidden = !inp.value;
    if (focused) {
      const caretEl = disp.querySelector(".katex-caret");
      if (caretEl) {
        const field = disp.parentElement;
        if (field) {
          const cr = caretEl.getBoundingClientRect();
          const fr = field.getBoundingClientRect();
          if (cr.right > fr.right - 8) field.scrollLeft += (cr.right - fr.right + 24);
          else if (cr.left < fr.left + 8) field.scrollLeft -= (fr.left - cr.left + 24);
        }
      }
    }
  }

  function renderAlgebraResultsHtml(res) {
    if (!res || res.empty) {
      return `
        <div class="stat-row">
          <div class="stat-card"><span class="stat-label">Statement</span><div class="stat-value sm skel-val">—</div></div>
          <div class="stat-card"><span class="stat-label">Classification</span><div class="stat-value sm skel-val">—</div></div>
          <div class="stat-card"><span class="stat-label">Exact solution</span><div class="stat-value sm skel-val">—</div></div>
        </div>
        <div class="card">
          ${methodStripHtml("algebra")}
          <div class="step-list">
            <div class="step-card skel-step"><div class="step-header"><span class="step-num">1</span><span class="step-title skel-val">Derivation</span></div><div class="step-body skel-val">—</div></div>
            <div class="step-card skel-step"><div class="step-header"><span class="step-num">2</span><span class="step-title skel-val">Solution</span></div><div class="step-body skel-val">—</div></div>
          </div>
        </div>
      `;
    }
    if (res.error) return `<div class="info-banner">${esc(res.error)}</div>`;
    let statsHtml = "";
    if (res.kind === "quad") {
      statsHtml = `
        <div class="stat-row">
          <div class="stat-card"><span class="stat-label">Equation</span><div class="stat-value sm">${renderTex(res.eqTex)}</div></div>
          <div class="stat-card"><span class="stat-label">Discriminant Δ</span><div class="stat-value accent">${res.disc}</div><span class="stat-note">${esc(res.rootType)}</span></div>
          <div class="stat-card"><span class="stat-label">Exact solutions</span><div class="stat-value sm pos">${renderTex(res.rootsTex)}</div></div>
        </div>`;
    } else if (res.kind === "radical") {
      statsHtml = `
        <div class="stat-row">
          <div class="stat-card"><span class="stat-label">Equation</span><div class="stat-value sm">${renderTex(res.eqTex)}</div></div>
          <div class="stat-card"><span class="stat-label">Valid solutions</span><div class="stat-value sm pos">${renderTex(res.solTex)}</div></div>
          <div class="stat-card"><span class="stat-label">Extraneous rejected</span><div class="stat-value sm ${res.extraneous.length ? "neg" : ""}">${renderTex(res.extTex)}</div></div>
        </div>`;
    } else if (res.kind === "abs") {
      statsHtml = `
        <div class="stat-row">
          <div class="stat-card"><span class="stat-label">Statement</span><div class="stat-value sm">${renderTex(res.eqTex)}</div></div>
          <div class="stat-card"><span class="stat-label">Classification</span><div class="stat-value sm">${esc(res.status)}</div></div>
          <div class="stat-card"><span class="stat-label">Solution</span><div class="stat-value sm accent">${renderTex(res.solTex)}</div></div>
        </div>`;
    } else if (res.kind === "complex") {
      statsHtml = `
        <div class="stat-row">
          <div class="stat-card"><span class="stat-label">Standard form a + bi</span><div class="stat-value sm accent">${renderTex(res.resultTex)}</div></div>
          <div class="stat-card"><span class="stat-label">Real / Imaginary</span><div class="stat-value sm">${renderTex(`\\operatorname{Re} = ${res.reTex},\\; \\operatorname{Im} = ${res.imTex}`)}</div></div>
          <div class="stat-card"><span class="stat-label">Modulus |z|</span><div class="stat-value sm pos">${renderTex(res.modulusTex)}</div></div>
        </div>`;
    } else if (res.kind === "expr") {
      statsHtml = `
        <div class="stat-row">
          <div class="stat-card"><span class="stat-label">Expanded form</span><div class="stat-value sm accent">${renderTex(res.stdTex)}</div></div>
          <div class="stat-card"><span class="stat-label">Exact zeros</span><div class="stat-value sm pos">${renderTex(res.zerosTex)}</div></div>
        </div>`;
    } else {
      statsHtml = `
        <div class="stat-row">
          <div class="stat-card"><span class="stat-label">Statement</span><div class="stat-value sm">${renderTex(res.eqTex)}</div></div>
          <div class="stat-card"><span class="stat-label">Solution</span><div class="stat-value sm accent">${renderTex(res.solTex)}</div></div>
        </div>`;
    }
    return `
      ${statsHtml}
      <div class="card">
        ${methodStripHtml("algebra")}
        ${stepsListHtml(res.steps)}
      </div>
    `;
  }

  function renderAlgebraMode() {
    const res = E.solveFreeAlgebra(state.alg.raw, state.fmt);
    return {
      html: `
        ${renderFreeMathCardHtml({
          tool: "alg",
          raw: state.alg.raw,
          placeholder: "Equation, inequality, or complex expression",
          badge: (res.empty || res.error) ? "" : res.badge
        })}
        <div id="alg-results-host" style="display:flex;flex-direction:column;gap:20px;">${renderAlgebraResultsHtml(res)}</div>
      `
    };
  }

  function renderGeometryResultsHtml(res) {
    if (!res || res.empty) {
      return `
        <div class="stat-row">
          <div class="stat-card"><span class="stat-label">Standard form</span><div class="stat-value sm skel-val">—</div></div>
          <div class="stat-card"><span class="stat-label">Key feature</span><div class="stat-value sm skel-val">—</div></div>
          <div class="stat-card"><span class="stat-label">Classification</span><div class="stat-value sm skel-val">—</div></div>
        </div>
        <div class="card">
          ${methodStripHtml("geometry")}
          <div class="grid-asymmetric">
            <div class="canvas-shell"><canvas class="drafting-canvas" id="geo-canvas"></canvas></div>
            <div class="step-list">
              <div class="step-card skel-step"><div class="step-header"><span class="step-num">1</span><span class="step-title skel-val">Equation &amp; form</span></div><div class="step-body skel-val">—</div></div>
              <div class="step-card skel-step"><div class="step-header"><span class="step-num">2</span><span class="step-title skel-val">Geometry</span></div><div class="step-body skel-val">—</div></div>
            </div>
          </div>
        </div>
      `;
    }
    if (res.error) return `<div class="info-banner">${esc(res.error)}</div>`;
    let stats = "";
    if (res.kind === "circle") {
      stats = `
        <div class="stat-row">
          <div class="stat-card"><span class="stat-label">Standard form</span><div class="stat-value sm accent">${renderTex(res.stdTex)}</div></div>
          <div class="stat-card"><span class="stat-label">Center (h, k)</span><div class="stat-value sm">${renderTex(`(${res.h.tex(state.fmt)}, ${res.k.tex(state.fmt)})`)}</div></div>
          <div class="stat-card"><span class="stat-label">Radius &amp; type</span><div class="stat-value sm ${res.r2.isPos() ? "pos" : "neg"}">${renderTex(res.radiusTex)}</div><span class="stat-note">${esc(res.classification)}</span></div>
          ${res.hasExt ? `<div class="stat-card"><span class="stat-label">Ext. point min / max dist</span><div class="stat-value sm">${Number.isFinite(res.minDist) ? `${E.formatNumberClean(res.minDist, 3)} / ${E.formatNumberClean(res.maxDist, 3)}` : "—"}</div></div>` : ""}
        </div>`;
    } else if (res.isLineEq) {
      stats = `
        <div class="stat-row">
          <div class="stat-card"><span class="stat-label">Slope-intercept</span><div class="stat-value sm accent">${renderTex(res.lineSlopeIntTex)}</div></div>
          <div class="stat-card"><span class="stat-label">Standard form</span><div class="stat-value sm">${renderTex(res.lineStdTex)}</div></div>
          <div class="stat-card"><span class="stat-label">Slope m</span><div class="stat-value sm pos">${res.mFrac ? renderTex(res.mFrac.tex(state.fmt)) : "Undefined"}</div></div>
          ${res.hasP3 ? `<div class="stat-card"><span class="stat-label">Perpendicular via P₃</span><div class="stat-value sm">${renderTex(res.perpTex)}</div></div>` : ""}
        </div>`;
    } else {
      stats = `
        <div class="stat-row">
          <div class="stat-card"><span class="stat-label">Distance &amp; midpoint</span><div class="stat-value sm accent">${renderTex(res.distTex)}</div><span class="stat-note">M = ${renderTex(`(${res.midX.tex(state.fmt)}, ${res.midY.tex(state.fmt)})`)}</span></div>
          <div class="stat-card"><span class="stat-label">Line P₁P₂</span><div class="stat-value sm">${renderTex(res.lineSlopeIntTex)}</div><span class="stat-note">${renderTex(res.lineStdTex)}</span></div>
          ${res.hasP3 ? `
            <div class="stat-card"><span class="stat-label">Perpendicular via P₃</span><div class="stat-value sm">${renderTex(res.perpTex)}</div></div>
            <div class="stat-card"><span class="stat-label">ΔP₁P₂P₃ check</span><div class="stat-value sm ${res.isRightTri ? "pos" : ""}">${res.isRightTri ? "Right triangle" : "Not right"}</div></div>
          ` : `<div class="stat-card"><span class="stat-label">Slope m</span><div class="stat-value sm pos">${res.mFrac ? renderTex(res.mFrac.tex(state.fmt)) : "Undefined"}</div></div>`}
        </div>`;
    }
    const legendItems = res.kind === "circle"
      ? `<span class="legend-item"><span class="legend-dot" style="background:var(--accent)"></span>Circle</span>${res.hasExt ? `<span class="legend-item"><span class="legend-dot" style="background:var(--pos)"></span>Point P</span>` : ""}`
      : `<span class="legend-item"><span class="legend-dot" style="background:var(--accent)"></span>Line</span>${res.hasP3 ? `<span class="legend-item"><span class="legend-dot" style="background:var(--pos)"></span>P₃ / Parallel</span><span class="legend-item"><span class="legend-dot" style="background:var(--warn)"></span>Perpendicular</span>` : ""}`;
    return `
      ${stats}
      <div class="card">
        ${methodStripHtml("geometry")}
        <div class="grid-asymmetric">
          <div class="canvas-shell">
            <canvas class="drafting-canvas" id="geo-canvas"></canvas>
            <div class="canvas-legend"><div class="legend-items">${legendItems}</div></div>
          </div>
          <div>${stepsListHtml(res.steps)}</div>
        </div>
      </div>
    `;
  }

  function renderGeometryMode() {
    const res = E.solveFreeGeometry(state.geo.raw, state.fmt);
    return {
      html: `
        ${renderFreeMathCardHtml({
          tool: "geo",
          raw: state.geo.raw,
          placeholder: "Circle equation, line, or points",
          badge: (res.empty || res.error) ? "" : res.badge
        })}
        <div id="geo-results-host" style="display:flex;flex-direction:column;gap:20px;">${renderGeometryResultsHtml(res)}</div>
      `,
      afterRender: () => {
        if (res.empty) paintEmptyGridCanvas("geo-canvas", -8, 8, -8, 8);
        else if (!res.error) paintGeometryCanvas(res);
      }
    };
  }

  function renderPolynomialResultsHtml(res) {
    const p = state.poly;
    if (!res || res.empty) {
      return `
        <div class="stat-row">
          <div class="stat-card"><span class="stat-label">Standard form</span><div class="stat-value sm skel-val">—</div></div>
          <div class="stat-card"><span class="stat-label">Exact zeros</span><div class="stat-value sm skel-val">—</div></div>
          <div class="stat-card"><span class="stat-label">Remainder</span><div class="stat-value sm skel-val">—</div></div>
          <div class="stat-card"><span class="stat-label">y-intercept</span><div class="stat-value sm skel-val">—</div></div>
        </div>
        <div class="card">
          ${methodStripHtml("polynomials")}
          <div class="tabs">
            <button type="button" class="tab-btn${p.tab === "graph" ? " active" : ""}" data-subtab="poly.tab:graph">Graph &amp; end behavior</button>
            <button type="button" class="tab-btn${p.tab === "synthetic" ? " active" : ""}" data-subtab="poly.tab:synthetic">Synthetic division</button>
            <button type="button" class="tab-btn${p.tab === "longdiv" ? " active" : ""}" data-subtab="poly.tab:longdiv">Long division</button>
            <button type="button" class="tab-btn${p.tab === "zeros" ? " active" : ""}" data-subtab="poly.tab:zeros">Rational Zero &amp; Descartes</button>
          </div>
          <div class="grid-asymmetric">
            <div class="canvas-shell"><canvas class="drafting-canvas" id="poly-canvas"></canvas></div>
            <div class="data-table-wrap">
              <table class="data-table">
                <tbody>
                  <tr><th>Degree</th><td class="skel-val">—</td></tr>
                  <tr><th>Leading term</th><td class="skel-val">—</td></tr>
                  <tr><th>End behavior</th><td class="skel-val">—</td></tr>
                  <tr><th>IVT brackets</th><td class="skel-val">—</td></tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      `;
    }
    if (res.error) return `<div class="info-banner">${esc(res.error)}</div>`;
    return `
      <div class="stat-row">
        <div class="stat-card"><span class="stat-label">Standard form (deg ${res.deg})</span><div class="stat-value sm accent">${renderTex(res.polyTex)}</div></div>
        <div class="stat-card"><span class="stat-label">Exact zeros</span><div class="stat-value sm">${renderTex(res.zerosSummaryTex)}</div></div>
        <div class="stat-card"><span class="stat-label">Remainder f(${res.syn.c.str(state.fmt)})</span><div class="stat-value sm ${res.syn.remainder.isZero() ? "pos" : ""}">${renderTex(res.syn.remainder.tex(state.fmt))}</div><span class="stat-note">${res.syn.remainder.isZero() ? "Exact factor" : "Non-zero remainder"}</span></div>
        <div class="stat-card"><span class="stat-label">y-intercept</span><div class="stat-value sm">${renderTex(`(0, ${res.yInt.tex(state.fmt)})`)}</div></div>
      </div>

      <div class="card">
        ${methodStripHtml("polynomials")}
        <div class="tabs">
          <button type="button" class="tab-btn${p.tab === "graph" ? " active" : ""}" data-subtab="poly.tab:graph">Graph &amp; end behavior</button>
          <button type="button" class="tab-btn${p.tab === "synthetic" ? " active" : ""}" data-subtab="poly.tab:synthetic">Synthetic division</button>
          <button type="button" class="tab-btn${p.tab === "longdiv" ? " active" : ""}" data-subtab="poly.tab:longdiv">Long division</button>
          <button type="button" class="tab-btn${p.tab === "zeros" ? " active" : ""}" data-subtab="poly.tab:zeros">Rational Zero &amp; Descartes</button>
        </div>

        ${p.tab === "graph" ? `
          <div class="grid-asymmetric">
            <div class="canvas-shell">
              <canvas class="drafting-canvas" id="poly-canvas"></canvas>
              <div class="canvas-legend"><span>${renderTex(res.endBehaviorTex)}</span></div>
            </div>
            <div style="display:flex;flex-direction:column;gap:12px;">
              ${res.vertexInfo ? `
                <div class="info-banner pos">
                  <strong>Quadratic vertex form (§3.1):</strong>
                  <div style="margin-top:6px;">${renderTex(res.vertexInfo.vfTex)}</div>
                  <div style="margin-top:6px;">Opens ${res.vertexInfo.opening} · ${res.vertexInfo.extLabel} ${renderTex(res.vertexInfo.k.tex(state.fmt))} at ${renderTex(res.vertexInfo.axisTex)} · Range ${renderTex(res.vertexInfo.rangeTex)}</div>
                </div>
              ` : ""}
              ${res.hasExplicitDiv ? `
                <div class="info-banner">
                  <strong>Quotient &amp; remainder:</strong>
                  <div style="margin-top:6px;">${renderTex(`${E.formatPolyTex(res.ldiv.quotient, "x", state.fmt)} + \\frac{${E.formatPolyTex(res.ldiv.remainder, "x", state.fmt)}}{${res.divTex}}`)}</div>
                </div>
              ` : ""}
              <div class="info-banner">
                <strong>IVT integer sign-change brackets (§3.2):</strong>
                <div style="margin-top:6px;">${res.ivtBrackets.length ? res.ivtBrackets.map((b) => `[${b.a}, ${b.b}]`).join(", ") : "No integer sign changes in [-6, 6]"}</div>
              </div>
            </div>
          </div>
        ` : p.tab === "synthetic" ? `
          ${res.rationalRoots && res.rationalRoots.length > 1 ? `
            <div class="segmented" style="margin-bottom:12px;">
              ${res.rationalRoots.map((rt) => {
                const sVal = rt.str();
                const isAct = sVal === res.syn.c.str();
                return `<button type="button" class="seg-btn${isAct ? " active" : ""}" data-set="poly.customSynC:${esc(sVal)}">c = ${esc(rt.str(state.fmt))}</button>`;
              }).join("")}
            </div>
          ` : ""}
          <div class="mono-block" style="margin-bottom:16px;">
            <table class="synthetic-table">
              <tr><td class="syn-c">${res.syn.c.str(state.fmt)}</td>${res.syn.top.map((v) => `<td>${v.str(state.fmt)}</td>`).join("")}</tr>
              <tr><td></td>${res.syn.mid.map((v, i) => `<td>${i === 0 ? "" : v.str(state.fmt)}</td>`).join("")}</tr>
              <tr class="syn-bar"><td></td>${res.syn.bot.map((v, i) => `<td${i === res.syn.bot.length - 1 ? ' class="syn-rem"' : ""}>${v.str(state.fmt)}</td>`).join("")}</tr>
            </table>
          </div>
          <div class="formula-readout" style="margin-bottom:16px;">
            ${renderTex(`q(x) = ${E.formatPolyTex(res.syn.quotient, "x", state.fmt)}, \\qquad R = ${res.syn.remainder.tex(state.fmt)}`)}
          </div>
          ${stepperHtml(res.syn.steps)}
        ` : p.tab === "longdiv" ? `
          <div class="formula-readout" style="margin-bottom:16px;">
            ${renderTex(`\\frac{${E.formatPolyTex(res.P, "x", state.fmt)}}{${E.formatPolyTex(res.D, "x", state.fmt)}} = ${E.formatPolyTex(res.ldiv.quotient, "x", state.fmt)} + \\frac{${E.formatPolyTex(res.ldiv.remainder, "x", state.fmt)}}{${E.formatPolyTex(res.D, "x", state.fmt)}}`)}
          </div>
          ${stepperHtml(res.ldiv.steps.map((s) => ({
            title: `Step ${s.index}: Quotient term ${s.qCoeff.str(state.fmt)}${s.qPow ? `x^${s.qPow}` : ""}`,
            tex: `\\text{Subtract } ${E.formatPolyTex(s.subPoly, "x", state.fmt)} \\implies \\text{Remainder } ${E.formatPolyTex(s.remPoly, "x", state.fmt)}`
          })))}
        ` : `
          <div class="grid-2">
            <div class="info-banner">
              <strong>Rational Zero candidates (±p/q):</strong>
              <div style="margin-top:8px;">${res.candidates.length ? renderTex(res.candidates.slice(0, 24).map((f) => f.tex()).join(",\\; ")) : "None (integer lead/const required)"}</div>
            </div>
            <div class="info-banner">
              <strong>Descartes' Rule of Signs:</strong>
              <div style="margin-top:8px;">Positive real zeros: <strong>${res.descartes.pos.possible.join(" or ")}</strong> (${res.descartes.pos.variations} sign changes)</div>
              <div style="margin-top:4px;">Negative real zeros: <strong>${res.descartes.neg.possible.join(" or ")}</strong> (${res.descartes.neg.variations} sign changes)</div>
            </div>
          </div>
        `}
      </div>
    `;
  }

  function renderPolynomialsMode() {
    const p = state.poly;
    const res = E.solveFreePolynomial(p.raw, p.customSynC, state.fmt);
    const badge = (res.empty || res.error) ? "" : (res.hasExplicitDiv ? `Division · deg ${res.deg}` : `Degree ${res.deg}`);
    return {
      html: `
        ${renderFreeMathCardHtml({
          tool: "poly",
          raw: p.raw,
          placeholder: "Polynomial or division",
          badge
        })}
        <div id="poly-results-host" style="display:flex;flex-direction:column;gap:20px;">${renderPolynomialResultsHtml(res)}</div>
      `,
      afterRender: () => {
        if (res.empty) paintEmptyGridCanvas("poly-canvas", -7, 7, -10, 10);
        else if (!res.error && p.tab === "graph") paintPolyCanvas(res);
      }
    };
  }

  function renderRationalResultsHtml(res) {
    const r = state.rat;
    if (!res || res.empty) {
      return `
        <div class="stat-row">
          <div class="stat-card"><span class="stat-label">Reduced form</span><div class="stat-value sm skel-val">—</div></div>
          <div class="stat-card"><span class="stat-label">Vertical asymptotes</span><div class="stat-value sm skel-val">—</div></div>
          <div class="stat-card"><span class="stat-label">Horizontal asymptote</span><div class="stat-value sm skel-val">—</div></div>
          <div class="stat-card"><span class="stat-label">Inequality</span><div class="stat-value sm skel-val">—</div></div>
        </div>
        <div class="card">
          ${methodStripHtml("rationals")}
          <div class="tabs">
            <button type="button" class="tab-btn${r.tab === "graph" ? " active" : ""}" data-subtab="rat.tab:graph">Graph &amp; 7-step summary</button>
            <button type="button" class="tab-btn${r.tab === "signchart" ? " active" : ""}" data-subtab="rat.tab:signchart">Sign chart (§3.6)</button>
            <button type="button" class="tab-btn${r.tab === "extrema" ? " active" : ""}" data-subtab="rat.tab:extrema">Discriminant f<sub>max</sub> / f<sub>min</sub></button>
          </div>
          <div class="grid-asymmetric">
            <div class="canvas-shell"><canvas class="drafting-canvas" id="rat-canvas"></canvas></div>
            <div class="data-table-wrap">
              <table class="data-table">
                <tbody>
                  <tr><th>1. Domain</th><td class="skel-val">—</td></tr>
                  <tr><th>2. y-intercept</th><td class="skel-val">—</td></tr>
                  <tr><th>3. x-intercepts</th><td class="skel-val">—</td></tr>
                  <tr><th>4. Holes</th><td class="skel-val">—</td></tr>
                  <tr><th>5. Asymptotes</th><td class="skel-val">—</td></tr>
                  <tr><th>6. Crossings</th><td class="skel-val">—</td></tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      `;
    }
    if (res.error) return `<div class="info-banner">${esc(res.error)}</div>`;
    const opLabel = res.ineqOp === ">=" ? "≥ 0" : res.ineqOp === "<=" ? "≤ 0" : `${res.ineqOp} 0`;
    return `
      <div class="stat-row">
        <div class="stat-card"><span class="stat-label">Reduced form</span><div class="stat-value sm accent">${renderTex(res.redTex)}</div></div>
        <div class="stat-card"><span class="stat-label">Vertical asymptotes</span><div class="stat-value sm ${res.vas.length ? "neg" : ""}">${res.vas.length ? renderTex(res.vas.map((v) => `x=${v.tex}`).join(",\\; ")) : "None"}</div><span class="stat-note">Holes: ${res.holes.length ? renderTex(res.holes.map((h) => h.tex).join(", ")) : "None"}</span></div>
        <div class="stat-card"><span class="stat-label">${esc(res.asymKind)} asymptote</span><div class="stat-value sm">${renderTex(res.asymTex)}</div><span class="stat-note">Crossings: ${res.crossings.length ? renderTex(res.crossings.map((c) => c.tex).join(", ")) : "None"}</span></div>
        <div class="stat-card"><span class="stat-label">Inequality (${opLabel})</span><div class="stat-value sm pos">${renderTex(res.ineqSolTex)}</div></div>
      </div>

      <div class="card">
        ${methodStripHtml("rationals")}
        <div class="tabs">
          <button type="button" class="tab-btn${r.tab === "graph" ? " active" : ""}" data-subtab="rat.tab:graph">Graph &amp; 7-step summary</button>
          <button type="button" class="tab-btn${r.tab === "signchart" ? " active" : ""}" data-subtab="rat.tab:signchart">Sign chart (§3.6)</button>
          <button type="button" class="tab-btn${r.tab === "extrema" ? " active" : ""}" data-subtab="rat.tab:extrema">Discriminant f<sub>max</sub> / f<sub>min</sub></button>
        </div>

        ${r.tab === "graph" ? `
          <div class="grid-asymmetric">
            <div class="canvas-shell">
              <canvas class="drafting-canvas" id="rat-canvas"></canvas>
              <div class="canvas-legend">
                <div class="legend-items">
                  <span class="legend-item"><span class="legend-dot" style="background:var(--accent)"></span>R(x)</span>
                  <span class="legend-item"><span class="legend-dot" style="background:var(--neg)"></span>VA</span>
                  <span class="legend-item"><span class="legend-dot" style="background:var(--warn)"></span>HA / SA</span>
                  <span class="legend-item"><span class="legend-dot" style="background:var(--pos)"></span>Crossing</span>
                </div>
              </div>
            </div>
            <div class="data-table-wrap">
              <table class="data-table">
                <tbody>
                  <tr><th>1. Domain</th><td>${renderTex(res.domainTex)}</td></tr>
                  <tr><th>2. y-intercept</th><td>${res.yInt ? renderTex(`(0, ${res.yInt.tex(state.fmt)})`) : "None (x = 0 excluded)"}</td></tr>
                  <tr><th>3. x-intercepts</th><td>${res.xInts.length ? renderTex(res.xInts.map((x) => `(${x.tex}, 0)`).join(",\\; ")) : "None"}</td></tr>
                  <tr><th>4. Holes</th><td>${res.holes.length ? renderTex(res.holes.map((h) => h.tex).join(",\\; ")) : "None"}</td></tr>
                  <tr><th>5. Asymptotes</th><td>${renderTex(res.asymTex)}</td></tr>
                  <tr><th>6. Crossings</th><td>${res.crossings.length ? renderTex(res.crossings.map((c) => c.tex).join(",\\; ")) : "None"}</td></tr>
                </tbody>
              </table>
            </div>
          </div>
        ` : r.tab === "signchart" ? `
          <div class="data-table-wrap">
            <table class="data-table">
              <thead><tr><th>Interval</th><th>Test point x</th><th>R(x)</th><th>Sign</th><th>Included?</th></tr></thead>
              <tbody>
                ${res.intervals.map((iv) => `
                  <tr>
                    <td>${renderTex(iv.labelTex)}</td>
                    <td class="mono">${E.formatNumberClean(iv.testX, 2)}</td>
                    <td class="mono">${E.formatNumberClean(iv.val, 3)}</td>
                    <td class="mono" style="font-weight:600;color:${iv.sign === "+" ? "var(--pos)" : "var(--neg)"}">${iv.sign}</td>
                    <td><span class="status-pill ${iv.ok ? "pos" : "neutral"}">${iv.ok ? "Yes" : "No"}</span></td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>
        ` : `
          ${res.discExtrema ? `
            <div class="info-banner pos" style="margin-bottom:12px;">
              <strong>Discriminant range method (§3.5):</strong> ${renderRichText(`Since $Q(x) > 0$ for all real $x$, setting $R(x) = a$ yields a quadratic in $x$ with $\\Delta(a) = ${res.discExtrema.deltaPolyTex} \\ge 0$.`)}
            </div>
            <div class="stat-row">
              <div class="stat-card"><span class="stat-label">Global minimum f<sub>min</sub></span><div class="stat-value sm accent">${renderTex(res.discExtrema.fMinTex)}</div><span class="stat-note">≈ ${E.formatNumberClean(res.discExtrema.fMinVal, 4)}</span></div>
              <div class="stat-card"><span class="stat-label">Global maximum f<sub>max</sub></span><div class="stat-value sm pos">${renderTex(res.discExtrema.fMaxTex)}</div><span class="stat-note">≈ ${E.formatNumberClean(res.discExtrema.fMaxVal, 4)}</span></div>
            </div>
          ` : `<div class="info-banner">Requires a positive quadratic denominator with no real poles.</div>`}
        `}
      </div>
    `;
  }

  function renderRationalsMode() {
    const r = state.rat;
    const res = E.solveFreeRational(r.raw, state.fmt);
    const badge = (res.empty || res.error) ? "" : (res.hasExplicitIneq ? `Inequality (${res.ineqOp === ">=" ? "≥" : res.ineqOp === "<=" ? "≤" : res.ineqOp})` : `${res.asymKind} asym.`);
    return {
      html: `
        ${renderFreeMathCardHtml({
          tool: "rat",
          raw: r.raw,
          placeholder: "Rational function or inequality",
          badge
        })}
        <div id="rat-results-host" style="display:flex;flex-direction:column;gap:20px;">${renderRationalResultsHtml(res)}</div>
      `,
      afterRender: () => {
        if (res.empty) paintEmptyGridCanvas("rat-canvas", -8, 8, -7, 7);
        else if (!res.error && r.tab === "graph") paintRationalCanvas(res);
      }
    };
  }

  function refreshFreeTool(tool) {
    syncFreeMathField(tool);
    if (tool === "alg") {
      const res = E.solveFreeAlgebra(state.alg.raw, state.fmt);
      const badge = document.querySelector('[data-free-badge="alg"]');
      if (badge) { badge.textContent = (res.empty || res.error) ? "" : res.badge; badge.hidden = Boolean(res.empty || res.error); }
      const host = document.getElementById("alg-results-host");
      if (host) host.innerHTML = renderAlgebraResultsHtml(res);
    } else if (tool === "geo") {
      const res = E.solveFreeGeometry(state.geo.raw, state.fmt);
      const badge = document.querySelector('[data-free-badge="geo"]');
      if (badge) { badge.textContent = (res.empty || res.error) ? "" : res.badge; badge.hidden = Boolean(res.empty || res.error); }
      const host = document.getElementById("geo-results-host");
      if (host) host.innerHTML = renderGeometryResultsHtml(res);
      if (res.empty) requestAnimationFrame(() => paintEmptyGridCanvas("geo-canvas", -8, 8, -8, 8));
      else if (!res.error) requestAnimationFrame(() => paintGeometryCanvas(res));
    } else if (tool === "poly") {
      const res = E.solveFreePolynomial(state.poly.raw, state.poly.customSynC, state.fmt);
      const badge = document.querySelector('[data-free-badge="poly"]');
      if (badge) {
        const b = (res.empty || res.error) ? "" : (res.hasExplicitDiv ? `Division · deg ${res.deg}` : `Degree ${res.deg}`);
        badge.textContent = b; badge.hidden = !b;
      }
      const host = document.getElementById("poly-results-host");
      if (host) host.innerHTML = renderPolynomialResultsHtml(res);
      if (res.empty) requestAnimationFrame(() => paintEmptyGridCanvas("poly-canvas", -7, 7, -10, 10));
      else if (!res.error && state.poly.tab === "graph") requestAnimationFrame(() => paintPolyCanvas(res));
    } else if (tool === "rat") {
      const res = E.solveFreeRational(state.rat.raw, state.fmt);
      const badge = document.querySelector('[data-free-badge="rat"]');
      if (badge) {
        const b = (res.empty || res.error) ? "" : (res.hasExplicitIneq ? `Inequality (${res.ineqOp === ">=" ? "≥" : res.ineqOp === "<=" ? "≤" : res.ineqOp})` : `${res.asymKind} asym.`);
        badge.textContent = b; badge.hidden = !b;
      }
      const host = document.getElementById("rat-results-host");
      if (host) host.innerHTML = renderRationalResultsHtml(res);
      if (res.empty) requestAnimationFrame(() => paintEmptyGridCanvas("rat-canvas", -8, 8, -7, 7));
      else if (!res.error && state.rat.tab === "graph") requestAnimationFrame(() => paintRationalCanvas(res));
    } else if (tool === "exp") {
      const res = E.solveFreeExpLog(state.exp.raw, state.fmt);
      const badge = document.querySelector('[data-free-badge="exp"]');
      if (badge) { badge.textContent = (res.empty || res.error) ? "" : res.badge; badge.hidden = Boolean(res.empty || res.error); }
      const host = document.getElementById("exp-results-host");
      if (host) host.innerHTML = renderExpLogResultsHtml(res);
    } else if (tool === "trig") {
      const res = E.solveFreeTrig(state.trig.raw, state.fmt);
      if (!res.empty && !res.error && res.kind === "unit") {
        state.trig.deg = res.deg;
        state.trig.r = res.rVal || 6;
      }
      const badge = document.querySelector('[data-free-badge="trig"]');
      if (badge) { badge.textContent = (res.empty || res.error) ? "" : res.badge; badge.hidden = Boolean(res.empty || res.error); }
      const host = document.getElementById("trig-results-host");
      if (host) host.innerHTML = renderTrigResultsHtml(res);
      if (res.empty) requestAnimationFrame(() => paintEmptyGridCanvas("unit-canvas", -1.5, 1.5, -1.5, 1.5));
      else if (!res.error && res.kind === "unit") requestAnimationFrame(() => paintUnitCircleCanvas(res));
      else if (!res.error && res.kind === "wave") requestAnimationFrame(() => paintWaveCanvas(res));
    } else if (tool === "atrig") {
      const res = E.solveFreeAnalyticTrig(state.atrig.raw, state.fmt);
      const badge = document.querySelector('[data-free-badge="atrig"]');
      if (badge) { badge.textContent = (res.empty || res.error) ? "" : res.badge; badge.hidden = Boolean(res.empty || res.error); }
      const host = document.getElementById("atrig-results-host");
      if (host) host.innerHTML = renderAnalyticResultsHtml(res);
    }
  }

  function renderExpLogResultsHtml(res) {
    if (!res || res.empty) {
      return `
        <div class="stat-row">
          <div class="stat-card"><span class="stat-label">Expression</span><div class="stat-value sm skel-val">—</div></div>
          <div class="stat-card"><span class="stat-label">Result</span><div class="stat-value sm skel-val">—</div></div>
          <div class="stat-card"><span class="stat-label">Domain check</span><div class="stat-value sm skel-val">—</div></div>
        </div>
        <div class="card">
          ${methodStripHtml("explog")}
          <div class="step-list">
            <div class="step-card skel-step"><div class="step-header"><span class="step-num">1</span><span class="step-title skel-val">Rewrite &amp; isolate</span></div><div class="step-body skel-val">—</div></div>
            <div class="step-card skel-step"><div class="step-header"><span class="step-num">2</span><span class="step-title skel-val">Solution</span></div><div class="step-body skel-val">—</div></div>
          </div>
        </div>
      `;
    }
    if (res.error) return `<div class="info-banner">${esc(res.error)}</div>`;
    let summary = "";
    if (res.kind === "inverse") {
      summary = `<div class="stat-row">
        <div class="stat-card"><span class="stat-label">Original f(x)</span><div class="stat-value sm">${renderTex(res.fTex)}</div></div>
        <div class="stat-card"><span class="stat-label">Exact inverse f⁻¹(x)</span><div class="stat-value sm accent">${renderTex(res.invTex)}</div></div>
      </div>`;
    } else if (res.kind === "log_eval") {
      summary = `<div class="stat-row">
        <div class="stat-card"><span class="stat-label">Expression</span><div class="stat-value sm">${renderTex(res.exprTex)}</div></div>
        <div class="stat-card"><span class="stat-label">Exact value</span><div class="stat-value sm pos">${renderTex(res.ansTex)}</div></div>
      </div>`;
    } else if (res.kind === "exp_eq") {
      summary = `<div class="stat-row">
        <div class="stat-card"><span class="stat-label">Equation</span><div class="stat-value sm">${renderTex(res.eqTex)}</div></div>
        <div class="stat-card"><span class="stat-label">Solution</span><div class="stat-value sm accent">${renderTex(res.solTex)}</div></div>
      </div>`;
    } else {
      summary = `<div class="stat-row">
        <div class="stat-card"><span class="stat-label">Log equation</span><div class="stat-value sm">${renderTex(res.eqTex)}</div></div>
        <div class="stat-card"><span class="stat-label">Valid solutions</span><div class="stat-value sm pos">${renderTex(res.solTex)}</div></div>
        <div class="stat-card"><span class="stat-label">Extraneous rejected</span><div class="stat-value sm ${res.extraneous && res.extraneous.length ? "neg" : ""}">${renderTex(res.extTex || "\\text{None}")}</div></div>
      </div>`;
    }
    return `
      ${summary}
      <div class="card">${methodStripHtml("explog")}${stepsListHtml(res.steps)}</div>
    `;
  }

  function renderExpLogMode() {
    const res = E.solveFreeExpLog(state.exp.raw, state.fmt);
    return {
      html: `
        ${renderFreeMathCardHtml({
          tool: "exp",
          raw: state.exp.raw,
          placeholder: "Log, exponential equation, or inverse function",
          badge: (res.empty || res.error) ? "" : res.badge
        })}
        <div id="exp-results-host" style="display:flex;flex-direction:column;gap:20px;">${renderExpLogResultsHtml(res)}</div>
      `
    };
  }

  function renderTrigResultsHtml(res) {
    if (!res || res.empty) {
      return `
        <div class="card">
          ${methodStripHtml("trig")}
          <div class="grid-asymmetric">
            <div class="canvas-shell"><canvas class="drafting-canvas" id="unit-canvas"></canvas></div>
            <div style="display:flex;flex-direction:column;gap:12px;">
              <div class="stat-row">
                <div class="stat-card"><span class="stat-label">Radians</span><div class="stat-value sm skel-val">—</div></div>
                <div class="stat-card"><span class="stat-label">Reference θ'</span><div class="stat-value sm skel-val">—</div></div>
              </div>
              <div class="data-table-wrap">
                <table class="data-table">
                  <thead><tr><th>Function</th><th>Exact value</th><th>Reciprocal</th><th>Exact value</th></tr></thead>
                  <tbody>
                    <tr><td class="mono">sin θ</td><td class="skel-val">—</td><td class="mono">csc θ</td><td class="skel-val">—</td></tr>
                    <tr><td class="mono">cos θ</td><td class="skel-val">—</td><td class="mono">sec θ</td><td class="skel-val">—</td></tr>
                    <tr><td class="mono">tan θ</td><td class="skel-val">—</td><td class="mono">cot θ</td><td class="skel-val">—</td></tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      `;
    }
    if (res.error) return `<div class="info-banner">${esc(res.error)}</div>`;

    if (res.kind === "unit") {
      return `
        <div class="card">
          ${methodStripHtml("trig")}
          <div class="grid-asymmetric">
            <div class="canvas-shell">
              <canvas class="drafting-canvas draggable" id="unit-canvas"></canvas>
              <div class="canvas-legend">
                <span class="mono-inline" id="unit-dms-quad">${esc(res.dmsStr)} · ${esc(res.quadrant)}</span>
              </div>
            </div>
            <div style="display:flex;flex-direction:column;gap:12px;">
              <div class="stat-row">
                <div class="stat-card"><span class="stat-label">Radians</span><div class="stat-value sm accent" id="unit-rad-val">${renderTex(res.radTex)}</div><span class="stat-note" id="unit-coterm-val">Coterm: ${renderTex(res.cotermRadTex)}</span></div>
                <div class="stat-card"><span class="stat-label">Reference θ'</span><div class="stat-value sm" id="unit-ref-val">${renderTex(res.refRadTex)}</div><span class="stat-note" id="unit-ref-deg">${E.formatNumberClean(res.refDeg, 1)}°</span></div>
              </div>
              <div class="data-table-wrap">
                <table class="data-table">
                  <thead><tr><th>Function</th><th>Exact value</th><th>Reciprocal</th><th>Exact value</th></tr></thead>
                  <tbody id="unit-ratios-tbody">
                    <tr><td class="mono">sin θ</td><td>${renderTex(res.vals.sin)}</td><td class="mono">csc θ</td><td>${renderTex(res.vals.csc)}</td></tr>
                    <tr><td class="mono">cos θ</td><td>${renderTex(res.vals.cos)}</td><td class="mono">sec θ</td><td>${renderTex(res.vals.sec)}</td></tr>
                    <tr><td class="mono">tan θ</td><td>${renderTex(res.vals.tan)}</td><td class="mono">cot θ</td><td>${renderTex(res.vals.cot)}</td></tr>
                  </tbody>
                </table>
              </div>
              <div class="info-banner" id="unit-arc-banner">${renderRichText(`Arc length $s = r\\theta \\approx ${E.formatNumberClean(res.arcLen, 3)}$ · Sector area $A = \\frac{1}{2}r^2\\theta \\approx ${E.formatNumberClean(res.sectorArea, 3)}$`)}</div>
            </div>
          </div>
        </div>
      `;
    }

    if (res.kind === "wave") {
      return `
        <div class="stat-row">
          <div class="stat-card"><span class="stat-label">Wave equation</span><div class="stat-value sm accent">${renderTex(res.formulaTex)}</div></div>
          <div class="stat-card"><span class="stat-label">Amplitude</span><div class="stat-value sm">${renderTex(res.amp)}</div></div>
          <div class="stat-card"><span class="stat-label">Period T</span><div class="stat-value sm pos">${renderTex(res.periodTex)}</div></div>
          <div class="stat-card"><span class="stat-label">Phase shift</span><div class="stat-value sm">${renderTex(res.phaseTex)}</div></div>
        </div>
        <div class="card">
          ${methodStripHtml("trig")}
          <div class="grid-asymmetric">
            <div class="canvas-shell"><canvas class="drafting-canvas" id="wave-canvas"></canvas></div>
            <div class="data-table-wrap">
              <table class="data-table">
                <thead><tr><th>Quarter point</th><th>x</th><th>y</th></tr></thead>
                <tbody>
                  ${res.keyPoints.map((kp) => `<tr><td class="mono">#${kp.idx + 1}</td><td>${renderTex(kp.xTex)}</td><td>${renderTex(kp.yTex)}</td></tr>`).join("")}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      `;
    }

    if (res.kind === "inverse") {
      return `
        <div class="stat-row">
          <div class="stat-card"><span class="stat-label">Expression</span><div class="stat-value sm">${renderTex(res.meta.label)}</div></div>
          <div class="stat-card"><span class="stat-label">Exact value</span><div class="stat-value sm ${res.defined ? "pos" : "neg"}">${renderTex(res.ansTex)}</div></div>
          <div class="stat-card"><span class="stat-label">Restricted range</span><div class="stat-value sm">${renderTex(res.meta.rng)}</div></div>
        </div>
        <div class="card">
          ${methodStripHtml("trig")}
          <div class="info-banner ${res.defined ? "pos" : "neg"}">${esc(res.note)}</div>
        </div>
      `;
    }

    // Terminal point
    return `
      <div class="stat-row">
        <div class="stat-card"><span class="stat-label">Terminal point</span><div class="stat-value sm">${renderTex(`(${res.x},\\, ${res.y})`)}</div></div>
        <div class="stat-card"><span class="stat-label">Distance r</span><div class="stat-value sm accent">${renderTex(res.rTex)}</div></div>
      </div>
      <div class="card">
        ${methodStripHtml("trig")}
        <div class="data-table-wrap">
          <table class="data-table">
            <thead><tr><th>Function</th><th>Exact value</th><th>Reciprocal</th><th>Exact value</th></tr></thead>
            <tbody>
              <tr><td class="mono">sin θ</td><td>${renderTex(res.vals.sin)}</td><td class="mono">csc θ</td><td>${renderTex(res.vals.csc)}</td></tr>
              <tr><td class="mono">cos θ</td><td>${renderTex(res.vals.cos)}</td><td class="mono">sec θ</td><td>${renderTex(res.vals.sec)}</td></tr>
              <tr><td class="mono">tan θ</td><td>${renderTex(res.vals.tan)}</td><td class="mono">cot θ</td><td>${renderTex(res.vals.cot)}</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderTrigMode() {
    const res = E.solveFreeTrig(state.trig.raw, state.fmt);
    if (!res.empty && !res.error && res.kind === "unit") {
      state.trig.deg = res.deg;
      state.trig.r = res.rVal || 6;
    }
    return {
      html: `
        ${renderFreeMathCardHtml({
          tool: "trig",
          raw: state.trig.raw,
          placeholder: "Angle, trig wave, inverse trig, or point",
          badge: (res.empty || res.error) ? "" : res.badge
        })}
        <div id="trig-results-host" style="display:flex;flex-direction:column;gap:20px;">${renderTrigResultsHtml(res)}</div>
      `,
      afterRender: () => {
        if (res.empty) paintEmptyGridCanvas("unit-canvas", -1.5, 1.5, -1.5, 1.5);
        else if (!res.error && res.kind === "unit") paintUnitCircleCanvas(res);
        else if (!res.error && res.kind === "wave") paintWaveCanvas(res);
      }
    };
  }

  function renderAnalyticResultsHtml(res) {
    if (!res || res.empty) {
      return `
        <div class="stat-row">
          <div class="stat-card"><span class="stat-label">Expression / equation</span><div class="stat-value sm skel-val">—</div></div>
          <div class="stat-card"><span class="stat-label">General form</span><div class="stat-value sm skel-val">—</div></div>
          <div class="stat-card"><span class="stat-label">Exact result</span><div class="stat-value sm skel-val">—</div></div>
        </div>
        <div class="card">
          ${methodStripHtml("analytic")}
          <div class="step-list">
            <div class="step-card skel-step"><div class="step-header"><span class="step-num">1</span><span class="step-title skel-val">Identity &amp; reduction</span></div><div class="step-body skel-val">—</div></div>
            <div class="step-card skel-step"><div class="step-header"><span class="step-num">2</span><span class="step-title skel-val">Solution</span></div><div class="step-body skel-val">—</div></div>
          </div>
        </div>
      `;
    }
    if (res.error) return `<div class="info-banner">${esc(res.error)}</div>`;
    let stats = "";
    if (res.kind === "aux") {
      stats = `<div class="stat-row">
        <div class="stat-card"><span class="stat-label">Single-wave form</span><div class="stat-value sm accent">${renderTex(res.resTex)}</div></div>
        <div class="stat-card"><span class="stat-label">Amplitude k</span><div class="stat-value sm pos">${renderTex(res.kTex)}</div></div>
        <div class="stat-card"><span class="stat-label">Phase α quadrant</span><div class="stat-value sm">${esc(res.quad)}</div><span class="stat-note">α ≈ ${E.formatNumberClean(res.alphaDeg, 2)}°</span></div>
      </div>`;
    } else if (res.kind === "sumdiff") {
      stats = `<div class="stat-row">
        <div class="stat-card"><span class="stat-label">Target angle</span><div class="stat-value sm">${renderTex(`${res.angleDeg}^\\circ = ${res.radTex}`)}</div></div>
        <div class="stat-card"><span class="stat-label">Exact value</span><div class="stat-value sm accent">${renderTex(res.ansTex)}</div></div>
      </div>`;
    } else if (res.kind === "doublehalf") {
      stats = `<div class="stat-row">
        <div class="stat-card"><span class="stat-label">sin 2θ / cos 2θ</span><div class="stat-value sm accent">${renderTex(`${res.sin2Tex},\\; ${res.cos2Tex}`)}</div></div>
        <div class="stat-card"><span class="stat-label">Half-angle θ/2</span><div class="stat-value sm">${esc(res.halfQuad)}</div></div>
        <div class="stat-card"><span class="stat-label">sin(θ/2) / cos(θ/2)</span><div class="stat-value sm pos">${renderTex(`${res.sinHalfTex},\\; ${res.cosHalfTex}`)}</div></div>
      </div>`;
    } else {
      stats = `<div class="stat-row">
        <div class="stat-card"><span class="stat-label">Equation (${esc(res.kindLabel)})</span><div class="stat-value sm">${renderTex(res.eqTex)}</div></div>
        <div class="stat-card"><span class="stat-label">General solution</span><div class="stat-value sm">${renderTex(res.generalTex)}</div></div>
        <div class="stat-card"><span class="stat-label">Solutions on [0, 2π)</span><div class="stat-value sm accent">${renderTex(res.intervalTex)}</div></div>
      </div>`;
    }
    return `
      ${stats}
      <div class="card">${methodStripHtml("analytic")}${stepsListHtml(res.steps)}</div>
    `;
  }

  function renderAnalyticMode() {
    const res = E.solveFreeAnalyticTrig(state.atrig.raw, state.fmt);
    return {
      html: `
        ${renderFreeMathCardHtml({
          tool: "atrig",
          raw: state.atrig.raw,
          placeholder: "Trig equation, identity, or exact angle",
          badge: (res.empty || res.error) ? "" : res.badge
        })}
        <div id="atrig-results-host" style="display:flex;flex-direction:column;gap:20px;">${renderAnalyticResultsHtml(res)}</div>
      `
    };
  }

  // =========================================================================
  // 5. PRACTICE DRILLS WITH 248px FUZZY TOPIC COMBOBOX
  // =========================================================================
  function normDrillSearch(s) {
    return String(s || "")
      .toLowerCase()
      .replace(/×/g, "x")
      .replace(/−/g, "-")
      .replace(/π/g, "pi")
      .replace(/θ/g, "theta")
      .replace(/α/g, "alpha")
      .replace(/√/g, "sqrt")
      .replace(/⁻¹/g, "-1")
      .replace(/²/g, "2").replace(/³/g, "3")
      .replace(/[§,?!·•()[\]{}]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function editDistBounded(a, b, maxD) {
    const la = a.length, lb = b.length;
    if (Math.abs(la - lb) > maxD) return maxD + 1;
    let prev = Array.from({ length: lb + 1 }, (_, j) => j);
    for (let i = 1; i <= la; i++) {
      const curr = [i];
      let rowMin = i;
      for (let j = 1; j <= lb; j++) {
        const val = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        curr.push(val);
        if (val < rowMin) rowMin = val;
      }
      if (rowMin > maxD) return maxD + 1;
      prev = curr;
    }
    return prev[lb];
  }

  function isSubseq(needle, hay) {
    if (needle.length < 2) return false;
    let i = 0;
    for (let j = 0; j < hay.length && i < needle.length; j++) if (hay[j] === needle[i]) i++;
    return i === needle.length;
  }

  function filterDrillTopics(rawQuery) {
    const q = normDrillSearch(rawQuery);
    if (!q) return E.DRILL_TOPICS.map((t) => ({ topic: t, score: 0 }));
    const tokens = q.split(" ").filter(Boolean);
    const scored = [];
    for (const topic of E.DRILL_TOPICS) {
      const labelN = normDrillSearch(topic.label);
      const secN = normDrillSearch(topic.section);
      const catN = normDrillSearch(topic.category);
      const kwN = normDrillSearch(topic.keywords);
      const hay = `${labelN} ${secN} ${catN} ${kwN}`;
      const words = hay.split(" ").filter(Boolean);
      let total = 0, ok = true;
      for (const tok of tokens) {
        let best = 0;
        if (labelN === tok) best = 120;
        else if (labelN.startsWith(tok)) best = 100;
        else if (labelN.includes(tok)) best = 80;
        else if (secN.includes(tok)) best = 75;
        else if (words.some((w) => w.startsWith(tok))) best = 70;
        else if (kwN.includes(tok) || catN.includes(tok)) best = 55;
        if (best === 0 && tok.length >= 3) {
          const maxE = tok.length >= 6 ? 2 : 1;
          for (const w of words) {
            if (w.length < 2) continue;
            const d = editDistBounded(tok, w, maxE);
            if (d <= maxE) best = Math.max(best, 48 - d * 10);
          }
        }
        if (best === 0 && tok.length >= 3 && (words.some((w) => isSubseq(tok, w)) || isSubseq(tok, labelN.replace(/\s+/g, "")))) {
          best = 32;
        }
        if (best === 0) { ok = false; break; }
        total += best;
      }
      if (ok) {
        if (hay.includes(q)) total += 25;
        scored.push({ topic, score: total });
      }
    }
    scored.sort((a, b) => b.score - a.score);
    return scored;
  }

  function renderDrillTopicListHtml(query) {
    const matches = filterDrillTopics(query);
    if (!matches.length) {
      return `<div class="drill-topic-empty"><span>No topics match "${esc(query.trim())}"</span><button type="button" class="btn" style="height:28px;padding:0 10px;font-size:12px;" data-action="drill-topic-clear">Show all ${E.DRILL_TOPICS.length} topics</button></div>`;
    }
    const activeIdx = Math.max(0, Math.min(state.drillActiveIdx, matches.length - 1));
    state.drillActiveIdx = activeIdx;
    const isSearching = normDrillSearch(query).length > 0;
    const checkSvg = `<svg class="drill-topic-check" viewBox="0 0 24 24"><path d="M5 13l4 4L19 7"/></svg>`;
    let html = "", lastCat = "";
    matches.forEach(({ topic }, idx) => {
      if (!isSearching && topic.category !== lastCat) {
        lastCat = topic.category;
        html += `<div class="drill-topic-group">${esc(topic.category)}</div>`;
      }
      const sel = topic.id === state.drillKind;
      html += `
        <button type="button" role="option" aria-selected="${sel}" class="drill-topic-opt${sel ? " is-selected" : ""}${idx === activeIdx ? " is-highlighted" : ""}" data-drill-kind="${esc(topic.id)}" data-drill-opt-idx="${idx}">
          <span class="drill-topic-opt-main">
            <span class="drill-topic-opt-title">${esc(topic.label)}</span>
            <span class="drill-topic-opt-sub">${esc(topic.category)}</span>
          </span>
          <span class="drill-topic-opt-right">
            <span class="drill-topic-opt-sec">${esc(topic.section)}</span>
            ${sel ? checkSvg : ""}
          </span>
        </button>`;
    });
    return html;
  }

  function ensureDrillQuestion() {
    if (!state.drillQ) {
      state.drillQ = E.generateQuestion(state.drillKind, state.drillDiff);
      state.drillRaw = {};
      state.drillChecked = false;
      state.drillGrade = null;
      state.drillInvalid = {};
      state.drillPrecheckMsg = "";
      state.drillShowSol = false;
    }
  }

  function syncAnsMathField(scopeKey) {
    const inp = document.querySelector(`[data-ans-input="${scopeKey}"]`);
    const disp = document.querySelector(`[data-ans-display="${scopeKey}"]`);
    if (!inp || !disp) return;
    const focused = document.activeElement === inp;
    const selAll = focused && inp.value.length > 0 && inp.selectionStart === 0 && inp.selectionEnd === inp.value.length;
    const caretPos = focused ? (inp.selectionStart ?? inp.value.length) : null;
    disp.classList.toggle("is-all-selected", selAll);
    disp.innerHTML = renderExprMathDisplay(inp.value, caretPos, inp.dataset.placeholder || "");
    if (focused) {
      const caretEl = disp.querySelector(".katex-caret");
      if (caretEl) {
        const field = disp.parentElement;
        if (field) {
          const cr = caretEl.getBoundingClientRect();
          const fr = field.getBoundingClientRect();
          if (cr.right > fr.right - 8) field.scrollLeft += (cr.right - fr.right + 20);
          else if (cr.left < fr.left + 8) field.scrollLeft -= (fr.left - cr.left + 20);
        }
      }
    }
  }

  function renderAnswerInputsHtml(q, raw, checked, grade, invalid, scope) {
    if (q.inputType === "choice") {
      return `<div class="choice-grid">
        ${q.choices.map((ch) => {
          const isSel = raw.choice === ch;
          let cls = isSel ? " selected" : "";
          if (checked && grade) {
            if (ch === q.answer) cls = " correct";
            else if (isSel && !grade.correct) cls = " wrong";
          }
          return `<button type="button" class="choice-btn${cls}" data-ans-choice="${scope}:${esc(ch)}">${esc(ch)}</button>`;
        }).join("")}
      </div>`;
    }
    return `<div class="answer-fields-row">
      ${q.fields.map((f) => {
        const val = raw[f.key] ?? "";
        const ph = f.placeholder || "";
        const sk = `${scope}:${f.key}`;
        let cls = "";
        if (invalid && invalid[f.key]) cls = " invalid-fmt";
        else if (checked && grade && grade.fieldResults) cls = grade.fieldResults[f.key] ? " correct" : " wrong";
        return `
          <label class="answer-field">
            <span class="answer-field-label">${esc(f.label)}</span>
            <div class="ans-math-field${cls}" data-ans-wrap="${esc(sk)}">
              <div class="ans-math-display" data-ans-display="${esc(sk)}">${renderExprMathDisplay(val, null, ph)}</div>
              <input type="text" class="expr-native-input" data-ans-input="${esc(sk)}" data-ans-fmt="${esc(f.fmt || q.inputType)}" data-placeholder="${esc(ph)}" value="${esc(val)}" aria-label="${esc(f.label)}" autocomplete="off" spellcheck="false">
            </div>
          </label>`;
      }).join("")}
    </div>`;
  }

  function renderDrillsMode() {
    ensureDrillQuestion();
    const q = state.drillQ;
    const curTopic = E.DRILL_TOPICS.find((t) => t.id === state.drillKind) || E.DRILL_TOPICS[0];
    const chevSvg = `<svg class="drill-topic-icon" viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg>`;
    const searchSvg = `<svg class="drill-topic-icon" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.35-4.35"/></svg>`;
    const clearSvg = `<svg class="drill-topic-icon" viewBox="0 0 24 24"><path d="M18 6L6 18M6 6l12 12"/></svg>`;

    return {
      html: `
        <div class="card">
          <div class="card-header">
            <h2 class="card-title">Practice drills</h2>
            <div class="drill-controls">
              <div class="segmented" role="group" aria-label="Difficulty tier">
                ${["easy", "normal", "hard", "extreme"].map((d) => `<button type="button" class="seg-btn${state.drillDiff === d ? " active" : ""}" data-drill-diff="${d}">${d[0].toUpperCase() + d.slice(1)}</button>`).join("")}
              </div>
              <div class="drill-topic-box" id="drill-topic-box">
                ${state.drillOpen ? `
                  <div class="drill-topic-search-wrap">
                    ${searchSvg}
                    <input type="text" class="drill-topic-input" id="drill-topic-input" placeholder="Search ${E.DRILL_TOPICS.length} topics..." value="${esc(state.drillSearchQuery)}" autocomplete="off">
                    <button type="button" class="drill-topic-clear" id="drill-topic-clear-btn" data-action="drill-topic-clear" style="display:${state.drillSearchQuery ? "inline-flex" : "none"}" aria-label="Clear search">${clearSvg}</button>
                  </div>
                  <div class="drill-topic-menu" id="drill-topic-list" role="listbox">${renderDrillTopicListHtml(state.drillSearchQuery)}</div>
                ` : `
                  <button type="button" class="drill-topic-trigger" id="drill-topic-trigger" aria-haspopup="listbox" aria-expanded="false">
                    <span class="drill-topic-trigger-left">
                      <span class="drill-topic-trigger-label">${esc(curTopic.label)}</span>
                      <span class="drill-topic-trigger-sec">${esc(curTopic.section)}</span>
                    </span>
                    ${chevSvg}
                  </button>
                `}
              </div>
            </div>
          </div>

          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
            <span class="status-pill neutral">${esc(q.topicTitle)} · ${esc(q.section)}</span>
            ${q.docKey ? `<button type="button" class="method-pill" data-open-doc="${esc(q.docKey)}">Read full guide</button>` : ""}
          </div>

          <div class="q-prompt-box">${renderRichText(q.prompt)}</div>

          ${renderAnswerInputsHtml(q, state.drillRaw, state.drillChecked, state.drillGrade, state.drillInvalid, "drill")}

          ${state.drillPrecheckMsg ? `<div style="margin-top:12px;"><span class="status-pill warn">${esc(state.drillPrecheckMsg)}</span></div>` : ""}

          ${state.drillChecked && state.drillGrade ? `
            <div class="info-banner ${state.drillGrade.correct ? "pos" : "neg"}" style="margin-top:14px;">
              <strong>${state.drillGrade.correct ? "Correct." : "Not quite."}</strong>
              Exact answer: ${renderTex(q.answerTex)}
            </div>
          ` : ""}

          <div class="action-bar">
            <button type="button" class="btn btn-primary" data-action="drill-verify">Verify answer</button>
            <button type="button" class="btn" data-action="drill-toggle-sol">${state.drillShowSol ? "Hide explanation" : "Reveal solution"}</button>
            <button type="button" class="btn" data-action="drill-new">New problem</button>
            ${q.workspaceLink ? `<button type="button" class="btn" data-action="drill-open-ws">Open in workspace</button>` : ""}
          </div>

          ${state.drillShowSol ? `
            <div class="info-banner" style="margin-top:14px;">
              <div><strong>Hint:</strong> ${renderRichText(q.hint)}</div>
              <div style="margin-top:8px;"><strong>Derivation:</strong> ${renderRichText(q.solution)}</div>
            </div>
          ` : ""}
        </div>
      `,
      afterRender: () => {
        if (state.drillOpen) {
          const inp = document.getElementById("drill-topic-input");
          if (inp && document.activeElement !== inp) {
            inp.focus();
            inp.setSelectionRange(inp.value.length, inp.value.length);
          }
        }
      }
    };
  }

  // =========================================================================
  // 6. DOCUMENTATION MODE (DUAL-PANE AUTONOMOUS SCROLL)
  // =========================================================================
  function renderDocArticleHtml(doc) {
    if (!doc) return `<div class="card"><p class="card-caption">No guide selected.</p></div>`;
    return `
      <article class="doc-article">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
          <span class="status-pill neutral">${esc(doc.section)}</span>
          ${state.returnMode ? `<button type="button" class="btn" data-action="docs-back">← Back to ${esc(MODE_META[state.returnMode]?.title || "solver")}</button>` : ""}
        </div>
        <div>
          <h2 class="doc-article-title">${esc(doc.title)}</h2>
          <p class="doc-step-text" style="margin-top:6px;">${renderRichText(doc.summary)}</p>
        </div>
        ${doc.steps.map((s) => `
          <section class="doc-step">
            <h3 class="doc-step-heading">${esc(s.heading)}</h3>
            <p class="doc-step-text">${renderRichText(s.text)}</p>
            ${s.math ? `<div class="doc-math-block">${renderTex(s.math, true)}</div>` : ""}
          </section>
        `).join("")}
        ${doc.rules && doc.rules.length ? `
          <section class="doc-step">
            <h3 class="doc-step-heading">Exam traps &amp; key rules</h3>
            <ul class="doc-rules-list">${doc.rules.map((r) => `<li>${renderRichText(r)}</li>`).join("")}</ul>
          </section>
        ` : ""}
        ${doc.example ? `
          <section class="doc-step">
            <h3 class="doc-step-heading">${esc(doc.example.title)}</h3>
            <div class="doc-math-block">${renderTex(doc.example.math, true)}</div>
          </section>
        ` : ""}
      </article>
    `;
  }

  function renderDocsListHtml(matches) {
    if (!matches.length) return `<div class="info-banner">No guides match "${esc(state.docsQuery)}".</div>`;
    return matches.map((g) => `
      <button type="button" class="doc-item${g.id === state.docsActiveId ? " active" : ""}" data-doc-select="${esc(g.id)}">
        <div class="doc-item-top">
          <span class="doc-item-title">${esc(g.title)}</span>
          <span class="doc-item-sec">${esc(g.section)}</span>
        </div>
        <div class="doc-item-sum">${renderRichText(g.summary)}</div>
      </button>
    `).join("");
  }

  function renderDocsMode() {
    const matches = D.searchDocs(state.docsQuery, state.docsCat);
    if (matches.length && !matches.some((g) => g.id === state.docsActiveId)) {
      state.docsActiveId = matches[0].id;
    }
    const activeDoc = D.getDocById(state.docsActiveId);
    const resumeBanner = state.exam.pausedForDocs ? `
      <div class="resume-exam-banner">
        <span>Exam timer paused while reviewing documentation.</span>
        <button type="button" class="btn btn-primary" data-action="exam-resume-from-docs">Return to exam</button>
      </div>
    ` : "";

    return {
      html: `
        ${resumeBanner}
        <div class="card" style="padding:16px 20px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:12px;">
            <div class="docs-search-row" style="flex:1;min-width:220px;">
              <input type="text" class="docs-search-input" id="docs-search-input" placeholder="Search guides..." value="${esc(state.docsQuery)}" autocomplete="off">
              <button type="button" class="docs-clear-btn" id="docs-clear-btn" data-action="docs-clear" ${state.docsQuery ? "" : "hidden"} aria-label="Clear search">×</button>
            </div>
            <span class="step-counter" id="docs-count">${matches.length} of ${D.GUIDES.length} guides</span>
          </div>
          <div class="segmented" style="flex-wrap:wrap;">
            ${D.CATEGORIES.map((c) => `<button type="button" class="seg-btn${state.docsCat === c.id ? " active" : ""}" data-docs-cat="${esc(c.id)}">${esc(c.label)}</button>`).join("")}
          </div>
        </div>
        <div class="docs-layout">
          <div class="docs-list" id="docs-list">${renderDocsListHtml(matches)}</div>
          <div id="docs-article-host">${renderDocArticleHtml(activeDoc)}</div>
        </div>
      `
    };
  }

  // =========================================================================
  // 7. FULL-SCREEN EXAM MODE (#exam-overlay) + PRECISION RULER SLIDERS
  // =========================================================================
  function formatClock(sec) {
    sec = Math.max(0, Math.floor(sec));
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  function renderRulerHtml({ id, label, min, max, value, unit, majorStep, tickStep }) {
    const pct = ((value - min) / (max - min)) * 100;
    const ticks = [];
    for (let v = min; v <= max; v += tickStep) {
      const p = ((v - min) / (max - min)) * 100;
      const isMajor = (v === min || v === max || v % majorStep === 0);
      const atNeedle = v === value;
      ticks.push(`<div class="ruler-tick${isMajor ? " major" : ""}${atNeedle ? " at-needle" : ""}" data-tick-val="${v}" style="left:${p}%">${isMajor ? `<span class="ruler-tick-label" data-ruler-snap="${id}:${v}">${v}</span>` : ""}</div>`);
    }
    return `
      <div class="custom-slider-row" data-ruler-id="${id}" data-ruler-min="${min}" data-ruler-max="${max}">
        <div class="ruler-head">
          <div class="ruler-readout">
            <span class="ruler-live-val">${value}</span>
            <span class="custom-unit">${esc(unit)}</span>
          </div>
          <div class="ruler-stepper">
            <button type="button" class="ruler-step-btn" data-ruler-delta="${id}:-1" aria-label="Decrease ${esc(label)}">−</button>
            <input type="text" class="custom-num-input" data-ruler-input="${id}" value="${value}" aria-label="${esc(label)}">
            <button type="button" class="ruler-step-btn" data-ruler-delta="${id}:1" aria-label="Increase ${esc(label)}">+</button>
          </div>
        </div>
        <div class="ruler-track-area" data-ruler-track="${id}">
          <div class="ruler-rail"><div class="ruler-fill" style="width:${pct}%"></div></div>
          <div class="ruler-needle" style="left:${pct}%"></div>
          <div class="ruler-ticks">${ticks.join("")}</div>
        </div>
      </div>
    `;
  }

  const EXAM_DIFF_NOTES = {
    easy: "Easy · warm-up (integers, basic quadratics, Q-I unit circle & standard logs)",
    normal: "Normal · course exam level (Ch 1–6 homework, exact radicals, ASTC & trig equations)",
    hard: "Hard · midterm/final level (extraneous roots, non-monic division, holes vs VAs & double/half angles)",
    extreme: "Extreme · hard exam traps (rational extrema, composite domains, telescoping logs & trig factoring)"
  };

  function saveExamActive() {
    try {
      const ex = state.exam;
      if (ex.phase !== "active") { localStorage.removeItem(LS_EXAM_ACTIVE); return; }
      localStorage.setItem(LS_EXAM_ACTIVE, JSON.stringify({
        savedAt: Date.now(),
        pausedForDocs: Boolean(ex.pausedForDocs),
        difficulty: ex.difficulty, gradingMode: ex.gradingMode, hintsOn: ex.hintsOn,
        timerMin: ex.timerMin, maxAttempts: ex.maxAttempts,
        questions: ex.questions, answers: ex.answers, flagged: ex.flagged,
        attemptsUsed: ex.attemptsUsed, lastWrongTry: ex.lastWrongTry,
        showHint: ex.showHint,
        grades: ex.grades, currentIdx: ex.currentIdx,
        elapsedSec: ex.elapsedSec, remainingSec: ex.remainingSec
      }));
    } catch (_) {}
  }

  function startExamTimer() {
    stopExamTimer();
    const ex = state.exam;
    if (ex.phase !== "active" || ex.pausedForDocs) return;
    const timed = ex.timerMin > 0;
    ex.timerHandle = setInterval(() => {
      ex.elapsedSec++;
      if (timed) {
        ex.remainingSec = Math.max(0, ex.remainingSec - 1);
        if (ex.remainingSec === 0) {
          finishAndGradeExam();
          return;
        }
      }
      const el = document.getElementById("exam-timer-badge");
      if (el) {
        el.textContent = timed ? formatClock(ex.remainingSec) : formatClock(ex.elapsedSec);
        el.className = `exam-timer${timed && ex.remainingSec <= 15 ? " danger" : timed && ex.remainingSec <= 60 ? " warn" : ""}`;
      }
      if (ex.elapsedSec % 5 === 0) saveExamActive();
    }, 1000);
  }

  function stopExamTimer() {
    if (state.exam.timerHandle) { clearInterval(state.exam.timerHandle); state.exam.timerHandle = null; }
  }

  function finishAndGradeExam() {
    stopExamTimer();
    const ex = state.exam;
    let correctCount = 0;
    ex.grades = ex.questions.map((q, i) => {
      const g = E.gradeAnswer(q, ex.answers[i] || {});
      if (g.correct) correctCount++;
      return g;
    });
    const now = new Date();
    const dateStr = now.toLocaleDateString(undefined, { month: "short", day: "numeric" });
    const timeStr = now.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
    const record = {
      date: now.toISOString(),
      takenDate: dateStr,
      takenTime: timeStr,
      difficulty: ex.difficulty,
      hintsOn: ex.hintsOn,
      maxAttempts: ex.maxAttempts || 0,
      attemptsUsed: Array.isArray(ex.attemptsUsed) ? [...ex.attemptsUsed] : [],
      score: correctCount,
      total: ex.questions.length,
      pct: Math.round((correctCount / Math.max(1, ex.questions.length)) * 100),
      elapsedSec: ex.elapsedSec,
      questions: ex.questions,
      answers: ex.answers,
      grades: ex.grades
    };
    ex.history.unshift(record);
    ex.history = ex.history.slice(0, 20);
    try { localStorage.setItem(LS_EXAM_HIST, JSON.stringify(ex.history)); } catch (_) {}
    localStorage.removeItem(LS_EXAM_ACTIVE);
    ex.phase = "summary";
    ex.confirmExit = false;
    ex.restoredNotice = false;
    ex.shareUrl = "";
    ex.shareCopied = false;
    ex.shareBusy = false;
    ex.sharedView = null;
    ex.viewingHistIdx = null;
    renderExamOverlay();
  }

  // -------------------------------------------------------------------------
  // Completed Exam Results Sharing (Supabase #r=<slug> + Compressed #share=...)
  // Encodes ONLY the single completed exam — never touches user exam history.
  // -------------------------------------------------------------------------
  function bytesToBase64Url(bytes) {
    let bin = "";
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
  }

  function base64UrlToBytes(b64u) {
    const padLen = (4 - (b64u.length % 4)) % 4;
    const b64 = b64u.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat(padLen);
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  async function compressBytesDeflateRaw(bytes) {
    const cs = new CompressionStream("deflate-raw");
    const writer = cs.writable.getWriter();
    writer.write(bytes);
    writer.close();
    const buf = await new Response(cs.readable).arrayBuffer();
    return new Uint8Array(buf);
  }

  async function decompressBytesDeflateRaw(bytes) {
    const ds = new DecompressionStream("deflate-raw");
    const writer = ds.writable.getWriter();
    writer.write(bytes);
    writer.close();
    const buf = await new Response(ds.readable).arrayBuffer();
    return new Uint8Array(buf);
  }

  function randomShareSlug() {
    const chars = "abcdefghjkmnpqrstuvwxyz23456789";
    let out = "";
    for (let i = 0; i < 8; i++) out += chars[Math.floor(Math.random() * chars.length)];
    return out;
  }

  function getShareSupabaseConfig() {
    const cfg = window.CALCULUS_SUPABASE_CONFIG;
    if (cfg && cfg.supabaseUrl && cfg.supabaseAnonKey) {
      return {
        url: String(cfg.supabaseUrl).replace(/\/+$/, ""),
        key: String(cfg.supabaseAnonKey),
        table: String(cfg.shareTable || "matrix_shared_results")
      };
    }
    return null;
  }

  function compactQuestionForShare(q) {
    const out = {
      subId: q.subId,
      topicId: q.topicId,
      topicTitle: q.topicTitle,
      subLabel: q.subLabel,
      section: q.section,
      difficulty: q.difficulty,
      prompt: q.prompt,
      inputType: q.inputType,
      answerTex: q.answerTex,
      solution: q.solution || ""
    };
    if (q.fields) out.fields = q.fields;
    if (q.choices) out.choices = q.choices;
    if (q.answer !== undefined) out.answer = q.answer;
    if (q.allowUndefined) out.allowUndefined = true;
    if (q.docKey) out.docKey = q.docKey;
    if (q.workspaceLink) out.workspaceLink = q.workspaceLink;
    return out;
  }

  function hydrateSharedPayload(parsed) {
    if (!parsed || parsed.v !== 1 || !Array.isArray(parsed.q) || !parsed.q.length || parsed.q.length > 50) {
      throw new Error("Invalid shared exam payload");
    }
    const questions = parsed.q;
    const answers = Array.isArray(parsed.a) && parsed.a.length === questions.length
      ? parsed.a
      : questions.map(() => ({}));
    const grades = questions.map((q, i) => E.gradeAnswer(q, answers[i] || {}));
    const score = grades.filter((g) => g && g.correct).length;
    return {
      takenDate: typeof parsed.dt === "string" ? parsed.dt : "",
      takenTime: typeof parsed.tm === "string" ? parsed.tm : "",
      difficulty: typeof parsed.df === "string" ? parsed.df : "normal",
      elapsedSec: Math.max(0, Math.floor(Number(parsed.el) || 0)),
      maxAttempts: Math.max(0, Math.floor(Number(parsed.ma) || 0)),
      attemptsUsed: Array.isArray(parsed.u) && parsed.u.length === questions.length ? parsed.u : questions.map(() => 0),
      score,
      total: questions.length,
      pct: Math.round((score / Math.max(1, questions.length)) * 100),
      questions,
      answers,
      grades
    };
  }

  async function buildSharedExamUrl(rec) {
    const extraAtt = Number(rec.maxAttempts) || 0;
    const payload = {
      v: 1,
      app: "calculus",
      dt: rec.takenDate || new Date().toLocaleDateString(undefined, { month: "short", day: "numeric" }),
      tm: rec.takenTime || new Date().toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }),
      df: rec.difficulty || "normal",
      el: Math.max(0, Math.floor(Number(rec.elapsedSec) || 0)),
      q: rec.questions.map(compactQuestionForShare),
      a: rec.answers
    };
    if (extraAtt > 0) {
      payload.ma = extraAtt;
      if (Array.isArray(rec.attemptsUsed)) payload.u = rec.attemptsUsed;
    }

    const origin = window.location.origin && window.location.origin !== "null" ? window.location.origin : "https://olzhas.app";
    const path = window.location.pathname || "/calculus/";

    // Prefer ultra-short Supabase link (#r=k7m3x9p2) when connected (4s timeout)
    const sb = getShareSupabaseConfig();
    if (sb) {
      let timer = null;
      try {
        const slug = randomShareSlug();
        const headers = {
          "Content-Type": "application/json",
          "apikey": sb.key,
          "Prefer": "return=minimal"
        };
        if (sb.key.startsWith("eyJ")) headers["Authorization"] = `Bearer ${sb.key}`;
        const ctrl = typeof AbortController === "function" ? new AbortController() : null;
        if (ctrl) timer = setTimeout(() => ctrl.abort(), 4000);
        const res = await fetch(`${sb.url}/rest/v1/${sb.table}`, {
          method: "POST",
          headers,
          body: JSON.stringify({ slug, payload }),
          ...(ctrl ? { signal: ctrl.signal } : {})
        });
        if (res.ok) return `${origin}${path}#r=${slug}`;
      } catch (_) {
      } finally {
        if (timer) clearTimeout(timer);
      }
    }

    // Automatic fallback to self-contained compressed URL (#share=z....) if offline
    const rawBytes = new TextEncoder().encode(JSON.stringify(payload));
    let token;
    if (typeof CompressionStream === "function") {
      try {
        token = "z." + bytesToBase64Url(await compressBytesDeflateRaw(rawBytes));
      } catch (_) {
        token = "j." + bytesToBase64Url(rawBytes);
      }
    } else {
      token = "j." + bytesToBase64Url(rawBytes);
    }
    return `${origin}${path}#share=${token}`;
  }

  async function decodeSharedExamToken(token) {
    const clean = String(token || "").trim();
    if (!clean || clean.length < 4) throw new Error("Empty share token");
    let rawBytes;
    if (clean.startsWith("z.")) {
      if (typeof DecompressionStream !== "function") throw new Error("Browser does not support DecompressionStream");
      rawBytes = await decompressBytesDeflateRaw(base64UrlToBytes(clean.slice(2)));
    } else if (clean.startsWith("j.")) {
      rawBytes = base64UrlToBytes(clean.slice(2));
    } else {
      rawBytes = base64UrlToBytes(clean);
    }
    const parsed = JSON.parse(new TextDecoder().decode(rawBytes));
    return hydrateSharedPayload(parsed);
  }

  function clearShareHash() {
    const h = window.location.hash || "";
    if (h.startsWith("#share=") || h.startsWith("#r=")) {
      try { history.replaceState(null, "", window.location.pathname + window.location.search); } catch (_) {}
    }
  }

  async function openSharedExamBySlug(slug) {
    const ex = state.exam;
    const clean = String(slug || "").trim().toLowerCase();
    stopExamTimer();
    ex.open = true;
    ex.phase = "summary";
    ex.pausedForDocs = false;
    ex.confirmExit = false;
    ex.restoredNotice = false;
    ex.viewingHistIdx = null;
    ex.shareUrl = "";
    ex.shareCopied = false;
    ex.shareBusy = false;
    ex.sharedView = { loading: true };
    renderExamOverlay(true);

    try {
      if (!/^[a-z0-9]{6,12}$/.test(clean)) throw new Error("Invalid share code");
      const sb = getShareSupabaseConfig();
      if (!sb) throw new Error("Short share links require Supabase configuration.");
      const headers = { "apikey": sb.key };
      if (sb.key.startsWith("eyJ")) headers["Authorization"] = `Bearer ${sb.key}`;
      const res = await fetch(`${sb.url}/rest/v1/${sb.table}?slug=eq.${encodeURIComponent(clean)}&select=payload`, { headers });
      if (!res.ok) throw new Error("Could not fetch shared exam.");
      const rows = await res.json();
      if (!Array.isArray(rows) || !rows.length || !rows[0].payload) throw new Error("Shared exam link not found.");
      const data = hydrateSharedPayload(rows[0].payload);
      ex.sharedView = { data };
      renderExamOverlay(true);
      const ov = document.getElementById("exam-overlay");
      if (ov) ov.scrollTop = 0;
    } catch (_) {
      ex.sharedView = { error: "This shared exam link was not found or is no longer available." };
      renderExamOverlay();
    }
  }

  async function openSharedExamFromToken(token) {
    const ex = state.exam;
    stopExamTimer();
    ex.open = true;
    ex.phase = "summary";
    ex.pausedForDocs = false;
    ex.confirmExit = false;
    ex.restoredNotice = false;
    ex.viewingHistIdx = null;
    ex.shareUrl = "";
    ex.shareCopied = false;
    ex.shareBusy = false;
    ex.sharedView = { loading: true };
    renderExamOverlay(true);
    try {
      const data = await decodeSharedExamToken(token);
      ex.sharedView = { data };
      renderExamOverlay(true);
      const ov = document.getElementById("exam-overlay");
      if (ov) ov.scrollTop = 0;
    } catch (_) {
      ex.sharedView = { error: "This shared exam link is invalid or corrupted." };
      renderExamOverlay();
    }
  }

  function checkSharedExamHash() {
    const h = window.location.hash || "";
    if (h.startsWith("#r=")) {
      openSharedExamBySlug(h.slice(3));
      return true;
    }
    if (h.startsWith("#share=")) {
      openSharedExamFromToken(h.slice(7));
      return true;
    }
    return false;
  }

  async function copyShareText(text) {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (_) {}
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return Boolean(ok);
    } catch (_) {
      return false;
    }
  }

  function renderExamTopbarHtml() {
    const ex = state.exam;
    const locked = ex.phase === "active" && !ex.hintsOn;
    const timed = ex.timerMin > 0;
    const timerCls = timed && ex.remainingSec <= 15 ? " danger" : timed && ex.remainingSec <= 60 ? " warn" : "";
    const exitControl = ex.phase === "active" && ex.confirmExit
      ? `<div style="display:flex;align-items:center;gap:8px;">
           <button type="button" class="btn" data-action="exam-cancel-exit">Keep going</button>
           <button type="button" class="btn btn-primary" data-action="exam-force-exit">Confirm exit</button>
         </div>`
      : `<button type="button" class="btn" data-action="exam-close">Exit exam</button>`;
    return `
      <header class="exam-topbar">
        <div class="exam-topbar-left">
          ${locked
            ? `<div class="exam-brand locked"><div class="brand-mark">∫f</div><span class="brand-name">CalculusLab · Closed-book Exam</span></div>`
            : `<button type="button" class="exam-brand" data-action="exam-close"><div class="brand-mark">∫f</div><span class="brand-name">CalculusLab · Exam</span></button>`
          }
          ${ex.phase === "active" ? `<span class="step-counter">Question ${ex.currentIdx + 1} / ${ex.questions.length}</span>` : ""}
        </div>
        <div class="exam-topbar-center">
          ${ex.phase === "active" ? `<span class="exam-timer${timerCls}" id="exam-timer-badge">${timed ? formatClock(ex.remainingSec) : formatClock(ex.elapsedSec)}</span>` : ""}
        </div>
        <div class="topbar-actions exam-topbar-right">
          ${ex.phase === "active" && ex.hintsOn ? `<button type="button" class="btn" data-action="exam-pause-docs">Pause &amp; open docs</button>` : ""}
          ${ex.phase === "summary" ? `
            <div class="segmented" role="group" aria-label="Number display format">
              <button type="button" class="seg-btn${state.fmt === "exact" ? " active" : ""}" data-fmt="exact">Exact</button>
              <button type="button" class="seg-btn${state.fmt === "dec" ? " active" : ""}" data-fmt="dec">Decimal</button>
            </div>
          ` : ""}
          <button type="button" class="btn btn-icon theme-toggle-btn" data-action="toggle-theme" aria-label="Toggle theme">
            <svg class="icon-moon" viewBox="0 0 24 24"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
            <svg class="icon-sun" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>
          </button>
          ${exitControl}
        </div>
      </header>
    `;
  }

  function renderExamSetupHtml() {
    const ex = state.exam;
    const chev = `<svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg>`;
    const checkSvg = `<svg viewBox="0 0 24 24"><path d="M5 13l4 4L19 7"/></svg>`;
    const activeTopicCount = E.EXAM_TOPICS.filter((t) => t.subtypes.some((s) => ex.selectedSubtypes.has(s.id))).length;
    const allSelected = ex.selectedSubtypes.size === E.DRILL_TOPICS.length;

    return `
      <div class="exam-stage">
        <div>
          <h1 class="exam-heading">Configure your exam</h1>
        </div>

        <section class="card" style="display:flex;flex-direction:column;gap:20px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
            <h2 class="card-title">Topics (${activeTopicCount} of ${E.EXAM_TOPICS.length} selected · ${ex.selectedSubtypes.size} question types)</h2>
            <div class="control-bar">
              <button type="button" class="btn" data-action="exam-select-all">${allSelected ? "All types active" : "Reset all (mixed)"}</button>
            </div>
          </div>

          <div class="topic-grid">
            ${E.EXAM_TOPICS.map((t) => {
              const selCnt = t.subtypes.filter((s) => ex.selectedSubtypes.has(s.id)).length;
              const sel = selCnt > 0;
              const isAll = selCnt === t.subtypes.length;
              const isFiltered = sel && !isAll;
              const isOpen = ex.openTopicDd === t.id;
              const triggerText = !sel
                ? `Choose from ${t.subtypes.length} types`
                : (isAll ? `All ${t.subtypes.length} types` : `${selCnt} of ${t.subtypes.length} types`);
              return `
                <div class="topic-card-wrap">
                  <div class="topic-chip${sel ? " selected" : ""}">
                    <button type="button" class="topic-chip-main" data-exam-topic-toggle="${t.id}">
                      <span class="topic-chip-head">
                        <span>${esc(t.title)}</span>
                        <span style="font-family:var(--font-mono);font-size:12px;color:${sel ? "var(--accent)" : "var(--text-muted)"};">${sel ? "✓" : ""}</span>
                      </span>
                      <span class="topic-chip-meta">${esc(t.section)}</span>
                    </button>
                    <button type="button" class="topic-sub-trigger${isOpen ? " open" : ""}${isFiltered ? " filtered" : ""}" data-exam-topic-dd="${t.id}" aria-expanded="${isOpen}">
                      <span>${triggerText}</span>${chev}
                    </button>
                  </div>
                  <div class="topic-dropdown${isOpen ? " open" : ""}">
                    <button type="button" class="topic-dd-item master" data-exam-topic-toggle="${t.id}">
                      <span class="dd-check${isAll ? " checked" : ""}">${isAll ? checkSvg : ""}</span>
                      <span>All ${t.subtypes.length} types</span>
                    </button>
                    <div class="topic-dd-divider"></div>
                    ${t.subtypes.map((s) => {
                      const on = ex.selectedSubtypes.has(s.id);
                      return `<button type="button" class="topic-dd-item" data-exam-sub-toggle="${s.id}"><span class="dd-check${on ? " checked" : ""}">${on ? checkSvg : ""}</span><span>${esc(s.label)}</span></button>`;
                    }).join("")}
                  </div>
                </div>`;
            }).join("")}
          </div>

          <div class="exam-config-row">
            <div class="config-group">
              <span class="config-label">Difficulty</span>
              <div class="segmented" role="group" aria-label="Exam difficulty">
                ${["easy", "normal", "hard", "extreme"].map((d) => `<button type="button" class="seg-btn${ex.difficulty === d ? " active" : ""}" data-exam-set="difficulty:${d}">${d[0].toUpperCase() + d.slice(1)}</button>`).join("")}
              </div>
              <span class="config-hint">${esc(EXAM_DIFF_NOTES[ex.difficulty])}</span>
            </div>

            <div class="config-group">
              <span class="config-label">Number of questions</span>
              <div class="segmented" role="group" aria-label="Question count">
                ${[5, 8, 12].map((n) => `<button type="button" class="seg-btn${!ex.customCountOpen && ex.count === n ? " active" : ""}" data-exam-count="${n}">${n}</button>`).join("")}
                <button type="button" class="seg-btn${ex.customCountOpen ? " active" : ""}" data-exam-count-custom="1">Custom</button>
              </div>
              ${ex.customCountOpen ? renderRulerHtml({
                id: "count", label: "Question count", min: 1, max: 30, value: ex.count,
                unit: ex.count === 1 ? "question" : "questions", majorStep: 5, tickStep: 1
              }) : ""}
              <span class="config-hint" id="exam-count-hint">${ex.count} question${ex.count === 1 ? "" : "s"} balanced across your selected topics</span>
            </div>
          </div>

          <div class="exam-config-row">
            <div class="config-group">
              <span class="config-label">Feedback style</span>
              <div class="segmented" role="group" aria-label="Feedback style">
                <button type="button" class="seg-btn${ex.gradingMode === "instant" ? " active" : ""}" data-exam-set="gradingMode:instant">Step-by-step</button>
                <button type="button" class="seg-btn${ex.gradingMode === "end" ? " active" : ""}" data-exam-set="gradingMode:end">Grade at end</button>
              </div>
              <span class="config-hint">${ex.gradingMode === "instant" ? "Check each question immediately and see the exact derivation before moving on" : "Navigate freely between all questions and grade everything together at the end"}</span>
            </div>

            <div class="config-group">
              <span class="config-label">Timer</span>
              <div class="segmented" role="group" aria-label="Exam timer">
                <button type="button" class="seg-btn${!ex.customTimerOpen && ex.timerMin === 0 ? " active" : ""}" data-exam-timer="0">No limit</button>
                <button type="button" class="seg-btn${!ex.customTimerOpen && ex.timerMin === 15 ? " active" : ""}" data-exam-timer="15">15 min</button>
                <button type="button" class="seg-btn${!ex.customTimerOpen && ex.timerMin === 30 ? " active" : ""}" data-exam-timer="30">30 min</button>
                <button type="button" class="seg-btn${ex.customTimerOpen ? " active" : ""}" data-exam-timer-custom="1">Custom</button>
              </div>
              ${ex.customTimerOpen ? renderRulerHtml({
                id: "timerMin", label: "Timer minutes", min: 5, max: 120, value: ex.timerMin || 20,
                unit: (ex.timerMin || 20) === 1 ? "minute" : "minutes", majorStep: 30, tickStep: 5
              }) : ""}
              <span class="config-hint" id="exam-timer-hint">${ex.timerMin === 0 ? "Tracks elapsed time quietly without cutting you off" : `Counts down from ${ex.timerMin} minute${ex.timerMin === 1 ? "" : "s"} and submits automatically at 00:00`}</span>
            </div>
          </div>

          <div class="exam-config-row">
            <div class="config-group">
              <span class="config-label">Exam hints</span>
              <div class="segmented" role="group" aria-label="Exam hints during exam">
                <button type="button" class="seg-btn${ex.hintsOn ? " active" : ""}" data-exam-set="hintsOn:true">On</button>
                <button type="button" class="seg-btn${!ex.hintsOn ? " active" : ""}" data-exam-set="hintsOn:false">Off</button>
              </div>
              <span class="config-hint">${ex.hintsOn ? "Show Hint button, method guides, question badges, and in-question hints (like domain rules, ASTC, and shortcuts)" : "Closed-book mode — hides Hint, documentation links, topic badges, and in-question giveaways until you finish"}</span>
            </div>

            <div class="config-group">
              <span class="config-label">Extra attempts per question</span>
              <div class="segmented" role="group" aria-label="Extra attempts per question">
                <button type="button" class="seg-btn${!ex.customAttemptsOpen && ex.maxAttempts === 0 ? " active" : ""}" data-exam-attempts="0">Off</button>
                ${[1, 3, 5].map((n) => `<button type="button" class="seg-btn${!ex.customAttemptsOpen && ex.maxAttempts === n ? " active" : ""}" data-exam-attempts="${n}">${n}</button>`).join("")}
                <button type="button" class="seg-btn${ex.customAttemptsOpen ? " active" : ""}" data-exam-attempts-custom="1">Custom</button>
              </div>
              ${ex.customAttemptsOpen ? renderRulerHtml({
                id: "maxAttempts", label: "Extra attempts", min: 1, max: 10, value: ex.maxAttempts || 3,
                unit: (ex.maxAttempts || 3) === 1 ? "extra attempt" : "extra attempts", majorStep: 5, tickStep: 1
              }) : ""}
              <span class="config-hint" id="exam-attempts-hint">${ex.maxAttempts === 0
                ? "Off — 1 try per question (shows answer immediately on wrong check)"
                : `Done until right — 1 initial check + ${ex.maxAttempts} extra attempt${ex.maxAttempts === 1 ? "" : "s"} (${ex.maxAttempts + 1} total tries). Hides the solution until solved or all retries are used.`}</span>
            </div>
          </div>

          <div style="display:flex;align-items:center;justify-content:flex-end;gap:12px;padding-top:16px;border-top:1px solid var(--hairline);">
            <button type="button" class="btn btn-primary" data-action="exam-start" ${ex.selectedSubtypes.size === 0 ? "disabled" : ""}>Start exam</button>
          </div>
        </section>

        ${ex.history.length ? `
          <div class="card">
            <h2 class="card-title" style="margin-bottom:12px;">Past exam attempts</h2>
            <div class="data-table-wrap">
              <table class="data-table">
                <thead><tr><th>Date</th><th>Difficulty</th><th>Mode</th><th>Score</th><th>Time</th><th></th></tr></thead>
                <tbody>
                  ${ex.history.map((h, i) => `
                    <tr>
                      <td class="mono">${esc(h.date.slice(0, 10))}</td>
                      <td>${esc(h.difficulty)}</td>
                      <td>${h.hintsOn ? "Open-book" : "Closed-book"}</td>
                      <td class="mono">${h.score}/${h.total} (${h.pct}%)</td>
                      <td class="mono">${formatClock(h.elapsedSec)}</td>
                      <td><button type="button" class="method-pill" data-exam-view-hist="${i}">Review</button></td>
                    </tr>
                  `).join("")}
                </tbody>
              </table>
            </div>
          </div>
        ` : ""}
      </div>
    `;
  }

  function renderExamActiveHtml() {
    const ex = state.exam;
    const idx = ex.currentIdx;
    const total = ex.questions.length;
    const q = ex.questions[idx];
    const raw = ex.answers[idx] || {};
    const grade = ex.grades[idx] || null;
    const checked = Boolean(grade);
    const usedAtt = ex.attemptsUsed[idx] || 0;
    const totalTries = 1 + (ex.maxAttempts || 0);
    const leftAtt = Math.max(0, totalTries - usedAtt);
    const answeredCount = ex.questions.filter((_, i) => Object.values(ex.answers[i] || {}).some((v) => String(v || "").trim() !== "")).length;
    const completedCount = ex.gradingMode === "instant"
      ? ex.grades.filter(Boolean).length
      : answeredCount;
    const pct = total ? Math.round((completedCount / total) * 100) : 0;
    const diffStr = String(q.difficulty || ex.difficulty || "normal");
    const diffLabel = diffStr[0].toUpperCase() + diffStr.slice(1);
    const subtypeMeta = E.DRILL_TOPICS.find((t) => t.id === (q.subId || q.kind));
    const subtypeLabel = q.subLabel || q.label || subtypeMeta?.label || "";
    const guideObj = q.docKey ? D.getDocById(q.docKey) : null;
    const isRetryMode = ex.maxAttempts > 0;

    let primaryCta = "";
    if (ex.gradingMode === "instant") {
      if (!checked) {
        const checkLabel = (isRetryMode && usedAtt > 0)
          ? `Try again (${leftAtt} left)`
          : "Check answer";
        primaryCta = `<button type="button" class="btn btn-primary" data-action="exam-check-one">${checkLabel}</button>`;
      } else if (idx < total - 1) {
        primaryCta = `<button type="button" class="btn btn-primary" data-exam-jump="${idx + 1}">Next question</button>`;
      } else {
        primaryCta = `<button type="button" class="btn btn-primary" data-action="exam-finish">View exam results</button>`;
      }
    } else {
      primaryCta = idx < total - 1
        ? `<button type="button" class="btn btn-primary" data-exam-jump="${idx + 1}">Next question</button>`
        : `<button type="button" class="btn btn-primary" data-action="exam-finish">Finish &amp; grade exam</button>`;
    }

    const restoredBannerHtml = ex.restoredNotice ? `
      <div class="exam-restored-banner">
        <span>Exam restored after reload — all your typed answers and timer were preserved.</span>
        <button type="button" class="btn" style="height:26px;padding:0 10px;font-size:12px;" data-action="exam-dismiss-restored">Dismiss</button>
      </div>
    ` : "";

    return `
      <div class="exam-stage">
        ${restoredBannerHtml}
        <div style="display:flex;flex-direction:column;gap:12px;">
          <div class="exam-progress-track"><div class="exam-progress-fill" style="width:${pct}%;"></div></div>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
            <div class="q-pill-bar">
              ${ex.questions.map((item, i) => {
                const hasAns = Object.values(ex.answers[i] || {}).some((v) => String(v || "").trim() !== "");
                const g = ex.grades[i];
                const cls = [
                  i === idx ? "current" : "",
                  hasAns ? "answered" : "",
                  ex.flagged[i] ? "flagged" : "",
                  g ? (g.correct ? "correct" : "wrong") : ""
                ].filter(Boolean).join(" ");
                return `<button type="button" class="q-pill ${cls}" data-exam-jump="${i}">${i + 1}</button>`;
              }).join("")}
            </div>
            ${ex.gradingMode === "end" ? `<button type="button" class="btn" data-action="exam-finish">Submit exam (${answeredCount}/${total})</button>` : ""}
          </div>
        </div>

        <div class="card">
          <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:16px;">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              ${ex.hintsOn
                ? `<span class="status-pill neutral">${esc(q.section || "")}${q.topicTitle ? ` · ${esc(q.topicTitle)}` : ""}</span>`
                : `<span class="status-pill neutral">Question ${idx + 1} of ${total}</span>`
              }
              <span class="status-pill ${diffStr === "extreme" ? "neg" : "neutral"}">${esc(diffLabel)}</span>
              ${ex.hintsOn && subtypeLabel ? `<span class="status-pill neutral">${esc(subtypeLabel)}</span>` : ""}
              ${isRetryMode ? `<span class="status-pill ${checked ? (grade && grade.correct ? "pos" : "neg") : (leftAtt <= 1 && usedAtt > 0 ? "neg" : "neutral")}">${checked
                ? (grade && grade.correct ? `Solved (${usedAtt}/${totalTries})` : "0 attempts left")
                : (usedAtt === 0 ? `+${ex.maxAttempts} extra ${ex.maxAttempts === 1 ? "attempt" : "attempts"}` : `${leftAtt} ${leftAtt === 1 ? "attempt" : "attempts"} left`)
              }</span>` : ""}
            </div>
            <div class="control-bar" style="flex-shrink:0;">
              ${ex.hintsOn ? `<button type="button" class="btn" data-action="exam-toggle-hint">${ex.showHint[idx] ? "Hide hint" : "Hint"}</button>` : ""}
              <button type="button" class="btn" data-action="exam-flag">${ex.flagged[idx] ? "Flagged" : "Flag"}</button>
            </div>
          </div>

          <div class="q-prompt-box"><span style="font-weight:500;color:var(--text-secondary);margin-right:6px;">${idx + 1}.</span>${renderRichText(ex.hintsOn ? q.prompt : q.promptClean)}</div>

          ${ex.hintsOn && q.docKey ? `
            <div class="method-strip" style="margin-top:10px;">
              <span class="method-strip-label">Ways to solve this:</span>
              <button type="button" class="method-pill" data-exam-doc="${esc(q.docKey)}">${esc(guideObj?.title || subtypeLabel || "Read guide")}</button>
            </div>
          ` : ""}

          ${ex.hintsOn && ex.showHint[idx] ? `<div class="info-banner" style="margin-top:12px;"><strong>Hint:</strong> ${renderRichText(q.hint)}</div>` : ""}

          ${renderAnswerInputsHtml(q, raw, checked, grade, ex.invalidMap, "exam")}

          ${ex.precheckMsg ? `<div style="margin-top:12px;"><span class="status-pill warn">${esc(ex.precheckMsg)}</span></div>` : ""}

          ${!checked && ex.lastWrongTry && ex.lastWrongTry[idx] ? `
            <div class="info-banner warn" style="margin-top:14px;">
              <strong>Not quite.</strong> ${leftAtt} attempt${leftAtt === 1 ? "" : "s"} remaining — adjust your answer and check again.
            </div>
          ` : ""}

          ${checked ? `
            <div class="info-banner ${grade.correct ? "pos" : "neg"}" style="margin-top:14px;">
              <strong>${grade.correct ? "Correct." : "Incorrect."}</strong> Exact answer: ${renderTex(q.answerTex)}
              <div style="margin-top:6px;">${renderRichText(q.solution)}</div>
            </div>
          ` : ""}

          <div class="action-bar" style="justify-content:space-between;margin-top:20px;padding-top:16px;border-top:1px solid var(--hairline);">
            <button type="button" class="btn" data-exam-jump="${Math.max(0, idx - 1)}" ${idx === 0 ? "disabled" : ""}>Previous</button>
            <div class="control-bar">
              ${ex.gradingMode === "instant" && !checked && idx < total - 1 ? `<button type="button" class="btn" data-exam-jump="${idx + 1}">Skip for now</button>` : ""}
              ${primaryCta}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderReviewUserAnswerHtml(q, ans) {
    if (!ans) return `<span class="review-empty-chip">No answer entered</span>`;
    if (q.inputType === "choice") {
      return ans.choice
        ? `<div class="review-math-val">${esc(ans.choice)}</div>`
        : `<span class="review-empty-chip">No answer entered</span>`;
    }
    const fields = q.fields || [];
    const filled = fields.filter((f) => String(ans[f.key] ?? "").trim() !== "");
    if (!filled.length) return `<span class="review-empty-chip">No answer entered</span>`;
    if (fields.length === 1) {
      const val = String(ans[fields[0].key] ?? "").trim();
      const tex = E.partialExprToTex(val, null);
      return `<div class="review-math-val">${tex ? renderTex(tex, false, true) : esc(val)}</div>`;
    }
    return `<div class="review-multi-list">${fields.map((f) => {
      const val = String(ans[f.key] ?? "").trim();
      const tex = val ? E.partialExprToTex(val, null) : "";
      return `<div class="review-multi-row"><span class="review-multi-label">${esc(f.label)}</span>${val ? `<span class="review-math-val">${tex ? renderTex(tex, false, true) : esc(val)}</span>` : `<span class="review-empty-chip">No answer entered</span>`}</div>`;
    }).join("")}</div>`;
  }

  function renderExamSummaryHtml() {
    const ex = state.exam;
    const isSharedView = Boolean(ex.sharedView);
    if (isSharedView && ex.sharedView.loading) {
      return `
        <div class="exam-stage">
          <section class="card" style="display:flex;flex-direction:column;gap:12px;">
            <span class="status-pill neutral" style="align-self:flex-start;">Loading shared exam...</span>
            <h1 class="exam-heading">Fetching exam results</h1>
            <p class="exam-lead">Retrieving the shared CalculusLab exam snapshot.</p>
          </section>
        </div>
      `;
    }
    if (isSharedView && ex.sharedView.error) {
      return `
        <div class="exam-stage">
          <section class="card" style="display:flex;flex-direction:column;gap:12px;">
            <span class="status-pill neg" style="align-self:flex-start;"><span class="dot"></span>Link unavailable</span>
            <h1 class="exam-heading">Could not load shared exam</h1>
            <p class="exam-lead">${esc(ex.sharedView.error)}</p>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding-top:4px;">
              <button type="button" class="btn btn-primary" data-action="exam-new-setup">Take your own exam</button>
              <button type="button" class="btn" data-action="exam-close">Open CalculusLab</button>
            </div>
          </section>
        </div>
      `;
    }
    const isHistReview = !isSharedView && ex.viewingHistIdx !== null;
    const rec = isSharedView ? ex.sharedView.data : (isHistReview ? ex.history[ex.viewingHistIdx] : ex.history[0]);
    if (!rec) return "";

    const total = rec.total || rec.questions.length;
    const right = rec.score ?? rec.grades.filter((g) => g && g.correct).length;
    const pct = Math.round((right / Math.max(1, total)) * 100);

    // Per-topic breakdown with chapter sections
    const byTopic = new Map();
    const missedSubtypes = new Set();
    rec.questions.forEach((q, i) => {
      const ok = Boolean(rec.grades[i]?.correct);
      if (!ok && q.subId) missedSubtypes.add(q.subId);
      const tMeta = E.EXAM_TOPICS.find((t) => t.id === q.topicId || t.title === q.topicTitle);
      const key = tMeta?.id || q.topicTitle;
      const cur = byTopic.get(key) || {
        name: tMeta?.title || q.topicTitle,
        section: tMeta?.section || q.section || "",
        ok: 0,
        tot: 0
      };
      cur.tot++;
      if (ok) cur.ok++;
      byTopic.set(key, cur);
    });

    const topicRows = Array.from(byTopic.values()).map((r) => ({
      ...r,
      pct: Math.round((r.ok / Math.max(1, r.tot)) * 100)
    }));
    const strongest = [...topicRows].sort((a, b) => b.pct - a.pct || b.ok - a.ok)[0];
    const weakest = [...topicRows].sort((a, b) => a.pct - b.pct || a.ok - b.ok)[0];
    const hasStrong = strongest && strongest.ok > 0;
    const hasWeak = weakest && weakest.ok < weakest.tot;
    const avgSec = Math.round((rec.elapsedSec || 0) / Math.max(1, total));
    const diffStr = String(rec.difficulty || "normal");
    const diffCap = diffStr[0].toUpperCase() + diffStr.slice(1);
    const takenSuffix = rec.takenDate
      ? ` · Taken ${rec.takenDate}${rec.takenTime ? ` at ${rec.takenTime}` : ""}`
      : (rec.date ? ` · Taken ${rec.date.slice(0, 10)}` : "");
    const leadText = `${diffCap} difficulty · ${total} question${total === 1 ? "" : "s"} · ${formatClock(rec.elapsedSec)}${takenSuffix}`;
    const headingText = isSharedView ? "Shared exam results" : (isHistReview ? "Exam review" : "Exam complete");
    const extraAtt = Number(rec.maxAttempts) || 0;

    const shareIconSvg = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>`;

    const actionsHtml = isSharedView
      ? `
          <button type="button" class="btn btn-primary" data-action="exam-new-setup">Take your own exam</button>
          <button type="button" class="btn" data-action="exam-close">Open CalculusLab</button>
        `
      : `
          <button type="button" class="btn" data-action="exam-share-results" ${ex.shareBusy ? "disabled" : ""}>${shareIconSvg}<span>${ex.shareBusy ? "Preparing link..." : "Share results"}</span></button>
          ${missedSubtypes.size ? `<button type="button" class="btn btn-primary" data-action="exam-practice-missed">Practice missed topics</button>` : ""}
          <button type="button" class="btn ${missedSubtypes.size ? "" : "btn-primary"}" data-action="exam-new-setup">${isHistReview ? "Back to Exam setup" : "Configure new exam"}</button>
          <button type="button" class="btn" data-action="exam-close">Return to CalculusLab</button>
        `;

    const shareBarHtml = !isSharedView && ex.shareUrl ? `
      <div class="exam-share-bar">
        <div class="exam-share-row">
          <span class="stat-label">Shareable results link</span>
          <input type="text" class="exam-share-input" id="exam-share-url-input" value="${esc(ex.shareUrl)}" readonly aria-label="Shareable exam results link">
          <button type="button" class="btn btn-primary" data-action="exam-copy-share">${ex.shareCopied ? "Copied" : "Copy link"}</button>
          <button type="button" class="btn" data-action="exam-hide-share">Hide</button>
        </div>
        <span class="config-hint">Anyone with this link sees only this exam's score, topic breakdown, your answers, and exact solutions — never your exam log.</span>
      </div>
    ` : "";

    return `
      <div class="exam-stage wide">
        <div style="display:flex;flex-direction:column;gap:14px;">
          <div>
            ${isSharedView ? `<span class="status-pill neutral" style="margin-bottom:8px;">Shared snapshot · Single exam only</span>` : ""}
            <h1 class="exam-heading">${headingText}</h1>
            <p class="exam-lead">${esc(leadText)}</p>
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            ${actionsHtml}
          </div>
        </div>

        ${shareBarHtml}

        <div class="stat-row">
          <div class="stat-card">
            <span class="stat-label">Score</span>
            <span class="stat-value ${pct >= 80 ? "pos" : (pct < 50 ? "neg" : "accent")}">${right} / ${total}</span>
            <span class="stat-note">${pct}% exact accuracy</span>
          </div>
          <div class="stat-card">
            <span class="stat-label">Time</span>
            <span class="stat-value">${formatClock(rec.elapsedSec)}</span>
            <span class="stat-note">~${avgSec}s per question</span>
          </div>
          <div class="stat-card">
            <span class="stat-label">Strongest topic</span>
            <span class="stat-value text-val">${hasStrong ? esc(strongest.name) : "None yet"}</span>
            <span class="stat-note">${hasStrong ? `${strongest.ok}/${strongest.tot} (${strongest.pct}%)` : "No correct answers yet"}</span>
          </div>
          <div class="stat-card">
            <span class="stat-label">Needs review</span>
            <span class="stat-value text-val">${hasWeak ? esc(weakest.name) : "None"}</span>
            <span class="stat-note">${hasWeak ? `${weakest.ok}/${weakest.tot} (${weakest.pct}%)` : "Perfect across all topics"}</span>
          </div>
        </div>

        <section class="card">
          <div class="card-header" style="margin-bottom:8px;">
            <h2 class="card-title">Topic breakdown</h2>
          </div>
          <table class="breakdown-table">
            <thead>
              <tr>
                <th>Topic</th>
                <th>Section</th>
                <th style="text-align:right;">Correct</th>
                <th style="text-align:right;">Accuracy</th>
              </tr>
            </thead>
            <tbody>
              ${topicRows.map((r) => `
                <tr>
                  <td>${esc(r.name)}</td>
                  <td class="mono" style="color:var(--text-muted);">${esc(r.section)}</td>
                  <td class="num">${r.ok} / ${r.tot}</td>
                  <td class="num">${r.pct}%</td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </section>

        <div style="display:flex;flex-direction:column;gap:14px;">
          <h2 class="card-title">Question-by-question review</h2>
          ${rec.questions.map((q, i) => {
            const g = rec.grades[i];
            const ok = Boolean(g && g.correct);
            const ans = rec.answers[i] || {};
            const usedAtt = Array.isArray(rec.attemptsUsed) ? Number(rec.attemptsUsed[i] || 0) : 0;
            const guideObj = q.docKey ? D.getDocById(q.docKey) : null;
            return `
              <div class="review-item ${ok ? "is-correct" : "is-wrong"}">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
                  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                    <span class="status-pill ${ok ? "pos" : "neg"}"><span class="dot"></span>Q${i + 1} · ${ok ? "Correct" : "Incorrect"}</span>
                    <span class="status-pill neutral">${esc(q.section)} · ${esc(q.topicTitle)}</span>
                    ${extraAtt > 0 && usedAtt > 0 ? `<span class="status-pill neutral">${usedAtt}/${extraAtt + 1} ${usedAtt === 1 ? "try" : "tries"}</span>` : ""}
                  </div>
                  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                    <button type="button" class="btn" data-review-train="${i}">Train this question</button>
                    ${q.workspaceLink ? `<button type="button" class="btn" data-review-ws="${i}">Open in workspace</button>` : ""}
                  </div>
                </div>
                <div class="review-prompt">${renderRichText(q.prompt)}</div>
                <div class="review-compare">
                  <div class="review-pane review-pane-user">
                    <div class="review-pane-head">
                      <span class="review-pane-title">${isSharedView ? "Submitted answer" : "Your answer"}</span>
                      <span class="review-pane-tag ${ok ? "is-pos" : "is-neg"}">${ok ? "Verified" : "Needs fix"}</span>
                    </div>
                    <div>${renderReviewUserAnswerHtml(q, ans)}</div>
                  </div>
                  <div class="review-pane review-pane-exact">
                    <div class="review-pane-head">
                      <span class="review-pane-title">Exact solution</span>
                      <span class="review-pane-tag">Reference</span>
                    </div>
                    <div class="review-math-val">${renderTex(q.answerTex)}</div>
                  </div>
                </div>
                <div class="info-banner"><strong>Derivation:</strong> ${renderRichText(q.solution)}</div>
                ${q.docKey ? `
                  <div class="method-strip">
                    <span class="method-strip-label">Read full guide:</span>
                    <button type="button" class="method-pill" data-review-doc="${esc(q.docKey)}">${esc(guideObj?.title || "Documentation")}</button>
                  </div>
                ` : ""}
              </div>`;
          }).join("")}
        </div>
      </div>
    `;
  }

  function renderExamOverlay(animate = false) {
    const ov = document.getElementById("exam-overlay");
    if (!ov) return;
    const ex = state.exam;
    if (!ex.open) {
      ov.hidden = true;
      document.body.classList.remove("exam-open");
      return;
    }
    ov.hidden = false;
    document.body.classList.add("exam-open");
    if (animate) {
      ov.classList.remove("entering");
      void ov.offsetWidth;
      ov.classList.add("entering");
    }
    const body = ex.phase === "setup" ? renderExamSetupHtml()
      : ex.phase === "active" ? renderExamActiveHtml()
        : renderExamSummaryHtml();
    ov.innerHTML = renderExamTopbarHtml() + body;
    bindRulers(ov);
  }

  function updateRulerDom(box, id, val, min, max) {
    const pct = ((val - min) / (max - min)) * 100;
    const fill = box.querySelector(".ruler-fill");
    const needle = box.querySelector(".ruler-needle");
    const live = box.querySelector(".ruler-live-val");
    const unit = box.querySelector(".custom-unit");
    const inp = box.querySelector(".custom-num-input");
    if (fill) fill.style.width = `${pct}%`;
    if (needle) needle.style.left = `${pct}%`;
    if (live) live.textContent = String(val);
    if (inp && document.activeElement !== inp) inp.value = String(val);
    if (unit) {
      unit.textContent = id === "count" ? (val === 1 ? "question" : "questions")
        : id === "timerMin" ? (val === 1 ? "minute" : "minutes")
          : (val === 1 ? "extra attempt" : "extra attempts");
    }
    box.querySelectorAll(".ruler-tick").forEach((tk) => {
      tk.classList.toggle("at-needle", Number(tk.dataset.tickVal) === val);
    });
    if (id === "count") {
      const h = document.getElementById("exam-count-hint");
      if (h) h.textContent = `${val} question${val === 1 ? "" : "s"} balanced across your selected topics`;
    } else if (id === "timerMin") {
      const h = document.getElementById("exam-timer-hint");
      if (h) h.textContent = `Counts down from ${val} minute${val === 1 ? "" : "s"} and submits automatically at 00:00`;
    } else if (id === "maxAttempts") {
      const h = document.getElementById("exam-attempts-hint");
      if (h) h.textContent = `Done until right — 1 initial check + ${val} extra attempt${val === 1 ? "" : "s"} (${val + 1} total tries). Hides the solution until solved or all retries are used.`;
    }
  }

  function bindRulers(container) {
    container.querySelectorAll("[data-ruler-track]").forEach((track) => {
      const id = track.dataset.rulerTrack;
      const box = track.closest("[data-ruler-id]");
      const min = Number(box.dataset.rulerMin);
      const max = Number(box.dataset.rulerMax);
      const step = id === "timerMin" ? 5 : 1;
      const setFromClientX = (clientX) => {
        const rect = track.getBoundingClientRect();
        const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
        const raw = min + ratio * (max - min);
        const snapped = Math.max(min, Math.min(max, Math.round(raw / step) * step));
        if (state.exam[id] !== snapped) {
          state.exam[id] = snapped;
          updateRulerDom(box, id, snapped, min, max);
        }
      };
      let dragging = false;
      track.addEventListener("pointerdown", (ev) => {
        if (ev.target.closest("[data-ruler-snap]")) return;
        dragging = true;
        track.classList.add("dragging");
        track.setPointerCapture(ev.pointerId);
        setFromClientX(ev.clientX);
      });
      track.addEventListener("pointermove", (ev) => { if (dragging) setFromClientX(ev.clientX); });
      const end = () => { dragging = false; track.classList.remove("dragging"); };
      track.addEventListener("pointerup", end);
      track.addEventListener("pointercancel", end);
    });
  }

  // =========================================================================
  // 8. SAVED PRESETS, THEME TOGGLE & WORKSPACE RENDER LOOP
  // =========================================================================
  function renderSavedList() {
    const host = document.getElementById("saved-list");
    if (!host) return;
    if (!state.saved.length) {
      host.innerHTML = "";
      return;
    }
    host.innerHTML = state.saved.map((item, idx) => `
      <div class="saved-row">
        <button type="button" class="saved-load-btn" data-load-saved="${idx}">
          <span>${esc(item.label)}</span>
          <span class="saved-meta">${esc(item.tag)}</span>
        </button>
        <button type="button" class="saved-del-btn" data-del-saved="${idx}" aria-label="Delete saved item">×</button>
      </div>
    `).join("");
  }

  function saveCurrentPreset() {
    const mode = state.mode;
    if (mode === "drills" || mode === "docs") return;
    const keyMap = { functions: "func", algebra: "alg", geometry: "geo", polynomials: "poly", rationals: "rat", explog: "exp", trig: "trig", analytic: "atrig" };
    const k = keyMap[mode];
    const snap = JSON.parse(JSON.stringify(state[k]));
    const firstExpr = state.func.exprs.find((e) => e.raw.trim())?.raw || "Graph";
    const labelMap = {
      functions: firstExpr.slice(0, 22),
      algebra: (state.alg.raw || "Algebra").slice(0, 22),
      geometry: (state.geo.raw || "Geometry").slice(0, 22),
      polynomials: (state.poly.raw || "Poly").slice(0, 22),
      rationals: (state.rat.raw || "Rational").slice(0, 22),
      explog: (state.exp.raw || "Exp/Log").slice(0, 22),
      trig: (state.trig.raw || "Trig").slice(0, 22),
      analytic: (state.atrig.raw || "Analytic").slice(0, 22)
    };
    state.saved.unshift({ mode, key: k, snap, label: labelMap[mode], tag: MODE_META[mode].title.split(" ")[0] });
    state.saved = state.saved.slice(0, 6);
    try { localStorage.setItem(LS_SAVED, JSON.stringify(state.saved)); } catch (_) {}
    renderSavedList();
  }

  function applyTheme(next) {
    const commit = () => {
      document.documentElement.setAttribute("data-theme", next);
      const mc = document.getElementById("theme-color-meta");
      if (mc) mc.setAttribute("content", next === "dark" ? "#141415" : "#fafafa");
      try { localStorage.setItem(LS_THEME, next); } catch (_) {}
      // Repaint any active canvas cleanly for the new theme
      renderWorkspace({ keepScroll: true });
    };
    if (document.startViewTransition && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      document.documentElement.classList.add("theme-switching");
      const vt = document.startViewTransition(() => commit());
      vt.finished.finally(() => document.documentElement.classList.remove("theme-switching"));
    } else {
      commit();
    }
  }

  function renderWorkspace(opts = {}) {
    const ws = document.getElementById("workspace");
    if (!ws) return;
    const meta = MODE_META[state.mode] || MODE_META.functions;
    document.getElementById("page-title").textContent = meta.title;
    document.getElementById("page-subtitle").textContent = meta.sub;
    document.body.classList.toggle("mode-docs", state.mode === "docs");

    document.querySelectorAll(".nav-item").forEach((b) => {
      b.classList.toggle("active", b.dataset.mode === state.mode);
    });
    document.getElementById("fmt-exact")?.classList.toggle("active", state.fmt === "exact");
    document.getElementById("fmt-dec")?.classList.toggle("active", state.fmt === "dec");
    const saveBtn = document.getElementById("save-preset-btn");
    if (saveBtn) saveBtn.disabled = (state.mode === "drills" || state.mode === "docs");

    let view;
    if (state.mode === "functions") view = renderFunctionsMode();
    else if (state.mode === "algebra") view = renderAlgebraMode();
    else if (state.mode === "geometry") view = renderGeometryMode();
    else if (state.mode === "polynomials") view = renderPolynomialsMode();
    else if (state.mode === "rationals") view = renderRationalsMode();
    else if (state.mode === "explog") view = renderExpLogMode();
    else if (state.mode === "trig") view = renderTrigMode();
    else if (state.mode === "analytic") view = renderAnalyticMode();
    else if (state.mode === "drills") view = renderDrillsMode();
    else view = renderDocsMode();

    ws.innerHTML = view.html;
    if (opts.animate) {
      ws.classList.remove("panel-enter");
      void ws.offsetWidth;
      ws.classList.add("panel-enter");
    }
    if (typeof view.afterRender === "function") {
      requestAnimationFrame(() => view.afterRender());
    }
    renderSavedList();
  }

  function setNested(obj, path, val) {
    const parts = path.split(".");
    let cur = obj;
    for (let i = 0; i < parts.length - 1; i++) {
      if (!cur[parts[i]]) cur[parts[i]] = {};
      cur = cur[parts[i]];
    }
    cur[parts[parts.length - 1]] = val;
  }

  function openWorkspaceLink(link) {
    if (!link) return;
    state.mode = link.mode;
    const keyMap = { functions: "func", algebra: "alg", geometry: "geo", polynomials: "poly", rationals: "rat", explog: "exp", trig: "trig", analytic: "atrig" };
    const k = keyMap[link.mode];
    if (k && link.state) {
      if (link.mode === "functions") {
        const s = link.state;
        if (s.tab === "composite") {
          const mk = (kind, c) => kind === "recip" ? `1/(x - ${c})` : `sqrt(x - ${c})`;
          state.func.exprs = [
            { id: 1, raw: `f(x) = ${mk(s.fKind, s.fC)}`, visible: true, colorIdx: 0 },
            { id: 2, raw: `g(x) = ${mk(s.gKind, s.gC)}`, visible: true, colorIdx: 1 },
            { id: 3, raw: "f(g(x))", visible: true, colorIdx: 2 }
          ];
          state.func.nextId = 4; state.func.activeId = 3; state.func.showSecant = false;
        } else if (s.family) {
          const a = s.a ?? 1, h = s.h ?? 0, kV = s.k ?? 0;
          const inside = Number(h) === 0 ? "x" : Number(h) > 0 ? `(x - ${h})` : `(x + ${Math.abs(h)})`;
          const core = s.family === "sqrt" ? `sqrt(${inside})` : s.family === "quad" ? `${inside}^2` : s.family === "cubic" ? `${inside}^3` : `${inside}`;
          const expr = `f(x) = ${a === 1 ? "" : `${a}*`}${core}${Number(kV) ? (Number(kV) > 0 ? ` + ${kV}` : ` - ${Math.abs(kV)}`) : ""}`;
          state.func.exprs = [
            { id: 1, raw: expr, visible: true, colorIdx: 0 },
            { id: 2, raw: "", visible: true, colorIdx: 1 }
          ];
          state.func.nextId = 3; state.func.activeId = 1;
          if (s.evalX !== undefined) { state.func.evalX = s.evalX; state.func.showSecant = true; }
          if (s.dqH !== undefined) state.func.dqH = s.dqH;
        }
      } else if (link.mode === "algebra" && (link.state.raw || link.state.kind)) {
        const s = link.state;
        const linStr = (a, b) => `${a === 1 ? "" : a === -1 ? "-" : a}x${Number(b) ? (Number(b) > 0 ? ` + ${b}` : ` - ${Math.abs(b)}`) : ""}`;
        if (s.raw) state.alg.raw = s.raw;
        else if (s.kind === "quad") state.alg.raw = `${s.a ?? 1}x^2 ${Number(s.b) >= 0 ? "+" : "-"} ${Math.abs(s.b ?? 0)}x ${Number(s.c) >= 0 ? "+" : "-"} ${Math.abs(s.c ?? 0)} = 0`;
        else if (s.kind === "radical") state.alg.raw = `sqrt(${linStr(s.a ?? 1, s.b ?? 0)}) = ${linStr(s.c ?? 1, s.d ?? 0)}`;
        else if (s.kind === "abs_ineq") state.alg.raw = `|${linStr(s.a ?? 1, s.b ?? 0)}| ${s.op || "<="} ${s.c ?? 0}`;
        else if (s.kind === "complex") {
          const fmtC = (re, im) => {
            const r = Number(re ?? 0), m = Number(im ?? 0);
            if (m === 0) return String(r);
            const iPart = Math.abs(m) === 1 ? "i" : `${Math.abs(m)}i`;
            if (r === 0) return m < 0 ? `-${iPart}` : iPart;
            return `${r} ${m < 0 ? "-" : "+"} ${iPart}`;
          };
          state.alg.raw = s.a !== undefined ? `(${fmtC(s.a, s.b)})/(${fmtC(s.c ?? 1, s.d)})` : `i^${s.powN ?? 23}`;
        }
      } else if (link.mode === "polynomials" && link.state.coeffs) {
        const P = E.parseCoeffList(link.state.coeffs);
        state.poly.raw = P ? E.formatPolyStr(P, "x", "exact") : link.state.coeffs;
        state.poly.customSynC = link.state.synC || "";
      } else if (link.mode === "rationals" && link.state.num && link.state.den) {
        const Pn = E.parseCoeffList(link.state.num), Pd = E.parseCoeffList(link.state.den);
        const nStr = Pn ? E.formatPolyStr(Pn, "x", "exact") : link.state.num;
        const dStr = Pd ? E.formatPolyStr(Pd, "x", "exact") : link.state.den;
        state.rat.raw = `(${nStr})/(${dStr})${link.state.ineqOp ? ` ${link.state.ineqOp} 0` : ""}`;
        if (link.state.tab) state.rat.tab = link.state.tab;
      } else if (link.mode === "geometry" && link.state.kind) {
        const s = link.state;
        if (s.kind === "circle") {
          const A = Number(s.A ?? 1), D = Number(s.D ?? 0), Ev = Number(s.E ?? 0), F = Number(s.F ?? 0);
          const aStr = A === 1 ? "" : String(A);
          const term = (c, v) => !c ? "" : (c > 0 ? ` + ${c === 1 ? "" : c}${v}` : ` - ${Math.abs(c) === 1 ? "" : Math.abs(c)}${v}`);
          const fTerm = !F ? "" : (F > 0 ? ` + ${F}` : ` - ${Math.abs(F)}`);
          state.geo.raw = `${aStr}x^2 + ${aStr}y^2${term(D, "x")}${term(Ev, "y")}${fTerm} = 0`;
        } else {
          state.geo.raw = `(${s.x1 ?? 0}, ${s.y1 ?? 0}), (${s.x2 ?? 1}, ${s.y2 ?? 1}), (${s.x3 ?? 0}, ${s.y3 ?? 0})`;
        }
      } else if (link.mode === "explog" && link.state.kind) {
        const s = link.state;
        const lin = (a, b) => `${Number(a) === 1 ? "" : Number(a) === -1 ? "-" : a}x${Number(b) ? (Number(b) > 0 ? ` + ${b}` : ` - ${Math.abs(b)}`) : ""}`;
        if (s.kind === "inverse") {
          state.exp.raw = `f(x) = (${lin(s.a ?? 1, s.b ?? 0)})/(${lin(s.c ?? 1, s.d ?? 0)})`;
        } else if (s.kind === "log_eval") {
          state.exp.raw = `log_${s.base ?? 2}(${s.arg ?? 8})`;
        } else if (s.kind === "exp_eq") {
          state.exp.raw = `${s.b ?? 2}^(${lin(s.px ?? 1, s.q ?? 0)}) = ${s.rhs ?? 8}`;
        } else if (s.kind === "log_eq") {
          const t1 = Number(s.s1) ? `x ${Number(s.s1) > 0 ? "+" : "-"} ${Math.abs(Number(s.s1))}` : "x";
          const t2 = Number(s.s2) ? `x ${Number(s.s2) > 0 ? "+" : "-"} ${Math.abs(Number(s.s2))}` : "x";
          state.exp.raw = `log_${s.base ?? 2}(${t1}) + log_${s.base ?? 2}(${t2}) = ${s.rhs ?? 2}`;
        }
      } else if (link.mode === "trig") {
        const s = link.state;
        if (s.tab === "wave") {
          const A = Number(s.A ?? 1), B = s.B ?? "1";
          state.trig.raw = `${A === 1 ? "" : A === -1 ? "-" : A}${s.fn || "sin"}(${B === "1" ? "" : B}x)`;
        } else if (s.tab === "inverse") {
          state.trig.raw = `${s.invFn || "asin"}(${s.invIn || "sqrt(3)/2"})`;
        } else if (s.deg !== undefined) {
          state.trig.deg = Number(s.deg);
          state.trig.r = Number(s.r ?? 6);
          state.trig.raw = s.r !== undefined ? `${s.deg}°, r = ${s.r}` : `${s.deg}°`;
        }
      } else if (link.mode === "analytic" && link.state.kind) {
        const s = link.state;
        if (s.kind === "sumdiff") state.atrig.raw = `${s.fn || "cos"}(${s.angleDeg ?? 15}°)`;
        else if (s.kind === "aux") state.atrig.raw = `${s.A ?? 5}sin(x) ${Number(s.B ?? 0) >= 0 ? "+" : "-"} ${Math.abs(Number(s.B ?? 0))}cos(x)`;
        else if (s.kind === "doublehalf") state.atrig.raw = `sin(x) = ${s.num ?? 3}/${s.den ?? 5}, Q${s.quad ?? 2}`;
        else if (s.kind === "trigeq") {
          const eqMap = {
            mult_sin: "2sin(2x) - sqrt(3) = 0",
            half_sin: "sin(x/2) = -1",
            factor_trap: "tan(x)sin^2(x) = tan(x)",
            quad_cos: "2cos^2(x) - cos(x) - 1 = 0"
          };
          state.atrig.raw = eqMap[s.eqId] || "2sin(2x) - sqrt(3) = 0";
        }
      } else {
        Object.assign(state[k], link.state);
      }
    }
    state.stepIdx = 99;
    if (state.exam.open) {
      state.exam.open = false;
      renderExamOverlay();
    }
    renderWorkspace({ animate: true });
  }

  function openDocGuide(docId, fromExam = false) {
    if (fromExam) {
      state.exam.pausedForDocs = true;
      stopExamTimer();
      state.exam.open = false;
      renderExamOverlay();
    } else if (state.mode !== "docs") {
      state.returnMode = state.mode;
    }
    state.mode = "docs";
    state.docsCat = "all";
    state.docsQuery = "";
    state.docsActiveId = docId;
    renderWorkspace({ animate: true });
    requestAnimationFrame(() => {
      const host = document.getElementById("docs-article-host");
      if (host) host.scrollTop = 0;
    });
  }

  // =========================================================================
  // 9. EVENT DELEGATION, SMART ZERO-CLEARING & TWO-LAYER INPUT SAFETY
  // =========================================================================
  // Smart zero-clearing & inline KaTeX caret sync on focus/blur
  document.addEventListener("focusin", (ev) => {
    const el = ev.target;
    if (el && el.dataset && el.dataset.ansInput) {
      const sk = el.dataset.ansInput;
      requestAnimationFrame(() => syncAnsMathField(sk));
      return;
    }
    if (el && el.dataset && el.dataset.freeInput) {
      const tool = el.dataset.freeInput;
      requestAnimationFrame(() => syncFreeMathField(tool));
      return;
    }
    if (el && el.dataset && el.dataset.exprInput) {
      const id = Number(el.dataset.exprInput);
      const changed = state.func.activeId !== id;
      state.func.activeId = id;
      document.querySelectorAll(".expr-row").forEach((r) => r.classList.toggle("active", Number(r.dataset.exprRow) === id));
      requestAnimationFrame(() => {
        syncExprMathField(id);
        if (changed) refreshDesmosLive();
      });
      return;
    }
    if (el && el.classList && el.classList.contains("num-input") && el.value.trim() === "0") {
      el.dataset.wasZero = "1";
      el.placeholder = "0";
      el.value = "";
    }
  });
  document.addEventListener("focusout", (ev) => {
    const el = ev.target;
    if (el && el.dataset && el.dataset.ansInput) {
      const sk = el.dataset.ansInput;
      requestAnimationFrame(() => syncAnsMathField(sk));
      return;
    }
    if (el && el.dataset && el.dataset.freeInput) {
      const tool = el.dataset.freeInput;
      requestAnimationFrame(() => syncFreeMathField(tool));
      return;
    }
    if (el && el.dataset && el.dataset.exprInput) {
      const id = Number(el.dataset.exprInput);
      requestAnimationFrame(() => {
        syncExprMathField(id);
        refreshDesmosLive();
      });
      return;
    }
    if (el && el.dataset && el.dataset.wasZero === "1") {
      delete el.dataset.wasZero;
      if (el.value.trim() === "") {
        el.value = "0";
        el.dispatchEvent(new Event("change", { bubbles: true }));
      }
    }
  });

  // Sync KaTeX caret position on arrow keys, Home/End, Select All, or click inside math field
  document.addEventListener("keyup", (ev) => {
    const el = ev.target;
    if (el && el.dataset && el.dataset.exprInput) syncExprMathField(Number(el.dataset.exprInput));
    else if (el && el.dataset && el.dataset.freeInput) syncFreeMathField(el.dataset.freeInput);
    else if (el && el.dataset && el.dataset.ansInput) syncAnsMathField(el.dataset.ansInput);
  });
  document.addEventListener("mouseup", (ev) => {
    const el = ev.target;
    if (el && el.dataset && el.dataset.exprInput) requestAnimationFrame(() => syncExprMathField(Number(el.dataset.exprInput)));
    else if (el && el.dataset && el.dataset.freeInput) requestAnimationFrame(() => syncFreeMathField(el.dataset.freeInput));
    else if (el && el.dataset && el.dataset.ansInput) requestAnimationFrame(() => syncAnsMathField(el.dataset.ansInput));
  });
  document.addEventListener("select", (ev) => {
    const el = ev.target;
    if (el && el.dataset && el.dataset.exprInput) syncExprMathField(Number(el.dataset.exprInput));
    else if (el && el.dataset && el.dataset.freeInput) syncFreeMathField(el.dataset.freeInput);
    else if (el && el.dataset && el.dataset.ansInput) syncAnsMathField(el.dataset.ansInput);
  }, true);

  // Layer 1 Keystroke Guard for purely numeric workspace inputs (never blocks Cmd/Ctrl/Alt or valid math chars)
  document.addEventListener("keydown", (ev) => {
    const el = ev.target;
    if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
    if (el && el.classList && el.classList.contains("num-input")) {
      if (ev.key.length === 1 && !/[0-9.\-+/]/.test(ev.key)) {
        ev.preventDefault();
      }
    }
  }, true);

  // Global keyboard shortcuts ([ / ] step scrubber, Escape close dropdowns/drawers)
  document.addEventListener("keydown", (ev) => {
    const tag = document.activeElement?.tagName;
    if (ev.key === "Escape") {
      if (state.drillOpen) { state.drillOpen = false; renderWorkspace(); return; }
      if (state.exam.openTopicDd) { state.exam.openTopicDd = null; renderExamOverlay(); return; }
      closeMobileDrawer();
      return;
    }
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
      // Drill combobox arrow / enter navigation
      if (document.activeElement?.id === "drill-topic-input") {
        const matches = filterDrillTopics(state.drillSearchQuery);
        if (ev.key === "ArrowDown" && matches.length) {
          ev.preventDefault();
          state.drillActiveIdx = (state.drillActiveIdx + 1) % matches.length;
          const list = document.getElementById("drill-topic-list");
          if (list) list.innerHTML = renderDrillTopicListHtml(state.drillSearchQuery);
        } else if (ev.key === "ArrowUp" && matches.length) {
          ev.preventDefault();
          state.drillActiveIdx = (state.drillActiveIdx - 1 + matches.length) % matches.length;
          const list = document.getElementById("drill-topic-list");
          if (list) list.innerHTML = renderDrillTopicListHtml(state.drillSearchQuery);
        } else if (ev.key === "Enter" && matches.length) {
          ev.preventDefault();
          const chosen = matches[Math.min(state.drillActiveIdx, matches.length - 1)]?.topic;
          if (chosen) {
            state.drillKind = chosen.id;
            state.drillOpen = false;
            state.drillSearchQuery = "";
            state.drillQ = null;
            renderWorkspace();
          }
        }
      }
      // Desmos expression list: Enter adds/advances row, Backspace on empty deletes row
      if (document.activeElement?.dataset?.exprInput) {
        const id = Number(document.activeElement.dataset.exprInput);
        const idx = state.func.exprs.findIndex((e) => e.id === id);
        if (ev.key === "Enter") {
          ev.preventDefault();
          if (idx >= 0 && idx < state.func.exprs.length - 1) {
            const nextId = state.func.exprs[idx + 1].id;
            state.func.activeId = nextId;
            document.querySelector(`[data-expr-input="${nextId}"]`)?.focus();
          } else {
            const newId = state.func.nextId++;
            state.func.exprs.push({ id: newId, raw: "", visible: true, colorIdx: (state.func.exprs.length) % 6 });
            state.func.activeId = newId;
            renderWorkspace();
            document.querySelector(`[data-expr-input="${newId}"]`)?.focus();
          }
          return;
        }
        if (ev.key === "Backspace" && document.activeElement.value === "" && state.func.exprs.length > 1) {
          ev.preventDefault();
          state.func.exprs.splice(idx, 1);
          const prev = state.func.exprs[Math.max(0, idx - 1)];
          state.func.activeId = prev.id;
          renderWorkspace();
          const inp = document.querySelector(`[data-expr-input="${prev.id}"]`);
          if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
          return;
        }
      }
      // Enter submits answer in Drills or Exam Mode naturally
      if (ev.key === "Enter" && document.activeElement?.dataset?.ansInput) {
        ev.preventDefault();
        const [scope] = document.activeElement.dataset.ansInput.split(":");
        if (scope === "drill") {
          document.querySelector('[data-action="drill-verify"]')?.click();
        } else if (scope === "exam") {
          const checkBtn = document.querySelector('[data-action="exam-check-one"]');
          if (checkBtn) checkBtn.click();
          else if (state.exam.currentIdx < state.exam.questions.length - 1) {
            state.exam.currentIdx++;
            state.exam.invalidMap = {};
            state.exam.precheckMsg = "";
            renderExamOverlay();
          }
        }
      }
      return;
    }
    if (!state.exam.open && (ev.key === "[" || ev.key === "]")) {
      const btns = Array.from(document.querySelectorAll(".step-row"));
      if (btns.length) {
        const cur = Math.max(0, Math.min(state.stepIdx, btns.length - 1));
        state.stepIdx = ev.key === "[" ? Math.max(0, cur - 1) : Math.min(btns.length - 1, cur + 1);
        renderWorkspace();
      }
    }
  });

  // Live inputs (docs search without focus loss, drill combobox search, slider scrub, answer typing)
  document.addEventListener("input", (ev) => {
    const el = ev.target;
    if (!el) return;
    if (el.dataset.freeInput) {
      const tool = el.dataset.freeInput;
      if (tool === "alg") state.alg.raw = el.value;
      else if (tool === "geo") state.geo.raw = el.value;
      else if (tool === "poly") { state.poly.raw = el.value; state.poly.customSynC = ""; }
      else if (tool === "rat") state.rat.raw = el.value;
      else if (tool === "exp") state.exp.raw = el.value;
      else if (tool === "trig") state.trig.raw = el.value;
      else if (tool === "atrig") state.atrig.raw = el.value;
      refreshFreeTool(tool);
      return;
    }
    if (el.dataset.exprInput) {
      const id = Number(el.dataset.exprInput);
      const item = state.func.exprs.find((e) => e.id === id);
      if (item) {
        item.raw = el.value;
        state.func.activeId = id;
        refreshDesmosLive();
      }
      return;
    }
    if (el.id === "docs-search-input") {
      state.docsQuery = el.value;
      const matches = D.searchDocs(state.docsQuery, state.docsCat);
      if (matches.length && !matches.some((g) => g.id === state.docsActiveId)) {
        state.docsActiveId = matches[0].id;
        const art = document.getElementById("docs-article-host");
        if (art) { art.innerHTML = renderDocArticleHtml(matches[0]); art.scrollTop = 0; }
      }
      const list = document.getElementById("docs-list");
      if (list) list.innerHTML = renderDocsListHtml(matches);
      const cnt = document.getElementById("docs-count");
      if (cnt) cnt.textContent = `${matches.length} of ${D.GUIDES.length} guides`;
      const clr = document.getElementById("docs-clear-btn");
      if (clr) clr.hidden = !state.docsQuery;
      return;
    }
    if (el.id === "drill-topic-input") {
      state.drillSearchQuery = el.value;
      state.drillActiveIdx = 0;
      const list = document.getElementById("drill-topic-list");
      if (list) list.innerHTML = renderDrillTopicListHtml(state.drillSearchQuery);
      const clr = document.getElementById("drill-topic-clear-btn");
      if (clr) clr.style.display = state.drillSearchQuery ? "inline-flex" : "none";
      return;
    }
    if (el.dataset.ansInput) {
      const sk = el.dataset.ansInput;
      const [scope, key] = sk.split(":");
      const wrap = document.querySelector(`[data-ans-wrap="${sk}"]`);
      if (scope === "drill") {
        state.drillRaw[key] = el.value;
        if (state.drillInvalid[key]) {
          delete state.drillInvalid[key];
          if (wrap) wrap.classList.remove("invalid-fmt");
        }
      } else if (scope === "exam") {
        const idx = state.exam.currentIdx;
        if (!state.exam.answers[idx]) state.exam.answers[idx] = {};
        state.exam.answers[idx][key] = el.value;
        if (state.exam.lastWrongTry && state.exam.lastWrongTry[idx]) {
          state.exam.lastWrongTry[idx] = false;
        }
        if (state.exam.invalidMap[key]) {
          delete state.exam.invalidMap[key];
          if (wrap) wrap.classList.remove("invalid-fmt");
        }
        saveExamActive();
      }
      syncAnsMathField(sk);
    }
  });

  // Commit workspace parameter changes on change / Enter
  document.addEventListener("change", (ev) => {
    const el = ev.target;
    if (!el) return;
    if (el.dataset.bind) {
      setNested(state, el.dataset.bind, el.value.trim() || "0");
      state.stepIdx = 99;
      renderWorkspace();
      return;
    }
    if (el.dataset.rulerInput) {
      const id = el.dataset.rulerInput;
      const min = id === "timerMin" ? 5 : 1;
      const max = id === "timerMin" ? 120 : id === "maxAttempts" ? 10 : 30;
      const v = Math.max(min, Math.min(max, Math.trunc(Number(el.value) || min)));
      state.exam[id] = v;
      renderExamOverlay();
    }
  });

  function closeMobileDrawer() {
    document.getElementById("sidebar")?.classList.remove("open");
    const bd = document.getElementById("mobile-backdrop");
    if (bd) bd.hidden = true;
  }

  // Click delegation
  document.addEventListener("click", (ev) => {
    const target = ev.target.closest("button, [data-ruler-snap]");
    // Close open popovers on outside click (if clicking another button, let that action fire immediately!)
    if (state.drillOpen && !ev.target.closest("#drill-topic-box")) {
      state.drillOpen = false;
      if (!target) { renderWorkspace(); return; }
    }
    if (state.exam.openTopicDd && !ev.target.closest(".topic-card-wrap")) {
      state.exam.openTopicDd = null;
      if (!target) { renderExamOverlay(); return; }
    }
    if (!target) return;

    // Sidebar navigation
    if (target.id === "brand-home") { state.mode = "functions"; state.stepIdx = 99; closeMobileDrawer(); renderWorkspace({ animate: true }); return; }
    if (target.dataset.mode) { state.mode = target.dataset.mode; state.stepIdx = 99; closeMobileDrawer(); renderWorkspace({ animate: true }); return; }
    if (target.id === "mobile-menu-btn") {
      document.getElementById("sidebar")?.classList.toggle("open");
      const bd = document.getElementById("mobile-backdrop");
      if (bd) bd.hidden = !document.getElementById("sidebar")?.classList.contains("open");
      return;
    }
    if (target.id === "save-preset-btn") { saveCurrentPreset(); return; }
    if (target.dataset.loadSaved !== undefined) {
      const item = state.saved[Number(target.dataset.loadSaved)];
      if (item) {
        const snap = JSON.parse(JSON.stringify(item.snap));
        // Migrate legacy pre-v1.7 saved snapshots that lack .raw via openWorkspaceLink
        if (item.mode !== "functions" && snap && typeof snap.raw !== "string") {
          openWorkspaceLink({ mode: item.mode, state: snap });
        } else {
          state.mode = item.mode;
          state[item.key] = snap;
          state.stepIdx = 99;
          closeMobileDrawer();
          renderWorkspace({ animate: true });
        }
      }
      return;
    }
    if (target.dataset.delSaved !== undefined) {
      state.saved.splice(Number(target.dataset.delSaved), 1);
      try { localStorage.setItem(LS_SAVED, JSON.stringify(state.saved)); } catch (_) {}
      renderSavedList();
      return;
    }

    // Format & Theme toggles
    if (target.dataset.fmt) { state.fmt = target.dataset.fmt; renderWorkspace(); if (state.exam.open) renderExamOverlay(); return; }
    if (target.id === "theme-toggle" || target.dataset.action === "toggle-theme") {
      const cur = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
      applyTheme(cur === "dark" ? "light" : "dark");
      return;
    }

    if (target.dataset.freeClear) {
      const tool = target.dataset.freeClear;
      if (tool === "alg") state.alg.raw = "";
      else if (tool === "geo") state.geo.raw = "";
      else if (tool === "poly") { state.poly.raw = ""; state.poly.customSynC = ""; }
      else if (tool === "rat") state.rat.raw = "";
      else if (tool === "exp") state.exp.raw = "";
      else if (tool === "trig") state.trig.raw = "";
      else if (tool === "atrig") state.atrig.raw = "";
      const inp = document.querySelector(`[data-free-input="${tool}"]`);
      if (inp) { inp.value = ""; inp.focus(); }
      refreshFreeTool(tool);
      return;
    }
    // Desmos expression list & viewport controls
    if (target.dataset.action === "expr-add") {
      const newId = state.func.nextId++;
      state.func.exprs.push({ id: newId, raw: "", visible: true, colorIdx: state.func.exprs.length % 6 });
      state.func.activeId = newId;
      renderWorkspace();
      document.querySelector(`[data-expr-input="${newId}"]`)?.focus();
      return;
    }
    if (target.dataset.exprSelect) {
      const id = Number(target.dataset.exprSelect);
      state.func.activeId = id;
      document.querySelectorAll(".expr-row").forEach((r) => r.classList.toggle("active", Number(r.dataset.exprRow) === id));
      refreshDesmosLive();
      return;
    }
    if (target.dataset.exprVis) {
      const item = state.func.exprs.find((e) => e.id === Number(target.dataset.exprVis));
      if (item) {
        item.visible = !item.visible;
        target.classList.toggle("hidden-curve", !item.visible);
        refreshDesmosLive();
      }
      return;
    }
    if (target.dataset.exprDel) {
      const id = Number(target.dataset.exprDel);
      if (state.func.exprs.length > 1) {
        state.func.exprs = state.func.exprs.filter((e) => e.id !== id);
        if (state.func.activeId === id) state.func.activeId = state.func.exprs[0].id;
        renderWorkspace();
      }
      return;
    }
    if (target.dataset.action === "secant-off") {
      if (state.func.showSecant) { state.func.showSecant = false; renderWorkspace(); }
      return;
    }
    if (target.dataset.action === "secant-on") {
      if (!state.func.showSecant) { state.func.showSecant = true; renderWorkspace(); }
      return;
    }
    if (target.dataset.desmosZoom) {
      const z = target.dataset.desmosZoom;
      if (z === "in") state.func.view.xSpan = Math.max(0.04, state.func.view.xSpan * 0.72);
      else if (z === "out") state.func.view.xSpan = Math.min(1200, state.func.view.xSpan * 1.38);
      else state.func.view = { cx: 0, cy: 0, xSpan: 16 };
      paintDesmosCanvas();
      return;
    }
    if (target.dataset.subtab) {
      const [path, val] = target.dataset.subtab.split(":");
      setNested(state, path, val); state.stepIdx = 99; renderWorkspace(); return;
    }
    if (target.dataset.set) {
      const [path, val] = target.dataset.set.split(":");
      setNested(state, path, val); state.stepIdx = 99; renderWorkspace(); return;
    }
    if (target.dataset.stepGo !== undefined) { state.stepIdx = Number(target.dataset.stepGo); renderWorkspace(); return; }

    // Documentation links & autonomous scrolling
    if (target.dataset.openDoc) { openDocGuide(target.dataset.openDoc, false); return; }
    if (target.dataset.docsCat) { state.docsCat = target.dataset.docsCat; renderWorkspace(); return; }
    if (target.dataset.docSelect) {
      state.docsActiveId = target.dataset.docSelect;
      const list = document.getElementById("docs-list");
      const savedListScroll = list ? list.scrollTop : 0;
      const doc = D.getDocById(state.docsActiveId);
      const art = document.getElementById("docs-article-host");
      if (art) { art.innerHTML = renderDocArticleHtml(doc); art.scrollTop = 0; }
      document.querySelectorAll(".doc-item").forEach((el) => el.classList.toggle("active", el.dataset.docSelect === state.docsActiveId));
      if (list) list.scrollTop = savedListScroll;
      return;
    }
    if (target.dataset.action === "docs-clear") { state.docsQuery = ""; renderWorkspace(); return; }
    if (target.dataset.action === "docs-back") { state.mode = state.returnMode || "functions"; state.returnMode = null; renderWorkspace({ animate: true }); return; }

    // Drills combobox & actions
    if (target.id === "drill-topic-trigger") { state.drillOpen = true; state.drillActiveIdx = 0; renderWorkspace(); return; }
    if (target.dataset.action === "drill-topic-clear") {
      state.drillSearchQuery = ""; state.drillActiveIdx = 0;
      const inp = document.getElementById("drill-topic-input");
      if (inp) { inp.value = ""; inp.focus(); }
      const list = document.getElementById("drill-topic-list");
      if (list) list.innerHTML = renderDrillTopicListHtml("");
      return;
    }
    if (target.dataset.drillKind) {
      state.drillKind = target.dataset.drillKind; state.drillOpen = false; state.drillSearchQuery = ""; state.drillQ = null; renderWorkspace(); return;
    }
    if (target.dataset.drillDiff) { state.drillDiff = target.dataset.drillDiff; state.drillQ = null; renderWorkspace(); return; }
    if (target.dataset.ansChoice) {
      const [scope, ch] = target.dataset.ansChoice.split(":");
      if (scope === "drill") { state.drillRaw.choice = ch; renderWorkspace(); }
      else if (scope === "exam") {
        const i = state.exam.currentIdx;
        if (!state.exam.answers[i]) state.exam.answers[i] = {};
        state.exam.answers[i].choice = ch;
        renderExamOverlay();
      }
      return;
    }
    if (target.dataset.action === "drill-verify") {
      const pc = E.precheckAnswer(state.drillQ, state.drillRaw);
      if (!pc.ok) {
        state.drillInvalid = pc.invalid; state.drillPrecheckMsg = pc.msg; renderWorkspace();
        const firstBad = Object.keys(pc.invalid)[0];
        if (firstBad) document.querySelector(`[data-ans-input="drill:${firstBad}"]`)?.focus();
        return;
      }
      state.drillInvalid = {}; state.drillPrecheckMsg = "";
      state.drillGrade = E.gradeAnswer(state.drillQ, state.drillRaw);
      state.drillChecked = true;
      renderWorkspace();
      return;
    }
    if (target.dataset.action === "drill-toggle-sol") { state.drillShowSol = !state.drillShowSol; renderWorkspace(); return; }
    if (target.dataset.action === "drill-new") { state.drillQ = null; renderWorkspace(); return; }
    if (target.dataset.action === "drill-open-ws") { openWorkspaceLink(state.drillQ?.workspaceLink); return; }

    // Exam Mode triggers & interactions
    if (target.id === "sidebar-exam-btn") {
      closeMobileDrawer();
      state.exam.open = true;
      state.exam.pausedForDocs = false;
      if (state.exam.phase !== "active") state.exam.phase = "setup";
      renderExamOverlay(true);
      if (state.exam.phase === "active") startExamTimer();
      return;
    }
    if (target.dataset.action === "exam-close") {
      if (state.exam.phase === "active") {
        state.exam.confirmExit = true;
        renderExamOverlay();
        return;
      }
      stopExamTimer();
      clearShareHash();
      state.exam.open = false;
      state.exam.pausedForDocs = false;
      state.exam.confirmExit = false;
      state.exam.sharedView = null;
      state.exam.shareUrl = "";
      state.exam.shareCopied = false;
      renderExamOverlay();
      return;
    }
    if (target.dataset.action === "exam-cancel-exit") {
      state.exam.confirmExit = false;
      renderExamOverlay();
      return;
    }
    if (target.dataset.action === "exam-dismiss-restored") {
      state.exam.restoredNotice = false;
      renderExamOverlay();
      return;
    }
    if (target.dataset.action === "exam-force-exit") {
      stopExamTimer();
      state.exam.open = false;
      state.exam.pausedForDocs = false;
      state.exam.confirmExit = false;
      state.exam.restoredNotice = false;
      state.exam.phase = "setup";
      try { localStorage.removeItem(LS_EXAM_ACTIVE); } catch (_) {}
      renderExamOverlay();
      return;
    }
    if (target.dataset.action === "exam-select-all") {
      state.exam.selectedSubtypes = new Set(E.DRILL_TOPICS.map((t) => t.id)); renderExamOverlay(); return;
    }
    if (target.dataset.examTopicToggle) {
      const topic = E.EXAM_TOPICS.find((t) => t.id === target.dataset.examTopicToggle);
      if (topic) {
        const allOn = topic.subtypes.every((s) => state.exam.selectedSubtypes.has(s.id));
        topic.subtypes.forEach((s) => allOn ? state.exam.selectedSubtypes.delete(s.id) : state.exam.selectedSubtypes.add(s.id));
        renderExamOverlay();
      }
      return;
    }
    if (target.dataset.examTopicDd) {
      state.exam.openTopicDd = state.exam.openTopicDd === target.dataset.examTopicDd ? null : target.dataset.examTopicDd;
      renderExamOverlay(); return;
    }
    if (target.dataset.examSubToggle) {
      const sid = target.dataset.examSubToggle;
      if (state.exam.selectedSubtypes.has(sid)) state.exam.selectedSubtypes.delete(sid);
      else state.exam.selectedSubtypes.add(sid);
      renderExamOverlay(); return;
    }
    if (target.dataset.examCount) {
      state.exam.count = Number(target.dataset.examCount);
      state.exam.customCountOpen = false;
      renderExamOverlay(); return;
    }
    if (target.dataset.examCountCustom) {
      state.exam.customCountOpen = true;
      renderExamOverlay(); return;
    }
    if (target.dataset.examTimer !== undefined) {
      state.exam.timerMin = Number(target.dataset.examTimer);
      state.exam.customTimerOpen = false;
      renderExamOverlay(); return;
    }
    if (target.dataset.examTimerCustom) {
      state.exam.customTimerOpen = true;
      if (state.exam.timerMin === 0) state.exam.timerMin = 20;
      renderExamOverlay(); return;
    }
    if (target.dataset.examAttempts !== undefined) {
      state.exam.maxAttempts = Number(target.dataset.examAttempts);
      state.exam.customAttemptsOpen = false;
      renderExamOverlay(); return;
    }
    if (target.dataset.examAttemptsCustom) {
      state.exam.customAttemptsOpen = true;
      if (state.exam.maxAttempts === 0) state.exam.maxAttempts = 3;
      renderExamOverlay(); return;
    }
    if (target.dataset.examSet) {
      const [k, rawV] = target.dataset.examSet.split(":");
      state.exam[k] = rawV === "true" ? true : rawV === "false" ? false : rawV;
      renderExamOverlay(); return;
    }
    if (target.dataset.rulerDelta) {
      const [id, d] = target.dataset.rulerDelta.split(":");
      const min = id === "timerMin" ? 5 : 1;
      const max = id === "timerMin" ? 120 : id === "maxAttempts" ? 10 : 30;
      const step = id === "timerMin" ? 5 : 1;
      state.exam[id] = Math.max(min, Math.min(max, state.exam[id] + Number(d) * step));
      renderExamOverlay(); return;
    }
    if (target.dataset.rulerSnap) {
      const [id, val] = target.dataset.rulerSnap.split(":");
      state.exam[id] = Number(val);
      renderExamOverlay(); return;
    }
    if (target.dataset.action === "exam-start") {
      const ex = state.exam;
      ex.questions = E.generateExam({ topicSubtypes: Array.from(ex.selectedSubtypes), count: ex.count, difficulty: ex.difficulty });
      ex.answers = ex.questions.map(() => ({}));
      ex.flagged = ex.questions.map(() => false);
      ex.attemptsUsed = ex.questions.map(() => 0);
      ex.lastWrongTry = ex.questions.map(() => false);
      ex.grades = ex.questions.map(() => null);
      ex.invalidMap = {}; ex.precheckMsg = ""; ex.showHint = {};
      ex.currentIdx = 0; ex.elapsedSec = 0; ex.remainingSec = ex.timerMin * 60;
      ex.phase = "active"; ex.openTopicDd = null; ex.pausedForDocs = false;
      saveExamActive();
      renderExamOverlay();
      startExamTimer();
      return;
    }
    if (target.dataset.examJump !== undefined) {
      state.exam.currentIdx = Number(target.dataset.examJump);
      state.exam.confirmExit = false;
      state.exam.invalidMap = {}; state.exam.precheckMsg = "";
      saveExamActive();
      renderExamOverlay(); return;
    }
    if (target.dataset.action === "exam-flag") {
      state.exam.flagged[state.exam.currentIdx] = !state.exam.flagged[state.exam.currentIdx];
      renderExamOverlay(); return;
    }
    if (target.dataset.action === "exam-toggle-hint") {
      const i = state.exam.currentIdx;
      state.exam.showHint[i] = !state.exam.showHint[i];
      renderExamOverlay(); return;
    }
    if (target.dataset.action === "exam-check-one") {
      const i = state.exam.currentIdx;
      const q = state.exam.questions[i];
      const raw = state.exam.answers[i] || {};
      const pc = E.precheckAnswer(q, raw);
      if (!pc.ok) {
        state.exam.invalidMap = pc.invalid; state.exam.precheckMsg = pc.msg;
        renderExamOverlay(); return;
      }
      state.exam.invalidMap = {}; state.exam.precheckMsg = "";
      const g = E.gradeAnswer(q, raw);
      state.exam.attemptsUsed[i] = (state.exam.attemptsUsed[i] || 0) + 1;
      const totalAllowed = 1 + (state.exam.maxAttempts || 0);
      if (g.correct || state.exam.attemptsUsed[i] >= totalAllowed) {
        state.exam.grades[i] = g;
        state.exam.lastWrongTry[i] = false;
      } else {
        state.exam.lastWrongTry[i] = true;
      }
      saveExamActive();
      renderExamOverlay(); return;
    }
    if (target.dataset.action === "exam-finish") {
      // Non-penalizing pre-check on current question before finalizing (skip if already graded)
      const i = state.exam.currentIdx;
      if (!state.exam.grades[i]) {
        const pc = E.precheckAnswer(state.exam.questions[i], state.exam.answers[i] || {});
        if (!pc.ok) {
          state.exam.invalidMap = pc.invalid; state.exam.precheckMsg = pc.msg;
          renderExamOverlay(); return;
        }
      }
      finishAndGradeExam(); return;
    }
    if (target.dataset.action === "exam-pause-docs") {
      openDocGuide(state.exam.questions[state.exam.currentIdx]?.docKey || "func-transforms", true); return;
    }
    if (target.dataset.examDoc) { openDocGuide(target.dataset.examDoc, true); return; }
    if (target.dataset.action === "exam-resume-from-docs") {
      state.exam.pausedForDocs = false; state.exam.open = true; renderExamOverlay(true); startExamTimer(); return;
    }
    if (target.dataset.action === "exam-new-setup") {
      clearShareHash();
      state.exam.sharedView = null;
      state.exam.shareUrl = "";
      state.exam.shareCopied = false;
      state.exam.viewingHistIdx = null;
      state.exam.phase = "setup";
      renderExamOverlay();
      return;
    }
    if (target.dataset.action === "exam-share-results") {
      const ex = state.exam;
      const rec = ex.viewingHistIdx !== null ? ex.history[ex.viewingHistIdx] : ex.history[0];
      if (!rec || ex.shareBusy) return;
      ex.shareBusy = true;
      ex.shareCopied = false;
      renderExamOverlay();
      buildSharedExamUrl(rec).then(async (url) => {
        ex.shareBusy = false;
        ex.shareUrl = url;
        ex.shareCopied = await copyShareText(url);
        renderExamOverlay();
      }).catch(() => {
        ex.shareBusy = false;
        renderExamOverlay();
      });
      return;
    }
    if (target.dataset.action === "exam-copy-share") {
      const ex = state.exam;
      if (!ex.shareUrl) return;
      copyShareText(ex.shareUrl).then((ok) => {
        ex.shareCopied = ok;
        renderExamOverlay();
      });
      return;
    }
    if (target.dataset.action === "exam-hide-share") {
      state.exam.shareUrl = "";
      state.exam.shareCopied = false;
      renderExamOverlay();
      return;
    }
    if (target.dataset.action === "exam-practice-missed") {
      const ex = state.exam;
      const rec = ex.viewingHistIdx !== null ? ex.history[ex.viewingHistIdx] : ex.history[0];
      if (!rec) return;
      const missed = Array.from(new Set(rec.questions.filter((q, i) => !rec.grades[i]?.correct && q.subId).map((q) => q.subId)));
      if (!missed.length) return;
      ex.selectedSubtypes = new Set(missed);
      ex.difficulty = rec.difficulty || ex.difficulty;
      ex.count = Math.min(12, Math.max(4, missed.length * 2));
      ex.questions = E.generateExam({ topicSubtypes: missed, count: ex.count, difficulty: ex.difficulty });
      ex.answers = ex.questions.map(() => ({}));
      ex.flagged = ex.questions.map(() => false);
      ex.attemptsUsed = ex.questions.map(() => 0);
      ex.lastWrongTry = ex.questions.map(() => false);
      ex.grades = ex.questions.map(() => null);
      ex.invalidMap = {}; ex.precheckMsg = ""; ex.showHint = {};
      ex.currentIdx = 0; ex.elapsedSec = 0; ex.remainingSec = ex.timerMin * 60;
      ex.phase = "active"; ex.openTopicDd = null; ex.pausedForDocs = false; ex.confirmExit = false; ex.restoredNotice = false; ex.viewingHistIdx = null;
      saveExamActive();
      renderExamOverlay();
      startExamTimer();
      return;
    }
    if (target.dataset.examViewHist !== undefined) {
      state.exam.viewingHistIdx = Number(target.dataset.examViewHist);
      state.exam.sharedView = null;
      state.exam.shareUrl = "";
      state.exam.shareCopied = false;
      state.exam.phase = "summary";
      renderExamOverlay(); return;
    }
    if (target.dataset.reviewWs !== undefined) {
      const ex = state.exam;
      const rec = ex.sharedView?.data ? ex.sharedView.data : (ex.viewingHistIdx !== null ? ex.history[ex.viewingHistIdx] : ex.history[0]);
      clearShareHash();
      ex.sharedView = null;
      openWorkspaceLink(rec?.questions[Number(target.dataset.reviewWs)]?.workspaceLink); return;
    }
    if (target.dataset.reviewTrain !== undefined) {
      const ex = state.exam;
      const rec = ex.sharedView?.data ? ex.sharedView.data : (ex.viewingHistIdx !== null ? ex.history[ex.viewingHistIdx] : ex.history[0]);
      const q = rec?.questions[Number(target.dataset.reviewTrain)];
      if (q) {
        clearShareHash();
        ex.open = false;
        ex.pausedForDocs = false;
        ex.sharedView = null;
        renderExamOverlay();
        state.mode = "drills";
        if (q.subId) state.drillKind = q.subId;
        if (rec.difficulty) state.drillDiff = rec.difficulty;
        state.drillQ = null;
        renderWorkspace({ animate: true });
      }
      return;
    }
    if (target.dataset.reviewDoc) { clearShareHash(); state.exam.sharedView = null; openDocGuide(target.dataset.reviewDoc, false); state.exam.open = false; renderExamOverlay(); return; }
  });

  document.getElementById("mobile-backdrop")?.addEventListener("click", closeMobileDrawer);

  // Reload guard matching MatrixLab (custom modal for Cmd+R / Ctrl+R / F5 + native beforeunload prompt)
  let allowIntentionalReload = false;

  function shouldGuardExamReload() {
    const ex = state.exam;
    if (ex && ex.sharedView) return false;
    return Boolean(ex && (ex.open || (ex.pausedForDocs && ex.questions.length > 0)));
  }

  function hideReloadGuardModal() {
    const existing = document.getElementById("reload-guard-backdrop");
    if (existing) existing.remove();
  }

  function showReloadGuardModal() {
    if (document.getElementById("reload-guard-backdrop")) return;
    const ex = state.exam;
    const isInProgress = (ex.phase === "active" || ex.pausedForDocs) && ex.questions.length > 0;
    const desc = isInProgress
      ? `You have an exam in progress on Question ${ex.currentIdx + 1} of ${ex.questions.length}. Staying keeps your session uninterrupted, and your typed answers are auto-saved if you choose to reload.`
      : `You are currently in the CalculusLab Exam menu. Reloading will close this screen and return to the workbench.`;

    const wrap = document.createElement("div");
    wrap.id = "reload-guard-backdrop";
    wrap.className = "reload-guard-backdrop";
    wrap.setAttribute("role", "alertdialog");
    wrap.setAttribute("aria-modal", "true");
    wrap.setAttribute("aria-labelledby", "reload-guard-title");
    wrap.innerHTML = `
      <div class="reload-guard-dialog">
        <h2 class="reload-guard-title" id="reload-guard-title">Are you sure you want to reload?</h2>
        <p class="reload-guard-desc">${esc(desc)}</p>
        <div class="reload-guard-actions">
          <button type="button" class="btn" id="reload-guard-confirm">Reload page</button>
          <button type="button" class="btn btn-primary" id="reload-guard-stay">Stay in exam</button>
        </div>
      </div>
    `;
    wrap.addEventListener("click", (ev) => {
      if (ev.target === wrap || ev.target.closest("#reload-guard-stay")) {
        hideReloadGuardModal();
      } else if (ev.target.closest("#reload-guard-confirm")) {
        if (state.exam.phase === "active") saveExamActive();
        allowIntentionalReload = true;
        hideReloadGuardModal();
        window.location.reload();
      }
    });
    document.body.appendChild(wrap);
    document.getElementById("reload-guard-stay")?.focus();
  }

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && document.getElementById("reload-guard-backdrop")) {
      e.preventDefault();
      e.stopPropagation();
      hideReloadGuardModal();
      return;
    }
    const isReloadKey = ((e.metaKey || e.ctrlKey) && !e.altKey && (e.key === "r" || e.key === "R")) || e.key === "F5";
    if (isReloadKey && shouldGuardExamReload()) {
      e.preventDefault();
      e.stopPropagation();
      showReloadGuardModal();
    }
  }, true);

  window.addEventListener("beforeunload", (e) => {
    if (state.exam.phase === "active") saveExamActive();
    if (shouldGuardExamReload() && !allowIntentionalReload) {
      e.preventDefault();
      e.returnValue = "";
      return "";
    }
  });

  window.addEventListener("pagehide", () => {
    if (state.exam.phase === "active") saveExamActive();
  });

  // Restore unfinished exam right back into active overlay (matching MatrixLab)
  function restoreActiveExamState() {
    try {
      const raw = localStorage.getItem(LS_EXAM_ACTIVE);
      if (!raw) return false;
      const snap = JSON.parse(raw);
      if (!snap || !Array.isArray(snap.questions) || !snap.questions.length) {
        localStorage.removeItem(LS_EXAM_ACTIVE);
        return false;
      }
      if (snap.savedAt && Date.now() - snap.savedAt > 24 * 60 * 60 * 1000) {
        localStorage.removeItem(LS_EXAM_ACTIVE);
        return false;
      }
      const ex = state.exam;
      Object.assign(ex, snap, {
        phase: "active",
        confirmExit: false,
        restoredNotice: true,
        pausedForDocs: Boolean(snap.pausedForDocs),
        open: !snap.pausedForDocs
      });
      if (!ex.pausedForDocs) {
        renderExamOverlay();
        startExamTimer();
      }
      return true;
    } catch (_) {
      try { localStorage.removeItem(LS_EXAM_ACTIVE); } catch (__) {}
      return false;
    }
  }
  window.addEventListener("hashchange", () => { checkSharedExamHash(); });
  if (!checkSharedExamHash()) {
    restoreActiveExamState();
  }

  // Repaint canvases on window resize (debounced lightly)
  let resizeT = null;
  window.addEventListener("resize", () => {
    clearTimeout(resizeT);
    resizeT = setTimeout(() => {
      if (!state.exam.open && ["functions", "geometry", "polynomials", "rationals", "trig"].includes(state.mode)) {
        renderWorkspace();
      }
    }, 120);
  });

  // Initial render (and re-render once deferred KaTeX finishes loading if needed)
  renderWorkspace();
  if (!window.katex) {
    window.addEventListener("load", () => {
      renderWorkspace();
      if (state.exam.open) renderExamOverlay();
    });
  }
})();
