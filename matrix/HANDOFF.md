# MatrixLab — Architecture, Design System & Feature Handoff

This file summarizes everything built in **MatrixLab** so another Antigravity chat can deploy, sync to GitHub (`olzhas.app/matrix`), or extend its code directly.

---

## 1. File Location & Runtime Files to Copy/Deploy
Directory: `/Users/oljashuseynzade/Documents/aurarium/Generated_Study_Materials/Linear_Algebra/Matrix_Studio/`

**All 5 required static runtime files (zero build step, zero npm dependencies):**
1. `index.html` — Responsive shell (256px sticky sidebar with clickable `[A] MatrixLab` home button, 9 modes including `RREF` and `Documentation`, **Saved matrices** via `localStorage` supporting both square and rectangular RREF/Subspaces matrices, footer **Take an Exam** launch button, `#exam-overlay` full-screen dialog mount, KaTeX `0.16.11` CSS + `defer` JS via jsDelivr CDN, pre-paint dark/light theme restore script, and classic `defer` scripts loading `engine.js`, `docs.js`, `app.js`).
2. `styles.css` — Complete design tokens, light/dark graphite ramps, 4px spacing scale, authentic square-bracket matrix frames, GPU View Transition theme crossfade, precision ruler slider styles, quiet muted inline method-link styles (`.method-pill`), and KaTeX documentation typography (`.doc-math-block`).
3. `engine.js` — Zero-dependency exact `BigInt` rational (`Frac`) linear algebra & exam engine exposed on `window.MatrixEngine` (and `module.exports` for Node testing).
4. `docs.js` — Complete Linear Algebra **Documentation** library (`window.MatrixDocs`) containing **24 comprehensive guides** across all 6 categories written with real **KaTeX LaTeX** display blocks (`math`) and inline `$...$` expressions, a weighted Unicode-normalizing smart search engine (`searchDocs`), and `getDocsForProblem(key, matrixSize)` mapping every solver, drill, and exam question to its relevant guides.
5. `app.js` — Interactive UI controller for all 9 modes (including `RREF`), smart zero-clearing on matrix inputs, live no-focus-loss Documentation search + KaTeX rendering, Practice Drills, and Full-Screen Exam Mode with **Documentation hints (On / Off closed-book lock)**.

---

## 2. Core Features Built

