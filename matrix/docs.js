// MatrixLab — Complete Interactive Linear Algebra Documentation (24 Guides, KaTeX LaTeX)
// Plain-English intuition, textbook-grade KaTeX formulas, visual cross-outs, and exam rules.

(function (global) {
  "use strict";

  const R = String.raw;

  const DOC_CATEGORIES = [
    { id: "all", label: "All guides" },
    { id: "determinant", label: "Determinants & Cramer" },
    { id: "elimination", label: "Elimination & LU" },
    { id: "inverse", label: "Inverses" },
    { id: "subspaces", label: "Column & nullspace" },
    { id: "eigen", label: "Eigenvalues" },
    { id: "algebra", label: "Matrix algebra" },
    { id: "vectors", label: "Vectors & geometry" },
  ];

  const DOCS = [
    // =========================================================================
    // DETERMINANTS & CRAMER (§3.1 – §3.3 / §5.1 – §5.3)
    // =========================================================================
    {
      id: "det-3x3-cofactor",
      category: "determinant",
      section: "§3.2",
      title: "3×3 Cross-Out Method (Cofactor Expansion)",
      shortLabel: "3×3 Cross-Out",
      summary: "Break any 3×3 determinant into three tiny 2×2 boxes by walking across any row or column and crossing out.",
      tags: ["3x3", "determinant", "cofactor", "cross out", "cross-out", "minor", "checkerboard", "signs", "row", "column", "expansion", "5.2"],
      tryMode: "determinant",
      tryTab: "cofactor",
      drillKind: "det3",
      intuition: "Cofactor expansion shrinks a $3 \\times 3$ determinant into three $2 \\times 2$ determinants. You can walk across ANY row or down ANY column — always pick the one with the most zeros so you skip as much work as possible.",
      steps: [
        {
          heading: "Rule 1: The checkerboard sign grid",
          text: "Start with $+$ in the top-left corner and alternate like a chessboard. Or add $(\\text{row} + \\text{col})$: even sum gives $+$, odd sum gives $-$.",
          math: [
            R`\begin{bmatrix} + & - & + \\ - & + & - \\ + & - & + \end{bmatrix}, \qquad \text{sign}_{i,j} = (-1)^{i+j}`,
          ],
        },
        {
          heading: "Rule 2: Walk along Row 1 (or any row/col) and cross out",
          text: "For each entry of $B$, cover its entire row AND its entire column. The 4 uncovered numbers form a $2 \\times 2$ box. Multiply $(\\text{sign}) \\times (\\text{entry}) \\times \\det(2 \\times 2)$:",
          math: [
            R`B = \begin{bmatrix} 0 & 1 & 1 \\ 1 & 0 & 1 \\ 1 & 1 & 0 \end{bmatrix} \quad (\text{Row 1 signs: } +,\; -,\; +)`,
            R`\text{Entry }(1,1)=0:\quad +0 \cdot (\cdots) = 0 \quad (\text{skip!})`,
            R`\text{Entry }(1,2)=1:\quad \begin{bmatrix} \times & \times & \times \\ 1 & \times & 1 \\ 1 & \times & 0 \end{bmatrix} \longrightarrow -1 \cdot \det\begin{bmatrix} 1 & 1 \\ 1 & 0 \end{bmatrix} = -1(0 - 1) = +1`,
            R`\text{Entry }(1,3)=1:\quad \begin{bmatrix} \times & \times & \times \\ 1 & 0 & \times \\ 1 & 1 & \times \end{bmatrix} \longrightarrow +1 \cdot \det\begin{bmatrix} 1 & 0 \\ 1 & 1 \end{bmatrix} = +1(1 - 0) = +1`,
            R`\det(B) = 0 + 1 + 1 = 2`,
          ],
        },
      ],
      rules: [
        "Every row and every column gives the exact same final determinant — always pick the one with the most zeros.",
        "Never forget the middle minus sign on Row 1 (signs are $+, -, +$).",
      ],
    },
    {
      id: "det-sarrus",
      category: "determinant",
      section: "§3.2",
      title: "Sarrus's Diagonal Rule (3×3 Only)",
      shortLabel: "Sarrus (3×3)",
      summary: "Copy the first two columns to the right, add the 3 downward diagonals, and subtract the 3 upward diagonals.",
      tags: ["sarrus", "diagonal", "3x3", "big formula", "determinant", "down", "up", "shortcut", "5.2"],
      tryMode: "determinant",
      tryTab: "sarrus",
      drillKind: "det3",
      intuition: "When a $3 \\times 3$ matrix has few or no zeros, Sarrus's rule is the fastest purely mechanical way to compute $\\det(A)$ without worrying about checkerboard signs.",
      steps: [
        {
          heading: "Step 1: Copy Columns 1 and 2 to the right side",
          text: "Rewrite the first two columns immediately to the right of your $3 \\times 3$ matrix so all six diagonals line up straight:",
          math: [
            R`\left[\begin{array}{ccc|cc} 1 & 2 & 3 & 1 & 2 \\ 2 & 5 & 4 & 2 & 5 \\ 1 & 0 & 2 & 1 & 0 \end{array}\right]`,
          ],
        },
        {
          heading: "Step 2: Add the 3 downward diagonals, subtract the 3 upward diagonals",
          text: "Multiply along the 3 downward diagonals ($\\searrow$) and subtract the 3 upward diagonals ($\\nearrow$):",
          math: [
            R`\text{Down }(+):\quad (1)(5)(2) + (2)(4)(1) + (3)(2)(0) = 10 + 8 + 0 = 18`,
            R`\text{Up }(-):\quad (1)(5)(3) + (0)(4)(1) + (2)(2)(2) = 15 + 0 + 8 = 23`,
            R`\det(A) = 18 - 23 = -5`,
          ],
        },
      ],
      rules: [
        "CRITICAL WARNING: Sarrus works STRICTLY for $3 \\times 3$ matrices. Never use it on $4 \\times 4$ — a $4 \\times 4$ determinant has $4! = 24$ terms, not $8$.",
      ],
    },
    {
      id: "det-pivots",
      category: "determinant",
      section: "§3.1",
      title: "Determinant via Elimination (Pivot Formula)",
      shortLabel: "Pivot formula",
      summary: "Eliminate A down to upper triangular U and multiply the diagonal pivots with (−1) per row swap.",
      tags: ["pivot", "elimination", "u", "upper triangular", "determinant", "3x3", "4x4", "swaps", "row operations", "5.1"],
      tryMode: "determinant",
      tryTab: "pivot",
      drillKind: "det3",
      intuition: "Any triangular matrix has determinant equal to the product of its diagonal entries. Since row elimination $R_i \\leftarrow R_i - c R_j$ never changes $\\det(A)$, simply reduce $A \\to U$ and multiply the pivots.",
      steps: [
        {
          heading: "Step 1: Eliminate below the main diagonal (A → U)",
          text: "Use standard row elimination and count how many times you swap two rows (call that count $s$).",
          math: [
            R`A = \begin{bmatrix} 1 & 2 & 3 \\ 2 & 5 & 4 \\ 1 & 0 & 2 \end{bmatrix} \xrightarrow{\substack{R_2 - 2R_1 \\ R_3 - R_1}} \begin{bmatrix} 1 & 2 & 3 \\ 0 & 1 & -2 \\ 0 & -2 & -1 \end{bmatrix} \xrightarrow{R_3 + 2R_2} \begin{bmatrix} \mathbf{1} & 2 & 3 \\ 0 & \mathbf{1} & -2 \\ 0 & 0 & \mathbf{-5} \end{bmatrix} = U`,
          ],
        },
        {
          heading: "Step 2: Multiply the diagonal pivots with (−1)^s",
          text: "Each row exchange flips the sign once. Here $s = 0$ swaps:",
          math: [
            R`\det(A) = (-1)^s \, d_1 d_2 \cdots d_n = (-1)^0 (1)(1)(-5) = -5`,
          ],
        },
      ],
      rules: [
        "$R_i \\leftarrow R_i - c R_j$ NEVER changes $\\det(A)$.",
        "Swapping two rows multiplies $\\det(A)$ by $-1$.",
        "Multiplying ONE row by $c$ multiplies $\\det(A)$ by $c$ — avoid scaling rows during elimination if you want $\\det$ unchanged.",
      ],
    },
    {
      id: "det-4x4-combo",
      category: "determinant",
      section: "§3.1–3.2",
      title: "4×4 Determinants: 3 Zeros, 2 Zeros (Combo), 0 Zeros & Blocks",
      shortLabel: "4×4 All Cases",
      summary: "Every 4×4 case covered: 3 zeros (instant drop), 2 zeros (Combo Move), 0 zeros (elimination), and 2×2 block-triangular shortcut.",
      tags: ["4x4", "3 zeros", "three zeros", "2 zeros", "two zeros", "no zeros", "combo", "block", "determinant", "zeros", "cross out", "cofactor", "row ops", "zero hunter", "hw3", "5.1"],
      tryMode: "determinant",
      tryTab: "cofactor",
      drillKind: "det3",
      intuition: "Never expand a $4 \\times 4$ blindly into four $3 \\times 3$s. Match what you see to one of the 4 cases below — each one turns a $4 \\times 4$ into a fast calculation.",
      steps: [
        {
          heading: "Case 1: A row or column ALREADY has 3 zeros (Instant 1-step drop)",
          text: "Look at Column 3 below: $[0, 0, 2, 0]^T$ has three zeros and only ONE entry ($2$ at Row 3, Col 3, sign $(-1)^{3+3} = +$). Cross out Row 3 and Col 3 once:",
          math: [
            R`\begin{bmatrix} 1 & 2 & \times & 1 \\ 2 & 5 & \times & 3 \\ \times & \times & \mathbf{2} & \times \\ 1 & 2 & \times & 4 \end{bmatrix} \longrightarrow \det(A) = +2 \cdot \det\begin{bmatrix} 1 & 2 & 1 \\ 2 & 5 & 3 \\ 1 & 2 & 4 \end{bmatrix} = 2(3) = 6`,
          ],
        },
        {
          heading: "Case 2: A row or column has 2 zeros (The Combo Move)",
          text: "Remember: $R_{\\text{target}} \\leftarrow R_{\\text{target}} - c R_{\\text{helper}}$ NEVER changes $\\det$. Spend 5 seconds turning one of the two entries into $0$, then use Case 1:",
          math: [
            R`M = \begin{bmatrix} 1 & 2 & 0 & 1 \\ 2 & 7 & \mathbf{4} & 3 \\ 0 & 1 & \mathbf{2} & 0 \\ 1 & 2 & 0 & 4 \end{bmatrix} \xrightarrow{R_2 \leftarrow R_2 - 2R_3} \begin{bmatrix} 1 & 2 & 0 & 1 \\ 2 & 5 & \mathbf{0} & 3 \\ 0 & 1 & \mathbf{2} & 0 \\ 1 & 2 & 0 & 4 \end{bmatrix}`,
            R`\text{Col 3 now has 3 zeros!} \implies \det(M) = +2 \cdot \det\begin{bmatrix} 1 & 2 & 1 \\ 2 & 5 & 3 \\ 1 & 2 & 4 \end{bmatrix} = 6`,
          ],
        },
        {
          heading: "Case 3: 0 or 1 zeros anywhere (Dense 4×4)",
          text: "Pick a clean pivot (like $1$ in Row 1, Col 1) and use 3 row operations to zero out everything below it in Column 1 (giving 3 zeros → 1 cross-out), OR eliminate all the way to $U$ and multiply the 4 diagonal pivots.",
          math: [
            R`\begin{bmatrix} 1 & * & * & * \\ 0 & * & * & * \\ 0 & * & * & * \\ 0 & * & * & * \end{bmatrix} \longrightarrow +1 \cdot \det(3 \times 3), \qquad \text{or} \qquad \det(A) = (-1)^s \, d_1 d_2 d_3 d_4`,
          ],
        },
        {
          heading: "Case 4: Block-triangular 4×4 (2×2 block of zeros in a corner)",
          text: "When the bottom-left (or top-right) $2 \\times 2$ corner is all zeros, the determinant splits cleanly into the product of the two diagonal $2 \\times 2$ blocks:",
          math: [
            R`\det\left[\begin{array}{cc|cc} a & b & * & * \\ c & d & * & * \\ \hline 0 & 0 & e & f \\ 0 & 0 & g & h \end{array}\right] = \det\begin{bmatrix} a & b \\ c & d \end{bmatrix} \cdot \det\begin{bmatrix} e & f \\ g & h \end{bmatrix}`,
          ],
        },
      ],
      rules: [
        "Always keep the target row as $1 \\times R_{\\text{target}}$ (e.g. $R_2 \\leftarrow R_2 - 2R_3$ is safe; never do $R_2 \\leftarrow 2R_2 - R_3$ without dividing by $2$ at the end).",
        "The exact same Combo Move works on columns ($C_{\\text{target}} \\leftarrow C_{\\text{target}} - c C_{\\text{helper}}$) because $\\det(A^T) = \\det(A)$.",
        "If ANY row or column has ALL 4 zeros, stop immediately — $\\det = 0$.",
      ],
    },
    {
      id: "det-zero-traps",
      category: "determinant",
      section: "§3.1",
      title: "Instant Zero Determinants & Fast Shortcuts",
      shortLabel: "Zero det & shortcuts",
      summary: "Spot det(A) = 0 in 2 seconds without calculating anything, plus triangular, diagonal, and odd skew-symmetric shortcuts.",
      tags: ["zero", "all zeros", "equal rows", "proportional", "triangular", "diagonal", "block", "skew symmetric", "antisymmetric", "singular", "shortcut", "5.1"],
      tryMode: "determinant",
      tryTab: "pivot",
      drillKind: "det3",
      intuition: "Before computing a single number, scan the matrix for these structural shortcuts — professors love testing whether you spot $\\det = 0$ or triangular structure immediately.",
      steps: [
        {
          heading: "5 instant triggers that guarantee det(A) = 0",
          text: "If ANY of these hold, write $\\det(A) = 0$ immediately:",
          math: [
            R`\begin{aligned}
            &\text{1. An entire row or column is all zeros.} \\
            &\text{2. Two rows (or two columns) are identical.} \\
            &\text{3. One row (or column) is a scalar multiple of another } (R_3 = c R_1). \\
            &\text{4. One row (or column) is a linear combination of others } (R_3 = R_1 + R_2). \\
            &\text{5. Rank } r < n \text{ (fewer than } n \text{ pivots, i.e. } A \text{ is singular).}
            \end{aligned}`,
          ],
        },
        {
          heading: "3 instant structural shortcuts",
          text: "No expansion or elimination needed when these patterns appear:",
          math: [
            R`\text{Triangular / Diagonal:}\quad \det(A) = a_{11} a_{22} \cdots a_{nn}`,
            R`\text{Block triangular:}\quad \det\begin{bmatrix} A & B \\ 0 & D \end{bmatrix} = \det(A)\det(D)`,
            R`\text{Odd skew-symmetric } (A^T = -A,\; n \text{ odd}):\quad \det(A) = (-1)^n \det(A) = -\det(A) \implies \det(A) = 0`,
          ],
        },
      ],
      rules: [
        "Always check for a zero row, duplicate row, or $R_1 + R_2 = R_3$ before doing any determinant math.",
      ],
    },
    {
      id: "det-properties-ortho",
      category: "determinant",
      section: "§3.1",
      title: "Determinant Identities, Rotations & Reflections",
      shortLabel: "Det identities & Q",
      summary: "Instant rules for det(A²), det(A⁻¹), det(cA), det(−A), det(Aᵀ), plus why rotations have det = +1 and reflections have det = −1.",
      tags: ["identity", "identities", "properties", "det 2a", "det a2", "det inverse", "rotation", "reflection", "orthogonal", "cos", "sin", "5.1"],
      tryMode: "determinant",
      tryTab: "pivot",
      drillKind: "det3",
      intuition: "Never waste time computing $A^2$, $A^{-1}$, or $2A$ just to find their determinant — use the multiplicative and scaling rules directly.",
      steps: [
        {
          heading: "The 6 core determinant identities (for n×n matrix A)",
          text: "Scaling the WHOLE matrix by $c$ multiplies EVERY ONE of the $n$ rows by $c$, pulling out $c^n$ (not $c$!).",
          math: [
            R`\det(AB) = \det(A)\det(B), \qquad \det(A^k) = (\det A)^k, \qquad \det(A^{-1}) = \frac{1}{\det A}`,
            R`\det(A^T) = \det(A), \qquad \det(cA) = c^n \det(A), \qquad \det(-A) = (-1)^n \det(A)`,
          ],
        },
        {
          heading: "Rotations (+1) vs Reflections (−1)",
          text: "Both are rigid orthogonal matrices $Q$ preserving area ($|\\det Q| = 1$). A rotation spins without flipping orientation ($\\det = +1$); a reflection mirrors and flips orientation ($\\det = -1$).",
          math: [
            R`Q_{\text{rot}} = \begin{bmatrix} \cos\theta & -\sin\theta \\ \sin\theta & \cos\theta \end{bmatrix} \implies \det(Q_{\text{rot}}) = \cos^2\theta + \sin^2\theta = +1`,
            R`Q_{\text{ref}} = \begin{bmatrix} 1 - 2\cos^2\theta & -2\cos\theta\sin\theta \\ -2\cos\theta\sin\theta & 1 - 2\sin^2\theta \end{bmatrix} \implies \det(Q_{\text{ref}}) = 1 - 2(\cos^2\theta + \sin^2\theta) = -1`,
          ],
        },
      ],
      rules: [
        "BIGGEST TRAP: $\\det(A + B)$ is almost NEVER equal to $\\det(A) + \\det(B)$.",
        "Watch the dimension $n$ in $\\det(2A) = 2^n \\det(A)$: for $2 \\times 2$ multiply by $4$, for $3 \\times 3$ by $8$, for $4 \\times 4$ by $16$.",
      ],
    },
    {
      id: "det-cramer-geo",
      category: "determinant",
      section: "§3.3",
      title: "Cramer's Rule, Triangle Area & 3D Box Volume",
      shortLabel: "Cramer & Volumes",
      summary: "Solve for any single xₖ by pasting b into Column k of A, and compute 2D areas and 3D volumes directly with |det|.",
      tags: ["cramer", "cramers rule", "area", "triangle", "volume", "box", "parallelepiped", "vertices", "shifted", "5.3"],
      tryMode: "determinant",
      tryTab: "cramer",
      drillKind: "det3",
      intuition: "Cramer's Rule lets you find ONE variable $x_k$ of $Ax = b$ without solving for the rest. Geometrically, $|\\det|$ measures the exact area of a 2D parallelogram or volume of a 3D box.",
      steps: [
        {
          heading: "Cramer's Rule: Erase Column k, paste b",
          text: "Form matrix $B_k$ by replacing Column $k$ of $A$ with vector $b$. Then $x_k = \\det(B_k) / \\det(A)$:",
          math: [
            R`\begin{bmatrix} 2 & 1 \\ 1 & 3 \end{bmatrix} \begin{bmatrix} x_1 \\ x_2 \end{bmatrix} = \begin{bmatrix} 5 \\ 10 \end{bmatrix} \implies \det(A) = 5`,
            R`x_1 = \frac{\det\begin{bmatrix} \mathbf{5} & 1 \\ \mathbf{10} & 3 \end{bmatrix}}{5} = \frac{5}{5} = 1, \qquad x_2 = \frac{\det\begin{bmatrix} 2 & \mathbf{5} \\ 1 & \mathbf{10} \end{bmatrix}}{5} = \frac{15}{5} = 3`,
          ],
        },
        {
          heading: "2D Triangle Area & 3D Box Volume (Shift to Origin!)",
          text: "If vertices do not start at $(0,0)$, ALWAYS subtract the first vertex $P_1$ (or base corner $O$) to get the edge vectors first:",
          math: [
            R`\text{Triangle } P_1(2,1),\, P_2(3,4),\, P_3(0,5):\quad e_1 = (1,3),\; e_2 = (-2,4) \implies \text{Area} = \frac{1}{2}\left|\det\begin{bmatrix} 1 & 3 \\ -2 & 4 \end{bmatrix}\right| = \frac{10}{2} = 5`,
            R`\text{3D Box with base } O \text{ and adjacent corners } A, B, C:\quad \text{Volume} = \left|\det\begin{bmatrix} A - O \\ B - O \\ C - O \end{bmatrix}\right|`,
          ],
        },
      ],
      rules: [
        "Cramer's Rule only works when $\\det(A) \\neq 0$.",
        "Triangle area divides by $2$ ($|\\det|/2$); parallelogram area and 3D box volume do NOT divide by $2$.",
      ],
    },

    // =========================================================================
    // ELIMINATION & LU (§2.2, §2.3, §2.6, §2.7)
    // =========================================================================
    {
      id: "elim-lu",
      category: "elimination",
      section: "§2.6",
      title: "Gaussian Elimination & A = LU Factorization",
      shortLabel: "A = LU",
      summary: "Eliminate A to upper triangular U and record each multiplier ℓᵢⱼ directly into unit lower triangular L.",
      tags: ["lu", "elimination", "factorization", "multiplier", "pivots", "lower triangular", "upper triangular", "2.6"],
      tryMode: "elimination",
      drillKind: "lu3",
      intuition: "Instead of throwing away your elimination steps, $A = LU$ stores the entire recipe: $L$ holds the multipliers you used (with $1$s on the diagonal) and $U$ is the finished upper-triangular result.",
      steps: [
        {
          heading: "Step 1: Eliminate downward and record each multiplier ℓᵢⱼ",
          text: "To clear entry $(i, j)$ using pivot $p$ in row $j$, compute $\\ell_{ij} = (\\text{entry}) / (\\text{pivot})$ and apply $R_i \\leftarrow R_i - \\ell_{ij} R_j$:",
          math: [
            R`A = \begin{bmatrix} 1 & 2 & 1 \\ 2 & 5 & 2 \\ 1 & 3 & 2 \end{bmatrix} \xrightarrow{\substack{\ell_{21}=2 \\ \ell_{31}=1}} \begin{bmatrix} 1 & 2 & 1 \\ 0 & 1 & 0 \\ 0 & 1 & 1 \end{bmatrix} \xrightarrow{\ell_{32}=1} \begin{bmatrix} 1 & 2 & 1 \\ 0 & 1 & 0 \\ 0 & 0 & 1 \end{bmatrix} = U`,
          ],
        },
        {
          heading: "Step 2: Drop multipliers straight into L (no sign flip!)",
          text: "Even though you subtracted $\\ell_{ij} R_j$ during elimination, $L$ stores $+\\ell_{ij}$ so $L U$ rebuilds $A$:",
          math: [
            R`L = \begin{bmatrix} 1 & 0 & 0 \\ \ell_{21} & 1 & 0 \\ \ell_{31} & \ell_{32} & 1 \end{bmatrix} = \begin{bmatrix} 1 & 0 & 0 \\ 2 & 1 & 0 \\ 1 & 1 & 1 \end{bmatrix}, \qquad L U = A`,
          ],
        },
      ],
      rules: [
        "$L$ always has $1$s on its main diagonal and $0$s strictly above the diagonal.",
        "Multipliers go into $L$ with the exact same sign as $\\ell_{ij} = (\\text{entry})/(\\text{pivot})$ — do NOT negate them.",
      ],
    },
    {
      id: "elim-palu",
      category: "elimination",
      section: "§2.7",
      title: "Row Exchanges & PA = LU Factorization",
      shortLabel: "PA = LU",
      summary: "Handle zero pivots by recording row swaps in permutation matrix P so PA = LU eliminates cleanly.",
      tags: ["palu", "pa=lu", "permutation", "row swap", "row exchange", "zero pivot", "factorization", "hw3", "2.7"],
      tryMode: "elimination",
      drillKind: "palu3",
      intuition: "A pivot can never be $0$. When a $0$ lands in a pivot spot, swap that row with a non-zero row below it and apply the exact same swap to the identity matrix $I$ to build $P$.",
      steps: [
        {
          heading: "Step 1: Swap rows to fix the zero pivot and record it in P",
          text: "Start with $P = I$. Every time you swap two rows of $A$, swap those same two rows of $P$:",
          math: [
            R`A = \begin{bmatrix} \mathbf{0} & 1 & 1 \\ 1 & 0 & 1 \\ 2 & 3 & 4 \end{bmatrix} \xrightarrow{R_1 \leftrightarrow R_2} P = \begin{bmatrix} 0 & 1 & 0 \\ 1 & 0 & 0 \\ 0 & 0 & 1 \end{bmatrix}, \quad PA = \begin{bmatrix} 1 & 0 & 1 \\ 0 & 1 & 1 \\ 2 & 3 & 4 \end{bmatrix}`,
          ],
        },
        {
          heading: "Step 2: Eliminate PA normally to get L and U",
          text: "With $\\ell_{21} = 0$, $\\ell_{31} = 2$, and $\\ell_{32} = 3$:",
          math: [
            R`\underbrace{\begin{bmatrix} 0 & 1 & 0 \\ 1 & 0 & 0 \\ 0 & 0 & 1 \end{bmatrix}}_{P} \underbrace{\begin{bmatrix} 0 & 1 & 1 \\ 1 & 0 & 1 \\ 2 & 3 & 4 \end{bmatrix}}_{A} = \underbrace{\begin{bmatrix} 1 & 0 & 0 \\ 0 & 1 & 0 \\ 2 & 3 & 1 \end{bmatrix}}_{L} \underbrace{\begin{bmatrix} 1 & 0 & 1 \\ 0 & 1 & 1 \\ 0 & 0 & -1 \end{bmatrix}}_{U}`,
          ],
        },
      ],
      rules: [
        "CRITICAL EXAM TRAP: If a row swap happens AFTER Column 1 (e.g. a zero appears at $(2,2)$), you MUST also swap the already-recorded multipliers in $L$ for those two rows (to the left of the diagonal).",
        "Multiple valid choices of $P$ can exist (e.g. swapping $R_1 \\leftrightarrow R_2$ vs $R_1 \\leftrightarrow R_3$). Any valid permutation $P$ with unit lower $L$, upper $U$, and $PA = LU$ is correct.",
      ],
    },
    {
      id: "elim-ldl",
      category: "elimination",
      section: "§2.7",
      title: "Symmetric Factorization S = L D Lᵀ",
      shortLabel: "S = LDLᵀ",
      summary: "For symmetric matrices (S = Sᵀ), pull the pivots out of U into diagonal matrix D — the remaining upper factor automatically becomes Lᵀ.",
      tags: ["ldl", "ldlt", "symmetric", "diagonal", "pivots", "tridiagonal", "factorization", "hw3", "2.7"],
      tryMode: "elimination",
      drillKind: "ldl3",
      intuition: "Symmetry cuts your work in half. Do normal elimination $S \\to U$ to find $L$ and the pivots $D$. Dividing each row of $U$ by its pivot automatically produces $L^T$.",
      steps: [
        {
          heading: "Step 1: Regular elimination S → U (save multipliers in L)",
          text: "Eliminate the symmetric matrix normally without row swaps:",
          math: [
            R`S = \begin{bmatrix} 2 & -1 & 0 \\ -1 & 2 & -1 \\ 0 & -1 & 2 \end{bmatrix} \xrightarrow{\ell_{21} = -\frac{1}{2}} \begin{bmatrix} 2 & -1 & 0 \\ 0 & \frac{3}{2} & -1 \\ 0 & -1 & 2 \end{bmatrix} \xrightarrow{\ell_{32} = -\frac{2}{3}} \begin{bmatrix} 2 & -1 & 0 \\ 0 & \frac{3}{2} & -1 \\ 0 & 0 & \frac{4}{3} \end{bmatrix} = U`,
          ],
        },
        {
          heading: "Step 2: Read off L, diagonal D, and transpose L for Lᵀ",
          text: "Copy the pivots of $U$ into $D$ and transpose $L$ for $L^T$:",
          math: [
            R`S = \underbrace{\begin{bmatrix} 1 & 0 & 0 \\ -\frac{1}{2} & 1 & 0 \\ 0 & -\frac{2}{3} & 1 \end{bmatrix}}_{L} \underbrace{\begin{bmatrix} 2 & 0 & 0 \\ 0 & \frac{3}{2} & 0 \\ 0 & 0 & \frac{4}{3} \end{bmatrix}}_{D} \underbrace{\begin{bmatrix} 1 & -\frac{1}{2} & 0 \\ 0 & 1 & -\frac{2}{3} \\ 0 & 0 & 1 \end{bmatrix}}_{L^T}`,
          ],
        },
      ],
      rules: [
        "Only works when $S = S^T$ (symmetric) and no row exchanges are required.",
        "Fast self-check: multiplying $D L^T$ must give back your exact $U$.",
      ],
    },
    {
      id: "elim-triangular",
      category: "elimination",
      section: "§2.2, §2.6",
      title: "Forward & Backward Substitution (Lc = Pb, Ux = c)",
      shortLabel: "Triangular solve",
      summary: "Solve Ax = b in two fast triangular passes once you have PA = LU, without ever computing A⁻¹.",
      tags: ["backward substitution", "forward substitution", "triangular", "ux=c", "lc=b", "solve", "system", "2.2", "2.6"],
      tryMode: "elimination",
      drillKind: "lu3",
      intuition: "Once $PA = LU$ is known, $PA x = Pb$ becomes $L(Ux) = Pb$. Split it into two easy triangular systems: solve $Lc = Pb$ top-to-bottom, then $Ux = c$ bottom-to-top.",
      steps: [
        {
          heading: "Step 1: Forward substitution Lc = Pb (top to bottom)",
          text: "Start at Row 1 to get $c_1$, substitute into Row 2 for $c_2$, and continue downward:",
          math: [
            R`c_1 = (Pb)_1, \qquad c_2 = (Pb)_2 - \ell_{21} c_1, \qquad c_3 = (Pb)_3 - \ell_{31} c_1 - \ell_{32} c_2`,
          ],
        },
        {
          heading: "Step 2: Backward substitution Ux = c (bottom to top)",
          text: "Start at the bottom row (only 1 unknown $x_n$), divide by its pivot, and plug upward:",
          math: [
            R`\begin{bmatrix} 2 & 1 \\ 0 & 3 \end{bmatrix} \begin{bmatrix} x_1 \\ x_2 \end{bmatrix} = \begin{bmatrix} 5 \\ 6 \end{bmatrix} \implies x_2 = \frac{6}{3} = 2, \quad x_1 = \frac{5 - 1(2)}{2} = \frac{3}{2}`,
          ],
        },
      ],
      rules: [
        "Always apply $P$ to the right-hand side $b$ first ($Pb$) before solving $Lc = Pb$.",
        "Quick sanity check: plug $x$ back into $Ax = b$ to verify every equation.",
      ],
    },
    {
      id: "elim-elementary",
      category: "elimination",
      section: "§2.3",
      title: "Elementary Matrices Eᵢⱼ & Combined Elimination M",
      shortLabel: "Elementary Eᵢⱼ",
      summary: "Represent every row operation as left-multiplication by Eᵢⱼ, invert Eᵢⱼ by flipping one sign, and see why L is cleaner than M = E₃₂E₃₁E₂₁.",
      tags: ["elementary", "e21", "e31", "e32", "elimination matrix", "m", "ma=u", "inverse of e", "cross terms", "2.3"],
      tryMode: "elimination",
      intuition: "Every single row operation $R_i \\leftarrow R_i - \\ell R_j$ is equivalent to multiplying $A$ on the LEFT by an elementary matrix $E_{ij}$ built by doing that exact row op to $I$.",
      steps: [
        {
          heading: "How to write Eᵢⱼ and its instant inverse Eᵢⱼ⁻¹",
          text: "Put $-\\ell$ in row $i$, column $j$ of $I$. To undo subtracting $\\ell R_j$, you add $\\ell R_j$ — so $E_{ij}^{-1}$ simply flips $-\\ell$ to $+\\ell$:",
          math: [
            R`R_2 \leftarrow R_2 - 3R_1:\qquad E_{21} = \begin{bmatrix} 1 & 0 & 0 \\ -3 & 1 & 0 \\ 0 & 0 & 1 \end{bmatrix}, \qquad E_{21}^{-1} = \begin{bmatrix} 1 & 0 & 0 \\ +3 & 1 & 0 \\ 0 & 0 & 1 \end{bmatrix}`,
          ],
        },
        {
          heading: "Why L is cleaner than M = E₃₂ E₃₁ E₂₁",
          text: "Multiplying in forward order ($M = E_{32} E_{31} E_{21}$) causes multipliers to collide into extra cross-terms. Multiplying in reverse order ($L = E_{21}^{-1} E_{31}^{-1} E_{32}^{-1}$) drops each multiplier cleanly into its own slot:",
          math: [
            R`M A = U \;\; (M = E_{32} E_{31} E_{21}) \qquad \Longleftrightarrow \qquad A = L U \;\; (L = M^{-1} = E_{21}^{-1} E_{31}^{-1} E_{32}^{-1})`,
          ],
        },
      ],
      rules: [
        "Left-multiplying ($EA$) performs ROW operations; right-multiplying ($AE$) performs COLUMN operations.",
        "Always read products right-to-left: in $E_{32} E_{31} E_{21} A$, $E_{21}$ acts on $A$ first.",
      ],
    },

    // =========================================================================
    // INVERSES (§2.5, §3.3)
    // =========================================================================
    {
      id: "inv-gauss-jordan",
      category: "inverse",
      section: "§2.5",
      title: "Gauss-Jordan Elimination [A | I] → [I | A⁻¹]",
      shortLabel: "Gauss-Jordan [A|I]",
      summary: "Glue the identity matrix I to the right of A and row-reduce the left side all the way to I; the right side becomes A⁻¹.",
      tags: ["inverse", "gauss-jordan", "gauss jordan", "augmented", "a^-1", "3x3", "singular", "2.5"],
      tryMode: "inverse",
      tryTab: "gj",
      drillKind: "inv3",
      intuition: "Whatever sequence of row operations turns $A$ into $I$ is multiplying on the left by $A^{-1}$. Doing those exact same row operations to $I$ automatically produces $A^{-1} I = A^{-1}$.",
      steps: [
        {
          heading: "Phase 1 (Forward) & Phase 2 (Backward + Scale)",
          text: "Eliminate downward below every pivot to get $U$, then clear upward above every pivot and scale each pivot row to $1$:",
          math: [
            R`\left[\begin{array}{cc|cc} 1 & 2 & 1 & 0 \\ 3 & 7 & 0 & 1 \end{array}\right] \xrightarrow{R_2 - 3R_1} \left[\begin{array}{cc|cc} 1 & 2 & 1 & 0 \\ 0 & 1 & -3 & 1 \end{array}\right] \xrightarrow{R_1 - 2R_2} \left[\begin{array}{cc|cc} 1 & 0 & 7 & -2 \\ 0 & 1 & -3 & 1 \end{array}\right]`,
            R`\implies A^{-1} = \begin{bmatrix} 7 & -2 \\ -3 & 1 \end{bmatrix}, \qquad A A^{-1} = I`,
          ],
        },
      ],
      rules: [
        "If an entire row on the left becomes all zeros, STOP — $A$ is singular ($\\det = 0$) and has NO inverse.",
        "Always check at least one row $\\cdot$ column of $A A^{-1} = I$ to catch sign slips.",
      ],
    },
    {
      id: "inv-formulas",
      category: "inverse",
      section: "§2.5",
      title: "2×2 Formula, Reverse-Order U⁻¹L⁻¹P & Substitution",
      shortLabel: "2×2 & U⁻¹L⁻¹",
      summary: "Instant 2×2 inverse shortcut, socks-and-shoes order reversal (AB)⁻¹ = B⁻¹A⁻¹, and symbolic Ax = c.",
      tags: ["2x2", "inverse", "formula", "ad-bc", "socks and shoes", "reverse order", "lu inverse", "substitution", "2.5"],
      tryMode: "inverse",
      tryTab: "lu",
      drillKind: "inv2",
      intuition: "Never run full Gauss-Jordan on a $2 \\times 2$ matrix. And when you already have $PA = LU$, invert the easy triangular pieces in reverse order.",
      steps: [
        {
          heading: "1. The 2×2 closed-form shortcut",
          text: "Swap the main diagonal ($a \\leftrightarrow d$), negate the off-diagonal ($-b, -c$), and divide by $\\det(A) = ad - bc$:",
          math: [
            R`A = \begin{bmatrix} a & b \\ c & d \end{bmatrix} \implies A^{-1} = \frac{1}{ad - bc} \begin{bmatrix} d & -b \\ -c & a \end{bmatrix}`,
          ],
        },
        {
          heading: "2. Socks-and-shoes order reversal: (AB)⁻¹ = B⁻¹ A⁻¹",
          text: "To undo putting on socks then shoes, take off shoes first then socks! So $PA = LU$ reverses cleanly:",
          math: [
            R`A = L U \implies A^{-1} = U^{-1} L^{-1}, \qquad P A = L U \implies A^{-1} = U^{-1} L^{-1} P`,
          ],
        },
        {
          heading: "3. Symbolic substitution Ax = c",
          text: "Solve $Ax = c$ for $x_1, \\dots, x_n$ in terms of $c_1, \\dots, c_n$; the coefficients of $c$ read off the exact rows of $A^{-1}$:",
          math: [
            R`\begin{cases} x_1 + 2x_2 = c_1 \\ x_2 = c_2 \end{cases} \implies \begin{cases} x_1 = c_1 - 2c_2 \\ x_2 = c_2 \end{cases} \implies A^{-1} = \begin{bmatrix} 1 & -2 \\ 0 & 1 \end{bmatrix}`,
          ],
        },
      ],
      rules: [
        "When $A$ has integer entries, $A^{-1}$ has ALL integer entries if and only if $\\det(A) = \\pm 1$.",
        "Forgetting to reverse the order ($(AB)^{-1} \\neq A^{-1} B^{-1}$) is one of the most common exam mistakes.",
      ],
    },
    {
      id: "inv-cofactor",
      category: "inverse",
      section: "§3.3",
      title: "Cofactor Inverse A⁻¹ = Cᵀ / det(A) & Single-Entry Trick",
      shortLabel: "Cofactor A⁻¹",
      summary: "Compute the entire inverse via transposed cofactors — or grab ANY single entry (A⁻¹)ᵢⱼ in seconds without inverting A.",
      tags: ["cofactor", "adjugate", "adjoint", "inverse", "single entry", "transpose", "c_ji", "5.3", "3.3"],
      tryMode: "inverse",
      tryTab: "cof",
      drillKind: "inv3",
      intuition: "The cofactor formula $A^{-1} = \\frac{1}{\\det A} C^T$ is unbeatable when an exam asks for ONLY ONE entry of $A^{-1}$ (like Row 2, Col 3) — you only compute ONE $2 \\times 2$ minor!",
      steps: [
        {
          heading: "Watch the TRANSPOSED indices: (A⁻¹)ᵢⱼ = Cⱼᵢ / det(A)",
          text: "Because of the transpose $C^T$, entry $(\\text{Row } i, \\text{Col } j)$ of $A^{-1}$ comes from cofactor $C_{j,i}$ — meaning you cross out Row $j$ and Column $i$ of $A$ (swapped!):",
          math: [
            R`A^{-1} = \frac{1}{\det A}\, C^T, \qquad (A^{-1})_{i,j} = \frac{C_{j,i}}{\det A} = \frac{(-1)^{j+i} \det(M_{j,i})}{\det A}`,
            R`\text{Example: to find } (A^{-1})_{2,3}, \text{ cross out Row } \mathbf{3} \text{ and Col } \mathbf{2} \text{ of } A,\text{ apply } (-1)^{3+2} = -1,\text{ divide by }\det A.`,
          ],
        },
      ],
      rules: [
        "NEVER forget the transpose $C^T$ — crossing out Row $i$ & Col $j$ instead of Row $j$ & Col $i$ gives the transpose of the right answer.",
        "Use MatrixLab's Inverse Finder → Cofactor $C^T / \\det(A)$ tab and click any cell of $A^{-1}$ to watch the transposed cross-out live.",
      ],
    },
    {
      id: "inv-invertible-checklist",
      category: "inverse",
      section: "§2.5, §3.1, §4.2",
      title: "Invertible vs Singular: 8-Way Equivalence Checklist",
      shortLabel: "Invertible vs Singular",
      summary: "All 8 equivalent conditions for an n×n square matrix to be invertible — and the fastest ways to prove a matrix is singular.",
      tags: ["singular", "invertible", "nonsingular", "full rank", "equivalence", "checklist", "witness", "ax=0", "det=0", "2.5"],
      tryMode: "inverse",
      intuition: "For an $n \\times n$ square matrix $A$, being invertible is an all-or-nothing property: if ANY ONE of the 8 statements below is true, ALL 8 are automatically true.",
      steps: [
        {
          heading: "The 8 equivalent statements (all true together, or all false together)",
          text: "Almost every conceptual True/False exam question comes straight from this list:",
          math: [
            R`\begin{aligned}
            &\text{1. } A^{-1} \text{ exists } (A A^{-1} = A^{-1} A = I) && \text{5. Only } x = 0 \text{ solves } Ax = 0 \; (N(A) = \{0\}) \\
            &\text{2. } \det(A) \neq 0 && \text{6. } Ax = b \text{ has a unique solution for every } b \\
            &\text{3. Full set of } n \text{ non-zero pivots} && \text{7. Columns are independent and span } \mathbb{R}^n \\
            &\text{4. Rank } r = n \text{ (nullity } 0\text{)} && \text{8. Reduced row echelon form is } R = I
            \end{aligned}`,
          ],
        },
        {
          heading: "How to prove a matrix is SINGULAR in 1 line",
          text: "Show ANY failure: $\\det(A) = 0$, a zero row in $U$, or exhibit ONE non-zero witness vector $x \\neq 0$ with $Ax = 0$:",
          math: [
            R`A = \begin{bmatrix} 1 & 2 \\ 2 & 4 \end{bmatrix}, \quad x = \begin{bmatrix} -2 \\ 1 \end{bmatrix} \neq 0 \implies A x = \begin{bmatrix} 0 \\ 0 \end{bmatrix} \implies A \text{ is singular!}`,
          ],
        },
      ],
      rules: [
        "Only SQUARE matrices can have a two-sided inverse $A^{-1}$.",
        "If $A$ and $B$ are both invertible, then $AB$ is invertible with $(AB)^{-1} = B^{-1} A^{-1}$.",
      ],
    },

    // =========================================================================
    // COLUMN SPACE & NULLSPACE (§4.1 – §4.2)
    // =========================================================================
    {
      id: "subspaces-col-null",
      category: "subspaces",
      section: "§4.1–4.2",
      title: "Column Space C(A), Nullspace N(A), RREF R & Rank",
      shortLabel: "C(A), N(A) & RREF",
      summary: "Reduce rectangular A → U → R to find rank r, nullity n − r, basis for C(A), and every special solution in N(A).",
      tags: ["subspace", "column space", "nullspace", "null space", "rref", "rank", "nullity", "pivot columns", "free variables", "special solution", "4.1", "4.2"],
      tryMode: "subspaces",
      drillKind: "null2x3",
      intuition: "For an $m \\times n$ matrix $A$, row operations preserve the nullspace $N(A) = N(U) = N(R)$, but they CHANGE the column space. Read $N(A)$ off RREF $R$, and take $C(A)$ from the ORIGINAL columns of $A$.",
      steps: [
        {
          heading: "Step 1: Reduce A → U (echelon) → R (reduced row echelon)",
          text: "Scale every pivot to $1$ and clear above AND below every pivot:",
          math: [
            R`A = \begin{bmatrix} 1 & 2 & 2 & 4 \\ 1 & 2 & 3 & 6 \\ 0 & 0 & 1 & 2 \end{bmatrix} \longrightarrow R = \begin{bmatrix} \mathbf{1} & 2 & 0 & 0 \\ 0 & 0 & \mathbf{1} & 2 \\ 0 & 0 & 0 & 0 \end{bmatrix} \quad (r = 2,\; n - r = 2)`,
          ],
        },
        {
          heading: "Step 2: Basis for C(A) ⊆ ℝᵐ and instant RREF read-off for N(A) ⊆ ℝⁿ",
          text: "For $C(A)$, grab the ORIGINAL pivot columns of $A$ (Cols 1 & 3). For $N(A)$, set one free variable $= 1$ (others $= 0$) and negate the pivot entries in that free column of $R$:",
          math: [
            R`C(A) = \operatorname{span}\left\{ \begin{bmatrix} 1 \\ 1 \\ 0 \end{bmatrix},\; \begin{bmatrix} 2 \\ 3 \\ 1 \end{bmatrix} \right\}, \qquad N(A) = \operatorname{span}\left\{ s_1 = \begin{bmatrix} -2 \\ 1 \\ 0 \\ 0 \end{bmatrix},\; s_2 = \begin{bmatrix} 0 \\ 0 \\ -2 \\ 1 \end{bmatrix} \right\}`,
          ],
        },
      ],
      rules: [
        "Counting theorem: $\\text{rank } r + \\text{nullity } (n - r) = n$ (total columns).",
        "Ambient spaces: $C(A) \\subseteq \\mathbb{R}^m$ (rows), while $N(A) \\subseteq \\mathbb{R}^n$ (columns).",
        "NEVER take columns of $U$ or $R$ as a basis for $C(A)$ — always go back to the original columns of $A$.",
      ],
    },
    {
      id: "subspaces-axb",
      category: "subspaces",
      section: "§2.1, §4.2–4.3",
      title: "Complete Solution to Ax = b: xₚ + xₙ, Conditions on b & 4 Rank Cases",
      shortLabel: "Solvability & Ax = b",
      summary: "Solve any rectangular or singular system Ax = b via [A | b] → [R | d], find symbolic solvability conditions on (b₁, b₂, b₃), and classify all 4 Rank Cases (0, 1, or ∞ solutions).",
      tags: ["ax=b", "solvable", "no solution", "infinite solutions", "unique solution", "particular", "xp", "xn", "complete solution", "consistent", "rank cases", "full row rank", "full column rank", "b1 b2 b3", "condition", "rref", "stop at u", "2.1", "4.2", "4.3"],
      tryMode: "rref",
      tryTab: "solution",
      drillKind: "axb_complete",
      intuition: "$Ax = b$ has a solution if and only if $b \\in C(A)$. Every solution is $x = x_p + x_n$: one particular starting point $x_p$ that hits $b$ ($Ax_p = b$), plus all nullspace directions $x_n = c_1 s_1 + c_2 s_2 + \\dots$ that add $0$ ($Ax_n = 0$). Geometrically, $x_p$ shifts the nullspace away from the origin (so the solution set is NOT a subspace when $b \\neq 0$).",
      steps: [
        {
          heading: "1. The 4-Step Recipe on [A | b] → [R | d]",
          text: "Glue $b$ onto $A$ and do row operations to both sides until you reach RREF $[R \\mid d]$ (circle each pivot, and ONLY clear above circled pivots — never touch free columns):",
          math: [
            R`\begin{aligned}
            &\text{Step 1 (Zero rows):} && \text{Any } [0\;\dots\;0 \mid \text{nonzero}] \implies \mathbf{0 = \text{nonzero} \;\Rightarrow\; \text{NO SOLUTION. Stop!}} \\
            &\text{Step 2 (Find } x_p\text{):} && \text{Set ALL free variables} = 0 \implies \text{drop } d_1,\dots,d_r \text{ straight into the pivot slots.} \\
            &\text{Step 3 (Find } s_1, s_2,\dots\text{):} && \text{Replace } d \text{ with } 0,\text{ set free vars } (1,0),(0,1),\dots,\text{ flip signs across } = 0. \\
            &\text{Step 4 (Combine):} && x_{\text{complete}} = x_p + c_1 s_1 + c_2 s_2 + \cdots \quad (\text{keep different constants } c_1, c_2!)
            \end{aligned}`,
          ],
        },
        {
          heading: "2. Worked 3×3 Example (Zero Fractions)",
          text: "Why free $= 0$ for $x_p$ vs free $= 1$ for $s$? For $x_p$, any free value works, so $0$ is the cleanest starting point. For $s$ (where right side is $0$), setting free $= 0$ would collapse the vector to $0$, so we pick $1$ to get a real direction arrow:",
          math: [
            R`\left[\begin{array}{ccc|c} 1 & 1 & -1 & 3 \\ 2 & 3 & -1 & 8 \\ 1 & 3 & 1 & 7 \end{array}\right]
            \xrightarrow{\text{elim. to } [R\mid d]}
            \left[\begin{array}{ccc|c} \mathbf{1} & 0 & -2 & 1 \\ 0 & \mathbf{1} & 1 & 2 \\ 0 & 0 & 0 & 0 \end{array}\right]`,
            R`x_3 = 0 \Rightarrow x_p = \begin{bmatrix} 1 \\ 2 \\ 0 \end{bmatrix}, \qquad
            Rx = 0,\; x_3 = 1 \Rightarrow s = \begin{bmatrix} 2 \\ -1 \\ 1 \end{bmatrix} \implies
            x = \begin{bmatrix} 1 \\ 2 \\ 0 \end{bmatrix} + c\begin{bmatrix} 2 \\ -1 \\ 1 \end{bmatrix}`,
          ],
        },
        {
          heading: "3. Symbolic b = (b₁, b₂, b₃)ᵀ Solvability Conditions (Stop at U!)",
          text: "When $b$ has letters $(b_1, b_2, b_3)$, do forward elimination ONLY to $[U \\mid c]$ (backward elimination never changes a zero row!). Every all-zero row on the left forces the right-hand expression to equal $0$:",
          math: [
            R`\left[\begin{array}{ccc|c} 1 & 2 & -2 & b_1 \\ 2 & 5 & -4 & b_2 \\ 4 & 9 & -8 & b_3 \end{array}\right]
            \xrightarrow{\substack{R_2 - 2R_1 \\ R_3 - 4R_1 \\ R_3 - R_2}}
            \left[\begin{array}{ccc|c} 1 & 2 & -2 & b_1 \\ 0 & 1 & 0 & b_2 - 2b_1 \\ 0 & 0 & 0 & b_3 - b_2 - 2b_1 \end{array}\right]`,
            R`\text{Condition for } b \in C(A): \quad b_3 - b_2 - 2b_1 = 0 \iff b_3 = 2b_1 + b_2`,
          ],
        },
        {
          heading: "4. The 4 Rank Cases (2 Switches: Zero Rows & Free Columns)",
          text: "For an $m \\times n$ matrix ($m$ rows, $n$ cols) with rank $r$: check **zero rows** $= m - r$ (controls whether $0$ solutions is possible) and **free cols** $= n - r$ (controls whether solutions are $1$ or $\\infty$):",
          math: [
            R`\begin{array}{l|c|c|c|l}
            \textbf{Case} & \textbf{Rank } r & \textbf{Zero rows } (m-r) & \textbf{Free cols } (n-r) & \textbf{Solutions to } Ax=b \\ \hline
            \text{1. Full rank (square)} & r = m = n & 0 & 0 & \textbf{Always } 1 \text{ (unique)} \\
            \text{2. Full column rank (tall)} & r = n < m & > 0 & 0 & \textbf{0 or 1} \\
            \text{3. Full row rank (wide)} & r = m < n & 0 & > 0 & \textbf{Always } \infty \\
            \text{4. Rank deficient (any)} & r < m,\; r < n & > 0 & > 0 & \textbf{0 or } \infty
            \end{array}`,
          ],
        },
        {
          heading: "5. Exam Time-Saver: Stop at U vs Go to R",
          text: "Don't waste time doing backward elimination when you don't need it:",
          math: [
            R`\begin{aligned}
            &\textbf{Stop at } U\text{ (forward only):} && \text{Condition on } (b_1, b_2, b_3),\; b \in C(A),\; \text{rank } r,\; \det(A),\; A = LU. \\
            &\textbf{Go to } R\text{ (full RREF):} && \text{Asked for } R,\; \text{nullspace } s\text{-vectors},\; \text{complete } x = x_p + x_n,\; A^{-1}.
            \end{aligned}`,
          ],
        },
      ],
      rules: [
        "3-Second Exam Check for symbolic b conditions: EVERY column of A must satisfy your equation (plug Col 1 into c₁b₁ + c₂b₂ + c₃b₃ and confirm you get 0!).",
        "2-Second Exam Check for s-vectors: dot your s with Row 1 of the original A — if it is not 0, you missed a sign flip!",
        "A square n×n matrix can ONLY be Case 1 (Always 1, when det A ≠ 0) or Case 4 (0 or ∞, when det A = 0) — NEVER Case 2 or Case 3.",
        "Cramer's Rule and x = A⁻¹b ONLY work in Case 1 (square and invertible, det A ≠ 0). For all other cases, use [A | b] elimination.",
        "Unknown parameter problems (Slide 32 & 40): for unknown d in b, eliminate [A | b] → [U | c] and set the zero row's right side = 0; for unknown q inside A, eliminate A → U and set the (3, 3) pivot = 0 (then plug it in to finish RREF without starting over!).",
      ],
    },
    {
      id: "vec-independence-basis",
      category: "subspaces",
      section: "§3.4, §4.1–4.4",
      title: "Subspaces, Linear Independence, Span, Basis & Dimension",
      shortLabel: "Subspaces & Basis",
      summary: "Test subspaces, check linear independence with pivots and instant shortcuts, find bases & dimensions for C(A), C(Aᵀ), and N(A), and complete a basis for ℝ³.",
      tags: ["subspace", "independent", "dependent", "linearly independent", "span", "basis", "dimension", "row space", "column space", "nullspace", "complete basis", "origin", "vector space", "3.4", "4.1", "4.2", "4.4"],
      tryMode: "subspaces",
      drillKind: "basis_3spaces",
      intuition: "A basis is the minimum 'starter kit' of vectors (like North, East, Up in $\\mathbb{R}^3$) that builds EVERY vector in the space with ZERO wasted/redundant vectors. Dimension is simply the count of vectors in that starter kit.",
      steps: [
        {
          heading: "1. Subspace test (always check 0 FIRST!)",
          text: "A subset $S \\subseteq \\mathbb{R}^n$ is a valid subspace if and only if it is a flat sheet through the origin:",
          math: [
            R`\text{(1) } 0 \in S, \qquad \text{(2) } v, w \in S \implies v + w \in S, \qquad \text{(3) } v \in S \implies c v \in S \; (\forall c \in \mathbb{R})`,
          ],
        },
        {
          heading: "2. Testing Linear Independence (Glue Vectors into Matrix A)",
          text: "Put $v_1, \\dots, v_n$ side-by-side as the **columns** of $A$ ($m$ rows = entries per vector, $n$ cols = number of vectors) and eliminate to $U$:",
          math: [
            R`\begin{aligned}
            &\text{Independent} && \iff \text{NO free columns } (r = n,\; \text{only } x = 0 \text{ solves } Ax = 0). \\
            &\text{Dependent} && \iff \text{at least 1 free column } (r < n,\; Ax = 0 \text{ has a non-zero } s).
            \end{aligned}`,
            R`\text{Instant traps: } \;\; n > m \text{ (cols} > \text{rows)} \implies \text{DEPENDENT!} \qquad 0 \in \{v_i\} \implies \text{DEPENDENT!}`,
          ],
        },
        {
          heading: "3. The 3 Fundamental Matrix Bases & Dimensions",
          text: "For any $m \\times n$ matrix $A$ with rank $r$: **row operations preserve the Row Space** $C(A^T)$, but **change the Column Space** $C(A)$!",
          math: [
            R`\begin{array}{l|c|l|c}
            \textbf{Subspace} & \textbf{Lives in} & \textbf{Exact Basis} & \textbf{Dimension} \\ \hline
            \text{Column space } C(A) & \mathbb{R}^m \text{ (rows)} & r \text{ ORIGINAL pivot columns of } A \text{ (never } U\text{!)} & r \\
            \text{Row space } C(A^T) & \mathbb{R}^n \text{ (cols)} & r \text{ non-zero rows of } U \text{ or } R & r \\
            \text{Nullspace } N(A) & \mathbb{R}^n \text{ (cols)} & n - r \text{ special solutions } s_1, \dots, s_{n-r} \text{ from } R & n - r
            \end{array}`,
          ],
        },
        {
          heading: "4. Why C(Aᵀ) Uses U/R While C(A) Must Use Original A",
          text: "Watch one tiny $2 \\times 2$ row operation: the row `(1, 2)` stays identical, while the column rotates from `[1, 2]ᵀ` to `[1, 0]ᵀ`!",
          math: [
            R`A = \begin{bmatrix} 1 & 2 \\ 2 & 4 \end{bmatrix} \xrightarrow{R_2 - 2R_1} U = \begin{bmatrix} 1 & 2 \\ 0 & 0 \end{bmatrix}
            \implies C(A^T) = C(U^T) = \operatorname{span}\{(1,2)\},\;\; C(A) \neq C(U)`,
          ],
        },
        {
          heading: "5. Basis for ℝⁿ, Completing a Basis & Invertible AV Theorem",
          text: "In $\\mathbb{R}^3$: 1 pivot = line ($\\dim 1$), 2 pivots = plane ($\\dim 2$), 3 pivots = full basis for $\\mathbb{R}^3$ ($\\dim 3$):",
          math: [
            R`\text{Basis for } \mathbb{R}^n \iff \text{EXACTLY } n \text{ vectors AND } \det(A) \neq 0 \text{ (invertible)}`,
            R`\text{Complete } \{v_1, v_2\} \text{ to a basis of } \mathbb{R}^3 \iff \text{pick ANY } v_3 \text{ with } \det([v_1, v_2, v_3]) \neq 0`,
            R`\text{If } V = [v_1,\dots,v_n] \text{ is a basis and } \det(A) \neq 0 \implies \det(AV) = \det(A)\det(V) \neq 0 \implies Av_1,\dots,Av_n \text{ is a basis!}`,
          ],
        },
      ],
      rules: [
        "Don't mix up WHERE C(A) lives (ℝᵐ = rows) with its DIMENSION (r = pivots)! A flat sheet in a 3D room lives in ℝ³ (m = 3) but has dimension 2 (r = 2).",
        "When rows > cols (tall matrix, e.g. 2 vectors in ℝ³), shape alone does NOT decide independence — eliminate to U and check whether r = cols.",
        "Any set containing the zero vector 0 is automatically linearly DEPENDENT.",
        "More than m vectors in ℝᵐ (e.g. 4 vectors in ℝ³) are ALWAYS linearly dependent; fewer than m vectors can NEVER span ℝᵐ.",
      ],
    },

    // =========================================================================
    // MATRIX ALGEBRA (§1.3, §2.4, §2.7)
    // =========================================================================
    {
      id: "mat-mul-views",
      category: "algebra",
      section: "§2.4",
      title: "Matrix Multiplication & The 4 Views of AB",
      shortLabel: "Matrix product AB",
      summary: "Check dimensions (m×k)(k×p) = m×p, compute single entries via Row·Col dot products, and understand why AB ≠ BA.",
      tags: ["multiply", "multiplication", "product", "ab", "ba", "commute", "4 views", "four views", "dimensions", "2.4"],
      tryMode: "operations",
      tryTab: "AB",
      intuition: "Matrix multiplication $AB$ is ONLY defined when the inner dimensions match: $(m \\times k)(k \\times p) = m \\times p$. Order matters — almost always $AB \\neq BA$.",
      steps: [
        {
          heading: "View 1 (Entry-by-entry — best for single-entry questions)",
          text: "Entry $(i, j)$ of $AB$ is $(\\text{Row } i \\text{ of } A) \\cdot (\\text{Col } j \\text{ of } B)$ — no need to compute the rest of $AB$:",
          math: [
            R`(AB)_{i,j} = \sum_{t=1}^{k} a_{i,t}\, b_{t,j} = (\text{Row } i \text{ of } A) \cdot (\text{Col } j \text{ of } B)`,
          ],
        },
        {
          heading: "Views 2 & 3 (Column picture & Row picture)",
          text: "Each column of $AB$ combines columns of $A$; each row of $AB$ combines rows of $B$:",
          math: [
            R`\text{Col } j \text{ of } AB = A \cdot (\text{Col } j \text{ of } B), \qquad \text{Row } i \text{ of } AB = (\text{Row } i \text{ of } A) \cdot B`,
          ],
        },
      ],
      rules: [
        "Inner dimensions must match: $(m \\times k)(k \\times p) \\to m \\times p$.",
        "Associative $(AB)C = A(BC)$, but NOT commutative ($AB \\neq BA$ in general).",
      ],
    },
    {
      id: "mat-transpose-sym",
      category: "algebra",
      section: "§2.7",
      title: "Transposes & Guaranteed Symmetric AᵀA",
      shortLabel: "Transpose & AᵀA",
      summary: "Flip rows into columns for Aᵀ, reverse order on products (AB)ᵀ = BᵀAᵀ, and build symmetric matrices with AᵀA.",
      tags: ["transpose", "symmetric", "ata", "aat", "reverse order", "flip", "2.7"],
      tryMode: "operations",
      tryTab: "sym",
      intuition: "The transpose $A^T$ swaps rows with columns: $(A^T)_{ij} = A_{ji}$. For ANY rectangular matrix $A$, both $A^T A$ and $A A^T$ are guaranteed square and symmetric.",
      steps: [
        {
          heading: "Why AᵀA is always symmetric",
          text: "Apply the reverse-order product rule $(XY)^T = Y^T X^T$ directly to $A^T A$:",
          math: [
            R`(A^T A)^T = A^T (A^T)^T = A^T A`,
            R`(A^T A)_{i,j} = (\text{Col } i \text{ of } A) \cdot (\text{Col } j \text{ of } A), \qquad (A^T A)_{i,i} = \|\text{Col } i\|^2 \ge 0`,
          ],
        },
      ],
      rules: [
        "Product transpose reverses order: $(AB)^T = B^T A^T$ (just like inverses!).",
        "Inverse and transpose commute: $(A^{-1})^T = (A^T)^{-1}$.",
      ],
    },
    {
      id: "mat-special-types",
      category: "algebra",
      section: "§1.3, §2.7",
      title: "Complete Dictionary of Special Matrices",
      shortLabel: "Special matrices",
      summary: "Quick reference for Identity, Diagonal, Triangular, Symmetric, Skew-Symmetric, Permutation, Orthogonal, Rank-1, and Pascal matrices.",
      tags: ["special", "diagonal", "identity", "triangular", "symmetric", "skew", "permutation", "orthogonal", "rank 1", "rank-1", "pascal", "tridiagonal", "powers", "dictionary"],
      tryMode: "operations",
      intuition: "Recognizing a special matrix type immediately unlocks 1-second inverses, powers, and determinants without doing full elimination.",
      steps: [
        {
          heading: "Diagonal & Triangular matrices",
          text: "Diagonal matrices $D = \\operatorname{diag}(d_1, \\dots, d_n)$ act independently on each coordinate:",
          math: [
            R`D^k = \operatorname{diag}(d_1^k, \dots, d_n^k), \qquad D^{-1} = \operatorname{diag}\!\left(\frac{1}{d_1}, \dots, \frac{1}{d_n}\right), \qquad \det(D) = d_1 d_2 \cdots d_n`,
          ],
        },
        {
          heading: "Permutation P, Orthogonal Q, Symmetric S, Skew K & Rank-1",
          text: "Key inverse and determinant rules to memorize:",
          math: [
            R`\begin{aligned}
            &\text{Permutation } P: && P^{-1} = P^T, \quad \det(P) = \pm 1 \\
            &\text{Orthogonal } Q: && Q^T Q = I, \quad Q^{-1} = Q^T, \quad \det(Q) = +1 \text{ (rot) or } -1 \text{ (ref)} \\
            &\text{Symmetric } S: && S^T = S, \quad S = L D L^T \text{ (no swaps)} \\
            &\text{Skew-sym } K: && K^T = -K, \quad \text{diagonal is } 0, \quad \det(K) = 0 \text{ when } n \text{ is odd} \\
            &\text{Rank-1 } u v^T: && \text{rank} = 1, \quad \det = 0 \text{ for all } n \ge 2 \\
            &\text{Pascal } P_n: && \text{symmetric, all pivots} = 1, \quad \det(P_n) = 1, \quad P_n = L L^T
            \end{aligned}`,
          ],
        },
      ],
      rules: [
        "Every permutation matrix $P$ is also an orthogonal matrix ($P^T P = I$, so $P^{-1} = P^T$).",
        "A diagonal matrix with even ONE zero on the diagonal is singular ($\\det = 0$).",
      ],
    },

    // =========================================================================
    // VECTORS & GEOMETRY (§1.1 – §1.2)
    // =========================================================================
    {
      id: "vec-combinations",
      category: "vectors",
      section: "§1.1",
      title: "Vectors & Linear Combinations c₁u + c₂v",
      shortLabel: "Linear combinations",
      summary: "Scale vectors componentwise and add them tip-to-tail; understand what all combinations span in 2D and 3D.",
      tags: ["vector", "linear combination", "span", "scale", "add", "1.1"],
      tryMode: "vectors",
      intuition: "Everything in linear algebra starts with just two operations: multiplying a vector by a scalar and adding two vectors component by component.",
      steps: [
        {
          heading: "Componentwise calculation",
          text: "Multiply every entry of $u$ by $c_1$, every entry of $v$ by $c_2$, and add matching rows:",
          math: [
            R`2\begin{bmatrix} 3 \\ 1 \end{bmatrix} - 3\begin{bmatrix} 1 \\ 4 \end{bmatrix} = \begin{bmatrix} 6 \\ 2 \end{bmatrix} - \begin{bmatrix} 3 \\ 12 \end{bmatrix} = \begin{bmatrix} 3 \\ -10 \end{bmatrix}`,
          ],
        },
      ],
      rules: [
        "Two non-parallel vectors in $\\mathbb{R}^2$ span the entire 2D plane; if one is a multiple of the other, they only span a line.",
      ],
    },
    {
      id: "vec-dot-angle",
      category: "vectors",
      section: "§1.2",
      title: "Dot Product, Lengths, Angles & Orthogonality",
      shortLabel: "Dot product & angle",
      summary: "Compute u·v, length ||u|| = √(u·u), angle via cos θ = (u·v)/(||u|| ||v||), and test perpendicularity (u·v = 0).",
      tags: ["dot product", "inner product", "length", "norm", "angle", "orthogonal", "perpendicular", "cauchy schwarz", "unit vector", "1.2"],
      tryMode: "vectors",
      intuition: "The dot product $u \\cdot v$ takes two vectors and outputs a single scalar measuring alignment. If $u \\cdot v = 0$, the vectors meet at an exact $90^\\circ$ right angle.",
      steps: [
        {
          heading: "The 4 essential §1.2 formulas",
          text: "Dot product is commutative ($u \\cdot v = v \\cdot u$) and $\\|u\\|^2 = u \\cdot u$:",
          math: [
            R`u \cdot v = \sum_{i=1}^n u_i v_i, \qquad \|u\| = \sqrt{u \cdot u}, \qquad \hat{u} = \frac{u}{\|u\|}, \qquad \cos\theta = \frac{u \cdot v}{\|u\|\,\|v\|}`,
            R`u \cdot v > 0 \text{ (acute)}, \qquad u \cdot v = 0 \text{ (orthogonal } 90^\circ\text{)}, \qquad u \cdot v < 0 \text{ (obtuse)}`,
          ],
        },
      ],
      rules: [
        "Cauchy-Schwarz inequality: $|u \\cdot v| \\le \\|u\\|\\,\\|v\\|$ always (equality holds only when $u$ and $v$ lie on the same line).",
        "Two vectors are orthogonal (perpendicular) if and only if $u \\cdot v = 0$.",
      ],
    },
    // =========================================================================
    // EIGENVALUES & EIGENVECTORS (§6.1 — L 30–31)
    // =========================================================================
    {
      id: "eigen-2x2",
      category: "eigen",
      section: "§6.1",
      title: "Eigenvalues & Eigenvectors: Trace-Det Shortcut, Markov, Irrational √ & Complex",
      shortLabel: "Eigenvalues & Eigenvectors",
      summary: "Solve det(A − λI) = 0 using the 2×2 trace-det formula, read eigenvectors via swap-and-flip, use the 1-second Markov shortcut, and handle √ and complex roots.",
      tags: ["eigenvalue", "eigenvector", "eigen", "lambda", "characteristic", "trace", "det", "markov", "decimal", "quadratic", "irrational", "complex", "rotation", "6.1"],
      tryMode: "eigen",
      tryTab: "derivation",
      drillKind: "eig_full",
      intuition: "Most vectors rotate onto a new line when multiplied by $A$. An eigenvector $x \\neq 0$ refuses to rotate — $A$ only stretches, shrinks, or flips it along the exact same line: $Ax = \\lambda x \\iff (A - \\lambda I)x = 0$. Because we need a non-zero $x$, $(A - \\lambda I)$ MUST be singular.",
      steps: [
        {
          heading: "Step 1: The 2×2 Trace–Determinant Cheat Code",
          text: "For any $2 \\times 2$ matrix $A = \\begin{bmatrix} a & b \\\\ c & d \\end{bmatrix}$, subtract $\\lambda$ from the diagonal and take $\\det(A - \\lambda I) = 0$:",
          math: [
            R`\det(A - \lambda I) = \lambda^2 - \underbrace{(a + d)}_{\operatorname{trace}(A)}\lambda + \underbrace{(ad - bc)}_{\det(A)} = 0`,
            R`\text{Instant checks (any } n \times n\text{):} \qquad \lambda_1 + \lambda_2 + \cdots + \lambda_n = \operatorname{trace}(A), \qquad \lambda_1 \lambda_2 \cdots \lambda_n = \det(A)`,
          ],
        },
        {
          heading: "Step 2: 1-Second 2×2 Eigenvector Swap-and-Flip Rule",
          text: "Plug each $\\lambda$ into $(A - \\lambda I)$ and find its nullspace $N(A - \\lambda I)$. For any non-zero row $[p \\;\\; q]$ of a singular $2 \\times 2$ matrix $(A - \\lambda I)$, $px_1 + qx_2 = 0$ is solved instantly by swapping and flipping one sign:",
          math: [
            R`\begin{bmatrix} p & q \end{bmatrix}\begin{bmatrix} q \\ -p \end{bmatrix} = pq - qp = 0 \implies x = \begin{bmatrix} q \\ -p \end{bmatrix} \quad (\text{any non-zero multiple is valid!})`,
          ],
        },
        {
          heading: "Step 3: Markov / Decimal Shortcut (Slides 4–6)",
          text: "When every column sums to $1$ (a Markov matrix like $A = \\begin{bmatrix} 0.8 & 0.3 \\\\ 0.2 & 0.7 \\end{bmatrix}$), $\\lambda_1 = 1$ is AUTOMATIC, $\\lambda_2 = \\operatorname{trace}(A) - 1$, and $x_2 = (-1, 1)^T$:",
          math: [
            R`A = \begin{bmatrix} 0.8 & 0.3 \\ 0.2 & 0.7 \end{bmatrix} \implies \lambda_1 = 1,\; \lambda_2 = 1.5 - 1 = 0.5, \qquad x_1 = \begin{bmatrix} 3 \\ 2 \end{bmatrix},\; x_2 = \begin{bmatrix} -1 \\ 1 \end{bmatrix}`,
          ],
        },
        {
          heading: "Step 4: Irrational √ and Complex a ± bi Roots (Slides 17–18)",
          text: "When $\\lambda^2 + b\\lambda + c = 0$ does not factor cleanly, complete the square (if $b$ is even) or use $\\lambda = \\frac{-b \\pm \\sqrt{b^2 - 4c}}{2}$, then apply the EXACT same swap-and-flip rule on Row 1 of $(A - \\lambda I)$:",
          math: [
            R`AB = \begin{bmatrix} 1 & 2 \\ 1 & 3 \end{bmatrix} \implies \lambda^2 - 4\lambda + 1 = 0 \implies (\lambda - 2)^2 = 3 \implies \lambda = 2 \pm \sqrt{3}, \quad x = \begin{bmatrix} 2 \\ 1 \pm \sqrt{3} \end{bmatrix}`,
            R`Q_{90^\circ} = \begin{bmatrix} 0 & -1 \\ 1 & 0 \end{bmatrix} \implies \lambda^2 + 1 = 0 \implies \lambda = \pm i \quad (\text{rotation fixes zero real lines!})`,
          ],
        },
      ],
      rules: [
        "An eigenvector can NEVER be the zero vector $x = 0$ — if $(A - \\lambda I)$ has a zero column, that variable is FREE (set it $= 1$).",
        "2-second exam proof: always check $Ax = \\lambda x$ on your finished eigenvector — catches sign-flip slips 100% of the time.",
        "Triangular or diagonal matrices reveal their eigenvalues directly on the main diagonal.",
        "Real symmetric matrices ($A = A^T$) ALWAYS have 100% real eigenvalues and perpendicular eigenvectors ($x_1 \\cdot x_2 = 0$).",
      ],
    },
    {
      id: "eigen-tricks-traps",
      category: "eigen",
      section: "§6.1",
      title: "Eigenvalue Transformations (A², A⁻¹, A±cI), Defective Shears & AB vs BA",
      shortLabel: "Eigen Tricks & Traps",
      summary: "Master Prof. Wang's Slide 13 transformation shortcut (same eigenvectors!), Slide 15–16 repeated-eigenvalue shear trap, and Slide 19 AB vs BA theorem.",
      tags: ["a^2", "a^-1", "a+ci", "shift", "transform", "shear", "defective", "repeated", "ab ba", "diagonalization", "s lambda s^-1", "6.1"],
      tryMode: "eigen",
      tryTab: "transforms",
      drillKind: "eig_transform",
      intuition: "Once you know one eigenpair $Ax = \\lambda x$, you instantly know the eigenpairs of every power, inverse, and shift of $A$ without doing any matrix multiplication — because $x$ never changes!",
      steps: [
        {
          heading: "1. Slide 13 Transformation Theorem (Same Eigenvector x!)",
          text: "Start from $Ax = \\lambda x$. Multiplying by $A$, $A^{-1}$, or shifting by $cI$ keeps the **EXACT same eigenvector $x$**:",
          math: [
            R`\begin{array}{l|c|c}
            \textbf{Matrix} & \textbf{New Eigenvalues} & \textbf{Eigenvectors} \\ \hline
            A & \lambda & \text{same } x \\
            A^2,\; A^k & \lambda^2,\; \lambda^k & \text{same } x \\
            A^{-1}\;(\lambda \neq 0) & 1/\lambda & \text{same } x \\
            A \pm cI & \lambda \pm c & \text{same } x \\
            p(A) = A^2 + bA + cI & p(\lambda) = \lambda^2 + b\lambda + c & \text{same } x
            \end{array}`,
          ],
        },
        {
          heading: "2. Repeated Eigenvalue Trap: Defective Shear vs Scalar Multiple (Slides 15–16)",
          text: "A repeated eigenvalue $\\lambda_1 = \\lambda_2$ does **NOT** guarantee 2 independent eigenvectors! Check the rank of $(A - \\lambda I)$:",
          math: [
            R`A = \begin{bmatrix} 1 & 0 \\ 1 & 1 \end{bmatrix} \implies A - I = \begin{bmatrix} 0 & 0 \\ 1 & 0 \end{bmatrix} \;\;(\text{rank } 1 \Rightarrow \textbf{only 1 eigenvector } x = \begin{bmatrix} 0 \\ 1 \end{bmatrix})`,
            R`B = \begin{bmatrix} 1 & 2 \\ 0 & 1 \end{bmatrix} \implies B - I = \begin{bmatrix} 0 & 2 \\ 0 & 0 \end{bmatrix} \;\;(\text{rank } 1 \Rightarrow \textbf{only 1 eigenvector } x = \begin{bmatrix} 1 \\ 0 \end{bmatrix})`,
          ],
        },
        {
          heading: "3. Slide 19 Theorem: AB vs BA (and Aᵀ)",
          text: "For any square $n \\times n$ matrices $A$ and $B$:",
          math: [
            R`\operatorname{eig}(AB) = \operatorname{eig}(BA), \qquad \text{but eigenvectors of } AB \neq \text{eigenvectors of } BA`,
            R`\textbf{Warning: } \lambda(AB) \neq \lambda(A)\lambda(B) \quad \text{and} \quad \lambda(A + B) \neq \lambda(A) + \lambda(B) \text{ in general!}`,
          ],
        },
      ],
      rules: [
        "Final Exam 2024 Proof: $A^2 x = A(Ax) = A(\\lambda x) = \\lambda(Ax) = \\lambda^2 x$ (1 line!).",
        "Singular matrix trap: $\\det(A) = 0 \\iff \\lambda = 0$ is an eigenvalue (and $A^{-1}$ does not exist).",
        "A matrix is diagonalizable ($A = S\\Lambda S^{-1}$) if and only if it has $n$ linearly independent eigenvectors.",
      ],
    },
  ];

  // Map every exam generator ID and drill kind to the exact recommended study guides
  const PROBLEM_DOC_MAP = {
    vec_dot: ["vec-dot-angle"],
    vec_comb: ["vec-combinations"],
    vec_geo: ["det-cramer-geo"],
    mat_mul: ["mat-mul-views"],
    mat_entry: ["mat-mul-views"],
    mat_sym: ["mat-transpose-sym", "mat-mul-views"],
    lu_u: ["elim-lu"],
    lu_l: ["elim-lu"],
    lu_palu: ["elim-palu", "elim-lu"],
    lu_ldl: ["elim-ldl", "elim-lu"],
    tri_solve: ["elim-triangular"],
    inv2: ["inv-formulas", "inv-gauss-jordan"],
    inv3: ["inv-gauss-jordan", "inv-cofactor", "inv-formulas"],
    inv_cof: ["inv-cofactor", "det-3x3-cofactor"],
    det_val: ["det-3x3-cofactor", "det-sarrus", "det-pivots", "det-4x4-combo"],
    det_id: ["det-properties-ortho"],
    det_cramer: ["det-cramer-geo", "det-3x3-cofactor"],
    det_cof_entry: ["det-3x3-cofactor", "inv-cofactor"],
    det_cof_mat: ["inv-cofactor", "det-3x3-cofactor"],
    sub_check: ["vec-independence-basis", "subspaces-col-null"],
    col_space_q: ["subspaces-col-null", "subspaces-axb"],
    null_vec: ["subspaces-col-null"],
    rank_null: ["subspaces-col-null"],
    rref_find: ["subspaces-col-null"],
    axb_complete: ["subspaces-axb", "subspaces-col-null"],
    axb_cond: ["subspaces-axb", "subspaces-col-null"],
    axb_param: ["subspaces-axb", "subspaces-col-null"],
    axb_cases: ["subspaces-axb", "subspaces-col-null"],
    indep_basis_q: ["vec-independence-basis", "subspaces-col-null"],
    basis_3spaces: ["vec-independence-basis", "subspaces-col-null"],
    complete_basis: ["vec-independence-basis", "det-3x3-cofactor"],
    inv2_drill: ["inv-formulas", "inv-gauss-jordan"],
    inv3_drill: ["inv-gauss-jordan", "inv-cofactor", "inv-formulas"],
    det3: ["det-3x3-cofactor", "det-sarrus", "det-pivots", "det-4x4-combo"],
    cof3: ["inv-cofactor", "det-3x3-cofactor"],
    subspace_check: ["vec-independence-basis", "subspaces-col-null"],
    colspace_check: ["subspaces-col-null", "subspaces-axb"],
    lu3: ["elim-lu"],
    palu3: ["elim-palu", "elim-lu"],
    ldl3: ["elim-ldl", "elim-lu"],
    null2x3: ["subspaces-col-null"],
    eig_vals: ["eigen-2x2", "eigen-tricks-traps"],
    eig_vec: ["eigen-2x2", "subspaces-col-null"],
    eig_full: ["eigen-2x2", "eigen-tricks-traps"],
    eig_markov: ["eigen-2x2"],
    eig_transform: ["eigen-tricks-traps", "eigen-2x2"],
    eig_irrational: ["eigen-2x2"],
    eig_traps: ["eigen-tricks-traps", "eigen-2x2"],
    eig_trace_det: ["eigen-2x2", "eigen-tricks-traps"],
    vec_ortho: ["vec-dot-angle", "vec-linear-combinations"],
    mat_poly: ["mat-mul-views", "mat-transpose-sym"],
    inv_eq: ["inv-gauss-jordan", "inv-formulas"],
  };

  function normText(s) {
    return String(s || "")
      .toLowerCase()
      .replace(/×/g, "x")
      .replace(/[−–—]/g, "-")
      .replace(/ᵀ/g, "t")
      .replace(/⁻¹/g, "-1")
      .replace(/\^/g, "");
  }

  function searchDocs(query, category = "all") {
    const q = normText(query).trim();
    const tokens = q ? q.split(/\s+/).filter(Boolean) : [];
    const results = [];

    for (const doc of DOCS) {
      if (category !== "all" && doc.category !== category) continue;
      if (!tokens.length) {
        results.push({ doc, score: 1 });
        continue;
      }
      const titleL = normText(doc.title);
      const shortL = normText(doc.shortLabel);
      const secL = normText(doc.section);
      const tagsL = normText(doc.tags.join(" "));
      const bodyL = normText(doc.summary + " " + doc.intuition + " " + doc.steps.map(s => s.heading + " " + s.text).join(" "));

      let score = 0;
      let matchedAll = true;
      for (const tok of tokens) {
        let tokScore = 0;
        if (titleL.includes(tok) || shortL.includes(tok)) tokScore += 12;
        if (tagsL.includes(tok)) tokScore += 9;
        if (secL.includes(tok)) tokScore += 8;
        if (bodyL.includes(tok)) tokScore += 3;
        if (tokScore === 0) {
          matchedAll = false;
          break;
        }
        score += tokScore;
      }
      if (matchedAll) {
        if (titleL.startsWith(q) || shortL.startsWith(q)) score += 12;
        if (doc.tags.some(t => normText(t) === q)) score += 25;
        else if (tokens.length > 1 && (titleL.includes(q) || tagsL.includes(q))) score += 16;
        results.push({ doc, score });
      }
    }

    if (tokens.length) results.sort((a, b) => b.score - a.score);
    return results.map(r => r.doc);
  }

  function getDocById(id) {
    return DOCS.find(d => d.id === id) || null;
  }

  function getDocsForProblem(key, matrixSize = 3) {
    let ids = PROBLEM_DOC_MAP[key] || [];
    if (key === "det_val" || key === "det3") {
      ids = matrixSize >= 4
        ? ["det-4x4-combo", "det-pivots", "det-zero-traps"]
        : ["det-3x3-cofactor", "det-sarrus", "det-pivots", "det-zero-traps"];
    }
    return ids.map(getDocById).filter(Boolean);
  }

  const DocsAPI = {
    DOC_CATEGORIES,
    DOCS,
    searchDocs,
    getDocById,
    getDocsForProblem,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = DocsAPI;
  } else {
    global.MatrixDocs = DocsAPI;
  }
})(typeof window !== "undefined" ? window : globalThis);
