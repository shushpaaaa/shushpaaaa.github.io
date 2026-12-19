// MatrixLab — Exact BigInt Rational Linear Algebra Engine
// Zero floating-point drift. Every operation uses reduced exact fractions p/q.

(function (global) {
  "use strict";

  function bgcd(a, b) {
    a = a < 0n ? -a : a;
    b = b < 0n ? -b : b;
    while (b !== 0n) {
      const t = a % b;
      a = b;
      b = t;
    }
    return a === 0n ? 1n : a;
  }

  class Frac {
    constructor(n, d = 1n) {
      if (typeof n === "number") {
        if (!Number.isFinite(n)) throw new Error("Non-finite number");
        if (Number.isInteger(n)) {
          n = BigInt(n);
        } else {
          const s = n.toString();
          const parts = s.split(".");
          const scale = 10n ** BigInt(parts[1].length);
          n = BigInt(parts[0] + parts[1]);
          d = BigInt(d) * scale;
        }
      }
      if (typeof d === "number") d = BigInt(Math.trunc(d));
      if (d === 0n) throw new Error("Division by zero");
      if (d < 0n) {
        n = -n;
        d = -d;
      }
      const g = bgcd(n, d);
      this.n = n / g;
      this.d = d / g;
    }

    static of(v) {
      if (v instanceof Frac) return v;
      if (typeof v === "bigint") return new Frac(v, 1n);
      if (typeof v === "number") return new Frac(v, 1n);
      if (typeof v === "string") return Frac.parse(v);
      return new Frac(0n, 1n);
    }

    static parse(raw) {
      const s = String(raw ?? "").trim().replace(/\s+/g, "");
      if (!s || s === "-" || s === "+") return Frac.ZERO;
      if (s.includes("/")) {
        const [a, b] = s.split("/");
        if (!a || !b) return Frac.ZERO;
        const fa = Frac.parse(a);
        const fb = Frac.parse(b);
        if (fb.isZero()) return Frac.ZERO;
        return fa.div(fb);
      }
      if (/^[+-]?\d+$/.test(s)) return new Frac(BigInt(s), 1n);
      if (/^[+-]?\d*\.\d+$/.test(s)) {
        const neg = s.startsWith("-");
        const clean = s.replace(/^[+-]/, "");
        const [intPart, decPart] = clean.split(".");
        const scale = 10n ** BigInt(decPart.length);
        const num = BigInt((intPart || "0") + decPart);
        return new Frac(neg ? -num : num, scale);
      }
      const f = Number(s);
      if (Number.isFinite(f)) return new Frac(f, 1n);
      return Frac.ZERO;
    }

    add(o) { o = Frac.of(o); return new Frac(this.n * o.d + o.n * this.d, this.d * o.d); }
    sub(o) { o = Frac.of(o); return new Frac(this.n * o.d - o.n * this.d, this.d * o.d); }
    mul(o) { o = Frac.of(o); return new Frac(this.n * o.n, this.d * o.d); }
    div(o) { o = Frac.of(o); if (o.n === 0n) throw new Error("Division by zero"); return new Frac(this.n * o.d, this.d * o.n); }
    neg() { return new Frac(-this.n, this.d); }
    abs() { return new Frac(this.n < 0n ? -this.n : this.n, this.d); }
    inv() { return Frac.ONE.div(this); }
    isZero() { return this.n === 0n; }
    isOne() { return this.n === 1n && this.d === 1n; }
    isNegOne() { return this.n === -1n && this.d === 1n; }
    isNeg() { return this.n < 0n; }
    isInt() { return this.d === 1n; }
    eq(o) { o = Frac.of(o); return this.n === o.n && this.d === o.d; }

    toFloat() {
      return Number(this.n) / Number(this.d);
    }

    toStr(decimalMode = false) {
      if (decimalMode && this.d !== 1n) {
        const val = this.toFloat();
        return Number(val.toFixed(4)).toString();
      }
      return this.d === 1n ? this.n.toString() : `${this.n.toString()}/${this.d.toString()}`;
    }
  }

  Frac.ZERO = new Frac(0n, 1n);
  Frac.ONE = new Frac(1n, 1n);
  Frac.NEG_ONE = new Frac(-1n, 1n);

  // Matrix primitives
  function fromRaw(grid) {
    return grid.map(row => row.map(v => Frac.of(v)));
  }

  function clone(M) {
    return M.map(row => row.slice());
  }

  function zeros(m, n) {
    return Array.from({ length: m }, () => Array.from({ length: n }, () => Frac.ZERO));
  }

  function eye(n) {
    const M = zeros(n, n);
    for (let i = 0; i < n; i++) M[i][i] = Frac.ONE;
    return M;
  }

  function transpose(A) {
    const m = A.length, n = A[0].length;
    const T = zeros(n, m);
    for (let i = 0; i < m; i++)
      for (let j = 0; j < n; j++)
        T[j][i] = A[i][j];
    return T;
  }

  function isSymmetric(A) {
    const m = A.length, n = A[0].length;
    if (m !== n) return false;
    for (let i = 0; i < n; i++)
      for (let j = i + 1; j < n; j++)
        if (!A[i][j].eq(A[j][i])) return false;
    return true;
  }

  function add(A, B) {
    const m = A.length, n = A[0].length;
    if (B.length !== m || B[0].length !== n) return null;
    return A.map((row, i) => row.map((v, j) => v.add(B[i][j])));
  }

  function sub(A, B) {
    const m = A.length, n = A[0].length;
    if (B.length !== m || B[0].length !== n) return null;
    return A.map((row, i) => row.map((v, j) => v.sub(B[i][j])));
  }

  function mul(A, B) {
    const m = A.length, k1 = A[0].length;
    const k2 = B.length, p = B[0].length;
    if (k1 !== k2) return null;
    const C = zeros(m, p);
    for (let i = 0; i < m; i++) {
      for (let j = 0; j < p; j++) {
        let sum = Frac.ZERO;
        for (let k = 0; k < k1; k++) sum = sum.add(A[i][k].mul(B[k][j]));
        C[i][j] = sum;
      }
    }
    return C;
  }

  function mulVec(A, v) {
    const m = A.length, n = A[0].length;
    const out = [];
    for (let i = 0; i < m; i++) {
      let s = Frac.ZERO;
      for (let j = 0; j < n; j++) s = s.add(A[i][j].mul(v[j]));
      out.push(s);
    }
    return out;
  }

  function pow(A, exp) {
    const n = A.length;
    if (n !== A[0].length) return null;
    if (exp === 0) return eye(n);
    let res = eye(n);
    let base = clone(A);
    let e = exp;
    while (e > 0) {
      if (e & 1) res = mul(res, base);
      base = mul(base, base);
      e >>= 1;
    }
    return res;
  }

  function matEq(A, B) {
    if (!A || !B || A.length !== B.length || A[0].length !== B[0].length) return false;
    for (let i = 0; i < A.length; i++)
      for (let j = 0; j < A[0].length; j++)
        if (!A[i][j].eq(B[i][j])) return false;
    return true;
  }

  // Exact minor submatrix deleting row r and col c
  function minorMatrix(A, r, c) {
    const out = [];
    for (let i = 0; i < A.length; i++) {
      if (i === r) continue;
      const row = [];
      for (let j = 0; j < A[0].length; j++) {
        if (j === c) continue;
        row.push(A[i][j]);
      }
      out.push(row);
    }
    return out;
  }

  // Exact determinant via pivot elimination (fast for any n)
  function det(A) {
    const n = A.length;
    if (n !== A[0].length) throw new Error("Determinant requires square matrix");
    if (n === 1) return A[0][0];
    if (n === 2) return A[0][0].mul(A[1][1]).sub(A[0][1].mul(A[1][0]));
    const M = clone(A);
    let swaps = 0;
    for (let col = 0; col < n; col++) {
      let piv = col;
      while (piv < n && M[piv][col].isZero()) piv++;
      if (piv === n) return Frac.ZERO;
      if (piv !== col) {
        [M[col], M[piv]] = [M[piv], M[col]];
        swaps++;
      }
      const pVal = M[col][col];
      for (let row = col + 1; row < n; row++) {
        if (M[row][col].isZero()) continue;
        const mult = M[row][col].div(pVal);
        for (let k = col; k < n; k++) {
          M[row][k] = M[row][k].sub(mult.mul(M[col][k]));
        }
      }
    }
    let prod = swaps % 2 === 1 ? Frac.NEG_ONE : Frac.ONE;
    for (let i = 0; i < n; i++) prod = prod.mul(M[i][i]);
    return prod;
  }

  // Cofactor entry C_ij = (-1)^(i+j) * det(M_ij)
  function cofactorEntry(A, i, j) {
    const Mij = minorMatrix(A, i, j);
    const d = Mij.length === 0 ? Frac.ONE : det(Mij);
    const sign = (i + j) % 2 === 0 ? Frac.ONE : Frac.NEG_ONE;
    return { minor: Mij, minorDet: d, sign, value: sign.mul(d) };
  }

  function cofactorMatrix(A) {
    const n = A.length;
    const C = zeros(n, n);
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++)
        C[i][j] = cofactorEntry(A, i, j).value;
    return C;
  }

  // Full PA = LU factorization with step trace, E_ij, M, and symmetric LDL^T
  function factorizePALU(A) {
    const n = A.length;
    const U = clone(A);
    const L = eye(n);
    const P = eye(n);
    const steps = [];
    const elementaryMatrices = [];
    let swaps = 0;
    let singular = false;

    steps.push({
      op: "Initial matrix A",
      detail: "Starting forward elimination to produce upper triangular U",
      pivot: null,
      targetRow: null,
      matrix: clone(U),
      L: clone(L),
      P: clone(P),
    });

    for (let col = 0; col < n; col++) {
      let piv = col;
      while (piv < n && U[piv][col].isZero()) piv++;
      if (piv === n) {
        singular = true;
        steps.push({
          op: `Zero pivot in column ${col + 1}`,
          detail: "No non-zero entry below diagonal. Matrix is singular (det = 0)",
          pivot: [col, col],
          targetRow: null,
          matrix: clone(U),
          L: clone(L),
          P: clone(P),
        });
        continue;
      }
      if (piv !== col) {
        [U[col], U[piv]] = [U[piv], U[col]];
        [P[col], P[piv]] = [P[piv], P[col]];
        // Swap already computed multipliers strictly left of col in L
        for (let k = 0; k < col; k++) {
          [L[col][k], L[piv][k]] = [L[piv][k], L[col][k]];
        }
        swaps++;
        const Pmat = eye(n);
        [Pmat[col], Pmat[piv]] = [Pmat[piv], Pmat[col]];
        elementaryMatrices.push({ label: `P_${col + 1}${piv + 1}`, matrix: Pmat, isSwap: true });
        steps.push({
          op: `R${col + 1} ↔ R${piv + 1}`,
          detail: `Temporary zero pivot at (${col + 1},${col + 1}). Swapped Row ${col + 1} with Row ${piv + 1}`,
          pivot: [col, col],
          targetRow: piv,
          matrix: clone(U),
          L: clone(L),
          P: clone(P),
        });
      }

      const pVal = U[col][col];
      for (let row = col + 1; row < n; row++) {
        if (U[row][col].isZero()) continue;
        const mult = U[row][col].div(pVal);
        L[row][col] = mult;
        for (let k = col; k < n; k++) {
          U[row][k] = U[row][k].sub(mult.mul(U[col][k]));
        }
        const Eij = eye(n);
        Eij[row][col] = mult.neg();
        elementaryMatrices.push({ label: `E_${row + 1}${col + 1}`, matrix: Eij, mult, isSwap: false });
        const signStr = mult.isNeg() ? `+ (${mult.neg().toStr()})` : `- (${mult.toStr()})`;
        steps.push({
          op: `R${row + 1} ← R${row + 1} ${signStr} R${col + 1}`,
          detail: `Multiplier l_${row + 1}${col + 1} = ${mult.toStr()} using pivot d_${col + 1} = ${pVal.toStr()}`,
          pivot: [col, col],
          targetRow: row,
          multiplier: mult,
          matrix: clone(U),
          L: clone(L),
          P: clone(P),
        });
      }
    }

    // Combined M such that M * A = U
    let M = eye(n);
    for (const em of elementaryMatrices) {
      M = mul(em.matrix, M);
    }

    const pivots = [];
    let detVal = swaps % 2 === 1 ? Frac.NEG_ONE : Frac.ONE;
    for (let i = 0; i < n; i++) {
      pivots.push(U[i][i]);
      detVal = detVal.mul(U[i][i]);
    }

    // Check symmetric S = L D L^T (valid when symmetric, no swaps, non-singular)
    let ldl = null;
    if (isSymmetric(A) && swaps === 0 && !singular) {
      const D = zeros(n, n);
      for (let i = 0; i < n; i++) D[i][i] = U[i][i];
      ldl = { L: clone(L), D, LT: transpose(L) };
    }

    return { P, L, U, M, elementaryMatrices, pivots, swaps, det: detVal, singular, ldl, steps };
  }

  // Forward solve L c = b (L is unit lower triangular)
  function forwardSub(L, b) {
    const n = L.length;
    const c = Array(n).fill(Frac.ZERO);
    const trace = [];
    for (let i = 0; i < n; i++) {
      let rhs = b[i];
      const terms = [];
      for (let j = 0; j < i; j++) {
        if (!L[i][j].isZero()) {
          rhs = rhs.sub(L[i][j].mul(c[j]));
          terms.push(`(${L[i][j].toStr()})(${c[j].toStr()})`);
        }
      }
      c[i] = rhs.div(L[i][i]);
      trace.push({
        idx: i + 1,
        expr: terms.length
          ? `c${i + 1} = ${b[i].toStr()} - [${terms.join(" + ")}] = ${c[i].toStr()}`
          : `c${i + 1} = ${c[i].toStr()}`,
        val: c[i],
      });
    }
    return { c, trace };
  }

  // Backward solve U x = c (U is upper triangular, non-zero diagonal)
  function backwardSub(U, c) {
    const n = U.length;
    const x = Array(n).fill(Frac.ZERO);
    const trace = [];
    for (let i = n - 1; i >= 0; i--) {
      if (U[i][i].isZero()) return null;
      let rhs = c[i];
      const terms = [];
      for (let j = i + 1; j < n; j++) {
        if (!U[i][j].isZero()) {
          rhs = rhs.sub(U[i][j].mul(x[j]));
          terms.push(`(${U[i][j].toStr()})(${x[j].toStr()})`);
        }
      }
      x[i] = rhs.div(U[i][i]);
      const numer = terms.length ? `${c[i].toStr()} - [${terms.join(" + ")}]` : `${c[i].toStr()}`;
      trace.push({
        idx: i + 1,
        expr: U[i][i].isOne()
          ? `x${i + 1} = ${numer} = ${x[i].toStr()}`
          : `x${i + 1} = (${numer}) / (${U[i][i].toStr()}) = ${x[i].toStr()}`,
        val: x[i],
      });
    }
    return { x, trace };
  }

  // Invert triangular matrix via symbolic substitution (c1, c2, ..., cn)
  function invertLowerSymbolic(L) {
    const n = L.length;
    // Each row i expresses y_i as linear combination of c_1..c_n: coeffs[i][k]
    const coeffs = zeros(n, n);
    const equations = [];
    for (let i = 0; i < n; i++) {
      coeffs[i][i] = Frac.ONE;
      for (let j = 0; j < i; j++) {
        if (L[i][j].isZero()) continue;
        for (let k = 0; k <= j; k++) {
          coeffs[i][k] = coeffs[i][k].sub(L[i][j].mul(coeffs[j][k]));
        }
      }
      if (!L[i][i].isOne()) {
        for (let k = 0; k <= i; k++) coeffs[i][k] = coeffs[i][k].div(L[i][i]);
      }
      equations.push({ varName: `y${i + 1}`, row: coeffs[i].slice() });
    }
    return { inverse: coeffs, equations };
  }

  function invertUpperSymbolic(U) {
    const n = U.length;
    const coeffs = zeros(n, n);
    const equations = [];
    for (let i = n - 1; i >= 0; i--) {
      coeffs[i][i] = Frac.ONE;
      for (let j = i + 1; j < n; j++) {
        if (U[i][j].isZero()) continue;
        for (let k = j; k < n; k++) {
          coeffs[i][k] = coeffs[i][k].sub(U[i][j].mul(coeffs[j][k]));
        }
      }
      for (let k = i; k < n; k++) coeffs[i][k] = coeffs[i][k].div(U[i][i]);
      equations.push({ varName: `x${i + 1}`, row: coeffs[i].slice() });
    }
    return { inverse: coeffs, equations };
  }

  function formatSymbolicLinear(coeffs, symPrefix = "c") {
    const parts = [];
    for (let j = 0; j < coeffs.length; j++) {
      const v = coeffs[j];
      if (v.isZero()) continue;
      const absV = v.abs();
      const coefStr = absV.isOne() ? "" : (absV.isInt() ? absV.toStr() : `(${absV.toStr()})`);
      if (parts.length === 0) {
        parts.push((v.isNeg() ? "-" : "") + coefStr + `${symPrefix}${j + 1}`);
      } else {
        parts.push((v.isNeg() ? " - " : " + ") + coefStr + `${symPrefix}${j + 1}`);
      }
    }
    return parts.length ? parts.join("") : "0";
  }

  // Full 5-method inverse bundle
  function invertAllMethods(A) {
    const n = A.length;
    const d = det(A);
    const palu = factorizePALU(A);

    // 1. Gauss-Jordan [A | I] -> [I | A^-1]
    const left = clone(A);
    const right = eye(n);
    const gjSteps = [{
      phase: "Setup",
      op: "Initial augmented matrix [ A | I ]",
      pivot: null,
      targetRow: null,
      left: clone(left),
      right: clone(right),
    }];

    let singular = d.isZero();
    if (!singular) {
      // Forward phase
      for (let col = 0; col < n; col++) {
        let piv = col;
        while (piv < n && left[piv][col].isZero()) piv++;
        if (piv !== col) {
          [left[col], left[piv]] = [left[piv], left[col]];
          [right[col], right[piv]] = [right[piv], right[col]];
          gjSteps.push({
            phase: "Forward",
            op: `R${col + 1} ↔ R${piv + 1}`,
            pivot: [col, col],
            targetRow: piv,
            left: clone(left),
            right: clone(right),
          });
        }
        const pVal = left[col][col];
        for (let row = col + 1; row < n; row++) {
          if (left[row][col].isZero()) continue;
          const mult = left[row][col].div(pVal);
          for (let k = 0; k < n; k++) {
            left[row][k] = left[row][k].sub(mult.mul(left[col][k]));
            right[row][k] = right[row][k].sub(mult.mul(right[col][k]));
          }
          const signStr = mult.isNeg() ? `+ (${mult.neg().toStr()})` : `- (${mult.toStr()})`;
          gjSteps.push({
            phase: "Forward",
            op: `R${row + 1} ← R${row + 1} ${signStr} R${col + 1}`,
            pivot: [col, col],
            targetRow: row,
            left: clone(left),
            right: clone(right),
          });
        }
      }
      // Backward phase (bottom pivot up)
      for (let col = n - 1; col >= 0; col--) {
        const pVal = left[col][col];
        for (let row = col - 1; row >= 0; row--) {
          if (left[row][col].isZero()) continue;
          const mult = left[row][col].div(pVal);
          for (let k = 0; k < n; k++) {
            left[row][k] = left[row][k].sub(mult.mul(left[col][k]));
            right[row][k] = right[row][k].sub(mult.mul(right[col][k]));
          }
          const signStr = mult.isNeg() ? `+ (${mult.neg().toStr()})` : `- (${mult.toStr()})`;
          gjSteps.push({
            phase: "Backward",
            op: `R${row + 1} ← R${row + 1} ${signStr} R${col + 1}`,
            pivot: [col, col],
            targetRow: row,
            left: clone(left),
            right: clone(right),
          });
        }
      }
      // Normalize pivots
      let scaledAny = false;
      for (let i = 0; i < n; i++) {
        if (!left[i][i].isOne()) {
          const pVal = left[i][i];
          for (let k = 0; k < n; k++) {
            left[i][k] = left[i][k].div(pVal);
            right[i][k] = right[i][k].div(pVal);
          }
          scaledAny = true;
        }
      }
      if (scaledAny) {
        gjSteps.push({
          phase: "Normalize",
          op: "Divide each row i by its pivot d_i",
          pivot: null,
          targetRow: null,
          left: clone(left),
          right: clone(right),
        });
      }
    }

    if (singular) {
      const sub = analyzeSubspaces(A);
      return {
        singular: true,
        det: Frac.ZERO,
        witness: sub.specialSolutions[0] || null,
        rank: sub.rank,
        palu,
        gjSteps,
      };
    }

    const inv = right;
    // 2. Factorization route: PA = LU => A^-1 = U^-1 L^-1 P
    const Lsym = invertLowerSymbolic(palu.L);
    const Usym = invertUpperSymbolic(palu.U);
    const Linv = Lsym.inverse;
    const Uinv = Usym.inverse;
    const UinvLinv = mul(Uinv, Linv);

    // 3. System Substitution A x = c -> exact symbolic rows
    const sysInput = A.map((row, i) => ({
      lhs: formatSymbolicLinear(row, "x"),
      rhs: `c${i + 1}`,
    }));
    const sysOutput = inv.map((row, i) => ({
      lhs: `x${i + 1}`,
      rhs: formatSymbolicLinear(row, "c"),
    }));

    // 4. Cofactor / Adjugate route
    const C = cofactorMatrix(A);
    const CT = transpose(C);

    // Verification check
    const checkProd = mul(A, inv);

    return {
      singular: false,
      det: d,
      inverse: inv,
      verified: matEq(checkProd, eye(n)),
      gjSteps,
      luRoute: {
        P: palu.P,
        L: palu.L,
        U: palu.U,
        hasSwaps: palu.swaps > 0,
        Linv,
        Uinv,
        UinvLinv,
        Leq: Lsym.equations,
        Ueq: Usym.equations,
      },
      substitution: { sysInput, sysOutput },
      cofactorRoute: { C, CT, det: d },
    };
  }

  // Determinant breakdown along chosen row or column + Sarrus + Cramer
  function determinantStudio(A, mode = "row", index = 0) {
    const n = A.length;
    const palu = factorizePALU(A);
    const d = palu.det;

    // Auto-find row/col with most zeros
    let bestMode = "row", bestIdx = 0, bestZeros = -1;
    for (let i = 0; i < n; i++) {
      let z = 0;
      for (let j = 0; j < n; j++) if (A[i][j].isZero()) z++;
      if (z > bestZeros) { bestZeros = z; bestMode = "row"; bestIdx = i; }
    }
    for (let j = 0; j < n; j++) {
      let z = 0;
      for (let i = 0; i < n; i++) if (A[i][j].isZero()) z++;
      if (z > bestZeros) { bestZeros = z; bestMode = "col"; bestIdx = j; }
    }

    // Cofactor expansion terms along selected row/col
    const terms = [];
    for (let k = 0; k < n; k++) {
      const r = mode === "row" ? index : k;
      const c = mode === "row" ? k : index;
      const entry = A[r][c];
      const cof = cofactorEntry(A, r, c);
      terms.push({
        r, c, entry,
        sign: cof.sign,
        minor: cof.minor,
        minorDet: cof.minorDet,
        cofactor: cof.value,
        product: entry.mul(cof.value),
      });
    }

    // Sarrus terms for 3x3
    let sarrus = null;
    if (n === 3) {
      const p1 = A[0][0].mul(A[1][1]).mul(A[2][2]);
      const p2 = A[0][1].mul(A[1][2]).mul(A[2][0]);
      const p3 = A[0][2].mul(A[1][0]).mul(A[2][1]);
      const m1 = A[0][2].mul(A[1][1]).mul(A[2][0]);
      const m2 = A[0][1].mul(A[1][0]).mul(A[2][2]);
      const m3 = A[0][0].mul(A[1][2]).mul(A[2][1]);
      sarrus = {
        down: [
          { label: `(${A[0][0].toStr()})(${A[1][1].toStr()})(${A[2][2].toStr()})`, val: p1 },
          { label: `(${A[0][1].toStr()})(${A[1][2].toStr()})(${A[2][0].toStr()})`, val: p2 },
          { label: `(${A[0][2].toStr()})(${A[1][0].toStr()})(${A[2][1].toStr()})`, val: p3 },
        ],
        up: [
          { label: `(${A[0][2].toStr()})(${A[1][1].toStr()})(${A[2][0].toStr()})`, val: m1 },
          { label: `(${A[0][1].toStr()})(${A[1][0].toStr()})(${A[2][2].toStr()})`, val: m2 },
          { label: `(${A[0][0].toStr()})(${A[1][2].toStr()})(${A[2][1].toStr()})`, val: m3 },
        ],
        downSum: p1.add(p2).add(p3),
        upSum: m1.add(m2).add(m3),
      };
    }

    const scale2 = new Frac(2n ** BigInt(n), 1n).mul(d);
    const negDet = (n % 2 === 0 ? Frac.ONE : Frac.NEG_ONE).mul(d);
    const allInt = A.every(row => row.every(v => v.isInt()));
    const integerInverse = allInt && (d.isOne() || d.isNegOne());

    return {
      det: d,
      palu,
      optimal: { mode: bestMode, index: bestIdx, zeros: bestZeros },
      expansion: { mode, index, terms },
      sarrus,
      properties: {
        detT: d,
        detSq: d.mul(d),
        detInv: d.isZero() ? null : d.inv(),
        detNeg: negDet,
        det2A: scale2,
        integerInverse,
      },
    };
  }

  // Cramer's Rule solver for A x = b
  function cramersRule(A, b) {
    const n = A.length;
    const d = det(A);
    const matrices = [];
    for (let j = 0; j < n; j++) {
      const Bj = clone(A);
      for (let i = 0; i < n; i++) Bj[i][j] = b[i];
      const dj = det(Bj);
      matrices.push({
        col: j,
        B: Bj,
        detB: dj,
        x: d.isZero() ? null : dj.div(d),
      });
    }
    return { detA: d, singular: d.isZero(), results: matrices };
  }

  // Rectangular m x n Subspace Analyzer: U, R (RREF), Rank r, Column Space C(A), Nullspace N(A)
  function analyzeSubspaces(A) {
    const m = A.length;
    const n = A[0].length;

    // 1. Row Echelon Form U
    const U = clone(A);
    const pivotCols = [];
    const pivotRows = [];
    let r = 0;
    for (let col = 0; col < n && r < m; col++) {
      let piv = r;
      while (piv < m && U[piv][col].isZero()) piv++;
      if (piv === m) continue;
      if (piv !== r) [U[r], U[piv]] = [U[piv], U[r]];
      const pVal = U[r][col];
      for (let row = r + 1; row < m; row++) {
        if (U[row][col].isZero()) continue;
        const mult = U[row][col].div(pVal);
        for (let k = col; k < n; k++) {
          U[row][k] = U[row][k].sub(mult.mul(U[r][k]));
        }
      }
      pivotCols.push(col);
      pivotRows.push(r);
      r++;
    }

    // 2. Reduced Row Echelon Form R
    const R = clone(U);
    for (let idx = pivotCols.length - 1; idx >= 0; idx--) {
      const pr = pivotRows[idx];
      const pc = pivotCols[idx];
      const pVal = R[pr][pc];
      for (let k = pc; k < n; k++) R[pr][k] = R[pr][k].div(pVal);
      for (let row = pr - 1; row >= 0; row--) {
        if (R[row][pc].isZero()) continue;
        const mult = R[row][pc];
        for (let k = pc; k < n; k++) {
          R[row][k] = R[row][k].sub(mult.mul(R[pr][k]));
        }
      }
    }

    const pivotSet = new Set(pivotCols);
    const freeCols = [];
    for (let j = 0; j < n; j++) if (!pivotSet.has(j)) freeCols.push(j);

    // Column space basis = ORIGINAL pivot columns of A!
    const colSpaceBasis = pivotCols.map(c => A.map(row => row[c]));

    // Nullspace special solutions from R (verified against A)
    const specialSolutions = freeCols.map(fc => {
      const vec = Array(n).fill(Frac.ZERO);
      vec[fc] = Frac.ONE;
      for (let idx = 0; idx < pivotCols.length; idx++) {
        const pc = pivotCols[idx];
        const pr = pivotRows[idx];
        vec[pc] = R[pr][fc].neg();
      }
      return vec;
    });

    const verifiedNull = specialSolutions.every(s => mulVec(A, s).every(v => v.isZero()));

    // Check if C(A) != C(U)
    const uPivotCols = pivotCols.map(c => U.map(row => row[c]));

    return {
      m, n,
      rank: pivotCols.length,
      nullity: freeCols.length,
      U, R,
      pivotCols,
      freeCols,
      colSpaceBasis,
      uPivotCols,
      specialSolutions,
      verifiedNull,
    };
  }

  function rrefWithSteps(A, b = null) {
    const m = A.length;
    const n = A[0].length;
    const augmented = Array.isArray(b) && b.length === m;
    const M = clone(A);
    const Emat = eye(m);
    const rhs = augmented ? b.map(v => [v]) : null;
    const cloneRhs = () => (rhs ? rhs.map(r => [r[0]]) : null);

    const fmtMultOp = (targetIdx, srcIdx, mult) => {
      const sign = mult.isNeg() ? "+" : "−";
      const absM = mult.abs();
      if (absM.eq(Frac.ONE)) return `R_${targetIdx + 1} ← R_${targetIdx + 1} ${sign} R_${srcIdx + 1}`;
      const coef = absM.d === 1n ? absM.toStr() : `(${absM.toStr()})`;
      return `R_${targetIdx + 1} ← R_${targetIdx + 1} ${sign} ${coef}·R_${srcIdx + 1}`;
    };

    const fmtScaleOp = (rowIdx, pVal) => {
      const invP = Frac.ONE.div(pVal);
      if (invP.eq(Frac.of(-1))) return `R_${rowIdx + 1} ← −R_${rowIdx + 1}`;
      if (invP.d === 1n) return `R_${rowIdx + 1} ← ${invP.toStr()}·R_${rowIdx + 1}`;
      return `R_${rowIdx + 1} ← (${invP.toStr()})·R_${rowIdx + 1}`;
    };

    const fmtLinComb = (coeffs, varName) => {
      let out = "";
      for (let i = 0; i < coeffs.length; i++) {
        const c = coeffs[i];
        if (!c || c.isZero()) continue;
        const neg = c.isNeg();
        const absC = c.abs();
        const coefStr = absC.eq(Frac.ONE) ? "" : (absC.d === 1n ? absC.toStr() : `(${absC.toStr()})`);
        const term = `${coefStr}${varName}_${i + 1}`;
        if (!out) out += (neg ? "−" : "") + term;
        else out += (neg ? " − " : " + ") + term;
      }
      return out || "0";
    };

    const normalizePrimitiveRow = (row) => {
      let lcmD = 1n;
      for (const c of row) {
        if (!c.isZero()) lcmD = (lcmD / bgcd(lcmD, c.d)) * c.d;
      }
      const ints = row.map(c => c.n * (lcmD / c.d));
      let g = 0n;
      for (const v of ints) {
        const av = v < 0n ? -v : v;
        if (av !== 0n) g = g === 0n ? av : bgcd(g, av);
      }
      if (g === 0n) return row.map(() => Frac.ZERO);
      let scaled = ints.map(v => v / g);
      const firstNz = scaled.find(v => v !== 0n);
      if (firstNz !== undefined && firstNz < 0n) scaled = scaled.map(v => -v);
      return scaled.map(v => new Frac(v, 1n));
    };

    const steps = [{
      phase: "start",
      op: augmented ? "Start with augmented [A | b]" : "Start with matrix A",
      detail: augmented
        ? `Reduce ${m} × ${n} matrix A alongside RHS vector b to [R | d]`
        : `Reduce ${m} × ${n} matrix A to Reduced Row Echelon Form R`,
      matrix: clone(M),
      rhs: cloneRhs(),
      pivot: null,
      targetRow: null,
    }];

    const pivotCols = [];
    const pivotRows = [];
    let r = 0;

    // Phase 1: Forward elimination (A -> U)
    for (let col = 0; col < n && r < m; col++) {
      let piv = r;
      while (piv < m && M[piv][col].isZero()) piv++;
      if (piv === m) continue;

      if (piv !== r) {
        [M[r], M[piv]] = [M[piv], M[r]];
        [Emat[r], Emat[piv]] = [Emat[piv], Emat[r]];
        if (rhs) [rhs[r], rhs[piv]] = [rhs[piv], rhs[r]];
        steps.push({
          phase: "forward",
          op: `R_${r + 1} ↔ R_${piv + 1}`,
          detail: `Swap Row ${r + 1} and Row ${piv + 1} to place a nonzero pivot in column ${col + 1}`,
          matrix: clone(M),
          rhs: cloneRhs(),
          pivot: [r, col],
          targetRow: r,
        });
      }

      const pVal = M[r][col];
      for (let row = r + 1; row < m; row++) {
        if (M[row][col].isZero()) continue;
        const mult = M[row][col].div(pVal);
        for (let k = col; k < n; k++) {
          M[row][k] = M[row][k].sub(mult.mul(M[r][k]));
        }
        for (let k = 0; k < m; k++) {
          Emat[row][k] = Emat[row][k].sub(mult.mul(Emat[r][k]));
        }
        if (rhs) rhs[row][0] = rhs[row][0].sub(mult.mul(rhs[r][0]));
        steps.push({
          phase: "forward",
          op: fmtMultOp(row, r, mult),
          detail: `Eliminate entry (${row + 1}, ${col + 1}) below pivot ${pVal.toStr()}`,
          matrix: clone(M),
          rhs: cloneRhs(),
          pivot: [r, col],
          targetRow: row,
        });
      }

      pivotCols.push(col);
      pivotRows.push(r);
      r++;
    }

    const U = clone(M);
    const Efwd = clone(Emat);
    const cVec = rhs ? rhs.map(row => row[0]) : null;
    const echelonStepIndex = steps.length - 1;

    // Phase 2: Scale each pivot to 1 and eliminate upward (U -> R)
    for (let idx = pivotCols.length - 1; idx >= 0; idx--) {
      const pr = pivotRows[idx];
      const pc = pivotCols[idx];
      const pVal = M[pr][pc];
      if (!pVal.eq(Frac.ONE)) {
        for (let k = pc; k < n; k++) M[pr][k] = M[pr][k].div(pVal);
        for (let k = 0; k < m; k++) Emat[pr][k] = Emat[pr][k].div(pVal);
        if (rhs) rhs[pr][0] = rhs[pr][0].div(pVal);
        steps.push({
          phase: "scale",
          op: fmtScaleOp(pr, pVal),
          detail: `Scale pivot (${pr + 1}, ${pc + 1}) from ${pVal.toStr()} to 1`,
          matrix: clone(M),
          rhs: cloneRhs(),
          pivot: [pr, pc],
          targetRow: pr,
        });
      }

      for (let row = pr - 1; row >= 0; row--) {
        if (M[row][pc].isZero()) continue;
        const mult = M[row][pc];
        for (let k = pc; k < n; k++) {
          M[row][k] = M[row][k].sub(mult.mul(M[pr][k]));
        }
        for (let k = 0; k < m; k++) {
          Emat[row][k] = Emat[row][k].sub(mult.mul(Emat[pr][k]));
        }
        if (rhs) rhs[row][0] = rhs[row][0].sub(mult.mul(rhs[pr][0]));
        steps.push({
          phase: "backward",
          op: fmtMultOp(row, pr, mult),
          detail: `Clear entry (${row + 1}, ${pc + 1}) above pivot 1 in Row ${pr + 1}`,
          matrix: clone(M),
          rhs: cloneRhs(),
          pivot: [pr, pc],
          targetRow: row,
        });
      }
    }

    const R = clone(M);
    const Etotal = clone(Emat);
    const dVec = rhs ? rhs.map(row => row[0]) : null;
    const pivotSet = new Set(pivotCols);
    const freeCols = [];
    for (let j = 0; j < n; j++) if (!pivotSet.has(j)) freeCols.push(j);

    const rank = pivotCols.length;
    const nullity = freeCols.length;
    const colSpaceBasis = pivotCols.map(c => A.map(row => row[c]));
    const rowSpaceBasis = pivotRows.map(pr => R[pr].slice());
    const specialSolutions = freeCols.map(fc => {
      const vec = Array(n).fill(Frac.ZERO);
      vec[fc] = Frac.ONE;
      for (let idx = 0; idx < pivotCols.length; idx++) {
        vec[pivotCols[idx]] = R[pivotRows[idx]][fc].neg();
      }
      return vec;
    });

    const inconsistentRows = [];
    let xParticular = null;
    let verifiedParticular = false;

    if (augmented && dVec) {
      for (let row = rank; row < m; row++) {
        if (!dVec[row].isZero()) inconsistentRows.push(row);
      }
      if (inconsistentRows.length === 0) {
        xParticular = Array(n).fill(Frac.ZERO);
        for (let idx = 0; idx < pivotCols.length; idx++) {
          xParticular[pivotCols[idx]] = dVec[pivotRows[idx]];
        }
        verifiedParticular = mulVec(A, xParticular).every((v, i) => v.eq(b[i]));
      }
    }

    const consistent = inconsistentRows.length === 0;
    const inconsistentRow = inconsistentRows.length ? inconsistentRows[0] : -1;

    // Exact symbolic solvability conditions on b = (b_1, ..., b_m)^T from zero rows of U = Efwd * A
    const solvabilityConditions = [];
    for (let row = rank; row < m; row++) {
      const coeffs = normalizePrimitiveRow(Efwd[row]);
      const expr = `${fmtLinComb(coeffs, "b")} = 0`;
      let evaluated = null;
      let satisfied = null;
      if (augmented && b) {
        evaluated = coeffs.reduce((acc, c, j) => acc.add(c.mul(b[j])), Frac.ZERO);
        satisfied = evaluated.isZero();
      }
      solvabilityConditions.push({ rowIndex: row, coeffs, expr, evaluated, satisfied });
    }

    // Simplified equations read directly from [R | d] or Rx = 0
    const equations = [];
    for (let i = 0; i < m; i++) {
      if (i < rank) {
        const lhs = fmtLinComb(R[i], "x");
        const rhsVal = augmented && dVec ? dVec[i] : Frac.ZERO;
        equations.push({
          kind: "pivot",
          rowIndex: i,
          pivotCol: pivotCols[i],
          lhs,
          rhs: rhsVal,
          expr: `${lhs} = ${rhsVal.toStr()}`,
        });
      } else {
        const rhsVal = augmented && dVec ? dVec[i] : Frac.ZERO;
        const bad = augmented && !rhsVal.isZero();
        equations.push({
          kind: bad ? "contradiction" : "zero",
          rowIndex: i,
          pivotCol: -1,
          lhs: "0",
          rhs: rhsVal,
          expr: `0 = ${rhsVal.toStr()}`,
        });
      }
    }

    // Exact 4-rule RREF verification certificate
    const pivotsAreOne = pivotCols.every((pc, idx) => R[pivotRows[idx]][pc].eq(Frac.ONE));
    const zerosInPivotCols = pivotCols.every((pc, idx) => {
      const pr = pivotRows[idx];
      for (let i = 0; i < m; i++) {
        if (i !== pr && !R[i][pc].isZero()) return false;
      }
      return true;
    });
    const staircaseOrder = pivotCols.every((pc, idx) => idx === 0 || pc > pivotCols[idx - 1]);
    const zeroRowsAtBottom = Array.from({ length: m - rank }, (_, k) => rank + k)
      .every(row => R[row].every(v => v.isZero()));
    const verifiedTransform = matEq(mul(Etotal, A), R) && (!augmented || mulVec(Etotal, b).every((v, i) => v.eq(dVec[i])));
    const rrefChecks = {
      pivotsAreOne,
      zerosInPivotCols,
      staircaseOrder,
      zeroRowsAtBottom,
      verifiedTransform,
      allPass: pivotsAreOne && zerosInPivotCols && staircaseOrder && zeroRowsAtBottom && verifiedTransform,
    };

    const verifiedNull = specialSolutions.every(s => mulVec(A, s).every(v => v.isZero()));
    const rankCase = (rank === m && rank === n) ? 1
      : (rank === n && rank < m) ? 2
      : (rank === m && rank < n) ? 3
      : 4;

    return {
      m, n,
      augmented,
      steps,
      echelonStepIndex,
      U, cVec, Efwd,
      R, dVec, Etotal,
      rank,
      nullity,
      pivotCols,
      pivotRows,
      freeCols,
      colSpaceBasis,
      rowSpaceBasis,
      specialSolutions,
      consistent,
      inconsistentRow,
      inconsistentRows,
      solvabilityConditions,
      equations,
      rrefChecks,
      xParticular,
      verifiedParticular,
      verifiedNull,
      rankCase,
    };
  }

  // Vector & Geometry engine
  function analyzeVectors(u, v, c1, c2) {
    const dim = u.length;
    const comb = u.map((x, i) => c1.mul(x).add(c2.mul(v[i])));
    let dotUV = Frac.ZERO, normSqU = Frac.ZERO, normSqV = Frac.ZERO;
    for (let i = 0; i < dim; i++) {
      dotUV = dotUV.add(u[i].mul(v[i]));
      normSqU = normSqU.add(u[i].mul(u[i]));
      normSqV = normSqV.add(v[i].mul(v[i]));
    }
    const lenU = Math.sqrt(normSqU.toFloat());
    const lenV = Math.sqrt(normSqV.toFloat());
    let angleDeg = null;
    if (lenU > 0 && lenV > 0) {
      const cosT = Math.max(-1, Math.min(1, dotUV.toFloat() / (lenU * lenV)));
      angleDeg = (Math.acos(cosT) * 180) / Math.PI;
    }
    // Check collinearity: u_i * v_j - u_j * v_i == 0 for all i, j
    let collinear = true;
    for (let i = 0; i < dim; i++)
      for (let j = i + 1; j < dim; j++)
        if (!u[i].mul(v[j]).eq(u[j].mul(v[i]))) collinear = false;

    const orthogonal = dotUV.isZero();
    const paraArea2D = dim === 2 ? u[0].mul(v[1]).sub(u[1].mul(v[0])).abs() : null;

    return { comb, dotUV, normSqU, normSqV, lenU, lenV, angleDeg, orthogonal, collinear, paraArea2D };
  }

  function triangleArea(p1, p2, p3) {
    const M3 = [
      [p1[0], p1[1], Frac.ONE],
      [p2[0], p2[1], Frac.ONE],
      [p3[0], p3[1], Frac.ONE],
    ];
    const d3 = det(M3);
    const e1 = [p2[0].sub(p1[0]), p2[1].sub(p1[1])];
    const e2 = [p3[0].sub(p1[0]), p3[1].sub(p1[1])];
    const d2 = e1[0].mul(e2[1]).sub(e1[1].mul(e2[0]));
    return {
      det3: d3,
      edge1: e1,
      edge2: e2,
      det2: d2,
      area: d3.abs().div(new Frac(2n, 1n)),
      collinear: d3.isZero(),
    };
  }

  function boxVolume(origin, a, b, c) {
    const e1 = [a[0].sub(origin[0]), a[1].sub(origin[1]), a[2].sub(origin[2])];
    const e2 = [b[0].sub(origin[0]), b[1].sub(origin[1]), b[2].sub(origin[2])];
    const e3 = [c[0].sub(origin[0]), c[1].sub(origin[1]), c[2].sub(origin[2])];
    const M = [e1, e2, e3];
    const d = det(M);
    return { edges: M, det: d, volume: d.abs(), coplanar: d.isZero() };
  }

  // Strict parser for grading user inputs (returns null on empty/malformed/div-by-zero)
  function tryParseFrac(raw) {
    if (raw === null || raw === undefined) return null;
    const s = String(raw).trim();
    if (!s) return null;
    if (s.includes("/")) {
      const parts = s.split("/");
      if (parts.length !== 2) return null;
      const a = parts[0].trim(), b = parts[1].trim();
      if (!/^[+-]?\d+$/.test(a) || !/^[+-]?\d+$/.test(b)) return null;
      const q = BigInt(b);
      if (q === 0n) return null;
      return new Frac(BigInt(a), q);
    }
    if (/^[+-]?\d+$/.test(s)) return new Frac(BigInt(s), 1n);
    if (/^[+-]?(\d+\.\d*|\.\d+)$/.test(s)) return Frac.parse(s);
    return null;
  }

  function randInt(lo, hi) {
    return Math.floor(Math.random() * (hi - lo + 1)) + lo;
  }

  function randNonZero(lo, hi) {
    let v = 0;
    for (let t = 0; t < 40 && v === 0; t++) v = randInt(lo, hi);
    return v === 0 ? 1 : v;
  }

  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function hasFractionalEntry(M) {
    return M.some(row => row.some(v => v.d > 1n));
  }

  function maxAbsNumDen(M) {
    let maxP = 0n, maxQ = 1n;
    for (const row of M) {
      for (const v of row) {
        const ap = v.n < 0n ? -v.n : v.n;
        if (ap > maxP) maxP = ap;
        if (v.d > maxQ) maxQ = v.d;
      }
    }
    return { maxP: Number(maxP), maxQ: Number(maxQ) };
  }

  // Strictly verified invertible matrix constructor (NEVER singular, matches difficulty)
  function buildVerifiedInverse(n, difficulty = "normal") {
    const diff = ["easy", "normal", "hard"].includes(difficulty) ? difficulty : "normal";

    for (let attempt = 0; attempt < 80; attempt++) {
      let A;
      if (n === 2) {
        const L = [[Frac.ONE, Frac.ZERO], [Frac.of(randNonZero(diff === "easy" ? -2 : -3, diff === "easy" ? 2 : 3)), Frac.ONE]];
        const u12 = Frac.of(randNonZero(diff === "easy" ? -2 : -3, diff === "easy" ? 2 : 3));
        let d1 = 1, d2 = 1;
        if (diff === "easy") {
          d2 = pick([-1, 1]);
        } else if (diff === "normal") {
          d1 = pick([1, 2]);
          d2 = pick([-1, 1]);
        } else {
          d1 = pick([1, 2, 3]);
          d2 = d1 === 1 ? pick([-5, -4, -3, 3, 4, 5]) : pick([-2, 2, -3, 3]);
        }
        const U = [[Frac.of(d1), u12], [Frac.ZERO, Frac.of(d2)]];
        A = mul(L, U);
        if (Math.random() < 0.35) A = [A[1], A[0]]; // occasional row swap for variety
      } else {
        const lim = diff === "easy" ? 1 : (diff === "hard" ? 1 : 2);
        const L = [
          [Frac.ONE, Frac.ZERO, Frac.ZERO],
          [Frac.of(randNonZero(-lim, lim)), Frac.ONE, Frac.ZERO],
          [Frac.of(randInt(-lim, lim)), Frac.of(randNonZero(-lim, lim)), Frac.ONE],
        ];
        let dDiag = [1, 1, 1];
        if (diff === "easy") {
          dDiag = [1, 1, pick([-1, 1])];
        } else if (diff === "normal") {
          dDiag = [1, pick([-1, 1]), pick([-1, 1])];
        } else {
          const k = pick([-3, -2, 2, 3]);
          const pos = pick([0, 1, 2]);
          dDiag[pos] = k;
        }
        const U = [
          [Frac.of(dDiag[0]), Frac.of(randNonZero(-lim, lim)), Frac.of(randInt(-lim, lim))],
          [Frac.ZERO, Frac.of(dDiag[1]), Frac.of(randNonZero(-lim, lim))],
          [Frac.ZERO, Frac.ZERO, Frac.of(dDiag[2])],
        ];
        A = mul(L, U);
      }

      const d = det(A);
      if (d.isZero()) continue;
      const invRes = invertAllMethods(A);
      if (invRes.singular || !invRes.inverse) continue;
      if (!matEq(mul(A, invRes.inverse), eye(n)) || !matEq(mul(invRes.inverse, A), eye(n))) continue;

      const absDet = Number(d.abs().n);
      const aStats = maxAbsNumDen(A);
      const invStats = maxAbsNumDen(invRes.inverse);

      if (diff === "easy") {
        if (absDet !== 1 || hasFractionalEntry(invRes.inverse)) continue;
        if (aStats.maxP > 6 || invStats.maxP > 8) continue;
      } else if (diff === "normal") {
        if (n === 3 && (absDet !== 1 || hasFractionalEntry(invRes.inverse))) continue;
        if (n === 2 && absDet > 2) continue;
        if (aStats.maxP > 10 || invStats.maxP > 14) continue;
      } else {
        if (absDet < 2 || absDet > 5 || !hasFractionalEntry(invRes.inverse)) continue;
        if (aStats.maxP > 12 || invStats.maxP > 24 || invStats.maxQ > 5) continue;
      }
      return { A, inverse: invRes.inverse, det: d };
    }

    // Deterministic verified fallback (mathematically guaranteed invertible)
    const fallbackRaw = n === 2
      ? (diff === "hard" ? [[2, 1], [1, 2]] : diff === "normal" ? [[2, 1], [0, 1]] : [[1, 2], [1, 3]])
      : (diff === "hard" ? [[2, 1, 0], [1, 2, 1], [0, 1, 2]] : [[1, 2, 1], [2, 5, 2], [1, 3, 2]]);
    const A = fromRaw(fallbackRaw);
    const invRes = invertAllMethods(A);
    return { A, inverse: invRes.inverse, det: invRes.det };
  }

  function buildVerifiedLU3(difficulty = "normal") {
    const diff = ["easy", "normal", "hard"].includes(difficulty) ? difficulty : "normal";
    for (let attempt = 0; attempt < 60; attempt++) {
      const lim = diff === "easy" ? 1 : 2;
      const L = [
        [Frac.ONE, Frac.ZERO, Frac.ZERO],
        [Frac.of(randNonZero(-lim, lim)), Frac.ONE, Frac.ZERO],
        [Frac.of(randInt(-lim, lim)), Frac.of(randNonZero(-lim, lim)), Frac.ONE],
      ];
      let U;
      if (diff === "hard") {
        // Introduce one clean fractional multiplier (1/2 or 1/3) while keeping A all-integer!
        const p1 = pick([2, 3]);
        const p2 = pick([2, -2, 3]);
        const p3 = randNonZero(-3, 3);
        const l21 = new Frac(BigInt(pick([-1, 1])), BigInt(p1));
        const l31 = Frac.of(randInt(-1, 1));
        const l32 = Frac.of(randNonZero(-1, 1));
        const Lh = [
          [Frac.ONE, Frac.ZERO, Frac.ZERO],
          [l21, Frac.ONE, Frac.ZERO],
          [l31, l32, Frac.ONE],
        ];
        const Uh = [
          [Frac.of(p1), Frac.of(randNonZero(-2, 2) * p1), Frac.of(randInt(-2, 2) * p1)],
          [Frac.ZERO, Frac.of(p2), Frac.of(randNonZero(-2, 2))],
          [Frac.ZERO, Frac.ZERO, Frac.of(p3)],
        ];
        const Ah = mul(Lh, Uh);
        if (hasFractionalEntry(Ah)) continue;
        const f = factorizePALU(Ah);
        if (f.swaps === 0 && !f.singular && matEq(mul(f.L, f.U), Ah) && maxAbsNumDen(Ah).maxP <= 12) {
          return { A: Ah, L: f.L, U: f.U };
        }
        continue;
      } else {
        const d1 = diff === "easy" ? pick([1, 2]) : randInt(1, 3);
        const d2 = diff === "easy" ? pick([1, 2]) : randNonZero(-3, 3);
        const d3 = diff === "easy" ? pick([-1, 1, 2]) : randNonZero(-3, 3);
        U = [
          [Frac.of(d1), Frac.of(randNonZero(-lim, lim)), Frac.of(randInt(-lim, lim))],
          [Frac.ZERO, Frac.of(d2), Frac.of(randNonZero(-lim, lim))],
          [Frac.ZERO, Frac.ZERO, Frac.of(d3)],
        ];
        const A = mul(L, U);
        const f = factorizePALU(A);
        if (f.swaps === 0 && !f.singular && matEq(mul(f.L, f.U), A) && maxAbsNumDen(A).maxP <= 14) {
          return { A, L: f.L, U: f.U };
        }
      }
    }
    const A = fromRaw([[2, 1, 0], [1, 2, 1], [0, 1, 2]]);
    const f = factorizePALU(A);
    return { A, L: f.L, U: f.U };
  }

  function buildUnimodularMix(m, diff = "normal") {
    const E = eye(m);
    const lim = diff === "easy" ? 1 : 2;
    const ops = m <= 2 ? 2 : (m === 3 ? 4 : 5);
    for (let step = 0; step < ops; step++) {
      const i = step % m;
      const j = (i + 1 + (step % (m - 1))) % m;
      const k = randNonZero(-lim, lim);
      for (let col = 0; col < m; col++) {
        E[i][col] = E[i][col].add(E[j][col].mul(Frac.of(k)));
      }
    }
    // Ensure bottom rows (when m >= 3) mix non-trivially with upper rows
    if (m >= 3) {
      for (let i = 2; i < m; i++) {
        const k0 = randNonZero(-lim, lim);
        const k1 = randNonZero(-lim, lim);
        for (let col = 0; col < m; col++) {
          E[i][col] = E[i][col]
            .add(E[0][col].mul(Frac.of(k0)))
            .add(E[1][col].mul(Frac.of(k1)));
        }
      }
    }
    // Occasional row swap on normal/hard for realistic elimination
    if (diff !== "easy" && m >= 3 && Math.random() < 0.35) {
      const r1 = randInt(0, m - 1);
      const r2 = (r1 + 1) % m;
      [E[r1], E[r2]] = [E[r2], E[r1]];
    }
    return E;
  }

  function pickPivotCols(n, r) {
    // Choose r sorted pivot column indices from 0..n-1, biasing col 0 to be a pivot most of the time
    const all = Array.from({ length: n }, (_, i) => i);
    const chosen = [];
    if (Math.random() < 0.8) {
      chosen.push(0);
      const rest = all.slice(1);
      while (chosen.length < r && rest.length) {
        const idx = randInt(0, rest.length - 1);
        chosen.push(rest.splice(idx, 1)[0]);
      }
    } else {
      const pool = all.slice();
      while (chosen.length < r && pool.length) {
        const idx = randInt(0, pool.length - 1);
        chosen.push(pool.splice(idx, 1)[0]);
      }
    }
    return chosen.sort((a, b) => a - b);
  }

  function buildVerifiedNullspace(difficulty = "normal") {
    const diff = ["easy", "normal", "hard"].includes(difficulty) ? difficulty : "normal";
    // Always 1 free variable (nullity = 1) so special solution s is a single vector,
    // with varied shapes across difficulties:
    const shapes = diff === "easy"
      ? [[2, 3, 2], [3, 3, 2]]
      : diff === "normal"
        ? [[3, 3, 2], [3, 4, 3], [4, 3, 2], [2, 3, 2]]
        : [[3, 4, 3], [4, 4, 3], [4, 3, 2], [3, 3, 2]];

    const [m, n, targetRank] = pick(shapes);
    const wantFracs = diff === "hard" && Math.random() < 0.55;

    for (let attempt = 0; attempt < 100; attempt++) {
      const pCols = pickPivotCols(n, targetRank);
      const freeCol = Array.from({ length: n }, (_, j) => j).find(j => !pCols.includes(j));
      if (freeCol === undefined) continue;

      const R = Array.from({ length: m }, () => Array(n).fill(Frac.ZERO));
      for (let i = 0; i < targetRank; i++) R[i][pCols[i]] = Frac.ONE;

      const lim = diff === "easy" ? 2 : 3;
      let hasNzInFree = false;
      for (let i = 0; i < targetRank; i++) {
        if (freeCol > pCols[i]) {
          if (wantFracs) {
            const den = pick([1, 2, 3]);
            const num = randInt(-3, 3);
            R[i][freeCol] = new Frac(BigInt(num), BigInt(den));
          } else {
            R[i][freeCol] = Frac.of(randInt(-lim, lim));
          }
          if (!R[i][freeCol].isZero()) hasNzInFree = true;
        }
      }
      if (!hasNzInFree) continue;

      // Clear row denominators first so A = E * scaledR stays 100% integer
      const scaledR = R.map(row => {
        let lcmD = 1n;
        for (const v of row) if (!v.isZero()) lcmD = (lcmD / bgcd(lcmD, v.d)) * v.d;
        const mult = new Frac(lcmD, 1n);
        return row.map(v => v.mul(mult));
      });

      const E = buildUnimodularMix(m, diff);
      const A = mul(E, scaledR);
      if (hasFractionalEntry(A)) continue;
      if (maxAbsNumDen(A).maxP > (m >= 4 ? 14 : 12)) continue;
      if (A.some(row => row.every(v => v.isZero()))) continue;

      const sub = analyzeSubspaces(A);
      if (sub.rank !== targetRank || sub.specialSolutions.length !== 1 || !sub.verifiedNull) continue;
      if (wantFracs && !hasFractionalEntry([sub.specialSolutions[0]])) continue;
      return { A, special: sub.specialSolutions[0], freeCol: sub.freeCols[0], sub };
    }
    const A = fromRaw([[1, 2, 1, 4], [2, 5, 2, 9], [1, 3, 2, 7]]);
    const sub = analyzeSubspaces(A);
    return { A, special: sub.specialSolutions[0], freeCol: sub.freeCols[0], sub };
  }

  function buildVerifiedRREF(difficulty = "normal") {
    const diff = ["easy", "normal", "hard"].includes(difficulty) ? difficulty : "normal";
    const shapes = diff === "easy"
      ? [[2, 3, 2], [2, 4, 2], [3, 3, 2]]
      : diff === "normal"
        ? [[3, 3, 2], [3, 4, 2], [3, 4, 3], [2, 4, 2], [4, 3, 2]]
        : [[3, 4, 2], [3, 5, 2], [3, 5, 3], [4, 4, 2], [4, 4, 3], [4, 5, 3]];

    const [m, n, targetRank] = pick(shapes);
    const wantFracs = diff === "hard" && Math.random() < 0.45;

    for (let attempt = 0; attempt < 100; attempt++) {
      const pCols = pickPivotCols(n, targetRank);
      const pSet = new Set(pCols);
      const fCols = Array.from({ length: n }, (_, j) => j).filter(j => !pSet.has(j));

      const R = Array.from({ length: m }, () => Array(n).fill(Frac.ZERO));
      for (let i = 0; i < targetRank; i++) R[i][pCols[i]] = Frac.ONE;

      const lim = diff === "easy" ? 2 : 3;
      let anyFrac = false;
      for (const fc of fCols) {
        let colNz = false;
        for (let i = 0; i < targetRank; i++) {
          if (fc > pCols[i]) {
            if (wantFracs && Math.random() < 0.45) {
              const den = pick([2, 3]);
              const num = randNonZero(-3, 3);
              const val = new Frac(BigInt(num), BigInt(den));
              R[i][fc] = val;
              if (val.d > 1n) anyFrac = true;
            } else {
              R[i][fc] = Frac.of(randInt(-lim, lim));
            }
            if (!R[i][fc].isZero()) colNz = true;
          }
        }
        if (!colNz && fc > pCols[0]) R[0][fc] = Frac.of(randNonZero(-2, 2));
      }
      if (wantFracs && !anyFrac) continue;

      const scaledR = R.map(row => {
        let lcmD = 1n;
        for (const v of row) if (!v.isZero()) lcmD = (lcmD / bgcd(lcmD, v.d)) * v.d;
        const mult = new Frac(lcmD, 1n);
        return row.map(v => v.mul(mult));
      });

      const E = buildUnimodularMix(m, diff);
      const A = mul(E, scaledR);
      if (hasFractionalEntry(A)) continue;
      if (maxAbsNumDen(A).maxP > (m >= 4 ? 14 : 12)) continue;
      if (A.some(row => row.every(v => v.isZero()))) continue;
      if (matEq(A, R)) continue; // Don't give an already-reduced matrix

      const sub = analyzeSubspaces(A);
      if (sub.rank !== targetRank || !matEq(sub.R, R)) continue;
      return { A, sub };
    }
    const A = fromRaw([[1, 2, 2, 2], [2, 4, 6, 8], [3, 6, 8, 10]]);
    return { A, sub: analyzeSubspaces(A) };
  }

  function maxLineZeros(A) {
    const n = A.length;
    let best = 0;
    for (let i = 0; i < n; i++) {
      let rz = 0, cz = 0;
      for (let j = 0; j < n; j++) {
        if (A[i][j].isZero()) rz++;
        if (A[j][i].isZero()) cz++;
      }
      if (rz > best) best = rz;
      if (cz > best) best = cz;
    }
    return best;
  }

  function buildVerifiedDet(difficulty = "normal") {
    const diff = ["easy", "normal", "hard"].includes(difficulty) ? difficulty : "normal";

    // Normal mode: ~50% approachable 4x4 (guaranteed 3 zeros in a row or column -> 1 clean cross-out to 3x3)
    if (diff === "normal" && Math.random() < 0.5) {
      for (let attempt = 0; attempt < 80; attempt++) {
        const A = Array.from({ length: 4 }, () => Array.from({ length: 4 }, () => Frac.of(randInt(-2, 2))));
        const useRow = Math.random() < 0.5;
        const lineIdx = randInt(0, 3);
        const keepIdx = randInt(0, 3);
        const pivotVal = Frac.of(randNonZero(-3, 3));
        for (let k = 0; k < 4; k++) {
          const v = k === keepIdx ? pivotVal : Frac.ZERO;
          if (useRow) A[lineIdx][k] = v;
          else A[k][lineIdx] = v;
        }
        // Add 1–2 extra zeros in the remaining 3x3 minor so hand expansion stays fast and clean
        const otherRows = [0, 1, 2, 3].filter(r => !useRow || r !== lineIdx);
        const otherCols = [0, 1, 2, 3].filter(c => useRow || c !== lineIdx);
        A[pick(otherRows)][pick(otherCols)] = Frac.ZERO;
        if (maxLineZeros(A) !== 3) continue;
        const d = det(A);
        const absD = Number(d.abs().n);
        if (absD >= 2 && absD <= 60) return { A, det: d };
      }
    }

    // Hard mode: ~60% 4x4 where the best row or column has exactly 2 non-zero entries (2 zeros -> 2-cofactor / combo move)
    if (diff === "hard" && Math.random() < 0.6) {
      for (let attempt = 0; attempt < 120; attempt++) {
        const A = Array.from({ length: 4 }, () => Array.from({ length: 4 }, () => Frac.of(randNonZero(-3, 3))));
        // Sprinkle a few interior zeros so the matrix looks natural, then enforce exact 2-zero best line
        for (let z = 0; z < 3; z++) A[randInt(0, 3)][randInt(0, 3)] = Frac.ZERO;
        const useRow = Math.random() < 0.5;
        const lineIdx = randInt(0, 3);
        const slots = [0, 1, 2, 3];
        for (let i = slots.length - 1; i > 0; i--) {
          const j = randInt(0, i);
          [slots[i], slots[j]] = [slots[j], slots[i]];
        }
        const [k1, k2, z1, z2] = slots;
        const v1 = Math.random() < 0.5 ? Frac.of(pick([-1, 1])) : Frac.of(randNonZero(-3, 3));
        const v2 = Frac.of(randNonZero(-3, 3));
        if (useRow) {
          A[lineIdx][k1] = v1;
          A[lineIdx][k2] = v2;
          A[lineIdx][z1] = Frac.ZERO;
          A[lineIdx][z2] = Frac.ZERO;
        } else {
          A[k1][lineIdx] = v1;
          A[k2][lineIdx] = v2;
          A[z1][lineIdx] = Frac.ZERO;
          A[z2][lineIdx] = Frac.ZERO;
        }
        // Strictly enforce best row/col has exactly 2 zeros (2 non-zero values), never 3 zeros
        if (maxLineZeros(A) !== 2) continue;
        const d = det(A);
        const absD = Number(d.abs().n);
        if (absD >= 4 && absD <= 120) return { A, det: d };
      }
    }

    for (let attempt = 0; attempt < 60; attempt++) {
      const lim = diff === "easy" ? 2 : diff === "normal" ? 3 : 4;
      const A = Array.from({ length: 3 }, () => Array.from({ length: 3 }, () => Frac.of(randInt(-lim, lim))));
      if (diff === "easy") {
        // Guarantee at least 3 zeros for fast expansion
        A[0][2] = Frac.ZERO; A[2][0] = Frac.ZERO; A[randInt(0, 2)][1] = Frac.ZERO;
      } else if (diff === "normal") {
        A[randInt(0, 2)][randInt(0, 2)] = Frac.ZERO;
      }
      const d = det(A);
      const absD = Number(d.abs().n);
      if (diff === "easy" && absD >= 1 && absD <= 18) return { A, det: d };
      if (diff === "normal" && absD >= 2 && absD <= 40) return { A, det: d };
      if (diff === "hard" && absD >= 5 && absD <= 90) return { A, det: d };
    }
    const A = fromRaw([[2, 1, 0], [1, 2, 1], [0, 1, 2]]);
    return { A, det: det(A) };
  }

  function generateDrill(kind, difficulty = "normal") {
    const diff = ["easy", "normal", "hard"].includes(difficulty) ? difficulty : "normal";
    if (kind === "inv2") {
      const { A, inverse, det: d } = buildVerifiedInverse(2, diff);
      const note = hasFractionalEntry(inverse) ? `det(A) = ${d.toStr()} · enter exact fractions like 1/3` : `det(A) = ${d.toStr()} · all entries are integers`;
      return {
        kind, difficulty: diff,
        prompt: `Compute the exact inverse A⁻¹ of this 2×2 matrix (${note})`,
        A,
        expected: inverse,
      };
    }
    if (kind === "inv3") {
      const { A, inverse, det: d } = buildVerifiedInverse(3, diff);
      const note = hasFractionalEntry(inverse) ? `det(A) = ${d.toStr()} · enter exact fractions like 1/2` : `det(A) = ${d.toStr()} · all entries are integers`;
      return {
        kind, difficulty: diff,
        prompt: `Compute the exact inverse A⁻¹ of this 3×3 matrix (${note})`,
        A,
        expected: inverse,
      };
    }
    if (kind === "det3") {
      const { A, det: d } = buildVerifiedDet(diff);
      return {
        kind, difficulty: diff,
        prompt: `Compute the exact scalar determinant det(A) of this ${A.length}×${A.length} matrix`,
        A,
        expectedScalar: d,
      };
    }
    if (kind === "lu3") {
      const { A, L, U } = buildVerifiedLU3(diff);
      return {
        kind, difficulty: diff,
        prompt: "Find the upper triangular factor U in A = LU (no row swaps required)",
        A,
        expected: U,
        expectedL: L,
      };
    }
    if (kind === "palu3") {
      const { A, P, L, U } = buildVerifiedPALU(diff);
      return {
        kind, difficulty: diff,
        prompt: "Factor A into PA = LU (at least one row exchange is required; any valid permutation P with PA = LU is accepted)",
        A,
        expectedMatrices: [
          { label: "P", data: P },
          { label: "L", data: L },
          { label: "U", data: U },
        ],
      };
    }
    if (kind === "ldl3") {
      const { S, L, D } = buildVerifiedSymmetricLDL(diff);
      return {
        kind, difficulty: diff,
        prompt: "Factor the symmetric matrix S into S = L D Lᵀ with diagonal pivot matrix D",
        A: S,
        expectedMatrices: [
          { label: "L", data: L },
          { label: "D", data: D },
          { label: "Lᵀ", data: transpose(L) },
        ],
      };
    }
    if (kind === "cof3") {
      const { A, C, ACT, det: d } = buildVerifiedCofactorMatrix(diff);
      return {
        kind, difficulty: diff,
        prompt: "Find the full 3×3 cofactor matrix C = [Cᵢⱼ], then compute the product ACᵀ",
        A,
        expectedMatrices: [
          { label: "C", data: C },
          { label: "ACᵀ", data: ACT },
        ],
        metaDet: d,
      };
    }
    if (kind === "subspace_check") {
      const sc = buildVerifiedSubspaceCheck(diff);
      return {
        kind, difficulty: diff,
        prompt: sc.prompt,
        ruleBadge: sc.ruleBadge,
        choices: [
          { id: "yes", label: "Yes, it is a subspace" },
          { id: "no", label: "No, not a subspace" },
        ],
        expectedChoice: sc.expected,
        hint: sc.hint,
        explanation: sc.explanation,
      };
    }
    if (kind === "colspace_check") {
      const cs = buildVerifiedColSpaceCheck(diff);
      return {
        kind, difficulty: diff,
        prompt: cs.prompt,
        ruleBadge: cs.ruleBadge,
        A: cs.A || null,
        given: cs.given || [],
        choices: cs.choices,
        expectedChoice: cs.expected,
        hint: cs.hint,
        explanation: cs.explanation,
      };
    }
    if (kind === "axb_complete") {
      const ax = buildVerifiedAxbComplete(diff);
      return {
        kind, difficulty: diff,
        prompt: ax.prompt,
        ruleBadge: ax.ruleBadge,
        A: ax.A,
        b: ax.b,
        given: ax.given,
        expectedMatrices: ax.expectedMatrices,
        freeCols: ax.freeCols,
        hint: ax.hint,
        explanation: ax.explanation,
      };
    }
    if (kind === "axb_cond") {
      const ac = buildVerifiedAxbCondition(diff);
      return {
        kind, difficulty: diff,
        answerType: "b_equation",
        prompt: ac.prompt,
        ruleBadge: ac.ruleBadge,
        A: ac.A,
        given: ac.given,
        expected: ac.expectedCoeffs,
        expectedText: ac.expectedText,
        hint: ac.hint,
        explanation: ac.explanation,
      };
    }
    if (kind === "axb_cases") {
      const rk = buildVerifiedAxbCases(diff);
      return {
        kind, difficulty: diff,
        prompt: rk.prompt,
        ruleBadge: rk.ruleBadge,
        A: rk.A || null,
        given: rk.given || [],
        choices: rk.choices,
        expectedChoice: rk.expected,
        hint: rk.hint,
        explanation: rk.explanation,
      };
    }
    if (kind === "axb_param") {
      const ap = buildVerifiedAxbParam(diff);
      return {
        kind, difficulty: diff,
        answerType: ap.answerType,
        prompt: ap.prompt,
        ruleBadge: ap.ruleBadge,
        A: ap.A_num,
        b: ap.b_num || null,
        given: ap.given,
        answerLabel: ap.answerLabel || null,
        expectedScalar: ap.answerType === "scalar" ? ap.expected : null,
        expectedMatrices: ap.answerType === "multi_matrix" ? ap.expectedMatrices : null,
        hint: ap.hint,
        explanation: ap.explanation,
      };
    }
    if (kind === "indep_basis_q") {
      const ib = buildVerifiedIndepBasisQ(diff);
      return {
        kind, difficulty: diff,
        prompt: ib.prompt,
        ruleBadge: ib.ruleBadge,
        A: ib.A || null,
        given: ib.given || [],
        choices: ib.choices,
        expectedChoice: ib.expected,
        hint: ib.hint,
        explanation: ib.explanation,
      };
    }
    if (kind === "basis_3spaces") {
      const b3 = buildVerifiedBasis3Spaces(diff);
      return {
        kind, difficulty: diff,
        answerType: "multi_matrix",
        prompt: b3.prompt,
        ruleBadge: b3.ruleBadge,
        A: b3.A,
        given: b3.given,
        expectedMatrices: b3.expectedMatrices,
        hint: b3.hint,
        explanation: b3.explanation,
      };
    }
    if (kind === "complete_basis") {
      const cb = buildVerifiedCompleteBasis(diff);
      return {
        kind, difficulty: diff,
        answerType: "vector",
        prompt: cb.prompt,
        ruleBadge: cb.ruleBadge,
        A: cb.A,
        given: cb.given,
        answerLabel: "v₃",
        expectedVec: cb.exampleV3,
        expected: cb.exampleV3,
        hint: cb.hint,
        explanation: cb.explanation,
      };
    }
    const { A, special, freeCol } = buildVerifiedNullspace(diff);
    return {
      kind: "null2x3", difficulty: diff,
      prompt: `Find the special solution vector s to Ax = 0 (setting free variable x${freeCol + 1} = 1)`,
      A,
      expectedVec: special,
    };
  }

  // =========================================================================
  // COMPREHENSIVE EXAM GENERATOR & EXACT GRADER (6 Topics × 20 Sub-types)
  // =========================================================================
  const EXAM_TOPICS = [
    {
      id: "vectors", name: "Vectors & geometry", section: "§1.1–1.2, §3.3",
      subtypes: [
        { id: "vec_dot", label: "Dot product u · v" },
        { id: "vec_comb", label: "Linear combination c₁u + c₂v" },
        { id: "vec_geo", label: "2D triangle area & 3D box volume" },
      ],
    },
    {
      id: "algebra", name: "Matrix algebra", section: "§1.3, §2.4, §2.7",
      subtypes: [
        { id: "mat_mul", label: "Full matrix product AB" },
        { id: "mat_entry", label: "Single product entry (AB)ᵢⱼ" },
        { id: "mat_sym", label: "Symmetric AᵀA and powers A²" },
      ],
    },
    {
      id: "elimination", name: "Elimination & LU", section: "§2.2, §2.6–2.7",
      subtypes: [
        { id: "lu_u", label: "Find upper triangular U (A = LU)" },
        { id: "lu_l", label: "Find lower triangular L (A = LU)" },
        { id: "lu_palu", label: "Full PA = LU (with row swap)" },
        { id: "lu_ldl", label: "Full symmetric S = LDLᵀ" },
        { id: "tri_solve", label: "Backward substitution Ux = c" },
      ],
    },
    {
      id: "inverse", name: "Inverses", section: "§2.5, §3.3",
      subtypes: [
        { id: "inv2", label: "2×2 exact inverse A⁻¹" },
        { id: "inv3", label: "3×3 exact inverse A⁻¹" },
        { id: "inv_cof", label: "Single entry (A⁻¹)ᵢⱼ via cofactor" },
      ],
    },
    {
      id: "determinant", name: "Determinants & Cramer", section: "§3.1–3.3",
      subtypes: [
        { id: "det_val", label: "Compute 3×3 / 4×4 det(A)" },
        { id: "det_id", label: "Determinant identities (det 2A, A⁻¹)" },
        { id: "det_cramer", label: "Cramer's rule (find xₖ)" },
        { id: "det_cof_entry", label: "Single cofactor Cᵢⱼ" },
        { id: "det_cof_mat", label: "Cofactor matrix C & ACᵀ" },
      ],
    },
    {
      id: "subspaces", name: "Subspaces, Ax = b & Basis", section: "§4.1–4.4",
      subtypes: [
        { id: "sub_check", label: "Subspace test (Yes / No)" },
        { id: "col_space_q", label: "Column space C(A) mastery" },
        { id: "null_vec", label: "Nullspace special solution s" },
        { id: "rank_null", label: "Rank r and nullity n − r" },
        { id: "rref_find", label: "Reduced row echelon form R" },
        { id: "axb_complete", label: "Complete solution x = xₚ + xₙ" },
        { id: "axb_cond", label: "Solvability condition on (b₁, b₂, b₃)" },
        { id: "axb_param", label: "Find unknown d in b or q in A" },
        { id: "axb_cases", label: "4 Rank Cases (0, 1, or ∞ solutions)" },
        { id: "indep_basis_q", label: "Independence, span & basis for ℝⁿ" },
        { id: "basis_3spaces", label: "Bases of C(A), C(Aᵀ) & N(A)" },
        { id: "complete_basis", label: "Complete a basis for ℝ³ (find v₃)" },
      ],
    },
  ];

  function isPermutationMatrix(M) {
    const n = M.length;
    if (!n || M[0].length !== n) return false;
    const colSeen = Array(n).fill(false);
    for (let i = 0; i < n; i++) {
      let ones = 0;
      for (let j = 0; j < n; j++) {
        if (M[i][j].eq(Frac.ONE)) {
          ones++;
          if (colSeen[j]) return false;
          colSeen[j] = true;
        } else if (!M[i][j].isZero()) {
          return false;
        }
      }
      if (ones !== 1) return false;
    }
    return true;
  }

  function isUnitLowerTriangular(M) {
    const n = M.length;
    if (!n || M[0].length !== n) return false;
    for (let i = 0; i < n; i++) {
      if (!M[i][i].eq(Frac.ONE)) return false;
      for (let j = i + 1; j < n; j++) if (!M[i][j].isZero()) return false;
    }
    return true;
  }

  function isUpperTriangular(M) {
    const n = M.length;
    if (!n || M[0].length !== n) return false;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < i; j++) if (!M[i][j].isZero()) return false;
    }
    return true;
  }

  function buildVerifiedPALU(difficulty = "normal") {
    const diff = ["easy", "normal", "hard"].includes(difficulty) ? difficulty : "normal";
    for (let attempt = 0; attempt < 80; attempt++) {
      if (diff === "hard" && Math.random() < 0.55) {
        // Column-2 zero pivot trap (requires row swap AFTER Column 1, so L multipliers swap too!)
        const p1 = pick([1, 2]);
        const m21 = randNonZero(-2, 2);
        const m31 = randNonZero(-2, 2);
        const u12 = randNonZero(-2, 2);
        const u13 = randInt(-2, 2);
        const u23 = randNonZero(-2, 2);
        const u32 = randNonZero(-2, 2);
        const u33 = randInt(-2, 2);
        // Row 1 = [p1, u12, u13], Row 2 = m21*Row1 + [0, 0, u23], Row 3 = m31*Row1 + [0, u32, u33]
        const A = fromRaw([
          [p1, u12, u13],
          [m21 * p1, m21 * u12, m21 * u13 + u23],
          [m31 * p1, m31 * u12 + u32, m31 * u13 + u33],
        ]);
        const f = factorizePALU(A);
        if (!f.singular && f.swaps >= 1 && matEq(mul(f.P, A), mul(f.L, f.U)) && maxAbsNumDen(A).maxP <= 12 && maxAbsNumDen(f.L).maxQ <= 3) {
          return { A, P: f.P, L: f.L, U: f.U, swaps: f.swaps };
        }
        continue;
      }

      const lim = diff === "easy" ? 2 : 3;
      const L = [
        [Frac.ONE, Frac.ZERO, Frac.ZERO],
        [Frac.of(diff === "easy" ? 0 : randInt(-lim, lim)), Frac.ONE, Frac.ZERO],
        [Frac.of(randNonZero(-lim, lim)), Frac.of(randNonZero(-lim, lim)), Frac.ONE],
      ];
      const U = [
        [Frac.of(diff === "easy" ? 1 : pick([1, 2])), Frac.of(randInt(-2, 2)), Frac.of(randNonZero(-2, 2))],
        [Frac.ZERO, Frac.of(diff === "easy" ? pick([-1, 1]) : randNonZero(-2, 2)), Frac.of(randInt(-2, 2))],
        [Frac.ZERO, Frac.ZERO, Frac.of(randNonZero(-3, 3))],
      ];
      const B = mul(L, U);
      // Force row swap at Column 1 by placing a row with leading 0 in Row 1
      let A;
      if (B[1][0].isZero()) {
        A = [B[1], B[0], B[2]];
      } else {
        continue;
      }
      if (diff === "hard" && Math.random() < 0.5) {
        // Scale Row 1 of B (now Row 2 of A) by 2 to introduce clean halves in L
        A = [B[1], [B[0][0].mul(2), B[0][1].mul(2), B[0][2].mul(2)], B[2]];
      }
      const f = factorizePALU(A);
      if (f.singular || f.swaps < 1) continue;
      if (!matEq(mul(f.P, A), mul(f.L, f.U))) continue;
      if (diff !== "hard" && (hasFractionalEntry(f.L) || hasFractionalEntry(f.U))) continue;
      if (maxAbsNumDen(A).maxP > 12 || maxAbsNumDen(f.U).maxP > 14 || maxAbsNumDen(f.L).maxQ > 3) continue;
      return { A, P: f.P, L: f.L, U: f.U, swaps: f.swaps };
    }
    const A = diff === "hard"
      ? fromRaw([[1, 1, 0], [2, 2, 1], [1, 3, 1]])
      : fromRaw([[0, 1, 1], [1, 0, 1], [2, 3, 4]]);
    const f = factorizePALU(A);
    return { A, P: f.P, L: f.L, U: f.U, swaps: f.swaps };
  }

  function buildVerifiedSymmetricLDL(difficulty = "normal") {
    const diff = ["easy", "normal", "hard"].includes(difficulty) ? difficulty : "normal";
    for (let attempt = 0; attempt < 60; attempt++) {
      if (diff === "hard") {
        // Tridiagonal or symmetric integer matrix whose pivots produce clean exact fractions (like HW3 §2.7(4): 2, 3/2, 4/3)
        const a = pick([2, 3]);
        const b = pick([-1, 1]);
        const c = pick([2, 3]);
        const d = pick([-1, 1]);
        const e = pick([2, 3]);
        const S = fromRaw([[a, b, 0], [b, c, d], [0, d, e]]);
        const f = factorizePALU(S);
        if (f.swaps === 0 && !f.singular && f.ldl && f.pivots.some(p => p.d > 1n)) {
          const recon = mul(mul(f.ldl.L, f.ldl.D), f.ldl.LT);
          if (matEq(recon, S)) return { S, L: f.ldl.L, D: f.ldl.D, pivots: f.pivots };
        }
        continue;
      }
      const lim = diff === "easy" ? 1 : 2;
      const L = [
        [Frac.ONE, Frac.ZERO, Frac.ZERO],
        [Frac.of(randNonZero(-lim, lim)), Frac.ONE, Frac.ZERO],
        [Frac.of(randInt(-lim, lim)), Frac.of(randNonZero(-lim, lim)), Frac.ONE],
      ];
      const pivots = [
        Frac.of(diff === "easy" ? pick([1, 2]) : randInt(1, 3)),
        Frac.of(diff === "easy" ? pick([1, 2]) : randNonZero(-3, 3)),
        Frac.of(diff === "easy" ? pick([-1, 1, 2]) : randNonZero(-3, 3)),
      ];
      const D = [
        [pivots[0], Frac.ZERO, Frac.ZERO],
        [Frac.ZERO, pivots[1], Frac.ZERO],
        [Frac.ZERO, Frac.ZERO, pivots[2]],
      ];
      const S = mul(mul(L, D), transpose(L));
      const f = factorizePALU(S);
      if (f.swaps === 0 && !f.singular && f.ldl && maxAbsNumDen(S).maxP <= 16) {
        const recon = mul(mul(f.ldl.L, f.ldl.D), f.ldl.LT);
        if (matEq(recon, S)) return { S, L: f.ldl.L, D: f.ldl.D, pivots: f.pivots };
      }
    }
    const S = fromRaw([[2, -1, 0], [-1, 2, -1], [0, -1, 2]]);
    const f = factorizePALU(S);
    return { S, L: f.ldl.L, D: f.ldl.D, pivots: f.pivots };
  }

  function buildVerifiedCofactorMatrix(difficulty = "normal") {
    const diff = ["easy", "normal", "hard"].includes(difficulty) ? difficulty : "normal";
    for (let attempt = 0; attempt < 90; attempt++) {
      let raw;
      if (diff === "easy") {
        if (Math.random() < 0.55) {
          // Symmetric tridiagonal / near-tridiagonal (classic §5.2 style)
          const a = pick([1, 2, 3]), c = pick([1, 2, 3]), e = pick([1, 2, 3]);
          const b = pick([-1, 1]), d = pick([-1, 1]);
          raw = [[a, b, 0], [b, c, d], [0, d, e]];
        } else {
          raw = Array.from({ length: 3 }, () => Array.from({ length: 3 }, () => randInt(-2, 2)));
          raw[0][2] = 0;
          raw[2][0] = 0;
          if (Math.random() < 0.5) raw[randInt(0, 2)][randInt(0, 2)] = 0;
        }
      } else if (diff === "normal") {
        raw = Array.from({ length: 3 }, () => Array.from({ length: 3 }, () => randInt(-2, 2)));
        const zPos = pick([[0, 2], [2, 0], [1, 0], [2, 1], [0, 1]]);
        raw[zPos[0]][zPos[1]] = 0;
      } else {
        raw = Array.from({ length: 3 }, () => Array.from({ length: 3 }, () => randInt(-3, 3)));
      }
      const A = fromRaw(raw);
      const d = det(A);
      if (diff !== "hard" && d.isZero()) continue;
      if (diff === "hard" && d.isZero() && Math.random() < 0.7) continue;
      const absD = Number(d.abs().n);
      const maxD = diff === "easy" ? 8 : (diff === "normal" ? 12 : 18);
      if (absD > maxD) continue;
      const C = cofactorMatrix(A);
      const maxC = diff === "easy" ? 8 : (diff === "normal" ? 12 : 18);
      if (maxAbsNumDen(C).maxP > maxC) continue;
      const ACT = mul(A, transpose(C));
      const dI = [
        [d, Frac.ZERO, Frac.ZERO],
        [Frac.ZERO, d, Frac.ZERO],
        [Frac.ZERO, Frac.ZERO, d],
      ];
      if (!matEq(ACT, dI)) continue;
      return { A, C, ACT, det: d };
    }
    const A = fromRaw([[2, -1, 0], [-1, 2, -1], [0, -1, 2]]);
    const C = cofactorMatrix(A);
    const d = det(A);
    return { A, C, ACT: mul(A, transpose(C)), det: d };
  }

  // =========================================================================
  // PROCEDURAL SUBSPACE CHECK GENERATOR (56 Families · Thousands of Variations)
  // =========================================================================
  const _recentSubspaceFams = [];

  function fmtLinExpr(terms) {
    let out = "";
    for (const [coef, name] of terms) {
      if (!coef) continue;
      const absC = Math.abs(coef);
      const mag = absC === 1 ? name : `${absC}${name}`;
      if (!out) out = coef < 0 ? `−${mag}` : mag;
      else out += coef < 0 ? ` − ${mag}` : ` + ${mag}`;
    }
    return out || "0";
  }

  function buildVerifiedSubspaceCheck(difficulty = "normal") {
    const diff = ["easy", "normal", "hard"].includes(difficulty) ? difficulty : "normal";

    const yesEasy = [
      () => {
        const a = randNonZero(-5, 5), b = randNonZero(-5, 5);
        const expr = fmtLinExpr([[a, "x"], [b, "y"]]);
        return {
          fam: "y_lin_r2",
          ruleBadge: "ℝ² · Linear equation",
          prompt: `Is the set of all vectors (x, y) in ℝ² satisfying ${expr} = 0 a subspace of ℝ²?`,
          expected: "yes",
          hint: "Check all 3 rules: does (0, 0) satisfy it, does scaling by c keep it = 0, and does adding two solutions keep it = 0?",
          explanation: `Yes — ${expr} = 0 is a homogeneous linear equation (a line through the origin). (0, 0) gives 0, scaling gives c·0 = 0, and adding two solutions gives 0 + 0 = 0.`,
        };
      },
      () => {
        const a = randNonZero(-4, 4), b = randNonZero(-4, 4), c = randNonZero(-4, 4);
        const expr = fmtLinExpr([[a, "x"], [b, "y"], [c, "z"]]);
        return {
          fam: "y_lin_r3",
          ruleBadge: "ℝ³ · Linear plane",
          prompt: `Is the set of all vectors (x, y, z) in ℝ³ satisfying ${expr} = 0 a subspace of ℝ³?`,
          expected: "yes",
          hint: "Check (0, 0, 0), scaling by any number c, and adding two vectors that both give 0.",
          explanation: `Yes — ${expr} = 0 defines a flat plane through (0, 0, 0). Zero passes, scaling multiplies 0 by c (still 0), and adding two solutions gives 0 + 0 = 0.`,
        };
      },
      () => {
        const variant = pick([
          { cond: "z = 0 (all vectors of the form (x, y, 0))", desc: "the flat xy-floor in ℝ³" },
          { cond: "x = 0 (all vectors of the form (0, y, z))", desc: "the flat yz-wall in ℝ³" },
          { cond: "y = 0 (all vectors of the form (x, 0, z))", desc: "the flat xz-wall in ℝ³" },
          { cond: "x = 0 and y = 0 (all vectors of the form (0, 0, z))", desc: "the z-axis line through the origin" },
          { cond: "y = 0 and z = 0 (all vectors of the form (x, 0, 0))", desc: "the x-axis line through the origin" },
        ]);
        return {
          fam: "y_zero_coord",
          ruleBadge: "ℝ³ · Coordinate plane / axis",
          prompt: `Is the set of all vectors (x, y, z) in ℝ³ where ${variant.cond} a subspace of ℝ³?`,
          expected: "yes",
          hint: "If a coordinate is fixed at 0, can adding two such vectors or multiplying by c ever turn that 0 into a nonzero number?",
          explanation: `Yes — this is ${variant.desc}. It contains (0, 0, 0), and adding or scaling vectors keeps the zero coordinate(s) permanently equal to 0.`,
        };
      },
      () => {
        const k = pick([-4, -3, -2, 2, 3, 4, 5]);
        const pair = pick([["y", "x"], ["z", "x"], ["z", "y"], ["x", "y"]]);
        return {
          fam: "y_prop_r3",
          ruleBadge: "ℝ³ · Proportional entries",
          prompt: `Is the set of all vectors (x, y, z) in ℝ³ where ${pair[0]} = ${k}${pair[1]} a subspace of ℝ³?`,
          expected: "yes",
          hint: `Rewrite ${pair[0]} = ${k}${pair[1]} as ${pair[0]} − (${k})${pair[1]} = 0 and check zero, scaling, and addition.`,
          explanation: `Yes — ${pair[0]} = ${k}${pair[1]} is a homogeneous linear equation (the third variable is free). Zero satisfies 0 = ${k}(0), scaling preserves the ratio, and adding two valid vectors preserves it too.`,
        };
      },
      () => {
        const variant = pick([
          { cond: "x = y = z (all three entries are equal)", shape: "the diagonal line through (0, 0, 0)" },
          { cond: "x = y (first two entries are equal)", shape: "a flat plane through (0, 0, 0)" },
          { cond: "x = −z (first and third entries are opposites)", shape: "a flat plane through (0, 0, 0)" },
          { cond: "x = y and z = 0", shape: "a straight line on the xy-floor through (0, 0, 0)" },
        ]);
        return {
          fam: "y_equal_entries",
          ruleBadge: "ℝ³ · Equal / opposite entries",
          prompt: `Is the set of all vectors (x, y, z) in ℝ³ where ${variant.cond} a subspace of ℝ³?`,
          expected: "yes",
          hint: "Test (0, 0, 0), multiply a sample vector by c, and add two sample vectors.",
          explanation: `Yes — this is ${variant.shape}. All three subspace rules (contains 0, closed under scaling, closed under addition) hold.`,
        };
      },
      () => {
        const isR2 = Math.random() < 0.45;
        return {
          fam: "y_zero_only",
          ruleBadge: isR2 ? "ℝ² · Zero subspace" : "ℝ³ · Zero subspace",
          prompt: isR2
            ? "Is the set containing ONLY the single vector {(0, 0)} a subspace of ℝ²?"
            : "Is the set containing ONLY the single vector {(0, 0, 0)} a subspace of ℝ³?",
          expected: "yes",
          hint: "Check all 3 rules on the 1-point set {0}: does it contain 0? What is 0 + 0? What is c · 0?",
          explanation: `Yes — the zero subspace Z = {0} is the smallest possible subspace: it contains 0, 0 + 0 = 0 stays in Z, and c · 0 = 0 stays in Z.`,
        };
      },
      () => {
        const dim = pick([2, 3]);
        return {
          fam: "y_whole_space",
          ruleBadge: `ℝ^${dim} · Whole space`,
          prompt: `Is the entire space ℝ^${dim} (all ${dim}D real vectors with no restrictions) a subspace of ℝ^${dim}?`,
          expected: "yes",
          hint: "Every vector space is a subspace of itself if it passes the 3 closure rules.",
          explanation: `Yes — ℝ^${dim} contains the zero vector, and adding or scaling any ${dim}D real vectors always gives another ${dim}D real vector.`,
        };
      },
    ];

    const noEasy = [
      () => {
        const isR2 = Math.random() < 0.35;
        const a = randNonZero(-4, 4), b = randNonZero(-4, 4), c = randNonZero(-4, 4);
        const k = randNonZero(-6, 6);
        const expr = isR2 ? fmtLinExpr([[a, "x"], [b, "y"]]) : fmtLinExpr([[a, "x"], [b, "y"], [c, "z"]]);
        const zeroVec = isR2 ? "(0, 0)" : "(0, 0, 0)";
        return {
          fam: "n_lin_shifted",
          ruleBadge: isR2 ? "ℝ² · Shifted line" : "ℝ³ · Shifted plane",
          prompt: `Is the set of all vectors ${isR2 ? "(x, y) in ℝ²" : "(x, y, z) in ℝ³"} satisfying ${expr} = ${k} a subspace?`,
          expected: "no",
          hint: `Plug in the zero vector ${zeroVec} first!`,
          explanation: `No — plug in ${zeroVec}: ${expr} evaluates to 0 ≠ ${k}, so the zero vector is missing (and multiplying any solution by 2 gives ${2 * k} ≠ ${k}).`,
        };
      },
      () => {
        const k = randNonZero(-5, 5);
        const coord = pick([
          { name: "z", vec: `(0, 0, ${k})`, doubled: `(0, 0, ${2 * k})`, form: `(x, y, ${k})` },
          { name: "x", vec: `(${k}, 0, 0)`, doubled: `(${2 * k}, 0, 0)`, form: `(${k}, y, z)` },
          { name: "y", vec: `(0, ${k}, 0)`, doubled: `(0, ${2 * k}, 0)`, form: `(x, ${k}, z)` },
        ]);
        return {
          fam: "n_fixed_nonzero",
          ruleBadge: "ℝ³ · Shifted coordinate",
          prompt: `Is the set of all vectors (x, y, z) in ℝ³ where ${coord.name} = ${k} (all vectors ${coord.form}) a subspace of ℝ³?`,
          expected: "no",
          hint: "Does (0, 0, 0) belong to this set? What happens if you multiply by 2?",
          explanation: `No — (0, 0, 0) has ${coord.name} = 0 ≠ ${k}. Also 2 × ${coord.vec} = ${coord.doubled} leaves the set.`,
        };
      },
      () => {
        const a = randNonZero(-4, 4), b = randInt(-4, 4), c = randInt(-4, 4);
        return {
          fam: "n_single_nonzero_pt",
          ruleBadge: "ℝ³ · Single nonzero point",
          prompt: `Is the single-vector set {(${a}, ${b}, ${c})} a subspace of ℝ³?`,
          expected: "no",
          hint: "Can a subspace contain only one nonzero point?",
          explanation: `No — it does not contain (0, 0, 0), and scaling by 2 gives (${2 * a}, ${2 * b}, ${2 * c}), which is not in the set.`,
        };
      },
      () => {
        const variant = pick([
          { cond: "x ≥ 0", dim: 3, pt: "(1, 0, 0)", neg: "(-1, 0, 0)", fail: "x = −1 < 0" },
          { cond: "y ≤ 0", dim: 3, pt: "(0, -1, 0)", neg: "(0, 1, 0)", fail: "y = 1 > 0" },
          { cond: "x ≥ 0 and y ≥ 0 (first quadrant)", dim: 2, pt: "(1, 1)", neg: "(-1, -1)", fail: "both coordinates become negative" },
          { cond: "x + y ≥ 0", dim: 2, pt: "(1, 0)", neg: "(-1, 0)", fail: "x + y = −1 < 0" },
          { cond: "x ≥ 0, y ≥ 0, and z ≥ 0 (first octant)", dim: 3, pt: "(1, 1, 1)", neg: "(-1, -1, -1)", fail: "all coordinates become negative" },
          { cond: "z > 0", dim: 3, pt: "(0, 0, 1)", neg: "(0, 0, -1)", fail: "z = −1 ≤ 0 (and (0,0,0) is missing)" },
        ]);
        return {
          fam: "n_ineq_half",
          ruleBadge: `ℝ^${variant.dim} · Inequality trap`,
          prompt: `Is the set of all vectors ${variant.dim === 2 ? "(x, y) in ℝ²" : "(x, y, z) in ℝ³"} where ${variant.cond} a subspace?`,
          expected: "no",
          hint: "Scaling must work for NEGATIVE numbers too — try multiplying a valid vector by −1!",
          explanation: `No — scaling fails: ${variant.pt} is in the set, but (−1) × ${variant.pt} = ${variant.neg} breaks the rule (${variant.fail}).`,
        };
      },
      () => {
        const k = pick([1, 2, 3, -1, -2]);
        const kStr = k === 1 ? "" : (k === -1 ? "−" : String(k));
        const variant = pick([
          { dim: 2, eq: `y = ${kStr}x²`, pt: `(1, ${k})`, sc: `(2, ${2 * k})`, check: `${k}·2² = ${4 * k} ≠ ${2 * k}` },
          { dim: 3, eq: `z = ${kStr}x²`, pt: `(1, 0, ${k})`, sc: `(2, 0, ${2 * k})`, check: `${k}·2² = ${4 * k} ≠ ${2 * k}` },
          { dim: 2, eq: `y = x³`, pt: "(1, 1)", sc: "(2, 2)", check: "2³ = 8 ≠ 2" },
          { dim: 3, eq: `y = x² + z²`, pt: "(1, 1, 0)", sc: "(2, 2, 0)", check: "2² + 0² = 4 ≠ 2" },
        ]);
        return {
          fam: "n_power_curve",
          ruleBadge: `ℝ^${variant.dim} · Nonlinear curve`,
          prompt: `Is the set of all vectors ${variant.dim === 2 ? "(x, y) in ℝ²" : "(x, y, z) in ℝ³"} where ${variant.eq} a subspace?`,
          expected: "no",
          hint: "Pick a simple nonzero point that works, then multiply it by 2 and re-check the equation.",
          explanation: `No — scaling fails: ${variant.pt} satisfies ${variant.eq}, but 2 × ${variant.pt} = ${variant.sc} fails because ${variant.check}.`,
        };
      },
      () => {
        const dim = pick([2, 3]);
        return {
          fam: "n_nonzero_only",
          ruleBadge: `ℝ^${dim} · Missing origin`,
          prompt: `Is the set of all NONZERO vectors (v ≠ 0) in ℝ^${dim} a subspace of ℝ^${dim}?`,
          expected: "no",
          hint: "Check Rule 1: does every subspace have to contain the zero vector?",
          explanation: `No — the zero vector is explicitly excluded (and scaling by 0 or adding v + (−v) = 0 immediately leaves the set).`,
        };
      },
    ];

    const yesNormal = [
      () => {
        const a = randNonZero(-3, 3), b = randNonZero(-3, 3);
        const ay = fmtLinExpr([[a, "y"]]), by = fmtLinExpr([[b, "y"]]);
        return {
          fam: "y_two_eq_line",
          ruleBadge: "ℝ³ · Intersection of 2 planes",
          prompt: `Is the set of all vectors (x, y, z) in ℝ³ where x = ${ay} AND z = ${by} a subspace of ℝ³?`,
          expected: "yes",
          hint: `Every vector has the form (${ay}, y, ${by}) = y·(${a}, 1, ${b}). Does that pass zero, scaling, and addition?`,
          explanation: `Yes — both equations are homogeneous linear (x − (${ay}) = 0 and z − (${by}) = 0). Geometrically, this is the straight line through (0, 0, 0) spanned by (${a}, 1, ${b}).`,
        };
      },
      () => {
        const a = randNonZero(-3, 3), b = randNonZero(-3, 3), c = randNonZero(-3, 3), d = randNonZero(-3, 3);
        const e1 = fmtLinExpr([[a, "x"], [b, "y"]]);
        const e2 = fmtLinExpr([[c, "y"], [d, "z"]]);
        return {
          fam: "y_two_lin_planes",
          ruleBadge: "ℝ³ · Two linear = 0 rules",
          prompt: `Is the set of all vectors (x, y, z) in ℝ³ satisfying BOTH ${e1} = 0 AND ${e2} = 0 a subspace of ℝ³?`,
          expected: "yes",
          hint: "Remember: the intersection (AND) of two subspaces is ALWAYS a subspace!",
          explanation: `Yes — each equation defines a subspace (plane through 0), and the intersection (AND) of two subspaces is always a subspace. Zero, scaling, and addition keep both equations equal to 0.`,
        };
      },
      () => {
        const a = randNonZero(-4, 4), b = randNonZero(-4, 4), c = randInt(-4, 4);
        const t1 = fmtLinExpr([[a, "t"]]), t2 = fmtLinExpr([[b, "t"]]), t3 = c === 0 ? "0" : fmtLinExpr([[c, "t"]]);
        return {
          fam: "y_param_line",
          ruleBadge: "ℝ³ · Parametric line",
          prompt: `Is the set of all vectors of the form (${t1}, ${t2}, ${t3}) for all real numbers t a subspace of ℝ³?`,
          expected: "yes",
          hint: `Factor out t: (${t1}, ${t2}, ${t3}) = t · (${a}, ${b}, ${c}). What shape is all scalar multiples of one vector?`,
          explanation: `Yes — this is the span of (${a}, ${b}, ${c}): setting t = 0 gives (0, 0, 0), adding t₁v + t₂v = (t₁ + t₂)v stays in the set, and scaling c(tv) = (ct)v stays in the set.`,
        };
      },
      () => {
        const a = randNonZero(-3, 3), b = randNonZero(-3, 3), c = randNonZero(-3, 3), d = randNonZero(-3, 3);
        const e1 = fmtLinExpr([[a, "s"], [b, "t"]]);
        const e2 = fmtLinExpr([[c, "s"]]);
        const e3 = fmtLinExpr([[d, "t"]]);
        return {
          fam: "y_param_plane",
          ruleBadge: "ℝ³ · Parametric span",
          prompt: `Is the set of all vectors of the form (${e1}, ${e2}, ${e3}) for all real numbers s and t a subspace of ℝ³?`,
          expected: "yes",
          hint: `Rewrite it as s·(${a}, ${c}, 0) + t·(${b}, 0, ${d}) — all linear combinations of two fixed vectors.`,
          explanation: `Yes — it is the span of (${a}, ${c}, 0) and (${b}, 0, ${d}). Every span of vectors passes through 0 (s = t = 0) and is closed under addition and scaling.`,
        };
      },
      () => {
        const k = pick([-3, -2, -1, 1, 2, 3, 4]);
        const rhs = fmtLinExpr([[k, "z"]]);
        return {
          fam: "y_sum_eq_coord",
          ruleBadge: "ℝ³ · Linear balance",
          prompt: `Is the set of all vectors (x, y, z) in ℝ³ where x + y = ${rhs} a subspace of ℝ³?`,
          expected: "yes",
          hint: `Move everything to one side: x + y − (${rhs}) = 0.`,
          explanation: `Yes — moving ${rhs} to the left gives a pure homogeneous linear equation equal to 0, so (0, 0, 0), addition, and scaling all pass.`,
        };
      },
      () => {
        const a = randNonZero(-3, 3), b = randNonZero(-3, 3), c = randNonZero(-3, 3), d = randNonZero(-3, 3);
        const expr = fmtLinExpr([[a, "w"], [b, "x"], [c, "y"], [d, "z"]]);
        return {
          fam: "y_r4_lin",
          ruleBadge: "ℝ⁴ · 4D hyperplane",
          prompt: `Is the set of all 4D vectors (w, x, y, z) in ℝ⁴ satisfying ${expr} = 0 a subspace of ℝ⁴?`,
          expected: "yes",
          hint: "Subspace rules work identically in ℝ⁴ — check zero, scaling, and addition.",
          explanation: `Yes — ${expr} = 0 is a homogeneous linear equation in ℝ⁴: (0,0,0,0) satisfies it, scaling multiplies 0 by c, and adding two solutions gives 0 + 0 = 0.`,
        };
      },
      () => {
        const a = randNonZero(-3, 3), b = randNonZero(-3, 3), c = randNonZero(-3, 3);
        return {
          fam: "y_orthog_vec",
          ruleBadge: "ℝ³ · Orthogonal complement",
          prompt: `Is the set of all vectors v in ℝ³ that are perpendicular to u = (${a}, ${b}, ${c}) (meaning u · v = 0) a subspace of ℝ³?`,
          expected: "yes",
          hint: `u · v = 0 is literally the linear equation ${fmtLinExpr([[a, "x"], [b, "y"], [c, "z"]])} = 0!`,
          explanation: `Yes — u · 0 = 0, u · (cv) = c(u · v) = 0, and u · (v₁ + v₂) = 0 + 0 = 0. All vectors perpendicular to a fixed vector always form a subspace.`,
        };
      },
      () => {
        const n = pick([2, 3]);
        const variant = pick([
          { desc: `symmetric ${n}×${n} matrices (Aᵀ = A)`, proof: "(0)ᵀ = 0, (cA)ᵀ = cAᵀ = cA, and (A + B)ᵀ = Aᵀ + Bᵀ = A + B" },
          { desc: `skew-symmetric ${n}×${n} matrices (Aᵀ = −A)`, proof: "(0)ᵀ = −0, (cA)ᵀ = c(−A) = −(cA), and (A + B)ᵀ = −A − B = −(A + B)" },
          { desc: `diagonal ${n}×${n} matrices`, proof: "the zero matrix is diagonal, and scaling or adding diagonal matrices keeps all off-diagonal entries 0" },
          { desc: `upper triangular ${n}×${n} matrices`, proof: "the zero matrix is upper triangular, and scaling or adding upper triangular matrices keeps all entries below the diagonal 0" },
          { desc: `${n}×${n} matrices with trace equal to 0 (sum of diagonal entries = 0)`, proof: "tr(0) = 0, tr(cA) = c·tr(A) = 0, and tr(A + B) = tr(A) + tr(B) = 0" },
          { desc: `${n}×${n} matrices whose every row sums to 0`, proof: "the zero matrix has row sums 0, and scaling or adding keeps every row sum equal to 0" },
        ]);
        return {
          fam: "y_mat_subspace",
          ruleBadge: `Matrix space M_${n}×${n}`,
          prompt: `Is the set of all ${variant.desc} a subspace of all ${n}×${n} matrices?`,
          expected: "yes",
          hint: "Check the zero matrix 0, scalar multiple cA, and sum A + B.",
          explanation: `Yes — ${variant.proof}. All three subspace rules hold.`,
        };
      },
      () => {
        const k = pick([-2, -1, 0, 1, 2]);
        const variant = pick([
          { cond: `p(${k}) = 0`, proof: `0(${k}) = 0, (cp)(${k}) = c·0 = 0, and (p+q)(${k}) = 0 + 0 = 0` },
          { cond: "p'(0) = 0 (zero slope at t = 0)", proof: "the zero polynomial has slope 0, and (cp + dq)'(0) = c·0 + d·0 = 0" },
          { cond: "p(1) = p(−1)", proof: "this is equivalent to p(1) − p(−1) = 0, which is preserved by 0, scaling, and addition" },
          { cond: "degree ≤ 2 (including the zero polynomial)", proof: "adding or scaling quadratic-or-lower polynomials never creates a t³ term, and the zero polynomial is included" },
        ]);
        return {
          fam: "y_poly_sub",
          ruleBadge: "Polynomial space P₂",
          prompt: `Is the set of all polynomials p(t) = a + bt + ct² with ${variant.cond} a subspace of P₂?`,
          expected: "yes",
          hint: "Check the zero polynomial p(t) = 0, a scaled polynomial c·p(t), and a sum p(t) + q(t).",
          explanation: `Yes — ${variant.proof}.`,
        };
      },
    ];

    const noNormal = [
      () => {
        const variant = pick([
          { dim: 2, eq: "x · y = 0", a: "(1, 0)", b: "(0, 1)", sum: "(1, 1)", fail: "1 · 1 = 1 ≠ 0" },
          { dim: 3, eq: "x · y = 0", a: "(1, 0, 0)", b: "(0, 1, 0)", sum: "(1, 1, 0)", fail: "1 · 1 = 1 ≠ 0" },
          { dim: 3, eq: "y · z = 0", a: "(0, 1, 0)", b: "(0, 0, 1)", sum: "(0, 1, 1)", fail: "1 · 1 = 1 ≠ 0" },
          { dim: 3, eq: "x · z = 0", a: "(1, 0, 0)", b: "(0, 0, 1)", sum: "(1, 0, 1)", fail: "1 · 1 = 1 ≠ 0" },
          { dim: 3, eq: "x · y · z = 0", a: "(1, 1, 0)", b: "(0, 0, 1)", sum: "(1, 1, 1)", fail: "1 · 1 · 1 = 1 ≠ 0" },
        ]);
        return {
          fam: "n_prod_zero",
          ruleBadge: `ℝ^${variant.dim} · Union trap`,
          prompt: `Is the set of all vectors ${variant.dim === 2 ? "(x, y) in ℝ²" : "(x, y, z) in ℝ³"} where ${variant.eq} a subspace?`,
          expected: "no",
          hint: "Zero and scaling BOTH pass — now test ADDITION with two different points where different entries are 0!",
          explanation: `No — addition fails! Both ${variant.a} and ${variant.b} satisfy ${variant.eq}, but their sum ${variant.sum} gives ${variant.fail}.`,
        };
      },
      () => {
        const k = pick([1, 2, 3]);
        const kStr = k === 1 ? "" : String(k);
        const variant = pick([
          { dim: 2, eq: `|x| = ${kStr}|y|`, why: `addition fails: (${k}, 1) + (${k}, −1) = (${2 * k}, 0) gives |${2 * k}| ≠ ${kStr}|0|` },
          { dim: 2, eq: `y = ${kStr}|x|`, why: `scaling by −1 fails: (1, ${k}) passes, but (−1)(1, ${k}) = (−1, −${k}) has −${k} ≠ ${kStr}|−1|` },
          { dim: 3, eq: "z = |x| + |y|", why: "scaling by −1 fails: (1, 0, 1) passes, but (−1, 0, −1) has −1 ≠ |−1| + |0| = 1" },
          { dim: 3, eq: "|x| = |z|", why: "addition fails: (1, 0, 1) + (1, 0, −1) = (2, 0, 0) gives |2| ≠ |0|" },
        ]);
        return {
          fam: "n_abs_trap",
          ruleBadge: `ℝ^${variant.dim} · Absolute value trap`,
          prompt: `Is the set of all vectors ${variant.dim === 2 ? "(x, y) in ℝ²" : "(x, y, z) in ℝ³"} where ${variant.eq} a subspace?`,
          expected: "no",
          hint: "Try multiplying by −1, and try adding two vectors with opposite signs!",
          explanation: `No — ${variant.why}.`,
        };
      },
      () => {
        const a = randNonZero(-3, 3), k = randNonZero(-4, 4);
        const ay = fmtLinExpr([[a, "y"]]);
        return {
          fam: "n_two_eq_shifted",
          ruleBadge: "ℝ³ · Shifted intersection",
          prompt: `Is the set of all vectors (x, y, z) in ℝ³ where x = ${ay} AND z = ${k} a subspace of ℝ³?`,
          expected: "no",
          hint: "Check BOTH equations at (0, 0, 0).",
          explanation: `No — even though x = ${ay} passes through 0, the second rule z = ${k} excludes (0, 0, 0) (and doubling any valid vector makes z = ${2 * k} ≠ ${k}).`,
        };
      },
      () => {
        const variant = pick([
          { cond: "x, y, and z are all INTEGERS (whole numbers)", fail: "scaling by 1/2 breaks it: (1, 1, 1) is in the set, but (1/2)(1, 1, 1) = (0.5, 0.5, 0.5) is not integers" },
          { cond: "the first entry x is an INTEGER (whole number)", fail: "scaling by 1/2 breaks it: (1, 0, 0) is in the set, but (0.5, 0, 0) is not" },
          { cond: "x, y, and z are all RATIONAL numbers (fractions p/q)", fail: "scaling by an irrational real scalar √2 breaks it: √2 · (1, 0, 0) = (√2, 0, 0) is not rational" },
        ]);
        return {
          fam: "n_integers_rationals",
          ruleBadge: "ℝ³ · Discrete / scalar trap",
          prompt: `Is the set of all vectors (x, y, z) in ℝ³ where ${variant.cond} a subspace of ℝ³?`,
          expected: "no",
          hint: "Remember: scalar multiplication must work for EVERY real number c (including fractions like 1/2 and irrationals like √2)!",
          explanation: `No — ${variant.fail}.`,
        };
      },
      () => {
        const k = randNonZero(-4, 4), a = randNonZero(-3, 3), b = randNonZero(-3, 3);
        const first = a < 0 ? `${k} − ${fmtLinExpr([[-a, "t"]])}` : `${k} + ${fmtLinExpr([[a, "t"]])}`;
        const t2 = fmtLinExpr([[b, "t"]]);
        return {
          fam: "n_shifted_param",
          ruleBadge: "ℝ³ · Shifted parametric line",
          prompt: `Is the set of all vectors of the form (${first}, ${t2}, ${t2}) for all real numbers t a subspace of ℝ³?`,
          expected: "no",
          hint: "Try to find a value of t that produces (0, 0, 0).",
          explanation: `No — to make the 2nd and 3rd entries 0 you need t = 0, which gives (${k}, 0, 0) ≠ (0, 0, 0). The line misses the origin!`,
        };
      },
      () => {
        const variant = pick([
          { cond: "x = 0 OR y = 0", a: "(1, 0, 0)", b: "(0, 1, 0)", sum: "(1, 1, 0)" },
          { cond: "x = y OR x = −y", a: "(1, 1, 0)", b: "(1, -1, 0)", sum: "(2, 0, 0)" },
          { cond: "z = 0 OR x = 0", a: "(1, 0, 0)", b: "(0, 0, 1)", sum: "(1, 0, 1)" },
        ]);
        return {
          fam: "n_union_or",
          ruleBadge: "ℝ³ · Union (OR) trap",
          prompt: `Is the set of all vectors (x, y, z) in ℝ³ where ${variant.cond} a subspace of ℝ³?`,
          expected: "no",
          hint: "Intersection (AND) of subspaces is a subspace, but what about UNION (OR)? Try adding one vector from each branch!",
          explanation: `No — union fails addition: ${variant.a} satisfies one branch and ${variant.b} satisfies the other, but ${variant.a} + ${variant.b} = ${variant.sum} satisfies NEITHER.`,
        };
      },
      () => {
        const r = pick([1, 2, 3]);
        const variant = pick([
          { dim: 2, desc: `x² + y² = ${r * r} (circle of radius ${r})`, fail: `(0, 0) fails (0 ≠ ${r * r}), and doubling (${r}, 0) gives (${2 * r}, 0) with radius ${2 * r}` },
          { dim: 2, desc: `x² + y² ≤ ${r * r} (solid disk of radius ${r})`, fail: `scaling fails: (${r}, 0) is inside, but 2·(${r}, 0) = (${2 * r}, 0) shoots outside the disk` },
          { dim: 3, desc: "‖v‖ = 1 (all unit vectors of length 1)", fail: "the zero vector has length 0 ≠ 1, and scaling a unit vector by 2 gives length 2" },
          { dim: 3, desc: "‖v‖ ≤ 1 (all vectors of length at most 1)", fail: "scaling by 2 breaks it: (1, 0, 0) has length 1, but 2·(1, 0, 0) = (2, 0, 0) has length 2 > 1" },
        ]);
        return {
          fam: "n_norm_ball",
          ruleBadge: `ℝ^${variant.dim} · Bounded / norm set`,
          prompt: `Is the set of all vectors in ℝ^${variant.dim} with ${variant.desc} a subspace?`,
          expected: "no",
          hint: "Try multiplying a vector in the set by 2!",
          explanation: `No — ${variant.fail}.`,
        };
      },
      () => {
        const k = randNonZero(-3, 3);
        const variant = pick([
          { desc: "invertible 2×2 matrices (det(A) ≠ 0)", fail: "the zero matrix is not invertible (and I + (−I) = 0 leaves the set)" },
          { desc: "singular 2×2 matrices (det(A) = 0)", fail: "addition fails: [[1,0],[0,0]] and [[0,0],[0,1]] both have det = 0, but their sum is I with det(I) = 1 ≠ 0" },
          { desc: "2×2 matrices with det(A) = 1", fail: "the zero matrix has det = 0 ≠ 1 (and det(2I) = 4 ≠ 1)" },
          { desc: `2×2 matrices with trace equal to ${k} (tr(A) = ${k})`, fail: `the zero matrix has tr(0) = 0 ≠ ${k} (and scaling by 2 doubles the trace to ${2 * k})` },
          { desc: "2×2 matrices whose entries are all ≥ 0", fail: "scaling by −1 turns positive entries negative and kicks the matrix out of the set" },
          { desc: "singular 3×3 matrices (det(A) = 0)", fail: "addition fails: diag(1, 0, 0) + diag(0, 1, 1) = I has det = 1 ≠ 0" },
        ]);
        return {
          fam: "n_mat_nonsub",
          ruleBadge: "Matrix space · Classic trap",
          prompt: `Is the set of all ${variant.desc} a subspace of all matrices of that size?`,
          expected: "no",
          hint: "Test the zero matrix, scaling by −1 or 2, AND adding two simple matrices like [[1,0],[0,0]] + [[0,0],[0,1]]!",
          explanation: `No — ${variant.fail}.`,
        };
      },
      () => {
        const k = randNonZero(-3, 3);
        const deg = pick([2, 3]);
        const variant = pick([
          { desc: `polynomials p(t) of degree ≤ 2 with p(0) = ${k}`, fail: `the zero polynomial gives 0(0) = 0 ≠ ${k}` },
          { desc: `polynomials p(t) of degree ≤ 2 with p(1) = ${k}`, fail: `the zero polynomial gives 0(1) = 0 ≠ ${k} (and (p+q)(1) = ${2 * k})` },
          { desc: `polynomials of EXACT degree ${deg} (leading coefficient ≠ 0)`, fail: `the zero polynomial is missing, and t^${deg} + (−t^${deg}) = 0 drops below degree ${deg}` },
        ]);
        return {
          fam: "n_poly_nonsub",
          ruleBadge: "Polynomial space · Trap",
          prompt: `Is the set of all ${variant.desc} a subspace of polynomials?`,
          expected: "no",
          hint: "Check whether the zero polynomial p(t) = 0 is included and whether adding two polynomials can cancel the top term.",
          explanation: `No — ${variant.fail}.`,
        };
      },
    ];

    const yesHard = [
      () => {
        const a = pick([1, 2, 3, 4]), b = pick([1, 2, 3, 4]), c = pick([1, 2, 3, 4]);
        const expr = fmtLinExpr([[a, "x²"], [b, "y²"], [c, "z²"]]);
        return {
          fam: "yh_disguised_zero_sq",
          ruleBadge: "ℝ³ · Disguised subspace",
          prompt: `Is the set of all real vectors (x, y, z) in ℝ³ satisfying ${expr} = 0 a subspace of ℝ³?`,
          expected: "yes",
          hint: "Squares of real numbers are never negative — which real vector(s) can actually satisfy this?",
          explanation: `Yes! Since ${a}x², ${b}y², ${c}z² ≥ 0, the ONLY real solution is (0, 0, 0). The zero subspace {(0, 0, 0)} is a valid 0D subspace!`,
        };
      },
      () => {
        const a = pick([1, 2, 3]), b = pick([1, 2, 3]), c = pick([1, 2, 3]);
        const expr = fmtLinExpr([[a, "|x|"], [b, "|y|"], [c, "|z|"]]);
        return {
          fam: "yh_disguised_zero_abs",
          ruleBadge: "ℝ³ · Disguised subspace",
          prompt: `Is the set of all vectors (x, y, z) in ℝ³ satisfying ${expr} = 0 a subspace of ℝ³?`,
          expected: "yes",
          hint: "Absolute values are ≥ 0 — can any nonzero vector make a sum of positive absolute values equal 0?",
          explanation: `Yes! A sum of nonnegative terms equals 0 ONLY when x = y = z = 0. That leaves {(0, 0, 0)}, which IS a subspace.`,
        };
      },
      () => {
        const a = pick([1, 2, 3]), b = pick([1, 2, 3]);
        const p1 = a === 1 ? "x − y" : `x − ${a}y`;
        const p2 = b === 1 ? "y − z" : `y − ${b}z`;
        return {
          fam: "yh_disguised_line_sq",
          ruleBadge: "ℝ³ · Sum of squares disguise",
          prompt: `Is the set of all real vectors (x, y, z) in ℝ³ satisfying (${p1})² + (${p2})² = 0 a subspace of ℝ³?`,
          expected: "yes",
          hint: "When does A² + B² = 0 for real numbers A and B?",
          explanation: `Yes! Over ℝ, (${p1})² + (${p2})² = 0 holds if and only if BOTH ${p1} = 0 AND ${p2} = 0 — an intersection of two linear planes through 0 (a 1D line subspace!).`,
        };
      },
      () => {
        const a = randNonZero(-3, 3), b = randNonZero(-3, 3), c = randNonZero(-3, 3);
        const expr = fmtLinExpr([[a, "x"], [b, "y"], [c, "z"]]);
        return {
          fam: "yh_disguised_plane_sq",
          ruleBadge: "ℝ³ · Squared linear disguise",
          prompt: `Is the set of all vectors (x, y, z) in ℝ³ satisfying (${expr})² = 0 a subspace of ℝ³?`,
          expected: "yes",
          hint: "When is u² = 0?",
          explanation: `Yes! u² = 0 if and only if u = 0, so (${expr})² = 0 is literally the exact same plane ${expr} = 0 through the origin.`,
        };
      },
      () => {
        const k = pick([-3, -2, -1, 1, 2, 3]);
        const mid = 2 * k;
        const expr = fmtLinExpr([[1, "x²"], [mid, "xy"], [k * k, "y²"]]);
        const lin = fmtLinExpr([[1, "x"], [k, "y"]]);
        return {
          fam: "yh_perfect_sq",
          ruleBadge: "ℝ² · Factorable quadratic",
          prompt: `Is the set of all real vectors (x, y) in ℝ² satisfying ${expr} = 0 a subspace of ℝ²?`,
          expected: "yes",
          hint: `Try factoring ${expr} as a perfect square!`,
          explanation: `Yes! ${expr} factors as (${lin})² = 0, which holds if and only if ${lin} = 0 — a single straight line through the origin!`,
        };
      },
      () => {
        const a = randNonZero(-3, 3), b = randNonZero(-3, 3), c = randNonZero(-3, 3);
        const expr = fmtLinExpr([[a, "x"], [b, "y"], [c, "z"]]);
        return {
          fam: "yh_exp_disguise",
          ruleBadge: "ℝ³ · Exponential disguise",
          prompt: `Is the set of all real vectors (x, y, z) in ℝ³ satisfying e^(${expr}) = 1 a subspace of ℝ³?`,
          expected: "yes",
          hint: "For a real exponent u, when is e^u = 1?",
          explanation: `Yes! For real numbers, e^u = 1 if and only if u = 0. So this is just the flat plane ${expr} = 0 through (0, 0, 0).`,
        };
      },
      () => {
        const k = pick([1, 2, -1, -2]);
        const rhs = k === 1 ? "y³" : (k === -1 ? "−y³" : `${k * k * k}y³`);
        const lin = fmtLinExpr([[1, "x"], [-k, "y"]]);
        return {
          fam: "yh_cube_r2",
          ruleBadge: "ℝ² · Cube root disguise",
          prompt: `Is the set of all real vectors (x, y) in ℝ² satisfying x³ = ${rhs} a subspace of ℝ²?`,
          expected: "yes",
          hint: "Take the real cube root of both sides — unlike x² = y², cube roots do NOT split into ±!",
          explanation: `Yes! Over real numbers, x³ = ${rhs} ⇔ x = ${k === 1 ? "y" : (k === -1 ? "−y" : `${k}y`)} (i.e. ${lin} = 0), which is a single straight line through the origin!`,
        };
      },
      () => {
        const variant = pick([
          { desc: "2×2 matrices B that commute with a fixed matrix A (AB = BA)", proof: "A·0 = 0·A, A(cB) = c(AB) = c(BA) = (cB)A, and A(B₁+B₂) = (B₁+B₂)A" },
          { desc: "2×2 matrices B such that AB = 0 (for a fixed 2×2 matrix A)", proof: "A·0 = 0, A(cB) = c(AB) = 0, and A(B₁+B₂) = 0 + 0 = 0" },
          { desc: "3×3 matrices M that are BOTH symmetric (Mᵀ = M) AND have trace 0", proof: "the intersection of two subspaces (symmetric matrices and trace-0 matrices) is always a subspace" },
          { desc: "vectors x in ℝ³ satisfying Ax = 0 (for a fixed 3×3 matrix A)", proof: "this is the nullspace N(A): A·0 = 0, A(cx) = 0, and A(x₁ + x₂) = 0" },
          { desc: "vectors b in ℝ³ of the form b = Ax for some x in ℝ² (for a fixed 3×2 matrix A)", proof: "this is the column space C(A): 0 = A·0, c(Ax) = A(cx), and Ax₁ + Ax₂ = A(x₁ + x₂)" },
        ]);
        return {
          fam: "yh_mat_commute_null",
          ruleBadge: "Matrix / Linear map subspace",
          prompt: `Is the set of all ${variant.desc} a subspace?`,
          expected: "yes",
          hint: "Test the zero element, scalar multiple c·(·), and sum of two elements using linearity of matrix multiplication.",
          explanation: `Yes — ${variant.proof}.`,
        };
      },
      () => {
        const variant = pick([
          { badge: "ℝ⁴ · Arithmetic progression", desc: "4D vectors (w, x, y, z) in ℝ⁴ whose entries form an arithmetic progression (x − w = y − x = z − y)", proof: "it is defined by two homogeneous linear equations: w − 2x + y = 0 and x − 2y + z = 0" },
          { badge: "Function space · Parity", desc: "even functions f(t) on ℝ (satisfying f(−t) = f(t) for all t)", proof: "0 is even, c·f(−t) = c·f(t), and (f+g)(−t) = f(t) + g(t)" },
          { badge: "Function space · Parity", desc: "odd functions f(t) on ℝ (satisfying f(−t) = −f(t) for all t)", proof: "0 is odd, c·f(−t) = −c·f(t), and (f+g)(−t) = −(f+g)(t)" },
          { badge: "Function space · Homogeneous ODE", desc: "twice-differentiable functions y(t) satisfying y'' + 3y' − 2y = 0", proof: "y = 0 is a solution, and by linearity of differentiation any combination c₁y₁ + c₂y₂ also gives 0" },
        ]);
        return {
          fam: "yh_func_arith",
          ruleBadge: variant.badge,
          prompt: `Is the set of all ${variant.desc} a subspace?`,
          expected: "yes",
          hint: "Check whether the condition is linear and equals 0 (or preserved identically under c·f + d·g).",
          explanation: `Yes — ${variant.proof}.`,
        };
      },
    ];

    const noHard = [
      () => {
        const k = pick([1, 2, 3]);
        const rhs = k === 1 ? "y²" : `${k * k}y²`;
        return {
          fam: "nh_diff_sq",
          ruleBadge: "ℝ² · Factorable union trap",
          prompt: `Is the set of all vectors (x, y) in ℝ² satisfying x² − ${rhs} = 0 a subspace of ℝ²?`,
          expected: "no",
          hint: `Factor x² − ${rhs} = 0! Does it split into ONE line or TWO crossing lines?`,
          explanation: `No — x² − ${rhs} = (x − ${k === 1 ? "" : k}y)(x + ${k === 1 ? "" : k}y) = 0 is the UNION of two crossing lines! (${k}, 1) and (${k}, −1) both pass, but their sum (${2 * k}, 0) fails (${4 * k * k} ≠ 0).`,
        };
      },
      () => {
        return {
          fam: "nh_cone",
          ruleBadge: "ℝ³ · Double cone trap",
          prompt: "Is the set of all vectors (x, y, z) in ℝ³ satisfying x² + y² = z² a subspace of ℝ³?",
          expected: "no",
          hint: "Both (0, 0, 0) AND scaling by any c pass! Try ADDING (1, 0, 1) and (0, 1, 1).",
          explanation: "No — zero and scaling pass, but addition breaks the cone: (1, 0, 1) and (0, 1, 1) both give 1 = 1, yet their sum (1, 1, 2) gives 1² + 1² = 2 ≠ 4 = 2².",
        };
      },
      () => {
        return {
          fam: "nh_cubes_r3",
          ruleBadge: "ℝ³ · Cubic trap",
          prompt: "Is the set of all vectors (x, y, z) in ℝ³ satisfying x³ + y³ + z³ = 0 a subspace of ℝ³?",
          expected: "no",
          hint: "Zero and scaling pass (since (cx)³ + (cy)³ + (cz)³ = c³·0 = 0) — test ADDITION with (1, −1, 0) and (1, 0, −1)!",
          explanation: "No — addition fails! Both (1, −1, 0) and (1, 0, −1) satisfy x³ + y³ + z³ = 0, but their sum (2, −1, −1) gives 8 − 1 − 1 = 6 ≠ 0.",
        };
      },
      () => {
        const variant = pick([
          { eq: "x·y + z = 0", pt: "(1, 1, −1)", sc: "(2, 2, −2)", fail: "2·2 + (−2) = 2 ≠ 0" },
          { eq: "x·z = y", pt: "(1, 1, 1)", sc: "(2, 2, 2)", fail: "2·2 = 4 ≠ 2" },
          { eq: "w·z − x·y = 0 in ℝ⁴", pt: "(1, 0, 0, 0) + (0, 0, 0, 1) = (1, 0, 0, 1)", sc: null, fail: "1·1 − 0·0 = 1 ≠ 0 (addition fails!)" },
        ]);
        return {
          fam: "nh_bilinear",
          ruleBadge: variant.sc ? "ℝ³ · Product nonlinearity" : "ℝ⁴ · Determinant = 0 disguise",
          prompt: variant.sc
            ? `Is the set of all vectors (x, y, z) in ℝ³ satisfying ${variant.eq} a subspace of ℝ³?`
            : "Is the set of all 4D vectors (w, x, y, z) in ℝ⁴ satisfying w·z − x·y = 0 a subspace of ℝ⁴?",
          expected: "no",
          hint: variant.sc ? "Zero passes — try scaling a simple nonzero solution by 2!" : "Notice wz − xy is det([[w,x],[y,z]]) — test ADDITION with (1,0,0,0) and (0,0,0,1)!",
          explanation: variant.sc
            ? `No — scaling fails: ${variant.pt} satisfies ${variant.eq}, but 2 × ${variant.pt} = ${variant.sc} gives ${variant.fail}.`
            : `No — ${variant.pt} gives ${variant.fail}.`,
        };
      },
      () => {
        const variant = pick([
          { eq: "sin(x) = 0", pt: "(π, 0)", half: "(π/2, 0)", fail: "sin(π/2) = 1 ≠ 0" },
          { eq: "cos(x) = 1", pt: "(2π, 0)", half: "(π, 0)", fail: "cos(π) = −1 ≠ 1" },
        ]);
        return {
          fam: "nh_trig",
          ruleBadge: "ℝ² · Periodic trig trap",
          prompt: `Is the set of all vectors (x, y) in ℝ² satisfying ${variant.eq} a subspace of ℝ²?`,
          expected: "no",
          hint: "Zero passes, and integer multiples pass — what happens if you scale a nonzero solution by 1/2?",
          explanation: `No — scaling by 1/2 fails: ${variant.pt} satisfies ${variant.eq}, but (1/2)·${variant.pt} = ${variant.half} gives ${variant.fail}.`,
        };
      },
      () => {
        const variant = pick([
          { desc: "2×2 matrices with rank ≤ 1", fail: "addition fails: [[1,0],[0,0]] and [[0,0],[0,1]] each have rank 1, but their sum I has rank 2" },
          { desc: "2×2 orthogonal matrices (QᵀQ = I)", fail: "the zero matrix is not orthogonal, and I + I = 2I has (2I)ᵀ(2I) = 4I ≠ I" },
          { desc: "2×2 idempotent matrices (A² = A)", fail: "scaling fails: I satisfies I² = I, but (2I)² = 4I ≠ 2I" },
          { desc: "2×2 matrices whose every row sums to 1", fail: "the zero matrix has row sums 0 ≠ 1 (and scaling by 2 gives row sums 2)" },
          { desc: "2×2 matrices B satisfying AB = I (for a fixed invertible A)", fail: "the zero matrix gives A·0 = 0 ≠ I" },
        ]);
        return {
          fam: "nh_mat_boss",
          ruleBadge: "Matrix space · Closure check",
          prompt: `Is the set of all ${variant.desc} a subspace of all 2×2 matrices?`,
          expected: "no",
          hint: "Check the zero matrix 0, scaling by 2, and adding two simple diagonal matrices.",
          explanation: `No — ${variant.fail}.`,
        };
      },
      () => {
        const k = randNonZero(-4, 4);
        const variant = pick([
          { badge: "ℝ³ · Inhomogeneous Ax = b", desc: "vectors x in ℝ³ satisfying Ax = b (where b ≠ 0 is a fixed nonzero vector)", fail: "x = 0 gives A·0 = 0 ≠ b, so the origin is missing" },
          { badge: "Function space · Inhomogeneous ODE", desc: `twice-differentiable functions y(t) satisfying y'' + y = ${k}`, fail: `the zero function y = 0 gives 0 + 0 = 0 ≠ ${k}` },
          { badge: "Function space · Nonnegative functions", desc: "real functions f(t) satisfying f(t) ≥ 0 for all t", fail: "scaling by −1 turns f(t) = 1 into −1 < 0" },
        ]);
        return {
          fam: "nh_inhomog_func",
          ruleBadge: variant.badge,
          prompt: `Is the set of all ${variant.desc} a subspace?`,
          expected: "no",
          hint: "Check the zero element first, then scaling by −1.",
          explanation: `No — ${variant.fail}.`,
        };
      },
      () => {
        return {
          fam: "nh_quadrants_1_3",
          ruleBadge: "ℝ² · Double-quadrant test",
          prompt: "Is the set of all vectors (x, y) in ℝ² where x · y ≥ 0 (1st and 3rd quadrants together) a subspace of ℝ²?",
          expected: "no",
          hint: "Watch out! (0, 0) passes AND scaling by −1 ALSO passes (since (−x)(−y) = xy ≥ 0). Test ADDITION!",
          explanation: "No — zero AND scaling (even by negatives!) both pass, but ADDITION breaks it: (1, 2) and (−2, −1) both have xy = 2 ≥ 0, yet their sum (−1, 1) has (−1)(1) = −1 < 0!",
        };
      },
    ];

    // Pick 50% YES, 50% NO strictly balanced, pulling from appropriate difficulty pools
    const wantYes = Math.random() < 0.5;
    let pool;
    if (diff === "easy") {
      pool = wantYes ? yesEasy : noEasy;
    } else if (diff === "normal") {
      pool = wantYes ? [...yesEasy.slice(0, 3), ...yesNormal] : [...noEasy.slice(0, 2), ...noNormal];
    } else {
      pool = wantYes ? [...yesNormal.slice(5), ...yesHard] : [...noNormal.slice(4), ...noHard];
    }

    let chosen = null;
    for (let attempt = 0; attempt < 25; attempt++) {
      const cand = pick(pool)();
      if (!_recentSubspaceFams.includes(cand.fam)) {
        chosen = cand;
        break;
      }
      chosen = cand;
    }
    _recentSubspaceFams.push(chosen.fam);
    if (_recentSubspaceFams.length > 6) _recentSubspaceFams.shift();
    return chosen;
  }

  // =========================================================================
  // PROCEDURAL COLUMN SPACE C(A) GENERATOR (L 25 — Ambient, Shape, b ∈ C(A), Full C(A))
  // =========================================================================
  const _recentColSpaceFams = [];

  function isInColumnSpace(A, b) {
    const aug = A.map((row, i) => [...row, b[i]]);
    return analyzeSubspaces(aug).rank === analyzeSubspaces(A).rank;
  }

  function buildVerifiedColSpaceCheck(difficulty = "normal") {
    const diff = ["easy", "normal", "hard"].includes(difficulty) ? difficulty : "normal";

    // 1. Which space R^m does C(A) live in?
    const makeAmbientQ = () => {
      const dims = diff === "easy"
        ? [[2, 3], [3, 2], [3, 4], [4, 3], [2, 4], [4, 2]]
        : [[2, 5], [5, 2], [3, 5], [5, 3], [4, 2], [3, 4], [4, 5], [5, 4]];
      const [m, n] = pick(dims);
      const showMat = m <= 4 && n <= 4 && Math.random() < 0.65;
      const A = showMat ? Array.from({ length: m }, () => Array.from({ length: n }, () => Frac.of(randInt(-3, 3)))) : null;
      return {
        fam: "cs_ambient",
        ruleBadge: `C(A) · Ambient space (${m}×${n})`,
        prompt: `If A is a ${m}×${n} matrix (${m} rows, ${n} columns), which space does its column space C(A) live inside?`,
        A,
        given: A ? [{ type: "matrix", label: "A", data: A }] : [],
        choices: [
          { id: "rm", label: `Subspace of ℝ^${m}` },
          { id: "rn", label: `Subspace of ℝ^${n}` },
        ],
        expected: "rm",
        hint: "Look at the height of each column (how many numbers are inside one column of A) — that equals the number of rows m!",
        explanation: `Each column of a ${m}×${n} matrix has ${m} entries, so every linear combination of the columns is a vector in ℝ^${m}. (The nullspace N(A) lives in ℝ^${n}, while C(A) lives in ℝ^${m}.)`,
      };
    };

    // 2. Geometric shape of C(A) in R^2 (point / line / all of R^2)
    const makeShapeR2 = () => {
      const targetRank = pick([1, 1, 2, 2, 0]);
      let A;
      if (targetRank === 0) {
        A = fromRaw([[0, 0], [0, 0]]);
      } else if (targetRank === 1) {
        const v1 = randNonZero(-3, 3), v2 = randNonZero(-3, 3);
        const k = pick([-3, -2, -1, 2, 3, 0]);
        const cols = Math.random() < 0.5 ? 2 : 3;
        if (cols === 2) {
          A = fromRaw([[v1, k * v1], [v2, k * v2]]);
        } else {
          const k2 = pick([-2, -1, 1, 2]);
          A = fromRaw([[v1, k * v1, k2 * v1], [v2, k * v2, k2 * v2]]);
        }
      } else {
        for (let t = 0; t < 40; t++) {
          const cols = diff === "easy" ? 2 : pick([2, 3]);
          const cand = Array.from({ length: 2 }, () => Array.from({ length: cols }, () => Frac.of(randInt(-3, 3))));
          if (analyzeSubspaces(cand).rank === 2) { A = cand; break; }
        }
        if (!A) A = fromRaw([[1, 0], [0, 2]]);
      }
      const sub = analyzeSubspaces(A);
      const expected = sub.rank === 0 ? "point" : (sub.rank === 1 ? "line" : "all");
      const why = sub.rank === 0
        ? "All columns are zero, so C(A) = {(0, 0)} is just the single origin point."
        : (sub.rank === 1
          ? `Rank r = 1: all columns lie on the same line (multiples of (${A[0][sub.pivotCols[0]].toStr()}, ${A[1][sub.pivotCols[0]].toStr()})ᵀ), so C(A) is a straight line through (0, 0).`
          : "Rank r = 2: there are 2 independent columns in ℝ², so their combinations reach every vector in ℝ².");
      return {
        fam: `cs_shape_r2_${expected}`,
        ruleBadge: "C(A) · Geometric shape in ℝ²",
        prompt: "What is the geometric shape of the column space C(A) inside ℝ²?",
        A,
        given: [{ type: "matrix", label: "A", data: A }],
        choices: [
          { id: "point", label: "Just the origin {(0, 0)}" },
          { id: "line", label: "A straight line through (0, 0)" },
          { id: "all", label: "All of ℝ²" },
        ],
        expected,
        hint: "Count how many independent (pivot) columns A has: 0 → origin point, 1 → line, 2 → all of ℝ².",
        explanation: why,
      };
    };

    // 3. Geometric shape of C(A) in R^3 (line / plane / all of R^3)
    const makeShapeR3 = () => {
      const targetRank = pick([1, 2, 2, 3]);
      let A;
      if (targetRank === 1) {
        const u = [randNonZero(-2, 2), randNonZero(-2, 2), randInt(-2, 2)];
        const k1 = pick([-2, 2, 3, -1]);
        const cols = pick([2, 3]);
        if (cols === 2) {
          A = fromRaw(u.map(v => [v, k1 * v]));
        } else {
          const k2 = pick([-3, -1, 0, 2]);
          A = fromRaw(u.map(v => [v, k1 * v, k2 * v]));
        }
      } else if (targetRank === 2) {
        for (let t = 0; t < 60; t++) {
          const cols = diff === "easy" ? 2 : pick([2, 3]);
          if (cols === 2) {
            const cand = Array.from({ length: 3 }, () => Array.from({ length: 2 }, () => Frac.of(randInt(-2, 3))));
            if (Math.random() < 0.45) { cand[2][0] = Frac.ZERO; cand[2][1] = Frac.ZERO; }
            if (analyzeSubspaces(cand).rank === 2) { A = cand; break; }
          } else {
            const c1 = [randNonZero(-2, 2), randInt(-2, 2), randInt(-2, 2)];
            const c2 = [randInt(-2, 2), randNonZero(-2, 2), randInt(-2, 2)];
            const a = pick([-1, 1, 2]), b = pick([-1, 1, 2]);
            const c3 = [a * c1[0] + b * c2[0], a * c1[1] + b * c2[1], a * c1[2] + b * c2[2]];
            const cand = fromRaw([[c1[0], c2[0], c3[0]], [c1[1], c2[1], c3[1]], [c1[2], c2[2], c3[2]]]);
            if (analyzeSubspaces(cand).rank === 2) { A = cand; break; }
          }
        }
        if (!A) A = fromRaw([[1, 0], [0, 2], [0, 0]]);
      } else {
        const { A: invA } = buildVerifiedInverse(3, "easy");
        A = invA;
      }
      const sub = analyzeSubspaces(A);
      const expected = sub.rank === 1 ? "line" : (sub.rank === 2 ? "plane" : "all");
      const why = sub.rank === 1
        ? "Rank r = 1: every column is a multiple of one single vector, so C(A) is a 1D straight line through (0, 0, 0)."
        : (sub.rank === 2
          ? `Rank r = 2: A has 2 independent pivot columns (Cols ${sub.pivotCols.map(c => c + 1).join(" & ")}) in ℝ³, so their combinations fill a flat 2D plane through (0, 0, 0).`
          : "Rank r = 3: A has 3 independent pivot columns in ℝ³, so C(A) fills all of ℝ³.");
      return {
        fam: `cs_shape_r3_${expected}`,
        ruleBadge: "C(A) · Geometric shape in ℝ³",
        prompt: "What is the geometric shape of the column space C(A) inside ℝ³?",
        A,
        given: [{ type: "matrix", label: "A", data: A }],
        choices: [
          { id: "line", label: "A straight line through (0, 0, 0)" },
          { id: "plane", label: "A flat plane through (0, 0, 0)" },
          { id: "all", label: "All of ℝ³" },
        ],
        expected,
        hint: "Reduce A to U and count the pivots r: 1 pivot → line, 2 pivots → plane, 3 pivots → all of ℝ³.",
        explanation: why,
      };
    };

    // 4. Is b in C(A)? (50% YES, 50% NO — exact augmented rank verification!)
    const makeBInCA = () => {
      const wantIn = Math.random() < 0.5;
      let A, b, witnessX = null;

      if (diff === "easy") {
        const style = pick(["zero_row", "prop_2x2", "simple_3x2"]);
        if (style === "zero_row") {
          const d1 = randNonZero(-3, 3), d2 = randNonZero(-3, 3);
          const zRow = pick([0, 1, 2]);
          const rows = [[d1, 0], [0, d2]];
          rows.splice(zRow, 0, [0, 0]);
          A = fromRaw(rows);
          const x1 = randNonZero(-3, 3), x2 = randNonZero(-3, 3);
          witnessX = [Frac.of(x1), Frac.of(x2)];
          b = mulVec(A, witnessX);
          if (!wantIn) b[zRow] = Frac.of(randNonZero(-3, 3));
        } else if (style === "prop_2x2") {
          const v1 = randNonZero(-2, 3), v2 = randNonZero(-2, 3), k = pick([-2, 2, 3]);
          A = fromRaw([[v1, k * v1], [v2, k * v2]]);
          const s = randNonZero(-3, 3);
          witnessX = [Frac.of(s), Frac.ZERO];
          b = mulVec(A, witnessX);
          if (!wantIn) b[1] = b[1].add(Frac.of(randNonZero(-2, 2)));
        } else {
          const a = randNonZero(-2, 2), c = randNonZero(-2, 2), d = randNonZero(-2, 2);
          A = fromRaw([[a, 0], [c, d], [a + c, d]]);
          witnessX = [Frac.of(randNonZero(-2, 2)), Frac.of(randNonZero(-2, 2))];
          b = mulVec(A, witnessX);
          if (!wantIn) b[2] = b[2].add(Frac.of(randNonZero(-2, 2)));
        }
      } else {
        // Normal / Hard: general 3x2 or rank-2 3x3 matrix where row 3 = alpha*row1 + beta*row2
        for (let attempt = 0; attempt < 60; attempt++) {
          const cols = diff === "hard" ? 3 : pick([2, 3]);
          const r1 = Array.from({ length: cols }, () => randInt(-2, 3));
          const r2 = Array.from({ length: cols }, () => randInt(-2, 3));
          const alpha = pick([-2, -1, 1, 2]), beta = pick([-1, 1, 2]);
          const r3 = r1.map((v, j) => alpha * v + beta * r2[j]);
          const cand = fromRaw([r1, r2, r3]);
          const sub = analyzeSubspaces(cand);
          if (sub.rank !== 2 || maxAbsNumDen(cand).maxP > 8) continue;
          const x = Array.from({ length: cols }, () => Frac.of(randInt(-2, 2)));
          if (x.every(v => v.isZero())) x[0] = Frac.ONE;
          const candB = mulVec(cand, x);
          if (!wantIn) {
            candB[2] = candB[2].add(Frac.of(randNonZero(-3, 3)));
          }
          if (isInColumnSpace(cand, candB) === wantIn && candB.every(v => Number(v.abs().n) <= 12)) {
            A = cand;
            b = candB;
            witnessX = x;
            break;
          }
        }
        if (!A) {
          A = fromRaw([[1, 0], [4, 3], [2, 3]]);
          witnessX = [Frac.ONE, Frac.ONE];
          b = wantIn ? fromRaw([[1], [7], [5]]).map(r => r[0]) : fromRaw([[1], [0], [0]]).map(r => r[0]);
        }
      }

      const actualIn = isInColumnSpace(A, b);
      const xStr = witnessX ? `(${witnessX.map(v => v.toStr()).join(", ")})ᵀ` : "";
      const explanation = actualIn
        ? `Yes — b IS in C(A)! It is a linear combination of the columns of A: A·x = b works with x = ${xStr}.`
        : "No — b is NOT in C(A). Eliminating the augmented matrix [A | b] produces an inconsistent zero row (0 = c ≠ 0), so no combination of the columns of A can equal b.";

      return {
        fam: actualIn ? "cs_b_in_yes" : "cs_b_in_no",
        ruleBadge: "C(A) · Membership test (b ∈ C(A))",
        prompt: "Is the vector b in the column space C(A) (meaning Ax = b has at least one solution)?",
        A,
        given: [{ type: "matrix", label: "A", data: A }, { type: "vector", label: "b", data: b }],
        choices: [
          { id: "yes", label: "Yes, b is in C(A)" },
          { id: "no", label: "No, b is not in C(A)" },
        ],
        expected: actualIn ? "yes" : "no",
        hint: "Check whether b can be built as x₁(Col 1) + x₂(Col 2) + ... (or eliminate [A | b] and watch for an impossible 0 = nonzero row!).",
        explanation,
      };
    };

    // 5. Does C(A) fill ALL of R^m? (50% YES, 50% NO)
    const makeFillsAll = () => {
      const wantYes = Math.random() < 0.5;
      let A;
      if (wantYes) {
        const shape = diff === "easy" ? pick(["2x2", "2x3"]) : pick(["2x3", "3x3", "3x4"]);
        if (shape === "2x2") A = buildVerifiedInverse(2, "easy").A;
        else if (shape === "3x3") A = buildVerifiedInverse(3, "easy").A;
        else {
          const [m, n] = shape === "2x3" ? [2, 3] : [3, 4];
          for (let t = 0; t < 60; t++) {
            const cand = Array.from({ length: m }, () => Array.from({ length: n }, () => Frac.of(randInt(-2, 3))));
            if (analyzeSubspaces(cand).rank === m) { A = cand; break; }
          }
          if (!A) A = fromRaw([[1, 0, 2], [0, 1, -1]]);
        }
      } else {
        const trap = pick(["tall_3x2", "tall_4x3", "sing_2x2", "sing_3x3"]);
        if (trap === "tall_3x2") {
          A = Array.from({ length: 3 }, () => Array.from({ length: 2 }, () => Frac.of(randInt(-2, 3))));
        } else if (trap === "tall_4x3") {
          A = Array.from({ length: 4 }, () => Array.from({ length: 3 }, () => Frac.of(randInt(-2, 2))));
        } else if (trap === "sing_2x2") {
          const a = randNonZero(-3, 3), b = randNonZero(-3, 3), k = pick([-2, 2, 3]);
          A = fromRaw([[a, k * a], [b, k * b]]);
        } else {
          const r1 = [randNonZero(-2, 2), randInt(-2, 2), randNonZero(-2, 2)];
          const r2 = [randInt(-2, 2), randNonZero(-2, 2), randInt(-2, 2)];
          const r3 = r1.map((v, j) => v + r2[j]);
          A = fromRaw([r1, r2, r3]);
        }
      }
      const sub = analyzeSubspaces(A);
      const fills = sub.rank === sub.m;
      const why = fills
        ? `Yes — A has rank r = ${sub.rank} = m (a pivot in every row), so C(A) fills ALL of ℝ^${sub.m} and Ax = b is solvable for every b.`
        : (sub.n < sub.m
          ? `No — A is tall (${sub.m}×${sub.n} with only ${sub.n} columns), so its rank r = ${sub.rank} can NEVER reach m = ${sub.m}. C(A) is strictly smaller than ℝ^${sub.m}.`
          : `No — A only has rank r = ${sub.rank} < ${sub.m} (row reduction leaves a zero row), so C(A) does not fill all of ℝ^${sub.m}.`);
      return {
        fam: fills ? "cs_fills_yes" : "cs_fills_no",
        ruleBadge: `C(A) · Full row rank check (${sub.m}×${sub.n})`,
        prompt: `Does the column space C(A) fill ALL of ℝ^${sub.m} (so that Ax = b is solvable for EVERY vector b in ℝ^${sub.m})?`,
        A,
        given: [{ type: "matrix", label: "A", data: A }],
        choices: [
          { id: "yes", label: `Yes, C(A) = ℝ^${sub.m}` },
          { id: "no", label: `No, C(A) is smaller than ℝ^${sub.m}` },
        ],
        expected: fills ? "yes" : "no",
        hint: `C(A) = ℝ^${sub.m} if and only if A has a pivot in EVERY row (rank r = ${sub.m}). Watch out for tall matrices with fewer than ${sub.m} columns!`,
        explanation: why,
      };
    };

    const generators = diff === "easy"
      ? [makeAmbientQ, makeShapeR2, makeShapeR3, makeBInCA, makeBInCA, makeFillsAll]
      : [makeAmbientQ, makeShapeR2, makeShapeR3, makeShapeR3, makeBInCA, makeBInCA, makeBInCA, makeFillsAll, makeFillsAll];

    let chosen = null;
    for (let attempt = 0; attempt < 20; attempt++) {
      const cand = pick(generators)();
      if (!_recentColSpaceFams.includes(cand.fam)) {
        chosen = cand;
        break;
      }
      chosen = cand;
    }
    _recentColSpaceFams.push(chosen.fam);
    if (_recentColSpaceFams.length > 4) _recentColSpaceFams.shift();
    return chosen;
  }

  // =========================================================================
  // SOLVING Ax = b GENERATORS (L 27–28: Complete Solution, b-Cond, 4 Cases)
  // =========================================================================
  function vecToColMat(v) {
    return v.map(x => [x]);
  }

  function colMatToVec(M) {
    return M.map(r => r[0]);
  }

  function fmtBExpr(c1, c2, c3) {
    const coeffs = [c1, c2, c3];
    const vars = ["b₁", "b₂", "b₃"];
    let out = "";
    for (let i = 0; i < 3; i++) {
      const c = coeffs[i];
      if (!c) continue;
      const absC = Math.abs(c);
      const coefStr = absC === 1 ? "" : String(absC);
      if (!out) {
        out += (c < 0 ? "−" : "") + coefStr + vars[i];
      } else {
        out += (c < 0 ? " − " : " + ") + coefStr + vars[i];
      }
    }
    return (out || "0") + " = 0";
  }

  function buildVerifiedAxbComplete(diff = "normal") {
    // Varied rectangular & square shapes by difficulty (all with 1 or 2 free variables):
    // Easy:   2x3 (r=2, 1 free) or 3x3 (r=2, 1 free)
    // Normal: 3x3 (r=2, 1 free), 2x4 (r=2, 2 free), 3x4 (r=2, 2 free), 3x4 (r=3, 1 free), or 4x3 (r=2, 1 free)
    // Hard:   3x4 (r=2, 2 free), 3x5 (r=3, 2 free), 4x4 (r=2, 2 free), 4x4 (r=3, 1 free), or 4x5 (r=3, 2 free)
    const shapes = diff === "easy"
      ? [[2, 3, 2], [3, 3, 2]]
      : diff === "normal"
        ? [[3, 3, 2], [2, 4, 2], [3, 4, 2], [3, 4, 3], [4, 3, 2]]
        : [[3, 4, 2], [3, 5, 3], [4, 4, 2], [4, 4, 3], [4, 5, 3]];

    const [m, n, targetRank] = pick(shapes);
    const freeCount = n - targetRank;

    for (let attempt = 0; attempt < 110; attempt++) {
      const pCols = pickPivotCols(n, targetRank);
      const pSet = new Set(pCols);
      const fCols = Array.from({ length: n }, (_, j) => j).filter(j => !pSet.has(j));
      if (fCols.length !== freeCount) continue;

      // Build clean integer RREF R (m x n)
      const R = Array.from({ length: m }, () => Array(n).fill(Frac.ZERO));
      for (let i = 0; i < targetRank; i++) R[i][pCols[i]] = Frac.ONE;

      const lim = diff === "easy" ? 2 : 3;
      for (const fc of fCols) {
        for (let i = 0; i < targetRank; i++) {
          if (fc > pCols[i]) R[i][fc] = Frac.of(randInt(-lim, lim));
        }
      }
      // Guarantee every free column is non-zero so special solutions are non-trivial
      if (fCols.some(fc => R.slice(0, targetRank).every(row => row[fc].isZero()))) continue;

      // Pick clean non-zero integer d for pivot rows, 0 for zero rows
      const d = Array(m).fill(Frac.ZERO);
      for (let i = 0; i < targetRank; i++) d[i] = Frac.of(randNonZero(-4, 4));

      // Build unimodular integer mixing matrix E (det = ±1) so [A | b] reduces cleanly to [R | d]
      const E = buildUnimodularMix(m, diff);
      const A = mul(E, R);
      const b = mulVec(E, d);

      // Keep numbers friendly and ensure no trivial all-zero row
      const maxA = m >= 4 ? 12 : 10;
      const maxB = m >= 4 ? 24 : 18;
      if (maxAbsNumDen(A).maxP > maxA) continue;
      if (b.some(v => Number(v.abs().n) > maxB || v.d !== 1n)) continue;
      if (A.some(row => row.every(v => v.isZero()))) continue;
      if (matEq(A, R)) continue;

      const sub = analyzeSubspaces(A);
      if (sub.rank !== targetRank || sub.freeCols.length !== freeCount) continue;
      if (!matEq(sub.R, R)) continue;

      // Build exact particular solution x_p (all free vars = 0)
      const xp = Array(n).fill(Frac.ZERO);
      for (let i = 0; i < targetRank; i++) xp[sub.pivotCols[i]] = d[i];

      // Independently verify A * xp == b and A * s_k == 0 for every special solution
      const checkB = mulVec(A, xp);
      if (!checkB.every((v, i) => v.eq(b[i]))) continue;
      const specials = sub.specialSolutions;
      if (specials.length !== freeCount) continue;
      if (!specials.every(s => s.every(v => v.d === 1n) && mulVec(A, s).every(v => v.isZero()))) continue;

      const freeDesc = sub.freeCols.map(c => `x${c + 1}`).join(" and ");
      const expectedMatrices = [{ label: "xₚ", data: vecToColMat(xp) }];
      if (freeCount === 1) {
        expectedMatrices.push({ label: "s", data: vecToColMat(specials[0]) });
      } else {
        expectedMatrices.push({ label: "s₁", data: vecToColMat(specials[0]) });
        expectedMatrices.push({ label: "s₂", data: vecToColMat(specials[1]) });
      }

      const xpStr = `(${xp.map(v => v.toStr()).join(", ")})ᵀ`;
      const sDesc = freeCount === 1
        ? `s = (${specials[0].map(v => v.toStr()).join(", ")})ᵀ`
        : `s₁ = (${specials[0].map(v => v.toStr()).join(", ")})ᵀ, s₂ = (${specials[1].map(v => v.toStr()).join(", ")})ᵀ`;

      return {
        A, b, R, d, xp, specials,
        pivotCols: sub.pivotCols,
        freeCols: sub.freeCols,
        ruleBadge: `Ax = b · Complete solution (${m}×${n}, rank ${targetRank})`,
        prompt: freeCount === 1
          ? `Solve Ax = b completely as x = xₚ + c·s. Find xₚ (set free ${freeDesc} = 0) and special solution s (set ${freeDesc} = 1).`
          : `Solve Ax = b completely as x = xₚ + c₁s₁ + c₂s₂. Set free (${freeDesc}) = (0, 0) for xₚ, (1, 0) for s₁, and (0, 1) for s₂.`,
        given: [{ type: "matrix", label: "A", data: A }, { type: "vector", label: "b", data: b }],
        expectedMatrices,
        hint: `Row-reduce [A | b] to RREF [R | d]. Pivot columns are ${sub.pivotCols.map(c => c + 1).join(" & ")}; free column${freeCount > 1 ? "s" : ""}: ${sub.freeCols.map(c => c + 1).join(" & ")}. Put 0 in free slots and drop d into pivot slots for xₚ, then solve Rs = 0.`,
        explanation: `Reducing [A | b] → [R | d] gives pivot columns ${sub.pivotCols.map(c => c + 1).join(", ")} and d = (${d.map(v => v.toStr()).join(", ")})ᵀ. Setting free ${freeDesc} = 0 gives xₚ = ${xpStr} (verified Axₚ = b), and Rs = 0 gives ${sDesc} (verified As = 0).`,
      };
    }

    // Guaranteed clean deterministic fallback (verified by hand)
    if (diff === "hard") {
      const A = fromRaw([[1, 2, 1, 2], [2, 4, 3, 7], [3, 6, 4, 9]]);
      const b = [Frac.of(7), Frac.of(16), Frac.of(23)];
      const xp = [Frac.of(5), Frac.ZERO, Frac.of(2), Frac.ZERO];
      const s1 = [Frac.of(-2), Frac.ONE, Frac.ZERO, Frac.ZERO];
      const s2 = [Frac.ONE, Frac.ZERO, Frac.of(-3), Frac.ONE];
      return {
        A, b, xp, specials: [s1, s2], pivotCols: [0, 2], freeCols: [1, 3],
        ruleBadge: "Ax = b · Complete solution (3×4, rank 2)",
        prompt: "Solve Ax = b completely as x = xₚ + c₁s₁ + c₂s₂. Set free (x2 and x4) = (0, 0) for xₚ, (1, 0) for s₁, and (0, 1) for s₂.",
        given: [{ type: "matrix", label: "A", data: A }, { type: "vector", label: "b", data: b }],
        expectedMatrices: [
          { label: "xₚ", data: vecToColMat(xp) },
          { label: "s₁", data: vecToColMat(s1) },
          { label: "s₂", data: vecToColMat(s2) },
        ],
        hint: "Reduce [A | b] → [R | d]. Pivot columns are 1 & 3; free columns are 2 & 4.",
        explanation: "RREF gives x₁ + 2x₂ − x₄ = 5 and x₃ + 3x₄ = 2, so xₚ = (5, 0, 2, 0)ᵀ, s₁ = (−2, 1, 0, 0)ᵀ, s₂ = (1, 0, −3, 1)ᵀ.",
      };
    }
    const A = fromRaw([[1, 1, -1], [2, 3, -1], [1, 3, 1]]);
    const b = [Frac.of(3), Frac.of(8), Frac.of(7)];
    const xp = [Frac.ONE, Frac.of(2), Frac.ZERO];
    const s = [Frac.of(2), Frac.of(-1), Frac.ONE];
    return {
      A, b, xp, specials: [s], pivotCols: [0, 1], freeCols: [2],
      ruleBadge: "Ax = b · Complete solution (3×3, rank 2)",
      prompt: "Solve Ax = b completely as x = xₚ + c·s. Find xₚ (set free x3 = 0) and special solution s (set x3 = 1).",
      given: [{ type: "matrix", label: "A", data: A }, { type: "vector", label: "b", data: b }],
      expectedMatrices: [
        { label: "xₚ", data: vecToColMat(xp) },
        { label: "s", data: vecToColMat(s) },
      ],
      hint: "Row-reduce [A | b] to [R | d]. Pivot columns are 1 & 2, free column is 3.",
      explanation: "[A | b] reduces to [1 0 -2 | 1; 0 1 1 | 2; 0 0 0 | 0], giving xₚ = (1, 2, 0)ᵀ and s = (2, −1, 1)ᵀ.",
    };
  }

  function formatBExprLatex(coeffs) {
    const vars = ["b_1", "b_2", "b_3"];
    let out = "";
    for (let i = 0; i < 3; i++) {
      const c = coeffs[i];
      if (!c || c.isZero()) continue;
      const neg = c.n < 0n;
      const absC = c.abs();
      const coefStr = absC.eq(Frac.ONE)
        ? ""
        : (absC.d === 1n ? absC.n.toString() : `\\tfrac{${absC.n.toString()}}{${absC.d.toString()}}`);
      if (!out) {
        out += (neg ? "-" : "") + coefStr + vars[i];
      } else {
        out += (neg ? " - " : " + ") + coefStr + vars[i];
      }
    }
    return (out || "0") + " = 0";
  }

  function formatBExprFrac(coeffs) {
    const vars = ["b₁", "b₂", "b₃"];
    let out = "";
    for (let i = 0; i < 3; i++) {
      const c = coeffs[i];
      if (!c || c.isZero()) continue;
      const neg = c.n < 0n;
      const absC = c.abs();
      const coefStr = absC.eq(Frac.ONE) ? "" : (absC.d === 1n ? absC.toStr() : `(${absC.toStr()})`);
      if (!out) {
        out += (neg ? "−" : "") + coefStr + vars[i];
      } else {
        out += (neg ? " − " : " + ") + coefStr + vars[i];
      }
    }
    return (out || "0") + " = 0";
  }

  function parseLinearBEquation(raw) {
    const src = String(raw || "").trim();
    if (!src) return { ok: false, incomplete: true, error: "Type an equation like 3b1 - 2b2 + b3 = 0 or b3 = 2b1 + b2" };

    // Normalize Unicode minus, subscripts, multiply dots, whitespace, and b_1 / b(1) shorthands
    let s = src
      .replace(/[−–—]/g, "-")
      .replace(/₁/g, "1").replace(/₂/g, "2").replace(/₃/g, "3")
      .replace(/[×·]/g, "*")
      .replace(/\s+/g, "")
      .replace(/B/g, "b")
      .replace(/b_([123])/g, "b$1")
      .replace(/b\(([123])\)/g, "b$1");

    const eqParts = s.split("=");
    if (eqParts.length > 2) return { ok: false, error: "Use at most one '=' sign." };
    const lhsStr = eqParts[0];
    const rhsStr = eqParts.length === 2 ? eqParts[1] : "0";
    if (!lhsStr) return { ok: false, incomplete: true, error: "Enter the left-hand side of the equation." };
    if (eqParts.length === 2 && !rhsStr) return { ok: false, incomplete: true, error: "Finish the right-hand side after '='." };

    const zeroLin = () => [Frac.ZERO, Frac.ZERO, Frac.ZERO, Frac.ZERO];
    const addLin = (a, b) => a.map((v, i) => v.add(b[i]));
    const subLin = (a, b) => a.map((v, i) => v.sub(b[i]));
    const negLin = (a) => a.map(v => v.neg());
    const isScalarLin = (a) => a[0].isZero() && a[1].isZero() && a[2].isZero();
    const mulLin = (a, b) => {
      if (isScalarLin(a)) return b.map(v => v.mul(a[3]));
      if (isScalarLin(b)) return a.map(v => v.mul(b[3]));
      throw { msg: "Only linear terms in b₁, b₂, b₃ are allowed (no products like b₁·b₂).", incomplete: false };
    };
    const divLin = (a, b) => {
      if (!isScalarLin(b)) throw { msg: "Cannot divide by a variable (b₁, b₂, or b₃).", incomplete: false };
      if (b[3].isZero()) throw { msg: "Division by zero.", incomplete: false };
      return a.map(v => v.div(b[3]));
    };

    function parseSide(str) {
      let pos = 0;
      const peek = () => str[pos] || "";

      function parseExpr() {
        let left = parseTerm();
        while (peek() === "+" || peek() === "-") {
          const op = str[pos++];
          if (pos >= str.length) throw { msg: "Finish the term after '" + op + "'.", incomplete: true };
          const right = parseTerm();
          left = op === "+" ? addLin(left, right) : subLin(left, right);
        }
        return left;
      }

      function parseTerm() {
        let sign = 1;
        while (peek() === "+" || peek() === "-") {
          if (str[pos++] === "-") sign = -sign;
          if (pos >= str.length) throw { msg: "Finish the term.", incomplete: true };
        }
        let val = parseFactor();
        if (sign < 0) val = negLin(val);
        while (pos < str.length) {
          const ch = peek();
          if (ch === "*" || ch === "/") {
            pos++;
            if (pos >= str.length) throw { msg: "Finish the term after '" + ch + "'.", incomplete: true };
            const rhs = parseFactor();
            val = ch === "*" ? mulLin(val, rhs) : divLin(val, rhs);
          } else if (ch === "b" || ch === "(" || (ch >= "0" && ch <= "9") || ch === ".") {
            // Implicit multiplication, e.g. 3b1, 2(b1-2b2), (b3-b1)2
            const rhs = parseFactor();
            val = mulLin(val, rhs);
          } else {
            break;
          }
        }
        return val;
      }

      function parseFactor() {
        const ch = peek();
        if (!ch) throw { msg: "Incomplete expression.", incomplete: true };
        if (ch === "(") {
          pos++;
          const inner = parseExpr();
          if (peek() !== ")") throw { msg: "Missing closing ')'.", incomplete: true };
          pos++;
          return inner;
        }
        if (ch === "b") {
          pos++;
          const idxCh = peek();
          if (!idxCh) throw { msg: "Type 1, 2, or 3 after 'b' (e.g. b1, b2, b3).", incomplete: true };
          if (idxCh === "1" || idxCh === "2" || idxCh === "3") {
            pos++;
            const v = zeroLin();
            v[Number(idxCh) - 1] = Frac.ONE;
            return v;
          }
          throw { msg: "Only b₁, b₂, and b₃ exist in ℝ³.", incomplete: false };
        }
        if ((ch >= "0" && ch <= "9") || ch === ".") {
          let start = pos;
          let seenDot = false;
          while (pos < str.length) {
            const c = str[pos];
            if (c >= "0" && c <= "9") pos++;
            else if (c === "." && !seenDot) { seenDot = true; pos++; }
            else break;
          }
          if (str[pos] === ".") throw { msg: "Invalid decimal number.", incomplete: false };
          const numStr = str.slice(start, pos);
          const f = tryParseFrac(numStr);
          if (!f) throw { msg: "Invalid number '" + numStr + "'.", incomplete: false };
          const v = zeroLin();
          v[3] = f;
          return v;
        }
        throw { msg: "Unexpected character '" + ch + "' — use b1, b2, b3, numbers, +, −, and =.", incomplete: false };
      }

      const res = parseExpr();
      if (pos < str.length) {
        throw { msg: "Unexpected '" + str.slice(pos) + "'.", incomplete: false };
      }
      return res;
    }

    try {
      const lhs = parseSide(lhsStr);
      const rhs = parseSide(rhsStr);
      const combined = subLin(lhs, rhs);
      const [c1, c2, c3, k] = combined;
      if (!k.isZero()) {
        return { ok: false, error: "Solvability conditions for Ax = b are homogeneous (no standalone constant like " + k.abs().toStr() + " — right side must simplify to 0)." };
      }
      if (c1.isZero() && c2.isZero() && c3.isZero()) {
        return { ok: false, error: "Equation simplifies to 0 = 0 (trivial identity). Enter the relation between b₁, b₂, and b₃." };
      }
      return {
        ok: true,
        coeffs: [c1, c2, c3],
        formatted: formatBExprFrac([c1, c2, c3]),
        latex: formatBExprLatex([c1, c2, c3]),
      };
    } catch (err) {
      return { ok: false, incomplete: Boolean(err && err.incomplete), error: (err && err.msg) || "Could not parse equation." };
    }
  }

  function buildVerifiedAxbCondition(diff = "normal") {
    // Symbolic b = (b1, b2, b3)^T solvability condition: R3 = alpha*R1 + beta*R2 => (-alpha)b1 + (-beta)b2 + b3 = 0
    const cols = diff === "easy" ? 2 : 3;
    const coeffPool = diff === "easy" ? [-2, -1, 1, 2] : [-3, -2, -1, 1, 2, 3];

    for (let attempt = 0; attempt < 90; attempt++) {
      const alpha = pick(coeffPool);
      const beta = pick(coeffPool);
      if (diff !== "easy" && Math.abs(alpha) === 1 && Math.abs(beta) === 1) continue;

      // Build rows 1 and 2 with clean pivots in cols 1 & 2 (no fractions in elimination!)
      let r1, r2;
      if (cols === 2) {
        const p1 = pick([1, -1, 2]);
        const p2 = pick([1, -1, 2]);
        const k = randInt(-2, 2);
        const u12 = randInt(-2, 3);
        r1 = [p1, u12];
        r2 = [k * p1, k * u12 + p2];
      } else {
        const p1 = 1;
        const p2 = pick([1, -1]);
        const k = randNonZero(-2, 2);
        const u12 = randInt(-2, 3);
        const u13 = randNonZero(-3, 3);
        const u23 = randInt(-2, 2);
        r1 = [p1, u12, u13];
        r2 = [k * p1, k * u12 + p2, k * u13 + u23];
      }
      const r3 = r1.map((v, j) => alpha * v + beta * r2[j]);
      const A = fromRaw([r1, r2, r3]);

      if (maxAbsNumDen(A).maxP > 10) continue;
      if (A.some(row => row.every(v => v.isZero()))) continue;
      const sub = analyzeSubspaces(A);
      if (sub.rank !== 2) continue;

      // Exact condition: c1*b1 + c2*b2 + 1*b3 = 0 where c1 = -alpha, c2 = -beta
      const c1 = -alpha;
      const c2 = -beta;
      const c3 = 1;

      // Verify every column of A satisfies c1*col[0] + c2*col[1] + c3*col[2] == 0
      const colsOk = Array.from({ length: cols }, (_, j) =>
        A[0][j].mul(Frac.of(c1)).add(A[1][j].mul(Frac.of(c2))).add(A[2][j].mul(Frac.of(c3))).isZero()
      ).every(Boolean);
      if (!colsOk) continue;

      const exactLabel = fmtBExpr(c1, c2, c3);
      const col1 = [A[0][0].toStr(), A[1][0].toStr(), A[2][0].toStr()];
      const rowRel = `Row 3 = (${alpha})·Row 1 + (${beta})·Row 2`;

      return {
        A,
        ruleBadge: `Ax = b · Symbolic condition (${A.length}×${cols})`,
        prompt: "Write the exact condition on b = (b₁, b₂, b₃)ᵀ so that Ax = b is solvable (b ∈ C(A)).",
        given: [{ type: "matrix", label: "A", data: A }],
        expectedCoeffs: [Frac.of(c1), Frac.of(c2), Frac.of(c3)],
        expectedText: exactLabel,
        hint: "Do forward elimination on [A | b] to [U | c] (you do NOT need RREF!). Set the bottom-right expression in the zero row equal to 0. Any equivalent form (like b3 = ... or × −1) is accepted!",
        explanation: `Eliminating [A | b] → [U | c] produces the zero row 0 = ${exactLabel.replace(" = 0", "")} (since ${rowRel}). Fast check: plugging Col 1 = (${col1.join(", ")})ᵀ gives (${c1})(${col1[0]}) + (${c2})(${col1[1]}) + (${col1[2]}) = 0.`,
      };
    }

    // Verified fallback (Prof. Wang L 27-28 Slide 24!)
    const A = fromRaw([[1, 2, -2], [2, 5, -4], [4, 9, -8]]);
    return {
      A,
      ruleBadge: "Ax = b · Symbolic condition (3×3)",
      prompt: "Write the exact condition on b = (b₁, b₂, b₃)ᵀ so that Ax = b is solvable (b ∈ C(A)).",
      given: [{ type: "matrix", label: "A", data: A }],
      expectedCoeffs: [Frac.of(-2), Frac.of(-1), Frac.ONE],
      expectedText: "−2b₁ − b₂ + b₃ = 0",
      hint: "Eliminate [A | b] to [U | c] and set the zero row's right-hand side equal to 0.",
      explanation: "Row 3 = 2·Row 1 + Row 2, so elimination yields 0 = −2b₁ − b₂ + b₃. Thus −2b₁ − b₂ + b₃ = 0 (or b₃ = 2b₁ + b₂).",
    };
  }

  let _recentAxbCaseIdx = -1;
  function buildVerifiedAxbCases(diff = "normal") {
    const ALL_CASE_CHOICES = [
      { id: "always_1", label: "Always 1 (unique solution)" },
      { id: "zero_or_1", label: "0 or 1 solution" },
      { id: "always_inf", label: "Always ∞ solutions" },
      { id: "zero_or_inf", label: "0 or ∞ solutions" },
    ];
    const casePool = [0, 1, 2, 3].filter(i => i !== _recentAxbCaseIdx);
    const chosenIdx = pick(casePool);
    _recentAxbCaseIdx = chosenIdx;
    const targetCase = ALL_CASE_CHOICES[chosenIdx].id;

    // Easy: explicit dimensions + rank r
    // Normal: 50% explicit dimensions + rank, 50% visual RREF matrix R
    // Hard: raw unreduced matrix A (must find rank r by elimination!)
    const showMatrix = diff === "hard" ? "raw" : (diff === "normal" && Math.random() < 0.55 ? "rref" : "text");

    if (showMatrix === "text") {
      let m, n, r;
      if (targetCase === "always_1") {
        m = pick([2, 3, 4, 5]); n = m; r = m;
      } else if (targetCase === "zero_or_1") {
        n = pick([2, 3, 4]); m = n + pick([1, 2, 3]); r = n;
      } else if (targetCase === "always_inf") {
        m = pick([2, 3, 4]); n = m + pick([1, 2, 3]); r = m;
      } else {
        m = pick([3, 4, 5]); n = pick([3, 4, 5]);
        r = randInt(1, Math.min(m, n) - 1);
      }
      const zeroRows = m - r;
      const freeCols = n - r;
      const caseName = targetCase === "always_1" ? "Case 1 (Full rank)"
        : targetCase === "zero_or_1" ? "Case 2 (Full column rank)"
        : targetCase === "always_inf" ? "Case 3 (Full row rank)"
        : "Case 4 (Rank deficient)";
      return {
        A: null,
        given: [],
        ruleBadge: `4 Rank Cases · ${m}×${n} matrix (r = ${r})`,
        prompt: `A matrix A has ${m} rows, ${n} columns, and rank r = ${r}. Depending on b, how many solutions can Ax = b have?`,
        choices: ALL_CASE_CHOICES,
        expected: targetCase,
        hint: `Check 2 switches: zero rows = rows − r = ${m} − ${r} (if > 0, 0 solutions is possible), and free cols = cols − r = ${n} − ${r} (if > 0, solutions are ∞ instead of 1).`,
        explanation: `${caseName}: zero rows = ${m} − ${r} = ${zeroRows} (${zeroRows === 0 ? "always solvable for every b" : "can fail with 0 = nonzero"}), and free cols = ${n} − ${r} = ${freeCols} (${freeCols === 0 ? "no s-vectors → at most 1 solution" : `${freeCols} s-vector${freeCols > 1 ? "s" : ""} → ∞ solutions`}).`,
      };
    }

    // Build an actual matrix A (RREF on normal, unreduced raw matrix on hard)
    let A;
    if (showMatrix === "rref") {
      if (targetCase === "always_1") {
        A = eye(pick([2, 3]));
      } else if (targetCase === "zero_or_1") {
        A = fromRaw([[1, 0], [0, 1], [0, 0]]);
      } else if (targetCase === "always_inf") {
        const a = randNonZero(-3, 3), b = randNonZero(-3, 3);
        A = Math.random() < 0.5
          ? fromRaw([[1, 0, a], [0, 1, b]])
          : fromRaw([[1, a, 0, b], [0, 0, 1, randNonZero(-2, 2)]]);
      } else {
        const a = randNonZero(-3, 3), b = randNonZero(-3, 3);
        A = Math.random() < 0.5
          ? fromRaw([[1, 0, a], [0, 1, b], [0, 0, 0]])
          : fromRaw([[1, a, 0, b], [0, 0, 1, randNonZero(-2, 2)], [0, 0, 0, 0]]);
      }
    } else {
      // Hard: unreduced raw matrix A
      for (let t = 0; t < 60; t++) {
        let cand;
        if (targetCase === "always_1") {
          cand = buildVerifiedInverse(3, "easy").A;
        } else if (targetCase === "zero_or_1") {
          const r1 = [randNonZero(-2, 2), randInt(-2, 2)];
          const r2 = [randInt(-2, 2), randNonZero(-2, 2)];
          const r3 = [r1[0] + r2[0], r1[1] + r2[1]];
          cand = fromRaw([r1, r2, r3]);
        } else if (targetCase === "always_inf") {
          const r1 = [randNonZero(-2, 2), randInt(-2, 2), randNonZero(-2, 2)];
          const r2 = [randInt(-2, 2), randNonZero(-2, 2), randInt(-2, 2)];
          cand = fromRaw([r1, r2]);
        } else {
          const r1 = [randNonZero(-2, 2), randInt(-2, 2), randNonZero(-2, 2)];
          const r2 = [randInt(-2, 2), randNonZero(-2, 2), randInt(-2, 2)];
          const k = pick([-1, 1, 2]);
          const r3 = r1.map((v, j) => v + k * r2[j]);
          cand = fromRaw([r1, r2, r3]);
        }
        const sub = analyzeSubspaces(cand);
        const zeroR = sub.m - sub.rank;
        const freeC = sub.n - sub.rank;
        const actual = (!zeroR && !freeC) ? "always_1"
          : (zeroR && !freeC) ? "zero_or_1"
          : (!zeroR && freeC) ? "always_inf" : "zero_or_inf";
        if (actual === targetCase && maxAbsNumDen(cand).maxP <= 8) {
          A = cand;
          break;
        }
      }
      if (!A) {
        A = targetCase === "always_1" ? fromRaw([[1, 2, 1], [2, 5, 2], [1, 2, 3]])
          : targetCase === "zero_or_1" ? fromRaw([[1, 1], [2, 3], [3, 4]])
          : targetCase === "always_inf" ? fromRaw([[1, 2, 3], [2, 5, 7]])
          : fromRaw([[1, 1, -1], [2, 3, -1], [1, 3, 1]]);
      }
    }

    const sub = analyzeSubspaces(A);
    const zeroRows = sub.m - sub.rank;
    const freeCols = sub.n - sub.rank;
    const exactCase = (!zeroRows && !freeCols) ? "always_1"
      : (zeroRows && !freeCols) ? "zero_or_1"
      : (!zeroRows && freeCols) ? "always_inf" : "zero_or_inf";
    const matLabel = showMatrix === "rref" ? "R" : "A";
    const promptText = showMatrix === "rref"
      ? `Here is the RREF matrix R (${sub.m} rows × ${sub.n} cols). Depending on b, how many solutions can Ax = b have?`
      : `For this ${sub.m}×${sub.n} matrix A, eliminate to find its rank r. Depending on b, how many solutions can Ax = b have?`;

    return {
      A,
      given: [{ type: "matrix", label: matLabel, data: A }],
      ruleBadge: `4 Rank Cases · ${showMatrix === "rref" ? "From RREF R" : "Eliminate A"} (${sub.m}×${sub.n})`,
      prompt: promptText,
      choices: ALL_CASE_CHOICES,
      expected: exactCase,
      hint: `Count pivots r (rank) in this ${sub.m}×${sub.n} matrix: zero rows = ${sub.m} − r, free cols = ${sub.n} − r.`,
      explanation: `Rank r = ${sub.rank} (pivot columns: ${sub.pivotCols.map(c => c + 1).join(", ")}). Zero rows = ${sub.m} − ${sub.rank} = ${zeroRows}; free cols = ${sub.n} − ${sub.rank} = ${freeCols} → ${ALL_CASE_CHOICES.find(c => c.id === exactCase).label}.`,
    };
  }

  let _lastAxbParamMode = "";
  function buildVerifiedAxbParam(diff = "normal") {
    // 50/50 alternates between Unknown d in b (Slide 40) and Unknown q in A (Slide 32)
    // Easy/Normal: single exact scalar d or q
    // Hard: Full Boss (d + x_p + s, or q + s via RREF!)
    const mode = _lastAxbParamMode === "d" ? "q" : (_lastAxbParamMode === "q" ? "d" : pick(["d", "q"]));
    _lastAxbParamMode = mode;

    if (mode === "d") {
      // Build a rank-2 3x3 system where Rows 1 & 2 are independent so Row 3 uniquely fixes d = b[2]
      for (let attempt = 0; attempt < 90; attempt++) {
        const ax = buildVerifiedAxbComplete("normal");
        const A = ax.A;
        const b = ax.b;
        const xp = ax.xp;
        const s = ax.specials[0];
        if (!A || A.length !== 3 || A[0].length !== 3) continue;
        // Guarantee Rows 1 & 2 have rank 2 so d = b[2] is UNIQUELY determined!
        if (analyzeSubspaces([A[0], A[1]]).rank !== 2) continue;
        if (!isInColumnSpace(A, b)) continue;
        if (isInColumnSpace(A, [b[0], b[1], b[2].add(Frac.ONE)])) continue;

        const dVal = b[2];
        const bDisp = [b[0], b[1], "d"];
        const freeCol = ax.freeCols[0];
        const given = [{ type: "matrix", label: "A", data: A }, { type: "vector", label: "b", data: bDisp }];

        if (diff === "hard") {
          return {
            mode: "d",
            answerType: "multi_matrix",
            A_num: A,
            b_num: b,
            given,
            ruleBadge: "Ax = b · Find d, xₚ & s (3×3)",
            prompt: `Find the exact value of d that makes Ax = b solvable, then plug it in and reduce [A | b] → [R | d] to find xₚ (free x${freeCol + 1} = 0) and s (free x${freeCol + 1} = 1).`,
            expectedMatrices: [
              { label: "d", data: [[dVal]], isScalar: true },
              { label: "xₚ", data: vecToColMat(xp) },
              { label: "s", data: vecToColMat(s) },
            ],
            hint: `Eliminate [A | b] → [U | c] first: the zero row gives 0 = d − (${dVal.toStr()}), so d = ${dVal.toStr()}. Then replace that zero-row entry with 0 and finish backward elimination to [R | d]!`,
            explanation: `Forward elimination produces a zero row requiring d = ${dVal.toStr()}. Finishing to [R | d] with free x${freeCol + 1} gives xₚ = (${xp.map(v => v.toStr()).join(", ")})ᵀ and s = (${s.map(v => v.toStr()).join(", ")})ᵀ.`,
          };
        }

        return {
          mode: "d",
          answerType: "scalar",
          A_num: A,
          b_num: b,
          given,
          answerLabel: "d",
          expected: dVal,
          ruleBadge: "Ax = b · Find unknown d in b (3×3)",
          prompt: "For what exact value of d is the system Ax = b solvable (puts b in C(A))?",
          hint: "Do forward elimination on [A | b] → [U | c] (you can stop at U!). Set the bottom-right expression in the zero row equal to 0 and solve for d.",
          explanation: `Forward elimination of [A | b] → [U | c] produces an all-zero bottom row on the left, forcing the right side to equal 0 when d = ${dVal.toStr()}. Verified Axₚ = b with xₚ = (${xp.map(v => v.toStr()).join(", ")})ᵀ.`,
        };
      }

      // Verified fallback (our clean practice problem: d = 7)
      const A = fromRaw([[1, 2, 1], [2, 5, 3], [1, 4, 3]]);
      const b = [Frac.of(3), Frac.of(8), Frac.of(7)];
      const xp = [Frac.of(-1), Frac.of(2), Frac.ZERO];
      const s = [Frac.ONE, Frac.of(-1), Frac.ONE];
      const given = [{ type: "matrix", label: "A", data: A }, { type: "vector", label: "b", data: [b[0], b[1], "d"] }];
      if (diff === "hard") {
        return {
          mode: "d", answerType: "multi_matrix", A_num: A, b_num: b, given,
          ruleBadge: "Ax = b · Find d, xₚ & s (3×3)",
          prompt: "Find the exact value of d that makes Ax = b solvable, then plug it in and reduce [A | b] → [R | d] to find xₚ (free x3 = 0) and s (free x3 = 1).",
          expectedMatrices: [
            { label: "d", data: [[Frac.of(7)]], isScalar: true },
            { label: "xₚ", data: vecToColMat(xp) },
            { label: "s", data: vecToColMat(s) },
          ],
          hint: "Forward elimination gives [0 0 0 | d − 7], so d = 7. Then clear above pivot (2, 2).",
          explanation: "Forward elimination yields 0 = d − 7 ⇒ d = 7. RREF gives [1 0 -1 | -1; 0 1 1 | 2; 0 0 0 | 0], so xₚ = (−1, 2, 0)ᵀ and s = (1, −1, 1)ᵀ.",
        };
      }
      return {
        mode: "d", answerType: "scalar", A_num: A, b_num: b, given, answerLabel: "d", expected: Frac.of(7),
        ruleBadge: "Ax = b · Find unknown d in b (3×3)",
        prompt: "For what exact value of d is the system Ax = b solvable (puts b in C(A))?",
        hint: "Forward elimination on [A | b] → [U | c] gives a zero row at the bottom. Set its right side = 0.",
        explanation: "Eliminating [A | b] → [U | c] yields [0 0 0 | d − 7], so d = 7.",
      };
    }

    // Mode "q": Unknown q at entry (3, 3) of A (Slide 32 / Boss B)
    for (let attempt = 0; attempt < 90; attempt++) {
      const f1 = randInt(-3, 3);
      const f2 = randInt(-3, 3);
      if (f1 === 0 && f2 === 0) continue;
      const p2 = diff === "easy" ? 1 : pick([1, 2]);
      const u12 = randNonZero(-2, 2);
      // U = [[1, u12, f1 + u12*f2], [0, p2, p2*f2], [0, 0, 0]] -> RREF has Col 3 = [f1, f2, 0]^T!
      const U1 = [1, u12, f1 + u12 * f2];
      const U2 = [0, p2, p2 * f2];
      const k21 = randNonZero(-2, 2);
      const k31 = randNonZero(-2, 2);
      const k32 = randNonZero(-2, 2);

      const row1 = U1;
      const row2 = U1.map((v, j) => k21 * v + U2[j]);
      const row3 = U1.map((v, j) => k31 * v + k32 * U2[j]);
      const Asing = fromRaw([row1, row2, row3]);
      if (maxAbsNumDen(Asing).maxP > 10) continue;

      const q0 = Asing[2][2];
      const Aplus = clone(Asing);
      Aplus[2][2] = q0.add(Frac.ONE);

      // Independently verify rank(A(q0)) == 2 and det(A(q0 + 1)) != 0 so q0 is UNIQUE
      const sub = analyzeSubspaces(Asing);
      if (sub.rank !== 2 || sub.freeCols.length !== 1) continue;
      if (det(Aplus).isZero()) continue;
      const s = sub.specialSolutions[0];
      if (!s.every(v => v.d === 1n) || !mulVec(Asing, s).every(v => v.isZero())) continue;

      const ADisp = clone(Asing);
      ADisp[2][2] = "q";
      const given = [{ type: "matrix", label: "A", data: ADisp }];
      const freeCol = sub.freeCols[0];

      if (diff === "hard") {
        return {
          mode: "q",
          answerType: "multi_matrix",
          A_num: Asing,
          b_num: null,
          given,
          ruleBadge: "Ax = b · Find q & nullspace s (3×3)",
          prompt: `Find the value of q that drops rank(A) from 3 to 2, then plug it in and reduce A to RREF R to find the special solution s (setting free variable x${freeCol + 1} = 1).`,
          expectedMatrices: [
            { label: "q", data: [[q0]], isScalar: true },
            { label: "s", data: vecToColMat(s) },
          ],
          hint: `Eliminate A to U: the (3, 3) entry becomes an expression in q that equals 0 when q = ${q0.toStr()}. Then scale pivots to 1, clear above pivots to get R, and set free x${freeCol + 1} = 1.`,
          explanation: `Forward elimination gives (3, 3) pivot = 0 precisely when q = ${q0.toStr()} (rank drops from 3 to 2). Plugging q = ${q0.toStr()} and reducing to RREF R gives special solution s = (${s.map(v => v.toStr()).join(", ")})ᵀ (verified As = 0).`,
        };
      }

      return {
        mode: "q",
        answerType: "scalar",
        A_num: Asing,
        b_num: null,
        given,
        answerLabel: "q",
        expected: q0,
        ruleBadge: "Ax = b · Find unknown q in A (3×3)",
        prompt: "For what exact value of q does rank(A) drop from 3 down to 2 (making A singular, det A = 0)?",
        hint: "Eliminate A to upper triangular U (stop at U!). Set the bottom-right (3, 3) entry equal to 0 and solve for q.",
        explanation: `Forward elimination turns the (3, 3) entry into a linear expression in q that vanishes at q = ${q0.toStr()}. Thus rank(A) = 2 when q = ${q0.toStr()} and rank(A) = 3 for all q ≠ ${q0.toStr()}.`,
      };
    }

    // Verified fallback (Boss B: q = 2, s = [2, -1, 1]^T)
    const Asing = fromRaw([[1, 2, 0], [2, 6, 2], [1, 4, 2]]);
    const ADisp = clone(Asing);
    ADisp[2][2] = "q";
    const s = [Frac.of(2), Frac.of(-1), Frac.ONE];
    const given = [{ type: "matrix", label: "A", data: ADisp }];
    if (diff === "hard") {
      return {
        mode: "q", answerType: "multi_matrix", A_num: Asing, b_num: null, given,
        ruleBadge: "Ax = b · Find q & nullspace s (3×3)",
        prompt: "Find the value of q that drops rank(A) from 3 to 2, then plug it in and reduce A to RREF R to find the special solution s (setting free variable x3 = 1).",
        expectedMatrices: [
          { label: "q", data: [[Frac.of(2)]], isScalar: true },
          { label: "s", data: vecToColMat(s) },
        ],
        hint: "Eliminate to U: (3, 3) entry becomes q − 2 = 0 ⇒ q = 2. Then divide Row 2 by 2 and clear above pivot (2, 2).",
        explanation: "U has (3, 3) entry q − 2, so q = 2 drops rank to 2. RREF is [1 0 -2; 0 1 1; 0 0 0], giving s = (2, −1, 1)ᵀ.",
      };
    }
    return {
      mode: "q", answerType: "scalar", A_num: Asing, b_num: null, given, answerLabel: "q", expected: Frac.of(2),
      ruleBadge: "Ax = b · Find unknown q in A (3×3)",
      prompt: "For what exact value of q does rank(A) drop from 3 down to 2 (making A singular, det A = 0)?",
      hint: "Eliminate A to U and set the bottom-right (3, 3) pivot equal to 0.",
      explanation: "Forward elimination yields U = [1 2 0; 0 2 2; 0 0 q − 2], so rank drops to 2 at q = 2.",
    };
  }

  // =========================================================================
  // INDEPENDENCE, BASIS & DIMENSION GENERATORS (L 29 / §3.4–4.4)
  // =========================================================================
  function colsToVectors(A) {
    const m = A.length, n = A[0].length;
    const vecs = [];
    for (let j = 0; j < n; j++) {
      vecs.push(Array.from({ length: m }, (_, i) => A[i][j]));
    }
    return vecs;
  }

  function vectorsToMatrix(vecs) {
    const m = vecs[0].length, n = vecs.length;
    return Array.from({ length: m }, (_, i) => Array.from({ length: n }, (_, j) => vecs[j][i]));
  }

  function colsToGivenList(A) {
    const subDigits = ["₁", "₂", "₃", "₄", "₅"];
    return colsToVectors(A).map((v, j) => ({
      type: "vector",
      label: `v${subDigits[j] || (j + 1)}`,
      data: v,
    }));
  }

  let _recentIndepFams = [];
  function buildVerifiedIndepBasisQ(diff = "normal") {
    // 1. Are these vectors linearly independent or dependent? (50/50)
    const makeIndepTest = () => {
      const wantIndep = Math.random() < 0.5;
      let A, reason;
      if (wantIndep) {
        const shape = diff === "easy" ? pick(["2x2", "3x2", "tri3"]) : pick(["3x3", "3x2", "tri3"]);
        if (shape === "2x2") {
          A = buildVerifiedInverse(2, "easy").A;
          reason = `Gluing v₁, v₂ into 2×2 matrix A gives det(A) = ${det(A).toStr()} ≠ 0 (2 pivots, 0 free columns), so they are linearly independent.`;
        } else if (shape === "tri3") {
          const d1 = randNonZero(-2, 2), d2 = randNonZero(-2, 2), d3 = randNonZero(-2, 2);
          A = fromRaw([
            [d1, randInt(-2, 2), randInt(-2, 2)],
            [0, d2, randInt(-2, 2)],
            [0, 0, d3],
          ]);
          reason = `Gluing v₁, v₂, v₃ into A forms an upper triangular matrix with 3 non-zero pivots (${d1}, ${d2}, ${d3}), so rank r = 3 = cols (no free cols) → independent.`;
        } else if (shape === "3x2") {
          for (let t = 0; t < 50; t++) {
            const cand = Array.from({ length: 3 }, () => Array.from({ length: 2 }, () => Frac.of(randInt(-3, 3))));
            if (analyzeSubspaces(cand).rank === 2) { A = cand; break; }
          }
          if (!A) A = fromRaw([[1, 2], [2, 3], [0, 1]]);
          reason = "Neither vector is a scalar multiple of the other — eliminating the 3×2 matrix A gives 2 pivots (rank r = 2 = cols, 0 free columns) → linearly independent.";
        } else {
          A = buildVerifiedInverse(3, "easy").A;
          reason = `Gluing v₁, v₂, v₃ into 3×3 matrix A gives det(A) = ${det(A).toStr()} ≠ 0 (3 pivots, rank r = 3 = cols), so they are linearly independent.`;
        }
      } else {
        const trap = diff === "easy"
          ? pick(["wide_2x3", "zero_vec", "mult_3x2", "dep_3x3"])
          : pick(["wide_3x4", "zero_vec", "dep_3x3", "dep_3x3"]);
        if (trap === "wide_2x3") {
          A = Array.from({ length: 2 }, () => Array.from({ length: 3 }, () => Frac.of(randNonZero(-3, 4))));
          reason = "Instant trap: 3 vectors in ℝ² glue into a 2×3 matrix (cols > rows) — at most 2 pivots, so at least 1 column is ALWAYS free → linearly dependent!";
        } else if (trap === "wide_3x4") {
          A = Array.from({ length: 3 }, () => Array.from({ length: 4 }, () => Frac.of(randInt(-3, 3))));
          reason = "Instant trap: 4 vectors in ℝ³ glue into a 3×4 matrix (cols > rows) — at most 3 pivots, so at least 1 column is ALWAYS free → linearly dependent!";
        } else if (trap === "zero_vec") {
          const zIdx = pick([0, 1, 2]);
          const cols = [
            [Frac.of(randNonZero(-2, 3)), Frac.of(randInt(-2, 2)), Frac.of(randNonZero(-2, 3))],
            [Frac.of(randInt(-2, 2)), Frac.of(randNonZero(-2, 3)), Frac.of(randInt(-2, 2))],
          ];
          cols.splice(zIdx, 0, [Frac.ZERO, Frac.ZERO, Frac.ZERO]);
          A = vectorsToMatrix(cols);
          reason = "Instant trap: any set containing the zero vector (0, 0, 0)ᵀ is ALWAYS linearly dependent (put weight 1 on the zero vector and 0 on the rest!).";
        } else if (trap === "mult_3x2") {
          const v = [randNonZero(-2, 3), randNonZero(-2, 3), randNonZero(-2, 3)];
          const k = pick([-3, -2, 2, 3]);
          A = vectorsToMatrix([v.map(Frac.of), v.map(x => Frac.of(k * x))]);
          reason = `v₂ = (${k})·v₁ (they lie on the exact same line), so rank r = 1 < 2 cols → linearly dependent.`;
        } else {
          // 3x3 with v3 = a*v1 + b*v2
          for (let t = 0; t < 50; t++) {
            const v1 = [randNonZero(-2, 3), randInt(-2, 3), randNonZero(-2, 2)];
            const v2 = [randInt(-2, 3), randNonZero(-2, 3), randInt(-2, 2)];
            const a = pick([-2, -1, 1, 2]), b = pick([-2, -1, 1, 2]);
            const v3 = v1.map((x, i) => a * x + b * v2[i]);
            const cand = vectorsToMatrix([v1.map(Frac.of), v2.map(Frac.of), v3.map(Frac.of)]);
            if (analyzeSubspaces(cand).rank === 2 && maxAbsNumDen(cand).maxP <= 9) {
              A = cand;
              reason = `v₃ = (${a})·v₁ + (${b})·v₂ — eliminating A yields rank r = 2 < 3 (det(A) = 0, a free column exists), so the 3 vectors lie in one flat plane → linearly dependent.`;
              break;
            }
          }
          if (!A) {
            A = fromRaw([[1, 2, 3], [2, 5, 7], [1, 3, 4]]);
            reason = "v₃ = v₁ + v₂ (rank r = 2 < 3, det(A) = 0) → linearly dependent.";
          }
        }
      }
      const sub = analyzeSubspaces(A);
      const isIndep = sub.rank === sub.n;
      return {
        fam: isIndep ? "ib_indep_yes" : "ib_indep_no",
        ruleBadge: `L 29 · Linear independence (${sub.n} vectors in ℝ^${sub.m})`,
        prompt: "Are these vectors linearly independent or linearly dependent?",
        A,
        given: colsToGivenList(A),
        choices: [
          { id: "indep", label: "Linearly independent" },
          { id: "dep", label: "Linearly dependent" },
        ],
        expected: isIndep ? "indep" : "dep",
        hint: "Glue the vectors as columns of matrix A: independent ⇔ NO free columns (rank r = cols, or det(A) ≠ 0 if square). Check cols > rows and zero-vector traps first!",
        explanation: reason,
      };
    };

    // 2. Do these vectors form a BASIS for all of R^3 (or R^2)? (50/50)
    const makeBasisRn = () => {
      const wantYes = Math.random() < 0.5;
      const dim = diff === "easy" ? pick([2, 3]) : 3;
      let A, reason;
      if (wantYes) {
        A = buildVerifiedInverse(dim, "easy").A;
        reason = `Yes — there are exactly ${dim} vectors in ℝ^${dim} and det(A) = ${det(A).toStr()} ≠ 0 (rank r = ${dim}), so they are both independent AND span all of ℝ^${dim}.`;
      } else {
        const failKind = pick(["too_few", "too_many", "singular"]);
        if (failKind === "too_few") {
          for (let t = 0; t < 40; t++) {
            const cand = Array.from({ length: dim }, () => Array.from({ length: dim - 1 }, () => Frac.of(randInt(-2, 3))));
            if (analyzeSubspaces(cand).rank === dim - 1) { A = cand; break; }
          }
          if (!A) A = dim === 3 ? fromRaw([[1, 0], [2, 1], [0, 3]]) : fromRaw([[1], [2]]);
          reason = `No — you only have ${dim - 1} vector${dim - 1 > 1 ? "s" : ""} in ℝ^${dim} (too few!). A basis for ℝ^${dim} MUST have exactly ${dim} vectors to span the whole space.`;
        } else if (failKind === "too_many") {
          A = Array.from({ length: dim }, () => Array.from({ length: dim + 1 }, () => Frac.of(randInt(-2, 3))));
          reason = `No — you have ${dim + 1} vectors in ℝ^${dim} (too many! cols > rows forces linear dependence). A basis for ℝ^${dim} MUST have exactly ${dim} vectors.`;
        } else {
          if (dim === 2) {
            const v = [randNonZero(-2, 3), randNonZero(-2, 3)];
            const k = pick([-2, 2, 3]);
            A = vectorsToMatrix([v.map(Frac.of), v.map(x => Frac.of(k * x))]);
          } else {
            const v1 = [1, randInt(-2, 2), randNonZero(-2, 2)];
            const v2 = [randInt(-2, 2), 1, randInt(-2, 2)];
            const a = pick([-1, 1, 2]), b = pick([-2, -1, 1, 2]);
            const v3 = v1.map((x, i) => a * x + b * v2[i]);
            A = vectorsToMatrix([v1.map(Frac.of), v2.map(Frac.of), v3.map(Frac.of)]);
          }
          reason = `No — even though there are ${dim} vectors, det(A) = 0 (rank r < ${dim}), so they are dependent and fail to span all of ℝ^${dim}.`;
        }
      }
      const sub = analyzeSubspaces(A);
      const isBasis = sub.m === dim && sub.n === dim && sub.rank === dim;
      return {
        fam: isBasis ? "ib_basis_yes" : "ib_basis_no",
        ruleBadge: `L 29 · Basis test for ℝ^${dim}`,
        prompt: `Do these ${sub.n} vector${sub.n > 1 ? "s" : ""} form a BASIS for all of ℝ^${dim}?`,
        A,
        given: colsToGivenList(A),
        choices: [
          { id: "yes", label: `Yes, they are a basis for ℝ^${dim}` },
          { id: "no", label: `No, NOT a basis for ℝ^${dim}` },
        ],
        expected: isBasis ? "yes" : "no",
        hint: `A basis for ℝ^${dim} needs EXACTLY ${dim} vectors AND det(A) ≠ 0 (rank r = ${dim}). Check count first, then det(A) or pivots!`,
        explanation: reason,
      };
    };

    // 3. Prof. Wang Slide 36: If v1..vn is a basis and det(A) = k, is Av1..Avn a basis? (50/50)
    const makeInvertibleAV = () => {
      const dim = pick([3, 4]);
      const invertible = Math.random() < 0.5;
      const d = invertible ? pick([-5, -3, -2, 2, 4, 5, 7]) : 0;
      const detPhrase = invertible
        ? `with det(A) = ${d}`
        : pick(["with det(A) = 0", `with rank(A) = ${dim - 1}`]);
      return {
        fam: invertible ? "ib_av_yes" : "ib_av_no",
        ruleBadge: `L 29 · Basis theorem (AV)`,
        prompt: `Suppose v₁, …, v${dim === 3 ? "₃" : "₄"} is a basis for ℝ^${dim}, and A is a ${dim}×${dim} matrix ${detPhrase}. Is Av₁, …, Av${dim === 3 ? "₃" : "₄"} ALSO a basis for ℝ^${dim}?`,
        A: null,
        given: [],
        choices: [
          { id: "yes", label: `Yes, always a basis for ℝ^${dim}` },
          { id: "no", label: `No, NOT a basis for ℝ^${dim}` },
        ],
        expected: invertible ? "yes" : "no",
        hint: "Put v₁, …, vₙ as columns of matrix V (det V ≠ 0). Then [Av₁, …, Avₙ] = AV, and det(AV) = det(A)·det(V)!",
        explanation: invertible
          ? `Yes — V is invertible (det V ≠ 0) and A is invertible (det A = ${d} ≠ 0), so det(AV) = (${d})·det(V) ≠ 0. Thus the columns of AV still form a basis for ℝ^${dim}!`
          : `No — since A is singular (det A = 0), det(AV) = 0·det(V) = 0! The transformed vectors become linearly dependent and CANNOT form a basis for ℝ^${dim}.`,
      };
    };

    // 4. Dimension of span{v1, v2, v3} in R^3 (1, 2, or 3)
    const makeSpanDim = () => {
      const targetRank = pick([1, 2, 3]);
      let A;
      if (targetRank === 1) {
        const v = [randNonZero(-2, 3), randNonZero(-2, 3), randNonZero(-2, 3)];
        const k1 = pick([-2, 2, 3]), k2 = pick([-3, -1, 2]);
        A = vectorsToMatrix([v.map(Frac.of), v.map(x => Frac.of(k1 * x)), v.map(x => Frac.of(k2 * x))]);
      } else if (targetRank === 2) {
        for (let t = 0; t < 40; t++) {
          const v1 = [1, randInt(-2, 2), randNonZero(-2, 2)];
          const v2 = [randInt(-2, 2), 1, randInt(-2, 2)];
          const a = pick([-1, 1, 2]), b = pick([-2, -1, 1, 2]);
          const v3 = v1.map((x, i) => a * x + b * v2[i]);
          const cand = vectorsToMatrix([v1.map(Frac.of), v2.map(Frac.of), v3.map(Frac.of)]);
          if (analyzeSubspaces(cand).rank === 2) { A = cand; break; }
        }
        if (!A) A = fromRaw([[1, 1, 2], [1, 2, 3], [2, 3, 5]]);
      } else {
        A = buildVerifiedInverse(3, "easy").A;
      }
      const sub = analyzeSubspaces(A);
      const r = sub.rank;
      const expected = String(r);
      return {
        fam: `ib_dim_${r}`,
        ruleBadge: "L 29 · Dimension of span in ℝ³",
        prompt: "What is the dimension of the subspace V = span{v₁, v₂, v₃} inside ℝ³?",
        A,
        given: colsToGivenList(A),
        choices: [
          { id: "1", label: "dim V = 1 (a line)" },
          { id: "2", label: "dim V = 2 (a plane)" },
          { id: "3", label: "dim V = 3 (all of ℝ³)" },
        ],
        expected,
        hint: "Glue v₁, v₂, v₃ into A and count the pivots (rank r): 1 pivot → line (dim 1), 2 pivots → plane (dim 2), 3 pivots → all of ℝ³ (dim 3).",
        explanation: `Eliminating A = [v₁ v₂ v₃] yields ${r} pivot${r > 1 ? "s" : ""} (rank r = ${r}, pivot col${r > 1 ? "s" : ""}: ${sub.pivotCols.map(c => c + 1).join(", ")}), so dim(V) = ${r}.`,
      };
    };

    const gens = diff === "easy"
      ? [makeIndepTest, makeIndepTest, makeBasisRn, makeBasisRn, makeSpanDim]
      : [makeIndepTest, makeIndepTest, makeBasisRn, makeBasisRn, makeInvertibleAV, makeSpanDim];

    let chosen = null;
    for (let t = 0; t < 16; t++) {
      const cand = pick(gens)();
      if (!_recentIndepFams.includes(cand.fam)) { chosen = cand; break; }
      chosen = cand;
    }
    _recentIndepFams.push(chosen.fam);
    if (_recentIndepFams.length > 4) _recentIndepFams.shift();
    return chosen;
  }

  function buildVerifiedBasis3Spaces(diff = "normal") {
    // Varied dimensions by difficulty:
    // Easy:   2x3 or 3x3 (r=2, nul=1)
    // Normal: 3x3, 2x4, 3x4, or 4x3 (r=2 or 3, nul=1 or 2)
    // Hard:   3x4, 3x5, 4x4, or 4x5 (r=2 or 3, nul=1 or 2)
    const ax = buildVerifiedAxbComplete(diff);
    const A = ax.A;
    const sub = analyzeSubspaces(A);
    const m = sub.m, n = sub.n, r = sub.rank, nul = sub.nullity;

    // Canonical Basis of C(A): m x r matrix of ORIGINAL pivot columns of A
    const colBasisMat = Array.from({ length: m }, (_, i) => sub.pivotCols.map(j => A[i][j]));
    // Canonical Basis of Row Space C(A^T): r x n matrix of non-zero rows of R (any valid basis of row space is accepted!)
    const rowBasisMat = sub.R.slice(0, r).map(row => [...row]);
    // Canonical Basis of N(A): n x (n - r) matrix whose columns are the special solutions s_k
    const nullBasisMat = Array.from({ length: n }, (_, i) => sub.specialSolutions.map(s => s[i]));

    const pColsStr = sub.pivotCols.map(c => c + 1).join(" & ");
    const fColsStr = sub.freeCols.map(c => c + 1).join(" & ");

    return {
      A,
      given: [{ type: "matrix", label: "A", data: A }],
      ruleBadge: `L 29 · 3 Fundamental Bases (${m}×${n}, rank ${r})`,
      prompt: `Find a basis for C(A) (put ${r} column vectors of A as a ${m}×${r} matrix), Row Space C(Aᵀ) (put ${r} row vectors of U or R as a ${r}×${n} matrix), and Nullspace N(A) (put ${nul} s-vector${nul > 1 ? "s" : ""} as a ${n}×${nul} matrix). Any valid basis of each space is accepted!`,
      expectedMatrices: [
        { label: "C(A) cols", data: colBasisMat },
        { label: "C(Aᵀ) rows", data: rowBasisMat },
        { label: "N(A) cols", data: nullBasisMat },
      ],
      hint: `Eliminate A → U → R. Pivot columns are ${pColsStr} (rank r = ${r}); free columns are ${fColsStr} (nullity = ${nul}). Remember: grab C(A) from ORIGINAL A, C(Aᵀ) from non-zero rows of U or R, and N(A) from special solutions of R!`,
      explanation: `Rank r = ${r} (pivot cols ${pColsStr}, free cols ${fColsStr}). C(A) has dim ${r} (original pivot cols of A), Row Space C(Aᵀ) has dim ${r} (non-zero rows of U or R), and N(A) has dim ${nul} (special solutions of R).`,
    };
  }

  function buildVerifiedCompleteBasis(diff = "normal") {
    let v1, v2, exV3, hint, explanation;
    if (diff === "easy") {
      // One coordinate is 0 in both v1 and v2 (Slide 33 style!)
      const zSlot = pick([0, 1, 2]);
      let a1, a2, b1, b2;
      for (let t = 0; t < 40; t++) {
        a1 = randNonZero(-3, 3); a2 = randNonZero(-3, 3);
        b1 = randNonZero(-3, 3); b2 = randNonZero(-3, 3);
        if (a1 * b2 - a2 * b1 !== 0) break;
      }
      const mk = (x, y) => {
        const arr = [x, y];
        arr.splice(zSlot, 0, 0);
        return arr.map(Frac.of);
      };
      v1 = mk(a1, a2);
      v2 = mk(b1, b2);
      exV3 = [Frac.ZERO, Frac.ZERO, Frac.ZERO];
      exV3[zSlot] = Frac.ONE;
      const coordNames = ["1st (x)", "2nd (y)", "3rd (z)"];
      hint = `Notice the ${coordNames[zSlot]} entry is 0 in BOTH v₁ and v₂! Pick ANY vector whose ${coordNames[zSlot]} entry is non-zero (like (${exV3.map(v => v.toStr()).join(", ")})ᵀ).`;
      explanation = `v₁ and v₂ span the 2D coordinate plane where the ${coordNames[zSlot]} entry is 0. ANY v₃ with a non-zero ${coordNames[zSlot]} entry gives det([v₁, v₂, v₃]) ≠ 0 — e.g. (${exV3.map(v => v.toStr()).join(", ")})ᵀ.`;
    } else {
      // Non-trivial plane in R^3 (normal vector n = (nx, ny, nz) all non-zero)
      for (let t = 0; t < 60; t++) {
        const cand1 = [randNonZero(-2, 3), randNonZero(-2, 3), randNonZero(-2, 3)];
        const cand2 = [randNonZero(-2, 3), randNonZero(-2, 3), randNonZero(-2, 3)];
        // Cross product gives normal vector (nx, ny, nz)
        const nx = cand1[1] * cand2[2] - cand1[2] * cand2[1];
        const ny = cand1[2] * cand2[0] - cand1[0] * cand2[2];
        const nz = cand1[0] * cand2[1] - cand1[1] * cand2[0];
        if (nx === 0 || ny === 0 || nz === 0) continue;
        if (diff === "normal" && Math.max(Math.abs(nx), Math.abs(ny), Math.abs(nz)) > 4) continue;
        v1 = cand1.map(Frac.of);
        v2 = cand2.map(Frac.of);
        exV3 = [Frac.ZERO, Frac.ZERO, Frac.ONE];
        const Mtest = vectorsToMatrix([v1, v2, exV3]);
        if (!det(Mtest).isZero()) {
          hint = "Pick a super simple vector like (1, 0, 0)ᵀ, (0, 1, 0)ᵀ, or (0, 0, 1)ᵀ and check that det([v₁, v₂, v₃]) ≠ 0!";
          explanation = `v₁ and v₂ span a 2D plane in ℝ³. Any vector v₃ with det([v₁, v₂, v₃]) ≠ 0 completes a basis for ℝ³ — for example v₃ = (0, 0, 1)ᵀ gives det = ${det(Mtest).toStr()} ≠ 0.`;
          break;
        }
      }
      if (!v1) {
        v1 = [Frac.ONE, Frac.ONE, Frac.of(2)];
        v2 = [Frac.ONE, Frac.of(2), Frac.of(3)];
        exV3 = [Frac.ZERO, Frac.ZERO, Frac.ONE];
        hint = "Notice both v₁ and v₂ satisfy x + y = z. Pick ANY vector with x + y ≠ z (like (0, 0, 1)ᵀ)!";
        explanation = "Any vector v₃ with det([v₁, v₂, v₃]) ≠ 0 works — e.g. v₃ = (0, 0, 1)ᵀ gives det = 1 ≠ 0.";
      }
    }

    const A = vectorsToMatrix([v1, v2]);
    return {
      A,
      v1, v2,
      exampleV3: exV3,
      given: [
        { type: "vector", label: "v₁", data: v1 },
        { type: "vector", label: "v₂", data: v2 },
      ],
      ruleBadge: "L 29 · Complete a basis for ℝ³",
      prompt: "Enter ANY vector v₃ in ℝ³ that completes {v₁, v₂, v₃} into a basis for all of ℝ³ (any v₃ with det([v₁, v₂, v₃]) ≠ 0 is accepted!).",
      hint,
      explanation,
    };
  }

  function makeQuestion(genId, difficulty) {
    const diff = ["easy", "normal", "hard"].includes(difficulty) ? difficulty : "normal";

    if (genId === "vec_dot") {
      const dim = diff === "easy" ? 2 : 3;
      const lim = diff === "easy" ? 4 : diff === "normal" ? 5 : 6;
      const u = Array.from({ length: dim }, () => Frac.of(randInt(-lim, lim)));
      const v = Array.from({ length: dim }, () => Frac.of(randInt(-lim, lim)));
      if (diff === "hard") {
        u[0] = new Frac(BigInt(randNonZero(-5, 5)), 2n);
        v[1] = new Frac(BigInt(randNonZero(-5, 5)), 2n);
      }
      const va = analyzeVectors(u, v, Frac.ONE, Frac.ONE);
      return {
        genId, topic: "vectors", section: "§1.2", difficulty: diff,
        title: "Dot product",
        prompt: `Compute the exact inner product u · v of these ${dim}D vectors`,
        given: [{ type: "vector", label: "u", data: u }, { type: "vector", label: "v", data: v }],
        answerType: "scalar",
        answerLabel: "u · v",
        expected: va.dotUV,
        hint: "Multiply corresponding components and sum: u₁v₁ + u₂v₂" + (dim === 3 ? " + u₃v₃" : ""),
        explanation: `u · v = ${u.map((x, i) => `(${x.toStr()})(${v[i].toStr()})`).join(" + ")} = ${va.dotUV.toStr()}` + (va.orthogonal ? " (orthogonal)" : ""),
        solverPayload: { mode: "vectors", dim, u, v },
      };
    }

    if (genId === "vec_comb") {
      const dim = diff === "easy" ? 2 : 3;
      const lim = diff === "easy" ? 3 : 4;
      const u = Array.from({ length: dim }, () => Frac.of(randInt(-lim, lim)));
      const v = Array.from({ length: dim }, () => Frac.of(randInt(-lim, lim)));
      const c1 = diff === "hard" ? new Frac(BigInt(randNonZero(-3, 3)), 2n) : Frac.of(randNonZero(-3, 3));
      const c2 = diff === "hard" ? new Frac(BigInt(randNonZero(-3, 3)), BigInt(pick([2, 3]))) : Frac.of(randNonZero(-3, 3));
      const va = analyzeVectors(u, v, c1, c2);
      const sign2 = c2.isNeg() ? ` − ${c2.abs().toStr()}` : ` + ${c2.toStr()}`;
      return {
        genId, topic: "vectors", section: "§1.1", difficulty: diff,
        title: "Linear combination",
        prompt: `Compute the exact linear combination w = (${c1.toStr()})u${sign2}v`,
        given: [{ type: "vector", label: "u", data: u }, { type: "vector", label: "v", data: v }],
        answerType: "vector",
        answerLabel: "w",
        expected: va.comb,
        hint: `Scale every entry of u by ${c1.toStr()}, scale every entry of v by ${c2.toStr()}, and add componentwise`,
        explanation: `w = (${va.comb.map(x => x.toStr()).join(", ")})ᵀ`,
        solverPayload: { mode: "vectors", dim, u, v },
      };
    }

    if (genId === "vec_geo") {
      if (diff === "hard") {
        for (let t = 0; t < 50; t++) {
          const O = [Frac.of(randInt(-1, 2)), Frac.of(randInt(-1, 2)), Frac.of(randInt(-1, 2))];
          const e1 = [Frac.of(randInt(1, 3)), Frac.of(randInt(-2, 2)), Frac.ZERO];
          const e2 = [Frac.of(randInt(-2, 2)), Frac.of(randInt(1, 3)), Frac.of(randInt(-1, 2))];
          const e3 = [Frac.ZERO, Frac.of(randInt(-2, 2)), Frac.of(randInt(1, 3))];
          const a = e1.map((x, i) => x.add(O[i]));
          const b = e2.map((x, i) => x.add(O[i]));
          const c = e3.map((x, i) => x.add(O[i]));
          const bx = boxVolume(O, a, b, c);
          if (!bx.coplanar && Number(bx.volume.n) <= 45) {
            return {
              genId, topic: "vectors", section: "§3.3", difficulty: diff,
              title: "Shifted 3D box volume",
              prompt: `Find the volume of the parallelepiped with base vertex O = (${O.map(x => x.toStr()).join(", ")}) and adjacent corners P1, P2, P3`,
              given: [
                { type: "vector", label: "P1", data: a },
                { type: "vector", label: "P2", data: b },
                { type: "vector", label: "P3", data: c },
              ],
              answerType: "scalar",
              answerLabel: "Volume",
              expected: bx.volume,
              hint: "Shift each corner by subtracting O to get 3 edge vectors, then take |det(edges)|",
              explanation: `Shifted edges form a 3×3 matrix with det = ${bx.det.toStr()}, so Volume = |${bx.det.toStr()}| = ${bx.volume.toStr()}`,
              solverPayload: { mode: "vectors", boxO: O, boxE: [a, b, c] },
            };
          }
        }
      }
      // 2D Triangle area from 3 vertices
      for (let t = 0; t < 50; t++) {
        const lim = diff === "easy" ? 3 : 5;
        const p1 = diff === "easy" ? [Frac.ZERO, Frac.ZERO] : [Frac.of(randInt(-2, 3)), Frac.of(randInt(-2, 3))];
        const p2 = [Frac.of(randInt(-lim, lim)), Frac.of(randInt(-lim, lim))];
        const p3 = [Frac.of(randInt(-lim, lim)), Frac.of(randInt(-lim, lim))];
        const tri = triangleArea(p1, p2, p3);
        if (!tri.collinear && Number(tri.det3.abs().n) <= 30) {
          if (diff === "easy" && tri.area.d > 1n) continue;
          return {
            genId, topic: "vectors", section: "§3.3", difficulty: diff,
            title: "2D triangle area",
            prompt: `Compute the exact area of the triangle with vertices P1 = (${p1[0].toStr()}, ${p1[1].toStr()}), P2 = (${p2[0].toStr()}, ${p2[1].toStr()}), and P3 = (${p3[0].toStr()}, ${p3[1].toStr()})`,
            given: [],
            answerType: "scalar",
            answerLabel: "Area",
            expected: tri.area,
            hint: "Shift P1 to the origin: edges e1 = P2 - P1 and e2 = P3 - P1, then Area = |det([e1; e2])| / 2",
            explanation: `e1 = (${tri.edge1[0].toStr()}, ${tri.edge1[1].toStr()}), e2 = (${tri.edge2[0].toStr()}, ${tri.edge2[1].toStr()}), det = ${tri.det3.toStr()} → Area = |${tri.det3.toStr()}| / 2 = ${tri.area.toStr()}`,
            solverPayload: { mode: "vectors", triP: [p1, p2, p3] },
          };
        }
      }
    }

    if (genId === "mat_mul") {
      const m = 2, k = diff === "easy" ? 2 : 3, p = 2;
      const lim = diff === "easy" ? 3 : diff === "normal" ? 3 : 4;
      const A = Array.from({ length: m }, () => Array.from({ length: k }, () => Frac.of(randInt(-lim, lim))));
      const B = Array.from({ length: k }, () => Array.from({ length: p }, () => Frac.of(randInt(-lim, lim))));
      const AB = mul(A, B);
      return {
        genId, topic: "algebra", section: "§2.4", difficulty: diff,
        title: "Matrix multiplication AB",
        prompt: `Compute the exact ${m}×${p} matrix product AB`,
        given: [{ type: "matrix", label: "A", data: A }, { type: "matrix", label: "B", data: B }],
        answerType: "matrix",
        answerLabel: "AB",
        expected: AB,
        hint: "Entry (i, j) of AB equals (Row i of A) · (Column j of B)",
        explanation: `Computed ${m}×${p} product using dot products of rows of A with columns of B`,
        solverPayload: { mode: "operations", opA: A, opB: B },
      };
    }

    if (genId === "mat_entry") {
      const n = diff === "easy" ? 2 : 3;
      const lim = diff === "easy" ? 3 : diff === "normal" ? 4 : 5;
      const A = Array.from({ length: n }, () => Array.from({ length: n }, () => Frac.of(randInt(-lim, lim))));
      const B = Array.from({ length: n }, () => Array.from({ length: n }, () => Frac.of(randInt(-lim, lim))));
      const i = randInt(0, n - 1), j = randInt(0, n - 1);
      const AB = mul(A, B);
      const val = AB[i][j];
      const terms = [];
      for (let t = 0; t < n; t++) terms.push(`(${A[i][t].toStr()})(${B[t][j].toStr()})`);
      return {
        genId, topic: "algebra", section: "§2.4", difficulty: diff,
        title: `Single entry (AB)_{${i + 1},${j + 1}}`,
        prompt: `Find ONLY the single entry in Row ${i + 1}, Column ${j + 1} of the product AB`,
        given: [{ type: "matrix", label: "A", data: A }, { type: "matrix", label: "B", data: B }],
        answerType: "scalar",
        answerLabel: `(AB)_{${i + 1},${j + 1}}`,
        expected: val,
        hint: `You only need Row ${i + 1} of A dotted with Column ${j + 1} of B`,
        explanation: `(AB)_{${i + 1},${j + 1}} = ${terms.join(" + ")} = ${val.toStr()}`,
        solverPayload: { mode: "operations", opA: A, opB: B, hover: [i, j] },
      };
    }

    if (genId === "mat_sym") {
      const m = diff === "easy" ? 2 : 3;
      const n = 2;
      const lim = diff === "easy" ? 2 : diff === "normal" ? 3 : 4;
      const A = Array.from({ length: m }, () => Array.from({ length: n }, () => Frac.of(randInt(-lim, lim))));
      const ATA = mul(transpose(A), A);
      return {
        genId, topic: "algebra", section: "§2.7", difficulty: diff,
        title: "Symmetric product AᵀA",
        prompt: `Compute the guaranteed symmetric 2×2 matrix AᵀA from this ${m}×${n} matrix A`,
        given: [{ type: "matrix", label: "A", data: A }],
        answerType: "matrix",
        answerLabel: "AᵀA",
        expected: ATA,
        hint: "Entry (i, j) of AᵀA is (Col i of A) · (Col j of A); off-diagonals must be equal and diagonals ≥ 0",
        explanation: `Diagonal entries are ||col₁||² = ${ATA[0][0].toStr()} and ||col₂||² = ${ATA[1][1].toStr()}; off-diagonal col₁ · col₂ = ${ATA[0][1].toStr()}`,
        solverPayload: { mode: "operations", opA: A, opB: transpose(A) },
      };
    }

    if (genId === "lu_u") {
      const { A, L, U } = buildVerifiedLU3(diff);
      return {
        genId, topic: "elimination", section: "§2.6", difficulty: diff,
        title: "LU factorization (find U)",
        prompt: "Eliminate A to upper triangular U in A = LU (zero row swaps needed)",
        given: [{ type: "matrix", label: "A", data: A }],
        answerType: "matrix",
        answerLabel: "U",
        expected: U,
        hint: "Subtract multiples of Row 1 from Rows 2 and 3, then a multiple of the new Row 2 from Row 3",
        explanation: `Forward elimination without swaps gives pivots ${U[0][0].toStr()}, ${U[1][1].toStr()}, ${U[2][2].toStr()} and exact factor U (with L·U = A verified)`,
        solverPayload: { mode: "elimination", A },
      };
    }

    if (genId === "lu_l") {
      const { A, L, U } = buildVerifiedLU3(diff);
      return {
        genId, topic: "elimination", section: "§2.6", difficulty: diff,
        title: "LU factorization (find L)",
        prompt: "Find the unit lower triangular factor L in A = LU (diagonal entries are 1, zero row swaps needed)",
        given: [{ type: "matrix", label: "A", data: A }],
        answerType: "matrix",
        answerLabel: "L",
        expected: L,
        hint: "Record each elimination multiplier ℓᵢⱼ directly into position (i, j) of L with 1s on the diagonal",
        explanation: `Multipliers ℓ₂₁ = ${L[1][0].toStr()}, ℓ₃₁ = ${L[2][0].toStr()}, ℓ₃₂ = ${L[2][1].toStr()} satisfy L·U = A identically`,
        solverPayload: { mode: "elimination", A },
      };
    }

    if (genId === "lu_palu") {
      const { A, P, L, U, swaps } = buildVerifiedPALU(diff);
      return {
        genId, topic: "elimination", section: "§2.7", difficulty: diff,
        title: "Factorization PA = LU",
        prompt: "Find the factorization PA = LU (enter permutation matrix P, unit lower triangular L, and upper triangular U)",
        given: [{ type: "matrix", label: "A", data: A }],
        answerType: "multi_matrix",
        expectedMatrices: [
          { label: "P", data: P },
          { label: "L", data: L },
          { label: "U", data: U },
        ],
        hint: "Spot the zero pivot, swap rows to get a non-zero pivot (record the swap in P), then eliminate to U and place multipliers into L",
        explanation: `Requires ${swaps} row exchange${swaps > 1 ? "s" : ""}; verified PA = LU identically (any valid permutation P with unit lower L, upper U, and PA = LU is accepted)`,
        solverPayload: { mode: "elimination", A },
      };
    }

    if (genId === "lu_ldl") {
      const { S, L, D, pivots } = buildVerifiedSymmetricLDL(diff);
      const LT = transpose(L);
      return {
        genId, topic: "elimination", section: "§2.7", difficulty: diff,
        title: "Symmetric S = L D Lᵀ",
        prompt: "Factor the symmetric matrix S into S = L D Lᵀ with diagonal pivot matrix D (enter L, D, and Lᵀ)",
        given: [{ type: "matrix", label: "S", data: S }],
        answerType: "multi_matrix",
        expectedMatrices: [
          { label: "L", data: L },
          { label: "D", data: D },
          { label: "Lᵀ", data: LT },
        ],
        hint: "Eliminate S → U without swaps, record multipliers in L, put the pivots of U into diagonal D, and transpose L for Lᵀ",
        explanation: `Pivots are d₁ = ${pivots[0].toStr()}, d₂ = ${pivots[1].toStr()}, d₃ = ${pivots[2].toStr()} with exact symmetric factorization S = L D Lᵀ verified`,
        solverPayload: { mode: "elimination", A: S },
      };
    }

    if (genId === "tri_solve") {
      const n = diff === "easy" ? 2 : 3;
      const U = Array.from({ length: n }, () => Array(n).fill(Frac.ZERO));
      for (let i = 0; i < n; i++) {
        U[i][i] = Frac.of(diff === "easy" ? pick([1, 2]) : randNonZero(-3, 3));
        for (let j = i + 1; j < n; j++) U[i][j] = Frac.of(randInt(-3, 3));
      }
      const xTrue = Array.from({ length: n }, (_, idx) => {
        if (diff === "hard" && idx === 0) return new Frac(BigInt(randNonZero(-3, 3)), BigInt(pick([2, 3])));
        return Frac.of(randInt(-3, 3));
      });
      const c = mulVec(U, xTrue);
      const bwd = backwardSub(U, c);
      return {
        genId, topic: "elimination", section: "§2.2", difficulty: diff,
        title: "Backward substitution Ux = c",
        prompt: "Solve this upper-triangular system Ux = c for the exact vector x",
        given: [{ type: "matrix", label: "U", data: U }, { type: "vector", label: "c", data: c }],
        answerType: "vector",
        answerLabel: "x",
        expected: bwd.x,
        hint: `Start from the bottom equation (x${n} = c${n} / u_${n}${n}) and substitute upward`,
        explanation: bwd.trace.map(t => t.expr).join(" · "),
        solverPayload: { mode: "elimination", A: U, b: c },
      };
    }

    if (genId === "inv2") {
      const { A, inverse, det: d } = buildVerifiedInverse(2, diff);
      return {
        genId, topic: "inverse", section: "§2.5", difficulty: diff,
        title: "2×2 matrix inverse",
        prompt: `Compute the exact inverse A⁻¹ of this 2×2 matrix${hasFractionalEntry(inverse) ? " (enter exact fractions like 1/3)" : ""}`,
        given: [{ type: "matrix", label: "A", data: A }],
        answerType: "matrix",
        answerLabel: "A⁻¹",
        expected: inverse,
        hint: "Swap main diagonal entries, negate off-diagonal entries, and divide every entry by det(A) = ad - bc",
        explanation: `det(A) = (${A[0][0].toStr()})(${A[1][1].toStr()}) - (${A[0][1].toStr()})(${A[1][0].toStr()}) = ${d.toStr()} ≠ 0; verified A·A⁻¹ = I`,
        solverPayload: { mode: "inverse", A },
      };
    }

    if (genId === "inv3") {
      const { A, inverse, det: d } = buildVerifiedInverse(3, diff);
      return {
        genId, topic: "inverse", section: "§2.5", difficulty: diff,
        title: "3×3 matrix inverse",
        prompt: `Compute the exact inverse A⁻¹ of this 3×3 matrix (det(A) = ${d.toStr()}${hasFractionalEntry(inverse) ? ", exact fractions" : ", all integers"})`,
        given: [{ type: "matrix", label: "A", data: A }],
        answerType: "matrix",
        answerLabel: "A⁻¹",
        expected: inverse,
        hint: "Use Gauss-Jordan [A | I] → [I | A⁻¹] or A⁻¹ = Cᵀ / det(A)",
        explanation: `Guaranteed invertible with det(A) = ${d.toStr()}; exact inverse verified A·A⁻¹ = I`,
        solverPayload: { mode: "inverse", A },
      };
    }

    if (genId === "inv_cof") {
      const { A, inverse, det: d } = buildVerifiedInverse(3, diff);
      const i = randInt(0, 2), j = randInt(0, 2);
      const cof = cofactorEntry(A, j, i); // Transposed index C_{j,i} for (A^-1)_{i,j}
      const val = cof.value.div(d);
      return {
        genId, topic: "inverse", section: "§3.3", difficulty: diff,
        title: `Single entry (A⁻¹)_{${i + 1},${j + 1}}`,
        prompt: `Without inverting the entire matrix, find ONLY the single entry (A⁻¹)_{${i + 1},${j + 1}} (Row ${i + 1}, Col ${j + 1} of A⁻¹). Hint: det(A) = ${d.toStr()}`,
        given: [{ type: "matrix", label: "A", data: A }],
        answerType: "scalar",
        answerLabel: `(A⁻¹)_{${i + 1},${j + 1}}`,
        expected: inverse[i][j],
        hint: `Remember the transpose: (A⁻¹)ᵢⱼ = Cⱼᵢ / det(A). Cross out Row ${j + 1} and Column ${i + 1} of A and apply sign (-1)^(${j + 1}+${i + 1})`,
        explanation: `Transposed cofactor C_{${j + 1},${i + 1}} = (${cof.sign.isNeg() ? "-1" : "+1"}) · (${cof.minorDet.toStr()}) = ${cof.value.toStr()} → (A⁻¹)_{${i + 1},${j + 1}} = ${cof.value.toStr()} / ${d.toStr()} = ${val.toStr()}`,
        solverPayload: { mode: "inverse", A },
      };
    }

    if (genId === "det_val") {
      const { A, det: d } = buildVerifiedDet(diff);
      const ds = determinantStudio(A, "row", 0);
      return {
        genId, topic: "determinant", section: "§3.2", difficulty: diff,
        title: `${A.length}×${A.length} determinant`,
        prompt: `Compute the exact scalar determinant det(A) of this ${A.length}×${A.length} matrix`,
        given: [{ type: "matrix", label: "A", data: A }],
        answerType: "scalar",
        answerLabel: "det(A)",
        expected: d,
        hint: ds.optimal.zeros > 0
          ? `Expand along ${ds.optimal.mode === "row" ? "Row" : "Col"} ${ds.optimal.index + 1} (${ds.optimal.zeros} zero${ds.optimal.zeros > 1 ? "s" : ""}) or reduce to U`
          : "Eliminate to upper triangular U and multiply pivots with (-1)^swaps",
        explanation: `Pivot product (-1)^${ds.palu.swaps} · (${ds.palu.pivots.map(p => p.toStr()).join(" · ")}) = ${d.toStr()}`,
        solverPayload: { mode: "determinant", A },
      };
    }

    if (genId === "det_id") {
      const n = pick([2, 3, 4]);
      const dVal = Frac.of(randNonZero(diff === "easy" ? -3 : -5, diff === "easy" ? 4 : 6));
      const variants = [
        {
          label: `det(2A)`,
          prompt: `Suppose A is a ${n}×${n} matrix with det(A) = ${dVal.toStr()}. Compute det(2A)`,
          expected: dVal.mul(Frac.of(2 ** n)),
          hint: `Scaling an n×n matrix multiplies every row by c: det(cA) = c^n · det(A)`,
          explanation: `det(2A) = 2^${n} · det(A) = ${2 ** n} · (${dVal.toStr()}) = ${dVal.mul(Frac.of(2 ** n)).toStr()}`,
        },
        {
          label: `det(A⁻¹)`,
          prompt: `Suppose A is an invertible ${n}×${n} matrix with det(A) = ${dVal.toStr()}. Compute det(A⁻¹)`,
          expected: dVal.inv(),
          hint: "Use det(A · A⁻¹) = det(I) = 1",
          explanation: `det(A⁻¹) = 1 / det(A) = ${dVal.inv().toStr()}`,
        },
        {
          label: `det(-A)`,
          prompt: `Suppose A is a ${n}×${n} matrix with det(A) = ${dVal.toStr()}. Compute det(-A)`,
          expected: n % 2 === 1 ? dVal.neg() : dVal,
          hint: "det(-A) = (-1)^n · det(A)",
          explanation: `det(-A) = (-1)^${n} · (${dVal.toStr()}) = ${(n % 2 === 1 ? dVal.neg() : dVal).toStr()}`,
        },
        {
          label: `det(A²)`,
          prompt: `Suppose A is a ${n}×${n} matrix with det(A) = ${dVal.toStr()}. Compute det(A²)`,
          expected: dVal.mul(dVal),
          hint: "Use the product rule det(AB) = det(A) · det(B)",
          explanation: `det(A²) = (det A)² = (${dVal.toStr()})² = ${dVal.mul(dVal).toStr()}`,
        },
      ];
      const chosen = diff === "hard" ? pick([variants[0], variants[1]]) : pick(variants);
      return {
        genId, topic: "determinant", section: "§3.1", difficulty: diff,
        title: "Determinant identity",
        prompt: chosen.prompt,
        given: [],
        answerType: "scalar",
        answerLabel: chosen.label,
        expected: chosen.expected,
        hint: chosen.hint,
        explanation: chosen.explanation,
        solverPayload: null,
      };
    }

    if (genId === "det_cramer") {
      const n = diff === "easy" ? 2 : 3;
      const { A } = buildVerifiedInverse(n, diff === "hard" ? "hard" : "normal");
      const b = Array.from({ length: n }, () => Frac.of(randInt(-2, 3)));
      if (b.every(v => v.isZero())) b[0] = Frac.ONE;
      const cr = cramersRule(A, b);
      const colIdx = randInt(0, n - 1);
      const target = cr.results[colIdx];
      return {
        genId, topic: "determinant", section: "§3.3", difficulty: diff,
        title: `Cramer's rule (find x${colIdx + 1})`,
        prompt: `Using Cramer's rule on Ax = b, find the exact value of x${colIdx + 1}`,
        given: [{ type: "matrix", label: "A", data: A }, { type: "vector", label: "b", data: b }],
        answerType: "scalar",
        answerLabel: `x${colIdx + 1}`,
        expected: target.x,
        hint: `Replace Column ${colIdx + 1} of A with b to form B${colIdx + 1}, then x${colIdx + 1} = det(B${colIdx + 1}) / det(A)`,
        explanation: `det(A) = ${cr.detA.toStr()}, det(B${colIdx + 1}) = ${target.detB.toStr()} → x${colIdx + 1} = ${target.detB.toStr()} / ${cr.detA.toStr()} = ${target.x.toStr()}`,
        solverPayload: { mode: "determinant", A, b, tab: "cramer" },
      };
    }

    if (genId === "det_cof_entry") {
      const lim = diff === "easy" ? 2 : diff === "normal" ? 3 : 4;
      const A = Array.from({ length: 3 }, () => Array.from({ length: 3 }, () => Frac.of(randInt(-lim, lim))));
      const i = randInt(0, 2), j = randInt(0, 2);
      const cof = cofactorEntry(A, i, j);
      return {
        genId, topic: "determinant", section: "§3.2", difficulty: diff,
        title: `Cofactor C_{${i + 1},${j + 1}}`,
        prompt: `Compute the exact cofactor C_{${i + 1},${j + 1}} = (-1)^(${i + 1}+${j + 1}) det(M_{${i + 1},${j + 1}}) of matrix A`,
        given: [{ type: "matrix", label: "A", data: A }],
        answerType: "scalar",
        answerLabel: `C_{${i + 1},${j + 1}}`,
        expected: cof.value,
        hint: `Cross out Row ${i + 1} and Column ${j + 1} to get the 2×2 minor, compute its determinant, and multiply by ${cof.sign.isNeg() ? "-1" : "+1"}`,
        explanation: `det(M_{${i + 1},${j + 1}}) = ${cof.minorDet.toStr()}, sign (-1)^${i + j + 2} = ${cof.sign.isNeg() ? "-1" : "+1"} → C_{${i + 1},${j + 1}} = ${cof.value.toStr()}`,
        solverPayload: { mode: "determinant", A },
      };
    }

    if (genId === "det_cof_mat") {
      const { A, C, ACT, det: d } = buildVerifiedCofactorMatrix(diff);
      return {
        genId, topic: "determinant", section: "§3.2", difficulty: diff,
        title: "Cofactor matrix C & ACᵀ",
        prompt: "Find the full 3×3 cofactor matrix C = [Cᵢⱼ], then compute the product ACᵀ",
        given: [{ type: "matrix", label: "A", data: A }],
        answerType: "multi_matrix",
        expectedMatrices: [
          { label: "C", data: C },
          { label: "ACᵀ", data: ACT },
        ],
        hint: "Each entry is Cᵢⱼ = (-1)^(i+j) det(Mᵢⱼ) using the checkerboard (+ - + / - + - / + - +). Then ACᵀ always equals (det A)·I!",
        explanation: `Every cofactor Cᵢⱼ = (-1)^(i+j) det(Mᵢⱼ) builds C, and multiplying A by Cᵀ gives ACᵀ = (${d.toStr()})I = det(A)·I`,
        solverPayload: { mode: "inverse", invTab: "cof", A },
      };
    }

    if (genId === "sub_check") {
      const sc = buildVerifiedSubspaceCheck(diff);
      return {
        genId, topic: "subspaces", section: "§4.1", difficulty: diff,
        title: "Subspace test",
        prompt: sc.prompt,
        ruleBadge: sc.ruleBadge,
        given: [],
        answerType: "choice",
        choices: [
          { id: "yes", label: "Yes, it is a subspace" },
          { id: "no", label: "No, not a subspace" },
        ],
        expected: sc.expected,
        hint: sc.hint,
        explanation: sc.explanation,
        solverPayload: null,
      };
    }

    if (genId === "col_space_q") {
      const cs = buildVerifiedColSpaceCheck(diff);
      return {
        genId, topic: "subspaces", section: "§4.1", difficulty: diff,
        title: "Column space C(A)",
        prompt: cs.prompt,
        ruleBadge: cs.ruleBadge,
        given: cs.given || [],
        answerType: "choice",
        choices: cs.choices,
        expected: cs.expected,
        hint: cs.hint,
        explanation: cs.explanation,
        solverPayload: cs.A ? { mode: "subspaces", subA: cs.A } : null,
      };
    }

    if (genId === "axb_complete") {
      const ax = buildVerifiedAxbComplete(diff);
      return {
        genId, topic: "subspaces", section: "§4.3", difficulty: diff,
        title: "Complete solution Ax = b",
        prompt: ax.prompt,
        ruleBadge: ax.ruleBadge,
        given: ax.given,
        answerType: "multi_matrix",
        expectedMatrices: ax.expectedMatrices,
        freeCols: ax.freeCols,
        hint: ax.hint,
        explanation: ax.explanation,
        solverPayload: { mode: "rref", rrefA: ax.A, rrefB: ax.b, rrefAug: true },
      };
    }

    if (genId === "axb_cond") {
      const ac = buildVerifiedAxbCondition(diff);
      return {
        genId, topic: "subspaces", section: "§4.3", difficulty: diff,
        title: "Solvability condition on b",
        prompt: ac.prompt,
        ruleBadge: ac.ruleBadge,
        given: ac.given,
        answerType: "b_equation",
        expected: ac.expectedCoeffs,
        expectedText: ac.expectedText,
        hint: ac.hint,
        explanation: ac.explanation,
        solverPayload: { mode: "rref", rrefA: ac.A, rrefAug: false },
      };
    }

    if (genId === "axb_cases") {
      const rk = buildVerifiedAxbCases(diff);
      return {
        genId, topic: "subspaces", section: "§4.3", difficulty: diff,
        title: "4 Rank Cases (Ax = b)",
        prompt: rk.prompt,
        ruleBadge: rk.ruleBadge,
        given: rk.given,
        answerType: "choice",
        choices: rk.choices,
        expected: rk.expected,
        hint: rk.hint,
        explanation: rk.explanation,
        solverPayload: rk.A ? { mode: "rref", rrefA: rk.A, rrefAug: false, rrefTab: "cases" } : null,
      };
    }

    if (genId === "axb_param") {
      const ap = buildVerifiedAxbParam(diff);
      return {
        genId, topic: "subspaces", section: "§4.3", difficulty: diff,
        title: ap.mode === "d" ? "Find unknown d in b" : "Find unknown q in A",
        prompt: ap.prompt,
        ruleBadge: ap.ruleBadge,
        given: ap.given,
        answerType: ap.answerType,
        answerLabel: ap.answerLabel || undefined,
        expected: ap.answerType === "scalar" ? ap.expected : undefined,
        expectedMatrices: ap.answerType === "multi_matrix" ? ap.expectedMatrices : undefined,
        A_num: ap.A_num,
        b_num: ap.b_num || null,
        hint: ap.hint,
        explanation: ap.explanation,
        solverPayload: { mode: "rref", rrefA: ap.A_num, rrefB: ap.b_num || null, rrefAug: Boolean(ap.b_num) },
      };
    }

    if (genId === "indep_basis_q") {
      const ib = buildVerifiedIndepBasisQ(diff);
      return {
        genId, topic: "subspaces", section: "§4.4", difficulty: diff,
        title: "Independence & Basis",
        prompt: ib.prompt,
        ruleBadge: ib.ruleBadge,
        given: ib.given || [],
        answerType: "choice",
        choices: ib.choices,
        expected: ib.expected,
        hint: ib.hint,
        explanation: ib.explanation,
        solverPayload: ib.A ? { mode: "subspaces", subA: ib.A } : null,
      };
    }

    if (genId === "basis_3spaces") {
      const b3 = buildVerifiedBasis3Spaces(diff);
      return {
        genId, topic: "subspaces", section: "§4.4", difficulty: diff,
        title: "Bases of C(A), C(Aᵀ) & N(A)",
        prompt: b3.prompt,
        ruleBadge: b3.ruleBadge,
        given: b3.given,
        answerType: "multi_matrix",
        expectedMatrices: b3.expectedMatrices,
        hint: b3.hint,
        explanation: b3.explanation,
        solverPayload: { mode: "subspaces", subA: b3.A },
      };
    }

    if (genId === "complete_basis") {
      const cb = buildVerifiedCompleteBasis(diff);
      return {
        genId, topic: "subspaces", section: "§4.4", difficulty: diff,
        title: "Complete a basis for ℝ³",
        prompt: cb.prompt,
        ruleBadge: cb.ruleBadge,
        given: cb.given,
        answerType: "vector",
        answerLabel: "v₃",
        expected: cb.exampleV3,
        hint: cb.hint,
        explanation: cb.explanation,
        solverPayload: { mode: "subspaces", subA: cb.A },
      };
    }

    if (genId === "null_vec") {
      const { A, special, freeCol } = buildVerifiedNullspace(diff);
      return {
        genId, topic: "subspaces", section: "§4.2", difficulty: diff,
        title: "Nullspace special solution",
        prompt: `Find the special solution vector s in N(A) satisfying As = 0 (setting free variable x${freeCol + 1} = 1)`,
        given: [{ type: "matrix", label: "A", data: A }],
        answerType: "vector",
        answerLabel: "s",
        expected: special,
        hint: `Row-reduce A to RREF R, set x${freeCol + 1} = 1, and read off negated entries in column ${freeCol + 1}`,
        explanation: `Verified A·s = 0 with special solution s = (${special.map(v => v.toStr()).join(", ")})`,
        solverPayload: { mode: "subspaces", subA: A },
      };
    }

    if (genId === "rref_find") {
      const { A, sub } = buildVerifiedRREF(diff);
      return {
        genId, topic: "subspaces", section: "§4.2", difficulty: diff,
        title: "Reduced row echelon form R",
        prompt: `Row-reduce this ${sub.m}×${sub.n} matrix A completely to its Reduced Row Echelon Form R (pivots = 1, zeros above and below pivots)`,
        given: [{ type: "matrix", label: "A", data: A }],
        answerType: "matrix",
        answerLabel: "R",
        expected: sub.R,
        hint: "Eliminate downward to U, scale pivot rows to 1, then eliminate upward above every pivot",
        explanation: `Pivot columns are ${sub.pivotCols.map(c => c + 1).join(", ")} (rank ${sub.rank}, ${sub.m}×${sub.n}); exact RREF R verified`,
        solverPayload: { mode: "rref", rrefA: A, rrefAug: false },
      };
    }

    // Default: rank_null (Rank r and Nullity n - r) — varied rectangular, tall, wide, and square dimensions
    const rankShapes = diff === "easy"
      ? [[2, 3, [1, 2]], [2, 4, [1, 2]], [3, 3, [1, 2]], [3, 2, [1, 2]]]
      : diff === "normal"
        ? [[3, 3, [1, 2, 3]], [3, 4, [1, 2, 3]], [4, 3, [1, 2, 3]], [3, 5, [1, 2, 3]], [4, 4, [2, 3]], [2, 5, [1, 2]]]
        : [[3, 5, [2, 3]], [4, 4, [2, 3, 4]], [4, 5, [2, 3, 4]], [5, 4, [2, 3, 4]], [4, 3, [2, 3]], [5, 3, [2, 3]]];
    const [m, n, rankPool] = pick(rankShapes);
    const targetRank = pick(rankPool);
    let A;
    for (let attempt = 0; attempt < 60; attempt++) {
      const L = Array.from({ length: m }, () => Array.from({ length: targetRank }, () => Frac.of(randInt(-2, 2))));
      const R = Array.from({ length: targetRank }, () => Array.from({ length: n }, () => Frac.of(randInt(-2, 3))));
      const cand = mul(L, R);
      if (cand.some(row => row.every(v => v.isZero()))) continue;
      const sub = analyzeSubspaces(cand);
      if (sub.rank === targetRank && maxAbsNumDen(cand).maxP <= 12) {
        A = cand;
        break;
      }
    }
    if (!A) A = fromRaw([[1, 2, 2, 4], [1, 2, 3, 6], [0, 0, 1, 2]]);
    const sub = analyzeSubspaces(A);
    return {
      genId: "rank_null", topic: "subspaces", section: "§4.2", difficulty: diff,
      title: "Rank and nullity",
      prompt: `Find the rank r = dim C(A) and nullity (n − r) = dim N(A) of this ${sub.m}×${sub.n} matrix`,
      given: [{ type: "matrix", label: "A", data: A }],
      answerType: "pair",
      answerLabels: ["Rank r", "Nullity n − r"],
      expected: [Frac.of(sub.rank), Frac.of(sub.nullity)],
      hint: `Eliminate A to echelon form U and count non-zero pivot rows r. Then nullity = ${sub.n} − r`,
      explanation: `Pivot columns are ${sub.pivotCols.map(c => c + 1).join(", ")} → rank r = ${sub.rank}, nullity = ${sub.n} − ${sub.rank} = ${sub.nullity}`,
      solverPayload: { mode: "rref", rrefA: A, rrefAug: false },
    };
  }

  const TOPIC_GENERATORS = Object.fromEntries(
    EXAM_TOPICS.map(t => [t.id, t.subtypes.map(s => s.id)])
  );

  function generateExam({ topics = null, subtypes = null, count = 8, difficulty = "normal" } = {}) {
    const parsedCount = Number(count);
    const safeCount = Number.isFinite(parsedCount)
      ? Math.max(1, Math.min(30, Math.trunc(parsedCount)))
      : 8;
    const activeTopics = (topics && topics.length) ? topics.filter(t => TOPIC_GENERATORS[t]) : Object.keys(TOPIC_GENERATORS);
    const pool = activeTopics.length ? activeTopics : Object.keys(TOPIC_GENERATORS);

    // Resolve per-topic active sub-type pools (sanitized against TOPIC_GENERATORS)
    const topicPools = {};
    for (const t of pool) {
      const allowed = TOPIC_GENERATORS[t];
      const requested = subtypes && Array.isArray(subtypes[t])
        ? subtypes[t].filter(id => allowed.includes(id))
        : allowed;
      const chosen = requested.length ? requested : allowed;
      topicPools[t] = [...chosen].sort(() => Math.random() - 0.5);
    }

    const shuffledTopics = [...pool].sort(() => Math.random() - 0.5);
    const genOffsets = {};
    for (const t of shuffledTopics) genOffsets[t] = 0;

    const questions = [];
    for (let idx = 0; idx < safeCount; idx++) {
      const topic = shuffledTopics[idx % shuffledTopics.length];
      const gens = topicPools[topic];
      const genId = gens[genOffsets[topic] % gens.length];
      genOffsets[topic]++;
      const q = makeQuestion(genId, difficulty);
      q.index = idx;
      q.id = `q_${idx}_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
      questions.push(q);
    }
    return questions;
  }

  function gradeExamAnswer(q, rawInput) {
    if (q.answerType === "choice") {
      const str = Array.isArray(rawInput) ? (Array.isArray(rawInput[0]) ? rawInput[0][0] : rawInput[0]) : rawInput;
      const val = String(str || "").trim().toLowerCase();
      const ok = val === String(q.expected || "").toLowerCase();
      return { correct: ok, rightCount: ok ? 1 : 0, totalCount: 1, cellStates: [[ok]], note: "" };
    }
    if (q.answerType === "b_equation") {
      const str = Array.isArray(rawInput) ? (Array.isArray(rawInput[0]) ? rawInput[0][0] : rawInput[0]) : rawInput;
      const parsed = parseLinearBEquation(str);
      if (!parsed.ok) {
        return { correct: false, rightCount: 0, totalCount: 1, cellStates: [[false]], note: parsed.error || "Could not parse equation." };
      }
      const [u1, u2, u3] = parsed.coeffs;
      const [e1, e2, e3] = q.expected;
      // Exact proportionality check: u = k * e for ANY non-zero scalar k
      const ok = u1.mul(e2).eq(u2.mul(e1)) && u1.mul(e3).eq(u3.mul(e1)) && u2.mul(e3).eq(u3.mul(e2));
      let note = "";
      if (!ok) {
        const absMatch = u1.abs().mul(e2.abs()).eq(u2.abs().mul(e1.abs()))
          && u1.abs().mul(e3.abs()).eq(u3.abs().mul(e1.abs()))
          && u2.abs().mul(e3.abs()).eq(u3.abs().mul(e2.abs()));
        note = absMatch
          ? "Close — your magnitudes match, but at least one sign is flipped. Plug Col 1 of A into your equation to catch it!"
          : `Parsed as ${parsed.formatted}, which does not vanish on all columns of A.`;
      }
      return { correct: ok, rightCount: ok ? 1 : 0, totalCount: 1, cellStates: [[ok]], note };
    }
    if (q.answerType === "scalar") {
      const raw = Array.isArray(rawInput) ? (Array.isArray(rawInput[0]) ? rawInput[0][0] : rawInput[0]) : rawInput;
      const parsed = tryParseFrac(raw);
      const ok = parsed !== null && parsed.eq(q.expected);
      return { correct: ok, rightCount: ok ? 1 : 0, totalCount: 1, cellStates: [[ok]], note: "" };
    }
    if (q.answerType === "pair") {
      const arr = Array.isArray(rawInput) ? (Array.isArray(rawInput[0]) ? rawInput[0] : rawInput) : ["", ""];
      const states = [0, 1].map(i => {
        const p = tryParseFrac(arr[i]);
        return p !== null && p.eq(q.expected[i]);
      });
      const right = states.filter(Boolean).length;
      return { correct: right === 2, rightCount: right, totalCount: 2, cellStates: [states], note: "" };
    }
    if (q.answerType === "vector") {
      const arr = Array.isArray(rawInput) ? (Array.isArray(rawInput[0]) ? rawInput[0] : rawInput) : [];
      const n = q.expected.length;
      const parsedVec = [];
      const states = [];
      let right = 0;

      // Algebraic determinant check for Complete a Basis in R^3: ANY v3 with det([v1, v2, v3]) != 0 is 100% CORRECT!
      if (q.genId === "complete_basis" || q.kind === "complete_basis") {
        for (let i = 0; i < n; i++) parsedVec.push(tryParseFrac(arr[i]));
        if (parsedVec.some(v => v === null)) {
          return {
            correct: false,
            rightCount: parsedVec.filter(v => v !== null).length,
            totalCount: n,
            cellStates: [parsedVec.map(v => v !== null)],
            note: "Enter exact integers or fractions for all 3 entries of v₃.",
          };
        }
        const v1 = q.given[0].data;
        const v2 = q.given[1].data;
        const M = vectorsToMatrix([v1, v2, parsedVec]);
        const d = det(M);
        if (!d.isZero()) {
          return {
            correct: true,
            rightCount: n,
            totalCount: n,
            cellStates: [Array(n).fill(true)],
            note: `Verified det([v₁, v₂, v₃]) = ${d.toStr()} ≠ 0 — valid basis for ℝ³!`,
          };
        }
        const isZero = parsedVec.every(v => v.isZero());
        return {
          correct: false,
          rightCount: 0,
          totalCount: n,
          cellStates: [Array(n).fill(false)],
          note: isZero
            ? "The zero vector (0, 0, 0)ᵀ is always dependent — pick a vector outside the plane of v₁ and v₂."
            : "det([v₁, v₂, v₃]) = 0 — your v₃ lies inside the flat plane spanned by v₁ and v₂! Change one entry to pop out of the plane.",
        };
      }

      for (let i = 0; i < n; i++) {
        const p = tryParseFrac(arr[i]);
        parsedVec.push(p);
        const ok = p !== null && p.eq(q.expected[i]);
        if (ok) right++;
        states.push(ok);
      }
      let note = "";
      if (right !== n && q.genId === "null_vec" && parsedVec.every(v => v !== null) && !parsedVec.every(v => v.isZero())) {
        const A = q.given[0].data;
        if (mulVec(A, parsedVec).every(v => v.isZero())) {
          note = "Your vector satisfies Ax = 0 (it is a valid scalar multiple in N(A)), but the prompt requested free variable = 1.";
        }
      }
      return { correct: right === n, rightCount: right, totalCount: n, cellStates: [states], note };
    }
    if (q.answerType === "multi_matrix") {
      const specs = q.expectedMatrices || [];
      const rawMats = Array.isArray(rawInput) ? rawInput : [];
      const parsedMats = [];
      let allParsed = true;
      let totalCells = 0;

      for (let k = 0; k < specs.length; k++) {
        const exp = specs[k].data;
        const m = exp.length, n = exp[0].length;
        const grid = Array.isArray(rawMats[k]) ? rawMats[k] : [];
        const pMat = [];
        for (let i = 0; i < m; i++) {
          const pRow = [];
          for (let j = 0; j < n; j++) {
            totalCells++;
            const p = tryParseFrac(grid[i] && grid[i][j]);
            if (p === null) allParsed = false;
            pRow.push(p);
          }
          pMat.push(pRow);
        }
        parsedMats.push(pMat);
      }

      // Algebraic basis equivalence check for 3 Fundamental Bases: C(A), C(A^T), N(A)
      if ((q.genId === "basis_3spaces" || q.kind === "basis_3spaces") && parsedMats.length === 3) {
        const A = q.given ? q.given[0].data : q.A;
        const sub = analyzeSubspaces(A);
        const r = sub.rank, nul = sub.nullity;
        const AT = transpose(A);

        const isMatParsed = M => M.every(row => row.every(v => v !== null));
        const okCol = isMatParsed(parsedMats[0])
          && analyzeSubspaces(parsedMats[0]).rank === r
          && colsToVectors(parsedMats[0]).every(col => isInColumnSpace(A, col));
        const okRow = isMatParsed(parsedMats[1])
          && analyzeSubspaces(parsedMats[1]).rank === r
          && parsedMats[1].every(row => isInColumnSpace(AT, row));
        const okNull = isMatParsed(parsedMats[2])
          && analyzeSubspaces(parsedMats[2]).rank === nul
          && mul(A, parsedMats[2]).every(row => row.every(v => v.isZero()));

        const blockOk = [okCol, okRow, okNull];
        const cellStates = specs.map((sp, k) => {
          if (blockOk[k]) return sp.data.map(row => row.map(() => true));
          return sp.data.map((row, i) => row.map((v, j) => parsedMats[k][i][j] !== null && parsedMats[k][i][j].eq(v)));
        });
        const rightCount = cellStates.reduce((acc, mSt) => acc + mSt.reduce((a, rSt) => a + rSt.filter(Boolean).length, 0), 0);

        if (okCol && okRow && okNull) {
          return { correct: true, rightCount: totalCells, totalCount: totalCells, cellStates, note: "" };
        }
        const notes = [];
        if (!okCol) {
          if (isMatParsed(parsedMats[0]) && colsToVectors(parsedMats[0]).every(col => isInColumnSpace(sub.R, col))) {
            notes.push("C(A) trap: you entered columns from U/R instead of the ORIGINAL pivot columns of A (row ops change C(A)!)");
          } else {
            notes.push("C(A) basis must be r independent columns from ORIGINAL A.");
          }
        }
        if (!okRow) notes.push("C(Aᵀ) basis must be r independent rows of U, R, or A.");
        if (!okNull) notes.push("N(A) basis must be independent non-zero vectors satisfying A·s = 0.");
        return { correct: false, rightCount, totalCount: totalCells, cellStates, note: notes.join(" ") };
      }

      // Algebraic verification for PA = LU (accepts ANY valid permutation P, unit lower L, upper U with PA = LU!)
      let algebraicNote = "";
      if ((q.genId === "lu_palu" || q.kind === "palu3") && allParsed && parsedMats.length === 3) {
        const A = q.given ? q.given[0].data : q.A;
        const [uP, uL, uU] = parsedMats;
        const okP = isPermutationMatrix(uP);
        const okL = isUnitLowerTriangular(uL);
        const okU = isUpperTriangular(uU);
        const okEq = okP && okL && okU && matEq(mul(uP, A), mul(uL, uU));
        if (okEq) {
          const allTrueStates = specs.map(sp => sp.data.map(r => r.map(() => true)));
          return { correct: true, rightCount: totalCells, totalCount: totalCells, cellStates: allTrueStates, note: "" };
        }
        if (!okP) algebraicNote = "P must be a valid permutation matrix (one 1 per row and column, rest 0).";
        else if (!okL) algebraicNote = "L must be unit lower triangular (1s on diagonal, 0s above diagonal).";
        else if (!okU) algebraicNote = "U must be upper triangular (0s below diagonal).";
        else algebraicNote = "Your P, L, and U do not satisfy PA = LU.";
      }

      // Standard cell-by-cell comparison against expectedMatrices
      const cellStates = [];
      let right = 0;
      const matAllRight = [];
      for (let k = 0; k < specs.length; k++) {
        const exp = specs[k].data;
        const pMat = parsedMats[k];
        const mStates = [];
        let mOk = true;
        for (let i = 0; i < exp.length; i++) {
          const rStates = [];
          for (let j = 0; j < exp[0].length; j++) {
            const p = pMat[i][j];
            const ok = p !== null && p.eq(exp[i][j]);
            if (ok) right++;
            else mOk = false;
            rStates.push(ok);
          }
          mStates.push(rStates);
        }
        cellStates.push(mStates);
        matAllRight.push(mOk);
      }

      if (!algebraicNote && (q.genId === "lu_ldl" || q.kind === "ldl3") && matAllRight[0] && matAllRight[1] && !matAllRight[2]) {
        algebraicNote = "L and D are exact — check your transpose Lᵀ (rows of L become columns of Lᵀ).";
      }

      if (!algebraicNote && (q.genId === "det_cof_mat" || q.kind === "cof3")) {
        if (matAllRight[0] && !matAllRight[1]) {
          algebraicNote = "Your cofactor matrix C is exact — remember ACᵀ = (det A)·I (diagonal entries all equal det(A), off-diagonals are 0).";
        } else if (!matAllRight[0] && allParsed && parsedMats[0]) {
          const expC = specs[0].data;
          const userC = parsedMats[0];
          const isUnsignedMinors = expC.every((row, i) =>
            row.every((v, j) => userC[i][j].eq((i + j) % 2 === 1 ? v.neg() : v))
          );
          if (isUnsignedMinors) {
            algebraicNote = "All 9 minors are right, but you missed the checkerboard minus signs (-1)^(i+j) at positions (1,2), (2,1), (2,3), and (3,2).";
          } else if (matEq(userC, transpose(expC)) && !matEq(expC, transpose(expC))) {
            algebraicNote = "You entered the transposed matrix Cᵀ instead of C — keep Cᵢⱼ in row i, column j.";
          }
        }
      }

      // Smart verification & diagnostics for Complete Solution Ax = b (x_p + s_1 + s_2)
      if ((q.genId === "axb_complete" || q.kind === "axb_complete") && allParsed) {
        const A = q.given ? q.given[0].data : q.A;
        const b = q.given && q.given[1] ? q.given[1].data : q.b;
        // Accept swapped order of (s1, s2) on 2-free-variable problems if x_p is exact!
        if (specs.length === 3 && matAllRight[0] && !matAllRight[1] && !matAllRight[2]) {
          if (matEq(parsedMats[1], specs[2].data) && matEq(parsedMats[2], specs[1].data)) {
            const allTrueStates = specs.map(sp => sp.data.map(r => r.map(() => true)));
            return { correct: true, rightCount: totalCells, totalCount: totalCells, cellStates: allTrueStates, note: "" };
          }
        }
        if (right !== totalCells && A && b) {
          const userXp = colMatToVec(parsedMats[0]);
          const xpHitsB = mulVec(A, userXp).every((v, i) => v.eq(b[i]));
          if (!matAllRight[0] && xpHitsB) {
            algebraicNote = "Your xₚ satisfies Axₚ = b (a valid particular solution!), but set ALL free variables = 0 to match the standard xₚ.";
          } else if (matAllRight[0] && !matAllRight.slice(1).every(Boolean)) {
            const uS1 = colMatToVec(parsedMats[1]);
            const s1HitsZero = !uS1.every(v => v.isZero()) && mulVec(A, uS1).every(v => v.isZero());
            if (s1HitsZero && specs.length === 2) {
              algebraicNote = "Your xₚ is exact and your s satisfies As = 0 (a valid multiple!), but set the free variable = 1.";
            } else {
              algebraicNote = "Your xₚ is exact — check the sign flips in s (quick check: A·s must equal 0).";
            }
          } else if (!matAllRight[0] && matAllRight.slice(1).every(Boolean)) {
            algebraicNote = "Your nullspace vector(s) are exact — re-check xₚ by setting all free variables = 0 in [R | d].";
          }
        }
      }

      // Smart diagnostics for Hard Ax = b Boss (d + x_p + s, or q + s)
      if ((q.genId === "axb_param" || q.kind === "axb_param") && allParsed && right !== totalCells) {
        const A = q.A_num || q.A;
        const b = q.b_num || q.b;
        const paramName = specs[0].label;
        if (matAllRight[0] && !matAllRight.slice(1).every(Boolean)) {
          if (specs.length === 3 && A && b) {
            const userXp = colMatToVec(parsedMats[1]);
            const xpHitsB = mulVec(A, userXp).every((v, i) => v.eq(b[i]));
            if (!matAllRight[1] && xpHitsB) {
              algebraicNote = `${paramName} is exact, and your xₚ satisfies Axₚ = b — set the free variable = 0 to match the standard xₚ.`;
            } else if (matAllRight[1] && !matAllRight[2]) {
              algebraicNote = `${paramName} and xₚ are exact — check the sign flips in s (quick check: A·s must equal 0).`;
            } else {
              algebraicNote = `${paramName} is exact — finish reducing [A | b] → [R | d] carefully for xₚ and s.`;
            }
          } else {
            algebraicNote = `${paramName} is exact — plug ${paramName} in, reduce A to RREF R, and check the sign flips in s (A·s must equal 0).`;
          }
        } else if (!matAllRight[0] && matAllRight.slice(1).every(Boolean)) {
          algebraicNote = `Your vector(s) are exact — double-check the sign when solving the zero row for ${paramName}.`;
        }
      }

      return { correct: right === totalCells, rightCount: right, totalCount: totalCells, cellStates, note: algebraicNote };
    }
    // Single Matrix
    const m = q.expected.length, n = q.expected[0].length;
    const grid = Array.isArray(rawInput) ? rawInput : [];
    const cellStates = [];
    let right = 0;
    for (let i = 0; i < m; i++) {
      const rowStates = [];
      for (let j = 0; j < n; j++) {
        const p = tryParseFrac(grid[i] && grid[i][j]);
        const ok = p !== null && p.eq(q.expected[i][j]);
        if (ok) right++;
        rowStates.push(ok);
      }
      cellStates.push(rowStates);
    }
    return { correct: right === m * n, rightCount: right, totalCount: m * n, cellStates, note: "" };
  }

  const Engine = {
    Frac,
    tryParseFrac,
    parseLinearBEquation,
    formatBExprFrac,
    formatBExprLatex,
    fromRaw,
    clone,
    zeros,
    eye,
    transpose,
    isSymmetric,
    add,
    sub,
    mul,
    mulVec,
    pow,
    matEq,
    minorMatrix,
    det,
    cofactorEntry,
    cofactorMatrix,
    factorizePALU,
    forwardSub,
    backwardSub,
    invertAllMethods,
    determinantStudio,
    cramersRule,
    analyzeSubspaces,
    rrefWithSteps,
    analyzeVectors,
    triangleArea,
    boxVolume,
    generateDrill,
    EXAM_TOPICS,
    generateExam,
    gradeExamAnswer,
    formatSymbolicLinear,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = Engine;
  } else {
    global.MatrixEngine = Engine;
  }
})(typeof window !== "undefined" ? window : globalThis);