### Nine Workspace Modes (HITSZ MATH1002E, §1.1–§4.4 & §5.1–§5.3)
1. **Inverse finder (`#inverse`):** Compares 5 exact methods on the same matrix — step-by-step Gauss-Jordan `[A | I]`, factorization `U⁻¹ L⁻¹ P`, symbolic substitution `Ax = c`, interactive **Cofactor Cross-Out Inspector**, and `2×2` closed form. Singular matrices show a verified non-zero nullspace witness `x` with `Ax = 0`.
2. **Elimination & LU (`#elimination`):** Interactive step scrubber (`[` / `]` keys or buttons) for `PA = LU`, elementary row matrices `E_ij`, combined `M`, automatic symmetric `S = L D Lᵀ` detection, and two-step triangular solver (`Lc = Pb`, `Ux = c`).
3. **RREF (`#rref`):** Full rectangular `m × n` (`1–5` × `1–6`) Gauss-Jordan reduction studio supporting both `A only` and augmented `[A | b] → [U | c] → [R | d]`. Includes `Start / Prev / Next / Echelon U / Final R` playback (`[` / `]` keys), landmark-tagged timeline (`U`, `R`, `U = R`), `Transpose / Random / Clear` + 5 curated presets (`Strang 3×4`, `L26 3×5`, `Row swap`, `Inconsistent`, `Unique 3×3`), cross-links to `Column & nullspace` and Practice Drills, Saved-matrices support, Exam/Drill `Open in workspace` integration, and a 4-tab analysis card (**Solution & equations** with exact `x = xₚ + xₙ`, reduced equations, and automatic symbolic solvability conditions on `(b₁, …, bₘ)` derived from `E_fwd`; **Reduction chain** with 4-rule RREF certificate; **Subspaces & bases** showing `C(A)`, `C(Aᵀ)`, and `N(A)`; **Rank cases & E** highlighting the active Rank Case + verified `EA = R`).
4. **Determinants & Cramer (`#determinant`):** Derived identities strip (`det(A)`, `det(A²)`, `det(A⁻¹)`, `det(2A)`, `det(-A)`, integer-inverse check), interactive Row/Col cofactor expansion with optimal zero-rich hint, Pivot formula, `3×3` Sarrus, and Cramer's rule `B_j` matrices.
5. **Column & nullspace (`#subspaces`):** Rectangular `m × n` reduction `A → U → R`, rank `r`, nullity `n − r`, counting theorem check, original pivot columns for `C(A)`, and verified special solutions `s_k` for `N(A)`.
6. **Matrix algebra (`#operations`):** Conformable `m×k · k×p` workspace, interactive **Four-Views `AB` Inspector**, reverse `BA` & commutator `AB − BA`, symmetric `AᵀA` and `AAᵀ`, sums/differences, and powers `A^k`.
7. **Vectors & geometry (`#vectors`):** Linear combinations `c₁u + c₂v`, dot product, Cauchy-Schwarz & `cos(θ)`, live high-DPI 2D HTML5 Canvas drafting plotter with shaded parallelogram, 2D 3-vertex triangle area, and 3D shifted-origin box volume.
8. **Practice drills & Full-Screen Exam Mode (`#drills`, `#exam`):**
   - Quick trainer with `Easy | Normal | Hard` difficulty selector and **17 drill types** (including full multi-matrix **`PA = LU`**, symmetric **`S = L D Lᵀ`**, full **`Cofactor C & ACᵀ`**, procedural **`Subspace?` Yes/No**, procedural **`Col space C(A)`**, **`Ax = b`** complete solution `x = xₚ + c·s` / `xₚ + c₁s₁ + c₂s₂`, **`b₁,b₂,b₃`** Desmos-style live KaTeX underline input with exact algebraic equivalence grading, **`Find d / q`** parameter problems, **`Rank cases`** covering all 4 Rank Cases, **`Indep / Basis`** (`L 29` independence, span dim, basis for ℝⁿ, and invertible `AV` theorem), **`3 Bases`** all-in-one `C(A)`, `C(Aᵀ)`, and `N(A)` with full algebraic subspace-equality grading, and **`Complete v₃`** accepting ANY valid `v₃` with `det([v₁, v₂, v₃]) ≠ 0`).
   - Prominent **Take an Exam** button opening a full-viewport dedicated overlay (`position: fixed; inset: 0; z-index: 100`).
   - **Configure screen:** Multi-select 6 course topics with **per-topic origin-aware sub-type dropdown menus** covering **31 verified question sub-types** (including **`Complete solution x = xₚ + xₙ`**, **`Solvability condition on (b₁, b₂, b₃)`**, **`Find unknown d in b or q in A`**, **`4 Rank Cases (0, 1, or ∞ solutions)`**, **`Independence, span & basis for ℝⁿ`**, **`Bases of C(A), C(Aᵀ) & N(A)`**, and **`Complete a basis for ℝ³ (find v₃)`** under `Subspaces, Ax = b & Basis`), `Easy | Normal | Hard` difficulty, preset or **Custom** question count (`1–30` via precision ruler slider), `Step-by-step` or `Grade at end` feedback, preset or **Custom** timer (`1–120` min via precision ruler slider), **`Documentation hints: On | Off`**, and `localStorage` attempt history.
   - **Closed-book lock (`Documentation hints: Off`):** During an active exam, completely hides the `Hint` button, hint banners, clickable `Ways to solve this` / `Read full guide` links, turns `MatrixLab · Exam` into non-clickable text, and hides `Exit exam` so nothing pressable can leave the exam or open documentation until you finish and grade it.
   - **Open-book mode (`Documentation hints: On`):** Shows `Hint` and quiet inline method links that pause the exam timer and open the exact guide in **Documentation**, with a **Resume exam** bar at the top to jump straight back.
   - **Results screen:** Score/accuracy/time/topic summary cards, topic accuracy table, full question-by-question review with **Open in workspace** and **Read full guide** links, and **Practice missed topics**.
