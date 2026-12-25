/* CalculusLab — KaTeX Reference Documentation Library (§1.1–§6.5)
   26 guides across 6 categories with weighted Unicode-normalizing search
   and deep-link mappings from every solver, drill, and open-book exam. */
(function (root) {
  "use strict";

  const CATEGORIES = [
    { id: "all", label: "All guides" },
    { id: "algebra", label: "Algebra & inequalities" },
    { id: "functions", label: "Lines & functions" },
    { id: "polynomials", label: "Polynomials & rationals" },
    { id: "explog", label: "Exp & logarithms" },
    { id: "trig", label: "Trigonometric functions" },
    { id: "analytic", label: "Analytic trig" }
  ];

  const GUIDES = [
    // ---- ALGEBRA & INEQUALITIES (Ch 1) ----
    {
      id: "alg-factoring",
      category: "algebra",
      section: "§1.1, 1.4",
      title: "Master Factoring Taxonomy & Rational Simplification",
      summary: "Always extract GCF first, then route by term count: 2 terms (squares/cubes), 3 terms (ac-method), 4 terms (grouping).",
      keywords: "factoring gcf grouping trinomial ac method difference of squares sum cubes rational lcd",
      steps: [
        {
          heading: "1. Extract the greatest common factor (GCF) first",
          text: "Before testing any formula, pull out the largest numerical and variable factor (and a leading negative sign if the first term is negative). Missing a GCF hides simpler structures like $34y^4 - 162$ or $4x^3 + 12x^2 - 9x - 27$.",
          math: "ax^2 + bx + c = a\\left(x - r_1\\right)\\left(x - r_2\\right), \\qquad a^3 \\pm b^3 = (a \\pm b)(a^2 \\mp ab + b^2)"
        },
        {
          heading: "2. Route strictly by term count",
          text: "Two terms: test difference of squares $a^2 - b^2 = (a-b)(a+b)$ or sum/difference of cubes. Three terms: test perfect square trinomial or split the middle term via the $ac$-method. Four terms: factor by 2+2 grouping.",
          math: "4x^3 + 12x^2 - 9x - 27 = 4x^2(x+3) - 9(x+3) = (x+3)(2x-3)(2x+3)"
        },
        {
          heading: "3. Rational expression operations",
          text: "Factor every numerator and denominator completely before canceling common factors. For addition/subtraction, build the least common denominator (LCD) without expanding the denominator until the final step."
        }
      ],
      rules: [
        "Sum of squares $a^2 + b^2$ is prime over the real numbers (it factors only over $\\mathbb{C}$ as $(a+bi)(a-bi)$).",
        "Never cancel terms separated by $+$ or $-$ across a fraction bar — only cancel multiplicative factors."
      ],
      example: {
        title: "Worked example (Suggested Ex I #1c)",
        math: "2ax - 6ay + 5x - 15y = 2a(x - 3y) + 5(x - 3y) = (2a + 5)(x - 3y)"
      }
    },
    {
      id: "alg-complex",
      category: "algebra",
      section: "§1.3",
      title: "Complex Numbers in Standard Form a + bi & Cyclic Powers of i",
      summary: "Convert negative radicals to $i$ before multiplying, divide using complex conjugates, and reduce $i^n$ modulo 4.",
      keywords: "complex numbers imaginary unit i standard form a+bi conjugate division negative radical cyclic power",
      steps: [
        {
          heading: "1. Pull out i BEFORE multiplying negative radicals",
          text: "The product rule $\\sqrt{a}\\sqrt{b} = \\sqrt{ab}$ fails when both $a, b < 0$. Rewrite every $\\sqrt{-k}$ as $i\\sqrt{k}$ first.",
          math: "\\sqrt{-9}\\cdot\\sqrt{-25} = (3i)(5i) = 15i^2 = -15 \\quad (\\neq +15)"
        },
        {
          heading: "2. Divide by multiplying by the denominator's conjugate",
          text: "For $z_2 = c + di$, multiply numerator and denominator by $\\overline{z_2} = c - di$. The denominator becomes the positive real number $c^2 + d^2$.",
          math: "\\frac{a+bi}{c+di} = \\frac{(a+bi)(c-di)}{c^2 + d^2} = \\frac{ac + bd}{c^2 + d^2} + \\frac{bc - ad}{c^2 + d^2}i"
        },
        {
          heading: "3. Cyclic powers of i (period 4)",
          text: "Divide the exponent $n$ by 4 and use the non-negative remainder $r \\in \\{0, 1, 2, 3\\}$.",
          math: "i^0 = 1, \\quad i^1 = i, \\quad i^2 = -1, \\quad i^3 = -i, \\qquad i^n = i^{n \\bmod 4}"
        }
      ],
      rules: [
        "Always write final answers separated into real and imaginary parts: $a + bi$, not a single fraction $\\frac{3-4i}{5}$.",
        "For negative powers $i^{-n}$, multiply by $i^{4k}$ until the exponent is between $0$ and $3$."
      ],
      example: {
        title: "Worked example (Suggested Ex I #4)",
        math: "i^{23} = i^{4(5)+3} = i^3 = -i, \\qquad \\frac{8}{3-5i} = \\frac{8(3+5i)}{9+25} = \\frac{12}{17} + \\frac{20}{17}i"
      }
    },
    {
      id: "alg-equations",
      category: "algebra",
      section: "§1.4, 1.6",
      title: "Solving Algebraic Equations & The Fatal Root-Loss Trap",
      summary: "Factor without dividing by variables, eliminate extraneous poles in rational equations, and verify squared radical equations.",
      keywords: "quadratic rational radical extraneous root loss trap grouping u substitution quadratic in form absolute value equation",
      steps: [
        {
          heading: "1. Never divide both sides by a variable expression",
          text: "In $y^5 = 27y^2$ (§1.6 Slide 2), dividing by $y^2$ destroys the root $y = 0$. Always move all terms to one side and factor.",
          math: "y^5 - 27y^2 = 0 \\implies y^2(y^3 - 27) = 0 \\implies y = 0 \\text{ or } y = 3"
        },
        {
          heading: "2. Rational equations: record domain poles first",
          text: "List every value that makes a denominator zero before clearing fractions via the LCD. Any candidate matching a pole is extraneous and must be rejected."
        },
        {
          heading: "3. Radical equations: squaring introduces extraneous roots",
          text: "Isolate one radical, square both sides, solve the polynomial, and plug EVERY candidate back into the original equation (the RHS must be $\\ge 0$ when $\\sqrt{\\text{LHS}} = \\text{RHS}$).",
          math: "\\sqrt{2x + 5} = x + 1 \\implies 2x + 5 = x^2 + 2x + 1 \\implies x = \\pm 2 \\implies \\text{only } x = 2 \\text{ is valid}"
        }
      ],
      rules: [
        "Equations quadratic in form ($a u^2 + b u + c = 0$, such as $x^4 - 7x^2 - 18 = 0$): substitute $u = x^2$, solve for $u$, then back-substitute.",
        "For $|u| = ax + b$, check that every solution makes $ax + b \\ge 0$."
      ],
      example: {
        title: "Double check on $x = -2$ above",
        math: "\\text{LHS} = \\sqrt{2(-2)+5} = 1 \\ne -1 = (-2)+1 = \\text{RHS} \\implies x = -2 \\text{ rejected}"
      }
    },
    {
      id: "alg-inequalities",
      category: "algebra",
      section: "§1.7",
      title: "Linear, Compound & Absolute Value Inequalities",
      summary: "Reverse inequality signs on negative multiplication/division, distinguish AND vs OR, and spot $c \\le 0$ traps instantly.",
      keywords: "inequality linear compound and or absolute value interval notation sign flip edge case empty set all reals",
      steps: [
        {
          heading: "1. Fundamental sign-reversal rule",
          text: "Multiplying or dividing an inequality by a negative number reverses the inequality direction ($<$ becomes $>$, $\\le$ becomes $\\ge$)."
        },
        {
          heading: "2. Standard absolute value templates (for c > 0)",
          text: "Less-than forms an intersection (bounded AND); greater-than forms a union (two-ray OR).",
          math: "|u| \\le c \\iff -c \\le u \\le c, \\qquad |u| \\ge c \\iff u \\le -c \\;\\text{ or }\\; u \\ge c"
        },
        {
          heading: "3. Edge cases when c ≤ 0",
          text: "Because $|u| \\ge 0$ for all real inputs, never blindly split when $c \\le 0$. Inspect logically: $|u| < 0$ and $|u| \\le -3$ yield $\\emptyset$; $|u| > -3$ and $|u| \\ge 0$ yield $(-\\infty, \\infty)$; $|u| > 0$ excludes only $u = 0$."
        }
      ],
      rules: [
        "Always use open parentheses $($ or $)$ on $-\\infty$ and $+\\infty$ — never square brackets.",
        "Double-bounded compound inequalities $a < mx + b \\le c$ must apply every operation to all three parts simultaneously."
      ],
      example: {
        title: "Worked example with negative coefficient",
        math: "|-2x + 3| \\le 5 \\iff -5 \\le -2x + 3 \\le 5 \\iff -8 \\le -2x \\le 2 \\iff -1 \\le x \\le 4 \\implies [-1, 4]"
      }
    },

    // ---- LINES & FUNCTIONS (Ch 2) ----
    {
      id: "geo-lines",
      category: "functions",
      section: "§2.1, 2.4–2.5",
      title: "Distance, Midpoint, Right Triangles & Parallel/Perpendicular Lines",
      summary: "Verify right triangles via squared distances, build lines via point-slope form, and convert to integer standard form.",
      keywords: "distance midpoint right triangle pythagorean slope parallel perpendicular point slope standard form",
      steps: [
        {
          heading: "1. Distance, midpoint & right-triangle check",
          text: "Compute the three squared side lengths $d^2 = (x_2-x_1)^2 + (y_2-y_1)^2$ to avoid square roots. Three points form a right triangle iff the two smallest $d^2$ values sum to the largest.",
          math: "d = \\sqrt{(x_2-x_1)^2 + (y_2-y_1)^2}, \\qquad M = \\left(\\frac{x_1+x_2}{2},\\; \\frac{y_1+y_2}{2}\\right)"
        },
        {
          heading: "2. Parallel vs perpendicular slopes",
          text: "Non-vertical parallel lines share $m_1 = m_2$. Perpendicular lines satisfy $m_1 m_2 = -1$ (negative reciprocals). A horizontal line ($m=0$) is perpendicular to a vertical line ($m$ undefined).",
          math: "y - y_1 = m(x - x_1) \\implies y = mx + b \\implies Ax + By = C \\; (A \\ge 0,\\; A,B,C \\in \\mathbb{Z})"
        }
      ],
      rules: [
        "From $Ax + By = C$, the slope is immediately $m = -A/B$ without full rearrangement.",
        "Keep exact fractions when computing $b = y_1 - m x_1$; clear denominators at the end for integer standard form."
      ],
      example: {
        title: "Perpendicular line through (2, -3) to y = (1/2)x - 4",
        math: "m_\\perp = -2 \\implies y - (-3) = -2(x - 2) \\implies y = -2x + 1 \\iff 2x + y = 1"
      }
    },
    {
      id: "geo-circles",
      category: "functions",
      section: "§2.2",
      title: "Circles: Completing the Square & Degeneracy Classification",
      summary: "Convert $A(x^2+y^2)+Dx+Ey+F=0$ to $(x-h)^2+(y-k)^2=r^2$ and test whether $r^2 > 0$, $= 0$, or $< 0$.",
      keywords: "circle standard form general form completing the square center radius degenerate point empty set",
      steps: [
        {
          heading: "1. Normalize leading coefficient A = 1 first",
          text: "If the equation begins with $2x^2 + 2y^2 + \\dots = 0$, divide EVERY term by $2$ before completing the square. Forgetting to divide the constant term is a classic exam error."
        },
        {
          heading: "2. Complete the square in x and y",
          text: "Add $(D/2)^2$ and $(E/2)^2$ to both sides to reach standard center-radius form.",
          math: "(x - h)^2 + (y - k)^2 = r^2, \\qquad h = -\\frac{D}{2},\\; k = -\\frac{E}{2},\\; r^2 = h^2 + k^2 - F"
        },
        {
          heading: "3. Classify degeneracy by the sign of r²",
          text: "$r^2 > 0$: real circle of radius $\\sqrt{r^2}$. $r^2 = 0$: single degenerate point $(h, k)$. $r^2 < 0$: empty set (no real graph)."
        }
      ],
      rules: [
        "Flip signs when reading the center: $(x + 5)^2 + (y - 3)^2 = 9$ has center $(-5, 3)$, NOT $(5, -3)$.",
        "Min and max distances from an external point $P$ to a circle are $|d(P, C) - r|$ and $d(P, C) + r$."
      ],
      example: {
        title: "Worked example (Suggested Ex I #8)",
        math: "x^2 + y^2 + 10x - 6y + 25 = 0 \\implies (x+5)^2 + (y-3)^2 = 25 + 9 - 25 = 9 \\implies C(-5,3),\\; r = 3"
      }
    },
    {
      id: "func-domain",
      category: "functions",
      section: "§2.3",
      title: "The Three Golden Domain Laws & Interval Notation",
      summary: "Intersect all algebraic restrictions: denominators $\\ne 0$, even radicands $\\ge 0$, and logarithm arguments $> 0$.",
      keywords: "domain interval notation denominator zero radical even root logarithm restriction",
      steps: [
        {
          heading: "1. Denominators must never be zero",
          text: "Set every denominator equal to zero, solve, and exclude those values from $(-\\infty, \\infty)$."
        },
        {
          heading: "2. Even-index radicals require radicand ≥ 0",
          text: "For $\\sqrt{u}$ or $\\sqrt[4]{u}$, solve $u \\ge 0$. If the even radical is ALSO in a denominator ($1/\\sqrt{u}$), require strict inequality $u > 0$. Odd radicals ($\\sqrt[3]{u}$) impose no restriction.",
          math: "\\text{Dom}\\left(\\frac{1}{\\sqrt{x - 4}}\\right):\\; x - 4 > 0 \\implies (4, \\infty)"
        },
        {
          heading: "3. Logarithms require strictly positive arguments",
          text: "For $\\log_b(u)$, require $u > 0$ (never $u \\ge 0$)."
        }
      ],
      rules: [
        "Absolute value $|x|$ and polynomials have domain $(-\\infty, \\infty)$ unless combined with a denominator, radical, or log.",
        "When multiple restrictions coexist, take their INTERSECTION (all laws must hold simultaneously)."
      ],
      example: {
        title: "Combined radical + denominator domain",
        math: "f(x) = \\frac{\\sqrt{x+2}}{x-3} \\implies x \\ge -2 \\text{ and } x \\ne 3 \\implies [-2, 3) \\cup (3, \\infty)"
      }
    },
    {
      id: "func-transforms",
      category: "functions",
      section: "§2.6",
      title: "Graph Transformations: Order of Operations for a·f(b(x - h)) + k",
      summary: "Factor $b$ out of the argument first so horizontal shifts read cleanly as $h$, then apply horizontal operations before vertical ones.",
      keywords: "transformations shift stretch shrink reflection horizontal vertical vertex radical",
      steps: [
        {
          heading: "1. Factor b out of the inside first",
          text: "A function like $\\sqrt{-x + 2}$ MUST be rewritten as $\\sqrt{-(x - 2)}$ before reading the horizontal shift! The shift is right $2$, NOT left $2$.",
          math: "g(x) = -\\sqrt{-x + 2} = -\\sqrt{-(x - 2)} \\quad (\\text{reflect across } y\\text{-axis, right } 2,\\; \\text{reflect across } x\\text{-axis})"
        },
        {
          heading: "2. Track anchor points directly",
          text: "Each parent point $(x, y)$ maps to $\\left(\\frac{x}{b} + h,\\; a y + k\\right)$. Checking 3 transformed anchor points catches every sign error immediately."
        }
      ],
      rules: [
        "Horizontal operations act inversely: $f(x - h)$ shifts RIGHT by $h$; $f(2x)$ SHRINKS horizontally by $1/2$.",
        "Vertical operations act directly: $2f(x)$ stretches vertically by $2$; $f(x) + k$ shifts UP by $k$."
      ],
      example: {
        title: "Worked example (Suggested Ex I #13)",
        math: "f(x) = -\\frac{1}{2}(x - 2)^2 + 3:\\; \\text{right } 2,\\; \\text{vertical shrink } \\frac{1}{2},\\; \\text{reflect } x\\text{-axis},\\; \\text{up } 3"
      }
    },
    {
      id: "func-symmetry",
      category: "functions",
      section: "§2.7",
      title: "Function Symmetry (Even, Odd, Neither) & Piecewise Functions",
      summary: "Evaluate $f(-x)$ algebraically to classify symmetry, and check open vs closed boundary dots on piecewise graphs.",
      keywords: "even odd neither symmetry piecewise discontinuity relative maximum minimum increasing decreasing",
      steps: [
        {
          heading: "1. Algebraic symmetry test",
          text: "Substitute $(-x)$ into every $x$ using parentheses, simplify, and compare against $f(x)$ and $-f(x)$.",
          math: "\\text{Even: } f(-x) = f(x) \\; (y\\text{-axis}), \\qquad \\text{Odd: } f(-x) = -f(x) \\; (\\text{origin})"
        },
        {
          heading: "2. Extrema & monotonicity wording (Suggested Ex I #17)",
          text: "Location is the $x$-coordinate; relative maximum/minimum value is the $y$-coordinate. Intervals of increase/decrease are always written using $x$-intervals (open parentheses)."
        }
      ],
      rules: [
        "A polynomial with mixed even and odd powers (like $x^2 + 2x$) is always Neither.",
        "For piecewise functions, evaluate BOTH branches at the join point $x_0$: closed dot on the $\\le/\\ge$ branch, open circle on the $</>$ branch."
      ],
      example: {
        title: "Worked example (Suggested Ex I #15)",
        math: "f(x) = 2x^4 - 5x^2 \\implies f(-x) = 2(-x)^4 - 5(-x)^2 = f(x) \\; (\\text{Even})"
      }
    },
    {
      id: "func-dq",
      category: "functions",
      section: "§2.8",
      title: "The Difference Quotient & Bridge to Derivatives",
      summary: "Expand $f(x+h)$ carefully, subtract $f(x)$ in parentheses so every non-$h$ term cancels, then divide out $h$.",
      keywords: "difference quotient average rate of change secant slope tangent derivative calculus",
      steps: [
        {
          heading: "1. Expand f(x + h) without dropping cross terms",
          text: "Remember $(x+h)^2 = x^2 + 2xh + h^2$ (never $x^2 + h^2$). Keep parentheses around the entire $-f(x)$ block.",
          math: "\\frac{f(x+h) - f(x)}{h}, \\qquad h \\ne 0"
        },
        {
          heading: "2. Cancel h cleanly — built-in self-check",
          text: "For every polynomial, ALL terms without $h$ MUST cancel out in the numerator before dividing by $h$. If a constant term survives, re-check your signs!"
        },
        {
          heading: "3. Calculus preview: letting h → 0",
          text: "Geometrically, the difference quotient is the slope of the secant line through $(x, f(x))$ and $(x+h, f(x+h))$. Letting $h \\to 0$ yields the instantaneous derivative $f'(x)$."
        }
      ],
      rules: [
        "For rational functions $f(x) = \\frac{1}{x-c}$, combine the numerator fractions via common denominator before dividing by $h$.",
        "For radical functions $f(x) = \\sqrt{x+c}$, rationalize the numerator using the conjugate $\\sqrt{x+h+c} + \\sqrt{x+c}$."
      ],
      example: {
        title: "Worked example (Suggested Ex I #18)",
        math: "f(x) = -2x^2 + 4x - 1 \\implies \\frac{f(x+h)-f(x)}{h} = -4x - 2h + 4 \\xrightarrow{h\\to 0} -4x + 4"
      }
    },
    {
      id: "func-composition",
      category: "functions",
      section: "§2.8",
      title: "Composite Functions (f ∘ g)(x) & Two-Stage Domain Restrictions",
      summary: "Record inner domain restrictions BEFORE simplifying the composite formula — algebra can hide removed poles.",
      keywords: "composition composite domain decomposition inner outer rational radical",
      steps: [
        {
          heading: "1. Two-stage domain mandate",
          text: "An input $x$ belongs to $\\text{Dom}(f \\circ g)$ iff BOTH conditions hold: (1) $x \\in \\text{Dom}(g)$, AND (2) $g(x) \\in \\text{Dom}(f)$.",
          math: "\\text{Dom}(f \\circ g) = \\{x \\in \\text{Dom}(g) \\mid g(x) \\in \\text{Dom}(f)\\}"
        },
        {
          heading: "2. Why simplifying first is a trap",
          text: "If $f(x) = \\frac{1}{x-2}$ and $g(x) = \\frac{6}{x-1}$, clearing nested fractions cancels $(x-1)$ visually, yet $x = 1$ STILL makes $g(1)$ undefined and MUST remain excluded from $\\text{Dom}(f \\circ g)$."
        }
      ],
      rules: [
        "Composition is NOT commutative: $(f \\circ g)(x) \\ne (g \\circ f)(x)$ in general.",
        "For decomposition $h(x) = (f \\circ g)(x)$, avoid trivial $f(x) = x$ or $g(x) = x$; pick the inner expression as $g(x)$."
      ],
      example: {
        title: "Worked example (Suggested Ex I #20)",
        math: "f(x)=\\frac{1}{x-5},\\; g(x)=\\sqrt{x-2} \\implies x\\ge 2 \\text{ and } \\sqrt{x-2}\\ne 5 \\implies [2,27)\\cup(27,\\infty)"
      }
    },

    // ---- POLYNOMIALS & RATIONALS (Ch 3) ----
    {
      id: "poly-vertex",
      category: "polynomials",
      section: "§3.1",
      title: "Quadratic Vertex Form, Completing the Square & Extrema",
      summary: "Factor $a$ from the $x^2$ and $x$ terms only, complete the square, or use $h = -b/(2a)$, $k = f(h)$.",
      keywords: "quadratic vertex form completing the square parabola axis symmetry minimum maximum range",
      steps: [
        {
          heading: "1. Vertex form and direct reading",
          text: "In $f(x) = a(x-h)^2 + k$, the vertex is $(h, k)$, the axis of symmetry is $x = h$, and $k$ is the global minimum ($a > 0$) or maximum ($a < 0$).",
          math: "h = -\\frac{b}{2a}, \\qquad k = f(h) = c - \\frac{b^2}{4a}"
        },
        {
          heading: "2. Completing the square when a ≠ 1",
          text: "Factor $a$ out of the first two terms, add $(b/2a)^2$ inside the parentheses, and SUBTRACT $a\\cdot(b/2a)^2$ outside to keep the function unchanged.",
          math: "3x^2 + 12x + 5 = 3(x^2 + 4x + 4) - 3(4) + 5 = 3(x + 2)^2 - 7"
        }
      ],
      rules: [
        "Domain of every quadratic is $(-\\infty, \\infty)$; range is $[k, \\infty)$ if $a > 0$ or $(-\\infty, k]$ if $a < 0$.",
        "Check the discriminant $\\Delta = b^2 - 4ac$ to predict 2, 1, or 0 real $x$-intercepts."
      ],
      example: {
        title: "Worked example (Suggested Ex II #1)",
        math: "f(x)=3(x+2)^2-7 \\implies V(-2,-7),\\; \\text{min } -7,\\; x\\text{-ints } -2\\pm\\sqrt{\\tfrac{7}{3}}"
      }
    },
    {
      id: "poly-division",
      category: "polynomials",
      section: "§3.3",
      title: "Long Division, Synthetic Division, Remainder & Factor Theorems",
      summary: "Insert $0$ placeholders for missing powers, watch non-monic divisors $(ax-b)$, and use $R = f(c)$ to test factors fast.",
      keywords: "long division synthetic division remainder theorem factor theorem missing powers non monic quotient trap",
      steps: [
        {
          heading: "1. Division Algorithm & missing-power placeholders",
          text: "Write $f(x)$ in descending powers with explicit $0$ coefficients for any skipped degree (e.g., $x^4 - 3x^2 + 2 \\to 1, 0, -3, 0, 2$).",
          math: "f(x) = d(x)q(x) + r(x), \\qquad \\deg r < \\deg d \\;\\text{ or }\\; r(x) = 0"
        },
        {
          heading: "2. Synthetic division & the Non-Monic Quotient Trap",
          text: "Synthetic division directly divides by $(x - c)$. If dividing by $(ax - b) = a(x - b/a)$, synthetic division with $c = b/a$ gives the exact remainder, but you MUST divide the synthetic quotient by $a$ to get $q(x)$!"
        },
        {
          heading: "3. Remainder & Factor Theorems",
          text: "The remainder of $f(x) \\div (x - c)$ is $f(c)$. Hence $(x - c)$ is a factor of $f(x)$ if and only if $f(c) = 0$."
        }
      ],
      rules: [
        "When solving for an unknown parameter $k$ so $(x - c)$ divides $f(x)$, set $f(c) = 0$ directly — faster and less error-prone than long division.",
        "Always flip the sign of the divisor: dividing by $(x + 2)$ means $c = -2$."
      ],
      example: {
        title: "Worked example (Prof. Zheng §3.3 Slide 2)",
        math: "(6x^3 - 5x^2 + 0x - 3) \\div (3x + 2) \\implies q(x) = 2x^2 - 3x + 2,\\; r = -7"
      }
    },
    {
      id: "poly-zeros",
      category: "polynomials",
      section: "§3.2, 3.4",
      title: "Zeros, Multiplicities, Rational Zero Theorem, Descartes & Conjugate Roots",
      summary: "Combine end behavior, crossing/touching multiplicities, $\\pm p/q$ candidates, Descartes' Rule, and conjugate pairs.",
      keywords: "zeros multiplicity end behavior cross touch rational zero theorem descartes rule of signs conjugate complex ivt",
      steps: [
        {
          heading: "1. End behavior & multiplicity geometry",
          text: "Leading term $a_n x^n$ dictates end behavior. At a real zero $c$ of multiplicity $m$: odd $m$ crosses the $x$-axis (flattening if $m \\ge 3$); even $m$ touches and turns around."
        },
        {
          heading: "2. Rational Zero Theorem & depressing the degree",
          text: "Every rational root $p/q$ of an integer polynomial satisfies $p \\mid a_0$ and $q \\mid a_n$. Once a root $c$ is found, immediately depress via synthetic division and continue on the smaller quotient.",
          math: "\\text{Candidates} = \\pm \\frac{\\text{factors of } a_0}{\\text{factors of } a_n}"
        },
        {
          heading: "3. Conjugate Zeros Theorem (real coefficients)",
          text: "If $a + bi$ is a zero of a polynomial with real coefficients, then $a - bi$ MUST also be a zero. Their product is a real quadratic: $(x-a)^2 + b^2$."
        }
      ],
      rules: [
        "Descartes' Rule of Signs: count sign changes in $f(x)$ (positive roots) and $f(-x)$ (negative roots), subtracting multiples of 2.",
        "Intermediate Value Theorem (IVT): if $f(a)$ and $f(b)$ have opposite signs, at least one real zero lies in $(a, b)$."
      ],
      example: {
        title: "Complex conjugate quadratic factor (Suggested Ex II #10)",
        math: "c = 3 - 4i \\Rightarrow \\bar{c} = 3 + 4i \\implies (x - 3 + 4i)(x - 3 - 4i) = x^2 - 6x + 25"
      }
    },
    {
      id: "rat-asymptotes",
      category: "polynomials",
      section: "§3.5",
      title: "Rational Functions: Holes, Asymptotes, Crossings & Discriminant Extrema",
      summary: "Factor first to separate holes from vertical asymptotes, check HA/SA crossings, and find exact extrema via $\\Delta(a) \\ge 0$.",
      keywords: "rational function hole vertical horizontal slant asymptote crossing discriminant fmax fmin range",
      steps: [
        {
          heading: "1. Holes vs Vertical Asymptotes (factor first!)",
          text: "Cancel common factors $(x - c)$ between $P(x)$ and $Q(x)$: a canceled factor produces a removable hole at $(c, R_{\\text{reduced}}(c))$; remaining denominator zeros produce vertical asymptotes."
        },
        {
          heading: "2. Horizontal vs Slant Asymptote & Crossing Test",
          text: "If $\\deg P < \\deg Q$: HA is $y = 0$. If $\\deg P = \\deg Q$: HA is $y = a_n/b_m$. If $\\deg P = \\deg Q + 1$: divide $P \\div Q$; the linear quotient is the slant asymptote. A graph NEVER crosses a VA, but CAN cross its HA or SA — solve $R(x) = y_{\\text{asym}}$ to check."
        },
        {
          heading: "3. Discriminant Method for Global Extrema (§3.5)",
          text: "For a quadratic-over-quadratic rational with $Q(x) > 0$ everywhere, set $R(x) = a$, rearrange into a quadratic in $x$, and require $\\Delta(a) \\ge 0$ for real $x$ to exist. The endpoints of $a$ give exact $f_{\\min}$ and $f_{\\max}$!",
          math: "\\frac{2x^2 - 3x - 5}{x^2 + 1} = a \\implies (a-2)x^2 + 3x + (a+5) = 0 \\implies \\Delta = -4a^2 - 12a + 49 \\ge 0"
        }
      ],
      rules: [
        "Always check domain from the ORIGINAL unreduced denominator before canceling holes.",
        "Follow the 7-step graphing protocol: domain, $y$-int, $x$-ints, VA/holes, HA/SA, asymptote crossings, test points."
      ],
      example: {
        title: "Exact extrema from Slide 13",
        math: "4a^2 + 12a - 49 \\le 0 \\implies f_{\\min} = \\frac{-3 - \\sqrt{58}}{2}, \\quad f_{\\max} = \\frac{-3 + \\sqrt{58}}{2}"
      }
    },
    {
      id: "rat-inequalities",
      category: "polynomials",
      section: "§3.6",
      title: "Polynomial & Rational Inequalities (Universal Sign Chart Protocol)",
      summary: "Move everything to one side over a single fraction — NEVER cross-multiply by an unknown-sign denominator.",
      keywords: "polynomial inequality rational inequality sign chart cross multiplication fallacy critical points poles",
      steps: [
        {
          heading: "1. The Lethal Cross-Multiplication Fallacy",
          text: "Never multiply an inequality like $\\frac{x+1}{x-3} \\ge 2$ by $(x - 3)$ because its sign depends on $x$! Instead subtract $2$ and combine into one fraction against $0$.",
          math: "\\frac{x+1}{x-3} - 2 \\ge 0 \\implies \\frac{-x + 7}{x - 3} \\ge 0"
        },
        {
          heading: "2. Partition the number line & test signs",
          text: "Mark all numerator zeros and denominator poles. Evaluate the sign of the factored expression on each sub-interval."
        },
        {
          heading: "3. Bracket rule on endpoints",
          text: "For $\\le$ or $\\ge$, numerator zeros get closed brackets $[$ or $]$, while denominator poles ALWAYS get open parentheses $($ or $)$ because division by zero is undefined."
        }
      ],
      rules: [
        "An even-multiplicity factor like $(x - 2)^2$ does NOT flip the sign across $x = 2$, but $x = 2$ itself still must be checked for $\\ge/\\le$ vs $>/<$!",
        "Check isolated zero points on $\\le / \\ge$ inequalities with squared factors (e.g., $(x-3)^2(x+1) \\le 0$ includes the isolated point $\\{3\\}$)."
      ],
      example: {
        title: "Worked example",
        math: "\\frac{x - 7}{x - 3} \\le 0 \\implies x \\in (3,\\; 7] \\quad (\\text{pole } 3 \\text{ open, zero } 7 \\text{ closed})"
      }
    },

    // ---- EXP & LOGARITHMS (Ch 4) ----
    {
      id: "exp-inverse",
      category: "explog",
      section: "§4.1",
      title: "One-to-One Functions, HLT & Finding Inverse Functions f⁻¹(x)",
      summary: "Use VLT to verify a function and HLT to verify invertibility; swap $x$ and $y$, solve for $y$, and verify domain/range exchange.",
      keywords: "inverse function one to one horizontal line test vertical line test domain range reflection",
      steps: [
        {
          heading: "1. VLT vs HLT & algebraic one-to-one test",
          text: "A relation is a function if it passes the Vertical Line Test (VLT). A function has an inverse function iff it passes the Horizontal Line Test (HLT): $f(a) = f(b) \\implies a = b$."
        },
        {
          heading: "2. Finding f⁻¹(x) and verifying both directions",
          text: "Write $y = f(x)$, interchange $x$ and $y$, solve for $y$, and verify $(f \\circ f^{-1})(x) = x$ and $(f^{-1} \\circ f)(x) = x$.",
          math: "f(x) = \\frac{ax+b}{cx+d} \\implies f^{-1}(x) = \\frac{-dx+b}{cx-a} \\quad (ad - bc \\ne 0)"
        }
      ],
      rules: [
        "$\\text{Dom}(f^{-1}) = \\text{Rng}(f)$ and $\\text{Rng}(f^{-1}) = \\text{Dom}(f)$. Restrict domain on quadratics like $x^2 + 4$ ($x \\ge 0$) to make them invertible.",
        "The graph of $f^{-1}$ is the mirror reflection of $f$ across the diagonal line $y = x$."
      ],
      example: {
        title: "Worked example (HW 4.1)",
        math: "f(x) = \\frac{2x-3}{x+4} \\implies f^{-1}(x) = \\frac{-4x-3}{x-2}"
      }
    },
    {
      id: "exp-logs",
      category: "explog",
      section: "§4.2–4.4",
      title: "Exponential & Logarithmic Properties, Change of Base & Forbidden Fallacies",
      summary: "Convert fluently between $y = \\log_b x$ and $b^y = x$, apply product/quotient/power laws, and avoid the three forbidden log fallacies.",
      keywords: "exponential base e logarithm properties product quotient power expand condense change of base fallacies",
      steps: [
        {
          heading: "1. Core definition & mental evaluation",
          text: "For $b > 0, b \\ne 1, x > 0$, $\\log_b x$ answers 'what exponent on $b$ produces $x$?'",
          math: "y = \\log_b x \\iff b^y = x, \\qquad \\log_b(b^k) = k, \\qquad b^{\\log_b x} = x"
        },
        {
          heading: "2. Product, Quotient, Power & Change-of-Base laws",
          text: "Logs turn multiplication into addition, division into subtraction, and exponents into scalar multipliers.",
          math: "\\log_b(MN) = \\log_b M + \\log_b N, \\quad \\log_b\\left(\\frac{M}{N}\\right) = \\log_b M - \\log_b N, \\quad \\log_b(M^p) = p\\log_b M, \\quad \\log_b a = \\frac{\\ln a}{\\ln b}"
        },
        {
          heading: "3. Telescoping Change-of-Base trick (Prof. Zheng §4.4 Slide 8)",
          text: "Rewrite products of logs with chained bases into $\\ln$ fractions so intermediate logs cancel cleanly.",
          math: "(\\log_2 12)(\\log_{12} 8) = \\frac{\\ln 12}{\\ln 2} \\cdot \\frac{\\ln 8}{\\ln 12} = \\log_2 8 = 3"
        }
      ],
      rules: [
        "FORBIDDEN FALLACY 1: $\\log_b(M + N) \\ne \\log_b M + \\log_b N$.",
        "FORBIDDEN FALLACY 2: $\\frac{\\log_b M}{\\log_b N} \\ne \\log_b(M/N)$.",
        "FORBIDDEN FALLACY 3: $(\\log_b M)^p \\ne p\\log_b M$."
      ],
      example: {
        title: "Worked example (Suggested Ex II #18)",
        math: "\\log_2 560 - \\log_2 7 - \\log_2 5 = \\log_2\\left(\\frac{560}{35}\\right) = \\log_2 16 = 4"
      }
    },
    {
      id: "exp-equations",
      category: "explog",
      section: "§4.5",
      title: "Exponential & Logarithmic Equations (Condensation Domain Enlargement Trap)",
      summary: "Match bases or take $\\ln$ for exponentials; always record original log domains BEFORE condensing to catch extraneous roots.",
      keywords: "exponential equation logarithmic equation extraneous root domain enlargement quadratic in e^x nested log",
      steps: [
        {
          heading: "1. Exponential equations: three standard routes",
          text: "(a) Same base: $b^u = b^v \\implies u = v$. (b) Different bases: isolate exponential, take $\\ln$ of both sides, bring exponent down. (c) Quadratic in form: $e^{2x} - 5e^x + 6 = 0 \\implies (e^x - 2)(e^x - 3) = 0$.",
          math: "4^{2x-1} = 5^{x+3} \\implies (2x-1)\\ln 4 = (x+3)\\ln 5 \\implies x = \\frac{3\\ln 5 + \\ln 4}{2\\ln 4 - \\ln 5}"
        },
        {
          heading: "2. Logarithmic equations & the Domain Enlargement Trap",
          text: "Condensing $\\log_b(x) + \\log_b(x-3)$ into $\\log_b(x(x-3))$ illegally allows negative $x$ (since $(-)(-)=+$)! You MUST check every root in the ORIGINAL uncondensed equation so every argument is strictly $> 0$."
        }
      ],
      rules: [
        "For nested logs like $\\log_2(\\log_3 x) = 2$ (§4.5 Slide 15), peel one layer at a time: $\\log_3 x = 2^2 = 4 \\implies x = 3^4 = 81$.",
        "An exponential $b^u$ is strictly positive — equations like $e^x = -2$ have no real solution."
      ],
      example: {
        title: "Extraneous root elimination",
        math: "\\log_2 x + \\log_2(x-3) = 2 \\implies x(x-3)=4 \\implies x = 4 \\text{ (valid)},\\; x = -1 \\text{ (rejected)}"
      }
    },

    // ---- TRIGONOMETRIC FUNCTIONS (Ch 5) ----
    {
      id: "trig-unitcircle",
      category: "trig",
      section: "§5.1–5.4",
      title: "Angles, Radians, Reference Angles, ASTC & Exact Unit Circle",
      summary: "Convert DMS/degrees/radians, compute arc length & sector area, and evaluate all 6 trig ratios exactly via reference angles.",
      keywords: "radian degree dms coterminal arc length sector area reference angle astc unit circle terminal point",
      steps: [
        {
          heading: "1. Radian conversion, arc length & sector area",
          text: "Always convert $\\theta$ to RADIANS before using $s = r\\theta$ or $A = \\frac{1}{2}r^2\\theta$.",
          math: "180^\\circ = \\pi\\text{ rad}, \\qquad s = r\\theta, \\qquad A = \\frac{1}{2}r^2\\theta, \\qquad v = r\\omega"
        },
        {
          heading: "2. Evaluating any angle via coterminal + reference angle + ASTC",
          text: "Add/subtract $360^\\circ$ ($2\\pi$) to land in $[0, 2\\pi)$, identify the quadrant and acute reference angle $\\theta'$ to the $x$-axis, evaluate the Q-I magnitude, and attach the ASTC sign (Q1 All, Q2 Sin, Q3 Tan, Q4 Cos)."
        },
        {
          heading: "3. Terminal point P(x, y) definitions",
          text: "With $r = \\sqrt{x^2 + y^2} > 0$, $\\sin\\theta = y/r$, $\\cos\\theta = x/r$, $\\tan\\theta = y/x$ ($x \\ne 0$). On the unit circle ($r=1$), $P = (\\cos t, \\sin t)$."
        }
      ],
      rules: [
        "Reference angles are ALWAYS measured to the horizontal $x$-axis, NEVER to the $y$-axis.",
        "Memorize special ratios for $30^\\circ (\\pi/6)$, $45^\\circ (\\pi/4)$, $60^\\circ (\\pi/3)$ and rationalize denominators ($1/\\sqrt{3} = \\sqrt{3}/3$)."
      ],
      example: {
        title: "Worked example (Suggested Ex II #23)",
        math: "\\sin\\left(-510^\\circ\\right) = \\sin(210^\\circ) = -\\sin(30^\\circ) = -\\frac{1}{2}"
      }
    },
    {
      id: "trig-graphs",
      category: "trig",
      section: "§5.5–5.6",
      title: "Graphs of Sine, Cosine & Other Trigonometric Functions",
      summary: "Extract amplitude $|A|$, period $2\\pi/|B|$ (or $\\pi/|B|$ for tan/cot), phase shift $C/B$, and plot the 5 quarter-period key points.",
      keywords: "sine cosine tangent cotangent secant cosecant amplitude period phase shift key points asymptotes",
      steps: [
        {
          heading: "1. Amplitude, period & phase shift",
          text: "For $y = A\\sin(Bx - C) + D$ and $y = A\\cos(Bx - C) + D$: amplitude is $|A|$ (always positive), period is $T = \\frac{2\\pi}{|B|}$, phase shift is $C/B$, and midline is $y = D$.",
          math: "0 \\le Bx - C \\le 2\\pi \\implies \\text{one full cycle on } \\left[\\frac{C}{B},\\; \\frac{C + 2\\pi}{B}\\right]"
        },
        {
          heading: "2. Five quarter-period key points (§5.5 Slide 5)",
          text: "Divide the cycle into 4 equal steps of $T/4$ to mark intercepts, maxima, and minima cleanly. For $A < 0$, reflect across the midline."
        },
        {
          heading: "3. Tangent, cotangent, secant & cosecant",
          text: "$\\tan(Bx - C)$ has period $\\pi/|B|$ with vertical asymptotes at $Bx - C = \\pm \\frac{\\pi}{2}$. Graph $\\sec$ and $\\csc$ directly as reciprocals of their guide $\\cos$ and $\\sin$ waves."
        }
      ],
      rules: [
        "Tangent, cotangent, secant, and cosecant have NO amplitude (they are unbounded).",
        "Always check the sign of $B$: use even/odd symmetry ($\\sin(-u) = -\\sin u$, $\\cos(-u) = \\cos u$) first if $B < 0$."
      ],
      example: {
        title: "Worked example (Suggested Ex II #26)",
        math: "f(x) = 4\\sin(3x) \\implies |A| = 4,\\; T = \\frac{2\\pi}{3},\\; \\text{quarter step} = \\frac{\\pi}{6}"
      }
    },
    {
      id: "trig-inverse",
      category: "trig",
      section: "§5.7",
      title: "Inverse Trigonometric Functions & Restricted-Range Traps",
      summary: "Honor strict domain $[-1, 1]$ for $\\sin^{-1}, \\cos^{-1}$ and return outputs ONLY in the principal restricted range.",
      keywords: "inverse trig arcsin arccos arctan restricted domain range undefined trap composition",
      steps: [
        {
          heading: "1. Principal restricted domains & ranges (§5.7 Slide 10–11)",
          text: "Because trig functions are periodic, they are restricted to one-to-one intervals before inverting.",
          math: "\\begin{aligned} \\sin^{-1} x &: \\; x \\in [-1, 1], \\; y \\in \\left[-\\tfrac{\\pi}{2}, \\tfrac{\\pi}{2}\\right] \\\\ \\cos^{-1} x &: \\; x \\in [-1, 1], \\; y \\in [0, \\pi] \\\\ \\tan^{-1} x &: \\; x \\in (-\\infty, \\infty), \\; y \\in \\left(-\\tfrac{\\pi}{2}, \\tfrac{\\pi}{2}\\right) \\end{aligned}"
        },
        {
          heading: "2. Domain traps & composition cancellations",
          text: "$\\sin^{-1}(\\pi)$ is UNDEFINED because $\\pi \\approx 3.14 > 1$. Also $\\sin^{-1}(\\sin \\frac{5\\pi}{6}) = \\frac{\\pi}{6}$, NOT $\\frac{5\\pi}{6}$, because the output must lie in $[-\\frac{\\pi}{2}, \\frac{\\pi}{2}]$!"
        }
      ],
      rules: [
        "Negative inputs: $\\sin^{-1}(-u) \\in Q4$ (negative acute angle), $\\tan^{-1}(-u) \\in Q4$, whereas $\\cos^{-1}(-u) \\in Q2$ ($\\pi/2$ to $\\pi$).",
        "To evaluate $\\cos(\\sin^{-1}(u))$ for non-special $u$, draw a right triangle with opposite $= u$, hypotenuse $= 1$, adjacent $= \\sqrt{1-u^2}$."
      ],
      example: {
        title: "Worked examples (HW 5.7 #7, #9)",
        math: "\\arcsin\\left(-\\frac{1}{2}\\right) = -\\frac{\\pi}{6}, \\quad \\arccos\\left(-\\frac{1}{2}\\right) = \\frac{2\\pi}{3}, \\quad \\sin^{-1}(\\pi) = \\text{undefined}"
      }
    },

    // ---- ANALYTIC TRIGONOMETRY (Ch 6) ----
    {
      id: "atrig-identities",
      category: "analytic",
      section: "§6.1",
      title: "Fundamental Trigonometric Identities & Verification Protocol",
      summary: "Work one side independently toward the other using Pythagorean substitutions, conjugates, LCDs, or converting to $\\sin/\\cos$.",
      keywords: "fundamental identities pythagorean reciprocal quotient even odd verify identity simplify ln",
      steps: [
        {
          heading: "1. The three Pythagorean identities",
          text: "Memorize all rearrangements (e.g., $1 - \\cos^2 x = \\sin^2 x$, $\\sec^2 x - 1 = \\tan^2 x$).",
          math: "\\sin^2 x + \\cos^2 x = 1, \\qquad \\tan^2 x + 1 = \\sec^2 x, \\qquad 1 + \\cot^2 x = \\csc^2 x"
        },
        {
          heading: "2. Verification rules (never cross the equals sign!)",
          text: "Start with the more complicated side and transform it step-by-step into the simpler side. Useful moves: combine fractions with LCD, multiply by $(1 \\pm \\cos x)$ or $(1 \\pm \\sin x)$ conjugates, factor differences of squares, or rewrite everything in $\\sin x$ and $\\cos x$."
        }
      ],
      rules: [
        "Even/Odd: $\\cos(-x) = \\cos x$ and $\\sec(-x) = \\sec x$ are EVEN; $\\sin, \\csc, \\tan, \\cot$ are ODD.",
        "Log-trig identities (§6.1 Slide 7): $\\ln|\\sin x| + \\ln|\\sec x| = \\ln|\\sin x \\cdot \\frac{1}{\\cos x}| = \\ln|\\tan x|$."
      ],
      example: {
        title: "Worked example (Suggested Ex II #29)",
        math: "\\frac{1}{1-\\cos x} - \\frac{1}{1+\\cos x} = \\frac{2\\cos x}{1-\\cos^2 x} = \\frac{2\\cos x}{\\sin^2 x} = 2\\cot x\\csc x"
      }
    },
    {
      id: "atrig-sumdiff",
      category: "analytic",
      section: "§6.2",
      title: "Sum & Difference Formulas and A sin x + B cos x = k sin(x + α)",
      summary: "Evaluate exact $15^\\circ$-multiple angles, two-triangle sums, and collapse $A\\sin x + B\\cos x$ into a single sine wave.",
      keywords: "sum difference formula cos alpha beta tan 255 auxiliary angle k sin x plus alpha",
      steps: [
        {
          heading: "1. Sum and difference formulas",
          text: "Sine keeps the same sign (mixed sin/cos); cosine flips the sign (cos·cos, sin·sin).",
          math: "\\begin{aligned} \\sin(u \\pm v) &= \\sin u\\cos v \\pm \\cos u\\sin v \\\\ \\cos(u \\pm v) &= \\cos u\\cos v \\mp \\sin u\\sin v \\\\ \\tan(u \\pm v) &= \\frac{\\tan u \\pm \\tan v}{1 \\mp \\tan u\\tan v} \\end{aligned}"
        },
        {
          heading: "2. Auxiliary angle reduction (Prof. Zheng §6.2 Slide 10)",
          text: "Collapse any linear combination of $\\sin x$ and $\\cos x$ into one shifted wave by factoring out $k = \\sqrt{A^2 + B^2}$.",
          math: "A\\sin x + B\\cos x = k\\sin(x + \\alpha), \\qquad k = \\sqrt{A^2+B^2},\\; \\cos\\alpha = \\frac{A}{k},\\; \\sin\\alpha = \\frac{B}{k}"
        }
      ],
      rules: [
        "NEVER distribute trig functions: $\\cos(\\alpha - \\beta) \\ne \\cos\\alpha - \\cos\\beta$!",
        "When finding $\\alpha$ in $k\\sin(x+\\alpha)$, determine its quadrant from BOTH signs of $(\\cos\\alpha, \\sin\\alpha) = (A/k, B/k)$."
      ],
      example: {
        title: "Worked example (Suggested Ex II #33)",
        math: "5\\sin x - 12\\cos x = 13\\sin(x + \\alpha), \\quad \\cos\\alpha = \\frac{5}{13},\\; \\sin\\alpha = -\\frac{12}{13} \\; (\\alpha \\in Q\\text{IV})"
      }
    },
    {
      id: "atrig-doublehalf",
      category: "analytic",
      section: "§6.3–6.4",
      title: "Double-Angle, Power-Reducing, Half-Angle & Product-to-Sum Formulas",
      summary: "Choose the right $\\cos 2\\theta$ form, pick the $\\pm$ half-angle sign from the quadrant of $\\theta/2$, and reduce even powers for Calculus.",
      keywords: "double angle half angle power reducing product to sum sum to product calculus integration",
      steps: [
        {
          heading: "1. Double-angle & power-reducing formulas",
          text: "Power-reducing identities are essential in Calculus II for integrating $\\sin^2 x$ and $\\cos^2 x$.",
          math: "\\sin 2\\theta = 2\\sin\\theta\\cos\\theta, \\qquad \\cos 2\\theta = \\cos^2\\theta - \\sin^2\\theta = 1 - 2\\sin^2\\theta = 2\\cos^2\\theta - 1"
        },
        {
          heading: "2. Power-reducing & half-angle sign rule",
          text: "For half-angles, FIRST divide the angle bounds of $\\alpha$ by $2$ to locate the quadrant of $\\alpha/2$, which uniquely determines $+$ or $-$.",
          math: "\\sin^2\\theta = \\frac{1 - \\cos 2\\theta}{2}, \\qquad \\cos^2\\theta = \\frac{1 + \\cos 2\\theta}{2}, \\qquad \\sin\\frac{\\alpha}{2} = \\pm\\sqrt{\\frac{1 - \\cos\\alpha}{2}}"
        },
        {
          heading: "3. Product-to-sum & sum-to-product (§6.4)",
          text: "Convert products like $\\sin u\\cos v$ into sums/differences, or factor sums like $\\cos x - \\cos y$ into products when solving equations or proving identities.",
          math: "\\sin u\\cos v = \\frac{1}{2}[\\sin(u+v) + \\sin(u-v)], \\qquad \\cos x - \\cos y = -2\\sin\\frac{x+y}{2}\\sin\\frac{x-y}{2}"
        }
      ],
      rules: [
        "If $\\pi < \\alpha < \\frac{3\\pi}{2}$ (QIII), then $\\frac{\\pi}{2} < \\frac{\\alpha}{2} < \\frac{3\\pi}{4}$ (QII) — so $\\sin(\\alpha/2) > 0$ and $\\cos(\\alpha/2) < 0$!",
        "The $\\pm$ in half-angle formulas does NOT mean 'both signs'; it means 'choose ONE sign from the quadrant of $\\alpha/2$'."
      ],
      example: {
        title: "Power reduction (Suggested Ex II #35)",
        math: "\\sin^4 x + \\cos^2 x = \\left(\\frac{1-\\cos 2x}{2}\\right)^2 + \\frac{1+\\cos 2x}{2} = \\frac{7 + \\cos 4x}{8}"
      }
    },
    {
      id: "atrig-equations",
      category: "analytic",
      section: "§6.5",
      title: "Solving Trigonometric Equations: Multiple Angles, Factoring & Extraneous Poles",
      summary: "Write general solutions first, divide the $+2n\\pi$ period by $k$ for $kx$, and never divide out a trig factor that can vanish.",
      keywords: "trigonometric equations solve general solution interval multiple angle factoring root loss extraneous",
      steps: [
        {
          heading: "1. Multiple & compound angles: divide the period too!",
          text: "For $\\sin(kx) = c$, first solve $kx = \\theta_0 + 2n\\pi$ and $kx = (\\pi - \\theta_0) + 2n\\pi$, then divide EVERY term (including $2n\\pi$) by $k$ BEFORE enumerating $n = 0, 1, \\dots, k-1$ inside $[0, 2\\pi)$.",
          math: "2\\sin(2x) - \\sqrt{3} = 0 \\implies 2x = \\frac{\\pi}{3} + 2n\\pi,\\; \\frac{2\\pi}{3} + 2n\\pi \\implies x = \\frac{\\pi}{6} + n\\pi,\\; \\frac{\\pi}{3} + n\\pi"
        },
        {
          heading: "2. Factor instead of dividing — and check domain exclusions!",
          text: "In $\\tan x\\sin^2 x = \\tan x$ (§6.5 Slide 13), move $\\tan x$ left and factor: $\\tan x(\\sin^2 x - 1) = 0$. Keep $\\tan x = 0 \\implies \\{0, \\pi\\}$, but REJECT $\\sin x = \\pm 1$ ($\\frac{\\pi}{2}, \\frac{3\\pi}{2}$) because $\\tan x$ is undefined there!"
        }
      ],
      rules: [
        "When squaring both sides to apply a Pythagorean identity (e.g., $\\sin x + \\cos x = 1$), ALWAYS verify candidates in the original equation to discard extraneous roots.",
        "For $\\tan(kx) = c$ and $\\cot(kx) = c$, the base period is $+n\\pi$, not $+2n\\pi$."
      ],
      example: {
        title: "Worked example (Suggested Ex II #38)",
        math: "2\\sin(2x) - \\sqrt{3} = 0 \\text{ on } [0, 2\\pi) \\implies \\left\\{\\frac{\\pi}{6},\\; \\frac{\\pi}{3},\\; \\frac{7\\pi}{6},\\; \\frac{4\\pi}{3}\\right\\}"
      }
    }
  ];

  function normSearch(s) {
    return String(s || "")
      .toLowerCase()
      .replace(/−/g, "-")
      .replace(/×/g, "x")
      .replace(/π/g, "pi")
      .replace(/θ/g, "theta")
      .replace(/α/g, "alpha")
      .replace(/β/g, "beta")
      .replace(/√/g, "sqrt")
      .replace(/≤/g, "<=")
      .replace(/≥/g, ">=")
      .replace(/∞/g, "inf")
      .replace(/⁻¹/g, "-1")
      .replace(/²/g, "2").replace(/³/g, "3")
      .replace(/[§,?!·•()[\]{}$\\]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function searchDocs(query, category = "all") {
    const q = normSearch(query);
    const pool = category && category !== "all"
      ? GUIDES.filter((g) => g.category === category)
      : GUIDES.slice();
    if (!q) return pool;
    const tokens = q.split(" ").filter(Boolean);
    const scored = [];
    for (const g of pool) {
      const tN = normSearch(g.title);
      const sN = normSearch(g.section);
      const sumN = normSearch(g.summary);
      const kwN = normSearch(g.keywords);
      let score = 0;
      let ok = true;
      for (const tok of tokens) {
        let best = 0;
        if (tN.includes(tok)) best = 100;
        else if (sN.includes(tok)) best = 85;
        else if (kwN.includes(tok)) best = 70;
        else if (sumN.includes(tok)) best = 50;
        if (best === 0) { ok = false; break; }
        score += best;
      }
      if (ok) scored.push({ g, score });
    }
    scored.sort((a, b) => b.score - a.score);
    return scored.map((x) => x.g);
  }

  const SHORT_TITLES = {
    "alg-factoring": "Factoring",
    "alg-complex": "Complex a + bi",
    "alg-equations": "Equations & root loss",
    "alg-inequalities": "Inequalities",
    "geo-lines": "Lines & slopes",
    "geo-circles": "Circles",
    "func-domain": "Domain laws",
    "func-transforms": "Transformations",
    "func-symmetry": "Symmetry",
    "func-dq": "Difference quotient",
    "func-composition": "Composition",
    "poly-vertex": "Vertex form",
    "poly-division": "Long & synthetic division",
    "poly-zeros": "Zeros & Descartes",
    "rat-asymptotes": "Asymptotes & extrema",
    "rat-inequalities": "Sign charts",
    "exp-inverse": "Inverse f⁻¹(x)",
    "exp-logs": "Log laws",
    "exp-equations": "Exp & log equations",
    "trig-unitcircle": "Unit circle & ASTC",
    "trig-graphs": "Trig graphs",
    "trig-inverse": "Inverse trig",
    "atrig-identities": "Identities",
    "atrig-sumdiff": "Sum/diff & k·sin(x+α)",
    "atrig-doublehalf": "Double & half-angle",
    "atrig-equations": "Trig equations"
  };

  GUIDES.forEach((g) => { g.shortTitle = SHORT_TITLES[g.id] || g.title; });

  const MODE_DOC_MAP = {
    functions: ["func-transforms", "func-dq", "func-composition"],
    algebra: ["alg-equations", "alg-inequalities", "alg-complex"],
    geometry: ["geo-circles", "geo-lines"],
    polynomials: ["poly-division", "poly-zeros", "poly-vertex"],
    rationals: ["rat-asymptotes", "rat-inequalities"],
    explog: ["exp-inverse", "exp-logs", "exp-equations"],
    trig: ["trig-unitcircle", "trig-graphs", "trig-inverse"],
    analytic: ["atrig-sumdiff", "atrig-doublehalf", "atrig-equations"]
  };

  function getDocsForMode(mode) {
    const ids = MODE_DOC_MAP[mode] || [];
    return ids.map((id) => GUIDES.find((g) => g.id === id)).filter(Boolean);
  }

  function getDocById(id) {
    return GUIDES.find((g) => g.id === id) || GUIDES[0];
  }

  const API = { CATEGORIES, GUIDES, searchDocs, getDocsForMode, getDocById };
  if (typeof module !== "undefined" && module.exports) module.exports = API;
  if (root) root.CalculusDocs = API;
})(typeof window !== "undefined" ? window : globalThis);
