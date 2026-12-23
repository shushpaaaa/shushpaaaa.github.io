/* ============================================================================
 * MatrixLab Student Test Portal (/matrix/test/?s=<slug>)
 * Enter name -> complete questions -> submit directly to admin's Supabase DB
 * ============================================================================ */
(() => {
  "use strict";

  const E = window.MatrixEngine;
  const S = window.MatrixAdminShared;

  const state = {
    phase: "loading", // "loading" | "error" | "name" | "active" | "submitting" | "done"
    errorMsg: "",
    slug: "",
    test: null,
    studentName: "",
    questions: [],
    answers: [],
    attemptsUsed: [],
    locked: [],
    grades: [],
    finalReview: null, // [{ qFull, grade }] computed on submit when showResultsAtEnd is true
    current: 0,
    startTime: 0,
    elapsedSec: 0,
    confirmSubmit: false,
    submitError: "",
  };

  let timerId = null;
  let allowIntentionalReload = false;
  let lastPersistTs = 0;

  function getMaxAttempts() {
    return Number((state.test && state.test.settings && state.test.settings.maxAttempts) || 0);
  }

  function shouldShowResultsAtEnd() {
    return Boolean(state.test && state.test.settings && state.test.settings.showResultsAtEnd);
  }

  function buildFinalReview() {
    const items = [];
    for (let i = 0; i < state.questions.length; i++) {
      const qFull = S.unpackVerifier(state.questions[i]);
      const hasKey = Boolean(qFull && (qFull.expected !== undefined || (Array.isArray(qFull.expectedMatrices) && qFull.expectedMatrices.length)));
      if (!hasKey) return null;
      const grade = E.gradeExamAnswer(qFull, state.answers[i]);
      items.push({ qFull, grade });
    }
    return items.length ? items : null;
  }

  function storageKeyFor(slug) {
    return `matrixlab-student-attempt-${slug || state.slug || "default"}`;
  }

  function saveActiveAttempt() {
    if (state.phase !== "active" || !state.test || !state.questions.length) return;
    try {
      const elapsedSec = Math.max(state.elapsedSec || 0, Math.floor((Date.now() - (state.startTime || Date.now())) / 1000));
      sessionStorage.setItem(storageKeyFor(state.test.slug), JSON.stringify({
        v: 1,
        savedAt: Date.now(),
        testId: state.test.id,
        studentName: state.studentName,
        topicGeneratedCount: state.topicGeneratedCount || state.questions.length,
        questions: S.serializeVal(state.questions),
        answers: state.answers,
        attemptsUsed: state.attemptsUsed,
        locked: state.locked,
        grades: S.serializeVal(state.grades),
        current: state.current,
        elapsedSec,
      }));
      lastPersistTs = Date.now();
    } catch (_) {}
  }

  function clearActiveAttempt() {
    try { sessionStorage.removeItem(storageKeyFor(state.test && state.test.slug)); } catch (_) {}
  }

  function restoreActiveAttempt(testRow) {
    try {
      const raw = sessionStorage.getItem(storageKeyFor(testRow.slug));
      if (!raw) return false;
      const snap = JSON.parse(raw);
      if (!snap || snap.v !== 1 || snap.testId !== testRow.id || !Array.isArray(snap.questions) || !snap.questions.length) {
        clearActiveAttempt();
        return false;
      }
      state.studentName = String(snap.studentName || "").trim();
      state.questions = S.hydrateVal(snap.questions);
      state.topicGeneratedCount = Number(snap.topicGeneratedCount) || state.questions.length;
      state.answers = Array.isArray(snap.answers) && snap.answers.length === state.questions.length
        ? snap.answers
        : state.questions.map(S.emptyAnswerFor);
      state.attemptsUsed = Array.isArray(snap.attemptsUsed) && snap.attemptsUsed.length === state.questions.length
        ? snap.attemptsUsed
        : state.questions.map(() => 0);
      state.locked = Array.isArray(snap.locked) && snap.locked.length === state.questions.length
        ? snap.locked
        : state.questions.map(() => false);
      state.grades = Array.isArray(snap.grades) && snap.grades.length === state.questions.length
        ? S.hydrateVal(snap.grades)
        : state.questions.map(() => null);
      state.current = Math.max(0, Math.min(Number(snap.current) || 0, state.questions.length - 1));
      state.elapsedSec = Math.max(0, Number(snap.elapsedSec) || 0);
      state.startTime = Date.now() - state.elapsedSec * 1000;
      state.confirmSubmit = false;
      state.submitError = "";
      state.phase = "active";
      startTimer();
      render();
      return true;
    } catch (_) {
      clearActiveAttempt();
      return false;
    }
  }

  function hideReloadModal() {
    const el = document.getElementById("reload-guard-backdrop");
    if (el) el.remove();
  }

  function showReloadModal() {
    if (document.getElementById("reload-guard-backdrop")) return;
    const wrap = document.createElement("div");
    wrap.id = "reload-guard-backdrop";
    wrap.className = "reload-guard-backdrop";
    wrap.setAttribute("role", "alertdialog");
    wrap.setAttribute("aria-modal", "true");
    wrap.innerHTML = `
      <div class="reload-guard-dialog">
        <h2 class="reload-guard-title">Are you sure you want to reload?</h2>
        <p class="reload-guard-desc">You are currently taking this test (Question ${state.current + 1} of ${state.questions.length}). Your typed answers are auto-saved, or you can stay right here.</p>
        <div class="reload-guard-actions">
          <button type="button" class="btn" id="reload-guard-confirm">Reload page</button>
          <button type="button" class="btn btn-primary" id="reload-guard-stay">Stay in test</button>
        </div>
      </div>
    `;
    wrap.addEventListener("click", ev => {
      if (ev.target === wrap || ev.target.closest("#reload-guard-stay")) {
        hideReloadModal();
      } else if (ev.target.closest("#reload-guard-confirm")) {
        saveActiveAttempt();
        allowIntentionalReload = true;
        hideReloadModal();
        window.location.reload();
      }
    });
    document.body.appendChild(wrap);
    const stay = document.getElementById("reload-guard-stay");
    if (stay) stay.focus();
  }

  function getSlugFromUrl() {
    const params = new URLSearchParams(window.location.search);
    const fromQuery = (params.get("s") || params.get("slug") || "").trim().toLowerCase();
    if (fromQuery) return fromQuery;
    const fromHash = (window.location.hash || "").replace(/^#/, "").trim().toLowerCase();
    return fromHash;
  }

  function stopTimer() {
    if (timerId !== null) {
      clearInterval(timerId);
      timerId = null;
    }
  }

  function startTimer() {
    stopTimer();
    const timerMin = Number((state.test && state.test.settings && state.test.settings.timerMin) || 0);
    timerId = window.setInterval(() => {
      if (state.phase !== "active") { stopTimer(); return; }
      state.elapsedSec = Math.floor((Date.now() - state.startTime) / 1000);
      if (Date.now() - lastPersistTs >= 2000) saveActiveAttempt();
      const el = document.getElementById("student-timer-val");
      if (timerMin > 0) {
        const rem = timerMin * 60 - state.elapsedSec;
        if (el) {
          el.textContent = S.formatDuration(rem);
          el.classList.toggle("warn", rem <= 60);
        }
        if (rem <= 0) {
          submitAttempt(true);
        }
      } else if (el) {
        el.textContent = S.formatDuration(state.elapsedSec);
      }
    }, 500);
  }

  async function loadTest() {
    state.slug = getSlugFromUrl();
    if (!state.slug) {
      state.phase = "error";
      state.errorMsg = "No test link specified. Open the full link shared by your instructor.";
      render();
      return;
    }
    const cfg = S.getSupabaseConfig();
    if (!cfg.configured) {
      state.phase = "error";
      state.errorMsg = "This test portal is not connected to its database yet. Ask the administrator to finish configuring Supabase in /matrix/admin/config.js.";
      render();
      return;
    }
    try {
      const rows = await S.sbRest(
        `matrix_tests?slug=eq.${encodeURIComponent(state.slug)}&is_active=eq.true&select=id,slug,title,description,mode,settings,questions_public,is_active`,
        { auth: false }
      );
      if (!Array.isArray(rows) || !rows.length) {
        state.phase = "error";
        state.errorMsg = `Test "${state.slug}" was not found or has been closed for submissions.`;
        render();
        return;
      }
      state.test = rows[0];
      document.title = `${state.test.title} — MatrixLab Test`;
      if (!restoreActiveAttempt(state.test)) {
        state.phase = "name";
        render();
      }
    } catch (err) {
      state.phase = "error";
      state.errorMsg = err.message || "Could not load this test.";
      render();
    }
  }

  function beginTest(name) {
    const t = state.test;
    state.studentName = name.trim();
    if (!state.studentName) return;

    if (t.mode === "fixed" && Array.isArray(t.questions_public) && t.questions_public.length) {
      state.topicGeneratedCount = t.questions_public.length;
      state.questions = S.hydrateVal(t.questions_public);
    } else {
      const cfg = t.settings || {};
      const topicQs = E.generateExam({
        topics: Array.isArray(cfg.topics) && cfg.topics.length ? cfg.topics : E.EXAM_TOPICS.map(x => x.id),
        subtypes: cfg.subtypes || undefined,
        count: Number(cfg.count) || 5,
        difficulty: cfg.difficulty || "normal",
      });
      // Any curated questions saved on a topic test ALWAYS come AFTER all topic-selected questions
      const trailingCurated = Array.isArray(t.questions_public) && t.questions_public.length
        ? S.hydrateVal(t.questions_public)
        : [];
      state.topicGeneratedCount = topicQs.length;
      state.questions = [...topicQs, ...trailingCurated];
    }

    state.answers = state.questions.map(S.emptyAnswerFor);
    state.attemptsUsed = state.questions.map(() => 0);
    state.locked = state.questions.map(() => false);
    state.grades = state.questions.map(() => null);
    state.finalReview = null;
    state.current = 0;
    state.startTime = Date.now();
    state.elapsedSec = 0;
    state.confirmSubmit = false;
    state.submitError = "";
    state.phase = "active";
    saveActiveAttempt();
    startTimer();
    render(true);
    const first = document.querySelector("input[data-test-cell], input[data-test-mcell]");
    if (first) first.focus();
  }

  function checkCurrentStudentQuestion() {
    const extraAtt = getMaxAttempts();
    if (extraAtt <= 0) return;
    const totalTries = extraAtt + 1;
    const i = state.current;
    if (state.locked[i]) return;
    const qFull = S.unpackVerifier(state.questions[i]);
    if (!qFull || (qFull.expected === undefined && !(Array.isArray(qFull.expectedMatrices) && qFull.expectedMatrices.length))) return;
    const g = E.gradeExamAnswer(qFull, state.answers[i]);
    state.grades[i] = g;
    state.attemptsUsed[i] = (state.attemptsUsed[i] || 0) + 1;
    if (g.correct || state.attemptsUsed[i] >= totalTries) {
      state.locked[i] = true;
    }
    state.confirmSubmit = false;
    saveActiveAttempt();
    render();
  }

  async function submitAttempt(force = false) {
    const unanswered = state.answers.filter(a => !S.hasAnyInput(a)).length;
    const unchecked = getMaxAttempts() > 0
      ? state.questions.filter((_, i) => !(state.locked && state.locked[i])).length
      : 0;
    if (!force && (unanswered > 0 || unchecked > 0) && !state.confirmSubmit) {
      state.confirmSubmit = true;
      render();
      return;
    }

    stopTimer();
    state.elapsedSec = Math.floor((Date.now() - state.startTime) / 1000);
    state.phase = "submitting";
    state.submitError = "";
    render();

    try {
      const t = state.test;
      const payload = {
        test_id: t.id,
        student_name: state.studentName,
        answers: state.answers,
        total: state.questions.length,
        duration_sec: state.elapsedSec,
      };

      // For topic-random tests, save the student's generated topic questions so Admin grades both topic + trailing curated Qs
      if (t.mode === "topic") {
        const topicOnly = state.questions.slice(0, state.topicGeneratedCount || state.questions.length);
        payload.questions_snapshot = S.serializeVal(topicOnly);
      }
      if (getMaxAttempts() > 0) {
        payload.grades_snapshot = { attemptsUsed: state.attemptsUsed };
      }

      await S.sbRest("matrix_submissions", {
        method: "POST",
        auth: false,
        prefer: "return=minimal",
        body: payload,
      });

      clearActiveAttempt();
      hideReloadModal();
      state.finalReview = shouldShowResultsAtEnd() ? buildFinalReview() : null;
      state.phase = "done";
      render();
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      state.phase = "active";
      state.confirmSubmit = false;
      state.submitError = err.message || "Submission failed. Please check your connection and try again.";
      startTimer();
      render();
    }
  }

  // --------------------------------------------------------------------------
  // Render
  // --------------------------------------------------------------------------
  function renderTopbar() {
    const title = state.test ? state.test.title : "MatrixLab Test";
    const timerMin = Number((state.test && state.test.settings && state.test.settings.timerMin) || 0);
    let centerHtml = "";
    if (state.phase === "active") {
      const timeStr = timerMin > 0 ? S.formatDuration(timerMin * 60 - state.elapsedSec) : S.formatDuration(state.elapsedSec);
      const isWarn = timerMin > 0 && (timerMin * 60 - state.elapsedSec) <= 60;
      centerHtml = `
        <div style="display:flex;align-items:center;gap:12px;">
          <span class="stat-label" style="font-family:var(--font-mono);">Question ${state.current + 1} / ${state.questions.length}</span>
          <span class="exam-timer ${isWarn ? "warn" : ""}" id="student-timer-val">${timeStr}</span>
        </div>
      `;
    }
    return `
      <header class="exam-topbar">
        <div class="exam-brand">
          <div class="brand-mark">[A]</div>
          <span class="page-title">${S.escapeHtml(title)}</span>
        </div>
        ${centerHtml}
        <div class="topbar-actions">
          ${state.studentName && state.phase === "active" ? `<span class="status-pill neutral">${S.escapeHtml(state.studentName)}</span>` : ""}
          <button type="button" class="btn btn-icon theme-toggle-btn" data-action="toggle-theme" aria-label="Toggle theme">
            <svg class="icon-moon" viewBox="0 0 24 24"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
            <svg class="icon-sun" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>
          </button>
        </div>
      </header>
    `;
  }

  function renderBody() {
    if (state.phase === "loading") {
      return `<main class="auth-main"><div class="auth-card"><div class="auth-sub">Loading test...</div></div></main>`;
    }
    if (state.phase === "error") {
      return `
        <main class="auth-main">
          <div class="auth-card">
            <h2 class="auth-title">Test unavailable</h2>
            <p class="auth-sub">${S.escapeHtml(state.errorMsg)}</p>
          </div>
        </main>
      `;
    }
    if (state.phase === "name") {
      const t = state.test;
      const qCount = t.mode === "fixed"
        ? (t.questions_public || []).length
        : (((t.settings && t.settings.count) || 5) + (t.questions_public || []).length);
      const timerMin = Number((t.settings && t.settings.timerMin) || 0);
      const maxAtt = getMaxAttempts();
      const diff = (t.settings && t.settings.difficulty) || "normal";
      return `
        <main class="auth-main">
          <div class="auth-card" style="max-width:480px;">
            <div>
              <h1 class="auth-title">${S.escapeHtml(t.title)}</h1>
              ${t.description ? `<p class="auth-sub">${S.escapeHtml(t.description)}</p>` : ""}
            </div>

            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <span class="status-pill neutral">${qCount} question${qCount === 1 ? "" : "s"}</span>
              <span class="status-pill neutral" style="text-transform:capitalize;">${S.escapeHtml(diff)}</span>
              <span class="status-pill neutral">${timerMin > 0 ? `${timerMin} min limit` : "Untimed"}</span>
              ${maxAtt > 0 ? `<span class="status-pill neutral">+${maxAtt} extra ${maxAtt === 1 ? "attempt" : "attempts"} / question</span>` : ""}
              ${shouldShowResultsAtEnd() ? `<span class="status-pill neutral">Score &amp; answers shown after submit</span>` : ""}
            </div>

            <form id="student-name-form" style="display:flex;flex-direction:column;gap:14px;">
              <div class="field-group">
                <label class="field-label" for="student-name-input">Enter your name</label>
                <input id="student-name-input" type="text" class="text-input" maxlength="80" required autofocus placeholder="Full name" value="${S.escapeHtml(state.studentName)}">
              </div>
              <button type="submit" class="btn btn-primary" style="height:40px;justify-content:center;">Start test</button>
              <span class="config-hint">Enter exact integers or fractions such as <code>1/3</code> or <code>-2/5</code>. Use <code>Tab</code> and arrow keys across matrix cells.</span>
            </form>
          </div>
        </main>
      `;
    }

    if (state.phase === "submitting") {
      return `<main class="auth-main"><div class="auth-card"><h2 class="auth-title">Submitting answers...</h2><p class="auth-sub">Saving your response securely.</p></div></main>`;
    }

    if (state.phase === "done") {
      const total = state.questions.length;
      const answeredCount = state.answers.filter(S.hasAnyInput).length;
      const review = state.finalReview;

      if (shouldShowResultsAtEnd() && Array.isArray(review) && review.length === total) {
        const rightCount = review.filter(r => r.grade && r.grade.correct).length;
        const wrongCount = total - rightCount;
        const pct = total ? Math.round((rightCount / total) * 100) : 0;
        const scoreCls = pct >= 80 ? "pos" : (pct < 50 ? "neg" : "accent");
        const maxAtt = getMaxAttempts();

        const reviewCardsHtml = review.map(({ qFull, grade }, i) => {
          const ok = Boolean(grade && grade.correct);
          const usedAtt = (state.attemptsUsed && state.attemptsUsed[i]) || 0;
          return `
            <div class="review-item ${ok ? "is-correct" : "is-wrong"}">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
                <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                  <span class="status-pill ${ok ? "pos" : "neg"}"><span class="dot"></span>Q${i + 1} · ${ok ? "Correct" : "Incorrect"}</span>
                  <span class="status-pill neutral">${S.escapeHtml(qFull.section)} · ${S.formatMathHtml(qFull.title)}</span>
                  ${maxAtt > 0 && usedAtt > 0 ? `<span class="status-pill neutral">${usedAtt}/${maxAtt + 1} ${usedAtt === 1 ? "try" : "tries"}</span>` : ""}
                </div>
                ${grade && !ok ? `<span class="config-hint">${grade.rightCount} of ${grade.totalCount} cells right${grade.note ? ` · ${S.formatMathHtml(grade.note)}` : ""}</span>` : ""}
              </div>
              <p class="exam-q-prompt" style="font-size:14px;">${S.formatMathHtml(qFull.prompt)}</p>
              ${S.renderGiven(qFull.given)}
              <div class="review-compare">
                <div class="review-pane review-pane-user">
                  <div class="review-pane-head">
                    <span class="review-pane-title">Your answer</span>
                    <span class="review-pane-tag ${ok ? "is-pos" : "is-neg"}">${ok ? "Verified" : "Needs fix"}</span>
                  </div>
                  <div class="eq-flow">${S.renderUserSolution(qFull, state.answers[i], grade)}</div>
                </div>
                <div class="review-pane review-pane-exact">
                  <div class="review-pane-head">
                    <span class="review-pane-title">Exact solution</span>
                    <span class="review-pane-tag">Reference</span>
                  </div>
                  <div class="eq-flow">${S.renderExpectedSolution(qFull)}</div>
                </div>
              </div>
              ${qFull.explanation ? `<div class="info-banner"><strong>Derivation:</strong> ${S.formatMathHtml(qFull.explanation)}</div>` : ""}
            </div>
          `;
        }).join("");

        return `
          <main class="student-main">
            <section class="card" style="display:flex;flex-direction:column;gap:16px;">
              <span class="status-pill pos" style="align-self:flex-start;"><span class="dot"></span>Submitted</span>
              <div>
                <h1 class="auth-title">Thank you, ${S.escapeHtml(state.studentName)}</h1>
                <p class="auth-sub">Your answers for <strong>${S.escapeHtml(state.test.title)}</strong> have been recorded.</p>
              </div>
              <div class="stat-row">
                <div class="stat-card">
                  <span class="stat-label">Questions answered</span>
                  <span class="stat-value">${answeredCount} / ${total}</span>
                  <span class="stat-note">${answeredCount === total ? "All questions filled" : `${total - answeredCount} left blank`}</span>
                </div>
                <div class="stat-card">
                  <span class="stat-label">Questions right</span>
                  <span class="stat-value ${scoreCls}">${rightCount} / ${total}</span>
                  <span class="stat-note">${wrongCount === 0 ? "Every question exact" : `${wrongCount} to review`}</span>
                </div>
                <div class="stat-card">
                  <span class="stat-label">Score</span>
                  <span class="stat-value ${scoreCls}">${pct}%</span>
                  <span class="stat-note">Exact rational accuracy</span>
                </div>
                <div class="stat-card">
                  <span class="stat-label">Time</span>
                  <span class="stat-value">${S.formatDuration(state.elapsedSec)}</span>
                  <span class="stat-note">${total ? `~${Math.round(state.elapsedSec / total)}s / question` : ""}</span>
                </div>
              </div>
            </section>

            <div style="display:flex;flex-direction:column;gap:12px;">
              <h2 class="card-title">Question-by-question answers</h2>
              ${reviewCardsHtml}
            </div>
          </main>
        `;
      }

      return `
        <main class="auth-main">
          <div class="auth-card" style="max-width:480px;">
            <span class="status-pill pos" style="align-self:flex-start;"><span class="dot"></span>Submitted</span>
            <div>
              <h1 class="auth-title">Thank you, ${S.escapeHtml(state.studentName)}</h1>
              <p class="auth-sub">Your answers for <strong>${S.escapeHtml(state.test.title)}</strong> have been recorded.</p>
            </div>
            <div class="stat-row">
              <div class="stat-card">
                <span class="stat-label">Questions filled</span>
                <span class="stat-value">${answeredCount} of ${total}</span>
                <span class="stat-note">Pending grading — instructor reviews score</span>
              </div>
              <div class="stat-card">
                <span class="stat-label">Time</span>
                <span class="stat-value">${S.formatDuration(state.elapsedSec)}</span>
                <span class="stat-note">Recorded on submit</span>
              </div>
            </div>
          </div>
        </main>
      `;
    }

    // Active test screen
    const idx = state.current;
    const q = state.questions[idx];
    const qFull = S.unpackVerifier(q);
    const total = state.questions.length;
    const extraAtt = getMaxAttempts();
    const totalTries = extraAtt > 0 ? extraAtt + 1 : 1;
    const isRetryMode = extraAtt > 0 && Boolean(qFull && (qFull.expected !== undefined || (Array.isArray(qFull.expectedMatrices) && qFull.expectedMatrices.length)));
    const usedAtt = (state.attemptsUsed && state.attemptsUsed[idx]) || 0;
    const leftAtt = extraAtt > 0 ? Math.max(0, totalTries - usedAtt) : 0;
    const isLocked = Boolean(state.locked && state.locked[idx]);
    const grade = (state.grades && state.grades[idx]) || null;
    const answeredCount = isRetryMode
      ? state.locked.filter(Boolean).length
      : state.answers.filter(S.hasAnyInput).length;
    const pct = Math.round((answeredCount / Math.max(1, total)) * 100);
    const topicObj = E.EXAM_TOPICS.find(t => t.id === q.topic) || { name: q.topic };

    const pills = state.questions.map((_, i) => {
      const cls = ["q-pill"];
      if (i === idx) cls.push("current");
      if (state.locked && state.locked[i] && state.grades && state.grades[i]) {
        cls.push(state.grades[i].correct ? "correct" : "wrong");
      } else if (S.hasAnyInput(state.answers[i])) {
        cls.push("answered");
      }
      return `<button type="button" class="${cls.join(" ")}" data-jump="${i}" aria-label="Question ${i + 1}">${i + 1}</button>`;
    }).join("");

    let feedbackHtml = "";
    if (isRetryMode && grade) {
      if (!isLocked && !grade.correct) {
        feedbackHtml = `
          <div style="display:flex;flex-direction:column;gap:10px;padding-top:14px;border-top:1px solid var(--hairline);">
            <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">
              <span class="status-pill neg"><span class="dot"></span>Incorrect · ${leftAtt} attempt${leftAtt === 1 ? "" : "s"} left</span>
              <span class="config-hint">${q.answerType === "b_equation" ? "Check your elimination [A | b] → [U | c] or plug Col 1 of A into your equation and try again" : (q.answerType === "choice" ? "Re-check your reasoning and try again" : `${grade.rightCount} of ${grade.totalCount} entries match — fix the highlighted cells and try again`)}</span>
            </div>
            ${grade.note ? `<div class="info-banner">${S.formatMathHtml(grade.note)}</div>` : ""}
          </div>
        `;
      } else if (isLocked && grade.correct) {
        feedbackHtml = `
          <div style="display:flex;flex-direction:column;gap:10px;padding-top:14px;border-top:1px solid var(--hairline);">
            <span class="status-pill pos" style="align-self:flex-start;"><span class="dot"></span>Exact match${usedAtt > 1 ? ` · Solved on try ${usedAtt} of ${totalTries}` : ""}</span>
            ${qFull.explanation ? `<div class="info-banner"><strong>Derivation:</strong> ${S.formatMathHtml(qFull.explanation)}</div>` : ""}
          </div>
        `;
      } else if (isLocked && !grade.correct) {
        feedbackHtml = `
          <div style="display:flex;flex-direction:column;gap:12px;padding-top:14px;border-top:1px solid var(--hairline);">
            <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">
              <span class="status-pill neg"><span class="dot"></span>Totally wrong · No attempts left</span>
              ${grade.note ? `<span class="config-hint">${S.formatMathHtml(grade.note)}</span>` : ""}
            </div>
            <div class="eq-flow"><span class="stat-label">Exact answer:</span>${S.renderExpectedSolution(qFull)}</div>
            ${qFull.explanation ? `<div class="info-banner"><strong>Derivation:</strong> ${S.formatMathHtml(qFull.explanation)}</div>` : ""}
          </div>
        `;
      }
    }

    const unansweredLeft = total - state.answers.filter(S.hasAnyInput).length;
    const uncheckedLeft = isRetryMode ? state.questions.filter((_, i) => !(state.locked && state.locked[i])).length : 0;
    const confirmMsg = isRetryMode && uncheckedLeft > 0
      ? `${uncheckedLeft} question${uncheckedLeft === 1 ? "" : "s"} not checked yet — submit anyway?`
      : `${unansweredLeft} unanswered — submit anyway?`;

    const submitBlock = state.confirmSubmit
      ? `<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
           <span class="config-hint">${confirmMsg}</span>
           <button type="button" class="btn" data-action="cancel-submit">Keep editing</button>
           <button type="button" class="btn btn-primary" data-action="confirm-submit">Confirm submit</button>
         </div>`
      : (isRetryMode && !isLocked
          ? `<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
               ${idx < total - 1 ? `<button type="button" class="btn" data-action="next">Skip for now</button>` : ""}
               <button type="button" class="btn btn-primary" data-action="check-q">${usedAtt > 0 ? `Try again (${leftAtt} left)` : "Check answer"}</button>
             </div>`
          : (idx < total - 1
              ? `<button type="button" class="btn btn-primary" data-action="next">Next question</button>`
              : `<button type="button" class="btn btn-primary" data-action="submit">Submit test</button>`));

    return `
      <main class="student-main">
        <div style="display:flex;flex-direction:column;gap:12px;">
          <div class="exam-progress-track"><div class="exam-progress-fill" style="width:${pct}%;"></div></div>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
            <div class="q-nav-strip">${pills}</div>
            <button type="button" class="btn" data-action="submit">Submit (${answeredCount}/${total})</button>
          </div>
        </div>

        ${state.submitError ? `<div class="alert-box err">${S.escapeHtml(state.submitError)}</div>` : ""}

        <section class="exam-q-card">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span class="status-pill neutral">${S.escapeHtml(q.section)} · ${S.escapeHtml(topicObj.name)}</span>
            <span class="status-pill neutral" style="text-transform:capitalize;">${S.escapeHtml(q.difficulty)}</span>
            ${isRetryMode ? `<span class="status-pill ${isLocked ? (grade && grade.correct ? "pos" : "neg") : (leftAtt <= 1 && usedAtt > 0 ? "neg" : "neutral")}">${isLocked ? (grade && grade.correct ? `Solved (${usedAtt}/${totalTries})` : "0 attempts left") : (usedAtt === 0 ? `+${extraAtt} extra ${extraAtt === 1 ? "attempt" : "attempts"}` : `${leftAtt} ${leftAtt === 1 ? "attempt" : "attempts"} left`)}</span>` : ""}
          </div>

          <h2 class="exam-q-prompt">${idx + 1}. ${S.formatMathHtml(q.prompt)}</h2>
          ${S.renderGiven(q.given)}

          <div class="exam-answer-box">
            <span class="stat-label">${S.answerPromptLabel(q)}</span>
            ${S.renderAnswerInputs(q, state.answers[idx], isLocked, isRetryMode ? grade : null)}
          </div>

          ${feedbackHtml}

          <div class="exam-actions-bar">
            <button type="button" class="btn" data-action="prev" ${idx === 0 ? "disabled" : ""}>Previous</button>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              ${submitBlock}
            </div>
          </div>
        </section>
      </main>
    `;
  }

  function render(animate = false) {
    const root = document.getElementById("student-root");
    if (!root) return;
    root.innerHTML = `<div class="student-shell">${renderTopbar()}${renderBody()}</div>`;
    if (animate) {
      const stage = root.querySelector(".student-main, .auth-card");
      if (stage) stage.classList.add("panel-enter");
    }
  }

  function attachEvents() {
    const root = document.getElementById("student-root");

    root.addEventListener("submit", e => {
      if (e.target.id === "student-name-form") {
        e.preventDefault();
        const input = document.getElementById("student-name-input");
        if (input && input.value.trim()) beginTest(input.value.trim());
      }
    });

    root.addEventListener("input", e => {
      const el = e.target;
      if (el.dataset.testCell) {
        const [r, c] = el.dataset.testCell.split(":").map(Number);
        const cur = state.answers[state.current];
        if (cur && cur[r]) cur[r][c] = el.value;
        el.classList.remove("correct", "wrong");
        S.syncDesmosBeqDOM(el, true);
        saveActiveAttempt();
      } else if (el.dataset.testMcell) {
        const [k, r, c] = el.dataset.testMcell.split(":").map(Number);
        const cur = state.answers[state.current];
        if (cur && cur[k] && cur[k][r]) cur[k][r][c] = el.value;
        el.classList.remove("correct", "wrong");
        saveActiveAttempt();
      }
    });

    root.addEventListener("keydown", e => {
      const el = e.target;
      if (!el.dataset || (!el.dataset.testCell && !el.dataset.testMcell)) return;
      if (e.key === "Enter") {
        e.preventDefault();
        if (getMaxAttempts() > 0 && !(state.locked && state.locked[state.current])) {
          checkCurrentStudentQuestion();
          return;
        }
        if (state.current < state.questions.length - 1) {
          state.current++;
          state.confirmSubmit = false;
          saveActiveAttempt();
          render();
          const first = root.querySelector("input[data-test-cell], input[data-test-mcell]");
          if (first) first.focus();
        }
        return;
      }
      if (el.dataset.testMcell) {
        const [k, r, c] = el.dataset.testMcell.split(":").map(Number);
        let nr = r, nc = c;
        if (e.key === "ArrowUp") nr--;
        else if (e.key === "ArrowDown") nr++;
        else if (e.key === "ArrowLeft" && el.selectionStart === 0) nc--;
        else if (e.key === "ArrowRight" && el.selectionEnd === el.value.length) nc++;
        else return;
        const next = root.querySelector(`input[data-test-mcell="${k}:${nr}:${nc}"]`);
        if (next) { e.preventDefault(); next.focus(); next.select(); }
        return;
      }
      const [r, c] = el.dataset.testCell.split(":").map(Number);
      let nr = r, nc = c;
      if (e.key === "ArrowUp") nr--;
      else if (e.key === "ArrowDown") nr++;
      else if (e.key === "ArrowLeft" && el.selectionStart === 0) nc--;
      else if (e.key === "ArrowRight" && el.selectionEnd === el.value.length) nc++;
      else return;
      const next = root.querySelector(`input[data-test-cell="${nr}:${nc}"]`);
      if (next) { e.preventDefault(); next.focus(); next.select(); }
    });

    root.addEventListener("click", e => {
      const t = e.target.closest("button");
      if (!t) return;
      if (t.dataset.action === "toggle-theme") {
        S.toggleThemeSeamless();
        return;
      }
      if (t.dataset.testChoice && state.phase === "active") {
        const idx = state.current;
        if (!(state.locked && state.locked[idx])) {
          state.answers[idx] = [[t.dataset.testChoice]];
          if (state.grades) state.grades[idx] = null;
          state.confirmSubmit = false;
          saveActiveAttempt();
          render();
        }
        return;
      }
      if (t.dataset.jump !== undefined) {
        state.current = Number(t.dataset.jump);
        state.confirmSubmit = false;
        saveActiveAttempt();
        render(true);
        return;
      }
      if (t.dataset.action === "prev" && state.current > 0) {
        state.current--;
        state.confirmSubmit = false;
        saveActiveAttempt();
        render(true);
      } else if (t.dataset.action === "next" && state.current < state.questions.length - 1) {
        state.current++;
        state.confirmSubmit = false;
        saveActiveAttempt();
        render(true);
      } else if (t.dataset.action === "check-q") {
        checkCurrentStudentQuestion();
      } else if (t.dataset.action === "submit") {
        submitAttempt(false);
      } else if (t.dataset.action === "confirm-submit") {
        submitAttempt(true);
      } else if (t.dataset.action === "cancel-submit") {
        state.confirmSubmit = false;
        render();
      }
    });

    window.addEventListener("keydown", e => {
      if (e.key === "Escape" && document.getElementById("reload-guard-backdrop")) {
        e.preventDefault();
        e.stopPropagation();
        hideReloadModal();
        return;
      }
      const isReloadKey = ((e.metaKey || e.ctrlKey) && !e.altKey && (e.key === "r" || e.key === "R")) || e.key === "F5";
      if (isReloadKey && state.phase === "active") {
        e.preventDefault();
        e.stopPropagation();
        showReloadModal();
      }
    }, true);

    window.addEventListener("beforeunload", e => {
      saveActiveAttempt();
      if (state.phase === "active" && !allowIntentionalReload) {
        e.preventDefault();
        e.returnValue = "";
        return "";
      }
    });

    window.addEventListener("pagehide", () => {
      saveActiveAttempt();
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    attachEvents();
    loadTest();
  });
})();
