/* ============================================================================
 * MatrixLab Admin Panel (/matrix/admin)
 * Personal Supabase-authenticated admin console:
 *   - Create fixed curated tests (pick questions individually or generate by topic)
 *   - Or dynamic topic/overall tests with custom choosable URL slugs
 *   - Inspect every student submission with exact BigInt rational grading per question
 * ============================================================================ */
(() => {
  "use strict";

  const E = window.MatrixEngine;
  const S = window.MatrixAdminShared;

  const state = {
    loading: true,
    session: null,
    view: "tests", // "tests" | "create" | "detail" | "submission"
    error: "",
    notice: "",
    showSetupBox: false,
    // Auth form
    loginEmail: "",
    loginBusy: false,
    loginError: "",
    // Created tests list + counts
    tests: [],
    subCounts: {},
    // Active test detail
    activeTest: null,
    activeKeyQuestions: null,
    submissions: [],
    activeSubmission: null,
    detailLoading: false,
    // Test Builder form
    builder: defaultBuilder(),
    creating: false,
    copiedSlug: "",
    // Interactive Test Preview overlay (builder draft OR saved test)
    preview: {
      open: false,
      source: "builder", // "builder" | "saved"
      mode: "student",   // "student" | "sheet"
      step: "question",  // "name" | "question"
      current: 0,
      showKeys: false,
      checked: {},       // { [idx]: grade }
      locked: {},        // { [idx]: true } when maxAttempts > 0 and solved or exhausted
      attemptsUsed: {},  // { [idx]: number }
      title: "",
      description: "",
      timerMin: 0,
      maxAttempts: 0,
      difficulty: "normal",
      deliveryMode: "fixed",
      questions: [],     // [{ ...q, _origin: "topic" | "curated" }]
      answers: [],
    },
  };

  const CHECK_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 13l4 4L19 7"/></svg>`;
  const CHEV_SVG = `<svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>`;
  const COUNT_MIN = 1, COUNT_MAX = 30;
  const TIMER_MIN = 1, TIMER_MAX = 120;
  const ATTEMPTS_MIN = 1, ATTEMPTS_MAX = 15;

  function clampInt(raw, lo, hi, fallback) {
    const cleaned = String(raw ?? "").trim().replace(/[^\d-]/g, "");
    const n = parseInt(cleaned, 10);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(lo, Math.min(hi, n));
  }

  function defaultBuilder() {
    const allTopics = E.EXAM_TOPICS.map(t => t.id);
    const allSubtypes = Object.fromEntries(E.EXAM_TOPICS.map(t => [t.id, t.subtypes.map(s => s.id)]));
    return {
      title: "",
      slug: "",
      slugTouched: false,
      description: "",
      deliveryMode: "fixed", // "fixed" (same curated/locked set for everyone) | "topic" (fresh random set per student)
      difficulty: "normal",
      count: 5,
      customCountOpen: false,
      timerMin: 0,
      customTimerOpen: false,
      maxAttempts: 0, // 0 = off, 1, 3, 5, or custom 1..15 ("done until right" per question)
      customAttemptsOpen: false,
      showResultsAtEnd: false, // false = instructor-only (keys stay private); true = show score, % & answers after submit
      topics: allTopics,
      subtypes: allSubtypes,
      openTopicMenu: null,
      openPickerMenu: null, // null | "topic" | "sub" | "diff"
      // Single-question manual picker
      pickTopic: E.EXAM_TOPICS[0].id,
      pickSubtype: E.EXAM_TOPICS[0].subtypes[0].id,
      pickDiff: "normal",
      // Topic-generated questions (come FIRST) & hand-picked curated questions (always come AFTER topic questions)
      topicQuestions: [],
      topicQuestionsAuto: true,
      curatedQuestions: [],
    };
  }

  function ensureBuilderTopicQuestions() {
    const b = state.builder;
    if (b.topicQuestions.length === 0 && b.count > 0) {
      b.topicQuestions = E.generateExam({
        topics: b.topics,
        subtypes: b.subtypes,
        count: b.count,
        difficulty: b.difficulty,
      });
      b.topicQuestionsAuto = true;
    }
  }

  function refreshAutoTopicQuestionsIfNeeded() {
    const b = state.builder;
    if (b.topicQuestionsAuto && b.topicQuestions.length > 0) {
      b.topicQuestions = E.generateExam({
        topics: b.topics,
        subtypes: b.subtypes,
        count: b.count,
        difficulty: b.difficulty,
      });
    }
  }

  function getOrderedBuilderQuestions() {
    const b = state.builder;
    const topicPart = b.topicQuestions.map(q => ({ ...q, _origin: "topic" }));
    const curatedPart = b.curatedQuestions.map(q => ({ ...q, _origin: "curated" }));
    return [...topicPart, ...curatedPart];
  }

  function openBuilderPreview() {
    const b = state.builder;
    if (b.deliveryMode === "fixed") {
      ensureBuilderTopicQuestions();
    }
    const topicSample = b.deliveryMode === "fixed"
      ? b.topicQuestions
      : E.generateExam({
          topics: b.topics,
          subtypes: b.subtypes,
          count: b.count,
          difficulty: b.difficulty,
        });
    const combined = [
      ...topicSample.map(q => ({ ...q, _origin: "topic" })),
      ...b.curatedQuestions.map(q => ({ ...q, _origin: "curated" })),
    ];
    if (!combined.length) {
      state.error = "Add at least one topic question or curated question to preview.";
      render();
      return;
    }
    state.preview = {
      open: true,
      source: "builder",
      mode: "student",
      step: "question",
      current: 0,
      showKeys: false,
      checked: {},
      locked: {},
      attemptsUsed: {},
      title: b.title.trim() || "Untitled Test",
      description: b.description.trim(),
      timerMin: b.timerMin,
      maxAttempts: Number(b.maxAttempts) || 0,
      showResultsAtEnd: Boolean(b.showResultsAtEnd),
      difficulty: b.difficulty,
      deliveryMode: b.deliveryMode,
      questions: combined,
      answers: combined.map(S.emptyAnswerFor),
    };
    // Keep builder DOM synced with auto-generated topic questions underneath before mounting overlay
    render();
    mountPreviewOverlay();
  }

  function openSavedTestPreview() {
    const t = state.activeTest;
    if (!t) return;
    const cfg = t.settings || {};
    let combined = [];
    if (t.mode === "fixed") {
      const qs = (state.activeKeyQuestions && state.activeKeyQuestions.length)
        ? state.activeKeyQuestions
        : S.hydrateVal(t.questions_public || []);
      const topicCount = typeof cfg.topicCount === "number" ? cfg.topicCount : qs.length;
      combined = qs.map((q, i) => ({ ...q, _origin: i < topicCount ? "topic" : "curated" }));
    } else {
      const sampleTopic = E.generateExam({
        topics: Array.isArray(cfg.topics) && cfg.topics.length ? cfg.topics : E.EXAM_TOPICS.map(x => x.id),
        subtypes: cfg.subtypes || undefined,
        count: Number(cfg.count) || 5,
        difficulty: cfg.difficulty || "normal",
      });
      const curated = (state.activeKeyQuestions && state.activeKeyQuestions.length)
        ? state.activeKeyQuestions
        : S.hydrateVal(t.questions_public || []);
      combined = [
        ...sampleTopic.map(q => ({ ...q, _origin: "topic" })),
        ...curated.map(q => ({ ...q, _origin: "curated" })),
      ];
    }
    if (!combined.length) return;
    state.preview = {
      open: true,
      source: "saved",
      mode: "student",
      step: "question",
      current: 0,
      showKeys: false,
      checked: {},
      locked: {},
      attemptsUsed: {},
      title: t.title,
      description: t.description || "",
      timerMin: Number(cfg.timerMin) || 0,
      maxAttempts: Number(cfg.maxAttempts) || 0,
      showResultsAtEnd: Boolean(cfg.showResultsAtEnd),
      difficulty: cfg.difficulty || "normal",
      deliveryMode: t.mode,
      questions: combined,
      answers: combined.map(S.emptyAnswerFor),
    };
    mountPreviewOverlay();
  }

  function closePreview() {
    state.preview.open = false;
    document.body.classList.remove("exam-open");
    const host = document.getElementById("admin-preview-host");
    if (host) host.innerHTML = "";
  }

  function renderRulerSlider({ kind, value, min, max, tickStep, majorStep, unit }) {
    const pct = ((value - min) / (max - min)) * 100;
    const ticks = [];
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
            <span class="custom-unit">${S.escapeHtml(unit)}</span>
          </div>
          <div class="ruler-stepper">
            <button type="button" class="ruler-step-btn" data-ruler-step="${kind}:-1" aria-label="Decrease ${kind}">−</button>
            <input type="text" inputmode="numeric" class="custom-num-input" value="${value}" data-b-num="${kind}" aria-label="Custom ${kind} value">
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

  function updateBuilderRulerDOM(root, kind, val, pulse = true) {
    const min = kind === "count" ? COUNT_MIN : (kind === "timer" ? TIMER_MIN : ATTEMPTS_MIN);
    const max = kind === "count" ? COUNT_MAX : (kind === "timer" ? TIMER_MAX : ATTEMPTS_MAX);
    const tickStep = kind === "timer" ? 5 : 1;
    const fallback = kind === "count" ? 5 : (kind === "timer" ? 20 : 3);
    const safeVal = clampInt(val, min, max, fallback);
    const prev = kind === "count" ? state.builder.count : (kind === "timer" ? state.builder.timerMin : state.builder.maxAttempts);

    if (kind === "count") state.builder.count = safeVal;
    else if (kind === "timer") state.builder.timerMin = safeVal;
    else state.builder.maxAttempts = safeVal;

    const pct = ((safeVal - min) / (max - min)) * 100;
    const fill = root.querySelector(`[data-ruler-fill="${kind}"]`);
    const needle = root.querySelector(`[data-ruler-needle="${kind}"]`);
    const valEl = root.querySelector(`[data-ruler-val="${kind}"]`);
    const numInput = root.querySelector(`input[data-b-num="${kind}"]`);
    const track = root.querySelector(`[data-ruler-track="${kind}"]`);
    const ticksHost = root.querySelector(`[data-ruler-ticks="${kind}"]`);
    const unitEl = root.querySelector(`[data-ruler-wrap="${kind}"] .custom-unit`);

    if (fill) fill.style.width = `${pct.toFixed(3)}%`;
    if (needle) needle.style.left = `${pct.toFixed(3)}%`;
    if (valEl) valEl.textContent = String(safeVal);
    if (numInput && document.activeElement !== numInput) numInput.value = String(safeVal);
    if (track) track.setAttribute("aria-valuenow", String(safeVal));
    if (unitEl) {
      if (kind === "count") unitEl.textContent = safeVal === 1 ? "question" : "questions";
      else if (kind === "timer") unitEl.textContent = "min";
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
      const genBtn = root.querySelector('[data-action="b-gen-batch"]');
      if (genBtn) genBtn.textContent = `${state.builder.topicQuestions.length ? "Regenerate" : "Generate"} ${safeVal} topic questions`;
    } else if (kind === "attempts") {
      const hint = root.querySelector("#b-attempts-hint");
      if (hint) hint.textContent = `Done until right — 1 initial check + ${safeVal} extra attempt${safeVal === 1 ? "" : "s"} (${safeVal + 1} total tries). Students see remaining attempts on wrong answers and only see the solution once solved or out of retries.`;
    }
  }

  function renderCustomSelect({ id, value, options, isOpen }) {
    const active = options.find(o => o.value === value) || options[0] || { label: "", value: "" };
    return `
      <div class="custom-select" data-cselect="${id}">
        <button type="button" class="custom-select-trigger ${isOpen ? "open" : ""}" data-cselect-toggle="${id}" aria-haspopup="listbox" aria-expanded="${isOpen ? "true" : "false"}">
          <span class="custom-select-label" data-cselect-label>${S.escapeHtml(active.label)}</span>
          ${CHEV_SVG}
        </button>
        <div class="custom-select-menu ${isOpen ? "open" : ""}" role="listbox" aria-hidden="${isOpen ? "false" : "true"}" data-cselect-menu="${id}">
          ${options.map(opt => {
            const sel = opt.value === active.value;
            return `
              <button type="button" class="custom-select-item ${sel ? "selected" : ""}" role="option" aria-selected="${sel ? "true" : "false"}" data-cselect-opt="${id}:${S.escapeHtml(opt.value)}">
                <span>${S.escapeHtml(opt.label)}</span>
                ${opt.meta ? `<span class="custom-select-item-meta">${S.escapeHtml(opt.meta)}</span>` : ""}
                ${sel ? CHECK_SVG : ""}
              </button>
            `;
          }).join("")}
        </div>
      </div>
    `;
  }

  function syncPickerDropdownUI() {
    const root = document.getElementById("admin-root");
    if (!root) return;
    const b = state.builder;
    const pickTopicObj = E.EXAM_TOPICS.find(t => t.id === b.pickTopic) || E.EXAM_TOPICS[0];

    // If topic changed, refresh the Question type menu options in place
    const subWrap = root.querySelector('[data-cselect="sub"]');
    if (subWrap) {
      const subOptions = pickTopicObj.subtypes.map(st => ({ value: st.id, label: st.label }));
      const activeSub = subOptions.find(o => o.value === b.pickSubtype) || subOptions[0];
      const lbl = subWrap.querySelector("[data-cselect-label]");
      if (lbl && activeSub) lbl.textContent = activeSub.label;
      const menu = subWrap.querySelector("[data-cselect-menu]");
      if (menu) {
        menu.innerHTML = subOptions.map(opt => {
          const sel = opt.value === (activeSub && activeSub.value);
          return `
            <button type="button" class="custom-select-item ${sel ? "selected" : ""}" role="option" aria-selected="${sel ? "true" : "false"}" data-cselect-opt="sub:${S.escapeHtml(opt.value)}">
              <span>${S.escapeHtml(opt.label)}</span>
              ${sel ? CHECK_SVG : ""}
            </button>
          `;
        }).join("");
      }
    }

    const activeValues = { topic: b.pickTopic, sub: b.pickSubtype, diff: b.pickDiff };
    const activeLabels = {
      topic: pickTopicObj.name,
      sub: (pickTopicObj.subtypes.find(s => s.id === b.pickSubtype) || pickTopicObj.subtypes[0]).label,
      diff: b.pickDiff[0].toUpperCase() + b.pickDiff.slice(1),
    };

    root.querySelectorAll("[data-cselect]").forEach(wrap => {
      const id = wrap.dataset.cselect;
      const isOpen = b.openPickerMenu === id;
      const trigger = wrap.querySelector("[data-cselect-toggle]");
      const menu = wrap.querySelector("[data-cselect-menu]");
      const lbl = wrap.querySelector("[data-cselect-label]");
      if (lbl && activeLabels[id]) lbl.textContent = activeLabels[id];

      if (trigger) {
        trigger.classList.toggle("open", isOpen);
        trigger.setAttribute("aria-expanded", isOpen ? "true" : "false");
      }
      if (menu) {
        if (isOpen && trigger) {
          const rect = trigger.getBoundingClientRect();
          const spaceBelow = window.innerHeight - rect.bottom;
          menu.classList.toggle("drop-up", spaceBelow < 240 && rect.top > spaceBelow);
        }
        menu.classList.toggle("open", isOpen);
        menu.setAttribute("aria-hidden", isOpen ? "false" : "true");
        menu.querySelectorAll("[data-cselect-opt]").forEach(item => {
          const val = item.dataset.cselectOpt.slice(id.length + 1);
          const sel = val === activeValues[id];
          item.classList.toggle("selected", sel);
          item.setAttribute("aria-selected", sel ? "true" : "false");
          const existingSvg = item.querySelector("svg");
          if (sel && !existingSvg) item.insertAdjacentHTML("beforeend", CHECK_SVG);
          else if (!sel && existingSvg) existingSvg.remove();
        });
      }
    });
  }

  // Zero-rerender in-place sync so MatrixLab's exact 140ms origin-aware dropdown pop & chevron flip play smoothly
  function syncBuilderTopicUI() {
    const root = document.getElementById("admin-root");
    if (!root) return;
    const b = state.builder;
    const totalAllSubtypes = E.EXAM_TOPICS.reduce((acc, t) => acc + t.subtypes.length, 0);
    const activeSubtypeCount = b.topics.reduce((acc, tid) => {
      const t = E.EXAM_TOPICS.find(x => x.id === tid);
      if (!t) return acc;
      const chosen = b.subtypes[tid] || t.subtypes.map(s => s.id);
      return acc + chosen.length;
    }, 0);
    const allSelected = b.topics.length === E.EXAM_TOPICS.length && activeSubtypeCount === totalAllSubtypes;

    const titleEl = root.querySelector("[data-b-topics-title]");
    if (titleEl) titleEl.textContent = `Topics (${b.topics.length} of ${E.EXAM_TOPICS.length} selected · ${activeSubtypeCount} question types)`;
    const resetBtn = root.querySelector('[data-action="b-select-all"]');
    if (resetBtn) resetBtn.textContent = allSelected ? "All types active" : "Select all (overall)";

    E.EXAM_TOPICS.forEach(t => {
      const wrap = root.querySelector(`[data-topic-wrap="${t.id}"]`);
      if (!wrap) return;
      const sel = b.topics.includes(t.id);
      const chosen = b.subtypes[t.id] || t.subtypes.map(s => s.id);
      const isAll = sel && chosen.length === t.subtypes.length;
      const isFiltered = sel && chosen.length < t.subtypes.length;
      const isOpen = b.openTopicMenu === t.id;

      const chip = wrap.querySelector(".topic-chip");
      if (chip) chip.classList.toggle("selected", sel);

      const mark = wrap.querySelector("[data-topic-mark]");
      if (mark) {
        mark.textContent = sel ? "✓" : "";
        mark.style.color = sel ? "var(--accent)" : "var(--text-muted)";
      }

      const trig = wrap.querySelector(`[data-b-menu="${t.id}"]`);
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
        const masterChk = dd.querySelector(`[data-b-sub-all="${t.id}"] .dd-check`);
        if (masterChk) {
          masterChk.classList.toggle("checked", isAll);
          masterChk.innerHTML = isAll ? CHECK_SVG : "";
        }
        t.subtypes.forEach(s => {
          const checked = sel && chosen.includes(s.id);
          const chk = dd.querySelector(`[data-b-sub="${t.id}:${s.id}"] .dd-check`);
          if (chk) {
            chk.classList.toggle("checked", checked);
            chk.innerHTML = checked ? CHECK_SVG : "";
          }
        });
      }
    });
  }

  function showNotice(msg) {
    state.notice = msg;
    render();
    clearTimeout(showNotice._t);
    showNotice._t = setTimeout(() => {
      state.notice = "";
      const el = document.getElementById("admin-notice");
      if (el) el.remove();
    }, 3200);
  }

  // --------------------------------------------------------------------------
  // Supabase Admin Data Operations
  // --------------------------------------------------------------------------
  async function loadTests() {
    state.error = "";
    try {
      const tests = await S.sbRest("matrix_tests?select=*&order=created_at.desc", { auth: true });
      state.tests = Array.isArray(tests) ? tests : [];
      // Fetch lightweight submission counts per test
      const subs = await S.sbRest("matrix_submissions?select=id,test_id", { auth: true });
      const counts = {};
      if (Array.isArray(subs)) {
        for (const row of subs) counts[row.test_id] = (counts[row.test_id] || 0) + 1;
      }
      state.subCounts = counts;
    } catch (err) {
      state.error = err.message || "Could not load tests.";
    }
    render();
  }

  async function openTestDetail(testId) {
    const test = state.tests.find(t => t.id === testId) || state.activeTest;
    if (!test) return;
    state.activeTest = test;
    state.activeSubmission = null;
    state.view = "detail";
    state.detailLoading = true;
    state.error = "";
    render();

    try {
      const [keyRows, subs] = await Promise.all([
        S.sbRest(`matrix_test_keys?test_id=eq.${encodeURIComponent(test.id)}&select=questions_full`, { auth: true }),
        S.sbRest(`matrix_submissions?test_id=eq.${encodeURIComponent(test.id)}&select=*&order=submitted_at.desc`, { auth: true }),
      ]);
      const rawKey = Array.isArray(keyRows) && keyRows[0] ? keyRows[0].questions_full : [];
      state.activeKeyQuestions = S.hydrateVal(rawKey || []);
      state.submissions = Array.isArray(subs) ? subs : [];
      state.subCounts[test.id] = state.submissions.length;
    } catch (err) {
      state.error = err.message || "Failed to load test submissions.";
    } finally {
      state.detailLoading = false;
      render();
    }
  }

  // Compute exact BigInt rational grading for a submission (works for BOTH fixed & topic+curated tests)
  function evaluateSubmission(test, keyQuestions, sub) {
    let questions = [];
    if (test.mode === "fixed" && Array.isArray(keyQuestions) && keyQuestions.length) {
      questions = keyQuestions;
    } else {
      const topicPart = Array.isArray(sub.questions_snapshot) && sub.questions_snapshot.length
        ? S.hydrateVal(sub.questions_snapshot)
        : [];
      const curatedPart = Array.isArray(keyQuestions) && keyQuestions.length ? keyQuestions : [];
      questions = [...topicPart, ...curatedPart];
    }
    const answers = Array.isArray(sub.answers) ? sub.answers : [];
    const grades = questions.map((q, i) => {
      const ans = answers[i] !== undefined ? answers[i] : S.emptyAnswerFor(q);
      return E.gradeExamAnswer(q, ans);
    });
    const score = grades.filter(g => g && g.correct).length;
    const total = questions.length || sub.total || 0;
    const pct = total ? Math.round((score / total) * 100) : 0;
    return { questions, answers, grades, score, total, pct };
  }

  async function publishTest() {
    const b = state.builder;
    const title = b.title.trim();
    const slug = S.slugify(b.slug || title || S.randomSlug());
    if (!title) {
      if (state.preview.open) {
        state.preview.open = false;
        document.body.classList.remove("exam-open");
      }
      state.error = "Please enter a test title.";
      render();
      return;
    }
    if (!/^[a-z0-9][a-z0-9-]{1,63}$/.test(slug)) {
      if (state.preview.open) {
        state.preview.open = false;
        document.body.classList.remove("exam-open");
      }
      state.error = "Slug must be 2–64 lowercase letters, numbers, or hyphens (e.g. det-quiz-1).";
      render();
      return;
    }

    if (b.deliveryMode === "fixed") {
      ensureBuilderTopicQuestions();
    }
    // Topic-selected questions ALWAYS come first; curated questions ALWAYS come after them
    const fixedCombined = [...b.topicQuestions, ...b.curatedQuestions];
    if (b.deliveryMode === "fixed" && fixedCombined.length === 0) {
      state.error = "Add at least one topic question or curated question before publishing.";
      render();
      return;
    }

    state.creating = true;
    state.error = "";
    render();
    if (state.preview.open) {
      const pubBtn = document.querySelector('#admin-preview-overlay [data-action="b-publish"]');
      if (pubBtn) {
        pubBtn.disabled = true;
        pubBtn.textContent = "Publishing...";
      }
    }

    try {
      const sess = await S.ensureValidSession();
      if (!sess || !sess.user || !sess.user.id) throw new Error("Session expired. Sign in again.");

      const includeVerifier = (Number(b.maxAttempts) || 0) > 0 || Boolean(b.showResultsAtEnd);
      const questionsPublic = b.deliveryMode === "fixed"
        ? fixedCombined.map(q => S.stripQuestionForStudent(q, { includeVerifier }))
        : b.curatedQuestions.map(q => S.stripQuestionForStudent(q, { includeVerifier }));
      const questionsFullKey = b.deliveryMode === "fixed"
        ? fixedCombined
        : b.curatedQuestions;
      const settings = {
        difficulty: b.difficulty,
        count: b.deliveryMode === "fixed" ? fixedCombined.length : b.count,
        topicCount: b.deliveryMode === "fixed" ? b.topicQuestions.length : b.count,
        curatedCount: b.curatedQuestions.length,
        timerMin: b.timerMin,
        maxAttempts: Number(b.maxAttempts) || 0,
        showResultsAtEnd: Boolean(b.showResultsAtEnd),
        topics: [...b.topics],
        subtypes: b.subtypes,
      };

      const inserted = await S.sbRest("matrix_tests", {
        method: "POST",
        auth: true,
        prefer: "return=representation",
        body: {
          owner_id: sess.user.id,
          slug,
          title,
          description: b.description.trim(),
          mode: b.deliveryMode,
          settings,
          questions_public: questionsPublic,
          is_active: true,
        },
      });
      const created = Array.isArray(inserted) ? inserted[0] : inserted;

      if (questionsFullKey.length > 0) {
        await S.sbRest("matrix_test_keys", {
          method: "POST",
          auth: true,
          body: {
            test_id: created.id,
            owner_id: sess.user.id,
            questions_full: S.serializeVal(questionsFullKey),
          },
        });
      }

      if (state.preview.open) {
        state.preview.open = false;
        document.body.classList.remove("exam-open");
      }
      state.builder = defaultBuilder();
      await loadTests();
      await openTestDetail(created.id);
      showNotice(`Created "${created.title}" — link is ready to share.`);
    } catch (err) {
      if (state.preview.open) {
        state.preview.open = false;
        document.body.classList.remove("exam-open");
      }
      if (err.code === "23505" || String(err.message || "").includes("duplicate")) {
        state.error = `The slug "${slug}" is already used. Pick a different slug.`;
      } else {
        state.error = err.message || "Failed to create test.";
      }
    } finally {
      state.creating = false;
      render();
    }
  }

  async function toggleTestShowResults(test) {
    try {
      const curSettings = test.settings || {};
      const nextShow = !Boolean(curSettings.showResultsAtEnd);
      const nextSettings = { ...curSettings, showResultsAtEnd: nextShow };
      const includeVerifier = (Number(curSettings.maxAttempts) || 0) > 0 || nextShow;
      const body = { settings: nextSettings };
      if (Array.isArray(state.activeKeyQuestions) && state.activeKeyQuestions.length) {
        body.questions_public = state.activeKeyQuestions.map(q => S.stripQuestionForStudent(q, { includeVerifier }));
      }
      const updated = await S.sbRest(`matrix_tests?id=eq.${encodeURIComponent(test.id)}`, {
        method: "PATCH",
        auth: true,
        prefer: "return=representation",
        body,
      });
      const row = Array.isArray(updated) ? updated[0] : updated;
      if (row) {
        state.activeTest = row;
        state.tests = state.tests.map(t => (t.id === row.id ? row : t));
        showNotice(nextShow
          ? "Students will now see their score, percentage, and answers after submitting."
          : "End-of-test results hidden — only you see scores and answers.");
      }
    } catch (err) {
      state.error = err.message || "Could not update end-of-test results setting.";
      render();
    }
  }

  async function toggleTestActive(test) {
    try {
      const updated = await S.sbRest(`matrix_tests?id=eq.${encodeURIComponent(test.id)}`, {
        method: "PATCH",
        auth: true,
        prefer: "return=representation",
        body: { is_active: !test.is_active },
      });
      const row = Array.isArray(updated) ? updated[0] : updated;
      if (row) {
        state.activeTest = row;
        state.tests = state.tests.map(t => (t.id === row.id ? row : t));
        showNotice(row.is_active ? "Test reopened for submissions." : "Test closed — new submissions blocked.");
      }
    } catch (err) {
      state.error = err.message || "Could not update test status.";
      render();
    }
  }

  async function deleteTest(test) {
    if (!window.confirm(`Delete "${test.title}" and all its student submissions permanently?`)) return;
    try {
      await S.sbRest(`matrix_tests?id=eq.${encodeURIComponent(test.id)}`, { method: "DELETE", auth: true });
      state.activeTest = null;
      state.activeSubmission = null;
      state.view = "tests";
      await loadTests();
      showNotice(`Deleted "${test.title}".`);
    } catch (err) {
      state.error = err.message || "Failed to delete test.";
      render();
    }
  }

  async function deleteSubmission(subId) {
    if (!window.confirm("Remove this student submission?")) return;
    try {
      await S.sbRest(`matrix_submissions?id=eq.${encodeURIComponent(subId)}`, { method: "DELETE", auth: true });
      state.submissions = state.submissions.filter(s => s.id !== subId);
      if (state.activeTest) state.subCounts[state.activeTest.id] = state.submissions.length;
      if (state.activeSubmission && state.activeSubmission.id === subId) {
        state.activeSubmission = null;
        state.view = "detail";
      }
      showNotice("Submission removed.");
    } catch (err) {
      state.error = err.message || "Failed to remove submission.";
      render();
    }
  }

  function exportCsv() {
    const test = state.activeTest;
    if (!test) return;
    const rows = state.submissions.map(sub => {
      const ev = evaluateSubmission(test, state.activeKeyQuestions, sub);
      const qCols = ev.grades.map(g => (g && g.correct ? "1" : "0"));
      return [
        `"${String(sub.student_name || "").replace(/"/g, '""')}"`,
        ev.score,
        ev.total,
        `${ev.pct}%`,
        S.formatDuration(sub.duration_sec),
        `"${new Date(sub.submitted_at).toLocaleString()}"`,
        ...qCols,
      ].join(",");
    });
    const maxQ = test.mode === "fixed"
      ? (state.activeKeyQuestions || test.questions_public || []).length
      : (((test.settings && test.settings.count) || 0) + (state.activeKeyQuestions || test.questions_public || []).length);
    const header = ["Student", "Score", "Total", "Accuracy", "Duration", "Submitted At", ...Array.from({ length: maxQ }, (_, i) => `Q${i + 1}`)].join(",");
    const blob = new Blob([[header, ...rows].join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${test.slug}-results.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function copyLink(slug) {
    const url = S.buildShareUrl(slug);
    navigator.clipboard && navigator.clipboard.writeText(url).catch(() => {});
    state.copiedSlug = slug;
    showNotice(`Copied link: ${url}`);
    setTimeout(() => { state.copiedSlug = ""; }, 2000);
  }

  // --------------------------------------------------------------------------
  // Rendering: Login & Setup Screen
  // --------------------------------------------------------------------------
  function renderLoginView() {
    const cfg = S.getSupabaseConfig();
    return `
      <div class="auth-shell">
        <header class="topbar">
          <div class="topbar-left">
            <div class="brand-mark">[A]</div>
            <h1 class="page-title">MatrixLab · Admin</h1>
            <span class="page-subtitle">Private test builder &amp; grading console</span>
          </div>
          <div class="topbar-actions">
            <button type="button" class="btn btn-icon theme-toggle-btn" data-action="toggle-theme" aria-label="Toggle theme">
              <svg class="icon-moon" viewBox="0 0 24 24"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
              <svg class="icon-sun" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>
            </button>
          </div>
        </header>

        <main class="auth-main">
          <div class="auth-card">
            <div>
              <h2 class="auth-title">Admin sign in</h2>
              <p class="auth-sub">Sign in with your Supabase administrator account to create linear algebra tests and inspect student submissions.</p>
            </div>

            ${!cfg.configured ? `
              <div class="alert-box">
                <strong>Connect your Supabase project first.</strong> Create a free project on supabase.com, run <code>matrix/admin/supabase_schema.sql</code> in SQL Editor, create your admin user in Authentication → Users, and paste your Project URL &amp; Publishable/Anon key below (or commit them in <code>matrix/admin/config.js</code> so student links work on every device).
              </div>
            ` : ""}

            ${state.loginError ? `<div class="alert-box err">${S.escapeHtml(state.loginError)}</div>` : ""}

            <form id="admin-login-form" style="display:flex;flex-direction:column;gap:14px;">
              <div class="field-group">
                <label class="field-label" for="login-email">Admin email</label>
                <input id="login-email" type="email" class="text-input" required autocomplete="username" value="${S.escapeHtml(state.loginEmail)}" placeholder="you@example.com">
              </div>
              <div class="field-group">
                <label class="field-label" for="login-password">Password</label>
                <input id="login-password" type="password" class="text-input" required autocomplete="current-password" placeholder="••••••••">
              </div>
              <button type="submit" class="btn btn-primary" style="height:38px;justify-content:center;" ${state.loginBusy || !cfg.configured ? "disabled" : ""}>
                ${state.loginBusy ? "Signing in..." : "Sign in"}
              </button>
            </form>

            ${!cfg.fromFile ? `
              <div style="border-top:1px solid var(--hairline);padding-top:14px;display:flex;flex-direction:column;gap:10px;">
                <button type="button" class="btn" style="justify-content:space-between;" data-action="toggle-setup">
                  <span>Supabase connection settings</span>
                  <span style="font-family:var(--font-mono);font-size:11px;color:var(--text-muted);">${cfg.configured ? "Connected" : "Required"}</span>
                </button>
                ${state.showSetupBox || !cfg.configured ? `
                  <form id="supabase-cfg-form" style="display:flex;flex-direction:column;gap:10px;">
                    <div class="field-group">
                      <label class="field-label" for="cfg-url">Supabase Project URL</label>
                      <input id="cfg-url" type="url" class="text-input mono" value="${S.escapeHtml(cfg.url)}" placeholder="https://xxxx.supabase.co" required>
                    </div>
                    <div class="field-group">
                      <label class="field-label" for="cfg-key">Publishable / Anon Key</label>
                      <input id="cfg-key" type="text" class="text-input mono" value="${S.escapeHtml(cfg.anonKey)}" placeholder="eyJhbGciOi..." required>
                    </div>
                    <button type="submit" class="btn">Save connection in this browser</button>
                    <span class="config-hint">Note: To let students open shared links on their own phones/laptops, paste the same URL &amp; key into <code>matrix/admin/config.js</code> and push.</span>
                  </form>
                ` : ""}
              </div>
            ` : ""}
          </div>
        </main>
      </div>
    `;
  }

  // --------------------------------------------------------------------------
  // Rendering: Admin App Shell (Sidebar + Topbar + Active View)
  // --------------------------------------------------------------------------
  function renderTestsListView() {
    const totalSubs = Object.values(state.subCounts).reduce((a, b) => a + b, 0);
    const activeCount = state.tests.filter(t => t.is_active).length;

    const rowsHtml = state.tests.length ? `
      <table class="data-table">
        <thead>
          <tr>
            <th>Test</th>
            <th>Slug</th>
            <th>Mode</th>
            <th>Status</th>
            <th style="text-align:right;">Submissions</th>
            <th style="text-align:right;">Actions</th>
          </tr>
        </thead>
        <tbody>
          ${state.tests.map(t => {
            const count = state.subCounts[t.id] || 0;
            const qCount = t.mode === "fixed"
              ? (t.questions_public || []).length
              : (((t.settings && t.settings.count) || 0) + (t.questions_public || []).length);
            return `
              <tr class="admin-test-row" data-open-test="${S.escapeHtml(t.id)}" tabindex="0">
                <td>
                  <div style="font-weight:500;color:var(--text-primary);">${S.escapeHtml(t.title)}</div>
                  <div style="font-size:12px;color:var(--text-muted);">${qCount} questions · ${S.escapeHtml((t.settings && t.settings.difficulty) || "normal")}</div>
                </td>
                <td style="font-family:var(--font-mono);font-size:12.5px;color:var(--text-secondary);">?s=${S.escapeHtml(t.slug)}</td>
                <td style="font-size:12.5px;color:var(--text-secondary);">${t.mode === "fixed" ? "Fixed set" : "Topic random"}</td>
                <td><span class="status-pill ${t.is_active ? "pos" : "neutral"}"><span class="dot"></span>${t.is_active ? "Active" : "Closed"}</span></td>
                <td class="num">${count}</td>
                <td class="num" style="white-space:nowrap;">
                  <button type="button" class="btn" style="height:28px;padding:0 10px;font-size:12px;" data-copy-slug="${S.escapeHtml(t.slug)}">Copy link</button>
                  <button type="button" class="btn" style="height:28px;padding:0 10px;font-size:12px;margin-left:4px;" data-open-test="${S.escapeHtml(t.id)}">Results →</button>
                </td>
              </tr>
            `;
          }).join("")}
        </tbody>
      </table>
    ` : `
      <div style="padding:28px 16px;text-align:center;color:var(--text-muted);display:flex;flex-direction:column;align-items:center;gap:12px;">
        <div style="font-size:14px;color:var(--text-secondary);">No tests created yet.</div>
        <button type="button" class="btn btn-primary" data-nav="create">Create your first test</button>
      </div>
    `;

    return `
      <div class="stat-row">
        <div class="stat-card">
          <span class="stat-label">Created tests</span>
          <span class="stat-value">${state.tests.length}</span>
          <span class="stat-note">${activeCount} currently active</span>
        </div>
        <div class="stat-card">
          <span class="stat-label">Total submissions</span>
          <span class="stat-value accent">${totalSubs}</span>
          <span class="stat-note">Across all shared links</span>
        </div>
      </div>

      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Created tests &amp; surveys</h2>
            <p class="card-caption">Click any test to view who completed it and inspect every answer</p>
          </div>
          <div style="display:flex;gap:8px;">
            <button type="button" class="btn" data-action="refresh-tests">Refresh</button>
            <button type="button" class="btn btn-primary" data-nav="create">Create new test</button>
          </div>
        </div>
        ${rowsHtml}
      </section>
    `;
  }

  function renderCreateTestView() {
    const b = state.builder;
    const totalAllSubtypes = E.EXAM_TOPICS.reduce((acc, t) => acc + t.subtypes.length, 0);
    const activeSubtypeCount = b.topics.reduce((acc, tid) => {
      const t = E.EXAM_TOPICS.find(x => x.id === tid);
      if (!t) return acc;
      const chosen = b.subtypes[tid] || t.subtypes.map(s => s.id);
      return acc + chosen.length;
    }, 0);
    const allSelected = b.topics.length === E.EXAM_TOPICS.length && activeSubtypeCount === totalAllSubtypes;

    const topicChips = E.EXAM_TOPICS.map(t => {
      const sel = b.topics.includes(t.id);
      const chosen = b.subtypes[t.id] || t.subtypes.map(s => s.id);
      const isAll = sel && chosen.length === t.subtypes.length;
      const isFiltered = sel && chosen.length < t.subtypes.length;
      const isOpen = b.openTopicMenu === t.id;
      const triggerText = !sel
        ? `Choose from ${t.subtypes.length} types`
        : (isAll ? `All ${t.subtypes.length} types` : `${chosen.length} of ${t.subtypes.length} types`);

      const dropdownHtml = `
        <div class="topic-dropdown ${isOpen ? "open" : ""}" role="menu" aria-hidden="${isOpen ? "false" : "true"}" aria-label="${S.escapeHtml(t.name)} question types">
          <button type="button" class="topic-dd-item master" data-b-sub-all="${t.id}">
            <span class="dd-check ${isAll ? "checked" : ""}">${isAll ? CHECK_SVG : ""}</span>
            <span>All ${t.subtypes.length} types</span>
          </button>
          <div class="topic-dd-divider"></div>
          ${t.subtypes.map(st => {
            const checked = sel && chosen.includes(st.id);
            return `
              <button type="button" class="topic-dd-item" data-b-sub="${t.id}:${st.id}">
                <span class="dd-check ${checked ? "checked" : ""}">${checked ? CHECK_SVG : ""}</span>
                <span>${S.escapeHtml(st.label)}</span>
              </button>
            `;
          }).join("")}
        </div>
      `;

      return `
        <div class="topic-card-wrap" data-topic-wrap="${t.id}">
          <div class="topic-chip ${sel ? "selected" : ""}">
            <button type="button" class="topic-chip-main" data-b-topic="${t.id}">
              <span class="topic-chip-head">
                <span>${S.escapeHtml(t.name)}</span>
                <span data-topic-mark style="font-family:var(--font-mono);font-size:12px;color:${sel ? "var(--accent)" : "var(--text-muted)"};">${sel ? "✓" : ""}</span>
              </span>
              <span class="topic-chip-meta">${S.escapeHtml(t.section)}</span>
            </button>
            <button type="button" class="topic-sub-trigger ${isFiltered ? "filtered" : ""} ${isOpen ? "open" : ""}" data-b-menu="${t.id}" aria-expanded="${isOpen ? "true" : "false"}">
              <span data-trigger-label>${triggerText}</span>
              ${CHEV_SVG}
            </button>
          </div>
          ${dropdownHtml}
        </div>
      `;
    }).join("");

    const pickTopicObj = E.EXAM_TOPICS.find(t => t.id === b.pickTopic) || E.EXAM_TOPICS[0];
    const effectiveSlug = S.slugify(b.slug || b.title || "my-test");
    const previewUrl = S.buildShareUrl(effectiveSlug || "my-test");
    const topicStartCount = b.deliveryMode === "fixed"
      ? (b.topicQuestions.length || b.count)
      : b.count;
    const totalPlanned = topicStartCount + b.curatedQuestions.length;

    const renderQuestionCard = (q, displayNum, listName, listIdx, listLen, originLabel) => `
      <div class="builder-q-card">
        <div class="builder-q-head">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span class="status-pill ${listName === "curated" ? "pos" : "neutral"}">Q${displayNum} · ${originLabel}</span>
            <span class="status-pill neutral">${S.escapeHtml(q.section)} · ${S.formatMathHtml(q.title)}</span>
            <span class="status-pill neutral" style="text-transform:capitalize;">${S.escapeHtml(q.difficulty)}</span>
          </div>
          <div style="display:flex;gap:6px;">
            <button type="button" class="btn" style="height:28px;padding:0 10px;font-size:12px;" data-b-regen="${listName}:${listIdx}">Regenerate</button>
            <button type="button" class="btn" style="height:28px;padding:0 10px;font-size:12px;" data-b-up="${listName}:${listIdx}" ${listIdx === 0 ? "disabled" : ""}>↑</button>
            <button type="button" class="btn" style="height:28px;padding:0 10px;font-size:12px;" data-b-down="${listName}:${listIdx}" ${listIdx === listLen - 1 ? "disabled" : ""}>↓</button>
            <button type="button" class="btn" style="height:28px;padding:0 10px;font-size:12px;color:var(--neg);" data-b-remove="${listName}:${listIdx}">Remove</button>
          </div>
        </div>
        <div style="font-size:13.5px;color:var(--text-primary);">${S.formatMathHtml(q.prompt)}</div>
        ${S.renderGiven(q.given)}
        <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding-top:8px;border-top:1px solid var(--hairline);">
          <span class="stat-label">Answer key (private):</span>
          ${S.renderExpectedSolution(q)}
        </div>
      </div>
    `;

    const topicSectionHtml = b.deliveryMode === "fixed" ? `
      <section class="card" style="display:flex;flex-direction:column;gap:16px;">
        <div class="card-header" style="margin-bottom:0;">
          <div>
            <h2 class="card-title">1. Topic questions (${b.topicQuestions.length || b.count})</h2>
            <p class="card-caption">Generated from your selected topics &amp; difficulty above — these always come first (Q1–Q${b.topicQuestions.length || b.count})</p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn btn-primary" data-action="b-gen-batch">${b.topicQuestions.length ? `Regenerate ${b.count} topic questions` : `Generate ${b.count} topic questions`}</button>
            ${b.topicQuestions.length ? `<button type="button" class="btn" data-action="b-clear-topic-qs">Clear</button>` : ""}
          </div>
        </div>
        ${b.topicQuestions.length ? `
          <div class="builder-q-list">
            ${b.topicQuestions.map((q, idx) => renderQuestionCard(q, idx + 1, "topic", idx, b.topicQuestions.length, "Topic")).join("")}
          </div>
        ` : `
          <div class="alert-box">Click <strong>Generate ${b.count} topic questions</strong> to inspect or tweak them now — or click <strong>Preview test</strong> / <strong>Create</strong> and MatrixLab will generate ${b.count} verified questions from your selected topics automatically.</div>
        `}
      </section>
    ` : "";

    const curatedHtml = `
      <section class="card" style="display:flex;flex-direction:column;gap:16px;">
        <div class="card-header" style="margin-bottom:0;">
          <div>
            <h2 class="card-title">${b.deliveryMode === "fixed" ? "2. " : ""}Curated questions (${b.curatedQuestions.length}) — placed after topic questions</h2>
            <p class="card-caption">Hand-pick extra questions of any topic &amp; difficulty — they always appear right after all ${topicStartCount} topic question${topicStartCount === 1 ? "" : "s"} (starting at Q${topicStartCount + 1})</p>
          </div>
          ${b.curatedQuestions.length ? `<button type="button" class="btn" data-action="b-clear-curated">Clear curated</button>` : ""}
        </div>

        <div class="builder-picker-bar">
          <div class="field-group">
            <span class="field-label">Topic</span>
            ${renderCustomSelect({
              id: "topic",
              value: b.pickTopic,
              isOpen: b.openPickerMenu === "topic",
              options: E.EXAM_TOPICS.map(t => ({ value: t.id, label: t.name, meta: t.section })),
            })}
          </div>
          <div class="field-group">
            <span class="field-label">Question type</span>
            ${renderCustomSelect({
              id: "sub",
              value: b.pickSubtype,
              isOpen: b.openPickerMenu === "sub",
              options: pickTopicObj.subtypes.map(st => ({ value: st.id, label: st.label })),
            })}
          </div>
          <div class="field-group">
            <span class="field-label">Difficulty</span>
            ${renderCustomSelect({
              id: "diff",
              value: b.pickDiff,
              isOpen: b.openPickerMenu === "diff",
              options: ["easy", "normal", "hard", "extreme"].map(df => ({ value: df, label: df[0].toUpperCase() + df.slice(1) })),
            })}
          </div>
          <button type="button" class="btn btn-primary" style="height:36px;" data-action="b-add-single">+ Add after topic Qs</button>
        </div>

        ${b.curatedQuestions.length ? `
          <div class="builder-q-list">
            ${b.curatedQuestions.map((q, idx) => renderQuestionCard(q, topicStartCount + idx + 1, "curated", idx, b.curatedQuestions.length, "Curated")).join("")}
          </div>
        ` : `
          <div class="alert-box">Optional: add hand-picked questions here. Any curated questions you add will appear at the end of the test, right after all ${topicStartCount} topic-selected questions.</div>
        `}
      </section>
    `;

    return `
      <section class="card" style="display:flex;flex-direction:column;gap:18px;">
        <div class="card-header" style="margin-bottom:0;">
          <div>
            <h2 class="card-title">Test details &amp; custom link</h2>
            <p class="card-caption">Name the test and choose any custom URL slug you want to share</p>
          </div>
        </div>

        <div class="grid-2">
          <div class="field-group">
            <label class="field-label" for="b-title">Test name</label>
            <input id="b-title" type="text" class="text-input" maxlength="120" value="${S.escapeHtml(b.title)}" placeholder="e.g. Week 6 Determinants Quiz">
          </div>
          <div class="field-group">
            <label class="field-label" for="b-slug">Custom URL slug</label>
            <div style="display:flex;gap:6px;">
              <div class="slug-input-wrap" style="flex:1;">
                <span class="slug-prefix">/matrix/test/?s=</span>
                <input id="b-slug" type="text" class="text-input mono" maxlength="64" value="${S.escapeHtml(b.slug)}" placeholder="week6-det">
              </div>
              <button type="button" class="btn" data-action="b-random-slug" title="Generate random slug">Random</button>
            </div>
          </div>
        </div>

        <div class="field-group">
          <label class="field-label" for="b-desc">Instructions for students (optional)</label>
          <input id="b-desc" type="text" class="text-input" maxlength="240" value="${S.escapeHtml(b.description)}" placeholder="e.g. No calculator. Enter exact fractions like -3/2.">
        </div>

        <div class="share-bar">
          <span class="stat-label">Share link preview:</span>
          <span class="share-url" id="b-link-preview">${S.escapeHtml(previewUrl)}</span>
        </div>
      </section>

      <section class="card" style="display:flex;flex-direction:column;gap:18px;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
          <div>
            <h2 class="card-title" data-b-topics-title>Topics (${b.topics.length} of ${E.EXAM_TOPICS.length} selected · ${activeSubtypeCount} question types)</h2>
            <p class="card-caption">Click a card to toggle the chapter, or open its dropdown to pick exact sub-types</p>
          </div>
          <button type="button" class="btn" data-action="b-select-all">${allSelected ? "All types active" : "Select all (overall)"}</button>
        </div>

        <div class="topic-grid">${topicChips}</div>

        <div class="exam-config-row">
          <div class="config-group">
            <span class="config-label">Question set</span>
            <div class="segmented">
              <button type="button" class="seg-btn ${b.deliveryMode === "fixed" ? "active" : ""}" data-b-mode="fixed">Same questions for everyone</button>
              <button type="button" class="seg-btn ${b.deliveryMode === "topic" ? "active" : ""}" data-b-mode="topic">Unique random set per person</button>
            </div>
            <span class="config-hint">${b.deliveryMode === "fixed" ? "Everyone gets the exact topic questions followed by any curated questions below (answer keys stay private on server)" : "Each student gets freshly generated topic questions, followed by any curated questions you add below"}</span>
          </div>

          <div class="config-group">
            <span class="config-label">Difficulty</span>
            <div class="segmented">
              ${["easy", "normal", "hard", "extreme"].map(df => `<button type="button" class="seg-btn ${b.difficulty === df ? "active" : ""}" data-b-diff="${df}" style="text-transform:capitalize;">${df}</button>`).join("")}
            </div>
          </div>

          <div class="config-group">
            <span class="config-label">Question count</span>
            <div class="segmented">
              ${[3, 5, 8, 12].map(n => `<button type="button" class="seg-btn ${!b.customCountOpen && b.count === n ? "active" : ""}" data-b-count="${n}">${n}</button>`).join("")}
              <button type="button" class="seg-btn ${b.customCountOpen ? "active" : ""}" data-b-count-custom="1">Custom</button>
            </div>
            ${b.customCountOpen ? renderRulerSlider({
              kind: "count",
              value: b.count,
              min: COUNT_MIN,
              max: COUNT_MAX,
              tickStep: 1,
              majorStep: 5,
              unit: b.count === 1 ? "question" : "questions",
            }) : ""}
          </div>

          <div class="config-group">
            <span class="config-label">Timer</span>
            <div class="segmented">
              ${[0, 15, 30].map(m => `<button type="button" class="seg-btn ${!b.customTimerOpen && b.timerMin === m ? "active" : ""}" data-b-timer="${m}">${m === 0 ? "Off" : `${m} min`}</button>`).join("")}
              <button type="button" class="seg-btn ${b.customTimerOpen ? "active" : ""}" data-b-timer-custom="1">Custom</button>
            </div>
            ${b.customTimerOpen ? renderRulerSlider({
              kind: "timer",
              value: b.timerMin || 20,
              min: TIMER_MIN,
              max: TIMER_MAX,
              tickStep: 5,
              majorStep: 30,
              unit: "min",
            }) : ""}
          </div>

          <div class="config-group">
            <span class="config-label">Extra attempts per question</span>
            <div class="segmented">
              <button type="button" class="seg-btn ${!b.customAttemptsOpen && b.maxAttempts === 0 ? "active" : ""}" data-b-attempts="0">Off</button>
              ${[1, 3, 5].map(n => `<button type="button" class="seg-btn ${!b.customAttemptsOpen && b.maxAttempts === n ? "active" : ""}" data-b-attempts="${n}">${n}</button>`).join("")}
              <button type="button" class="seg-btn ${b.customAttemptsOpen ? "active" : ""}" data-b-attempts-custom="1">Custom</button>
            </div>
            ${b.customAttemptsOpen ? renderRulerSlider({
              kind: "attempts",
              value: b.maxAttempts || 3,
              min: ATTEMPTS_MIN,
              max: ATTEMPTS_MAX,
              tickStep: 1,
              majorStep: 5,
              unit: (b.maxAttempts || 3) === 1 ? "extra attempt" : "extra attempts",
            }) : ""}
            <span class="config-hint" id="b-attempts-hint">${b.maxAttempts === 0
              ? "Off — 1 try per question (students submit all answers at the end)"
              : `Done until right — 1 initial check + ${b.maxAttempts} extra attempt${b.maxAttempts === 1 ? "" : "s"} (${b.maxAttempts + 1} total tries). Students see remaining attempts on wrong answers and only see the solution once solved or out of retries.`}</span>
          </div>

          <div class="config-group">
            <span class="config-label">End-of-test results</span>
            <div class="segmented" role="group" aria-label="Show score and answers at the end">
              <button type="button" class="seg-btn ${!b.showResultsAtEnd ? "active" : ""}" data-b-show-results="off">Hide (Instructor only)</button>
              <button type="button" class="seg-btn ${b.showResultsAtEnd ? "active" : ""}" data-b-show-results="on">Show score &amp; answers</button>
            </div>
            <span class="config-hint">${b.showResultsAtEnd
              ? "After submitting, students see questions answered, questions right, score percentage, and full question-by-question answers"
              : "Students only see that their answers were submitted — scores and exact answers stay private in your Admin panel"}</span>
          </div>
        </div>
      </section>

      ${topicSectionHtml}
      ${curatedHtml}

      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding-top:4px;">
        <span class="config-hint">Total test order: ${topicStartCount} topic question${topicStartCount === 1 ? "" : "s"}${b.curatedQuestions.length ? ` → then ${b.curatedQuestions.length} curated question${b.curatedQuestions.length === 1 ? "" : "s"}` : ""} (${totalPlanned} total)</span>
        <div style="display:flex;gap:10px;flex-wrap:wrap;">
          <button type="button" class="btn" data-nav="tests">Cancel</button>
          <button type="button" class="btn btn-lg" data-action="b-preview">Preview test</button>
          <button type="button" class="btn btn-primary btn-lg" data-action="b-publish" ${state.creating ? "disabled" : ""}>
            ${state.creating ? "Publishing test..." : "Create & get shareable link"}
          </button>
        </div>
      </div>
    `;
  }

  function renderTestDetailView() {
    const t = state.activeTest;
    if (!t) return "";
    const shareUrl = S.buildShareUrl(t.slug);
    const evals = state.submissions.map(sub => ({ sub, ev: evaluateSubmission(t, state.activeKeyQuestions, sub) }));
    // Number repeat submissions by the same student name chronologically (#1 = earliest)
    const nameTotals = {};
    const attemptNumBySubId = {};
    const chrono = [...state.submissions].sort((a, b) => new Date(a.submitted_at) - new Date(b.submitted_at));
    for (const s of chrono) {
      const key = String(s.student_name || "").trim().toLowerCase();
      nameTotals[key] = (nameTotals[key] || 0) + 1;
      attemptNumBySubId[s.id] = nameTotals[key];
    }
    const totalSubs = evals.length;
    const avgPct = totalSubs ? Math.round(evals.reduce((a, x) => a + x.ev.pct, 0) / totalSubs) : 0;
    const bestPct = totalSubs ? Math.max(...evals.map(x => x.ev.pct)) : 0;
    const qCount = t.mode === "fixed"
      ? (state.activeKeyQuestions || t.questions_public || []).length
      : (((t.settings && t.settings.count) || 0) + (state.activeKeyQuestions || t.questions_public || []).length);

    // Per-question accuracy breakdown for fixed tests
    let qAccHtml = "";
    if (t.mode === "fixed" && state.activeKeyQuestions && state.activeKeyQuestions.length && totalSubs > 0) {
      qAccHtml = `
        <section class="card">
          <div class="card-header" style="margin-bottom:12px;">
            <div>
              <h2 class="card-title">Per-question accuracy</h2>
              <p class="card-caption">How many participants solved each question accurately</p>
            </div>
          </div>
          <div class="q-acc-grid">
            ${state.activeKeyQuestions.map((q, qi) => {
              const right = evals.filter(x => x.ev.grades[qi] && x.ev.grades[qi].correct).length;
              const pct = Math.round((right / totalSubs) * 100);
              return `
                <div class="q-acc-card">
                  <div style="display:flex;justify-content:space-between;align-items:center;">
                    <span style="font-weight:600;font-size:13px;">Q${qi + 1}</span>
                    <span style="font-family:var(--font-mono);font-size:12px;color:var(--text-secondary);">${right}/${totalSubs} (${pct}%)</span>
                  </div>
                  <div style="font-size:12px;color:var(--text-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${S.formatMathHtml(q.title)}</div>
                  <div class="q-acc-bar"><div class="q-acc-fill" style="width:${pct}%;"></div></div>
                </div>
              `;
            }).join("")}
          </div>
        </section>
      `;
    }

    const subTableHtml = state.detailLoading
      ? `<div class="alert-box">Loading submissions...</div>`
      : (evals.length ? `
          <table class="data-table">
            <thead>
              <tr>
                <th>Participant</th>
                <th style="text-align:right;">Score</th>
                <th style="text-align:right;">Accuracy</th>
                <th style="text-align:right;">Time</th>
                <th>Submitted</th>
                <th style="text-align:right;"></th>
              </tr>
            </thead>
            <tbody>
              ${evals.map(({ sub, ev }) => {
                const nameKey = String(sub.student_name || "").trim().toLowerCase();
                const repeatBadge = nameTotals[nameKey] > 1
                  ? ` <span class="status-pill neutral" style="margin-left:6px;font-size:11px;height:20px;padding:0 6px;">Attempt #${attemptNumBySubId[sub.id]}</span>`
                  : "";
                return `
                <tr class="admin-test-row" data-open-sub="${S.escapeHtml(sub.id)}" tabindex="0">
                  <td style="font-weight:500;color:var(--text-primary);">${S.escapeHtml(sub.student_name)}${repeatBadge}</td>
                  <td class="num">${ev.score} / ${ev.total}</td>
                  <td class="num">
                    <span class="status-pill ${ev.pct >= 80 ? "pos" : (ev.pct < 50 ? "neg" : "neutral")}">${ev.pct}%</span>
                  </td>
                  <td class="num">${S.formatDuration(sub.duration_sec)}</td>
                  <td style="font-size:12.5px;color:var(--text-muted);">${S.escapeHtml(new Date(sub.submitted_at).toLocaleString())}</td>
                  <td class="num" style="white-space:nowrap;">
                    <button type="button" class="btn" style="height:28px;padding:0 10px;font-size:12px;" data-open-sub="${S.escapeHtml(sub.id)}">Inspect →</button>
                    <button type="button" class="btn" style="height:28px;padding:0 8px;font-size:12px;color:var(--neg);margin-left:4px;" data-del-sub="${S.escapeHtml(sub.id)}" title="Remove submission">×</button>
                  </td>
                </tr>
              `;
              }).join("")}
            </tbody>
          </table>
        ` : `<div class="alert-box">No submissions yet. Copy and send the link above — as soon as someone finishes, their name and answers appear here.</div>`);

    return `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
        <button type="button" class="btn" data-nav="tests">← All created tests</button>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" class="btn" data-action="preview-saved">Preview test</button>
          <button type="button" class="btn" data-action="toggle-show-results">${t.settings && t.settings.showResultsAtEnd ? "End results: Shown" : "End results: Hidden"}</button>
          <button type="button" class="btn" data-action="refresh-detail">Refresh</button>
          <button type="button" class="btn" data-action="toggle-active">${t.is_active ? "Close test" : "Reopen test"}</button>
          ${evals.length ? `<button type="button" class="btn" data-action="export-csv">Export CSV</button>` : ""}
          <button type="button" class="btn" style="color:var(--neg);" data-action="delete-test">Delete test</button>
        </div>
      </div>

      <section class="card" style="display:flex;flex-direction:column;gap:14px;">
        <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap;">
          <div>
            <h2 class="card-title" style="font-size:18px;">${S.escapeHtml(t.title)}</h2>
            ${t.description ? `<p class="card-caption" style="margin-top:4px;">${S.escapeHtml(t.description)}</p>` : ""}
          </div>
          <span class="status-pill ${t.is_active ? "pos" : "neutral"}"><span class="dot"></span>${t.is_active ? "Accepting submissions" : "Closed"}</span>
        </div>

        <div class="share-bar">
          <span class="stat-label">Student link:</span>
          <a class="share-url" href="${S.escapeHtml(shareUrl)}" target="_blank" rel="noopener">${S.escapeHtml(shareUrl)}</a>
          <button type="button" class="btn btn-primary" data-copy-slug="${S.escapeHtml(t.slug)}">${state.copiedSlug === t.slug ? "Copied" : "Copy link"}</button>
        </div>
      </section>

      <div class="stat-row">
        <div class="stat-card">
          <span class="stat-label">Participants</span>
          <span class="stat-value accent">${totalSubs}</span>
          <span class="stat-note">Completed attempts</span>
        </div>
        <div class="stat-card">
          <span class="stat-label">Average score</span>
          <span class="stat-value">${totalSubs ? `${avgPct}%` : "—"}</span>
          <span class="stat-note">Exact rational grading</span>
        </div>
        <div class="stat-card">
          <span class="stat-label">Highest score</span>
          <span class="stat-value pos">${totalSubs ? `${bestPct}%` : "—"}</span>
          <span class="stat-note">Top participant</span>
        </div>
        <div class="stat-card">
          <span class="stat-label">Questions</span>
          <span class="stat-value">${qCount}</span>
          <span class="stat-note">${t.mode === "fixed" ? "Fixed curated set" : "Topic random"} · ${S.escapeHtml((t.settings && t.settings.difficulty) || "normal")}${t.settings && Number(t.settings.maxAttempts) > 0 ? ` · +${t.settings.maxAttempts} extra/Q` : ""}${t.settings && t.settings.showResultsAtEnd ? " · Results shown" : " · Results hidden"}</span>
        </div>
      </div>

      ${qAccHtml}

      <section class="card">
        <div class="card-header" style="margin-bottom:10px;">
          <div>
            <h2 class="card-title">Participants (${totalSubs})</h2>
            <p class="card-caption">Click any person to inspect every question they answered and see right vs. wrong</p>
          </div>
        </div>
        ${subTableHtml}
      </section>
    `;
  }

  function renderSubmissionDetailView() {
    const t = state.activeTest;
    const sub = state.activeSubmission;
    if (!t || !sub) return "";
    const ev = evaluateSubmission(t, state.activeKeyQuestions, sub);

    return `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
        <button type="button" class="btn" data-action="back-to-detail">← Back to ${S.escapeHtml(t.title)}</button>
        <button type="button" class="btn" style="color:var(--neg);" data-del-sub="${S.escapeHtml(sub.id)}">Remove submission</button>
      </div>

      <div class="stat-row">
        <div class="stat-card">
          <span class="stat-label">Participant</span>
          <span class="stat-value" style="font-size:18px;">${S.escapeHtml(sub.student_name)}</span>
          <span class="stat-note">${S.escapeHtml(new Date(sub.submitted_at).toLocaleString())}</span>
        </div>
        <div class="stat-card">
          <span class="stat-label">Score</span>
          <span class="stat-value ${ev.pct >= 80 ? "pos" : (ev.pct < 50 ? "neg" : "accent")}">${ev.score} / ${ev.total}</span>
          <span class="stat-note">${ev.pct}% exact accuracy</span>
        </div>
        <div class="stat-card">
          <span class="stat-label">Duration</span>
          <span class="stat-value">${S.formatDuration(sub.duration_sec)}</span>
          <span class="stat-note">${ev.total ? `~${Math.round((sub.duration_sec || 0) / ev.total)}s / question` : ""}</span>
        </div>
      </div>

      <div style="display:flex;flex-direction:column;gap:12px;">
        <h2 class="card-title">Question-by-question answers</h2>
        ${ev.questions.map((q, i) => {
          const g = ev.grades[i];
          const ok = g && g.correct;
          const maxAtt = Number((t.settings && t.settings.maxAttempts) || 0);
          const usedAtt = sub.grades_snapshot && Array.isArray(sub.grades_snapshot.attemptsUsed) ? Number(sub.grades_snapshot.attemptsUsed[i] || 0) : 0;
          return `
            <div class="review-item ${ok ? "is-correct" : "is-wrong"}">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
                <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                  <span class="status-pill ${ok ? "pos" : "neg"}"><span class="dot"></span>Q${i + 1} · ${ok ? "Correct" : "Incorrect"}</span>
                  <span class="status-pill neutral">${S.escapeHtml(q.section)} · ${S.formatMathHtml(q.title)}</span>
                  ${maxAtt > 0 && usedAtt > 0 ? `<span class="status-pill neutral">${usedAtt}/${maxAtt + 1} ${usedAtt === 1 ? "try" : "tries"}</span>` : ""}
                </div>
                ${g && !ok ? `<span class="config-hint">${g.rightCount} of ${g.totalCount} cells right${g.note ? ` · ${S.formatMathHtml(g.note)}` : ""}</span>` : ""}
              </div>
              <p class="exam-q-prompt" style="font-size:14px;">${S.formatMathHtml(q.prompt)}</p>
              ${S.renderGiven(q.given)}
              <div class="review-compare">
                <div class="review-pane review-pane-user">
                  <div class="review-pane-head">
                    <span class="review-pane-title">${S.escapeHtml(sub.student_name)}'s answer</span>
                    <span class="review-pane-tag ${ok ? "is-pos" : "is-neg"}">${ok ? "Verified" : "Needs fix"}</span>
                  </div>
                  <div class="eq-flow">${S.renderUserSolution(q, ev.answers[i], g)}</div>
                </div>
                <div class="review-pane review-pane-exact">
                  <div class="review-pane-head">
                    <span class="review-pane-title">Exact solution</span>
                    <span class="review-pane-tag">Reference</span>
                  </div>
                  <div class="eq-flow">${S.renderExpectedSolution(q)}</div>
                </div>
              </div>
              ${q.explanation ? `<div class="info-banner"><strong>Derivation:</strong> ${S.formatMathHtml(q.explanation)}</div>` : ""}
            </div>
          `;
        }).join("")}
      </div>
    `;
  }

  function renderAdminShell() {
    const email = (state.session && state.session.user && state.session.user.email) || "Admin";
    const titles = {
      tests: ["Created tests", "Manage shareable linear algebra tests and inspect results"],
      create: ["Create new test", "Pick individual questions or topics and choose a custom URL slug"],
      detail: [state.activeTest ? state.activeTest.title : "Test results", "Live submissions & exact BigInt rational grading"],
      submission: [state.activeSubmission ? state.activeSubmission.student_name : "Submission", "Question-by-question answer review"],
    };
    const [pageTitle, pageSub] = titles[state.view] || titles.tests;

    let content = "";
    if (state.view === "tests") content = renderTestsListView();
    else if (state.view === "create") content = renderCreateTestView();
    else if (state.view === "detail") content = renderTestDetailView();
    else content = renderSubmissionDetailView();

    return `
      <div class="app-shell">
        <aside class="sidebar" id="admin-sidebar">
          <button type="button" class="brand" data-nav="tests">
            <div class="brand-mark">[A]</div>
            <div class="brand-text">
              <div class="brand-name">MatrixLab Admin</div>
              <div class="brand-sub">Private test console</div>
            </div>
          </button>

          <div class="nav-section-label">Menu</div>
          <nav class="nav-list">
            <button type="button" class="nav-item ${state.view === "tests" || state.view === "detail" || state.view === "submission" ? "active" : ""}" data-nav="tests">
              <svg viewBox="0 0 24 24"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>
              <span>Created tests</span>
              <span class="nav-section-meta">${state.tests.length}</span>
            </button>
            <button type="button" class="nav-item ${state.view === "create" ? "active" : ""}" data-nav="create">
              <svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>
              <span>Create new test</span>
              <span class="nav-section-meta">New</span>
            </button>
          </nav>

          ${state.tests.length ? `
            <div class="nav-section-label">Your tests</div>
            <div class="saved-section">
              <div class="saved-list">
                ${state.tests.slice(0, 12).map(t => `
                  <div class="saved-row">
                    <button type="button" class="saved-load-btn" data-open-test="${S.escapeHtml(t.id)}">
                      <span class="saved-name">${S.escapeHtml(t.title)}</span>
                      <span class="saved-meta">/${S.escapeHtml(t.slug)} · ${state.subCounts[t.id] || 0} done</span>
                    </button>
                  </div>
                `).join("")}
              </div>
            </div>
          ` : ""}

          <div class="sidebar-footer">
            <div class="admin-user-pill" title="${S.escapeHtml(email)}">${S.escapeHtml(email)}</div>
            <button type="button" class="btn" style="width:100%;justify-content:center;" data-action="sign-out">Sign out</button>
            <a href="../" class="sidebar-back-link">
              <svg viewBox="0 0 24 24"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
              <span>MatrixLab workbench</span>
            </a>
          </div>
        </aside>

        <div class="main-area">
          <header class="topbar">
            <div class="topbar-left">
              <button type="button" class="btn btn-icon mobile-menu-btn" data-action="toggle-mobile-nav" aria-label="Toggle navigation">
                <svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16"/></svg>
              </button>
              <h1 class="page-title">${S.escapeHtml(pageTitle)}</h1>
              <span class="page-subtitle">${S.escapeHtml(pageSub)}</span>
            </div>
            <div class="topbar-actions">
              <button type="button" class="btn btn-icon theme-toggle-btn" data-action="toggle-theme" title="Toggle theme" aria-label="Toggle theme">
                <svg class="icon-moon" viewBox="0 0 24 24"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
                <svg class="icon-sun" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>
              </button>
            </div>
          </header>

          <main class="content-wrap">
            ${state.error ? `<div class="alert-box err">${S.escapeHtml(state.error)}</div>` : ""}
            ${state.notice ? `<div class="alert-box ok" id="admin-notice">${S.escapeHtml(state.notice)}</div>` : ""}
            ${content}
          </main>
        </div>
      </div>
    `;
  }

  function questionHasKey(q) {
    return q && (q.expected !== undefined || (Array.isArray(q.expectedMatrices) && q.expectedMatrices.length > 0));
  }

  function renderPreviewBodyHtml() {
    const p = state.preview;
    const total = p.questions.length;
    const idx = Math.max(0, Math.min(p.current, total - 1));

    if (p.mode === "sheet") {
      return `
        <div class="preview-stage">
          <div style="display:flex;align-items:flex-end;justify-content:space-between;gap:16px;flex-wrap:wrap;">
            <div>
              <h1 class="exam-heading">${S.escapeHtml(p.title)}</h1>
              <p class="exam-lead">${total} question${total === 1 ? "" : "s"} · ${S.escapeHtml(p.difficulty)} · ${p.timerMin > 0 ? `${p.timerMin} min timer` : "Untimed"}${p.deliveryMode === "topic" ? " · Sample topic preview (topic Qs randomize per student, curated Qs stay fixed at the end)" : ""}</p>
            </div>
            <div class="segmented" role="group" aria-label="Show answer keys">
              <button type="button" class="seg-btn ${!p.showKeys ? "active" : ""}" data-prev-keys="off">Hide keys</button>
              <button type="button" class="seg-btn ${p.showKeys ? "active" : ""}" data-prev-keys="on">Show answer keys</button>
            </div>
          </div>

          <div style="display:flex;flex-direction:column;gap:16px;">
            ${p.questions.map((q, i) => {
              const hasKey = questionHasKey(q);
              return `
                <section class="exam-q-card">
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                    <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                      <span class="status-pill ${q._origin === "curated" ? "pos" : "neutral"}">Q${i + 1} · ${q._origin === "curated" ? "Curated" : "Topic"}</span>
                      <span class="status-pill neutral">${S.escapeHtml(q.section)} · ${S.formatMathHtml(q.title)}</span>
                      <span class="status-pill neutral" style="text-transform:capitalize;">${S.escapeHtml(q.difficulty)}</span>
                    </div>
                    <button type="button" class="btn" style="height:28px;padding:0 10px;font-size:12px;" data-prev-open-student="${i}">Open in student view →</button>
                  </div>
                  <h2 class="exam-q-prompt">${i + 1}. ${S.formatMathHtml(q.prompt)}</h2>
                  ${S.renderGiven(q.given)}
                  ${p.showKeys && hasKey ? `
                    <div style="display:flex;flex-direction:column;gap:10px;padding-top:12px;border-top:1px solid var(--hairline);">
                      <div class="eq-flow"><span class="stat-label">Exact answer:</span>${S.renderExpectedSolution(q)}</div>
                      ${q.explanation ? `<div class="info-banner"><strong>Derivation:</strong> ${S.formatMathHtml(q.explanation)}</div>` : ""}
                    </div>
                  ` : `
                    <div class="exam-answer-box">
                      <span class="stat-label">Student input box</span>
                      ${S.renderAnswerInputs(q, p.answers[i], true, null)}
                    </div>
                  `}
                </section>
              `;
            }).join("")}
          </div>
        </div>
      `;
    }

    // Student view: Name Gate screen
    if (p.step === "name") {
      return `
        <div class="preview-name-wrap">
          <div class="auth-card" style="max-width:480px;">
            <span class="status-pill neutral" style="align-self:flex-start;">Student entry screen</span>
            <div>
              <h1 class="auth-title">${S.escapeHtml(p.title)}</h1>
              ${p.description ? `<p class="auth-sub">${S.escapeHtml(p.description)}</p>` : ""}
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <span class="status-pill neutral">${total} question${total === 1 ? "" : "s"}</span>
              <span class="status-pill neutral" style="text-transform:capitalize;">${S.escapeHtml(p.difficulty)}</span>
              <span class="status-pill neutral">${p.timerMin > 0 ? `${p.timerMin} min limit` : "Untimed"}</span>
              ${p.maxAttempts > 0 ? `<span class="status-pill neutral">+${p.maxAttempts} extra ${p.maxAttempts === 1 ? "attempt" : "attempts"} / question</span>` : ""}
              ${p.showResultsAtEnd ? `<span class="status-pill neutral">Score &amp; answers shown after submit</span>` : ""}
            </div>
            <div class="field-group">
              <label class="field-label">Enter your name</label>
              <input type="text" class="text-input" value="Sample Student" readonly>
            </div>
            <button type="button" class="btn btn-primary" style="height:40px;justify-content:center;" data-prev-start="1">Start test →</button>
            <span class="config-hint">This is the exact entry screen students see before beginning Question 1.</span>
          </div>
        </div>
      `;
    }

    // Student view: Question screen
    const q = p.questions[idx];
    const topicObj = E.EXAM_TOPICS.find(t => t.id === q.topic) || { name: q.topic };
    const answeredCount = p.answers.filter(S.hasAnyInput).length;
    const pct = Math.round(((idx + 1) / Math.max(1, total)) * 100);
    const hasKey = questionHasKey(q);
    const grade = p.checked[idx] || null;
    const extraAtt = Number(p.maxAttempts) || 0;
    const totalTries = extraAtt > 0 ? extraAtt + 1 : 1;
    const usedAtt = Number((p.attemptsUsed && p.attemptsUsed[idx]) || 0);
    const leftAtt = extraAtt > 0 ? Math.max(0, totalTries - usedAtt) : 0;
    const isLocked = Boolean(p.locked && p.locked[idx]);
    const isExhaustedWrong = extraAtt > 0 && isLocked && grade && !grade.correct;

    const pills = p.questions.map((item, i) => {
      const cls = ["q-pill"];
      if (i === idx) cls.push("current");
      else if (p.locked && p.locked[i] && p.checked[i]) cls.push(p.checked[i].correct ? "correct" : "wrong");
      else if (!extraAtt && p.checked[i]) cls.push(p.checked[i].correct ? "correct" : "wrong");
      else if (S.hasAnyInput(p.answers[i])) cls.push("answered");
      return `<button type="button" class="${cls.join(" ")}" data-prev-jump="${i}" title="Q${i + 1} (${item._origin === "curated" ? "Curated" : "Topic"})">${i + 1}</button>`;
    }).join("");

    let previewFeedbackHtml = "";
    if (grade) {
      if (extraAtt > 0 && !isLocked && !grade.correct) {
        previewFeedbackHtml = `
          <div style="display:flex;flex-direction:column;gap:8px;padding-top:12px;border-top:1px solid var(--hairline);">
            <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
              <span class="status-pill neg"><span class="dot"></span>Incorrect · ${leftAtt} attempt${leftAtt === 1 ? "" : "s"} left</span>
              <span class="config-hint">${q.answerType === "b_equation" ? "Check your elimination [A | b] → [U | c] or plug Col 1 of A into your equation and try again" : (q.answerType === "choice" ? "Re-check your reasoning and try again" : `${grade.rightCount} of ${grade.totalCount} cells match — fix highlighted cells and try again`)}</span>
            </div>
            ${grade.note ? `<div class="info-banner">${S.formatMathHtml(grade.note)}</div>` : ""}
          </div>
        `;
      } else if (isExhaustedWrong) {
        previewFeedbackHtml = `
          <div style="display:flex;flex-direction:column;gap:10px;padding-top:12px;border-top:1px solid var(--hairline);">
            <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
              <span class="status-pill neg"><span class="dot"></span>Totally wrong · No attempts left</span>
              ${grade.note ? `<span class="config-hint">${S.formatMathHtml(grade.note)}</span>` : ""}
            </div>
            ${hasKey ? `<div class="eq-flow"><span class="stat-label">Exact answer:</span>${S.renderExpectedSolution(q)}</div>` : ""}
            ${q.explanation ? `<div class="info-banner"><strong>Derivation:</strong> ${S.formatMathHtml(q.explanation)}</div>` : ""}
          </div>
        `;
      } else if (grade.correct) {
        previewFeedbackHtml = `
          <div style="display:flex;flex-direction:column;gap:8px;padding-top:12px;border-top:1px solid var(--hairline);">
            <span class="status-pill pos" style="align-self:flex-start;"><span class="dot"></span>Exact match${extraAtt > 0 && usedAtt > 1 ? ` · Solved on try ${usedAtt} of ${totalTries}` : ""}</span>
            ${q.explanation ? `<div class="info-banner"><strong>Derivation:</strong> ${S.formatMathHtml(q.explanation)}</div>` : ""}
          </div>
        `;
      } else {
        previewFeedbackHtml = `
          <div class="alert-box err">
            ${grade.note ? S.formatMathHtml(grade.note) : `Not quite — ${grade.rightCount} of ${grade.totalCount} cells match the exact rational answer.`}
          </div>
        `;
      }
    }

    return `
      <div class="preview-stage student">
        <div style="display:flex;flex-direction:column;gap:12px;">
          <div class="exam-progress-track"><div class="exam-progress-fill" style="width:${pct}%;"></div></div>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
            <div class="q-nav-strip">
              <button type="button" class="preview-q-pill-name" data-prev-step="name" title="Preview the student Name Gate screen">Name screen</button>
              ${pills}
            </div>
            <span class="stat-label" style="font-family:var(--font-mono);">Question ${idx + 1} / ${total}${answeredCount ? ` · ${answeredCount} answered` : ""}</span>
          </div>
        </div>

        <section class="exam-q-card">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <span class="status-pill ${q._origin === "curated" ? "pos" : "neutral"}">Q${idx + 1} · ${q._origin === "curated" ? "Curated" : "Topic"}</span>
              <span class="status-pill neutral">${S.escapeHtml(q.section)} · ${S.escapeHtml(topicObj.name)}</span>
              <span class="status-pill neutral" style="text-transform:capitalize;">${S.escapeHtml(q.difficulty)}</span>
              ${extraAtt > 0 ? `<span class="status-pill ${isLocked ? (grade && grade.correct ? "pos" : "neg") : (leftAtt <= 1 && usedAtt > 0 ? "neg" : "neutral")}">${isLocked ? (grade && grade.correct ? `Solved (${usedAtt}/${totalTries})` : "0 attempts left") : (usedAtt === 0 ? `+${extraAtt} extra ${extraAtt === 1 ? "attempt" : "attempts"}` : `${leftAtt} ${leftAtt === 1 ? "attempt" : "attempts"} left`)}</span>` : ""}
            </div>
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
              ${hasKey && !isLocked ? `<button type="button" class="btn" style="height:28px;padding:0 10px;font-size:12px;" data-prev-check="1">${extraAtt > 0 && usedAtt > 0 ? `Try again (${leftAtt} left)` : "Check answer"}</button>` : ""}
              ${hasKey ? `<button type="button" class="btn" style="height:28px;padding:0 10px;font-size:12px;" data-prev-keys="${p.showKeys ? "off" : "on"}">${p.showKeys ? "Hide answer key" : "Peek answer key"}</button>` : ""}
            </div>
          </div>

          <h2 class="exam-q-prompt">${idx + 1}. ${S.formatMathHtml(q.prompt)}</h2>
          ${S.renderGiven(q.given)}

          <div class="exam-answer-box">
            <span class="stat-label">${S.answerPromptLabel(q)}</span>
            ${S.renderAnswerInputs(q, p.answers[idx], isLocked, grade)}
          </div>

          ${previewFeedbackHtml}

          ${p.showKeys && hasKey && !isExhaustedWrong ? `
            <div class="info-banner" style="display:flex;flex-direction:column;gap:8px;">
              <div class="eq-flow"><span class="stat-label">Private key:</span>${S.renderExpectedSolution(q)}</div>
              ${q.explanation ? `<div><strong>Derivation:</strong> ${S.formatMathHtml(q.explanation)}</div>` : ""}
            </div>
          ` : ""}

          <div class="exam-actions-bar">
            <button type="button" class="btn" data-prev-delta="-1" ${idx === 0 ? "disabled" : ""}>Previous</button>
            ${idx < total - 1
              ? `<button type="button" class="btn btn-primary" data-prev-delta="1">Next question</button>`
              : `<button type="button" class="btn btn-primary" data-action="close-preview">Done previewing</button>`}
          </div>
        </section>
      </div>
    `;
  }

  function ensureHosts() {
    const root = document.getElementById("admin-root");
    if (!root) return { appHost: null, previewHost: null };
    let appHost = document.getElementById("admin-app-host");
    let previewHost = document.getElementById("admin-preview-host");
    if (!appHost || !previewHost) {
      root.innerHTML = `<div id="admin-app-host"></div><div id="admin-preview-host"></div>`;
      appHost = document.getElementById("admin-app-host");
      previewHost = document.getElementById("admin-preview-host");
    }
    return { appHost, previewHost };
  }

  function mountPreviewOverlay() {
    const p = state.preview;
    if (!p.open) return;
    const { previewHost } = ensureHosts();
    if (!previewHost) return;
    const total = p.questions.length;
    document.body.classList.add("exam-open");
    previewHost.innerHTML = `
      <div class="preview-overlay entering" id="admin-preview-overlay" role="dialog" aria-modal="true" aria-label="Test preview">
        <header class="preview-topbar">
          <div class="preview-brand">
            <div class="brand-mark">[A]</div>
            <span class="preview-title" title="Preview · ${S.escapeHtml(p.title)}">Preview · ${S.escapeHtml(p.title)}</span>
          </div>
          <div class="preview-mode-switch">
            <div class="segmented" role="group" aria-label="Preview view mode">
              <button type="button" class="seg-btn ${p.mode === "student" ? "active" : ""}" data-prev-mode="student">Student view</button>
              <button type="button" class="seg-btn ${p.mode === "sheet" ? "active" : ""}" data-prev-mode="sheet">All ${total} questions</button>
            </div>
          </div>
          <div class="preview-actions">
            ${p.source === "builder" ? `<button type="button" class="btn btn-primary" data-action="b-publish" ${state.creating ? "disabled" : ""}>${state.creating ? "Publishing..." : "Publish & get link"}</button>` : ""}
            <button type="button" class="btn" data-action="close-preview">${p.source === "builder" ? "Back to editor" : "Close preview"}</button>
          </div>
        </header>
        <div class="preview-scroll" id="preview-scroll">
          ${renderPreviewBodyHtml()}
        </div>
      </div>
    `;
    const overlay = document.getElementById("admin-preview-overlay");
    if (overlay) {
      overlay.addEventListener("animationend", () => overlay.classList.remove("entering"), { once: true });
    }
  }

  function updatePreviewView(opts = {}) {
    const p = state.preview;
    if (!p.open) return;
    const overlay = document.getElementById("admin-preview-overlay");
    const scrollEl = document.getElementById("preview-scroll");
    if (!overlay || !scrollEl) {
      mountPreviewOverlay();
      return;
    }
    const prevTop = scrollEl.scrollTop;
    overlay.querySelectorAll("[data-prev-mode]").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.prevMode === p.mode);
    });
    const pubBtn = overlay.querySelector('[data-action="b-publish"]');
    if (pubBtn) {
      pubBtn.disabled = !!state.creating;
      pubBtn.textContent = state.creating ? "Publishing..." : "Publish & get link";
    }
    scrollEl.innerHTML = renderPreviewBodyHtml();
    scrollEl.scrollTop = opts.preserveScroll ? prevTop : 0;
  }

  function render(animate = false) {
    const { appHost, previewHost } = ensureHosts();
    if (!appHost) return;
    if (state.loading) {
      appHost.innerHTML = `<div class="auth-shell"><main class="auth-main"><div class="auth-card"><div class="auth-sub">Checking session...</div></div></main></div>`;
      return;
    }
    appHost.innerHTML = state.session ? renderAdminShell() : renderLoginView();
    if (!state.preview.open && previewHost && previewHost.innerHTML) {
      previewHost.innerHTML = "";
      document.body.classList.remove("exam-open");
    }
    if (animate && !state.preview.open) {
      const main = appHost.querySelector(".content-wrap, .auth-card");
      if (main) main.classList.add("panel-enter");
    }
  }

  // --------------------------------------------------------------------------
  // Events
  // --------------------------------------------------------------------------
  function attachEvents() {
    const root = document.getElementById("admin-root");

    root.addEventListener("submit", async e => {
      if (e.target.id === "admin-login-form") {
        e.preventDefault();
        const email = document.getElementById("login-email").value.trim();
        const pw = document.getElementById("login-password").value;
        state.loginEmail = email;
        state.loginBusy = true;
        state.loginError = "";
        render();
        try {
          state.session = await S.authSignIn(email, pw);
          state.view = "tests";
          await loadTests();
        } catch (err) {
          state.loginError = err.message || "Sign in failed.";
        } finally {
          state.loginBusy = false;
          render();
        }
      } else if (e.target.id === "supabase-cfg-form") {
        e.preventDefault();
        const url = document.getElementById("cfg-url").value.trim();
        const key = document.getElementById("cfg-key").value.trim();
        S.saveLocalSupabaseConfig(url, key);
        state.showSetupBox = false;
        state.loginError = "";
        render();
      }
    });

    root.addEventListener("input", e => {
      const el = e.target;
      const b = state.builder;
      if (el.id === "b-title") {
        b.title = el.value;
        if (!b.slugTouched) {
          b.slug = S.slugify(b.title);
          const slugEl = document.getElementById("b-slug");
          if (slugEl) slugEl.value = b.slug;
        }
        const prev = document.getElementById("b-link-preview");
        if (prev) prev.textContent = S.buildShareUrl(S.slugify(b.slug || b.title || "my-test") || "my-test");
      } else if (el.id === "b-slug") {
        b.slugTouched = true;
        b.slug = el.value.toLowerCase().replace(/[^a-z0-9-]/g, "");
        if (el.value !== b.slug) el.value = b.slug;
        const prev = document.getElementById("b-link-preview");
        if (prev) prev.textContent = S.buildShareUrl(b.slug || "my-test");
      } else if (el.id === "b-desc") {
        b.description = el.value;
      } else if (el.dataset.bNum === "count" || el.dataset.bNum === "timer" || el.dataset.bNum === "attempts") {
        const digits = el.value.replace(/\D/g, "");
        if (el.value !== digits) el.value = digits;
        if (digits !== "") updateBuilderRulerDOM(root, el.dataset.bNum, digits, true);
      } else if (state.preview.open && el.dataset.testCell) {
        const [r, c] = el.dataset.testCell.split(":").map(Number);
        const cur = state.preview.answers[state.preview.current];
        if (cur && cur[r]) cur[r][c] = el.value;
        delete state.preview.checked[state.preview.current];
        el.classList.remove("correct", "wrong");
        S.syncDesmosBeqDOM(el, true);
      } else if (state.preview.open && el.dataset.testMcell) {
        const [k, r, c] = el.dataset.testMcell.split(":").map(Number);
        const cur = state.preview.answers[state.preview.current];
        if (cur && cur[k] && cur[k][r]) cur[k][r][c] = el.value;
        delete state.preview.checked[state.preview.current];
        el.classList.remove("correct", "wrong");
      }
    });

    // Precision ruler pointer scrubbing & tick snapping (exact match to /matrix Exam Mode)
    let activeRuler = null;
    function scrubRuler(track, clientX) {
      const rect = track.getBoundingClientRect();
      if (!rect.width) return;
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      const min = Number(track.dataset.min);
      const max = Number(track.dataset.max);
      const val = Math.round(min + ratio * (max - min));
      updateBuilderRulerDOM(root, track.dataset.rulerTrack, val, true);
    }

    root.addEventListener("pointerdown", e => {
      const snap = e.target.closest("[data-ruler-snap]");
      if (snap) {
        const [kind, v] = snap.dataset.rulerSnap.split(":");
        updateBuilderRulerDOM(root, kind, Number(v), true);
        return;
      }
      const track = e.target.closest("[data-ruler-track]");
      if (!track) return;
      e.preventDefault();
      activeRuler = track;
      track.classList.add("dragging");
      if (track.setPointerCapture) track.setPointerCapture(e.pointerId);
      scrubRuler(track, e.clientX);
    });

    root.addEventListener("pointermove", e => {
      if (!activeRuler) return;
      scrubRuler(activeRuler, e.clientX);
    });

    const endRuler = () => {
      if (!activeRuler) return;
      activeRuler.classList.remove("dragging");
      activeRuler = null;
    };
    root.addEventListener("pointerup", endRuler);
    root.addEventListener("pointercancel", endRuler);

    root.addEventListener("keydown", e => {
      const el = e.target;
      if (el.dataset && el.dataset.rulerTrack) {
        const kind = el.dataset.rulerTrack;
        const step = e.shiftKey ? 5 : 1;
        const cur = kind === "count" ? state.builder.count : (kind === "timer" ? state.builder.timerMin : state.builder.maxAttempts);
        if (e.key === "ArrowRight" || e.key === "ArrowUp") {
          e.preventDefault();
          updateBuilderRulerDOM(root, kind, cur + step, true);
        } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
          e.preventDefault();
          updateBuilderRulerDOM(root, kind, cur - step, true);
        }
      }
    });

    root.addEventListener("change", e => {
      const el = e.target;
      const b = state.builder;
      if (el.dataset.bNum === "count" || el.dataset.bNum === "timer" || el.dataset.bNum === "attempts") {
        updateBuilderRulerDOM(root, el.dataset.bNum, el.value, true);
        el.value = String(el.dataset.bNum === "count" ? b.count : (el.dataset.bNum === "timer" ? b.timerMin : b.maxAttempts));
      }
    });

    root.addEventListener("click", async e => {
      const t = e.target.closest("button, [data-open-test], [data-open-sub]");
      if (state.builder.openTopicMenu && !e.target.closest(".topic-card-wrap")) {
        state.builder.openTopicMenu = null;
        syncBuilderTopicUI();
      }
      if (state.builder.openPickerMenu && !e.target.closest(".custom-select")) {
        state.builder.openPickerMenu = null;
        syncPickerDropdownUI();
      }
      if (!t) return;

      if (t.dataset.cselectToggle) {
        const id = t.dataset.cselectToggle;
        state.builder.openPickerMenu = state.builder.openPickerMenu === id ? null : id;
        syncPickerDropdownUI();
        return;
      }
      if (t.dataset.cselectOpt) {
        const sep = t.dataset.cselectOpt.indexOf(":");
        const id = t.dataset.cselectOpt.slice(0, sep);
        const val = t.dataset.cselectOpt.slice(sep + 1);
        const b = state.builder;
        if (id === "topic") {
          b.pickTopic = val;
          const tObj = E.EXAM_TOPICS.find(x => x.id === val) || E.EXAM_TOPICS[0];
          b.pickSubtype = tObj.subtypes[0].id;
        } else if (id === "sub") {
          b.pickSubtype = val;
        } else if (id === "diff") {
          b.pickDiff = val;
        }
        b.openPickerMenu = null;
        syncPickerDropdownUI();
        return;
      }

      if (t.dataset.rulerStep) {
        const [kind, deltaStr] = t.dataset.rulerStep.split(":");
        const cur = kind === "count" ? state.builder.count : (kind === "timer" ? state.builder.timerMin : state.builder.maxAttempts);
        updateBuilderRulerDOM(root, kind, cur + Number(deltaStr), true);
        return;
      }

      if (t.dataset.action === "toggle-theme") {
        S.toggleThemeSeamless();
        return;
      }
      if (t.dataset.action === "toggle-setup") {
        state.showSetupBox = !state.showSetupBox;
        render();
        return;
      }
      if (t.dataset.action === "toggle-mobile-nav") {
        const sb = document.getElementById("admin-sidebar");
        if (sb) sb.classList.toggle("open");
        return;
      }
      if (t.dataset.action === "sign-out") {
        await S.authSignOut();
        state.session = null;
        state.tests = [];
        state.activeTest = null;
        state.activeSubmission = null;
        render();
        return;
      }
      if (t.dataset.copySlug) {
        e.stopPropagation();
        copyLink(t.dataset.copySlug);
        return;
      }
      if (t.dataset.delSub) {
        e.stopPropagation();
        await deleteSubmission(t.dataset.delSub);
        return;
      }
      if (t.dataset.nav) {
        state.view = t.dataset.nav;
        state.error = "";
        const sb = document.getElementById("admin-sidebar");
        if (sb) sb.classList.remove("open");
        render(true);
        return;
      }
      if (t.dataset.openTest) {
        const sb = document.getElementById("admin-sidebar");
        if (sb) sb.classList.remove("open");
        await openTestDetail(t.dataset.openTest);
        return;
      }
      if (t.dataset.openSub) {
        const sub = state.submissions.find(s => s.id === t.dataset.openSub);
        if (sub) {
          state.activeSubmission = sub;
          state.view = "submission";
          render(true);
          window.scrollTo({ top: 0, behavior: "smooth" });
        }
        return;
      }

      const act = t.dataset.action;
      if (act === "close-preview") return closePreview();
      if (act === "b-preview") return openBuilderPreview();
      if (act === "preview-saved") return openSavedTestPreview();
      if (act === "refresh-tests") return loadTests();
      if (act === "refresh-detail" && state.activeTest) return openTestDetail(state.activeTest.id);
      if (act === "toggle-active" && state.activeTest) return toggleTestActive(state.activeTest);
      if (act === "toggle-show-results" && state.activeTest) return toggleTestShowResults(state.activeTest);
      if (act === "delete-test" && state.activeTest) return deleteTest(state.activeTest);
      if (act === "export-csv") return exportCsv();
      if (act === "back-to-detail") {
        state.activeSubmission = null;
        state.view = "detail";
        render();
        return;
      }

      // Preview overlay navigation (updates ONLY the preview scroll body — zero flash or full DOM wipe)
      if (t.dataset.prevMode) {
        if (state.preview.mode === t.dataset.prevMode) return;
        state.preview.mode = t.dataset.prevMode;
        updatePreviewView({ preserveScroll: false });
        return;
      }
      if (t.dataset.prevKeys) {
        const nextShow = t.dataset.prevKeys === "on";
        if (state.preview.showKeys === nextShow) return;
        state.preview.showKeys = nextShow;
        updatePreviewView({ preserveScroll: true });
        return;
      }
      if (t.dataset.testChoice && state.preview.open && state.preview.mode === "student" && state.preview.step === "question") {
        const idx = state.preview.current;
        if (!(state.preview.locked && state.preview.locked[idx])) {
          state.preview.answers[idx] = [[t.dataset.testChoice]];
          delete state.preview.checked[idx];
          updatePreviewView({ preserveScroll: true });
        }
        return;
      }

      if (t.dataset.prevCheck) {
        const p = state.preview;
        const idx = p.current;
        const q = p.questions[idx];
        if (q && questionHasKey(q) && !(p.locked && p.locked[idx])) {
          const g = E.gradeExamAnswer(q, p.answers[idx]);
          p.checked[idx] = g;
          const extraAtt = Number(p.maxAttempts) || 0;
          if (extraAtt > 0) {
            const totalTries = extraAtt + 1;
            p.attemptsUsed[idx] = (p.attemptsUsed[idx] || 0) + 1;
            if (g.correct || p.attemptsUsed[idx] >= totalTries) {
              p.locked[idx] = true;
            }
          }
          updatePreviewView({ preserveScroll: true });
        }
        return;
      }
      if (t.dataset.prevOpenStudent !== undefined) {
        state.preview.mode = "student";
        state.preview.step = "question";
        state.preview.current = Number(t.dataset.prevOpenStudent);
        updatePreviewView({ preserveScroll: false });
        return;
      }
      if (t.dataset.prevStart) {
        state.preview.step = "question";
        state.preview.current = 0;
        updatePreviewView({ preserveScroll: false });
        return;
      }
      if (t.dataset.prevStep) {
        if (state.preview.step === t.dataset.prevStep) return;
        state.preview.step = t.dataset.prevStep;
        updatePreviewView({ preserveScroll: false });
        return;
      }
      if (t.dataset.prevJump !== undefined) {
        const targetIdx = Number(t.dataset.prevJump);
        if (state.preview.step === "question" && state.preview.current === targetIdx) return;
        state.preview.step = "question";
        state.preview.current = targetIdx;
        updatePreviewView({ preserveScroll: false });
        return;
      }
      if (t.dataset.prevDelta !== undefined) {
        const next = state.preview.current + Number(t.dataset.prevDelta);
        if (next >= 0 && next < state.preview.questions.length) {
          state.preview.step = "question";
          state.preview.current = next;
          updatePreviewView({ preserveScroll: false });
        }
        return;
      }

      // Builder controls
      const b = state.builder;
      if (act === "b-random-slug") {
        b.slug = S.randomSlug();
        b.slugTouched = true;
        render();
        return;
      }
      if (act === "b-select-all") {
        b.topics = E.EXAM_TOPICS.map(x => x.id);
        b.subtypes = Object.fromEntries(E.EXAM_TOPICS.map(x => [x.id, x.subtypes.map(s => s.id)]));
        b.openTopicMenu = null;
        syncBuilderTopicUI();
        return;
      }
      if (act === "b-add-single") {
        // Ensure topic questions exist first in fixed mode so curated questions visually stack right after them
        if (b.deliveryMode === "fixed" && b.topicQuestions.length === 0) {
          ensureBuilderTopicQuestions();
        }
        const qs = E.generateExam({
          topics: [b.pickTopic],
          subtypes: { [b.pickTopic]: [b.pickSubtype] },
          count: 1,
          difficulty: b.pickDiff,
        });
        if (qs[0]) b.curatedQuestions.push(qs[0]);
        render();
        return;
      }
      if (act === "b-gen-batch") {
        b.topicQuestions = E.generateExam({
          topics: b.topics,
          subtypes: b.subtypes,
          count: b.count,
          difficulty: b.difficulty,
        });
        b.topicQuestionsAuto = true;
        render();
        return;
      }
      if (act === "b-clear-topic-qs") {
        b.topicQuestions = [];
        b.topicQuestionsAuto = true;
        render();
        return;
      }
      if (act === "b-clear-curated") {
        b.curatedQuestions = [];
        render();
        return;
      }
      if (act === "b-publish") {
        await publishTest();
        return;
      }

      if (t.dataset.bMenu) {
        b.openTopicMenu = b.openTopicMenu === t.dataset.bMenu ? null : t.dataset.bMenu;
        syncBuilderTopicUI();
      } else if (t.dataset.bTopic) {
        const tid = t.dataset.bTopic;
        const meta = E.EXAM_TOPICS.find(x => x.id === tid);
        if (b.topics.includes(tid)) {
          if (b.topics.length > 1) b.topics = b.topics.filter(x => x !== tid);
        } else {
          b.topics = [...b.topics, tid];
          if (meta && (!b.subtypes[tid] || !b.subtypes[tid].length)) b.subtypes[tid] = meta.subtypes.map(s => s.id);
        }
        syncBuilderTopicUI();
      } else if (t.dataset.bSubAll) {
        const tid = t.dataset.bSubAll;
        const meta = E.EXAM_TOPICS.find(x => x.id === tid);
        if (meta) {
          if (!b.topics.includes(tid)) b.topics = [...b.topics, tid];
          b.subtypes[tid] = meta.subtypes.map(s => s.id);
        }
        syncBuilderTopicUI();
      } else if (t.dataset.bSub) {
        const [tid, sid] = t.dataset.bSub.split(":");
        const meta = E.EXAM_TOPICS.find(x => x.id === tid);
        if (meta) {
          if (!b.topics.includes(tid)) {
            b.topics = [...b.topics, tid];
            b.subtypes[tid] = [sid];
          } else {
            const cur = b.subtypes[tid] || meta.subtypes.map(s => s.id);
            if (cur.includes(sid)) {
              const next = cur.filter(x => x !== sid);
              if (next.length > 0) b.subtypes[tid] = next;
              else if (b.topics.length > 1) {
                b.topics = b.topics.filter(x => x !== tid);
                b.subtypes[tid] = meta.subtypes.map(s => s.id);
              }
            } else {
              b.subtypes[tid] = [...cur, sid];
            }
          }
        }
        syncBuilderTopicUI();
      } else if (t.dataset.bMode) {
        b.deliveryMode = t.dataset.bMode;
        render();
      } else if (t.dataset.bDiff) {
        b.difficulty = t.dataset.bDiff;
        refreshAutoTopicQuestionsIfNeeded();
        render();
      } else if (t.dataset.bCount) {
        b.customCountOpen = false;
        b.count = clampInt(t.dataset.bCount, COUNT_MIN, COUNT_MAX, 5);
        refreshAutoTopicQuestionsIfNeeded();
        render();
      } else if (t.dataset.bCountCustom) {
        b.customCountOpen = true;
        b.count = clampInt(b.count, COUNT_MIN, COUNT_MAX, 10);
        refreshAutoTopicQuestionsIfNeeded();
        render();
      } else if (t.dataset.bTimer !== undefined) {
        b.customTimerOpen = false;
        b.timerMin = Number(t.dataset.bTimer) === 0 ? 0 : clampInt(t.dataset.bTimer, TIMER_MIN, TIMER_MAX, 15);
        render();
      } else if (t.dataset.bTimerCustom) {
        b.customTimerOpen = true;
        b.timerMin = b.timerMin > 0 ? clampInt(b.timerMin, TIMER_MIN, TIMER_MAX, 20) : 20;
        render();
      } else if (t.dataset.bAttempts !== undefined) {
        b.customAttemptsOpen = false;
        b.maxAttempts = Number(t.dataset.bAttempts) === 0 ? 0 : clampInt(t.dataset.bAttempts, ATTEMPTS_MIN, ATTEMPTS_MAX, 3);
        render();
      } else if (t.dataset.bShowResults) {
        b.showResultsAtEnd = t.dataset.bShowResults === "on";
        render();
      } else if (t.dataset.bAttemptsCustom) {
        b.customAttemptsOpen = true;
        b.maxAttempts = b.maxAttempts > 0 ? clampInt(b.maxAttempts, ATTEMPTS_MIN, ATTEMPTS_MAX, 3) : 3;
        render();
      } else if (t.dataset.bRegen !== undefined) {
        const [kind, idxStr] = t.dataset.bRegen.split(":");
        const list = kind === "curated" ? b.curatedQuestions : b.topicQuestions;
        if (kind !== "curated") b.topicQuestionsAuto = false;
        const i = Number(idxStr);
        const cur = list[i];
        if (cur) {
          const next = E.generateExam({
            topics: [cur.topic],
            subtypes: { [cur.topic]: [cur.genId] },
            count: 1,
            difficulty: cur.difficulty,
          });
          if (next[0]) list[i] = next[0];
          render();
        }
      } else if (t.dataset.bRemove !== undefined) {
        const [kind, idxStr] = t.dataset.bRemove.split(":");
        const list = kind === "curated" ? b.curatedQuestions : b.topicQuestions;
        if (kind !== "curated") b.topicQuestionsAuto = false;
        list.splice(Number(idxStr), 1);
        render();
      } else if (t.dataset.bUp !== undefined) {
        const [kind, idxStr] = t.dataset.bUp.split(":");
        const list = kind === "curated" ? b.curatedQuestions : b.topicQuestions;
        if (kind !== "curated") b.topicQuestionsAuto = false;
        const i = Number(idxStr);
        if (i > 0) [list[i - 1], list[i]] = [list[i], list[i - 1]];
        render();
      } else if (t.dataset.bDown !== undefined) {
        const [kind, idxStr] = t.dataset.bDown.split(":");
        const list = kind === "curated" ? b.curatedQuestions : b.topicQuestions;
        if (kind !== "curated") b.topicQuestionsAuto = false;
        const i = Number(idxStr);
        if (i < list.length - 1) [list[i], list[i + 1]] = [list[i + 1], list[i]];
        render();
      }
    });

    document.addEventListener("keydown", e => {
      if (e.key === "Escape") {
        if (state.preview.open) {
          closePreview();
        } else if (state.builder.openPickerMenu) {
          state.builder.openPickerMenu = null;
          syncPickerDropdownUI();
        } else if (state.builder.openTopicMenu) {
          state.builder.openTopicMenu = null;
          syncBuilderTopicUI();
        }
      }
    });
  }

  document.addEventListener("DOMContentLoaded", async () => {
    attachEvents();
    render();
    try {
      state.session = await S.ensureValidSession();
    } catch (_) {
      state.session = null;
    }
    state.loading = false;
    if (state.session) await loadTests();
    else render();
  });
})();
