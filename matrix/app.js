// MatrixLab — Interactive UI Controller (Zero-dependency, offline-first)

(function () {
  "use strict";

  const E = window.MatrixEngine;
  const D = window.MatrixDocs;
  const { Frac } = E;

  // Global Application State
  const state = {
    mode: "inverse",
    decimal: false,
    theme: "light",

    // Primary square matrix A (used in Inverse, Elimination, Determinant)
    n: 3,
    A: [
      ["1", "2", "1"],
      ["2", "5", "2"],
      ["1", "3", "2"],
    ],
    b: ["1", "0", "0"],

    // Inverse sub-state
    invTab: "gj",
    gjStep: 0,
    cofCell: [0, 0], // [i, j] in A^-1 (uses C_ji)

    // Elimination sub-state
    elimStep: 0,

    // RREF Studio sub-state (rectangular m x n + optional augmented b)
    rrefM: 3,
    rrefN: 4,
    rrefA: [
      ["1", "2", "2", "2"],
      ["2", "4", "6", "8"],
      ["3", "6", "8", "10"],
    ],
    rrefB: ["1", "5", "6"],
    rrefAug: true,
    rrefStep: 0,
    rrefTab: "solution",

    // Determinant sub-state
    detTab: "cofactor",
    detExpMode: "row",
    detExpIdx: 0,

    // Subspaces rectangular matrix (m x n)
    subM: 3,
    subN: 5,
    subA: [
      ["1", "2", "2", "4", "6"],
      ["1", "2", "3", "6", "9"],
      ["0", "0", "1", "2", "3"],
    ],

    // Eigenvalues Studio (§6.1 — 2x2 & 3x3)
    eigN: 2,
    eigA: [
      ["2", "-1"],
      ["-1", "2"],
    ],
    eigTab: "derivation",
    eigShift: "4",
    eigTestAngle: 0.55,

    // Matrix Algebra dual matrices
    opM: 3, opK: 3, opP: 2,
    opA: [
      ["1", "2", "3"],
      ["5", "6", "4"],
      ["7", "8", "9"],
    ],
    opB: [
      ["2", "0"],
      ["3", "1"],
      ["4", "2"],
    ],
    opTab: "AB",
    opHover: [0, 0],
    opPowExp: 2,

    // Vectors & Geometry
    vecDim: 2,
    vecU: ["3", "2"],
    vecV: ["1", "4"],
    vecC1: "1",
    vecC2: "1",
    vecCam: { yaw: 1.05, pitch: 0.36 },
    triP: [["2", "1"], ["3", "4"], ["0", "5"]],
    boxO: ["0", "0", "0"],
    boxE: [["3", "1", "1"], ["1", "3", "1"], ["1", "1", "3"]],
    boxCam: { yaw: 0.92, pitch: 0.34 },

    // Practice Drills
    drillKind: "inv3",
    drillDiff: "normal",
    drill: null,
    drillInputs: [],
    drillChecked: false,
    drillReveal: false,
    drillMenuOpen: false,
    drillSearchQuery: "",
    drillActiveIdx: 0,

    // Full-Screen Dedicated Exam Mode
    exam: {
      open: false,
      paused: false,
      phase: "setup", // "setup" | "active" | "summary"
      topics: E.EXAM_TOPICS.map(t => t.id),
      subtypes: Object.fromEntries(E.EXAM_TOPICS.map(t => [t.id, t.subtypes.map(s => s.id)])),
      openTopicMenu: null,
      difficulty: "normal",
      count: 8,
      customCountOpen: false,
      gradingMode: "instant", // "instant" | "end"
      timerMin: 0, // 0 = off, 15, 30, or custom integer 1..120
      customTimerOpen: false,
      maxAttempts: 0, // 0 = off, 1, 3, 5, or custom integer 1..15 ("done until right" per question)
      customAttemptsOpen: false,
      allowDocHints: true,
      isPracticeSession: false,
      reviewingHistory: null,
      sharedView: null,
      shareUrl: "",
      shareCopied: false,
      shareBusy: false,
      lastCompletedMeta: null,
      questions: [],
      answers: [],
      checked: [],
      grades: [],
      attemptsUsed: [],
      flagged: [],
      hintsOpen: [],
      current: 0,
      startTime: 0,
      elapsedSec: 0,
      confirmExit: false,
    },

    // Documentation & Smart Search
    docQuery: "",
    docCategory: "all",
    docActiveId: "det-3x3-cofactor",
    docReturnMode: null,

    // Active custom dimension dropdown menu (e.g. "rref:m", "sub:n", "op:k")
    openDimMenu: null,
  };

  const MODE_META = {
    inverse: { title: "Inverse finder", subtitle: "Compare Gauss-Jordan, LU, substitution and cofactor routes" },
    elimination: { title: "Elimination and LU", subtitle: "Step through PA = LU, elementary matrices and symmetric LDLᵀ" },
    rref: { title: "RREF", subtitle: "Step-by-step Gauss-Jordan reduction A → U → R and augmented [A | b] → [R | d]" },
    determinant: { title: "Determinants and Cramer", subtitle: "Pivot formula, optimal cofactor expansion, Sarrus and Cramer's rule" },
    subspaces: { title: "Column and nullspace", subtitle: "Rectangular reduction A to U to R, rank, pivot columns and special solutions" },
    eigen: { title: "Eigenvalues and eigenvectors", subtitle: "Characteristic equation det(A − λI) = 0, eigenvectors, Markov, √ / complex roots & transforms" },
    operations: { title: "Matrix algebra", subtitle: "Products, non-commutativity, transposes and interactive four-views inspector" },
    vectors: { title: "Vectors and geometry", subtitle: "Linear combinations, dot products, 2D areas and 3D box volumes" },
    drills: { title: "Practice drills", subtitle: "Clean no-calculator problems with cell-by-cell verification" },
    docs: { title: "Documentation", subtitle: "Search every method, cross-out rule, formula and worked example" },
  };

  const PRESETS = [
    {
      name: "Tridiagonal 2, -1, 0",
      meta: "HW3 §2.7(4) · Symmetric LDLᵀ",
      apply() {
        state.n = 3;
        state.A = [["2", "-1", "0"], ["-1", "2", "-1"], ["0", "-1", "2"]];
        state.b = ["1", "0", "0"];
        state.gjStep = 0; state.elimStep = 0; state.cofCell = [0, 0];
      },
    },
    {
      name: "Row-swap inverse",
      meta: "Tutorials p.17 · Zero pivot at (2,2)",
      apply() {
        state.n = 3;
        state.A = [["1", "1", "0"], ["2", "2", "1"], ["1", "3", "1"]];
        state.b = ["1", "2", "3"];
        state.gjStep = 0; state.elimStep = 0; state.cofCell = [0, 0];
      },
    },
    {
      name: "HW3 4x4 elimination",
      meta: "HW3 §5.1(4) · det = 36",
      apply() {
        state.n = 4;
        state.A = [["1", "2", "3", "0"], ["2", "6", "6", "1"], ["-1", "0", "0", "3"], ["0", "2", "0", "7"]];
        state.b = ["1", "0", "0", "0"];
        state.gjStep = 0; state.elimStep = 0; state.cofCell = [0, 0]; state.detExpIdx = 0;
        if (state.mode === "subspaces" || state.mode === "vectors" || state.mode === "operations") state.mode = "determinant";
      },
    },
    {
      name: "HW3 Cramer system",
      meta: "HW3 §5.3(1) · x = 3/4, -1/2, 1/4",
      apply() {
        state.n = 3;
        state.A = [["2", "1", "0"], ["1", "2", "1"], ["0", "1", "2"]];
        state.b = ["1", "0", "0"];
        state.mode = "determinant";
        state.detTab = "cramer";
      },
    },
    {
      name: "L26 3x5 nullspace",
      meta: "§4.2 · Rank 2, 3 free columns",
      apply() {
        state.subM = 3; state.subN = 5;
        state.subA = [
          ["1", "2", "2", "4", "6"],
          ["1", "2", "3", "6", "9"],
          ["0", "0", "1", "2", "3"],
        ];
        state.mode = "subspaces";
      },
    },
    {
      name: "Pascal matrix P3",
      meta: "L14 · All pivots 1, P = L Lᵀ",
      apply() {
        state.n = 3;
        state.A = [["1", "1", "1"], ["1", "2", "3"], ["1", "3", "6"]];
        state.b = ["1", "2", "4"];
        state.gjStep = 0; state.elimStep = 0;
      },
    },
  ];

  const MATRIX_CLIP_MODES = new Set([
    "inverse", "elimination", "rref", "determinant", "subspaces", "eigen", "operations",
  ]);

  // Strict numeric-cell guard helpers (for all workbench, drill, and exam numeric inputs;
  // NEVER touches b_equation inputs where variables like b1, b2, b3 are required).
  function isStrictNumericCell(el) {
    return Boolean(
      el && el.tagName === "INPUT"
      && el.classList && el.classList.contains("mat-cell-input")
      && !el.readOnly && !el.dataset.beqInput
    );
  }

  function sanitizeNumericCellValue(raw) {
    const s = String(raw ?? "").replace(/[−–—]/g, "-");
    let out = "";
    let hasSlash = false;
    let segHasDot = false;
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (ch >= "0" && ch <= "9") {
        out += ch;
      } else if (ch === "-" || ch === "+") {
        // Allow sign only at start of value or immediately after '/'
        if (out.length === 0 || out.endsWith("/")) out += ch;
      } else if (ch === "/") {
        if (!hasSlash) {
          hasSlash = true;
          segHasDot = false;
          out += ch;
        }
      } else if (ch === ".") {
        if (!segHasDot) {
          segHasDot = true;
          out += ch;
        }
      }
    }
    return out;
  }

  function findInvalidNumericEntries(answerType, rawInput, attrPrefix = "exam") {
    if (answerType === "choice" || answerType === "b_equation") return null;
    const invalidKeys = new Set();
    const badValues = [];
    let firstSelector = null;

    const checkCell = (val, key, selector) => {
      const trimmed = String(val ?? "").trim().replace(/[−–—]/g, "-");
      if (trimmed === "") return; // empty cells are handled as unanswered, not format errors
      if (E.tryParseFrac(trimmed) === null) {
        invalidKeys.add(key);
        badValues.push(trimmed);
        if (!firstSelector) firstSelector = selector;
      }
    };

    if (answerType === "multi_matrix") {
      if (Array.isArray(rawInput)) {
        rawInput.forEach((mat, k) => {
          if (!Array.isArray(mat)) return;
          mat.forEach((row, r) => {
            if (!Array.isArray(row)) return;
            row.forEach((val, c) => {
              const key = `${k}:${r}:${c}`;
              const sel = attrPrefix === "exam"
                ? `input[data-exam-mcell="${key}"]`
                : `input[data-drill-m="${key}"]`;
              checkCell(val, key, sel);
            });
          });
        });
      }
    } else if (Array.isArray(rawInput)) {
      rawInput.forEach((row, r) => {
        if (!Array.isArray(row)) return;
        row.forEach((val, c) => {
          const key = `${r}:${c}`;
          const sel = attrPrefix === "exam"
            ? `input[data-exam-cell="${key}"]`
            : `input[data-drill="${key}"]`;
          checkCell(val, key, sel);
        });
      });
    }

    if (invalidKeys.size === 0) return null;
    const sample = badValues[0];
    return {
      keys: invalidKeys,
      firstSelector,
      message: `Invalid entry "${sample}" — enter only numbers, decimals, or fractions like -3/2 (not counted as wrong)`,
    };
  }

  // Utility helpers
  function fmt(f) {
    if (typeof f === "string") return f;
    return f.toStr(state.decimal);
  }

  function parseGrid(rawGrid) {
    return rawGrid.map(row => row.map(cell => Frac.parse(cell)));
  }

  function resizeRawGrid(grid, newM, newN, fillIdentity = false) {
    const out = [];
    for (let i = 0; i < newM; i++) {
      const row = [];
      for (let j = 0; j < newN; j++) {
        if (grid[i] && grid[i][j] !== undefined) row.push(grid[i][j]);
        else row.push(fillIdentity && i === j ? "1" : "0");
      }
      out.push(row);
    }
    return out;
  }

  function resizeVec(vec, newN) {
    const out = [];
    for (let i = 0; i < newN; i++) out.push(vec[i] !== undefined ? vec[i] : "0");
    return out;
  }

  function escapeHtml(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function renderMethodPills(docs, label = "Ways to solve:") {
    if (!docs || !docs.length) return "";
    const links = docs.map(doc => `
      <button type="button" class="method-pill" data-open-doc="${escapeHtml(doc.id)}" title="Open guide: ${escapeHtml(doc.title)}">${escapeHtml(doc.shortLabel)}</button>
    `).join(`<span class="method-sep" aria-hidden="true">·</span>`);
    return `
      <div class="method-strip">
        <span class="method-strip-label">${escapeHtml(label)}</span>
        ${links}
      </div>
    `;
  }

  function openDocGuide(docId, fromExam = false) {
    const target = D.getDocById(docId) || D.DOCS[0];
    if (!target) return;
    if (fromExam && state.exam.open) {
      if (state.exam.phase === "active") {
        // Pause exam cleanly without losing a single typed answer!
        stopExamTimer();
        state.exam.elapsedSec = Math.floor((Date.now() - state.exam.startTime) / 1000);
        state.exam.paused = true;
        state.exam.open = false;
        saveActiveExamState();
        document.body.classList.remove("exam-open");
        const el = document.getElementById("exam-overlay");
        el.hidden = true;
      } else {
        closeExamOverlay();
      }
      state.docReturnMode = null;
    } else if (state.mode !== "docs") {
      state.docReturnMode = state.mode;
    }
    state.docQuery = "";
    state.docCategory = "all";
    state.docActiveId = target.id;
    state.mode = "docs";
    history.replaceState(null, "", `#docs:${target.id}`);
    window.scrollTo({ top: 0, behavior: "smooth" });
    render({ animate: true });
  }

  function resumePausedExam() {
    if (!state.exam.paused) return;
    state.exam.paused = false;
    document.body.classList.remove("has-paused-exam");
    state.exam.startTime = Date.now() - state.exam.elapsedSec * 1000;
    saveActiveExamState();
    render();
    openExamOverlay("active");
    startExamTimer();
  }

  // Convert any math subscript/superscript notation (C_{2,3}, (-1)^(2+3), A^k, x_1, d_i, ℝ^3)
  // into crisp semantic HTML <sub>/<sup> so raw TeX syntax never leaks into the UI.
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
    return String(s).replace(/_\{([^{}]+)\}/g, " $1").replace(/\^\{([^{}]+)\}/g, "^$1");
  }

  // Render static bracketed matrix HTML
  function renderMatrix(M, opts = {}) {
    const m = M.length, n = M[0].length;
    const {
      label = "",
      pivotCell = null,
      pivotCells = null,
      highlightRow = null,
      highlightCol = null,
      pivotCols = null,
      freeCols = null,
      crossRow = null,
      crossCol = null,
      clickableId = null,
      selectedCell = null,
      hoverId = null,
    } = opts;

    const cells = [];
    for (let i = 0; i < m; i++) {
      for (let j = 0; j < n; j++) {
        const val = M[i][j];
        const isStr = typeof val === "string";
        const trimmed = isStr ? val.trim() : "";
        const isZeroVal = isStr ? /^-?0(?:\.0+)?$/.test(trimmed) : val.isZero();
        const isSym = isStr && /[a-hj-zA-Z]/.test(trimmed);
        const cls = ["mat-cell"];
        if (isSym) cls.push("sym-var");
        else if (isZeroVal) cls.push("zero");
        if (pivotCell && pivotCell[0] === i && pivotCell[1] === j) cls.push("pivot");
        if (pivotCells && pivotCells.some(p => p[0] === i && p[1] === j)) cls.push("pivot");
        if (highlightRow === i) cls.push("highlight-row");
        if (highlightCol === j) cls.push("highlight-accent");
        if (pivotCols && pivotCols.includes(j) && !isStr && !val.isZero()) cls.push("pivot");
        if (freeCols && freeCols.includes(j)) cls.push("free-col");
        if (crossRow !== null && crossCol !== null) {
          if (i === crossRow || j === crossCol) cls.push("crossed");
          else cls.push("minor-alive");
        }
        if (clickableId) cls.push("clickable");
        if (selectedCell && selectedCell[0] === i && selectedCell[1] === j) cls.push("pivot");
        const attrs = [];
        if (clickableId) attrs.push(`data-click-mat="${clickableId}" data-r="${i}" data-c="${j}"`);
        if (hoverId) attrs.push(`data-hover-mat="${hoverId}" data-r="${i}" data-c="${j}"`);
        cells.push(`<span class="${cls.join(" ")}" ${attrs.join(" ")}>${escapeHtml(fmt(val))}</span>`);
      }
    }
    const lblHtml = label ? `<span class="mat-label">${formatMathHtml(label)} =</span>` : "";
    let copyAttrs = "";
    if (!state.exam.open && MATRIX_CLIP_MODES.has(state.mode) && m >= 1 && n >= 1 && !(m === 1 && n === 1)) {
      let allNumeric = true;
      const tsvRows = [];
      for (let i = 0; i < m; i++) {
        const rVals = [];
        for (let j = 0; j < n; j++) {
          const val = M[i][j];
          const raw = typeof val === "string"
            ? val.trim()
            : (val && typeof val.toStr === "function" ? val.toStr(false) : String(val));
          if (!/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:\/[+-]?\d+)?$/.test(raw.replace(/−/g, "-"))) {
            allNumeric = false;
            break;
          }
          rVals.push(raw.replace(/−/g, "-"));
        }
        if (!allNumeric) break;
        tsvRows.push(rVals.join("\t"));
      }
      if (allNumeric) {
        copyAttrs = ` data-copy-mat="${escapeHtml(tsvRows.join("\n"))}" data-copy-dims="${m}×${n}" data-copy-label="${escapeHtml(plainMathLabel(label || "Matrix"))}"`;
      }
    }
    return `<div class="mat-wrap"${copyAttrs}>${lblHtml}<div class="mat-frame" style="grid-template-columns: repeat(${n}, auto);">${cells.join("")}</div></div>`;
  }

  function renderVector(v, label = "") {
    return renderMatrix(v.map(x => [x]), { label });
  }

  function renderAugmented(L, R, pivotCell = null, targetRow = null, opts = {}) {
    const m = L.length;
    const { pivotCols = null, pivotCells = null, freeCols = null, badRow = -1, badRows = null, label = "" } = opts;
    const badSet = new Set(Array.isArray(badRows) ? badRows : (badRow >= 0 ? [badRow] : []));
    const renderSide = (M, isLeft) => {
      const cells = [];
      for (let i = 0; i < m; i++) {
        for (let j = 0; j < M[0].length; j++) {
          const val = M[i][j];
          const cls = ["mat-cell"];
          if (val.isZero()) cls.push("zero");
          if (badSet.has(i)) cls.push("row-inconsistent");
          else if (isLeft && pivotCell && pivotCell[0] === i && pivotCell[1] === j) cls.push("pivot");
          else if (isLeft && pivotCells && pivotCells.some(p => p[0] === i && p[1] === j)) cls.push("pivot");
          else if (isLeft && pivotCols && pivotCols.includes(j) && !val.isZero()) cls.push("pivot");
          else if (isLeft && freeCols && freeCols.includes(j)) cls.push("free-col");
          else if (targetRow === i) cls.push("highlight-row");
          cells.push(`<span class="${cls.join(" ")}">${escapeHtml(fmt(val))}</span>`);
        }
      }
      return `<div class="mat-aug-grid" style="grid-template-columns: repeat(${M[0].length}, auto);">${cells.join("")}</div>`;
    };
    const body = `<div class="mat-augmented">${renderSide(L, true)}<div class="mat-aug-divider"></div>${renderSide(R, false)}</div>`;
    if (!label) return body;
    return `<div class="mat-wrap"><span class="mat-label">${formatMathHtml(label)} =</span>${body}</div>`;
  }

  function renderDimPicker(id, value, options, ariaLabel) {
    const isOpen = state.openDimMenu === id;
    const cur = options.find(o => o.value === value) || options[0];
    return `
      <div class="dim-picker ${isOpen ? "open" : ""}" data-dim-picker="${id}">
        <button type="button" class="dim-picker-btn" data-dim-toggle="${id}" aria-haspopup="listbox" aria-expanded="${isOpen}" aria-label="${escapeHtml(ariaLabel)}">
          <span>${escapeHtml(cur.label)}</span>
          <svg class="dim-picker-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>
        </button>
        ${isOpen ? `
          <div class="dim-picker-menu" role="listbox" aria-label="${escapeHtml(ariaLabel)}">
            ${options.map(opt => `
              <button type="button" class="dim-picker-opt ${opt.value === value ? "active" : ""}" role="option" aria-selected="${opt.value === value}" data-dim-pick="${id}:${opt.value}">
                <span>${escapeHtml(opt.label)}</span>
                ${opt.value === value ? `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l5 5L20 7"/></svg>` : ""}
              </button>
            `).join("")}
          </div>
        ` : ""}
      </div>
    `;
  }

  // Render editable matrix grid
  function renderEditableMatrix(grid, gridId, label = "A") {
    const m = grid.length, n = grid[0].length;
    const inputs = [];
    for (let i = 0; i < m; i++) {
      for (let j = 0; j < n; j++) {
        inputs.push(
          `<input type="text" class="mat-cell-input" data-grid="${gridId}" data-r="${i}" data-c="${j}" value="${escapeHtml(grid[i][j])}" aria-label="${label} row ${i + 1} col ${j + 1}">`
        );
      }
    }
    return `<div class="mat-wrap" data-copy-grid="${gridId}" data-copy-label="${escapeHtml(label)}"><span class="mat-label">${label} =</span><div class="mat-frame" style="grid-template-columns: repeat(${n}, 60px);">${inputs.join("")}</div></div>`;
  }

  function renderEditableVector(vec, vecId, label = "b") {
    const inputs = vec.map((v, i) =>
      `<input type="text" class="mat-cell-input" data-vec="${vecId}" data-i="${i}" value="${escapeHtml(v)}" aria-label="${label} entry ${i + 1}">`
    );
    return `<div class="mat-wrap"><span class="mat-label">${label} =</span><div class="mat-frame" style="grid-template-columns: 60px;">${inputs.join("")}</div></div>`;
  }

  // Shared Square Matrix Input Card (for Inverse, Elimination, Determinant)
  function renderSquareInputCard(includeB = false) {
    const sizeBtns = [2, 3, 4, 5].map(k =>
      `<button class="seg-btn ${state.n === k ? "active" : ""}" data-set-n="${k}">${k}×${k}</button>`
    ).join("");

    return `
      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Input matrix</h2>
            <p class="card-caption">Enter integers or fractions such as 3/2 or -1/4</p>
          </div>
          <div class="matrix-editor-bar">
            <div class="segmented" role="group" aria-label="Matrix size">${sizeBtns}</div>
            <button class="btn" data-action="eye">Identity</button>
            <button class="btn" data-action="transpose">Transpose</button>
            <button class="btn" data-action="rand-unimod">Random det=1</button>
            <button class="btn" data-action="zero">Clear</button>
          </div>
        </div>
        <div class="eq-flow">
          ${renderEditableMatrix(state.A, "A", "A")}
          ${includeB ? `<span class="op-symbol">·</span>${renderEditableVector(state.b, "b", "b")}` : ""}
        </div>
      </section>
    `;
  }

  // =========================================================================
  // MODE 1: MULTI-METHOD INVERSE FINDER (§2.5 & §3.3)
  // =========================================================================
  function renderInverseMode() {
    const A = parseGrid(state.A);
    const res = E.invertAllMethods(A);
    const n = A.length;
    state.gjStep = Math.min(state.gjStep, res.gjSteps.length - 1);

    const statusHtml = res.singular
      ? `<span class="status-pill neg"><span class="dot"></span>Singular · det(A) = 0</span>`
      : `<span class="status-pill pos"><span class="dot"></span>Invertible · det(A) = ${escapeHtml(fmt(res.det))} · AA⁻¹ = I verified</span>`;

    let bodyHtml = "";
    if (res.singular) {
      bodyHtml = `
        <section class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Matrix is singular (no inverse exists)</h2>
              <p class="card-caption">Rank ${res.rank} of ${n} — fewer than ${n} non-zero pivots</p>
            </div>
            ${statusHtml}
          </div>
          <div class="info-banner" style="margin-bottom: 16px;">
            <strong>Proof of singularity:</strong> An invertible matrix can only satisfy Ax = 0 when x = 0. Below is a non-zero nullspace witness vector x such that Ax = 0.
          </div>
          <div class="eq-flow">
            ${renderMatrix(A, { label: "A" })}
            <span class="op-symbol">·</span>
            ${res.witness ? renderVector(res.witness, "x") : ""}
            <span class="op-symbol">=</span>
            ${renderVector(Array(n).fill(Frac.ZERO), "0")}
          </div>
        </section>
      `;
    } else {
      const tabs = [
        { id: "gj", label: "Gauss-Jordan [A | I]" },
        { id: "lu", label: "Factorization U⁻¹L⁻¹" },
        { id: "sub", label: "Substitution Ax = c" },
        { id: "cof", label: "Cofactor Cᵀ / det(A)" },
      ];
      if (n === 2) tabs.push({ id: "f2", label: "2×2 formula" });
      if (!tabs.some(t => t.id === state.invTab)) state.invTab = "gj";

      let tabContent = "";
      if (state.invTab === "gj") {
        const cur = res.gjSteps[state.gjStep];
        const rowsHtml = res.gjSteps.map((s, idx) => `
          <div class="step-row ${idx === state.gjStep ? "active" : ""}" data-gj-step="${idx}">
            <div style="display:flex;align-items:center;gap:10px;">
              <span class="step-idx">${idx}</span>
              <span class="scrubber-op" style="font-size:13px;">${escapeHtml(s.op)}</span>
            </div>
            <span class="status-pill neutral">${s.phase}</span>
          </div>
        `).join("");

        tabContent = `
          <div class="scrubber-bar">
            <div>
              <div class="scrubber-op">Step ${state.gjStep} of ${res.gjSteps.length - 1}: ${formatMathHtml(cur.op)}</div>
              <div class="scrubber-detail">Phase: ${cur.phase}</div>
            </div>
            <div style="display:flex;gap:6px;">
              <button class="btn" data-gj-delta="-1" ${state.gjStep === 0 ? "disabled" : ""}>Prev</button>
              <button class="btn btn-primary" data-gj-delta="1" ${state.gjStep === res.gjSteps.length - 1 ? "disabled" : ""}>Next</button>
              <button class="btn" data-gj-step="${res.gjSteps.length - 1}">Final</button>
            </div>
          </div>
          <div class="grid-asymmetric">
            <div style="overflow-x:auto;padding:8px 0;">
              ${renderAugmented(cur.left, cur.right, cur.pivot, cur.targetRow)}
            </div>
            <div class="step-timeline">${rowsHtml}</div>
          </div>
        `;
      } else if (state.invTab === "lu") {
        const r = res.luRoute;
        tabContent = `
          <div class="info-banner" style="margin-bottom: 16px;">
            <strong>Reverse-order rule:</strong> ${r.hasSwaps ? "Because row swaps were needed, PA = LU implies A⁻¹ = U⁻¹ L⁻¹ P." : "Since A = LU without row swaps, A⁻¹ = U⁻¹ L⁻¹ (socks-and-shoes order reversal)."}
          </div>
          <div class="eq-flow" style="margin-bottom: 16px;">
            ${r.hasSwaps ? renderMatrix(r.P, { label: "P" }) : ""}
            ${renderMatrix(r.L, { label: "L" })}
            ${renderMatrix(r.U, { label: "U" })}
          </div>
          <div class="eq-flow">
            ${renderMatrix(r.Uinv, { label: "U⁻¹" })}
            <span class="op-symbol">·</span>
            ${renderMatrix(r.Linv, { label: "L⁻¹" })}
            ${r.hasSwaps ? `<span class="op-symbol">·</span>${renderMatrix(r.P, { label: "P" })}` : ""}
            <span class="op-symbol">=</span>
            ${renderMatrix(res.inverse, { label: "A⁻¹" })}
          </div>
        `;
      } else if (state.invTab === "sub") {
        const inLines = res.substitution.sysInput.map(e => `${e.lhs} = ${e.rhs}`).join("\n");
        const outLines = res.substitution.sysOutput.map(e => `${e.lhs} = ${e.rhs}`).join("\n");
        tabContent = `
          <div class="info-banner" style="margin-bottom: 16px;">
            <strong>Algebraic meaning of A⁻¹:</strong> Solve Ax = c symbolically for x₁, ..., xₙ in terms of c₁, ..., cₙ. The coefficients of c₁, ..., cₙ read off the exact rows of A⁻¹.
          </div>
          <div class="grid-2" style="margin-bottom: 16px;">
            <div>
              <div class="stat-label" style="margin-bottom: 6px;">Original system Ax = c</div>
              <pre class="mono-block">${escapeHtml(inLines)}</pre>
            </div>
            <div>
              <div class="stat-label" style="margin-bottom: 6px;">Solved system x = A⁻¹c</div>
              <pre class="mono-block">${escapeHtml(outLines)}</pre>
            </div>
          </div>
          <div class="eq-flow">${renderMatrix(res.inverse, { label: "A⁻¹" })}</div>
        `;
      } else if (state.invTab === "cof") {
        const cr = res.cofactorRoute;
        const [ci, cj] = [Math.min(state.cofCell[0], n - 1), Math.min(state.cofCell[1], n - 1)];
        // Entry (ci, cj) of A^-1 comes from cofactor C_{cj, ci} (transposed indices!)
        const cofInfo = E.cofactorEntry(A, cj, ci);
        const signCh = cofInfo.sign.isNeg() ? "-" : "+";
        const invEntry = cofInfo.value.div(cr.det);

        tabContent = `
          <div class="info-banner" style="margin-bottom: 16px;">
            <strong>Interactive cofactor inspector:</strong> Click any entry of A⁻¹ below to strike out its transposed row j and column i in A and inspect the surviving minor submatrix. Remember (A⁻¹)ᵢⱼ = Cⱼᵢ / det(A).
          </div>
          <div class="grid-asymmetric" style="margin-bottom: 16px;">
            <div class="eq-flow">
              ${renderMatrix(A, { label: "A", crossRow: cj, crossCol: ci })}
              <span class="op-symbol">→</span>
              ${renderMatrix(cofInfo.minor, { label: `M_${cj + 1}${ci + 1}` })}
            </div>
            <div class="mono-block">${formatMathHtml([
              `Target entry: (A⁻¹)_{${ci + 1},${cj + 1}}`,
              `Transposed cofactor: C_{${cj + 1},${ci + 1}}`,
              `Sign (-1)^(${cj + 1}+${ci + 1}) = ${signCh}1`,
              `det(M_${cj + 1}${ci + 1}) = ${fmt(cofInfo.minorDet)}`,
              `C_{${cj + 1},${ci + 1}} = ${fmt(cofInfo.value)}`,
              `(A⁻¹)_{${ci + 1},${cj + 1}} = (${fmt(cofInfo.value)}) / (${fmt(cr.det)}) = ${fmt(invEntry)}`,
            ].join("\n"))}</div>
          </div>
          <div class="eq-flow">
            ${renderMatrix(cr.C, { label: "C" })}
            ${renderMatrix(cr.CT, { label: "Cᵀ" })}
            ${renderMatrix(res.inverse, { label: "A⁻¹", clickableId: "cof-inv", selectedCell: [ci, cj] })}
          </div>
        `;
      } else if (state.invTab === "f2" && n === 2) {
        const a = A[0][0], b = A[0][1], c = A[1][0], d = A[1][1];
        tabContent = `
          <div class="mono-block" style="margin-bottom: 16px;">${[
            `det(A) = (${fmt(a)})(${fmt(d)}) - (${fmt(b)})(${fmt(c)}) = ${fmt(res.det)}`,
            `A⁻¹ = (1 / ${fmt(res.det)}) · [ ${fmt(d)}  ${fmt(b.neg())} ; ${fmt(c.neg())}  ${fmt(a)} ]`,
          ].join("\n")}</div>
          <div class="eq-flow">${renderMatrix(res.inverse, { label: "A⁻¹" })}</div>
        `;
      }

      bodyHtml = `
        <section class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Computed inverse A⁻¹</h2>
              <p class="card-caption">Switch methods below to compare exact derivations on the same matrix</p>
            </div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              ${statusHtml}
              <button class="btn" data-action="copy-inv-to-a">Load A⁻¹ into A</button>
            </div>
          </div>
          <div class="eq-flow" style="margin-bottom: 16px;">
            ${renderMatrix(res.inverse, { label: "A⁻¹" })}
          </div>
          <div style="margin-bottom: 16px;">
            ${renderMethodPills(
              n === 2
                ? [D.getDocById("inv-formulas"), D.getDocById("inv-gauss-jordan")]
                : [D.getDocById("inv-gauss-jordan"), D.getDocById("inv-cofactor"), D.getDocById("inv-formulas")],
              "Method guides:"
            )}
          </div>
          <div class="tabs">
            ${tabs.map(t => `<button class="tab-btn ${state.invTab === t.id ? "active" : ""}" data-inv-tab="${t.id}">${t.label}</button>`).join("")}
          </div>
          <div class="tab-panel">${tabContent}</div>
        </section>
      `;
    }

    return renderSquareInputCard(false) + bodyHtml;
  }

  // =========================================================================
  // MODE 2: ELIMINATION & LU / LDL^T / PA=LU (§2.2, §2.3, §2.6, §2.7)
  // =========================================================================
  function renderEliminationMode() {
    const A = parseGrid(state.A);
    const b = state.b.map(v => Frac.parse(v));
    const f = E.factorizePALU(A);
    state.elimStep = Math.min(state.elimStep, f.steps.length - 1);
    const cur = f.steps[state.elimStep];

    // Two-step triangular solve if non-singular
    let solveHtml = "";
    if (!f.singular) {
      const Pb = E.mulVec(f.P, b);
      const fwd = E.forwardSub(f.L, Pb);
      const bwd = E.backwardSub(f.U, fwd.c);
      solveHtml = `
        <section class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Two-step triangular solver (${f.swaps > 0 ? "Lc = Pb then Ux = c" : "Lc = b then Ux = c"})</h2>
              <p class="card-caption">O(n²) forward and backward substitution without computing A⁻¹</p>
            </div>
          </div>
          <div class="grid-2" style="margin-bottom: 16px;">
            <div>
              <div class="stat-label" style="margin-bottom: 6px;">1. Forward substitution (top to bottom)</div>
              <pre class="mono-block">${formatMathHtml(fwd.trace.map(t => t.expr).join("\n"))}</pre>
            </div>
            <div>
              <div class="stat-label" style="margin-bottom: 6px;">2. Backward substitution (bottom to top)</div>
              <pre class="mono-block">${formatMathHtml(bwd.trace.map(t => t.expr).join("\n"))}</pre>
            </div>
          </div>
          <div class="eq-flow">
            ${renderVector(fwd.c, "c")}
            <span class="op-symbol">→</span>
            ${renderVector(bwd.x, "x")}
          </div>
        </section>
      `;
    }

    const ldlHtml = f.ldl ? `
      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Symmetric factorization S = L D Lᵀ</h2>
            <p class="card-caption">Detected symmetric A = Aᵀ with zero row exchanges</p>
          </div>
          <span class="status-pill pos"><span class="dot"></span>Symmetric</span>
        </div>
        <div class="eq-flow">
          ${renderMatrix(f.ldl.L, { label: "L" })}
          ${renderMatrix(f.ldl.D, { label: "D" })}
          ${renderMatrix(f.ldl.LT, { label: "Lᵀ" })}
        </div>
      </section>
    ` : "";

    const elemHtml = f.elementaryMatrices.length ? `
      <div style="margin-top: 16px;">
        <div class="stat-label" style="margin-bottom: 8px;">Elementary row matrices and combined elimination matrix M (MA = U)</div>
        <div class="eq-flow">
          ${f.elementaryMatrices.map(em => renderMatrix(em.matrix, { label: em.label })).join("")}
          <span class="op-symbol">→</span>
          ${renderMatrix(f.M, { label: "M" })}
        </div>
      </div>
    ` : "";

    return `
      ${renderSquareInputCard(true)}
      <div class="stat-row">
        <div class="stat-card">
          <span class="stat-label">Pivots</span>
          <span class="stat-value accent" style="font-size:18px;">${f.pivots.map(fmt).join(", ")}</span>
          <span class="stat-note">Diagonal of U</span>
        </div>
        <div class="stat-card">
          <span class="stat-label">Row exchanges</span>
          <span class="stat-value">${f.swaps}</span>
          <span class="stat-note">${f.swaps === 0 ? "A = LU directly" : "Requires PA = LU"}</span>
        </div>
        <div class="stat-card">
          <span class="stat-label">Determinant</span>
          <span class="stat-value ${f.det.isZero() ? "neg" : ""}">${escapeHtml(fmt(f.det))}</span>
          <span class="stat-note">(-1)<sup>${f.swaps}</sup> · product of pivots</span>
        </div>
        <div class="stat-card">
          <span class="stat-label">Status</span>
          <span class="stat-value ${f.singular ? "neg" : "pos"}" style="font-size:18px;">${f.singular ? "Singular" : "Full rank"}</span>
          <span class="stat-note">${f.ldl ? "Symmetric LDLᵀ ready" : "Non-symmetric or swapped"}</span>
        </div>
      </div>

      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Step-by-step elimination playback</h2>
            <p class="card-caption">Use Prev / Next buttons or [ and ] keys to step through elimination</p>
          </div>
          <div style="display:flex;gap:6px;">
            <button class="btn" data-elim-delta="-1" ${state.elimStep === 0 ? "disabled" : ""}>Prev</button>
            <button class="btn btn-primary" data-elim-delta="1" ${state.elimStep === f.steps.length - 1 ? "disabled" : ""}>Next</button>
            <button class="btn" data-elim-step="${f.steps.length - 1}">Final U</button>
          </div>
        </div>
        <div class="scrubber-bar">
          <div>
            <div class="scrubber-op">Step ${state.elimStep} of ${f.steps.length - 1}: ${formatMathHtml(cur.op)}</div>
            <div class="scrubber-detail">${formatMathHtml(cur.detail)}</div>
          </div>
        </div>
        <div class="grid-asymmetric">
          <div class="eq-flow">
            ${f.swaps > 0 ? renderMatrix(cur.P, { label: "P" }) : ""}
            ${renderMatrix(cur.L, { label: "L" })}
            ${renderMatrix(cur.matrix, { label: state.elimStep === f.steps.length - 1 ? "U" : "Step", pivotCell: cur.pivot, highlightRow: cur.targetRow })}
          </div>
          <div class="step-timeline">
            ${f.steps.map((s, idx) => `
              <div class="step-row ${idx === state.elimStep ? "active" : ""}" data-elim-step="${idx}">
                <span class="step-idx">${idx}</span>
                <span class="scrubber-op" style="font-size:13px;flex:1;">${formatMathHtml(s.op)}</span>
              </div>
            `).join("")}
          </div>
        </div>
        <div style="margin-top:16px;">
          ${renderMethodPills(
            [D.getDocById("elim-lu"), D.getDocById("elim-palu"), D.getDocById("elim-ldl"), D.getDocById("elim-triangular")],
            "Method guides:"
          )}
        </div>
        ${elemHtml}
      </section>

      ${ldlHtml}
      ${solveHtml}
    `;
  }

  // =========================================================================
  // MODE 2B: RREF STUDIO — STEP-BY-STEP A → U → R & [A | b] → [R | d] (§4.2–4.3)
  // =========================================================================
  function renderRrefMode() {
    const A = parseGrid(state.rrefA);
    const b = state.rrefAug ? state.rrefB.map(v => Frac.parse(v)) : null;
    const res = E.rrefWithSteps(A, b);
    const lastIdx = res.steps.length - 1;
    state.rrefStep = Math.max(0, Math.min(state.rrefStep, lastIdx));
    const cur = res.steps[state.rrefStep];
    const isFinal = state.rrefStep === lastIdx;
    const isStart = state.rrefStep === 0;
    const uEqualsR = res.echelonStepIndex === lastIdx;
    const isU = state.rrefStep === res.echelonStepIndex && res.echelonStepIndex > 0;

    const rowOpts = [1, 2, 3, 4, 5].map(k => ({ value: k, label: `${k} ${k === 1 ? "row" : "rows"}` }));
    const colOpts = [1, 2, 3, 4, 5, 6].map(k => ({ value: k, label: `${k} ${k === 1 ? "col" : "cols"}` }));

    const phaseLabels = {
      start: lastIdx === 0 ? "Already in RREF" : "Start",
      forward: "Forward A → U",
      scale: "Scale pivot",
      backward: "Back-sub U → R",
    };

    const rankCaseMeta = [
      { id: 1, name: "Case 1 · Unique", cond: "r = m = n", zeroRows: "0", freeCols: "0", sols: "Always 1 (unique)" },
      { id: 2, name: "Case 2 · 0 or 1", cond: "r = n < m", zeroRows: "> 0", freeCols: "0", sols: "0 or 1 (full col rank)" },
      { id: 3, name: "Case 3 · Always ∞", cond: "r = m < n", zeroRows: "0", freeCols: "> 0", sols: "Always ∞ (full row rank)" },
      { id: 4, name: "Case 4 · 0 or ∞", cond: "r < m, r < n", zeroRows: "> 0", freeCols: "> 0", sols: "0 or ∞ (rank deficient)" },
    ];
    const activeCase = rankCaseMeta[res.rankCase - 1];

    let statusVal = activeCase.name;
    let statusNote = `${activeCase.cond} · ${activeCase.sols}`;
    let statusCls = "";
    if (res.augmented) {
      if (!res.consistent) {
        statusVal = "Inconsistent";
        statusNote = res.inconsistentRows.length === 1
          ? `Row ${res.inconsistentRow + 1} gives 0 = ${fmt(res.dVec[res.inconsistentRow])} ≠ 0`
          : `${res.inconsistentRows.length} contradicting rows (${res.inconsistentRows.map(r => `R${r + 1}`).join(", ")})`;
        statusCls = "neg";
      } else if (res.nullity === 0) {
        statusVal = "Unique solution";
        statusNote = "Consistent · 0 free variables";
        statusCls = "pos";
      } else {
        statusVal = "∞ solutions";
        statusNote = `Consistent · ${res.nullity} free variable${res.nullity === 1 ? "" : "s"}`;
        statusCls = "pos";
      }
    }

    const stepLabel = res.augmented
      ? (isFinal ? (lastIdx === 0 ? "[A | b] = [R | d]" : "[R | d]") : (isU ? "[U | c]" : (isStart ? "[A | b]" : "Step")))
      : (isFinal ? (lastIdx === 0 ? "A = R" : "R") : (isU ? "U" : (isStart ? "A" : "Step")));

    const exactPivotCells = res.pivotCols.map((c, idx) => [res.pivotRows[idx], c]);

    const stepMatHtml = res.augmented
      ? renderAugmented(
          cur.matrix,
          cur.rhs,
          isFinal ? null : cur.pivot,
          isFinal ? null : cur.targetRow,
          {
            label: stepLabel,
            pivotCells: isFinal ? exactPivotCells : null,
            freeCols: isFinal ? res.freeCols : null,
            badRows: isFinal && !res.consistent ? res.inconsistentRows : null,
          }
        )
      : renderMatrix(cur.matrix, {
          label: stepLabel,
          pivotCell: isFinal ? null : cur.pivot,
          highlightRow: isFinal ? null : cur.targetRow,
          pivotCells: isFinal ? exactPivotCells : null,
          freeCols: isFinal ? res.freeCols : null,
        });

    const timelineTag = (idx) => {
      if (lastIdx === 0) return { text: "A = R", landmark: true };
      if (idx === res.echelonStepIndex && idx === lastIdx) return { text: "U = R", landmark: true };
      if (idx === res.echelonStepIndex && idx > 0) return { text: "U", landmark: true };
      if (idx === lastIdx && idx > 0) return { text: "R", landmark: true };
      return { text: "", landmark: false };
    };

    // Tabbed Analysis Card (matches Inverse, Determinants & Matrix Algebra tabs)
    const rrefTabs = [
      { id: "solution", label: res.augmented ? "Solution & equations" : "Nullspace & conditions" },
      { id: "chain", label: "Reduction chain" },
      { id: "bases", label: "Subspaces & bases" },
      { id: "cases", label: "Rank cases & E" },
    ];
    if (!rrefTabs.some(t => t.id === state.rrefTab)) state.rrefTab = "solution";

    let tabHtml = "";
    if (state.rrefTab === "solution") {
      // 1. Complete solution or contradiction / homogeneous solution
      let mainSolHtml = "";
      if (res.augmented) {
        if (!res.consistent) {
          const badLines = res.inconsistentRows.map(rIdx =>
            `Row ${rIdx + 1}: <span class="mono-inline">0 = ${escapeHtml(fmt(res.dVec[rIdx]))}</span>`
          ).join(" · ");
          mainSolHtml = `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:12px;">
              <div>
                <div class="card-title">Complete solution to Ax = b</div>
                <div class="card-caption">Read directly from the reduced augmented matrix [R | d]</div>
              </div>
              <span class="status-pill neg"><span class="dot"></span>No solution (b ∉ C(A))</span>
            </div>
            <div class="info-banner" style="margin-bottom:16px;">
              <strong>Contradiction detected:</strong> ${badLines}. An all-zero row in R cannot equal a nonzero entry in d, so Ax = b has 0 solutions.
            </div>
          `;
        } else {
          const nullTerms = res.specialSolutions.map((s, idx) =>
            `<span class="op-symbol">+ c<sub>${idx + 1}</sub></span>${renderVector(s, `s_${idx + 1}`)}`
          ).join("");
          mainSolHtml = `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:12px;">
              <div>
                <div class="card-title">Complete solution: x = x<sub>p</sub>${res.specialSolutions.length ? " + x<sub>n</sub>" : ""}</div>
                <div class="card-caption">${res.specialSolutions.length ? "Particular solution x<sub>p</sub> (free variables = 0) plus all nullspace directions" : "Unique exact solution (0 free variables)"}</div>
              </div>
              <span class="status-pill pos"><span class="dot"></span>${res.verifiedParticular && res.verifiedNull ? "A·xₚ = b verified" : "Consistent"}</span>
            </div>
            <div class="eq-flow" style="margin-bottom:16px;">
              ${renderVector(res.xParticular, "x_p")}
              ${nullTerms}
            </div>
          `;
        }
      } else {
        const homTerms = res.specialSolutions.length
          ? res.specialSolutions.map((s, idx) =>
              `${idx > 0 ? `<span class="op-symbol">+</span>` : ""}<span class="op-symbol">c<sub>${idx + 1}</sub></span>${renderVector(s, `s_${idx + 1}`)}`
            ).join("")
          : `<span class="status-pill neutral">Only trivial solution x = 0 (no free variables)</span>`;
        mainSolHtml = `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:12px;">
            <div>
              <div class="card-title">Homogeneous solution to Ax = 0</div>
              <div class="card-caption">Switch to [A | b] above to solve a non-homogeneous system Ax = b</div>
            </div>
            <span class="status-pill pos"><span class="dot"></span>${res.verifiedNull ? "All A·sₖ = 0 verified" : "Nullspace"}</span>
          </div>
          <div class="eq-flow" style="margin-bottom:16px;">
            ${res.specialSolutions.length ? `<span class="mat-label">x =</span>` : ""}
            ${homTerms}
          </div>
        `;
      }

      // 2. Reduced equations + Symbolic solvability conditions side by side
      const eqRowsHtml = res.equations.map(eq => {
        const cls = eq.kind === "contradiction" ? "is-bad" : (eq.kind === "zero" ? "is-zero" : "");
        const tag = eq.kind === "contradiction"
          ? "Contradiction"
          : (eq.kind === "zero" ? "Zero row" : `Pivot x<sub>${eq.pivotCol + 1}</sub>`);
        return `
          <div class="rref-eq-row ${cls}">
            <span>${formatMathHtml(eq.expr)}</span>
            <span class="rref-eq-tag">${tag}</span>
          </div>
        `;
      }).join("");

      const condRowsHtml = res.solvabilityConditions.length
        ? res.solvabilityConditions.map(cond => {
            const bad = res.augmented && cond.satisfied === false;
            const ok = res.augmented && cond.satisfied === true;
            const tag = res.augmented
              ? (ok ? `Holds (0 = 0)` : `Fails (= ${escapeHtml(fmt(cond.evaluated))} ≠ 0)`)
              : `From zero row ${cond.rowIndex + 1} of U`;
            return `
              <div class="rref-eq-row ${bad ? "is-bad" : "is-ok"}">
                <span>${formatMathHtml(cond.expr)}</span>
                <span class="rref-eq-tag ${ok ? "is-pos" : ""}">${tag}</span>
              </div>
            `;
          }).join("")
        : `
          <div class="info-banner">
            <strong>Full row rank (r = m = ${res.m}):</strong> There are 0 zero rows in U, so C(A) = ℝ<sup>${res.m}</sup> and Ax = b is solvable for <strong>every</strong> vector b ∈ ℝ<sup>${res.m}</sup>.
          </div>
        `;

      tabHtml = `
        ${mainSolHtml}
        <div class="grid-2">
          <div>
            <div class="stat-label" style="margin-bottom:8px;">Reduced system equations (${res.augmented ? "[R | d]" : "Rx = 0"})</div>
            <div class="rref-eq-list">${eqRowsHtml}</div>
          </div>
          <div>
            <div class="stat-label" style="margin-bottom:8px;">Solvability condition on b = (b<sub>1</sub>, ..., b<sub>${res.m}</sub>)ᵀ for b ∈ C(A)</div>
            <div class="rref-eq-list">${condRowsHtml}</div>
          </div>
        </div>
      `;
    } else if (state.rrefTab === "chain") {
      const chainHtml = res.augmented
        ? `
          ${renderAugmented(A, b.map(v => [v]), null, null, { label: "[A | b]" })}
          <span class="op-symbol">→</span>
          ${renderAugmented(res.U, res.cVec.map(v => [v]), null, null, { label: "[U | c]", pivotCells: exactPivotCells, freeCols: res.freeCols })}
          <span class="op-symbol">→</span>
          ${renderAugmented(res.R, res.dVec.map(v => [v]), null, null, { label: "[R | d]", pivotCells: exactPivotCells, freeCols: res.freeCols, badRows: res.consistent ? null : res.inconsistentRows })}
        `
        : `
          ${renderMatrix(A, { label: "A", pivotCols: res.pivotCols, freeCols: res.freeCols })}
          <span class="op-symbol">→</span>
          ${renderMatrix(res.U, { label: "U", pivotCells: exactPivotCells, freeCols: res.freeCols })}
          <span class="op-symbol">→</span>
          ${renderMatrix(res.R, { label: "R", pivotCells: exactPivotCells, freeCols: res.freeCols })}
        `;
      const checks = [
        { ok: res.rrefChecks.pivotsAreOne, label: "Every leading pivot equals 1" },
        { ok: res.rrefChecks.zerosInPivotCols, label: "Zeros above and below every pivot" },
        { ok: res.rrefChecks.staircaseOrder, label: "Pivots strictly step left to right" },
        { ok: res.rrefChecks.zeroRowsAtBottom, label: "All zero rows sit at the bottom" },
      ];
      tabHtml = `
        <div class="eq-flow">${chainHtml}</div>
        <div class="rref-check-grid">
          ${checks.map(c => `
            <div class="rref-check-item">
              <span class="rref-check-dot ${c.ok ? "" : "is-fail"}"></span>
              <span>${c.label}</span>
            </div>
          `).join("")}
        </div>
        <div class="info-banner" style="margin-top:16px;">
          <strong>Exam rule — Stop at U vs Go to R:</strong> Stop at echelon <strong>U</strong> for rank r, solvability conditions on b, or determinants. Continue to <strong>R</strong> when asked for RREF, special solutions s<sub>k</sub>, or complete solution x<sub>p</sub> + x<sub>n</sub>.
        </div>
      `;
    } else if (state.rrefTab === "bases") {
      const colBasisHtml = res.colSpaceBasis.length
        ? res.colSpaceBasis.map((v, i) => renderVector(v, `a_${res.pivotCols[i] + 1}`)).join(`<span class="op-symbol">,</span>`)
        : `<span class="stat-note">Only {0}</span>`;
      const rowBasisHtml = res.rowSpaceBasis.length
        ? res.rowSpaceBasis.map((row, i) => renderMatrix([row], { label: `r_${i + 1}` })).join("")
        : `<span class="stat-note">Only {0}</span>`;
      const nullBasisHtml = res.specialSolutions.length
        ? res.specialSolutions.map((v, i) => renderVector(v, `s_${i + 1}`)).join(`<span class="op-symbol">,</span>`)
        : `<span class="status-pill neutral">Only {0}</span>`;

      tabHtml = `
        <div class="rref-subspace-grid">
          <div class="rref-subspace-pane">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
              <div>
                <div class="card-title" style="font-size:14px;">Column space C(A) ⊆ ℝ<sup>${res.m}</sup></div>
                <div class="card-caption" style="font-size:12px;">Original pivot cols of A (never U or R)</div>
              </div>
              <span class="status-pill neutral">dim = ${res.rank}</span>
            </div>
            <div class="eq-flow">${colBasisHtml}</div>
          </div>
          <div class="rref-subspace-pane">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
              <div>
                <div class="card-title" style="font-size:14px;">Row space C(Aᵀ) ⊆ ℝ<sup>${res.n}</sup></div>
                <div class="card-caption" style="font-size:12px;">Nonzero rows of R (or U)</div>
              </div>
              <span class="status-pill neutral">dim = ${res.rank}</span>
            </div>
            <div class="eq-flow">${rowBasisHtml}</div>
          </div>
          <div class="rref-subspace-pane">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
              <div>
                <div class="card-title" style="font-size:14px;">Nullspace N(A) ⊆ ℝ<sup>${res.n}</sup></div>
                <div class="card-caption" style="font-size:12px;">Special solutions from free cols of R</div>
              </div>
              <span class="status-pill pos"><span class="dot"></span>dim = ${res.nullity}</span>
            </div>
            <div class="eq-flow">${nullBasisHtml}</div>
          </div>
        </div>
        <div class="info-banner" style="margin-top:16px;">
          <strong>Counting theorem:</strong> dim C(A) = dim C(Aᵀ) = r = ${res.rank}, and dim N(A) = n − r = ${res.nullity}, giving ${res.rank} + ${res.nullity} = ${res.n} columns.${res.m === res.n ? ` Because A is square (${res.n}×${res.n}), its columns form a basis for ℝ<sup>${res.n}</sup> if and only if r = ${res.n}.` : ""}
        </div>
      `;
    } else if (state.rrefTab === "cases") {
      tabHtml = `
        <div style="overflow-x:auto;margin-bottom:16px;">
          <table class="rref-cases-table">
            <thead>
              <tr>
                <th>Rank case</th>
                <th>Condition</th>
                <th>Zero rows (m − r)</th>
                <th>Free cols (n − r)</th>
                <th>Solutions to Ax = b</th>
              </tr>
            </thead>
            <tbody>
              ${rankCaseMeta.map(rc => `
                <tr class="${rc.id === res.rankCase ? "is-active" : ""}">
                  <td>${rc.name}${rc.id === res.rankCase ? " (current)" : ""}</td>
                  <td style="font-family:var(--font-mono);">${rc.cond}</td>
                  <td style="font-family:var(--font-mono);">${rc.zeroRows}</td>
                  <td style="font-family:var(--font-mono);">${rc.freeCols}</td>
                  <td>${rc.sols}</td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
        <div>
          <div class="stat-label" style="margin-bottom:8px;">Combined row-operation matrix E satisfying EA = R${res.augmented ? " and Eb = d" : ""} (${res.rrefChecks.verifiedTransform ? "verified exact" : "check"})</div>
          <div class="eq-flow">
            ${renderMatrix(res.Etotal, { label: "E" })}
            <span class="op-symbol">·</span>
            ${renderMatrix(A, { label: "A" })}
            <span class="op-symbol">=</span>
            ${renderMatrix(res.R, { label: "R", pivotCols: res.pivotCols, freeCols: res.freeCols })}
          </div>
        </div>
      `;
    }

    return `
      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">${res.augmented ? `Augmented [A | b] (${res.m} × ${res.n})` : `Matrix A (${res.m} × ${res.n})`}</h2>
            <p class="card-caption">Enter integers or fractions such as 3/2 or -1/4</p>
          </div>
          <div class="matrix-editor-bar">
            <div class="segmented" role="group" aria-label="Augmented mode">
              <button class="seg-btn ${!state.rrefAug ? "active" : ""}" data-rref-aug="off">A only</button>
              <button class="seg-btn ${state.rrefAug ? "active" : ""}" data-rref-aug="on">[A | b]</button>
            </div>
            ${renderDimPicker("rref:m", state.rrefM, rowOpts, "Rows")}
            <span class="op-symbol">×</span>
            ${renderDimPicker("rref:n", state.rrefN, colOpts, "Columns")}
            <button class="btn" data-action="rref-transpose">Transpose</button>
            <button class="btn" data-action="rref-random">Random</button>
            <button class="btn" data-action="rref-clear">Clear</button>
          </div>
        </div>
        <div class="eq-flow">
          ${renderEditableMatrix(state.rrefA, "rrefA", "A")}
          ${state.rrefAug ? `<span class="op-symbol">|</span>${renderEditableVector(state.rrefB, "rrefB", "b")}` : ""}
        </div>
        <div class="rref-footer-bar">
          <div class="rref-preset-group">
            <button type="button" class="rref-chip is-action" data-action="rref-send-subspaces">Open in Column &amp; nullspace</button>
            <button type="button" class="rref-chip is-action" data-action="rref-practice">${res.augmented ? "Practice Ax = b drill" : "Practice RREF drill"}</button>
          </div>
        </div>
      </section>

      <div class="stat-row">
        <div class="stat-card">
          <span class="stat-label">Rank r</span>
          <span class="stat-value accent">${res.rank}</span>
          <span class="stat-note">Pivot cols: ${res.pivotCols.length ? res.pivotCols.map(c => c + 1).join(", ") : "none"}</span>
        </div>
        <div class="stat-card">
          <span class="stat-label">Nullity (n − r)</span>
          <span class="stat-value">${res.nullity}</span>
          <span class="stat-note">Free vars: ${res.freeCols.length ? res.freeCols.map(c => `x${c + 1}`).join(", ") : "none"}</span>
        </div>
        <div class="stat-card">
          <span class="stat-label">Row operations</span>
          <span class="stat-value">${lastIdx}</span>
          <span class="stat-note">${lastIdx === 0 ? "Already in RREF" : (uEqualsR ? `U = R at step ${lastIdx}` : `Echelon U at step ${res.echelonStepIndex}`)}</span>
        </div>
        <div class="stat-card">
          <span class="stat-label">${res.augmented ? "System Ax = b" : "Rank classification"}</span>
          <span class="stat-value ${statusCls}" style="font-size:18px;">${escapeHtml(statusVal)}</span>
          <span class="stat-note">${escapeHtml(statusNote)}</span>
        </div>
      </div>

      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Step-by-step RREF playback</h2>
            <p class="card-caption">Use playback buttons or [ and ] keys to scrub through every row operation</p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button class="btn" data-rref-step="0" ${isStart ? "disabled" : ""}>Start</button>
            <button class="btn" data-rref-delta="-1" ${isStart ? "disabled" : ""}>Prev</button>
            <button class="btn btn-primary" data-rref-delta="1" ${isFinal ? "disabled" : ""}>Next</button>
            <button class="btn" data-rref-step="${res.echelonStepIndex}" ${state.rrefStep === res.echelonStepIndex ? "disabled" : ""}>Echelon U</button>
            <button class="btn" data-rref-step="${lastIdx}" ${isFinal ? "disabled" : ""}>Final R</button>
          </div>
        </div>
        <div class="scrubber-bar">
          <div>
            <div class="scrubber-op">Step ${state.rrefStep} of ${lastIdx}: ${formatMathHtml(cur.op)}</div>
            <div class="scrubber-detail">${formatMathHtml(cur.detail)}</div>
          </div>
          <span class="status-pill ${isFinal && lastIdx > 0 ? "pos" : "neutral"}">${isFinal && lastIdx > 0 ? "RREF reached" : (phaseLabels[cur.phase] || "Step")}</span>
        </div>
        <div class="grid-asymmetric">
          <div>
            <div class="eq-flow">${stepMatHtml}</div>
            <div class="rref-legend">
              <span class="rref-legend-item"><span class="rref-swatch is-pivot"></span>${isFinal ? "Pivot column" : "Active pivot"}</span>
              ${isFinal && res.freeCols.length ? `<span class="rref-legend-item"><span class="rref-swatch is-free"></span>Free column</span>` : ""}
              ${isFinal && res.augmented && !res.consistent ? `<span class="rref-legend-item"><span class="rref-swatch is-bad"></span>Contradiction row</span>` : ""}
            </div>
          </div>
          <div class="step-timeline">
            ${res.steps.map((s, idx) => {
              const tag = timelineTag(idx);
              return `
                <div class="step-row ${idx === state.rrefStep ? "active" : ""}" data-rref-step="${idx}">
                  <span class="step-idx">${idx}</span>
                  <span class="scrubber-op" style="font-size:13px;flex:1;">${formatMathHtml(s.op)}</span>
                  ${tag.text ? `<span class="step-phase-tag ${tag.landmark ? "is-landmark" : ""}">${tag.text}</span>` : ""}
                </div>
              `;
            }).join("")}
          </div>
        </div>
        <div style="margin-top:16px;">
          ${renderMethodPills([D.getDocById("subspaces-col-null"), D.getDocById("subspaces-axb"), D.getDocById("vec-independence-basis")], "Method guides:")}
        </div>
      </section>

      <section class="card">
        <div class="tabs">
          ${rrefTabs.map(t => `<button class="tab-btn ${state.rrefTab === t.id ? "active" : ""}" data-rref-tab="${t.id}">${t.label}</button>`).join("")}
        </div>
        <div class="tab-panel">${tabHtml}</div>
      </section>
    `;
  }

  // =========================================================================
  // MODE 3: DETERMINANTS & CRAMER'S RULE STUDIO (§3.1 – §3.3)
  // =========================================================================
  function renderDeterminantMode() {
    const A = parseGrid(state.A);
    const b = state.b.map(v => Frac.parse(v));
    const n = A.length;
    if (state.detExpIdx >= n) state.detExpIdx = 0;

    const ds = E.determinantStudio(A, state.detExpMode, state.detExpIdx);
    const tabs = [
      { id: "cofactor", label: "Cofactor expansion" },
      { id: "pivot", label: "Pivot formula" },
      { id: "cramer", label: "Cramer's rule Ax = b" },
    ];
    if (n === 3) tabs.splice(2, 0, { id: "sarrus", label: "Big formula / Sarrus" });
    if (!tabs.some(t => t.id === state.detTab)) state.detTab = "cofactor";

    let tabHtml = "";
    if (state.detTab === "cofactor") {
      const rowBtns = Array.from({ length: n }, (_, i) => {
        const isOpt = ds.optimal.mode === "row" && ds.optimal.index === i && ds.optimal.zeros > 0;
        const act = state.detExpMode === "row" && state.detExpIdx === i;
        return `<button class="seg-btn ${act ? "active" : ""}" data-det-exp="row:${i}">Row ${i + 1}${isOpt ? " · best" : ""}</button>`;
      }).join("");
      const colBtns = Array.from({ length: n }, (_, j) => {
        const isOpt = ds.optimal.mode === "col" && ds.optimal.index === j && ds.optimal.zeros > 0;
        const act = state.detExpMode === "col" && state.detExpIdx === j;
        return `<button class="seg-btn ${act ? "active" : ""}" data-det-exp="col:${j}">Col ${j + 1}${isOpt ? " · best" : ""}</button>`;
      }).join("");

      const termCards = ds.expansion.terms.map(t => `
        <div class="stat-card" style="gap:8px;">
          <div class="stat-label">a<sub>${t.r + 1}${t.c + 1}</sub> · C<sub>${t.r + 1}${t.c + 1}</sub></div>
          <div style="font-family:var(--font-mono);font-size:13px;color:var(--text-secondary);">
            (${fmt(t.entry)}) · (${t.sign.isNeg() ? "-" : "+"}${fmt(t.minorDet)}) = <strong style="color:var(--text-primary);">${fmt(t.product)}</strong>
          </div>
          ${t.entry.isZero() ? `<span class="stat-note">Skipped (entry is zero)</span>` : `<div style="overflow-x:auto;">${renderMatrix(t.minor)}</div>`}
        </div>
      `).join("");

      tabHtml = `
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px;">
          <div class="segmented">${rowBtns}</div>
          <div class="segmented">${colBtns}</div>
        </div>
        <div class="eq-flow" style="margin-bottom: 16px;">
          ${renderMatrix(A, {
            label: "A",
            highlightRow: state.detExpMode === "row" ? state.detExpIdx : null,
            highlightCol: state.detExpMode === "col" ? state.detExpIdx : null,
          })}
          <span class="op-symbol">⇒</span>
          <div class="mono-block">det(A) = ${ds.expansion.terms.map(t => `(${fmt(t.product)})`).join(" + ")} = ${fmt(ds.det)}</div>
        </div>
        <div class="stat-row">${termCards}</div>
      `;
    } else if (state.detTab === "pivot") {
      const f = ds.palu;
      tabHtml = `
        <div class="info-banner" style="margin-bottom:16px;">
          <strong>Pivot formula:</strong> det(A) = (-1)<sup>s</sup> · d₁ · d₂ · ... · dₙ, where s = ${f.swaps} is the number of row exchanges performed during elimination.
        </div>
        <div class="eq-flow" style="margin-bottom:16px;">
          ${renderMatrix(f.U, { label: "U" })}
          <span class="op-symbol">⇒</span>
          <div class="mono-block">det(A) = (${f.swaps % 2 === 1 ? "-1" : "+1"}) · ${f.pivots.map(p => `(${fmt(p)})`).join(" · ")} = ${fmt(ds.det)}</div>
        </div>
      `;
    } else if (state.detTab === "sarrus" && ds.sarrus) {
      const s = ds.sarrus;
      tabHtml = `
        <div class="info-banner" style="margin-bottom:16px;">
          <strong>3×3 Big Formula (Sarrus):</strong> Sum the 3 downward diagonal products and subtract the 3 upward diagonal products. Valid strictly for 3×3 matrices.
        </div>
        <div class="grid-2">
          <div class="mono-block">Downward (+)
${s.down.map(d => `  ${formatMathHtml(d.label)} = ${fmt(d.val)}`).join("\n")}
Sum (+) = ${fmt(s.downSum)}</div>
          <div class="mono-block">Upward (-)
${s.up.map(u => `  ${formatMathHtml(u.label)} = ${fmt(u.val)}`).join("\n")}
Sum (-) = ${fmt(s.upSum)}</div>
        </div>
        <div class="mono-block" style="margin-top:12px;">det(A) = (${fmt(s.downSum)}) - (${fmt(s.upSum)}) = ${fmt(ds.det)}</div>
      `;
    } else if (state.detTab === "cramer") {
      const cr = E.cramersRule(A, b);
      tabHtml = cr.singular ? `
        <div class="info-banner">Cramer's rule requires det(A) ≠ 0. Current matrix is singular (det(A) = 0).</div>
      ` : `
        <div class="info-banner" style="margin-bottom:16px;">
          <strong>Cramer's rule:</strong> Matrix Bⱼ replaces Column j of A with vector b. Then xⱼ = det(Bⱼ) / det(A).
        </div>
        <div class="grid-2">
          ${cr.results.map(r => `
            <div class="stat-card" style="gap:10px;">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <span class="card-title" style="font-size:14px;">x<sub>${r.col + 1}</sub> = det(B<sub>${r.col + 1}</sub>) / det(A)</span>
                <span class="status-pill pos">x<sub>${r.col + 1}</sub> = ${escapeHtml(fmt(r.x))}</span>
              </div>
              <div class="eq-flow">
                ${renderMatrix(r.B, { label: `B_${r.col + 1}`, highlightCol: r.col })}
              </div>
              <div class="stat-note" style="font-family:var(--font-mono);">det(B<sub>${r.col + 1}</sub>) = ${fmt(r.detB)} → ${fmt(r.detB)} / ${fmt(cr.detA)} = ${fmt(r.x)}</div>
            </div>
          `).join("")}
        </div>
      `;
    }

    const p = ds.properties;
    return `
      ${renderSquareInputCard(state.detTab === "cramer")}
      <div class="stat-row">
        <div class="stat-card">
          <span class="stat-label">det(A)</span>
          <span class="stat-value ${ds.det.isZero() ? "neg" : "accent"}">${escapeHtml(fmt(ds.det))}</span>
          <span class="stat-note">${ds.det.isZero() ? "Singular" : "Invertible"}</span>
        </div>
        <div class="stat-card">
          <span class="stat-label">det(A²)</span>
          <span class="stat-value">${escapeHtml(fmt(p.detSq))}</span>
          <span class="stat-note">(det A)²</span>
        </div>
        <div class="stat-card">
          <span class="stat-label">det(A⁻¹)</span>
          <span class="stat-value">${p.detInv ? escapeHtml(fmt(p.detInv)) : "None"}</span>
          <span class="stat-note">1 / det(A)</span>
        </div>
        <div class="stat-card">
          <span class="stat-label">det(2A)</span>
          <span class="stat-value">${escapeHtml(fmt(p.det2A))}</span>
          <span class="stat-note">2<sup>${n}</sup> · det(A)</span>
        </div>
        <div class="stat-card">
          <span class="stat-label">det(-A)</span>
          <span class="stat-value">${escapeHtml(fmt(p.detNeg))}</span>
          <span class="stat-note">(-1)<sup>${n}</sup> · det(A)</span>
        </div>
        <div class="stat-card">
          <span class="stat-label">Integer inverse</span>
          <span class="stat-value ${p.integerInverse ? "pos" : ""}" style="font-size:18px;">${p.integerInverse ? "Yes" : "No"}</span>
          <span class="stat-note">Requires det = ±1</span>
        </div>
      </div>

      <section class="card">
        <div style="margin-bottom: 14px;">
          ${renderMethodPills(
            n >= 4
              ? [D.getDocById("det-4x4-combo"), D.getDocById("det-pivots"), D.getDocById("det-3x3-cofactor"), D.getDocById("det-properties-ortho"), D.getDocById("det-cramer-geo")]
              : [D.getDocById("det-3x3-cofactor"), D.getDocById("det-sarrus"), D.getDocById("det-pivots"), D.getDocById("det-properties-ortho"), D.getDocById("det-cramer-geo")],
            "Method guides:"
          )}
        </div>
        <div class="tabs">
          ${tabs.map(t => `<button class="tab-btn ${state.detTab === t.id ? "active" : ""}" data-det-tab="${t.id}">${t.label}</button>`).join("")}
        </div>
        <div class="tab-panel">${tabHtml}</div>
      </section>
    `;
  }

  // =========================================================================
  // MODE 4: SUBSPACES — COLUMN SPACE C(A) & NULLSPACE N(A) (§4.1 – §4.2)
  // =========================================================================
  function renderSubspacesMode() {
    const A = parseGrid(state.subA);
    const s = E.analyzeSubspaces(A);

    const rowOpts = [1, 2, 3, 4, 5].map(k => ({ value: k, label: `${k} ${k === 1 ? "row" : "rows"}` }));
    const colOpts = [2, 3, 4, 5, 6].map(k => ({ value: k, label: `${k} ${k === 1 ? "col" : "cols"}` }));

    const colSpaceHtml = s.colSpaceBasis.length
      ? s.colSpaceBasis.map((v, i) => renderVector(v, `a_${s.pivotCols[i] + 1}`)).join(`<span class="op-symbol">,</span>`)
      : `<span class="stat-note">Only the zero vector {0}</span>`;

    const nullSpaceHtml = s.specialSolutions.length
      ? s.specialSolutions.map((v, i) => renderVector(v, `s_${i + 1}`)).join(`<span class="op-symbol">,</span>`)
      : `<span class="status-pill neutral">Only trivial solution x = 0 (no free variables)</span>`;

    return `
      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Rectangular matrix A (${s.m} × ${s.n})</h2>
            <p class="card-caption">Pivot columns highlighted in blue · free columns shaded neutral</p>
          </div>
          <div class="matrix-editor-bar">
            ${renderDimPicker("sub:m", state.subM, rowOpts, "Rows")}
            <span class="op-symbol">×</span>
            ${renderDimPicker("sub:n", state.subN, colOpts, "Columns")}
            <button class="btn" data-action="sub-l26">Load L26 3×5</button>
            <button class="btn" data-action="sub-rank1">Rank-1 example</button>
          </div>
        </div>
        <div class="eq-flow">${renderEditableMatrix(state.subA, "subA", "A")}</div>
      </section>

      <div class="stat-row">
        <div class="stat-card">
          <span class="stat-label">Rank r</span>
          <span class="stat-value accent">${s.rank}</span>
          <span class="stat-note">Pivot cols: ${s.pivotCols.length ? s.pivotCols.map(c => c + 1).join(", ") : "none"}</span>
        </div>
        <div class="stat-card">
          <span class="stat-label">Nullity (n - r)</span>
          <span class="stat-value">${s.nullity}</span>
          <span class="stat-note">Free vars: ${s.freeCols.length ? s.freeCols.map(c => `x${c + 1}`).join(", ") : "none"}</span>
        </div>
        <div class="stat-card">
          <span class="stat-label">Counting theorem</span>
          <span class="stat-value" style="font-size:20px;">${s.rank} + ${s.nullity} = ${s.n}</span>
          <span class="stat-note">r + (n - r) = n columns</span>
        </div>
        <div class="stat-card">
          <span class="stat-label">Ambient spaces</span>
          <span class="stat-value" style="font-size:18px;">C(A) ⊆ ℝ<sup>${s.m}</sup>, N(A) ⊆ ℝ<sup>${s.n}</sup></span>
          <span class="stat-note">${s.verifiedNull ? "All A·s<sub>k</sub> = 0 verified" : "Check"}</span>
        </div>
      </div>

      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Row reduction chain: A → U (echelon) → R (reduced row echelon)</h2>
            <p class="card-caption">Row operations preserve N(A) = N(U) = N(R), but change C(A)</p>
          </div>
        </div>
        <div class="eq-flow">
          ${renderMatrix(s.U, { label: "U", pivotCols: s.pivotCols, freeCols: s.freeCols })}
          <span class="op-symbol">→</span>
          ${renderMatrix(s.R, { label: "R", pivotCols: s.pivotCols, freeCols: s.freeCols })}
        </div>
        <div style="margin-top: 16px;">
          ${renderMethodPills([D.getDocById("subspaces-col-null")], "Method guide:")}
        </div>
      </section>

      <div class="grid-2">
        <section class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Column space C(A) ⊆ ℝ<sup>${s.m}</sup></h2>
              <p class="card-caption">Span of the ORIGINAL pivot columns of A (never U)</p>
            </div>
            <span class="status-pill neutral">dim = ${s.rank}</span>
          </div>
          <div class="eq-flow">${colSpaceHtml}</div>
          <div class="info-banner" style="margin-top:14px;">
            <strong>Solvability:</strong> Ax = b has a solution if and only if b lies in this ${s.rank}-dimensional subspace of ℝ<sup>${s.m}</sup>.${s.rank === s.m ? " Because r = m, C(A) fills all of ℝ<sup>" + s.m + "</sup> and Ax = b is solvable for every b." : ""}
          </div>
        </section>

        <section class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Nullspace N(A) ⊆ ℝ<sup>${s.n}</sup></h2>
              <p class="card-caption">All combinations c<sub>1</sub>s<sub>1</sub> + ... + c<sub>k</sub>s<sub>k</sub> of special solutions</p>
            </div>
            <span class="status-pill pos"><span class="dot"></span>dim = ${s.nullity}</span>
          </div>
          <div class="eq-flow">${nullSpaceHtml}</div>
          <div class="info-banner" style="margin-top:14px;">
            <strong>Instant RREF read-off:</strong> Set each free variable x<sub>f</sub> = 1 (other free variables = 0). Each pivot entry equals the negated entry in the free column of R.
          </div>
        </section>
      </div>
    `;
  }

  // =========================================================================
  // MODE 4B: EIGENVALUES & EIGENVECTORS STUDIO (§6.1 — L 30–31, 2×2 & 3×3)
  // =========================================================================
  function renderEigenMode() {
    const A = parseGrid(state.eigA);
    const shiftC = Frac.parse(state.eigShift || "4");
    const res = E.analyzeEigen(A, shiftC);
    const n = res.n;

    const tabs = [
      { id: "derivation", label: "Derivation & eigenvectors" },
    ];
    if (n === 2) tabs.push({ id: "geometry", label: "2D geometry" });
    tabs.push(
      { id: "transforms", label: "Transforms (A², A⁻¹, A±cI)" },
      { id: "diag", label: "Diagonalization (SΛS⁻¹)" }
    );
    if (!tabs.some(t => t.id === state.eigTab)) state.eigTab = "derivation";

    const flagPills = [];
    if (res.flags.isMarkov) flagPills.push(`<span class="status-pill pos"><span class="dot"></span>Markov (cols sum to 1 ⇒ λ₁ = 1)</span>`);
    if (res.flags.isSymmetric) flagPills.push(`<span class="status-pill pos"><span class="dot"></span>Symmetric (guaranteed real λ &amp; x₁ ⊥ x₂)</span>`);
    if (res.flags.isTriangular) flagPills.push(`<span class="status-pill neutral">Triangular (λ directly on diagonal)</span>`);
    if (res.flags.isSingular) flagPills.push(`<span class="status-pill neg"><span class="dot"></span>Singular (det = 0 ⇒ λ = 0)</span>`);

    const classCls = res.kind === "complex" ? "" : (res.defective ? "neg" : "pos");
    const classNote = res.defective
      ? `${res.pairs.length} independent eigenvector${res.pairs.length === 1 ? "" : "s"} of ${n}`
      : (res.kind === "complex"
          ? "No real line stays fixed (rotation)"
          : (res.kind === "approx_cubic" ? "No rational root (numerical)" : `${n} independent eigenvectors`));

    let tabHtml = "";
    if (state.eigTab === "derivation") {
      let discNote = "";
      if (n === 2 && res.disc !== null) {
        if (res.kind === "real_rational") discNote = "Perfect square ⇒ exact rational roots";
        else if (res.kind === "repeated") discNote = "Zero ⇒ repeated eigenvalue λ₁ = λ₂";
        else if (res.kind === "real_irrational") discNote = "Positive non-square ⇒ irrational √ roots";
        else if (res.kind === "complex") discNote = "Negative ⇒ complex conjugate a ± bi";
      }

      const pairsHtml = res.pairs.length
        ? `<div class="eigen-pair-grid ${n === 3 ? "is-3x3" : ""}">
            ${res.pairs.map(p => `
              <div class="eigen-pair-card">
                <div class="eigen-pair-head">
                  <span class="card-title" style="font-size:14px;">λ<sub>${p.index}</sub> = ${escapeHtml(p.lamStr)}</span>
                  <span class="status-pill pos"><span class="dot"></span>${p.verified ? "Ax = λx verified" : "Eigenpair"}</span>
                </div>
                <div class="eq-flow">
                  ${p.shifted
                    ? `${renderMatrix(p.shifted, { label: `A − λ${["₁","₂","₃"][p.index - 1] || p.index}I` })}<span class="op-symbol">→</span>${renderMatrix(p.rref, { label: "R" })}`
                    : (p.shiftedSym ? renderMatrix(p.shiftedSym, { label: "A − λI" }) : "")}
                </div>
                <div class="eq-flow">
                  ${p.vec
                    ? renderVector(p.vec, `x_${p.index}`)
                    : renderVector(p.symVec, `x_${p.index}`)}
                </div>
              </div>
            `).join("")}
          </div>`
        : `<div class="info-banner"><strong>Irreducible 3×3 cubic:</strong> No rational root exists for ${formatMathHtml(res.charPoly)}. Approximate eigenvalues are <span class="mono-inline">${escapeHtml(res.eigenvaluesStr)}</span>.</div>`;

      const defectiveBanner = res.defective
        ? `<div class="info-banner" style="margin-top:16px;"><strong>Defective matrix (Slides 15–16 trap):</strong> Repeated eigenvalue λ = ${escapeHtml(res.pairs[0] ? res.pairs[0].lamStr : "")} only has geometric multiplicity ${res.pairs.length} (&lt; ${n}), so there are fewer than ${n} independent eigenvectors and the matrix cannot be diagonalized.</div>`
        : "";

      tabHtml = `
        ${flagPills.length ? `<div class="eigen-flag-strip">${flagPills.join("")}</div>` : ""}
        <div class="vec-metric-list" style="margin-bottom:16px;">
          <div class="vec-metric-row">
            <span class="vec-metric-key">Characteristic equation</span>
            <span class="vec-metric-val">det(A − λI) = ${formatMathHtml(res.charPoly)}</span>
          </div>
          ${n === 2 ? `
            <div class="vec-metric-row">
              <span class="vec-metric-key">Discriminant Δ = (tr)² − 4·det</span>
              <span class="vec-metric-val">${escapeHtml(fmt(res.disc))} · ${escapeHtml(discNote)}</span>
            </div>
          ` : ""}
          <div class="vec-metric-row">
            <span class="vec-metric-key">Exact eigenvalues</span>
            <span class="vec-metric-val">λ = ${escapeHtml(res.eigenvaluesStr)}</span>
          </div>
        </div>
        ${pairsHtml}
        ${defectiveBanner}
        <div style="margin-top:16px;">
          ${renderMethodPills([D.getDocById("eigen-2x2"), D.getDocById("eigen-tricks-traps"), D.getDocById("subspaces-col-null")], "Method guides:")}
        </div>
      `;
    } else if (state.eigTab === "geometry" && n === 2) {
      const aF = A[0][0].toFloat(), bF = A[0][1].toFloat(), cF = A[1][0].toFloat(), dF = A[1][1].toFloat();
      const vx = Math.cos(state.eigTestAngle), vy = Math.sin(state.eigTestAngle);
      const avx = aF * vx + bF * vy, avy = cF * vx + dF * vy;
      const lenAv = Math.hypot(avx, avy);
      const dot = vx * avx + vy * avy;
      const cosA = lenAv > 1e-9 ? Math.max(-1, Math.min(1, dot / lenAv)) : 1;
      const angDeg = Math.acos(cosA) * 180 / Math.PI;
      const aligned = lenAv > 1e-9 && (angDeg < 3.5 || angDeg > 176.5);
      const ratio = aligned ? (angDeg > 90 ? -lenAv : lenAv) : null;

      tabHtml = `
        <div class="grid-asymmetric">
          <div>
            <div class="eigen-canvas-shell" id="eigen-canvas-shell">
              <canvas id="eigen-canvas"></canvas>
              <span class="canvas-orbit-hint">Drag anywhere to rotate test vector v</span>
            </div>
            <div class="canvas-legend">
              <span><span class="legend-swatch" style="background:var(--accent);"></span>v (drag)</span>
              <span><span class="legend-swatch" style="background:var(--pos);"></span>Av</span>
              <span><span class="legend-swatch" style="background:var(--text-muted);"></span>Eigen-lines</span>
            </div>
          </div>
          <div style="display:flex;flex-direction:column;gap:12px;">
            <div class="info-banner">
              <strong>Geometric meaning of Ax = λx:</strong> Drag the blue test vector <strong>v</strong> around the origin. Notice how <strong>Av</strong> swings off to a different direction — <em>except</em> when <strong>v</strong> lines up on a dashed eigen-line, where <strong>Av</strong> snaps collinear with <strong>v</strong>!
            </div>
            <div class="vec-metric-list" id="eigen-geo-readout">
              <div class="vec-metric-row">
                <span class="vec-metric-key">Test vector v</span>
                <span class="vec-metric-val">(${vx.toFixed(2)}, ${vy.toFixed(2)})ᵀ</span>
              </div>
              <div class="vec-metric-row">
                <span class="vec-metric-key">Image Av</span>
                <span class="vec-metric-val">(${avx.toFixed(2)}, ${avy.toFixed(2)})ᵀ</span>
              </div>
              <div class="vec-metric-row">
                <span class="vec-metric-key">Angle between v and Av</span>
                <span class="vec-metric-val">${aligned ? `${angDeg.toFixed(1)}° · Aligned (λ ≈ ${ratio.toFixed(2)})` : `${angDeg.toFixed(1)}°`}</span>
              </div>
            </div>
            ${res.kind === "complex"
              ? `<div class="info-banner"><strong>Complex eigenvalues (${escapeHtml(res.eigenvaluesStr)}):</strong> Try dragging v a full 360° — Av NEVER aligns with v because no real line is fixed!</div>`
              : ""}
          </div>
        </div>
      `;
    } else if (state.eigTab === "transforms") {
      const rows = res.transforms || [];
      tabHtml = `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:16px;">
          <div>
            <div class="card-title">Slide 13 Transformation Theorem</div>
            <div class="card-caption">Powers, inverses, and diagonal shifts keep the exact same eigenvectors</div>
          </div>
          <div class="vec-input-row">
            <span class="stat-label">Shift c:</span>
            <input type="text" class="mat-cell-input" style="width:56px;" data-scalar="eigShift" value="${escapeHtml(state.eigShift)}" aria-label="Shift scalar c">
          </div>
        </div>
        ${rows.length ? `
          <div style="overflow-x:auto;margin-bottom:16px;">
            <table class="rref-cases-table">
              <thead>
                <tr>
                  <th>Matrix</th>
                  <th>Rule</th>
                  <th>New eigenvalues</th>
                  <th>Eigenvectors</th>
                </tr>
              </thead>
              <tbody>
                ${rows.map((r, idx) => `
                  <tr class="${idx === 0 ? "is-active" : ""}">
                    <td style="font-family:var(--font-mono);">${formatMathHtml(r.expr)}</td>
                    <td style="font-family:var(--font-mono);">${formatMathHtml(r.rule)}</td>
                    <td style="font-family:var(--font-mono);">${escapeHtml(r.vals)}</td>
                    <td>${r.sameVecs ? "Same eigenvectors" : "Undefined (singular)"}</td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>
        ` : `<div class="info-banner" style="margin-bottom:16px;">Exact symbolic transform table is available whenever A has exact rational, radical (√), or complex 2×2 eigenvalues.</div>`}
        <div class="info-banner">
          <strong>Slide 19 Exam Rule (AB vs BA &amp; Aᵀ):</strong> For any square matrices A and B, <strong>AB</strong> and <strong>BA</strong> always have the <strong>exact same eigenvalues</strong>, but <strong>different eigenvectors</strong> (and λ(AB) ≠ λ(A)·λ(B) in general). Likewise, <strong>Aᵀ</strong> shares the exact same eigenvalues as A!
        </div>
      `;
    } else if (state.eigTab === "diag") {
      if (res.diag && res.diag.verified) {
        tabHtml = `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:16px;">
            <div>
              <div class="card-title">Exact Diagonalization A = S Λ S⁻¹</div>
              <div class="card-caption">Columns of S are the ${n} independent eigenvectors · diagonal of Λ holds the matching eigenvalues</div>
            </div>
            <span class="status-pill pos"><span class="dot"></span>S·Λ·S⁻¹ = A verified</span>
          </div>
          <div class="eq-flow" style="margin-bottom:16px;">
            ${renderMatrix(A, { label: "A" })}
            <span class="op-symbol">=</span>
            ${renderMatrix(res.diag.S, { label: "S" })}
            ${renderMatrix(res.diag.Lam, { label: "Λ" })}
            ${renderMatrix(res.diag.Sinv, { label: "S⁻¹" })}
          </div>
          <div class="info-banner">
            <strong>Power shortcut:</strong> Because A = S Λ S⁻¹, any power simplifies to <strong>A<sup>k</sup> = S Λ<sup>k</sup> S⁻¹</strong> (just raise each diagonal entry λᵢ to the k-th power!).
          </div>
        `;
      } else if (res.defective) {
        tabHtml = `
          <div class="info-banner">
            <strong>Not diagonalizable (defective matrix):</strong> Matrix A only has ${res.pairs.length} linearly independent eigenvector${res.pairs.length === 1 ? "" : "s"} out of ${n}. Putting eigenvectors into S would create a singular matrix (det(S) = 0), so S⁻¹ does not exist.
          </div>
        `;
      } else {
        tabHtml = `
          <div class="info-banner">
            <strong>Diagonalizable over ${res.kind === "complex" ? "ℂ (complex numbers)" : "ℝ (with √ radicals)"}:</strong> Because the ${n} eigenvalues (${escapeHtml(res.eigenvaluesStr)}) are distinct, A is diagonalizable as A = S Λ S⁻¹ using the exact symbolic eigenvectors shown in the Derivation tab.
          </div>
        `;
      }
    }

    return `
      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Square matrix A (${n} × ${n})</h2>
            <p class="card-caption">Enter integers, fractions (1/2), or decimals (0.8)</p>
          </div>
          <div class="matrix-editor-bar">
            <div class="segmented" role="group" aria-label="Matrix size">
              <button class="seg-btn ${state.eigN === 2 ? "active" : ""}" data-eig-n="2">2×2</button>
              <button class="seg-btn ${state.eigN === 3 ? "active" : ""}" data-eig-n="3">3×3</button>
            </div>
            <button class="btn" data-action="eig-transpose">Transpose</button>
            <button class="btn" data-action="eig-random">Random</button>
            <button class="btn" data-action="eig-clear">Clear</button>
          </div>
        </div>
        <div class="eq-flow">${renderEditableMatrix(state.eigA, "eigA", "A")}</div>
        <div class="rref-footer-bar">
          <div class="rref-preset-group">
            <button type="button" class="rref-chip is-action" data-action="eig-send-rref">Open in RREF</button>
            <button type="button" class="rref-chip is-action" data-action="eig-practice">Practice Eigen drill</button>
          </div>
        </div>
      </section>

      <div class="stat-row">
        <div class="stat-card">
          <span class="stat-label">Eigenvalues λ</span>
          <span class="stat-value accent" style="font-size:18px;">${escapeHtml(res.eigenvaluesStr)}</span>
          <span class="stat-note">${formatMathHtml(res.charPoly)}</span>
        </div>
        <div class="stat-card">
          <span class="stat-label">Trace (Σλ)</span>
          <span class="stat-value">${escapeHtml(fmt(res.trace))}</span>
          <span class="stat-note">Sum of main diagonal</span>
        </div>
        <div class="stat-card">
          <span class="stat-label">Determinant (Πλ)</span>
          <span class="stat-value ${res.flags.isSingular ? "neg" : ""}">${escapeHtml(fmt(res.det))}</span>
          <span class="stat-note">${res.flags.isSingular ? "Singular (λ = 0 included)" : "Invertible (all λ ≠ 0)"}</span>
        </div>
        <div class="stat-card">
          <span class="stat-label">Classification</span>
          <span class="stat-value ${classCls}" style="font-size:18px;">${escapeHtml(res.kindLabel)}</span>
          <span class="stat-note">${escapeHtml(classNote)}</span>
        </div>
      </div>

      <section class="card">
        <div class="tabs">
          ${tabs.map(t => `<button class="tab-btn ${state.eigTab === t.id ? "active" : ""}" data-eig-tab="${t.id}">${t.label}</button>`).join("")}
        </div>
        <div class="tab-panel">${tabHtml}</div>
      </section>
    `;
  }

  function drawEigenCanvas() {
    const canvas = document.getElementById("eigen-canvas");
    if (!canvas || state.eigN !== 2) return;
    const rect = canvas.parentElement.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.max(200, Math.floor(rect.width * dpr));
    canvas.height = Math.max(200, Math.floor(rect.height * dpr));
    const ctx = canvas.getContext("2d");
    ctx.scale(dpr, dpr);

    const w = rect.width, h = rect.height;
    const cs = getComputedStyle(document.documentElement);
    const gridCol = cs.getPropertyValue("--canvas-grid").trim();
    const axisCol = cs.getPropertyValue("--canvas-axis").trim();
    const accentCol = cs.getPropertyValue("--accent").trim();
    const textCol = cs.getPropertyValue("--text-primary").trim();
    const posCol = cs.getPropertyValue("--pos").trim();
    const mutedCol = cs.getPropertyValue("--text-muted").trim();

    const A = parseGrid(state.eigA);
    const res = E.analyzeEigen(A);
    const aF = A[0][0].toFloat(), bF = A[0][1].toFloat(), cF = A[1][0].toFloat(), dF = A[1][1].toFloat();
    const vx = Math.cos(state.eigTestAngle), vy = Math.sin(state.eigTestAngle);
    const avx = aF * vx + bF * vy, avy = cF * vx + dF * vy;

    // Auto-scale cleanly based on max norm of A on unit circle
    const normEst = Math.max(2.2, Math.hypot(aF, cF), Math.hypot(bF, dF), Math.hypot(avx, avy) * 1.15);
    const maxCoord = Math.ceil(normEst * 1.15);
    const scale = Math.min(w, h) / (2 * maxCoord);
    const cx = w / 2, cy = h / 2;
    const toX = x => cx + x * scale;
    const toY = y => cy - y * scale;

    ctx.clearRect(0, 0, w, h);

    // Drafting grid
    const step = maxCoord > 8 ? 2 : 1;
    ctx.strokeStyle = gridCol;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = -maxCoord; x <= maxCoord; x += step) {
      const px = Math.round(toX(x)) + 0.5;
      ctx.moveTo(px, 0); ctx.lineTo(px, h);
    }
    for (let y = -maxCoord; y <= maxCoord; y += step) {
      const py = Math.round(toY(y)) + 0.5;
      ctx.moveTo(0, py); ctx.lineTo(w, py);
    }
    ctx.stroke();

    // Axes
    ctx.strokeStyle = axisCol;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(0, cy); ctx.lineTo(w, cy);
    ctx.moveTo(cx, 0); ctx.lineTo(cx, h);
    ctx.stroke();

    // Subtle unit circle
    ctx.save();
    ctx.setLineDash([2, 4]);
    ctx.strokeStyle = axisCol;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, scale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Real eigen-lines (dashed through origin)
    if (res.kind !== "complex") {
      for (const p of res.pairs) {
        if (!p.floatVec) continue;
        const len = Math.hypot(p.floatVec[0], p.floatVec[1]);
        if (len < 1e-9) continue;
        const ux = p.floatVec[0] / len, uy = p.floatVec[1] / len;
        ctx.save();
        ctx.setLineDash([6, 4]);
        ctx.strokeStyle = mutedCol;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(toX(-ux * maxCoord * 1.4), toY(-uy * maxCoord * 1.4));
        ctx.lineTo(toX(ux * maxCoord * 1.4), toY(uy * maxCoord * 1.4));
        ctx.stroke();
        ctx.restore();

        // Label eigen-line
        const lx = toX(ux * Math.min(maxCoord * 0.78, 2.6));
        const ly = toY(uy * Math.min(maxCoord * 0.78, 2.6));
        ctx.fillStyle = mutedCol;
        ctx.font = "500 11px IBM Plex Mono, monospace";
        ctx.fillText(`λ=${p.lamStr}`, lx + 6, ly - 6);
      }
    }

    // Draw Av (green) and draggable test vector v (cobalt)
    drawArrow2D(ctx, cx, cy, toX(avx), toY(avy), posCol, "Av", 2.2);
    drawArrow2D(ctx, cx, cy, toX(vx), toY(vy), accentCol, "v", 2.4);

    // Drag handle dot on tip of v
    ctx.fillStyle = accentCol;
    ctx.beginPath();
    ctx.arc(toX(vx), toY(vy), 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Update live numeric readout without re-rendering full DOM
    const readout = document.getElementById("eigen-geo-readout");
    if (readout) {
      const lenAv = Math.hypot(avx, avy);
      const dot = vx * avx + vy * avy;
      const cosA = lenAv > 1e-9 ? Math.max(-1, Math.min(1, dot / lenAv)) : 1;
      const angDeg = Math.acos(cosA) * 180 / Math.PI;
      const aligned = lenAv > 1e-9 && (angDeg < 3.5 || angDeg > 176.5);
      const ratio = aligned ? (angDeg > 90 ? -lenAv : lenAv) : null;
      const vals = readout.querySelectorAll(".vec-metric-val");
      if (vals.length >= 3) {
        vals[0].textContent = `(${vx.toFixed(2)}, ${vy.toFixed(2)})ᵀ`;
        vals[1].textContent = `(${avx.toFixed(2)}, ${avy.toFixed(2)})ᵀ`;
        vals[2].textContent = aligned ? `${angDeg.toFixed(1)}° · Aligned (λ ≈ ${ratio.toFixed(2)})` : `${angDeg.toFixed(1)}°`;
      }
    }
  }

  // =========================================================================
  // MODE 5: MATRIX ALGEBRA & 4-VIEWS INSPECTOR (§1.3, §2.4, §2.7)
  // =========================================================================
  function renderOperationsMode() {
    const A = parseGrid(state.opA);
    const B = parseGrid(state.opB);
    const AB = E.mul(A, B);
    const BA = E.mul(B, A);
    const sumAB = E.add(A, B);
    const diffAB = E.sub(A, B);
    const AT = E.transpose(A);
    const ATA = E.mul(AT, A);
    const AAT = E.mul(A, AT);

    const optList = [1, 2, 3, 4, 5].map(k => ({ value: k, label: String(k) }));
    const mkSel = (attr, cur) => renderDimPicker(`op:${attr}`, cur, optList, `Dimension ${attr}`);

    const [hi, hj] = [
      Math.min(state.opHover[0], AB ? AB.length - 1 : 0),
      Math.min(state.opHover[1], AB ? AB[0].length - 1 : 0),
    ];

    let dotBreakdown = "";
    if (AB) {
      const terms = [];
      for (let k = 0; k < A[0].length; k++) {
        terms.push(`(${fmt(A[hi][k])})(${fmt(B[k][hj])})`);
      }
      dotBreakdown = `(AB)_{${hi + 1},${hj + 1}} = (Row ${hi + 1} of A) · (Col ${hj + 1} of B) = ${terms.join(" + ")} = ${fmt(AB[hi][hj])}`;
    }

    let tabBody = "";
    if (state.opTab === "AB") {
      tabBody = AB ? `
        <div class="info-banner" style="margin-bottom:14px;">
          <strong>Interactive four-views inspector:</strong> Click any entry of AB below to highlight Row i of A and Column j of B and inspect its exact dot-product arithmetic.
        </div>
        <div class="eq-flow" style="margin-bottom:14px;">
          ${renderMatrix(A, { label: "A", highlightRow: hi })}
          <span class="op-symbol">·</span>
          ${renderMatrix(B, { label: "B", highlightCol: hj })}
          <span class="op-symbol">=</span>
          ${renderMatrix(AB, { label: "AB", clickableId: "op-ab", selectedCell: [hi, hj] })}
        </div>
        <div class="mono-block">${formatMathHtml(dotBreakdown)}</div>
      ` : `<div class="info-banner">Inner dimensions do not match for AB.</div>`;
    } else if (state.opTab === "BA") {
      tabBody = BA ? `
        <div class="eq-flow" style="margin-bottom:14px;">
          ${renderMatrix(BA, { label: "BA" })}
          ${AB && E.matEq(AB, BA) ? `<span class="status-pill pos">AB = BA (commute)</span>` : `<span class="status-pill neg">AB ≠ BA (non-commutative)</span>`}
        </div>
        ${AB && BA && AB.length === BA.length && AB[0].length === BA[0].length ? `<div class="eq-flow">${renderMatrix(E.sub(AB, BA), { label: "[A,B] = AB - BA" })}</div>` : ""}
      ` : `<div class="info-banner">BA is undefined because B is ${B.length}×${B[0].length} and A is ${A.length}×${A[0].length} (inner dimensions ${B[0].length} ≠ ${A.length}).</div>`;
    } else if (state.opTab === "sym") {
      tabBody = `
        <div class="info-banner" style="margin-bottom:14px;">
          <strong>Guaranteed symmetry (§2.7):</strong> For any m × n matrix A, both AᵀA (n × n) and AAᵀ (m × m) are always symmetric with non-negative diagonal entries.
        </div>
        <div class="eq-flow">
          ${renderMatrix(AT, { label: "Aᵀ" })}
          ${renderMatrix(ATA, { label: "AᵀA" })}
          ${renderMatrix(AAT, { label: "AAᵀ" })}
        </div>
      `;
    } else if (state.opTab === "sum") {
      tabBody = sumAB ? `
        <div class="eq-flow">
          ${renderMatrix(sumAB, { label: "A + B" })}
          ${renderMatrix(diffAB, { label: "A - B" })}
        </div>
      ` : `<div class="info-banner">A + B and A - B require identical dimensions (currently A is ${A.length}×${A[0].length} and B is ${B.length}×${B[0].length}).</div>`;
    } else if (state.opTab === "pow") {
      const Ap = E.pow(A, state.opPowExp);
      tabBody = Ap ? `
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:14px;">
          <span class="stat-label">Power k:</span>
          <div class="segmented">${[2, 3, 4].map(e => `<button class="seg-btn ${state.opPowExp === e ? "active" : ""}" data-op-pow="${e}">A<sup>${e}</sup></button>`).join("")}</div>
        </div>
        <div class="eq-flow">${renderMatrix(Ap, { label: `A^${state.opPowExp}` })}</div>
      ` : `<div class="info-banner">Matrix powers A<sup>k</sup> require a square matrix A (set m = k).</div>`;
    }

    return `
      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Dual matrix workspace</h2>
            <p class="card-caption">A is m × k and B is k × p so AB is always conformable</p>
          </div>
          <div class="matrix-editor-bar">
            <span class="stat-label">m</span>${mkSel("m", state.opM)}
            <span class="stat-label">k</span>${mkSel("k", state.opK)}
            <span class="stat-label">p</span>${mkSel("p", state.opP)}
            <button class="btn" data-action="op-square">Make 2×2 square</button>
          </div>
        </div>
        <div class="eq-flow">
          ${renderEditableMatrix(state.opA, "opA", "A")}
          ${renderEditableMatrix(state.opB, "opB", "B")}
        </div>
      </section>

      <section class="card">
        <div style="margin-bottom: 14px;">
          ${renderMethodPills([D.getDocById("mat-mul-views"), D.getDocById("mat-transpose-sym")], "Method guides:")}
        </div>
        <div class="tabs">
          <button class="tab-btn ${state.opTab === "AB" ? "active" : ""}" data-op-tab="AB">Product AB</button>
          <button class="tab-btn ${state.opTab === "BA" ? "active" : ""}" data-op-tab="BA">Reverse BA &amp; commutator</button>
          <button class="tab-btn ${state.opTab === "sym" ? "active" : ""}" data-op-tab="sym">Aᵀ, AᵀA &amp; AAᵀ</button>
          <button class="tab-btn ${state.opTab === "sum" ? "active" : ""}" data-op-tab="sum">A + B &amp; A - B</button>
          <button class="tab-btn ${state.opTab === "pow" ? "active" : ""}" data-op-tab="pow">Powers A<sup>k</sup></button>
        </div>
        <div class="tab-panel">${tabBody}</div>
      </section>
    `;
  }

  // =========================================================================
  // MODE 6: VECTORS & GEOMETRY + INTERACTIVE 2D/3D DRAFTING CANVASES (§1.1, §1.2, §3.3)
  // =========================================================================
  function renderVectorsMode() {
    const u = state.vecU.map(v => Frac.parse(v));
    const v = state.vecV.map(v => Frac.parse(v));
    const c1 = Frac.parse(state.vecC1);
    const c2 = Frac.parse(state.vecC2);
    const va = E.analyzeVectors(u, v, c1, c2);

    const tri = E.triangleArea(
      state.triP[0].map(Frac.parse),
      state.triP[1].map(Frac.parse),
      state.triP[2].map(Frac.parse)
    );
    const box = E.boxVolume(
      state.boxO.map(Frac.parse),
      state.boxE[0].map(Frac.parse),
      state.boxE[1].map(Frac.parse),
      state.boxE[2].map(Frac.parse)
    );

    const lhsCS = Math.abs(va.dotUV.toFloat());
    const rhsCS = va.lenU * va.lenV;
    const cosTheta = rhsCS > 1e-12 ? (va.dotUV.toFloat() / rhsCS) : null;

    let paraArea3D = null;
    if (state.vecDim === 3) {
      const ux = u[0].toFloat(), uy = u[1].toFloat(), uz = (u[2] || Frac.ZERO).toFloat();
      const vx = v[0].toFloat(), vy = v[1].toFloat(), vz = (v[2] || Frac.ZERO).toFloat();
      const cx = uy * vz - uz * vy;
      const cy = uz * vx - ux * vz;
      const cz = ux * vy - uy * vx;
      paraArea3D = Math.hypot(cx, cy, cz);
    } else if (state.vecDim >= 4) {
      const dotF = va.dotUV.toFloat();
      paraArea3D = Math.sqrt(Math.max(0, va.normSqU.toFloat() * va.normSqV.toFloat() - dotF * dotF));
    }

    const boxEdges = box.edges;

    return `
      <div class="grid-asymmetric" style="align-items:stretch;">
        <section class="card" style="display:flex;flex-direction:column;">
          <div class="card-header">
            <div>
              <h2 class="card-title">Vector combination and inner product</h2>
              <p class="card-caption">Exact dot product, lengths, angle and parallelogram span</p>
            </div>
            <div class="segmented">
              <button class="seg-btn ${state.vecDim === 2 ? "active" : ""}" data-vec-dim="2">2D</button>
              <button class="seg-btn ${state.vecDim === 3 ? "active" : ""}" data-vec-dim="3">3D</button>
              <button class="seg-btn ${state.vecDim === 4 ? "active" : ""}" data-vec-dim="4">4D</button>
            </div>
          </div>

          <div class="eq-flow" style="margin-bottom:16px;">
            <input type="text" class="mat-cell-input" style="width:48px;" data-scalar="vecC1" value="${escapeHtml(state.vecC1)}" aria-label="Scalar c1">
            ${renderEditableVector(state.vecU, "vecU", "u")}
            <span class="op-symbol">+</span>
            <input type="text" class="mat-cell-input" style="width:48px;" data-scalar="vecC2" value="${escapeHtml(state.vecC2)}" aria-label="Scalar c2">
            ${renderEditableVector(state.vecV, "vecV", "v")}
            <span class="op-symbol">=</span>
            ${renderVector(va.comb, "w")}
          </div>

          <div class="stat-row" style="margin-bottom:16px;">
            <div class="stat-card">
              <span class="stat-label">Dot product u · v</span>
              <span class="stat-value ${va.orthogonal ? "pos" : "accent"}">${escapeHtml(fmt(va.dotUV))}</span>
              <span class="stat-note">${va.orthogonal ? "Orthogonal (90°)" : "Not perpendicular"}</span>
            </div>
            <div class="stat-card">
              <span class="stat-label">Lengths</span>
              <span class="stat-value" style="font-size:16px;">√${fmt(va.normSqU)}, √${fmt(va.normSqV)}</span>
              <span class="stat-note">${va.lenU.toFixed(3)} and ${va.lenV.toFixed(3)}</span>
            </div>
            <div class="stat-card">
              <span class="stat-label">Angle θ</span>
              <span class="stat-value" style="font-size:20px;">${va.angleDeg !== null ? va.angleDeg.toFixed(1) + "°" : "—"}</span>
              <span class="stat-note">${va.collinear ? "Collinear (same line)" : "Independent"}</span>
            </div>
          </div>

          <div class="vec-metric-list" style="margin-top:auto;">
            <div class="vec-metric-row">
              <span class="vec-metric-key">Cauchy-Schwarz</span>
              <span class="vec-metric-val">|u · v| = ${escapeHtml(fmt(va.dotUV.abs()))} ≤ ‖u‖·‖v‖ = ${rhsCS.toFixed(3)}</span>
            </div>
            <div class="vec-metric-row">
              <span class="vec-metric-key">Cosine of angle</span>
              <span class="vec-metric-val">cos θ = ${cosTheta !== null ? cosTheta.toFixed(4) : "undefined"}</span>
            </div>
            <div class="vec-metric-row">
              <span class="vec-metric-key">Linear combination</span>
              <span class="vec-metric-val">w = (${va.comb.map(fmt).join(", ")})</span>
            </div>
          </div>

          <div style="margin-top: 12px;">
            ${renderMethodPills([D.getDocById("vec-combinations"), D.getDocById("vec-dot-angle"), D.getDocById("det-cramer-geo")], "Method guides:")}
          </div>
        </section>

        <section class="card" style="display:flex;flex-direction:column;">
          <div class="card-header">
            <div>
              <h2 class="card-title">${state.vecDim === 3 ? "Interactive 3D vector space" : (state.vecDim >= 4 ? `3D projection of ℝ<sup>${state.vecDim}</sup> (x<sub>1</sub>, x<sub>2</sub>, x<sub>3</sub>)` : "Coordinate drafting view")}</h2>
              <p class="card-caption">${state.vecDim === 2 ? `Parallelogram area = |det| = ${fmt(va.paraArea2D)}` : (state.vecDim === 3 ? `3D parallelogram area ‖u × v‖ = ${paraArea3D.toFixed(3)}` : `ℝ${state.vecDim === 4 ? "⁴" : ""} parallelogram area = ${paraArea3D.toFixed(3)} · projecting first 3 coords`)}</p>
            </div>
            ${state.vecDim >= 3 ? `<button type="button" class="btn" data-action="vec-cam-reset">Reset view</button>` : ""}
          </div>
          <div class="canvas-shell ${state.vecDim >= 3 ? "is-3d" : ""}" data-orbit="vec" style="height:348px;">
            <canvas id="vec-canvas"></canvas>
            ${state.vecDim >= 3 ? `<span class="canvas-orbit-hint">Drag to orbit 3D</span>` : ""}
          </div>
          <div class="canvas-legend">
            <span><span class="legend-swatch" style="background:var(--accent);"></span>u</span>
            <span><span class="legend-swatch" style="background:var(--text-primary);"></span>v</span>
            <span><span class="legend-swatch" style="background:var(--pos);"></span>c<sub>1</sub>u + c<sub>2</sub>v</span>
          </div>
        </section>
      </div>

      <div class="grid-2">
        <section class="card" style="display:flex;flex-direction:column;">
          <div class="card-header">
            <div>
              <h2 class="card-title">2D triangle area (3 vertices)</h2>
              <p class="card-caption">HW3 §5.3(3a) · Shift-to-origin and 3×3 determinant formula</p>
            </div>
            <span class="status-pill ${tri.collinear ? "neutral" : "pos"}">Area = ${escapeHtml(fmt(tri.area))}</span>
          </div>
          <div class="eq-flow" style="margin-bottom:12px;">
            ${[0, 1, 2].map(i => `
              <div class="vec-input-row">
                <span class="mat-label">P<sub>${i + 1}</sub></span>
                <input type="text" class="mat-cell-input" style="width:48px;" data-tri="${i}:0" value="${escapeHtml(state.triP[i][0])}" aria-label="P${i + 1} x">
                <input type="text" class="mat-cell-input" style="width:48px;" data-tri="${i}:1" value="${escapeHtml(state.triP[i][1])}" aria-label="P${i + 1} y">
              </div>
            `).join("")}
          </div>
          <div class="canvas-shell canvas-shell-sm" style="margin-bottom:12px;">
            <canvas id="tri-canvas"></canvas>
          </div>
          <div class="vec-metric-list" style="margin-top:auto;">
            <div class="vec-metric-row">
              <span class="vec-metric-key">Shifted edges from P<sub>1</sub></span>
              <span class="vec-metric-val">e<sub>1</sub> = (${fmt(tri.edge1[0])}, ${fmt(tri.edge1[1])}),  e<sub>2</sub> = (${fmt(tri.edge2[0])}, ${fmt(tri.edge2[1])})</span>
            </div>
            <div class="vec-metric-row">
              <span class="vec-metric-key">Determinant formula</span>
              <span class="vec-metric-val">det = ${fmt(tri.det3)} → Area = |${fmt(tri.det3)}| / 2 = ${fmt(tri.area)}${tri.collinear ? " (collinear)" : ""}</span>
            </div>
          </div>
        </section>

        <section class="card" style="display:flex;flex-direction:column;">
          <div class="card-header">
            <div>
              <h2 class="card-title">3D box volume (parallelepiped)</h2>
              <p class="card-caption">HW3 §5.3(3c) · Shifted-origin parallelepiped</p>
            </div>
            <div style="display:flex;align-items:center;gap:8px;">
              <span class="status-pill ${box.coplanar ? "neutral" : "pos"}">Volume = ${escapeHtml(fmt(box.volume))}</span>
              <button type="button" class="btn" data-action="box-cam-reset">Reset</button>
            </div>
          </div>
          <div class="vec-input-grid">
            <div class="vec-input-row">
              <span class="mat-label" style="min-width:52px;">Base O</span>
              ${[0, 1, 2].map(j => `<input type="text" class="mat-cell-input" style="width:48px;" data-boxo="${j}" value="${escapeHtml(state.boxO[j])}" aria-label="Base O coord ${j + 1}">`).join("")}
            </div>
            ${[0, 1, 2].map(i => `
              <div class="vec-input-row">
                <span class="mat-label" style="min-width:52px;">End ${i + 1}</span>
                ${[0, 1, 2].map(j => `<input type="text" class="mat-cell-input" style="width:48px;" data-boxe="${i}:${j}" value="${escapeHtml(state.boxE[i][j])}" aria-label="End ${i + 1} coord ${j + 1}">`).join("")}
              </div>
            `).join("")}
          </div>
          <div class="canvas-shell canvas-shell-sm is-3d" data-orbit="box" style="margin-bottom:12px;">
            <canvas id="box-canvas"></canvas>
            <span class="canvas-orbit-hint">Drag to orbit 3D box</span>
          </div>
          <div class="vec-metric-list" style="margin-top:auto;">
            <div class="vec-metric-row">
              <span class="vec-metric-key">Edge vectors from O</span>
              <span class="vec-metric-val">e<sub>1</sub> = (${boxEdges[0].map(fmt).join(", ")}), e<sub>2</sub> = (${boxEdges[1].map(fmt).join(", ")}), e<sub>3</sub> = (${boxEdges[2].map(fmt).join(", ")})</span>
            </div>
            <div class="vec-metric-row">
              <span class="vec-metric-key">3×3 Determinant</span>
              <span class="vec-metric-val">det([e<sub>1</sub>, e<sub>2</sub>, e<sub>3</sub>]) = ${fmt(box.det)} → Volume = |${fmt(box.det)}| = ${fmt(box.volume)}${box.coplanar ? " (coplanar)" : ""}</span>
            </div>
          </div>
        </section>
      </div>
    `;
  }

  // Shared right-handed 3D projection helper (z-up, gentle architectural perspective)
  function make3DProjector(w, h, cam, radius, center = [0, 0, 0]) {
    const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw);
    const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
    const safeR = Math.max(1.5, radius);
    const fov = safeR * 4.8;
    const baseScale = Math.min(w, h) * 0.42 / safeR;
    const ox = w / 2, oy = h / 2;
    return function project(pt) {
      const x = pt[0] - center[0];
      const y = pt[1] - center[1];
      const z = pt[2] - center[2];
      // Right-handed z-up: +x front-left, +y front-right, +z straight up at default yaw ~ 0.6
      const x1 = -x * sy + y * cy;
      const y1 = x * cy + y * sy;
      const sx = x1;
      const sy3 = z * cp - y1 * sp;
      const depth = y1 * cp + z * sp;
      const persp = fov / Math.max(fov * 0.35, fov - depth);
      return {
        x: ox + sx * baseScale * persp,
        y: oy - sy3 * baseScale * persp,
        depth,
        persp,
      };
    };
  }

  function drawArrow2D(ctx, x0, y0, x1, y1, color, label, lineWidth = 2) {
    if (Math.hypot(x1 - x0, y1 - y0) < 2) return;
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();

    const ang = Math.atan2(y1 - y0, x1 - x0);
    const len = 9;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x1 - len * Math.cos(ang - 0.35), y1 - len * Math.sin(ang - 0.35));
    ctx.lineTo(x1 - len * Math.cos(ang + 0.35), y1 - len * Math.sin(ang + 0.35));
    ctx.closePath();
    ctx.fill();

    if (label) {
      ctx.font = "500 12px IBM Plex Mono, monospace";
      ctx.fillText(label, x1 + 7, y1 - 6);
    }
  }

  // Draw crisp 2D / real 3D vector canvas
  function drawVectorCanvas() {
    const canvas = document.getElementById("vec-canvas");
    if (!canvas) return;
    const rect = canvas.parentElement.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.max(200, Math.floor(rect.width * dpr));
    canvas.height = Math.max(200, Math.floor(rect.height * dpr));
    const ctx = canvas.getContext("2d");
    ctx.scale(dpr, dpr);

    const w = rect.width, h = rect.height;
    const cs = getComputedStyle(document.documentElement);
    const gridCol = cs.getPropertyValue("--canvas-grid").trim();
    const axisCol = cs.getPropertyValue("--canvas-axis").trim();
    const accentCol = cs.getPropertyValue("--accent").trim();
    const accentSoft = cs.getPropertyValue("--accent-soft").trim();
    const textCol = cs.getPropertyValue("--text-primary").trim();
    const posCol = cs.getPropertyValue("--pos").trim();
    const mutedCol = cs.getPropertyValue("--text-muted").trim();

    const ux = Frac.parse(state.vecU[0]).toFloat();
    const uy = Frac.parse(state.vecU[1] || "0").toFloat();
    const uz = state.vecDim >= 3 ? Frac.parse(state.vecU[2] || "0").toFloat() : 0;
    const vx = Frac.parse(state.vecV[0]).toFloat();
    const vy = Frac.parse(state.vecV[1] || "0").toFloat();
    const vz = state.vecDim >= 3 ? Frac.parse(state.vecV[2] || "0").toFloat() : 0;
    const c1 = Frac.parse(state.vecC1).toFloat();
    const c2 = Frac.parse(state.vecC2).toFloat();
    const wx = c1 * ux + c2 * vx;
    const wy = c1 * uy + c2 * vy;
    const wz = c1 * uz + c2 * vz;

    ctx.clearRect(0, 0, w, h);

    if (state.vecDim === 2) {
      const maxCoord = Math.max(5, Math.abs(ux), Math.abs(uy), Math.abs(vx), Math.abs(vy), Math.abs(wx), Math.abs(wy), Math.abs(ux + vx), Math.abs(uy + vy)) * 1.25;
      const scale = Math.min(w, h) / (2 * maxCoord);
      const cx = w / 2, cy = h / 2;
      const toX = x => cx + x * scale;
      const toY = y => cy - y * scale;

      const step = maxCoord > 12 ? 2 : 1;
      ctx.strokeStyle = gridCol;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = -Math.ceil(maxCoord); x <= Math.ceil(maxCoord); x += step) {
        const px = Math.round(toX(x)) + 0.5;
        ctx.moveTo(px, 0); ctx.lineTo(px, h);
      }
      for (let y = -Math.ceil(maxCoord); y <= Math.ceil(maxCoord); y += step) {
        const py = Math.round(toY(y)) + 0.5;
        ctx.moveTo(0, py); ctx.lineTo(w, py);
      }
      ctx.stroke();

      ctx.strokeStyle = axisCol;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(0, cy); ctx.lineTo(w, cy);
      ctx.moveTo(cx, 0); ctx.lineTo(cx, h);
      ctx.stroke();

      ctx.fillStyle = accentSoft;
      ctx.beginPath();
      ctx.moveTo(toX(0), toY(0));
      ctx.lineTo(toX(ux), toY(uy));
      ctx.lineTo(toX(ux + vx), toY(uy + vy));
      ctx.lineTo(toX(vx), toY(vy));
      ctx.closePath();
      ctx.fill();

      drawArrow2D(ctx, cx, cy, toX(ux), toY(uy), accentCol, "u");
      drawArrow2D(ctx, cx, cy, toX(vx), toY(vy), textCol, "v");
      drawArrow2D(ctx, cx, cy, toX(wx), toY(wy), posCol, "w");

      ctx.fillStyle = mutedCol;
      ctx.font = "400 11px IBM Plex Mono, monospace";
      ctx.fillText("x", w - 14, cy - 6);
      ctx.fillText("y", cx + 6, 14);
      return;
    }

    // True 3D Interactive Vector Space (z-up, floor grid, drop-lines, 3D parallelogram span)
    const pts = [
      [0, 0, 0],
      [ux, uy, uz],
      [vx, vy, vz],
      [wx, wy, wz],
      [ux + vx, uy + vy, uz + vz],
    ];
    let minX = 0, maxX = 0, minY = 0, maxY = 0, minZ = 0, maxZ = 0;
    for (const p of pts) {
      minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]);
      minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]);
      minZ = Math.min(minZ, p[2]); maxZ = Math.max(maxZ, p[2]);
    }
    const center = [(minX + maxX) * 0.42, (minY + maxY) * 0.42, (minZ + maxZ) * 0.42];
    let maxR = 2.5;
    for (const p of pts) {
      maxR = Math.max(maxR, Math.hypot(p[0] - center[0], p[1] - center[1], p[2] - center[2]));
    }
    const axisMax = Math.max(3, Math.ceil(Math.max(Math.abs(minX), Math.abs(maxX), Math.abs(minY), Math.abs(maxY), Math.abs(minZ), Math.abs(maxZ)) * 1.15));
    const proj = make3DProjector(w, h, state.vecCam, maxR * 1.18, center);

    // Subtle xy floor grid (z = 0)
    const gridN = Math.min(8, Math.max(4, Math.ceil(axisMax)));
    const gridStep = axisMax > 8 ? Math.ceil(axisMax / 5) : 1;
    ctx.strokeStyle = gridCol;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let k = -gridN; k <= gridN; k += gridStep) {
      const a = proj([k, -gridN, 0]), b = proj([k, gridN, 0]);
      ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
      const c = proj([-gridN, k, 0]), d = proj([gridN, k, 0]);
      ctx.moveTo(c.x, c.y); ctx.lineTo(d.x, d.y);
    }
    ctx.stroke();

    // 3D Coordinate Axes (x, y, z)
    const oP = proj([0, 0, 0]);
    const axes = [
      { neg: [-axisMax * 0.45, 0, 0], pos: [axisMax, 0, 0], label: "x" },
      { neg: [0, -axisMax * 0.45, 0], pos: [0, axisMax, 0], label: "y" },
      { neg: [0, 0, -axisMax * 0.35], pos: [0, 0, axisMax], label: "z" },
    ];
    ctx.font = "500 11px IBM Plex Mono, monospace";
    for (const ax of axes) {
      const a0 = proj(ax.neg), a1 = proj(ax.pos);
      ctx.strokeStyle = axisCol;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(a0.x, a0.y);
      ctx.lineTo(a1.x, a1.y);
      ctx.stroke();
      ctx.fillStyle = mutedCol;
      ctx.fillText(ax.label, a1.x + 6, a1.y + 4);
    }

    // Translucent 3D Parallelogram span of u and v
    const p0 = proj([0, 0, 0]);
    const pU = proj([ux, uy, uz]);
    const pV = proj([vx, vy, vz]);
    const pUV = proj([ux + vx, uy + vy, uz + vz]);
    ctx.fillStyle = accentSoft;
    ctx.strokeStyle = accentCol;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(pU.x, pU.y);
    ctx.lineTo(pUV.x, pUV.y);
    ctx.lineTo(pV.x, pV.y);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.globalAlpha = 0.25;
    ctx.stroke();
    ctx.restore();

    // Depth-sorted 3D vectors with dashed vertical drop-lines to the z=0 floor plane
    const vecs = [
      { pt: [ux, uy, uz], color: accentCol, label: "u" },
      { pt: [vx, vy, vz], color: textCol, label: "v" },
      { pt: [wx, wy, wz], color: posCol, label: "w" },
    ].map(item => ({ ...item, tip: proj(item.pt), floor: proj([item.pt[0], item.pt[1], 0]) }));
    vecs.sort((a, b) => a.tip.depth - b.tip.depth);

    for (const item of vecs) {
      if (Math.abs(item.pt[2]) > 1e-6) {
        ctx.save();
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = axisCol;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(item.tip.x, item.tip.y);
        ctx.lineTo(item.floor.x, item.floor.y);
        ctx.lineTo(oP.x, oP.y);
        ctx.stroke();
        ctx.restore();
        ctx.fillStyle = mutedCol;
        ctx.beginPath();
        ctx.arc(item.floor.x, item.floor.y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      drawArrow2D(ctx, oP.x, oP.y, item.tip.x, item.tip.y, item.color, item.label, 2);
    }
  }

  // Draw crisp 2D triangle drafting canvas
  function drawTriangleCanvas() {
    const canvas = document.getElementById("tri-canvas");
    if (!canvas) return;
    const rect = canvas.parentElement.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.max(200, Math.floor(rect.width * dpr));
    canvas.height = Math.max(160, Math.floor(rect.height * dpr));
    const ctx = canvas.getContext("2d");
    ctx.scale(dpr, dpr);

    const w = rect.width, h = rect.height;
    const cs = getComputedStyle(document.documentElement);
    const gridCol = cs.getPropertyValue("--canvas-grid").trim();
    const axisCol = cs.getPropertyValue("--canvas-axis").trim();
    const accentCol = cs.getPropertyValue("--accent").trim();
    const accentSoft = cs.getPropertyValue("--accent-soft").trim();
    const textCol = cs.getPropertyValue("--text-primary").trim();
    const mutedCol = cs.getPropertyValue("--text-muted").trim();

    const pts = state.triP.map(p => [Frac.parse(p[0]).toFloat(), Frac.parse(p[1]).toFloat()]);
    let minX = 0, maxX = 0, minY = 0, maxY = 0;
    for (const [x, y] of pts) {
      minX = Math.min(minX, x); maxX = Math.max(maxX, x);
      minY = Math.min(minY, y); maxY = Math.max(maxY, y);
    }
    const padX = Math.max(1.5, (maxX - minX) * 0.35);
    const padY = Math.max(1.5, (maxY - minY) * 0.35);
    minX -= padX; maxX += padX; minY -= padY; maxY += padY;
    const spanX = Math.max(4, maxX - minX);
    const spanY = Math.max(4, maxY - minY);
    const scale = Math.min((w - 32) / spanX, (h - 24) / spanY);
    const midX = (minX + maxX) / 2, midY = (minY + maxY) / 2;
    const toX = x => w / 2 + (x - midX) * scale;
    const toY = y => h / 2 - (y - midY) * scale;

    ctx.clearRect(0, 0, w, h);

    // Subtle drafting grid
    const step = Math.max(spanX, spanY) > 12 ? 2 : 1;
    ctx.strokeStyle = gridCol;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = Math.floor(minX - 4); x <= Math.ceil(maxX + 4); x += step) {
      const px = Math.round(toX(x)) + 0.5;
      ctx.moveTo(px, 0); ctx.lineTo(px, h);
    }
    for (let y = Math.floor(minY - 4); y <= Math.ceil(maxY + 4); y += step) {
      const py = Math.round(toY(y)) + 0.5;
      ctx.moveTo(0, py); ctx.lineTo(w, py);
    }
    ctx.stroke();

    // Axes
    ctx.strokeStyle = axisCol;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(0, toY(0)); ctx.lineTo(w, toY(0));
    ctx.moveTo(toX(0), 0); ctx.lineTo(toX(0), h);
    ctx.stroke();

    // Shaded triangle
    ctx.fillStyle = accentSoft;
    ctx.beginPath();
    ctx.moveTo(toX(pts[0][0]), toY(pts[0][1]));
    ctx.lineTo(toX(pts[1][0]), toY(pts[1][1]));
    ctx.lineTo(toX(pts[2][0]), toY(pts[2][1]));
    ctx.closePath();
    ctx.fill();

    // Third closing edge (P2 -> P3)
    ctx.strokeStyle = axisCol;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(toX(pts[1][0]), toY(pts[1][1]));
    ctx.lineTo(toX(pts[2][0]), toY(pts[2][1]));
    ctx.stroke();

    // Edge arrows e1 = P2 - P1 and e2 = P3 - P1
    drawArrow2D(ctx, toX(pts[0][0]), toY(pts[0][1]), toX(pts[1][0]), toY(pts[1][1]), accentCol, "", 2);
    drawArrow2D(ctx, toX(pts[0][0]), toY(pts[0][1]), toX(pts[2][0]), toY(pts[2][1]), textCol, "", 2);

    // Vertex dots & labels
    const labels = ["P₁", "P₂", "P₃"];
    ctx.font = "500 12px IBM Plex Mono, monospace";
    for (let i = 0; i < 3; i++) {
      const px = toX(pts[i][0]), py = toY(pts[i][1]);
      ctx.fillStyle = i === 0 ? accentCol : textCol;
      ctx.beginPath();
      ctx.arc(px, py, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = i === 0 ? accentCol : mutedCol;
      ctx.fillText(labels[i], px + 7, py - 6);
    }
  }

  // Draw real interactive 3D parallelepiped (3D box volume) canvas
  function drawBox3DCanvas() {
    const canvas = document.getElementById("box-canvas");
    if (!canvas) return;
    const rect = canvas.parentElement.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.max(200, Math.floor(rect.width * dpr));
    canvas.height = Math.max(160, Math.floor(rect.height * dpr));
    const ctx = canvas.getContext("2d");
    ctx.scale(dpr, dpr);

    const w = rect.width, h = rect.height;
    const cs = getComputedStyle(document.documentElement);
    const isDark = document.documentElement.getAttribute("data-theme") === "dark";
    const gridCol = cs.getPropertyValue("--canvas-grid").trim();
    const axisCol = cs.getPropertyValue("--canvas-axis").trim();
    const accentCol = cs.getPropertyValue("--accent").trim();
    const textCol = cs.getPropertyValue("--text-primary").trim();
    const posCol = cs.getPropertyValue("--pos").trim();
    const mutedCol = cs.getPropertyValue("--text-muted").trim();

    const O = state.boxO.map(v => Frac.parse(v).toFloat());
    const ends = state.boxE.map(row => row.map(v => Frac.parse(v).toFloat()));
    const e1 = [ends[0][0] - O[0], ends[0][1] - O[1], ends[0][2] - O[2]];
    const e2 = [ends[1][0] - O[0], ends[1][1] - O[1], ends[1][2] - O[2]];
    const e3 = [ends[2][0] - O[0], ends[2][1] - O[1], ends[2][2] - O[2]];

    const add3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
    // 8 vertices of the parallelepiped
    const v000 = O;
    const v100 = add3(O, e1);
    const v010 = add3(O, e2);
    const v001 = add3(O, e3);
    const v110 = add3(v100, e2);
    const v101 = add3(v100, e3);
    const v011 = add3(v010, e3);
    const v111 = add3(v110, e3);
    const verts = [v000, v100, v010, v001, v110, v101, v011, v111];

    // Center the camera on the box midpoint for balanced framing
    const center = [
      O[0] + (e1[0] + e2[0] + e3[0]) * 0.5,
      O[1] + (e1[1] + e2[1] + e3[1]) * 0.5,
      O[2] + (e1[2] + e2[2] + e3[2]) * 0.5,
    ];
    let radius = 2;
    for (const v of verts) {
      radius = Math.max(radius, Math.hypot(v[0] - center[0], v[1] - center[1], v[2] - center[2]));
    }

    const proj = make3DProjector(w, h, state.boxCam, radius * 1.05, center);
    const pVerts = verts.map(proj);

    ctx.clearRect(0, 0, w, h);

    // Subtle floor grid at base z = O[2]
    const gSpan = Math.max(3, Math.ceil(radius * 1.1));
    const gStep = gSpan > 6 ? Math.ceil(gSpan / 4) : 1;
    ctx.strokeStyle = gridCol;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let k = -gSpan; k <= gSpan; k += gStep) {
      const a = proj([center[0] + k, center[1] - gSpan, O[2]]);
      const b = proj([center[0] + k, center[1] + gSpan, O[2]]);
      ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
      const c = proj([center[0] - gSpan, center[1] + k, O[2]]);
      const d = proj([center[0] + gSpan, center[1] + k, O[2]]);
      ctx.moveTo(c.x, c.y); ctx.lineTo(d.x, d.y);
    }
    ctx.stroke();

    // Subtle reference axes originating at Base O
    const axLen = Math.max(2, radius * 0.9);
    const pO = pVerts[0];
    const refAxes = [
      { pt: [O[0] + axLen, O[1], O[2]], lbl: "x" },
      { pt: [O[0], O[1] + axLen, O[2]], lbl: "y" },
      { pt: [O[0], O[1], O[2] + axLen], lbl: "z" },
    ];
    ctx.save();
    ctx.setLineDash([2, 3]);
    ctx.strokeStyle = axisCol;
    ctx.lineWidth = 1;
    ctx.font = "400 10px IBM Plex Mono, monospace";
    for (const ax of refAxes) {
      const pEnd = proj(ax.pt);
      ctx.beginPath();
      ctx.moveTo(pO.x, pO.y);
      ctx.lineTo(pEnd.x, pEnd.y);
      ctx.stroke();
      ctx.fillStyle = mutedCol;
      ctx.fillText(ax.lbl, pEnd.x + 4, pEnd.y + 3);
    }
    ctx.restore();

    // 6 faces of the parallelepiped — painter's-algorithm depth sorted with subtle architectural shading
    const faces = [
      { idx: [0, 1, 4, 2], shade: 0.08 }, // e1-e2 base
      { idx: [3, 5, 7, 6], shade: 0.16 }, // e1-e2 top
      { idx: [0, 1, 5, 3], shade: 0.12 }, // e1-e3 side
      { idx: [2, 4, 7, 6], shade: 0.14 }, // opposite e1-e3
      { idx: [0, 2, 6, 3], shade: 0.10 }, // e2-e3 side
      { idx: [1, 4, 7, 5], shade: 0.18 }, // opposite e2-e3
    ].map(f => ({
      ...f,
      depth: f.idx.reduce((s, k) => s + pVerts[k].depth, 0) / 4,
    }));
    faces.sort((a, b) => a.depth - b.depth);

    const fillRgb = isDark ? "96, 165, 250" : "29, 78, 216";
    const edgeRgb = isDark ? "237, 237, 237" : "23, 23, 23";
    for (const f of faces) {
      ctx.beginPath();
      f.idx.forEach((vi, k) => {
        if (k === 0) ctx.moveTo(pVerts[vi].x, pVerts[vi].y);
        else ctx.lineTo(pVerts[vi].x, pVerts[vi].y);
      });
      ctx.closePath();
      ctx.fillStyle = `rgba(${fillRgb}, ${f.shade})`;
      ctx.fill();
      ctx.strokeStyle = `rgba(${edgeRgb}, ${isDark ? 0.24 : 0.20})`;
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Primary 3 edge vectors e1, e2, e3 from Base O (depth sorted)
    const primaryEdges = [
      { to: pVerts[1], color: accentCol, label: "e₁" },
      { to: pVerts[2], color: textCol, label: "e₂" },
      { to: pVerts[3], color: posCol, label: "e₃" },
    ];
    primaryEdges.sort((a, b) => a.to.depth - b.to.depth);
    for (const pe of primaryEdges) {
      drawArrow2D(ctx, pO.x, pO.y, pe.to.x, pe.to.y, pe.color, pe.label, 2);
    }

    // Origin dot O
    ctx.fillStyle = textCol;
    ctx.beginPath();
    ctx.arc(pO.x, pO.y, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = mutedCol;
    ctx.font = "500 11px IBM Plex Mono, monospace";
    ctx.fillText("O", pO.x - 13, pO.y + 12);
  }

  function drawAllVectorCanvases() {
    drawVectorCanvas();
    drawTriangleCanvas();
    drawBox3DCanvas();
  }

  // =========================================================================
  // MODE 7: NO-CALCULATOR PRACTICE DRILLS + EXAM LAUNCH
  // =========================================================================
  const DIFF_NOTES = {
    easy: "Easy · det = ±1 pure integer inverses and zero-rich 3×3 matrices",
    normal: "Normal · course exam level (integers, 3×3 & 3-zero 4×4 dets, integer 3×3 inverses)",
    hard: "Hard · exact fractions like 1/3 and 2/5 in inverses, 2-non-zero 4×4 dets",
    extreme: "Extreme · 4×4 inverses & dense 4×4 dets, 4×5/5×4 fractional RREF & bases, 3×3 fractional λ, 4D vectors & cubic proofs",
  };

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
    // Render simple numeric fractions like 3/2 as crisp KaTeX fractions (never capture subscript digits like b_1/2)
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
    return escapeHtml(chunk);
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

  function ensureDrill(forceNew = false) {
    if (!state.drill || forceNew) {
      state.drill = E.generateDrill(state.drillKind, state.drillDiff);
      state.drillChecked = false;
      state.drillReveal = false;
      state.drillValidationError = null;
      if (state.drill.answerType === "b_equation") {
        state.drillInputs = [[""]];
      } else if (state.drill.expectedPair) {
        state.drillInputs = [["", ""]];
      } else if (state.drill.expectedMatrices) {
        state.drillInputs = state.drill.expectedMatrices.map(sp =>
          Array.from({ length: sp.data.length }, () => Array(sp.data[0].length).fill(""))
        );
      } else if (state.drill.expectedVec) {
        state.drillInputs = [Array(state.drill.expectedVec.length).fill("")];
      } else if (state.drill.expected) {
        const m = state.drill.expected.length, n = state.drill.expected[0].length;
        state.drillInputs = Array.from({ length: m }, () => Array(n).fill(""));
      } else {
        state.drillInputs = [[""]];
      }
    }
  }

  const DRILL_TOPICS = [
    { id: "inv2", label: "2×2 inv", fullName: "2×2 matrix inverse", section: "§2.5", category: "Inverses", keywords: "inverse 2x2 a^-1 ad-bc swap negate invertible" },
    { id: "inv3", label: "3×3 inv", fullName: "3×3 & 4×4 matrix inverse", section: "§2.5", category: "Inverses", keywords: "inverse 3x3 4x4 a^-1 gauss jordan cofactor invertible" },
    { id: "inv_eq", label: "AX = A+kX", fullName: "Matrix equations & poly inverses", section: "§2.5", category: "Inverses", keywords: "matrix equation ax=a+kx ax=b q^-1b factor polynomial inverse nilpotent proof" },
    { id: "det3", label: "Det", fullName: "Determinants (3×3 & 4×4)", section: "§3.2", category: "Determinants", keywords: "determinant det 3x3 4x4 cofactor expansion pivot sarrus cramer scalar" },
    { id: "cof3", label: "Cofactor C", fullName: "Cofactor matrix C & ACᵀ", section: "§3.2", category: "Determinants", keywords: "cofactor matrix minor checkerboard act adjugate adjoint det(a)i" },
    { id: "lu3", label: "A = LU", fullName: "Elimination & LU factorization", section: "§2.6", category: "Elimination & LU", keywords: "lu elimination upper triangular lower factorize gaussian multipliers" },
    { id: "palu3", label: "PA = LU", fullName: "PA = LU with row swaps", section: "§2.7", category: "Elimination & LU", keywords: "palu permutation row swap exchange zero pivot elimination lu" },
    { id: "ldl3", label: "S = LDLᵀ", fullName: "Symmetric S = LDLᵀ", section: "§2.7", category: "Elimination & LU", keywords: "ldl ldlt symmetric diagonal pivot matrix transpose factorization" },
    { id: "null2x3", label: "Nullspace", fullName: "Nullspace special solution s", section: "§4.2", category: "Subspaces, Ax = b & Basis", keywords: "nullspace null space n(a) special solution free variable rref homogeneous as=0" },
    { id: "subspace_check", label: "Subspace?", fullName: "Subspace test (Yes / No)", section: "§4.1", category: "Subspaces, Ax = b & Basis", keywords: "subspace test yes no closure origin linear plane trap vector space" },
    { id: "colspace_check", label: "Col space C(A)", fullName: "Column space C(A) mastery", section: "§4.1", category: "Subspaces, Ax = b & Basis", keywords: "column space c(a) span ambient shape full row rank membership" },
    { id: "axb_complete", label: "Ax = b", fullName: "Complete solution x = xₚ + xₙ", section: "§4.3", category: "Subspaces, Ax = b & Basis", keywords: "complete solution xp xn particular nullspace special solutions rref augmented system" },
    { id: "axb_cond", label: "b₁,b₂,b₃", fullName: "Solvability condition on b", section: "§4.3", category: "Subspaces, Ax = b & Basis", keywords: "solvability condition b1 b2 b3 consistent zero row equation column space" },
    { id: "axb_param", label: "Find d / q", fullName: "Find unknown d in b or q in A", section: "§4.3", category: "Subspaces, Ax = b & Basis", keywords: "unknown parameter d q c singular consistency rank drop solvability" },
    { id: "axb_cases", label: "Rank cases", fullName: "4 rank cases (0, 1, or ∞)", section: "§4.3", category: "Subspaces, Ax = b & Basis", keywords: "4 rank cases zero one infinite solutions full column row rank rref" },
    { id: "indep_basis_q", label: "Indep / Basis", fullName: "Independence, span & basis", section: "§4.4", category: "Subspaces, Ax = b & Basis", keywords: "linear independence independent dependent basis span dimension maximal subset" },
    { id: "basis_3spaces", label: "3 Bases", fullName: "Bases of C(A), C(Aᵀ) & N(A)", section: "§4.4", category: "Subspaces, Ax = b & Basis", keywords: "three 3 fundamental bases column space row space nullspace c(a) c(at) n(a)" },
    { id: "complete_basis", label: "Complete v₃", fullName: "Complete a basis for ℝ³", section: "§4.4", category: "Subspaces, Ax = b & Basis", keywords: "complete basis r3 v3 extend vector determinant nonzero" },
    { id: "eig_vals", label: "Eigen λ", fullName: "Eigenvalues λ (2×2 & 3×3)", section: "§6.1", category: "Eigenvalues & eigenvectors", keywords: "eigenvalues lambda characteristic polynomial trace det 2x2 3x3 triangular" },
    { id: "eig_vec", label: "Eigenvec x", fullName: "Eigenvector x for given λ", section: "§6.1", category: "Eigenvalues & eigenvectors", keywords: "eigenvector x nullspace a-lambda i shear negative eigenspace" },
    { id: "eig_full", label: "Eigenpair", fullName: "Full eigenpairs (λ, x)", section: "§6.1", category: "Eigenvalues & eigenvectors", keywords: "eigenpairs full eigenvalues eigenvectors lambda x both pairs 2x2 3x3" },
    { id: "eig_markov", label: "Markov / Dec", fullName: "Markov & decimal matrices", section: "§6.1", category: "Eigenvalues & eigenvectors", keywords: "markov decimal steady state columns sum to 1 stochastic probability" },
    { id: "eig_transform", label: "Eigen A²/A⁻¹", fullName: "A², A⁻¹, A ± cI & p(A)", section: "§6.1", category: "Eigenvalues & eigenvectors", keywords: "transform a^2 a^-1 a+ci shift power polynomial det p(a) slide 13" },
    { id: "eig_irrational", label: "Eigen √ / i", fullName: "Irrational √ & complex i", section: "§6.1", category: "Eigenvalues & eigenvectors", keywords: "irrational sqrt square root complex imaginary rotation golden ratio fibonacci quadratic" },
    { id: "eig_traps", label: "Eigen traps", fullName: "Shears, AB vs BA & traps", section: "§6.1", category: "Eigenvalues & eigenvectors", keywords: "eigen traps conceptual shear defective ab ba transpose symmetric singular zero vector" },
    { id: "eig_trace_det", label: "Find k (λ)", fullName: "Trace, det & unknown k", section: "§6.1", category: "Eigenvalues & eigenvectors", keywords: "trace det unknown k repeated eigenvalue discriminant missing lambda" },
    { id: "vec_ortho", label: "Ortho / Unit", fullName: "Unit vector, angle & normal", section: "§1.2", category: "Vectors & algebra", keywords: "orthogonal perpendicular unit vector norm length angle cosine normal plane dot cross 4d" },
    { id: "mat_poly", label: "f(A) & Aⁿ", fullName: "Matrix polynomials & powers", section: "§2.4", category: "Vectors & algebra", keywords: "polynomial f(a) powers a^n shear nilpotent rank 1 rotation j^4 binomial" },
  ];

  function normDrillSearch(s) {
    return String(s || "")
      .toLowerCase()
      .replace(/×/g, "x")
      .replace(/−/g, "-")
      .replace(/ᵀ/g, "t")
      .replace(/λ/g, "lambda")
      .replace(/√/g, "sqrt")
      .replace(/⊥/g, "perp")
      .replace(/ℝ/g, "r")
      .replace(/¹/g, "1").replace(/²/g, "2").replace(/³/g, "3").replace(/ⁿ/g, "n")
      .replace(/₁/g, "1").replace(/₂/g, "2").replace(/₃/g, "3").replace(/ₚ/g, "p").replace(/ₙ/g, "n")
      .replace(/⁻¹/g, "-1")
      .replace(/[§,?!·•()[\]{}]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function editDistanceBounded(a, b, maxD) {
    const la = a.length, lb = b.length;
    if (Math.abs(la - lb) > maxD) return maxD + 1;
    let prev = Array.from({ length: lb + 1 }, (_, j) => j);
    for (let i = 1; i <= la; i++) {
      const curr = [i];
      let rowMin = i;
      for (let j = 1; j <= lb; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        const val = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
        curr.push(val);
        if (val < rowMin) rowMin = val;
      }
      if (rowMin > maxD) return maxD + 1;
      prev = curr;
    }
    return prev[lb];
  }

  function isSubsequence(needle, hay) {
    if (needle.length < 2) return false;
    let i = 0;
    for (let j = 0; j < hay.length && i < needle.length; j++) {
      if (hay[j] === needle[i]) i++;
    }
    return i === needle.length;
  }

  function filterDrillTopics(rawQuery) {
    const q = normDrillSearch(rawQuery);
    if (!q) return DRILL_TOPICS.map(t => ({ topic: t, score: 0 }));
    const tokens = q.split(" ").filter(Boolean);
    const scored = [];
    for (const topic of DRILL_TOPICS) {
      const labelN = normDrillSearch(topic.label);
      const nameN = normDrillSearch(topic.fullName);
      const secN = normDrillSearch(topic.section);
      const catN = normDrillSearch(topic.category);
      const kwN = normDrillSearch(topic.keywords);
      const allWords = `${labelN} ${nameN} ${secN} ${catN} ${kwN}`.split(" ").filter(Boolean);
      const hay = `${labelN} ${nameN} ${secN} ${catN} ${kwN}`;

      let totalScore = 0;
      let allMatched = true;
      for (const tok of tokens) {
        let best = 0;
        if (labelN === tok || nameN === tok) best = Math.max(best, 120);
        else if (labelN.startsWith(tok) || nameN.startsWith(tok)) best = Math.max(best, 100);
        else if (labelN.includes(tok) || nameN.includes(tok)) best = Math.max(best, 80);
        else if (secN.includes(tok)) best = Math.max(best, 75);
        else if (allWords.some(w => w.startsWith(tok))) best = Math.max(best, 70);
        else if (kwN.includes(tok) || catN.includes(tok)) best = Math.max(best, 55);

        // Typo tolerance & subsequence fuzzy match for smart search
        if (best === 0 && tok.length >= 3) {
          const maxEdits = tok.length >= 6 ? 2 : 1;
          for (const w of allWords) {
            if (w.length < 2) continue;
            const dFull = editDistanceBounded(tok, w, maxEdits);
            if (dFull <= maxEdits) {
              best = Math.max(best, 48 - dFull * 10);
            } else if (w.length > tok.length && tok.length >= 4) {
              const dPref = editDistanceBounded(tok, w.slice(0, tok.length), 1);
              if (dPref <= 1) best = Math.max(best, 42);
            }
          }
        }
        if (best === 0 && tok.length >= 3) {
          if (allWords.some(w => isSubsequence(tok, w)) || isSubsequence(tok, labelN.replace(/\s+/g, ""))) {
            best = 32;
          }
        }
        if (best === 0) {
          allMatched = false;
          break;
        }
        totalScore += best;
      }
      if (allMatched) {
        if (hay.includes(q)) totalScore += 25;
        scored.push({ topic, score: totalScore });
      }
    }
    scored.sort((a, b) => b.score - a.score);
    return scored;
  }

  function renderDrillTopicListHtml(query) {
    const matches = filterDrillTopics(query);
    if (!matches.length) {
      return `
        <div class="drill-topic-empty">
          <span>No topics match "${escapeHtml(query.trim())}"</span>
          <button type="button" class="btn" style="height:28px;padding:0 10px;font-size:12px;" data-action="drill-topic-clear">Show all ${DRILL_TOPICS.length} topics</button>
        </div>
      `;
    }
    const activeIdx = Math.max(0, Math.min(state.drillActiveIdx || 0, matches.length - 1));
    state.drillActiveIdx = activeIdx;
    const isSearching = normDrillSearch(query).length > 0;
    const checkSvg = `<svg class="drill-topic-check" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 13l4 4L19 7"/></svg>`;

    let html = "";
    let lastCat = "";
    matches.forEach(({ topic }, idx) => {
      if (!isSearching && topic.category !== lastCat) {
        lastCat = topic.category;
        html += `<div class="drill-topic-group">${escapeHtml(topic.category)}</div>`;
      }
      const isSelected = topic.id === state.drillKind;
      const isHighlighted = idx === activeIdx;
      html += `
        <button type="button" role="option" aria-selected="${isSelected ? "true" : "false"}"
          class="drill-topic-opt${isSelected ? " is-selected" : ""}${isHighlighted ? " is-highlighted" : ""}"
          data-drill-kind="${escapeHtml(topic.id)}" data-drill-opt-idx="${idx}">
          <span class="drill-topic-opt-main">
            <span class="drill-topic-opt-title">${formatMathHtml(topic.label)}</span>
            <span class="drill-topic-opt-sub">${formatMathHtml(topic.fullName)}</span>
          </span>
          <span class="drill-topic-opt-right">
            <span class="drill-topic-opt-sec">${escapeHtml(topic.section)}</span>
            ${isSelected ? checkSvg : ""}
          </span>
        </button>
      `;
    });
    return html;
  }

  function updateDrillTopicMenuDOM() {
    const listEl = document.getElementById("drill-topic-list");
    if (listEl) {
      listEl.innerHTML = renderDrillTopicListHtml(state.drillSearchQuery);
      const hi = listEl.querySelector(".drill-topic-opt.is-highlighted");
      if (hi) hi.scrollIntoView({ block: "nearest" });
    }
    const clearBtn = document.getElementById("drill-topic-clear-btn");
    if (clearBtn) {
      clearBtn.style.display = state.drillSearchQuery ? "inline-flex" : "none";
    }
  }

  function renderDrillsMode() {
    ensureDrill(false);
    const d = state.drill;
    const activeTopic = DRILL_TOPICS.find(k => k.id === state.drillKind) || DRILL_TOPICS[0];

    const diffs = [
      { id: "easy", label: "Easy" },
      { id: "normal", label: "Normal" },
      { id: "hard", label: "Hard" },
      { id: "extreme", label: "Extreme" },
    ];

    let inputArea = "";
    let allCorrect = false;
    let totalCells = 0, rightCells = 0;
    let drillNote = "";

    if (d.expectedChoice) {
      totalCells = 1;
      const picked = (state.drillInputs && state.drillInputs[0] && state.drillInputs[0][0]) || "";
      const ok = picked === d.expectedChoice;
      if (ok) rightCells = 1;
      allCorrect = state.drillChecked && ok;
      const btns = d.choices.map(c => {
        const isSel = picked === c.id;
        const cls = ["choice-btn"];
        if (state.drillChecked) {
          if (isSel) cls.push(ok ? "correct" : "wrong");
          else if (c.id === d.expectedChoice) cls.push("correct");
        } else if (isSel) {
          cls.push("selected");
        }
        return `<button type="button" class="${cls.join(" ")}" data-drill-choice="${escapeHtml(c.id)}"><span class="choice-radio" aria-hidden="true"></span><span>${formatMathHtml(c.label)}</span></button>`;
      }).join("");
      const gridCls = d.choices.length === 3 ? "choice-grid cols-3" : (d.choices.length === 4 ? "choice-grid cols-2-wide" : "choice-grid");
      inputArea = `<div class="${gridCls}" role="radiogroup" aria-label="Answer choice">${btns}</div>`;
    } else if (d.answerType === "b_equation") {
      totalCells = 1;
      const raw = (state.drillInputs && state.drillInputs[0] && state.drillInputs[0][0]) || "";
      const grade = state.drillChecked ? E.gradeExamAnswer(d, state.drillInputs) : null;
      if (grade) {
        rightCells = grade.rightCount;
        allCorrect = grade.correct;
        drillNote = grade.note || "";
      }
      const wrapCls = grade ? (grade.correct ? "beq-desmos correct" : "beq-desmos wrong") : "beq-desmos";
      inputArea = `
        <div>
          <div class="${wrapCls}">
            <div class="beq-katex-layer" id="drill-beq-layer">${renderDesmosBeqHtml(raw)}</div>
            <input type="text" class="beq-native-input" data-drill="0:0" data-beq-input="1" data-beq-layer="drill-beq-layer" value="${escapeHtml(raw)}" autocomplete="off" spellcheck="false" aria-label="Solvability condition equation in b1, b2, b3">
          </div>
          <div class="beq-hint-line">Any equivalent form works (order, sides of =, sign flips, multiples)</div>
        </div>
      `;
    } else if (d.expectedPair) {
      totalCells = 2;
      const grade = state.drillChecked
        ? E.gradeExamAnswer(d._examQ || { kind: d.kind, answerType: "pair", expected: d.expectedPair, unorderedPair: d.unorderedPair }, state.drillInputs)
        : null;
      const labels = d.answerLabels || ["λ₁", "λ₂"];
      const invKeys = state.drillValidationError ? state.drillValidationError.keys : null;
      const drillCls = (key, ok) => {
        if (invKeys && invKeys.has(key)) return "mat-cell-input invalid-fmt";
        if (state.drillChecked) return ok ? "mat-cell-input correct" : "mat-cell-input wrong";
        return "mat-cell-input";
      };
      const boxes = [0, 1].map(i => {
        const raw = (state.drillInputs[0] && state.drillInputs[0][i]) || "";
        const ok = grade ? grade.cellStates[0][i] : false;
        if (ok) rightCells++;
        const cls = drillCls(`0:${i}`, ok);
        return `<div class="mat-wrap"><span class="mat-label">${formatMathHtml(labels[i])} =</span><input type="text" class="${cls}" style="width:84px;" data-drill="0:${i}" value="${escapeHtml(raw)}" aria-label="${escapeHtml(labels[i])}"></div>`;
      }).join("");
      if (grade) {
        allCorrect = grade.correct;
        rightCells = grade.rightCount;
        drillNote = grade.note || "";
      }
      inputArea = `<div class="eq-flow" style="gap:20px;">${boxes}</div>`;
    } else if (d.expectedMatrices) {
      const grade = state.drillChecked
        ? E.gradeExamAnswer(d._examQ || { kind: d.kind, A: d.A, b: d.b, given: d.given, answerType: "multi_matrix", expectedMatrices: d.expectedMatrices, eigenVals: d.eigenVals }, state.drillInputs)
        : null;
      if (grade) {
        totalCells = grade.totalCount;
        rightCells = grade.rightCount;
        allCorrect = grade.correct;
        drillNote = grade.note || "";
      }
      const invKeysM = state.drillValidationError ? state.drillValidationError.keys : null;
      const blocks = d.expectedMatrices.map((sp, k) => {
        const m = sp.data.length, n = sp.data[0].length;
        if (sp.isScalar && m === 1 && n === 1) {
          const raw = (state.drillInputs[k] && state.drillInputs[k][0] && state.drillInputs[k][0][0]) || "";
          const cls = (invKeysM && invKeysM.has(`${k}:0:0`)) ? "mat-cell-input invalid-fmt" : (grade ? (grade.cellStates[k][0][0] ? "mat-cell-input correct" : "mat-cell-input wrong") : "mat-cell-input");
          return `<div class="mat-wrap"><span class="mat-label">${formatMathHtml(sp.label)} =</span><input type="text" class="${cls}" style="width:68px;" data-drill-m="${k}:0:0" value="${escapeHtml(raw)}" aria-label="${sp.label}"></div>`;
        }
        const cells = [];
        for (let i = 0; i < m; i++) {
          for (let j = 0; j < n; j++) {
            const raw = (state.drillInputs[k] && state.drillInputs[k][i] && state.drillInputs[k][i][j]) || "";
            const cls = (invKeysM && invKeysM.has(`${k}:${i}:${j}`)) ? "mat-cell-input invalid-fmt" : (grade ? (grade.cellStates[k][i][j] ? "mat-cell-input correct" : "mat-cell-input wrong") : "mat-cell-input");
            cells.push(`<input type="text" class="${cls}" style="width:48px;" data-drill-m="${k}:${i}:${j}" value="${escapeHtml(raw)}" aria-label="${sp.label} row ${i + 1} col ${j + 1}">`);
          }
        }
        return `<div class="mat-wrap"><span class="mat-label">${formatMathHtml(sp.label)} =</span><div class="mat-frame" style="grid-template-columns: repeat(${n}, 48px);">${cells.join("")}</div></div>`;
      });
      inputArea = `<div class="eq-flow" style="gap:20px;">${blocks.join("")}</div>`;
    } else if (d.expectedVec) {
      const n = d.expectedVec.length;
      const grade = (state.drillChecked && (d.kind === "complete_basis" || d._examQ))
        ? E.gradeExamAnswer(d._examQ || d, state.drillInputs)
        : null;
      const cells = [];
      for (let i = 0; i < n; i++) {
        totalCells++;
        const raw = state.drillInputs[0][i];
        let ok;
        if (grade) {
          ok = grade.cellStates[0][i];
        } else {
          const parsed = E.tryParseFrac(raw);
          ok = parsed !== null && parsed.eq(d.expectedVec[i]);
        }
        if (ok) rightCells++;
        const invKeysV = state.drillValidationError ? state.drillValidationError.keys : null;
        const cls = (invKeysV && invKeysV.has(`0:${i}`)) ? "mat-cell-input invalid-fmt" : (state.drillChecked ? (ok ? "mat-cell-input correct" : "mat-cell-input wrong") : "mat-cell-input");
        cells.push(`<input type="text" class="${cls}" data-drill="0:${i}" value="${escapeHtml(raw)}">`);
      }
      if (grade) {
        allCorrect = grade.correct;
        rightCells = grade.rightCount;
        drillNote = grade.note || "";
      } else {
        allCorrect = state.drillChecked && rightCells === totalCells;
      }
      const vecLbl = d.answerLabel ? formatMathHtml(d.answerLabel) : "s";
      inputArea = `<div class="mat-wrap"><span class="mat-label">${vecLbl} =</span><div class="mat-frame" style="grid-template-columns: 60px;">${cells.join("")}</div></div>`;
    } else if (d.expected) {
      const m = d.expected.length, n = d.expected[0].length;
      const cells = [];
      for (let i = 0; i < m; i++) {
        for (let j = 0; j < n; j++) {
          totalCells++;
          const raw = state.drillInputs[i][j];
          const parsed = E.tryParseFrac(raw);
          const ok = parsed !== null && parsed.eq(d.expected[i][j]);
          if (ok) rightCells++;
          const invKeysG = state.drillValidationError ? state.drillValidationError.keys : null;
          const cls = (invKeysG && invKeysG.has(`${i}:${j}`)) ? "mat-cell-input invalid-fmt" : (state.drillChecked ? (ok ? "mat-cell-input correct" : "mat-cell-input wrong") : "mat-cell-input");
          cells.push(`<input type="text" class="${cls}" data-drill="${i}:${j}" value="${escapeHtml(raw)}">`);
        }
      }
      const matAnsLbl = d.answerLabel ? formatMathHtml(d.answerLabel) : "Your answer";
      inputArea = `<div class="mat-wrap"><span class="mat-label">${matAnsLbl} =</span><div class="mat-frame" style="grid-template-columns: repeat(${n}, 60px);">${cells.join("")}</div></div>`;
      allCorrect = state.drillChecked && rightCells === totalCells;
    } else {
      totalCells = 1;
      const raw = state.drillInputs[0][0];
      const parsed = E.tryParseFrac(raw);
      const ok = parsed !== null && parsed.eq(d.expectedScalar);
      if (ok) rightCells = 1;
      const invKeysS = state.drillValidationError ? state.drillValidationError.keys : null;
      const cls = (invKeysS && invKeysS.has("0:0")) ? "mat-cell-input invalid-fmt" : (state.drillChecked ? (ok ? "mat-cell-input correct" : "mat-cell-input wrong") : "mat-cell-input");
      const scalarLbl = d.answerLabel ? formatMathHtml(d.answerLabel) : "det(A)";
      inputArea = `<div class="mat-wrap"><span class="mat-label">${scalarLbl} =</span><input type="text" class="${cls}" style="width:96px;" data-drill="0:0" value="${escapeHtml(raw)}"></div>`;
      allCorrect = state.drillChecked && rightCells === totalCells;
    }

    let revealHtml = "";
    if (d.expectedChoice && (state.drillChecked || state.drillReveal)) {
      const matchChoice = (d.choices || []).find(c => c.id === d.expectedChoice);
      const verdict = matchChoice ? matchChoice.label : String(d.expectedChoice);
      revealHtml = `<div class="info-banner" style="margin-top:16px;"><strong>${formatMathHtml(verdict)}:</strong> ${formatMathHtml(d.explanation)}</div>`;
    } else if (d.answerType === "b_equation" && (state.drillReveal || (state.drillChecked && allCorrect))) {
      revealHtml = `<div class="info-banner" style="margin-top:16px;"><strong>Exact condition:</strong> <span class="mono-inline">${formatMathHtml(d.expectedText)}</span> — ${formatMathHtml(d.explanation)}</div>`;
    } else if (state.drillReveal) {
      if (d.expectedPair) {
        const labels = d.answerLabels || ["λ₁", "λ₂"];
        revealHtml = `<div class="mono-block" style="margin-top:16px;">${formatMathHtml(labels[0])} = ${escapeHtml(fmt(d.expectedPair[0]))},   ${formatMathHtml(labels[1])} = ${escapeHtml(fmt(d.expectedPair[1]))}</div>`
          + (d.explanation ? `<div class="info-banner" style="margin-top:12px;"><strong>Derivation:</strong> ${formatMathHtml(d.explanation)}</div>` : "");
      } else if (d.expectedMatrices) {
        revealHtml = `<div class="eq-flow" style="margin-top:16px;gap:20px;">${d.expectedMatrices.map(sp => sp.isScalar ? `<div class="mono-block">${formatMathHtml(sp.label)} = ${escapeHtml(fmt(sp.data[0][0]))}</div>` : renderMatrix(sp.data, { label: sp.label })).join("")}</div>`
          + (d.explanation ? `<div class="info-banner" style="margin-top:12px;"><strong>Derivation:</strong> ${formatMathHtml(d.explanation)}</div>` : "");
      } else if (d.expectedVec) {
        const vecLbl = d.answerLabel ? d.answerLabel : "s";
        revealHtml = `<div class="eq-flow" style="margin-top:16px;">${renderVector(d.expectedVec, d.kind === "complete_basis" ? "Example v₃" : vecLbl)}</div>`
          + (d.explanation ? `<div class="info-banner" style="margin-top:12px;"><strong>Derivation:</strong> ${formatMathHtml(d.explanation)}</div>` : "");
      } else if (d.expected) {
        revealHtml = `<div class="eq-flow" style="margin-top:16px;">${renderMatrix(d.expected, { label: d.answerLabel || (d.kind === "lu3" ? "U" : "A⁻¹") })}${d.expectedL ? renderMatrix(d.expectedL, { label: "L" }) : ""}</div>`
          + (d.explanation ? `<div class="info-banner" style="margin-top:12px;"><strong>Derivation:</strong> ${formatMathHtml(d.explanation)}</div>` : "");
      } else {
        const scalarLbl = d.answerLabel ? formatMathHtml(d.answerLabel) : "det(A)";
        revealHtml = `<div class="mono-block" style="margin-top:16px;">${scalarLbl} = ${fmt(d.expectedScalar)}</div>`
          + (d.explanation ? `<div class="info-banner" style="margin-top:12px;"><strong>Derivation:</strong> ${formatMathHtml(d.explanation)}</div>` : "");
      }
    }

    const matLabel = d.kind === "ldl3" ? "S" : "A";
    const drillGivenHtml = d.given && d.given.length
      ? `<div class="eq-flow">${d.given.map(g => g.type === "vector" ? renderVector(g.data, g.label) : renderMatrix(g.data, { label: g.label })).join("")}</div>`
      : "";
    const problemLayout = d.expectedChoice
      ? `<div style="display:flex;flex-direction:column;gap:16px;margin:16px 0 20px 0;">
           <div class="subspace-prompt-card">
             ${d.ruleBadge ? `<span class="status-pill neutral" style="align-self:flex-start;">${formatMathHtml(d.ruleBadge)}</span>` : ""}
             <p class="subspace-prompt-text">${formatMathHtml(d.prompt)}</p>
           </div>
           ${drillGivenHtml}
           ${inputArea}
         </div>`
      : (d.answerType === "b_equation"
        ? `<div style="display:flex;flex-direction:column;gap:20px;margin:16px 0 20px 0;">
             ${drillGivenHtml || `<div class="eq-flow">${renderMatrix(d.A, { label: matLabel })}</div>`}
             ${inputArea}
           </div>`
        : (d.expectedMatrices
        ? `<div style="display:flex;flex-direction:column;gap:20px;margin:16px 0 20px 0;">
             ${drillGivenHtml || `<div class="eq-flow">${renderMatrix(d.A, { label: matLabel })}</div>`}
             ${inputArea}
           </div>`
        : `<div class="eq-flow" style="margin: 16px 0 20px 0; gap: 28px;">
             ${drillGivenHtml || (d.A ? renderMatrix(d.A, { label: matLabel }) : "")}
             ${inputArea}
           </div>`));

    const drillCaption = d.kind === "subspace_check"
      ? "Test all 3 subspace rules: contains zero, closed under scaling, and closed under addition"
      : (d.kind === "colspace_check"
          ? "Check ambient space ℝᵐ, geometric shape, b ∈ C(A) solvability, and full row rank"
          : (d.kind === "axb_cond"
              ? "Eliminate [A | b] to [U | c] (you can stop at U!) and set the zero row's right-hand side equal to 0"
              : (d.kind === "axb_cases"
                  ? "Use the 2 switches: zero rows = m − r (0 possible?) and free cols = n − r (1 vs ∞?)"
                  : (d.kind === "indep_basis_q"
                      ? "Glue vectors into A: test independence (no free cols), basis for ℝⁿ (exact count & det ≠ 0), and dimension"
                      : formatMathHtml(d.prompt)))));

    return `
      <section class="exam-launch-card">
        <div class="exam-launch-copy">
          <h2 class="exam-launch-title">Full-screen exam mode</h2>
          <p class="exam-launch-sub">Hides the sidebar and opens a dedicated test workspace. Pick mixed or single topics across §1.1–§6.1, Easy / Normal / Hard / Extreme difficulty, and step-by-step or end-of-exam grading.</p>
        </div>
        <button class="btn btn-primary btn-lg" data-action="open-exam-setup">
          <svg viewBox="0 0 24 24"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>
          <span>Take an Exam</span>
        </button>
      </section>

      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">No-calculator quick trainer</h2>
            <p class="card-caption">${drillCaption}</p>
          </div>
          <div class="drill-controls">
            <div class="segmented" role="group" aria-label="Drill difficulty">
              ${diffs.map(df => `<button class="seg-btn ${state.drillDiff === df.id ? "active" : ""}" data-drill-diff="${df.id}">${df.label}</button>`).join("")}
            </div>
            <div class="drill-topic-box" data-drill-topic-box="1">
              ${state.drillMenuOpen ? `
                <div class="drill-topic-search-wrap">
                  <svg class="drill-topic-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>
                  <input type="text" id="drill-topic-search" class="drill-topic-input" value="${escapeHtml(state.drillSearchQuery)}" placeholder="Search topic (markov, rref, det...)" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="true" aria-controls="drill-topic-list" aria-label="Search drill topic">
                  <button type="button" id="drill-topic-clear-btn" class="drill-topic-clear" data-action="drill-topic-clear" title="Clear search" aria-label="Clear search" style="display:${state.drillSearchQuery ? "inline-flex" : "none"};">
                    <svg class="drill-topic-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12"/></svg>
                  </button>
                  <button type="button" class="drill-topic-clear" data-action="drill-topic-close" title="Close topic menu" aria-label="Close topic menu">
                    <svg class="drill-topic-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 15l-6-6-6 6"/></svg>
                  </button>
                </div>
                <div id="drill-topic-list" class="drill-topic-menu" role="listbox" aria-label="Drill topics">
                  ${renderDrillTopicListHtml(state.drillSearchQuery)}
                </div>
              ` : `
                <button type="button" class="drill-topic-trigger" data-action="drill-topic-open" aria-haspopup="listbox" aria-expanded="false" title="Switch practice topic">
                  <span class="drill-topic-trigger-left">
                    <svg class="drill-topic-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>
                    <span class="drill-topic-trigger-label">${formatMathHtml(activeTopic.label)}</span>
                    <span class="drill-topic-trigger-sec">${escapeHtml(activeTopic.section)}</span>
                  </span>
                  <svg class="drill-topic-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>
                </button>
              `}
            </div>
          </div>
        </div>

        ${problemLayout}

        <div style="margin-bottom: 16px;">
          ${renderMethodPills(D.getDocsForProblem(d.kind, d.A ? d.A.length : 3), "Ways to solve this:")}
        </div>

        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <button class="btn btn-primary" data-action="drill-check">Verify answer</button>
          <button class="btn" data-action="drill-reveal">${state.drillReveal ? "Hide explanation" : (d.expectedChoice ? "Reveal explanation" : "Reveal solution")}</button>
          <button class="btn" data-action="drill-new">New problem</button>
          ${d.A ? `<button class="btn" data-action="drill-open-solver">Open in workspace</button>` : ""}
          ${state.drillValidationError ? `<span class="status-pill warn"><span class="dot"></span>${escapeHtml(state.drillValidationError.message)}</span>` : ""}
          ${state.drillChecked ? `<span class="status-pill ${allCorrect ? "pos" : "neg"}"><span class="dot"></span>${allCorrect ? ((d.expectedChoice || d.answerType === "b_equation") ? "Correct" : "Exact match") : ((d.expectedChoice || d.answerType === "b_equation") ? "Incorrect" : `${rightCells} of ${totalCells} cells correct`)}</span>` : ""}
          ${drillNote ? `<span class="config-hint">${formatMathHtml(drillNote)}</span>` : ""}
        </div>
        ${revealHtml}
      </section>
    `;
  }

  // =========================================================================
  // FULL-SCREEN DEDICATED EXAM OVERLAY
  // =========================================================================
  let examTimerId = null;
  let allowIntentionalReload = false;
  let lastExamPersistTs = 0;
  const ACTIVE_EXAM_STORAGE_KEY = "matrixlab-active-exam-v1";

  function shouldGuardExamReload() {
    const ex = state.exam;
    if (ex && ex.sharedView) return false;
    return Boolean(ex && (ex.open || (ex.paused && ex.questions.length > 0)));
  }

  // -------------------------------------------------------------------------
  // Completed Exam Results Sharing (Self-Contained Compressed URL #share=...)
  // Encodes ONLY the single completed exam (questions, answers, exact key) —
  // never touches or includes the user's exam history/log.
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

  function compactQuestionForShare(q) {
    const out = {
      genId: q.genId,
      topic: q.topic,
      section: q.section,
      difficulty: q.difficulty,
      title: q.title,
      prompt: q.prompt,
      given: serializeExamVal(q.given || []),
      answerType: q.answerType,
      explanation: q.explanation || "",
    };
    if (q.promptClean) out.promptClean = q.promptClean;
    if (q.ruleBadge) out.ruleBadge = q.ruleBadge;
    if (q.answerLabel) out.answerLabel = q.answerLabel;
    if (q.answerLabels) out.answerLabels = q.answerLabels;
    if (q.choices) out.choices = q.choices;
    if (q.expected !== undefined) out.expected = serializeExamVal(q.expected);
    if (q.expectedText) out.expectedText = q.expectedText;
    if (q.expectedMatrices) out.expectedMatrices = serializeExamVal(q.expectedMatrices);
    if (q.A_num) out.A_num = serializeExamVal(q.A_num);
    if (q.b_num) out.b_num = serializeExamVal(q.b_num);
    if (q.unorderedPair) out.unorderedPair = true;
    if (q.unorderedSet) out.unorderedSet = true;
    if (q.targetLambda) out.targetLambda = serializeExamVal(q.targetLambda);
    if (q.eigenVals) out.eigenVals = serializeExamVal(q.eigenVals);
    if (q.orthoTargets) out.orthoTargets = serializeExamVal(q.orthoTargets);
    if (q.solverPayload) out.solverPayload = serializeExamVal(q.solverPayload);
    return out;
  }

  function randomShareSlug() {
    const chars = "abcdefghjkmnpqrstuvwxyz23456789";
    let out = "";
    for (let i = 0; i < 8; i++) out += chars[Math.floor(Math.random() * chars.length)];
    return out;
  }

  function getShareSupabaseConfig() {
    const cfg = window.MATRIX_ADMIN_CONFIG;
    if (cfg && cfg.supabaseUrl && cfg.supabaseAnonKey) {
      return {
        url: String(cfg.supabaseUrl).replace(/\/+$/, ""),
        key: String(cfg.supabaseAnonKey),
      };
    }
    return null;
  }

  function hydrateSharedPayload(parsed) {
    if (!parsed || parsed.v !== 1 || !Array.isArray(parsed.q) || !parsed.q.length || parsed.q.length > 50) {
      throw new Error("Invalid shared exam payload");
    }
    const questions = hydrateExamVal(parsed.q);
    const answers = Array.isArray(parsed.a) && parsed.a.length === questions.length
      ? parsed.a
      : questions.map(emptyAnswerFor);
    const grades = questions.map((q, i) => E.gradeExamAnswer(q, answers[i]));
    return {
      date: typeof parsed.dt === "string" ? parsed.dt : "",
      time: typeof parsed.tm === "string" ? parsed.tm : "",
      difficulty: typeof parsed.df === "string" ? parsed.df : "normal",
      elapsedSec: Math.max(0, Math.floor(Number(parsed.el) || 0)),
      maxAttempts: Math.max(0, Math.floor(Number(parsed.ma) || 0)),
      attemptsUsed: Array.isArray(parsed.u) && parsed.u.length === questions.length ? parsed.u : questions.map(() => 0),
      questions,
      answers,
      grades,
    };
  }

  async function buildSharedExamUrl(ex) {
    const meta = ex.reviewingHistory || ex.lastCompletedMeta || {};
    const extraAtt = Number(ex.maxAttempts) || 0;
    const payload = {
      v: 1,
      dt: meta.date || new Date().toLocaleDateString(undefined, { month: "short", day: "numeric" }),
      tm: meta.time || new Date().toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" }),
      df: ex.difficulty || "normal",
      el: Math.max(0, Math.floor(Number(ex.elapsedSec) || 0)),
      q: ex.questions.map(compactQuestionForShare),
      a: ex.answers,
    };
    if (extraAtt > 0) {
      payload.ma = extraAtt;
      if (Array.isArray(ex.attemptsUsed)) payload.u = ex.attemptsUsed;
    }

    const origin = window.location.origin && window.location.origin !== "null" ? window.location.origin : "https://olzhas.app";
    const path = window.location.pathname || "/matrix/";

    // Prefer ultra-short Supabase link (#r=k7m3x9p2) when connected (4s timeout so UI never hangs)
    const sb = getShareSupabaseConfig();
    if (sb) {
      let timer = null;
      try {
        const slug = randomShareSlug();
        const headers = {
          "Content-Type": "application/json",
          "apikey": sb.key,
          "Prefer": "return=minimal",
        };
        if (sb.key.startsWith("eyJ")) headers["Authorization"] = `Bearer ${sb.key}`;
        const ctrl = typeof AbortController === "function" ? new AbortController() : null;
        if (ctrl) timer = setTimeout(() => ctrl.abort(), 4000);
        const res = await fetch(`${sb.url}/rest/v1/matrix_shared_results`, {
          method: "POST",
          headers,
          body: JSON.stringify({ slug, payload }),
          ...(ctrl ? { signal: ctrl.signal } : {}),
        });
        if (res.ok) {
          return `${origin}${path}#r=${slug}`;
        }
      } catch (_) {
      } finally {
        if (timer) clearTimeout(timer);
      }
    }

    // Fallback to self-contained compressed URL if offline or short-link table not yet created
    const json = JSON.stringify(payload);
    const rawBytes = new TextEncoder().encode(json);
    let token;
    if (typeof CompressionStream === "function") {
      try {
        const compressed = await compressBytesDeflateRaw(rawBytes);
        token = "z." + bytesToBase64Url(compressed);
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
      try {
        history.replaceState(null, "", window.location.pathname + window.location.search);
      } catch (_) {}
    }
  }

  async function openSharedExamBySlug(slug) {
    const ex = state.exam;
    const clean = String(slug || "").trim().toLowerCase();
    stopExamTimer();
    ex.openTopicMenu = null;
    ex.confirmExit = false;
    ex.paused = false;
    ex.isPracticeSession = false;
    ex.reviewingHistory = null;
    ex.shareUrl = "";
    ex.shareCopied = false;
    ex.shareBusy = false;
    ex.questions = [];
    ex.answers = [];
    ex.grades = [];
    ex.sharedView = { loading: true };
    openExamOverlay("summary");

    try {
      if (!/^[a-z0-9]{6,12}$/.test(clean)) throw new Error("Invalid share code");
      const sb = getShareSupabaseConfig();
      if (!sb) throw new Error("Short share links require Supabase configuration.");
      const headers = { "apikey": sb.key };
      if (sb.key.startsWith("eyJ")) headers["Authorization"] = `Bearer ${sb.key}`;
      const res = await fetch(`${sb.url}/rest/v1/matrix_shared_results?slug=eq.${encodeURIComponent(clean)}&select=payload`, { headers });
      if (!res.ok) throw new Error("Could not fetch shared exam.");
      const rows = await res.json();
      if (!Array.isArray(rows) || !rows.length || !rows[0].payload) throw new Error("Shared exam link not found.");
      const data = hydrateSharedPayload(rows[0].payload);
      ex.questions = data.questions;
      ex.answers = data.answers;
      ex.grades = data.grades;
      ex.checked = data.questions.map(() => true);
      ex.attemptsUsed = data.attemptsUsed;
      ex.flagged = data.questions.map(() => false);
      ex.hintsOpen = data.questions.map(() => false);
      ex.difficulty = data.difficulty;
      ex.elapsedSec = data.elapsedSec;
      ex.maxAttempts = data.maxAttempts;
      ex.sharedView = { date: data.date, time: data.time };
      renderExamOverlay({ animateStage: true });
      const overlay = document.getElementById("exam-overlay");
      if (overlay) overlay.scrollTop = 0;
    } catch (_) {
      ex.sharedView = { error: "This shared exam link was not found or is no longer available." };
      renderExamOverlay();
    }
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

  async function openSharedExamFromToken(token) {
    const ex = state.exam;
    stopExamTimer();
    ex.openTopicMenu = null;
    ex.confirmExit = false;
    ex.paused = false;
    ex.isPracticeSession = false;
    ex.reviewingHistory = null;
    ex.shareUrl = "";
    ex.shareCopied = false;
    ex.shareBusy = false;
    try {
      const data = await decodeSharedExamToken(token);
      ex.questions = data.questions;
      ex.answers = data.answers;
      ex.grades = data.grades;
      ex.checked = data.questions.map(() => true);
      ex.attemptsUsed = data.attemptsUsed;
      ex.flagged = data.questions.map(() => false);
      ex.hintsOpen = data.questions.map(() => false);
      ex.difficulty = data.difficulty;
      ex.elapsedSec = data.elapsedSec;
      ex.maxAttempts = data.maxAttempts;
      ex.sharedView = { date: data.date, time: data.time };
      openExamOverlay("summary");
      const overlay = document.getElementById("exam-overlay");
      if (overlay) overlay.scrollTop = 0;
    } catch (_) {
      ex.questions = [];
      ex.answers = [];
      ex.grades = [];
      ex.sharedView = { error: "This shared exam link is incomplete or invalid. Ask the sender to copy the full link again." };
      openExamOverlay("summary");
    }
  }

  async function triggerShareExamResults() {
    const ex = state.exam;
    if (ex.phase !== "summary" || !ex.questions.length || ex.sharedView) return;
    ex.shareBusy = true;
    renderExamOverlay();
    try {
      const url = await buildSharedExamUrl(ex);
      ex.shareUrl = url;
      ex.shareCopied = await copyShareText(url);
    } finally {
      ex.shareBusy = false;
      renderExamOverlay();
    }
    if (ex.shareCopied) {
      clearTimeout(triggerShareExamResults._t);
      triggerShareExamResults._t = setTimeout(() => {
        if (state.exam.shareCopied) {
          state.exam.shareCopied = false;
          const btn = document.querySelector('[data-exam-action="copy-share-url"]');
          if (btn) btn.textContent = "Copy link";
        }
      }, 2200);
    }
  }

  function saveActiveExamState() {
    const ex = state.exam;
    if (!ex || !Array.isArray(ex.questions) || !ex.questions.length) return;
    if (!((ex.open && ex.phase === "active") || ex.paused)) return;
    try {
      const elapsedSec = ex.paused
        ? ex.elapsedSec
        : Math.max(ex.elapsedSec || 0, Math.floor((Date.now() - (ex.startTime || Date.now())) / 1000));
      const payload = {
        v: 1,
        savedAt: Date.now(),
        paused: Boolean(ex.paused),
        isPracticeSession: Boolean(ex.isPracticeSession),
        topics: ex.topics,
        subtypes: ex.subtypes,
        difficulty: ex.difficulty,
        count: ex.count,
        timerMin: ex.timerMin,
        maxAttempts: ex.maxAttempts,
        gradingMode: ex.gradingMode,
        allowDocHints: ex.allowDocHints,
        current: ex.current,
        elapsedSec,
        questions: serializeExamVal(ex.questions),
        answers: ex.answers,
        checked: ex.checked,
        grades: serializeExamVal(ex.grades),
        attemptsUsed: ex.attemptsUsed,
        flagged: ex.flagged,
        hintsOpen: ex.hintsOpen,
      };
      localStorage.setItem(ACTIVE_EXAM_STORAGE_KEY, JSON.stringify(payload));
      lastExamPersistTs = Date.now();
    } catch (_) {}
  }

  function clearActiveExamState() {
    try { localStorage.removeItem(ACTIVE_EXAM_STORAGE_KEY); } catch (_) {}
  }

  function restoreActiveExamState() {
    try {
      const raw = localStorage.getItem(ACTIVE_EXAM_STORAGE_KEY);
      if (!raw) return false;
      const snap = JSON.parse(raw);
      if (!snap || snap.v !== 1 || !Array.isArray(snap.questions) || !snap.questions.length) {
        clearActiveExamState();
        return false;
      }
      // Expire abandoned snapshots older than 24 hours
      if (snap.savedAt && Date.now() - snap.savedAt > 24 * 60 * 60 * 1000) {
        clearActiveExamState();
        return false;
      }
      const ex = state.exam;
      const questions = hydrateExamVal(snap.questions);
      ex.questions = questions;
      ex.answers = Array.isArray(snap.answers) && snap.answers.length === questions.length
        ? snap.answers
        : questions.map(emptyAnswerFor);
      ex.checked = Array.isArray(snap.checked) && snap.checked.length === questions.length
        ? snap.checked
        : questions.map(() => false);
      ex.grades = Array.isArray(snap.grades) && snap.grades.length === questions.length
        ? hydrateExamVal(snap.grades)
        : questions.map(() => null);
      ex.attemptsUsed = Array.isArray(snap.attemptsUsed) && snap.attemptsUsed.length === questions.length
        ? snap.attemptsUsed
        : questions.map(() => 0);
      ex.flagged = Array.isArray(snap.flagged) && snap.flagged.length === questions.length
        ? snap.flagged
        : questions.map(() => false);
      ex.hintsOpen = Array.isArray(snap.hintsOpen) && snap.hintsOpen.length === questions.length
        ? snap.hintsOpen
        : questions.map(() => false);
      if (Array.isArray(snap.topics) && snap.topics.length) ex.topics = snap.topics;
      if (snap.subtypes && typeof snap.subtypes === "object") ex.subtypes = snap.subtypes;
      if (snap.difficulty) ex.difficulty = snap.difficulty;
      if (typeof snap.count === "number") ex.count = snap.count;
      if (typeof snap.timerMin === "number") ex.timerMin = snap.timerMin;
      if (typeof snap.maxAttempts === "number") ex.maxAttempts = snap.maxAttempts;
      if (snap.gradingMode) ex.gradingMode = snap.gradingMode;
      if (typeof snap.allowDocHints === "boolean") ex.allowDocHints = snap.allowDocHints;
      ex.isPracticeSession = Boolean(snap.isPracticeSession);
      ex.reviewingHistory = null;
      ex.confirmExit = false;
      ex.current = Math.max(0, Math.min(Number(snap.current) || 0, questions.length - 1));
      ex.elapsedSec = Math.max(0, Number(snap.elapsedSec) || 0);
      ex.startTime = Date.now() - ex.elapsedSec * 1000;
      ex.restoredNotice = true;
      if (snap.paused) {
        ex.paused = true;
        ex.open = false;
        ex.phase = "active";
        return true;
      }
      ex.paused = false;
      openExamOverlay("active");
      startExamTimer();
      return true;
    } catch (_) {
      clearActiveExamState();
      return false;
    }
  }

  function hideReloadGuardModal() {
    const existing = document.getElementById("reload-guard-backdrop");
    if (existing) existing.remove();
  }

  function showReloadGuardModal() {
    if (document.getElementById("reload-guard-backdrop")) return;
    const ex = state.exam;
    const isInProgress = (ex.phase === "active" || ex.paused) && ex.questions.length > 0;
    const desc = isInProgress
      ? `You have an exam in progress on Question ${ex.current + 1} of ${ex.questions.length}. Staying keeps your session uninterrupted, and your typed answers are auto-saved if you choose to reload.`
      : `You are currently in the MatrixLab Exam menu. Reloading will close this screen and return to the workbench.`;

    const wrap = document.createElement("div");
    wrap.id = "reload-guard-backdrop";
    wrap.className = "reload-guard-backdrop";
    wrap.setAttribute("role", "alertdialog");
    wrap.setAttribute("aria-modal", "true");
    wrap.setAttribute("aria-labelledby", "reload-guard-title");
    wrap.innerHTML = `
      <div class="reload-guard-dialog">
        <h2 class="reload-guard-title" id="reload-guard-title">Are you sure you want to reload?</h2>
        <p class="reload-guard-desc">${escapeHtml(desc)}</p>
        <div class="reload-guard-actions">
          <button type="button" class="btn" id="reload-guard-confirm">Reload page</button>
          <button type="button" class="btn btn-primary" id="reload-guard-stay">Stay in exam</button>
        </div>
      </div>
    `;
    wrap.addEventListener("click", ev => {
      if (ev.target === wrap || ev.target.closest("#reload-guard-stay")) {
        hideReloadGuardModal();
      } else if (ev.target.closest("#reload-guard-confirm")) {
        saveActiveExamState();
        allowIntentionalReload = true;
        hideReloadGuardModal();
        window.location.reload();
      }
    });
    document.body.appendChild(wrap);
    const stayBtn = document.getElementById("reload-guard-stay");
    if (stayBtn) stayBtn.focus();
  }

  function serializeExamVal(val) {
    if (val instanceof Frac) return { __frac: val.toStr() };
    if (typeof val === "bigint") return val.toString();
    if (Array.isArray(val)) return val.map(serializeExamVal);
    if (val && typeof val === "object") {
      const out = {};
      for (const [k, v] of Object.entries(val)) out[k] = serializeExamVal(v);
      return out;
    }
    return val;
  }

  function hydrateExamVal(val) {
    if (Array.isArray(val)) return val.map(hydrateExamVal);
    if (val && typeof val === "object") {
      if (typeof val.__frac === "string") return Frac.parse(val.__frac);
      const out = {};
      for (const [k, v] of Object.entries(val)) out[k] = hydrateExamVal(v);
      return out;
    }
    return val;
  }

  function loadExamHistory() {
    try {
      const raw = localStorage.getItem("matrixlab-exam-history");
      return raw ? JSON.parse(raw) : [];
    } catch (_) {
      return [];
    }
  }

  function saveExamAttempt(entry) {
    try {
      const list = loadExamHistory();
      list.unshift(entry);
      const trimmed = list.slice(0, 12);
      try {
        localStorage.setItem("matrixlab-exam-history", JSON.stringify(trimmed));
      } catch (_) {
        // If localStorage is tight, retain full snapshots on the 6 most recent attempts
        localStorage.setItem("matrixlab-exam-history", JSON.stringify(trimmed.slice(0, 6)));
      }
    } catch (_) {}
  }

  function openHistoricalExam(idx) {
    const list = loadExamHistory();
    const entry = list[idx];
    if (!entry || !entry.snapshot || !Array.isArray(entry.snapshot.questions)) return;
    const snap = hydrateExamVal(entry.snapshot);
    const ex = state.exam;
    stopExamTimer();
    ex.openTopicMenu = null;
    ex.confirmExit = false;
    ex.paused = false;
    ex.isPracticeSession = false;
    ex.sharedView = null;
    ex.shareUrl = "";
    ex.shareCopied = false;
    ex.questions = snap.questions;
    ex.answers = Array.isArray(snap.answers) ? snap.answers : snap.questions.map(emptyAnswerFor);
    ex.grades = Array.isArray(snap.grades) ? snap.grades : snap.questions.map((q, i) => E.gradeExamAnswer(q, ex.answers[i]));
    ex.checked = snap.questions.map(() => true);
    ex.flagged = snap.questions.map(() => false);
    ex.hintsOpen = snap.questions.map(() => false);
    ex.difficulty = snap.difficulty || entry.difficulty || ex.difficulty;
    ex.elapsedSec = typeof snap.elapsedSec === "number" ? snap.elapsedSec : 0;
    ex.reviewingHistory = {
      id: entry.id || idx,
      date: entry.date || "",
      time: entry.time || "",
      topics: entry.topics || "",
    };
    ex.phase = "summary";
    renderExamOverlay({ animateStage: true });
    const overlay = document.getElementById("exam-overlay");
    if (overlay) overlay.scrollTop = 0;
  }

  function renderRecentExamsCard(history, activeHistoryId = null) {
    if (!history.length) return "";
    return `
      <section class="card">
        <div class="card-header" style="margin-bottom:8px;">
          <div>
            <h2 class="card-title">Recent exams</h2>
            <p class="card-caption">Click any saved exam to open its full results screen, see right &amp; wrong answers, or train any question</p>
          </div>
          <button type="button" class="btn" data-exam-action="clear-history">Clear history</button>
        </div>
        <table class="data-table">
          <thead>
            <tr><th>Date</th><th>Topics</th><th>Difficulty</th><th style="text-align:right;">Score</th><th style="text-align:right;">Time</th><th style="text-align:right;"></th></tr>
          </thead>
          <tbody>
            ${history.map((h, idx) => {
              const hasSnap = Boolean(h.snapshot && Array.isArray(h.snapshot.questions));
              const isCurrent = activeHistoryId !== null && (h.id === activeHistoryId || idx === activeHistoryId);
              return `
              <tr class="history-row ${hasSnap ? "is-clickable" : ""}" ${hasSnap ? `data-exam-review-history="${idx}" tabindex="0" role="button" aria-label="Review ${escapeHtml(h.topics)} exam from ${escapeHtml(h.date)}"` : ""}>
                <td>${escapeHtml(h.date)}${h.time ? ` <span style="color:var(--text-muted);font-size:12px;">${escapeHtml(h.time)}</span>` : ""}</td>
                <td>${escapeHtml(h.topics)}</td>
                <td style="text-transform:capitalize;">${escapeHtml(h.difficulty)}</td>
                <td class="num">${h.score} / ${h.total} (${h.pct}%)</td>
                <td class="num">${escapeHtml(h.duration)}</td>
                <td class="num">
                  ${hasSnap
                    ? `<button type="button" class="btn" style="height:28px;padding:0 10px;font-size:12px;" data-exam-review-history="${idx}">${isCurrent ? "Viewing" : "Review →"}</button>`
                    : `<span style="color:var(--text-muted);font-size:12px;" title="Taken before exam review saving was enabled">Old record (no Qs saved)</span>`}
                </td>
              </tr>
              `;
            }).join("")}
          </tbody>
        </table>
      </section>
    `;
  }

  function formatDuration(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
  }

  function stopExamTimer() {
    if (examTimerId !== null) {
      clearInterval(examTimerId);
      examTimerId = null;
    }
  }

  function startExamTimer() {
    stopExamTimer();
    examTimerId = window.setInterval(() => {
      const ex = state.exam;
      if (!ex.open || ex.phase !== "active") { stopExamTimer(); return; }
      ex.elapsedSec = Math.floor((Date.now() - ex.startTime) / 1000);
      if (Date.now() - lastExamPersistTs >= 2000) saveActiveExamState();
      const timerEl = document.getElementById("exam-timer-val");
      if (ex.timerMin > 0) {
        const rem = ex.timerMin * 60 - ex.elapsedSec;
        if (timerEl) {
          timerEl.textContent = formatDuration(rem);
          timerEl.classList.toggle("warn", rem <= 60);
        }
        if (rem <= 0) {
          finishExam({ force: true });
        }
      } else if (timerEl) {
        timerEl.textContent = formatDuration(ex.elapsedSec);
      }
    }, 500);
  }

  function emptyAnswerFor(q) {
    if (q.answerType === "choice") return [[""]];
    if (q.answerType === "b_equation") return [[""]];
    if (q.answerType === "scalar") return [[""]];
    if (q.answerType === "pair") return [["", ""]];
    if (q.answerType === "vector") return [Array(q.expected.length).fill("")];
    if (q.answerType === "multi_matrix") {
      return q.expectedMatrices.map(sp =>
        Array.from({ length: sp.data.length }, () => Array(sp.data[0].length).fill(""))
      );
    }
    return Array.from({ length: q.expected.length }, () => Array(q.expected[0].length).fill(""));
  }

  function hasAnyInput(raw) {
    if (!Array.isArray(raw)) return String(raw || "").trim() !== "";
    return raw.some(item => hasAnyInput(item));
  }

  function openExamOverlay(phase = "setup") {
    state.exam.open = true;
    state.exam.phase = phase;
    state.exam.confirmExit = false;
    document.body.classList.add("exam-open");
    const el = document.getElementById("exam-overlay");
    el.hidden = false;
    el.classList.remove("entering");
    void el.offsetWidth;
    el.classList.add("entering");
    el.addEventListener("animationend", () => el.classList.remove("entering"), { once: true });
    renderExamOverlay();
  }

  function closeExamOverlay() {
    const wasShared = Boolean(state.exam.sharedView);
    stopExamTimer();
    if (!wasShared) clearActiveExamState();
    clearShareHash();
    hideReloadGuardModal();
    state.exam.open = false;
    state.exam.paused = false;
    state.exam.phase = "setup";
    state.exam.confirmExit = false;
    state.exam.restoredNotice = false;
    state.exam.sharedView = null;
    state.exam.shareUrl = "";
    state.exam.shareCopied = false;
    state.exam.questions = [];
    state.exam.answers = [];
    state.exam.checked = [];
    state.exam.grades = [];
    state.exam.attemptsUsed = [];
    state.exam.flagged = [];
    state.exam.hintsOpen = [];
    document.body.classList.remove("exam-open");
    const el = document.getElementById("exam-overlay");
    el.hidden = true;
    el.innerHTML = "";
  }

  const EXAM_COUNT_MIN = 1, EXAM_COUNT_MAX = 30;
  const EXAM_TIMER_MIN = 1, EXAM_TIMER_MAX = 120;
  const EXAM_ATTEMPTS_MIN = 1, EXAM_ATTEMPTS_MAX = 15;

  function clampInt(raw, lo, hi, fallback) {
    const cleaned = String(raw ?? "").trim().replace(/[^\d-]/g, "");
    const n = parseInt(cleaned, 10);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(lo, Math.min(hi, n));
  }

  function startExamSession(opts = null) {
    const ex = state.exam;
    const cfg = Array.isArray(opts) ? { topics: opts } : (opts && typeof opts === "object" ? opts : {});
    const isPractice = Boolean(cfg.isPracticeSession);
    const runTopics = cfg.topics && cfg.topics.length ? [...cfg.topics] : [...ex.topics];
    const runSubtypes = cfg.subtypes ? cfg.subtypes : ex.subtypes;
    const runDiff = cfg.difficulty || ex.difficulty;
    const runCount = clampInt(cfg.count !== undefined ? cfg.count : ex.count, EXAM_COUNT_MIN, EXAM_COUNT_MAX, 8);
    const runTimer = cfg.timerMin !== undefined
      ? (cfg.timerMin === 0 ? 0 : clampInt(cfg.timerMin, EXAM_TIMER_MIN, EXAM_TIMER_MAX, 20))
      : (ex.timerMin === 0 ? 0 : clampInt(ex.timerMin, EXAM_TIMER_MIN, EXAM_TIMER_MAX, 20));

    if (!isPractice) {
      ex.topics = runTopics;
      ex.count = runCount;
      ex.timerMin = runTimer;
      ex.difficulty = runDiff;
    } else {
      ex.gradingMode = cfg.gradingMode || "instant";
      ex.timerMin = runTimer;
      ex.allowDocHints = cfg.allowDocHints !== undefined ? cfg.allowDocHints : true;
      ex.difficulty = runDiff;
    }

    ex.isPracticeSession = isPractice;
    ex.reviewingHistory = null;
    ex.sharedView = null;
    ex.shareUrl = "";
    ex.shareCopied = false;
    clearShareHash();
    ex.openTopicMenu = null;
    ex.questions = E.generateExam({
      topics: runTopics,
      subtypes: runSubtypes,
      count: runCount,
      difficulty: runDiff,
    });
    ex.answers = ex.questions.map(emptyAnswerFor);
    ex.checked = ex.questions.map(() => false);
    ex.grades = ex.questions.map(() => null);
    ex.attemptsUsed = ex.questions.map(() => 0);
    ex.flagged = ex.questions.map(() => false);
    ex.hintsOpen = ex.questions.map(() => false);
    ex.current = 0;
    ex.startTime = Date.now();
    ex.elapsedSec = 0;
    ex.confirmExit = false;
    ex.restoredNotice = false;
    ex.validationError = null;
    ex.phase = "active";
    saveActiveExamState();
    startExamTimer();
    renderExamOverlay({ animateStage: true });
  }

  function checkCurrentQuestion() {
    const ex = state.exam;
    const i = ex.current;
    if (ex.checked[i]) return;
    const q = ex.questions[i];
    const invalid = findInvalidNumericEntries(q.answerType, ex.answers[i], "exam");
    if (invalid) {
      ex.validationError = { qIdx: i, keys: invalid.keys, message: invalid.message };
      renderExamOverlay();
      if (invalid.firstSelector) {
        const badEl = document.getElementById("exam-overlay").querySelector(invalid.firstSelector);
        if (badEl) { badEl.focus(); badEl.select(); }
      }
      return;
    }
    ex.validationError = null;
    const g = E.gradeExamAnswer(q, ex.answers[i]);
    ex.grades[i] = g;
    const extraAtt = Number(ex.maxAttempts) || 0;
    if (extraAtt > 0) {
      const totalTries = extraAtt + 1;
      ex.attemptsUsed[i] = (ex.attemptsUsed[i] || 0) + 1;
      if (g.correct || ex.attemptsUsed[i] >= totalTries) {
        ex.checked[i] = true;
      } else {
        ex.checked[i] = false;
      }
    } else {
      ex.checked[i] = true;
    }
    saveActiveExamState();
    renderExamOverlay();
  }

  function finishExam(opts = {}) {
    const ex = state.exam;
    if (!opts.force) {
      for (let i = 0; i < ex.questions.length; i++) {
        if (ex.checked[i]) continue;
        const invalid = findInvalidNumericEntries(ex.questions[i].answerType, ex.answers[i], "exam");
        if (invalid) {
          ex.current = i;
          ex.validationError = { qIdx: i, keys: invalid.keys, message: invalid.message };
          renderExamOverlay({ animateStage: true });
          if (invalid.firstSelector) {
            const badEl = document.getElementById("exam-overlay").querySelector(invalid.firstSelector);
            if (badEl) { badEl.focus(); badEl.select(); }
          }
          return;
        }
      }
    }
    ex.validationError = null;
    stopExamTimer();
    clearActiveExamState();
    hideReloadGuardModal();
    ex.elapsedSec = Math.floor((Date.now() - ex.startTime) / 1000);
    for (let i = 0; i < ex.questions.length; i++) {
      if (!ex.checked[i]) {
        ex.grades[i] = E.gradeExamAnswer(ex.questions[i], ex.answers[i]);
        ex.checked[i] = true;
      }
    }
    const right = ex.grades.filter(g => g && g.correct).length;
    const total = ex.questions.length;
    const usedTopics = [...new Set(ex.questions.map(q => q.topic))];
    const topicLabel = usedTopics.length === E.EXAM_TOPICS.length
      ? "Mixed (all topics)"
      : usedTopics.map(id => (E.EXAM_TOPICS.find(t => t.id === id) || {}).name || id).join(", ");
    const completedDate = new Date().toLocaleDateString(undefined, { month: "short", day: "numeric" });
    const completedTime = new Date().toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
    saveExamAttempt({
      id: `ex_${Date.now()}`,
      date: completedDate,
      time: completedTime,
      topics: topicLabel,
      difficulty: ex.difficulty,
      score: right,
      total,
      pct: Math.round((right / Math.max(1, total)) * 100),
      duration: formatDuration(ex.elapsedSec),
      elapsedSec: ex.elapsedSec,
      snapshot: {
        questions: serializeExamVal(ex.questions),
        answers: ex.answers,
        grades: serializeExamVal(ex.grades),
        topics: usedTopics,
        difficulty: ex.difficulty,
        elapsedSec: ex.elapsedSec,
      },
    });
    ex.lastCompletedMeta = { date: completedDate, time: completedTime };
    ex.reviewingHistory = null;
    ex.sharedView = null;
    ex.shareUrl = "";
    ex.shareCopied = false;
    ex.phase = "summary";
    ex.confirmExit = false;
    renderExamOverlay({ animateStage: true });
  }

  function openExamQuestionInWorkspace(q) {
    if (!q || !q.solverPayload) return;
    const p = q.solverPayload;
    closeExamOverlay();
    if (p.mode === "inverse" || p.mode === "elimination" || p.mode === "determinant") {
      state.n = p.A.length;
      state.A = p.A.map(r => r.map(v => v.toStr()));
      if (p.b) state.b = p.b.map(v => v.toStr());
      else state.b = resizeVec(state.b, state.n);
      state.gjStep = 0; state.elimStep = 0; state.cofCell = [0, 0]; state.detExpIdx = 0;
      if (p.tab) state.detTab = p.tab;
      if (p.invTab) state.invTab = p.invTab;
      state.mode = p.mode;
    } else if (p.mode === "rref") {
      const mat = p.rrefA || p.subA || p.A;
      state.rrefM = mat.length; state.rrefN = mat[0].length;
      state.rrefA = mat.map(r => r.map(v => typeof v === "string" ? v : v.toStr()));
      state.rrefAug = Boolean(p.rrefAug && p.rrefB);
      state.rrefB = p.rrefB ? p.rrefB.map(v => typeof v === "string" ? v : v.toStr()) : Array(state.rrefM).fill("0");
      state.rrefStep = 0;
      if (p.rrefTab) state.rrefTab = p.rrefTab;
      state.mode = "rref";
    } else if (p.mode === "eigen") {
      const mat = p.A;
      state.eigN = mat.length === 3 ? 3 : 2;
      state.eigA = mat.slice(0, state.eigN).map(r => r.slice(0, state.eigN).map(v => typeof v === "string" ? v : v.toStr()));
      state.eigTab = "derivation";
      state.mode = "eigen";
    } else if (p.mode === "subspaces") {
      state.subM = p.subA.length; state.subN = p.subA[0].length;
      state.subA = p.subA.map(r => r.map(v => v.toStr()));
      state.mode = "subspaces";
    } else if (p.mode === "operations") {
      state.opM = p.opA.length; state.opK = p.opA[0].length; state.opP = p.opB[0].length;
      state.opA = p.opA.map(r => r.map(v => v.toStr()));
      state.opB = p.opB.map(r => r.map(v => v.toStr()));
      state.opHover = p.hover || [0, 0];
      state.opTab = "AB";
      state.mode = "operations";
    } else if (p.mode === "vectors") {
      if (p.u && p.v) {
        state.vecDim = Math.max(2, Math.min(4, p.dim || p.u.length));
        state.vecU = p.u.slice(0, state.vecDim).map(v => v.toStr());
        state.vecV = p.v.slice(0, state.vecDim).map(v => v.toStr());
      }
      if (p.triP) state.triP = p.triP.map(pt => pt.map(v => v.toStr()));
      if (p.boxO && p.boxE) {
        state.boxO = p.boxO.map(v => v.toStr());
        state.boxE = p.boxE.map(pt => pt.map(v => v.toStr()));
      }
      state.mode = "vectors";
    }
    if (window.location.hash !== "#" + state.mode) history.replaceState(null, "", "#" + state.mode);
    render({ animate: true });
  }

  function renderExamTopbar() {
    const ex = state.exam;
    let centerHtml = "";
    if (ex.phase === "active") {
      const timeStr = ex.timerMin > 0 ? formatDuration(ex.timerMin * 60 - ex.elapsedSec) : formatDuration(ex.elapsedSec);
      const isWarn = ex.timerMin > 0 && (ex.timerMin * 60 - ex.elapsedSec) <= 60;
      centerHtml = `
        <div style="display:flex;align-items:center;gap:12px;">
          <span class="stat-label" style="font-family:var(--font-mono);">Question ${ex.current + 1} / ${ex.questions.length}</span>
          <span class="exam-timer ${isWarn ? "warn" : ""}" id="exam-timer-val">${timeStr}</span>
        </div>
      `;
    }

    const isLocked = ex.phase === "active" && !ex.allowDocHints && !ex.isPracticeSession;

    const exitControl = isLocked
      ? ""
      : (ex.confirmExit
          ? `<div style="display:flex;align-items:center;gap:8px;">
               <button class="btn" data-exam-action="cancel-exit">Keep going</button>
               <button class="btn btn-primary" data-exam-action="force-exit">Confirm exit</button>
             </div>`
          : `<button class="btn" data-exam-action="exit">Exit exam</button>`);

    const brandHtml = isLocked
      ? `<div class="exam-brand">
           <div class="brand-mark">[A]</div>
           <span class="page-title">MatrixLab · Exam</span>
         </div>`
      : `<button type="button" class="exam-brand" data-exam-action="exit" aria-label="Return to MatrixLab home">
           <div class="brand-mark">[A]</div>
           <span class="page-title">MatrixLab · Exam</span>
         </button>`;

    return `
      <header class="exam-topbar">
        ${brandHtml}
        ${centerHtml}
        <div class="topbar-actions">
          <div class="segmented" role="group" aria-label="Number display format">
            <button class="seg-btn ${!state.decimal ? "active" : ""}" data-exam-fmt="frac">Exact p/q</button>
            <button class="seg-btn ${state.decimal ? "active" : ""}" data-exam-fmt="dec">Decimal</button>
          </div>
          <button class="btn btn-icon theme-toggle-btn" data-exam-action="toggle-theme" title="Toggle light or dark theme" aria-label="Toggle theme">
            <svg class="icon-moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
            <svg class="icon-sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>
          </button>
          ${exitControl}
        </div>
      </header>
    `;
  }

  function renderRulerSlider({ kind, value, min, max, tickStep, majorStep, unit }) {
    const pct = ((value - min) / (max - min)) * 100;
    const ticks = [];
    // Always include min, then every tickStep up to max
    const marks = [min];
    for (let v = tickStep; v <= max; v += tickStep) {
      if (v > min) marks.push(v);
    }
    if (marks[marks.length - 1] !== max) marks.push(max);

    for (const v of marks) {
      const pos = ((v - min) / (max - min)) * 100;
      const isMajor = v === min || v === max || v % majorStep === 0;
      const isAt = Math.abs(v - value) < (tickStep === 1 ? 0.5 : tickStep / 2);
      const isPassed = v <= value;
      const cls = ["ruler-tick"];
      if (isMajor) cls.push("major");
      if (isPassed) cls.push("passed");
      if (isAt) cls.push("at-needle");
      const lbl = isMajor ? `<span class="ruler-tick-label" data-ruler-snap="${kind}:${v}">${v}</span>` : "";
      ticks.push(`<span class="${cls.join(" ")}" data-tick-val="${v}" style="left:${pos.toFixed(3)}%;">${lbl}</span>`);
    }

    return `
      <div class="custom-slider-row" data-ruler-wrap="${kind}">
        <div class="ruler-head">
          <div class="ruler-readout">
            <span class="ruler-live-val" data-ruler-val="${kind}">${value}</span>
            <span class="custom-unit">${escapeHtml(unit)}</span>
          </div>
          <div class="ruler-stepper">
            <button type="button" class="ruler-step-btn" data-ruler-step="${kind}:-1" aria-label="Decrease ${kind}">−</button>
            <input type="text" inputmode="numeric" class="custom-num-input" value="${value}" data-exam-num="${kind}" aria-label="Custom ${kind} value">
            <button type="button" class="ruler-step-btn" data-ruler-step="${kind}:1" aria-label="Increase ${kind}">+</button>
          </div>
        </div>
        <div class="ruler-track-area" data-ruler-track="${kind}" data-min="${min}" data-max="${max}" data-tick-step="${tickStep}" tabindex="0" role="slider" aria-label="Custom ${kind}" aria-valuemin="${min}" aria-valuemax="${max}" aria-valuenow="${value}">
          <div class="ruler-rail">
            <div class="ruler-fill" data-ruler-fill="${kind}" style="width:${pct.toFixed(3)}%;"></div>
          </div>
          <div class="ruler-needle" data-ruler-needle="${kind}" style="left:${pct.toFixed(3)}%;"></div>
          <div class="ruler-ticks" data-ruler-ticks="${kind}">${ticks.join("")}</div>
        </div>
      </div>
    `;
  }

  function updateRulerDOM(exHost, kind, val, pulse = true) {
    const min = kind === "count" ? EXAM_COUNT_MIN : (kind === "timer" ? EXAM_TIMER_MIN : EXAM_ATTEMPTS_MIN);
    const max = kind === "count" ? EXAM_COUNT_MAX : (kind === "timer" ? EXAM_TIMER_MAX : EXAM_ATTEMPTS_MAX);
    const tickStep = kind === "timer" ? 5 : 1;
    const fallback = kind === "count" ? 8 : (kind === "timer" ? 20 : 3);
    const safeVal = clampInt(val, min, max, fallback);
    const prev = kind === "count" ? state.exam.count : (kind === "timer" ? state.exam.timerMin : state.exam.maxAttempts);

    if (kind === "count") state.exam.count = safeVal;
    else if (kind === "timer") state.exam.timerMin = safeVal;
    else state.exam.maxAttempts = safeVal;

    const pct = ((safeVal - min) / (max - min)) * 100;
    const fill = exHost.querySelector(`[data-ruler-fill="${kind}"]`);
    const needle = exHost.querySelector(`[data-ruler-needle="${kind}"]`);
    const valEl = exHost.querySelector(`[data-ruler-val="${kind}"]`);
    const numInput = exHost.querySelector(`input[data-exam-num="${kind}"]`);
    const track = exHost.querySelector(`[data-ruler-track="${kind}"]`);
    const ticksHost = exHost.querySelector(`[data-ruler-ticks="${kind}"]`);
    const unitEl = exHost.querySelector(`[data-ruler-wrap="${kind}"] .custom-unit`);

    if (fill) fill.style.width = `${pct.toFixed(3)}%`;
    if (needle) needle.style.left = `${pct.toFixed(3)}%`;
    if (valEl) valEl.textContent = String(safeVal);
    if (numInput && document.activeElement !== numInput) numInput.value = String(safeVal);
    if (track) track.setAttribute("aria-valuenow", String(safeVal));
    if (unitEl) {
      if (kind === "count") unitEl.textContent = safeVal === 1 ? "question" : "questions";
      else if (kind === "timer") unitEl.textContent = safeVal === 1 ? "minute" : "minutes";
      else unitEl.textContent = safeVal === 1 ? "extra attempt" : "extra attempts";
    }

    if (ticksHost) {
      ticksHost.querySelectorAll(".ruler-tick").forEach(tk => {
        const tv = Number(tk.dataset.tickVal);
        tk.classList.toggle("passed", tv <= safeVal);
        tk.classList.toggle("at-needle", Math.abs(tv - safeVal) < (tickStep === 1 ? 0.5 : tickStep / 2));
      });
    }

    if (pulse && safeVal !== prev) {
      if (valEl) {
        valEl.classList.remove("tick-pop");
        void valEl.offsetWidth;
        valEl.classList.add("tick-pop");
        clearTimeout(valEl._popT);
        valEl._popT = setTimeout(() => valEl.classList.remove("tick-pop"), 95);
      }
      if (needle) {
        needle.classList.remove("tick-kick");
        void needle.offsetWidth;
        needle.classList.add("tick-kick");
        clearTimeout(needle._kickT);
        needle._kickT = setTimeout(() => needle.classList.remove("tick-kick"), 95);
      }
    }

    if (kind === "count") {
      const hint = document.getElementById("exam-count-hint");
      if (hint) hint.textContent = `${safeVal} exact integer question${safeVal === 1 ? "" : "s"} balanced across your selected topics`;
    } else if (kind === "timer") {
      const hint = document.getElementById("exam-timer-hint");
      if (hint) hint.textContent = `Counts down from ${safeVal} minute${safeVal === 1 ? "" : "s"} and submits automatically at 00:00`;
    } else {
      const hint = document.getElementById("exam-attempts-hint");
      if (hint) hint.textContent = `Done until right — 1 initial check + ${safeVal} extra attempt${safeVal === 1 ? "" : "s"} (${safeVal + 1} total tries). Hides the solution until solved or all retries are used.`;
    }
  }

  const CHECK_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 13l4 4L19 7"/></svg>`;
  const CHEV_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>`;

  function syncTopicSetupUI() {
    const exHost = document.getElementById("exam-overlay");
    if (!exHost) return;
    const ex = state.exam;
    const totalAllSubtypes = E.EXAM_TOPICS.reduce((acc, t) => acc + t.subtypes.length, 0);
    const activeSubtypeCount = ex.topics.reduce((acc, tid) => {
      const t = E.EXAM_TOPICS.find(x => x.id === tid);
      if (!t) return acc;
      const chosen = ex.subtypes[tid] || t.subtypes.map(s => s.id);
      return acc + chosen.length;
    }, 0);
    const allSelected = ex.topics.length === E.EXAM_TOPICS.length && activeSubtypeCount === totalAllSubtypes;

    const titleEl = exHost.querySelector("[data-exam-topics-title]");
    if (titleEl) titleEl.textContent = `Topics (${ex.topics.length} of ${E.EXAM_TOPICS.length} selected · ${activeSubtypeCount} question types)`;
    const resetBtn = exHost.querySelector('[data-exam-action="select-all-topics"]');
    if (resetBtn) resetBtn.textContent = allSelected ? "All types active" : "Reset all (mixed)";

    E.EXAM_TOPICS.forEach(t => {
      const wrap = exHost.querySelector(`[data-topic-wrap="${t.id}"]`);
      if (!wrap) return;
      const sel = ex.topics.includes(t.id);
      const chosen = ex.subtypes[t.id] || t.subtypes.map(s => s.id);
      const isAll = sel && chosen.length === t.subtypes.length;
      const isFiltered = sel && chosen.length < t.subtypes.length;
      const isOpen = ex.openTopicMenu === t.id;

      const chip = wrap.querySelector(".topic-chip");
      if (chip) chip.classList.toggle("selected", sel);

      const mark = wrap.querySelector("[data-topic-mark]");
      if (mark) {
        mark.textContent = sel ? "✓" : "";
        mark.style.color = sel ? "var(--accent)" : "var(--text-muted)";
      }

      const trig = wrap.querySelector(`[data-exam-menu="${t.id}"]`);
      if (trig) {
        trig.classList.toggle("filtered", isFiltered);
        trig.classList.toggle("open", isOpen);
        trig.setAttribute("aria-expanded", isOpen ? "true" : "false");
        const labelSpan = trig.querySelector("[data-trigger-label]");
        if (labelSpan) {
          labelSpan.textContent = !sel
            ? `Choose from ${t.subtypes.length} types`
            : (isAll ? `All ${t.subtypes.length} types` : `${chosen.length} of ${t.subtypes.length} types`);
        }
      }

      const dd = wrap.querySelector(".topic-dropdown");
      if (dd) {
        dd.classList.toggle("open", isOpen);
        dd.setAttribute("aria-hidden", isOpen ? "false" : "true");
        const masterChk = dd.querySelector(`[data-exam-sub-all="${t.id}"] .dd-check`);
        if (masterChk) {
          masterChk.classList.toggle("checked", isAll);
          masterChk.innerHTML = isAll ? CHECK_SVG : "";
        }
        t.subtypes.forEach(s => {
          const checked = sel && chosen.includes(s.id);
          const chk = dd.querySelector(`[data-exam-sub="${t.id}:${s.id}"] .dd-check`);
          if (chk) {
            chk.classList.toggle("checked", checked);
            chk.innerHTML = checked ? CHECK_SVG : "";
          }
        });
      }
    });
  }

  function renderExamSetup() {
    const ex = state.exam;
    const totalAllSubtypes = E.EXAM_TOPICS.reduce((acc, t) => acc + t.subtypes.length, 0);
    const activeSubtypeCount = ex.topics.reduce((acc, tid) => {
      const t = E.EXAM_TOPICS.find(x => x.id === tid);
      if (!t) return acc;
      const chosen = ex.subtypes[tid] || t.subtypes.map(s => s.id);
      return acc + chosen.length;
    }, 0);
    const allSelected = ex.topics.length === E.EXAM_TOPICS.length && activeSubtypeCount === totalAllSubtypes;
    const history = loadExamHistory();

    const topicChips = E.EXAM_TOPICS.map(t => {
      const sel = ex.topics.includes(t.id);
      const chosen = ex.subtypes[t.id] || t.subtypes.map(s => s.id);
      const isAll = sel && chosen.length === t.subtypes.length;
      const isFiltered = sel && chosen.length < t.subtypes.length;
      const isOpen = ex.openTopicMenu === t.id;
      const triggerText = !sel
        ? `Choose from ${t.subtypes.length} types`
        : (isAll ? `All ${t.subtypes.length} types` : `${chosen.length} of ${t.subtypes.length} types`);

      const dropdownHtml = `
        <div class="topic-dropdown ${isOpen ? "open" : ""}" role="menu" aria-hidden="${isOpen ? "false" : "true"}" aria-label="${escapeHtml(t.name)} question types">
          <button type="button" class="topic-dd-item master" data-exam-sub-all="${t.id}">
            <span class="dd-check ${isAll ? "checked" : ""}">${isAll ? CHECK_SVG : ""}</span>
            <span>All ${t.subtypes.length} types</span>
          </button>
          <div class="topic-dd-divider"></div>
          ${t.subtypes.map(s => {
            const checked = sel && chosen.includes(s.id);
            return `
              <button type="button" class="topic-dd-item" data-exam-sub="${t.id}:${s.id}">
                <span class="dd-check ${checked ? "checked" : ""}">${checked ? CHECK_SVG : ""}</span>
                <span>${escapeHtml(s.label)}</span>
              </button>
            `;
          }).join("")}
        </div>
      `;

      return `
        <div class="topic-card-wrap" data-topic-wrap="${t.id}">
          <div class="topic-chip ${sel ? "selected" : ""}">
            <button type="button" class="topic-chip-main" data-exam-topic="${t.id}">
              <span class="topic-chip-head">
                <span>${escapeHtml(t.name)}</span>
                <span data-topic-mark style="font-family:var(--font-mono);font-size:12px;color:${sel ? "var(--accent)" : "var(--text-muted)"};">${sel ? "✓" : ""}</span>
              </span>
              <span class="topic-chip-meta">${escapeHtml(t.section)}</span>
            </button>
            <button type="button" class="topic-sub-trigger ${isFiltered ? "filtered" : ""} ${isOpen ? "open" : ""}" data-exam-menu="${t.id}" aria-expanded="${isOpen ? "true" : "false"}">
              <span data-trigger-label>${triggerText}</span>
              ${CHEV_SVG}
            </button>
          </div>
          ${dropdownHtml}
        </div>
      `;
    }).join("");

    const historyHtml = renderRecentExamsCard(history);

    return `
      <div class="exam-stage">
        <div>
          <h1 class="exam-heading">Configure your exam</h1>
          <p class="exam-lead">Choose mixed topics or open any topic menu to pick exact question types. Every inverse and linear system is algebraically verified before starting.</p>
        </div>

        <section class="card" style="display:flex;flex-direction:column;gap:20px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
            <div>
              <h2 class="card-title" data-exam-topics-title>Topics (${ex.topics.length} of ${E.EXAM_TOPICS.length} selected · ${activeSubtypeCount} question types)</h2>
              <p class="card-caption">Click a card to toggle the chapter, or open its dropdown to filter exact sub-types</p>
            </div>
            <button class="btn" data-exam-action="select-all-topics">${allSelected ? "All types active" : "Reset all (mixed)"}</button>
          </div>
          <div class="topic-grid">${topicChips}</div>

          <div class="exam-config-row">
            <div class="config-group">
              <span class="config-label">Difficulty</span>
              <div class="segmented" role="group" aria-label="Exam difficulty">
                ${["easy", "normal", "hard", "extreme"].map(df => `<button class="seg-btn ${ex.difficulty === df ? "active" : ""}" data-exam-diff="${df}" style="text-transform:capitalize;">${df}</button>`).join("")}
              </div>
              <span class="config-hint">${escapeHtml(DIFF_NOTES[ex.difficulty])}</span>
            </div>

            <div class="config-group">
              <span class="config-label">Number of questions</span>
              <div class="segmented" role="group" aria-label="Question count">
                ${[5, 8, 12].map(n => `<button class="seg-btn ${!ex.customCountOpen && ex.count === n ? "active" : ""}" data-exam-count="${n}">${n}</button>`).join("")}
                <button class="seg-btn ${ex.customCountOpen ? "active" : ""}" data-exam-count-custom="1">Custom</button>
              </div>
              ${ex.customCountOpen ? renderRulerSlider({
                kind: "count",
                value: ex.count,
                min: EXAM_COUNT_MIN,
                max: EXAM_COUNT_MAX,
                tickStep: 1,
                majorStep: 5,
                unit: ex.count === 1 ? "question" : "questions",
              }) : ""}
              <span class="config-hint" id="exam-count-hint">${ex.count} exact integer question${ex.count === 1 ? "" : "s"} balanced across your selected topics</span>
            </div>
          </div>

          <div class="exam-config-row">
            <div class="config-group">
              <span class="config-label">Feedback style</span>
              <div class="segmented" role="group" aria-label="Grading style">
                <button class="seg-btn ${ex.gradingMode === "instant" ? "active" : ""}" data-exam-grading="instant">Step-by-step</button>
                <button class="seg-btn ${ex.gradingMode === "end" ? "active" : ""}" data-exam-grading="end">Grade at end</button>
              </div>
              <span class="config-hint">${ex.gradingMode === "instant" ? "Check each question immediately and see the exact derivation before moving on" : "Navigate freely between all questions and grade everything together at the end"}</span>
            </div>

            <div class="config-group">
              <span class="config-label">Timer</span>
              <div class="segmented" role="group" aria-label="Exam timer">
                <button class="seg-btn ${!ex.customTimerOpen && ex.timerMin === 0 ? "active" : ""}" data-exam-timer="0">No limit</button>
                <button class="seg-btn ${!ex.customTimerOpen && ex.timerMin === 15 ? "active" : ""}" data-exam-timer="15">15 min</button>
                <button class="seg-btn ${!ex.customTimerOpen && ex.timerMin === 30 ? "active" : ""}" data-exam-timer="30">30 min</button>
                <button class="seg-btn ${ex.customTimerOpen ? "active" : ""}" data-exam-timer-custom="1">Custom</button>
              </div>
              ${ex.customTimerOpen ? renderRulerSlider({
                kind: "timer",
                value: ex.timerMin || 20,
                min: EXAM_TIMER_MIN,
                max: EXAM_TIMER_MAX,
                tickStep: 5,
                majorStep: 30,
                unit: (ex.timerMin || 20) === 1 ? "minute" : "minutes",
              }) : ""}
              <span class="config-hint" id="exam-timer-hint">${ex.timerMin === 0 ? "Tracks elapsed time quietly without cutting you off" : `Counts down from ${ex.timerMin} minute${ex.timerMin === 1 ? "" : "s"} and submits automatically at 00:00`}</span>
            </div>
          </div>

          <div class="exam-config-row">
            <div class="config-group">
              <span class="config-label">Exam hints</span>
              <div class="segmented" role="group" aria-label="Exam hints during exam">
                <button type="button" class="seg-btn ${ex.allowDocHints ? "active" : ""}" data-exam-doc-hints="on">On</button>
                <button type="button" class="seg-btn ${!ex.allowDocHints ? "active" : ""}" data-exam-doc-hints="off">Off</button>
              </div>
              <span class="config-hint">${ex.allowDocHints ? "Show Hint button, method guides, question badges, and in-question hints (like det(A), free variables, and shortcuts)" : "Closed-book mode — hides Hint, documentation links, topic badges, in-question giveaways, and exit controls until you finish"}</span>
            </div>

            <div class="config-group">
              <span class="config-label">Extra attempts per question</span>
              <div class="segmented" role="group" aria-label="Extra attempts per question">
                <button type="button" class="seg-btn ${!ex.customAttemptsOpen && ex.maxAttempts === 0 ? "active" : ""}" data-exam-attempts="0">Off</button>
                ${[1, 3, 5].map(n => `<button type="button" class="seg-btn ${!ex.customAttemptsOpen && ex.maxAttempts === n ? "active" : ""}" data-exam-attempts="${n}">${n}</button>`).join("")}
                <button type="button" class="seg-btn ${ex.customAttemptsOpen ? "active" : ""}" data-exam-attempts-custom="1">Custom</button>
              </div>
              ${ex.customAttemptsOpen ? renderRulerSlider({
                kind: "attempts",
                value: ex.maxAttempts || 3,
                min: EXAM_ATTEMPTS_MIN,
                max: EXAM_ATTEMPTS_MAX,
                tickStep: 1,
                majorStep: 5,
                unit: (ex.maxAttempts || 3) === 1 ? "extra attempt" : "extra attempts",
              }) : ""}
              <span class="config-hint" id="exam-attempts-hint">${ex.maxAttempts === 0
                ? "Off — 1 try per question (shows answer immediately on wrong check)"
                : `Done until right — 1 initial check + ${ex.maxAttempts} extra attempt${ex.maxAttempts === 1 ? "" : "s"} (${ex.maxAttempts + 1} total tries). Hides the solution until solved or all retries are used.`}</span>
            </div>
          </div>

          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding-top:16px;border-top:1px solid var(--hairline);flex-wrap:wrap;">
            <span class="config-hint">Tip: enter exact fractions like <code style="font-family:var(--font-mono);">1/3</code> or <code style="font-family:var(--font-mono);">-2/5</code>; use <code style="font-family:var(--font-mono);">Tab</code> and arrow keys across matrix cells</span>
            <button class="btn btn-primary btn-lg" data-exam-action="start">Start exam</button>
          </div>
        </section>

        ${historyHtml}
      </div>
    `;
  }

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
      return `<div class="mono-block">${formatMathHtml(q.answerLabels[0])} = ${escapeHtml(v0)}  ·  ${formatMathHtml(q.answerLabels[1])} = ${escapeHtml(v1)}</div>`;
    }
    if (q.answerType === "vector") {
      const vec = (raw && raw[0]) || [];
      const colGrid = vec.map(v => [v]);
      const colStates = showDiff && grade.cellStates[0] ? grade.cellStates[0].map(st => [st]) : null;
      return renderRawMatrix(colGrid, { label: q.answerLabel || "x", cellStates: colStates, showDiff });
    }
    if (q.answerType === "multi_matrix") {
      return q.expectedMatrices.map((sp, k) => {
        const mat = (raw && raw[k]) || sp.data.map(r => r.map(() => ""));
        const mStates = showDiff && grade.cellStates[k] ? grade.cellStates[k] : null;
        if (sp.isScalar && sp.data.length === 1 && sp.data[0].length === 1) {
          const val = (mat[0] && mat[0][0] !== undefined && String(mat[0][0]).trim() !== "") ? String(mat[0][0]).trim() : "—";
          const badCls = (showDiff && mStates && mStates[0] && mStates[0][0] === false) ? " is-neg-text" : "";
          return `<div class="mono-block${badCls}">${formatMathHtml(sp.label)} = ${escapeHtml(val)}</div>`;
        }
        return renderRawMatrix(mat, { label: sp.label, cellStates: mStates, showDiff });
      }).join("");
    }
    return renderRawMatrix(raw, { label: q.answerLabel || "Answer", cellStates: showDiff ? grade.cellStates : null, showDiff });
  }

  function renderExpectedSolution(q) {
    if (q.answerType === "choice") {
      const match = (q.choices || []).find(c => (typeof c === "string" ? c : c.id) === q.expected);
      const lbl = match ? (typeof match === "string" ? match : match.label) : String(q.expected);
      return `<div class="mono-block">${formatMathHtml(lbl)}</div>`;
    }
    if (q.answerType === "b_equation") {
      const txt = q.expectedText || E.formatBExprFrac(q.expected);
      return `<div class="mono-block" style="font-size:15px;">${renderLatexSnippet(txt)}</div>`;
    }
    if (q.answerType === "scalar") {
      return `<div class="mono-block">${formatMathHtml(q.answerLabel || "Answer")} = ${escapeHtml(fmt(q.expected))}</div>`;
    }
    if (q.answerType === "pair") {
      return `<div class="mono-block">${formatMathHtml(q.answerLabels[0])} = ${escapeHtml(fmt(q.expected[0]))}  ·  ${formatMathHtml(q.answerLabels[1])} = ${escapeHtml(fmt(q.expected[1]))}</div>`;
    }
    if (q.answerType === "vector") {
      return renderVector(q.expected, q.answerLabel || "x");
    }
    if (q.answerType === "multi_matrix") {
      return q.expectedMatrices.map(sp =>
        sp.isScalar
          ? `<div class="mono-block">${formatMathHtml(sp.label)} = ${escapeHtml(fmt(sp.data[0][0]))}</div>`
          : renderMatrix(sp.data, { label: sp.label })
      ).join("");
    }
    return renderMatrix(q.expected, { label: q.answerLabel || "Answer" });
  }

  function renderExamAnswerInputs(q, raw, checked, grade, invalidKeys = null) {
    const ro = checked ? "readonly" : "";
    const showCellState = Boolean(grade && grade.cellStates);
    const cellCls = (key, okState) => {
      if (invalidKeys && invalidKeys.has(key)) return "mat-cell-input invalid-fmt";
      if (showCellState) return okState ? "mat-cell-input correct" : "mat-cell-input wrong";
      return "mat-cell-input";
    };
    if (q.answerType === "choice") {
      const picked = (raw && raw[0] && raw[0][0]) || "";
      const btns = (q.choices || []).map(c => {
        const cid = typeof c === "string" ? c : c.id;
        const clbl = typeof c === "string" ? c : c.label;
        const isSel = picked === cid;
        const cls = ["choice-btn"];
        if (checked && grade) {
          if (isSel) cls.push(grade.correct ? "correct" : "wrong");
          else if (cid === q.expected) cls.push("correct");
        } else if (showCellState && isSel && !grade.correct) {
          cls.push("wrong");
        } else if (isSel) {
          cls.push("selected");
        }
        return `<button type="button" class="${cls.join(" ")}" data-exam-choice="${escapeHtml(cid)}" ${checked ? "disabled" : ""}><span class="choice-radio" aria-hidden="true"></span><span>${formatMathHtml(clbl)}</span></button>`;
      }).join("");
      const gridCls = (q.choices || []).length === 3 ? "choice-grid cols-3" : ((q.choices || []).length === 4 ? "choice-grid cols-2-wide" : "choice-grid");
      return `<div class="${gridCls}" role="radiogroup" aria-label="Answer choice">${btns}</div>`;
    }
    if (q.answerType === "multi_matrix") {
      const blocks = q.expectedMatrices.map((sp, k) => {
        const m = sp.data.length, n = sp.data[0].length;
        if (sp.isScalar && m === 1 && n === 1) {
          const val = (raw && raw[k] && raw[k][0] && raw[k][0][0]) || "";
          const cls = cellCls(`${k}:0:0`, showCellState && grade.cellStates[k][0][0]);
          return `<div class="mat-wrap"><span class="mat-label">${formatMathHtml(sp.label)} =</span><input type="text" class="${cls}" style="width:68px;" data-exam-mcell="${k}:0:0" value="${escapeHtml(val)}" aria-label="${sp.label}" ${ro}></div>`;
        }
        const cells = [];
        for (let i = 0; i < m; i++) {
          for (let j = 0; j < n; j++) {
            const val = (raw && raw[k] && raw[k][i] && raw[k][i][j]) || "";
            const cls = cellCls(`${k}:${i}:${j}`, showCellState && grade.cellStates[k][i][j]);
            cells.push(`<input type="text" class="${cls}" style="width:48px;" data-exam-mcell="${k}:${i}:${j}" value="${escapeHtml(val)}" aria-label="${sp.label} row ${i + 1} col ${j + 1}" ${ro}>`);
          }
        }
        return `<div class="mat-wrap"><span class="mat-label">${formatMathHtml(sp.label)} =</span><div class="mat-frame" style="grid-template-columns: repeat(${n}, 48px);">${cells.join("")}</div></div>`;
      });
      return `<div class="eq-flow" style="gap:20px;">${blocks.join("")}</div>`;
    }
    if (q.answerType === "b_equation") {
      const val = (raw && raw[0] && raw[0][0]) || "";
      const wrapCls = ["beq-desmos", showCellState ? (grade.correct ? "correct" : "wrong") : "", checked ? "is-readonly" : ""].filter(Boolean).join(" ");
      return `
        <div>
          <div class="${wrapCls}">
            <div class="beq-katex-layer" id="exam-beq-layer">${renderDesmosBeqHtml(val)}</div>
            <input type="text" class="beq-native-input" data-exam-cell="0:0" data-beq-input="1" data-beq-layer="exam-beq-layer" value="${escapeHtml(val)}" autocomplete="off" spellcheck="false" aria-label="Solvability condition equation in b1, b2, b3" ${ro}>
          </div>
          <div class="beq-hint-line">Any equivalent form works (order, sides of =, sign flips, multiples)</div>
        </div>
      `;
    }
    if (q.answerType === "scalar") {
      const val = (raw && raw[0] && raw[0][0]) || "";
      const cls = cellCls("0:0", showCellState && grade.cellStates[0][0]);
      return `
        <div class="mat-wrap">
          <span class="mat-label">${formatMathHtml(q.answerLabel || "Answer")} =</span>
          <input type="text" class="${cls}" style="width:112px;" data-exam-cell="0:0" value="${escapeHtml(val)}" placeholder="e.g. 3/2" ${ro}>
        </div>
      `;
    }
    if (q.answerType === "pair") {
      const arr = (raw && raw[0]) || ["", ""];
      return `
        <div class="eq-flow">
          ${[0, 1].map(idx => {
            const cls = cellCls(`0:${idx}`, showCellState && grade.cellStates[0][idx]);
            return `
              <div class="mat-wrap">
                <span class="mat-label">${formatMathHtml(q.answerLabels[idx])} =</span>
                <input type="text" class="${cls}" style="width:72px;" data-exam-cell="0:${idx}" value="${escapeHtml(arr[idx] || "")}" ${ro}>
              </div>
            `;
          }).join("")}
        </div>
      `;
    }
    if (q.answerType === "vector") {
      const n = q.expected.length;
      const arr = (raw && raw[0]) || Array(n).fill("");
      const cells = [];
      for (let i = 0; i < n; i++) {
        const cls = cellCls(`0:${i}`, showCellState && grade.cellStates[0][i]);
        cells.push(`<input type="text" class="${cls}" data-exam-cell="0:${i}" value="${escapeHtml(arr[i] || "")}" aria-label="Entry ${i + 1}" ${ro}>`);
      }
      return `
        <div class="mat-wrap">
          <span class="mat-label">${formatMathHtml(q.answerLabel || "x")} =</span>
          <div class="mat-frame" style="grid-template-columns: 60px;">${cells.join("")}</div>
        </div>
      `;
    }
    // Matrix
    const m = q.expected.length, n = q.expected[0].length;
    const cells = [];
    for (let i = 0; i < m; i++) {
      for (let j = 0; j < n; j++) {
        const val = (raw && raw[i] && raw[i][j]) || "";
        const cls = cellCls(`${i}:${j}`, showCellState && grade.cellStates[i][j]);
        cells.push(`<input type="text" class="${cls}" data-exam-cell="${i}:${j}" value="${escapeHtml(val)}" aria-label="Row ${i + 1} col ${j + 1}" ${ro}>`);
      }
    }
    return `
      <div class="mat-wrap">
        <span class="mat-label">${formatMathHtml(q.answerLabel || "Answer")} =</span>
        <div class="mat-frame" style="grid-template-columns: repeat(${n}, 60px);">${cells.join("")}</div>
      </div>
    `;
  }

  function renderExamActive() {
    const ex = state.exam;
    const idx = ex.current;
    const q = ex.questions[idx];
    const total = ex.questions.length;
    const checked = ex.checked[idx];
    const grade = ex.grades[idx];
    const extraAtt = Number(ex.maxAttempts) || 0;
    const totalTries = extraAtt > 0 ? extraAtt + 1 : 1;
    const usedAtt = (ex.attemptsUsed && ex.attemptsUsed[idx]) || 0;
    const leftAtt = extraAtt > 0 ? Math.max(0, totalTries - usedAtt) : 0;
    const isRetryMode = extraAtt > 0;
    const isInstantOrRetry = ex.gradingMode === "instant" || isRetryMode;
    const topicObj = E.EXAM_TOPICS.find(t => t.id === q.topic) || { name: q.topic };

    const completedCount = isInstantOrRetry
      ? ex.checked.filter(Boolean).length
      : ex.answers.filter(hasAnyInput).length;
    const pct = Math.round((completedCount / Math.max(1, total)) * 100);

    const pills = ex.questions.map((_, i) => {
      const cls = ["q-pill"];
      if (i === idx) cls.push("current");
      if (ex.checked[i] && ex.grades[i]) cls.push(ex.grades[i].correct ? "correct" : "wrong");
      else if (hasAnyInput(ex.answers[i])) cls.push("answered");
      if (ex.flagged[i]) cls.push("flagged");
      return `<button class="${cls.join(" ")}" data-exam-jump="${i}" aria-label="Question ${i + 1}">${i + 1}</button>`;
    }).join("");

    const givenHtml = q.given && q.given.length ? `
      <div class="eq-flow">
        ${q.given.map(g => g.type === "vector" ? renderVector(g.data, g.label) : renderMatrix(g.data, { label: g.label })).join("")}
      </div>
    ` : "";

    const hintHtml = ex.allowDocHints && ex.hintsOpen[idx] ? `
      <div class="info-banner"><strong>Hint:</strong> ${formatMathHtml(q.hint)}</div>
    ` : "";

    const activeValidation = (ex.validationError && ex.validationError.qIdx === idx) ? ex.validationError : null;
    let feedbackHtml = "";
    if (activeValidation) {
      feedbackHtml = `
        <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding-top:16px;border-top:1px solid var(--hairline);">
          <span class="status-pill warn"><span class="dot"></span>${escapeHtml(activeValidation.message)}</span>
        </div>
      `;
    } else if (isRetryMode && !checked && grade && !grade.correct) {
      // Wrong attempt with extra chances remaining: hide exact answer & derivation, show attempts left
      const retryMsg = q.answerType === "b_equation"
        ? "Check your elimination [A | b] → [U | c] or plug Col 1 of A into your equation and try again"
        : (q.answerType === "choice"
        ? (q.genId === "col_space_q"
            ? "Check the number of rows m, pivot rank r, or augmented [A | b] consistency and try again"
            : (q.genId === "axb_cond"
                ? "Eliminate [A | b] to [U | c] or plug Col 1 and Col 2 of A into each condition and try again"
                : (q.genId === "axb_cases"
                    ? "Check both switches: zero rows = m − r (0 possible?) and free cols = n − r (1 vs ∞?) and try again"
                    : (q.genId === "indep_basis_q"
                        ? "Glue the vectors as columns of A: check count (cols vs rows), zero vector, pivots r, or det(A) and try again"
                        : "Re-check all 3 subspace rules (zero, scaling, and addition) and try again"))))
        : `${grade.rightCount} of ${grade.totalCount} entries match — fix the highlighted cells and try again`);
      feedbackHtml = `
        <div style="display:flex;flex-direction:column;gap:10px;padding-top:16px;border-top:1px solid var(--hairline);">
          <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">
            <span class="status-pill neg"><span class="dot"></span>Incorrect · ${leftAtt} attempt${leftAtt === 1 ? "" : "s"} left</span>
            <span class="config-hint">${retryMsg}</span>
          </div>
          ${grade.note ? `<div class="info-banner">${formatMathHtml(grade.note)}</div>` : ""}
        </div>
      `;
    } else if (checked && grade) {
      const exhaustedWrong = isRetryMode && !grade.correct;
      const statusText = grade.correct
        ? (isRetryMode && usedAtt > 1 ? `Exact match · Solved on try ${usedAtt} of ${totalTries}` : ((q.answerType === "choice" || q.answerType === "b_equation") ? "Correct" : "Exact match"))
        : (exhaustedWrong
            ? `Totally wrong · No attempts left`
            : ((q.answerType === "choice" || q.answerType === "b_equation") ? "Incorrect" : `${grade.rightCount} of ${grade.totalCount} entries correct`));
      feedbackHtml = `
        <div style="display:flex;flex-direction:column;gap:12px;padding-top:16px;border-top:1px solid var(--hairline);">
          <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">
            <span class="status-pill ${grade.correct ? "pos" : "neg"}"><span class="dot"></span>${statusText}</span>
            ${grade.note ? `<span class="config-hint">${formatMathHtml(grade.note)}</span>` : ""}
          </div>
          ${!grade.correct ? `<div class="eq-flow"><span class="stat-label">Exact answer:</span>${renderExpectedSolution(q)}</div>` : ""}
          <div class="info-banner"><strong>Derivation:</strong> ${formatMathHtml(q.explanation)}</div>
          ${ex.allowDocHints ? renderMethodPills(D.getDocsForProblem(q.genId, (q.given && q.given[0] && q.given[0].type === "matrix") ? q.given[0].data.length : 3), "Read full guide:") : ""}
        </div>
      `;
    }

    let primaryCta = "";
    if (isInstantOrRetry) {
      if (!checked) {
        const checkLabel = isRetryMode
          ? (usedAtt > 0 ? `Try again (${leftAtt} left)` : "Check answer")
          : "Check answer";
        primaryCta = `<button class="btn btn-primary" data-exam-action="check-q">${checkLabel}</button>`;
      } else if (idx < total - 1) {
        primaryCta = `<button class="btn btn-primary" data-exam-action="next-q">Next question</button>`;
      } else {
        primaryCta = `<button class="btn btn-primary" data-exam-action="finish">View exam results</button>`;
      }
    } else {
      primaryCta = idx < total - 1
        ? `<button class="btn btn-primary" data-exam-action="next-q">Next question</button>`
        : `<button class="btn btn-primary" data-exam-action="finish">Finish &amp; grade exam</button>`;
    }

    const qMatSize = (q.given && q.given[0] && q.given[0].type === "matrix") ? q.given[0].data.length : 3;
    const qMethodDocs = D.getDocsForProblem(q.genId, qMatSize);

    const restoredBannerHtml = ex.restoredNotice ? `
      <div class="exam-restored-banner">
        <span>Exam restored after reload — all your typed answers and timer were preserved.</span>
        <button type="button" class="btn" style="height:26px;padding:0 10px;font-size:12px;" data-exam-action="dismiss-restored">Dismiss</button>
      </div>
    ` : "";

    return `
      <div class="exam-stage">
        ${restoredBannerHtml}
        <div style="display:flex;flex-direction:column;gap:12px;">
          <div class="exam-progress-track"><div class="exam-progress-fill" style="width:${pct}%;"></div></div>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
            <div class="q-nav-strip">${pills}</div>
            ${ex.gradingMode === "end" ? `<button class="btn" data-exam-action="finish">Submit exam (${completedCount}/${total})</button>` : ""}
          </div>
        </div>

        <section class="exam-q-card">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <span class="status-pill neutral">${escapeHtml(q.section)} · ${escapeHtml(topicObj.name)}</span>
              <span class="status-pill ${q.difficulty === "extreme" ? "neg" : "neutral"}" style="text-transform:capitalize;">${escapeHtml(q.difficulty)}</span>
              ${ex.allowDocHints && q.ruleBadge ? `<span class="status-pill neutral">${formatMathHtml(q.ruleBadge)}</span>` : ""}
              ${isRetryMode ? `<span class="status-pill ${checked ? (grade && grade.correct ? "pos" : "neg") : (leftAtt <= 1 && usedAtt > 0 ? "neg" : "neutral")}">${checked ? (grade && grade.correct ? `Solved (${usedAtt}/${totalTries})` : "0 attempts left") : (usedAtt === 0 ? `+${extraAtt} extra ${extraAtt === 1 ? "attempt" : "attempts"}` : `${leftAtt} ${leftAtt === 1 ? "attempt" : "attempts"} left`)}</span>` : ""}
            </div>
            <div style="display:flex;align-items:center;gap:8px;">
              ${ex.allowDocHints ? `<button class="btn" data-exam-action="toggle-hint">${ex.hintsOpen[idx] ? "Hide hint" : "Hint"}</button>` : ""}
              <button class="btn" data-exam-action="toggle-flag">${ex.flagged[idx] ? "Flagged" : "Flag"}</button>
            </div>
          </div>

          <h2 class="exam-q-prompt">${idx + 1}. ${formatMathHtml(ex.allowDocHints ? q.prompt : (q.promptClean || q.prompt))}</h2>
          ${givenHtml}
          ${ex.allowDocHints ? renderMethodPills(qMethodDocs, "Ways to solve this:") : ""}

          <div class="exam-answer-box">
            <span class="stat-label">${q.answerType === "b_equation" ? "Write the solvability condition on (b₁, b₂, b₃)" : (q.answerType === "choice" ? (q.topic === "eigen" ? "Select the exact answer" : (q.genId === "col_space_q" ? "Select the exact answer about C(A)" : (q.genId === "axb_cases" ? "Select the exact number of solutions for Ax = b" : (q.genId === "indep_basis_q" ? "Select the exact verdict on independence, span, or basis" : (q.genId === "sub_check" ? (ex.allowDocHints ? "Select your verdict (test zero, scaling, and addition)" : "Select your answer") : "Select the exact answer"))))) : (q.genId === "complete_basis" ? (ex.allowDocHints ? "Enter ANY vector v₃ with det([v₁, v₂, v₃]) ≠ 0" : "Enter a vector v₃") : (q.genId === "basis_3spaces" ? "Enter any valid basis for each space (exact integers or fractions)" : (q.orthoTargets ? "Enter ANY non-zero vector w perpendicular to both u and v" : (q.topic === "eigen" ? "Your answer (exact integer, decimal, or fraction such as 1/2 or 0.5)" : "Your answer (exact integer or fraction such as -3/2)")))))}</span>
            ${renderExamAnswerInputs(q, ex.answers[idx], checked, grade, activeValidation ? activeValidation.keys : null)}
          </div>

          ${hintHtml}
          ${feedbackHtml}

          <div class="exam-actions-bar">
            <button class="btn" data-exam-action="prev-q" ${idx === 0 ? "disabled" : ""}>Previous</button>
            <div style="display:flex;align-items:center;gap:8px;">
              ${isInstantOrRetry && !checked && idx < total - 1 ? `<button class="btn" data-exam-action="next-q">Skip for now</button>` : ""}
              ${primaryCta}
            </div>
          </div>
        </section>
      </div>
    `;
  }

  function renderExamSummary() {
    const ex = state.exam;
    const isSharedView = Boolean(ex.sharedView);

    if (isSharedView && ex.sharedView.loading) {
      return `
        <div class="exam-stage">
          <section class="card" style="display:flex;flex-direction:column;gap:12px;">
            <span class="status-pill neutral" style="align-self:flex-start;">Shared snapshot</span>
            <h1 class="exam-heading">Loading shared exam results...</h1>
            <p class="exam-lead">Fetching the saved questions, answers, and exact rational solutions.</p>
          </section>
        </div>
      `;
    }

    if (isSharedView && ex.sharedView.error) {
      return `
        <div class="exam-stage">
          <section class="card" style="display:flex;flex-direction:column;gap:14px;">
            <span class="status-pill neg" style="align-self:flex-start;"><span class="dot"></span>Link unavailable</span>
            <h1 class="exam-heading">Could not load shared exam</h1>
            <p class="exam-lead">${escapeHtml(ex.sharedView.error)}</p>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding-top:4px;">
              <button class="btn btn-primary" data-exam-action="new-setup">Take an exam</button>
              <button class="btn" data-exam-action="force-exit">Open MatrixLab</button>
            </div>
          </section>
        </div>
      `;
    }

    const total = ex.questions.length;
    const right = ex.grades.filter(g => g && g.correct).length;
    const pct = Math.round((right / Math.max(1, total)) * 100);

    // Topic breakdown
    const byTopic = {};
    ex.questions.forEach((q, i) => {
      if (!byTopic[q.topic]) byTopic[q.topic] = { total: 0, right: 0 };
      byTopic[q.topic].total++;
      if (ex.grades[i] && ex.grades[i].correct) byTopic[q.topic].right++;
    });

    const topicRows = Object.entries(byTopic).map(([tid, stats]) => {
      const meta = E.EXAM_TOPICS.find(t => t.id === tid) || { name: tid, section: "" };
      const tPct = Math.round((stats.right / stats.total) * 100);
      return { id: tid, name: meta.name, section: meta.section, ...stats, pct: tPct };
    });

    const missedTopics = topicRows.filter(r => r.right < r.total).map(r => r.id);
    const weakest = [...topicRows].sort((a, b) => a.pct - b.pct)[0];
    const strongest = [...topicRows].sort((a, b) => b.pct - a.pct)[0];

    const reviewCards = ex.questions.map((q, i) => {
      const g = ex.grades[i];
      const ok = g && g.correct;
      const meta = E.EXAM_TOPICS.find(t => t.id === q.topic) || { name: q.topic };
      const raw = ex.answers[i];
      const extraAtt = Number(ex.maxAttempts) || 0;
      const usedAtt = Array.isArray(ex.attemptsUsed) ? Number(ex.attemptsUsed[i] || 0) : 0;

      return `
        <div class="review-item ${ok ? "is-correct" : "is-wrong"}">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <span class="status-pill ${ok ? "pos" : "neg"}"><span class="dot"></span>Q${i + 1} · ${ok ? "Correct" : "Incorrect"}</span>
              <span class="status-pill neutral">${escapeHtml(q.section)} · ${escapeHtml(meta.name)}</span>
              ${extraAtt > 0 && usedAtt > 0 ? `<span class="status-pill neutral">${usedAtt}/${extraAtt + 1} ${usedAtt === 1 ? "try" : "tries"}</span>` : ""}
            </div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <button class="btn" data-exam-train-q="${i}">Train this question</button>
              ${q.solverPayload ? `<button class="btn" data-exam-open-solver="${i}">Open in workspace</button>` : ""}
            </div>
          </div>
          <p class="exam-q-prompt" style="font-size:14px;">${formatMathHtml(q.prompt)}</p>
          ${q.given && q.given.length ? `<div class="eq-flow">${q.given.map(item => item.type === "vector" ? renderVector(item.data, item.label) : renderMatrix(item.data, { label: item.label })).join("")}</div>` : ""}
          <div class="review-compare">
            <div class="review-pane review-pane-user">
              <div class="review-pane-head">
                <span class="review-pane-title">${isSharedView ? "Submitted answer" : "Your answer"}</span>
                <span class="review-pane-tag ${ok ? "is-pos" : "is-neg"}">${ok ? "Verified" : "Needs fix"}</span>
              </div>
              <div class="eq-flow">${renderUserSolution(q, raw, g)}</div>
            </div>
            <div class="review-pane review-pane-exact">
              <div class="review-pane-head">
                <span class="review-pane-title">Exact solution</span>
                <span class="review-pane-tag">Reference</span>
              </div>
              <div class="eq-flow">${renderExpectedSolution(q)}</div>
            </div>
          </div>
          <div class="info-banner"><strong>Derivation:</strong> ${formatMathHtml(q.explanation)}</div>
          ${renderMethodPills(D.getDocsForProblem(q.genId, (q.given && q.given[0] && q.given[0].type === "matrix") ? q.given[0].data.length : 3), "Read full guide:")}
        </div>
      `;
    }).join("");

    const diffCap = ex.difficulty.charAt(0).toUpperCase() + ex.difficulty.slice(1);
    const hasStrong = strongest && strongest.right > 0;
    const isHistReview = Boolean(ex.reviewingHistory);
    const headingText = isSharedView ? "Shared exam results" : (isHistReview ? "Exam review" : "Exam complete");
    const dateMeta = isSharedView ? ex.sharedView : (isHistReview ? ex.reviewingHistory : ex.lastCompletedMeta);
    const dateSuffix = dateMeta && dateMeta.date
      ? ` · Taken ${dateMeta.date}${dateMeta.time ? " at " + dateMeta.time : ""}`
      : "";
    const leadText = `${diffCap} difficulty · ${total} question${total === 1 ? "" : "s"} · ${formatDuration(ex.elapsedSec)}${dateSuffix}`;

    const shareIconSvg = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>`;

    const actionsHtml = isSharedView
      ? `
          <button class="btn btn-primary" data-exam-action="new-setup">Take your own exam</button>
          <button class="btn" data-exam-action="force-exit">Open MatrixLab</button>
        `
      : `
          <button class="btn" data-exam-action="share-results" ${ex.shareBusy ? "disabled" : ""}>${shareIconSvg}<span>${ex.shareBusy ? "Preparing link..." : "Share results"}</span></button>
          ${missedTopics.length ? `<button class="btn btn-primary" data-exam-action="retake-missed">Practice missed topics</button>` : ""}
          <button class="btn ${missedTopics.length ? "" : "btn-primary"}" data-exam-action="new-setup">${isHistReview ? "Back to Exam setup" : "Configure new exam"}</button>
          <button class="btn" data-exam-action="force-exit">Return to MatrixLab</button>
        `;

    const shareBarHtml = !isSharedView && ex.shareUrl ? `
      <div class="exam-share-bar">
        <div class="exam-share-row">
          <span class="stat-label">Shareable results link</span>
          <input type="text" class="exam-share-input" id="exam-share-url-input" value="${escapeHtml(ex.shareUrl)}" readonly aria-label="Shareable exam results link">
          <button type="button" class="btn btn-primary" data-exam-action="copy-share-url">${ex.shareCopied ? "Copied" : "Copy link"}</button>
          <button type="button" class="btn" data-exam-action="close-share-bar">Hide</button>
        </div>
        <span class="config-hint">Anyone with this link sees only this exam's score, topic breakdown, your answers, and exact solutions — never your exam log.</span>
      </div>
    ` : "";

    return `
      <div class="exam-stage wide">
        <div style="display:flex;align-items:flex-end;justify-content:space-between;gap:16px;flex-wrap:wrap;">
          <div>
            ${isSharedView ? `<span class="status-pill neutral" style="margin-bottom:8px;">Shared snapshot · Single exam only</span>` : ""}
            <h1 class="exam-heading">${headingText}</h1>
            <p class="exam-lead">${escapeHtml(leadText)}</p>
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
            <span class="stat-value">${formatDuration(ex.elapsedSec)}</span>
            <span class="stat-note">~${Math.round(ex.elapsedSec / Math.max(1, total))}s per question</span>
          </div>
          <div class="stat-card">
            <span class="stat-label">Strongest topic</span>
            <span class="stat-value" style="font-size:16px;">${hasStrong ? escapeHtml(strongest.name) : "None yet"}</span>
            <span class="stat-note">${hasStrong ? `${strongest.right}/${strongest.total} (${strongest.pct}%)` : "No correct answers yet"}</span>
          </div>
          <div class="stat-card">
            <span class="stat-label">Needs review</span>
            <span class="stat-value" style="font-size:16px;">${weakest && weakest.pct < 100 ? escapeHtml(weakest.name) : "None"}</span>
            <span class="stat-note">${weakest && weakest.pct < 100 ? `${weakest.right}/${weakest.total} (${weakest.pct}%)` : "Perfect across all topics"}</span>
          </div>
        </div>

        <section class="card">
          <div class="card-header" style="margin-bottom:8px;">
            <h2 class="card-title">Topic breakdown</h2>
          </div>
          <table class="data-table">
            <thead>
              <tr><th>Topic</th><th>Section</th><th style="text-align:right;">Correct</th><th style="text-align:right;">Accuracy</th></tr>
            </thead>
            <tbody>
              ${topicRows.map(r => `
                <tr>
                  <td>${escapeHtml(r.name)}</td>
                  <td style="font-family:var(--font-mono);color:var(--text-muted);">${escapeHtml(r.section)}</td>
                  <td class="num">${r.right} / ${r.total}</td>
                  <td class="num">${r.pct}%</td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </section>

        <div style="display:flex;flex-direction:column;gap:12px;">
          <h2 class="card-title">Question-by-question review</h2>
          ${reviewCards}
        </div>

        ${isSharedView ? "" : renderRecentExamsCard(loadExamHistory(), ex.reviewingHistory ? ex.reviewingHistory.id : 0)}
      </div>
    `;
  }

  function renderExamOverlay(opts = {}) {
    const { animateStage = false } = opts;
    const host = document.getElementById("exam-overlay");
    if (!state.exam.open) return;
    let body = "";
    if (state.exam.phase === "setup") body = renderExamSetup();
    else if (state.exam.phase === "active") body = renderExamActive();
    else body = renderExamSummary();

    host.innerHTML = renderExamTopbar() + body;
    if (animateStage) {
      const stage = host.querySelector(".exam-stage");
      if (stage) stage.classList.add("panel-enter");
    }
    if (state.exam.phase === "active" && !state.exam.checked[state.exam.current]) {
      const firstInput = host.querySelector("input[data-exam-cell], input[data-exam-mcell]");
      if (firstInput && animateStage) firstInput.focus();
    }
  }

  // =========================================================================
  // MODE 8: DOCUMENTATION & SMART SEARCH (KaTeX LaTeX)
  // =========================================================================
  function renderKatexTex(tex, displayMode = false) {
    if (window.katex && typeof window.katex.renderToString === "function") {
      try {
        return window.katex.renderToString(tex, { displayMode, throwOnError: false, strict: false });
      } catch (_) {}
    }
    return `<code>${escapeHtml(tex)}</code>`;
  }

  function renderDocRichText(text) {
    // Renders inline $...$ LaTeX segments via KaTeX while escaping prose safely
    const parts = String(text || "").split(/\$([^$]+)\$/g);
    let out = "";
    for (let i = 0; i < parts.length; i++) {
      if (i % 2 === 1) out += renderKatexTex(parts[i], false);
      else out += escapeHtml(parts[i]);
    }
    return out;
  }

  function renderDocMathLines(lines) {
    if (!lines || !lines.length) return "";
    return `<div class="doc-math-block">${lines.map(tex => renderKatexTex(tex, true)).join("")}</div>`;
  }

  function renderDocArticleHtml(doc) {
    if (!doc) {
      return `
        <article class="doc-article">
          <h2 class="doc-article-title">No matching guides</h2>
          <p class="doc-step-text">Try searching by method name (Sarrus, 4×4, 3 zeros, Cramer, PA = LU, LDLᵀ, rotation, cofactor, nullspace) or section number (§2.7, §3.2, §4.2).</p>
        </article>
      `;
    }
    const catMeta = D.DOC_CATEGORIES.find(c => c.id === doc.category);
    const related = D.DOCS.filter(d => d.category === doc.category && d.id !== doc.id);

    return `
      <article class="doc-article">
        <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:16px;flex-wrap:wrap;">
          <div style="display:flex;flex-direction:column;gap:8px;">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <span class="status-pill neutral">${escapeHtml(doc.section)}</span>
              ${catMeta ? `<span class="status-pill neutral">${escapeHtml(catMeta.label)}</span>` : ""}
            </div>
            <h2 class="doc-article-title">${escapeHtml(doc.title)}</h2>
            <p class="doc-step-text">${renderDocRichText(doc.summary)}</p>
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            ${doc.tryMode ? `<button type="button" class="btn btn-primary" data-doc-try="${escapeHtml(doc.id)}">Try in solver</button>` : ""}
            ${doc.drillKind ? `<button type="button" class="btn" data-doc-drill="${escapeHtml(doc.id)}">Practice drill</button>` : ""}
          </div>
        </div>

        <div class="info-banner">
          <strong>Intuition:</strong> ${renderDocRichText(doc.intuition)}
        </div>

        ${doc.steps.map(st => `
          <div class="doc-step">
            <h3 class="doc-step-heading">${formatMathHtml(st.heading)}</h3>
            <p class="doc-step-text">${renderDocRichText(st.text)}</p>
            ${st.math ? renderDocMathLines(st.math) : (st.code ? `<div class="mono-block">${formatMathHtml(st.code)}</div>` : "")}
          </div>
        `).join("")}

        ${doc.rules && doc.rules.length ? `
          <div class="doc-step">
            <h3 class="doc-step-heading">Exam rules &amp; traps to remember</h3>
            <ul class="doc-rules-list">
              ${doc.rules.map(r => `<li>${renderDocRichText(r)}</li>`).join("")}
            </ul>
          </div>
        ` : ""}

        ${related.length ? `
          <div class="doc-step">
            ${renderMethodPills(related, "Related methods:")}
          </div>
        ` : ""}
      </article>
    `;
  }

  function renderDocsListItems(matches, activeId) {
    if (!matches.length) {
      return `<div class="info-banner">No guides match "${escapeHtml(state.docQuery)}".</div>`;
    }
    return matches.map(doc => `
      <button type="button" class="doc-item ${doc.id === activeId ? "active" : ""}" data-doc-select="${escapeHtml(doc.id)}">
        <div class="doc-item-top">
          <span class="doc-item-title">${escapeHtml(doc.title)}</span>
          <span class="doc-item-sec">${escapeHtml(doc.section)}</span>
        </div>
        <span class="doc-item-sum">${escapeHtml(doc.summary)}</span>
      </button>
    `).join("");
  }

  function updateDocsDOM() {
    const matches = D.searchDocs(state.docQuery, state.docCategory);
    if (matches.length && !matches.some(d => d.id === state.docActiveId)) {
      state.docActiveId = matches[0].id;
    }
    const activeDoc = matches.length ? (D.getDocById(state.docActiveId) || matches[0]) : null;
    const listEl = document.getElementById("docs-list");
    const artHost = document.getElementById("docs-article-host");
    const countEl = document.getElementById("docs-count-meta");
    const clearBtn = document.getElementById("docs-clear-btn");
    if (listEl) {
      const prevScroll = listEl.scrollTop;
      listEl.innerHTML = renderDocsListItems(matches, activeDoc ? activeDoc.id : null);
      listEl.scrollTop = prevScroll;
    }
    if (artHost) {
      const nextId = activeDoc ? activeDoc.id : "";
      const changed = artHost.dataset.activeDocId !== nextId;
      artHost.innerHTML = renderDocArticleHtml(activeDoc);
      artHost.dataset.activeDocId = nextId;
      if (changed) artHost.scrollTop = 0;
    }
    if (countEl) countEl.textContent = `${matches.length} of ${D.DOCS.length} guides`;
    if (clearBtn) clearBtn.hidden = !state.docQuery;
  }

  function renderPausedExamBanner() {
    if (!state.exam.paused) return "";
    return `
      <div class="resume-exam-banner" role="region" aria-label="Paused exam">
        <span class="resume-exam-copy">Exam paused on Question ${state.exam.current + 1} of ${state.exam.questions.length} — your typed answers are preserved</span>
        <button type="button" class="btn btn-primary" data-doc-resume-exam="1">Return to exam</button>
      </div>
    `;
  }

  function renderDocsMode() {
    const matches = D.searchDocs(state.docQuery, state.docCategory);
    if (matches.length && !matches.some(d => d.id === state.docActiveId)) {
      state.docActiveId = matches[0].id;
    }
    const activeDoc = matches.length ? (D.getDocById(state.docActiveId) || matches[0]) : null;

    const backBar = !state.exam.paused && state.docReturnMode ? `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;">
        <button type="button" class="btn" data-doc-back="1">← Back to ${escapeHtml((MODE_META[state.docReturnMode] || {}).title || "workspace")}</button>
      </div>
    ` : "";

    return `
      ${backBar}
      <section class="card" style="display:flex;flex-direction:column;gap:14px;">
        <div class="docs-search-bar">
          <svg class="docs-search-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>
          <input type="text" id="docs-search-input" class="docs-search-input" value="${escapeHtml(state.docQuery)}" placeholder="Search Sarrus, 4×4, cross-out, Cramer, PA=LU, LDLᵀ, rotation, cofactor, nullspace..." aria-label="Search documentation">
          <button type="button" id="docs-clear-btn" class="docs-clear-btn" data-doc-clear="1" aria-label="Clear search" ${state.docQuery ? "" : "hidden"}>×</button>
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
          <div class="segmented" style="flex-wrap:wrap;" role="group" aria-label="Filter documentation category">
            ${D.DOC_CATEGORIES.map(c => `<button type="button" class="seg-btn ${state.docCategory === c.id ? "active" : ""}" data-doc-cat="${c.id}">${escapeHtml(c.label)}</button>`).join("")}
          </div>
          <span class="stat-label" id="docs-count-meta" style="font-family:var(--font-mono);">${matches.length} of ${D.DOCS.length} guides</span>
        </div>
      </section>

      <div class="docs-layout">
        <div class="docs-list" id="docs-list">${renderDocsListItems(matches, activeDoc ? activeDoc.id : null)}</div>
        <div id="docs-article-host">${renderDocArticleHtml(activeDoc)}</div>
      </div>
    `;
  }

  // =========================================================================
  // SAVED MATRICES SCRATCHPAD (Sidebar — clean by default, 1-click reload)
  // =========================================================================
  function loadSavedMatrices() {
    try {
      const raw = localStorage.getItem("matrixlab-saved-matrices");
      const list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch (_) {
      return [];
    }
  }

  function persistSavedMatrices(list) {
    try {
      localStorage.setItem("matrixlab-saved-matrices", JSON.stringify(list.slice(0, 6)));
    } catch (_) {}
  }

  function saveCurrentMatrixA() {
    const list = loadSavedMatrices();
    const nextNum = list.length ? Math.max(...list.map(x => x.num || 0)) + 1 : 1;
    if (state.mode === "rref") {
      const A = parseGrid(state.rrefA);
      const res = E.rrefWithSteps(A, state.rrefAug ? state.rrefB.map(v => Frac.parse(v)) : null);
      list.unshift({
        id: `m_${Date.now()}`,
        num: nextNum,
        name: `Matrix #${nextNum}`,
        mode: "rref",
        m: state.rrefM,
        n: state.rrefN,
        rank: res.rank,
        aug: state.rrefAug,
        A: state.rrefA.map(r => [...r]),
        b: [...state.rrefB],
      });
    } else if (state.mode === "eigen") {
      const A = parseGrid(state.eigA);
      const d = E.det(A);
      list.unshift({
        id: `m_${Date.now()}`,
        num: nextNum,
        name: `Matrix #${nextNum}`,
        mode: "eigen",
        n: state.eigN,
        det: d.toStr(),
        A: state.eigA.map(r => [...r]),
      });
    } else if (state.mode === "subspaces") {
      const A = parseGrid(state.subA);
      const sub = E.analyzeSubspaces(A);
      list.unshift({
        id: `m_${Date.now()}`,
        num: nextNum,
        name: `Matrix #${nextNum}`,
        mode: "subspaces",
        m: state.subM,
        n: state.subN,
        rank: sub.rank,
        A: state.subA.map(r => [...r]),
      });
    } else {
      const A = parseGrid(state.A);
      const d = E.det(A);
      list.unshift({
        id: `m_${Date.now()}`,
        num: nextNum,
        name: `Matrix #${nextNum}`,
        n: state.n,
        det: d.toStr(),
        A: state.A.map(r => [...r]),
        b: [...state.b],
      });
    }
    persistSavedMatrices(list);
    renderSavedMatrices();
  }

  function renderSavedMatrices() {
    const host = document.getElementById("saved-list");
    if (!host) return;
    const list = loadSavedMatrices();
    host.innerHTML = list.map((item, idx) => {
      const meta = item.mode === "rref"
        ? `${item.m}×${item.n}${item.aug ? " [A|b]" : ""} · r=${item.rank}`
        : (item.mode === "eigen"
            ? `${item.n}×${item.n} eig · det ${item.det}`
            : (item.mode === "subspaces"
                ? `${item.m}×${item.n} · r=${item.rank}`
                : `${item.n}×${item.n} · det ${item.det}`));
      return `
        <div class="saved-row">
          <button type="button" class="saved-load-btn" data-saved-load="${idx}" title="Load ${escapeHtml(item.name)}">
            <span>${escapeHtml(item.name)}</span>
            <span class="saved-meta">${escapeHtml(meta)}</span>
          </button>
          <button type="button" class="saved-del-btn" data-saved-del="${idx}" aria-label="Remove ${escapeHtml(item.name)}">×</button>
        </div>
      `;
    }).join("");
  }

  function render(opts = {}) {
    const { animate = false, animateTab = false } = opts;
    const meta = MODE_META[state.mode];
    document.getElementById("page-title").textContent = meta.title;
    document.getElementById("page-subtitle").innerHTML = formatMathHtml(meta.subtitle);

    document.querySelectorAll(".nav-item").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.mode === state.mode);
    });

    document.body.classList.toggle("has-paused-exam", Boolean(state.exam.paused));
    const isDocsMode = state.mode === "docs";
    document.body.classList.toggle("mode-docs", isDocsMode);
    if (isDocsMode && window.scrollY > 0) window.scrollTo(0, 0);
    const pausedPrefix = renderPausedExamBanner();
    const ws = document.getElementById("workspace");
    if (state.mode === "inverse") ws.innerHTML = pausedPrefix + renderInverseMode();
    else if (state.mode === "elimination") ws.innerHTML = pausedPrefix + renderEliminationMode();
    else if (state.mode === "rref") ws.innerHTML = pausedPrefix + renderRrefMode();
    else if (state.mode === "determinant") ws.innerHTML = pausedPrefix + renderDeterminantMode();
    else if (state.mode === "subspaces") ws.innerHTML = pausedPrefix + renderSubspacesMode();
    else if (state.mode === "eigen") {
      ws.innerHTML = pausedPrefix + renderEigenMode();
      drawEigenCanvas();
    } else if (state.mode === "operations") ws.innerHTML = pausedPrefix + renderOperationsMode();
    else if (state.mode === "vectors") {
      ws.innerHTML = pausedPrefix + renderVectorsMode();
      drawAllVectorCanvases();
    } else if (state.mode === "drills") ws.innerHTML = pausedPrefix + renderDrillsMode();
    else if (state.mode === "docs") ws.innerHTML = pausedPrefix + renderDocsMode();

    if (animate) {
      ws.classList.remove("panel-enter");
      void ws.offsetWidth;
      ws.classList.add("panel-enter");
      ws.addEventListener("animationend", () => ws.classList.remove("panel-enter"), { once: true });
    } else if (animateTab) {
      const panel = ws.querySelector(".tab-panel");
      if (panel) {
        panel.classList.add("panel-enter");
        panel.addEventListener("animationend", () => panel.classList.remove("panel-enter"), { once: true });
      }
    }
  }

  function syncThemeColorMeta() {
    const mc = document.getElementById("theme-color-meta");
    if (mc) mc.setAttribute("content", state.theme === "dark" ? "#141415" : "#fafafa");
  }

  function applyTheme(nextTheme) {
    state.theme = nextTheme;
    document.documentElement.setAttribute("data-theme", state.theme);
    syncThemeColorMeta();
    try { localStorage.setItem("matrixlab-theme", state.theme); } catch (_) {}
    if (state.mode === "vectors") drawAllVectorCanvases();
    if (state.mode === "eigen") drawEigenCanvas();
  }

  function toggleThemeSeamless() {
    const nextTheme = state.theme === "light" ? "dark" : "light";
    const root = document.documentElement;
    const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // Clean any residual entrance class before capturing View Transition snapshot
    const exEl = document.getElementById("exam-overlay");
    if (exEl) exEl.classList.remove("entering");

    if (typeof document.startViewTransition === "function" && !reduced) {
      root.classList.add("theme-switching");
      const vt = document.startViewTransition(() => {
        applyTheme(nextTheme);
      });
      vt.finished.finally(() => {
        root.classList.remove("theme-switching");
      });
    } else if (!reduced) {
      root.classList.add("theme-transitioning");
      applyTheme(nextTheme);
      window.setTimeout(() => root.classList.remove("theme-transitioning"), 240);
    } else {
      root.classList.add("theme-switching");
      applyTheme(nextTheme);
      requestAnimationFrame(() => root.classList.remove("theme-switching"));
    }
  }

  // Debounced input preservation (keeps cursor focus while recomputing live!)
  function attachEvents() {
    const brandHome = document.getElementById("brand-home");
    if (brandHome) {
      brandHome.addEventListener("click", () => {
        const changed = state.mode !== "inverse";
        state.mode = "inverse";
        if (window.location.hash !== "#inverse") history.replaceState(null, "", "#inverse");
        document.getElementById("sidebar").classList.remove("open");
        window.scrollTo({ top: 0, behavior: "smooth" });
        render({ animate: changed });
      });
    }

    document.getElementById("nav-list").addEventListener("click", e => {
      const btn = e.target.closest(".nav-item");
      if (!btn) return;
      const changed = state.mode !== btn.dataset.mode;
      state.mode = btn.dataset.mode;
      if (window.location.hash !== "#" + state.mode) history.replaceState(null, "", "#" + state.mode);
      document.getElementById("sidebar").classList.remove("open");
      render({ animate: changed });
    });

    const saveBtn = document.getElementById("save-matrix-btn");
    if (saveBtn) {
      saveBtn.addEventListener("click", () => saveCurrentMatrixA());
    }

    const savedList = document.getElementById("saved-list");
    if (savedList) {
      savedList.addEventListener("click", e => {
        const del = e.target.closest("[data-saved-del]");
        if (del) {
          const list = loadSavedMatrices();
          list.splice(Number(del.dataset.savedDel), 1);
          persistSavedMatrices(list);
          renderSavedMatrices();
          return;
        }
        const load = e.target.closest("[data-saved-load]");
        if (load) {
          const item = loadSavedMatrices()[Number(load.dataset.savedLoad)];
          if (!item) return;
          if (item.mode === "rref") {
            state.rrefM = item.m; state.rrefN = item.n;
            state.rrefA = item.A.map(r => [...r]);
            state.rrefB = item.b ? [...item.b] : Array(item.m).fill("0");
            state.rrefAug = Boolean(item.aug);
            state.rrefStep = 0;
            state.mode = "rref";
          } else if (item.mode === "eigen") {
            state.eigN = item.n === 3 ? 3 : 2;
            state.eigA = item.A.map(r => [...r]);
            state.mode = "eigen";
          } else if (item.mode === "subspaces") {
            state.subM = item.m; state.subN = item.n;
            state.subA = item.A.map(r => [...r]);
            state.mode = "subspaces";
          } else if (state.mode === "eigen" && (item.n === 2 || item.n === 3)) {
            state.eigN = item.n;
            state.eigA = item.A.map(r => [...r]);
          } else if (state.mode === "rref") {
            state.rrefM = item.n; state.rrefN = item.n;
            state.rrefA = item.A.map(r => [...r]);
            state.rrefB = item.b ? [...item.b] : Array(item.n).fill("0");
            state.rrefStep = 0;
          } else {
            state.n = item.n;
            state.A = item.A.map(r => [...r]);
            state.b = item.b ? [...item.b] : resizeVec(state.b, state.n);
            state.gjStep = 0; state.elimStep = 0; state.cofCell = [0, 0]; state.detExpIdx = 0;
            if (!["inverse", "elimination", "determinant"].includes(state.mode)) state.mode = "inverse";
          }
          document.getElementById("sidebar").classList.remove("open");
          render({ animate: true });
        }
      });
    }

    const sideExamBtn = document.getElementById("sidebar-exam-btn");
    if (sideExamBtn) {
      sideExamBtn.addEventListener("click", () => {
        document.getElementById("sidebar").classList.remove("open");
        openExamOverlay("setup");
      });
    }

    document.getElementById("mobile-menu-btn").addEventListener("click", () => {
      document.getElementById("sidebar").classList.toggle("open");
    });

    document.querySelectorAll("[data-fmt]").forEach(btn => {
      btn.addEventListener("click", () => {
        state.decimal = btn.dataset.fmt === "dec";
        document.getElementById("fmt-frac").classList.toggle("active", !state.decimal);
        document.getElementById("fmt-dec").classList.toggle("active", state.decimal);
        render();
      });
    });

    document.getElementById("theme-toggle").addEventListener("click", () => {
      toggleThemeSeamless();
    });

    const ws = document.getElementById("workspace");

    // Smart zero-clearing on workspace matrix/vector/scalar inputs (never produces "06"; restores "0" if left empty)
    function isWorkspaceNumericCell(el) {
      return el && el.classList && el.classList.contains("mat-cell-input")
        && !el.readOnly && !el.dataset.drill && !el.dataset.drillM && !el.dataset.examCell && !el.dataset.examMcell;
    }

    ws.addEventListener("focusin", e => {
      const el = e.target;
      if (!isWorkspaceNumericCell(el)) return;
      if (el.value.trim() === "0") {
        el.dataset.wasZero = "1";
        el.placeholder = "0";
        el.value = "";
      } else if (el.selectionStart === 0 && el.selectionEnd === el.value.length && el.value.length > 0) {
        el.dataset.autoSel = "1";
      }
    });

    ws.addEventListener("focusout", e => {
      const el = e.target;
      if (!isWorkspaceNumericCell(el) || !el.isConnected || el.dataset.skipBlur === "1") return;
      const wasZero = el.dataset.wasZero === "1";
      delete el.dataset.wasZero;
      if (el.value.trim() === "") {
        el.value = "0";
        el.placeholder = "";
        if (!wasZero) {
          // User deliberately cleared a non-zero cell -> commit "0" to state and recompute
          el.dispatchEvent(new Event("change", { bubbles: true }));
        }
      } else {
        el.placeholder = "";
      }
    });

    // Live cell editing without destroying focus (commit on blur/Enter or live recompute for non-focused)
    ws.addEventListener("change", e => {
      const el = e.target;
      if (!el || !el.isConnected || (el.dataset && el.dataset.skipBlur === "1")) return;
      // If user focused a "0" cell, typed nothing, and moved away -> restore "0" cleanly with zero re-render
      if (el.dataset && el.dataset.wasZero === "1" && el.value.trim() === "") {
        el.value = "0";
        el.placeholder = "";
        delete el.dataset.wasZero;
        return;
      }
      if (el.dataset) delete el.dataset.wasZero;
      if (el.dataset.grid) {
        const r = Number(el.dataset.r), c = Number(el.dataset.c);
        state[el.dataset.grid][r][c] = el.value.trim() || "0";
        state.gjStep = 0; state.elimStep = 0;
        if (el.dataset.grid === "rrefA") state.rrefStep = 0;
        render();
      } else if (el.dataset.vec) {
        state[el.dataset.vec][Number(el.dataset.i)] = el.value.trim() || "0";
        if (el.dataset.vec === "rrefB") state.rrefStep = 0;
        render();
      } else if (el.dataset.scalar) {
        state[el.dataset.scalar] = el.value.trim() || "0";
        render();
      } else if (el.dataset.tri) {
        const [i, j] = el.dataset.tri.split(":").map(Number);
        state.triP[i][j] = el.value.trim() || "0";
        render();
      } else if (el.dataset.boxo !== undefined) {
        state.boxO[Number(el.dataset.boxo)] = el.value.trim() || "0";
        render();
      } else if (el.dataset.boxe) {
        const [i, j] = el.dataset.boxe.split(":").map(Number);
        state.boxE[i][j] = el.value.trim() || "0";
        render();
      } else if (el.dataset.drill) {
        const [i, j] = el.dataset.drill.split(":").map(Number);
        state.drillInputs[i][j] = el.value.trim();
        state.drillChecked = false;
      } else if (el.dataset.drillM) {
        const [k, i, j] = el.dataset.drillM.split(":").map(Number);
        if (state.drillInputs[k] && state.drillInputs[k][i]) state.drillInputs[k][i][j] = el.value.trim();
        state.drillChecked = false;
      } else if (el.dataset.subDim) {
        if (el.dataset.subDim === "m") state.subM = Number(el.value);
        if (el.dataset.subDim === "n") state.subN = Number(el.value);
        state.subA = resizeRawGrid(state.subA, state.subM, state.subN, false);
        render();
      } else if (el.dataset.rrefDim) {
        if (el.dataset.rrefDim === "m") state.rrefM = Number(el.value);
        if (el.dataset.rrefDim === "n") state.rrefN = Number(el.value);
        state.rrefA = resizeRawGrid(state.rrefA, state.rrefM, state.rrefN, false);
        state.rrefB = resizeVec(state.rrefB, state.rrefM);
        state.rrefStep = 0;
        render();
      } else if (el.dataset.opDim) {
        const val = Number(el.value);
        if (el.dataset.opDim === "m") state.opM = val;
        if (el.dataset.opDim === "k") state.opK = val;
        if (el.dataset.opDim === "p") state.opP = val;
        state.opA = resizeRawGrid(state.opA, state.opM, state.opK, false);
        state.opB = resizeRawGrid(state.opB, state.opK, state.opP, false);
        state.opHover = [0, 0];
        render();
      }
    });

    ws.addEventListener("input", e => {
      const el = e.target;
      if (el.id === "docs-search-input") {
        state.docQuery = el.value;
        updateDocsDOM();
      } else if (el.id === "drill-topic-search") {
        state.drillSearchQuery = el.value;
        state.drillActiveIdx = 0;
        updateDrillTopicMenuDOM();
      } else if (el.dataset.drill) {
        const [i, j] = el.dataset.drill.split(":").map(Number);
        state.drillInputs[i][j] = el.value;
        state.drillValidationError = null;
        el.classList.remove("correct", "wrong", "invalid-fmt");
        syncDesmosBeqDOM(el, true);
      } else if (el.dataset.drillM) {
        const [k, i, j] = el.dataset.drillM.split(":").map(Number);
        if (state.drillInputs[k] && state.drillInputs[k][i]) state.drillInputs[k][i][j] = el.value;
        state.drillValidationError = null;
        el.classList.remove("correct", "wrong", "invalid-fmt");
      }
    });

    // Arrow key navigation inside matrix grids
    ws.addEventListener("keydown", e => {
      const el = e.target;
      if (el.id === "drill-topic-search") {
        const matches = filterDrillTopics(state.drillSearchQuery);
        if (e.key === "ArrowDown") {
          e.preventDefault();
          if (matches.length) {
            state.drillActiveIdx = (state.drillActiveIdx + 1) % matches.length;
            updateDrillTopicMenuDOM();
          }
          return;
        }
        if (e.key === "ArrowUp") {
          e.preventDefault();
          if (matches.length) {
            state.drillActiveIdx = (state.drillActiveIdx - 1 + matches.length) % matches.length;
            updateDrillTopicMenuDOM();
          }
          return;
        }
        if (e.key === "Enter") {
          e.preventDefault();
          const chosen = matches[state.drillActiveIdx] || matches[0];
          if (chosen) {
            state.drillKind = chosen.topic.id;
            state.drillMenuOpen = false;
            state.drillSearchQuery = "";
            state.drillActiveIdx = 0;
            ensureDrill(true);
            render();
          }
          return;
        }
        if (e.key === "Escape") {
          e.preventDefault();
          state.drillMenuOpen = false;
          state.drillSearchQuery = "";
          state.drillActiveIdx = 0;
          render();
          return;
        }
        return;
      }
      if (el.dataset && el.dataset.beqInput && e.key === "Enter") {
        e.preventDefault();
        state.drillChecked = true;
        render();
        return;
      }
      if (!el.classList.contains("mat-cell-input")) return;
      if (e.key === "Enter") {
        el.dispatchEvent(new Event("change", { bubbles: true }));
        return;
      }
      if (el.dataset.vec === "rrefB") {
        const idx = Number(el.dataset.i);
        let next = null;
        if (e.key === "ArrowUp") next = ws.querySelector(`input[data-vec="rrefB"][data-i="${idx - 1}"]`);
        else if (e.key === "ArrowDown") next = ws.querySelector(`input[data-vec="rrefB"][data-i="${idx + 1}"]`);
        else if (e.key === "ArrowLeft" && el.selectionStart === 0) next = ws.querySelector(`input[data-grid="rrefA"][data-r="${idx}"][data-c="${state.rrefN - 1}"]`);
        if (next) {
          e.preventDefault();
          next.focus();
          next.select();
        }
        return;
      }
      if (!el.dataset.grid) return;
      const r = Number(el.dataset.r), c = Number(el.dataset.c);
      let nr = r, nc = c;
      if (e.key === "ArrowUp") nr--;
      else if (e.key === "ArrowDown") nr++;
      else if (e.key === "ArrowLeft" && el.selectionStart === 0) nc--;
      else if (e.key === "ArrowRight" && el.selectionEnd === el.value.length) nc++;
      else return;
      let next = ws.querySelector(`input[data-grid="${el.dataset.grid}"][data-r="${nr}"][data-c="${nc}"]`);
      if (!next && el.dataset.grid === "rrefA" && state.rrefAug && nc === state.rrefN) {
        next = ws.querySelector(`input[data-vec="rrefB"][data-i="${nr}"]`);
      }
      if (next) {
        e.preventDefault();
        next.focus();
        next.select();
        next.dataset.autoSel = "1";
      }
    });

    // Capture-phase reload shortcut guard (blocks accidental Cmd+R / Ctrl+R / F5 in Exam menu or active exam)
    window.addEventListener("keydown", e => {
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

    // Native browser reload / close / navigation confirmation + instant state snapshot
    window.addEventListener("beforeunload", e => {
      saveActiveExamState();
      if (shouldGuardExamReload() && !allowIntentionalReload) {
        e.preventDefault();
        e.returnValue = "";
        return "";
      }
    });

    window.addEventListener("pagehide", () => {
      saveActiveExamState();
    });

    // Keep Desmos KaTeX caret synced across all browsers on selection, click, focus, and arrow keys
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

    document.addEventListener("keydown", e => {
      if (e.key === "Escape" && state.drillMenuOpen) {
        state.drillMenuOpen = false;
        state.drillSearchQuery = "";
        state.drillActiveIdx = 0;
        render();
        return;
      }
      if (e.key === "Escape" && state.openDimMenu) {
        state.openDimMenu = null;
        render();
        return;
      }
      if (e.key === "Escape" && state.exam.open && state.exam.openTopicMenu) {
        state.exam.openTopicMenu = null;
        syncTopicSetupUI();
        return;
      }
      if (e.target.tagName === "INPUT" || e.target.tagName === "SELECT") return;
      if (e.key === "[" || e.key === "]") {
        const delta = e.key === "]" ? 1 : -1;
        if (state.mode === "inverse" && state.invTab === "gj") {
          state.gjStep = Math.max(0, state.gjStep + delta);
          render();
        } else if (state.mode === "elimination") {
          state.elimStep = Math.max(0, state.elimStep + delta);
          render();
        } else if (state.mode === "rref") {
          state.rrefStep = Math.max(0, state.rrefStep + delta);
          render();
        }
      }
    });

    document.addEventListener("click", e => {
      if (state.openDimMenu && e.target.isConnected && !e.target.closest("[data-dim-picker]")) {
        state.openDimMenu = null;
        render();
      }
      if (state.drillMenuOpen && e.target.isConnected && !e.target.closest("[data-drill-topic-box]")) {
        state.drillMenuOpen = false;
        state.drillSearchQuery = "";
        state.drillActiveIdx = 0;
        render();
      }
    });

    ws.addEventListener("click", e => {
      const t = e.target.closest("button, [data-click-mat], [data-gj-step], [data-elim-step], [data-rref-step]");
      if (!t) return;

      if (t.dataset.dimToggle) {
        state.openDimMenu = state.openDimMenu === t.dataset.dimToggle ? null : t.dataset.dimToggle;
        render();
        return;
      }
      if (t.dataset.dimPick) {
        const [scope, axis, valStr] = t.dataset.dimPick.split(":");
        const val = Number(valStr);
        state.openDimMenu = null;
        if (scope === "rref") {
          if (axis === "m") state.rrefM = val;
          if (axis === "n") state.rrefN = val;
          state.rrefA = resizeRawGrid(state.rrefA, state.rrefM, state.rrefN, false);
          state.rrefB = resizeVec(state.rrefB, state.rrefM);
          state.rrefStep = 0;
        } else if (scope === "sub") {
          if (axis === "m") state.subM = val;
          if (axis === "n") state.subN = val;
          state.subA = resizeRawGrid(state.subA, state.subM, state.subN, false);
        } else if (scope === "op") {
          if (axis === "m") state.opM = val;
          if (axis === "k") state.opK = val;
          if (axis === "p") state.opP = val;
          state.opA = resizeRawGrid(state.opA, state.opM, state.opK, false);
          state.opB = resizeRawGrid(state.opB, state.opK, state.opP, false);
          state.opHover = [0, 0];
        }
        render();
        return;
      }

      if (t.dataset.setN) {
        state.n = Number(t.dataset.setN);
        state.A = resizeRawGrid(state.A, state.n, state.n, true);
        state.b = resizeVec(state.b, state.n);
        state.gjStep = 0; state.elimStep = 0; state.cofCell = [0, 0]; state.detExpIdx = 0;
        render();
      } else if (t.dataset.action === "eye") {
        state.A = Array.from({ length: state.n }, (_, i) => Array.from({ length: state.n }, (_, j) => (i === j ? "1" : "0")));
        state.gjStep = 0; state.elimStep = 0; render();
      } else if (t.dataset.action === "zero") {
        state.A = Array.from({ length: state.n }, () => Array(state.n).fill("0"));
        state.gjStep = 0; state.elimStep = 0; render();
      } else if (t.dataset.action === "transpose") {
        const T = E.transpose(parseGrid(state.A));
        state.A = T.map(row => row.map(v => v.toStr()));
        state.gjStep = 0; state.elimStep = 0; render();
      } else if (t.dataset.action === "rand-unimod") {
        const n = state.n;
        const L = E.eye(n), U = E.eye(n);
        for (let i = 0; i < n; i++) {
          for (let j = 0; j < i; j++) L[i][j] = Frac.of(Math.floor(Math.random() * 5) - 2);
          for (let j = i + 1; j < n; j++) U[i][j] = Frac.of(Math.floor(Math.random() * 5) - 2);
        }
        const M = E.mul(L, U);
        state.A = M.map(row => row.map(v => v.toStr()));
        state.gjStep = 0; state.elimStep = 0; render();
      } else if (t.dataset.action === "copy-inv-to-a") {
        const inv = E.invertAllMethods(parseGrid(state.A)).inverse;
        if (inv) {
          state.A = inv.map(row => row.map(v => v.toStr()));
          state.gjStep = 0; state.elimStep = 0; render();
        }
      } else if (t.dataset.invTab) {
        const changed = state.invTab !== t.dataset.invTab;
        state.invTab = t.dataset.invTab; render({ animateTab: changed });
      } else if (t.dataset.gjDelta) {
        state.gjStep = Math.max(0, state.gjStep + Number(t.dataset.gjDelta)); render();
      } else if (t.dataset.gjStep !== undefined) {
        state.gjStep = Number(t.dataset.gjStep); render();
      } else if (t.dataset.elimDelta) {
        state.elimStep = Math.max(0, state.elimStep + Number(t.dataset.elimDelta)); render();
      } else if (t.dataset.elimStep !== undefined) {
        state.elimStep = Number(t.dataset.elimStep); render();
      } else if (t.dataset.rrefTab) {
        const changed = state.rrefTab !== t.dataset.rrefTab;
        state.rrefTab = t.dataset.rrefTab; render({ animateTab: changed });
      } else if (t.dataset.rrefDelta) {
        state.rrefStep = Math.max(0, state.rrefStep + Number(t.dataset.rrefDelta)); render();
      } else if (t.dataset.rrefStep !== undefined) {
        state.rrefStep = Number(t.dataset.rrefStep); render();
      } else if (t.dataset.rrefAug) {
        state.rrefAug = t.dataset.rrefAug === "on";
        state.rrefStep = 0;
        render();
      } else if (t.dataset.action === "rref-transpose") {
        const T = E.transpose(parseGrid(state.rrefA));
        const newM = Math.min(5, T.length);
        const newN = Math.min(6, T[0].length);
        state.rrefM = newM; state.rrefN = newN;
        state.rrefA = T.slice(0, newM).map(row => row.slice(0, newN).map(v => v.toStr()));
        state.rrefB = resizeVec(state.rrefB, newM);
        state.rrefStep = 0; render();
      } else if (t.dataset.action === "rref-random") {
        const m = state.rrefM, n = state.rrefN;
        const maxR = Math.min(m, n);
        const targetR = maxR > 1 && Math.random() < 0.65 ? maxR - 1 : maxR;
        const randInt = (lo, hi) => Math.floor(Math.random() * (hi - lo + 1)) + lo;
        const L = Array.from({ length: m }, (_, i) => Array.from({ length: targetR }, (_, j) =>
          Frac.of(i === j ? 1 : (i > j ? randInt(-2, 2) : 0))
        ));
        const U = Array.from({ length: targetR }, (_, i) => Array.from({ length: n }, (_, j) =>
          Frac.of(j < i ? 0 : (j === i ? (Math.random() < 0.7 ? 1 : 2) : randInt(-2, 2)))
        ));
        const M = E.mul(L, U);
        state.rrefA = M.map(row => row.map(v => v.toStr()));
        const xTrue = Array.from({ length: n }, () => Frac.of(randInt(-2, 2)));
        const bVec = E.mulVec(M, xTrue);
        state.rrefB = bVec.map(v => v.toStr());
        state.rrefStep = 0; render();
      } else if (t.dataset.action === "rref-strang") {
        state.rrefM = 3; state.rrefN = 4; state.rrefAug = true;
        state.rrefA = [["1", "2", "2", "2"], ["2", "4", "6", "8"], ["3", "6", "8", "10"]];
        state.rrefB = ["1", "5", "6"];
        state.rrefStep = 0; render();
      } else if (t.dataset.action === "rref-l26") {
        state.rrefM = 3; state.rrefN = 5; state.rrefAug = false;
        state.rrefA = [["1", "2", "2", "4", "6"], ["1", "2", "3", "6", "9"], ["0", "0", "1", "2", "3"]];
        state.rrefB = ["0", "0", "0"];
        state.rrefStep = 0; render();
      } else if (t.dataset.action === "rref-swap") {
        state.rrefM = 3; state.rrefN = 3; state.rrefAug = true;
        state.rrefA = [["0", "2", "1"], ["1", "-2", "-3"], ["-1", "1", "2"]];
        state.rrefB = ["-8", "0", "3"];
        state.rrefStep = 0; render();
      } else if (t.dataset.action === "rref-inconsistent") {
        state.rrefM = 3; state.rrefN = 3; state.rrefAug = true;
        state.rrefA = [["1", "2", "1"], ["2", "4", "2"], ["1", "3", "2"]];
        state.rrefB = ["1", "5", "2"];
        state.rrefStep = 0; render();
      } else if (t.dataset.action === "rref-unique") {
        state.rrefM = 3; state.rrefN = 3; state.rrefAug = true;
        state.rrefA = [["1", "2", "1"], ["2", "5", "2"], ["1", "3", "2"]];
        state.rrefB = ["2", "5", "4"];
        state.rrefStep = 0; render();
      } else if (t.dataset.action === "rref-clear") {
        state.rrefA = Array.from({ length: state.rrefM }, () => Array(state.rrefN).fill("0"));
        state.rrefB = Array(state.rrefM).fill("0");
        state.rrefStep = 0; render();
      } else if (t.dataset.action === "rref-send-subspaces") {
        state.subM = state.rrefM; state.subN = Math.max(2, state.rrefN);
        state.subA = resizeRawGrid(state.rrefA, state.subM, state.subN, false);
        state.mode = "subspaces";
        history.replaceState(null, "", "#subspaces");
        render({ animate: true });
      } else if (t.dataset.action === "rref-practice") {
        state.drillKind = state.rrefAug ? "axb_complete" : "null2x3";
        ensureDrill(true);
        state.mode = "drills";
        history.replaceState(null, "", "#drills");
        render({ animate: true });
      } else if (t.dataset.eigN) {
        state.eigN = Number(t.dataset.eigN);
        state.eigA = resizeRawGrid(state.eigA, state.eigN, state.eigN, true);
        if (state.eigN === 3 && state.eigTab === "geometry") state.eigTab = "derivation";
        render();
      } else if (t.dataset.eigTab) {
        const changed = state.eigTab !== t.dataset.eigTab;
        state.eigTab = t.dataset.eigTab; render({ animateTab: changed });
      } else if (t.dataset.action === "eig-transpose") {
        const T = E.transpose(parseGrid(state.eigA));
        state.eigA = T.map(row => row.map(v => v.toStr()));
        render();
      } else if (t.dataset.action === "eig-random") {
        const randInt = (lo, hi) => Math.floor(Math.random() * (hi - lo + 1)) + lo;
        if (state.eigN === 2) {
          const l1 = randInt(-3, 4);
          let l2 = randInt(-2, 5);
          if (l2 === l1) l2 += 2;
          // Clean unimodular similarity S * diag(l1, l2) * S^-1
          const S = [[1, 1], [randInt(-1, 2) || 1, 0]];
          S[1][1] = S[1][0] + 1;
          const mS = S.map(r => r.map(x => Frac.of(x)));
          const invS = E.invertAllMethods(mS).inverse;
          const Lam = [[Frac.of(l1), Frac.ZERO], [Frac.ZERO, Frac.of(l2)]];
          const M = invS ? E.mul(E.mul(mS, Lam), invS) : [[Frac.of(4), Frac.of(1)], [Frac.of(2), Frac.of(3)]];
          state.eigA = M.map(row => row.map(v => v.toStr()));
        } else {
          const l1 = randInt(-2, 2), l2 = l1 + 1, l3 = l2 + 2;
          const S = E.eye(3);
          S[1][0] = Frac.of(randInt(-1, 1) || 1);
          S[2][1] = Frac.of(randInt(-1, 1) || -1);
          const invS = E.invertAllMethods(S).inverse;
          const Lam = [[Frac.of(l1), Frac.ZERO, Frac.ZERO], [Frac.ZERO, Frac.of(l2), Frac.ZERO], [Frac.ZERO, Frac.ZERO, Frac.of(l3)]];
          const M = E.mul(E.mul(S, Lam), invS);
          state.eigA = M.map(row => row.map(v => v.toStr()));
        }
        render();
      } else if (t.dataset.action === "eig-clear") {
        state.eigA = Array.from({ length: state.eigN }, () => Array(state.eigN).fill("0"));
        render();
      } else if (t.dataset.action === "eig-slide8") {
        state.eigN = 2; state.eigA = [["2", "-1"], ["-1", "2"]]; render();
      } else if (t.dataset.action === "eig-markov") {
        state.eigN = 2; state.eigA = [["0.8", "0.3"], ["0.2", "0.7"]]; render();
      } else if (t.dataset.action === "eig-shear") {
        state.eigN = 2; state.eigA = [["1", "0"], ["1", "1"]]; render();
      } else if (t.dataset.action === "eig-irr") {
        state.eigN = 2; state.eigA = [["1", "2"], ["1", "3"]]; render();
      } else if (t.dataset.action === "eig-rot") {
        state.eigN = 2; state.eigA = [["0", "-1"], ["1", "0"]]; render();
      } else if (t.dataset.action === "eig-final24") {
        state.eigN = 2; state.eigA = [["1", "-3"], ["-4", "2"]]; render();
      } else if (t.dataset.action === "eig-3x3") {
        state.eigN = 3; state.eigA = [["2", "1", "0"], ["0", "3", "1"], ["0", "0", "5"]];
        if (state.eigTab === "geometry") state.eigTab = "derivation";
        render();
      } else if (t.dataset.action === "eig-send-rref") {
        state.rrefM = state.eigN; state.rrefN = state.eigN;
        state.rrefA = state.eigA.map(r => [...r]);
        state.rrefB = Array(state.eigN).fill("0");
        state.rrefAug = false; state.rrefStep = 0;
        state.mode = "rref";
        history.replaceState(null, "", "#rref");
        render({ animate: true });
      } else if (t.dataset.action === "eig-practice") {
        state.drillKind = "eig_full";
        ensureDrill(true);
        state.mode = "drills";
        history.replaceState(null, "", "#drills");
        render({ animate: true });
      } else if (t.dataset.detTab) {
        const changed = state.detTab !== t.dataset.detTab;
        state.detTab = t.dataset.detTab; render({ animateTab: changed });
      } else if (t.dataset.detExp) {
        const [m, idx] = t.dataset.detExp.split(":");
        state.detExpMode = m; state.detExpIdx = Number(idx); render();
      } else if (t.dataset.clickMat === "cof-inv") {
        state.cofCell = [Number(t.dataset.r), Number(t.dataset.c)]; render();
      } else if (t.dataset.clickMat === "op-ab") {
        state.opHover = [Number(t.dataset.r), Number(t.dataset.c)]; render();
      } else if (t.dataset.opTab) {
        const changed = state.opTab !== t.dataset.opTab;
        state.opTab = t.dataset.opTab; render({ animateTab: changed });
      } else if (t.dataset.opPow) {
        state.opPowExp = Number(t.dataset.opPow); render();
      } else if (t.dataset.action === "op-square") {
        state.opM = 2; state.opK = 2; state.opP = 2;
        state.opA = [["1", "0"], ["2", "1"]];
        state.opB = [["1", "3"], ["0", "1"]];
        state.opHover = [0, 0]; render();
      } else if (t.dataset.action === "sub-l26") {
        state.subM = 3; state.subN = 5;
        state.subA = [["1", "2", "2", "4", "6"], ["1", "2", "3", "6", "9"], ["0", "0", "1", "2", "3"]];
        render();
      } else if (t.dataset.action === "sub-rank1") {
        state.subM = 3; state.subN = 3;
        state.subA = [["1", "3", "10"], ["2", "6", "20"], ["3", "9", "30"]];
        render();
      } else if (t.dataset.vecDim) {
        const nextDim = Number(t.dataset.vecDim);
        const was2D = state.vecDim === 2;
        state.vecDim = nextDim;
        state.vecU = resizeVec(state.vecU, state.vecDim);
        state.vecV = resizeVec(state.vecV, state.vecDim);
        if (was2D && nextDim === 3 && state.vecU[2] === "0" && state.vecV[2] === "0") {
          state.vecU[2] = "2";
          state.vecV[2] = "3";
        }
        render();
      } else if (t.dataset.action === "vec-cam-reset") {
        state.vecCam = { yaw: 1.05, pitch: 0.36 };
        drawVectorCanvas();
      } else if (t.dataset.action === "box-cam-reset") {
        state.boxCam = { yaw: 0.92, pitch: 0.34 };
        drawBox3DCanvas();
      } else if (t.dataset.drillChoice) {
        state.drillInputs = [[t.dataset.drillChoice]];
        state.drillChecked = false;
        render();
      } else if (t.dataset.action === "drill-topic-open") {
        e.stopPropagation();
        state.drillMenuOpen = true;
        state.drillSearchQuery = "";
        state.drillActiveIdx = Math.max(0, DRILL_TOPICS.findIndex(k => k.id === state.drillKind));
        render();
        const inp = document.getElementById("drill-topic-search");
        if (inp) inp.focus();
      } else if (t.dataset.action === "drill-topic-close") {
        e.stopPropagation();
        state.drillMenuOpen = false;
        state.drillSearchQuery = "";
        state.drillActiveIdx = 0;
        render();
      } else if (t.dataset.action === "drill-topic-clear") {
        e.stopPropagation();
        state.drillSearchQuery = "";
        state.drillActiveIdx = 0;
        const inp = document.getElementById("drill-topic-search");
        if (inp) { inp.value = ""; inp.focus(); }
        updateDrillTopicMenuDOM();
      } else if (t.dataset.drillKind) {
        e.stopPropagation();
        state.drillKind = t.dataset.drillKind;
        state.drillMenuOpen = false;
        state.drillSearchQuery = "";
        state.drillActiveIdx = 0;
        ensureDrill(true); render();
      } else if (t.dataset.drillDiff) {
        state.drillDiff = t.dataset.drillDiff;
        ensureDrill(true); render();
      } else if (t.dataset.action === "open-exam-setup") {
        openExamOverlay("setup");
      } else if (t.dataset.action === "drill-check") {
        const d = state.drill;
        const dType = d.expectedChoice ? "choice" : (d.answerType === "b_equation" ? "b_equation" : (d.expectedMatrices ? "multi_matrix" : "matrix"));
        const invalid = findInvalidNumericEntries(dType, state.drillInputs, "drill");
        if (invalid) {
          state.drillChecked = false;
          state.drillValidationError = invalid;
          render();
          if (invalid.firstSelector) {
            const badEl = ws.querySelector(invalid.firstSelector);
            if (badEl) { badEl.focus(); badEl.select(); }
          }
        } else {
          state.drillValidationError = null;
          state.drillChecked = true;
          render();
        }
      } else if (t.dataset.action === "drill-reveal") {
        state.drillReveal = !state.drillReveal; render();
      } else if (t.dataset.action === "drill-new") {
        ensureDrill(true); render();
      } else if (t.dataset.openDoc) {
        openDocGuide(t.dataset.openDoc, false);
      } else if (t.dataset.docSelect) {
        state.docActiveId = t.dataset.docSelect;
        history.replaceState(null, "", `#docs:${state.docActiveId}`);
        updateDocsDOM();
      } else if (t.dataset.docCat) {
        state.docCategory = t.dataset.docCat;
        render();
      } else if (t.dataset.docClear) {
        state.docQuery = "";
        const inp = document.getElementById("docs-search-input");
        if (inp) { inp.value = ""; inp.focus(); }
        updateDocsDOM();
      } else if (t.dataset.docBack) {
        const backMode = state.docReturnMode || "inverse";
        state.docReturnMode = null;
        state.mode = backMode;
        history.replaceState(null, "", `#${state.mode}`);
        render({ animate: true });
      } else if (t.dataset.docResumeExam) {
        resumePausedExam();
      } else if (t.dataset.docTry) {
        const doc = D.getDocById(t.dataset.docTry);
        if (doc && doc.tryMode) {
          state.mode = doc.tryMode;
          if (doc.tryTab) {
            if (doc.tryMode === "inverse") state.invTab = doc.tryTab;
            if (doc.tryMode === "rref") state.rrefTab = doc.tryTab;
            if (doc.tryMode === "eigen") state.eigTab = doc.tryTab;
            if (doc.tryMode === "determinant") state.detTab = doc.tryTab;
            if (doc.tryMode === "operations") state.opTab = doc.tryTab;
          }
          if (doc.id === "det-4x4-combo" && state.n < 4) {
            state.n = 4;
            state.A = [["1", "2", "3", "0"], ["2", "6", "6", "1"], ["-1", "0", "0", "3"], ["0", "2", "0", "7"]];
            state.b = resizeVec(state.b, 4);
          }
          history.replaceState(null, "", `#${state.mode}`);
          render({ animate: true });
        }
      } else if (t.dataset.docDrill) {
        const doc = D.getDocById(t.dataset.docDrill);
        if (doc && doc.drillKind) {
          state.drillKind = doc.drillKind;
          if (doc.id === "det-4x4-combo") state.drillDiff = "hard";
          ensureDrill(true);
          state.mode = "drills";
          history.replaceState(null, "", "#drills");
          render({ animate: true });
        }
      } else if (t.dataset.action === "drill-open-solver") {
        const d = state.drill;
        if (!d.A) return;
        if (d.kind && d.kind.startsWith("eig_")) {
          const mat = d.A;
          state.eigN = mat.length === 3 ? 3 : 2;
          state.eigA = mat.slice(0, state.eigN).map(r => r.slice(0, state.eigN).map(v => typeof v === "string" ? v : v.toStr()));
          state.eigTab = "derivation";
          state.mode = "eigen";
        } else if (d.kind === "axb_complete" || d.kind === "axb_cond" || d.kind === "axb_param" || d.kind === "axb_cases") {
          state.rrefM = d.A.length; state.rrefN = d.A[0].length;
          state.rrefA = d.A.map(r => r.map(v => typeof v === "string" ? v : v.toStr()));
          state.rrefAug = Boolean(d.b);
          state.rrefB = d.b ? d.b.map(v => typeof v === "string" ? v : v.toStr()) : Array(state.rrefM).fill("0");
          state.rrefStep = 0;
          state.rrefTab = d.kind === "axb_cases" ? "cases" : "solution";
          state.mode = "rref";
        } else if (d.kind === "mat_poly") {
          state.opM = d.A.length; state.opK = d.A[0].length; state.opP = d.A[0].length;
          state.opA = d.A.map(r => r.map(v => typeof v === "string" ? v : v.toStr()));
          state.opB = d.A.map(r => r.map(v => typeof v === "string" ? v : v.toStr()));
          state.opTab = "pow";
          state.mode = "operations";
        } else if (d.kind === "null2x3" || d.kind === "colspace_check" || d.kind === "indep_basis_q" || d.kind === "basis_3spaces" || d.kind === "complete_basis") {
          state.subM = d.A.length; state.subN = d.A[0].length;
          state.subA = d.A.map(r => r.map(v => typeof v === "string" ? v : v.toStr()));
          state.mode = "subspaces";
        } else {
          state.n = d.A.length;
          state.A = d.A.map(r => r.map(v => typeof v === "string" ? v : v.toStr()));
          state.gjStep = 0; state.elimStep = 0;
          if (d.kind === "cof3") {
            state.mode = "inverse";
            state.invTab = "cof";
          } else {
            state.mode = d.kind === "det3" ? "determinant" : ((d.kind === "lu3" || d.kind === "palu3" || d.kind === "ldl3") ? "elimination" : "inverse");
          }
        }
        render();
      }
    });

    // Full-screen Exam Overlay Event Delegation
    const exHost = document.getElementById("exam-overlay");

    // 120fps direct pointer scrubbing on precision ruler sliders
    let activeRuler = null;
    function scrubRulerFromPointer(track, clientX) {
      const rect = track.getBoundingClientRect();
      if (rect.width <= 0) return;
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      const min = Number(track.dataset.min);
      const max = Number(track.dataset.max);
      const val = Math.round(min + ratio * (max - min));
      updateRulerDOM(exHost, track.dataset.rulerTrack, val, true);
    }

    exHost.addEventListener("pointerdown", e => {
      const snapLbl = e.target.closest("[data-ruler-snap]");
      if (snapLbl) {
        const [kind, vStr] = snapLbl.dataset.rulerSnap.split(":");
        updateRulerDOM(exHost, kind, Number(vStr), true);
        return;
      }
      const track = e.target.closest("[data-ruler-track]");
      if (!track) return;
      e.preventDefault();
      activeRuler = track;
      track.classList.add("dragging");
      if (track.setPointerCapture) track.setPointerCapture(e.pointerId);
      scrubRulerFromPointer(track, e.clientX);
    });

    exHost.addEventListener("pointermove", e => {
      if (!activeRuler) return;
      scrubRulerFromPointer(activeRuler, e.clientX);
    });

    const endRulerDrag = () => {
      if (!activeRuler) return;
      activeRuler.classList.remove("dragging");
      activeRuler = null;
    };
    exHost.addEventListener("pointerup", endRulerDrag);
    exHost.addEventListener("pointercancel", endRulerDrag);

    exHost.addEventListener("input", e => {
      const el = e.target;
      if (el.dataset.examCell) {
        const [r, c] = el.dataset.examCell.split(":").map(Number);
        const cur = state.exam.answers[state.exam.current];
        if (cur && cur[r]) cur[r][c] = el.value;
        el.classList.remove("correct", "wrong", "invalid-fmt");
        state.exam.validationError = null;
        syncDesmosBeqDOM(el, true);
        saveActiveExamState();
      } else if (el.dataset.examMcell) {
        const [k, r, c] = el.dataset.examMcell.split(":").map(Number);
        const cur = state.exam.answers[state.exam.current];
        if (cur && cur[k] && cur[k][r]) cur[k][r][c] = el.value;
        el.classList.remove("correct", "wrong", "invalid-fmt");
        state.exam.validationError = null;
        saveActiveExamState();
      } else if (el.dataset.examNum === "count" || el.dataset.examNum === "timer" || el.dataset.examNum === "attempts") {
        // Strip decimals and non-digits live so floats like 5.1 can never be entered
        const digits = el.value.replace(/\D/g, "");
        if (el.value !== digits) el.value = digits;
        if (digits !== "") updateRulerDOM(exHost, el.dataset.examNum, digits, true);
      }
    });

    exHost.addEventListener("change", e => {
      const el = e.target;
      if (el.dataset.examNum === "count" || el.dataset.examNum === "timer" || el.dataset.examNum === "attempts") {
        updateRulerDOM(exHost, el.dataset.examNum, el.value, true);
        el.value = String(el.dataset.examNum === "count" ? state.exam.count : (el.dataset.examNum === "timer" ? state.exam.timerMin : state.exam.maxAttempts));
      }
    });

    exHost.addEventListener("keydown", e => {
      const el = e.target;
      if (el.dataset && el.dataset.examReviewHistory !== undefined && (e.key === "Enter" || e.key === " ")) {
        e.preventDefault();
        openHistoricalExam(Number(el.dataset.examReviewHistory));
        return;
      }
      if (el.dataset && el.dataset.rulerTrack) {
        const kind = el.dataset.rulerTrack;
        const step = e.shiftKey ? 5 : 1;
        const cur = kind === "count" ? state.exam.count : (kind === "timer" ? state.exam.timerMin : state.exam.maxAttempts);
        if (e.key === "ArrowRight" || e.key === "ArrowUp") {
          e.preventDefault();
          updateRulerDOM(exHost, kind, cur + step, true);
        } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
          e.preventDefault();
          updateRulerDOM(exHost, kind, cur - step, true);
        }
        return;
      }
      if (!el.dataset || (!el.dataset.examCell && !el.dataset.examMcell)) return;
      if (e.key === "Enter") {
        e.preventDefault();
        const ex = state.exam;
        if (ex.phase !== "active") return;
        if (ex.gradingMode === "instant" || (Number(ex.maxAttempts) || 0) > 0) {
          if (!ex.checked[ex.current]) checkCurrentQuestion();
          else if (ex.current < ex.questions.length - 1) {
            ex.current++;
            saveActiveExamState();
            renderExamOverlay({ animateStage: true });
          } else {
            finishExam();
          }
        } else if (ex.current < ex.questions.length - 1) {
          ex.current++;
          saveActiveExamState();
          renderExamOverlay({ animateStage: true });
        }
        return;
      }
      if (el.dataset.examMcell) {
        const [k, r, c] = el.dataset.examMcell.split(":").map(Number);
        let nr = r, nc = c;
        if (e.key === "ArrowUp") nr--;
        else if (e.key === "ArrowDown") nr++;
        else if (e.key === "ArrowLeft" && el.selectionStart === 0) nc--;
        else if (e.key === "ArrowRight" && el.selectionEnd === el.value.length) nc++;
        else return;
        const next = exHost.querySelector(`input[data-exam-mcell="${k}:${nr}:${nc}"]`);
        if (next) {
          e.preventDefault();
          next.focus();
          next.select();
        }
        return;
      }
      const [r, c] = el.dataset.examCell.split(":").map(Number);
      let nr = r, nc = c;
      if (e.key === "ArrowUp") nr--;
      else if (e.key === "ArrowDown") nr++;
      else if (e.key === "ArrowLeft" && el.selectionStart === 0) nc--;
      else if (e.key === "ArrowRight" && el.selectionEnd === el.value.length) nc++;
      else return;
      const next = exHost.querySelector(`input[data-exam-cell="${nr}:${nc}"]`);
      if (next) {
        e.preventDefault();
        next.focus();
        next.select();
      }
    });

    exHost.addEventListener("click", e => {
      const ex = state.exam;
      const t = e.target.closest("button, [data-exam-review-history]");

      // Close open topic dropdown smoothly in-place when clicking outside
      if (ex.openTopicMenu && !e.target.closest(".topic-card-wrap")) {
        ex.openTopicMenu = null;
        syncTopicSetupUI();
        if (!t) return;
      }
      if (e.target && e.target.id === "exam-share-url-input") {
        e.target.select();
        return;
      }
      if (!t) return;

      if (t.dataset.openDoc) {
        if (ex.phase === "active" && !ex.allowDocHints && !ex.isPracticeSession) return;
        openDocGuide(t.dataset.openDoc, true);
        return;
      }

      if (t.dataset.rulerStep) {
        const [kind, deltaStr] = t.dataset.rulerStep.split(":");
        const cur = kind === "count" ? ex.count : (kind === "timer" ? ex.timerMin : ex.maxAttempts);
        updateRulerDOM(exHost, kind, cur + Number(deltaStr), true);
        return;
      }

      if (t.dataset.examChoice) {
        if (ex.phase === "active" && !ex.checked[ex.current]) {
          ex.answers[ex.current] = [[t.dataset.examChoice]];
          saveActiveExamState();
          renderExamOverlay();
        }
        return;
      }

      if (t.dataset.examMenu) {
        const tid = t.dataset.examMenu;
        ex.openTopicMenu = ex.openTopicMenu === tid ? null : tid;
        syncTopicSetupUI();
      } else if (t.dataset.examSubAll) {
        const tid = t.dataset.examSubAll;
        const meta = E.EXAM_TOPICS.find(x => x.id === tid);
        if (meta) {
          if (!ex.topics.includes(tid)) ex.topics = [...ex.topics, tid];
          ex.subtypes[tid] = meta.subtypes.map(s => s.id);
        }
        syncTopicSetupUI();
      } else if (t.dataset.examSub) {
        const [tid, sid] = t.dataset.examSub.split(":");
        const meta = E.EXAM_TOPICS.find(x => x.id === tid);
        if (meta) {
          if (!ex.topics.includes(tid)) {
            ex.topics = [...ex.topics, tid];
            ex.subtypes[tid] = [sid];
          } else {
            const cur = ex.subtypes[tid] || meta.subtypes.map(s => s.id);
            if (cur.includes(sid)) {
              const next = cur.filter(x => x !== sid);
              if (next.length > 0) {
                ex.subtypes[tid] = next;
              } else if (ex.topics.length > 1) {
                ex.topics = ex.topics.filter(x => x !== tid);
                ex.subtypes[tid] = meta.subtypes.map(s => s.id);
              }
            } else {
              ex.subtypes[tid] = [...cur, sid];
            }
          }
        }
        syncTopicSetupUI();
      } else if (t.dataset.examTopic) {
        const tid = t.dataset.examTopic;
        const meta = E.EXAM_TOPICS.find(x => x.id === tid);
        if (ex.topics.includes(tid)) {
          if (ex.topics.length > 1) ex.topics = ex.topics.filter(x => x !== tid);
        } else {
          ex.topics = [...ex.topics, tid];
          if (meta && (!ex.subtypes[tid] || !ex.subtypes[tid].length)) {
            ex.subtypes[tid] = meta.subtypes.map(s => s.id);
          }
        }
        syncTopicSetupUI();
      } else if (t.dataset.examDiff) {
        ex.difficulty = t.dataset.examDiff;
        renderExamOverlay();
      } else if (t.dataset.examCount) {
        ex.customCountOpen = false;
        ex.count = clampInt(t.dataset.examCount, EXAM_COUNT_MIN, EXAM_COUNT_MAX, 8);
        renderExamOverlay();
      } else if (t.dataset.examCountCustom) {
        ex.customCountOpen = true;
        ex.count = clampInt(ex.count, EXAM_COUNT_MIN, EXAM_COUNT_MAX, 10);
        renderExamOverlay();
      } else if (t.dataset.examGrading) {
        ex.gradingMode = t.dataset.examGrading;
        renderExamOverlay();
      } else if (t.dataset.examDocHints) {
        ex.allowDocHints = t.dataset.examDocHints === "on";
        renderExamOverlay();
      } else if (t.dataset.examTimer !== undefined) {
        ex.customTimerOpen = false;
        ex.timerMin = Number(t.dataset.examTimer) === 0 ? 0 : clampInt(t.dataset.examTimer, EXAM_TIMER_MIN, EXAM_TIMER_MAX, 15);
        renderExamOverlay();
      } else if (t.dataset.examTimerCustom) {
        ex.customTimerOpen = true;
        ex.timerMin = ex.timerMin > 0 ? clampInt(ex.timerMin, EXAM_TIMER_MIN, EXAM_TIMER_MAX, 20) : 20;
        renderExamOverlay();
      } else if (t.dataset.examAttempts !== undefined) {
        ex.customAttemptsOpen = false;
        ex.maxAttempts = Number(t.dataset.examAttempts) === 0 ? 0 : clampInt(t.dataset.examAttempts, EXAM_ATTEMPTS_MIN, EXAM_ATTEMPTS_MAX, 3);
        renderExamOverlay();
      } else if (t.dataset.examAttemptsCustom) {
        ex.customAttemptsOpen = true;
        ex.maxAttempts = ex.maxAttempts > 0 ? clampInt(ex.maxAttempts, EXAM_ATTEMPTS_MIN, EXAM_ATTEMPTS_MAX, 3) : 3;
        renderExamOverlay();
      } else if (t.dataset.examFmt) {
        state.decimal = t.dataset.examFmt === "dec";
        document.getElementById("fmt-frac").classList.toggle("active", !state.decimal);
        document.getElementById("fmt-dec").classList.toggle("active", state.decimal);
        renderExamOverlay();
      } else if (t.dataset.examJump !== undefined) {
        ex.current = Number(t.dataset.examJump);
        saveActiveExamState();
        renderExamOverlay({ animateStage: true });
      } else if (t.dataset.examOpenSolver !== undefined) {
        openExamQuestionInWorkspace(ex.questions[Number(t.dataset.examOpenSolver)]);
      } else if (t.dataset.examTrainQ !== undefined) {
        const q = ex.questions[Number(t.dataset.examTrainQ)];
        if (q) {
          startExamSession({
            topics: [q.topic],
            subtypes: { [q.topic]: [q.genId] },
            count: 5,
            difficulty: q.difficulty || ex.difficulty,
            timerMin: 0,
            gradingMode: "instant",
            allowDocHints: true,
            isPracticeSession: true,
          });
        }
      } else if (t.dataset.examReviewHistory !== undefined) {
        openHistoricalExam(Number(t.dataset.examReviewHistory));
      } else if (t.dataset.examAction === "select-all-topics") {
        ex.topics = E.EXAM_TOPICS.map(x => x.id);
        ex.subtypes = Object.fromEntries(E.EXAM_TOPICS.map(x => [x.id, x.subtypes.map(s => s.id)]));
        ex.openTopicMenu = null;
        syncTopicSetupUI();
      } else if (t.dataset.examAction === "start") {
        startExamSession();
      } else if (t.dataset.examAction === "check-q") {
        checkCurrentQuestion();
      } else if (t.dataset.examAction === "next-q") {
        if (ex.current < ex.questions.length - 1) {
          ex.current++;
          saveActiveExamState();
          renderExamOverlay({ animateStage: true });
        }
      } else if (t.dataset.examAction === "prev-q") {
        if (ex.current > 0) {
          ex.current--;
          saveActiveExamState();
          renderExamOverlay({ animateStage: true });
        }
      } else if (t.dataset.examAction === "toggle-hint") {
        if (!ex.allowDocHints) return;
        ex.hintsOpen[ex.current] = !ex.hintsOpen[ex.current];
        saveActiveExamState();
        renderExamOverlay();
      } else if (t.dataset.examAction === "toggle-flag") {
        ex.flagged[ex.current] = !ex.flagged[ex.current];
        saveActiveExamState();
        renderExamOverlay();
      } else if (t.dataset.examAction === "dismiss-restored") {
        ex.restoredNotice = false;
        renderExamOverlay();
      } else if (t.dataset.examAction === "finish") {
        finishExam();
      } else if (t.dataset.examAction === "retake-missed") {
        const missedQs = ex.questions.filter((_, i) => !ex.grades[i] || !ex.grades[i].correct);
        const missedTopics = [...new Set(missedQs.map(q => q.topic))];
        const missedSubtypes = {};
        for (const q of missedQs) {
          if (!missedSubtypes[q.topic]) missedSubtypes[q.topic] = [];
          if (!missedSubtypes[q.topic].includes(q.genId)) missedSubtypes[q.topic].push(q.genId);
        }
        startExamSession({
          topics: missedTopics.length ? missedTopics : ex.topics,
          subtypes: missedTopics.length ? missedSubtypes : ex.subtypes,
          count: Math.max(missedQs.length, Math.min(ex.count || 8, 8)),
          difficulty: ex.difficulty,
          timerMin: 0,
          gradingMode: "instant",
          allowDocHints: true,
          isPracticeSession: true,
        });
      } else if (t.dataset.examAction === "share-results") {
        triggerShareExamResults();
      } else if (t.dataset.examAction === "copy-share-url") {
        if (ex.shareUrl) {
          copyShareText(ex.shareUrl).then(ok => {
            if (!ok) return;
            ex.shareCopied = true;
            const btn = document.querySelector('[data-exam-action="copy-share-url"]');
            if (btn) btn.textContent = "Copied";
            clearTimeout(triggerShareExamResults._t);
            triggerShareExamResults._t = setTimeout(() => {
              state.exam.shareCopied = false;
              const b = document.querySelector('[data-exam-action="copy-share-url"]');
              if (b) b.textContent = "Copy link";
            }, 2200);
          });
        }
      } else if (t.dataset.examAction === "close-share-bar") {
        ex.shareUrl = "";
        ex.shareCopied = false;
        renderExamOverlay();
      } else if (t.dataset.examAction === "new-setup") {
        ex.phase = "setup";
        ex.isPracticeSession = false;
        ex.reviewingHistory = null;
        ex.sharedView = null;
        ex.shareUrl = "";
        ex.shareCopied = false;
        clearShareHash();
        ex.confirmExit = false;
        renderExamOverlay({ animateStage: true });
      } else if (t.dataset.examAction === "clear-history") {
        try { localStorage.removeItem("matrixlab-exam-history"); } catch (_) {}
        renderExamOverlay();
      } else if (t.dataset.examAction === "toggle-theme") {
        toggleThemeSeamless();
      } else if (t.dataset.examAction === "exit") {
        if (ex.phase === "active" && !ex.allowDocHints && !ex.isPracticeSession) return;
        if (ex.phase === "active") {
          ex.confirmExit = true;
          renderExamOverlay();
        } else {
          closeExamOverlay();
        }
      } else if (t.dataset.examAction === "cancel-exit") {
        ex.confirmExit = false;
        renderExamOverlay();
      } else if (t.dataset.examAction === "force-exit") {
        if (ex.phase === "active" && !ex.allowDocHints && !ex.isPracticeSession) return;
        closeExamOverlay();
      }
    });

    // 60fps pointer-drag 3D orbit for interactive 3D vector space & 3D parallelepiped canvases
    let activeOrbit = null;
    ws.addEventListener("pointerdown", e => {
      const shell = e.target.closest("[data-orbit]");
      if (!shell) return;
      const kind = shell.dataset.orbit;
      if (kind === "vec" && state.vecDim < 3) return;
      e.preventDefault();
      shell.classList.add("is-dragging");
      if (shell.setPointerCapture) shell.setPointerCapture(e.pointerId);
      activeOrbit = { kind, shell, x: e.clientX, y: e.clientY };
    });
    ws.addEventListener("pointermove", e => {
      if (!activeOrbit) return;
      const dx = e.clientX - activeOrbit.x;
      const dy = e.clientY - activeOrbit.y;
      activeOrbit.x = e.clientX;
      activeOrbit.y = e.clientY;
      const cam = activeOrbit.kind === "vec" ? state.vecCam : state.boxCam;
      cam.yaw -= dx * 0.009;
      cam.pitch = Math.max(-1.35, Math.min(1.35, cam.pitch + dy * 0.009));
      if (activeOrbit.kind === "vec") drawVectorCanvas();
      else drawBox3DCanvas();
    });
    const endOrbit = () => {
      if (!activeOrbit) return;
      activeOrbit.shell.classList.remove("is-dragging");
      activeOrbit = null;
    };
    ws.addEventListener("pointerup", endOrbit);
    ws.addEventListener("pointercancel", endOrbit);

    // Interactive 2D eigen-geometry drag (rotates test vector v smoothly around origin)
    let activeEigenDrag = null;
    function updateEigenDragFromPointer(shell, clientX, clientY) {
      const rect = shell.getBoundingClientRect();
      const dx = clientX - (rect.left + rect.width / 2);
      const dy = (rect.top + rect.height / 2) - clientY;
      if (Math.hypot(dx, dy) > 4) {
        state.eigTestAngle = Math.atan2(dy, dx);
        drawEigenCanvas();
      }
    }
    ws.addEventListener("pointerdown", e => {
      const eigShell = e.target.closest("#eigen-canvas-shell");
      if (!eigShell) return;
      e.preventDefault();
      eigShell.classList.add("is-dragging");
      if (eigShell.setPointerCapture) eigShell.setPointerCapture(e.pointerId);
      activeEigenDrag = eigShell;
      updateEigenDragFromPointer(eigShell, e.clientX, e.clientY);
    });
    ws.addEventListener("pointermove", e => {
      if (!activeEigenDrag) return;
      updateEigenDragFromPointer(activeEigenDrag, e.clientX, e.clientY);
    });
    const endEigenDrag = () => {
      if (!activeEigenDrag) return;
      activeEigenDrag.classList.remove("is-dragging");
      activeEigenDrag = null;
    };
    ws.addEventListener("pointerup", endEigenDrag);
    ws.addEventListener("pointercancel", endEigenDrag);

    window.addEventListener("resize", () => {
      if (state.mode === "vectors") requestAnimationFrame(drawAllVectorCanvases);
      if (state.mode === "eigen") requestAnimationFrame(drawEigenCanvas);
    });

    // =========================================================================
    // LAYER 1: STRICT NUMERIC KEYSTROKE + SANITIZER GUARD FOR ALL .mat-cell-input
    // Blocks letters & symbols (e.g. 'b', 'Q') in Workbench, Drills, and Exam
    // numeric cells without ever interfering with Cmd/Ctrl shortcuts or b_equation.
    // =========================================================================
    document.addEventListener("keydown", e => {
      const el = e.target;
      if (!isStrictNumericCell(el)) return;
      if (e.isComposing || e.metaKey || e.ctrlKey || e.altKey) return;
      if (!e.key || e.key.length !== 1) return;
      const ch = e.key.replace(/[−–—]/g, "-");
      if (!/^[0-9\-+./]$/.test(ch)) {
        e.preventDefault();
        return;
      }
      const start = typeof el.selectionStart === "number" ? el.selectionStart : el.value.length;
      const end = typeof el.selectionEnd === "number" ? el.selectionEnd : el.value.length;
      const nextVal = el.value.slice(0, start) + ch + el.value.slice(end);
      if (ch === "/" && (nextVal.match(/\//g) || []).length > 1) {
        e.preventDefault();
        return;
      }
      if (ch === ".") {
        if (nextVal.split("/").some(seg => (seg.match(/\./g) || []).length > 1)) {
          e.preventDefault();
          return;
        }
      }
      if ((ch === "-" || ch === "+") && start > 0 && nextVal[start - 1] !== "/") {
        e.preventDefault();
        return;
      }
    });

    // Capture-phase sanitizer catches IME commits, mobile keyboards, or single-cell paste containing letters (e.g. "1Q")
    document.addEventListener("input", e => {
      const el = e.target;
      if (!isStrictNumericCell(el)) return;
      const clean = sanitizeNumericCellValue(el.value);
      if (clean !== el.value) {
        const pos = typeof el.selectionStart === "number" ? el.selectionStart : clean.length;
        const diff = el.value.length - clean.length;
        el.value = clean;
        try {
          const nextPos = Math.max(0, Math.min(clean.length, pos - diff));
          el.setSelectionRange(nextPos, nextPos);
        } catch (_) {}
      }
    }, true);

    // =========================================================================
    // SUBTLE ZERO-BUTTON Cmd/Ctrl+C & Cmd/Ctrl+V MATRIX CLIPBOARD
    // Strictly active on main workbench matrix tabs only (NEVER in Exam mode,
    // Practice drills, or Admin sent tests).
    // =========================================================================
    const isMacPlatform = /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent || "");
    if (!isMacPlatform) {
      document.querySelectorAll("[data-clip-mod='c']").forEach(el => { el.textContent = "Ctrl+C"; });
      document.querySelectorAll("[data-clip-mod='v']").forEach(el => { el.textContent = "Ctrl+V"; });
    }

    let hoveredMatEl = null;
    let lastMatrixIntent = "focus"; // "focus" | "hover" — prevents parked mouse from hijacking active typing
    let clipToastEl = null;
    let clipToastTimer = null;
    let lastHandledCopyAt = 0;
    let lastHandledPasteAt = 0;

    ws.addEventListener("pointerover", e => {
      const wrap = e.target && e.target.closest ? e.target.closest(".mat-wrap[data-copy-grid], .mat-wrap[data-copy-mat]") : null;
      if (wrap) {
        hoveredMatEl = wrap;
        lastMatrixIntent = "hover";
      }
    });
    ws.addEventListener("pointermove", e => {
      const wrap = e.target && e.target.closest ? e.target.closest(".mat-wrap[data-copy-grid], .mat-wrap[data-copy-mat]") : null;
      if (wrap) {
        hoveredMatEl = wrap;
        lastMatrixIntent = "hover";
      }
    });
    ws.addEventListener("pointerout", e => {
      if (!hoveredMatEl) return;
      const to = e.relatedTarget && e.relatedTarget.closest ? e.relatedTarget.closest(".mat-wrap[data-copy-grid], .mat-wrap[data-copy-mat]") : null;
      if (to !== hoveredMatEl) hoveredMatEl = to || null;
    });

    // Track deliberate focus / typing vs Tab/Arrow auto-selection
    ws.addEventListener("focusin", e => {
      const el = e.target;
      if (el && el.dataset && (el.dataset.grid || el.dataset.vec)) {
        lastMatrixIntent = "focus";
      }
    });
    ws.addEventListener("input", e => {
      const el = e.target;
      if (el && el.dataset && (el.dataset.grid || el.dataset.vec)) {
        delete el.dataset.autoSel;
        lastMatrixIntent = "focus";
      }
    });
    ws.addEventListener("pointerdown", e => {
      const el = e.target;
      if (el && el.dataset && (el.dataset.grid || el.dataset.vec)) {
        delete el.dataset.autoSel;
        lastMatrixIntent = "focus";
      }
    });
    ws.addEventListener("dblclick", e => {
      const el = e.target;
      if (el && el.dataset && (el.dataset.grid || el.dataset.vec)) {
        delete el.dataset.autoSel;
      }
    });
    ws.addEventListener("keydown", e => {
      const el = e.target;
      if (!(el && el.dataset && (el.dataset.grid || el.dataset.vec))) return;
      if (e.shiftKey && (e.key === "ArrowLeft" || e.key === "ArrowRight" || e.key === "Home" || e.key === "End")) {
        delete el.dataset.autoSel;
      } else if ((e.metaKey || e.ctrlKey) && ((e.key || "").toLowerCase() === "a" || e.code === "KeyA")) {
        delete el.dataset.autoSel;
      }
    });

    function showMatrixClipToast(message, isWarn = false) {
      if (!clipToastEl) {
        clipToastEl = document.createElement("div");
        clipToastEl.className = "mat-clip-toast";
        clipToastEl.setAttribute("role", "status");
        clipToastEl.setAttribute("aria-live", "polite");
        clipToastEl.innerHTML = `<span class="mat-clip-toast-dot"></span><span class="mat-clip-toast-msg"></span>`;
        document.body.appendChild(clipToastEl);
      }
      clipToastEl.classList.toggle("is-warn", Boolean(isWarn));
      const msgEl = clipToastEl.querySelector(".mat-clip-toast-msg");
      if (msgEl) msgEl.textContent = message;
      clipToastEl.classList.add("is-visible");
      clearTimeout(clipToastTimer);
      clipToastTimer = setTimeout(() => {
        if (clipToastEl) clipToastEl.classList.remove("is-visible");
      }, isWarn ? 2200 : 1400);
    }

    function flashMatrixWrap(el, isWarn = false) {
      if (!el || !el.isConnected) return;
      const cls = isWarn ? "mat-clip-warn" : "mat-clip-flash";
      el.classList.remove("mat-clip-flash", "mat-clip-warn");
      void el.offsetWidth;
      el.classList.add(cls);
      setTimeout(() => { if (el.isConnected) el.classList.remove(cls); }, 260);
    }

    function flashGridById(gridId, isWarn = false) {
      const el = ws.querySelector(`.mat-wrap[data-copy-grid="${gridId}"]`);
      if (el) flashMatrixWrap(el, isWarn);
    }

    function isMainWorkbenchMatrixActive() {
      if (state.exam && state.exam.open) return false;
      if (!MATRIX_CLIP_MODES.has(state.mode)) return false;
      const pwaOpen = document.querySelector(".pwa-modal-backdrop");
      if (pwaOpen) return false;
      return true;
    }

    function hasActiveTextSelection() {
      const ae = document.activeElement;
      if (ae && (ae.tagName === "INPUT" || ae.tagName === "TEXTAREA")) {
        const hasSel = typeof ae.selectionStart === "number" && ae.selectionStart !== ae.selectionEnd;
        if (!hasSel) return false;
        // Tab / Arrow navigation auto-selects the full cell; treat that as whole-matrix intent, not a deliberate highlight
        if (ae.dataset && ae.dataset.autoSel === "1" && ae.selectionStart === 0 && ae.selectionEnd === ae.value.length) {
          return false;
        }
        return true;
      }
      const sel = window.getSelection ? window.getSelection() : null;
      return Boolean(sel && sel.toString().length > 0);
    }

    function isNonMatrixInputFocused() {
      const ae = document.activeElement;
      if (!ae) return false;
      if (ae.isContentEditable) return true;
      if (ae.tagName === "TEXTAREA") return true;
      if (ae.tagName === "INPUT") {
        return !(ae.dataset && (ae.dataset.grid || ae.dataset.vec));
      }
      return false;
    }

    function getEditableGridById(gridId) {
      if (gridId === "A") return state.A;
      if (gridId === "rrefA") return state.rrefA;
      if (gridId === "subA") return state.subA;
      if (gridId === "eigA") return state.eigA;
      if (gridId === "opA") return state.opA;
      if (gridId === "opB") return state.opB;
      return null;
    }

    function getPrimaryGridIdForMode() {
      if (state.mode === "inverse" || state.mode === "elimination" || state.mode === "determinant") return "A";
      if (state.mode === "rref") return "rrefA";
      if (state.mode === "subspaces") return "subA";
      if (state.mode === "eigen") return "eigA";
      if (state.mode === "operations") return "opA";
      return null;
    }

    // Sync any currently-typed uncommitted cell value from DOM before copying
    function snapshotLiveEditableGrid(gridId) {
      const base = getEditableGridById(gridId);
      if (!base || !base.length || !base[0].length) return null;
      const out = base.map(row => row.map(v => {
        const s = String(v ?? "0").trim().replace(/[−–—]/g, "-");
        return s === "" ? "0" : s;
      }));
      const liveInputs = ws.querySelectorAll(`input[data-grid="${gridId}"]`);
      liveInputs.forEach(inp => {
        const r = Number(inp.dataset.r);
        const c = Number(inp.dataset.c);
        if (!Number.isInteger(r) || !Number.isInteger(c) || !out[r] || c >= out[r].length) return;
        const raw = inp.value.trim().replace(/[−–—]/g, "-").replace(/\s*\/\s*/g, "/");
        if (raw === "") {
          out[r][c] = "0";
        } else {
          out[r][c] = raw;
        }
      });
      return out;
    }

    function gridToClipboardTsv(grid) {
      return grid.map(row => row.map(v => {
        const s = String(v ?? "0").trim().replace(/[−–—]/g, "-").replace(/\s*\/\s*/g, "/");
        return s === "" ? "0" : s;
      }).join("\t")).join("\n");
    }

    function resolveCopyPayload() {
      const ae = document.activeElement;
      const focusedWrap = ae && ae.closest ? ae.closest(".mat-wrap[data-copy-grid]") : null;
      const hasHovered = Boolean(hoveredMatEl && hoveredMatEl.isConnected && ws.contains(hoveredMatEl));
      const hasFocused = Boolean(focusedWrap && ws.contains(focusedWrap));

      const makeFromEditable = (wrap) => {
        const gid = wrap.dataset.copyGrid;
        const g = snapshotLiveEditableGrid(gid);
        if (!g) return null;
        return {
          text: gridToClipboardTsv(g),
          dims: `${g.length}×${g[0].length}`,
          label: wrap.dataset.copyLabel || "A",
          el: wrap,
        };
      };
      const makeFromStatic = (wrap) => ({
        text: wrap.dataset.copyMat,
        dims: wrap.dataset.copyDims || "",
        label: wrap.dataset.copyLabel || "Matrix",
        el: wrap,
      });

      // Respect most recent user intent: typing/focusing a cell beats a parked mouse cursor;
      // explicitly moving the mouse onto a matrix (e.g. A⁻¹) beats an older cell focus.
      if (lastMatrixIntent === "focus" && hasFocused) {
        const res = makeFromEditable(focusedWrap);
        if (res) return res;
      }
      if (hasHovered) {
        if (hoveredMatEl.dataset.copyGrid) {
          const res = makeFromEditable(hoveredMatEl);
          if (res) return res;
        }
        if (hoveredMatEl.dataset.copyMat) {
          return makeFromStatic(hoveredMatEl);
        }
      }
      if (hasFocused) {
        const res = makeFromEditable(focusedWrap);
        if (res) return res;
      }
      // Fallback: current tab's primary input matrix
      const primaryId = getPrimaryGridIdForMode();
      const g = primaryId ? snapshotLiveEditableGrid(primaryId) : null;
      if (g && g.length && g[0].length) {
        return {
          text: gridToClipboardTsv(g),
          dims: `${g.length}×${g[0].length}`,
          label: "A",
          el: ws.querySelector(`.mat-wrap[data-copy-grid="${primaryId}"]`),
        };
      }
      return null;
    }

    function writeClipboardTextFallback(text) {
      try {
        if (window.runtime && typeof window.runtime.ClipboardSetText === "function") {
          window.runtime.ClipboardSetText(text);
        }
      } catch (_) {}
      if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        navigator.clipboard.writeText(text).catch(() => {});
      }
    }

    function normalizeNumericToken(tok) {
      let cleaned = String(tok || "")
        .trim()
        .replace(/[−–—]/g, "-")
        .replace(/\s*\/\s*/g, "/");
      // Handle scientific notation (e.g. 1e-2, -2.5E3)
      if (/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)[eE][+-]?\d+$/.test(cleaned)) {
        const num = Number(cleaned);
        if (!Number.isFinite(num) || Math.abs(num) > 1e9) return null;
        cleaned = Math.abs(num) < 1e-12 ? "0" : Number(num.toFixed(6)).toString();
      }
      if (!/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:\/[+-]?\d+)?$/.test(cleaned)) return null;
      if (cleaned.includes("/")) {
        const parts = cleaned.split("/");
        if (Number(parts[1]) === 0) return null;
      }
      let f;
      try {
        f = Frac.parse(cleaned);
      } catch (_) {
        return null;
      }
      // Strip redundant leading '+', normalize '.5' -> '0.5', '-.5' -> '-0.5', '-0' -> '0'
      if (cleaned.startsWith("+")) cleaned = cleaned.slice(1);
      if (cleaned.startsWith(".")) cleaned = "0" + cleaned;
      else if (cleaned.startsWith("-.")) cleaned = "-0." + cleaned.slice(2);
      if (f.isZero()) return "0";
      if (cleaned.includes("/")) return f.toStr(false);
      return cleaned;
    }

    function parseClipboardMatrix(rawText) {
      if (!rawText || typeof rawText !== "string") return null;
      let text = rawText.trim();
      if (!text || text.length > 20000) return null;

      // Support LaTeX bmatrix/pmatrix/vmatrix/matrix environments (including \frac / \tfrac / \dfrac)
      const latexMatch = text.match(/\\begin\{[a-zA-Z*]*matrix\}([\s\S]*?)\\end\{[a-zA-Z*]*matrix\}/);
      if (latexMatch) {
        text = latexMatch[1]
          .replace(/\\[td]?frac\s*\{\s*([^{}]+?)\s*\}\s*\{\s*([^{}]+?)\s*\}/g, "$1/$2")
          .replace(/\\\\/g, "\n")
          .replace(/&/g, "\t")
          .trim();
      } else {
        // Strip common NumPy / SymPy / MATLAB wrapper prefixes like np.array(...), array(...), Matrix(...)
        const wrapMatch = text.match(/^(?:(?:np|numpy|sp|sympy)\.)?(?:array|matrix|Matrix)\s*\(\s*([\s\S]+?)\s*\)\s*;?$/);
        if (wrapMatch) text = wrapMatch[1].trim();
      }

      let rawRows;
      if (/^\[\s*\[/.test(text) && /\]\s*,?\s*\]$/.test(text)) {
        // Python / NumPy / JSON nested list: [[1, 2], [3, 4]] or multi-line with optional trailing comma
        rawRows = text
          .replace(/^\[\s*\[/, "")
          .replace(/\]\s*,?\s*\]$/, "")
          .split(/\]\s*,\s*\[/)
          .map(r => r.replace(/,\s*$/, "").trim())
          .filter(Boolean);
      } else if (text.includes(";")) {
        // Single-line or multi-line MATLAB style: [1 2 3; 4 5 6] or [1 2 3;\n 4 5 6]
        rawRows = text
          .replace(/^\[+|\]+;?$/g, "")
          .split(/\s*;\s*(?:\r?\n)?|\r?\n/)
          .map(r => r.replace(/^[\[\(\|]+|[\]\)\|;]+$/g, "").trim())
          .filter(Boolean);
      } else {
        rawRows = text
          .split(/\r?\n/)
          .map(r => r.replace(/^[\[\(\|]+|[\]\)\|,;]+$/g, "").trim())
          .filter(Boolean);
      }

      if (!rawRows.length || rawRows.length > 25) return null;
      const grid = [];
      let expectedCols = -1;
      for (const line of rawRows) {
        const tokens = line
          .replace(/^[\[\(]+|[\]\),;]+$/g, "")
          .replace(/\s*\/\s*/g, "/")
          .trim()
          .split(/[\t,\s]+/)
          .map(s => s.trim())
          .filter(Boolean);
        if (!tokens.length || tokens.length > 25) return null;
        if (expectedCols === -1) expectedCols = tokens.length;
        else if (tokens.length !== expectedCols) return null;
        const row = [];
        for (const tok of tokens) {
          const norm = normalizeNumericToken(tok);
          if (norm === null) return null;
          row.push(norm);
        }
        grid.push(row);
      }

      // Single scalar value -> let native single-cell paste handle it
      if (grid.length === 1 && expectedCols === 1) return null;
      return grid;
    }

    function applyPastedMatrix(mat) {
      const m = mat.length;
      const n = mat[0].length;
      state.openDimMenu = null;

      // Prevent a focused empty/dirty cell from firing a stale blur/change during DOM replacement
      const activeEl = document.activeElement;
      if (activeEl && activeEl.dataset && (activeEl.dataset.grid || activeEl.dataset.vec)) {
        activeEl.dataset.skipBlur = "1";
      }

      if (state.mode === "inverse" || state.mode === "elimination" || state.mode === "determinant") {
        if (m !== n) {
          if (activeEl && activeEl.dataset) delete activeEl.dataset.skipBlur;
          flashGridById("A", true);
          showMatrixClipToast(`Square matrix required here (clipboard is ${m}×${n})`, true);
          return true;
        }
        if (m < 2 || m > 5) {
          if (activeEl && activeEl.dataset) delete activeEl.dataset.skipBlur;
          flashGridById("A", true);
          showMatrixClipToast(`Supports 2×2 to 5×5 (clipboard is ${m}×${n})`, true);
          return true;
        }
        const prev = `${state.n}×${state.n}`;
        state.n = m;
        state.A = mat.map(r => [...r]);
        state.b = resizeVec(state.b, state.n);
        state.gjStep = 0;
        state.elimStep = 0;
        state.cofCell = [0, 0];
        state.detExpIdx = 0;
        if (state.invTab === "f2" && state.n !== 2) state.invTab = "gj";
        if (state.detTab === "sarrus" && state.n !== 3) state.detTab = "cofactor";
        render();
        flashGridById("A", false);
        showMatrixClipToast(prev !== `${m}×${n}` ? `Pasted ${m}×${n} (${prev} → ${m}×${n})` : `Pasted ${m}×${n} matrix`);
        return true;
      }

      if (state.mode === "rref") {
        if (m < 1 || m > 5 || n < 1 || n > 6) {
          if (activeEl && activeEl.dataset) delete activeEl.dataset.skipBlur;
          flashGridById("rrefA", true);
          showMatrixClipToast(`RREF supports up to 5×6 (clipboard is ${m}×${n})`, true);
          return true;
        }
        const prev = `${state.rrefM}×${state.rrefN}`;
        state.rrefM = m;
        state.rrefN = n;
        state.rrefA = mat.map(r => [...r]);
        state.rrefB = resizeVec(state.rrefB, m);
        state.rrefStep = 0;
        render();
        flashGridById("rrefA", false);
        showMatrixClipToast(prev !== `${m}×${n}` ? `Pasted ${m}×${n} (${prev} → ${m}×${n})` : `Pasted ${m}×${n} matrix`);
        return true;
      }

      if (state.mode === "subspaces") {
        if (m < 1 || m > 5 || n < 2 || n > 6) {
          if (activeEl && activeEl.dataset) delete activeEl.dataset.skipBlur;
          flashGridById("subA", true);
          showMatrixClipToast(`Column & nullspace supports 1..5 × 2..6 (clipboard is ${m}×${n})`, true);
          return true;
        }
        const prev = `${state.subM}×${state.subN}`;
        state.subM = m;
        state.subN = n;
        state.subA = mat.map(r => [...r]);
        render();
        flashGridById("subA", false);
        showMatrixClipToast(prev !== `${m}×${n}` ? `Pasted ${m}×${n} (${prev} → ${m}×${n})` : `Pasted ${m}×${n} matrix`);
        return true;
      }

      if (state.mode === "eigen") {
        if (m !== n || m < 2 || m > 3) {
          if (activeEl && activeEl.dataset) delete activeEl.dataset.skipBlur;
          flashGridById("eigA", true);
          showMatrixClipToast(`Eigenvalues supports 2×2 or 3×3 (clipboard is ${m}×${n})`, true);
          return true;
        }
        const prev = `${state.eigN}×${state.eigN}`;
        state.eigN = m;
        state.eigA = mat.map(r => [...r]);
        render();
        flashGridById("eigA", false);
        showMatrixClipToast(prev !== `${m}×${n}` ? `Pasted ${m}×${n} (${prev} → ${m}×${n})` : `Pasted ${m}×${n} matrix`);
        return true;
      }

      if (state.mode === "operations") {
        const ae = document.activeElement;
        const focusedGridId = ae && ae.dataset && ae.dataset.grid ? ae.dataset.grid : null;
        const hoveredGridId = hoveredMatEl && hoveredMatEl.isConnected && hoveredMatEl.dataset ? hoveredMatEl.dataset.copyGrid : null;
        const targetId = (lastMatrixIntent === "focus" && focusedGridId === "opB")
          ? "opB"
          : (lastMatrixIntent === "focus" && focusedGridId === "opA")
            ? "opA"
            : (hoveredGridId === "opB" || (!hoveredGridId && focusedGridId === "opB"))
              ? "opB"
              : "opA";
        if (m < 1 || m > 5 || n < 1 || n > 5) {
          if (activeEl && activeEl.dataset) delete activeEl.dataset.skipBlur;
          flashGridById(targetId, true);
          showMatrixClipToast(`Matrix algebra supports up to 5×5 (clipboard is ${m}×${n})`, true);
          return true;
        }
        if (targetId === "opB") {
          const prev = `${state.opK}×${state.opP}`;
          state.opK = m;
          state.opP = n;
          state.opB = mat.map(r => [...r]);
          state.opA = resizeRawGrid(state.opA, state.opM, state.opK, false);
          state.opHover = [0, 0];
          render();
          flashGridById("opB", false);
          showMatrixClipToast(prev !== `${m}×${n}` ? `Pasted ${m}×${n} into B (${prev} → ${m}×${n})` : `Pasted ${m}×${n} into B`);
        } else {
          const prev = `${state.opM}×${state.opK}`;
          state.opM = m;
          state.opK = n;
          state.opA = mat.map(r => [...r]);
          state.opB = resizeRawGrid(state.opB, state.opK, state.opP, false);
          state.opHover = [0, 0];
          render();
          flashGridById("opA", false);
          showMatrixClipToast(prev !== `${m}×${n}` ? `Pasted ${m}×${n} into A (${prev} → ${m}×${n})` : `Pasted ${m}×${n} into A`);
        }
        return true;
      }

      return false;
    }

    // Native OS copy event
    document.addEventListener("copy", e => {
      if (!isMainWorkbenchMatrixActive()) return;
      if (hasActiveTextSelection() || isNonMatrixInputFocused()) return;
      if (Date.now() - lastHandledCopyAt < 120) return;
      const payload = resolveCopyPayload();
      if (!payload) return;
      lastHandledCopyAt = Date.now();
      if (e.clipboardData) {
        e.clipboardData.setData("text/plain", payload.text);
        e.preventDefault();
      }
      writeClipboardTextFallback(payload.text);
      if (payload.el) flashMatrixWrap(payload.el, false);
      const suffix = payload.label && payload.label !== "A" && payload.label !== "Matrix" ? ` (${payload.label})` : "";
      showMatrixClipToast(`Copied ${payload.dims} matrix${suffix}`);
    });

    // Native OS paste event (works across windows & apps with zero permission prompts)
    document.addEventListener("paste", e => {
      if (!isMainWorkbenchMatrixActive()) return;
      if (isNonMatrixInputFocused()) return;
      const raw = e.clipboardData ? e.clipboardData.getData("text/plain") : "";
      const mat = parseClipboardMatrix(raw);
      if (!mat) return; // Single number or plain text -> keep normal paste
      e.preventDefault();
      lastHandledPasteAt = Date.now();
      applyPastedMatrix(mat);
    });

    // Fallback keydown for WebViews (e.g. macOS WKWebView) that may not fire copy/paste when nothing is selected
    document.addEventListener("keydown", e => {
      if (e.isComposing) return;
      if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey) return;
      const k = (e.key || "").toLowerCase();
      const isCopyKey = k === "c" || e.code === "KeyC";
      const isPasteKey = k === "v" || e.code === "KeyV";
      if (!isCopyKey && !isPasteKey) return;
      if (!isMainWorkbenchMatrixActive()) return;
      if (isNonMatrixInputFocused()) return;

      if (isCopyKey) {
        if (hasActiveTextSelection()) return;
        // Let native copy event run first; if it doesn't fire within 25ms (e.g. WKWebView empty selection), copy via fallback
        const startedAt = Date.now();
        setTimeout(() => {
          if (lastHandledCopyAt >= startedAt) return;
          if (!isMainWorkbenchMatrixActive() || hasActiveTextSelection()) return;
          const payload = resolveCopyPayload();
          if (!payload) return;
          lastHandledCopyAt = Date.now();
          writeClipboardTextFallback(payload.text);
          if (payload.el) flashMatrixWrap(payload.el, false);
          const suffix = payload.label && payload.label !== "A" && payload.label !== "Matrix" ? ` (${payload.label})` : "";
          showMatrixClipToast(`Copied ${payload.dims} matrix${suffix}`);
        }, 25);
      } else if (isPasteKey) {
        // Only use Wails native runtime clipboard fallback if native paste event doesn't fire within 35ms
        if (!(window.runtime && typeof window.runtime.ClipboardGetText === "function")) return;
        const startedAt = Date.now();
        setTimeout(() => {
          if (lastHandledPasteAt >= startedAt) return;
          if (!isMainWorkbenchMatrixActive() || isNonMatrixInputFocused()) return;
          Promise.resolve(window.runtime.ClipboardGetText()).then(raw => {
            const mat = parseClipboardMatrix(raw);
            if (!mat) return;
            lastHandledPasteAt = Date.now();
            applyPastedMatrix(mat);
          }).catch(() => {});
        }, 35);
      }
    });
  }

  function syncFromHash() {
    const raw = (window.location.hash || "").replace(/^#/, "");
    if (window.location.search.includes("theme=dark")) state.theme = "dark";
    else {
      try {
        const saved = localStorage.getItem("matrixlab-theme");
        if (saved === "dark" || saved === "light") state.theme = saved;
      } catch (_) {}
    }
    document.documentElement.setAttribute("data-theme", state.theme);

    if (raw.startsWith("r=")) {
      state.mode = "drills";
      openSharedExamBySlug(raw.slice(2));
      return true;
    }
    if (raw.startsWith("share=")) {
      state.mode = "drills";
      openSharedExamFromToken(raw.slice(6));
      return true;
    }

    const [modePart, subPart] = raw.split(":");
    if (modePart === "exam") {
      state.mode = "drills";
    } else if (MODE_META[modePart]) {
      state.mode = modePart;
    }
    if (subPart) {
      if (state.mode === "inverse" && ["gj", "lu", "sub", "cof", "f2"].includes(subPart)) state.invTab = subPart;
      if (state.mode === "rref" && ["solution", "chain", "bases", "cases"].includes(subPart)) state.rrefTab = subPart;
      if (state.mode === "eigen" && ["derivation", "geometry", "transforms", "diag"].includes(subPart)) state.eigTab = subPart;
      if (state.mode === "determinant" && ["cofactor", "pivot", "sarrus", "cramer"].includes(subPart)) state.detTab = subPart;
      if (state.mode === "operations" && ["AB", "BA", "sym", "sum", "pow"].includes(subPart)) state.opTab = subPart;
      if (state.mode === "docs" && D.getDocById(subPart)) state.docActiveId = subPart;
    }
    if (modePart === "exam") {
      if (subPart === "custom") {
        state.exam.customCountOpen = true;
        state.exam.count = 15;
        state.exam.customTimerOpen = true;
        state.exam.timerMin = 45;
      } else if (subPart === "lu-menu") {
        state.exam.openTopicMenu = "elimination";
        state.exam.subtypes.elimination = ["lu_palu", "lu_ldl"];
      } else if (subPart === "palu") {
        state.exam.topics = ["elimination"];
        state.exam.subtypes.elimination = ["lu_palu"];
      } else if (subPart === "ldl") {
        state.exam.topics = ["elimination"];
        state.exam.subtypes.elimination = ["lu_ldl"];
      }
      openExamOverlay("setup");
      if (subPart === "active" || subPart === "palu" || subPart === "ldl") startExamSession();
      else if (subPart === "summary") { startExamSession(); finishExam(); }
    }
    return false;
  }

  function scheduleSupabaseKeepAlive() {
    if (window.location.protocol !== "http:" && window.location.protocol !== "https:") return;
    const sb = getShareSupabaseConfig();
    if (!sb) return;
    const KEY = "matrixlab-sb-keepalive-v1";
    const now = Date.now();
    try {
      const last = Number(localStorage.getItem(KEY) || 0);
      if (last && now - last < 12 * 3600 * 1000) return;
      localStorage.setItem(KEY, String(now));
    } catch (_) {}
    setTimeout(() => {
      const headers = { apikey: sb.key };
      if (sb.key.startsWith("eyJ")) headers["Authorization"] = `Bearer ${sb.key}`;
      fetch(`${sb.url}/rest/v1/matrix_shared_results?select=slug&limit=1`, { headers }).catch(() => {});
    }, 1500);
  }

  // =========================================================================
  // NATIVE DESKTOP APP (GO + WAILS) & WEBSITE DOWNLOADS + 1-CLICK OTA UPDATER
  // =========================================================================
  const APP_VERSION = "2.6.10";
  const DESKTOP_DOWNLOADS = {
    mac: {
      url: "./downloads/MatrixLab-macOS.dmg",
      filename: "MatrixLab-macOS.dmg",
      label: "Download for macOS (.dmg)",
      meta: "Native macOS app (~10 MB) · Standalone window · Built-in 1-click OTA updates",
    },
    win: {
      url: "./downloads/MatrixLab-Windows-Setup.exe",
      filename: "MatrixLab-Windows-Setup.exe",
      label: "Download for Windows (Setup .exe)",
      meta: "Native Windows 64-bit installer · Start Menu & Search · Built-in 1-click OTA updates",
    },
  };

  function getNativeBridge() {
    return (window.go && window.go.main && window.go.main.App) ? window.go.main.App : null;
  }

  const pwaState = {
    open: false,
    os: /Win/i.test(navigator.platform || navigator.userAgent || "") ? "win" : "mac",
    deferredPrompt: null,
    isDesktop: Boolean(getNativeBridge()),
    activeVersion: APP_VERSION,
    usingOTABundle: false,
    isStandalone: Boolean(
      getNativeBridge() ||
      (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) ||
      window.navigator.standalone === true
    ),
    swReg: null,
    offlineReady: Boolean(getNativeBridge()),
    updateAvailable: false,
    remoteVersion: null,
    remoteNotes: "",
    checking: false,
    updating: false,
    statusMsg: "",
    toastDismissed: false,
    reloading: false,
  };

  function compareSemver(a, b) {
    const pa = String(a || "0").split(".").map(x => parseInt(x, 10) || 0);
    const pb = String(b || "0").split(".").map(x => parseInt(x, 10) || 0);
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
      const diff = (pa[i] || 0) - (pb[i] || 0);
      if (diff !== 0) return diff;
    }
    return 0;
  }

  function renderAppInstallUI() {
    const btn = document.getElementById("app-install-btn");
    const lbl = document.getElementById("app-install-label");
    const dot = document.getElementById("app-update-dot");
    const pop = document.getElementById("app-install-popover");
    const toast = document.getElementById("update-toast");
    if (!btn || !pop) return;

    const curVer = pwaState.activeVersion || APP_VERSION;
    const isDesktop = Boolean(pwaState.isDesktop);
    const backLink = document.querySelector(".sidebar-back-link");
    if (backLink) backLink.hidden = isDesktop;
    btn.classList.toggle("is-open", pwaState.open);
    btn.setAttribute("aria-expanded", pwaState.open ? "true" : "false");
    if (lbl) {
      if (isDesktop && pwaState.updateAvailable) lbl.textContent = "Update";
      else if (isDesktop) lbl.textContent = `v${curVer}`;
      else lbl.textContent = "Get app";
    }
    if (dot) dot.hidden = !(isDesktop && pwaState.updateAvailable);

    if (pwaState.open) {
      const dl = DESKTOP_DOWNLOADS[pwaState.os] || DESKTOP_DOWNLOADS.mac;
      const downloadIcon = `<svg viewBox="0 0 24 24" aria-hidden="true" style="width:15px;height:15px;stroke:currentColor;stroke-width:1.7;fill:none;stroke-linecap:round;stroke-linejoin:round;"><path d="M12 3v12m0 0l-4-4m4 4l4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>`;

      if (isDesktop) {
        const updateCta = pwaState.updateAvailable
          ? `<button type="button" class="btn btn-primary app-pop-cta" data-pwa-action="apply-update" ${pwaState.updating ? "disabled" : ""}>${pwaState.updating ? "Updating…" : `Update now${pwaState.remoteVersion ? ` (v${pwaState.remoteVersion})` : ""}`}</button>`
          : "";
        pop.innerHTML = `
          <div class="app-pop-head">
            <div>
              <h3 class="app-pop-title">MatrixLab Desktop App</h3>
              <p class="app-pop-sub">Native desktop app · In-place OTA updates</p>
            </div>
            <button type="button" class="btn btn-icon app-pop-close" data-pwa-action="close" aria-label="Close">
              <svg viewBox="0 0 24 24"><path d="M18 6L6 18M6 6l12 12"/></svg>
            </button>
          </div>
          <div class="app-pop-steps">
            <li style="list-style:none;">
              <span class="app-pop-step-num" style="background:var(--pos-soft);color:var(--pos);border-color:transparent;">✓</span>
              <span><strong>MatrixLab Native Desktop App</strong> — runs locally &amp; offline${pwaState.usingOTABundle ? " (live OTA bundle active)" : ""}. Updates apply in-place with one click from <span class="mono-inline">olzhas.app/matrix</span>.</span>
            </li>
          </div>
          ${updateCta}
          ${pwaState.statusMsg ? `<div class="app-pop-status">${escapeHtml(pwaState.statusMsg)}</div>` : ""}
          <div class="app-pop-meta">
            <span class="app-pop-ver">
              <span class="dot ${pwaState.updateAvailable ? "is-update" : ""}"></span>
              v${escapeHtml(curVer)} · Offline ready
            </span>
            <button type="button" class="btn" style="height:28px;padding:0 10px;font-size:12px;" data-pwa-action="check-update" ${pwaState.checking ? "disabled" : ""}>${pwaState.checking ? "Checking…" : "Check for updates"}</button>
          </div>
        `;
      } else {
        // Website mode: pure download menu — always live-served from GitHub/CDN with zero SW update UI
        pop.innerHTML = `
          <div class="app-pop-head">
            <div>
              <h3 class="app-pop-title">Download MatrixLab</h3>
              <p class="app-pop-sub">${escapeHtml(dl.meta)}</p>
            </div>
            <button type="button" class="btn btn-icon app-pop-close" data-pwa-action="close" aria-label="Close">
              <svg viewBox="0 0 24 24"><path d="M18 6L6 18M6 6l12 12"/></svg>
            </button>
          </div>
          <div class="app-pop-os-row">
            <span class="stat-label">Platform</span>
            <div class="segmented" role="group" aria-label="Choose operating system">
              <button type="button" class="seg-btn ${pwaState.os === "mac" ? "active" : ""}" data-pwa-os="mac">macOS</button>
              <button type="button" class="seg-btn ${pwaState.os === "win" ? "active" : ""}" data-pwa-os="win">Windows</button>
            </div>
          </div>
          <a class="btn btn-primary app-pop-cta" href="${escapeHtml(dl.url)}" download="${escapeHtml(dl.filename)}" style="text-decoration:none;">
            ${downloadIcon}
            <span>${escapeHtml(dl.label)}</span>
          </a>
          <div class="app-pop-steps">
            <li style="list-style:none;">
              <span class="app-pop-step-num">1</span>
              <span>${pwaState.os === "mac"
                ? `Open <strong>MatrixLab-macOS.dmg</strong> and drag <strong>MatrixLab</strong> into Applications. <em>(First launch: right-click → Open if macOS prompts.)</em>`
                : `Run <strong>MatrixLab-Windows-Setup.exe</strong> to install MatrixLab into your Start Menu &amp; Windows Search (with clean uninstaller). <em>(If SmartScreen prompts: More info → Run anyway.)</em>`}</span>
            </li>
            <li style="list-style:none;">
              <span class="app-pop-step-num">2</span>
              <span><strong>In-app updates built in:</strong> Once installed, click <strong>Update now</strong> inside the desktop app whenever new features ship — zero re-downloading.</span>
            </li>
          </div>
        `;
      }
      pop.hidden = false;
    } else {
      pop.hidden = true;
    }

    if (toast) {
      if (isDesktop && pwaState.updateAvailable && !pwaState.toastDismissed && !pwaState.open && !state.exam.open) {
        toast.innerHTML = `
          <div class="update-toast-head">
            <span>Update available${pwaState.remoteVersion ? ` (v${escapeHtml(pwaState.remoteVersion)})` : ""}</span>
          </div>
          <div class="update-toast-sub">${escapeHtml(pwaState.remoteNotes || "A newer version of MatrixLab is ready. Your saved matrices and exam log are preserved.")}</div>
          <div class="update-toast-actions">
            <button type="button" class="btn btn-primary" style="height:30px;padding:0 12px;font-size:12.5px;" data-pwa-action="apply-update" ${pwaState.updating ? "disabled" : ""}>${pwaState.updating ? "Updating…" : "Update now"}</button>
            <button type="button" class="btn" style="height:30px;padding:0 10px;font-size:12.5px;" data-pwa-action="dismiss-toast">Later</button>
          </div>
        `;
        toast.hidden = false;
      } else {
        toast.hidden = true;
      }
    }
  }

  async function checkForAppUpdate(manual = false) {
    if (pwaState.checking) return;
    pwaState.checking = true;
    if (manual) pwaState.statusMsg = "Checking server for updates…";
    renderAppInstallUI();

    const bridge = getNativeBridge();
    try {
      if (bridge && typeof bridge.CheckForUpdate === "function") {
        const res = await bridge.CheckForUpdate();
        if (res && res.error) {
          if (manual) pwaState.statusMsg = res.error;
        } else if (res) {
          pwaState.activeVersion = res.currentVersion || pwaState.activeVersion;
          pwaState.remoteVersion = res.remoteVersion || null;
          pwaState.remoteNotes = res.notes || "";
          pwaState.updateAvailable = Boolean(res.available);
          if (pwaState.updateAvailable) {
            pwaState.toastDismissed = false;
            pwaState.statusMsg = `Version v${pwaState.remoteVersion} is ready to install in-place.`;
          } else if (manual) {
            pwaState.statusMsg = `You're up to date (v${pwaState.activeVersion}).`;
          }
        }
        return;
      }

      if (pwaState.swReg) {
        try { await pwaState.swReg.update(); } catch (_) {}
        if (pwaState.swReg.waiting) {
          pwaState.updateAvailable = true;
        }
      }
      const res = await fetch(`./version.json?t=${Date.now()}`, { cache: "no-store" });
      if (res && res.ok) {
        const meta = await res.json();
        if (meta && meta.version) {
          pwaState.remoteVersion = String(meta.version);
          pwaState.remoteNotes = String(meta.notes || "");
          if (compareSemver(meta.version, pwaState.activeVersion) > 0) {
            pwaState.updateAvailable = true;
          }
        }
      }
      if (pwaState.updateAvailable) {
        pwaState.toastDismissed = false;
        pwaState.statusMsg = pwaState.remoteVersion
          ? `Version v${pwaState.remoteVersion} is ready to install.`
          : "A newer version is ready to install.";
      } else if (manual) {
        pwaState.statusMsg = `You're up to date (v${pwaState.activeVersion}).`;
      }
    } catch (_) {
      if (manual) pwaState.statusMsg = "Offline — couldn't reach update server right now.";
    } finally {
      pwaState.checking = false;
      renderAppInstallUI();
    }
  }

  async function applyAppUpdate() {
    if (pwaState.updating) return;
    pwaState.updating = true;
    pwaState.statusMsg = "Downloading & applying update…";
    renderAppInstallUI();
    allowIntentionalReload = true;

    const bridge = getNativeBridge();
    if (bridge && typeof bridge.ApplyUpdate === "function") {
      try {
        const res = await bridge.ApplyUpdate();
        if (res && res.success) {
          pwaState.statusMsg = `Updated to v${res.newVersion || pwaState.remoteVersion || ""}! Restarting MatrixLab…`;
          renderAppInstallUI();
          return;
        }
        pwaState.updating = false;
        pwaState.statusMsg = (res && res.error) ? `Update failed: ${res.error}` : "Update failed — please try again.";
        renderAppInstallUI();
        return;
      } catch (err) {
        pwaState.updating = false;
        pwaState.statusMsg = "Update failed — check your internet connection.";
        renderAppInstallUI();
        return;
      }
    }

    try {
      if (pwaState.swReg && pwaState.swReg.waiting) {
        pwaState.swReg.waiting.postMessage({ type: "SKIP_WAITING" });
        setTimeout(() => window.location.reload(), 900);
        return;
      }
      if ("caches" in window) {
        const keys = await caches.keys();
        await Promise.all(keys.filter(k => k.startsWith("matrixlab-") && !k.includes("katex")).map(k => caches.delete(k)));
      }
      if (pwaState.swReg) {
        try { await pwaState.swReg.update(); } catch (_) {}
      }
    } catch (_) {}
    window.location.reload();
  }

  async function triggerPwaInstall() {
    if (!pwaState.deferredPrompt) return;
    const promptEvt = pwaState.deferredPrompt;
    pwaState.deferredPrompt = null;
    try {
      promptEvt.prompt();
      const choice = await promptEvt.userChoice;
      if (choice && choice.outcome === "accepted") {
        pwaState.statusMsg = "MatrixLab installed! Opening desktop app…";
        pwaState.open = false;
      }
    } catch (_) {}
    renderAppInstallUI();
  }

  function initPwaAndUpdater() {
    const btn = document.getElementById("app-install-btn");
    const wrap = document.getElementById("app-install-wrap");
    const toast = document.getElementById("update-toast");

    if (btn) {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        pwaState.open = !pwaState.open;
        renderAppInstallUI();
      });
    }

    document.addEventListener("click", (e) => {
      const osBtn = e.target.closest("[data-pwa-os]");
      if (osBtn) {
        pwaState.os = osBtn.dataset.pwaOs;
        renderAppInstallUI();
        return;
      }
      const actBtn = e.target.closest("[data-pwa-action]");
      if (actBtn) {
        const act = actBtn.dataset.pwaAction;
        if (act === "close") { pwaState.open = false; renderAppInstallUI(); }
        else if (act === "install") triggerPwaInstall();
        else if (act === "check-update") checkForAppUpdate(true);
        else if (act === "apply-update") applyAppUpdate();
        else if (act === "dismiss-toast") { pwaState.toastDismissed = true; renderAppInstallUI(); }
        return;
      }
      if (pwaState.open && wrap && !wrap.contains(e.target) && (!toast || !toast.contains(e.target))) {
        pwaState.open = false;
        renderAppInstallUI();
      }
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && pwaState.open) {
        pwaState.open = false;
        renderAppInstallUI();
      }
    });

    // Native Go + Wails Desktop App Bridge
    const bridge = getNativeBridge();
    if (bridge) {
      pwaState.isDesktop = true;
      pwaState.isStandalone = true;
      pwaState.offlineReady = true;
      let desktopPlatform = /Win/i.test(navigator.platform || navigator.userAgent || "") ? "windows" : "other";
      if (typeof bridge.GetAppInfo === "function") {
        bridge.GetAppInfo().then((info) => {
          if (info && info.version) pwaState.activeVersion = info.version;
          if (info && info.platform) desktopPlatform = info.platform;
          if (info && info.usingOTABundle) pwaState.usingOTABundle = true;
          renderAppInstallUI();
        }).catch(() => renderAppInstallUI());
      }
      // Windows desktop: wire F11 to toggle native fullscreen (macOS keeps native Ctrl+Cmd+F / green traffic light)
      window.addEventListener("keydown", async (e) => {
        if (desktopPlatform !== "windows") return;
        if (e.key !== "F11" || e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
        e.preventDefault();
        e.stopPropagation();
        try {
          if (typeof bridge.ToggleFullscreen === "function") {
            await bridge.ToggleFullscreen();
          } else if (window.runtime && typeof window.runtime.WindowIsFullscreen === "function") {
            const isFs = await window.runtime.WindowIsFullscreen();
            if (isFs) window.runtime.WindowUnfullscreen();
            else window.runtime.WindowFullscreen();
          }
        } catch (_) {}
      }, true);
      renderAppInstallUI();
      setTimeout(() => checkForAppUpdate(false), 1800);
      return;
    }

    // Website mode: always load latest deployed commit immediately (clean up any legacy Service Worker caches)
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.getRegistrations()
        .then((regs) => Promise.all(regs.map((r) => r.unregister())))
        .catch(() => {});
    }
    if ("caches" in window) {
      caches.keys()
        .then((keys) => Promise.all(keys.filter((k) => k.startsWith("matrixlab-")).map((k) => caches.delete(k))))
        .catch(() => {});
    }
    renderAppInstallUI();
  }

  document.addEventListener("DOMContentLoaded", () => {
    const openedShare = syncFromHash();
    syncThemeColorMeta();
    if (!openedShare && !state.exam.open) restoreActiveExamState();
    renderSavedMatrices();
    attachEvents();
    render();
    initPwaAndUpdater();
    scheduleSupabaseKeepAlive();
    window.addEventListener("hashchange", () => { syncFromHash(); render(); });
  });
})();