9. **Documentation (`#docs`):**
   - Full searchable reference under Practice Drills with **24 KaTeX-rendered guides** covering everything in the course: 3×3 Cross-Out, Sarrus (3×3 only), Pivot Formula, 4×4 All Cases (3 zeros, 2 zeros Combo Move, 0 zeros, Block-Triangular), Instant Zero Determinants, Rotations/Reflections & Identities, Cramer/Area/Volume, `A=LU`, `PA=LU`, `S=LDLᵀ`, Triangular Solve, Elementary Matrices `Eᵢⱼ`, Gauss-Jordan, 2×2 & `U⁻¹L⁻¹P`, Cofactor Single-Entry Inverse, Invertible vs Singular 8-Way Checklist, `C(A)/N(A)/RREF`, **`Ax=b` Complete Solution (`xₚ + xₙ`, symbolic `(b₁, b₂, b₃)` conditions, 4 Rank Cases table, Stop at `U` vs Go to `R` cheat sheet, 1-click drill link)**, Subspaces/Independence/Basis, Matrix Multiplication 4 Views, Transposes & `AᵀA`, Special Matrices Dictionary, Linear Combinations, and Dot Product/Orthogonality.
   - Live no-focus-loss smart search (`searchDocs`) with category chips and quiet clickable method links across all solvers, drills, and open-book exams.

---

## 3. Mathematical Engine & Invariants (`window.MatrixEngine`)
- **Exact rational type:** `Frac(n, d)` with `BigInt` fields `.n` (numerator) and `.d` (denominator, always `> 0n`), auto-reduced via `bgcd`. Strict input grader `tryParseFrac(str)` rejects empty/malformed/divide-by-zero strings while accepting equivalent fractions and decimals (`2/4` or `0.5` for `1/2`).
- **Algebraic multi-matrix grading:** `PA = LU` accepts any valid permutation matrix `P`, unit lower triangular `L`, and upper triangular `U` satisfying `P·A = L·U`. `S = L D Lᵀ` verifies unit lower `L`, diagonal `D`, and `Lᵀ` with `L·D·Lᵀ = S`.
- **Anti-exploit bounds:** `generateExam({ count })` truncates and clamps `count` to exact integers `[1, 30]`; timer clamps to `[1, 120]` minutes.

---

## 4. Design System & Reusable UI Craft Patterns (Anti-Slop / Unslop)
- **Surfaces & color:** Graphite neutral ramp — Light (`#fafafa` page, `#ffffff` card, `#f4f4f5` sidebar/raised, `rgba(23,23,23,0.09)` hairlines) and Dark (`#141415` page, `#19191b` card, `#0f0f10` sidebar, `#232325` raised, `rgba(237,237,237,0.08)` hairlines). Single cobalt accent (`#1d4ed8` light / `#60a5fa` dark). Zero hue gradients, zero colored glows, zero emojis as UI, weights 400–600, sentence case, `tabular-nums`, 4px grid.
- **Seamless zero-blackout Light/Dark theme toggle:** Pre-paint theme restore script + `document.startViewTransition` crossfade (`::view-transition-old(root)` solid `opacity: 1`, `new(root)` fades `0 → 1` over `240ms`).
- **Quiet method references:** Muted inline text links (`color: var(--text-muted)`, subtle underline, `·` separators) instead of heavy button rows.
- **Smart zero-clearing:** Focusing a workspace numeric cell holding `"0"` clears it with a faint `"0"` placeholder so typing `"6"` yields `"6"` (never `"06"`); leaving it empty restores `"0"` without re-rendering.
- **Custom dimension pickers (`.dim-picker`):** Replaces all native `<select>` elements across **RREF**, **Column & nullspace**, and **Matrix algebra** with a zero-OS-quirk custom button + floating listbox popover (`32px` height, centered monospace text, rotating 12px inline SVG chevron, nested `4px + 4px = 8px` radii, Escape/outside-click dismissal) so dimension controls never show misaligned macOS/Chromium native `▼` triangles. Also enforces `white-space: nowrap` on `.mat-label` so labels like `[A | b] =` never wrap across lines.
