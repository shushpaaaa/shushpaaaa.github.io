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

  // =========================================================================
  // EIGENVALUES & EIGENVECTORS EXACT ENGINE (§6.1 — 2×2 & 3×3)
  // =========================================================================
  function isqrtBig(n) {
    if (n < 0n) return -1n;
    if (n < 2n) return n;
    let x = n;
    let y = (x + 1n) >> 1n;
    while (y < x) {
      x = y;
      y = (x + n / x) >> 1n;
    }
    return x;
  }

  function simplifySqrtBig(n) {
    if (n <= 0n) return { out: 0n, rad: 1n };
    let out = 1n;
    let rem = n;
    let d = 2n;
    while (d * d <= rem && d <= 2000n) {
      while (rem % (d * d) === 0n) {
        out *= d;
        rem /= d * d;
      }
      d += d === 2n ? 1n : 2n;
    }
    const r = isqrtBig(rem);
    if (r * r === rem) {
      out *= r;
      rem = 1n;
    }
    return { out, rad: rem };
  }

  function scaleCleanIntVec(vec) {
    if (!vec || !vec.length) return [];
    let lcmD = 1n;
    for (const v of vec) if (!v.isZero()) lcmD = (lcmD / bgcd(lcmD, v.d)) * v.d;
    const ints = vec.map(v => v.n * (lcmD / v.d));
    let g = 0n;
    for (const x of ints) {
      const ax = x < 0n ? -x : x;
      if (ax !== 0n) g = g === 0n ? ax : bgcd(g, ax);
    }
    if (g === 0n) return vec.map(() => Frac.ZERO);
    let scaled = ints.map(x => x / g);
    const firstNz = scaled.find(x => x !== 0n);
    if (firstNz !== undefined && firstNz < 0n) scaled = scaled.map(x => -x);
    return scaled.map(x => new Frac(x, 1n));
  }

  function formatRadicalExpr(alpha, beta, rad, isImag, sign) {
    const bSigned = sign < 0 ? beta.neg() : beta;
    const imagStr = isImag ? "i" : "";
    const radStr = rad > 1n ? `√${rad.toString()}` : "";
    const unitStr = `${radStr}${imagStr}`;

    if (bSigned.isZero()) return alpha.toStr();
    const absB = bSigned.abs();
    const bNeg = bSigned.isNeg();

    if (!alpha.isZero() && alpha.d === absB.d && alpha.d > 1n) {
      const den = alpha.d;
      const aNum = alpha.n.toString();
      const bCoef = absB.n === 1n && unitStr ? "" : absB.n.toString();
      return `(${aNum} ${bNeg ? "−" : "+"} ${bCoef}${unitStr})/${den}`;
    }

    const coefStr = (absB.eq(Frac.ONE) && unitStr)
      ? ""
      : (absB.d === 1n ? absB.toStr() : (unitStr ? `(${absB.toStr()})` : absB.toStr()));
    const term = `${coefStr}${unitStr}`;
    if (alpha.isZero()) return bNeg ? `−${term}` : term;
    return `${alpha.toStr()} ${bNeg ? "−" : "+"} ${term}`;
  }

  function formatCharPoly2(tr, d) {
    let s = "λ^2";
    if (!tr.isZero()) {
      const negTr = tr.neg();
      const absT = negTr.abs();
      const c = absT.eq(Frac.ONE) ? "" : (absT.d === 1n ? absT.toStr() : `(${absT.toStr()})`);
      s += negTr.isNeg() ? ` − ${c}λ` : ` + ${c}λ`;
    }
    if (!d.isZero()) {
      s += d.isNeg() ? ` − ${d.abs().toStr()}` : ` + ${d.toStr()}`;
    }
    return `${s} = 0`;
  }

  function formatCharPoly3(tr, c2, d) {
    let s = "λ^3";
    if (!tr.isZero()) {
      const k = tr.neg();
      const ak = k.abs();
      const cs = ak.eq(Frac.ONE) ? "" : (ak.d === 1n ? ak.toStr() : `(${ak.toStr()})`);
      s += k.isNeg() ? ` − ${cs}λ^2` : ` + ${cs}λ^2`;
    }
    if (!c2.isZero()) {
      const ac = c2.abs();
      const cs = ac.eq(Frac.ONE) ? "" : (ac.d === 1n ? ac.toStr() : `(${ac.toStr()})`);
      s += c2.isNeg() ? ` − ${cs}λ` : ` + ${cs}λ`;
    }
    if (!d.isZero()) {
      const k = d.neg();
      s += k.isNeg() ? ` − ${k.abs().toStr()}` : ` + ${k.toStr()}`;
    }
    return `${s} = 0`;
  }

  function isMarkovMatrix(A) {
    const m = A.length, n = A[0].length;
    if (m !== n) return false;
    for (let j = 0; j < n; j++) {
      let sum = Frac.ZERO;
      for (let i = 0; i < m; i++) {
        if (A[i][j].isNeg()) return false;
        sum = sum.add(A[i][j]);
      }
      if (!sum.eq(Frac.ONE)) return false;
    }
    return true;
  }

  function isTriangularMatrix(A) {
    const n = A.length;
    let upper = true, lower = true;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        if (i > j && !A[i][j].isZero()) upper = false;
        if (i < j && !A[i][j].isZero()) lower = false;
      }
    }
    return upper || lower;
  }

  function subLambdaI(A, lam) {
    return A.map((row, i) => row.map((v, j) => (i === j ? v.sub(lam) : v)));
  }

  function verifyEigenVecFrac(A, lam, vec) {
    if (!vec || vec.every(v => v.isZero())) return false;
    const Av = mulVec(A, vec);
    return Av.every((v, i) => v.eq(lam.mul(vec[i])));
  }

  function buildEigenTransforms(eigenvalsFrac, shiftC, hasRational, A, irrInfo = null) {
    const c = shiftC || Frac.of(4);
    const cStr = c.toStr();
    const isSingular = det(A).isZero();

    if (hasRational && eigenvalsFrac && eigenvalsFrac.length) {
      const fmtList = arr => arr.map(v => v.toStr()).join(", ");
      const invStr = isSingular
        ? "Singular (λ = 0 ⇒ no A⁻¹)"
        : fmtList(eigenvalsFrac.map(l => Frac.ONE.div(l)));
      return [
        { expr: "A", rule: "λ", vals: fmtList(eigenvalsFrac), sameVecs: true },
        { expr: "A^2", rule: "λ^2", vals: fmtList(eigenvalsFrac.map(l => l.mul(l))), sameVecs: true },
        { expr: "A^3", rule: "λ^3", vals: fmtList(eigenvalsFrac.map(l => l.mul(l).mul(l))), sameVecs: true },
        { expr: "A⁻¹", rule: "1 / λ", vals: invStr, sameVecs: !isSingular },
        { expr: `A + ${cStr}I`, rule: `λ + ${cStr}`, vals: fmtList(eigenvalsFrac.map(l => l.add(c))), sameVecs: true },
        { expr: `A − ${cStr}I`, rule: `λ − ${cStr}`, vals: fmtList(eigenvalsFrac.map(l => l.sub(c))), sameVecs: true },
      ];
    }

    if (irrInfo) {
      const { alpha, beta, rad, isImag } = irrInfo;
      const l1 = formatRadicalExpr(alpha, beta, rad, isImag, 1);
      const l2 = formatRadicalExpr(alpha, beta, rad, isImag, -1);
      const p1 = formatRadicalExpr(alpha.add(c), beta, rad, isImag, 1);
      const p2 = formatRadicalExpr(alpha.add(c), beta, rad, isImag, -1);
      const m1 = formatRadicalExpr(alpha.sub(c), beta, rad, isImag, 1);
      const m2 = formatRadicalExpr(alpha.sub(c), beta, rad, isImag, -1);
      const b2r = beta.mul(beta).mul(new Frac(rad, 1n));
      const sqAlpha = isImag ? alpha.mul(alpha).sub(b2r) : alpha.mul(alpha).add(b2r);
      const sqBeta = alpha.mul(beta).mul(Frac.of(2)).abs();
      const sqSignFlip = alpha.isNeg();
      const s1 = formatRadicalExpr(sqAlpha, sqBeta, rad, isImag, sqSignFlip ? -1 : 1);
      const s2 = formatRadicalExpr(sqAlpha, sqBeta, rad, isImag, sqSignFlip ? 1 : -1);
      const d = det(A);
      let invStr = "Singular (no A⁻¹)";
      if (!d.isZero()) {
        const iAlpha = alpha.div(d);
        const iBeta = beta.div(d).abs();
        const iFlip = d.isNeg();
        invStr = `${formatRadicalExpr(iAlpha, iBeta, rad, isImag, iFlip ? 1 : -1)}, ${formatRadicalExpr(iAlpha, iBeta, rad, isImag, iFlip ? -1 : 1)}`;
      }
      return [
        { expr: "A", rule: "λ", vals: `${l1}, ${l2}`, sameVecs: true },
        { expr: "A^2", rule: "λ^2", vals: `${s1}, ${s2}`, sameVecs: true },
        { expr: "A⁻¹", rule: "1 / λ", vals: invStr, sameVecs: !d.isZero() },
        { expr: `A + ${cStr}I`, rule: `λ + ${cStr}`, vals: `${p1}, ${p2}`, sameVecs: true },
        { expr: `A − ${cStr}I`, rule: `λ − ${cStr}`, vals: `${m1}, ${m2}`, sameVecs: true },
      ];
    }

    return [];
  }

  function analyzeEigen2x2(A, shiftC = Frac.of(4)) {
    const a = A[0][0], b = A[0][1], c = A[1][0], d = A[1][1];
    const tr = a.add(d);
    const detA = a.mul(d).sub(b.mul(c));
    const disc = tr.mul(tr).sub(detA.mul(Frac.of(4)));
    const charPoly = formatCharPoly2(tr, detA);
    const isMarkov = isMarkovMatrix(A);
    const isTri = isTriangularMatrix(A);
    const isSym = isSymmetric(A);
    const isSing = detA.isZero();
    const isScalar = b.isZero() && c.isZero() && a.eq(d);

    const flags = { isMarkov, isTriangular: isTri, isSymmetric: isSym, isSingular: isSing, isScalar };

    if (!disc.isNeg()) {
      const nd = disc.n * disc.d;
      const { out, rad } = simplifySqrtBig(nd);

      if (rad === 1n) {
        const sqrtD = new Frac(out, disc.d);
        let l1 = tr.sub(sqrtD).div(Frac.of(2));
        let l2 = tr.add(sqrtD).div(Frac.of(2));
        if (isMarkov && l2.eq(Frac.ONE) && !l1.eq(Frac.ONE)) [l1, l2] = [l2, l1];

        if (l1.eq(l2)) {
          const M = subLambdaI(A, l1);
          const sub = analyzeSubspaces(M);
          const vecs = sub.specialSolutions.map(scaleCleanIntVec);
          const defective = vecs.length < 2;
          const pairs = vecs.map((vec, idx) => ({
            lam: l1,
            lamStr: l1.toStr(),
            lamFloat: l1.toFloat(),
            shifted: M,
            rref: sub.R,
            vec,
            vecStr: `(${vec.map(v => v.toStr()).join(", ")})ᵀ`,
            floatVec: vec.map(v => v.toFloat()),
            verified: verifyEigenVecFrac(A, l1, vec),
            multiplicity: 2,
            index: idx + 1,
          }));
          let diag = null;
          if (!defective && vecs.length === 2) {
            const S = [[vecs[0][0], vecs[1][0]], [vecs[0][1], vecs[1][1]]];
            const Lam = [[l1, Frac.ZERO], [Frac.ZERO, l1]];
            const Sinv = invertAllMethods(S).inverse;
            diag = { S, Lam, Sinv, verified: Boolean(Sinv && matEq(mul(mul(S, Lam), Sinv), A)) };
          }
          return {
            n: 2, kind: "repeated", kindLabel: defective ? "Repeated (defective)" : "Scalar multiple λI",
            trace: tr, det: detA, disc, charPoly, flags,
            eigenvalues: [l1, l2],
            eigenvaluesStr: `${l1.toStr()}, ${l2.toStr()}`,
            pairs, defective, diagonalizable: !defective, diag,
            transforms: buildEigenTransforms([l1, l2], shiftC, true, A),
          };
        }

        const pairs = [l1, l2].map((lam, idx) => {
          const M = subLambdaI(A, lam);
          const sub = analyzeSubspaces(M);
          const vec = scaleCleanIntVec(sub.specialSolutions[0]);
          return {
            lam,
            lamStr: lam.toStr(),
            lamFloat: lam.toFloat(),
            shifted: M,
            rref: sub.R,
            vec,
            vecStr: `(${vec.map(v => v.toStr()).join(", ")})ᵀ`,
            floatVec: vec.map(v => v.toFloat()),
            verified: verifyEigenVecFrac(A, lam, vec),
            index: idx + 1,
          };
        });
        const S = [[pairs[0].vec[0], pairs[1].vec[0]], [pairs[0].vec[1], pairs[1].vec[1]]];
        const Lam = [[l1, Frac.ZERO], [Frac.ZERO, l2]];
        const Sinv = invertAllMethods(S).inverse;
        const diag = { S, Lam, Sinv, verified: Boolean(Sinv && matEq(mul(mul(S, Lam), Sinv), A)) };
        return {
          n: 2, kind: "real_rational", kindLabel: "Distinct real",
          trace: tr, det: detA, disc, charPoly, flags,
          eigenvalues: [l1, l2],
          eigenvaluesStr: `${l1.toStr()}, ${l2.toStr()}`,
          pairs, defective: false, diagonalizable: true, diag,
          transforms: buildEigenTransforms([l1, l2], shiftC, true, A),
        };
      }

      const alpha = tr.div(Frac.of(2));
      const beta = new Frac(out, 2n * disc.d);
      const radFloat = Math.sqrt(Number(rad));
      const aF = a.toFloat(), bF = b.toFloat(), cF = c.toFloat(), dF = d.toFloat();
      const pairs = [1, -1].map((sgn, idx) => {
        const lamStr = formatRadicalExpr(alpha, beta, rad, false, sgn);
        const lamFloat = alpha.toFloat() + sgn * beta.toFloat() * radFloat;
        let symVec, floatVec;
        if (!b.isZero()) {
          const ySym = formatRadicalExpr(alpha.sub(a), beta, rad, false, sgn);
          symVec = [b.toStr(), ySym];
          floatVec = [bF, lamFloat - aF];
        } else {
          const xSym = formatRadicalExpr(alpha.sub(d), beta, rad, false, sgn);
          symVec = [xSym, c.toStr()];
          floatVec = [lamFloat - dF, cF];
        }
        const err = Math.hypot(
          aF * floatVec[0] + bF * floatVec[1] - lamFloat * floatVec[0],
          cF * floatVec[0] + dF * floatVec[1] - lamFloat * floatVec[1]
        );
        return {
          lam: null,
          lamStr,
          lamFloat,
          shiftedSym: [
            [formatRadicalExpr(a.sub(alpha), beta, rad, false, -sgn), b.toStr()],
            [c.toStr(), formatRadicalExpr(d.sub(alpha), beta, rad, false, -sgn)],
          ],
          symVec,
          vecStr: `(${symVec.join(", ")})ᵀ`,
          floatVec,
          verified: err < 1e-9,
          index: idx + 1,
        };
      });
      return {
        n: 2, kind: "real_irrational", kindLabel: "Real irrational (√)",
        trace: tr, det: detA, disc, charPoly, flags,
        irrInfo: { alpha, beta, rad, isImag: false },
        eigenvalues: null,
        eigenvaluesStr: `${pairs[0].lamStr}, ${pairs[1].lamStr}`,
        pairs, defective: false, diagonalizable: true, diag: null,
        transforms: buildEigenTransforms(null, shiftC, false, A, { alpha, beta, rad, isImag: false }),
      };
    }

    const negDisc = disc.neg();
    const { out, rad } = simplifySqrtBig(negDisc.n * negDisc.d);
    const alpha = tr.div(Frac.of(2));
    const beta = new Frac(out, 2n * negDisc.d);
    const pairs = [1, -1].map((sgn, idx) => {
      const lamStr = formatRadicalExpr(alpha, beta, rad, true, sgn);
      let symVec;
      if (!b.isZero()) {
        symVec = [b.toStr(), formatRadicalExpr(alpha.sub(a), beta, rad, true, sgn)];
      } else {
        symVec = [formatRadicalExpr(alpha.sub(d), beta, rad, true, sgn), c.toStr()];
      }
      return {
        lam: null,
        lamStr,
        lamFloat: null,
        shiftedSym: [
          [formatRadicalExpr(a.sub(alpha), beta, rad, true, -sgn), b.toStr()],
          [c.toStr(), formatRadicalExpr(d.sub(alpha), beta, rad, true, -sgn)],
        ],
        symVec,
        vecStr: `(${symVec.join(", ")})ᵀ`,
        floatVec: null,
        verified: true,
        index: idx + 1,
      };
    });
    return {
      n: 2, kind: "complex", kindLabel: "Complex conjugate",
      trace: tr, det: detA, disc, charPoly, flags,
      irrInfo: { alpha, beta, rad, isImag: true },
      eigenvalues: null,
      eigenvaluesStr: `${pairs[0].lamStr}, ${pairs[1].lamStr}`,
      pairs, defective: false, diagonalizable: true, diag: null,
      transforms: buildEigenTransforms(null, shiftC, false, A, { alpha, beta, rad, isImag: true }),
    };
  }

  function findDivisorsBig(n) {
    const absN = n < 0n ? -n : n;
    if (absN === 0n) return [1n];
    if (absN > 50000n) return [1n, 2n, 3n, 4n, 5n, 6n];
    const small = [], large = [];
    for (let d = 1n; d * d <= absN; d++) {
      if (absN % d === 0n) {
        small.push(d);
        if (d * d !== absN) large.push(absN / d);
      }
    }
    return [...small, ...large.reverse()];
  }

  function analyzeEigen3x3(A, shiftC = Frac.of(4)) {
    const tr = A[0][0].add(A[1][1]).add(A[2][2]);
    const detA = det(A);
    const m00 = A[1][1].mul(A[2][2]).sub(A[1][2].mul(A[2][1]));
    const m11 = A[0][0].mul(A[2][2]).sub(A[0][2].mul(A[2][0]));
    const m22 = A[0][0].mul(A[1][1]).sub(A[0][1].mul(A[1][0]));
    const c2 = m00.add(m11).add(m22);
    const charPoly = formatCharPoly3(tr, c2, detA);
    const flags = {
      isMarkov: isMarkovMatrix(A),
      isTriangular: isTriangularMatrix(A),
      isSymmetric: isSymmetric(A),
      isSingular: detA.isZero(),
      isScalar: false,
    };

    const evalCubic = (x) => x.mul(x).mul(x).sub(tr.mul(x).mul(x)).add(c2.mul(x)).sub(detA);

    let root1 = null;
    if (detA.isZero()) root1 = Frac.ZERO;
    else if (flags.isMarkov && evalCubic(Frac.ONE).isZero()) root1 = Frac.ONE;
    else if (flags.isTriangular) root1 = A[0][0];
    else {
      const coeffs = [Frac.ONE, tr.neg(), c2, detA.neg()];
      let lcmD = 1n;
      for (const cf of coeffs) if (!cf.isZero()) lcmD = (lcmD / bgcd(lcmD, cf.d)) * cf.d;
      const p3 = coeffs[0].n * (lcmD / coeffs[0].d);
      const p0 = coeffs[3].n * (lcmD / coeffs[3].d);
      const pDivs = findDivisorsBig(p0).slice(0, 24);
      const qDivs = findDivisorsBig(p3).slice(0, 12);
      outer: for (const pv of pDivs) {
        for (const qv of qDivs) {
          for (const sgn of [1n, -1n]) {
            const cand = new Frac(sgn * pv, qv);
            if (evalCubic(cand).isZero()) {
              root1 = cand;
              break outer;
            }
          }
        }
      }
    }

    if (root1 !== null) {
      const qb = tr.neg().add(root1);
      const qc = c2.add(qb.mul(root1));
      const disc = qb.mul(qb).sub(qc.mul(Frac.of(4)));
      const qTr = qb.neg();

      const buildRationalPairs = (allLams) => {
        const unique = [];
        for (const lam of allLams) {
          const found = unique.find(u => u.lam.eq(lam));
          if (found) found.mult++;
          else unique.push({ lam, mult: 1 });
        }
        const pairs = [];
        for (const u of unique) {
          const M = subLambdaI(A, u.lam);
          const sub = analyzeSubspaces(M);
          const basis = sub.specialSolutions.map(scaleCleanIntVec);
          for (const vec of basis) {
            pairs.push({
              lam: u.lam,
              lamStr: u.lam.toStr(),
              lamFloat: u.lam.toFloat(),
              shifted: M,
              rref: sub.R,
              vec,
              vecStr: `(${vec.map(v => v.toStr()).join(", ")})ᵀ`,
              floatVec: vec.map(v => v.toFloat()),
              verified: verifyEigenVecFrac(A, u.lam, vec),
              multiplicity: u.mult,
              index: pairs.length + 1,
            });
          }
        }
        const defective = pairs.length < 3;
        let diag = null;
        if (!defective && pairs.length === 3) {
          const S = [0, 1, 2].map(r => [pairs[0].vec[r], pairs[1].vec[r], pairs[2].vec[r]]);
          const Lam = [
            [pairs[0].lam, Frac.ZERO, Frac.ZERO],
            [Frac.ZERO, pairs[1].lam, Frac.ZERO],
            [Frac.ZERO, Frac.ZERO, pairs[2].lam],
          ];
          const Sinv = invertAllMethods(S).inverse;
          diag = { S, Lam, Sinv, verified: Boolean(Sinv && matEq(mul(mul(S, Lam), Sinv), A)) };
        }
        return { pairs, defective, diag };
      };

      if (!disc.isNeg()) {
        const { out, rad } = simplifySqrtBig(disc.n * disc.d);
        if (rad === 1n) {
          const sqrtD = new Frac(out, disc.d);
          const r2 = qTr.sub(sqrtD).div(Frac.of(2));
          const r3 = qTr.add(sqrtD).div(Frac.of(2));
          const allLams = [root1, r2, r3].sort((x, y) => (x.sub(y).isNeg() ? -1 : (x.eq(y) ? 0 : 1)));
          const { pairs, defective, diag } = buildRationalPairs(allLams);
          const hasRep = allLams[0].eq(allLams[1]) || allLams[1].eq(allLams[2]);
          return {
            n: 3,
            kind: hasRep ? "repeated" : "real_rational",
            kindLabel: defective ? "Repeated (defective)" : (hasRep ? "Repeated (diagonalizable)" : "Distinct real"),
            trace: tr, det: detA, disc, charPoly, flags,
            eigenvalues: allLams,
            eigenvaluesStr: allLams.map(v => v.toStr()).join(", "),
            pairs, defective, diagonalizable: !defective, diag,
            transforms: buildEigenTransforms(allLams, shiftC, true, A),
          };
        }
        const alpha = qTr.div(Frac.of(2));
        const beta = new Frac(out, 2n * disc.d);
        const l2Str = formatRadicalExpr(alpha, beta, rad, false, 1);
        const l3Str = formatRadicalExpr(alpha, beta, rad, false, -1);
        const M1 = subLambdaI(A, root1);
        const sub1 = analyzeSubspaces(M1);
        const v1 = scaleCleanIntVec(sub1.specialSolutions[0]);
        return {
          n: 3, kind: "real_irrational", kindLabel: "1 rational + 2 irrational",
          trace: tr, det: detA, disc, charPoly, flags,
          eigenvalues: null,
          eigenvaluesStr: `${root1.toStr()}, ${l2Str}, ${l3Str}`,
          pairs: [{
            lam: root1, lamStr: root1.toStr(), lamFloat: root1.toFloat(),
            shifted: M1, rref: sub1.R, vec: v1,
            vecStr: `(${v1.map(v => v.toStr()).join(", ")})ᵀ`,
            floatVec: v1.map(v => v.toFloat()),
            verified: verifyEigenVecFrac(A, root1, v1),
            index: 1,
          }],
          defective: false, diagonalizable: true, diag: null,
          transforms: [],
        };
      } else {
        const negDisc = disc.neg();
        const { out, rad } = simplifySqrtBig(negDisc.n * negDisc.d);
        const alpha = qTr.div(Frac.of(2));
        const beta = new Frac(out, 2n * negDisc.d);
        const l2Str = formatRadicalExpr(alpha, beta, rad, true, 1);
        const l3Str = formatRadicalExpr(alpha, beta, rad, true, -1);
        const M1 = subLambdaI(A, root1);
        const sub1 = analyzeSubspaces(M1);
        const v1 = scaleCleanIntVec(sub1.specialSolutions[0]);
        return {
          n: 3, kind: "complex", kindLabel: "1 real + complex pair",
          trace: tr, det: detA, disc, charPoly, flags,
          eigenvalues: null,
          eigenvaluesStr: `${root1.toStr()}, ${l2Str}, ${l3Str}`,
          pairs: [{
            lam: root1, lamStr: root1.toStr(), lamFloat: root1.toFloat(),
            shifted: M1, rref: sub1.R, vec: v1,
            vecStr: `(${v1.map(v => v.toStr()).join(", ")})ᵀ`,
            floatVec: v1.map(v => v.toFloat()),
            verified: verifyEigenVecFrac(A, root1, v1),
            index: 1,
          }],
          defective: false, diagonalizable: true, diag: null,
          transforms: [],
        };
      }
    }

    const bF = -tr.toFloat(), cF = c2.toFloat(), dF = -detA.toFloat();
    let roots = [[1, 0], [-0.4, 0.9], [-0.5, -0.8]];
    const cAdd = (x, y) => [x[0] + y[0], x[1] + y[1]];
    const cSub = (x, y) => [x[0] - y[0], x[1] - y[1]];
    const cMul = (x, y) => [x[0] * y[0] - x[1] * y[1], x[0] * y[1] + x[1] * y[0]];
    const cDiv = (x, y) => {
      const dn = y[0] * y[0] + y[1] * y[1] || 1e-18;
      return [(x[0] * y[0] + x[1] * y[1]) / dn, (x[1] * y[0] - x[0] * y[1]) / dn];
    };
    const evalP = (z) => {
      const z2 = cMul(z, z);
      const z3 = cMul(z2, z);
      return cAdd(cAdd(z3, [bF * z2[0], bF * z2[1]]), cAdd([cF * z[0], cF * z[1]], [dF, 0]));
    };
    for (let it = 0; it < 80; it++) {
      for (let i = 0; i < 3; i++) {
        let denom = [1, 0];
        for (let j = 0; j < 3; j++) if (i !== j) denom = cMul(denom, cSub(roots[i], roots[j]));
        roots[i] = cSub(roots[i], cDiv(evalP(roots[i]), denom));
      }
    }
    const fmtApprox = ([re, im]) => Math.abs(im) < 1e-5
      ? re.toFixed(3)
      : `${re.toFixed(3)} ${im >= 0 ? "+" : "−"} ${Math.abs(im).toFixed(3)}i`;
    return {
      n: 3, kind: "approx_cubic", kindLabel: "Irreducible cubic (approx)",
      trace: tr, det: detA, disc: null, charPoly, flags,
      eigenvalues: null,
      eigenvaluesStr: roots.map(fmtApprox).join(", "),
      pairs: [], defective: false, diagonalizable: true, diag: null,
      transforms: [],
    };
  }

  function analyzeEigen(A, shiftC = Frac.of(4)) {
    if (A.length === 2 && A[0].length === 2) return analyzeEigen2x2(A, shiftC);
    if (A.length === 3 && A[0].length === 3) return analyzeEigen3x3(A, shiftC);
    return analyzeEigen2x2(A.slice(0, 2).map(r => r.slice(0, 2)), shiftC);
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

  function shuffle(arr) {
    const out = arr.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  const VALID_DIFFS = ["easy", "normal", "hard", "extreme"];
  function normalizeDiff(difficulty) {
    return VALID_DIFFS.includes(difficulty) ? difficulty : "normal";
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
    const diff = normalizeDiff(difficulty);

    for (let attempt = 0; attempt < 80; attempt++) {
      let A;
      if (n === 2) {
        const L = [[Frac.ONE, Frac.ZERO], [Frac.of(randNonZero(diff === "easy" ? -2 : (diff === "extreme" ? -4 : -3), diff === "easy" ? 2 : (diff === "extreme" ? 4 : 3))), Frac.ONE]];
        const u12 = Frac.of(randNonZero(diff === "easy" ? -2 : (diff === "extreme" ? -4 : -3), diff === "easy" ? 2 : (diff === "extreme" ? 4 : 3)));
        let d1 = 1, d2 = 1;
        if (diff === "easy") {
          d2 = pick([-1, 1]);
        } else if (diff === "normal") {
          d1 = pick([1, 2]);
          d2 = pick([-1, 1]);
        } else if (diff === "hard") {
          d1 = pick([1, 2, 3]);
          d2 = d1 === 1 ? pick([-5, -4, -3, 3, 4, 5]) : pick([-2, 2, -3, 3]);
        } else {
          d1 = pick([1, 2, 3]);
          d2 = d1 === 1 ? pick([-11, -9, -7, 7, 9, 11]) : pick([-5, -4, -3, 3, 4, 5]);
        }
        const U = [[Frac.of(d1), u12], [Frac.ZERO, Frac.of(d2)]];
        A = mul(L, U);
        if (Math.random() < 0.35) A = [A[1], A[0]]; // occasional row swap for variety
      } else if (n === 4) {
        // Clean 4x4 invertible matrix (det = ±1 or ±2) for Extreme inv3 / inv_cof / inv_eq
        const L = eye(4), U = eye(4);
        for (let i = 1; i < 4; i++) {
          for (let j = 0; j < i; j++) {
            L[i][j] = Math.random() < 0.55 ? Frac.of(randNonZero(-1, 1)) : Frac.ZERO;
          }
        }
        const diag4 = [1, pick([-1, 1]), pick([-1, 1]), diff === "extreme" ? pick([-2, -1, 1, 2]) : pick([-1, 1])];
        for (let i = 0; i < 4; i++) {
          U[i][i] = Frac.of(diag4[i]);
          for (let j = i + 1; j < 4; j++) {
            U[i][j] = Math.random() < 0.55 ? Frac.of(randNonZero(-1, 1)) : Frac.ZERO;
          }
        }
        A = mul(L, U);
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
        } else if (diff === "hard") {
          const k = pick([-3, -2, 2, 3]);
          const pos = pick([0, 1, 2]);
          dDiag[pos] = k;
        } else {
          dDiag = [pick([1, 2]), pick([-2, 2, 3]), pick([-2, 2, -3])];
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
      } else if (diff === "hard") {
        if (absDet < 2 || absDet > 5 || !hasFractionalEntry(invRes.inverse)) continue;
        if (aStats.maxP > 12 || invStats.maxP > 24 || invStats.maxQ > 5) continue;
      } else {
        if (n === 4) {
          if (absDet < 1 || absDet > 2 || aStats.maxP > 5 || invStats.maxP > 12) continue;
        } else {
          if (absDet < 4 || absDet > 12 || !hasFractionalEntry(invRes.inverse)) continue;
          if (aStats.maxP > 16 || invStats.maxP > 48 || invStats.maxQ > 12) continue;
        }
      }
      return { A, inverse: invRes.inverse, det: d };
    }

    // Deterministic verified fallback (mathematically guaranteed invertible)
    const fallbackRaw = n === 2
      ? (diff === "extreme" ? [[3, 2], [2, 4]] : diff === "hard" ? [[2, 1], [1, 2]] : diff === "normal" ? [[2, 1], [0, 1]] : [[1, 2], [1, 3]])
      : (n === 4
        ? [[1, 0, 1, 0], [1, 1, 0, 1], [0, 1, 1, 0], [0, 0, 1, 1]]
        : (diff === "hard" || diff === "extreme" ? [[2, 1, 0], [1, 2, 1], [0, 1, 2]] : [[1, 2, 1], [2, 5, 2], [1, 3, 2]]));
    const A = fromRaw(fallbackRaw);
    const invRes = invertAllMethods(A);
    return { A, inverse: invRes.inverse, det: invRes.det };
  }

  function buildVerifiedLU3(difficulty = "normal") {
    const diff = normalizeDiff(difficulty);
    for (let attempt = 0; attempt < 60; attempt++) {
      const lim = diff === "easy" ? 1 : 2;
      const L = [
        [Frac.ONE, Frac.ZERO, Frac.ZERO],
        [Frac.of(randNonZero(-lim, lim)), Frac.ONE, Frac.ZERO],
        [Frac.of(randInt(-lim, lim)), Frac.of(randNonZero(-lim, lim)), Frac.ONE],
      ];
      let U;
      if (diff === "hard" || diff === "extreme") {
        // Hard: 1 clean fractional multiplier; Extreme: 2 fractional multipliers + fractional pivots while keeping A all-integer!
        const p1 = pick([2, 3]);
        const p2 = pick([2, -2, 3]);
        const p3 = randNonZero(-4, 4);
        const l21 = new Frac(BigInt(pick([-1, 1])), BigInt(p1));
        const l31 = diff === "extreme" ? new Frac(BigInt(pick([-1, 1])), BigInt(p1)) : Frac.of(randInt(-1, 1));
        const l32 = diff === "extreme" ? new Frac(BigInt(pick([-1, 1])), BigInt(Math.abs(p2))) : Frac.of(randNonZero(-1, 1));
        const Lh = [
          [Frac.ONE, Frac.ZERO, Frac.ZERO],
          [l21, Frac.ONE, Frac.ZERO],
          [l31, l32, Frac.ONE],
        ];
        const Uh = [
          [Frac.of(p1), Frac.of(randNonZero(-2, 2) * p1), Frac.of(randInt(-2, 2) * p1)],
          [Frac.ZERO, Frac.of(p2), Frac.of(randNonZero(-2, 2) * (diff === "extreme" ? Math.abs(p2) : 1))],
          [Frac.ZERO, Frac.ZERO, Frac.of(p3)],
        ];
        const Ah = mul(Lh, Uh);
        if (hasFractionalEntry(Ah)) continue;
        const f = factorizePALU(Ah);
        if (f.swaps === 0 && !f.singular && matEq(mul(f.L, f.U), Ah) && maxAbsNumDen(Ah).maxP <= (diff === "extreme" ? 18 : 12)) {
          if (diff === "extreme" && !hasFractionalEntry(f.L)) continue;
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
    const diff = normalizeDiff(difficulty);
    // Always 1 free variable (nullity = 1) so special solution s is a single vector,
    // with varied shapes across difficulties:
    const shapes = diff === "easy"
      ? [[2, 3, 2], [3, 3, 2]]
      : diff === "normal"
        ? [[3, 3, 2], [3, 4, 3], [4, 3, 2], [2, 3, 2]]
        : diff === "hard"
          ? [[3, 4, 3], [4, 4, 3], [4, 3, 2], [3, 3, 2]]
          : [[4, 5, 4], [5, 4, 3], [4, 4, 3]];

    const [m, n, targetRank] = pick(shapes);
    const wantFracs = diff === "extreme" ? true : (diff === "hard" && Math.random() < 0.55);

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
    const diff = normalizeDiff(difficulty);
    const shapes = diff === "easy"
      ? [[2, 3, 2], [2, 4, 2], [3, 3, 2]]
      : diff === "normal"
        ? [[3, 3, 2], [3, 4, 2], [3, 4, 3], [2, 4, 2], [4, 3, 2]]
        : diff === "hard"
          ? [[3, 4, 2], [3, 5, 2], [3, 5, 3], [4, 4, 2], [4, 4, 3], [4, 5, 3]]
          : [[4, 5, 3], [5, 4, 3], [4, 5, 2], [4, 4, 3]];

    const [m, n, targetRank] = pick(shapes);
    const wantFracs = diff === "extreme" ? true : (diff === "hard" && Math.random() < 0.45);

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
    const diff = normalizeDiff(difficulty);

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

    // Extreme mode: 100% dense 4x4 (at most 1 zero in any row/col -> forces full elimination or 3-cofactor Combo Move!)
    if (diff === "extreme") {
      for (let attempt = 0; attempt < 120; attempt++) {
        const A = Array.from({ length: 4 }, () => Array.from({ length: 4 }, () => Frac.of(randNonZero(-3, 3))));
        const zCount = pick([0, 1, 2]);
        for (let z = 0; z < zCount; z++) A[randInt(0, 3)][randInt(0, 3)] = Frac.ZERO;
        if (maxLineZeros(A) > 1) continue;
        const d = det(A);
        const absD = Number(d.abs().n);
        if (absD >= 12 && absD <= 220) return { A, det: d };
      }
      const A = fromRaw([[2, -1, 1, 3], [1, 2, -2, 1], [3, 1, 2, -1], [-1, 3, 1, 2]]);
      return { A, det: det(A) };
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
    const diff = normalizeDiff(difficulty);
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
    if (kind === "eig_vals" || kind === "eig_vec" || kind === "eig_full" || kind === "eig_markov" || kind === "eig_transform" || kind === "eig_irrational" || kind === "eig_traps" || kind === "eig_trace_det" || kind === "vec_ortho" || kind === "mat_poly" || kind === "inv_eq") {
      const q = makeQuestion(kind, diff);
      return {
        kind, difficulty: diff,
        answerType: q.answerType,
        prompt: q.prompt,
        ruleBadge: q.ruleBadge || q.title,
        A: q.solverPayload && q.solverPayload.A ? q.solverPayload.A : (q.given && q.given[0] && q.given[0].type === "matrix" ? q.given[0].data : null),
        given: q.given || [],
        choices: q.choices ? q.choices.map(c => (typeof c === "string" ? { id: c, label: c } : c)) : null,
        expectedChoice: q.answerType === "choice" ? q.expected : undefined,
        expectedScalar: q.answerType === "scalar" ? q.expected : null,
        expectedPair: q.answerType === "pair" ? q.expected : null,
        expectedVec: q.answerType === "vector" ? q.expected : null,
        expected: q.answerType === "matrix" ? q.expected : null,
        expectedMatrices: q.expectedMatrices || null,
        answerLabel: q.answerLabel || null,
        answerLabels: q.answerLabels || null,
        unorderedPair: Boolean(q.unorderedPair),
        unorderedSet: Boolean(q.unorderedSet),
        targetLambda: q.targetLambda || null,
        eigenVals: q.eigenVals || null,
        orthoTargets: q.orthoTargets || null,
        hint: q.hint,
        explanation: q.explanation,
        _examQ: q,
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
        { id: "vec_ortho", label: "Unit vector, angle & orthogonality (w ⊥ u, v)" },
        { id: "vec_geo", label: "2D triangle area & 3D box volume" },
      ],
    },
    {
      id: "algebra", name: "Matrix algebra", section: "§1.3, §2.4, §2.7",
      subtypes: [
        { id: "mat_mul", label: "Matrix products AB & triple CAB" },
        { id: "mat_entry", label: "Single product entry (AB)ᵢⱼ" },
        { id: "mat_sym", label: "Symmetric AᵀA and powers A²" },
        { id: "mat_poly", label: "Matrix polynomials f(A) & powers Aⁿ" },
      ],
    },
    {
      id: "elimination", name: "Elimination & LU", section: "§2.2, §2.6–2.7",
      subtypes: [
        { id: "lu_u", label: "Find upper triangular U (A = LU)" },
        { id: "lu_l", label: "Find lower triangular L (A = LU)" },
        { id: "lu_palu", label: "Full PA = LU (with row swap)" },
        { id: "lu_ldl", label: "Full symmetric S = LDLᵀ" },
        { id: "tri_solve", label: "Triangular & 2-step LU solve (Lc = b, Ux = c)" },
      ],
    },
    {
      id: "inverse", name: "Inverses", section: "§2.5, §3.3",
      subtypes: [
        { id: "inv2", label: "2×2 exact inverse A⁻¹" },
        { id: "inv3", label: "3×3 exact inverse A⁻¹" },
        { id: "inv_cof", label: "Single entry (A⁻¹)ᵢⱼ via cofactor" },
        { id: "inv_eq", label: "Matrix equations (AX = A + kX) & poly inverses" },
      ],
    },
    {
      id: "determinant", name: "Determinants & Cramer", section: "§3.1–3.3",
      subtypes: [
        { id: "det_val", label: "Compute 3×3 / 4×4 det(A)" },
        { id: "det_id", label: "Determinant identities (det 2A, A⁻¹, det C)" },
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
    {
      id: "eigen", name: "Eigenvalues & eigenvectors", section: "§6.1",
      subtypes: [
        { id: "eig_vals", label: "Eigenvalues λ (int, dec, frac)" },
        { id: "eig_vec", label: "Find eigenvector x for given λ" },
        { id: "eig_full", label: "Full eigenpairs (λ₁, x₁, λ₂, x₂)" },
        { id: "eig_markov", label: "Markov & decimal matrices (Slides 4–6)" },
        { id: "eig_transform", label: "A², A⁻¹, A ± cI transforms (Slide 13)" },
        { id: "eig_irrational", label: "Irrational √ & complex i eigenvalues" },
        { id: "eig_traps", label: "Shears, AB vs BA & conceptual traps" },
        { id: "eig_trace_det", label: "Trace, det & unknown parameter k" },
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
    const diff = normalizeDiff(difficulty);
    for (let attempt = 0; attempt < 80; attempt++) {
      if ((diff === "hard" || diff === "extreme") && Math.random() < (diff === "extreme" ? 0.75 : 0.55)) {
        // Column-2 zero pivot trap (requires row swap AFTER Column 1, so L multipliers swap too!)
        const p1 = diff === "extreme" ? pick([2, 3]) : pick([1, 2]);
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
      if ((diff === "hard" || diff === "extreme") && Math.random() < (diff === "extreme" ? 0.9 : 0.5)) {
        // Scale Row 1 of B (now Row 2 of A) by 2 to introduce clean halves in L
        A = [B[1], [B[0][0].mul(2), B[0][1].mul(2), B[0][2].mul(2)], B[2]];
      }
      const f = factorizePALU(A);
      if (f.singular || f.swaps < 1) continue;
      if (!matEq(mul(f.P, A), mul(f.L, f.U))) continue;
      if (diff !== "hard" && diff !== "extreme" && (hasFractionalEntry(f.L) || hasFractionalEntry(f.U))) continue;
      if (diff === "extreme" && !hasFractionalEntry(f.L) && !hasFractionalEntry(f.U)) continue;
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
    const diff = normalizeDiff(difficulty);
    for (let attempt = 0; attempt < 60; attempt++) {
      if (diff === "hard" || diff === "extreme") {
        // Hard: tridiagonal fractional S = LDL^T; Extreme: dense (non-tridiagonal!) fractional S = LDL^T
        const a = pick([2, 3]);
        const b = diff === "extreme" ? randNonZero(-2, 2) : pick([-1, 1]);
        const c = pick([2, 3, 4]);
        const d = diff === "extreme" ? randNonZero(-2, 2) : pick([-1, 1]);
        const e = pick([2, 3, 4]);
        const fCorner = diff === "extreme" ? pick([-2, -1, 1, 2]) : 0;
        const S = fromRaw([[a, b, fCorner], [b, c, d], [fCorner, d, e]]);
        const f = factorizePALU(S);
        if (f.swaps === 0 && !f.singular && f.ldl && f.pivots.some(p => p.d > 1n)) {
          if (diff === "extreme" && !hasFractionalEntry(f.ldl.L)) continue;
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
    const diff = normalizeDiff(difficulty);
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
      } else if (diff === "hard") {
        raw = Array.from({ length: 3 }, () => Array.from({ length: 3 }, () => randInt(-3, 3)));
      } else {
        raw = Array.from({ length: 3 }, () => Array.from({ length: 3 }, () => randNonZero(-4, 4)));
      }
      const A = fromRaw(raw);
      const d = det(A);
      if (diff !== "hard" && d.isZero()) continue;
      if (diff === "hard" && d.isZero() && Math.random() < 0.7) continue;
      const absD = Number(d.abs().n);
      const maxD = diff === "easy" ? 8 : (diff === "normal" ? 12 : (diff === "hard" ? 18 : 36));
      if (absD > maxD || (diff === "extreme" && absD < 5)) continue;
      const C = cofactorMatrix(A);
      const maxC = diff === "easy" ? 8 : (diff === "normal" ? 12 : (diff === "hard" ? 18 : 36));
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
    const diff = normalizeDiff(difficulty);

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
    } else if (diff === "hard") {
      pool = wantYes ? [...yesNormal.slice(5), ...yesHard] : [...noNormal.slice(4), ...noHard];
    } else {
      pool = wantYes ? yesHard : noHard;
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
    const diff = normalizeDiff(difficulty);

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
        promptClean: `If A is a ${m}×${n} matrix, which space does its column space C(A) live inside?`,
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
        promptClean: "Is the vector b in the column space C(A)?",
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
        promptClean: `Does the column space C(A) fill ALL of ℝ^${sub.m}?`,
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
        : diff === "hard"
          ? [[3, 4, 2], [3, 5, 3], [4, 4, 2], [4, 4, 3], [4, 5, 3]]
          : [[4, 5, 3], [5, 4, 3], [4, 4, 2], [4, 5, 3]];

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
        promptClean: freeCount === 1
          ? "Solve Ax = b completely as x = xₚ + c·s (set the free variable to 0 for xₚ and to 1 for s)."
          : "Solve Ax = b completely as x = xₚ + c₁s₁ + c₂s₂ (set the free variables to (0, 0) for xₚ, and (1, 0), (0, 1) for s₁, s₂).",
        given: [{ type: "matrix", label: "A", data: A }, { type: "vector", label: "b", data: b }],
        expectedMatrices,
        hint: `Row-reduce [A | b] to RREF [R | d]. Pivot columns are ${sub.pivotCols.map(c => c + 1).join(" & ")}; free column${freeCount > 1 ? "s" : ""}: ${sub.freeCols.map(c => c + 1).join(" & ")}. Put 0 in free slots and drop d into pivot slots for xₚ, then solve Rs = 0.`,
        explanation: `Reducing [A | b] → [R | d] gives pivot columns ${sub.pivotCols.map(c => c + 1).join(", ")} and d = (${d.map(v => v.toStr()).join(", ")})ᵀ. Setting free ${freeDesc} = 0 gives xₚ = ${xpStr} (verified Axₚ = b), and Rs = 0 gives ${sDesc} (verified As = 0).`,
      };
    }

    // Guaranteed clean deterministic fallback (verified by hand)
    if (diff === "hard" || diff === "extreme") {
      const A = fromRaw([[1, 2, 1, 2], [2, 4, 3, 7], [3, 6, 4, 9]]);
      const b = [Frac.of(7), Frac.of(16), Frac.of(23)];
      const xp = [Frac.of(5), Frac.ZERO, Frac.of(2), Frac.ZERO];
      const s1 = [Frac.of(-2), Frac.ONE, Frac.ZERO, Frac.ZERO];
      const s2 = [Frac.ONE, Frac.ZERO, Frac.of(-3), Frac.ONE];
      return {
        A, b, xp, specials: [s1, s2], pivotCols: [0, 2], freeCols: [1, 3],
        ruleBadge: "Ax = b · Complete solution (3×4, rank 2)",
        prompt: "Solve Ax = b completely as x = xₚ + c₁s₁ + c₂s₂. Set free (x2 and x4) = (0, 0) for xₚ, (1, 0) for s₁, and (0, 1) for s₂.",
        promptClean: "Solve Ax = b completely as x = xₚ + c₁s₁ + c₂s₂ (set the free variables to (0, 0) for xₚ, and (1, 0), (0, 1) for s₁, s₂).",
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
      promptClean: "Solve Ax = b completely as x = xₚ + c·s (set the free variable to 0 for xₚ and to 1 for s).",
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
    const cols = diff === "easy" ? 2 : (diff === "extreme" ? 4 : 3);
    const coeffPool = diff === "easy" ? [-2, -1, 1, 2] : (diff === "extreme" ? [-4, -3, -2, 2, 3, 4] : [-3, -2, -1, 1, 2, 3]);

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
        if (cols === 4) {
          const u14 = randNonZero(-3, 3);
          const u24 = randNonZero(-2, 2);
          r1.push(u14);
          r2.push(k * u14 + u24);
        }
      }
      const r3 = r1.map((v, j) => alpha * v + beta * r2[j]);
      const A = fromRaw([r1, r2, r3]);

      if (maxAbsNumDen(A).maxP > (diff === "extreme" ? 18 : 10)) continue;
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
        promptClean: "Write the exact condition on b = (b₁, b₂, b₃)ᵀ so that Ax = b is solvable.",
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
      promptClean: "Write the exact condition on b = (b₁, b₂, b₃)ᵀ so that Ax = b is solvable.",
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
    const showMatrix = (diff === "hard" || diff === "extreme") ? "raw" : (diff === "normal" && Math.random() < 0.55 ? "rref" : "text");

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
      // HITSZ Final 2024 Problem III variant: 3x4 rank-2 system with unknown c in b (Normal/Hard)
      if ((diff === "normal" || diff === "hard" || diff === "extreme") && Math.random() < 0.35) {
        for (let attempt = 0; attempt < 60; attempt++) {
          const r1 = [Frac.of(randNonZero(-2, 2)), Frac.of(randInt(-2, 2)), Frac.of(randInt(-2, 2)), Frac.of(randInt(-2, 3))];
          const r2 = [Frac.of(randInt(-2, 2)), Frac.of(randNonZero(-2, 2)), Frac.of(randInt(-2, 2)), Frac.of(randInt(-2, 3))];
          if (analyzeSubspaces([r1, r2]).rank !== 2) continue;
          const k1 = Frac.of(pick([-2, -1, 1, 2]));
          const k2 = Frac.of(pick([-2, -1, 1, 2]));
          const r3 = r1.map((v, j) => v.mul(k1).add(r2[j].mul(k2)));
          const A4 = [r1, r2, r3];
          const b1 = Frac.of(randInt(-3, 5)), b2 = Frac.of(randInt(-3, 5));
          const cVal = b1.mul(k1).add(b2.mul(k2));
          if (maxAbsNumDen(A4).maxP > 8 || cVal.abs().n > 15n) continue;
          const sub4 = analyzeSubspaces(A4);
          if (sub4.rank !== 2) continue;
          const freeNames = sub4.freeCols.map(fc => `x${["₁", "₂", "₃", "₄"][fc]}`).join(" and ");
          return {
            mode: "d",
            answerType: "scalar",
            A_num: A4,
            b_num: [b1, b2, cVal],
            given: [{ type: "matrix", label: "A", data: A4 }, { type: "vector", label: "b", data: [b1, b2, "c"] }],
            answerLabel: "c",
            expected: cVal,
            ruleBadge: "Final 2024 Style · 3×4 Consistency (find c)",
            prompt: "Use row reduction on this 3×4 system Ax = b to find the exact value of c that makes Ax = b consistent.",
            promptClean: "Find the exact value of c that makes this 3×4 system Ax = b consistent.",
            hint: `Eliminate [A | b] → [U | rhs]. Row 3 becomes all zeros on the left because R₃ = (${k1.toStr()})R₁ + (${k2.toStr()})R₂, so set the bottom right-hand side to 0!`,
            explanation: `Row 3 is (${k1.toStr()})R₁ + (${k2.toStr()})R₂, so consistency forces c = (${k1.toStr()})(${b1.toStr()}) + (${k2.toStr()})(${b2.toStr()}) = ${cVal.toStr()}. (Bonus check: the free variables of Ax = 0 are ${freeNames}.)`,
          };
        }
      }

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

        if (diff === "hard" || diff === "extreme") {
          return {
            mode: "d",
            answerType: "multi_matrix",
            A_num: A,
            b_num: b,
            given,
            ruleBadge: "Ax = b · Find d, xₚ & s (3×3)",
            prompt: `Find the exact value of d that makes Ax = b solvable, then plug it in and reduce [A | b] → [R | d] to find xₚ (free x${freeCol + 1} = 0) and s (free x${freeCol + 1} = 1).`,
            promptClean: "Find the exact value of d that makes Ax = b solvable, then find xₚ (set the free variable to 0) and special solution s (set the free variable to 1).",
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
          promptClean: "For what exact value of d is the system Ax = b solvable?",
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
      if (diff === "hard" || diff === "extreme") {
        return {
          mode: "d", answerType: "multi_matrix", A_num: A, b_num: b, given,
          ruleBadge: "Ax = b · Find d, xₚ & s (3×3)",
          prompt: "Find the exact value of d that makes Ax = b solvable, then plug it in and reduce [A | b] → [R | d] to find xₚ (free x3 = 0) and s (free x3 = 1).",
          promptClean: "Find the exact value of d that makes Ax = b solvable, then find xₚ (set the free variable to 0) and special solution s (set the free variable to 1).",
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
        promptClean: "For what exact value of d is the system Ax = b solvable?",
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

      if (diff === "hard" || diff === "extreme") {
        return {
          mode: "q",
          answerType: "multi_matrix",
          A_num: Asing,
          b_num: null,
          given,
          ruleBadge: "Ax = b · Find q & nullspace s (3×3)",
          prompt: `Find the value of q that drops rank(A) from 3 to 2, then plug it in and reduce A to RREF R to find the special solution s (setting free variable x${freeCol + 1} = 1).`,
          promptClean: "Find the value of q that drops rank(A) from 3 to 2, then find the special solution s in N(A) (set the free variable to 1).",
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
        promptClean: "For what exact value of q does rank(A) drop from 3 down to 2?",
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
    if (diff === "hard" || diff === "extreme") {
      return {
        mode: "q", answerType: "multi_matrix", A_num: Asing, b_num: null, given,
        ruleBadge: "Ax = b · Find q & nullspace s (3×3)",
        prompt: "Find the value of q that drops rank(A) from 3 to 2, then plug it in and reduce A to RREF R to find the special solution s (setting free variable x3 = 1).",
        promptClean: "Find the value of q that drops rank(A) from 3 to 2, then find the special solution s in N(A) (set the free variable to 1).",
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
      promptClean: "For what exact value of q does rank(A) drop from 3 down to 2?",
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

    // 5. HITSZ Midterm 2025 Q4: Maximal linearly independent subset of 4 vectors in R^3
    const makeMaximalIndep = () => {
      const pivotPatterns = [
        { piv: [0, 1], dep: [2, 3] },
        { piv: [0, 2], dep: [1, 3] },
        { piv: [0, 1, 2], dep: [3] },
        { piv: [0, 1, 3], dep: [2] },
        { piv: [0, 2, 3], dep: [1] },
      ];
      const pat = pick(pivotPatterns);
      let A = null;
      for (let t = 0; t < 60; t++) {
        const cols = Array(4).fill(null);
        const basisCols = [];
        for (const pi of pat.piv) {
          const v = [Frac.of(randInt(-2, 3)), Frac.of(randInt(-2, 3)), Frac.of(randInt(-2, 3))];
          cols[pi] = v;
          basisCols.push(v);
        }
        if (analyzeSubspaces(vectorsToMatrix(basisCols)).rank !== pat.piv.length) continue;
        // Fill dependent columns as combinations of earlier pivot columns ONLY (so exact pivotCols === pat.piv!)
        let ok = true;
        for (const di of pat.dep) {
          const earlier = pat.piv.filter(p => p < di);
          if (!earlier.length) { ok = false; break; }
          const comb = [Frac.ZERO, Frac.ZERO, Frac.ZERO];
          for (const ei of earlier) {
            const w = Frac.of(pick([-2, -1, 1, 2]));
            for (let r = 0; r < 3; r++) comb[r] = comb[r].add(cols[ei][r].mul(w));
          }
          cols[di] = comb;
        }
        if (!ok) continue;
        const cand = vectorsToMatrix(cols);
        const subC = analyzeSubspaces(cand);
        if (subC.rank === pat.piv.length && subC.pivotCols.length === pat.piv.length && subC.pivotCols.every((c, i) => c === pat.piv[i]) && maxAbsNumDen(cand).maxP <= 9) {
          A = cand;
          break;
        }
      }
      if (!A) {
        A = fromRaw([[1, 2, 3, 1], [2, 5, 7, 2], [0, 1, 1, 0]]);
      }
      const sub = analyzeSubspaces(A);
      const subNames = ["α₁", "α₂", "α₃", "α₄"];
      const fmtSet = idxs => `{${idxs.map(i => subNames[i]).join(", ")}}`;
      const correctLabel = fmtSet(sub.pivotCols);
      const distractors = [];
      const candSets = [
        [0, 1, 2, 3],
        [0, 1],
        [0, 2],
        [1, 2],
        [0, 1, 2],
        [0, 1, 3],
        [0, 2, 3],
        [1, 2, 3],
      ];
      for (const cs of candSets) {
        const lbl = fmtSet(cs);
        if (lbl === correctLabel || distractors.includes(lbl)) continue;
        // Ensure distractor is NOT itself a valid maximal independent subset of the same rank!
        if (cs.length === sub.rank) {
          const testMat = vectorsToMatrix(cs.map(c => A.map(row => row[c])));
          if (analyzeSubspaces(testMat).rank === sub.rank) continue;
        }
        distractors.push(lbl);
        if (distractors.length === 3) break;
      }
      while (distractors.length < 3) distractors.push(`{α₁} (only 1 vector)`);
      const allOpts = shuffle([correctLabel, ...distractors]).map(lbl => ({ id: lbl, label: lbl }));
      return {
        fam: "ib_max_indep",
        ruleBadge: "Midterm 2025 Style · Maximal Independent Subset",
        prompt: "Reduce [α₁ α₂ α₃ α₄] to echelon form U. Which set of ORIGINAL vectors is a valid maximal linearly independent subset (pivot-column basis)?",
        promptClean: "Which subset of {α₁, α₂, α₃, α₄} is a valid maximal linearly independent subset?",
        A,
        given: [0, 1, 2, 3].map(c => ({ type: "vector", label: subNames[c], data: A.map(r => r[c]) })),
        choices: allOpts,
        expected: correctLabel,
        hint: "Glue α₁, α₂, α₃, α₄ as columns of a 3×4 matrix and row-reduce to U. The pivot columns tell you the exact maximal linearly independent subset!",
        explanation: `Row-reducing [α₁ α₂ α₃ α₄] yields rank r = ${sub.rank} with pivot columns ${sub.pivotCols.map(c => c + 1).join(", ")}, so ${correctLabel} is a maximal linearly independent subset (any subset with > ${sub.rank} vectors is dependent, and any with < ${sub.rank} isn't maximal).`,
      };
    };

    const gens = diff === "easy"
      ? [makeIndepTest, makeIndepTest, makeBasisRn, makeBasisRn, makeSpanDim]
      : [makeIndepTest, makeBasisRn, makeInvertibleAV, makeSpanDim, makeMaximalIndep, makeMaximalIndep];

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
      promptClean: "Find a basis for C(A) (as columns), Row Space C(Aᵀ) (as rows), and Nullspace N(A) (as columns).",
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
      promptClean: "Enter ANY vector v₃ in ℝ³ that completes {v₁, v₂, v₃} into a basis for ℝ³.",
      hint,
      explanation,
    };
  }

  // =========================================================================
  // VERIFIED EIGENVALUE & EIGENVECTOR GENERATORS (§6.1 — L 30–31, ALL VARIATIONS)
  // =========================================================================
  function buildCleanEigen2x2(l1, l2, forceSymmetric = false) {
    if (forceSymmetric) {
      const S = fromRaw([[1, -1], [1, 1]]);
      const Lam = [[l1, Frac.ZERO], [Frac.ZERO, l2]];
      const Sinv = invertAllMethods(S).inverse;
      return mul(mul(S, Lam), Sinv);
    }
    for (let attempt = 0; attempt < 50; attempt++) {
      const a = randNonZero(-2, 2);
      const b = randNonZero(-2, 2);
      const c = randNonZero(-2, 2);
      const sgn = pick([1, -1]);
      if ((sgn + b * c) % a !== 0) continue;
      const d = (sgn + b * c) / a;
      if (Math.abs(d) > 3) continue;
      const S = fromRaw([[a, b], [c, d]]);
      const Sinv = invertAllMethods(S).inverse;
      if (!Sinv) continue;
      const Lam = [[l1, Frac.ZERO], [Frac.ZERO, l2]];
      const A = mul(mul(S, Lam), Sinv);
      if (A[0][1].isZero() && A[1][0].isZero()) continue;
      if (maxAbsNumDen(A).maxP <= 12) return A;
    }
    return fromRaw([[4, 1], [2, 3]]);
  }

  function pickMixedFracPair() {
    const halves = [new Frac(-3n, 2n), new Frac(-1n, 2n), new Frac(1n, 2n), new Frac(3n, 2n)];
    const thirds = [new Frac(-2n, 3n), new Frac(-1n, 3n), new Frac(1n, 3n), new Frac(2n, 3n)];
    const quarters = [new Frac(-3n, 4n), new Frac(-1n, 4n), new Frac(1n, 4n), new Frac(3n, 4n), new Frac(5n, 4n)];
    const pair = Math.random() < 0.6 ? [pick(halves), pick(thirds)] : [pick(halves), pick(quarters)];
    return Math.random() < 0.5 ? pair : [pair[1], pair[0]];
  }

  // Harder dense 2x2 eigen-matrix builder with nontrivial coprime eigenvectors
  // Strictly bounded so EVERY problem is genuinely hard yet 100% solvable by hand without a calculator!
  function buildHardEigen2x2(l1, l2, tier = "hard") {
    const isExt = tier === "extreme";
    const isFracLam = l1.d > 1n || l2.d > 1n;
    const maxP = isExt ? (isFracLam ? 19 : 16) : (isFracLam ? 13 : 12);
    const maxQ = isExt ? 6 : 4;
    const maxProd = isExt ? 160 : 96;
    const sPool = isExt
      ? [
          [[2, 1], [3, 2]], [[3, 2], [1, 1]], [[2, 3], [1, 2]], [[3, 1], [2, 1]],
          [[2, -1], [3, -2]], [[3, -2], [1, -1]], [[2, -3], [1, -2]], [[3, -1], [2, -1]],
          [[1, 2], [2, 5]], [[1, 3], [1, 4]], [[2, 1], [1, 1]], [[1, 1], [1, 2]],
          [[1, -1], [1, -2]], [[2, -1], [1, -1]], [[1, 2], [1, 3]], [[1, 1], [2, 3]],
        ]
      : [
          [[2, 1], [1, 1]], [[1, 1], [1, 2]], [[1, 2], [1, 3]], [[2, 1], [3, 2]],
          [[3, 1], [2, 1]], [[2, -1], [1, -1]], [[1, -1], [1, -2]], [[1, -2], [1, -3]],
          [[2, -1], [3, -2]], [[3, -1], [2, -1]], [[1, 1], [2, 3]], [[2, 3], [1, 2]],
        ];

    const shuffled = [...sPool].sort(() => Math.random() - 0.5);
    for (const rawS of shuffled) {
      const S = fromRaw(rawS);
      const Sinv = invertAllMethods(S).inverse;
      if (!Sinv) continue;
      const A = mul(mul(S, [[l1, Frac.ZERO], [Frac.ZERO, l2]]), Sinv);
      // Force strictly dense (no zero entries -> no triangular/diagonal shortcuts)
      if (A[0][0].isZero() || A[0][1].isZero() || A[1][0].isZero() || A[1][1].isZero()) continue;
      const stats = maxAbsNumDen(A);
      if (stats.maxP > maxP || stats.maxQ > maxQ) continue;
      // Ensure hand multiplication |a*d| and |b*c| stays completely human-solvable without a calculator!
      const ad = A[0][0].mul(A[1][1]);
      const bc = A[0][1].mul(A[1][0]);
      const adNum = Math.abs(Number(ad.n)), bcNum = Math.abs(Number(bc.n));
      if (adNum > maxProd || bcNum > maxProd) continue;
      return A;
    }
    // Smart dense fallback: pick smaller-entry between det=1 [[1,1],[1,2]] and symmetric [[1,-1],[1,1]] (when denominator stays <= 6)
    const S12 = fromRaw([[1, 1], [1, 2]]);
    const A12 = mul(mul(S12, [[l1, Frac.ZERO], [Frac.ZERO, l2]]), invertAllMethods(S12).inverse);
    const Ssym = fromRaw([[1, -1], [1, 1]]);
    const Asym = mul(mul(Ssym, [[l1, Frac.ZERO], [Frac.ZERO, l2]]), invertAllMethods(Ssym).inverse);
    const st12 = maxAbsNumDen(A12);
    const stSym = maxAbsNumDen(Asym);
    if (stSym.maxQ <= maxQ && stSym.maxP < st12.maxP) return Asym;
    return A12;
  }

  // Human-solvable Hard & Extreme non-Markov decimal 2x2 matrices:
  // Every entry stays small (|entry| <= 1.8) and scales cleanly by 4 or 10 into small integers!
  function buildHardNonMarkovDecimal2x2(tier = "hard") {
    const isExt = tier === "extreme";
    const scale = isExt ? pick([4, 10]) : 10;
    const scaleF = Frac.of(scale);
    const lamPool = scale === 4
      ? [
          [new Frac(5n, 4n), new Frac(-1n, 4n)],
          [new Frac(3n, 4n), new Frac(-5n, 4n)],
          [new Frac(7n, 4n), new Frac(1n, 4n)],
          [new Frac(5n, 4n), new Frac(-3n, 4n)],
          [new Frac(7n, 4n), new Frac(-1n, 4n)],
          [new Frac(3n, 4n), new Frac(-7n, 4n)],
        ]
      : isExt
        ? [
            [new Frac(13n, 10n), new Frac(-4n, 10n)],
            [new Frac(11n, 10n), new Frac(-6n, 10n)],
            [new Frac(12n, 10n), new Frac(-5n, 10n)],
            [new Frac(9n, 10n), new Frac(-7n, 10n)],
            [new Frac(14n, 10n), new Frac(-3n, 10n)],
            [new Frac(7n, 10n), new Frac(-8n, 10n)],
          ]
        : [
            [new Frac(12n, 10n), new Frac(4n, 10n)],
            [new Frac(11n, 10n), new Frac(5n, 10n)],
            [new Frac(9n, 10n), new Frac(-3n, 10n)],
            [new Frac(8n, 10n), new Frac(-4n, 10n)],
            [new Frac(13n, 10n), new Frac(3n, 10n)],
            [new Frac(7n, 10n), new Frac(-2n, 10n)],
          ];

    const sPool = [
      [[1, 1], [1, 2]], [[2, 1], [1, 1]], [[1, -1], [1, -2]], [[2, -1], [1, -1]],
      [[1, 2], [1, 3]], [[1, 1], [2, 3]], [[3, 1], [2, 1]], [[2, 1], [3, 2]],
    ];
    const maxFloat = isExt ? 2.25 : 1.8;

    for (let attempt = 0; attempt < 80; attempt++) {
      const [l1, l2] = pick(lamPool);
      const S = fromRaw(pick(sPool));
      const Sinv = invertAllMethods(S).inverse;
      const A = mul(mul(S, [[l1, Frac.ZERO], [Frac.ZERO, l2]]), Sinv);
      const c1 = A[0][0].add(A[1][0]);
      const c2 = A[0][1].add(A[1][1]);
      if (c1.eq(Frac.ONE) && c2.eq(Frac.ONE)) continue; // strictly non-Markov!
      if (A[0][0].isZero() || A[0][1].isZero() || A[1][0].isZero() || A[1][1].isZero()) continue;
      // Keep every entry clean & small so scaling by 4 or 10 makes it effortless on paper
      const okBounds = A.every(row => row.every(v => {
        const fv = Math.abs(v.toFloat());
        const scaledInt = v.mul(scaleF).d === 1n;
        return scaledInt && fv <= maxFloat;
      }));
      if (!okBounds) continue;
      // Ensure at least two entries are actual non-integer decimals so it looks like a true decimal matrix
      const decCount = A.flat().filter(v => v.d > 1n).length;
      if (decCount < 2) continue;
      const fmtDec = f => {
        if (f.d === 1n) return f.n.toString();
        return Number(f.toFloat().toFixed(2)).toString();
      };
      const disp = A.map(row => row.map(fmtDec));
      const eig = analyzeEigen2x2(A);
      return { A, disp, eig };
    }
    return buildNonMarkovDecimal2x2();
  }

  function buildCleanEigen3x3(l1, l2, l3) {
    for (let attempt = 0; attempt < 40; attempt++) {
      const S = eye(3);
      S[1][0] = Frac.of(randNonZero(-1, 1));
      S[2][1] = Frac.of(randNonZero(-1, 1));
      S[0][2] = Frac.of(randInt(-1, 1));
      const Sinv = invertAllMethods(S).inverse;
      if (!Sinv) continue;
      const Lam = [
        [l1, Frac.ZERO, Frac.ZERO],
        [Frac.ZERO, l2, Frac.ZERO],
        [Frac.ZERO, Frac.ZERO, l3],
      ];
      const A = mul(mul(S, Lam), Sinv);
      if (maxAbsNumDen(A).maxP <= 10) return A;
    }
    return fromRaw([[2, 1, 0], [0, 3, 1], [0, 0, 5]]);
  }

  function buildMarkov2x2(diff = "normal") {
    const pools = diff === "easy"
      ? [
          ["0.8", "0.3", "0.2", "0.7"],
          ["0.9", "0.2", "0.1", "0.8"],
          ["0.7", "0.4", "0.3", "0.6"],
          ["0.6", "0.2", "0.4", "0.8"],
          ["0.8", "0.4", "0.2", "0.6"],
        ]
      : diff === "normal"
        ? [
            ["0.7", "0.2", "0.3", "0.8"],
            ["0.6", "0.3", "0.4", "0.7"],
            ["0.9", "0.4", "0.1", "0.6"],
            ["0.5", "0.3", "0.5", "0.7"],
            ["0.8", "0.1", "0.2", "0.9"],
          ]
        : diff === "extreme"
          ? [
              ["3/4", "2/5", "1/4", "3/5"],
              ["4/5", "1/3", "1/5", "2/3"],
              ["5/6", "2/5", "1/6", "3/5"],
              ["5/7", "2/5", "2/7", "3/5"],
              ["2/3", "3/5", "1/3", "2/5"],
              ["0.84", "0.28", "0.16", "0.72"],
              ["0.76", "0.36", "0.24", "0.64"],
              ["0.82", "0.27", "0.18", "0.73"],
            ]
          : [
              ["0.75", "0.15", "0.25", "0.85"],
              ["0.65", "0.25", "0.35", "0.75"],
              ["0.85", "0.35", "0.15", "0.65"],
              ["2/3", "1/4", "1/3", "3/4"],
              ["3/5", "1/5", "2/5", "4/5"],
              ["5/6", "1/4", "1/6", "3/4"],
            ];
    const [a, b, c, d] = pick(pools);
    const A = [[Frac.parse(a), Frac.parse(b)], [Frac.parse(c), Frac.parse(d)]];
    const disp = [[a, b], [c, d]];
    const eig = analyzeEigen2x2(A);
    return { A, disp, eig };
  }

  function buildNonMarkovDecimal2x2() {
    const bank = [
      [["0.6", "0.2"], ["0.2", "0.9"]], // λ = 1, 0.5
      [["0.7", "0.2"], ["0.2", "0.4"]], // λ = 0.8, 0.3
      [["0.8", "0.4"], ["0.2", "0.6"]], // λ = 1.0, 0.4
      [["0.9", "0.3"], ["0.1", "0.7"]], // λ = 1.0, 0.6
      [["0.5", "0.2"], ["0.2", "0.8"]], // λ = 0.9, 0.4
      [["1.1", "0.3"], ["0.2", "0.6"]], // λ = 1.2, 0.5
    ];
    const disp = pick(bank);
    const A = disp.map(r => r.map(s => Frac.parse(s)));
    const eig = analyzeEigen2x2(A);
    return { A, disp, eig };
  }

  function buildVerifiedEigVals(diff = "normal") {
    if (diff === "easy") {
      const mode = pick(["int", "int", "tri", "singular"]);
      let A;
      if (mode === "tri") {
        const l1 = Frac.of(randInt(-4, 5));
        const l2 = Frac.of(randInt(-4, 5));
        const off = Frac.of(randNonZero(-4, 4));
        A = Math.random() < 0.5 ? [[l1, off], [Frac.ZERO, l2]] : [[l1, Frac.ZERO], [off, l2]];
      } else if (mode === "singular") {
        const l2 = Frac.of(randNonZero(-5, 5));
        A = buildCleanEigen2x2(Frac.ZERO, l2, false);
      } else {
        const l1 = Frac.of(randInt(-4, 4));
        let l2 = Frac.of(randInt(-4, 5));
        if (l2.eq(l1)) l2 = l1.add(Frac.of(2));
        A = buildCleanEigen2x2(l1, l2, Math.random() < 0.4 && Number(l1.add(l2).n) % 2 === 0);
      }
      const eig = analyzeEigen2x2(A);
      return {
        genId: "eig_vals", topic: "eigen", section: "§6.1", difficulty: diff,
        title: "2×2 Eigenvalues",
        ruleBadge: `Eigenvalues · 2×2 (${mode === "tri" ? "Triangular" : (mode === "singular" ? "Singular" : "Integer")})`,
        prompt: `Find both eigenvalues λ₁ and λ₂ of A (in any order).`,
        given: [{ type: "matrix", label: "A", data: A }],
        answerType: "pair",
        unorderedPair: true,
        answerLabels: ["λ₁", "λ₂"],
        expected: eig.eigenvalues,
        hint: `Solve det(A − λI) = ${eig.charPoly}. Check: λ₁ + λ₂ = trace(A) = ${eig.trace.toStr()} and λ₁·λ₂ = det(A) = ${eig.det.toStr()}.`,
        explanation: `Characteristic equation: ${eig.charPoly} ⇒ eigenvalues are ${eig.eigenvaluesStr}.`,
        solverPayload: { mode: "eigen", A },
      };
    }

    if (diff === "normal") {
      const mode = pick(["int", "markov", "non_markov_dec", "int"]);
      if (mode === "markov" || mode === "non_markov_dec") {
        const { A, disp, eig } = mode === "markov" ? buildMarkov2x2("normal") : buildNonMarkovDecimal2x2();
        return {
          genId: "eig_vals", topic: "eigen", section: "§6.1", difficulty: diff,
          title: mode === "markov" ? "Markov Decimal Eigenvalues" : "Decimal Matrix Eigenvalues",
          ruleBadge: mode === "markov" ? "Eigenvalues · Markov Decimal (Slides 4–6)" : "Eigenvalues · Decimal Matrix",
          prompt: `Find both eigenvalues λ₁ and λ₂ of this decimal matrix A (enter decimals like 0.5 or exact fractions like 1/2, in any order).`,
          given: [{ type: "matrix", label: "A", data: disp }],
          answerType: "pair",
          unorderedPair: true,
          answerLabels: ["λ₁", "λ₂"],
          expected: eig.eigenvalues,
          hint: mode === "markov"
            ? `Columns sum to 1 (Markov matrix) ⇒ λ₁ = 1 automatically! Then use λ₁ + λ₂ = trace(A) = ${eig.trace.toFloat().toFixed(2)}.`
            : `Columns do NOT sum to 1 — compute trace(A) = ${eig.trace.toFloat().toFixed(2)} and det(A) = ${eig.det.toFloat().toFixed(2)}, then solve λ² − (tr)λ + det = 0.`,
          explanation: `trace(A) = ${eig.trace.toStr()}, det(A) = ${eig.det.toStr()} ⇒ ${eig.charPoly} ⇒ λ = ${eig.eigenvaluesStr}.`,
          solverPayload: { mode: "eigen", A },
        };
      }
      const l1 = Frac.of(randInt(-6, 3));
      let l2 = Frac.of(randInt(-2, 7));
      if (l2.eq(l1)) l2 = l1.add(Frac.of(3));
      const A = buildCleanEigen2x2(l1, l2, false);
      const eig = analyzeEigen2x2(A);
      return {
        genId: "eig_vals", topic: "eigen", section: "§6.1", difficulty: diff,
        title: "2×2 Eigenvalues",
        ruleBadge: "Eigenvalues · 2×2 General",
        prompt: `Find both eigenvalues λ₁ and λ₂ of A (in any order).`,
        given: [{ type: "matrix", label: "A", data: A }],
        answerType: "pair",
        unorderedPair: true,
        answerLabels: ["λ₁", "λ₂"],
        expected: eig.eigenvalues,
        hint: `Use λ² − (trace)λ + det(A) = 0 with trace = ${eig.trace.toStr()} and det = ${eig.det.toStr()}.`,
        explanation: `${eig.charPoly} ⇒ λ = ${eig.eigenvaluesStr} (sum = ${eig.trace.toStr()}, product = ${eig.det.toStr()}).`,
        solverPayload: { mode: "eigen", A },
      };
    }

    // HARD & EXTREME eig_vals: 100% brutal 2×2 matrices (NO 3×3!)
    if (diff === "extreme") {
      const mode = pick(["mixed_frac", "mixed_frac", "big_dense", "dec_extreme"]);
      if (mode === "dec_extreme") {
        const { A, disp, eig } = buildHardNonMarkovDecimal2x2("extreme");
        return {
          genId: "eig_vals", topic: "eigen", section: "§6.1", difficulty: diff,
          title: "Extreme 2×2 Decimal Eigenvalues",
          ruleBadge: "Extreme · 2×2 Non-Markov Decimal",
          prompt: `Find both exact eigenvalues λ₁ and λ₂ of this 2×2 decimal matrix A (enter exact decimals like -0.45 or fractions like -9/20, in any order).`,
          given: [{ type: "matrix", label: "A", data: disp }],
          answerType: "pair",
          unorderedPair: true,
          answerLabels: ["λ₁", "λ₂"],
          expected: eig.eigenvalues,
          hint: `Columns do NOT sum to 1 — compute trace(A) = ${eig.trace.toStr()} and det(A) = ${eig.det.toStr()}, clear decimals in ${eig.charPoly}, and solve.`,
          explanation: `${eig.charPoly} ⇒ exact eigenvalues are ${eig.eigenvaluesStr}.`,
          solverPayload: { mode: "eigen", A },
        };
      }
      if (mode === "big_dense") {
        const l1 = Frac.of(randInt(-6, -2));
        const l2 = Frac.of(randInt(2, 7));
        const A = buildHardEigen2x2(l1, l2, "extreme");
        const eig = analyzeEigen2x2(A);
        return {
          genId: "eig_vals", topic: "eigen", section: "§6.1", difficulty: diff,
          title: "Extreme 2×2 Dense Eigenvalues",
          ruleBadge: "Extreme · 2×2 Dense Integer",
          prompt: `Find both eigenvalues λ₁ and λ₂ of this dense 2×2 matrix A (in any order).`,
          given: [{ type: "matrix", label: "A", data: A }],
          answerType: "pair",
          unorderedPair: true,
          answerLabels: ["λ₁", "λ₂"],
          expected: eig.eigenvalues,
          hint: `Use λ² − (trace)λ + det(A) = 0 with trace = ${eig.trace.toStr()} and det = ${eig.det.toStr()}. Complete the square or use the discriminant!`,
          explanation: `${eig.charPoly} ⇒ eigenvalues are ${eig.eigenvaluesStr} (sum = ${eig.trace.toStr()}, product = ${eig.det.toStr()}).`,
          solverPayload: { mode: "eigen", A },
        };
      }
      // Mixed-denominator exact rational eigenvalues (LCD <= 6, e.g. -2/3 and 3/2 or -3/4 and 3/2)
      const [l1, l2] = pickMixedFracPair();
      const A = buildHardEigen2x2(l1, l2, "extreme");
      const eig = analyzeEigen2x2(A);
      return {
        genId: "eig_vals", topic: "eigen", section: "§6.1", difficulty: diff,
        title: "Extreme 2×2 Fractional Eigenvalues",
        ruleBadge: "Extreme · 2×2 Mixed-Denominator λ",
        prompt: `Find both exact rational eigenvalues λ₁ and λ₂ of this 2×2 matrix A (enter exact fractions like -7/3 or decimals, in any order).`,
        given: [{ type: "matrix", label: "A", data: A }],
        answerType: "pair",
        unorderedPair: true,
        answerLabels: ["λ₁", "λ₂"],
        expected: eig.eigenvalues,
        hint: `Compute trace(A) = ${eig.trace.toStr()} and det(A) = ${eig.det.toStr()}, clear denominators in ${eig.charPoly}, and solve via quadratic formula or AC-factoring.`,
        explanation: `${eig.charPoly} ⇒ exact rational eigenvalues are ${eig.eigenvaluesStr}.`,
        solverPayload: { mode: "eigen", A },
      };
    }

    // Hard eig_vals: 100% hard 2×2 (fractional, large mixed-sign dense integer, or 2-decimal non-Markov)
    const hardMode = pick(["frac2", "hard_int2", "dec_hard"]);
    if (hardMode === "dec_hard") {
      const { A, disp, eig } = buildHardNonMarkovDecimal2x2("hard");
      return {
        genId: "eig_vals", topic: "eigen", section: "§6.1", difficulty: diff,
        title: "Hard 2×2 Decimal Eigenvalues",
        ruleBadge: "Eigenvalues · 2×2 Non-Markov Decimal",
        prompt: `Find both eigenvalues λ₁ and λ₂ of this 2×2 decimal matrix A (enter decimals or exact fractions, in any order).`,
        given: [{ type: "matrix", label: "A", data: disp }],
        answerType: "pair",
        unorderedPair: true,
        answerLabels: ["λ₁", "λ₂"],
        expected: eig.eigenvalues,
        hint: `Check column sums first — they do NOT equal 1! Use trace(A) = ${eig.trace.toStr()} and det(A) = ${eig.det.toStr()} in ${eig.charPoly}.`,
        explanation: `${eig.charPoly} ⇒ λ = ${eig.eigenvaluesStr}.`,
        solverPayload: { mode: "eigen", A },
      };
    }
    if (hardMode === "hard_int2") {
      const l1 = Frac.of(randInt(-5, -1));
      const l2 = Frac.of(randInt(2, 6));
      const A = buildHardEigen2x2(l1, l2, "hard");
      const eig = analyzeEigen2x2(A);
      return {
        genId: "eig_vals", topic: "eigen", section: "§6.1", difficulty: diff,
        title: "Hard 2×2 Dense Eigenvalues",
        ruleBadge: "Eigenvalues · Hard 2×2 Integer",
        prompt: `Find both eigenvalues λ₁ and λ₂ of this 2×2 matrix A (in any order).`,
        given: [{ type: "matrix", label: "A", data: A }],
        answerType: "pair",
        unorderedPair: true,
        answerLabels: ["λ₁", "λ₂"],
        expected: eig.eigenvalues,
        hint: `Compute trace(A) = ${eig.trace.toStr()} and det(A) = ${eig.det.toStr()}, then solve ${eig.charPoly}.`,
        explanation: `${eig.charPoly} ⇒ λ = ${eig.eigenvaluesStr} (sum = ${eig.trace.toStr()}, product = ${eig.det.toStr()}).`,
        solverPayload: { mode: "eigen", A },
      };
    }
    const den = BigInt(pick([2, 3]));
    let num1 = BigInt(randNonZero(-5, 5));
    if (num1 % den === 0n) num1 += 1n;
    let num2 = BigInt(randNonZero(-5, 5));
    if (num2 % den === 0n) num2 -= 1n;
    const l1 = new Frac(num1, den);
    let l2 = new Frac(num2, den);
    if (l2.eq(l1)) l2 = l1.add(new Frac(2n, den));
    const A = buildHardEigen2x2(l1, l2, "hard");
    const eig = analyzeEigen2x2(A);
    return {
      genId: "eig_vals", topic: "eigen", section: "§6.1", difficulty: diff,
      title: "Fractional 2×2 Eigenvalues",
      ruleBadge: "Eigenvalues · Fractional 2×2",
      prompt: `Find both exact rational eigenvalues λ₁ and λ₂ of this 2×2 matrix A (enter fractions such as -3/2 or decimals, in any order).`,
      given: [{ type: "matrix", label: "A", data: A }],
      answerType: "pair",
      unorderedPair: true,
      answerLabels: ["λ₁", "λ₂"],
      expected: eig.eigenvalues,
      hint: `Compute trace(A) = ${eig.trace.toStr()} and det(A) = ${eig.det.toStr()}, clear denominators in ${eig.charPoly}, and factor or use the quadratic formula.`,
      explanation: `${eig.charPoly} ⇒ λ = ${eig.eigenvaluesStr}.`,
      solverPayload: { mode: "eigen", A },
    };
  }

  function buildVerifiedEigVec(diff = "normal") {
    if (diff === "easy") {
      const l1 = Frac.of(randInt(-3, 4));
      let l2 = Frac.of(randInt(-2, 5));
      if (l2.eq(l1)) l2 = l1.add(Frac.of(2));
      const A = buildCleanEigen2x2(l1, l2, false);
      const eig = analyzeEigen2x2(A);
      const chosen = pick(eig.pairs);
      return {
        genId: "eig_vec", topic: "eigen", section: "§6.1", difficulty: diff,
        title: "Find Eigenvector x",
        ruleBadge: "Eigenvector · 2×2 Integer",
        prompt: `Matrix A has eigenvalue λ = ${chosen.lamStr}. Find ANY non-zero eigenvector x satisfying Ax = (${chosen.lamStr})x.`,
        given: [{ type: "matrix", label: "A", data: A }],
        answerType: "vector",
        answerLabel: "x",
        expected: chosen.vec,
        targetLambda: chosen.lam,
        hint: `Compute (A − (${chosen.lamStr})I), then solve (A − λI)x = 0. 2×2 shortcut: for row [p, q], swap and flip one sign → (q, −p)ᵀ!`,
        explanation: `(A − (${chosen.lamStr})I)x = 0 gives eigenvector x = ${chosen.vecStr} (any non-zero multiple is accepted!).`,
        solverPayload: { mode: "eigen", A },
      };
    }

    if (diff === "normal") {
      const mode = pick(["neg", "shear", "markov"]);
      if (mode === "shear") {
        const lam = Frac.of(randNonZero(-4, 5));
        const off = Frac.of(randNonZero(-5, 5));
        const upper = Math.random() < 0.5;
        const A = upper ? [[lam, off], [Frac.ZERO, lam]] : [[lam, Frac.ZERO], [off, lam]];
        const eig = analyzeEigen2x2(A);
        const chosen = eig.pairs[0];
        return {
          genId: "eig_vec", topic: "eigen", section: "§6.1", difficulty: diff,
          title: "Triangular Shear Eigenvector",
          ruleBadge: "Eigenvector · Repeated λ Shear (Slides 15–16)",
          prompt: `This triangular matrix has repeated eigenvalue λ = ${lam.toStr()}. Find a non-zero eigenvector x satisfying Ax = (${lam.toStr()})x.`,
          promptClean: `Matrix A has eigenvalue λ = ${lam.toStr()}. Find a non-zero eigenvector x satisfying Ax = (${lam.toStr()})x.`,
          given: [{ type: "matrix", label: "A", data: A }],
          answerType: "vector",
          answerLabel: "x",
          expected: chosen.vec,
          targetLambda: lam,
          hint: `Compute A − (${lam.toStr()})I — one column is all zeros! That zero column is the FREE variable (set it = 1); the pivot variable must be 0.`,
          explanation: `A − (${lam.toStr()})I has rank 1, so only ONE independent eigenvector exists: x = ${chosen.vecStr}.`,
          solverPayload: { mode: "eigen", A },
        };
      }
      if (mode === "markov") {
        const { A, disp, eig } = buildMarkov2x2("normal");
        const chosen = eig.pairs[0];
        return {
          genId: "eig_vec", topic: "eigen", section: "§6.1", difficulty: diff,
          title: "Markov Steady-State Eigenvector",
          ruleBadge: "Eigenvector · Markov Decimal (Slides 4–6)",
          prompt: `Find ANY non-zero eigenvector x of this Markov matrix A for eigenvalue λ = ${chosen.lamStr} (clean integers like (3, 2) or decimals like (0.3, 0.2) are both accepted!).`,
          promptClean: `Matrix A has eigenvalue λ = ${chosen.lamStr}. Find ANY non-zero eigenvector x satisfying Ax = (${chosen.lamStr})x.`,
          given: [{ type: "matrix", label: "A", data: disp }],
          answerType: "vector",
          answerLabel: "x",
          expected: chosen.vec,
          targetLambda: chosen.lam,
          hint: `Subtract 1 from the diagonal to get A − I, then swap-and-flip Row 1 (you can multiply by 10 to clear decimals!).`,
          explanation: `A − I reduces to a single equation giving x = ${chosen.vecStr} (any non-zero multiple works).`,
          solverPayload: { mode: "eigen", A },
        };
      }
      const l1 = Frac.of(randInt(-5, -1));
      const l2 = Frac.of(randInt(1, 5));
      const A = buildCleanEigen2x2(l1, l2, false);
      const eig = analyzeEigen2x2(A);
      const chosen = eig.pairs.find(p => p.lam.isNeg()) || eig.pairs[0];
      return {
        genId: "eig_vec", topic: "eigen", section: "§6.1", difficulty: diff,
        title: "Negative-λ Eigenvector",
        ruleBadge: "Eigenvector · Negative λ Trap",
        prompt: `Matrix A has eigenvalue λ = ${chosen.lamStr}. Find ANY non-zero eigenvector x satisfying Ax = (${chosen.lamStr})x.`,
        given: [{ type: "matrix", label: "A", data: A }],
        answerType: "vector",
        answerLabel: "x",
        expected: chosen.vec,
        targetLambda: chosen.lam,
        hint: `Watch the double minus! A − (${chosen.lamStr})I = A + ${chosen.lam.abs().eq(Frac.ONE) ? "I" : `${chosen.lam.abs().toStr()}I`}. Check your answer by testing Ax = (${chosen.lamStr})x.`,
        explanation: `A + ${chosen.lam.abs().eq(Frac.ONE) ? "I" : `${chosen.lam.abs().toStr()}I`} has nullspace spanned by x = ${chosen.vecStr}.`,
        solverPayload: { mode: "eigen", A },
      };
    }

    // HARD & EXTREME eig_vec: 100% hard/extreme 2×2 matrices (human-solvable without a calculator!)
    if (diff === "extreme") {
      const [l1, l2] = pickMixedFracPair();
      const A = buildHardEigen2x2(l1, l2, "extreme");
      const eig = analyzeEigen2x2(A);
      const chosen = eig.pairs.find(p => p.lam.eq(l1)) || eig.pairs[0];
      return {
        genId: "eig_vec", topic: "eigen", section: "§6.1", difficulty: diff,
        title: "Extreme 2×2 Fractional Eigenvector",
        ruleBadge: "Extreme · 2×2 Fractional λ Nullspace",
        prompt: `This 2×2 matrix A has fractional eigenvalue λ = ${chosen.lamStr}. Find ANY non-zero eigenvector x ∈ ℝ² satisfying Ax = (${chosen.lamStr})x.`,
        promptClean: `This 2×2 matrix A has eigenvalue λ = ${chosen.lamStr}. Find ANY non-zero eigenvector x ∈ ℝ² satisfying Ax = (${chosen.lamStr})x.`,
        given: [{ type: "matrix", label: "A", data: A }],
        answerType: "vector",
        answerLabel: "x",
        expected: chosen.vec,
        targetLambda: chosen.lam,
        hint: `Form Row 1 of A − (${chosen.lamStr})I, multiply through by the LCD to clear all fractions, then swap and flip one sign!`,
        explanation: `Clearing fractions in Row 1 of A − (${chosen.lamStr})I gives exact eigenvector x = ${chosen.vecStr} (verified Ax = (${chosen.lamStr})x).`,
        solverPayload: { mode: "eigen", A },
      };
    }

    // Hard eig_vec: 100% hard 2×2 (fractional λ or dense large-integer nontrivial eigenvector)
    if (Math.random() < 0.55) {
      const den = BigInt(pick([2, 3]));
      let num1 = BigInt(randNonZero(-5, 5));
      if (num1 % den === 0n) num1 += 1n;
      const l1 = new Frac(num1, den);
      const l2 = l1.add(new Frac(BigInt(pick([2, 3, -2, -3])), den));
      const A = buildHardEigen2x2(l1, l2, "hard");
      const eig = analyzeEigen2x2(A);
      const chosen = pick(eig.pairs);
      return {
        genId: "eig_vec", topic: "eigen", section: "§6.1", difficulty: diff,
        title: "Hard 2×2 Fractional Eigenvector",
        ruleBadge: "Eigenvector · Hard Fractional 2×2",
        prompt: `Matrix A has eigenvalue λ = ${chosen.lamStr}. Find ANY non-zero eigenvector x ∈ ℝ² satisfying Ax = (${chosen.lamStr})x.`,
        given: [{ type: "matrix", label: "A", data: A }],
        answerType: "vector",
        answerLabel: "x",
        expected: chosen.vec,
        targetLambda: chosen.lam,
        hint: `Subtract ${chosen.lamStr} from the diagonal of A, clear denominators in Row 1, and swap-and-flip.`,
        explanation: `Verified Ax = (${chosen.lamStr})x with x = ${chosen.vecStr} (any non-zero multiple accepted).`,
        solverPayload: { mode: "eigen", A },
      };
    }
    const l1 = Frac.of(randInt(-6, -2));
    const l2 = Frac.of(randInt(2, 7));
    const A = buildHardEigen2x2(l1, l2, "hard");
    const eig = analyzeEigen2x2(A);
    const chosen = pick(eig.pairs);
    return {
      genId: "eig_vec", topic: "eigen", section: "§6.1", difficulty: diff,
      title: "Hard 2×2 Dense Eigenvector",
      ruleBadge: "Eigenvector · Hard 2×2 Nullspace",
      prompt: `This dense 2×2 matrix A has eigenvalue λ = ${chosen.lamStr}. Find ANY non-zero eigenvector x ∈ ℝ² satisfying Ax = (${chosen.lamStr})x.`,
      given: [{ type: "matrix", label: "A", data: A }],
      answerType: "vector",
      answerLabel: "x",
      expected: chosen.vec,
      targetLambda: chosen.lam,
      hint: `Compute A − (${chosen.lamStr})I (watch signs!), simplify Row 1 by dividing out any GCD, then swap and flip one sign.`,
      explanation: `Nullspace of A − (${chosen.lamStr})I is spanned by x = ${chosen.vecStr} (any non-zero multiple accepted).`,
      solverPayload: { mode: "eigen", A },
    };
  }

  function buildVerifiedEigFull(diff = "normal") {
    let A, disp = null, badge = "";
    if (diff === "easy") {
      const l1 = Frac.of(randInt(-2, 3));
      const l2 = l1.add(Frac.of(pick([2, 4])));
      A = buildCleanEigen2x2(l1, l2, Math.random() < 0.5);
      badge = "Full Eigenpairs · 2×2 Clean Integer";
    } else if (diff === "normal") {
      const mode = pick(["general", "final2024", "markov"]);
      if (mode === "markov") {
        const mk = buildMarkov2x2("normal");
        A = mk.A; disp = mk.disp;
        badge = "Full Eigenpairs · Markov Decimal (Slides 4–6)";
      } else if (mode === "final2024") {
        const l1 = Frac.of(randInt(-4, -1));
        const l2 = Frac.of(randInt(2, 6));
        A = buildCleanEigen2x2(l1, l2, false);
        badge = "Full Eigenpairs · 2×2 Mixed Signs (Final 2024 Style)";
      } else {
        const l1 = Frac.of(randInt(-5, 2));
        const l2 = l1.add(Frac.of(pick([2, 3, 5])));
        A = buildCleanEigen2x2(l1, l2, false);
        badge = "Full Eigenpairs · 2×2 General";
      }
    } else if (diff === "extreme") {
      // Extreme eig_full: 100% brutal 2×2 (mixed-denominator fractions, extreme non-Markov decimals, or huge dense integer)
      const mode = pick(["mixed_frac", "mixed_frac", "dec_extreme", "big_dense"]);
      if (mode === "dec_extreme") {
        const dm = buildHardNonMarkovDecimal2x2("extreme");
        A = dm.A; disp = dm.disp;
        badge = "Extreme · 2×2 Non-Markov Decimal Eigenpairs";
      } else if (mode === "big_dense") {
        const l1 = Frac.of(randInt(-7, -3));
        const l2 = Frac.of(randInt(3, 8));
        A = buildHardEigen2x2(l1, l2, "extreme");
        badge = "Extreme · 2×2 Dense Eigenpairs";
      } else {
        const [l1, l2] = pickMixedFracPair();
        A = buildHardEigen2x2(l1, l2, "extreme");
        badge = "Extreme · 2×2 Mixed-Fraction Eigenpairs";
      }
    } else {
      // Hard eig_full: 100% hard 2×2 (fractional, hard non-Markov decimal, or hard dense integer)
      const mode = pick(["frac2", "non_markov_dec", "hard_int2"]);
      if (mode === "non_markov_dec") {
        const dm = buildHardNonMarkovDecimal2x2("hard");
        A = dm.A; disp = dm.disp;
        badge = "Full Eigenpairs · Hard Non-Markov Decimal 2×2";
      } else if (mode === "hard_int2") {
        const l1 = Frac.of(randInt(-6, -2));
        const l2 = Frac.of(randInt(2, 7));
        A = buildHardEigen2x2(l1, l2, "hard");
        badge = "Full Eigenpairs · Hard Dense 2×2";
      } else {
        const den = BigInt(pick([2, 3]));
        let n1 = BigInt(randNonZero(-4, 4));
        if (n1 % den === 0n) n1 += 1n;
        const l1 = new Frac(n1, den);
        const l2 = l1.add(new Frac(BigInt(pick([2, 3, -2, -3])), den));
        A = buildHardEigen2x2(l1, l2, "hard");
        badge = "Full Eigenpairs · Hard Fractional 2×2";
      }
    }

    const eig = analyzeEigen2x2(A);
    const p1 = eig.pairs[0], p2 = eig.pairs[1];
    return {
      genId: "eig_full", topic: "eigen", section: "§6.1", difficulty: diff,
      title: "Full 2×2 Eigenpairs",
      ruleBadge: badge,
      prompt: `Find both eigenvalues (λ₁, λ₂) and their matching eigenvectors (x₁, x₂) of A. Any order of pairs and any non-zero multiple of each eigenvector is accepted!`,
      given: [{ type: "matrix", label: "A", data: disp || A }],
      answerType: "multi_matrix",
      expectedMatrices: [
        { label: "λ₁", data: [[p1.lam]], isScalar: true },
        { label: "x₁", data: vecToColMat(p1.vec) },
        { label: "λ₂", data: [[p2.lam]], isScalar: true },
        { label: "x₂", data: vecToColMat(p2.vec) },
      ],
      eigenVals: eig.eigenvalues,
      hint: `Solve ${eig.charPoly} (check trace = ${eig.trace.toStr()}, det = ${eig.det.toStr()}), then swap-and-flip Row 1 of (A − λI) for each λ.`,
      explanation: `λ₁ = ${p1.lamStr} with x₁ = ${p1.vecStr}; λ₂ = ${p2.lamStr} with x₂ = ${p2.vecStr}.`,
      solverPayload: { mode: "eigen", A },
    };
  }

  function buildVerifiedEigMarkov(diff = "normal") {
    if (diff === "easy") {
      const { A, disp, eig } = buildMarkov2x2("easy");
      const p1 = eig.pairs[0], p2 = eig.pairs[1];
      return {
        genId: "eig_markov", topic: "eigen", section: "§6.1", difficulty: diff,
        title: "Markov Matrix (Slides 4–6)",
        ruleBadge: "Markov · 2×2 Decimal Shortcut",
        prompt: `Every column of this Markov matrix A sums to 1. Find its two eigenvalues λ₁, λ₂ and the steady-state eigenvector x₁ for λ = 1 (integers like (3, 2) or decimals like (0.3, 0.2) both work!).`,
        promptClean: `Find both eigenvalues λ₁, λ₂ of matrix A and an eigenvector x₁ for λ = 1.`,
        given: [{ type: "matrix", label: "A", data: disp }],
        answerType: "multi_matrix",
        expectedMatrices: [
          { label: "λ₁", data: [[p1.lam]], isScalar: true },
          { label: "λ₂", data: [[p2.lam]], isScalar: true },
          { label: "x₁ (λ=1)", data: vecToColMat(p1.vec) },
        ],
        eigenVals: eig.eigenvalues,
        hint: `Markov shortcut: λ₁ = 1 automatically, λ₂ = trace(A) − 1. For x₁, swap-and-flip Row 1 of (A − I)!`,
        explanation: `λ₁ = 1, λ₂ = ${p2.lamStr} (trace = ${eig.trace.toStr()}); steady-state eigenvector x₁ = ${p1.vecStr}.`,
        solverPayload: { mode: "eigen", A },
      };
    }

    if (diff === "normal") {
      const useNonMarkov = Math.random() < 0.45;
      const { A, disp, eig } = useNonMarkov ? buildNonMarkovDecimal2x2() : buildMarkov2x2("normal");
      const p1 = eig.pairs[0], p2 = eig.pairs[1];
      return {
        genId: "eig_markov", topic: "eigen", section: "§6.1", difficulty: diff,
        title: useNonMarkov ? "Non-Markov Decimal Eigenpairs" : "Markov Full Eigenpairs",
        ruleBadge: useNonMarkov ? "Decimal · Watch Column Sums!" : "Markov · Full Eigenpairs (Slides 4–6)",
        prompt: `Find both eigenpairs (λ₁, x₁) and (λ₂, x₂) of this decimal matrix A. Check whether columns sum to 1 before using any shortcut! (Any pair order and any non-zero multiple of x works.)`,
        promptClean: `Find both eigenpairs (λ₁, x₁) and (λ₂, x₂) of matrix A (in any pair order; any non-zero multiple of each eigenvector works).`,
        given: [{ type: "matrix", label: "A", data: disp }],
        answerType: "multi_matrix",
        expectedMatrices: [
          { label: "λ₁", data: [[p1.lam]], isScalar: true },
          { label: "x₁", data: vecToColMat(p1.vec) },
          { label: "λ₂", data: [[p2.lam]], isScalar: true },
          { label: "x₂", data: vecToColMat(p2.vec) },
        ],
        eigenVals: eig.eigenvalues,
        hint: useNonMarkov
          ? `Columns do NOT sum to 1 — solve λ² − (${eig.trace.toStr()})λ + (${eig.det.toStr()}) = 0 (clear decimals first!).`
          : `Markov matrix ⇒ λ₁ = 1 and λ₂ = trace(A) − 1 = ${p2.lamStr}. For λ₂, the eigenvector is always (-1, 1)ᵀ!`,
        explanation: `λ₁ = ${p1.lamStr} with x₁ = ${p1.vecStr}; λ₂ = ${p2.lamStr} with x₂ = ${p2.vecStr}.`,
        solverPayload: { mode: "eigen", A },
      };
    }

    // HARD & EXTREME eig_markov: 100% 2×2 (prime-fraction Markov, fine 2-decimal Markov, or brutal non-Markov traps!)
    const useNonMarkovTrap = Math.random() < 0.4;
    if (useNonMarkovTrap) {
      const { A, disp, eig } = buildHardNonMarkovDecimal2x2(diff === "extreme" ? "extreme" : "hard");
      const p1 = eig.pairs[0], p2 = eig.pairs[1];
      return {
        genId: "eig_markov", topic: "eigen", section: "§6.1", difficulty: diff,
        title: diff === "extreme" ? "Extreme 2×2 Non-Markov Decimal Trap" : "Hard 2×2 Non-Markov Decimal Trap",
        ruleBadge: diff === "extreme" ? "Extreme · 2×2 Non-Markov Trap!" : "Decimal · Hard Non-Markov Trap!",
        prompt: `Find both eigenpairs (λ₁, x₁) and (λ₂, x₂) of this 2×2 decimal matrix A. Check column sums carefully before assuming λ = 1! (Any pair order and any non-zero multiple of x works.)`,
        promptClean: `Find both eigenpairs (λ₁, x₁) and (λ₂, x₂) of matrix A (in any pair order; any non-zero multiple of each eigenvector works).`,
        given: [{ type: "matrix", label: "A", data: disp }],
        answerType: "multi_matrix",
        expectedMatrices: [
          { label: "λ₁", data: [[p1.lam]], isScalar: true },
          { label: "x₁", data: vecToColMat(p1.vec) },
          { label: "λ₂", data: [[p2.lam]], isScalar: true },
          { label: "x₂", data: vecToColMat(p2.vec) },
        ],
        eigenVals: eig.eigenvalues,
        hint: `Columns do NOT sum to 1 — solve ${eig.charPoly} directly (trace = ${eig.trace.toStr()}, det = ${eig.det.toStr()}), then find N(A − λI) for each λ.`,
        explanation: `Not Markov! λ₁ = ${p1.lamStr} with x₁ = ${p1.vecStr}; λ₂ = ${p2.lamStr} with x₂ = ${p2.vecStr}.`,
        solverPayload: { mode: "eigen", A },
      };
    }

    const { A, disp, eig } = buildMarkov2x2(diff === "extreme" ? "extreme" : "hard");
    const p1 = eig.pairs[0], p2 = eig.pairs[1];
    return {
      genId: "eig_markov", topic: "eigen", section: "§6.1", difficulty: diff,
      title: diff === "extreme" ? "Extreme 2×2 Rational / Fine-Decimal Markov" : "Hard 2×2 Rational / Fine-Decimal Markov",
      ruleBadge: diff === "extreme" ? "Extreme · 2×2 Prime-Fraction / 2-Dec Markov" : "Markov · Hard 2×2 Fractional / 2-Decimal",
      prompt: `Find both eigenpairs (λ₁, x₁) and (λ₂, x₂) of this 2×2 Markov matrix A (exact fractions or decimals accepted; any non-zero multiple of x works).`,
      promptClean: `Find both eigenpairs (λ₁, x₁) and (λ₂, x₂) of matrix A (in any pair order; any non-zero multiple of each eigenvector works).`,
      given: [{ type: "matrix", label: "A", data: disp }],
      answerType: "multi_matrix",
      expectedMatrices: [
        { label: "λ₁", data: [[p1.lam]], isScalar: true },
        { label: "x₁", data: vecToColMat(p1.vec) },
        { label: "λ₂", data: [[p2.lam]], isScalar: true },
        { label: "x₂", data: vecToColMat(p2.vec) },
      ],
      eigenVals: eig.eigenvalues,
      hint: `Every column sums to 1 ⇒ λ₁ = 1 and λ₂ = trace(A) − 1 = ${p2.lamStr}. Clear denominators in Row 1 of (A − I) for x₁; for λ₂, x₂ = (−1, 1)ᵀ!`,
      explanation: `λ₁ = 1 with x₁ = ${p1.vecStr}; λ₂ = ${p2.lamStr} with x₂ = ${p2.vecStr}.`,
      solverPayload: { mode: "eigen", A },
    };
  }

  function buildVerifiedEigTransform(diff = "normal") {
    if (diff === "easy") {
      const l1 = Frac.of(randNonZero(-4, 4));
      let l2 = Frac.of(randNonZero(-4, 5));
      if (l2.eq(l1)) l2 = l1.add(Frac.of(2));
      if (l2.isZero()) l2 = Frac.of(3);
      const shift = randNonZero(-5, 5);
      const op = pick([
        { label: "A²", vals: [l1.mul(l1), l2.mul(l2)], rule: "λ²" },
        { label: "A⁻¹", vals: [Frac.ONE.div(l1), Frac.ONE.div(l2)], rule: "1/λ" },
        { label: shift > 0 ? `A + ${shift}I` : `A − ${Math.abs(shift)}I`, vals: [l1.add(Frac.of(shift)), l2.add(Frac.of(shift))], rule: shift > 0 ? `λ + ${shift}` : `λ − ${Math.abs(shift)}` },
      ]);
      return {
        genId: "eig_transform", topic: "eigen", section: "§6.1", difficulty: diff,
        title: `Eigenvalues of ${op.label}`,
        ruleBadge: "Slide 13 · Same Eigenvectors, New λ",
        prompt: `Suppose a 2×2 matrix A has eigenvalues λ₁ = ${l1.toStr()} and λ₂ = ${l2.toStr()}. Without knowing A, find the two eigenvalues of ${op.label} (in any order).`,
        given: [],
        answerType: "pair",
        unorderedPair: true,
        answerLabels: ["μ₁", "μ₂"],
        expected: op.vals,
        hint: `Slide 13 theorem: ${op.label} keeps the EXACT same eigenvectors, and transforms every eigenvalue by λ → ${op.rule}.`,
        explanation: `Applying λ → ${op.rule} to ${l1.toStr()} and ${l2.toStr()} gives ${op.vals.map(v => v.toStr()).join(" and ")}.`,
        solverPayload: null,
      };
    }

    if (diff === "normal") {
      const l1 = Frac.of(randNonZero(-3, 3));
      let l2 = Frac.of(randNonZero(-3, 5));
      if (l2.eq(l1) || l2.isZero()) l2 = l1.add(Frac.of(2));
      if (l2.isZero()) l2 = Frac.of(3);
      const A = buildCleanEigen2x2(l1, l2, Math.random() < 0.45 && Number(l1.add(l2).n) % 2 === 0);
      const shift = pick([2, 3, 4, -2, -3, -4]);
      const op = pick([
        { label: "A²", vals: [l1.mul(l1), l2.mul(l2)], rule: "λ²" },
        { label: "A⁻¹", vals: [Frac.ONE.div(l1), Frac.ONE.div(l2)], rule: "1/λ" },
        { label: shift > 0 ? `A + ${shift}I` : `A − ${Math.abs(shift)}I`, vals: [l1.add(Frac.of(shift)), l2.add(Frac.of(shift))], rule: shift > 0 ? `λ + ${shift}` : `λ − ${Math.abs(shift)}` },
        { label: "2A + I", vals: [l1.mul(Frac.of(2)).add(Frac.ONE), l2.mul(Frac.of(2)).add(Frac.ONE)], rule: "2λ + 1" },
      ]);
      return {
        genId: "eig_transform", topic: "eigen", section: "§6.1", difficulty: diff,
        title: `Transform Eigenvalues (${op.label})`,
        ruleBadge: "Slide 7–13 · Transform Shortcut",
        prompt: `Find the two eigenvalues of ${op.label} for this matrix A (tip: find λ₁, λ₂ of A first, then apply λ → ${op.rule} — don't compute ${op.label}!). Enter in any order.`,
        promptClean: `Find the two eigenvalues of ${op.label} for this matrix A (in any order).`,
        given: [{ type: "matrix", label: "A", data: A }],
        answerType: "pair",
        unorderedPair: true,
        answerLabels: ["μ₁", "μ₂"],
        expected: op.vals,
        hint: `First find eigenvalues of A via trace = ${l1.add(l2).toStr()} and det = ${l1.mul(l2).toStr()}, then apply λ → ${op.rule}.`,
        explanation: `A has eigenvalues ${l1.toStr()} and ${l2.toStr()} ⇒ ${op.label} has eigenvalues ${op.vals.map(v => v.toStr()).join(" and ")} (with the exact same eigenvectors!).`,
        solverPayload: { mode: "eigen", A },
      };
    }

    if (diff === "extreme") {
      // Extreme eig_transform: 100% brutal 2×2 (cubic det(A³ + bA + cI) OR rational inverse polynomial (A² + bA + cI)⁻¹ on fractional/hard 2×2!)
      const useFracInv = Math.random() < 0.5;
      if (useFracInv) {
        const den = BigInt(pick([2, 3]));
        let n1 = BigInt(randNonZero(-3, 3));
        if (n1 % den === 0n) n1 += 1n;
        let n2 = BigInt(randNonZero(-3, 3));
        if (n2 % den === 0n) n2 -= 1n;
        const l1 = new Frac(n1, den);
        let l2 = new Frac(n2, den);
        if (l2.eq(l1)) l2 = l1.add(new Frac(2n, den));
        const A = buildHardEigen2x2(l1, l2, "extreme");
        let bCoef = randNonZero(-2, 2);
        let cCoef = randNonZero(-3, 3);
        const poly = l => l.mul(l).add(l.mul(Frac.of(bCoef))).add(Frac.of(cCoef));
        while (poly(l1).isZero() || poly(l2).isZero()) {
          cCoef += 1;
          if (cCoef === 0) cCoef = 2;
        }
        const bTerm = bCoef === 1 ? "+ A" : (bCoef === -1 ? "− A" : (bCoef > 0 ? `+ ${bCoef}A` : `− ${Math.abs(bCoef)}A`));
        const cTerm = cCoef === 1 ? "+ I" : (cCoef === -1 ? "− I" : (cCoef > 0 ? `+ ${cCoef}I` : `− ${Math.abs(cCoef)}I`));
        const bLam = bCoef === 1 ? "+ λ" : (bCoef === -1 ? "− λ" : (bCoef > 0 ? `+ ${bCoef}λ` : `− ${Math.abs(bCoef)}λ`));
        const cLam = cCoef > 0 ? `+ ${cCoef}` : `− ${Math.abs(cCoef)}`;
        const expr = `A² ${bTerm} ${cTerm}`;
        const vals = [Frac.ONE.div(poly(l1)), Frac.ONE.div(poly(l2))];
        return {
          genId: "eig_transform", topic: "eigen", section: "§6.1", difficulty: diff,
          title: `Extreme 2×2 Inverse Polynomial (${expr})⁻¹`,
          ruleBadge: "Extreme · 2×2 Fractional (p(A))⁻¹",
          prompt: `Find both exact rational eigenvalues of (${expr})⁻¹ for this 2×2 matrix A (enter fractions like 4/9, in any order — do NOT invert matrices!).`,
          promptClean: `Find both exact rational eigenvalues of (${expr})⁻¹ for this 2×2 matrix A (in any order).`,
          given: [{ type: "matrix", label: "A", data: A }],
          answerType: "pair",
          unorderedPair: true,
          answerLabels: ["μ₁", "μ₂"],
          expected: vals,
          hint: `Find λ₁, λ₂ of A first, evaluate p(λ) = λ² ${bLam} ${cLam} at each λᵢ, and invert: μᵢ = 1 / p(λᵢ)!`,
          explanation: `A has λ = ${l1.toStr()}, ${l2.toStr()} ⇒ p(λ) gives ${poly(l1).toStr()}, ${poly(l2).toStr()} ⇒ (${expr})⁻¹ has eigenvalues ${vals.map(v => v.toStr()).join(" and ")}.`,
          solverPayload: { mode: "eigen", A },
        };
      }

      const l1 = new Frac(BigInt(pick([-3, -1, 1, 3])), 2n);
      let l2 = new Frac(BigInt(pick([-3, -1, 1, 3])), 2n);
      if (l2.eq(l1)) l2 = l1.neg();
      const A2 = buildHardEigen2x2(l1, l2, "extreme");
      const bCoef = randNonZero(-2, 2);
      const cCoef = randNonZero(-3, 3);
      const poly3 = l => l.mul(l).mul(l).add(l.mul(Frac.of(bCoef))).add(Frac.of(cCoef));
      const bTerm = bCoef === 1 ? "+ A" : (bCoef === -1 ? "− A" : (bCoef > 0 ? `+ ${bCoef}A` : `− ${Math.abs(bCoef)}A`));
      const cTerm = cCoef === 1 ? "+ I" : (cCoef === -1 ? "− I" : (cCoef > 0 ? `+ ${cCoef}I` : `− ${Math.abs(cCoef)}I`));
      const expr3 = `A³ ${bTerm} ${cTerm}`;
      const detVal = poly3(l1).mul(poly3(l2));
      const bLam3 = bCoef === 1 ? "+ λ" : (bCoef === -1 ? "− λ" : (bCoef > 0 ? `+ ${bCoef}λ` : `− ${Math.abs(bCoef)}λ`));
      const cLam3 = cCoef > 0 ? `+ ${cCoef}` : `− ${Math.abs(cCoef)}`;
      return {
        genId: "eig_transform", topic: "eigen", section: "§6.1", difficulty: diff,
        title: `Extreme 2×2 det(p(A))`,
        ruleBadge: "Extreme · 2×2 Fractional Cubic det(p(A))",
        prompt: `Using eigenvalues of this 2×2 matrix A (do NOT compute A³!), find the exact rational determinant det(${expr3}).`,
        promptClean: `Compute the exact determinant det(${expr3}) for this 2×2 matrix A.`,
        given: [{ type: "matrix", label: "A", data: A2 }],
        answerType: "scalar",
        answerLabel: "det",
        expected: detVal,
        hint: `Find λ₁, λ₂ of A, evaluate p(λ) = λ³ ${bLam3} ${cLam3} at each λᵢ, and multiply det(p(A)) = p(λ₁) · p(λ₂)!`,
        explanation: `A has λ = ${l1.toStr()} and ${l2.toStr()} ⇒ p(λ) gives ${poly3(l1).toStr()} and ${poly3(l2).toStr()} ⇒ det = ${detVal.toStr()}.`,
        solverPayload: { mode: "eigen", A: A2 },
      };
    }

    const l1 = Frac.of(randInt(-5, -1));
    const l2 = Frac.of(randInt(2, 6));
    const A = buildHardEigen2x2(l1, l2, "hard");
    const bCoef = randNonZero(-3, 3);
    const cCoef = randNonZero(-4, 4);
    const poly = (l) => l.mul(l).add(l.mul(Frac.of(bCoef))).add(Frac.of(cCoef));
    const bTerm = bCoef === 1 ? "+ A" : (bCoef === -1 ? "− A" : (bCoef > 0 ? `+ ${bCoef}A` : `− ${Math.abs(bCoef)}A`));
    const cTerm = cCoef === 1 ? "+ I" : (cCoef === -1 ? "− I" : (cCoef > 0 ? `+ ${cCoef}I` : `− ${Math.abs(cCoef)}I`));
    const bLam = bCoef === 1 ? "+ λ" : (bCoef === -1 ? "− λ" : (bCoef > 0 ? `+ ${bCoef}λ` : `− ${Math.abs(bCoef)}λ`));
    const cLam = cCoef > 0 ? `+ ${cCoef}` : `− ${Math.abs(cCoef)}`;
    const expr = `A² ${bTerm} ${cTerm}`;

    if (Math.random() < 0.5) {
      const vals = [poly(l1), poly(l2)];
      return {
        genId: "eig_transform", topic: "eigen", section: "§6.1", difficulty: diff,
        title: `Polynomial Eigenvalues p(A)`,
        ruleBadge: "Eigenvalues · Matrix Polynomial p(A)",
        prompt: `Find both eigenvalues of B = ${expr} (in any order) without multiplying A²!`,
        promptClean: `Find both eigenvalues of B = ${expr} (in any order).`,
        given: [{ type: "matrix", label: "A", data: A }],
        answerType: "pair",
        unorderedPair: true,
        answerLabels: ["μ₁", "μ₂"],
        expected: vals,
        hint: `If Ax = λx, then (${expr})x = (λ² ${bLam} ${cLam})x! Find λ₁, λ₂ of A first.`,
        explanation: `A has eigenvalues ${l1.toStr()} and ${l2.toStr()} ⇒ B has eigenvalues ${vals.map(v => v.toStr()).join(" and ")}.`,
        solverPayload: { mode: "eigen", A },
      };
    }
    const detB = poly(l1).mul(poly(l2));
    return {
      genId: "eig_transform", topic: "eigen", section: "§6.1", difficulty: diff,
      title: `Determinant of p(A) via Eigenvalues`,
      ruleBadge: "Eigenvalues · det(p(A)) = Π p(λᵢ)",
      prompt: `Using eigenvalues (without building A²), compute the exact determinant det(${expr}).`,
      promptClean: `Compute the exact determinant det(${expr}) for this matrix A.`,
      given: [{ type: "matrix", label: "A", data: A }],
      answerType: "scalar",
      answerLabel: "det",
      expected: detB,
      hint: `Find λ₁, λ₂ of A, compute μᵢ = p(λᵢ) for each, and multiply det(p(A)) = μ₁ · μ₂.`,
      explanation: `A has λ = ${l1.toStr()}, ${l2.toStr()} ⇒ p(λ) gives ${poly(l1).toStr()} and ${poly(l2).toStr()} ⇒ det = (${poly(l1).toStr()})(${poly(l2).toStr()}) = ${detB.toStr()}.`,
      solverPayload: { mode: "eigen", A },
    };
  }

  function buildVerifiedEigIrrational(diff = "normal") {
    if (diff === "easy") {
      const bank = [
        { A: [[1, 2], [1, 3]], ans: "2 ± √3", wrong: ["2 ± √5", "4 ± √3", "2 ± 2√3"], hint: "trace = 4, det = 1 ⇒ λ² − 4λ + 1 = 0 ⇒ (λ − 2)² = 3." },
        { A: [[2, 1], [2, 4]], ans: "3 ± √3", wrong: ["3 ± √6", "6 ± √3", "3 ± 2√3"], hint: "trace = 6, det = 6 ⇒ λ² − 6λ + 6 = 0 ⇒ (λ − 3)² = 3." },
        { A: [[1, 1], [1, 3]], ans: "2 ± √2", wrong: ["2 ± √3", "2 ± 2√2", "4 ± √2"], hint: "trace = 4, det = 2 ⇒ λ² − 4λ + 2 = 0 ⇒ (λ − 2)² = 2." },
        { A: [[1, 2], [2, 3]], ans: "2 ± √5", wrong: ["2 ± √3", "2 ± √6", "3 ± √5"], hint: "trace = 4, det = −1 ⇒ λ² − 4λ − 1 = 0 ⇒ (λ − 2)² = 5." },
        { A: [[2, 2], [1, 4]], ans: "3 ± √3", wrong: ["3 ± √2", "3 ± √5", "6 ± √3"], hint: "trace = 6, det = 6 ⇒ (λ − 3)² = 3." },
        { A: [[0, 1], [1, 2]], ans: "1 ± √2", wrong: ["1 ± √3", "2 ± √2", "1 ± 2√2"], hint: "trace = 2, det = −1 ⇒ (λ − 1)² = 2." },
      ];
      const item = pick(bank);
      const A = fromRaw(item.A);
      const choices = [item.ans, ...item.wrong].sort(() => Math.random() - 0.5);
      return {
        genId: "eig_irrational", topic: "eigen", section: "§6.1", difficulty: diff,
        title: "Irrational Eigenvalues (Slides 17–18)",
        ruleBadge: "Eigenvalues · Quadratic Formula & √",
        prompt: `Find the exact irrational eigenvalues λ₁, λ₂ of A using the quadratic formula or completing the square.`,
        promptClean: `Find the exact eigenvalues λ₁, λ₂ of A.`,
        given: [{ type: "matrix", label: "A", data: A }],
        answerType: "choice",
        choices,
        expected: item.ans,
        hint: item.hint,
        explanation: `${item.hint} Therefore λ = ${item.ans}.`,
        solverPayload: { mode: "eigen", A },
      };
    }

    if (diff === "normal") {
      const bank = [
        {
          A: [[1, 2], [1, 3]],
          prompt: `Matrix A (Prof. Wang Slide 17, AB) has eigenvalue λ₁ = 2 + √3. Which vector is an exact eigenvector for λ₁ = 2 + √3?`,
          promptClean: `Matrix A has eigenvalue λ₁ = 2 + √3. Which vector is an exact eigenvector for λ₁ = 2 + √3?`,
          ans: "(2, 1 + √3)ᵀ",
          wrong: ["(2, 1 − √3)ᵀ", "(2, −1 − √3)ᵀ", "(1 + √3, 2)ᵀ"],
          hint: "Compute Row 1 of (A − (2+√3)I): [−1 − √3, 2]. Now swap and flip one sign!",
          expl: "Row 1 of A − (2+√3)I is [−1 − √3, 2] ⇒ swap-and-flip gives (2, 1 + √3)ᵀ (equivalent to Prof. Wang's (2/(1+√3), 1)ᵀ).",
        },
        {
          A: [[3, 2], [1, 1]],
          prompt: `Matrix A (Prof. Wang Slide 18, BA) has eigenvalue λ₁ = 2 + √3. Which vector is an exact eigenvector for λ₁ = 2 + √3?`,
          promptClean: `Matrix A has eigenvalue λ₁ = 2 + √3. Which vector is an exact eigenvector for λ₁ = 2 + √3?`,
          ans: "(2, √3 − 1)ᵀ",
          wrong: ["(2, 1 + √3)ᵀ", "(2, 1 − √3)ᵀ", "(√3 − 1, 2)ᵀ"],
          hint: "Row 1 of (A − (2+√3)I) is [1 − √3, 2]. Swap and flip one sign → (2, √3 − 1)ᵀ!",
          expl: "Row 1 of BA − (2+√3)I is [1 − √3, 2] ⇒ swap-and-flip gives (2, √3 − 1)ᵀ (different from AB's eigenvector!).",
        },
        {
          A: [[2, 1], [2, 4]],
          prompt: `Matrix A has eigenvalue λ₁ = 3 + √3. Which vector is an exact eigenvector for λ₁ = 3 + √3?`,
          ans: "(1, 1 + √3)ᵀ",
          wrong: ["(1, 1 − √3)ᵀ", "(1, −1 − √3)ᵀ", "(1 + √3, 1)ᵀ"],
          hint: "Row 1 of (A − (3+√3)I) is [−1 − √3, 1]. Swap and flip one sign!",
          expl: "Row 1 is [−1 − √3, 1] ⇒ swap-and-flip gives (1, 1 + √3)ᵀ.",
        },
        {
          A: [[0, -1], [1, 0]],
          prompt: `Find the exact eigenvalues of the 90° rotation matrix Q. (Remember: no real line stays fixed!)`,
          promptClean: `Find the exact eigenvalues of matrix A.`,
          ans: "λ = +i and λ = −i (purely imaginary)",
          wrong: ["λ = 1 and λ = −1 (real)", "λ = 0 and λ = 0 (repeated)", "λ = 1 + i and λ = 1 − i"],
          hint: "trace(Q) = 0, det(Q) = 1 ⇒ λ² + 1 = 0 ⇒ λ² = −1.",
          expl: "λ² + 1 = 0 gives complex conjugate eigenvalues λ = ±i — geometrically, a 90° rotation fixes zero real lines!",
        },
      ];
      const item = pick(bank);
      const A = fromRaw(item.A);
      const choices = [item.ans, ...item.wrong].sort(() => Math.random() - 0.5);
      return {
        genId: "eig_irrational", topic: "eigen", section: "§6.1", difficulty: diff,
        title: "Irrational √ & Complex Eigenpairs",
        ruleBadge: "Eigenvalues · Exact √ Eigenvector / Complex",
        prompt: item.prompt,
        promptClean: item.promptClean,
        given: [{ type: "matrix", label: "A", data: A }],
        answerType: "choice",
        choices,
        expected: item.ans,
        hint: item.hint,
        explanation: item.expl,
        solverPayload: { mode: "eigen", A },
      };
    }

    const bankH = [
      {
        A: [[2, -3], [3, 2]],
        prompt: `Find the exact complex eigenvalues of this scaled rotation matrix A.`,
        promptClean: `Find the exact eigenvalues of matrix A.`,
        ans: "2 + 3i and 2 − 3i",
        wrong: ["3 + 2i and 3 − 2i", "2 + √13 and 2 − √13", "±3i"],
        hint: "trace = 4, det = 4 + 9 = 13 ⇒ λ² − 4λ + 13 = 0 ⇒ (λ − 2)² = −9.",
        expl: "(λ − 2)² = −9 ⇒ λ = 2 ± 3i (a rotation-scaling matrix with scale √13).",
      },
      {
        A: [[1, -2], [2, 1]],
        prompt: `Matrix A has complex eigenvalue λ₁ = 1 + 2i. Which complex vector is an eigenvector for λ₁ = 1 + 2i?`,
        ans: "(1, −i)ᵀ",
        wrong: ["(1, i)ᵀ", "(2, 1 + 2i)ᵀ", "(1, 2i)ᵀ"],
        hint: "A − (1+2i)I = [−2i, −2; 2, −2i]. Divide Row 1 by −2 → [i, 1], swap and flip one sign!",
        expl: "Row 1 of A − (1+2i)I is [−2i, −2] ⇒ swap-and-flip gives (−2, 2i)ᵀ = −2·(1, −i)ᵀ.",
      },
      {
        A: [[1, 1], [1, 0]],
        prompt: `Find the exact eigenvalues of the Fibonacci matrix A (Golden Ratio!).`,
        promptClean: `Find the exact eigenvalues of matrix A.`,
        ans: "(1 + √5)/2 and (1 − √5)/2",
        wrong: ["(1 + √3)/2 and (1 − √3)/2", "1 ± √5", "(−1 ± √5)/2"],
        hint: "trace = 1, det = −1 ⇒ λ² − λ − 1 = 0 ⇒ quadratic formula with b = −1, c = −1.",
        expl: "λ = (1 ± √(1 + 4))/2 = (1 ± √5)/2 (the Golden Ratio φ and 1 − φ!).",
      },
      {
        A: [[-1, -2], [4, 3]],
        prompt: `Classify and compute the exact eigenvalues of A.`,
        ans: "Complex conjugate: 1 ± 2i",
        wrong: ["Real irrational: 1 ± 2√2", "Real distinct: 3 and −1", "Repeated real: 1 and 1"],
        hint: "trace = 2, det = −3 − (−8) = 5 ⇒ λ² − 2λ + 5 = 0 ⇒ (λ − 1)² = −4.",
        expl: "(λ − 1)² = −4 ⇒ complex conjugate eigenvalues λ = 1 ± 2i.",
      },
    ];
    const item = pick(bankH);
    const A = fromRaw(item.A);
    const choices = [item.ans, ...item.wrong].sort(() => Math.random() - 0.5);
    return {
      genId: "eig_irrational", topic: "eigen", section: "§6.1", difficulty: diff,
      title: "Complex & Golden-Ratio Eigenvalues",
      ruleBadge: "Eigenvalues · Complex a ± bi & √5",
      prompt: item.prompt,
      promptClean: item.promptClean,
      given: [{ type: "matrix", label: "A", data: A }],
      answerType: "choice",
      choices,
      expected: item.ans,
      hint: item.hint,
      explanation: item.expl,
      solverPayload: { mode: "eigen", A },
    };
  }

  function buildVerifiedEigTraps(diff = "normal") {
    const easyBank = [
      {
        prompt: "A square matrix A is singular (det(A) = 0). Which number is GUARANTEED to be an eigenvalue of A?",
        promptClean: "A square matrix A is singular. Which number is GUARANTEED to be an eigenvalue of A?",
        ans: "λ = 0 (with eigenspace equal to the nullspace N(A))",
        wrong: ["λ = 1 (always)", "λ = −1 (always)", "No real eigenvalues exist"],
        hint: "det(A) = λ₁ · λ₂ · ... · λₙ = 0 ⇒ at least one λᵢ must be 0!",
        expl: "Ax = 0 has a non-zero solution x ∈ N(A) ⇔ Ax = 0·x ⇔ λ = 0 is an eigenvalue.",
      },
      {
        prompt: "If A is a 2×2 upper-triangular matrix [[5, 9], [0, −2]], what are its eigenvalues?",
        ans: "λ₁ = 5 and λ₂ = −2 (directly off the main diagonal)",
        wrong: ["λ₁ = 5 and λ₂ = 9", "λ₁ = 0 and λ₂ = −2", "Cannot be found without computing RREF"],
        hint: "For any triangular matrix, det(A − λI) = (a₁₁ − λ)(a₂₂ − λ) = 0.",
        expl: "The eigenvalues of any diagonal or triangular matrix are literally its main diagonal entries: 5 and −2.",
        A: [[5, 9], [0, -2]],
      },
      {
        prompt: "Can the zero vector x = (0, 0)ᵀ ever be an eigenvector of a matrix A?",
        ans: "No — by definition an eigenvector MUST be non-zero (x ≠ 0)",
        wrong: ["Yes — whenever λ = 0 is an eigenvalue", "Yes — for every invertible matrix", "Yes — when A has repeated eigenvalues"],
        hint: "A·0 = λ·0 holds for EVERY number λ, which would make every number an eigenvalue!",
        expl: "Eigenvectors must be non-zero (x ≠ 0) so that λ is uniquely determined by Ax = λx.",
      },
    ];

    const normalBank = [
      {
        prompt: "Prof. Wang Slide 19: Let A and B be square n×n matrices. Compare the eigenvalues and eigenvectors of AB and BA.",
        promptClean: "Let A and B be square n×n matrices. Compare the eigenvalues and eigenvectors of AB and BA.",
        ans: "AB and BA have the SAME eigenvalues, but DIFFERENT eigenvectors in general",
        wrong: [
          "AB and BA have both the SAME eigenvalues and the SAME eigenvectors",
          "The eigenvalues of AB always equal λ(A) · λ(B)",
          "AB and BA have different eigenvalues unless AB = BA",
        ],
        hint: "Remember Slides 14–19: A = [1 0; 1 1] and B = [1 2; 0 1] both had λ = 1, 1, while AB and BA both had λ = 2 ± √3 with different eigenvectors!",
        expl: "Square AB and BA always share the exact same eigenvalues, but their eigenvectors differ (and λ(AB) ≠ λ(A)λ(B) in general).",
      },
      {
        prompt: "Prof. Wang Slide 15–16: How many linearly independent eigenvectors does the shear matrix A = [[3, 5], [0, 3]] have?",
        promptClean: "How many linearly independent eigenvectors does the matrix A = [[3, 5], [0, 3]] have?",
        ans: "Only 1 independent eigenvector: (1, 0)ᵀ (defective matrix)",
        wrong: [
          "2 independent eigenvectors: (1, 0)ᵀ and (0, 1)ᵀ",
          "0 eigenvectors (only the zero vector)",
          "Only 1 independent eigenvector: (0, 1)ᵀ",
        ],
        hint: "A − 3I = [[0, 5], [0, 0]] has rank 1, so nullity = 2 − 1 = 1! Column 1 is free → x₁ = 1, 5x₂ = 0 → x₂ = 0.",
        expl: "A − 3I = [[0, 5], [0, 0]] has 1 free column (Col 1), giving ONLY 1 independent eigenvector (1, 0)ᵀ.",
        A: [[3, 5], [0, 3]],
      },
      {
        prompt: "Compare A = [[4, 0], [0, 4]] and B = [[4, 0], [7, 4]]. Both have repeated λ = 4, 4. How many independent eigenvectors do they have?",
        ans: "A has 2 independent eigenvectors (every non-zero vector!); B has only 1: (0, 1)ᵀ",
        wrong: [
          "Both A and B have 2 independent eigenvectors",
          "Both A and B have only 1 independent eigenvector",
          "A has 1 independent eigenvector; B has 2",
        ],
        hint: "A − 4I = 0 (rank 0 → nullity 2), while B − 4I = [[0, 0], [7, 0]] (rank 1 → nullity 1, Col 2 free).",
        expl: "Scalar 4I fixes every direction (2 independent eigenvectors), whereas lower-triangular shear B only fixes (0, 1)ᵀ.",
        A: [[4, 0], [7, 4]],
      },
    ];

    const hardBank = [
      {
        prompt: "Real Final 2024 Problem I(1): If x ≠ 0 satisfies Ax = λx, why is x ALSO an eigenvector of A² (and with what eigenvalue)?",
        promptClean: "If x ≠ 0 satisfies Ax = λx, why is x ALSO an eigenvector of A² (and with what eigenvalue)?",
        ans: "A²x = A(Ax) = A(λx) = λ(Ax) = λ²x → same eigenvector x, eigenvalue λ²",
        wrong: [
          "A²x = (Ax)² = λ²x² → eigenvector x², eigenvalue λ²",
          "A²x = 2Ax = 2λx → same eigenvector x, eigenvalue 2λ",
          "Only true when A is symmetric (A = Aᵀ)",
        ],
        hint: "Pull the scalar λ outside matrix multiplication: A(λx) = λ(Ax)!",
        expl: "For ANY square matrix A, A²x = A(Ax) = A(λx) = λ(Ax) = λ²x — exact 1-line Final 2024 proof!",
      },
      {
        prompt: "Which statement about a REAL SYMMETRIC matrix (A = Aᵀ) is ALWAYS TRUE?",
        ans: "All eigenvalues are 100% real, and eigenvectors for distinct λ are perpendicular (x₁ · x₂ = 0)",
        wrong: [
          "Its eigenvalues can be complex conjugates like ±i",
          "It can be defective (fewer than n independent eigenvectors)",
          "All its eigenvalues must be strictly positive (> 0)",
        ],
        hint: "Symmetric matrices never rotate without flipping — think of Slide 8: [[2, −1], [−1, 2]] had x₁ = (1, 1)ᵀ and x₂ = (−1, 1)ᵀ with x₁ · x₂ = 0!",
        expl: "Real symmetric matrices ALWAYS have real eigenvalues and orthogonal eigenvectors for distinct eigenvalues (never complex, never defective).",
      },
      {
        prompt: "Compare the eigenvalues and eigenvectors of A and its transpose Aᵀ.",
        ans: "A and Aᵀ have the SAME eigenvalues, but generally DIFFERENT eigenvectors",
        wrong: [
          "A and Aᵀ have both the SAME eigenvalues and the SAME eigenvectors",
          "The eigenvalues of Aᵀ are 1/λ",
          "A and Aᵀ have opposite-sign eigenvalues (−λ)",
        ],
        hint: "det(Aᵀ − λI) = det((A − λI)ᵀ) = det(A − λI), so the characteristic polynomial is identical!",
        expl: "Since det(Mᵀ) = det(M), A and Aᵀ share identical eigenvalues, though their nullspaces N(A − λI) and N(Aᵀ − λI) differ unless A is symmetric.",
      },
    ];

    const pool = diff === "easy" ? easyBank : (diff === "normal" ? normalBank : hardBank);
    const item = pick(pool);
    const choices = [item.ans, ...item.wrong].sort(() => Math.random() - 0.5);
    const matA = item.A ? fromRaw(item.A) : null;
    return {
      genId: "eig_traps", topic: "eigen", section: "§6.1", difficulty: diff,
      title: "Eigenvalue Concepts & Exam Traps",
      ruleBadge: "L 30–31 · Exam Trap Check",
      prompt: item.prompt,
      promptClean: item.promptClean,
      given: matA ? [{ type: "matrix", label: "A", data: matA }] : [],
      answerType: "choice",
      choices,
      expected: item.ans,
      hint: item.hint,
      explanation: item.expl,
      solverPayload: matA ? { mode: "eigen", A: matA } : null,
    };
  }

  function buildVerifiedEigTraceDet(diff = "normal") {
    if (diff === "easy") {
      const l1 = Frac.of(randInt(-5, 5));
      let l2 = Frac.of(randInt(-5, 6));
      if (l2.eq(l1)) l2 = l1.add(Frac.of(3));
      const A = buildCleanEigen2x2(l1, l2, false);
      return {
        genId: "eig_trace_det", topic: "eigen", section: "§6.1", difficulty: diff,
        title: "Find Missing λ via Trace",
        ruleBadge: "Eigenvalues · Trace Shortcut",
        prompt: `You are told that λ₁ = ${l1.toStr()} is one eigenvalue of A. Use the trace shortcut to find the second eigenvalue λ₂.`,
        promptClean: `You are told that λ₁ = ${l1.toStr()} is one eigenvalue of A. Find the second eigenvalue λ₂.`,
        given: [{ type: "matrix", label: "A", data: A }],
        answerType: "scalar",
        answerLabel: "λ₂",
        expected: l2,
        hint: `Sum of eigenvalues = trace(A) = ${A[0][0].toStr()} + (${A[1][1].toStr()}) = ${l1.add(l2).toStr()}.`,
        explanation: `λ₁ + λ₂ = trace(A) = ${l1.add(l2).toStr()} ⇒ λ₂ = ${l1.add(l2).toStr()} − (${l1.toStr()}) = ${l2.toStr()}.`,
        solverPayload: { mode: "eigen", A },
      };
    }

    if (diff === "normal") {
      const l1 = Frac.of(randInt(-3, 5));
      const a = l1.add(Frac.of(randNonZero(-3, 3)));
      const d = l1.add(Frac.of(randNonZero(-3, 3)));
      const c = Frac.of(randNonZero(-3, 3));
      const k = a.sub(l1).mul(d.sub(l1)).div(c);
      const A_num = [[a, k], [c, d]];
      const A_sym = [[a.toStr(), "k"], [c.toStr(), d.toStr()]];
      return {
        genId: "eig_trace_det", topic: "eigen", section: "§6.1", difficulty: diff,
        title: "Find Unknown Entry k for Given λ",
        ruleBadge: "Eigenvalues · Unknown Parameter k",
        prompt: `Find the exact value of k (integer or fraction) so that λ = ${l1.toStr()} is an eigenvalue of A.`,
        given: [{ type: "matrix", label: "A", data: A_sym }],
        answerType: "scalar",
        answerLabel: "k",
        expected: k,
        hint: `Set det(A − (${l1.toStr()})I) = 0: (${a.sub(l1).toStr()})(${d.sub(l1).toStr()}) − (${c.toStr()})k = 0 and solve for k.`,
        explanation: `det(A − (${l1.toStr()})I) = ${a.sub(l1).mul(d.sub(l1)).toStr()} − (${c.toStr()})k = 0 ⇒ k = ${k.toStr()}.`,
        solverPayload: { mode: "eigen", A: A_num },
      };
    }

    // HARD & EXTREME eig_trace_det: 100% 2×2 (NO 3×3!)
    if (diff === "extreme") {
      // Brutal 2×2 with parameter k in TWO positions (diagonal + off-diagonal) for a fractional target λ!
      const den = BigInt(pick([2, 3]));
      let n0 = BigInt(randNonZero(-5, 5));
      if (n0 % den === 0n) n0 += 1n;
      const l0 = new Frac(n0, den);
      const a = Frac.of(randNonZero(-6, 6));
      let c = Frac.of(randNonZero(-5, 5));
      // Ensure linear coefficient (a - l0 - c) != 0 so k is uniquely determined!
      while (a.sub(l0).sub(c).isZero() || a.eq(l0)) {
        c = c.add(Frac.ONE);
        if (c.isZero()) c = Frac.of(2);
      }
      const dShift = randNonZero(-5, 5);
      const dBase = Frac.of(dShift);
      // A = [[a, k], [c, dBase + k]] -> det(A - l0 I) = (a - l0)(dBase + k - l0) - c*k = 0
      // => (a - l0 - c) * k = -(a - l0)(dBase - l0)
      const k = a.sub(l0).mul(dBase.sub(l0)).neg().div(a.sub(l0).sub(c));
      const A_num = [[a, k], [c, dBase.add(k)]];
      const dStr = dShift > 0 ? `k + ${dShift}` : `k − ${Math.abs(dShift)}`;
      const A_sym = [[a.toStr(), "k"], [c.toStr(), dStr]];
      return {
        genId: "eig_trace_det", topic: "eigen", section: "§6.1", difficulty: diff,
        title: "Extreme 2×2 Dual-Entry Parameter k",
        ruleBadge: "Extreme · 2×2 Parameter k & Fractional λ",
        prompt: `Find the exact value of k (fraction or integer) so that λ = ${l0.toStr()} is an eigenvalue of this 2×2 matrix A.`,
        given: [{ type: "matrix", label: "A", data: A_sym }],
        answerType: "scalar",
        answerLabel: "k",
        expected: k,
        hint: `Set det(A − (${l0.toStr()})I) = (${a.sub(l0).toStr()})(${dStr} − (${l0.toStr()})) − (${c.toStr()})k = 0 and solve linearly for k!`,
        explanation: `Collecting k terms: (${a.sub(l0).sub(c).toStr()})k = ${a.sub(l0).mul(dBase.sub(l0)).neg().toStr()} ⇒ k = ${k.toStr()}.`,
        solverPayload: { mode: "eigen", A: A_num },
      };
    }

    if (Math.random() < 0.55) {
      const diffAD = pick([3, 5, 6, 7]);
      const d = Frac.of(randInt(-4, 5));
      const a = d.add(Frac.of(pick([diffAD, -diffAD])));
      const c = Frac.of(randNonZero(-4, 4));
      const k = a.sub(d).mul(a.sub(d)).neg().div(c.mul(Frac.of(4)));
      const A_num = [[a, k], [c, d]];
      const A_sym = [[a.toStr(), "k"], [c.toStr(), d.toStr()]];
      const repLam = a.add(d).div(Frac.of(2));
      return {
        genId: "eig_trace_det", topic: "eigen", section: "§6.1", difficulty: diff,
        title: "Unknown k for Repeated 2×2 Eigenvalue",
        ruleBadge: "Eigenvalues · 2×2 Discriminant Δ = 0",
        prompt: `Find the exact value of k (fraction or integer) so that A has a REPEATED eigenvalue (λ₁ = λ₂).`,
        given: [{ type: "matrix", label: "A", data: A_sym }],
        answerType: "scalar",
        answerLabel: "k",
        expected: k,
        hint: `Repeated eigenvalue ⇔ discriminant (trace)² − 4·det(A) = 0 ⇔ (a − d)² + 4ck = 0!`,
        explanation: `(${a.sub(d).toStr()})² + 4(${c.toStr()})k = 0 ⇒ k = ${k.toStr()} (giving repeated λ = ${repLam.toStr()}).`,
        solverPayload: { mode: "eigen", A: A_num },
      };
    }

    // Hard 2×2 fractional λ unknown parameter k
    const den = BigInt(pick([2, 3]));
    let n0 = BigInt(randNonZero(-5, 5));
    if (n0 % den === 0n) n0 += 1n;
    const l0 = new Frac(n0, den);
    const a = Frac.of(randNonZero(-5, 5));
    const d = Frac.of(randNonZero(-5, 5));
    const c = Frac.of(randNonZero(-4, 4));
    const k = a.sub(l0).mul(d.sub(l0)).div(c);
    const A_num = [[a, k], [c, d]];
    const A_sym = [[a.toStr(), "k"], [c.toStr(), d.toStr()]];
    return {
      genId: "eig_trace_det", topic: "eigen", section: "§6.1", difficulty: diff,
      title: "Hard 2×2 Parameter k for Fractional λ",
      ruleBadge: "Eigenvalues · 2×2 Fractional λ Parameter k",
      prompt: `Find the exact value of k (fraction or integer) so that λ = ${l0.toStr()} is an eigenvalue of this 2×2 matrix A.`,
      given: [{ type: "matrix", label: "A", data: A_sym }],
      answerType: "scalar",
      answerLabel: "k",
      expected: k,
      hint: `Set det(A − (${l0.toStr()})I) = (${a.sub(l0).toStr()})(${d.sub(l0).toStr()}) − (${c.toStr()})k = 0 and solve for k.`,
      explanation: `det(A − (${l0.toStr()})I) = 0 ⇒ (${c.toStr()})k = ${a.sub(l0).mul(d.sub(l0)).toStr()} ⇒ k = ${k.toStr()}.`,
      solverPayload: { mode: "eigen", A: A_num },
    };
  }

  // =========================================================================
  // HITSZ EXAM ADDITIONS: vec_ortho (§1.2), mat_poly (§2.4), inv_eq (§2.5)
  // =========================================================================
  function scaleMat(M, s) {
    return M.map(row => row.map(v => v.mul(s)));
  }

  function evalMatPoly(A, coeffs) {
    // coeffs = [c0, c1, c2, ...] representing c0*I + c1*A + c2*A^2 + ...
    const n = A.length;
    let acc = zeros(n, n);
    let Ak = eye(n);
    for (let k = 0; k < coeffs.length; k++) {
      if (!coeffs[k].isZero()) acc = add(acc, scaleMat(Ak, coeffs[k]));
      if (k + 1 < coeffs.length) Ak = mul(Ak, A);
    }
    return acc;
  }

  function fmtPolyExpr(coeffs, v = "x") {
    const terms = [];
    for (let k = coeffs.length - 1; k >= 0; k--) {
      const c = coeffs[k];
      if (c === 0) continue;
      const absC = Math.abs(c);
      const sign = c < 0 ? (terms.length ? " − " : "−") : (terms.length ? " + " : "");
      if (k === 0) terms.push(`${sign}${absC}`);
      else if (k === 1) terms.push(`${sign}${absC === 1 ? "" : absC}${v}`);
      else terms.push(`${sign}${absC === 1 ? "" : absC}${v}^${k}`);
    }
    return terms.length ? terms.join("") : "0";
  }

  function buildVerifiedVecOrtho(diff = "normal") {
    if (diff === "easy") {
      if (Math.random() < 0.5) {
        // Model Test 1 Q1(d): Find scalar c such that (a, c, b) is perpendicular to w
        const w2 = pick([-2, -1, 1, 2]);
        const w1 = randNonZero(-4, 4);
        const w3 = randNonZero(-4, 4);
        const a = randNonZero(-3, 3);
        const b = randNonZero(-3, 3);
        const cVal = new Frac(BigInt(-(a * w1 + b * w3)), BigInt(w2));
        const w = [Frac.of(w1), Frac.of(w2), Frac.of(w3)];
        return {
          genId: "vec_ortho", topic: "vectors", section: "§1.2", difficulty: diff,
          title: "Orthogonality condition (find c)",
          ruleBadge: "Vectors · Perpendicularity u · w = 0",
          prompt: `Find the exact value of c so that u = (${a}, c, ${b})ᵀ is perpendicular to w.`,
          given: [{ type: "vector", label: "w", data: w }],
          answerType: "scalar",
          answerLabel: "c",
          expected: cVal,
          hint: `Two vectors are perpendicular iff u · w = 0: (${a})(${w1}) + (${w2})c + (${b})(${w3}) = 0.`,
          explanation: `u · w = ${a * w1} + (${w2})c + (${b * w3}) = 0 ⇒ (${w2})c = ${-(a * w1 + b * w3)} ⇒ c = ${cVal.toStr()}.`,
          solverPayload: { mode: "vectors", dim: 3, u: [Frac.of(a), cVal, Frac.of(b)], v: w },
        };
      }
      // Model Test 1 Q1(b) / Midterm 2024 II.3: Unit vector u = v / ||v|| with clean Pythagorean length
      const triples = [
        { v: [3, 4], norm: 5 },
        { v: [5, 12], norm: 13 },
        { v: [1, 2, 2], norm: 3 },
        { v: [2, 3, 6], norm: 7 },
        { v: [1, 4, 8], norm: 9 },
        { v: [2, 6, 9], norm: 11 },
      ];
      const base = pick(triples);
      const vRaw = shuffle(base.v.map(x => x * pick([-1, 1])));
      const v = vRaw.map(Frac.of);
      const norm = Frac.of(base.norm);
      const unit = v.map(x => x.div(norm));
      return {
        genId: "vec_ortho", topic: "vectors", section: "§1.2", difficulty: diff,
        title: "Unit vector u = v / ‖v‖",
        ruleBadge: `Vectors · Unit Vector (${v.length}D)`,
        prompt: `Find the exact unit vector u in the same direction as v (compute ‖v‖ first, then divide each entry by ‖v‖).`,
        promptClean: "Find the exact unit vector u in the same direction as v.",
        given: [{ type: "vector", label: "v", data: v }],
        answerType: "vector",
        answerLabel: "u",
        expected: unit,
        hint: `‖v‖ = √(${vRaw.map(x => `${x}²`).join(" + ")}) = √${base.norm * base.norm} = ${base.norm}. Divide every entry of v by ${base.norm}.`,
        explanation: `‖v‖ = ${base.norm}, so u = v / ${base.norm} = (${unit.map(x => x.toStr()).join(", ")})ᵀ (verified ‖u‖ = 1).`,
        solverPayload: { mode: "vectors", dim: v.length, u: v, v: unit },
      };
    }

    if (diff === "normal") {
      const mode = pick(["angle", "bounds", "rev_comb"]);
      if (mode === "angle") {
        // Model Test 1 Q1(c) & Model Test 2 Q1(b): Exact angle between two vectors
        const bank = [
          { u: [1, 1, 0], v: [1, 0, 1], ang: "60°", cos: "1/2" },
          { u: [1, 2, 1], v: [2, 1, -1], ang: "60°", cos: "1/2" },
          { u: [1, 1, 0], v: [-1, 0, 1], ang: "120°", cos: "−1/2" },
          { u: [1, 0], v: [1, 1], ang: "45°", cos: "1/√2" },
          { u: [1, 0], v: [-1, 1], ang: "135°", cos: "−1/√2" },
          { u: [2, -1, 1], v: [1, 3, 1], ang: "90°", cos: "0" },
        ];
        const b = pick(bank);
        const s1 = pick([1, 2]), s2 = pick([1, 2]);
        const u = b.u.map(x => Frac.of(x * s1));
        const v = b.v.map(x => Frac.of(x * s2));
        const opts = shuffle(["30°", "45°", "60°", "90°", "120°", "135°"].filter(x => x !== b.ang)).slice(0, 3);
        const choices = shuffle([b.ang, ...opts]).map(lbl => ({ id: lbl, label: lbl }));
        return {
          genId: "vec_ortho", topic: "vectors", section: "§1.2", difficulty: diff,
          title: "Exact angle θ between vectors",
          ruleBadge: "Vectors · Cosine Formula cos θ",
          prompt: "Compute cos θ = (u · v) / (‖u‖ ‖v‖) to find the exact angle θ between u and v.",
          promptClean: "Find the exact angle θ between u and v.",
          given: [{ type: "vector", label: "u", data: u }, { type: "vector", label: "v", data: v }],
          answerType: "choice",
          choices,
          expected: b.ang,
          hint: "Compute u · v, ‖u‖, and ‖v‖, then match cos θ ∈ {0 → 90°, ±1/2 → 60°/120°, ±1/√2 → 45°/135°}.",
          explanation: `cos θ = (u · v) / (‖u‖‖v‖) = ${b.cos} ⇒ θ = ${b.ang}.`,
          solverPayload: { mode: "vectors", dim: u.length, u, v },
        };
      }
      if (mode === "bounds") {
        // Model Test 2 Q1(c): Given ||x|| and ||y||, find max ||x-y||, min ||x-y||, and ||x-y|| if x ⊥ y
        const pyth = pick([[3, 4, 5], [5, 12, 13], [6, 8, 10], [8, 15, 17]]);
        const [a, b, c] = pyth;
        return {
          genId: "vec_ortho", topic: "vectors", section: "§1.2", difficulty: diff,
          title: "Bounds & orthogonality of ‖x − y‖",
          ruleBadge: "Model Test 2 · Triangle Inequality & Pythagoras",
          prompt: `Suppose ‖x‖ = ${a} and ‖y‖ = ${b}. Find (1) the largest possible value of ‖x − y‖, (2) the smallest possible value of ‖x − y‖, and (3) ‖x − y‖ when x ⊥ y.`,
          given: [],
          answerType: "multi_matrix",
          expectedMatrices: [
            { label: "max ‖x−y‖", data: [[Frac.of(a + b)]], isScalar: true },
            { label: "min ‖x−y‖", data: [[Frac.of(Math.abs(a - b))]], isScalar: true },
            { label: "x ⊥ y", data: [[Frac.of(c)]], isScalar: true },
          ],
          hint: "‖x − y‖² = ‖x‖² + ‖y‖² − 2(x · y). Extremes happen when cos θ = −1 (opposite, sum) and cos θ = +1 (same direction, difference); x ⊥ y gives x · y = 0 (Pythagoras!).",
          explanation: `max = ${a} + ${b} = ${a + b} (opposite directions); min = |${a} − ${b}| = ${Math.abs(a - b)} (same direction); when x ⊥ y, ‖x − y‖ = √(${a}² + ${b}²) = √${c * c} = ${c}.`,
          solverPayload: null,
        };
      }
      // Model Test 2 Q1(a): Reverse linear combination b = cv + dw
      for (let t = 0; t < 40; t++) {
        const v = [Frac.of(randNonZero(-2, 3)), Frac.of(randInt(-2, 3)), Frac.of(randInt(-2, 2))];
        const w = [Frac.of(randInt(-2, 3)), Frac.of(randNonZero(-2, 3)), Frac.of(randNonZero(-2, 2))];
        if (analyzeSubspaces(vectorsToMatrix([v, w])).rank !== 2) continue;
        const c = Frac.of(randNonZero(-3, 4));
        const d = Frac.of(randNonZero(-3, 4));
        const b = v.map((vi, i) => vi.mul(c).add(w[i].mul(d)));
        return {
          genId: "vec_ortho", topic: "vectors", section: "§1.1", difficulty: diff,
          title: "Solve linear combination b = cv + dw",
          ruleBadge: "Model Test 2 · Find Weights (c, d)",
          prompt: "The vector b is a linear combination b = c·v + d·w. Find the exact weights c and d.",
          given: [
            { type: "vector", label: "v", data: v },
            { type: "vector", label: "w", data: w },
            { type: "vector", label: "b", data: b },
          ],
          answerType: "pair",
          answerLabels: ["c", "d"],
          expected: [c, d],
          hint: "Write out the 3 component equations c·vᵢ + d·wᵢ = bᵢ, solve any 2 independent equations for c and d, and verify the 3rd!",
          explanation: `Solving c·v + d·w = b gives c = ${c.toStr()} and d = ${d.toStr()}.`,
          solverPayload: { mode: "vectors", dim: 3, u: v, v: w },
        };
      }
    }

    // EXTREME vec_ortho: 4D fractional orthogonality or 4D unit vector or skewed plane normal
    if (diff === "extreme" && Math.random() < 0.5) {
      if (Math.random() < 0.5) {
        // Exact 4D integer Pythagorean quadruples: a² + b² + c² + d² = norm²
        const quads = [[1, 1, 1, 1, 2], [1, 2, 2, 4, 5], [1, 1, 3, 5, 6], [2, 2, 4, 5, 7], [1, 4, 4, 4, 7]];
        const q = pick(quads);
        const norm = q[4];
        const vRaw = shuffle(q.slice(0, 4).map(x => x * pick([-1, 1])));
        const v = vRaw.map(Frac.of);
        const unit = v.map(x => x.div(Frac.of(norm)));
        return {
          genId: "vec_ortho", topic: "vectors", section: "§1.2", difficulty: diff,
          title: "4D exact unit vector",
          ruleBadge: "Extreme · 4D Unit Vector u = v / ‖v‖",
          prompt: "Compute ‖v‖ in ℝ⁴ and enter the exact 4D unit vector u = v / ‖v‖.",
          promptClean: "Find the exact 4D unit vector u in the same direction as v.",
          given: [{ type: "vector", label: "v", data: v }],
          answerType: "vector",
          answerLabel: "u",
          expected: unit,
          hint: `‖v‖ = √(${vRaw.map(x => `${x}²`).join(" + ")}) = ${norm}. Divide every entry by ${norm}.`,
          explanation: `‖v‖ = ${norm} ⇒ u = (${unit.map(x => x.toStr()).join(", ")})ᵀ (verified ‖u‖ = 1).`,
          solverPayload: null,
        };
      }
      const w = [Frac.of(randNonZero(-3, 3)), new Frac(BigInt(randNonZero(-5, 5)), 2n), Frac.of(randNonZero(-3, 3)), Frac.of(pick([-2, -1, 1, 2]))];
      const uPart = [new Frac(BigInt(randNonZero(-3, 3)), 2n), Frac.of(randNonZero(-3, 3)), Frac.of(randNonZero(-3, 3))];
      const partialDot = uPart[0].mul(w[0]).add(uPart[1].mul(w[1])).add(uPart[2].mul(w[2]));
      const cVal = partialDot.neg().div(w[3]);
      return {
        genId: "vec_ortho", topic: "vectors", section: "§1.2", difficulty: diff,
        title: "4D fractional orthogonality (find c)",
        ruleBadge: "Extreme · 4D Fractional u · w = 0",
        prompt: `Find the exact rational value of c so that u = (${uPart[0].toStr()}, ${uPart[1].toStr()}, ${uPart[2].toStr()}, c)ᵀ ∈ ℝ⁴ is perpendicular to w.`,
        given: [{ type: "vector", label: "w", data: w }],
        answerType: "scalar",
        answerLabel: "c",
        expected: cVal,
        hint: "Set u · w = 0 across all 4 coordinates and solve the exact fraction for c.",
        explanation: `First 3 terms sum to ${partialDot.toStr()}, so (${w[3].toStr()})c = ${partialDot.neg().toStr()} ⇒ c = ${cVal.toStr()}.`,
        solverPayload: null,
      };
    }

    // HARD: 65% Normal vector w ⊥ u and w ⊥ v (Midterm 2024 II.3–4 / Model Test 3 Q1b), 35% Unit-cube / parallelogram MCQ
    if (Math.random() < 0.65) {
      for (let t = 0; t < 50; t++) {
        const u = [Frac.of(randNonZero(-2, 3)), Frac.of(randInt(-2, 3)), Frac.of(randNonZero(-2, 3))];
        const v = [Frac.of(randInt(-2, 3)), Frac.of(randNonZero(-2, 3)), Frac.of(randInt(-2, 3))];
        // Cross product u x v
        const nx = u[1].mul(v[2]).sub(u[2].mul(v[1]));
        const ny = u[2].mul(v[0]).sub(u[0].mul(v[2]));
        const nz = u[0].mul(v[1]).sub(u[1].mul(v[0]));
        if (nx.isZero() && ny.isZero() && nz.isZero()) continue;
        const nClean = scaleCleanIntVec([nx, ny, nz]);
        if (nClean.some(x => x.abs().n > 12n)) continue;
        return {
          genId: "vec_ortho", topic: "vectors", section: "§1.2", difficulty: diff,
          title: "Normal vector perpendicular to u and v",
          ruleBadge: "Midterm 2024 & Model Test 3 · Plane Normal w ⊥ u, v",
          prompt: "Find ANY non-zero vector w ∈ ℝ³ perpendicular to BOTH u and v (a normal vector to the plane spanned by u and v). Any non-zero scalar multiple is accepted!",
          promptClean: "Find ANY non-zero vector w ∈ ℝ³ perpendicular to BOTH u and v.",
          given: [{ type: "vector", label: "u", data: u }, { type: "vector", label: "v", data: v }],
          answerType: "vector",
          answerLabel: "w",
          expected: nClean,
          orthoTargets: [u, v],
          hint: "Solve the 2×3 homogeneous system [uᵀ; vᵀ]w = 0 (find the nullspace vector), or take the cross product u × v!",
          explanation: `Solving u · w = 0 and v · w = 0 (or taking u × v) gives w = (${nClean.map(x => x.toStr()).join(", ")})ᵀ (and any non-zero multiple c·w). Note: the plane equation is (${nClean[0].toStr()})x + (${nClean[1].toStr()})y + (${nClean[2].toStr()})z = 0.`,
          solverPayload: { mode: "subspaces", subA: [u, v] },
        };
      }
    }

    // Unit-cube / parallelogram law MCQ (Model Test 3 Q1a, Q1c)
    const hardMcq = pick([
      {
        prompt: "In a unit cube, what is cos θ between the main diagonal (1, 1, 1)ᵀ and an edge (1, 0, 0)ᵀ?",
        correct: "1 / √3",
        wrong: ["1 / √2", "√(2/3)", "1 / 3"],
        hint: "Use cos θ = (u · v) / (‖u‖ ‖v‖) with ‖(1,1,1)‖ = √3 and ‖(1,0,0)‖ = 1.",
        explanation: "u · v = 1, ‖u‖ = √3, ‖v‖ = 1 ⇒ cos θ = 1 / √3.",
      },
      {
        prompt: "In a unit cube, what is cos θ between the main diagonal (1, 1, 1)ᵀ and a face diagonal (1, 1, 0)ᵀ?",
        correct: "√(2/3)",
        wrong: ["1 / √3", "1 / √2", "2 / 3"],
        hint: "u · v = 1 + 1 + 0 = 2, ‖u‖ = √3, ‖v‖ = √2.",
        explanation: "cos θ = 2 / (√3 · √2) = √2 / √3 = √(2/3).",
      },
      {
        prompt: "By the Parallelogram Law, for ANY two vectors u and v, what does ‖u + v‖² + ‖u − v‖² always equal?",
        correct: "2‖u‖² + 2‖v‖²",
        wrong: ["‖u‖² + ‖v‖²", "4(u · v)", "2‖u‖² − 2‖v‖²"],
        hint: "Expand ‖u + v‖² = ‖u‖² + 2u·v + ‖v‖² and ‖u − v‖² = ‖u‖² − 2u·v + ‖v‖² and add them!",
        explanation: "The +2(u · v) and −2(u · v) cross terms cancel identically, leaving 2‖u‖² + 2‖v‖².",
      },
    ]);
    return {
      genId: "vec_ortho", topic: "vectors", section: "§1.2", difficulty: diff,
      title: "Geometry & inner product identity",
      ruleBadge: "Model Test 3 · Unit Cube & Parallelogram Law",
      prompt: hardMcq.prompt,
      given: [],
      answerType: "choice",
      choices: shuffle([hardMcq.correct, ...hardMcq.wrong]).map(lbl => ({ id: lbl, label: lbl })),
      expected: hardMcq.correct,
      hint: hardMcq.hint,
      explanation: hardMcq.explanation,
      solverPayload: null,
    };
  }

  function buildVerifiedMatPoly(diff = "normal") {
    if (diff === "easy") {
      // Quadratic f(A) = A^2 + bA + cI on small 2x2 (tests + cI constant term!)
      const A = fromRaw([[randInt(-2, 2), randNonZero(-2, 2)], [randNonZero(-2, 2), randInt(-2, 2)]]);
      const b = randNonZero(-2, 2);
      const c = randNonZero(-3, 3);
      const polyStr = fmtPolyExpr([c, b, 1], "x");
      const matStr = fmtPolyExpr([c, b, 1], "A").replace(/([+−-])\s*1$/, "$1 I").replace(/([+−-]\s*\d+)$/, "$1I");
      const res = evalMatPoly(A, [Frac.of(c), Frac.of(b), Frac.ONE]);
      return {
        genId: "mat_poly", topic: "algebra", section: "§2.4", difficulty: diff,
        title: "Quadratic matrix polynomial f(A)",
        ruleBadge: "Midterm 2025 · Matrix Polynomial f(A)",
        prompt: `Given f(x) = ${polyStr}, compute the exact 2×2 matrix f(A). (Remember: the constant term ${c} becomes ${c === 1 ? "I" : (c === -1 ? "−I" : `${c}I`)}, NOT adding ${c} to every entry!)`,
        promptClean: `Given f(x) = ${polyStr}, compute the exact 2×2 matrix f(A).`,
        given: [{ type: "matrix", label: "A", data: A }],
        answerType: "matrix",
        answerLabel: "f(A)",
        expected: res,
        hint: `Compute A² = A·A first, then combine A² + (${b})A + (${c})I where I is the 2×2 identity matrix.`,
        explanation: `Evaluated f(A) = ${matStr} using A² + (${b})A + (${c})I (constant term scales ONLY the diagonal via I).`,
        solverPayload: { mode: "operations", opA: A, opB: A },
      };
    }

    if (diff === "normal") {
      if (Math.random() < 0.5) {
        // Model Test 1 Q2(2): Cubic polynomial f(A) = A^3 + bA^2 + cA + dI on clean 2x2
        const A = Math.random() < 0.5
          ? fromRaw([[1, pick([-2, -1, 1, 2])], [pick([-1, 1]), pick([0, 1, -1])]])
          : fromRaw([[1, 2], [-2, 1]]);
        const b = pick([-2, -1, 1]);
        const c = pick([-1, 1, 2]);
        const d = pick([-2, -1, 1, 2, 3]);
        const polyStr = fmtPolyExpr([d, c, b, 1], "x");
        const res = evalMatPoly(A, [Frac.of(d), Frac.of(c), Frac.of(b), Frac.ONE]);
        return {
          genId: "mat_poly", topic: "algebra", section: "§2.4", difficulty: diff,
          title: "Cubic matrix polynomial f(A)",
          ruleBadge: "Model Test 1 · Cubic f(A) = A³ + bA² + cA + dI",
          prompt: `Compute the exact 2×2 matrix f(A) for f(x) = ${polyStr}.`,
          given: [{ type: "matrix", label: "A", data: A }],
          answerType: "matrix",
          answerLabel: "f(A)",
          expected: res,
          hint: "Compute A² = A·A, then A³ = A²·A, then add A³ + bA² + cA + dI (constant term d multiplies I!).",
          explanation: `Computed A², A³, and exact combination f(A) = A³ + (${b})A² + (${c})A + (${d})I.`,
          solverPayload: { mode: "operations", opA: A, opB: A },
        };
      }
      // Model Test 2 Q2(2a): High power A^n of shear (2x2) or upper-unitriangular (3x3)
      if (Math.random() < 0.5) {
        const k = randNonZero(-3, 3);
        const upper = Math.random() < 0.5;
        const nPow = pick([8, 10, 12, 15]);
        const A = upper ? fromRaw([[1, k], [0, 1]]) : fromRaw([[1, 0], [k, 1]]);
        const An = pow(A, nPow);
        return {
          genId: "mat_poly", topic: "algebra", section: "§2.4", difficulty: diff,
          title: `Shear matrix power A^${nPow}`,
          ruleBadge: `Powers · Shear Pattern A^${nPow}`,
          prompt: `Spot the pattern from A² and A³ to compute the exact matrix A^${nPow} (do NOT multiply ${nPow} times!).`,
          promptClean: `Compute the exact 2×2 matrix A^${nPow}.`,
          given: [{ type: "matrix", label: "A", data: A }],
          answerType: "matrix",
          answerLabel: `A^${nPow}`,
          expected: An,
          hint: `Write A = I + N where N² = 0! By binomial expansion, (I + N)^${nPow} = I + ${nPow}N.`,
          explanation: `Since A = I + N with N² = 0, A^n = I + nN, so the off-diagonal entry is ${nPow}·(${k}) = ${nPow * k}.`,
          solverPayload: { mode: "operations", opA: A, opB: A },
        };
      }
      const k = pick([-1, 1, 2]);
      const nPow = pick([5, 6, 8, 10]);
      const A = fromRaw([[1, k, 0], [0, 1, k], [0, 0, 1]]);
      const An = pow(A, nPow);
      const topRight = (nPow * (nPow - 1) / 2) * k * k;
      return {
        genId: "mat_poly", topic: "algebra", section: "§2.4", difficulty: diff,
        title: `3×3 Jordan power A^${nPow}`,
        ruleBadge: `Model Test 2 · Nilpotent Trick (I + N)^${nPow}`,
        prompt: `Find the pattern for Aⁿ and compute the exact 3×3 matrix A^${nPow}.`,
        promptClean: `Compute the exact 3×3 matrix A^${nPow}.`,
        given: [{ type: "matrix", label: "A", data: A }],
        answerType: "matrix",
        answerLabel: `A^${nPow}`,
        expected: An,
        hint: `Write A = I + N. Notice N³ = 0! So (I + N)^n = I + nN + [n(n−1)/2] N².`,
        explanation: `A = I + N with N³ = 0 ⇒ A^${nPow} = I + ${nPow}N + (${nPow * (nPow - 1) / 2})N². Superdiagonal = ${nPow * k}, top-right = ${topRight}.`,
        solverPayload: { mode: "operations", opA: A, opB: A },
      };
    }

    // EXTREME mat_poly: J^12 / J^14 OR 3x3 cubic f(A) OR 3x3 nilpotent (I + N)^8
    if (diff === "extreme") {
      const eMode = pick(["rot_extreme", "nilp3_extreme", "cubic3_extreme"]);
      if (eMode === "rot_extreme") {
        const sign = pick([1, -1]);
        const J = fromRaw([[1, -sign], [sign, 1]]);
        const nPow = pick([12, 14]);
        const Jn = pow(J, nPow);
        return {
          genId: "mat_poly", topic: "algebra", section: "§2.4", difficulty: diff,
          title: `Extreme rotation power J^${nPow}`,
          ruleBadge: `Extreme · J⁴ = −4I ⇒ J^${nPow}`,
          prompt: `Use J² and J⁴ = −4I to compute the exact 2×2 matrix J^${nPow}.`,
          promptClean: `Compute the exact 2×2 matrix J^${nPow}.`,
          given: [{ type: "matrix", label: "J", data: J }],
          answerType: "matrix",
          answerLabel: `J^${nPow}`,
          expected: Jn,
          hint: `J⁴ = −4I ⇒ J^12 = (−4)³ I = −64I, and J^14 = J^12 · J²!`,
          explanation: `Using J⁴ = −4I collapses J^${nPow} cleanly in two steps.`,
          solverPayload: { mode: "operations", opA: J, opB: J },
        };
      }
      if (eMode === "nilp3_extreme") {
        const a = randNonZero(-2, 2), b = randNonZero(-2, 2), c = randNonZero(-2, 2);
        const N = fromRaw([[0, a, b], [0, 0, c], [0, 0, 0]]);
        const k = pick([6, 8, 10]);
        const res = pow(add(eye(3), N), k);
        return {
          genId: "mat_poly", topic: "algebra", section: "§2.4", difficulty: diff,
          title: `3×3 Nilpotent binomial (I + N)^${k}`,
          ruleBadge: `Extreme · Nilpotent N³ = 0`,
          prompt: `Notice N³ = 0. Use the binomial expansion to compute the exact 3×3 matrix (I + N)^${k}.`,
          promptClean: `Compute the exact 3×3 matrix (I + N)^${k}.`,
          given: [{ type: "matrix", label: "N", data: N }],
          answerType: "matrix",
          answerLabel: `(I + N)^${k}`,
          expected: res,
          hint: `Because N³ = 0, (I + N)^${k} = I + ${k}N + [${k}·${k - 1}/2]N²!`,
          explanation: `N² has only a single non-zero top-right entry (${a * c}); combining I + ${k}N + ${k * (k - 1) / 2}N² gives the exact result.`,
          solverPayload: { mode: "operations", opA: N, opB: N },
        };
      }
      const A = fromRaw([[1, randNonZero(-1, 1), 0], [0, -1, randNonZero(-1, 1)], [1, 0, 1]]);
      const b = pick([-2, -1, 1]), c = pick([-2, 1, 2]), d = pick([-3, -1, 2, 3]);
      const polyStr = fmtPolyExpr([d, c, b, 1], "x");
      const res = evalMatPoly(A, [Frac.of(d), Frac.of(c), Frac.of(b), Frac.ONE]);
      return {
        genId: "mat_poly", topic: "algebra", section: "§2.4", difficulty: diff,
        title: "3×3 Cubic matrix polynomial f(A)",
        ruleBadge: "Extreme · 3×3 Cubic f(A)",
        prompt: `Compute the exact 3×3 matrix f(A) for f(x) = ${polyStr} (remember: constant ${d} becomes ${d === 1 ? "I" : (d === -1 ? "−I" : `${d}I`)}!).`,
        promptClean: `Compute the exact 3×3 matrix f(A) for f(x) = ${polyStr}.`,
        given: [{ type: "matrix", label: "A", data: A }],
        answerType: "matrix",
        answerLabel: "f(A)",
        expected: res,
        hint: "Compute A² = A·A, then A³ = A²·A, then combine A³ + bA² + cA + dI.",
        explanation: `Evaluated f(A) = A³ + (${b})A² + (${c})A + (${d})I exactly on the 3×3 matrix A.`,
        solverPayload: { mode: "operations", opA: A, opB: A },
      };
    }

    // HARD (Model Test 3 Q2): Rank-1 A^k / (I+A)^m OR Scaled Rotation J^k / f(J)
    const hMode = pick(["rank1_pow", "rank1_binom", "rot_pow", "rot_poly"]);
    if (hMode === "rank1_pow" || hMode === "rank1_binom") {
      // Build rank-1 3x3 A = u v^T with trace t = v^T u in {1, 2, -2} (Model Test 3 Q2(1)!)
      const banks = [
        { u: [1, 2, -1], v: [3, 1, 2], t: 3 },   // Exact Model Test 3 Q2(1)! (Wait: 3+2-2=3)
        { u: [1, 1, -1], v: [2, 1, 1], t: 2 },   // t = 2 -> A^2 = 2A
        { u: [1, -1, 1], v: [1, -1, 0], t: 2 },  // t = 2 -> A^2 = 2A
        { u: [1, 2, 1], v: [1, 1, -2], t: 1 },   // t = 1 -> A^2 = A (idempotent!)
        { u: [2, -1, 1], v: [1, 1, 0], t: 1 },   // t = 1 -> A^2 = A
      ];
      const b = hMode === "rank1_binom" ? pick(banks.filter(x => x.t <= 2)) : pick(banks);
      const A = b.u.map(ui => b.v.map(vj => Frac.of(ui * vj)));
      if (hMode === "rank1_pow") {
        const nPow = b.t === 1 ? pick([8, 10, 12]) : (b.t === 2 ? pick([4, 5]) : 4);
        const An = pow(A, nPow);
        const factor = Math.pow(b.t, nPow - 1);
        return {
          genId: "mat_poly", topic: "algebra", section: "§2.4", difficulty: diff,
          title: `Rank-1 high power A^${nPow}`,
          ruleBadge: `Model Test 3 · Rank-1 Trick A² = (${b.t})A`,
          prompt: `Compute A² first to spot the rank-1 pattern, then find the exact 3×3 matrix A^${nPow}.`,
          promptClean: `Compute the exact 3×3 matrix A^${nPow}.`,
          given: [{ type: "matrix", label: "A", data: A }],
          answerType: "matrix",
          answerLabel: `A^${nPow}`,
          expected: An,
          hint: `Notice every row of A is a multiple of one vector (rank 1), so A² = (trace A)·A = ${b.t}A! Therefore A^n = (${b.t})^(n−1)·A.`,
          explanation: `Since A = uvᵀ has trace ${b.t}, A² = ${b.t}A ⇒ A^${nPow} = ${b.t}^${nPow - 1}·A = ${factor}A.`,
          solverPayload: { mode: "operations", opA: A, opB: A },
        };
      }
      // (I + A)^m using A^2 = tA
      const mPow = b.t === 1 ? pick([4, 5]) : 3;
      const IpA = add(eye(3), A);
      const res = pow(IpA, mPow);
      const coeff = (Math.pow(1 + b.t, mPow) - 1) / b.t;
      return {
        genId: "mat_poly", topic: "algebra", section: "§2.4", difficulty: diff,
        title: `Rank-1 binomial power (I + A)^${mPow}`,
        ruleBadge: `Model Test 3 · (I + A)^${mPow} Shortcut`,
        prompt: `Compute A² first, then use the binomial shortcut to find the exact 3×3 matrix (I + A)^${mPow}.`,
        promptClean: `Compute the exact 3×3 matrix (I + A)^${mPow}.`,
        given: [{ type: "matrix", label: "A", data: A }],
        answerType: "matrix",
        answerLabel: `(I + A)^${mPow}`,
        expected: res,
        hint: `Since A² = ${b.t}A, every higher power A^k = ${b.t}^(k−1)·A! So (I + A)^${mPow} = I + [(1 + ${b.t})^${mPow} − 1]/${b.t} · A = I + ${coeff}A.`,
        explanation: `Because A² = ${b.t}A, (I + A)^${mPow} collapses to I + ${coeff}A.`,
        solverPayload: { mode: "operations", opA: A, opB: A },
      };
    }

    // Scaled 45-deg rotation J = [[1, -1], [1, 1]] (Model Test 3 Q2(2)!)
    const sign = pick([1, -1]);
    const J = fromRaw([[1, -sign], [sign, 1]]);
    if (hMode === "rot_pow") {
      const nPow = pick([6, 8, 10]);
      const Jn = pow(J, nPow);
      return {
        genId: "mat_poly", topic: "algebra", section: "§2.4", difficulty: diff,
        title: `Scaled rotation power J^${nPow}`,
        ruleBadge: `Model Test 3 · J⁴ = −4I Shortcut`,
        prompt: `Compute J² and J⁴ first, then find the exact 2×2 matrix J^${nPow}.`,
        promptClean: `Compute the exact 2×2 matrix J^${nPow}.`,
        given: [{ type: "matrix", label: "J", data: J }],
        answerType: "matrix",
        answerLabel: `J^${nPow}`,
        expected: Jn,
        hint: `Compute J² = [[0, ${-2 * sign}], [${2 * sign}, 0]], then J⁴ = −4I! Break J^${nPow} into powers of J⁴ and J².`,
        explanation: `J² = [[0, ${-2 * sign}], [${2 * sign}, 0]] and J⁴ = −4I, giving J^${nPow} instantly without multiplying ${nPow} times.`,
        solverPayload: { mode: "operations", opA: J, opB: J },
      };
    }
    const c2 = pick([-2, -1, 1, 2]);
    const c0 = pick([-3, -1, 2, 3, 5]);
    const polyStr = fmtPolyExpr([c0, 0, c2, 0, 1], "x");
    const res = evalMatPoly(J, [Frac.of(c0), Frac.ZERO, Frac.of(c2), Frac.ZERO, Frac.ONE]);
    return {
      genId: "mat_poly", topic: "algebra", section: "§2.4", difficulty: diff,
      title: "Quartic polynomial f(J)",
      ruleBadge: "Model Test 3 · f(J) via J⁴ = −4I",
      prompt: `Given f(x) = ${polyStr}, compute the exact 2×2 matrix f(J).`,
      given: [{ type: "matrix", label: "J", data: J }],
      answerType: "matrix",
      answerLabel: "f(J)",
      expected: res,
      hint: `Compute J² = [[0, ${-2 * sign}], [${2 * sign}, 0]] and J⁴ = −4I, then plug into f(J) = J⁴ + (${c2})J² + (${c0})I!`,
      explanation: `Using J⁴ = −4I, the diagonal entries are −4 + (${c0}) = ${c0 - 4} and the off-diagonals come purely from (${c2})J².`,
      solverPayload: { mode: "operations", opA: J, opB: J },
    };
  }

  function buildVerifiedInvEq(diff = "normal") {
    if (diff === "easy") {
      if (Math.random() < 0.5) {
        // Model Test 2 Q4(2): Given Q^-1 and b, solve Qx = b via x = Q^-1 b
        const { A: Q, inverse: Qinv } = buildVerifiedInverse(3, "easy");
        const b = [Frac.of(randInt(-3, 4)), Frac.of(randInt(-3, 4)), Frac.of(randInt(-3, 4))];
        const x = mulVec(Qinv, b);
        return {
          genId: "inv_eq", topic: "inverse", section: "§2.5", difficulty: diff,
          title: "Solve Qx = b using Q⁻¹",
          ruleBadge: "Model Test 2 · x = Q⁻¹b",
          prompt: "You are already given the inverse Q⁻¹ below. Use it directly to solve Qx = b for x (no elimination needed!).",
          promptClean: "Given Q⁻¹ and b below, solve Qx = b for x.",
          given: [{ type: "matrix", label: "Q⁻¹", data: Qinv }, { type: "vector", label: "b", data: b }],
          answerType: "vector",
          answerLabel: "x",
          expected: x,
          hint: "Multiply both sides of Qx = b on the left by Q⁻¹: x = Q⁻¹ b.",
          explanation: `x = Q⁻¹ b = (${x.map(v => v.toStr()).join(", ")})ᵀ (verified Qx = b).`,
          solverPayload: { mode: "inverse", A: Q },
        };
      }
      // Solve AX = B for 2x2 matrix X = A^-1 B
      const { A, inverse: Ainv } = buildVerifiedInverse(2, "easy");
      const B = fromRaw([[randInt(-3, 3), randInt(-3, 3)], [randInt(-3, 3), randInt(-3, 3)]]);
      const X = mul(Ainv, B);
      return {
        genId: "inv_eq", topic: "inverse", section: "§2.5", difficulty: diff,
        title: "Solve matrix equation AX = B",
        ruleBadge: "Inverses · X = A⁻¹B (2×2)",
        prompt: "Solve the matrix equation AX = B for the exact 2×2 matrix X.",
        given: [{ type: "matrix", label: "A", data: A }, { type: "matrix", label: "B", data: B }],
        answerType: "matrix",
        answerLabel: "X",
        expected: X,
        hint: "Invert A first, then multiply on the LEFT: X = A⁻¹ B (remember order matters: A⁻¹ B ≠ B A⁻¹!).",
        explanation: `Computed A⁻¹ and multiplied X = A⁻¹ B (verified AX = B identically).`,
        solverPayload: { mode: "inverse", A },
      };
    }

    if (diff === "normal") {
      // Model Test 3 Q4(2) (2x2): Solve AX = A + kX => (A - kI)X = A => X = (A - kI)^-1 A
      const { A: M, inverse: Minv } = buildVerifiedInverse(2, "easy");
      const k = pick([-2, -1, 2, 3]);
      const A = add(M, scaleMat(eye(2), Frac.of(k)));
      const X = mul(Minv, A);
      const kStr = k < 0 ? (k === -1 ? " − X" : ` − ${Math.abs(k)}X`) : (k === 1 ? " + X" : ` + ${k}X`);
      const mLabel = k < 0 ? (k === -1 ? "A + I" : `A + ${Math.abs(k)}I`) : (k === 1 ? "A − I" : `A − ${k}I`);
      return {
        genId: "inv_eq", topic: "inverse", section: "§2.5", difficulty: diff,
        title: `Matrix equation AX = A${kStr}`,
        ruleBadge: "Model Test 3 · Factor (A − kI)X = A (2×2)",
        prompt: `Solve the matrix equation AX = A${kStr} for the exact 2×2 matrix X.`,
        given: [{ type: "matrix", label: "A", data: A }],
        answerType: "matrix",
        answerLabel: "X",
        expected: X,
        hint: `Move the X term to the left and factor: (${mLabel})X = A ⇒ X = (${mLabel})⁻¹ A! (Don't forget the identity matrix I when factoring!)`,
        explanation: `(${mLabel})X = A with det(${mLabel}) = ${det(M).toStr()} ≠ 0 ⇒ X = (${mLabel})⁻¹ A (verified AX = A${kStr}).`,
        solverPayload: { mode: "inverse", A: M },
      };
    }

    // EXTREME inv_eq: 3x3 AX = B + kX with non-trivial B & fractions, OR cubic polynomial inverse proof
    if (diff === "extreme") {
      if (Math.random() < 0.6) {
        const { A: M, inverse: Minv } = buildVerifiedInverse(3, "hard");
        const k = pick([-2, -1, 2]);
        const A = add(M, scaleMat(eye(3), Frac.of(k)));
        const B = fromRaw([[randInt(-2, 2), randInt(-2, 2), randInt(-2, 2)], [randInt(-2, 2), randInt(-2, 2), randInt(-2, 2)], [randInt(-2, 2), randInt(-2, 2), randInt(-2, 2)]]);
        const X = mul(Minv, B);
        const kStr = k < 0 ? (k === -1 ? " − X" : ` − ${Math.abs(k)}X`) : (k === 1 ? " + X" : ` + ${k}X`);
        const mLabel = k < 0 ? (k === -1 ? "A + I" : `A + ${Math.abs(k)}I`) : (k === 1 ? "A − I" : `A − ${k}I`);
        return {
          genId: "inv_eq", topic: "inverse", section: "§2.5", difficulty: diff,
          title: `Extreme 3×3 equation AX = B${kStr}`,
          ruleBadge: "Extreme · 3×3 Fractional (A − kI)X = B",
          prompt: `Solve the 3×3 matrix equation AX = B${kStr} for the exact 3×3 matrix X (fractions expected!).`,
          promptClean: `Solve the 3×3 matrix equation AX = B${kStr} for the exact 3×3 matrix X.`,
          given: [{ type: "matrix", label: "A", data: A }, { type: "matrix", label: "B", data: B }],
          answerType: "matrix",
          answerLabel: "X",
          expected: X,
          hint: `Factor (${mLabel})X = B ⇒ X = (${mLabel})⁻¹B. Reduce [${mLabel} | B] → [I | X] via Gauss-Jordan!`,
          explanation: `det(${mLabel}) = ${det(M).toStr()} ≠ 0 ⇒ X = (${mLabel})⁻¹B verified identically.`,
          solverPayload: { mode: "inverse", A: M },
        };
      }
      const cubicBank = [
        {
          prompt: "Let A be a square matrix satisfying A³ − 2A + 3I = 0. What is the exact formula for A⁻¹ in terms of A and I?",
          correct: "(1/3)(2I − A²)",
          wrong: ["(1/3)(A² − 2I)", "3(2I − A²)", "(1/2)(A² + 3I)"],
          hint: "Move 3I to the right: 2A − A³ = 3I, then factor out A: A · [(1/3)(2I − A²)] = I!",
          explanation: "2A − A³ = 3I ⇒ A · (1/3)(2I − A²) = I ⇒ A⁻¹ = (1/3)(2I − A²).",
        },
        {
          prompt: "Let A satisfy A³ + A² − 2A − 4I = 0. What is A⁻¹ in terms of A and I?",
          correct: "(1/4)(A² + A − 2I)",
          wrong: ["(1/4)(2I − A − A²)", "4(A² + A − 2I)", "(1/2)(A² + A − 4I)"],
          hint: "Move 4I right: A(A² + A − 2I) = 4I, then divide both sides by 4!",
          explanation: "A · [(1/4)(A² + A − 2I)] = I ⇒ A⁻¹ = (1/4)(A² + A − 2I).",
        },
      ];
      const cm = pick(cubicBank);
      return {
        genId: "inv_eq", topic: "inverse", section: "§2.5", difficulty: diff,
        title: "Cubic polynomial inverse identity",
        ruleBadge: "Extreme · Cubic Algebraic Inverse Proof",
        prompt: cm.prompt,
        given: [],
        answerType: "choice",
        choices: shuffle([cm.correct, ...cm.wrong]).map(lbl => ({ id: lbl, label: lbl })),
        expected: cm.correct,
        hint: cm.hint,
        explanation: cm.explanation,
        solverPayload: null,
      };
    }

    // HARD: 55% 3x3 AX = A + kX (exact Model Test 3 Q4(2)!), 45% Polynomial/Nilpotent Inverse Proofs (Model Test 3 Q6a-b!)
    if (Math.random() < 0.55) {
      const { A: M, inverse: Minv } = buildVerifiedInverse(3, "easy");
      const k = pick([-1, 1, 2]);
      const A = add(M, scaleMat(eye(3), Frac.of(k)));
      const X = mul(Minv, A);
      const kStr = k < 0 ? (k === -1 ? " − X" : ` − ${Math.abs(k)}X`) : (k === 1 ? " + X" : ` + ${k}X`);
      const mLabel = k < 0 ? (k === -1 ? "A + I" : `A + ${Math.abs(k)}I`) : (k === 1 ? "A − I" : `A − ${k}I`);
      return {
        genId: "inv_eq", topic: "inverse", section: "§2.5", difficulty: diff,
        title: `3×3 Matrix equation AX = A${kStr}`,
        ruleBadge: "Model Test 3 · Factor (A − kI)X = A (3×3)",
        prompt: `Solve the 3×3 matrix equation AX = A${kStr} for the exact 3×3 matrix X.`,
        given: [{ type: "matrix", label: "A", data: A }],
        answerType: "matrix",
        answerLabel: "X",
        expected: X,
        hint: `Factor (${mLabel})X = A ⇒ X = (${mLabel})⁻¹ A. You can compute (${mLabel})⁻¹ A directly by reducing [${mLabel} | A] → [I | X]!`,
        explanation: `Factoring gives (${mLabel})X = A with det(${mLabel}) = ${det(M).toStr()} ≠ 0 ⇒ X = (${mLabel})⁻¹ A (verified AX = A${kStr}).`,
        solverPayload: { mode: "inverse", A: M },
      };
    }

    // Polynomial & Nilpotent Inverse Proofs MCQ (Model Test 3 Q6a-b)
    const polyBank = [
      {
        prompt: "Let A be a square matrix satisfying A² − A − 2I = 0. What is the exact formula for A⁻¹ in terms of A and I?",
        correct: "(1/2)(A − I)",
        wrong: ["(1/2)(I − A)", "A − I", "2(A − I)"],
        hint: "Move 2I to the right: A² − A = 2I, then factor out A: A · [(1/2)(A − I)] = I!",
        explanation: "A² − A = 2I ⇒ A · (1/2)(A − I) = I ⇒ A⁻¹ = (1/2)(A − I).",
      },
      {
        prompt: "Let A be a square matrix satisfying A² − A − 2I = 0. What is (A − I)⁻¹ in terms of A and I?",
        correct: "(1/2)A",
        wrong: ["2A", "(1/2)(A − 2I)", "A + I"],
        hint: "Rewrite as (A − I)A = 2I and divide both sides by 2!",
        explanation: "A(A − I) = 2I ⇒ (A − I) · [(1/2)A] = I ⇒ (A − I)⁻¹ = (1/2)A.",
      },
      {
        prompt: "Let A satisfy A² + 3A − 4I = 0. What is A⁻¹ in terms of A and I?",
        correct: "(1/4)(A + 3I)",
        wrong: ["(1/4)(A − 3I)", "4(A + 3I)", "(1/3)(4I − A)"],
        hint: "Rewrite as A(A + 3I) = 4I, then divide by 4!",
        explanation: "A · [(1/4)(A + 3I)] = I ⇒ A⁻¹ = (1/4)(A + 3I).",
      },
      {
        prompt: "Let A satisfy A² − 2A − 3I = 0. What is (A − 3I)⁻¹? Wait — careful! Factor A² − 2A − 3I = 0 first: what is (A − I)⁻¹?",
        promptClean: "Let A satisfy A² − 2A − 3I = 0. What is (A − I)⁻¹ in terms of A and I?",
        correct: "(1/4)(A − I)",
        wrong: ["(1/3)(A − 2I)", "(1/2)(A − I)", "(A − I) is always singular"],
        hint: "Complete the square: (A − I)² = A² − 2A + I = 4I!",
        explanation: "Since A² − 2A = 3I, adding I gives (A − I)² = 4I ⇒ (A − I) · [(1/4)(A − I)] = I ⇒ (A − I)⁻¹ = (1/4)(A − I).",
      },
      {
        prompt: "Let N be a nilpotent square matrix with N³ = 0. What is the exact inverse (I − N)⁻¹?",
        correct: "I + N + N²",
        wrong: ["I − N + N²", "I + N", "I − N is NOT invertible"],
        hint: "Multiply (I − N)(I + N + N²) — it telescopes to I − N³!",
        explanation: "(I − N)(I + N + N²) = I − N³ = I − 0 = I ⇒ (I − N)⁻¹ = I + N + N².",
      },
      {
        prompt: "Let N be a nilpotent square matrix with N⁴ = 0. What is the exact inverse (I + N)⁻¹?",
        correct: "I − N + N² − N³",
        wrong: ["I + N + N² + N³", "I − N − N² − N³", "I + N is NOT invertible"],
        hint: "Use the alternating telescoping product (I + N)(I − N + N² − N³) = I − N⁴!",
        explanation: "(I + N)(I − N + N² − N³) = I − N⁴ = I ⇒ (I + N)⁻¹ = I − N + N² − N³.",
      },
    ];
    const pm = pick(polyBank);
    return {
      genId: "inv_eq", topic: "inverse", section: "§2.5", difficulty: diff,
      title: "Polynomial & nilpotent inverse identity",
      ruleBadge: "Model Test 3 · Algebraic Inverse Proof",
      prompt: pm.prompt,
      promptClean: pm.promptClean,
      given: [],
      answerType: "choice",
      choices: shuffle([pm.correct, ...pm.wrong]).map(lbl => ({ id: lbl, label: lbl })),
      expected: pm.correct,
      hint: pm.hint,
      explanation: pm.explanation,
      solverPayload: null,
    };
  }

  function makeQuestion(genId, difficulty) {
    const diff = normalizeDiff(difficulty);

    if (genId === "vec_ortho") return buildVerifiedVecOrtho(diff);
    if (genId === "mat_poly") return buildVerifiedMatPoly(diff);
    if (genId === "inv_eq") return buildVerifiedInvEq(diff);

    if (genId === "vec_dot") {
      const dim = diff === "easy" ? 2 : (diff === "extreme" ? 4 : 3);
      const lim = diff === "easy" ? 4 : diff === "normal" ? 5 : (diff === "extreme" ? 7 : 6);
      const u = Array.from({ length: dim }, () => Frac.of(randInt(-lim, lim)));
      const v = Array.from({ length: dim }, () => Frac.of(randInt(-lim, lim)));
      if (diff === "hard" || diff === "extreme") {
        u[0] = new Frac(BigInt(randNonZero(-5, 5)), 2n);
        v[1] = new Frac(BigInt(randNonZero(-5, 5)), 2n);
        if (diff === "extreme") {
          u[2] = new Frac(BigInt(randNonZero(-5, 5)), 3n);
          v[3] = new Frac(BigInt(randNonZero(-5, 5)), 3n);
        }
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
      const dim = diff === "easy" ? 2 : (diff === "extreme" ? 4 : 3);
      const lim = diff === "easy" ? 3 : (diff === "extreme" ? 5 : 4);
      const u = Array.from({ length: dim }, () => Frac.of(randInt(-lim, lim)));
      const v = Array.from({ length: dim }, () => Frac.of(randInt(-lim, lim)));
      const c1 = (diff === "hard" || diff === "extreme") ? new Frac(BigInt(randNonZero(-3, 3)), 2n) : Frac.of(randNonZero(-3, 3));
      const c2 = (diff === "hard" || diff === "extreme") ? new Frac(BigInt(randNonZero(-3, 3)), BigInt(pick([2, 3]))) : Frac.of(randNonZero(-3, 3));
      if (diff === "extreme") {
        u[0] = new Frac(BigInt(randNonZero(-5, 5)), 2n);
        v[dim - 1] = new Frac(BigInt(randNonZero(-5, 5)), 3n);
      }
      const va = analyzeVectors(u, v, c1, c2);
      const absC2 = c2.abs();
      const fmtC2 = absC2.d > 1n ? `(${absC2.toStr()})` : absC2.toStr();
      const sign2 = c2.isNeg() ? ` − ${fmtC2}` : ` + ${fmtC2}`;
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
      if (diff === "hard" || diff === "extreme") {
        for (let t = 0; t < 50; t++) {
          const O = diff === "extreme"
            ? [Frac.of(randNonZero(-2, 3)), new Frac(BigInt(randNonZero(-3, 3)), 2n), Frac.of(randNonZero(-2, 3))]
            : [Frac.of(randInt(-1, 2)), Frac.of(randInt(-1, 2)), Frac.of(randInt(-1, 2))];
          const e1 = [Frac.of(randInt(1, 3)), Frac.of(randNonZero(-2, 2)), diff === "extreme" ? Frac.of(randNonZero(-2, 2)) : Frac.ZERO];
          const e2 = [Frac.of(randNonZero(-2, 2)), Frac.of(randInt(1, 3)), Frac.of(randNonZero(-2, 2))];
          const e3 = [diff === "extreme" ? Frac.of(randNonZero(-2, 2)) : Frac.ZERO, Frac.of(randNonZero(-2, 2)), Frac.of(randInt(1, 3))];
          const a = e1.map((x, i) => x.add(O[i]));
          const b = e2.map((x, i) => x.add(O[i]));
          const c = e3.map((x, i) => x.add(O[i]));
          const bx = boxVolume(O, a, b, c);
          if (!bx.coplanar && Number(bx.volume.n) <= (diff === "extreme" ? 90 : 45)) {
            return {
              genId, topic: "vectors", section: "§3.3", difficulty: diff,
              title: "Shifted 3D box volume",
              prompt: `Find the volume of the parallelepiped with base vertex O = (${O.map(x => x.toStr()).join(", ")}) and adjacent corners P₁, P₂, P₃`,
              given: [
                { type: "vector", label: "P₁", data: a },
                { type: "vector", label: "P₂", data: b },
                { type: "vector", label: "P₃", data: c },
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
            prompt: `Compute the exact area of the triangle with vertices P₁ = (${p1[0].toStr()}, ${p1[1].toStr()}), P₂ = (${p2[0].toStr()}, ${p2[1].toStr()}), and P₃ = (${p3[0].toStr()}, ${p3[1].toStr()})`,
            given: [],
            answerType: "scalar",
            answerLabel: "Area",
            expected: tri.area,
            hint: "Shift P₁ to the origin: edges e₁ = P₂ − P₁ and e₂ = P₃ − P₁, then Area = |det([e₁; e₂])| / 2",
            explanation: `e₁ = (${tri.edge1[0].toStr()}, ${tri.edge1[1].toStr()}), e₂ = (${tri.edge2[0].toStr()}, ${tri.edge2[1].toStr()}), det = ${tri.det3.toStr()} → Area = |${tri.det3.toStr()}| / 2 = ${tri.area.toStr()}`,
            solverPayload: { mode: "vectors", triP: [p1, p2, p3] },
          };
        }
      }
    }

    if (genId === "mat_mul") {
      // EXTREME: Exact Midterm 2025 Q1(1) shape (2x4 · 4x3 · 3x2) triple product!
      if (diff === "extreme") {
        const C = Array.from({ length: 2 }, () => Array.from({ length: 4 }, () => Frac.of(randInt(-3, 3))));
        const A = Array.from({ length: 4 }, () => Array.from({ length: 3 }, () => Frac.of(randInt(-3, 3))));
        const B = Array.from({ length: 3 }, () => Array.from({ length: 2 }, () => Frac.of(randInt(-3, 3))));
        const CAB = mul(mul(C, A), B);
        return {
          genId, topic: "algebra", section: "§2.4", difficulty: diff,
          title: "Extreme triple product (2×4 · 4×3 · 3×2)",
          ruleBadge: "Extreme · Midterm 2025 Triple Product",
          prompt: "Compute the exact 2×2 triple matrix product CAB (tip: choose the grouping C(AB) or (CA)B that does fewer multiplications!).",
          promptClean: "Compute the exact 2×2 triple matrix product CAB.",
          given: [
            { type: "matrix", label: "C", data: C },
            { type: "matrix", label: "A", data: A },
            { type: "matrix", label: "B", data: B },
          ],
          answerType: "matrix",
          answerLabel: "CAB",
          expected: CAB,
          hint: "Compute CA (2×3) first (24 products) then (CA)B (12 products) = 36 total, or AB (4×2) then C(AB) = 40 total!",
          explanation: "Verified (CA)B = C(AB) (exact 2×2 product).",
          solverPayload: { mode: "operations", opA: C, opB: A },
        };
      }

      // HITSZ Midterm 2024 I.2 / Model Test 1-2: Triple matrix product CAB / B^T A B on Hard
      if (diff === "hard" && Math.random() < 0.5) {
        const useSym = Math.random() < 0.5;
        if (useSym) {
          const A = Array.from({ length: 3 }, () => Array.from({ length: 3 }, () => Frac.of(randInt(-2, 3))));
          const B = Array.from({ length: 3 }, () => Array.from({ length: 2 }, () => Frac.of(randInt(-2, 3))));
          const C = transpose(B); // 2x3
          const CAB = mul(C, mul(A, B)); // 2x2
          return {
            genId, topic: "algebra", section: "§2.4", difficulty: diff,
            title: "Triple product CAB (C = Bᵀ)",
            ruleBadge: "Midterm 2024 Style · Triple Product CAB",
            prompt: "Compute the exact 2×2 triple product CAB where C = Bᵀ (tip: compute AB first, then multiply by C on the left!).",
            promptClean: "Compute the exact 2×2 triple product CAB.",
            given: [
              { type: "matrix", label: "C", data: C },
              { type: "matrix", label: "A", data: A },
              { type: "matrix", label: "B", data: B },
            ],
            answerType: "matrix",
            answerLabel: "CAB",
            expected: CAB,
            hint: "Matrix multiplication is associative: compute AB (3×2) first, then multiply C (2×3) · (AB) (3×2) to get a 2×2 matrix.",
            explanation: `Computed AB (3×2) and then C·(AB) = CAB (2×2) exactly.`,
            solverPayload: { mode: "operations", opA: A, opB: B },
          };
        }
        const C = Array.from({ length: 2 }, () => Array.from({ length: 3 }, () => Frac.of(randInt(-2, 3))));
        const A = Array.from({ length: 3 }, () => Array.from({ length: 3 }, () => Frac.of(randInt(-2, 3))));
        const B = Array.from({ length: 3 }, () => Array.from({ length: 2 }, () => Frac.of(randInt(-2, 3))));
        const CAB = mul(mul(C, A), B);
        return {
          genId, topic: "algebra", section: "§2.4", difficulty: diff,
          title: "Triple matrix product CAB",
          ruleBadge: "Midterm 2025 Style · 2×3 · 3×3 · 3×2",
          prompt: "Compute the exact 2×2 triple matrix product CAB.",
          given: [
            { type: "matrix", label: "C", data: C },
            { type: "matrix", label: "A", data: A },
            { type: "matrix", label: "B", data: B },
          ],
          answerType: "matrix",
          answerLabel: "CAB",
          expected: CAB,
          hint: "Compute CA (2×3) first, then multiply (CA)B (2×2) — or compute AB (3×2) first, then C(AB).",
          explanation: "Verified (CA)B = C(AB) (2×2 exact integer product).",
          solverPayload: { mode: "operations", opA: C, opB: A },
        };
      }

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
      const n = diff === "easy" ? 2 : (diff === "extreme" ? 4 : 3);
      const lim = diff === "easy" ? 3 : diff === "normal" ? 4 : 5;
      const A = Array.from({ length: n }, () => Array.from({ length: n }, () => Frac.of(randInt(-lim, lim))));
      const B = Array.from({ length: n }, () => Array.from({ length: n }, () => Frac.of(randInt(-lim, lim))));
      if (diff === "extreme") {
        A[0][1] = new Frac(BigInt(randNonZero(-5, 5)), 2n);
        B[1][0] = new Frac(BigInt(randNonZero(-5, 5)), 2n);
      }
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
      const m = diff === "easy" ? 2 : (diff === "extreme" ? 4 : 3);
      const n = diff === "extreme" ? 3 : 2;
      const lim = diff === "easy" ? 2 : diff === "normal" ? 3 : 4;
      const A = Array.from({ length: m }, () => Array.from({ length: n }, () => Frac.of(randInt(-lim, lim))));
      const ATA = mul(transpose(A), A);
      return {
        genId, topic: "algebra", section: "§2.7", difficulty: diff,
        title: `Symmetric product AᵀA (${n}×${n})`,
        prompt: `Compute the guaranteed symmetric ${n}×${n} matrix AᵀA from this ${m}×${n} matrix A`,
        promptClean: `Compute the ${n}×${n} matrix AᵀA from this ${m}×${n} matrix A.`,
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
        promptClean: "Find the upper triangular factor U in A = LU.",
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
        promptClean: "Find the unit lower triangular factor L in A = LU.",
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
      // EXTREME: 4x4 Two-step LU solve (Lc = b, then Ux = c)
      if (diff === "extreme") {
        const L = eye(4), U = eye(4);
        for (let i = 1; i < 4; i++) for (let j = 0; j < i; j++) L[i][j] = Frac.of(randInt(-2, 2));
        for (let i = 0; i < 4; i++) {
          U[i][i] = Frac.of(pick([-2, -1, 1, 2, 3]));
          for (let j = i + 1; j < 4; j++) U[i][j] = Frac.of(randInt(-2, 2));
        }
        const xTrue = [new Frac(BigInt(randNonZero(-3, 3)), 2n), Frac.of(randInt(-2, 2)), Frac.of(randInt(-2, 2)), Frac.of(randInt(-2, 2))];
        const cTrue = mulVec(U, xTrue);
        const b = mulVec(L, cTrue);
        const fwd = forwardSub(L, b);
        const bwd = backwardSub(U, fwd.c);
        return {
          genId, topic: "elimination", section: "§2.6", difficulty: diff,
          title: "Extreme 4×4 Two-step LU solve",
          ruleBadge: "Extreme · 4×4 Forward + Backward Sub",
          prompt: "Solve the 4×4 system LUx = b in two stages: first solve Lc = b (forward substitution), then solve Ux = c (backward substitution).",
          promptClean: "Given L, U, and b, solve Lc = b for c and Ux = c for x.",
          given: [
            { type: "matrix", label: "L", data: L },
            { type: "matrix", label: "U", data: U },
            { type: "vector", label: "b", data: b },
          ],
          answerType: "multi_matrix",
          expectedMatrices: [
            { label: "c", data: vecToColMat(fwd.c) },
            { label: "x", data: vecToColMat(bwd.x) },
          ],
          hint: "Solve Lc = b top-to-bottom (c₁ → c₄), then solve Ux = c bottom-to-top (x₄ → x₁).",
          explanation: `c = (${fwd.c.map(v => v.toStr()).join(", ")})ᵀ and x = (${bwd.x.map(v => v.toStr()).join(", ")})ᵀ (verified LUx = b).`,
          solverPayload: { mode: "elimination", A: mul(L, U), b },
        };
      }

      // HITSZ Midterm 2024 III.1 / Model Test 2 Q5(b): Two-step LU solve (Lc = b, then Ux = c) on Hard
      if (diff === "hard" && Math.random() < 0.5) {
        const { A, L, U } = buildVerifiedLU3("normal");
        const xTrue = [Frac.of(randInt(-3, 3)), Frac.of(randInt(-3, 3)), Frac.of(randInt(-3, 3))];
        const cTrue = mulVec(U, xTrue);
        const b = mulVec(L, cTrue);
        const fwd = forwardSub(L, b);
        const bwd = backwardSub(U, fwd.c);
        return {
          genId, topic: "elimination", section: "§2.6", difficulty: diff,
          title: "Two-step LU solve (Lc = b, Ux = c)",
          ruleBadge: "Model Test 2 · Forward + Backward Substitution",
          prompt: "Using the given factorization A = LU, solve Ax = b in two stages: first solve Lc = b for c (forward substitution), then solve Ux = c for x (backward substitution).",
          promptClean: "Given A = LU and b, solve Lc = b for c and Ux = c for x.",
          given: [
            { type: "matrix", label: "L", data: L },
            { type: "matrix", label: "U", data: U },
            { type: "vector", label: "b", data: b },
          ],
          answerType: "multi_matrix",
          expectedMatrices: [
            { label: "c", data: vecToColMat(fwd.c) },
            { label: "x", data: vecToColMat(bwd.x) },
          ],
          hint: "Stage 1: solve Lc = b top-to-bottom (c₁ = b₁, then c₂, c₃). Stage 2: solve Ux = c bottom-to-top!",
          explanation: `Forward substitution gives c = (${fwd.c.map(v => v.toStr()).join(", ")})ᵀ; backward substitution gives x = (${bwd.x.map(v => v.toStr()).join(", ")})ᵀ (verified LUx = b).`,
          solverPayload: { mode: "elimination", A, b },
        };
      }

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
        promptClean: "Compute the exact inverse A⁻¹ of this 2×2 matrix.",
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
      const sz = (diff === "extreme" && Math.random() < 0.45) ? 4 : 3;
      const { A, inverse, det: d } = buildVerifiedInverse(sz, diff);
      return {
        genId, topic: "inverse", section: "§2.5", difficulty: diff,
        title: `${sz}×${sz} matrix inverse`,
        ruleBadge: sz === 4 ? "Extreme · 4×4 Matrix Inverse" : undefined,
        prompt: `Compute the exact inverse A⁻¹ of this ${sz}×${sz} matrix (det(A) = ${d.toStr()}${hasFractionalEntry(inverse) ? ", exact fractions" : ", all integers"})`,
        promptClean: `Compute the exact inverse A⁻¹ of this ${sz}×${sz} matrix.`,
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
      const sz = diff === "extreme" ? 4 : 3;
      const { A, inverse, det: d } = buildVerifiedInverse(sz, diff);
      const i = randInt(0, sz - 1), j = randInt(0, sz - 1);
      const cof = cofactorEntry(A, j, i); // Transposed index C_{j,i} for (A^-1)_{i,j}
      const val = cof.value.div(d);
      return {
        genId, topic: "inverse", section: "§3.3", difficulty: diff,
        title: `Single entry (A⁻¹)_{${i + 1},${j + 1}} (${sz}×${sz})`,
        ruleBadge: sz === 4 ? "Extreme · 4×4 Cofactor Inverse Entry" : undefined,
        prompt: `Without inverting the entire ${sz}×${sz} matrix, find ONLY the single entry (A⁻¹)_{${i + 1},${j + 1}} (Row ${i + 1}, Col ${j + 1} of A⁻¹). Hint: det(A) = ${d.toStr()}`,
        promptClean: `Find the single entry (A⁻¹)_{${i + 1},${j + 1}} (Row ${i + 1}, Col ${j + 1} of A⁻¹) of this ${sz}×${sz} matrix A.`,
        given: [{ type: "matrix", label: "A", data: A }],
        answerType: "scalar",
        answerLabel: `(A⁻¹)_{${i + 1},${j + 1}}`,
        expected: inverse[i][j],
        hint: `Remember the transpose: (A⁻¹)ᵢⱼ = Cⱼᵢ / det(A). Cross out Row ${j + 1} and Column ${i + 1} of A (a ${sz - 1}×${sz - 1} minor) and apply sign (-1)^(${j + 1}+${i + 1})`,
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
      // EXTREME: Chained multi-identity (det(2 A^-1 B^T) / det(2C) on 3x3 or 4x4)
      if (diff === "extreme") {
        if (Math.random() < 0.5) {
          const { A, det: d } = buildVerifiedDet("hard");
          const sz = A.length;
          let detC = Frac.ONE;
          for (let p = 0; p < sz - 1; p++) detC = detC.mul(d);
          const det2C = detC.mul(Frac.of(2 ** sz));
          return {
            genId, topic: "determinant", section: "§3.2", difficulty: diff,
            title: `Extreme ${sz}×${sz}: det(A) & det(2C)`,
            ruleBadge: `Extreme · ${sz}×${sz} Cofactor Identity det(2C)`,
            prompt: `Compute det(A) for this ${sz}×${sz} matrix A, then let C be its cofactor matrix (ACᵀ = (det A)I) and find det(2C).`,
            promptClean: `Compute det(A) for this ${sz}×${sz} matrix A, then let C be its cofactor matrix and find det(2C).`,
            given: [{ type: "matrix", label: "A", data: A }],
            answerType: "pair",
            answerLabels: ["det(A)", "det(2C)"],
            expected: [d, det2C],
            hint: `First find det(A), then det(C) = (det A)^${sz - 1}, and scaling by 2 multiplies by 2^${sz} = ${2 ** sz}!`,
            explanation: `det(A) = ${d.toStr()} ⇒ det(C) = (${d.toStr()})^${sz - 1} = ${detC.toStr()} ⇒ det(2C) = 2^${sz}·(${detC.toStr()}) = ${det2C.toStr()}.`,
            solverPayload: { mode: "determinant", A },
          };
        }
        const n = pick([3, 4]);
        const dA = Frac.of(randNonZero(-4, 4));
        const dB = Frac.of(randNonZero(-4, 4));
        const c = pick([-2, 2, 3]);
        const cPow = Frac.of(c ** n);
        const ans = cPow.mul(dA.inv()).mul(dB).mul(dB);
        return {
          genId, topic: "determinant", section: "§3.1", difficulty: diff,
          title: "Extreme chained determinant identity",
          ruleBadge: `Extreme · Chained det(${c} A⁻¹ (Bᵀ)²)`,
          prompt: `Suppose A and B are invertible ${n}×${n} matrices with det(A) = ${dA.toStr()} and det(B) = ${dB.toStr()}. Compute det(${c} A⁻¹ (Bᵀ)²).`,
          given: [],
          answerType: "scalar",
          answerLabel: "det",
          expected: ans,
          hint: `Pull out (${c})^${n}, then multiply by det(A⁻¹) = 1/det(A) and det(Bᵀ)² = det(B)²!`,
          explanation: `det(${c} A⁻¹ (Bᵀ)²) = (${c})^${n} · (1/${dA.toStr()}) · (${dB.toStr()})² = ${ans.toStr()}.`,
          solverPayload: null,
        };
      }

      // HITSZ Final 2024 Problem II: concrete n×n compute det(A) AND det(C) where AC^T = (det A)I
      if (diff === "hard" && Math.random() < 0.5) {
        const { A, det: d } = buildVerifiedDet("normal");
        const sz = A.length;
        let detC = Frac.ONE;
        for (let p = 0; p < sz - 1; p++) detC = detC.mul(d);
        return {
          genId, topic: "determinant", section: "§3.2", difficulty: diff,
          title: `Final 2024: ${sz}×${sz} det(A) & cofactor det(C)`,
          ruleBadge: "Final 2024 Problem II · ACᵀ = (det A)I ⇒ det(C)",
          prompt: `First compute det(A) for this ${sz}×${sz} matrix A. Then let C be the cofactor matrix satisfying ACᵀ = (det A)I and find det(C).`,
          promptClean: `Compute det(A) for this ${sz}×${sz} matrix A, then let C be its cofactor matrix and find det(C).`,
          given: [{ type: "matrix", label: "A", data: A }],
          answerType: "pair",
          answerLabels: ["det(A)", "det(C)"],
          expected: [d, detC],
          hint: `Take determinants of both sides of ACᵀ = (det A)I: det(A)·det(Cᵀ) = (det A)^${sz} ⇒ det(C) = (det A)^${sz - 1} (for ${sz}×${sz})!`,
          explanation: `det(A) = ${d.toStr()}. From ACᵀ = (det A)I, taking det gives det(A)·det(C) = (det A)^${sz} ⇒ det(C) = (det A)^${sz - 1} = (${d.toStr()})^${sz - 1} = ${detC.toStr()}.`,
          solverPayload: { mode: "determinant", A },
        };
      }

      const n = pick([2, 3, 4]);
      const dVal = Frac.of(randNonZero(diff === "easy" ? -3 : -5, diff === "easy" ? 4 : 6));
      let detCVal = Frac.ONE;
      for (let p = 0; p < n - 1; p++) detCVal = detCVal.mul(dVal);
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
        {
          label: `det(C)`,
          prompt: `Suppose A is an invertible ${n}×${n} matrix with det(A) = ${dVal.toStr()}, and C is its cofactor matrix satisfying ACᵀ = (det A)I. Compute det(C).`,
          promptClean: `Suppose A is an invertible ${n}×${n} matrix with det(A) = ${dVal.toStr()}, and C is its cofactor matrix. Compute det(C).`,
          expected: detCVal,
          hint: `Take det of both sides of ACᵀ = (det A)I: det(A)·det(Cᵀ) = (det A)^${n} ⇒ det(C) = (det A)^${n - 1}!`,
          explanation: `det(C) = det(Cᵀ) = (det A)^(${n}−1) = (${dVal.toStr()})^${n - 1} = ${detCVal.toStr()}.`,
        },
      ];
      const chosen = diff === "easy" ? pick(variants.slice(0, 4)) : (diff === "hard" ? pick([variants[0], variants[1], variants[4], variants[4]]) : pick(variants));
      return {
        genId, topic: "determinant", section: "§3.1", difficulty: diff,
        title: "Determinant identity",
        prompt: chosen.prompt,
        promptClean: chosen.promptClean,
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
      const { A } = buildVerifiedInverse(n, diff === "extreme" ? "extreme" : (diff === "hard" ? "hard" : "normal"));
      const b = Array.from({ length: n }, () => Frac.of(randInt(diff === "extreme" ? -4 : -2, diff === "extreme" ? 4 : 3)));
      if (b.every(v => v.isZero())) b[0] = Frac.ONE;
      const cr = cramersRule(A, b);
      const colIdx = randInt(0, n - 1);
      const target = cr.results[colIdx];
      const subDigit = ["₁", "₂", "₃", "₄"][colIdx] || String(colIdx + 1);
      return {
        genId, topic: "determinant", section: "§3.3", difficulty: diff,
        title: `Cramer's rule (find x${subDigit})`,
        prompt: `Using Cramer's rule on Ax = b, find the exact value of x${subDigit}`,
        given: [{ type: "matrix", label: "A", data: A }, { type: "vector", label: "b", data: b }],
        answerType: "scalar",
        answerLabel: `x${subDigit}`,
        expected: target.x,
        hint: `Replace Column ${colIdx + 1} of A with b to form B${subDigit}, then x${subDigit} = det(B${subDigit}) / det(A)`,
        explanation: `det(A) = ${cr.detA.toStr()}, det(B${subDigit}) = ${target.detB.toStr()} → x${subDigit} = ${target.detB.toStr()} / ${cr.detA.toStr()} = ${target.x.toStr()}`,
        solverPayload: { mode: "determinant", A, b, tab: "cramer" },
      };
    }

    if (genId === "det_cof_entry") {
      const sz = diff === "extreme" ? 4 : 3;
      const lim = diff === "easy" ? 2 : diff === "normal" ? 3 : 4;
      const A = Array.from({ length: sz }, () => Array.from({ length: sz }, () => Frac.of(randInt(-lim, lim))));
      const i = randInt(0, sz - 1), j = randInt(0, sz - 1);
      const cof = cofactorEntry(A, i, j);
      return {
        genId, topic: "determinant", section: "§3.2", difficulty: diff,
        title: `Cofactor C_{${i + 1},${j + 1}} (${sz}×${sz})`,
        ruleBadge: sz === 4 ? "Extreme · 4×4 Cofactor (3×3 Minor)" : undefined,
        prompt: `Compute the exact cofactor C_{${i + 1},${j + 1}} = (-1)^(${i + 1}+${j + 1}) det(M_{${i + 1},${j + 1}}) of this ${sz}×${sz} matrix A`,
        promptClean: `Compute the exact cofactor C_{${i + 1},${j + 1}} of this ${sz}×${sz} matrix A.`,
        given: [{ type: "matrix", label: "A", data: A }],
        answerType: "scalar",
        answerLabel: `C_{${i + 1},${j + 1}}`,
        expected: cof.value,
        hint: `Cross out Row ${i + 1} and Column ${j + 1} to get the ${sz - 1}×${sz - 1} minor, compute its determinant, and multiply by ${cof.sign.isNeg() ? "-1" : "+1"}`,
        explanation: `det(M_{${i + 1},${j + 1}}) = ${cof.minorDet.toStr()}, sign (-1)^${i + j + 2} = ${cof.sign.isNeg() ? "-1" : "+1"} → C_{${i + 1},${j + 1}} = ${cof.value.toStr()}`,
        solverPayload: { mode: "determinant", A },
      };
    }

    if (genId === "det_cof_mat") {
      const { A, C, ACT, det: d } = buildVerifiedCofactorMatrix(diff);
      return {
        genId, topic: "determinant", section: "§3.2", difficulty: diff,
        title: "Cofactor matrix C & ACᵀ",
        prompt: "Find the full 3×3 cofactor matrix C = [C_{ij}], then compute the product ACᵀ",
        given: [{ type: "matrix", label: "A", data: A }],
        answerType: "multi_matrix",
        expectedMatrices: [
          { label: "C", data: C },
          { label: "ACᵀ", data: ACT },
        ],
        hint: "Each entry is C_{ij} = (-1)^(i+j) det(M_{ij}) using the checkerboard (+ - + / - + - / + - +). Then ACᵀ always equals (det A)·I!",
        explanation: `Every cofactor C_{ij} = (-1)^(i+j) det(M_{ij}) builds C, and multiplying A by Cᵀ gives ACᵀ = (${d.toStr()})I = det(A)·I`,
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
        promptClean: cs.promptClean,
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
        promptClean: ax.promptClean,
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
        promptClean: ac.promptClean,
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
        promptClean: ap.promptClean,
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
        promptClean: ib.promptClean,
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
        promptClean: b3.promptClean,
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
        promptClean: cb.promptClean,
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

    if (genId === "eig_vals") return buildVerifiedEigVals(diff);
    if (genId === "eig_vec") return buildVerifiedEigVec(diff);
    if (genId === "eig_full") return buildVerifiedEigFull(diff);
    if (genId === "eig_markov") return buildVerifiedEigMarkov(diff);
    if (genId === "eig_transform") return buildVerifiedEigTransform(diff);
    if (genId === "eig_irrational") return buildVerifiedEigIrrational(diff);
    if (genId === "eig_traps") return buildVerifiedEigTraps(diff);
    if (genId === "eig_trace_det") return buildVerifiedEigTraceDet(diff);

    if (genId === "null_vec") {
      const { A, special, freeCol } = buildVerifiedNullspace(diff);
      return {
        genId, topic: "subspaces", section: "§4.2", difficulty: diff,
        title: "Nullspace special solution",
        prompt: `Find the special solution vector s in N(A) satisfying As = 0 (setting free variable x${freeCol + 1} = 1)`,
        promptClean: "Find the special solution vector s in N(A) satisfying As = 0 (set the free variable to 1).",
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
        promptClean: `Row-reduce this ${sub.m}×${sub.n} matrix A to its Reduced Row Echelon Form R.`,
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
        : diff === "hard"
          ? [[3, 5, [2, 3]], [4, 4, [2, 3, 4]], [4, 5, [2, 3, 4]], [5, 4, [2, 3, 4]], [4, 3, [2, 3]], [5, 3, [2, 3]]]
          : [[4, 5, [2, 3, 4]], [5, 4, [2, 3, 4]], [5, 5, [3, 4]]];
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
      promptClean: `Find the rank r and nullity of this ${sub.m}×${sub.n} matrix A.`,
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
      const p0 = tryParseFrac(arr[0]);
      const p1 = tryParseFrac(arr[1]);
      if (q.unorderedPair) {
        const direct = p0 !== null && p1 !== null && p0.eq(q.expected[0]) && p1.eq(q.expected[1]);
        const swapped = p0 !== null && p1 !== null && p0.eq(q.expected[1]) && p1.eq(q.expected[0]);
        if (direct || swapped) {
          return { correct: true, rightCount: 2, totalCount: 2, cellStates: [[true, true]], note: "" };
        }
        const used = [false, false];
        const states = [p0, p1].map(p => {
          if (p === null) return false;
          const idx = q.expected.findIndex((e, j) => !used[j] && p.eq(e));
          if (idx !== -1) { used[idx] = true; return true; }
          return false;
        });
        const right = states.filter(Boolean).length;
        return { correct: false, rightCount: right, totalCount: 2, cellStates: [states], note: "" };
      }
      const states = [p0, p1].map((p, i) => p !== null && p.eq(q.expected[i]));
      const right = states.filter(Boolean).length;
      return { correct: right === 2, rightCount: right, totalCount: 2, cellStates: [states], note: "" };
    }
    if (q.answerType === "vector") {
      const arr = Array.isArray(rawInput) ? (Array.isArray(rawInput[0]) ? rawInput[0] : rawInput) : [];
      const n = q.expected.length;
      const parsedVec = [];
      const states = [];
      let right = 0;

      if (q.unorderedSet) {
        for (let i = 0; i < n; i++) parsedVec.push(tryParseFrac(arr[i]));
        const used = Array(n).fill(false);
        for (let i = 0; i < n; i++) {
          const p = parsedVec[i];
          let ok = false;
          if (p !== null) {
            const idx = q.expected.findIndex((e, j) => !used[j] && p.eq(e));
            if (idx !== -1) { used[idx] = true; ok = true; right++; }
          }
          states.push(ok);
        }
        return { correct: right === n, rightCount: right, totalCount: n, cellStates: [states], note: "" };
      }

      if ((q.genId === "eig_vec" || q.kind === "eig_vec" || q.genId === "eig_markov" || q.kind === "eig_markov") && q.targetLambda) {
        const A = q.solverPayload && q.solverPayload.A ? q.solverPayload.A : (q.given && q.given[0] ? q.given[0].data.map(r => r.map(v => typeof v === "string" ? Frac.parse(v) : v)) : null);
        for (let i = 0; i < n; i++) parsedVec.push(tryParseFrac(arr[i]));
        if (parsedVec.some(v => v === null)) {
          return {
            correct: false,
            rightCount: parsedVec.filter(v => v !== null).length,
            totalCount: n,
            cellStates: [parsedVec.map(v => v !== null)],
            note: "Enter exact integers, decimals, or fractions for every entry of x.",
          };
        }
        if (parsedVec.every(v => v.isZero())) {
          return {
            correct: false,
            rightCount: 0,
            totalCount: n,
            cellStates: [Array(n).fill(false)],
            note: "An eigenvector can NEVER be the zero vector (0, ..., 0)ᵀ! Set the free variable = 1 instead.",
          };
        }
        if (A && verifyEigenVecFrac(A, q.targetLambda, parsedVec)) {
          return {
            correct: true,
            rightCount: n,
            totalCount: n,
            cellStates: [Array(n).fill(true)],
            note: `Verified Ax = (${q.targetLambda.toStr()})x exactly!`,
          };
        }
        return {
          correct: false,
          rightCount: 0,
          totalCount: n,
          cellStates: [parsedVec.map((p, i) => p.eq(q.expected[i]))],
          note: `Does not satisfy Ax = (${q.targetLambda.toStr()})x — check your signs when solving (A − λI)x = 0.`,
        };
      }

      // Algebraic perpendicularity check for Plane Normal (w ⊥ u and w ⊥ v): ANY non-zero multiple of u × v is 100% CORRECT!
      if (q.orthoTargets && Array.isArray(q.orthoTargets) && q.orthoTargets.length === 2) {
        for (let i = 0; i < n; i++) parsedVec.push(tryParseFrac(arr[i]));
        if (parsedVec.some(v => v === null)) {
          return {
            correct: false,
            rightCount: parsedVec.filter(v => v !== null).length,
            totalCount: n,
            cellStates: [parsedVec.map(v => v !== null)],
            note: "Enter exact integers, decimals, or fractions for every entry of w.",
          };
        }
        if (parsedVec.every(v => v.isZero())) {
          return {
            correct: false,
            rightCount: 0,
            totalCount: n,
            cellStates: [Array(n).fill(false)],
            note: "The zero vector (0, 0, 0)ᵀ is trivial — find a NON-ZERO normal vector w perpendicular to both u and v.",
          };
        }
        const [t1, t2] = q.orthoTargets;
        const d1 = parsedVec.reduce((acc, v, i) => acc.add(v.mul(t1[i])), Frac.ZERO);
        const d2 = parsedVec.reduce((acc, v, i) => acc.add(v.mul(t2[i])), Frac.ZERO);
        if (d1.isZero() && d2.isZero()) {
          return {
            correct: true,
            rightCount: n,
            totalCount: n,
            cellStates: [Array(n).fill(true)],
            note: "Verified w · u = 0 and w · v = 0 — valid non-zero normal vector!",
          };
        }
        return {
          correct: false,
          rightCount: 0,
          totalCount: n,
          cellStates: [parsedVec.map((p, i) => p.eq(q.expected[i]))],
          note: `Not perpendicular to both vectors: w · u = ${d1.toStr()}, w · v = ${d2.toStr()} (both must be 0!).`,
        };
      }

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

      if ((q.genId === "eig_full" || q.kind === "eig_full" || q.genId === "eig_markov" || q.kind === "eig_markov") && q.eigenVals) {
        const A = q.solverPayload && q.solverPayload.A
          ? q.solverPayload.A
          : (q.given && q.given[0] ? q.given[0].data.map(r => r.map(v => typeof v === "string" ? Frac.parse(v) : v)) : q.A);

        if (specs.length === 3 && A) {
          const uL1 = parsedMats[0] && parsedMats[0][0] ? parsedMats[0][0][0] : null;
          const uL2 = parsedMats[1] && parsedMats[1][0] ? parsedMats[1][0][0] : null;
          const uX1 = parsedMats[2] ? colMatToVec(parsedMats[2]) : [];
          const lamsMatch = uL1 !== null && uL2 !== null && (
            (uL1.eq(q.eigenVals[0]) && uL2.eq(q.eigenVals[1])) ||
            (uL1.eq(q.eigenVals[1]) && uL2.eq(q.eigenVals[0]))
          );
          const vecParsed = uX1.length === A.length && uX1.every(v => v !== null);
          const vecOk = vecParsed && verifyEigenVecFrac(A, Frac.ONE, uX1);
          if (lamsMatch && vecOk) {
            return {
              correct: true,
              rightCount: totalCells,
              totalCount: totalCells,
              cellStates: specs.map(sp => sp.data.map(r => r.map(() => true))),
              note: "Verified eigenvalues and steady-state eigenvector Ax₁ = x₁!",
            };
          }
          const used = [false, false];
          const lamSt = [uL1, uL2].map(p => {
            if (p === null) return false;
            const idx = q.eigenVals.findIndex((e, j) => !used[j] && p.eq(e));
            if (idx !== -1) { used[idx] = true; return true; }
            return false;
          });
          const cellStates = [
            [[lamSt[0]]],
            [[lamSt[1]]],
            specs[2].data.map((r, i) => [vecOk ? true : (uX1[i] !== null && uX1[i].eq(r[0]))]),
          ];
          const rightCount = (lamSt[0] ? 1 : 0) + (lamSt[1] ? 1 : 0) + (vecOk ? A.length : 0);
          const note = !lamsMatch
            ? "Check eigenvalues: Markov columns sum to 1 ⇒ λ₁ = 1 and λ₂ = trace(A) − 1."
            : (vecParsed && uX1.every(v => v.isZero())
                ? "An eigenvector can NEVER be the zero vector!"
                : "Eigenvalues are right — check x₁ by verifying Ax₁ = x₁.");
          return { correct: false, rightCount, totalCount: totalCells, cellStates, note };
        }

        if (A && specs.length % 2 === 0 && specs.length >= 4) {
          const numPairs = specs.length / 2;
          const userLams = [];
          const userVecs = [];
          for (let p = 0; p < numPairs; p++) {
            userLams.push(parsedMats[2 * p] && parsedMats[2 * p][0] ? parsedMats[2 * p][0][0] : null);
            userVecs.push(parsedMats[2 * p + 1] ? colMatToVec(parsedMats[2 * p + 1]) : []);
          }
          const used = Array(q.eigenVals.length).fill(false);
          const lamOk = userLams.map(uL => {
            if (uL === null) return false;
            const idx = q.eigenVals.findIndex((e, j) => !used[j] && uL.eq(e));
            if (idx !== -1) { used[idx] = true; return true; }
            return false;
          });
          const allLamsOk = lamOk.every(Boolean);
          const vecOk = userVecs.map((v, p) => {
            if (!lamOk[p] || userLams[p] === null) return false;
            if (v.length !== A.length || v.some(x => x === null)) return false;
            return verifyEigenVecFrac(A, userLams[p], v);
          });
          let indepOk = true;
          if (allLamsOk && vecOk.every(Boolean)) {
            const matV = Array.from({ length: A.length }, (_, r) => userVecs.map(v => v[r]));
            if (analyzeSubspaces(matV).rank < numPairs) indepOk = false;
          }
          if (allLamsOk && vecOk.every(Boolean) && indepOk) {
            return {
              correct: true,
              rightCount: totalCells,
              totalCount: totalCells,
              cellStates: specs.map(sp => sp.data.map(r => r.map(() => true))),
              note: "All eigenpairs verified (Axᵢ = λᵢxᵢ exact)!",
            };
          }
          const cellStates = [];
          let rightCount = 0;
          for (let p = 0; p < numPairs; p++) {
            cellStates.push([[lamOk[p]]]);
            if (lamOk[p]) rightCount++;
            cellStates.push(Array.from({ length: A.length }, () => [vecOk[p]]));
            if (vecOk[p]) rightCount += A.length;
          }
          let note = "";
          if (!allLamsOk) note = "Check your eigenvalues λ (verify sum = trace(A) and product = det(A)).";
          else if (!indepOk) note = "Your eigenvectors must be linearly independent (not scalar multiples of each other).";
          else if (userVecs.some(v => v.every(x => x !== null && x.isZero()))) note = "An eigenvector can NEVER be the zero vector!";
          else note = "Eigenvalues are exact — verify each eigenvector satisfies Axᵢ = λᵢxᵢ (watch sign flips!).";
          return { correct: false, rightCount, totalCount: totalCells, cellStates, note };
        }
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
    analyzeEigen,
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
