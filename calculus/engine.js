/* CalculusLab — Exact Symbolic Precalculus & Calculus Engine
   Pure zero-DOM math kernel: BigInt Frac, radicals, complex a+bi, polynomials,
   rationals, sign charts, exp/log, exact unit circle & analytic trig,
   plus 24-subtype 4-tier procedural drills, pre-check validator, and exam grader. */
(function (root) {
  "use strict";

  // =========================================================================
  // 1. EXACT BIGINT RATIONAL ARITHMETIC (Frac) & RADICAL HELPERS
  // =========================================================================
  function babs(x) { return x < 0n ? -x : x; }

  function bgcd(a, b) {
    a = babs(a);
    b = babs(b);
    while (b !== 0n) {
      const t = a % b;
      a = b;
      b = t;
    }
    return a === 0n ? 1n : a;
  }

  function blcm(a, b) {
    if (a === 0n || b === 0n) return 0n;
    return babs(a * b) / bgcd(a, b);
  }

  function igcd(a, b) {
    a = Math.abs(Math.trunc(a));
    b = Math.abs(Math.trunc(b));
    while (b) { const t = a % b; a = b; b = t; }
    return a || 1;
  }

  class Frac {
    constructor(n, d = 1n) {
      if (typeof n === "number") {
        if (!Number.isFinite(n)) throw new Error("Non-finite number");
        if (Number.isInteger(n) && typeof d === "number" && Number.isInteger(d)) {
          n = BigInt(n);
          d = BigInt(d);
        } else {
          const parsed = Frac.fromNumber(n);
          this.n = parsed.n;
          this.d = parsed.d;
          return;
        }
      }
      if (typeof n === "bigint" && typeof d === "number") d = BigInt(d);
      if (typeof d !== "bigint") d = BigInt(d);
      if (d === 0n) throw new Error("Division by zero");
      if (d < 0n) { n = -n; d = -d; }
      if (n === 0n) { this.n = 0n; this.d = 1n; return; }
      const g = bgcd(n, d);
      this.n = n / g;
      this.d = d / g;
    }

    static of(v, d = 1) {
      if (v instanceof Frac) return v;
      if (typeof v === "string") {
        const p = tryParseFrac(v);
        if (p) return p;
        return new Frac(0n, 1n);
      }
      return new Frac(v, d);
    }

    static fromNumber(x) {
      if (!Number.isFinite(x)) throw new Error("Non-finite");
      if (Number.isInteger(x)) return new Frac(BigInt(x), 1n);
      const s = x.toFixed(10).replace(/0+$/, "").replace(/\.$/, "");
      const idx = s.indexOf(".");
      if (idx === -1) return new Frac(BigInt(s), 1n);
      const decLen = s.length - idx - 1;
      const den = 10n ** BigInt(decLen);
      const num = BigInt(s.replace(".", ""));
      return new Frac(num, den);
    }

    isZero() { return this.n === 0n; }
    isPos() { return this.n > 0n; }
    isNeg() { return this.n < 0n; }
    isInt() { return this.d === 1n; }
    isOne() { return this.n === 1n && this.d === 1n; }
    isNegOne() { return this.n === -1n && this.d === 1n; }

    neg() { return new Frac(-this.n, this.d); }
    abs() { return new Frac(babs(this.n), this.d); }
    inv() {
      if (this.n === 0n) throw new Error("Division by zero");
      return new Frac(this.d, this.n);
    }

    add(o) { o = Frac.of(o); return new Frac(this.n * o.d + o.n * this.d, this.d * o.d); }
    sub(o) { o = Frac.of(o); return new Frac(this.n * o.d - o.n * this.d, this.d * o.d); }
    mul(o) { o = Frac.of(o); return new Frac(this.n * o.n, this.d * o.d); }
    div(o) { o = Frac.of(o); return new Frac(this.n * o.d, this.d * o.n); }

    pow(k) {
      k = Math.trunc(k);
      if (k === 0) return new Frac(1n, 1n);
      if (k < 0) return this.inv().pow(-k);
      let base = this;
      let res = new Frac(1n, 1n);
      let e = k;
      while (e > 0) {
        if (e & 1) res = res.mul(base);
        e >>= 1;
        if (e > 0) base = base.mul(base);
      }
      return res;
    }

    eq(o) { o = Frac.of(o); return this.n === o.n && this.d === o.d; }
    cmp(o) {
      o = Frac.of(o);
      const diff = this.n * o.d - o.n * this.d;
      return diff < 0n ? -1 : diff > 0n ? 1 : 0;
    }

    val() { return Number(this.n) / Number(this.d); }

    str(mode = "exact") {
      if (mode === "dec") {
        if (this.d === 1n) return this.n.toString();
        const v = this.val();
        return Number(v.toFixed(4)).toString();
      }
      return this.d === 1n ? this.n.toString() : `${this.n}/${this.d}`;
    }

    tex(mode = "exact") {
      if (mode === "dec") return this.str("dec");
      if (this.d === 1n) return this.n.toString();
      if (this.n < 0n) return `-\\frac{${(-this.n).toString()}}{${this.d.toString()}}`;
      return `\\frac{${this.n.toString()}}{${this.d.toString()}}`;
    }
  }

  function tryParseFrac(raw) {
    if (raw instanceof Frac) return raw;
    if (typeof raw === "number") return Number.isFinite(raw) ? Frac.fromNumber(raw) : null;
    if (typeof raw !== "string") return null;
    const s = raw.trim().replace(/−/g, "-").replace(/\s+/g, "");
    if (!s) return null;
    if (/^[+-]?\d+$/.test(s)) return new Frac(BigInt(s), 1n);
    const fm = s.match(/^([+-]?\d+)\/([+-]?\d+)$/);
    if (fm) {
      const den = BigInt(fm[2]);
      if (den === 0n) return null;
      return new Frac(BigInt(fm[1]), den);
    }
    const dm = s.match(/^([+-]?)(\d*)\.(\d+)$/);
    if (dm && (dm[2].length > 0 || dm[3].length > 0)) {
      const sign = dm[1] === "-" ? -1n : 1n;
      const den = 10n ** BigInt(dm[3].length);
      const num = BigInt((dm[2] || "0") + dm[3]);
      return new Frac(sign * num, den);
    }
    return null;
  }

  // Exact sqrt simplification for non-negative integer n -> { out, rad } where sqrt(n) = out * sqrt(rad)
  function simplifySqrtInt(n) {
    n = Math.trunc(n);
    if (n < 0) return { out: 0, rad: n };
    if (n === 0) return { out: 0, rad: 1 };
    let out = 1;
    let rem = n;
    for (let p = 2; p * p <= rem; p++) {
      while (rem % (p * p) === 0) {
        out *= p;
        rem /= p * p;
      }
    }
    return { out, rad: rem };
  }

  // Format exact (p ± q*sqrt(r)) / d or rationalized (coeff * sqrt(r)) / den
  function formatSqrtRatioTex(numCoeff, rad, den = 1) {
    if (numCoeff === 0 || rad === 0) return "0";
    if (den < 0) { numCoeff = -numCoeff; den = -den; }
    const s = simplifySqrtInt(rad);
    let c = numCoeff * s.out;
    let r = s.rad;
    const g = igcd(c, den);
    c /= g; den /= g;
    const neg = c < 0;
    const ac = Math.abs(c);
    let numStr;
    if (r === 1) numStr = String(ac);
    else if (ac === 1) numStr = `\\sqrt{${r}}`;
    else numStr = `${ac}\\sqrt{${r}}`;
    if (den === 1) return (neg ? "-" : "") + numStr;
    return `${neg ? "-" : ""}\\frac{${numStr}}{${den}}`;
  }

  function formatSqrtRatioStr(numCoeff, rad, den = 1) {
    if (numCoeff === 0 || rad === 0) return "0";
    if (den < 0) { numCoeff = -numCoeff; den = -den; }
    const s = simplifySqrtInt(rad);
    let c = numCoeff * s.out;
    let r = s.rad;
    const g = igcd(c, den);
    c /= g; den /= g;
    const neg = c < 0;
    const ac = Math.abs(c);
    let numStr;
    if (r === 1) numStr = String(ac);
    else if (ac === 1) numStr = `sqrt(${r})`;
    else numStr = `${ac}sqrt(${r})`;
    if (den === 1) return (neg ? "-" : "") + numStr;
    return `${neg ? "-" : ""}${numStr}/${den}`;
  }

  function formatQuadRootTex(negB, sqrtOut, rad, twoA, sign = 1, isImag = false) {
    // (negB + sign * sqrtOut * sqrt(rad) * [i]) / twoA
    if (twoA < 0) { negB = -negB; twoA = -twoA; sign = -sign; }
    if (rad === 1 && !isImag) {
      return new Frac(negB + sign * sqrtOut, twoA).tex();
    }
    const g = igcd(igcd(negB, sqrtOut), twoA);
    negB /= g; sqrtOut /= g; twoA /= g;
    const imagPart = isImag ? "i" : "";
    const radPart = rad === 1 ? "" : `\\sqrt{${rad}}`;
    const bTerm = (sqrtOut === 1 && (rad !== 1 || isImag)) ? `${radPart}${imagPart}` : `${sqrtOut}${radPart}${imagPart}`;
    const op = sign >= 0 ? "+" : "-";
    if (negB === 0) {
      const lead = sign < 0 ? "-" : "";
      return twoA === 1 ? `${lead}${bTerm}` : `${lead}\\frac{${bTerm}}{${twoA}}`;
    }
    if (twoA === 1) return `${negB} ${op} ${bTerm}`;
    return `\\frac{${negB} ${op} ${bTerm}}{${twoA}}`;
  }

  function formatComplexTex(reF, imF, mode = "exact") {
    reF = Frac.of(reF); imF = Frac.of(imF);
    if (imF.isZero()) return reF.tex(mode);
    const imAbs = imF.abs();
    const imPart = imAbs.isOne() ? "i" : `${imAbs.tex(mode)}i`;
    if (reF.isZero()) return imF.isNeg() ? `-${imPart}` : imPart;
    return `${reF.tex(mode)} ${imF.isNeg() ? "-" : "+"} ${imPart}`;
  }

  function formatComplexStr(reF, imF, mode = "exact") {
    reF = Frac.of(reF); imF = Frac.of(imF);
    if (imF.isZero()) return reF.str(mode);
    const imAbs = imF.abs();
    const imPart = imAbs.isOne() ? "i" : `${imAbs.str(mode)}i`;
    if (reF.isZero()) return imF.isNeg() ? `-${imPart}` : imPart;
    return `${reF.str(mode)}${imF.isNeg() ? "-" : "+"}${imPart}`;
  }

  function formatPiFracTex(num, den) {
    if (num === 0) return "0";
    if (den < 0) { num = -num; den = -den; }
    const g = igcd(num, den);
    num /= g; den /= g;
    const neg = num < 0;
    const an = Math.abs(num);
    const top = an === 1 ? "\\pi" : `${an}\\pi`;
    if (den === 1) return (neg ? "-" : "") + top;
    return `${neg ? "-" : ""}\\frac{${top}}{${den}}`;
  }

  function formatPiFracStr(num, den) {
    if (num === 0) return "0";
    if (den < 0) { num = -num; den = -den; }
    const g = igcd(num, den);
    num /= g; den /= g;
    const neg = num < 0;
    const an = Math.abs(num);
    const top = an === 1 ? "pi" : `${an}pi`;
    if (den === 1) return (neg ? "-" : "") + top;
    return `${neg ? "-" : ""}${top}/${den}`;
  }

  function formatNumberClean(v, dp = 4) {
    if (!Number.isFinite(v)) return "undefined";
    if (Math.abs(v) < 1e-10) return "0";
    return Number(v.toFixed(dp)).toString();
  }

  // =========================================================================
  // 2. POLYNOMIAL EXACT ARITHMETIC (descending Frac[] coefficients)
  // =========================================================================
  function trimPoly(coeffs) {
    const arr = coeffs.map((c) => Frac.of(c));
    let i = 0;
    while (i < arr.length - 1 && arr[i].isZero()) i++;
    return arr.slice(i);
  }

  function polyDeg(p) {
    const t = trimPoly(p);
    if (t.length === 1 && t[0].isZero()) return -1;
    return t.length - 1;
  }

  function evalPolyFrac(p, x) {
    x = Frac.of(x);
    let acc = Frac.of(0);
    for (const c of p) acc = acc.mul(x).add(c);
    return acc;
  }

  function evalPolyNum(p, x) {
    let acc = 0;
    for (const c of p) acc = acc * x + (c instanceof Frac ? c.val() : Number(c));
    return acc;
  }

  function polyAdd(a, b) {
    const n = Math.max(a.length, b.length);
    const out = [];
    for (let i = 0; i < n; i++) {
      const ca = i >= n - a.length ? Frac.of(a[i - (n - a.length)]) : Frac.of(0);
      const cb = i >= n - b.length ? Frac.of(b[i - (n - b.length)]) : Frac.of(0);
      out.push(ca.add(cb));
    }
    return trimPoly(out);
  }

  function polySub(a, b) {
    return polyAdd(a, b.map((c) => Frac.of(c).neg()));
  }

  function polyMul(a, b) {
    const out = Array.from({ length: a.length + b.length - 1 }, () => Frac.of(0));
    for (let i = 0; i < a.length; i++) {
      for (let j = 0; j < b.length; j++) {
        out[i + j] = out[i + j].add(Frac.of(a[i]).mul(Frac.of(b[j])));
      }
    }
    return trimPoly(out);
  }

  function polyLongDiv(dividendRaw, divisorRaw) {
    const P = trimPoly(dividendRaw);
    const D = trimPoly(divisorRaw);
    if (D.length === 1 && D[0].isZero()) throw new Error("Zero divisor");
    const degP = polyDeg(P);
    const degD = polyDeg(D);
    if (degP < degD) {
      return { quotient: [Frac.of(0)], remainder: P, steps: [] };
    }
    const rem = P.slice();
    const qLen = degP - degD + 1;
    const quotient = Array.from({ length: qLen }, () => Frac.of(0));
    const steps = [];
    for (let i = 0; i < qLen; i++) {
      const lead = rem[i];
      const qTerm = lead.div(D[0]);
      quotient[i] = qTerm;
      const pow = qLen - 1 - i;
      const subRow = Array.from({ length: rem.length }, () => Frac.of(0));
      for (let j = 0; j < D.length; j++) {
        subRow[i + j] = qTerm.mul(D[j]);
        rem[i + j] = rem[i + j].sub(subRow[i + j]);
      }
      steps.push({
        index: i + 1,
        qCoeff: qTerm,
        qPow: pow,
        subPoly: trimPoly(subRow),
        remPoly: trimPoly(rem),
        termTex: formatTermTex(qTerm, pow, true)
      });
    }
    return { quotient: trimPoly(quotient), remainder: trimPoly(rem), steps };
  }

  function syntheticDivide(coeffsRaw, cRaw) {
    const P = trimPoly(coeffsRaw);
    const c = Frac.of(cRaw);
    const top = P.slice();
    const mid = [Frac.of(0)];
    const bot = [top[0]];
    const steps = [{
      title: `Bring down leading coefficient ${top[0].str()}`,
      tex: `b_0 = ${top[0].tex()}`
    }];
    for (let i = 1; i < top.length; i++) {
      const prod = bot[i - 1].mul(c);
      mid.push(prod);
      const sum = top[i].add(prod);
      bot.push(sum);
      steps.push({
        title: `Multiply ${bot[i - 1].str()} by ${c.str()} and add ${top[i].str()}`,
        tex: `${bot[i - 1].tex()} \\cdot \\left(${c.tex()}\\right) = ${prod.tex()}, \\quad ${top[i].tex()} + \\left(${prod.tex()}\\right) = ${sum.tex()}`
      });
    }
    const quotient = bot.length > 1 ? trimPoly(bot.slice(0, -1)) : [Frac.of(0)];
    const remainder = bot[bot.length - 1];
    return { c, top, mid, bot, quotient, remainder, steps };
  }

  function formatTermTex(coeff, pow, isFirst = false, v = "x", mode = "exact") {
    coeff = Frac.of(coeff);
    if (coeff.isZero()) return "";
    const neg = coeff.isNeg();
    const absC = coeff.abs();
    const sign = isFirst ? (neg ? "-" : "") : (neg ? " - " : " + ");
    let cStr = absC.tex(mode);
    if (pow > 0 && absC.isOne()) cStr = "";
    const vStr = pow === 0 ? "" : pow === 1 ? v : `${v}^{${pow}}`;
    return `${sign}${cStr}${vStr}`;
  }

  function formatPolyTex(coeffsRaw, v = "x", mode = "exact") {
    const P = trimPoly(coeffsRaw);
    const deg = P.length - 1;
    let out = "";
    let first = true;
    for (let i = 0; i < P.length; i++) {
      if (P[i].isZero()) continue;
      out += formatTermTex(P[i], deg - i, first, v, mode);
      first = false;
    }
    return out || "0";
  }

  function formatPolyStr(coeffsRaw, v = "x", mode = "exact") {
    const P = trimPoly(coeffsRaw);
    const deg = P.length - 1;
    let out = "";
    let first = true;
    for (let i = 0; i < P.length; i++) {
      const c = P[i];
      if (c.isZero()) continue;
      const pow = deg - i;
      const neg = c.isNeg();
      const ac = c.abs();
      const sign = first ? (neg ? "-" : "") : (neg ? " - " : " + ");
      const cStr = (pow > 0 && ac.isOne()) ? "" : ac.str(mode);
      const vStr = pow === 0 ? "" : pow === 1 ? v : `${v}^${pow}`;
      out += `${sign}${cStr}${vStr}`;
      first = false;
    }
    return out || "0";
  }

  function parseCoeffList(str) {
    if (Array.isArray(str)) return str.map((x) => tryParseFrac(x)).filter(Boolean);
    const raw = String(str || "").trim();
    if (!raw) return null;
    // Human polynomial expression (contains x or X)
    if (/[xX]/.test(raw)) {
      let s = raw
        .replace(/−/g, "-")
        .replace(/²/g, "^2").replace(/³/g, "^3").replace(/⁴/g, "^4").replace(/⁵/g, "^5")
        .replace(/\*/g, "")
        .replace(/\s+/g, "");
      // Split into signed terms
      const terms = s.match(/[+-]?[^+-]+/g);
      if (!terms || !terms.length) return null;
      const map = new Map();
      let maxDeg = 0;
      for (const t of terms) {
        const m = t.match(/^([+-]?(?:\d+(?:\/\d+)?|\d*\.\d+)?)?[xX](?:\^(\d+))?$/);
        if (m) {
          let cStr = m[1];
          if (!cStr || cStr === "+") cStr = "1";
          else if (cStr === "-") cStr = "-1";
          const cf = tryParseFrac(cStr);
          if (!cf) return null;
          const deg = m[2] !== undefined ? Number(m[2]) : 1;
          if (deg > 8) return null;
          maxDeg = Math.max(maxDeg, deg);
          map.set(deg, (map.get(deg) || Frac.of(0)).add(cf));
        } else {
          const cf = tryParseFrac(t);
          if (!cf) return null;
          map.set(0, (map.get(0) || Frac.of(0)).add(cf));
        }
      }
      const out = [];
      for (let d = maxDeg; d >= 0; d--) out.push(map.get(d) || Frac.of(0));
      return trimPoly(out);
    }
    // Comma/space-separated descending coefficient fallback
    const parts = raw.split(/[,\s]+/).map((s) => s.trim()).filter(Boolean);
    const out = [];
    for (const p of parts) {
      const f = tryParseFrac(p);
      if (!f) return null;
      out.push(f);
    }
    return out.length ? trimPoly(out) : null;
  }

  function intDivisors(n) {
    n = Math.abs(Math.trunc(n));
    if (n === 0) return [1];
    const small = [], large = [];
    for (let i = 1; i * i <= n; i++) {
      if (n % i === 0) {
        small.push(i);
        if (i * i !== n) large.push(n / i);
      }
    }
    return small.concat(large.reverse());
  }

  function rationalZeroCandidates(coeffs) {
    const P = trimPoly(coeffs);
    // Clear denominators
    let lcmD = 1n;
    for (const c of P) lcmD = blcm(lcmD, c.d);
    const ints = P.map((c) => Number(c.n * (lcmD / c.d)));
    // Strip trailing zero powers
    let end = ints.length - 1;
    while (end > 0 && ints[end] === 0) end--;
    const a0 = Math.abs(ints[end]);
    const an = Math.abs(ints[0]);
    if (!a0 || !an || a0 > 2000 || an > 2000) return [];
    const pDivs = intDivisors(a0);
    const qDivs = intDivisors(an);
    const seen = new Set();
    const list = [];
    for (const p of pDivs) {
      for (const q of qDivs) {
        const f = new Frac(p, q);
        const key = f.str();
        if (!seen.has(key)) {
          seen.add(key);
          list.push(f);
          list.push(f.neg());
        }
      }
    }
    list.sort((a, b) => a.cmp(b));
    return list;
  }

  function descartesSigns(coeffs) {
    const P = trimPoly(coeffs);
    const countVar = (arr) => {
      const nz = arr.filter((c) => !c.isZero());
      let v = 0;
      for (let i = 1; i < nz.length; i++) {
        if (nz[i - 1].isNeg() !== nz[i].isNeg()) v++;
      }
      const counts = [];
      for (let k = v; k >= 0; k -= 2) counts.push(k);
      return { variations: v, possible: counts };
    };
    const deg = P.length - 1;
    const negX = P.map((c, idx) => ((deg - idx) % 2 === 1 ? c.neg() : c));
    return { pos: countVar(P), neg: countVar(negX) };
  }

  function factorPolynomialExact(coeffsRaw) {
    let rem = trimPoly(coeffsRaw);
    const roots = []; // { kind: 'rat'|'rad'|'complex', frac?, val?, mult, tex, str }
    const addRatRoot = (f) => {
      const ex = roots.find((r) => r.kind === "rat" && r.frac.eq(f));
      if (ex) ex.mult++;
      else roots.push({ kind: "rat", frac: f, val: f.val(), mult: 1, tex: f.tex(), str: f.str() });
    };
    // Factor out x = 0 roots
    while (rem.length > 1 && rem[rem.length - 1].isZero()) {
      addRatRoot(Frac.of(0));
      rem = rem.slice(0, -1);
    }
    // Extract rational roots via synthetic division
    let progress = true;
    while (progress && polyDeg(rem) >= 1) {
      progress = false;
      if (polyDeg(rem) === 1) {
        const r = rem[1].neg().div(rem[0]);
        addRatRoot(r);
        rem = [rem[0]];
        break;
      }
      const cands = rationalZeroCandidates(rem);
      for (const cand of cands) {
        if (evalPolyFrac(rem, cand).isZero()) {
          addRatRoot(cand);
          const sd = syntheticDivide(rem, cand);
          rem = sd.quotient;
          progress = true;
          break;
        }
      }
    }
    // If remaining quadratic, solve exactly
    const extraRoots = [];
    if (polyDeg(rem) === 2) {
      let lcmD = blcm(blcm(rem[0].d, rem[1].d), rem[2].d);
      let a = Number(rem[0].n * (lcmD / rem[0].d));
      let b = Number(rem[1].n * (lcmD / rem[1].d));
      let c = Number(rem[2].n * (lcmD / rem[2].d));
      const disc = b * b - 4 * a * c;
      if (disc > 0) {
        const s = simplifySqrtInt(disc);
        const r1 = (-b - Math.sqrt(disc)) / (2 * a);
        const r2 = (-b + Math.sqrt(disc)) / (2 * a);
        extraRoots.push({
          kind: "rad", val: r1, mult: 1,
          tex: formatQuadRootTex(-b, s.out, s.rad, 2 * a, -1, false),
          str: formatNumberClean(r1)
        });
        extraRoots.push({
          kind: "rad", val: r2, mult: 1,
          tex: formatQuadRootTex(-b, s.out, s.rad, 2 * a, 1, false),
          str: formatNumberClean(r2)
        });
      } else if (disc < 0) {
        const s = simplifySqrtInt(-disc);
        extraRoots.push({
          kind: "complex", val: null, mult: 1,
          tex: formatQuadRootTex(-b, s.out, s.rad, 2 * a, 1, true),
          str: "complex"
        });
        extraRoots.push({
          kind: "complex", val: null, mult: 1,
          tex: formatQuadRootTex(-b, s.out, s.rad, 2 * a, -1, true),
          str: "complex"
        });
      }
    }
    return { lead: trimPoly(coeffsRaw)[0], rationalRoots: roots, extraRoots, remaining: rem };
  }

  // =========================================================================
  // 3. INSTRUMENT 1: FUNCTIONS, TRANSFORMATIONS, DIFFERENCE QUOTIENT & COMP
  // =========================================================================
  const FUNC_FAMILIES = {
    quad: {
      name: "Quadratic", short: "x²", parentTex: "x^2",
      evalBase: (u) => u * u,
      baseSym: "even",
      domainNote: "(-\\infty, \\infty)"
    },
    cubic: {
      name: "Cubic", short: "x³", parentTex: "x^3",
      evalBase: (u) => u * u * u,
      baseSym: "odd",
      domainNote: "(-\\infty, \\infty)"
    },
    sqrt: {
      name: "Square root", short: "√x", parentTex: "\\sqrt{x}",
      evalBase: (u) => (u >= -1e-12 ? Math.sqrt(Math.max(0, u)) : NaN),
      baseSym: "neither",
      domainNote: "[0, \\infty)"
    },
    abs: {
      name: "Absolute value", short: "|x|", parentTex: "|x|",
      evalBase: (u) => Math.abs(u),
      baseSym: "even",
      domainNote: "(-\\infty, \\infty)"
    },
    recip: {
      name: "Reciprocal", short: "1/x", parentTex: "\\frac{1}{x}",
      evalBase: (u) => (Math.abs(u) > 1e-9 ? 1 / u : NaN),
      baseSym: "odd",
      domainNote: "(-\\infty, 0) \\cup (0, \\infty)"
    },
    exp: {
      name: "Exponential (base 2)", short: "2ˣ", parentTex: "2^x",
      evalBase: (u) => Math.pow(2, u),
      baseSym: "neither",
      domainNote: "(-\\infty, \\infty)"
    },
    log: {
      name: "Logarithm (base 2)", short: "log₂x", parentTex: "\\log_2(x)",
      evalBase: (u) => (u > 1e-9 ? Math.log2(u) : NaN),
      baseSym: "neither",
      domainNote: "(0, \\infty)"
    },
    sin: {
      name: "Sine", short: "sin x", parentTex: "\\sin(x)",
      evalBase: (u) => Math.sin(u),
      baseSym: "odd",
      domainNote: "(-\\infty, \\infty)"
    }
  };

  function analyzeFunctionTransform({ family = "quad", a = 1, b = 1, h = 0, k = 0, evalX = 1, dqH = 0.5, mode = "exact" }) {
    const fam = FUNC_FAMILIES[family] || FUNC_FAMILIES.quad;
    const aF = Frac.of(a), bF = Frac.of(b), hF = Frac.of(h), kF = Frac.of(k);
    const aV = aF.val(), bV = bF.val(), hV = hF.val(), kV = kF.val();
    if (aF.isZero() || bF.isZero()) {
      return { error: "Parameters a and b must be non-zero for a valid transformation." };
    }

    const evalFn = (x) => aV * fam.evalBase(bV * (x - hV)) + kV;

    // Build exact formula TeX for g(x) = a * f(b(x - h)) + k
    const innerShift = hF.isZero() ? "x" : `(x ${hF.isNeg() ? "+" : "-"} ${hF.abs().tex(mode)})`;
    let inner;
    if (bF.isOne()) inner = hF.isZero() ? "x" : `x ${hF.isNeg() ? "+" : "-"} ${hF.abs().tex(mode)}`;
    else if (bF.isNegOne()) inner = hF.isZero() ? "-x" : `-${innerShift}`;
    else inner = `${bF.tex(mode)}${innerShift}`;

    let core;
    if (family === "quad") core = (bF.isOne() && hF.isZero()) ? "x^2" : `(${inner})^2`;
    else if (family === "cubic") core = (bF.isOne() && hF.isZero()) ? "x^3" : `(${inner})^3`;
    else if (family === "sqrt") core = `\\sqrt{${inner}}`;
    else if (family === "abs") core = `|${inner}|`;
    else if (family === "recip") core = `\\frac{1}{${inner}}`;
    else if (family === "exp") core = `2^{${inner}}`;
    else if (family === "log") core = `\\log_2\\left(${inner}\\right)`;
    else core = `\\sin\\left(${inner}\\right)`;

    const aPrefix = aF.isOne() ? "" : aF.isNegOne() ? "-" : (family === "exp" ? `${aF.tex(mode)}\\cdot ` : `${aF.tex(mode)}`);
    const kSuffix = kF.isZero() ? "" : ` ${kF.isNeg() ? "-" : "+"} ${kF.abs().tex(mode)}`;
    const formulaTex = `g(x) = ${aPrefix}${core}${kSuffix}`;

    // Domain & Range
    let domainTex = "(-\\infty, \\infty)";
    let rangeTex = "(-\\infty, \\infty)";
    if (family === "quad" || family === "abs") {
      rangeTex = aV > 0 ? `[${kF.tex(mode)}, \\infty)` : `(-\\infty, ${kF.tex(mode)}]`;
    } else if (family === "sqrt") {
      domainTex = bV > 0 ? `[${hF.tex(mode)}, \\infty)` : `(-\\infty, ${hF.tex(mode)}]`;
      rangeTex = aV > 0 ? `[${kF.tex(mode)}, \\infty)` : `(-\\infty, ${kF.tex(mode)}]`;
    } else if (family === "recip") {
      domainTex = `(-\\infty, ${hF.tex(mode)}) \\cup (${hF.tex(mode)}, \\infty)`;
      rangeTex = `(-\\infty, ${kF.tex(mode)}) \\cup (${kF.tex(mode)}, \\infty)`;
    } else if (family === "exp") {
      rangeTex = aV > 0 ? `(${kF.tex(mode)}, \\infty)` : `(-\\infty, ${kF.tex(mode)})`;
    } else if (family === "log") {
      domainTex = bV > 0 ? `(${hF.tex(mode)}, \\infty)` : `(-\\infty, ${hF.tex(mode)})`;
    } else if (family === "sin") {
      const lo = kF.sub(aF.abs()), hi = kF.add(aF.abs());
      rangeTex = `[${lo.tex(mode)}, ${hi.tex(mode)}]`;
    }

    // Symmetry check (numeric + exact structural verification)
    let symmetry = "Neither";
    if (hF.isZero()) {
      if (fam.baseSym === "even") symmetry = "Even";
      else if (fam.baseSym === "odd" && kF.isZero()) symmetry = "Odd";
    }
    const symDetail = symmetry === "Even"
      ? "g(-x) = g(x) · y-axis symmetry"
      : symmetry === "Odd"
        ? "g(-x) = -g(x) · origin symmetry"
        : "No y-axis or origin symmetry";

    // Transformation steps in Miller & Gerken §2.6 order (horizontal scale/reflect -> shift -> vertical scale/reflect -> vertical shift)
    const steps = [{ title: `Start with parent function f(x) = ${fam.name}`, tex: `f(x) = ${fam.parentTex}` }];
    if (!bF.isOne()) {
      const bAbs = bF.abs();
      if (bF.isNeg()) steps.push({ title: "Reflect horizontally across the y-axis", tex: `y = f(-x)` });
      if (!bAbs.isOne()) {
        const kind = bAbs.val() > 1 ? `shrink horizontally by factor ${bAbs.inv().str()}` : `stretch horizontally by factor ${bAbs.inv().str()}`;
        steps.push({ title: `Horizontal scaling: ${kind}`, tex: `y = f(${bF.tex(mode)}x)` });
      }
    }
    if (!hF.isZero()) {
      const dir = hF.isPos() ? `right by ${hF.abs().str(mode)}` : `left by ${hF.abs().str(mode)}`;
      steps.push({ title: `Shift horizontally ${dir}`, tex: `y = f(${inner})` });
    }
    if (!aF.isOne()) {
      const aAbs = aF.abs();
      if (!aAbs.isOne()) {
        const kind = aAbs.val() > 1 ? `stretch vertically by factor ${aAbs.str(mode)}` : `shrink vertically by factor ${aAbs.str(mode)}`;
        steps.push({ title: `Vertical scaling: ${kind}`, tex: `y = ${aAbs.tex(mode)}f(${inner})` });
      }
      if (aF.isNeg()) steps.push({ title: "Reflect vertically across the x-axis", tex: `y = ${aF.tex(mode)}f(${inner})` });
    }
    if (!kF.isZero()) {
      const dir = kF.isPos() ? `up by ${kF.abs().str(mode)}` : `down by ${kF.abs().str(mode)}`;
      steps.push({ title: `Shift vertically ${dir}`, tex: formulaTex });
    }

    // Difference Quotient at evalX with step dqH
    const x0 = Number(evalX);
    const dh = Math.abs(Number(dqH)) < 1e-6 ? 0.5 : Number(dqH);
    const y0 = evalFn(x0);
    const y1 = evalFn(x0 + dh);
    const secantSlope = (Number.isFinite(y0) && Number.isFinite(y1)) ? (y1 - y0) / dh : NaN;
    // Derivative estimate for Calculus bridge preview
    const eps = 1e-5;
    const tangentEst = (evalFn(x0 + eps) - evalFn(x0 - eps)) / (2 * eps);

    // Symbolic difference quotient for quadratic (exact!)
    let symbolicDqTex = "\\frac{g(x+h) - g(x)}{h}";
    if (family === "quad") {
      // g(x) = A x^2 + B x + C where A = a b^2, B = -2 a b^2 h0
      const A = aF.mul(bF).mul(bF);
      const B = A.mul(hF).mul(-2);
      const twoA = A.mul(2);
      symbolicDqTex = `\\frac{g(x+h)-g(x)}{h} = ${formatPolyTex([twoA, B], "x", mode)} ${A.isNeg() ? "-" : "+"} ${A.abs().isOne() ? "" : A.abs().tex(mode)}h`;
    } else if (family === "cubic") {
      const A = aF.mul(bF.pow(3));
      symbolicDqTex = `\\lim_{h\\to 0}\\frac{g(x+h)-g(x)}{h} = ${A.mul(3).tex(mode)}(x ${hF.isNeg() ? "+" : "-"} ${hF.abs().tex(mode)})^2`;
    } else if (family === "recip") {
      symbolicDqTex = `\\frac{g(x+h)-g(x)}{h} = \\frac{${aF.neg().tex(mode)}}{${bF.isOne() ? "" : bF.tex(mode)}(x+h-${hF.tex(mode)})(x-${hF.tex(mode)})}`;
    }

    const dqTable = [1, 0.1, 0.01, 0.001].map((step) => {
      const f1 = evalFn(x0 + step);
      const slope = (Number.isFinite(y0) && Number.isFinite(f1)) ? (f1 - y0) / step : NaN;
      return { h: step, slope };
    });

    return {
      family, fam, aF, bF, hF, kF, evalFn, formulaTex, domainTex, rangeTex,
      symmetry, symDetail, steps, x0, dh, y0, y1, secantSlope, tangentEst,
      symbolicDqTex, dqTable
    };
  }

  // Two-stage composite domain analyzer (f o g)(x) for §2.8
  function analyzeCompositeDomain({ fKind = "recip", fC = 3, gKind = "sqrt", gC = 2 }) {
    const fc = Frac.of(fC);
    const gc = Frac.of(gC);
    const xSub = (c) => c.isZero() ? "x" : c.isNeg() ? `x + ${c.abs().tex()}` : `x - ${c.tex()}`;
    const subC = (expr, c) => c.isZero() ? expr : c.isNeg() ? `${expr} + ${c.abs().tex()}` : `${expr} - ${c.tex()}`;
    const xFc = xSub(fc), xGc = xSub(gc);
    // fKind: 'recip' -> 1/(x - fC), 'sqrt' -> sqrt(x - fC)
    // gKind: 'sqrt' -> sqrt(x - gC), 'recip' -> 1/(x - gC)
    const fTex = fKind === "recip" ? `f(x) = \\frac{1}{${xFc}}` : `f(x) = \\sqrt{${xFc}}`;
    const gTex = gKind === "sqrt" ? `g(x) = \\sqrt{${xGc}}` : `g(x) = \\frac{1}{${xGc}}`;
    const steps = [];
    let compTex = "";
    let domainTex = "";
    let domainStr = "";

    if (fKind === "recip" && gKind === "sqrt") {
      compTex = `(f \\circ g)(x) = \\frac{1}{${subC(`\\sqrt{${xGc}}`, fc)}}`;
      steps.push({ title: "Stage 1 — Inner domain of g(x)", tex: `${xGc} \\ge 0 \\implies x \\ge ${gc.tex()}` });
      if (fc.isNeg()) {
        steps.push({ title: "Stage 2 — Denominator exclusion", tex: `\\sqrt{${xGc}} \\ne ${fc.tex()} \\text{ (always true since } \\sqrt{\\cdot} \\ge 0\\text{)}` });
        domainTex = `[${gc.tex()}, \\infty)`;
        domainStr = `[${gc.str()}, inf)`;
      } else if (fc.isZero()) {
        steps.push({ title: "Stage 2 — Denominator exclusion", tex: `\\sqrt{${xGc}} \\ne 0 \\implies x \\ne ${gc.tex()}` });
        domainTex = `(${gc.tex()}, \\infty)`;
        domainStr = `(${gc.str()}, inf)`;
      } else {
        const excl = gc.add(fc.mul(fc));
        steps.push({ title: "Stage 2 — Denominator exclusion", tex: `\\sqrt{${xGc}} \\ne ${fc.tex()} \\implies ${xGc} \\ne ${fc.mul(fc).tex()} \\implies x \\ne ${excl.tex()}` });
        domainTex = `[${gc.tex()}, ${excl.tex()}) \\cup (${excl.tex()}, \\infty)`;
        domainStr = `[${gc.str()}, ${excl.str()}) U (${excl.str()}, inf)`;
      }
    } else if (fKind === "recip" && gKind === "recip") {
      compTex = `(f \\circ g)(x) = \\frac{1}{${subC(`\\frac{1}{${xGc}}`, fc)}}`;
      steps.push({ title: "Stage 1 — Inner pole of g(x) (never forget before simplifying!)", tex: `${xGc} \\ne 0 \\implies x \\ne ${gc.tex()}` });
      if (fc.isZero()) {
        steps.push({ title: "Stage 2 — Outer denominator exclusion", tex: `\\frac{1}{${xGc}} \\ne 0 \\text{ (always true)}` });
        domainTex = `(-\\infty, ${gc.tex()}) \\cup (${gc.tex()}, \\infty)`;
        domainStr = `(-inf, ${gc.str()}) U (${gc.str()}, inf)`;
      } else {
        const excl2 = gc.add(fc.inv());
        steps.push({ title: "Stage 2 — Outer denominator exclusion", tex: `\\frac{1}{${xGc}} \\ne ${fc.tex()} \\implies ${xGc} \\ne ${fc.inv().tex()} \\implies x \\ne ${excl2.tex()}` });
        const pts = [gc, excl2].sort((u, v) => u.cmp(v));
        domainTex = `(-\\infty, ${pts[0].tex()}) \\cup (${pts[0].tex()}, ${pts[1].tex()}) \\cup (${pts[1].tex()}, \\infty)`;
        domainStr = `(-inf, ${pts[0].str()}) U (${pts[0].str()}, ${pts[1].str()}) U (${pts[1].str()}, inf)`;
      }
    } else if (fKind === "sqrt" && gKind === "sqrt") {
      compTex = `(f \\circ g)(x) = \\sqrt{${subC(`\\sqrt{${xGc}}`, fc)}}`;
      steps.push({ title: "Stage 1 — Inner domain of g(x)", tex: `x \\ge ${gc.tex()}` });
      if (fc.isNeg() || fc.isZero()) {
        steps.push({ title: "Stage 2 — Outer radical non-negative", tex: `\\sqrt{${xGc}} \\ge ${fc.tex()} \\text{ holds for all } x \\ge ${gc.tex()}` });
        domainTex = `[${gc.tex()}, \\infty)`;
        domainStr = `[${gc.str()}, inf)`;
      } else {
        const lo = gc.add(fc.mul(fc));
        steps.push({ title: "Stage 2 — Outer radical non-negative", tex: `\\sqrt{${xGc}} \\ge ${fc.tex()} \\implies x \\ge ${lo.tex()}` });
        domainTex = `[${lo.tex()}, \\infty)`;
        domainStr = `[${lo.str()}, inf)`;
      }
    } else {
      // fKind === 'sqrt' && gKind === 'recip'
      compTex = `(f \\circ g)(x) = \\sqrt{${subC(`\\frac{1}{${xGc}}`, fc)}}`;
      steps.push({ title: "Stage 1 — Inner pole of g(x)", tex: `x \\ne ${gc.tex()}` });
      if (fc.isZero()) {
        steps.push({ title: "Stage 2 — Require 1/(x - c) >= 0", tex: `x - ${gc.tex()} > 0 \\implies x > ${gc.tex()}` });
        domainTex = `(${gc.tex()}, \\infty)`;
        domainStr = `(${gc.str()}, inf)`;
      } else if (fc.isPos()) {
        const hi = gc.add(fc.inv());
        steps.push({ title: "Stage 2 — Solve rational inequality 1/(x-g) - f >= 0", tex: `\\frac{1 - ${fc.tex()}(x - ${gc.tex()})}{x - ${gc.tex()}} \\ge 0 \\implies ${gc.tex()} < x \\le ${hi.tex()}` });
        domainTex = `(${gc.tex()}, ${hi.tex()}]`;
        domainStr = `(${gc.str()}, ${hi.str()}]`;
      } else {
        const lo = gc.add(fc.inv());
        steps.push({ title: "Stage 2 — Solve rational inequality 1/(x-g) - f >= 0", tex: `x \\le ${lo.tex()} \\text{ or } x > ${gc.tex()}` });
        domainTex = `(-\\infty, ${lo.tex()}] \\cup (${gc.tex()}, \\infty)`;
        domainStr = `(-inf, ${lo.str()}] U (${gc.str()}, inf)`;
      }
    }

    return { fTex, gTex, compTex, domainTex, domainStr, steps };
  }

  // =========================================================================
  // 4. INSTRUMENT 2: ALGEBRA, COMPLEX a+bi, EQUATIONS & INEQUALITIES (Ch 1)
  // =========================================================================
  function analyzeAlgebra(kind, p, mode = "exact") {
    if (kind === "complex") {
      const a = Frac.of(p.a ?? 3), b = Frac.of(p.b ?? -4);
      const c = Frac.of(p.c ?? 2), d = Frac.of(p.d ?? 5);
      const powN = Math.trunc(Number(p.powN ?? 23));
      const sum = { re: a.add(c), im: b.add(d) };
      const diff = { re: a.sub(c), im: b.sub(d) };
      const prod = { re: a.mul(c).sub(b.mul(d)), im: a.mul(d).add(b.mul(c)) };
      const denom = c.mul(c).add(d.mul(d));
      const quot = denom.isZero() ? null : {
        re: a.mul(c).add(b.mul(d)).div(denom),
        im: b.mul(c).sub(a.mul(d)).div(denom)
      };
      const mod4 = ((powN % 4) + 4) % 4;
      const iCycle = ["1", "i", "-1", "-i"];
      const z1Tex = formatComplexTex(a, b, mode);
      const z2Tex = formatComplexTex(c, d, mode);
      const conjTex = formatComplexTex(c, d.neg(), mode);
      const steps = [
        { title: "Standard form inputs", tex: `z_1 = ${z1Tex}, \\quad z_2 = ${z2Tex}` },
        { title: "Multiply by FOIL and substitute i^2 = -1", tex: `z_1 z_2 = (${a.tex(mode)})(${c.tex(mode)}) - (${b.tex(mode)})(${d.tex(mode)}) + [(${a.tex(mode)})(${d.tex(mode)}) + (${b.tex(mode)})(${c.tex(mode)})]i = ${formatComplexTex(prod.re, prod.im, mode)}` },
        quot ? {
          title: "Divide using the complex conjugate of the denominator",
          tex: `\\frac{z_1}{z_2} = \\frac{(${z1Tex})(${conjTex})}{(${c.tex(mode)})^2 + (${d.tex(mode)})^2} = \\frac{${formatComplexTex(a.mul(c).add(b.mul(d)), b.mul(c).sub(a.mul(d)), mode)}}{${denom.tex(mode)}} = ${formatComplexTex(quot.re, quot.im, mode)}`
        } : { title: "Division undefined", tex: `z_2 = 0` },
        { title: `Cyclic power of i (remainder mod 4 = ${mod4})`, tex: `i^{${powN}} = i^{4(${Math.floor(powN / 4)}) + ${mod4}} = i^{${mod4}} = ${iCycle[mod4]}` }
      ];
      return {
        kind, z1Tex, z2Tex, sumTex: formatComplexTex(sum.re, sum.im, mode),
        diffTex: formatComplexTex(diff.re, diff.im, mode),
        prodTex: formatComplexTex(prod.re, prod.im, mode),
        quotTex: quot ? formatComplexTex(quot.re, quot.im, mode) : "\\text{undefined}",
        powN, mod4, iPowTex: iCycle[mod4], steps
      };
    }

    if (kind === "abs_ineq") {
      // |a*x + b| op c
      const a = Frac.of(p.a ?? 2), b = Frac.of(p.b ?? -5), c = Frac.of(p.c ?? 7);
      const op = p.op || "<=";
      if (a.isZero()) return { error: "Coefficient a must be non-zero." };
      const opTex = op === "<=" ? "\\le" : op === ">=" ? "\\ge" : op;
      const eqTex = `\\left|${formatPolyTex([a, b], "x", mode)}\\right| ${opTex} ${c.tex(mode)}`;
      const steps = [{ title: "Identify absolute value inequality", tex: eqTex }];
      let solTex = "", solStr = "", status = "Normal";

      const isLess = op === "<" || op === "<=";
      const inclusive = op === "<=" || op === ">=";

      if (c.isNeg()) {
        if (isLess) {
          status = "Empty set";
          solTex = "\\emptyset \\text{ (no real solution)}";
          solStr = "no solution";
          steps.push({ title: "Edge case c < 0", tex: `|u| \\ge 0 \\text{ can never be } ${opTex} ${c.tex(mode)} \\implies \\emptyset` });
        } else {
          status = "All real numbers";
          solTex = "(-\\infty, \\infty)";
          solStr = "(-inf, inf)";
          steps.push({ title: "Edge case c < 0", tex: `|u| \\ge 0 > ${c.tex(mode)} \\text{ for every real } x \\implies (-\\infty, \\infty)` });
        }
      } else if (c.isZero()) {
        const root = b.neg().div(a);
        if (op === "<") {
          status = "Empty set"; solTex = "\\emptyset"; solStr = "no solution";
          steps.push({ title: "Edge case |u| < 0", tex: `\\text{Impossible since } |u| \\ge 0 \\implies \\emptyset` });
        } else if (op === "<=") {
          status = "Single point"; solTex = `\\{${root.tex(mode)}\\}`; solStr = `{${root.str(mode)}}`;
          steps.push({ title: "Edge case |u| <= 0 reduces to u = 0", tex: `${formatPolyTex([a, b], "x", mode)} = 0 \\implies x = ${root.tex(mode)}` });
        } else if (op === ">=") {
          status = "All real numbers"; solTex = "(-\\infty, \\infty)"; solStr = "(-inf, inf)";
          steps.push({ title: "Edge case |u| >= 0", tex: `\\text{Always true} \\implies (-\\infty, \\infty)` });
        } else {
          status = "Punctured line";
          solTex = `(-\\infty, ${root.tex(mode)}) \\cup (${root.tex(mode)}, \\infty)`;
          solStr = `(-inf, ${root.str(mode)}) U (${root.str(mode)}, inf)`;
          steps.push({ title: "Edge case |u| > 0 holds everywhere except u = 0", tex: `${formatPolyTex([a, b], "x", mode)} \\ne 0 \\implies x \\ne ${root.tex(mode)}` });
        }
      } else {
        const r1 = c.neg().sub(b).div(a);
        const r2 = c.sub(b).div(a);
        const lo = r1.cmp(r2) <= 0 ? r1 : r2;
        const hi = r1.cmp(r2) <= 0 ? r2 : r1;
        const lb = inclusive ? "[" : "(", rb = inclusive ? "]" : ")";
        if (isLess) {
          steps.push({ title: "Rewrite as bounded 'AND' compound inequality", tex: `${c.neg().tex(mode)} ${opTex} ${formatPolyTex([a, b], "x", mode)} ${opTex} ${c.tex(mode)}` });
          steps.push({ title: a.isNeg() ? "Isolate x (divide by negative a: reverse signs!)" : "Isolate x", tex: `${lo.tex(mode)} ${opTex} x ${opTex} ${hi.tex(mode)}` });
          solTex = `${lb}${lo.tex(mode)}, ${hi.tex(mode)}${rb}`;
          solStr = `${lb}${lo.str(mode)}, ${hi.str(mode)}${rb}`;
        } else {
          steps.push({ title: "Split into disjunctive 'OR' compound inequality", tex: `${formatPolyTex([a, b], "x", mode)} ${op === ">" ? "<" : "\\le"} ${c.neg().tex(mode)} \\quad \\text{or} \\quad ${formatPolyTex([a, b], "x", mode)} ${opTex} ${c.tex(mode)}` });
          steps.push({ title: a.isNeg() ? "Solve each branch (reverse signs on negative division)" : "Solve each branch", tex: `x ${inclusive ? "\\le" : "<"} ${lo.tex(mode)} \\quad \\text{or} \\quad x ${inclusive ? "\\ge" : ">"} ${hi.tex(mode)}` });
          solTex = `(-\\infty, ${lo.tex(mode)}${rb} \\cup ${lb}${hi.tex(mode)}, \\infty)`;
          solStr = `(-inf, ${lo.str(mode)}${rb} U ${lb}${hi.str(mode)}, inf)`;
        }
      }
      return { kind, eqTex, solTex, solStr, status, steps };
    }

    if (kind === "radical") {
      // sqrt(a*x + b) = c*x + d
      const a = Frac.of(p.a ?? 2), b = Frac.of(p.b ?? 5), c = Frac.of(p.c ?? 1), d = Frac.of(p.d ?? 1);
      const eqTex = `\\sqrt{${formatPolyTex([a, b], "x", mode)}} = ${formatPolyTex([c, d], "x", mode)}`;
      // Square both sides: c^2 x^2 + (2cd - a)x + (d^2 - b) = 0
      const A = c.mul(c);
      const B = c.mul(d).mul(2).sub(a);
      const C = d.mul(d).sub(b);
      const steps = [
        { title: "Isolate radical and note RHS non-negativity domain", tex: `${eqTex}, \\quad \\text{require } ${formatPolyTex([c, d], "x", mode)} \\ge 0` },
        { title: "Square both sides and collect terms", tex: `${formatPolyTex([a, b], "x", mode)} = (${formatPolyTex([c, d], "x", mode)})^2 \\implies ${formatPolyTex([A, B, C], "x", mode)} = 0` }
      ];
      const candidates = [];
      if (A.isZero()) {
        if (!B.isZero()) candidates.push(C.neg().div(B));
      } else {
        const disc = B.mul(B).sub(A.mul(C).mul(4));
        if (!disc.isNeg()) {
          const dv = disc.val();
          const sNum = Math.sqrt(dv);
          const sFrac = tryParseFrac(Number(sNum.toFixed(6)).toString());
          if (sFrac && sFrac.mul(sFrac).eq(disc)) {
            candidates.push(B.neg().sub(sFrac).div(A.mul(2)));
            if (!disc.isZero()) candidates.push(B.neg().add(sFrac).div(A.mul(2)));
          } else {
            candidates.push(Frac.fromNumber((-B.val() - sNum) / (2 * A.val())));
            candidates.push(Frac.fromNumber((-B.val() + sNum) / (2 * A.val())));
          }
        }
      }
      const valid = [], extraneous = [];
      for (const x of candidates) {
        const lhsIn = a.mul(x).add(b).val();
        const rhs = c.mul(x).add(d).val();
        if (lhsIn >= -1e-7 && rhs >= -1e-7 && Math.abs(Math.sqrt(Math.max(0, lhsIn)) - rhs) < 1e-4) {
          valid.push(x);
        } else {
          extraneous.push(x);
        }
      }
      steps.push({
        title: "Verify every candidate in the original equation (filter extraneous roots)",
        tex: candidates.length
          ? candidates.map((x) => {
            const ok = valid.includes(x);
            return `x = ${x.tex(mode)}: \\text{RHS} = ${c.mul(x).add(d).tex(mode)} \\; (${ok ? "\\text{valid}" : "\\text{extraneous}"})`;
          }).join(" \\\\ ")
          : "\\text{No real candidates from squared equation}"
      });
      return {
        kind, eqTex, valid, extraneous,
        solTex: valid.length ? `\\left\\{${valid.map((v) => v.tex(mode)).join(", ")}\\right\\}` : "\\emptyset",
        extTex: extraneous.length ? extraneous.map((v) => v.tex(mode)).join(", ") : "\\text{None}",
        steps
      };
    }

    // Default: Quadratic equation ax^2 + bx + c = 0
    const a = Frac.of(p.a ?? 2), b = Frac.of(p.b ?? -5), c = Frac.of(p.c ?? -3);
    if (a.isZero()) return { error: "Leading coefficient a must be non-zero." };
    let lcmD = blcm(blcm(a.d, b.d), c.d);
    const ai = Number(a.n * (lcmD / a.d));
    const bi = Number(b.n * (lcmD / b.d));
    const ci = Number(c.n * (lcmD / c.d));
    const disc = bi * bi - 4 * ai * ci;
    const eqTex = `${formatPolyTex([a, b, c], "x", mode)} = 0`;
    const h = b.neg().div(a.mul(2));
    const k = c.sub(b.mul(b).div(a.mul(4)));
    const steps = [
      { title: "Standard form quadratic equation", tex: eqTex },
      { title: "Compute discriminant Δ = b² - 4ac", tex: `\\Delta = (${bi})^2 - 4(${ai})(${ci}) = ${disc}` },
      { title: "Complete the square (vertex form)", tex: `${a.isOne() ? "" : a.tex(mode)}\\left(x ${h.isNeg() ? "+" : "-"} ${h.abs().tex(mode)}\\right)^2 ${k.isZero() ? "" : (k.isNeg() ? `- ${k.abs().tex(mode)}` : `+ ${k.tex(mode)}`)} = 0` }
    ];
    let rootType = "", rootsTex = "";
    if (disc > 0) {
      const s = simplifySqrtInt(disc);
      rootType = s.rad === 1 ? "Two rational roots" : "Two irrational real roots";
      const r1 = formatQuadRootTex(-bi, s.out, s.rad, 2 * ai, -1, false);
      const r2 = formatQuadRootTex(-bi, s.out, s.rad, 2 * ai, 1, false);
      rootsTex = `x_1 = ${r1}, \\quad x_2 = ${r2}`;
      steps.push({ title: "Apply quadratic formula", tex: `x = \\frac{${-bi} \\pm \\sqrt{${disc}}}{${2 * ai}} \\implies ${rootsTex}` });
    } else if (disc === 0) {
      rootType = "One repeated rational root (mult. 2)";
      rootsTex = `x = ${h.tex(mode)}`;
      steps.push({ title: "Repeated real root at vertex", tex: rootsTex });
    } else {
      const s = simplifySqrtInt(-disc);
      rootType = "Complex conjugate pair";
      const r1 = formatQuadRootTex(-bi, s.out, s.rad, 2 * ai, 1, true);
      const r2 = formatQuadRootTex(-bi, s.out, s.rad, 2 * ai, -1, true);
      rootsTex = `x = ${r1}, \\; ${r2}`;
      steps.push({ title: "Apply quadratic formula with √(-1) = i", tex: `x = \\frac{${-bi} \\pm i\\sqrt{${-disc}}}{${2 * ai}} \\implies ${rootsTex}` });
    }
    return { kind: "quad", eqTex, disc, rootType, rootsTex, steps };
  }

  // =========================================================================
  // 5. INSTRUMENT 3: LINES & CIRCLES (§2.1–2.2, 2.4–2.5)
  // =========================================================================
  function analyzeLinesCircles(kind, p, mode = "exact") {
    if (kind === "circle") {
      // A(x^2 + y^2) + Dx + Ey + F = 0
      const A = Frac.of(p.A ?? 1), D = Frac.of(p.D ?? 10), E = Frac.of(p.E ?? -6), F = Frac.of(p.F ?? 25);
      const px = Frac.of(p.px ?? 2), py = Frac.of(p.py ?? 7);
      if (A.isZero()) return { error: "Leading coefficient A must be non-zero." };
      const d = D.div(A), e = E.div(A), f = F.div(A);
      const h = d.div(-2), k = e.div(-2);
      const r2 = h.mul(h).add(k.mul(k)).sub(f);
      const genTex = `${A.isOne() ? "" : A.tex(mode)}x^2 ${A.isNeg() ? "-" : "+"} ${A.abs().isOne() ? "" : A.abs().tex(mode)}y^2 ${D.isZero() ? "" : (D.isNeg() ? `- ${D.abs().tex(mode)}x` : `+ ${D.tex(mode)}x`)} ${E.isZero() ? "" : (E.isNeg() ? `- ${E.abs().tex(mode)}y` : `+ ${E.tex(mode)}y`)} ${F.isZero() ? "" : (F.isNeg() ? `- ${F.abs().tex(mode)}` : `+ ${F.tex(mode)}`)} = 0`;
      const xPart = h.isZero() ? "x^2" : `(x ${h.isNeg() ? "+" : "-"} ${h.abs().tex(mode)})^2`;
      const yPart = k.isZero() ? "y^2" : `(y ${k.isNeg() ? "+" : "-"} ${k.abs().tex(mode)})^2`;
      const stdTex = `${xPart} + ${yPart} = ${r2.tex(mode)}`;
      let classification = "Real circle";
      let radiusTex = "";
      let radiusNum = 0;
      if (r2.isPos()) {
        radiusNum = Math.sqrt(r2.val());
        if (r2.isInt()) {
          radiusTex = formatSqrtRatioTex(1, Number(r2.n), 1);
        } else {
          radiusTex = `\\sqrt{${r2.tex(mode)}}`;
        }
      } else if (r2.isZero()) {
        classification = "Degenerate point circle";
        radiusTex = "0";
      } else {
        classification = "Empty set (no real graph)";
        radiusTex = "\\text{none } (r^2 < 0)";
      }
      // Distance from external point P to center
      const dx = px.sub(h), dy = py.sub(k);
      const dc2 = dx.mul(dx).add(dy.mul(dy));
      const dcNum = Math.sqrt(dc2.val());
      const minDist = r2.isPos() ? Math.abs(dcNum - radiusNum) : NaN;
      const maxDist = r2.isPos() ? dcNum + radiusNum : NaN;
      const steps = [
        { title: "Start from general form", tex: genTex },
        !A.isOne() ? { title: `Divide through by leading coefficient ${A.str(mode)}`, tex: `x^2 + y^2 ${d.isNeg() ? "-" : "+"} ${d.abs().tex(mode)}x ${e.isNeg() ? "-" : "+"} ${e.abs().tex(mode)}y = ${f.neg().tex(mode)}` } : null,
        { title: "Complete the square in x and y", tex: `\\left(x ${h.isNeg() ? "+" : "-"} ${h.abs().tex(mode)}\\right)^2 + \\left(y ${k.isNeg() ? "+" : "-"} ${k.abs().tex(mode)}\\right)^2 = ${f.neg().tex(mode)} + ${h.mul(h).tex(mode)} + ${k.mul(k).tex(mode)} = ${r2.tex(mode)}` },
        { title: `Classify via r² = ${r2.str(mode)}`, tex: `\\text{Center } (${h.tex(mode)}, ${k.tex(mode)}), \\quad r = ${radiusTex}` }
      ].filter(Boolean);
      return {
        kind, genTex, stdTex, h, k, r2, radiusTex, radiusNum, classification,
        px, py, dcNum, minDist, maxDist, steps
      };
    }

    // Points & Lines mode: P1(x1,y1), P2(x2,y2), optional P3(x3,y3)
    const x1 = Frac.of(p.x1 ?? -2), y1 = Frac.of(p.y1 ?? -3);
    const x2 = Frac.of(p.x2 ?? 4), y2 = Frac.of(p.y2 ?? 1);
    const x3 = Frac.of(p.x3 ?? -1), y3 = Frac.of(p.y3 ?? 7);
    const dx = x2.sub(x1), dy = y2.sub(y1);
    if (dx.isZero() && dy.isZero()) {
      return { error: "Points P₁ and P₂ must be distinct to define a line." };
    }
    const d12Sq = dx.mul(dx).add(dy.mul(dy));
    const d13Sq = x3.sub(x1).pow(2).add(y3.sub(y1).pow(2));
    const d23Sq = x3.sub(x2).pow(2).add(y3.sub(y2).pow(2));
    const midX = x1.add(x2).div(2), midY = y1.add(y2).div(2);
    const distTex = d12Sq.isInt() ? formatSqrtRatioTex(1, Number(d12Sq.n), 1) : `\\sqrt{${d12Sq.tex(mode)}}`;
    const sides = [d12Sq, d13Sq, d23Sq].sort((u, v) => u.cmp(v));
    const isRightTri = !sides[0].isZero() && sides[0].add(sides[1]).eq(sides[2]);

    let slopeTex = "\\text{undefined}", lineSlopeIntTex = "", lineStdTex = "", parTex = "", perpTex = "";
    let mFrac = null, bFrac = null, mPerp = null, bPerp = null, bPar = null;
    if (dx.isZero()) {
      lineSlopeIntTex = `x = ${x1.tex(mode)}`;
      lineStdTex = `x = ${x1.tex(mode)}`;
      parTex = `x = ${x3.tex(mode)}`;
      perpTex = `y = ${y3.tex(mode)}`;
    } else {
      mFrac = dy.div(dx);
      bFrac = y1.sub(mFrac.mul(x1));
      slopeTex = mFrac.tex(mode);
      lineSlopeIntTex = `y = ${formatPolyTex([mFrac, bFrac], "x", mode)}`;
      // Integer standard form Ax + By = C with A >= 0
      const lcmD = blcm(mFrac.d, bFrac.d);
      let sA = mFrac.n * (lcmD / mFrac.d);
      let sB = -lcmD;
      let sC = -(bFrac.n * (lcmD / bFrac.d));
      if (sA < 0n || (sA === 0n && sB < 0n)) { sA = -sA; sB = -sB; sC = -sC; }
      const g = bgcd(bgcd(sA, sB), sC);
      sA /= g; sB /= g; sC /= g;
      lineStdTex = `${sA === 0n ? "" : (sA === 1n ? "x" : `${sA}x`)}${sA !== 0n && sB !== 0n ? (sB < 0n ? " - " : " + ") : ""}${sB === 0n ? "" : (babs(sB) === 1n ? "y" : `${babs(sB)}y`)} = ${sC}`;
      bPar = y3.sub(mFrac.mul(x3));
      parTex = `y = ${formatPolyTex([mFrac, bPar], "x", mode)}`;
      if (mFrac.isZero()) {
        perpTex = `x = ${x3.tex(mode)}`;
      } else {
        mPerp = mFrac.inv().neg();
        bPerp = y3.sub(mPerp.mul(x3));
        perpTex = `y = ${formatPolyTex([mPerp, bPerp], "x", mode)}`;
      }
    }
    const steps = [
      { title: "Distance and midpoint between P₁ and P₂", tex: `d = \\sqrt{(${dx.tex(mode)})^2 + (${dy.tex(mode)})^2} = ${distTex}, \\quad M = \\left(${midX.tex(mode)}, ${midY.tex(mode)}\\right)` },
      { title: "Slope and point-slope equation through P₁, P₂", tex: `m = ${slopeTex} \\implies ${lineSlopeIntTex} \\quad (\\text{Standard: } ${lineStdTex})` },
      { title: `Parallel and perpendicular lines through P₃(${x3.str(mode)}, ${y3.str(mode)})`, tex: `\\parallel: \\; ${parTex}, \\qquad \\perp: \\; ${perpTex}` },
      { title: "Right-triangle verification on ΔP₁P₂P₃ (Pythagorean converse)", tex: `d^2 \\text{ sorted} = \\{${sides.map((s) => s.tex(mode)).join(", ")}\\} \\implies ${sides[0].tex(mode)} + ${sides[1].tex(mode)} ${isRightTri ? "=" : "\\ne"} ${sides[2].tex(mode)} \\; (${isRightTri ? "\\text{Right triangle}" : "\\text{Not a right triangle}"})` }
    ];
    return {
      kind: "points", x1, y1, x2, y2, x3, y3, distTex, midX, midY,
      slopeTex, mFrac, bFrac, mPerp, bPerp, bPar, lineSlopeIntTex, lineStdTex,
      parTex, perpTex, isRightTri, steps
    };
  }

  // =========================================================================
  // 6. INSTRUMENT 4: POLYNOMIAL STUDIO (§3.1–3.4)
  // =========================================================================
  function analyzePolynomial(coeffsStr, synCStr = "-2", divStr = "1, 2", mode = "exact") {
    const P = parseCoeffList(coeffsStr);
    if (!P || polyDeg(P) < 1) return { error: "Degree must be ≥ 1." };
    const cSyn = tryParseFrac(synCStr);
    if (!cSyn) return { error: "Invalid test value c." };
    const D = parseCoeffList(divStr);
    if (!D || polyDeg(D) < 1) return { error: "Divisor degree must be ≥ 1." };

    const deg = polyDeg(P);
    const lead = P[0];
    const polyTex = `f(x) = ${formatPolyTex(P, "x", mode)}`;
    const yInt = P[P.length - 1];

    // End behavior
    const evenDeg = deg % 2 === 0;
    const posLead = lead.isPos();
    const leftEnd = evenDeg ? (posLead ? "+\\infty" : "-\\infty") : (posLead ? "-\\infty" : "+\\infty");
    const rightEnd = posLead ? "+\\infty" : "-\\infty";
    const endBehaviorTex = `x \\to -\\infty \\Rightarrow f(x) \\to ${leftEnd}, \\quad x \\to +\\infty \\Rightarrow f(x) \\to ${rightEnd}`;

    // Quadratic vertex form if deg === 2
    let vertexInfo = null;
    if (deg === 2) {
      const a = P[0], b = P[1], c = P[2];
      const h = b.neg().div(a.mul(2));
      const k = evalPolyFrac(P, h);
      const vfTex = `f(x) = ${a.isOne() ? "" : a.isNegOne() ? "-" : a.tex(mode)}\\left(x ${h.isNeg() ? "+" : "-"} ${h.abs().tex(mode)}\\right)^2 ${k.isZero() ? "" : (k.isNeg() ? `- ${k.abs().tex(mode)}` : `+ ${k.tex(mode)}`)}`;
      vertexInfo = {
        h, k, vfTex,
        opening: a.isPos() ? "Upward" : "Downward",
        extLabel: a.isPos() ? "Minimum" : "Maximum",
        axisTex: `x = ${h.tex(mode)}`,
        rangeTex: a.isPos() ? `[${k.tex(mode)}, \\infty)` : `(-\\infty, ${k.tex(mode)}]`
      };
    }

    const syn = syntheticDivide(P, cSyn);
    const ldiv = polyLongDiv(P, D);
    const candidates = rationalZeroCandidates(P);
    const descartes = descartesSigns(P);
    const factored = factorPolynomialExact(P);

    // IVT sign changes on [-6, 6]
    const ivtBrackets = [];
    for (let x = -6; x < 6; x++) {
      const yA = evalPolyNum(P, x), yB = evalPolyNum(P, x + 1);
      if (yA * yB < 0) ivtBrackets.push({ a: x, b: x + 1, yA, yB });
    }

    const allRoots = factored.rationalRoots.concat(factored.extraRoots);
    const zerosSummaryTex = allRoots.length
      ? allRoots.map((r) => `${r.tex}${r.mult > 1 ? `\\text{ (m=${r.mult})}` : ""}`).join(",\\; ")
      : "\\text{No elementary rational/quadratic roots}";

    return {
      P, deg, lead, polyTex, yInt, endBehaviorTex, vertexInfo,
      syn, D, ldiv, candidates, descartes, factored, allRoots, zerosSummaryTex, ivtBrackets
    };
  }

  // =========================================================================
  // 7. INSTRUMENT 5: RATIONAL ANALYZER, f_max/f_min & SIGN CHARTS (§3.5–3.6)
  // =========================================================================
  function analyzeRational(numStr, denStr, ineqOp = ">=", mode = "exact") {
    const P = parseCoeffList(numStr);
    const Q = parseCoeffList(denStr);
    if (!P || !Q || (Q.length === 1 && Q[0].isZero())) {
      return { error: "Enter valid numerator and non-zero denominator coefficients." };
    }
    const origTex = `R(x) = \\frac{${formatPolyTex(P, "x", mode)}}{${formatPolyTex(Q, "x", mode)}}`;
    const fP = factorPolynomialExact(P);
    const fQ = factorPolynomialExact(Q);

    // Cancel common rational linear factors to find holes vs VAs
    let redP = P.slice(), redQ = Q.slice();
    const holes = [];
    for (const r of fQ.rationalRoots) {
      let commonCount = 0;
      while (evalPolyFrac(redP, r.frac).isZero() && evalPolyFrac(redQ, r.frac).isZero()) {
        redP = syntheticDivide(redP, r.frac).quotient;
        redQ = syntheticDivide(redQ, r.frac).quotient;
        commonCount++;
      }
      if (commonCount > 0 && !evalPolyFrac(redQ, r.frac).isZero()) {
        const yHole = evalPolyFrac(redP, r.frac).div(evalPolyFrac(redQ, r.frac));
        holes.push({ x: r.frac, y: yHole, tex: `\\left(${r.frac.tex(mode)}, ${yHole.tex(mode)}\\right)` });
      }
    }

    const fRedP = factorPolynomialExact(redP);
    const fRedQ = factorPolynomialExact(redQ);
    const vas = fRedQ.rationalRoots.concat(fRedQ.extraRoots.filter((r) => r.kind === "rad"));
    const xInts = fRedP.rationalRoots.concat(fRedP.extraRoots.filter((r) => r.kind === "rad"));
    const yInt = evalPolyFrac(Q, 0).isZero() ? null : evalPolyFrac(P, 0).div(evalPolyFrac(Q, 0));

    // Horizontal or Slant Asymptote
    const degP = polyDeg(redP), degQ = polyDeg(redQ);
    let asymKind = "None", asymTex = "\\text{None}", asymPoly = null;
    if (degP < degQ) {
      asymKind = "Horizontal"; asymTex = "y = 0"; asymPoly = [Frac.of(0)];
    } else if (degP === degQ) {
      const ha = redP[0].div(redQ[0]);
      asymKind = "Horizontal"; asymTex = `y = ${ha.tex(mode)}`; asymPoly = [ha];
    } else if (degP === degQ + 1) {
      const div = polyLongDiv(redP, redQ);
      asymKind = "Slant (oblique)";
      asymTex = `y = ${formatPolyTex(div.quotient, "x", mode)}`;
      asymPoly = div.quotient;
    }

    // Asymptote crossing check: solve redP(x) - asymPoly(x)*redQ(x) = 0
    const crossings = [];
    if (asymPoly) {
      const diffPoly = polySub(redP, polyMul(asymPoly, redQ));
      if (polyDeg(diffPoly) >= 1) {
        const cf = factorPolynomialExact(diffPoly);
        for (const r of cf.rationalRoots) {
          if (!evalPolyFrac(redQ, r.frac).isZero()) {
            const yVal = evalPolyFrac(asymPoly, r.frac);
            crossings.push({ x: r.frac, y: yVal, tex: `\\left(${r.frac.tex(mode)}, ${yVal.tex(mode)}\\right)` });
          }
        }
      }
    }

    // Prof. Zheng §3.5 Slide 13: Discriminant Range f_max / f_min for (p2 x^2 + p1 x + p0)/(q2 x^2 + q1 x + q0) with Q(x) > 0
    let discExtrema = null;
    if (polyDeg(P) <= 2 && polyDeg(Q) === 2) {
      const pPad = P.length === 3 ? P : P.length === 2 ? [Frac.of(0), P[0], P[1]] : [Frac.of(0), Frac.of(0), P[0]];
      const q2 = Q[0].val(), q1 = Q[1].val(), q0 = Q[2].val();
      const qDisc = q1 * q1 - 4 * q2 * q0;
      if (qDisc < 0 && q2 > 0) {
        // (q2*a - p2)x^2 + (q1*a - p1)x + (q0*a - p0) = 0 -> Delta(a) = (q1*a - p1)^2 - 4(q2*a - p2)(q0*a - p0) >= 0
        const p2 = pPad[0], p1 = pPad[1], p0 = pPad[2];
        const Q2 = Q[0], Q1 = Q[1], Q0 = Q[2];
        // Coeffs of Delta(a) = A_a a^2 + B_a a + C_a
        const Aa = Q1.pow(2).sub(Q2.mul(Q0).mul(4));
        const Ba = Q1.mul(p1).mul(-2).add(Q2.mul(p0).add(Q0.mul(p2)).mul(4));
        const Ca = p1.pow(2).sub(p2.mul(p0).mul(4));
        // Since qDisc < 0, Aa < 0, so Delta(a) >= 0 holds between roots of Aa*a^2 + Ba*a + Ca = 0
        const lcmD = blcm(blcm(Aa.d, Ba.d), Ca.d);
        const ai = Number(Aa.n * (lcmD / Aa.d));
        const bi = Number(Ba.n * (lcmD / Ba.d));
        const ci = Number(Ca.n * (lcmD / Ca.d));
        const dA = bi * bi - 4 * ai * ci;
        if (dA >= 0 && ai !== 0) {
          const s = simplifySqrtInt(dA);
          // Note ai < 0, so (-bi + sqrt(dA))/(2*ai) is min, (-bi - sqrt(dA))/(2*ai) is max
          const v1 = (-bi + Math.sqrt(dA)) / (2 * ai);
          const v2 = (-bi - Math.sqrt(dA)) / (2 * ai);
          const fMinVal = Math.min(v1, v2), fMaxVal = Math.max(v1, v2);
          const fMinTex = formatQuadRootTex(-bi, s.out, s.rad, 2 * ai, ai < 0 ? 1 : -1, false);
          const fMaxTex = formatQuadRootTex(-bi, s.out, s.rad, 2 * ai, ai < 0 ? -1 : 1, false);
          discExtrema = {
            fMinVal, fMaxVal, fMinTex, fMaxTex,
            deltaPolyTex: formatPolyTex([Aa, Ba, Ca], "a", mode)
          };
        }
      }
    }

    // Sign Chart for R(x) ineqOp 0
    const critMap = new Map();
    for (const r of fP.rationalRoots) critMap.set(r.val.toFixed(8), { val: r.val, tex: r.tex, str: r.str, kind: "zero" });
    for (const r of fP.extraRoots.filter((z) => z.kind === "rad")) critMap.set(r.val.toFixed(8), { val: r.val, tex: r.tex, str: r.str, kind: "zero" });
    for (const r of fQ.rationalRoots) critMap.set(r.val.toFixed(8), { val: r.val, tex: r.tex, str: r.str, kind: "pole" });
    for (const r of fQ.extraRoots.filter((z) => z.kind === "rad")) critMap.set(r.val.toFixed(8), { val: r.val, tex: r.tex, str: r.str, kind: "pole" });
    const crits = Array.from(critMap.values()).sort((a, b) => a.val - b.val);

    const wantPos = ineqOp === ">" || ineqOp === ">=";
    const inclusive = ineqOp === ">=" || ineqOp === "<=";
    const intervals = [];
    const bounds = [-Infinity, ...crits.map((c) => c.val), Infinity];
    for (let i = 0; i < bounds.length - 1; i++) {
      const lo = bounds[i], hi = bounds[i + 1];
      const testX = lo === -Infinity && hi === Infinity ? 0
        : lo === -Infinity ? hi - 1
          : hi === Infinity ? lo + 1
            : (lo + hi) / 2;
      const val = evalPolyNum(P, testX) / evalPolyNum(Q, testX);
      const sign = val > 0 ? "+" : "-";
      const ok = wantPos ? val > 0 : val < 0;
      const loCrit = i > 0 ? crits[i - 1] : null;
      const hiCrit = i < crits.length ? crits[i] : null;
      const lb = loCrit && inclusive && loCrit.kind === "zero" ? "[" : "(";
      const rb = hiCrit && inclusive && hiCrit.kind === "zero" ? "]" : ")";
      const labelTex = `${lb}${loCrit ? loCrit.tex : "-\\infty"}, ${hiCrit ? hiCrit.tex : "\\infty"}${rb}`;
      const labelStr = `${lb}${loCrit ? loCrit.str : "-inf"}, ${hiCrit ? hiCrit.str : "inf"}${rb}`;
      intervals.push({ lo, hi, testX, val, sign, ok, labelTex, labelStr });
    }

    const acceptedParts = intervals.filter((iv) => iv.ok).map((iv) => iv.labelTex);
    const ineqSolTex = acceptedParts.length ? acceptedParts.join(" \\cup ") : "\\emptyset";

    const domainExcl = fQ.rationalRoots.concat(fQ.extraRoots.filter((r) => r.kind === "rad"));
    const domainTex = domainExcl.length
      ? `\\{x \\in \\mathbb{R} \\mid x \\ne ${domainExcl.map((r) => r.tex).join(", ")}\\}`
      : "(-\\infty, \\infty)";

    const evalFn = (x) => {
      const d = evalPolyNum(Q, x);
      return Math.abs(d) < 1e-8 ? NaN : evalPolyNum(P, x) / d;
    };

    return {
      P, Q, redP, redQ, origTex,
      redTex: `R(x) = \\frac{${formatPolyTex(redP, "x", mode)}}{${formatPolyTex(redQ, "x", mode)}}`,
      holes, vas, xInts, yInt, asymKind, asymTex, asymPoly, crossings,
      discExtrema, crits, intervals, ineqOp, ineqSolTex, domainTex, evalFn
    };
  }

  // =========================================================================
  // 8. INSTRUMENT 6: EXPONENTIAL & LOGARITHMIC SOLVER (§4.1–4.5)
  // =========================================================================
  function analyzeExpLog(kind, p, mode = "exact") {
    if (kind === "inverse") {
      // Rational one-to-one f(x) = (ax + b)/(cx + d)
      const a = Frac.of(p.a ?? 2), b = Frac.of(p.b ?? -3), c = Frac.of(p.c ?? 1), d = Frac.of(p.d ?? 4);
      const det = a.mul(d).sub(b.mul(c));
      if (det.isZero()) return { error: "ad - bc = 0: function is constant (not one-to-one)." };
      const fTex = c.isZero()
        ? `f(x) = ${formatPolyTex([a.div(d), b.div(d)], "x", mode)}`
        : `f(x) = \\frac{${formatPolyTex([a, b], "x", mode)}}{${formatPolyTex([c, d], "x", mode)}}`;
      // y(cx + d) = ax + b => x(cy - a) = b - dy => f^-1(x) = (-dx + b)/(cx - a)
      const invTex = c.isZero()
        ? `f^{-1}(x) = ${formatPolyTex([d.div(a), b.neg().div(a)], "x", mode)}`
        : `f^{-1}(x) = \\frac{${formatPolyTex([d.neg(), b], "x", mode)}}{${formatPolyTex([c, a.neg()], "x", mode)}}`;
      const fDomExcl = c.isZero() ? null : d.neg().div(c);
      const fRngExcl = c.isZero() ? null : a.div(c);
      const steps = [
        { title: "Verify one-to-one (Horizontal Line Test / ad - bc ≠ 0)", tex: `ad - bc = (${a.tex(mode)})(${d.tex(mode)}) - (${b.tex(mode)})(${c.tex(mode)}) = ${det.tex(mode)} \\ne 0` },
        { title: "Replace f(x) with y and swap x and y", tex: c.isZero() ? `x = ${formatPolyTex([a.div(d), b.div(d)], "y", mode)}` : `x = \\frac{${formatPolyTex([a, b], "y", mode)}}{${formatPolyTex([c, d], "y", mode)}}` },
        { title: "Solve explicitly for y = f⁻¹(x)", tex: invTex },
        { title: "Domain-Range swap check", tex: fDomExcl ? `\\text{Dom}(f) = \\text{Rng}(f^{-1}) = \\{x \\ne ${fDomExcl.tex(mode)}\\}, \\quad \\text{Rng}(f) = \\text{Dom}(f^{-1}) = \\{y \\ne ${fRngExcl.tex(mode)}\\}` : `\\text{Dom}(f) = \\text{Rng}(f^{-1}) = (-\\infty, \\infty)` }
      ];
      return { kind, fTex, invTex, fDomExcl, fRngExcl, steps };
    }

    if (kind === "log_eval") {
      const base = Frac.of(p.base ?? 2);
      const arg = Frac.of(p.arg ?? 32);
      if (!base.isPos() || base.isOne() || !arg.isPos()) {
        return { error: "Base must satisfy b > 0, b ≠ 1, and argument x > 0." };
      }
      const val = Math.log(arg.val()) / Math.log(base.val());
      // Check for exact simple rational k = p/q with |p|<=12, q<=6
      let exactK = null;
      for (let q = 1; q <= 6; q++) {
        const pCand = Math.round(val * q);
        if (Math.abs(pCand) <= 16 && Math.abs(Math.pow(base.val(), pCand / q) - arg.val()) < 1e-9) {
          exactK = new Frac(pCand, q);
          break;
        }
      }
      const exprTex = `\\log_{${base.tex(mode)}}\\left(${arg.tex(mode)}\\right)`;
      const ansTex = exactK ? exactK.tex(mode) : `\\frac{\\ln(${arg.tex(mode)})}{\\ln(${base.tex(mode)})} \\approx ${formatNumberClean(val, 4)}`;
      const steps = [
        { title: "Convert to equivalent exponential equation b^y = x", tex: `\\left(${base.tex(mode)}\\right)^y = ${arg.tex(mode)}` },
        exactK
          ? { title: "Match exact common base powers", tex: `\\left(${base.tex(mode)}\\right)^{${exactK.tex(mode)}} = ${arg.tex(mode)} \\implies y = ${exactK.tex(mode)}` }
          : { title: "Apply Change-of-Base formula", tex: `${exprTex} = \\frac{\\ln(${arg.tex(mode)})}{\\ln(${base.tex(mode)})} \\approx ${formatNumberClean(val, 5)}` }
      ];
      return { kind, exprTex, ansTex, exactK, val, steps };
    }

    if (kind === "log_eq") {
      // log_b(x + p) + log_b(x + q) = k
      const base = Frac.of(p.base ?? 2);
      const s1 = Frac.of(p.s1 ?? 0), s2 = Frac.of(p.s2 ?? -3), rhs = Frac.of(p.rhs ?? 2);
      if (!base.isPos() || base.isOne()) return { error: "Base must be > 0 and ≠ 1." };
      const bPow = Math.pow(base.val(), rhs.val());
      const bPowF = tryParseFrac(Number(bPow.toFixed(6)).toString()) || Frac.fromNumber(bPow);
      const eqTex = `\\log_{${base.tex(mode)}}(${formatPolyTex([1, s1], "x", mode)}) + \\log_{${base.tex(mode)}}(${formatPolyTex([1, s2], "x", mode)}) = ${rhs.tex(mode)}`;
      // x^2 + (s1+s2)x + (s1*s2 - b^k) = 0
      const B = s1.add(s2);
      const C = s1.mul(s2).sub(bPowF);
      const disc = B.mul(B).sub(C.mul(4));
      const cands = [];
      if (!disc.isNeg()) {
        const sd = Math.sqrt(disc.val());
        const sf = tryParseFrac(Number(sd.toFixed(6)).toString());
        if (sf && sf.mul(sf).eq(disc)) {
          cands.push(B.neg().sub(sf).div(2));
          if (!disc.isZero()) cands.push(B.neg().add(sf).div(2));
        } else {
          cands.push(Frac.fromNumber((-B.val() - sd) / 2));
          cands.push(Frac.fromNumber((-B.val() + sd) / 2));
        }
      }
      const valid = [], extraneous = [];
      for (const x of cands) {
        if (x.add(s1).isPos() && x.add(s2).isPos()) valid.push(x);
        else extraneous.push(x);
      }
      const steps = [
        { title: "Record strict domain restrictions BEFORE condensing", tex: `${formatPolyTex([1, s1], "x", mode)} > 0 \\;\\text{ and }\\; ${formatPolyTex([1, s2], "x", mode)} > 0 \\implies x > ${s1.neg().cmp(s2.neg()) >= 0 ? s1.neg().tex(mode) : s2.neg().tex(mode)}` },
        { title: "Condense sum via Product Property & convert to exponential form", tex: `(${formatPolyTex([1, s1], "x", mode)})(${formatPolyTex([1, s2], "x", mode)}) = ${base.tex(mode)}^{${rhs.tex(mode)}} = ${bPowF.tex(mode)}` },
        { title: "Solve resulting quadratic", tex: `${formatPolyTex([1, B, C], "x", mode)} = 0` },
        { title: "Filter extraneous solutions (Condensation Domain Enlargement Trap)", tex: cands.length ? cands.map((x) => `x = ${x.tex(mode)} \\; (${valid.includes(x) ? "\\text{valid}" : "\\text{rejected: non-positive log argument}"})`).join(" \\\\ ") : "\\text{No real roots}" }
      ];
      return {
        kind, eqTex, valid, extraneous,
        solTex: valid.length ? `\\left\\{${valid.map((v) => v.tex(mode)).join(", ")}\\right\\}` : "\\emptyset",
        extTex: extraneous.length ? extraneous.map((v) => v.tex(mode)).join(", ") : "\\text{None}",
        steps
      };
    }

    // Exp equation: a * b^(px + q) = c  or compounding
    const b = Frac.of(p.b ?? 3), px = Frac.of(p.px ?? 2), q = Frac.of(p.q ?? -1), rhs = Frac.of(p.rhs ?? 27);
    if (!b.isPos() || b.isOne() || px.isZero()) return { error: "Require base b > 0 (b ≠ 1) and p ≠ 0." };
    const eqTex = `${b.tex(mode)}^{${formatPolyTex([px, q], "x", mode)}} = ${rhs.tex(mode)}`;
    if (!rhs.isPos()) {
      return {
        kind: "exp_eq", eqTex, solTex: "\\emptyset",
        steps: [{ title: "Exponential range check", tex: `${b.tex(mode)}^u > 0 \\text{ cannot equal } ${rhs.tex(mode)} \\implies \\emptyset` }]
      };
    }
    const logVal = Math.log(rhs.val()) / Math.log(b.val());
    let exactLog = null;
    for (let den = 1; den <= 6; den++) {
      const num = Math.round(logVal * den);
      if (Math.abs(num) <= 16 && Math.abs(Math.pow(b.val(), num / den) - rhs.val()) < 1e-9) {
        exactLog = new Frac(num, den);
        break;
      }
    }
    const solNum = (logVal - q.val()) / px.val();
    const solExact = exactLog ? exactLog.sub(q).div(px) : null;
    const logRatioTex = `\\frac{\\ln(${rhs.tex(mode)})}{\\ln(${b.tex(mode)})}`;
    const numExactTex = q.isZero()
      ? logRatioTex
      : `${logRatioTex} ${q.isNeg() ? "+" : "-"} ${q.abs().tex(mode)}`;
    const symNoExactTex = px.isOne()
      ? numExactTex
      : px.isNegOne()
        ? (q.isZero() ? `-${logRatioTex}` : `${q.tex(mode)} - ${logRatioTex}`)
        : `\\frac{${numExactTex}}{${px.tex(mode)}}`;
    const solTex = solExact
      ? `x = ${solExact.tex(mode)}`
      : `x = ${symNoExactTex} \\approx ${formatNumberClean(solNum, 4)}`;
    const steps = [
      { title: "Isolate exponential term", tex: eqTex },
      exactLog
        ? { title: "Match common base powers (Equivalence Property)", tex: `${formatPolyTex([px, q], "x", mode)} = ${exactLog.tex(mode)} \\implies ${solTex}` }
        : { title: "Take natural logarithm of both sides and apply Power Property", tex: `(${formatPolyTex([px, q], "x", mode)})\\ln(${b.tex(mode)}) = \\ln(${rhs.tex(mode)}) \\implies ${solTex}` }
    ];
    return { kind: "exp_eq", eqTex, solTex, solExact, solNum, steps };
  }

  // =========================================================================
  // 9. INSTRUMENT 7: UNIT CIRCLE, TRIG & INVERSE TRIG (Ch 5 §5.1–5.7)
  // =========================================================================
  const SPECIAL_ANGLES = [
    { deg: 0, pn: 0, pd: 1, cosT: "1", sinT: "0", tanT: "0", cosS: "1", sinS: "0", tanS: "0" },
    { deg: 30, pn: 1, pd: 6, cosT: "\\frac{\\sqrt{3}}{2}", sinT: "\\frac{1}{2}", tanT: "\\frac{\\sqrt{3}}{3}", cosS: "sqrt(3)/2", sinS: "1/2", tanS: "sqrt(3)/3" },
    { deg: 45, pn: 1, pd: 4, cosT: "\\frac{\\sqrt{2}}{2}", sinT: "\\frac{\\sqrt{2}}{2}", tanT: "1", cosS: "sqrt(2)/2", sinS: "sqrt(2)/2", tanS: "1" },
    { deg: 60, pn: 1, pd: 3, cosT: "\\frac{1}{2}", sinT: "\\frac{\\sqrt{3}}{2}", tanT: "\\sqrt{3}", cosS: "1/2", sinS: "sqrt(3)/2", tanS: "sqrt(3)" },
    { deg: 90, pn: 1, pd: 2, cosT: "0", sinT: "1", tanT: "\\text{undefined}", cosS: "0", sinS: "1", tanS: "undefined" },
    { deg: 120, pn: 2, pd: 3, cosT: "-\\frac{1}{2}", sinT: "\\frac{\\sqrt{3}}{2}", tanT: "-\\sqrt{3}", cosS: "-1/2", sinS: "sqrt(3)/2", tanS: "-sqrt(3)" },
    { deg: 135, pn: 3, pd: 4, cosT: "-\\frac{\\sqrt{2}}{2}", sinT: "\\frac{\\sqrt{2}}{2}", tanT: "-1", cosS: "-sqrt(2)/2", sinS: "sqrt(2)/2", tanS: "-1" },
    { deg: 150, pn: 5, pd: 6, cosT: "-\\frac{\\sqrt{3}}{2}", sinT: "\\frac{1}{2}", tanT: "-\\frac{\\sqrt{3}}{3}", cosS: "-sqrt(3)/2", sinS: "1/2", tanS: "-sqrt(3)/3" },
    { deg: 180, pn: 1, pd: 1, cosT: "-1", sinT: "0", tanT: "0", cosS: "-1", sinS: "0", tanS: "0" },
    { deg: 210, pn: 7, pd: 6, cosT: "-\\frac{\\sqrt{3}}{2}", sinT: "-\\frac{1}{2}", tanT: "\\frac{\\sqrt{3}}{3}", cosS: "-sqrt(3)/2", sinS: "-1/2", tanS: "sqrt(3)/3" },
    { deg: 225, pn: 5, pd: 4, cosT: "-\\frac{\\sqrt{2}}{2}", sinT: "-\\frac{\\sqrt{2}}{2}", tanT: "1", cosS: "-sqrt(2)/2", sinS: "-sqrt(2)/2", tanS: "1" },
    { deg: 240, pn: 4, pd: 3, cosT: "-\\frac{1}{2}", sinT: "-\\frac{\\sqrt{3}}{2}", tanT: "\\sqrt{3}", cosS: "-1/2", sinS: "-sqrt(3)/2", tanS: "sqrt(3)" },
    { deg: 270, pn: 3, pd: 2, cosT: "0", sinT: "-1", tanT: "\\text{undefined}", cosS: "0", sinS: "-1", tanS: "undefined" },
    { deg: 300, pn: 5, pd: 3, cosT: "\\frac{1}{2}", sinT: "-\\frac{\\sqrt{3}}{2}", tanT: "-\\sqrt{3}", cosS: "1/2", sinS: "-sqrt(3)/2", tanS: "-sqrt(3)" },
    { deg: 315, pn: 7, pd: 4, cosT: "\\frac{\\sqrt{2}}{2}", sinT: "-\\frac{\\sqrt{2}}{2}", tanT: "-1", cosS: "sqrt(2)/2", sinS: "-sqrt(2)/2", tanS: "-1" },
    { deg: 330, pn: 11, pd: 6, cosT: "\\frac{\\sqrt{3}}{2}", sinT: "-\\frac{1}{2}", tanT: "-\\frac{\\sqrt{3}}{3}", cosS: "sqrt(3)/2", sinS: "-1/2", tanS: "-sqrt(3)/3" }
  ];

  function exactRecipTex(t) {
    if (t === "0") return "\\text{undefined}";
    if (t === "\\text{undefined}") return "0";
    if (t === "1" || t === "-1") return t;
    if (t === "\\frac{1}{2}") return "2";
    if (t === "-\\frac{1}{2}") return "-2";
    if (t === "\\frac{\\sqrt{2}}{2}") return "\\sqrt{2}";
    if (t === "-\\frac{\\sqrt{2}}{2}") return "-\\sqrt{2}";
    if (t === "\\frac{\\sqrt{3}}{2}") return "\\frac{2\\sqrt{3}}{3}";
    if (t === "-\\frac{\\sqrt{3}}{2}") return "-\\frac{2\\sqrt{3}}{3}";
    if (t === "\\sqrt{3}") return "\\frac{\\sqrt{3}}{3}";
    if (t === "-\\sqrt{3}") return "-\\frac{\\sqrt{3}}{3}";
    if (t === "\\frac{\\sqrt{3}}{3}") return "\\sqrt{3}";
    if (t === "-\\frac{\\sqrt{3}}{3}") return "-\\sqrt{3}";
    return t;
  }

  function exactRecipStr(s) {
    if (s === "0") return "undefined";
    if (s === "undefined") return "0";
    if (s === "1" || s === "-1") return s;
    if (s === "1/2") return "2";
    if (s === "-1/2") return "-2";
    if (s === "sqrt(2)/2") return "sqrt(2)";
    if (s === "-sqrt(2)/2") return "-sqrt(2)";
    if (s === "sqrt(3)/2") return "2sqrt(3)/3";
    if (s === "-sqrt(3)/2") return "-2sqrt(3)/3";
    if (s === "sqrt(3)") return "sqrt(3)/3";
    if (s === "-sqrt(3)") return "-sqrt(3)/3";
    if (s === "sqrt(3)/3") return "sqrt(3)";
    if (s === "-sqrt(3)/3") return "-sqrt(3)";
    return s;
  }

  function analyzeUnitCircle(degRaw, radiusRaw = 1, mode = "exact") {
    const deg = Number(degRaw);
    const r = Math.max(0.01, Number(radiusRaw) || 1);
    const coterm = ((deg % 360) + 360) % 360;
    const rad = (deg * Math.PI) / 180;
    const cotermRad = (coterm * Math.PI) / 180;
    const isIntDeg = Math.abs(deg - Math.round(deg)) < 1e-6;
    const degInt = Math.round(deg);
    const cotermInt = ((degInt % 360) + 360) % 360;
    const radTex = isIntDeg ? formatPiFracTex(degInt, 180) : `${formatNumberClean(rad, 4)}\\text{ rad}`;
    const cotermRadTex = isIntDeg ? formatPiFracTex(cotermInt, 180) : `${formatNumberClean(cotermRad, 4)}\\text{ rad}`;

    let quadrant = "Quadrantal axis";
    let refDeg = 0;
    if (coterm > 0 && coterm < 90) { quadrant = "Quadrant I (All +)"; refDeg = coterm; }
    else if (coterm > 90 && coterm < 180) { quadrant = "Quadrant II (Sin/Csc +)"; refDeg = 180 - coterm; }
    else if (coterm > 180 && coterm < 270) { quadrant = "Quadrant III (Tan/Cot +)"; refDeg = coterm - 180; }
    else if (coterm > 270 && coterm < 360) { quadrant = "Quadrant IV (Cos/Sec +)"; refDeg = 360 - coterm; }
    else refDeg = coterm === 90 || coterm === 270 ? 90 : 0;

    const spec = isIntDeg ? SPECIAL_ANGLES.find((a) => a.deg === cotermInt) : null;
    const cVal = Math.cos(rad), sVal = Math.sin(rad);
    const tVal = Math.abs(cVal) < 1e-12 ? NaN : sVal / cVal;

    const vals = (spec && mode === "exact") ? {
      sin: spec.sinT, cos: spec.cosT, tan: spec.tanT,
      csc: exactRecipTex(spec.sinT), sec: exactRecipTex(spec.cosT), cot: exactRecipTex(spec.tanT)
    } : {
      sin: formatNumberClean(sVal, 4), cos: formatNumberClean(cVal, 4),
      tan: Number.isFinite(tVal) ? formatNumberClean(tVal, 4) : "\\text{undefined}",
      csc: Math.abs(sVal) < 1e-12 ? "\\text{undefined}" : formatNumberClean(1 / sVal, 4),
      sec: Math.abs(cVal) < 1e-12 ? "\\text{undefined}" : formatNumberClean(1 / cVal, 4),
      cot: Math.abs(sVal) < 1e-12 ? "\\text{undefined}" : formatNumberClean(cVal / sVal, 4)
    };

    // DMS breakdown
    const absDeg = Math.abs(deg);
    const dWhole = Math.floor(absDeg);
    const mFloat = (absDeg - dWhole) * 60;
    const mWhole = Math.floor(mFloat);
    const sFloat = (mFloat - mWhole) * 60;
    const dmsStr = `${deg < 0 ? "-" : ""}${dWhole}° ${mWhole}' ${formatNumberClean(sFloat, 1)}"`;

    const arcLen = Math.abs(r * rad);
    const sectorArea = 0.5 * r * r * Math.abs(rad);

    return {
      deg, coterm, rad, cotermRad, radTex, cotermRadTex, quadrant, refDeg,
      refRadTex: isIntDeg ? formatPiFracTex(Math.round(refDeg), 180) : `${formatNumberClean((refDeg * Math.PI) / 180, 4)}`,
      isSpecial: Boolean(spec), cVal, sVal, vals, dmsStr, r, arcLen, sectorArea
    };
  }

  function analyzeTerminalPoint(xRaw, yRaw, mode = "exact") {
    const xParsed = parseMathValue(String(xRaw ?? "").trim());
    const yParsed = parseMathValue(String(yRaw ?? "").trim());
    if (xParsed === null || yParsed === null || !Number.isFinite(xParsed) || !Number.isFinite(yParsed)) {
      return { error: "Enter valid numeric coordinates (x, y)." };
    }
    const x = Math.trunc(xParsed);
    const y = Math.trunc(yParsed);
    if (x === 0 && y === 0) return { error: "Terminal point cannot be the origin (0, 0)." };
    const r2 = x * x + y * y;
    const rTex = formatSqrtRatioTex(1, r2, 1);
    // sin = y/sqrt(r2) = y*sqrt(r2)/r2
    const sinT = mode === "dec" ? formatNumberClean(y / Math.sqrt(r2)) : formatSqrtRatioTex(y, r2, r2);
    const cosT = mode === "dec" ? formatNumberClean(x / Math.sqrt(r2)) : formatSqrtRatioTex(x, r2, r2);
    const tanT = x === 0 ? "\\text{undefined}" : new Frac(y, x).tex(mode);
    const cscT = y === 0 ? "\\text{undefined}" : (mode === "dec" ? formatNumberClean(Math.sqrt(r2) / y) : formatSqrtRatioTex(1, r2, y));
    const secT = x === 0 ? "\\text{undefined}" : (mode === "dec" ? formatNumberClean(Math.sqrt(r2) / x) : formatSqrtRatioTex(1, r2, x));
    const cotT = y === 0 ? "\\text{undefined}" : new Frac(x, y).tex(mode);
    return { x, y, r2, rTex, vals: { sin: sinT, cos: cosT, tan: tanT, csc: cscT, sec: secT, cot: cotT } };
  }

  function analyzeTrigWave({ fn = "sin", A = 2, B = 2, C = 0, D = 0, mode = "exact" }) {
    const aF = Frac.of(A), bF = Frac.of(B), cF = Frac.of(C), dF = Frac.of(D);
    if (aF.isZero() || bF.isZero()) return { error: "A and B must be non-zero." };
    const aV = aF.val(), bV = bF.val(), cV = cF.val(), dV = dF.val();
    const isTan = fn === "tan" || fn === "cot";
    const amp = isTan ? "\\text{None}" : aF.abs().tex(mode);
    // Period: 2pi/|B| for sin/cos/sec/csc, pi/|B| for tan/cot
    const perBase = isTan ? 1 : 2;
    const perFrac = Frac.of(perBase).div(bF.abs());
    const periodTex = formatPiFracTex(Number(perFrac.n), Number(perFrac.d));
    const periodNum = perFrac.val() * Math.PI;
    // Phase shift = C/B (here model y = A fn(B x - C*pi) + D where C is in multiples of pi)
    const phaseFrac = cF.div(bF);
    const phaseTex = phaseFrac.isZero() ? "0" : formatPiFracTex(Number(phaseFrac.n), Number(phaseFrac.d));
    const phaseNum = phaseFrac.val() * Math.PI;

    const evalFn = (x) => {
      const arg = bV * x - cV * Math.PI;
      if (fn === "sin") return aV * Math.sin(arg) + dV;
      if (fn === "cos") return aV * Math.cos(arg) + dV;
      if (fn === "tan") {
        const cv = Math.cos(arg);
        return Math.abs(cv) < 1e-3 ? NaN : aV * Math.tan(arg) + dV;
      }
      const sv = Math.sin(arg);
      return Math.abs(sv) < 1e-3 ? NaN : aV / sv + dV;
    };

    // 5 quarter-period key points for sin/cos
    const keyPoints = [];
    for (let i = 0; i <= 4; i++) {
      const xFracPi = phaseFrac.add(perFrac.mul(new Frac(i, 4)));
      const xNum = xFracPi.val() * Math.PI;
      const yNum = evalFn(xNum);
      keyPoints.push({
        idx: i,
        xTex: formatPiFracTex(Number(xFracPi.n), Number(xFracPi.d)),
        xNum,
        yTex: Number.isFinite(yNum) ? formatNumberClean(yNum, 3) : "\\text{VA}",
        yNum
      });
    }

    const cTerm = cF.isZero() ? "" : (cF.isNeg() ? ` + ${formatPiFracTex(Number(cF.abs().n), Number(cF.abs().d))}` : ` - ${formatPiFracTex(Number(cF.n), Number(cF.d))}`);
    const dTerm = dF.isZero() ? "" : (dF.isNeg() ? ` - ${dF.abs().tex(mode)}` : ` + ${dF.tex(mode)}`);
    const formulaTex = `y = ${aF.isOne() ? "" : aF.isNegOne() ? "-" : aF.tex(mode)}\\${fn}\\left(${bF.isOne() ? "" : bF.tex(mode)}x${cTerm}\\right)${dTerm}`;
    return { fn, aF, bF, cF, dF, amp, periodTex, periodNum, phaseTex, phaseNum, formulaTex, keyPoints, evalFn };
  }

  function analyzeInverseTrig(fn = "asin", inputStr = "sqrt(3)/2") {
    const val = parseMathValue(inputStr);
    const ranges = {
      asin: { label: "\\sin^{-1}(x)", dom: "[-1, 1]", rng: "\\left[-\\frac{\\pi}{2}, \\frac{\\pi}{2}\\right]", lo: -1, hi: 1 },
      acos: { label: "\\cos^{-1}(x)", dom: "[-1, 1]", rng: "[0, \\pi]", lo: -1, hi: 1 },
      atan: { label: "\\tan^{-1}(x)", dom: "(-\\infty, \\infty)", rng: "\\left(-\\frac{\\pi}{2}, \\frac{\\pi}{2}\\right)", lo: -Infinity, hi: Infinity }
    };
    const meta = ranges[fn] || ranges.asin;
    if (val === null || !Number.isFinite(val)) return { error: "Invalid value." };
    if (val < meta.lo - 1e-9 || val > meta.hi + 1e-9) {
      return {
        fn, meta, val, defined: false,
        ansTex: "\\text{undefined}",
        note: `Input ${formatNumberClean(val, 4)} lies outside the domain ${meta.dom} of ${fn === "asin" ? "arcsin" : "arccos"}.`
      };
    }
    const rad = fn === "asin" ? Math.asin(Math.max(-1, Math.min(1, val)))
      : fn === "acos" ? Math.acos(Math.max(-1, Math.min(1, val)))
        : Math.atan(val);
    const deg = (rad * 180) / Math.PI;
    // Check if exact multiple of pi/12
    const k12 = Math.round((rad / Math.PI) * 12);
    const exactPi = Math.abs(rad - (k12 * Math.PI) / 12) < 1e-7 ? formatPiFracTex(k12, 12) : null;
    return {
      fn, meta, val, defined: true, rad, deg, exactPi,
      ansTex: exactPi ? `${exactPi} \\; (${Math.round(deg)}^\\circ)` : `${formatNumberClean(rad, 4)}\\text{ rad} \\; (${formatNumberClean(deg, 2)}^\\circ)`,
      note: exactPi ? `Exact special angle in the restricted range.` : `Not a standard special angle; numeric approximation shown.`
    };
  }

  // =========================================================================
  // 10. INSTRUMENT 8: ANALYTIC TRIGONOMETRY (Ch 6 §6.1–6.5)
  // =========================================================================
  function analyzeAnalyticTrig(kind, p, mode = "exact") {
    if (kind === "aux") {
      // Prof. Zheng §6.2 Slide 10: A sin x + B cos x = k sin(x + alpha)
      const A = Frac.of(p.A ?? 5), B = Frac.of(p.B ?? -12);
      if (A.isZero() && B.isZero()) return { error: "At least one of A or B must be non-zero." };
      const k2 = A.mul(A).add(B.mul(B));
      const kNum = Math.sqrt(k2.val());
      const kTex = k2.isInt() ? formatSqrtRatioTex(1, Number(k2.n), 1) : `\\sqrt{${k2.tex(mode)}}`;
      const alphaRad = Math.atan2(B.val(), A.val());
      const alphaDeg = (alphaRad * 180) / Math.PI;
      const alphaPosDeg = ((alphaDeg % 360) + 360) % 360;
      const k12 = Math.round((alphaRad / Math.PI) * 12);
      const exactAlphaTex = Math.abs(alphaRad - (k12 * Math.PI) / 12) < 1e-7 ? formatPiFracTex(k12, 12) : null;
      const quad = A.val() > 0 && B.val() > 0 ? "Quadrant I"
        : A.val() < 0 && B.val() > 0 ? "Quadrant II"
          : A.val() < 0 && B.val() < 0 ? "Quadrant III"
            : A.val() > 0 && B.val() < 0 ? "Quadrant IV" : "Axis";
      const exprTex = `${A.isOne() ? "" : A.isNegOne() ? "-" : A.tex(mode)}\\sin x ${B.isNeg() ? "-" : "+"} ${B.abs().isOne() ? "" : B.abs().tex(mode)}\\cos x`;
      const resTex = `${kTex}\\sin\\left(x ${exactAlphaTex ? (k12 < 0 ? `- ${formatPiFracTex(-k12, 12)}` : `+ ${exactAlphaTex}`) : (alphaRad < 0 ? `- ${formatNumberClean(-alphaRad, 4)}` : `+ ${formatNumberClean(alphaRad, 4)}`)}\\right)`;
      const steps = [
        { title: "Compute amplitude k = √(A² + B²)", tex: `k = \\sqrt{(${A.tex(mode)})^2 + (${B.tex(mode)})^2} = ${kTex}` },
        { title: "Factor out k and identify cos α = A/k, sin α = B/k", tex: `\\cos\\alpha = \\frac{${A.tex(mode)}}{${kTex}}, \\quad \\sin\\alpha = \\frac{${B.tex(mode)}}{${kTex}} \\quad (${quad})` },
        { title: "Combine using sin(x + α) = sin x cos α + cos x sin α", tex: `${exprTex} = ${resTex}` }
      ];
      return { kind, exprTex, resTex, kTex, kNum, alphaRad, alphaDeg, alphaPosDeg, exactAlphaTex, quad, steps };
    }

    if (kind === "doublehalf") {
      // Given sin(theta) = num/den and quadrant Q (1..4)
      const num = Math.trunc(Number(p.num ?? 3)), den = Math.trunc(Number(p.den ?? 5));
      const quad = Number(p.quad ?? 2);
      if (den <= 0 || Math.abs(num) >= den || num === 0) {
        return { error: "Require |num| < den with den > 0 and num ≠ 0." };
      }
      const sinSign = (quad === 1 || quad === 2) ? 1 : -1;
      const cosSign = (quad === 1 || quad === 4) ? 1 : -1;
      const sNum = sinSign * Math.abs(num);
      const cosRad2 = den * den - sNum * sNum;
      const sCos = simplifySqrtInt(cosRad2);
      const isPythag = sCos.rad === 1;
      const sinF = new Frac(sNum, den);
      const sinTex = sinF.tex(mode);
      const cosTex = formatSqrtRatioTex(cosSign, cosRad2, den);
      // Double angle: sin(2t) = 2 sin t cos t, cos(2t) = 1 - 2 sin^2 t
      const cos2F = Frac.of(1).sub(sinF.pow(2).mul(2));
      const sin2Tex = formatSqrtRatioTex(2 * sNum * cosSign, cosRad2, den * den);
      const cos2Tex = cos2F.tex(mode);
      const tan2Tex = cos2F.isZero() ? "\\text{undefined}" : (isPythag ? new Frac(2 * sNum * cosSign * sCos.out, den * den).div(cos2F).tex(mode) : `\\frac{${sin2Tex}}{${cos2Tex}}`);
      // Half angle quadrant: Q1(0..90)->(0..45) Q1; Q2(90..180)->(45..90) Q1; Q3(180..270)->(90..135) Q2; Q4(270..360)->(135..180) Q2
      const halfSinSign = "+";
      const halfCosSign = (quad === 1 || quad === 2) ? "+" : "-";
      const halfQuad = (quad === 1 || quad === 2) ? "Quadrant I (sin +, cos +)" : "Quadrant II (sin +, cos -)";
      const cosVal = (cosSign * Math.sqrt(cosRad2)) / den;
      const sinHalfVal = Math.sqrt((1 - cosVal) / 2);
      const cosHalfVal = (halfCosSign === "+" ? 1 : -1) * Math.sqrt((1 + cosVal) / 2);
      const sinHalfTex = isPythag
        ? formatSqrtRatioTex(1, (den - cosSign * sCos.out) * 2 * den, 2 * den)
        : `\\sqrt{\\frac{1 - \\left(${cosTex}\\right)}{2}} \\approx ${formatNumberClean(sinHalfVal, 4)}`;
      const cosHalfTex = isPythag
        ? formatSqrtRatioTex(halfCosSign === "+" ? 1 : -1, (den + cosSign * sCos.out) * 2 * den, 2 * den)
        : `${halfCosSign}\\sqrt{\\frac{1 + \\left(${cosTex}\\right)}{2}} \\approx ${formatNumberClean(cosHalfVal, 4)}`;
      const steps = [
        { title: `Recover cos θ in Quadrant ${quad}`, tex: `\\sin\\theta = ${sinTex}, \\quad \\cos\\theta = ${cosTex}` },
        { title: "Double-angle formulas (§6.3)", tex: `\\sin 2\\theta = 2\\sin\\theta\\cos\\theta = ${sin2Tex}, \\quad \\cos 2\\theta = 1 - 2\\sin^2\\theta = ${cos2Tex}` },
        { title: `Half-angle quadrant check: θ ∈ Q${quad} ⇒ θ/2 ∈ ${halfQuad}`, tex: `\\sin\\frac{\\theta}{2} = ${sinHalfTex}, \\quad \\cos\\frac{\\theta}{2} = ${cosHalfTex}` }
      ];
      return { kind, quad, sinTex, cosTex, sin2Tex, cos2Tex, tan2Tex, halfQuad, sinHalfTex, cosHalfTex, steps };
    }

    if (kind === "trigeq") {
      // Real interactive solver for fn(k*x) = rhs on [0, 2pi), plus 2 classic factoring/quadratic traps
      const eqMode = p.eqMode || "linear";
      if (eqMode === "factor_trap") {
        return {
          kind, eqMode,
          eqTex: "\\tan x \\sin^2 x = \\tan x",
          kindLabel: "Factoring without root loss (§6.5)",
          generalTex: "x = n\\pi \\; (n \\in \\mathbb{Z})",
          intervalTex: "\\{0,\\; \\pi\\}",
          steps: [
            { title: "Move all terms left and factor (never divide by tan x)", tex: "\\tan x(\\sin^2 x - 1) = 0" },
            { title: "Solve each factor", tex: "\\tan x = 0 \\quad \\text{or} \\quad \\sin x = \\pm 1" },
            { title: "Drop values where tan x is undefined (cos x = 0)", tex: "x = \\frac{\\pi}{2}, \\frac{3\\pi}{2} \\text{ rejected} \\implies x \\in \\{0,\\; \\pi\\}" }
          ]
        };
      }
      if (eqMode === "quad_cos") {
        return {
          kind, eqMode,
          eqTex: "2\\cos^2 x - \\cos x - 1 = 0",
          kindLabel: "Quadratic in cos x (§6.5)",
          generalTex: "x = 2n\\pi,\\; \\frac{2\\pi}{3} + 2n\\pi,\\; \\frac{4\\pi}{3} + 2n\\pi",
          intervalTex: "\\left\\{0,\\; \\frac{2\\pi}{3},\\; \\frac{4\\pi}{3}\\right\\}",
          steps: [
            { title: "Factor as a quadratic in cos x", tex: "(2\\cos x + 1)(\\cos x - 1) = 0" },
            { title: "Solve each factor on [0, 2π)", tex: "\\cos x = -\\frac{1}{2} \\Rightarrow \\frac{2\\pi}{3}, \\frac{4\\pi}{3}; \\qquad \\cos x = 1 \\Rightarrow 0" }
          ]
        };
      }
      // General interactive solver: fn(k*x) = rhsVal
      const fn = p.eqFn || "sin";
      const kF = tryParseFrac(String(p.eqK ?? "2"));
      const rhsVal = parseMathValue(String(p.eqRhs ?? "sqrt(3)/2"));
      if (!kF || !kF.isPos()) return { error: "Multiplier k must be positive." };
      if (rhsVal === null) return { error: "Invalid RHS value." };
      const kTex = kF.isOne() ? "x" : kF.d === 1n ? `${kF.n}x` : `\\frac{${kF.n === 1n ? "" : kF.n}x}{${kF.d}}`;
      // Display rhs cleanly if special
      const rhsCleanMap = [
        [0, "0"], [1, "1"], [-1, "-1"], [0.5, "\\frac{1}{2}"], [-0.5, "-\\frac{1}{2}"],
        [Math.SQRT2 / 2, "\\frac{\\sqrt{2}}{2}"], [-Math.SQRT2 / 2, "-\\frac{\\sqrt{2}}{2}"],
        [Math.sqrt(3) / 2, "\\frac{\\sqrt{3}}{2}"], [-Math.sqrt(3) / 2, "-\\frac{\\sqrt{3}}{2}"],
        [Math.sqrt(3), "\\sqrt{3}"], [-Math.sqrt(3), "-\\sqrt{3}"],
        [Math.sqrt(3) / 3, "\\frac{\\sqrt{3}}{3}"], [-Math.sqrt(3) / 3, "-\\frac{\\sqrt{3}}{3}"]
      ];
      const matchedRhs = rhsCleanMap.find(([v]) => Math.abs(v - rhsVal) < 1e-6);
      const rhsTex = matchedRhs ? matchedRhs[1] : formatNumberClean(rhsVal, 4);
      const eqTex = `\\${fn}\\left(${kTex}\\right) = ${rhsTex}`;

      if ((fn === "sin" || fn === "cos") && Math.abs(rhsVal) > 1 + 1e-9) {
        return {
          kind, eqMode: "linear", eqTex, kindLabel: "Range check",
          generalTex: "\\emptyset", intervalTex: "\\emptyset",
          steps: [{ title: `Range of ${fn} is [-1, 1]`, tex: `|${rhsTex}| > 1 \\implies \\text{No real solution}` }]
        };
      }

      // Base solutions u in [0, period) where period = 2pi for sin/cos, pi for tan
      const basePeriodPi = fn === "tan" ? 1 : 2; // multiples of pi
      const baseU = [];
      if (fn === "sin") {
        let a1 = Math.asin(Math.max(-1, Math.min(1, rhsVal)));
        if (a1 < -1e-9) a1 += 2 * Math.PI;
        let a2 = Math.PI - Math.asin(Math.max(-1, Math.min(1, rhsVal)));
        a2 = ((a2 % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
        baseU.push(a1);
        if (Math.abs(a1 - a2) > 1e-6) baseU.push(a2);
      } else if (fn === "cos") {
        const a1 = Math.acos(Math.max(-1, Math.min(1, rhsVal)));
        const a2 = (2 * Math.PI - a1) % (2 * Math.PI);
        baseU.push(a1);
        if (Math.abs(a1 - a2) > 1e-6) baseU.push(a2);
      } else {
        let a1 = Math.atan(rhsVal);
        if (a1 < -1e-9) a1 += Math.PI;
        baseU.push(a1);
      }
      baseU.sort((u, v) => u - v);

      const fmtAngle = (rad) => {
        for (const den of [72, 60]) {
          const kn = Math.round((rad / Math.PI) * den);
          if (Math.abs(rad - (kn * Math.PI) / den) < 1e-6) return formatPiFracTex(kn, den);
        }
        return formatNumberClean(rad, 4);
      };

      const stepPeriodFrac = Frac.of(basePeriodPi).div(kF);
      const stepPerTex = formatPiFracTex(Number(stepPeriodFrac.n), Number(stepPeriodFrac.d));
      const genParts = baseU.map((u) => {
        const x0 = u / kF.val();
        return `x = ${fmtAngle(x0)} + n\\cdot ${stepPerTex}`;
      });
      const sols = [];
      for (const u of baseU) {
        const per = (basePeriodPi * Math.PI) / kF.val();
        for (let n = -2; n <= 20; n++) {
          const x = u / kF.val() + n * per;
          if (x >= -1e-7 && x < 2 * Math.PI - 1e-7) {
            const cleanX = Math.abs(x) < 1e-7 ? 0 : x;
            if (!sols.some((s) => Math.abs(s - cleanX) < 1e-5)) sols.push(cleanX);
          }
        }
      }
      sols.sort((a, b) => a - b);
      const intervalTex = sols.length ? `\\left\\{${sols.map(fmtAngle).join(",\\; ")}\\right\\}` : "\\emptyset";
      const steps = [
        { title: `Solve base equation for u = ${kF.isOne() ? "x" : kF.str() + "x"}`, tex: baseU.map((u) => `u = ${fmtAngle(u)} + ${basePeriodPi === 1 ? "n\\pi" : "2n\\pi"}`).join(", \\quad ") },
        !kF.isOne() ? { title: `Divide both the angle and period by ${kF.str()}`, tex: genParts.join(", \\quad ") } : null,
        { title: "List all solutions inside [0, 2π)", tex: intervalTex }
      ].filter(Boolean);

      return {
        kind, eqMode: "linear", eqTex, kindLabel: `Solved on [0, 2π)`,
        generalTex: genParts.join(", \\; "), intervalTex, steps
      };
    }

    // Default: Sum & Difference exact angle (§6.2)
    const angleDeg = Number(p.angleDeg ?? 15);
    const fn = p.fn || "cos";
    const SUMDIFF_MAP = {
      15: { a: 45, b: 30, op: "-", sinT: "\\frac{\\sqrt{6} - \\sqrt{2}}{4}", cosT: "\\frac{\\sqrt{6} + \\sqrt{2}}{4}", tanT: "2 - \\sqrt{3}" },
      75: { a: 45, b: 30, op: "+", sinT: "\\frac{\\sqrt{6} + \\sqrt{2}}{4}", cosT: "\\frac{\\sqrt{6} - \\sqrt{2}}{4}", tanT: "2 + \\sqrt{3}" },
      105: { a: 60, b: 45, op: "+", sinT: "\\frac{\\sqrt{6} + \\sqrt{2}}{4}", cosT: "\\frac{\\sqrt{2} - \\sqrt{6}}{4}", tanT: "-2 - \\sqrt{3}" },
      165: { a: 120, b: 45, op: "+", sinT: "\\frac{\\sqrt{6} - \\sqrt{2}}{4}", cosT: "-\\frac{\\sqrt{6} + \\sqrt{2}}{4}", tanT: "\\sqrt{3} - 2" },
      195: { a: 150, b: 45, op: "+", sinT: "\\frac{\\sqrt{2} - \\sqrt{6}}{4}", cosT: "-\\frac{\\sqrt{6} + \\sqrt{2}}{4}", tanT: "2 - \\sqrt{3}" },
      255: { a: 210, b: 45, op: "+", sinT: "-\\frac{\\sqrt{6} + \\sqrt{2}}{4}", cosT: "\\frac{\\sqrt{2} - \\sqrt{6}}{4}", tanT: "2 + \\sqrt{3}" }
    };
    const info = SUMDIFF_MAP[angleDeg] || SUMDIFF_MAP[15];
    const radTex = formatPiFracTex(angleDeg, 180);
    const ansTex = fn === "sin" ? info.sinT : fn === "cos" ? info.cosT : info.tanT;
    const formulaStep = fn === "sin"
      ? `\\sin(${info.a}^\\circ ${info.op} ${info.b}^\\circ) = \\sin ${info.a}^\\circ\\cos ${info.b}^\\circ ${info.op} \\cos ${info.a}^\\circ\\sin ${info.b}^\\circ`
      : fn === "cos"
        ? `\\cos(${info.a}^\\circ ${info.op} ${info.b}^\\circ) = \\cos ${info.a}^\\circ\\cos ${info.b}^\\circ ${info.op === "+" ? "-" : "+"} \\sin ${info.a}^\\circ\\sin ${info.b}^\\circ`
        : `\\tan(${info.a}^\\circ ${info.op} ${info.b}^\\circ) = \\frac{\\tan ${info.a}^\\circ ${info.op} \\tan ${info.b}^\\circ}{1 ${info.op === "+" ? "-" : "+"} \\tan ${info.a}^\\circ\\tan ${info.b}^\\circ}`;
    const steps = [
      { title: "Decompose into two special unit-circle angles", tex: `${angleDeg}^\\circ = ${radTex} = ${info.a}^\\circ ${info.op} ${info.b}^\\circ` },
      { title: `Apply ${fn} sum/difference identity`, tex: formulaStep },
      { title: "Substitute exact unit-circle ratios and rationalize", tex: `\\${fn}(${angleDeg}^\\circ) = ${ansTex}` }
    ];
    return { kind: "sumdiff", fn, angleDeg, radTex, ansTex, steps };
  }

  // =========================================================================
  // 11. SAFE EXPRESSION PARSER, PRE-CHECK VALIDATOR & GRADER UTILITIES
  // =========================================================================
  function normalizeInputStr(raw) {
    return String(raw || "")
      .trim()
      .replace(/−/g, "-")
      .replace(/×/g, "*")
      .replace(/÷/g, "/")
      .replace(/π/g, "pi")
      .replace(/√/g, "sqrt")
      .replace(/∞/g, "inf")
      .replace(/∪/g, "U");
  }

  // Safely evaluates arithmetic expressions containing numbers, + - * / ^ ( ), pi, e, sqrt(), ln(), log()
  function parseMathValue(raw) {
    let s = normalizeInputStr(raw).toLowerCase().replace(/\s+/g, "");
    if (!s) return null;
    if (/^(undefined|undef|dne|none|empty|no solution|nosolution|\{\}|∅)$/.test(s)) return null;
    // Allow shorthand sqrt3 -> sqrt(3), 2pi -> 2*pi, 2sqrt(3) -> 2*sqrt(3), pi/6, etc.
    s = s.replace(/sqrt(\d+)/g, "sqrt($1)");
    s = s.replace(/(\d)(pi|sqrt|ln|log|\()/g, "$1*$2");
    s = s.replace(/(pi|\))(\d|pi|sqrt|ln|log|\()/g, "$1*$2");
    s = s.replace(/\^/g, "**");
    // Whitelist check
    const stripped = s.replace(/sqrt|pi|ln|log/g, "");
    if (!/^[0-9+\-*/().eE]*$/.test(stripped)) return null;
    if (/\/0(?![.\d])/.test(s)) return null;
    try {
      const fn = new Function("sqrt", "pi", "ln", "log", "e", `"use strict"; return (${s});`);
      const val = fn(Math.sqrt, Math.PI, Math.log, Math.log10, Math.E);
      return typeof val === "number" && Number.isFinite(val) ? val : null;
    } catch (_) {
      return null;
    }
  }

  function parseComplexInput(raw) {
    let s = normalizeInputStr(raw).toLowerCase()
      .replace(/−/g, "-")
      .replace(/\s+/g, "")
      .replace(/\+-/g, "-")
      .replace(/--/g, "+");
    if (!s) return null;
    // Only allow digits, decimal, i, operators, parens, and sqrt()
    if (!/^[0-9i.+\-*/^()sqrt]+$/.test(s)) return null;
    // Reject dangling operators like "2/+" or "3*" or "1/"
    if (/[+\-*/^]$/.test(s) || /[*/^][+*/^]/.test(s) || /\/[+\-]/.test(s) && !/\/[+\-][0-9i(]/.test(s)) return null;
    // Require standard a+bi form (no unsimplified powers like i^23 or i in denominator like 8/(3-5i))
    if (s.includes("^")) return null;
    // Use existing parseMathAST + float complex evaluation
    const parsed = parseMathAST(s);
    if (!parsed || parsed.error || parsed.empty || !parsed.ast) return null;
    const hasI = (node) => {
      if (!node) return false;
      if (node.type === "var") return node.name === "i";
      if (node.type === "paren" || node.type === "neg" || node.type === "call") return hasI(node.arg);
      if (node.type === "bin") return hasI(node.left) || hasI(node.right);
      return false;
    };
    const hasIInDenom = (node) => {
      if (!node) return false;
      if (node.type === "paren" || node.type === "neg" || node.type === "call") return hasIInDenom(node.arg);
      if (node.type === "bin") return (node.op === "/" && hasI(node.right)) || hasIInDenom(node.left) || hasIInDenom(node.right);
      return false;
    };
    if (hasIInDenom(parsed.ast)) return null;
    const cAdd = (a, b) => ({ re: a.re + b.re, im: a.im + b.im });
    const cSub = (a, b) => ({ re: a.re - b.re, im: a.im - b.im });
    const cMul = (a, b) => ({ re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re });
    const cDiv = (a, b) => {
      const den = b.re * b.re + b.im * b.im;
      if (Math.abs(den) < 1e-12) return null;
      return { re: (a.re * b.re + a.im * b.im) / den, im: (a.im * b.re - a.re * b.im) / den };
    };
    const evalC = (node) => {
      if (!node) return null;
      switch (node.type) {
        case "num": {
          const v = Number(node.raw);
          return Number.isFinite(v) ? { re: v, im: 0 } : null;
        }
        case "var":
          return node.name === "i" ? { re: 0, im: 1 } : null;
        case "paren": return evalC(node.arg);
        case "neg": {
          const z = evalC(node.arg);
          return z ? { re: -z.re, im: -z.im } : null;
        }
        case "call": {
          if (node.name === "sqrt") {
            const z = evalC(node.arg);
            if (!z || Math.abs(z.im) > 1e-12 || z.re < 0) return null;
            return { re: Math.sqrt(z.re), im: 0 };
          }
          return null;
        }
        case "bin": {
          const L = evalC(node.left), R = evalC(node.right);
          if (!L || !R) return null;
          if (node.op === "+") return cAdd(L, R);
          if (node.op === "-") return cSub(L, R);
          if (node.op === "*") return cMul(L, R);
          if (node.op === "/") return cDiv(L, R);
          if (node.op === "^") {
            if (Math.abs(R.im) > 1e-12 || !Number.isInteger(R.re) || Math.abs(R.re) > 50) return null;
            const n = Math.trunc(R.re);
            let acc = { re: 1, im: 0 };
            let base = n < 0 ? cDiv({ re: 1, im: 0 }, L) : L;
            if (!base) return null;
            for (let k = 0; k < Math.abs(n); k++) acc = cMul(acc, base);
            return acc;
          }
          return null;
        }
        default: return null;
      }
    };
    const res = evalC(parsed.ast);
    if (!res || !Number.isFinite(res.re) || !Number.isFinite(res.im)) return null;
    return res;
  }

  function parseSetNumbers(raw) {
    const trimmed = normalizeInputStr(raw).trim();
    if (!trimmed) return null;
    if (/^\{\s*\}$/.test(trimmed)) return [];
    const s = trimmed.replace(/^\{|\}$/g, "").trim();
    if (!s) return null;
    if (/^(empty|none|no solution|nosolution|∅|dne)$/i.test(s)) return [];
    const parts = s.split(/[,;]+/).map((x) => x.trim()).filter(Boolean);
    if (!parts.length) return null;
    const vals = [];
    for (const part of parts) {
      // Support ± / +- shorthand (e.g. "+-3", "±sqrt(5)", "1 +- sqrt(2)", "(-1 +- sqrt(5))/2")
      const pmNorm = part.replace(/±/g, "+-");
      if (pmNorm.includes("+-")) {
        const plusExpr = pmNorm.replace(/\+-/g, "+");
        const minusExpr = pmNorm.replace(/\+-/g, "-");
        const v1 = parseMathValue(plusExpr);
        const v2 = parseMathValue(minusExpr);
        if (v1 === null || v2 === null) return null;
        vals.push(v1);
        if (Math.abs(v1 - v2) > 1e-9) vals.push(v2);
      } else {
        const v = parseMathValue(part);
        if (v === null) return null;
        vals.push(v);
      }
    }
    vals.sort((a, b) => a - b);
    return vals;
  }

  function parseIntervalInput(raw) {
    let s = normalizeInputStr(raw).trim();
    if (!s) return null;
    if (/^(empty|none|no solution|nosolution|∅)$/i.test(s)) return [];
    if (/^(all\s*reals?|all\s*real\s*numbers?|r|ℝ)$/i.test(s)) return [{ lb: "(", lo: -Infinity, hi: Infinity, rb: ")" }];
    const chunks = s.split(/\s*(?:U|u|or)\s*/);
    const out = [];
    for (const ch of chunks) {
      const m = ch.trim().match(/^(\[|\()([\s\S]+)(\]|\))$/);
      if (!m) return null;
      const lb = m[1], rb = m[3];
      const parts = m[2].split(",");
      if (parts.length !== 2) return null;
      const loS = parts[0].trim().toLowerCase(), hiS = parts[1].trim().toLowerCase();
      if (!loS || !hiS) return null;
      const lo = (loS === "-inf" || loS === "-infinity") ? -Infinity : parseMathValue(loS);
      const hi = (hiS === "inf" || hiS === "+inf" || hiS === "infinity" || hiS === "+infinity") ? Infinity : parseMathValue(hiS);
      if (lo === null || hi === null) return null;
      if (lo === -Infinity && lb === "[") return null;
      if (hi === Infinity && rb === "]") return null;
      if (lo > hi) return null;
      out.push({ lb, lo, hi, rb });
    }
    out.sort((a, b) => a.lo - b.lo);
    return out;
  }

  function intervalsEqual(a, b) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
      if (a[i].lb !== b[i].lb || a[i].rb !== b[i].rb) return false;
      const loOk = (a[i].lo === -Infinity && b[i].lo === -Infinity) || Math.abs(a[i].lo - b[i].lo) < 1e-4;
      const hiOk = (a[i].hi === Infinity && b[i].hi === Infinity) || Math.abs(a[i].hi - b[i].hi) < 1e-4;
      if (!loOk || !hiOk) return false;
    }
    return true;
  }

  // Non-penalizing pre-check validator: catches syntax mistakes BEFORE burning an attempt!
  function precheckAnswer(q, raw) {
    const invalid = {};
    let msg = "";
    if (!q || !raw) return { ok: true, invalid, msg };

    if (q.inputType === "choice") return { ok: true, invalid, msg };

    const fields = q.fields || [{ key: "ans", fmt: q.inputType }];
    for (const f of fields) {
      const val = String(raw[f.key] ?? "").trim();
      if (!val) continue; // Blank is allowed (graded as unanswered/wrong, not a format typo)
      const fmt = f.fmt || q.inputType;
      if (fmt === "number") {
        if (/^(undefined|undef|dne)$/i.test(val) && (q.allowUndefined || f.expected === "undefined")) continue;
        if (parseMathValue(val) === null) {
          invalid[f.key] = true;
          msg = `Invalid numeric/exact expression in "${f.label || "Answer"}" (examples: -3/4, sqrt(3)/2, 5pi/6). Fix format before grading.`;
        }
      } else if (fmt === "complex") {
        if (parseComplexInput(val) === null) {
          invalid[f.key] = true;
          msg = `Invalid complex format in "${f.label || "Answer"}" (use standard form a+bi, e.g. 3-4i or 1/2+3/2i).`;
        }
      } else if (fmt === "set") {
        if (parseSetNumbers(val) === null) {
          invalid[f.key] = true;
          msg = `Invalid solution set in "${f.label || "Answer"}" (separate values by commas, e.g. pi/6, 5pi/6 or "no solution").`;
        }
      } else if (fmt === "interval") {
        if (parseIntervalInput(val) === null) {
          invalid[f.key] = true;
          msg = `Invalid interval notation in "${f.label || "Answer"}" (e.g. (-inf, -2] U (3, inf), open brackets on inf).`;
        }
      }
    }
    return { ok: Object.keys(invalid).length === 0, invalid, msg };
  }

  function gradeAnswer(q, raw) {
    if (!q) return { correct: false, details: "" };
    if (q.inputType === "choice") {
      const picked = String(raw.choice ?? "");
      const ok = picked === String(q.answer);
      return { correct: ok, userDisplay: picked || "—", expectedDisplay: q.answerTex || q.answer };
    }

    const fields = q.fields || [{ key: "ans", fmt: q.inputType, expected: q.answer }];
    let allOk = true;
    const fieldResults = {};
    for (const f of fields) {
      const valStr = String(raw[f.key] ?? "").trim();
      const fmt = f.fmt || q.inputType;
      const exp = f.expected !== undefined ? f.expected : q.answer;
      let ok = false;
      if (valStr) {
        if (fmt === "number") {
          if (exp === "undefined") {
            ok = /^(undefined|undef|dne)$/i.test(valStr);
          } else {
            const u = parseMathValue(valStr);
            const e = typeof exp === "number" ? exp : parseMathValue(String(exp));
            ok = u !== null && e !== null && Math.abs(u - e) < 1e-3;
          }
        } else if (fmt === "complex") {
          const u = parseComplexInput(valStr);
          const e = typeof exp === "object" ? exp : parseComplexInput(String(exp));
          ok = u !== null && e !== null && Math.abs(u.re - e.re) < 1e-3 && Math.abs(u.im - e.im) < 1e-3;
        } else if (fmt === "set") {
          const u = parseSetNumbers(valStr);
          const e = Array.isArray(exp) ? exp.slice().sort((a, b) => a - b) : parseSetNumbers(String(exp));
          if (u && e && u.length === e.length) {
            ok = u.every((v, i) => Math.abs(v - e[i]) < 1e-3);
          }
        } else if (fmt === "interval") {
          const u = parseIntervalInput(valStr);
          const e = parseIntervalInput(String(exp));
          ok = intervalsEqual(u, e);
        }
      }
      fieldResults[f.key] = ok;
      if (!ok) allOk = false;
    }
    return { correct: allOk, fieldResults };
  }

  // =========================================================================
  // 12. PROCEDURAL DRILL & EXAM GENERATORS (6 Topics · 27 Subtypes · 4 Tiers)
  // =========================================================================
  function randInt(lo, hi) { return Math.floor(Math.random() * (hi - lo + 1)) + lo; }
  function randNZ(lo, hi) {
    let v = 0;
    while (v === 0) v = randInt(lo, hi);
    return v;
  }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function normDiff(d) {
    return ["easy", "normal", "hard", "extreme"].includes(d) ? d : "normal";
  }

  // Exact rational interval helpers for §1.7 compound & absolute-value inequalities
  function endCmp(a, b) {
    if (a === b) return 0;
    if (a === -Infinity || b === Infinity) return -1;
    if (a === Infinity || b === -Infinity) return 1;
    const d = Frac.of(a).sub(Frac.of(b)).n;
    return d < 0n ? -1 : d > 0n ? 1 : 0;
  }

  function intersectSingleIntv(A, B) {
    let lo, lb;
    const cl = endCmp(A.lo, B.lo);
    if (cl > 0) { lo = A.lo; lb = A.lb; }
    else if (cl < 0) { lo = B.lo; lb = B.lb; }
    else { lo = A.lo; lb = (A.lb === "[" && B.lb === "[") ? "[" : "("; }
    let hi, rb;
    const ch = endCmp(A.hi, B.hi);
    if (ch < 0) { hi = A.hi; rb = A.rb; }
    else if (ch > 0) { hi = B.hi; rb = B.rb; }
    else { hi = A.hi; rb = (A.rb === "]" && B.rb === "]") ? "]" : ")"; }
    const cmp = endCmp(lo, hi);
    if (cmp > 0) return null;
    if (cmp === 0 && (lb !== "[" || rb !== "]")) return null;
    return { lb, lo, hi, rb };
  }

  function normalizeIntvList(list) {
    const valid = list.filter(Boolean).sort((a, b) => {
      const c = endCmp(a.lo, b.lo);
      if (c !== 0) return c;
      return (a.lb === "[" ? 0 : 1) - (b.lb === "[" ? 0 : 1);
    });
    const out = [];
    for (const iv of valid) {
      if (!out.length) { out.push({ ...iv }); continue; }
      const last = out[out.length - 1];
      const c = endCmp(iv.lo, last.hi);
      if (c < 0 || (c === 0 && (last.rb === "]" || iv.lb === "["))) {
        const ch = endCmp(iv.hi, last.hi);
        if (ch > 0) { last.hi = iv.hi; last.rb = iv.rb; }
        else if (ch === 0 && iv.rb === "]") { last.rb = "]"; }
      } else {
        out.push({ ...iv });
      }
    }
    return out;
  }

  function intersectIntvLists(A, B) {
    const res = [];
    for (const a of A) {
      for (const b of B) {
        const iv = intersectSingleIntv(a, b);
        if (iv) res.push(iv);
      }
    }
    return normalizeIntvList(res);
  }

  function unionIntvLists(A, B) {
    return normalizeIntvList([...A, ...B]);
  }

  function flipIneqOp(op) {
    return op === "<" ? ">" : op === "<=" ? ">=" : op === ">" ? "<" : "<=";
  }

  function opToTex(op) {
    return op === "<=" ? "\\le" : op === ">=" ? "\\ge" : op;
  }

  // Solve a*x + b (op) rhs for Frac a != 0
  function solveLinIneqExact(aRaw, bRaw, op, rhsRaw) {
    const a = Frac.of(aRaw), b = Frac.of(bRaw), rhs = Frac.of(rhsRaw);
    const bound = rhs.sub(b).div(a);
    const effOp = a.isNeg() ? flipIneqOp(op) : op;
    if (effOp === "<") return [{ lb: "(", lo: -Infinity, hi: bound, rb: ")" }];
    if (effOp === "<=") return [{ lb: "(", lo: -Infinity, hi: bound, rb: "]" }];
    if (effOp === ">") return [{ lb: "(", lo: bound, hi: Infinity, rb: ")" }];
    return [{ lb: "[", lo: bound, hi: Infinity, rb: ")" }];
  }

  // Solve |a*x + b| (op) c for Frac a != 0, Frac c
  function solveAbsIneqExact(aRaw, bRaw, op, cRaw) {
    const a = Frac.of(aRaw), b = Frac.of(bRaw), c = Frac.of(cRaw);
    const allR = [{ lb: "(", lo: -Infinity, hi: Infinity, rb: ")" }];
    if (c.isNeg()) {
      return (op === ">" || op === ">=") ? allR : [];
    }
    if (c.isZero()) {
      const zero = b.neg().div(a);
      if (op === "<") return [];
      if (op === ">=") return allR;
      if (op === ">") return [{ lb: "(", lo: -Infinity, hi: zero, rb: ")" }, { lb: "(", lo: zero, hi: Infinity, rb: ")" }];
      return [{ lb: "[", lo: zero, hi: zero, rb: "]" }];
    }
    if (op === "<" || op === "<=") {
      const loOp = op === "<" ? ">" : ">=";
      return intersectIntvLists(solveLinIneqExact(a, b, loOp, c.neg()), solveLinIneqExact(a, b, op, c));
    }
    const loOp = op === ">" ? "<" : "<=";
    return unionIntvLists(solveLinIneqExact(a, b, loOp, c.neg()), solveLinIneqExact(a, b, op, c));
  }

  function formatIntvResult(list) {
    const norm = normalizeIntvList(list);
    if (!norm.length) return { str: "no solution", tex: "\\emptyset \\text{ (no solution)}" };
    const endStr = (e) => e === -Infinity ? "-inf" : e === Infinity ? "inf" : Frac.of(e).str();
    const endTex = (e) => e === -Infinity ? "-\\infty" : e === Infinity ? "\\infty" : Frac.of(e).tex();
    const str = norm.map((iv) => `${iv.lb}${endStr(iv.lo)}, ${endStr(iv.hi)}${iv.rb}`).join(" U ");
    const tex = norm.map((iv) => `${iv.lb}${endTex(iv.lo)},\\; ${endTex(iv.hi)}${iv.rb}`).join(" \\cup ");
    return { str, tex };
  }

  function simplifyRadParts(n) {
    let out = 1, rem = Math.abs(Math.trunc(n));
    for (let k = 2; k * k <= rem; k++) {
      while (rem % (k * k) === 0) { out *= k; rem /= k * k; }
    }
    return { out, rem };
  }

  function formatQuadIrrationalTex(negB, disc, twoA) {
    const { out, rem } = simplifyRadParts(disc);
    const g = igcd(igcd(Math.abs(negB), out), Math.abs(twoA));
    const nb = negB / g, rOut = out / g, den = twoA / g;
    const radPart = rOut === 1 ? `\\sqrt{${rem}}` : `${rOut}\\sqrt{${rem}}`;
    const numMinus = nb === 0 ? `-${radPart}` : `${nb} - ${radPart}`;
    const numPlus = nb === 0 ? `${radPart}` : `${nb} + ${radPart}`;
    if (den === 1) return { minus: numMinus, plus: numPlus, pm: nb === 0 ? `\\pm ${radPart}` : `${nb} \\pm ${radPart}` };
    return {
      minus: `\\frac{${numMinus}}{${den}}`,
      plus: `\\frac{${numPlus}}{${den}}`,
      pm: `\\frac{${nb === 0 ? `\\pm ${radPart}` : `${nb} \\pm ${radPart}`}}{${den}}`
    };
  }

  function formatLinFactorTex(p, v = "x") {
    const fp = Frac.of(p);
    if (fp.isZero()) return v;
    return fp.isNeg() ? `${v} + ${fp.abs().tex()}` : `${v} - ${fp.tex()}`;
  }

  function formatLinFactorStr(p, v = "x") {
    const fp = Frac.of(p);
    if (fp.isZero()) return v;
    return fp.isNeg() ? `${v} + ${fp.abs().str()}` : `${v} - ${fp.str()}`;
  }

  function formatFracSetTex(fracArr) {
    const uniq = [];
    for (const item of fracArr) {
      const f = Frac.of(item);
      if (!uniq.some((u) => u.eq(f))) uniq.push(f);
    }
    uniq.sort((a, b) => (a.sub(b).n < 0n ? -1 : 1));
    if (!uniq.length) return { expected: [], tex: "\\emptyset \\text{ (no solution)}" };
    return {
      expected: uniq.map((f) => f.val()),
      tex: `\\left\\{${uniq.map((f) => f.tex()).join(",\\; ")}\\right\\}`
    };
  }

  const EXAM_TOPICS = [
    {
      id: "ch1_alg", title: "Algebra & inequalities", section: "§1.1–1.7",
      subtypes: [
        { id: "c1_linear_rat", label: "Linear & rational equations", section: "§1.1, 1.6", keywords: "linear rational equation lcd fraction extraneous pole solve" },
        { id: "c1_complex", label: "Complex a+bi & powers of i", section: "§1.3", keywords: "complex imaginary conjugate standard form powers i^n negative root" },
        { id: "c1_quad", label: "Quadratic, cubic & u-sub equations", section: "§1.4, 1.6", keywords: "quadratic discriminant roots factoring grouping cubic u substitution quadratic in form" },
        { id: "c1_abs_eq", label: "Absolute value equations", section: "§1.6", keywords: "absolute value equation double modulus extraneous variable rhs" },
        { id: "c1_radical", label: "Radical & rational-exponent equations", section: "§1.6", keywords: "radical square root cube root double radical rational exponent extraneous" },
        { id: "c1_lin_ineq", label: "Linear & compound inequalities", section: "§1.7", keywords: "linear inequality compound and or three part fraction flip" },
        { id: "c1_abs_ineq", label: "Absolute value inequalities", section: "§1.7", keywords: "inequality absolute value interval notation double bounded annulus" }
      ]
    },
    {
      id: "ch2_func", title: "Lines, circles & functions", section: "§2.1–2.8",
      subtypes: [
        { id: "c2_circle", label: "Circle center, radius & degeneracy", section: "§2.2", keywords: "circle completing the square general form center radius degenerate" },
        { id: "c2_lines", label: "Parallel & perpendicular lines", section: "§2.4–2.5", keywords: "slope line parallel perpendicular point slope intercept standard form" },
        { id: "c2_domain", label: "Function & composite domains", section: "§2.3, 2.8", keywords: "domain interval notation radical rational composition f o g" },
        { id: "c2_sym_dq", label: "Symmetry & difference quotient", section: "§2.7–2.8", keywords: "even odd neither symmetry difference quotient secant slope" }
      ]
    },
    {
      id: "ch3_poly", title: "Polynomials & rationals", section: "§3.1–3.6",
      subtypes: [
        { id: "c3_vertex", label: "Quadratic vertex & extremum", section: "§3.1", keywords: "vertex form parabola min max axis symmetry completing square" },
        { id: "c3_div_rem", label: "Remainder, Factor & division", section: "§3.3", keywords: "remainder theorem factor theorem synthetic division long division unknown k" },
        { id: "c3_zeros", label: "Polynomial zeros & multiplicity", section: "§3.2, 3.4", keywords: "zeros roots multiplicity rational zero theorem complex conjugate" },
        { id: "c3_rat_asym", label: "Rational asymptotes, holes & extrema", section: "§3.5", keywords: "vertical horizontal slant asymptote hole crossing discriminant fmax fmin extrema" },
        { id: "c3_sign_ineq", label: "Polynomial & rational inequalities", section: "§3.6", keywords: "sign chart polynomial inequality rational inequality interval" }
      ]
    },
    {
      id: "ch4_exp", title: "Exp & logarithms", section: "§4.1–4.5",
      subtypes: [
        { id: "c4_inverse", label: "One-to-one & inverse f⁻¹(x)", section: "§4.1", keywords: "inverse function one to one hlt swap x y" },
        { id: "c4_log_eval", label: "Exact log eval & properties", section: "§4.3–4.4", keywords: "logarithm evaluate change of base expand condense" },
        { id: "c4_exp_eq", label: "Exponential equations", section: "§4.5", keywords: "exponential equation same base quadratic in e^x" },
        { id: "c4_log_eq", label: "Log equations & extraneous roots", section: "§4.5", keywords: "logarithmic equation condense extraneous domain trap" }
      ]
    },
    {
      id: "ch5_trig", title: "Trigonometric functions", section: "§5.1–5.7",
      subtypes: [
        { id: "c5_angles", label: "Radians, coterminal & arc length", section: "§5.1", keywords: "radian degree coterminal reference angle arc length sector area" },
        { id: "c5_unit", label: "Exact unit-circle & terminal ratios", section: "§5.2–5.4", keywords: "unit circle exact trig sin cos tan sec csc cot terminal point astc" },
        { id: "c5_waves", label: "Sine/cosine amplitude & period", section: "§5.5–5.6", keywords: "amplitude period phase shift graph sine cosine tangent" },
        { id: "c5_invtrig", label: "Inverse trig & domain traps", section: "§5.7", keywords: "arcsin arccos arctan inverse trig undefined restricted range" }
      ]
    },
    {
      id: "ch6_atrig", title: "Analytic trigonometry", section: "§6.1–6.5",
      subtypes: [
        { id: "c6_sumdiff", label: "Sum & difference exact values", section: "§6.2", keywords: "sum difference 15 75 105 255 cos alpha minus beta" },
        { id: "c6_aux_double", label: "k·sin(x+α), double & half-angle", section: "§6.2–6.3", keywords: "auxiliary angle double angle half angle power reducing quadrant" },
        { id: "c6_trigeq", label: "Trigonometric equations on [0, 2π)", section: "§6.5", keywords: "trig equation solve interval multiple angle factoring root loss" }
      ]
    }
  ];

  const DRILL_TOPICS = EXAM_TOPICS.flatMap((t) =>
    t.subtypes.map((s) => ({
      id: s.id,
      label: s.label,
      fullName: s.label,
      section: s.section,
      category: t.title,
      topicId: t.id,
      keywords: `${t.title} ${s.section} ${s.keywords}`
    }))
  );

  function generateQuestion(subId, difficulty = "normal") {
    const diff = normDiff(difficulty);
    const meta = DRILL_TOPICS.find((d) => d.id === subId) || DRILL_TOPICS[0];
    const base = (q) => ({
      id: `${subId}_${Math.random().toString(36).slice(2, 8)}`,
      subId,
      topicId: meta.topicId,
      topicTitle: meta.category,
      subLabel: meta.label,
      section: meta.section,
      difficulty: diff,
      ...q
    });

    switch (subId) {
      // ---------------------------------------------------------------------
      // MODULE 1 (§1.1–1.7): ALGEBRA & INEQUALITIES — 7 RICH SUBTYPES
      // ---------------------------------------------------------------------
      case "c1_linear_rat": {
        if (diff === "easy") {
          const variant = pick(["lin_brackets", "lin_frac2", "rat_prop"]);
          if (variant === "lin_brackets") {
            // a(x - p) + b(x - q) = c*x + d -> guaranteed clean integer or simple fraction root
            const a = pick([2, 3, 4, 5]), b = pick([-5, -4, -3, -2, 2, 3, 4]);
            let c = randNZ(-6, 6);
            while (a + b === c) c = randNZ(-6, 6);
            const p = randNZ(-5, 5), q = randNZ(-5, 5);
            const xSol = new Frac(randInt(-6, 6), pick([1, 1, 2]));
            const dF = xSol.mul(a + b - c).sub(a * p + b * q);
            if (dF.d !== 1n) return generateQuestion("c1_linear_rat", diff);
            const d = Number(dF.n);
            const bSign = b < 0 ? `- ${Math.abs(b)}` : `+ ${b}`;
            const eqTex = `${a}(${formatLinFactorTex(p)}) ${bSign}(${formatLinFactorTex(q)}) = ${formatPolyTex([c, d])}`;
            const rawEq = `${a}*(${formatLinFactorStr(p)}) ${bSign}*(${formatLinFactorStr(q)}) = ${formatPolyStr([c, d])}`;
            const sol = formatFracSetTex([xSol]);
            return base({
              variant,
              prompt: `Solve the linear equation: $$${eqTex}$$`,
              promptClean: `Solve $${eqTex}$.`,
              inputType: "set",
              fields: [{ key: "ans", label: "Solution(s)", placeholder: "Exact integer or fraction", fmt: "set", expected: sol.expected }],
              answerTex: sol.tex,
              hint: `Distribute both parentheses, combine like terms on the left, then isolate $x$.`,
              solution: `Expanding gives $${formatPolyTex([a + b, -(a * p + b * q)])} = ${formatPolyTex([c, d])} \\implies ${formatPolyTex([a + b - c, 0])} = ${d + a * p + b * q} \\implies x = ${xSol.tex()}$.`,
              docKey: "alg-equations",
              workspaceLink: { mode: "algebra", state: { raw: rawEq } }
            });
          }
          if (variant === "lin_frac2") {
            // (x + a)/d1 + (x + b)/d2 = k
            const [d1, d2] = pick([[2, 3], [2, 5], [3, 4], [3, 5]]);
            const xSol = randInt(-6, 6);
            const a = randNZ(-5, 5), b = randNZ(-5, 5);
            const lhs = new Frac(xSol + a, d1).add(new Frac(xSol + b, d2));
            if (lhs.d !== 1n) return generateQuestion("c1_linear_rat", diff);
            const k = Number(lhs.n);
            const eqTex = `\\frac{${formatPolyTex([1, a])}}{${d1}} + \\frac{${formatPolyTex([1, b])}}{${d2}} = ${k}`;
            const rawEq = `(${formatPolyStr([1, a])})/${d1} + (${formatPolyStr([1, b])})/${d2} = ${k}`;
            const sol = formatFracSetTex([xSol]);
            return base({
              variant,
              prompt: `Clear fractions and solve the linear equation: $$${eqTex}$$`,
              promptClean: `Solve $${eqTex}$.`,
              inputType: "set",
              fields: [{ key: "ans", label: "Solution(s)", placeholder: "Exact integer or fraction", fmt: "set", expected: sol.expected }],
              answerTex: sol.tex,
              hint: `Multiply every term by the LCD $${d1 * d2}$ to eliminate denominators.`,
              solution: `Multiplying by $${d1 * d2}$ gives $${d2}(${formatPolyTex([1, a])}) + ${d1}(${formatPolyTex([1, b])}) = ${k * d1 * d2} \\implies ${d1 + d2}x = ${k * d1 * d2 - d2 * a - d1 * b} \\implies x = ${xSol}$.`,
              docKey: "alg-equations",
              workspaceLink: { mode: "algebra", state: { raw: rawEq } }
            });
          }
          // rat_prop: (ax + b)/(x - p) = k
          const p = randNZ(-5, 5);
          const a = pick([1, 2, 3]);
          let k = randNZ(-4, 5);
          while (k === a) k = randNZ(-4, 5);
          let xSol = randInt(-6, 6);
          while (xSol === p) xSol = randInt(-6, 6);
          const b = k * (xSol - p) - a * xSol;
          const eqTex = `\\frac{${formatPolyTex([a, b])}}{${formatLinFactorTex(p)}} = ${k}`;
          const rawEq = `(${formatPolyStr([a, b])})/(${formatLinFactorStr(p)}) = ${k}`;
          const sol = formatFracSetTex([xSol]);
          return base({
            variant,
            prompt: `Solve the rational equation (check the domain restriction): $$${eqTex}$$`,
            promptClean: `Solve $${eqTex}$.`,
            inputType: "set",
            fields: [{ key: "ans", label: "Solution(s)", placeholder: "Exact value(s), or 'no solution'", fmt: "set", expected: sol.expected }],
            answerTex: sol.tex,
            hint: `Note $x \\ne ${p}$, then multiply both sides by $(${formatLinFactorTex(p)})$.`,
            solution: `Multiplying by $(${formatLinFactorTex(p)})$ gives $${formatPolyTex([a, b])} = ${k}(${formatLinFactorTex(p)}) \\implies x = ${xSol}$ (valid since $${xSol} \\ne ${p}$).`,
            docKey: "alg-equations",
            workspaceLink: { mode: "algebra", state: { raw: rawEq } }
          });
        }

        if (diff === "normal") {
          const variant = pick(["lin_frac3", "rat_two_frac", "rat_same_den_valid", "rat_slide4_mix"]);
          if (variant === "lin_frac3") {
            // (x - a)/d1 - (x - b)/d2 = k + (x + c)/d3 (Suggested Ex 3b style)
            const [d1, d2, d3] = pick([[2, 3, 6], [2, 5, 10], [3, 4, 12], [2, 4, 8], [3, 5, 15]]);
            const lcd = d3;
            const c1 = lcd / d1, c2 = lcd / d2, c3 = lcd / d3;
            const coeffX = c1 - c2 - c3;
            if (coeffX === 0) return generateQuestion("c1_linear_rat", diff);
            const a = randNZ(-5, 5), b = randNZ(-5, 5), c = randNZ(-5, 5), k = randNZ(-3, 3);
            const rhsNum = k * lcd + c3 * c + c1 * a - c2 * b;
            const xSol = new Frac(rhsNum, coeffX);
            const eqTex = `\\frac{${formatLinFactorTex(a)}}{${d1}} - \\frac{${formatLinFactorTex(b)}}{${d2}} = ${k} + \\frac{${formatPolyTex([1, c])}}{${d3}}`;
            const rawEq = `(${formatLinFactorStr(a)})/${d1} - (${formatLinFactorStr(b)})/${d2} = ${k} + (${formatPolyStr([1, c])})/${d3}`;
            const sol = formatFracSetTex([xSol]);
            return base({
              variant,
              prompt: `Solve the fractional linear equation: $$${eqTex}$$`,
              promptClean: `Solve $${eqTex}$.`,
              inputType: "set",
              fields: [{ key: "ans", label: "Solution(s)", placeholder: "Exact integer or fraction", fmt: "set", expected: sol.expected }],
              answerTex: sol.tex,
              hint: `Multiply every term (including $${k}$) by the LCD $${lcd}$. Watch the minus sign distributing across the second numerator.`,
              solution: `Multiplying by $${lcd}$ yields $${c1}(${formatLinFactorTex(a)}) - ${c2}(${formatLinFactorTex(b)}) = ${k * lcd} + ${c3 === 1 ? "" : c3}(${formatPolyTex([1, c])}) \\implies ${coeffX}x = ${rhsNum} \\implies x = ${xSol.tex()}$.`,
              docKey: "alg-equations",
              workspaceLink: { mode: "algebra", state: { raw: rawEq } }
            });
          }
          if (variant === "rat_two_frac") {
            // A/(x - p) = B/(x - q) with A != B, p != q
            const p = randNZ(-5, 5);
            let q = randNZ(-5, 5);
            while (q === p) q = randNZ(-5, 5);
            const A = randNZ(-5, 6);
            let B = randNZ(-5, 6);
            while (B === A) B = randNZ(-5, 6);
            const xSol = new Frac(A * q - B * p, A - B);
            if (xSol.eq(p) || xSol.eq(q)) return generateQuestion("c1_linear_rat", diff);
            const eqTex = `\\frac{${A}}{${formatLinFactorTex(p)}} = \\frac{${B}}{${formatLinFactorTex(q)}}`;
            const rawEq = `${A}/(${formatLinFactorStr(p)}) = ${B}/(${formatLinFactorStr(q)})`;
            const sol = formatFracSetTex([xSol]);
            return base({
              variant,
              prompt: `Solve the rational equation: $$${eqTex}$$`,
              promptClean: `Solve $${eqTex}$.`,
              inputType: "set",
              fields: [{ key: "ans", label: "Solution(s)", placeholder: "Exact value(s), or 'no solution'", fmt: "set", expected: sol.expected }],
              answerTex: sol.tex,
              hint: `Cross-multiply (or multiply by the LCD $(${formatLinFactorTex(p)})(${formatLinFactorTex(q)})$) and verify $x \\ne ${p}, ${q}$.`,
              solution: `$${A}(${formatLinFactorTex(q)}) = ${B}(${formatLinFactorTex(p)}) \\implies ${A - B}x = ${A * q - B * p} \\implies x = ${xSol.tex()}$, which avoids both poles.`,
              docKey: "alg-equations",
              workspaceLink: { mode: "algebra", state: { raw: rawEq } }
            });
          }
          if (variant === "rat_same_den_valid") {
            // a/(x - p) = b/(x - p) + c (Suggested Ex 3c: valid solution when a != b!)
            const p = randNZ(-5, 5);
            const c = randNZ(-5, 5);
            const a = randNZ(2, 9);
            let b = randNZ(-8, 8);
            while (b === a) b = randNZ(-8, 8);
            // (a - b)/(x - p) = c => x = p + (a - b)/c
            const xSol = Frac.of(p).add(new Frac(a - b, c));
            const bPart = b < 0 ? `-\\frac{${Math.abs(b)}}{${formatLinFactorTex(p)}}` : `\\frac{${b}}{${formatLinFactorTex(p)}}`;
            const cPart = c < 0 ? `- ${Math.abs(c)}` : `+ ${c}`;
            const eqTex = `\\frac{${a}}{${formatLinFactorTex(p)}} = ${bPart} ${cPart}`;
            const rawEq = `${a}/(${formatLinFactorStr(p)}) = ${b}/(${formatLinFactorStr(p)}) ${cPart}`;
            const sol = formatFracSetTex([xSol]);
            return base({
              variant,
              prompt: `Solve the rational equation and check for extraneous poles: $$${eqTex}$$`,
              promptClean: `Solve $${eqTex}$.`,
              inputType: "set",
              fields: [{ key: "ans", label: "Solution(s)", placeholder: "Exact value(s), or 'no solution'", fmt: "set", expected: sol.expected }],
              answerTex: sol.tex,
              hint: `Move the like-denominator fraction to the left side first, then solve while enforcing $x \\ne ${p}$.`,
              solution: `Combining like fractions gives $\\frac{${a - b}}{${formatLinFactorTex(p)}} = ${c} \\implies ${formatLinFactorTex(p)} = ${new Frac(a - b, c).tex()} \\implies x = ${xSol.tex()}$ (valid since $${xSol.tex()} \\ne ${p}$).`,
              docKey: "alg-equations",
              workspaceLink: { mode: "algebra", state: { raw: rawEq } }
            });
          }
          // rat_slide4_mix: Slide 3 Ex 4: A/(x^2 - p*x) + 1 = B/(x - p) -> 1 valid root + 1 extraneous pole x = p!
          const p = pick([2, 3, 4, -2, -3]);
          let r1 = randNZ(-5, 6);
          while (r1 === 0 || r1 === p) r1 = randNZ(-5, 6);
          // After multiplying by x(x-p): A + x^2 - p*x = B*x => x^2 - (p+B)x + A = (x - r1)(x - p)
          // So p + B = r1 + p => B = r1! And A = r1 * p!
          const B = r1, A = r1 * p;
          const den1 = formatPolyTex([1, -p, 0]);
          const eqTex = `\\frac{${A}}{${den1}} + 1 = \\frac{${B}}{${formatLinFactorTex(p)}}`;
          const rawEq = `${A}/(${formatPolyStr([1, -p, 0])}) + 1 = ${B}/(${formatLinFactorStr(p)})`;
          const sol = formatFracSetTex([r1]);
          return base({
            variant,
            prompt: `Solve the rational equation and filter any extraneous poles: $$${eqTex}$$`,
            promptClean: `Solve $${eqTex}$.`,
            inputType: "set",
            fields: [{ key: "ans", label: "Valid solution(s)", placeholder: "Exact value(s), or 'no solution'", fmt: "set", expected: sol.expected }],
            answerTex: sol.tex,
            hint: `Factor $${den1} = x(${formatLinFactorTex(p)})$, multiply by the LCD, solve the quadratic, and reject $x = 0$ or $x = ${p}$.`,
            solution: `Multiplying by $x(${formatLinFactorTex(p)})$ yields $${formatPolyTex([1, -(r1 + p), A])} = (${formatLinFactorTex(r1)})(${formatLinFactorTex(p)}) = 0$. Since $x = ${p}$ makes the denominator zero (extraneous), the only valid solution is $x = ${r1}$.`,
            docKey: "alg-equations",
            workspaceLink: { mode: "algebra", state: { raw: rawEq } }
          });
        }

        // HARD & EXTREME: 3-fraction quadratic-LCD rational equations + 2-fraction quadratic equations (true variety of 2-valid, 1-valid, fractional, and occasional empty-set)
        const isExt = diff === "extreme";
        const variant = isExt
          ? pick(["rat_3frac_frac_root", "rat_diffsq_lcd", "rat_3frac_2valid_ext", "rat_3frac_empty_trap"])
          : pick(["rat_3frac_1valid", "rat_3frac_2valid", "rat_2frac_quad", "rat_3frac_empty_trap"]);

        if (variant === "rat_2frac_quad") {
          // A/(x - p) + B/(x - q) = k -> clean quadratic with 2 valid roots (or 1 valid)
          const p = randNZ(-4, 4);
          let q = randNZ(-4, 4);
          while (q === p) q = randNZ(-4, 4);
          let r1 = randInt(-5, 5), r2 = randInt(-5, 5);
          while (r1 === p || r1 === q) r1 = randInt(-5, 5);
          while (r2 === p || r2 === q || r2 === r1) r2 = randInt(-5, 5);
          const k = pick([1, 2]);
          // k(x-p)(x-q) - A(x-q) - B(x-p) = k(x-r1)(x-r2)
          // Plug x = p: -A(p-q) = k(p-r1)(p-r2) => A = -k(p-r1)(p-r2)/(p-q)
          // Plug x = q: -B(q-p) = k(q-r1)(q-r2) => B = -k(q-r1)(q-r2)/(q-p)
          const Af = new Frac(-k * (p - r1) * (p - r2), p - q);
          const Bf = new Frac(-k * (q - r1) * (q - r2), q - p);
          if (Af.d !== 1n || Bf.d !== 1n || Af.isZero() || Bf.isZero() || Math.abs(Number(Af.n)) > 18 || Math.abs(Number(Bf.n)) > 18) {
            return generateQuestion("c1_linear_rat", diff);
          }
          const A = Number(Af.n), B = Number(Bf.n);
          const bPart = B < 0 ? `- \\frac{${Math.abs(B)}}{${formatLinFactorTex(q)}}` : `+ \\frac{${B}}{${formatLinFactorTex(q)}}`;
          const eqTex = `\\frac{${A}}{${formatLinFactorTex(p)}} ${bPart} = ${k}`;
          const rawEq = `${A}/(${formatLinFactorStr(p)}) ${B < 0 ? "-" : "+"} ${Math.abs(B)}/(${formatLinFactorStr(q)}) = ${k}`;
          const sol = formatFracSetTex([r1, r2]);
          return base({
            variant,
            prompt: `Solve the rational equation (filter any extraneous poles): $$${eqTex}$$`,
            promptClean: `Solve $${eqTex}$.`,
            inputType: "set",
            fields: [{ key: "ans", label: "Valid solution(s)", placeholder: "Comma-separated values, or 'no solution'", fmt: "set", expected: sol.expected }],
            answerTex: sol.tex,
            hint: `Multiply through by the LCD $(${formatLinFactorTex(p)})(${formatLinFactorTex(q)})$ to obtain a quadratic, then verify $x \\ne ${p}, ${q}$.`,
            solution: `Clearing the LCD and collecting terms gives $${formatPolyTex([k, -k * (r1 + r2), k * r1 * r2])} = 0 \\implies x \\in ${sol.tex}$ (neither root hits poles $${p}, ${q}$).`,
            docKey: "alg-equations",
            workspaceLink: { mode: "algebra", state: { raw: rawEq } }
          });
        }

        // 3-fraction LCD rational equation: (Ax + B)/(x - p) + C/(x - q) = (Dx^2 + Ex + F)/((x-p)(x-q))
        const p = variant === "rat_diffsq_lcd" ? pick([2, 3, 4]) : randNZ(-4, 4);
        let q = variant === "rat_diffsq_lcd" ? -p : randNZ(-4, 4);
        while (q === p) q = randNZ(-4, 4);
        const L = isExt && variant === "rat_3frac_frac_root" ? pick([2, 3]) : 1;
        let r1, r2;
        if (variant === "rat_3frac_empty_trap") {
          r1 = Frac.of(p); r2 = Frac.of(q);
        } else if (variant === "rat_3frac_1valid" || variant === "rat_diffsq_lcd") {
          let v = randInt(-5, 5);
          while (v === p || v === q) v = randInt(-5, 5);
          r1 = Frac.of(v);
          r2 = Frac.of(pick([p, q]));
        } else if (variant === "rat_3frac_frac_root") {
          let num1 = randNZ(-7, 7);
          while (num1 % L === 0) num1 = randNZ(-7, 7);
          r1 = new Frac(num1, L);
          r2 = Math.random() < 0.5 ? Frac.of(pick([p, q])) : Frac.of(randNZ(-4, 4));
          if (r2.eq(r1)) return generateQuestion("c1_linear_rat", diff);
        } else {
          // 2 distinct valid roots
          let v1 = randInt(-5, 5), v2 = randInt(-5, 5);
          while (v1 === p || v1 === q) v1 = randInt(-5, 5);
          while (v2 === p || v2 === q || v2 === v1) v2 = randInt(-5, 5);
          r1 = Frac.of(v1); r2 = Frac.of(v2);
        }
        // Target quadratic after clearing LCD: L(x - r1)(x - r2) = L x^2 + qb x + qc
        const qbF = r1.add(r2).mul(-L), qcF = r1.mul(r2).mul(L);
        if (qbF.d !== 1n || qcF.d !== 1n) return generateQuestion("c1_linear_rat", diff);
        const qb = Number(qbF.n), qc = Number(qcF.n);
        const A = pick([1, 2, 3]), B = randInt(-2, 2), C = randNZ(-5, 5);
        const D = A - L;
        const E = (B - A * q + C) - qb;
        const F = (-B * q - C * p) - qc;
        if (D === 0 && E === 0 && F === 0) return generateQuestion("c1_linear_rat", diff);
        if (Math.abs(E) > 25 || Math.abs(F) > 35) return generateQuestion("c1_linear_rat", diff);
        const denProdTex = formatPolyTex([1, -(p + q), p * q]);
        const denProdStr = formatPolyStr([1, -(p + q), p * q]);
        const rhsNumTex = formatPolyTex([D, E, F]);
        const rhsNumStr = formatPolyStr([D, E, F]);
        const cPart = C < 0 ? `- \\frac{${Math.abs(C)}}{${formatLinFactorTex(q)}}` : `+ \\frac{${C}}{${formatLinFactorTex(q)}}`;
        const eqTex = `\\frac{${formatPolyTex([A, B])}}{${formatLinFactorTex(p)}} ${cPart} = \\frac{${rhsNumTex}}{${denProdTex}}`;
        const rawEq = `(${formatPolyStr([A, B])})/(${formatLinFactorStr(p)}) ${C < 0 ? "-" : "+"} ${Math.abs(C)}/(${formatLinFactorStr(q)}) = (${rhsNumStr})/(${denProdStr})`;
        const validRoots = [r1, r2].filter((r) => !r.eq(p) && !r.eq(q));
        const extRoots = [r1, r2].filter((r) => r.eq(p) || r.eq(q));
        const sol = formatFracSetTex(validRoots);
        const extNote = extRoots.length
          ? ` Filtering out extraneous pole${extRoots.length > 1 ? "s" : ""} $${extRoots.map((r) => r.tex()).join(", ")}$ leaves $${sol.tex}$.`
          : ` Neither root hits poles $${p}$ or $${q}$, so the solution set is $${sol.tex}$.`;
        return base({
          variant,
          prompt: `Solve the rational equation and check for extraneous poles: $$${eqTex}$$`,
          promptClean: `Solve $${eqTex}$.`,
          inputType: "set",
          fields: [{ key: "ans", label: "Valid solution(s)", placeholder: "Comma-separated values, or 'no solution'", fmt: "set", expected: sol.expected }],
          answerTex: sol.tex,
          hint: `Factor the right denominator into $(${formatLinFactorTex(p)})(${formatLinFactorTex(q)})$, multiply through by that LCD, solve the resulting quadratic, and reject $x = ${p}$ or $x = ${q}$.`,
          solution: `Clearing LCD $(${formatLinFactorTex(p)})(${formatLinFactorTex(q)})$ yields $${formatPolyTex([L, qb, qc])} = 0$, giving candidates $${r1.tex()}$ and $${r2.tex()}$.${extNote}`,
          docKey: "alg-equations",
          workspaceLink: { mode: "algebra", state: { raw: rawEq } }
        });
      }

      case "c1_complex": {
        if (diff === "easy") {
          const variant = pick(["pow_pos", "neg_rad_trap", "mul_complex"]);
          if (variant === "pow_pos") {
            const n = randInt(17, 85);
            const rem = n % 4;
            const ansMap = [{ re: 1, im: 0, t: "1" }, { re: 0, im: 1, t: "i" }, { re: -1, im: 0, t: "-1" }, { re: 0, im: -1, t: "-i" }][rem];
            return base({
              variant,
              prompt: `Evaluate the cyclic power $i^{${n}}$ in standard form $a + bi$.`,
              promptClean: `Evaluate $i^{${n}}$ in standard form.`,
              inputType: "complex",
              fields: [{ key: "ans", label: "Standard form a + bi", placeholder: "Standard form a + bi", fmt: "complex", expected: { re: ansMap.re, im: ansMap.im } }],
              answerTex: ansMap.t,
              hint: `Divide ${n} by 4 and inspect the remainder: $i^0=1,\\; i^1=i,\\; i^2=-1,\\; i^3=-i$.`,
              solution: `$${n} = 4(${Math.floor(n / 4)}) + ${rem} \\implies i^{${n}} = i^{${rem}} = ${ansMap.t}$.`,
              docKey: "alg-complex",
              workspaceLink: { mode: "algebra", state: { kind: "complex", powN: n } }
            });
          }
          if (variant === "neg_rad_trap") {
            // Suggested Ex 4a-c: sqrt(-a^2) * sqrt(-b^2) = -ab (NOT +ab!), or sqrt(-a^2*k)/sqrt(-k) = a
            const isDiv = Math.random() < 0.35;
            if (isDiv) {
              const a = pick([2, 3, 4, 5, 6]), k = pick([2, 3, 5]);
              return base({
                variant,
                prompt: `Simplify using $i = \\sqrt{-1}$ and write in standard form: $$\\frac{\\sqrt{-${a * a * k}}}{\\sqrt{-${k}}}$$`,
                promptClean: `Simplify $\\dfrac{\\sqrt{-${a * a * k}}}{\\sqrt{-${k}}}$ in standard form.`,
                inputType: "complex",
                fields: [{ key: "ans", label: "Standard form a + bi", placeholder: "Standard form a + bi", fmt: "complex", expected: { re: a, im: 0 } }],
                answerTex: String(a),
                hint: `Pull out $i$ from each negative radical first: $\\sqrt{-n} = i\\sqrt{n}$.`,
                solution: `$\\frac{i\\sqrt{${a * a * k}}}{i\\sqrt{${k}}} = \\sqrt{${a * a}} = ${a}$.`,
                docKey: "alg-complex",
                workspaceLink: { mode: "algebra", state: { raw: `i^2` } }
              });
            }
            const a = pick([2, 3, 4, 5, 6]), b = pick([2, 3, 4, 5, 7]);
            return base({
              variant,
              prompt: `Evaluate the product of negative square roots (extract $i$ first!): $$\\sqrt{-${a * a}} \\cdot \\sqrt{-${b * b}}$$`,
              promptClean: `Evaluate $\\sqrt{-${a * a}} \\cdot \\sqrt{-${b * b}}$.`,
              inputType: "complex",
              fields: [{ key: "ans", label: "Standard form a + bi", placeholder: "Standard form a + bi", fmt: "complex", expected: { re: -a * b, im: 0 } }],
              answerTex: String(-a * b),
              hint: `Never combine $\\sqrt{-u}\\sqrt{-v}$ into $\\sqrt{uv}$! Rewrite as $(${a}i)(${b}i)$ first.`,
              solution: `$\\sqrt{-${a * a}}\\cdot\\sqrt{-${b * b}} = (${a}i)(${b}i) = ${a * b}i^2 = -${a * b}$.`,
              docKey: "alg-complex",
              workspaceLink: { mode: "algebra", state: { raw: `(${a}i)*(${b}i)` } }
            });
          }
          // mul_complex: (a + bi)(c + di)
          const a = randNZ(-5, 5), b = randNZ(-5, 5), c = randNZ(-5, 5), d = randNZ(-5, 5);
          const re = a * c - b * d, im = a * d + b * c;
          return base({
            variant,
            prompt: `Multiply and write in standard form $a + bi$: $$(${formatComplexTex(a, b)})(${formatComplexTex(c, d)})$$`,
            promptClean: `Write $(${formatComplexTex(a, b)})(${formatComplexTex(c, d)})$ in standard form $a + bi$.`,
            inputType: "complex",
            fields: [{ key: "ans", label: "Standard form a + bi", placeholder: "Standard form a + bi", fmt: "complex", expected: { re, im } }],
            answerTex: formatComplexTex(re, im),
            hint: `Use FOIL and replace $i^2$ with $-1$.`,
            solution: `$(${a})(${c}) + (${a})(${d})i + (${b})(${c})i + (${b})(${d})i^2 = ${formatComplexTex(re, im)}$.`,
            docKey: "alg-complex",
            workspaceLink: { mode: "algebra", state: { raw: `(${formatComplexTex(a, b)})*(${formatComplexTex(c, d)})` } }
          });
        }

        if (diff === "normal") {
          const variant = pick(["pow_neg", "div_basic", "square_sub"]);
          if (variant === "pow_neg") {
            // Suggested Ex 4f: i^(-n)
            const n = randInt(11, 47);
            const rem = ((-n % 4) + 4) % 4;
            const ansMap = [{ re: 1, im: 0, t: "1" }, { re: 0, im: 1, t: "i" }, { re: -1, im: 0, t: "-1" }, { re: 0, im: -1, t: "-i" }][rem];
            return base({
              variant,
              prompt: `Evaluate the negative power $i^{-${n}}$ in standard form $a + bi$.`,
              promptClean: `Write $i^{-${n}}$ in standard form $a + bi$.`,
              inputType: "complex",
              fields: [{ key: "ans", label: "Standard form a + bi", placeholder: "Standard form a + bi", fmt: "complex", expected: { re: ansMap.re, im: ansMap.im } }],
              answerTex: ansMap.t,
              hint: `Rewrite $i^{-${n}} = \\frac{1}{i^{${n}}}$ (or add a multiple of $4$ to the exponent: $-${n} + ${4 * Math.ceil(n / 4)} = ${rem}$).`,
              solution: `Adding $4 \\cdot ${Math.ceil(n / 4)}$ to $-${n}$ gives $i^{-${n}} = i^{${rem}} = ${ansMap.t}$.`,
              docKey: "alg-complex",
              workspaceLink: { mode: "algebra", state: { raw: `i^${rem}` } }
            });
          }
          if (variant === "square_sub") {
            const a = randNZ(-4, 4), b = randNZ(-4, 4), c = randNZ(-5, 5), d = randNZ(-5, 5);
            const re = a * a - b * b - c, im = 2 * a * b - d;
            return base({
              variant,
              prompt: `Expand and simplify into standard form $a + bi$: $$(${formatComplexTex(a, b)})^2 - (${formatComplexTex(c, d)})$$`,
              promptClean: `Write $(${formatComplexTex(a, b)})^2 - (${formatComplexTex(c, d)})$ in standard form $a + bi$.`,
              inputType: "complex",
              fields: [{ key: "ans", label: "Standard form a + bi", placeholder: "Standard form a + bi", fmt: "complex", expected: { re, im } }],
              answerTex: formatComplexTex(re, im),
              hint: `Expand $(a+bi)^2 = (a^2 - b^2) + 2abi$ first, then subtract real and imaginary parts.`,
              solution: `$(${formatComplexTex(a, b)})^2 = ${formatComplexTex(a * a - b * b, 2 * a * b)}$. Subtracting $(${formatComplexTex(c, d)})$ yields $${formatComplexTex(re, im)}$.`,
              docKey: "alg-complex",
              workspaceLink: { mode: "algebra", state: { raw: `(${formatComplexTex(a, b)})^2 - (${formatComplexTex(c, d)})` } }
            });
          }
          const a = randNZ(-5, 5), b = randNZ(-5, 5), c = randNZ(1, 3), d = randNZ(-3, 3);
          const denom = c * c + d * d;
          const reF = new Frac(a * c + b * d, denom), imF = new Frac(b * c - a * d, denom);
          return base({
            variant,
            prompt: `Divide and write in standard form $a + bi$: $$\\frac{${formatComplexTex(a, b)}}{${formatComplexTex(c, d)}}$$`,
            promptClean: `Write $\\dfrac{${formatComplexTex(a, b)}}{${formatComplexTex(c, d)}}$ in standard form $a + bi$.`,
            inputType: "complex",
            fields: [{ key: "ans", label: "Standard form a + bi", placeholder: "Standard form a + bi", fmt: "complex", expected: { re: reF.val(), im: imF.val() } }],
            answerTex: formatComplexTex(reF, imF),
            hint: `Multiply numerator and denominator by the conjugate $${formatComplexTex(c, -d)}$.`,
            solution: `Denominator is $${c}^2 + (${d})^2 = ${denom}$. Numerator is $(${formatComplexTex(a, b)})(${formatComplexTex(c, -d)}) = ${formatComplexTex(a * c + b * d, b * c - a * d)}$, giving $${formatComplexTex(reF, imF)}$.`,
            docKey: "alg-complex",
            workspaceLink: { mode: "algebra", state: { kind: "complex", a, b, c, d } }
          });
        }

        // HARD & EXTREME
        const variant = diff === "hard"
          ? pick(["div_hard", "conj_sum", "div_plus_pow"])
          : pick(["div_mul_pow", "sq_div", "cube_complex"]);
        if (variant === "conj_sum") {
          // (a+bi)/(c+di) + (e+fi)/(c-di)
          const a = randNZ(-4, 4), b = randNZ(-4, 4), e = randNZ(-4, 4), f = randNZ(-4, 4);
          const c = randNZ(1, 3), d = randNZ(1, 3);
          const den = c * c + d * d;
          // (a+bi)(c-di) + (e+fi)(c+di)
          const reF = new Frac((a * c + b * d) + (e * c - f * d), den);
          const imF = new Frac((b * c - a * d) + (f * c + e * d), den);
          return base({
            variant,
            prompt: `Combine and write in standard form $a + bi$: $$\\frac{${formatComplexTex(a, b)}}{${formatComplexTex(c, d)}} + \\frac{${formatComplexTex(e, f)}}{${formatComplexTex(c, -d)}}$$`,
            promptClean: `Write $\\dfrac{${formatComplexTex(a, b)}}{${formatComplexTex(c, d)}} + \\dfrac{${formatComplexTex(e, f)}}{${formatComplexTex(c, -d)}}$ in standard form $a + bi$.`,
            inputType: "complex",
            fields: [{ key: "ans", label: "Standard form a + bi", placeholder: "Standard form a + bi", fmt: "complex", expected: { re: reF.val(), im: imF.val() } }],
            answerTex: formatComplexTex(reF, imF),
            hint: `Use the common denominator $(${formatComplexTex(c, d)})(${formatComplexTex(c, -d)}) = ${den}$.`,
            solution: `Combining over $${den}$ gives $\\frac{${formatComplexTex((a * c + b * d) + (e * c - f * d), (b * c - a * d) + (f * c + e * d))}}{${den}} = ${formatComplexTex(reF, imF)}$.`,
            docKey: "alg-complex",
            workspaceLink: { mode: "algebra", state: { kind: "complex", a, b, c, d } }
          });
        }
        if (variant === "cube_complex") {
          const a = randNZ(-3, 3), b = randNZ(-3, 3);
          const re = a * a * a - 3 * a * b * b;
          const im = 3 * a * a * b - b * b * b;
          return base({
            variant,
            prompt: `Expand and simplify into standard form $a + bi$: $$(${formatComplexTex(a, b)})^3$$`,
            promptClean: `Write $(${formatComplexTex(a, b)})^3$ in standard form $a + bi$.`,
            inputType: "complex",
            fields: [{ key: "ans", label: "Standard form a + bi", placeholder: "Standard form a + bi", fmt: "complex", expected: { re, im } }],
            answerTex: formatComplexTex(re, im),
            hint: `Compute $(${formatComplexTex(a, b)})^2 = ${formatComplexTex(a * a - b * b, 2 * a * b)}$ first, then multiply by $(${formatComplexTex(a, b)})$.`,
            solution: `$(${formatComplexTex(a * a - b * b, 2 * a * b)})(${formatComplexTex(a, b)}) = ${formatComplexTex(re, im)}$.`,
            docKey: "alg-complex",
            workspaceLink: { mode: "algebra", state: { raw: `(${formatComplexTex(a, b)})^3` } }
          });
        }
        if (variant === "sq_div") {
          const a = randNZ(-3, 3), b = randNZ(-3, 3), c = randNZ(-3, 3), d = randNZ(-3, 3);
          const sqR = a * a - b * b, sqI = 2 * a * b;
          const den = c * c + d * d;
          const reF = new Frac(sqR * c + sqI * d, den), imF = new Frac(sqI * c - sqR * d, den);
          return base({
            variant,
            prompt: `Simplify into standard form $a + bi$: $$\\frac{(${formatComplexTex(a, b)})^2}{${formatComplexTex(c, d)}}$$`,
            promptClean: `Write $\\dfrac{(${formatComplexTex(a, b)})^2}{${formatComplexTex(c, d)}}$ in standard form $a + bi$.`,
            inputType: "complex",
            fields: [{ key: "ans", label: "Standard form a + bi", placeholder: "Standard form a + bi", fmt: "complex", expected: { re: reF.val(), im: imF.val() } }],
            answerTex: formatComplexTex(reF, imF),
            hint: `Expand the squared numerator first, then multiply top and bottom by $${formatComplexTex(c, -d)}$.`,
            solution: `Numerator is $${formatComplexTex(sqR, sqI)}$. Dividing by $${formatComplexTex(c, d)}$ over $|z|^2 = ${den}$ yields $${formatComplexTex(reF, imF)}$.`,
            docKey: "alg-complex",
            workspaceLink: { mode: "algebra", state: { kind: "complex", a: sqR, b: sqI, c, d } }
          });
        }
        const a = randNZ(-5, 5), b = randNZ(-5, 5), c = randNZ(-4, 4), d = randNZ(-4, 4);
        const denom = c * c + d * d;
        const reF = new Frac(a * c + b * d, denom), imF = new Frac(b * c - a * d, denom);
        if (variant === "div_mul_pow") {
          const p = pick([-randInt(13, 39), randInt(21, 55)]);
          const rem = ((p % 4) + 4) % 4;
          let r2 = reF, i2 = imF;
          for (let k = 0; k < rem; k++) { const nr = i2.neg(); i2 = r2; r2 = nr; }
          return base({
            variant,
            prompt: `Simplify $\\dfrac{${formatComplexTex(a, b)}}{${formatComplexTex(c, d)}} \\cdot i^{${p}}$ into standard form $a + bi$.`,
            promptClean: `Write $\\dfrac{${formatComplexTex(a, b)}}{${formatComplexTex(c, d)}} \\cdot i^{${p}}$ in standard form $a + bi$.`,
            inputType: "complex",
            fields: [{ key: "ans", label: "Standard form a + bi", placeholder: "Standard form a + bi", fmt: "complex", expected: { re: r2.val(), im: i2.val() } }],
            answerTex: formatComplexTex(r2, i2),
            hint: `Multiply top and bottom by $${formatComplexTex(c, -d)}$, then reduce $i^{${p}} = i^{${rem}}$.`,
            solution: `$\\frac{${formatComplexTex(a, b)}}{${formatComplexTex(c, d)}} = ${formatComplexTex(reF, imF)}$. Multiplying by $i^{${p}} = ${["1", "i", "-1", "-i"][rem]}$ gives $${formatComplexTex(r2, i2)}$.`,
            docKey: "alg-complex",
            workspaceLink: { mode: "algebra", state: { kind: "complex", a, b, c, d, powN: p } }
          });
        }
        return base({
          variant,
          prompt: `Divide and write in standard form $a + bi$: $$\\frac{${formatComplexTex(a, b)}}{${formatComplexTex(c, d)}}$$`,
          promptClean: `Write $\\dfrac{${formatComplexTex(a, b)}}{${formatComplexTex(c, d)}}$ in standard form $a + bi$.`,
          inputType: "complex",
          fields: [{ key: "ans", label: "Standard form a + bi", placeholder: "Standard form a + bi", fmt: "complex", expected: { re: reF.val(), im: imF.val() } }],
          answerTex: formatComplexTex(reF, imF),
          hint: `Multiply numerator and denominator by the complex conjugate $${formatComplexTex(c, -d)}$.`,
          solution: `Denominator is $${c}^2 + (${d})^2 = ${denom}$. Numerator is $${formatComplexTex(a * c + b * d, b * c - a * d)}$, giving $${formatComplexTex(reF, imF)}$.`,
          docKey: "alg-complex",
          workspaceLink: { mode: "algebra", state: { kind: "complex", a, b, c, d } }
        });
      }

      case "c1_quad": {
        if (diff === "easy") {
          const variant = pick(["quad_monic", "quad_gcf_trap", "quad_sqrt_prop"]);
          if (variant === "quad_gcf_trap") {
            // Suggested Ex 3e: a*x^2 = b*x (NEVER divide by x — root loss trap!)
            const a = pick([1, 2, 3]), b = randNZ(-9, 9);
            const r = new Frac(b, a);
            const sol = formatFracSetTex([0, r]);
            const eqTex = `${formatPolyTex([a, 0, 0])} = ${formatPolyTex([b, 0])}`;
            const rawEq = `${formatPolyStr([a, 0, 0])} = ${formatPolyStr([b, 0])}`;
            return base({
              variant,
              prompt: `Find all real solutions (do not lose a root!): $$${eqTex}$$`,
              promptClean: `Solve $${eqTex}$.`,
              inputType: "set",
              fields: [{ key: "ans", label: "All real solutions", placeholder: "Comma-separated values (e.g. a, b)", fmt: "set", expected: sol.expected }],
              answerTex: sol.tex,
              hint: `Never divide both sides by $x$! Move everything to one side and factor out $x$.`,
              solution: `$${formatPolyTex([a, -b, 0])} = x(${formatPolyTex([a, -b])}) = 0 \\implies x \\in ${sol.tex}$.`,
              docKey: "alg-equations",
              workspaceLink: { mode: "algebra", state: { raw: rawEq } }
            });
          }
          if (variant === "quad_sqrt_prop") {
            const h = randNZ(-6, 6), k = pick([2, 3, 4, 5, 6]);
            const sol = formatFracSetTex([h - k, h + k]);
            const eqTex = `(${formatLinFactorTex(h)})^2 = ${k * k}`;
            const rawEq = `(${formatLinFactorStr(h)})^2 = ${k * k}`;
            return base({
              variant,
              prompt: `Solve using the square-root property: $$${eqTex}$$`,
              promptClean: `Solve $${eqTex}$.`,
              inputType: "set",
              fields: [{ key: "ans", label: "Solution set", placeholder: "Comma-separated values", fmt: "set", expected: sol.expected }],
              answerTex: sol.tex,
              hint: `Take $\\pm\\sqrt{${k * k}} = \\pm ${k}$ on the right side.`,
              solution: `$${formatLinFactorTex(h)} = \\pm ${k} \\implies x = ${h} \\pm ${k} \\implies x \\in ${sol.tex}$.`,
              docKey: "alg-equations",
              workspaceLink: { mode: "algebra", state: { raw: rawEq } }
            });
          }
          const r1 = randNZ(-7, 7), r2 = randNZ(-7, 7);
          const B = -(r1 + r2), C = r1 * r2;
          const sol = formatFracSetTex([r1, r2]);
          return base({
            variant,
            prompt: `Find all real solutions to $${formatPolyTex([1, B, C])} = 0$.`,
            promptClean: `Solve $${formatPolyTex([1, B, C])} = 0$.`,
            inputType: "set",
            fields: [{ key: "ans", label: "Solution set", placeholder: "Comma-separated values", fmt: "set", expected: sol.expected }],
            answerTex: sol.tex,
            hint: `Factor into $(x - r_1)(x - r_2) = 0$.`,
            solution: `$(${formatLinFactorTex(r1)})(${formatLinFactorTex(r2)}) = 0 \\implies x \\in ${sol.tex}$.`,
            docKey: "alg-equations",
            workspaceLink: { mode: "algebra", state: { kind: "quad", a: 1, b: B, c: C } }
          });
        }

        if (diff === "normal") {
          const variant = pick(["quad_nonmonic", "quad_rearrange", "quad_frac_coeff", "quad_irrational_sq"]);
          if (variant === "quad_irrational_sq") {
            // (x - h)^2 = d (non-square d -> exact h ± sqrt(d))
            const h = randNZ(-5, 5), d = pick([2, 3, 5, 6, 7, 10, 11]);
            const B = -2 * h, C = h * h - d;
            const roots = [h - Math.sqrt(d), h + Math.sqrt(d)];
            const eqTex = `${formatPolyTex([1, B, C])} = 0`;
            return base({
              variant,
              prompt: `Solve by completing the square or the quadratic formula (exact radical form): $$${eqTex}$$`,
              promptClean: `Find all real solutions to $${eqTex}$.`,
              inputType: "set",
              fields: [{ key: "ans", label: "Exact solutions (use sqrt, or +-)", placeholder: "Comma-separated or a +- sqrt(b)", fmt: "set", expected: roots }],
              answerTex: `\\left\\{${h} - \\sqrt{${d}},\\; ${h} + \\sqrt{${d}}\\right\\}`,
              hint: `Complete the square to $(${formatLinFactorTex(h)})^2 = ${d}$ and take $\\pm\\sqrt{${d}}$.`,
              solution: `Completing the square gives $(${formatLinFactorTex(h)})^2 = ${d} \\implies x = ${h} \\pm \\sqrt{${d}}$.`,
              docKey: "alg-equations",
              workspaceLink: { mode: "algebra", state: { kind: "quad", a: 1, b: B, c: C } }
            });
          }
          if (variant === "quad_rearrange") {
            // Suggested Ex 3f: a*x*(x - p) = b*x + c -> clean factored quadratic
            const a = pick([2, 3]), p = randNZ(-4, 4);
            const q1 = randNZ(-5, 5), r2 = randNZ(-5, 5);
            // Target: (a x - q1)(x - r2) = a x^2 - (a r2 + q1)x + q1 r2 = 0
            // Expand a x(x - p) = a x^2 - a p x. So a x^2 - a p x = (a r2 + q1 - a p)x - q1 r2
            const rhsB = a * r2 + q1 - a * p, rhsC = -q1 * r2;
            const r1F = new Frac(q1, a);
            const sol = formatFracSetTex([r1F, r2]);
            const eqTex = `${a}x(${formatLinFactorTex(p)}) = ${formatPolyTex([rhsB, rhsC])}`;
            const rawEq = `${a}x*(${formatLinFactorStr(p)}) = ${formatPolyStr([rhsB, rhsC])}`;
            return base({
              variant,
              prompt: `Expand, collect all terms to one side, and solve: $$${eqTex}$$`,
              promptClean: `Solve $${eqTex}$.`,
              inputType: "set",
              fields: [{ key: "ans", label: "Solution set", placeholder: "Comma-separated values", fmt: "set", expected: sol.expected }],
              answerTex: sol.tex,
              hint: `Expand the left side, move everything to one side so RHS $= 0$, then factor.`,
              solution: `Standard form is $${formatPolyTex([a, -(a * r2 + q1), q1 * r2])} = (${formatPolyTex([a, -q1])})(${formatLinFactorTex(r2)}) = 0 \\implies x \\in ${sol.tex}$.`,
              docKey: "alg-equations",
              workspaceLink: { mode: "algebra", state: { raw: rawEq } }
            });
          }
          if (variant === "quad_frac_coeff") {
            // Suggested Ex 3l: clear fractions to get clean quadratic
            const a = pick([2, 3]), q1 = randNZ(-5, 5), r2 = randNZ(-5, 5);
            const B = -(a * r2 + q1), C = q1 * r2;
            const den = pick([4, 6, 10]);
            const cA = new Frac(a, den), cB = new Frac(B, den), cC = new Frac(C, den);
            const sol = formatFracSetTex([new Frac(q1, a), r2]);
            const eqTex = `${formatPolyTex([cA, cB, cC])} = 0`;
            return base({
              variant,
              prompt: `Clear fractions and solve the quadratic equation: $$${eqTex}$$`,
              promptClean: `Solve $${eqTex}$.`,
              inputType: "set",
              fields: [{ key: "ans", label: "Solution set", placeholder: "Comma-separated values", fmt: "set", expected: sol.expected }],
              answerTex: sol.tex,
              hint: `Multiply the entire equation by $${den}$ to obtain integer coefficients, then factor.`,
              solution: `Multiplying by $${den}$ gives $${formatPolyTex([a, B, C])} = 0 \\implies (${formatPolyTex([a, -q1])})(${formatLinFactorTex(r2)}) = 0 \\implies x \\in ${sol.tex}$.`,
              docKey: "alg-equations",
              workspaceLink: { mode: "algebra", state: { kind: "quad", a, b: B, c: C } }
            });
          }
          // Non-monic factorable with fractional roots (a*x - q1)(b*x - q2) = 0
          const a = pick([2, 3]), b = pick([1, 2]);
          const q1 = randNZ(-5, 5), q2 = randNZ(-5, 5);
          const A = a * b, B = -(a * q2 + b * q1), C = q1 * q2;
          const sol = formatFracSetTex([new Frac(q1, a), new Frac(q2, b)]);
          return base({
            variant,
            prompt: `Find all real solutions to $${formatPolyTex([A, B, C])} = 0$.`,
            promptClean: `Solve $${formatPolyTex([A, B, C])} = 0$.`,
            inputType: "set",
            fields: [{ key: "ans", label: "Solution set", placeholder: "Comma-separated values", fmt: "set", expected: sol.expected }],
            answerTex: sol.tex,
            hint: `Factor via the $ac$-method or apply the quadratic formula.`,
            solution: `$(${formatPolyTex([a, -q1])})(${formatPolyTex([b, -q2])}) = 0 \\implies x \\in ${sol.tex}$.`,
            docKey: "alg-equations",
            workspaceLink: { mode: "algebra", state: { kind: "quad", a: A, b: B, c: C } }
          });
        }

        if (diff === "hard") {
          const variant = pick(["cubic_group", "gcf_cubes", "quad_formula_irrat", "quad_shift_sub"]);
          if (variant === "cubic_group") {
            // Slide 2 Ex 1: a2*x^3 + a2*r*x^2 - b2*x - b2*r = 0 => (x + r)(a2 x^2 - b2) = 0
            const r = randNZ(-4, 4);
            const a2 = pick([1, 4, 9]), b2 = pick([1, 4, 9]);
            const sqA = Math.sqrt(a2), sqB = Math.sqrt(b2);
            const sol = formatFracSetTex([-r, new Frac(-sqB, sqA), new Frac(sqB, sqA)]);
            const polyT = formatPolyTex([a2, a2 * r, -b2, -b2 * r]);
            return base({
              variant,
              prompt: `Solve by four-term factoring by grouping: $$${polyT} = 0$$`,
              promptClean: `Find all real solutions to $${polyT} = 0$.`,
              inputType: "set",
              fields: [{ key: "ans", label: "All real solutions", placeholder: "Comma-separated values", fmt: "set", expected: sol.expected }],
              answerTex: sol.tex,
              hint: `Group the first two and last two terms, factor out $(${formatLinFactorTex(-r)})$, then factor the difference of squares.`,
              solution: `$(${formatLinFactorTex(-r)})(${a2 === 1 ? "" : a2}x^2 - ${b2}) = 0 \\implies x \\in ${sol.tex}$.`,
              docKey: "alg-equations",
              workspaceLink: { mode: "polynomials", state: { coeffs: `${a2}, ${a2 * r}, ${-b2}, ${-b2 * r}` } }
            });
          }
          if (variant === "gcf_cubes") {
            // Slide 2 Ex 2: y^5 = k^3 y^2 (or x^4 + k^3 x = 0) -> real roots {0, ±k}
            const k = pick([2, 3, 4]);
            const isAdd = Math.random() < 0.45;
            const pLow = pick([1, 2]);
            const pHigh = pLow + 3;
            const rhsSign = isAdd ? -k * k * k : k * k * k;
            const eqTex = `x^{${pHigh}} = ${rhsSign}x${pLow === 1 ? "" : `^{${pLow}}`}`;
            const realRoot = isAdd ? -k : k;
            const sol = formatFracSetTex([0, realRoot]);
            return base({
              variant,
              prompt: `Find all **real** solutions (watch for root loss!): $$${eqTex}$$`,
              promptClean: `Find all real solutions to $${eqTex}$.`,
              inputType: "set",
              fields: [{ key: "ans", label: "Real solutions", placeholder: "Comma-separated values", fmt: "set", expected: sol.expected }],
              answerTex: sol.tex,
              hint: `Move everything to one side, factor out $x${pLow === 1 ? "" : `^{${pLow}}`}$, then factor the ${isAdd ? "sum" : "difference"} of cubes (its quadratic factor has $\\Delta < 0$).`,
              solution: `$x${pLow === 1 ? "" : `^{${pLow}}`}(x^3 ${isAdd ? "+" : "-"} ${k * k * k}) = x${pLow === 1 ? "" : `^{${pLow}}`}(${formatLinFactorTex(realRoot)})(x^2 ${isAdd ? "-" : "+"} ${k}x + ${k * k}) = 0$. The quadratic factor has no real roots, so $x \\in ${sol.tex}$.`,
              docKey: "alg-equations",
              workspaceLink: { mode: "polynomials", state: { coeffs: `1, 0, 0, ${-rhsSign}${pLow === 1 ? ", 0" : ", 0, 0"}` } }
            });
          }
          if (variant === "quad_formula_irrat") {
            // a*x^2 + b*x + c = 0 with non-square positive discriminant
            const a = pick([2, 3]);
            const b = randNZ(-7, 7), c = randNZ(-5, 5);
            const disc = b * b - 4 * a * c;
            if (disc <= 1 || Number.isInteger(Math.sqrt(disc))) return generateQuestion("c1_quad", diff);
            const r1 = (-b - Math.sqrt(disc)) / (2 * a);
            const r2 = (-b + Math.sqrt(disc)) / (2 * a);
            const qTex = formatQuadIrrationalTex(-b, disc, 2 * a);
            const eqTex = `${formatPolyTex([a, b, c])} = 0`;
            return base({
              variant,
              prompt: `Find all exact real solutions using the quadratic formula: $$${eqTex}$$`,
              promptClean: `Find all exact real solutions to $${eqTex}$.`,
              inputType: "set",
              fields: [{ key: "ans", label: "Exact real solutions (use sqrt, +-)", placeholder: "Exact radicals, e.g. (a +- sqrt(b))/c", fmt: "set", expected: [r1, r2] }],
              answerTex: `\\left\\{${qTex.minus},\\; ${qTex.plus}\\right\\}`,
              hint: `Compute $\\Delta = b^2 - 4ac = ${disc}$ and simplify $\\frac{-b \\pm \\sqrt{\\Delta}}{2a}$.`,
              solution: `$\\Delta = (${b})^2 - 4(${a})(${c}) = ${disc} > 0$, giving $x = ${qTex.pm}$.`,
              docKey: "alg-equations",
              workspaceLink: { mode: "algebra", state: { kind: "quad", a, b, c } }
            });
          }
          // quad_shift_sub: (x + h)^2 + b(x + h) + c = 0 (u-substitution)
          const h = randNZ(-4, 4);
          const u1 = randNZ(-5, 5);
          let u2 = randNZ(-5, 5);
          while (u2 === u1) u2 = randNZ(-5, 5);
          const B = -(u1 + u2), C = u1 * u2;
          const sol = formatFracSetTex([u1 - h, u2 - h]);
          const inner = formatPolyTex([1, h]);
          const bPart = B === 0 ? "" : B === 1 ? `+ (${inner})` : B === -1 ? `- (${inner})` : (B < 0 ? `- ${Math.abs(B)}(${inner})` : `+ ${B}(${inner})`);
          const cPart = C < 0 ? `- ${Math.abs(C)}` : `+ ${C}`;
          const eqTex = `(${inner})^2 ${bPart} ${cPart} = 0`;
          return base({
            variant,
            prompt: `Solve the equation in quadratic form via $u$-substitution: $$${eqTex}$$`,
            promptClean: `Solve $${eqTex}$.`,
            inputType: "set",
            fields: [{ key: "ans", label: "Solution set", placeholder: "Comma-separated values", fmt: "set", expected: sol.expected }],
            answerTex: sol.tex,
            hint: `Let $u = ${inner}$, solve $u^2 ${B < 0 ? "-" : "+"} ${Math.abs(B)}u ${cPart} = 0$, then back-substitute.`,
            solution: `With $u = ${inner}$, $(${formatLinFactorTex(u1, "u")})(${formatLinFactorTex(u2, "u")}) = 0 \\implies u \\in \\{${u1}, ${u2}\\} \\implies x \\in ${sol.tex}$.`,
            docKey: "alg-equations",
            workspaceLink: { mode: "algebra", state: { raw: `(${formatPolyStr([1, h])})^2 + ${B}*(${formatPolyStr([1, h])}) + ${C} = 0` } }
          });
        }

        // EXTREME: biquadratic (2 or 4 roots), nested quadratic-in-form (Slide 8 Ex 10a), fractional-exp u-sub (Slide 8 Ex 10b), negative-exp / sqrt u-sub
        const variant = pick(["biquad", "nested_qform", "frac_exp_qform", "sqrt_or_negexp_qform"]);
        if (variant === "nested_qform") {
          // Slide 8 Ex 10a: (a x^2 + d)^2 + B(a x^2 + d) + C = 0
          const a = pick([1, 2]), d = pick([-3, -2, -1, 1, 2]);
          const s1 = pick([1, 4, 9]);
          const s2 = pick([-2, -1, 0, 1, 4]);
          if (s2 === s1) return generateQuestion("c1_quad", diff);
          const u1 = a * s1 + d, u2 = a * s2 + d;
          const B = -(u1 + u2), C = u1 * u2;
          const innerT = formatPolyTex([a, 0, d]);
          const bPart = B === 0 ? "" : (B < 0 ? `- ${Math.abs(B)}(${innerT})` : `+ ${B}(${innerT})`);
          const cPart = C === 0 ? "" : (C < 0 ? `- ${Math.abs(C)}` : `+ ${C}`);
          const eqTex = `(${innerT})^2 ${bPart} ${cPart} = 0`;
          const roots = [-Math.sqrt(s1), Math.sqrt(s1)];
          if (s2 === 0) roots.push(0);
          else if (s2 > 0) roots.push(-Math.sqrt(s2), Math.sqrt(s2));
          const sol = formatFracSetTex(roots);
          return base({
            variant,
            prompt: `Find all **real** solutions to the quadratic-in-form equation: $$${eqTex}$$`,
            promptClean: `Find all real solutions to $${eqTex}$.`,
            inputType: "set",
            fields: [{ key: "ans", label: "All real solutions", placeholder: "Comma-separated values", fmt: "set", expected: sol.expected }],
            answerTex: sol.tex,
            hint: `Substitute $u = ${innerT}$, factor the quadratic in $u$, then solve $${innerT} = u_i$ for real $x$.`,
            solution: `Factoring in $u = ${innerT}$ gives $(${formatLinFactorTex(u1, "u")})(${formatLinFactorTex(u2, "u")}) = 0 \\implies x^2 = ${s1}$ or $x^2 = ${s2}$. Keeping real solutions yields $${sol.tex}$.`,
            docKey: "alg-equations",
            workspaceLink: { mode: "algebra", state: { raw: `(${formatPolyStr([a, 0, d])})^2 + ${B}*(${formatPolyStr([a, 0, d])}) + ${C} = 0` } }
          });
        }
        if (variant === "frac_exp_qform") {
          // Slide 8 Ex 10b: a w^(2/3) = b w^(1/3) + c -> u = w^(1/3), w = u^3
          const a = pick([1, 2]);
          const q1 = randNZ(-3, 3);
          let r2 = randNZ(-3, 4);
          const u1 = new Frac(q1, a), u2 = Frac.of(r2);
          if (u1.eq(u2)) return generateQuestion("c1_quad", diff);
          // (a u - q1)(u - r2) = a u^2 - (a r2 + q1)u + q1 r2 = 0 => a u^2 = (a r2 + q1)u - q1 r2
          const rhsB = a * r2 + q1, rhsC = -q1 * r2;
          const w1 = u1.pow(3), w2 = u2.pow(3);
          const sol = formatFracSetTex([w1, w2]);
          const rhsBStr = rhsB === 0 ? "" : rhsB === 1 ? "w^{1/3}" : rhsB === -1 ? "-w^{1/3}" : `${rhsB}w^{1/3}`;
          const rhsCStr = rhsC === 0 ? "" : rhsB === 0 ? `${rhsC}` : (rhsC < 0 ? ` - ${Math.abs(rhsC)}` : ` + ${rhsC}`);
          const eqTex = `${a === 1 ? "" : a}w^{2/3} = ${rhsBStr}${rhsCStr}`;
          return base({
            variant,
            prompt: `Solve the equation in quadratic form (exact values): $$${eqTex}$$`,
            promptClean: `Solve $${eqTex}$.`,
            inputType: "set",
            fields: [{ key: "ans", label: "Exact real solutions", placeholder: "Comma-separated exact values", fmt: "set", expected: sol.expected }],
            answerTex: sol.tex,
            hint: `Let $u = w^{1/3}$ so $u^2 = w^{2/3}$. Solve the quadratic for $u$, then cube both values ($w = u^3$).`,
            solution: `Setting $u = w^{1/3}$ gives $${formatPolyTex([a, -rhsB, -rhsC], "u")} = 0 \\implies u \\in \\left\\{${u1.tex()},\\; ${u2.tex()}\\right\\}$. Cubing gives $w \\in ${sol.tex}$.`,
            docKey: "alg-equations",
            workspaceLink: { mode: "algebra", state: { kind: "quad", a, b: -rhsB, c: -rhsC } }
          });
        }
        if (variant === "sqrt_or_negexp_qform") {
          if (Math.random() < 0.5) {
            // a x + b sqrt(x) + c = 0 (u = sqrt(x) >= 0 -> filter negative u!)
            const a = pick([1, 2]);
            const p1 = pick([1, 2, 3, 4]);
            const u1 = new Frac(p1, a);
            const u2 = Frac.of(pick([-3, -2, -1, 2, 3]));
            if (u1.eq(u2)) return generateQuestion("c1_quad", diff);
            const B = -(a * Number(u2.n) + p1), C = p1 * Number(u2.n);
            const bStr = B === 0 ? "" : B === 1 ? "+ \\sqrt{x}" : B === -1 ? "- \\sqrt{x}" : (B < 0 ? `- ${Math.abs(B)}\\sqrt{x}` : `+ ${B}\\sqrt{x}`);
            const cStr = C < 0 ? `- ${Math.abs(C)}` : `+ ${C}`;
            const eqTex = `${a === 1 ? "" : a}x ${bStr} ${cStr} = 0`;
            const validU = [u1, u2].filter((u) => !u.isNeg());
            const sol = formatFracSetTex(validU.map((u) => u.mul(u)));
            return base({
              variant,
              prompt: `Solve the equation in quadratic form (check $\\sqrt{x} \\ge 0$!): $$${eqTex}$$`,
              promptClean: `Solve $${eqTex}$.`,
              inputType: "set",
              fields: [{ key: "ans", label: "Valid real solution(s)", placeholder: "Comma-separated values", fmt: "set", expected: sol.expected }],
              answerTex: sol.tex,
              hint: `Substitute $u = \\sqrt{x} \\ge 0$ so $x = u^2$. Reject any negative $u$ before squaring.`,
              solution: `$${formatPolyTex([a, B, C], "u")} = 0$ gives $u = ${u1.tex()}$ and $u = ${u2.tex()}$. Keeping $u \\ge 0$ and squaring yields $x \\in ${sol.tex}$.`,
              docKey: "alg-equations",
              workspaceLink: { mode: "algebra", state: { raw: `${a === 1 ? "" : a}x ${B < 0 ? "-" : "+"} ${Math.abs(B)}*sqrt(x) ${cStr} = 0` } }
            });
          }
          // Negative-exponent quadratic-in-form: a x^-2 + b x^-1 + c = 0
          const a = pick([1, 2]);
          const q1 = randNZ(-4, 4), r2 = randNZ(-4, 4);
          const u1 = new Frac(q1, a), u2 = Frac.of(r2);
          if (u1.eq(u2)) return generateQuestion("c1_quad", diff);
          const B = -(a * r2 + q1), C = q1 * r2;
          const bPart = B === 0 ? "" : B === 1 ? "+ x^{-1}" : B === -1 ? "- x^{-1}" : (B < 0 ? `- ${Math.abs(B)}x^{-1}` : `+ ${B}x^{-1}`);
          const cPart = C < 0 ? `- ${Math.abs(C)}` : `+ ${C}`;
          const eqTex = `${a === 1 ? "" : a}x^{-2} ${bPart} ${cPart} = 0`;
          const sol = formatFracSetTex([u1.inv(), u2.inv()]);
          return base({
            variant,
            prompt: `Solve the negative-exponent equation in quadratic form: $$${eqTex}$$`,
            promptClean: `Solve $${eqTex}$.`,
            inputType: "set",
            fields: [{ key: "ans", label: "Exact solutions", placeholder: "Comma-separated values", fmt: "set", expected: sol.expected }],
            answerTex: sol.tex,
            hint: `Let $u = x^{-1} = \\frac{1}{x}$ (so $x \\ne 0$), solve the quadratic for $u$, then invert $x = 1/u$.`,
            solution: `$${formatPolyTex([a, B, C], "u")} = 0 \\implies u \\in \\left\\{${u1.tex()},\\; ${u2.tex()}\\right\\} \\implies x = 1/u \\in ${sol.tex}$.`,
            docKey: "alg-equations",
            workspaceLink: { mode: "algebra", state: { kind: "quad", a, b: B, c: C } }
          });
        }
        // biquad: x^4 + b4 x^2 + c4 = 0 (mix of 4-root and 2-root)
        const u1 = pick([1, 4, 9, 16]);
        const u2 = pick([-5, -3, -2, -1, 1, 4, 9]);
        if (u1 === u2) return generateQuestion("c1_quad", diff);
        const b4 = -(u1 + u2), c4 = u1 * u2;
        const roots = [-Math.sqrt(u1), Math.sqrt(u1)];
        if (u2 > 0) roots.push(-Math.sqrt(u2), Math.sqrt(u2));
        const sol = formatFracSetTex(roots);
        return base({
          variant,
          prompt: `Find all **real** solutions to the quadratic-in-form equation: $$${formatPolyTex([1, 0, b4, 0, c4])} = 0$$`,
          promptClean: `Find all real solutions to $${formatPolyTex([1, 0, b4, 0, c4])} = 0$.`,
          inputType: "set",
          fields: [{ key: "ans", label: "Real solutions", placeholder: "Comma-separated values", fmt: "set", expected: sol.expected }],
          answerTex: sol.tex,
          hint: `Let $u = x^2$. Discard any negative $u$ when solving for real $x$.`,
          solution: `$(x^2 - ${u1})(x^2 ${u2 < 0 ? "+" : "-"} ${Math.abs(u2)}) = 0 \\implies x \\in ${sol.tex}$.`,
          docKey: "alg-equations",
          workspaceLink: { mode: "polynomials", state: { coeffs: `1, 0, ${b4}, 0, ${c4}` } }
        });
      }

      case "c1_abs_eq": {
        if (diff === "easy") {
          const variant = pick(["abs_basic", "abs_scaled", "abs_zero"]);
          const a = pick([1, 2, 3, -2]), b = randNZ(-7, 7);
          if (variant === "abs_zero") {
            const xSol = new Frac(-b, a);
            const sol = formatFracSetTex([xSol]);
            const eqTex = `|${formatPolyTex([a, b])}| = 0`;
            return base({
              variant,
              prompt: `Solve the absolute value equation: $$${eqTex}$$`,
              promptClean: `Solve $${eqTex}$.`,
              inputType: "set",
              fields: [{ key: "ans", label: "Solution(s)", placeholder: "Exact value(s), or 'no solution'", fmt: "set", expected: sol.expected }],
              answerTex: sol.tex,
              hint: `$|u| = 0$ has a single equation $u = 0$.`,
              solution: `$${formatPolyTex([a, b])} = 0 \\implies x = ${xSol.tex()}$.`,
              docKey: "alg-equations",
              workspaceLink: { mode: "algebra", state: { raw: `|${formatPolyStr([a, b])}| = 0` } }
            });
          }
          const c = randInt(2, 9);
          const k = variant === "abs_scaled" ? pick([2, 3, 4]) : 1;
          const r1 = new Frac(c - b, a), r2 = new Frac(-c - b, a);
          const sol = formatFracSetTex([r1, r2]);
          const eqTex = `${k === 1 ? "" : k}|${formatPolyTex([a, b])}| = ${k * c}`;
          return base({
            variant,
            prompt: `Solve the absolute value equation: $$${eqTex}$$`,
            promptClean: `Solve $${eqTex}$.`,
            inputType: "set",
            fields: [{ key: "ans", label: "Solution set", placeholder: "Comma-separated values", fmt: "set", expected: sol.expected }],
            answerTex: sol.tex,
            hint: `${k > 1 ? `Divide by $${k}$ first, then split ` : "Split "}into $${formatPolyTex([a, b])} = ${c}$ or $${formatPolyTex([a, b])} = -${c}$.`,
            solution: `$|${formatPolyTex([a, b])}| = ${c}$ gives $${formatPolyTex([a, b])} = \\pm ${c} \\implies x \\in ${sol.tex}$.`,
            docKey: "alg-equations",
            workspaceLink: { mode: "algebra", state: { raw: `${k === 1 ? "" : `${k}*`}|${formatPolyStr([a, b])}| = ${k * c}` } }
          });
        }

        if (diff === "normal") {
          const variant = pick(["abs_shift_valid", "abs_double_eq", "abs_same_slope", "abs_neg_rhs"]);
          if (variant === "abs_double_eq" || variant === "abs_same_slope") {
            const a = pick([2, 3, 4]), b = randNZ(-7, 7);
            const c = variant === "abs_same_slope" ? a : pick([1, 2, 3, 5].filter((v) => v !== a));
            let d = randNZ(-7, 7);
            if (c === a && d === b) d = -b;
            const roots = [];
            if (a !== c) roots.push(new Frac(d - b, a - c));
            if (a !== -c) roots.push(new Frac(-d - b, a + c));
            const sol = formatFracSetTex(roots);
            const eqTex = `|${formatPolyTex([a, b])}| = |${formatPolyTex([c, d])}|`;
            return base({
              variant,
              prompt: `Solve the double absolute value equation: $$${eqTex}$$`,
              promptClean: `Solve $${eqTex}$.`,
              inputType: "set",
              fields: [{ key: "ans", label: "Solution set", placeholder: "Comma-separated values, or 'no solution'", fmt: "set", expected: sol.expected }],
              answerTex: sol.tex,
              hint: `$|u| = |w|$ splits cleanly into $u = w$ or $u = -w$.`,
              solution: `Solving $${formatPolyTex([a, b])} = ${formatPolyTex([c, d])}$ and $${formatPolyTex([a, b])} = -(${formatPolyTex([c, d])})$ yields $x \\in ${sol.tex}$.`,
              docKey: "alg-equations",
              workspaceLink: { mode: "algebra", state: { raw: `|${formatPolyStr([a, b])}| = |${formatPolyStr([c, d])}|` } }
            });
          }
          const p = pick([2, 3, -2]), a = pick([2, 3, 5, 7]), b = randNZ(-6, 6);
          const q = randNZ(-6, 6);
          const target = variant === "abs_neg_rhs" ? -randInt(1, 5) : randInt(2, 8);
          const r = p * target + q;
          const qPart = q < 0 ? `- ${Math.abs(q)}` : `+ ${q}`;
          const eqTex = `${p}|${formatPolyTex([a, b])}| ${qPart} = ${r}`;
          if (target < 0) {
            return base({
              variant,
              prompt: `Solve the absolute value equation: $$${eqTex}$$`,
              promptClean: `Solve $${eqTex}$.`,
              inputType: "set",
              fields: [{ key: "ans", label: "Solution(s)", placeholder: "Comma-separated values, or 'no solution'", fmt: "set", expected: [] }],
              answerTex: "\\emptyset \\text{ (no solution)}",
              hint: `Isolate $|${formatPolyTex([a, b])}|$ first before splitting into cases!`,
              solution: `Isolating gives $|${formatPolyTex([a, b])}| = ${target} < 0$, which is impossible since an absolute value is never negative. Hence $\\emptyset$.`,
              docKey: "alg-equations",
              workspaceLink: { mode: "algebra", state: { raw: `${p}*|${formatPolyStr([a, b])}| ${qPart} = ${r}` } }
            });
          }
          const sol = formatFracSetTex([new Frac(target - b, a), new Frac(-target - b, a)]);
          return base({
            variant,
            prompt: `Isolate the absolute value and solve: $$${eqTex}$$`,
            promptClean: `Solve $${eqTex}$.`,
            inputType: "set",
            fields: [{ key: "ans", label: "Solution set", placeholder: "Comma-separated values, or 'no solution'", fmt: "set", expected: sol.expected }],
            answerTex: sol.tex,
            hint: `Subtract $${q}$ and divide by $${p}$ first to isolate $|${formatPolyTex([a, b])}|$.`,
            solution: `Isolating gives $|${formatPolyTex([a, b])}| = ${target} \\implies ${formatPolyTex([a, b])} = \\pm ${target} \\implies x \\in ${sol.tex}$.`,
            docKey: "alg-equations",
            workspaceLink: { mode: "algebra", state: { raw: `${p}*|${formatPolyStr([a, b])}| ${qPart} = ${r}` } }
          });
        }

        if (diff === "hard") {
          const variant = pick(["abs_var_rhs_2", "abs_var_rhs_1", "abs_quad_inner"]);
          if (variant === "abs_quad_inner") {
            // |x^2 - k| = m with clean square roots
            const [k, m] = pick([[5, 4], [10, 6], [5, 5], [13, 12], [2, 2], [8, 8], [3, 6]]);
            // x^2 = k + m or x^2 = k - m
            const roots = [];
            for (const val of [k + m, k - m]) {
              if (val === 0) roots.push(0);
              else if (val > 0) {
                const sr = Math.sqrt(val);
                if (!Number.isInteger(sr)) return generateQuestion("c1_abs_eq", diff);
                roots.push(-sr, sr);
              }
            }
            const sol = formatFracSetTex(roots);
            const eqTex = `|x^2 - ${k}| = ${m}`;
            return base({
              variant,
              prompt: `Find all real solutions to the absolute value equation: $$${eqTex}$$`,
              promptClean: `Solve $${eqTex}$.`,
              inputType: "set",
              fields: [{ key: "ans", label: "All real solutions", placeholder: "Comma-separated values", fmt: "set", expected: sol.expected }],
              answerTex: sol.tex,
              hint: `Split into $x^2 - ${k} = ${m}$ or $x^2 - ${k} = -${m}$, then solve both quadratics for real $x$.`,
              solution: `$x^2 = ${k + m}$ or $x^2 = ${k - m}$, yielding real solutions $${sol.tex}$.`,
              docKey: "alg-equations",
              workspaceLink: { mode: "algebra", state: { raw: `|x^2 - ${k}| = ${m}` } }
            });
          }
          // Slide 4 Ex 6a: |ax + b| = cx + d (verify cx + d >= 0!)
          // Note: when a > c > 0, both roots share sign(ad - bc) -> 2 valid (if >0).
          // When c > a > 0, denominators (a-c)<0 and (a+c)>0 have OPPOSITE signs -> ALWAYS 1 valid + 1 extraneous!
          const a = variant === "abs_var_rhs_1" ? pick([1, 2]) : pick([2, 3, 4]);
          const c = variant === "abs_var_rhs_1" ? a + pick([1, 2]) : pick([1, 2].filter((v) => v < a));
          const b = randNZ(-7, 7), d = randNZ(-6, 6);
          const x1 = new Frac(d - b, a - c), x2 = new Frac(-b - d, a + c);
          const valid = [x1, x2].filter((x) => !x.mul(c).add(d).isNeg());
          if (variant === "abs_var_rhs_2" && valid.length !== 2) return generateQuestion("c1_abs_eq", diff);
          if (variant === "abs_var_rhs_1" && valid.length !== 1) return generateQuestion("c1_abs_eq", diff);
          const sol = formatFracSetTex(valid);
          const eqTex = `|${formatPolyTex([a, b])}| = ${formatPolyTex([c, d])}`;
          return base({
            variant,
            prompt: `Solve the absolute value equation (check that the right side is $\\ge 0$!): $$${eqTex}$$`,
            promptClean: `Solve $${eqTex}$.`,
            inputType: "set",
            fields: [{ key: "ans", label: "Valid solution(s)", placeholder: "Comma-separated values, or 'no solution'", fmt: "set", expected: sol.expected }],
            answerTex: sol.tex,
            hint: `Solve both $${formatPolyTex([a, b])} = ${formatPolyTex([c, d])}$ and $${formatPolyTex([a, b])} = -(${formatPolyTex([c, d])})$, then enforce $${formatPolyTex([c, d])} \\ge 0$.`,
            solution: `Candidates are $x = ${x1.tex()}$ and $x = ${x2.tex()}$. Checking $${formatPolyTex([c, d])} \\ge 0$ leaves $${sol.tex}$.`,
            docKey: "alg-equations",
            workspaceLink: { mode: "algebra", state: { raw: `|${formatPolyStr([a, b])}| = ${formatPolyStr([c, d])}` } }
          });
        }

        // EXTREME: |ax+b| = cx+d (including 0/1/2 roots), |x^2 + bx + c| = d, or |x - a| + |x - b| = c
        const variant = pick(["abs_sum_two", "abs_quad_trinomial", "abs_var_rhs_any"]);
        if (variant === "abs_sum_two") {
          // |x - a| + |x - b| = c with a < b and c > b - a -> exact {(a+b-c)/2, (a+b+c)/2}
          const a = randInt(-6, 1), b = a + randInt(2, 6);
          const c = (b - a) + pick([2, 4, 6, 8]);
          const r1 = new Frac(a + b - c, 2), r2 = new Frac(a + b + c, 2);
          const sol = formatFracSetTex([r1, r2]);
          const eqTex = `|${formatLinFactorTex(a)}| + |${formatLinFactorTex(b)}| = ${c}`;
          return base({
            variant,
            prompt: `Solve by splitting into regions around the critical points $x = ${a}$ and $x = ${b}$: $$${eqTex}$$`,
            promptClean: `Solve $${eqTex}$.`,
            inputType: "set",
            fields: [{ key: "ans", label: "Solution set", placeholder: "Comma-separated values", fmt: "set", expected: sol.expected }],
            answerTex: sol.tex,
            hint: `Test the three intervals $x < ${a}$, $${a} \\le x \\le ${b}$, and $x > ${b}$ by removing the absolute value bars with the proper signs.`,
            solution: `On $[${a}, ${b}]$, $|${formatLinFactorTex(a)}|+|${formatLinFactorTex(b)}| = ${b - a} \\ne ${c}$. On $x < ${a}$ we get $x = ${r1.tex()}$, and on $x > ${b}$ we get $x = ${r2.tex()}$. Solution: $${sol.tex}$.`,
            docKey: "alg-equations",
            workspaceLink: { mode: "algebra", state: { raw: `|${formatLinFactorStr(a)}| + |${formatLinFactorStr(b)}| = ${c}` } }
          });
        }
        if (variant === "abs_quad_trinomial") {
          // Exact algebraic construction: |(x - h)^2 - k| = m => (x - h)^2 = d1^2 AND (x - h)^2 = d2^2 (or < 0)
          const h = randNZ(-3, 3);
          const d1 = pick([3, 4, 5]), d2 = pick([0, 1, 2, -1]); // -1 sentinel for negative k - m
          const kVal = d2 < 0 ? d1 * d1 - pick([5, 6, 7]) : (d1 * d1 + d2 * d2) / 2;
          const mVal = d2 < 0 ? d1 * d1 - kVal : (d1 * d1 - d2 * d2) / 2;
          if (!Number.isInteger(kVal) || !Number.isInteger(mVal) || mVal <= 0) return generateQuestion("c1_abs_eq", diff);
          const B = -2 * h, C = h * h - kVal;
          const roots = [h - d1, h + d1];
          if (d2 === 0) roots.push(h);
          else if (d2 > 0) roots.push(h - d2, h + d2);
          const sol = formatFracSetTex(roots);
          const eqTex = `|${formatPolyTex([1, B, C])}| = ${mVal}`;
          return base({
            variant,
            prompt: `Find all real solutions to the quadratic absolute value equation: $$${eqTex}$$`,
            promptClean: `Solve $${eqTex}$.`,
            inputType: "set",
            fields: [{ key: "ans", label: "All real solutions", placeholder: "Comma-separated values", fmt: "set", expected: sol.expected }],
            answerTex: sol.tex,
            hint: `Split into $${formatPolyTex([1, B, C])} = ${mVal}$ and $${formatPolyTex([1, B, C])} = -${mVal}$, then solve both quadratics.`,
            solution: `$${formatPolyTex([1, B, C - mVal])} = 0$ gives $x \\in \\{${h - d1}, ${h + d1}\\}$, and $${formatPolyTex([1, B, C + mVal])} = 0$ ${d2 < 0 ? "has $\\Delta < 0$ (no real roots)" : `gives $x \\in \\{${d2 === 0 ? h : `${h - d2}, ${h + d2}`}\\}$`}. Combined: $${sol.tex}$.`,
            docKey: "alg-equations",
            workspaceLink: { mode: "algebra", state: { raw: `|${formatPolyStr([1, B, C])}| = ${mVal}` } }
          });
        }
        // abs_var_rhs_any: |ax+b| = cx+d (balanced mix of 1-valid, 2-valid, and 0-valid!)
        const a = pick([1, 2, 3, 4]), c = pick([1, 2, 3, 4]);
        if (a === c) return generateQuestion("c1_abs_eq", diff);
        const b = randNZ(-8, 8), d = randNZ(-7, 7);
        const x1 = new Frac(d - b, a - c), x2 = new Frac(-b - d, a + c);
        const valid = [x1, x2].filter((x) => !x.mul(c).add(d).isNeg());
        const sol = formatFracSetTex(valid);
        const eqTex = `|${formatPolyTex([a, b])}| = ${formatPolyTex([c, d])}`;
        return base({
          variant,
          prompt: `Solve the absolute value equation and filter any extraneous roots: $$${eqTex}$$`,
          promptClean: `Solve $${eqTex}$.`,
          inputType: "set",
          fields: [{ key: "ans", label: "Valid solution(s)", placeholder: "Comma-separated values, or 'no solution'", fmt: "set", expected: sol.expected }],
          answerTex: sol.tex,
          hint: `Split into $\\pm$ cases, then verify each candidate satisfies $${formatPolyTex([c, d])} \\ge 0$.`,
          solution: `Candidates are $x = ${x1.tex()}$ and $x = ${x2.tex()}$. Checking $${formatPolyTex([c, d])} \\ge 0$ leaves $${sol.tex}$.`,
          docKey: "alg-equations",
          workspaceLink: { mode: "algebra", state: { raw: `|${formatPolyStr([a, b])}| = ${formatPolyStr([c, d])}` } }
        });
      }

      case "c1_radical": {
        if (diff === "easy") {
          const variant = pick(["rad_const", "cuberoot_lin", "ratexp_odd"]);
          if (variant === "cuberoot_lin") {
            const a = pick([1, 2, 3]), c = randNZ(-4, 4);
            const xSol = randInt(-5, 5);
            const b = c * c * c - a * xSol;
            const eqTex = `\\sqrt[3]{${formatPolyTex([a, b])}} = ${c}`;
            const sol = formatFracSetTex([xSol]);
            return base({
              variant,
              prompt: `Solve the cube-root equation: $$${eqTex}$$`,
              promptClean: `Solve $${eqTex}$.`,
              inputType: "set",
              fields: [{ key: "ans", label: "Solution(s)", placeholder: "Exact integer or fraction", fmt: "set", expected: sol.expected }],
              answerTex: sol.tex,
              hint: `Cube both sides (odd roots allow negative right-hand sides without extraneous roots).`,
              solution: `Cubing gives $${formatPolyTex([a, b])} = ${c * c * c} \\implies x = ${xSol}$.`,
              docKey: "alg-equations",
              workspaceLink: { mode: "algebra", state: { raw: `cbrt(${formatPolyStr([a, b])}) = ${c}` } }
            });
          }
          if (variant === "ratexp_odd") {
            // (x + a)^(3/2) = k^3 => x + a = k^2 (odd numerator -> single positive branch!)
            const a = randNZ(-6, 6), k = pick([2, 3, 4]);
            const xSol = k * k - a;
            const eqTex = `(${formatPolyTex([1, a])})^{3/2} = ${k * k * k}`;
            const sol = formatFracSetTex([xSol]);
            return base({
              variant,
              prompt: `Solve the rational-exponent equation: $$${eqTex}$$`,
              promptClean: `Solve $${eqTex}$.`,
              inputType: "set",
              fields: [{ key: "ans", label: "Solution(s)", placeholder: "Exact value(s)", fmt: "set", expected: sol.expected }],
              answerTex: sol.tex,
              hint: `Raise both sides to the $2/3$ power (numerator $3$ is odd, so no $\\pm$ is introduced).`,
              solution: `$${formatPolyTex([1, a])} = (${k * k * k})^{2/3} = ${k * k} \\implies x = ${xSol}$.`,
              docKey: "alg-equations",
              workspaceLink: { mode: "algebra", state: { raw: `(${formatPolyStr([1, a])})^(3/2) = ${k * k * k}` } }
            });
          }
          // rad_const: sqrt(ax + b) + c = d (mostly valid, ~20% negative-RHS trap)
          const a = pick([1, 2, 3]), k = Math.random() < 0.2 ? -randInt(1, 4) : randInt(2, 6);
          const c = randNZ(-5, 5), d = k + c;
          const xSol = randInt(-4, 6);
          const b = (k < 0 ? 9 : k * k) - a * xSol;
          const cPart = c < 0 ? `- ${Math.abs(c)}` : `+ ${c}`;
          const eqTex = `\\sqrt{${formatPolyTex([a, b])}} ${cPart} = ${d}`;
          if (k < 0) {
            return base({
              variant,
              prompt: `Solve the radical equation: $$${eqTex}$$`,
              promptClean: `Solve $${eqTex}$.`,
              inputType: "set",
              fields: [{ key: "ans", label: "Valid solution(s)", placeholder: "Exact value(s), or 'no solution'", fmt: "set", expected: [] }],
              answerTex: "\\emptyset \\text{ (no solution)}",
              hint: `Isolate the square root first and check its sign!`,
              solution: `Isolating gives $\\sqrt{${formatPolyTex([a, b])}} = ${k} < 0$, which has no real solution ($\\emptyset$).`,
              docKey: "alg-equations",
              workspaceLink: { mode: "algebra", state: { raw: `sqrt(${formatPolyStr([a, b])}) ${cPart} = ${d}` } }
            });
          }
          const sol = formatFracSetTex([xSol]);
          return base({
            variant,
            prompt: `Solve the radical equation: $$${eqTex}$$`,
            promptClean: `Solve $${eqTex}$.`,
            inputType: "set",
            fields: [{ key: "ans", label: "Valid solution(s)", placeholder: "Exact value(s), or 'no solution'", fmt: "set", expected: sol.expected }],
            answerTex: sol.tex,
            hint: `Isolate the radical to get $\\sqrt{${formatPolyTex([a, b])}} = ${k}$, then square both sides.`,
            solution: `$\\sqrt{${formatPolyTex([a, b])}} = ${k} \\implies ${formatPolyTex([a, b])} = ${k * k} \\implies x = ${xSol}$.`,
            docKey: "alg-equations",
            workspaceLink: { mode: "algebra", state: { raw: `sqrt(${formatPolyStr([a, b])}) ${cPart} = ${d}` } }
          });
        }

        if (diff === "normal") {
          const variant = pick(["rad_lin_1valid", "rad_lin_2valid", "ratexp_even", "rad_shift_slide7"]);
          if (variant === "ratexp_even") {
            // Slide 7 Ex 9: c(x + a)^(2/3) = d -> even numerator => ±!
            const c = pick([1, 2, 3]), k = pick([2, 3, 4]), a = randNZ(-6, 6);
            const rhs = c * k * k;
            const r1 = k * k * k - a, r2 = -k * k * k - a;
            const sol = formatFracSetTex([r1, r2]);
            const eqTex = `${c === 1 ? "" : c}(${formatPolyTex([1, a])})^{2/3} = ${rhs}`;
            return base({
              variant,
              prompt: `Solve the rational-exponent equation (watch the even numerator!): $$${eqTex}$$`,
              promptClean: `Solve $${eqTex}$.`,
              inputType: "set",
              fields: [{ key: "ans", label: "All real solutions", placeholder: "Comma-separated values", fmt: "set", expected: sol.expected }],
              answerTex: sol.tex,
              hint: `${c > 1 ? `Divide by $${c}$ first, then ` : ""}raise both sides to the $3/2$ power with $\\pm$ because the numerator $2$ is even.`,
              solution: `$(${formatPolyTex([1, a])})^{2/3} = ${k * k} \\implies ${formatPolyTex([1, a])} = \\pm (${k * k})^{3/2} = \\pm ${k * k * k} \\implies x \\in ${sol.tex}$.`,
              docKey: "alg-equations",
              workspaceLink: { mode: "algebra", state: { raw: `${c === 1 ? "" : `${c}*`}(${formatPolyStr([1, a])})^(2/3) = ${rhs}` } }
            });
          }
          // sqrt(a x + b) = x + d (either 1 valid + 1 extraneous, or BOTH valid!)
          const d = randNZ(-4, 4);
          let r1, r2;
          if (variant === "rad_lin_2valid") {
            r1 = -d + randInt(0, 3);
            r2 = r1 + randInt(1, 4);
          } else {
            r1 = -d + randInt(1, 6);
            r2 = -d - randInt(1, 4);
          }
          const a = 2 * d + (r1 + r2);
          const b = d * d - r1 * r2;
          if (a === 0 || a < 0) return generateQuestion("c1_radical", diff);
          const valid = [r1, r2].filter((r) => r + d >= 0 && a * r + b >= 0);
          const sol = formatFracSetTex(valid);
          const eqTex = variant === "rad_shift_slide7"
            ? `\\sqrt{${formatPolyTex([a, b])}} ${d > 0 ? `- ${d}` : `+ ${Math.abs(d)}`} = x`
            : `\\sqrt{${formatPolyTex([a, b])}} = ${formatPolyTex([1, d])}`;
          return base({
            variant,
            prompt: `Solve the radical equation (filter any extraneous roots): $$${eqTex}$$`,
            promptClean: `Solve $${eqTex}$.`,
            inputType: "set",
            fields: [{ key: "ans", label: "Valid real solution(s)", placeholder: "Comma-separated values, or 'no solution'", fmt: "set", expected: sol.expected }],
            answerTex: sol.tex,
            hint: `Isolate the radical, square both sides, solve the quadratic, and verify $${formatPolyTex([1, d])} \\ge 0$ in the original equation.`,
            solution: `Squaring gives $${formatPolyTex([1, -(r1 + r2), r1 * r2])} = 0 \\implies x \\in \\{${r1}, ${r2}\\}$. Checking $${formatPolyTex([1, d])} \\ge 0$ leaves $${sol.tex}$.`,
            docKey: "alg-equations",
            workspaceLink: { mode: "algebra", state: { kind: "radical", a, b, c: 1, d } }
          });
        }

        // HARD & EXTREME: Double radicals (square twice!), linear-inside rational exponents, and quadratic-in-sqrt(ax+b)
        const isExt = diff === "extreme";
        const variant = isExt
          ? pick(["double_rad_diff_ext", "double_rad_sum_ext", "rad_recip_qform"])
          : pick(["double_rad_diff", "double_rad_sum", "ratexp_lin_hard"]);

        if (variant === "ratexp_lin_hard") {
          const a = pick([2, 3]), b = randNZ(-5, 5), c = pick([2, 3]), e = randNZ(-5, 5), k = pick([2, 3]);
          const rhs = c * k * k + e;
          const r1 = new Frac(k * k * k - b, a), r2 = new Frac(-k * k * k - b, a);
          const sol = formatFracSetTex([r1, r2]);
          const ePart = e < 0 ? `- ${Math.abs(e)}` : `+ ${e}`;
          const eqTex = `${c}(${formatPolyTex([a, b])})^{2/3} ${ePart} = ${rhs}`;
          return base({
            variant,
            prompt: `Solve the rational-exponent equation: $$${eqTex}$$`,
            promptClean: `Solve $${eqTex}$.`,
            inputType: "set",
            fields: [{ key: "ans", label: "All real solutions", placeholder: "Comma-separated values", fmt: "set", expected: sol.expected }],
            answerTex: sol.tex,
            hint: `Isolate $(${formatPolyTex([a, b])})^{2/3} = ${k * k}$ first, then raise to the $3/2$ power with $\\pm$.`,
            solution: `$(${formatPolyTex([a, b])})^{2/3} = ${k * k} \\implies ${formatPolyTex([a, b])} = \\pm ${k * k * k} \\implies x \\in ${sol.tex}$.`,
            docKey: "alg-equations",
            workspaceLink: { mode: "algebra", state: { raw: `${c}*(${formatPolyStr([a, b])})^(2/3) ${ePart} = ${rhs}` } }
          });
        }

        if (variant === "rad_recip_qform") {
          // sqrt(a*x + b) + k/sqrt(a*x + b) = m -> u = sqrt(ax+b) > 0, u^2 - m*u + k = 0
          const u1 = pick([1, 2, 3]), u2 = pick([2, 3, 4, 5]);
          if (u1 === u2) return generateQuestion("c1_radical", diff);
          const m = u1 + u2, k = u1 * u2;
          const a = pick([1, 2]), b = randNZ(-5, 5);
          const r1 = new Frac(u1 * u1 - b, a), r2 = new Frac(u2 * u2 - b, a);
          const sol = formatFracSetTex([r1, r2]);
          const radT = `\\sqrt{${formatPolyTex([a, b])}}`;
          const eqTex = `${radT} + \\frac{${k}}{${radT}} = ${m}`;
          return base({
            variant,
            prompt: `Solve the radical equation (hint: substitute $u = ${radT}$): $$${eqTex}$$`,
            promptClean: `Solve $${eqTex}$.`,
            inputType: "set",
            fields: [{ key: "ans", label: "Valid real solutions", placeholder: "Comma-separated values", fmt: "set", expected: sol.expected }],
            answerTex: sol.tex,
            hint: `Multiply through by $${radT}$ (or set $u = ${radT} > 0$) to form $u^2 - ${m}u + ${k} = 0$.`,
            solution: `Setting $u = ${radT}$ gives $(u - ${u1})(u - ${u2}) = 0 \\implies ${formatPolyTex([a, b])} \\in \\{${u1 * u1}, ${u2 * u2}\\} \\implies x \\in ${sol.tex}$.`,
            docKey: "alg-equations",
            workspaceLink: { mode: "algebra", state: { raw: `sqrt(${formatPolyStr([a, b])}) + ${k}/sqrt(${formatPolyStr([a, b])}) = ${m}` } }
          });
        }

        // Double radical (Slide 7 Ex 8): sqrt(a x + b) ± sqrt(c x + d) = k
        // Constructed backward from exact squares and solved analytically to catch BOTH roots!
        const isSum = variant === "double_rad_sum" || variant === "double_rad_sum_ext";
        const a = isExt ? pick([2, 3, 4]) : pick([1, 2, 3]);
        const c = isExt ? pick([1, 2, 3]) : pick([1, 2]);
        if (isExt && a === c) return generateQuestion("c1_radical", diff);
        const x0 = randInt(-2, 6);
        const u = randInt(2, 5), v = randInt(1, u - 1);
        const k = isSum ? (u + v) : (u - v);
        const b = u * u - a * x0, d = v * v - c * x0;
        if (a === c && b === d) return generateQuestion("c1_radical", diff);
        // Squaring twice: ((a-c)x + (b - d - k^2))^2 - 4 k^2 (c x + d) = 0
        const D1 = a - c, D0 = b - d - k * k;
        const P = D1 * D1;
        const Q = 2 * D1 * D0 - 4 * k * k * c;
        const candidates = [Frac.of(x0)];
        if (P !== 0) {
          const x1 = new Frac(-Q, P).sub(x0);
          if (!x1.eq(x0)) candidates.push(x1);
        }
        // Strictly verify EVERY candidate in the original equation!
        const valid = candidates.filter((xf) => {
          const xv = xf.val();
          const rad1 = a * xv + b, rad2 = c * xv + d;
          if (rad1 < -1e-9 || rad2 < -1e-9) return false;
          const lhs = isSum ? Math.sqrt(Math.max(0, rad1)) + Math.sqrt(Math.max(0, rad2)) : Math.sqrt(Math.max(0, rad1)) - Math.sqrt(Math.max(0, rad2));
          return Math.abs(lhs - k) < 1e-6;
        });
        if (!valid.length) return generateQuestion("c1_radical", diff);
        if (isExt && candidates.length === 2 && valid.length === 2 && Math.random() < 0.4) {
          // Allow both 1-valid and 2-valid on extreme, just ensure denominator stays clean
        }
        if (valid.some((f) => f.d > 12n)) return generateQuestion("c1_radical", diff);
        const sol = formatFracSetTex(valid);
        const sign = isSum ? "+" : "-";
        const eqTex = `\\sqrt{${formatPolyTex([a, b])}} ${sign} \\sqrt{${formatPolyTex([c, d])}} = ${k}`;
        const rawEq = `sqrt(${formatPolyStr([a, b])}) ${sign} sqrt(${formatPolyStr([c, d])}) = ${k}`;
        const ext = candidates.filter((cf) => !valid.some((vf) => vf.eq(cf)));
        return base({
          variant,
          prompt: `Solve the double-radical equation (square twice and check every candidate!): $$${eqTex}$$`,
          promptClean: `Solve $${eqTex}$.`,
          inputType: "set",
          fields: [{ key: "ans", label: "Valid real solution(s)", placeholder: "Comma-separated values", fmt: "set", expected: sol.expected }],
          answerTex: sol.tex,
          hint: `Isolate $\\sqrt{${formatPolyTex([a, b])}} = ${k} ${isSum ? "-" : "+"} \\sqrt{${formatPolyTex([c, d])}}$, square once, isolate the remaining radical, square again, and verify in the original equation.`,
          solution: `Squaring twice produces candidate${candidates.length > 1 ? "s" : ""} $${candidates.map((f) => f.tex()).join(", ")}$. Checking in the original equation${ext.length ? ` rejects extraneous $${ext.map((f) => f.tex()).join(", ")}$ and` : ""} confirms $x \\in ${sol.tex}$.`,
          docKey: "alg-equations",
          workspaceLink: { mode: "algebra", state: { raw: rawEq } }
        });
      }

      case "c1_lin_ineq": {
        if (diff === "easy") {
          const variant = pick(["lin_neg_flip", "lin_brackets_ineq", "comp3_pos"]);
          if (variant === "lin_neg_flip") {
            // Slide 10 Ex 1: -a*x + b op c
            const a = -pick([2, 3, 4, 5, 6]), b = randNZ(-9, 9), c = randInt(-12, 18);
            const op = pick(["<", "<=", ">", ">="]);
            const iv = solveLinIneqExact(a, b, op, c);
            const res = formatIntvResult(iv);
            const eqTex = `${formatPolyTex([a, b])} ${opToTex(op)} ${c}`;
            return base({
              variant,
              prompt: `Solve the linear inequality and write the solution in interval notation: $$${eqTex}$$`,
              promptClean: `Solve $${eqTex}$ in interval notation.`,
              inputType: "interval",
              fields: [{ key: "ans", label: "Interval notation", placeholder: "Interval notation, e.g. (-inf, a]", fmt: "interval", expected: res.str }],
              answerTex: res.tex,
              hint: `Remember to reverse the inequality sign when dividing by the negative coefficient $${a}$.`,
              solution: `$${a}x ${opToTex(op)} ${c - b} \\implies x ${opToTex(flipIneqOp(op))} ${new Frac(c - b, a).tex()} \\implies ${res.tex}$.`,
              docKey: "alg-inequalities",
              workspaceLink: { mode: "algebra", state: { raw: `${formatPolyStr([a, b])} ${op} ${c}` } }
            });
          }
          if (variant === "lin_brackets_ineq") {
            const a = pick([2, 3, 4]), b = randNZ(-5, 5), c = pick([5, 6, 7]), d = randNZ(-8, 8);
            const op = pick(["<", "<=", ">", ">="]);
            // a(x + b) op c x + d => (a - c)x op d - a*b
            const iv = solveLinIneqExact(a - c, a * b, op, d);
            const res = formatIntvResult(iv);
            const eqTex = `${a}(${formatPolyTex([1, b])}) ${opToTex(op)} ${formatPolyTex([c, d])}`;
            return base({
              variant,
              prompt: `Solve the linear inequality in interval notation: $$${eqTex}$$`,
              promptClean: `Solve $${eqTex}$ in interval notation.`,
              inputType: "interval",
              fields: [{ key: "ans", label: "Interval notation", placeholder: "Interval notation, e.g. [a, inf)", fmt: "interval", expected: res.str }],
              answerTex: res.tex,
              hint: `Distribute, gather $x$ terms on one side, and flip the inequality if dividing by a negative number.`,
              solution: `$${formatPolyTex([a - c, 0])} ${opToTex(op)} ${d - a * b} \\implies ${res.tex}$.`,
              docKey: "alg-inequalities",
              workspaceLink: { mode: "algebra", state: { raw: `${a}*(${formatPolyStr([1, b])}) ${op} ${formatPolyStr([c, d])}` } }
            });
          }
          // comp3_pos: lo < a*x + b <= hi (a > 0)
          const a = pick([2, 3, 4]), b = randNZ(-6, 6);
          const lo = randInt(-9, 2), hi = lo + randInt(4, 12);
          const op1 = pick(["<", "<="]), op2 = pick(["<", "<="]);
          const iv = intersectIntvLists(solveLinIneqExact(a, b, flipIneqOp(op1), lo), solveLinIneqExact(a, b, op2, hi));
          const res = formatIntvResult(iv);
          const eqTex = `${lo} ${opToTex(op1)} ${formatPolyTex([a, b])} ${opToTex(op2)} ${hi}`;
          return base({
            variant,
            prompt: `Solve the three-part compound inequality in interval notation: $$${eqTex}$$`,
            promptClean: `Solve $${eqTex}$ in interval notation.`,
            inputType: "interval",
            fields: [{ key: "ans", label: "Interval notation", placeholder: "Interval notation, e.g. (a, b]", fmt: "interval", expected: res.str }],
            answerTex: res.tex,
            hint: `Subtract $${b}$ from all three parts, then divide all three parts by $${a}$.`,
            solution: `$${lo - b} ${opToTex(op1)} ${a}x ${opToTex(op2)} ${hi - b} \\implies ${res.tex}$.`,
            docKey: "alg-inequalities",
            workspaceLink: { mode: "algebra", state: { raw: `${lo} ${op1} ${formatPolyStr([a, b])} ${op2} ${hi}` } }
          });
        }

        if (diff === "normal") {
          const variant = pick(["frac_lin_slide10", "comp3_neg_slide11", "comp_and_or"]);
          if (variant === "frac_lin_slide10") {
            // Slide 10 Ex 2: (x + a)/d1 - (b*x + c)/d2 <= -x/d3
            const [d1, d2, d3] = pick([[3, 6, 2], [2, 6, 3], [2, 4, 4], [3, 12, 4]]);
            const lcd = d2;
            const m1 = lcd / d1, m2 = lcd / d2, m3 = lcd / d3;
            const a = randNZ(-5, 5), b = pick([2, 3]), c = randNZ(-5, 5);
            const op = pick(["<", "<=", ">", ">="]);
            // m1(x+a) - m2(bx+c) op -m3*x => (m1 - m2*b + m3)x + (m1*a - m2*c) op 0
            const netA = m1 - m2 * b + m3;
            const netB = m1 * a - m2 * c;
            if (netA === 0) return generateQuestion("c1_lin_ineq", diff);
            const iv = solveLinIneqExact(netA, netB, op, 0);
            const res = formatIntvResult(iv);
            const eqTex = `\\frac{${formatPolyTex([1, a])}}{${d1}} - \\frac{${formatPolyTex([b, c])}}{${d2}} ${opToTex(op)} -\\frac{x}{${d3}}`;
            return base({
              variant,
              prompt: `Clear fractions and solve the inequality in interval notation: $$${eqTex}$$`,
              promptClean: `Solve $${eqTex}$ in interval notation.`,
              inputType: "interval",
              fields: [{ key: "ans", label: "Interval notation", placeholder: "Interval notation, e.g. (-inf, a]", fmt: "interval", expected: res.str }],
              answerTex: res.tex,
              hint: `Multiply every term by the positive LCD $${lcd}$, distribute the minus sign carefully, and flip the inequality if the final $x$-coefficient is negative.`,
              solution: `Multiplying by $${lcd}$ gives $${formatPolyTex([netA, netB])} ${opToTex(op)} 0 \\implies ${res.tex}$.`,
              docKey: "alg-inequalities",
              workspaceLink: { mode: "algebra", state: { raw: `(${formatPolyStr([1, a])})/${d1} - (${formatPolyStr([b, c])})/${d2} ${op} -x/${d3}` } }
            });
          }
          if (variant === "comp3_neg_slide11") {
            // Slide 11 Ex 5: lo < -a*x + b <= hi (flips BOTH signs!)
            const a = -pick([2, 3, 4]), b = randNZ(-5, 9);
            const lo = randInt(-6, 5), hi = lo + randInt(4, 10);
            const op1 = pick(["<", "<="]), op2 = pick(["<", "<="]);
            const iv = intersectIntvLists(solveLinIneqExact(a, b, flipIneqOp(op1), lo), solveLinIneqExact(a, b, op2, hi));
            const res = formatIntvResult(iv);
            const eqTex = `${lo} ${opToTex(op1)} ${formatPolyTex([a, b])} ${opToTex(op2)} ${hi}`;
            return base({
              variant,
              prompt: `Solve the three-part inequality (watch the negative coefficient!): $$${eqTex}$$`,
              promptClean: `Solve $${eqTex}$ in interval notation.`,
              inputType: "interval",
              fields: [{ key: "ans", label: "Interval notation", placeholder: "Interval notation, e.g. [a, b)", fmt: "interval", expected: res.str }],
              answerTex: res.tex,
              hint: `Subtract $${b}$ from all three parts, then divide by $${a}$ and reverse BOTH inequality signs.`,
              solution: `$${lo - b} ${opToTex(op1)} ${a}x ${opToTex(op2)} ${hi - b}$. Dividing by $${a}$ flips both signs, giving $${res.tex}$.`,
              docKey: "alg-inequalities",
              workspaceLink: { mode: "algebra", state: { raw: `${lo} ${op1} ${formatPolyStr([a, b])} ${op2} ${hi}` } }
            });
          }
          // comp_and_or: Slide 11 Ex 3 & 4
          const isAnd = Math.random() < 0.55;
          const d1 = pick([2, 3]), d2 = pick([2, 3, 5]);
          const a1 = pick([1, 2]), b1 = randNZ(-5, 5), c1 = randInt(-3, 5);
          const a2 = pick([1, 2, 3]), b2 = randNZ(-5, 5), c2 = randInt(-3, 5);
          const op1 = isAnd ? pick(["<=", "<"]) : pick(["<=", "<"]);
          const op2 = isAnd ? pick([">=", ">"]) : pick([">=", ">", "<"]);
          const iv1 = solveLinIneqExact(new Frac(a1, d1), new Frac(b1, d1), op1, c1);
          const iv2 = solveLinIneqExact(new Frac(a2, d2), new Frac(b2, d2), op2, c2);
          const combined = isAnd ? intersectIntvLists(iv1, iv2) : unionIntvLists(iv1, iv2);
          // Avoid single-point degenerate intervals
          if (combined.some((iv) => iv.lo !== -Infinity && iv.hi !== Infinity && endCmp(iv.lo, iv.hi) === 0)) {
            return generateQuestion("c1_lin_ineq", diff);
          }
          const res = formatIntvResult(combined);
          const ineq1Tex = `\\frac{${formatPolyTex([a1, b1])}}{${d1}} ${opToTex(op1)} ${c1}`;
          const ineq2Tex = `\\frac{${formatPolyTex([a2, b2])}}{${d2}} ${opToTex(op2)} ${c2}`;
          const word = isAnd ? "\\text{and}" : "\\text{or}";
          return base({
            variant,
            prompt: `Solve the compound inequality and write the result in interval notation: $$${ineq1Tex} \\quad ${word} \\quad ${ineq2Tex}$$`,
            promptClean: `Solve $${ineq1Tex} \\; ${word} \\; ${ineq2Tex}$ in interval notation.`,
            inputType: "interval",
            fields: [{ key: "ans", label: "Interval notation", placeholder: "Interval notation, or 'no solution'", fmt: "interval", expected: res.str }],
            answerTex: res.tex,
            hint: `Solve each inequality separately, then take their ${isAnd ? "**intersection** ($\\cap$)" : "**union** ($\\cup$)"}.`,
            solution: `First gives $${formatIntvResult(iv1).tex}$ and second gives $${formatIntvResult(iv2).tex}$. Their ${isAnd ? "intersection" : "union"} is $${res.tex}$.`,
            docKey: "alg-inequalities",
            workspaceLink: { mode: "algebra", state: { raw: `(${formatPolyStr([a1, b1])})/${d1} ${op1} ${c1}` } }
          });
        }

        // HARD & EXTREME: x on ALL THREE sides (must split into 2 inequalities and intersect!), fractional 3-part with negative middle, or negative-slope compound AND/OR
        const isExt = diff === "extreme";
        const variant = isExt
          ? pick(["three_sided_frac", "three_sided_x_all", "comp_and_or_neg"])
          : pick(["three_sided_x_all", "comp3_frac_neg", "comp_and_or_neg"]);

        if (variant === "comp3_frac_neg") {
          const m = pick([2, 3, 4]), a = -pick([2, 3, 5]), b = randNZ(-7, 7);
          const lo = randInt(-5, 1), hi = lo + randInt(3, 8);
          const op1 = pick(["<", "<="]), op2 = pick(["<", "<="]);
          const iv = intersectIntvLists(solveLinIneqExact(new Frac(a, m), new Frac(b, m), flipIneqOp(op1), lo), solveLinIneqExact(new Frac(a, m), new Frac(b, m), op2, hi));
          const res = formatIntvResult(iv);
          const eqTex = `${lo} ${opToTex(op1)} \\frac{${formatPolyTex([a, b])}}{${m}} ${opToTex(op2)} ${hi}`;
          return base({
            variant,
            prompt: `Solve the fractional compound inequality in interval notation: $$${eqTex}$$`,
            promptClean: `Solve $${eqTex}$ in interval notation.`,
            inputType: "interval",
            fields: [{ key: "ans", label: "Interval notation", placeholder: "Interval notation, e.g. [a, b)", fmt: "interval", expected: res.str }],
            answerTex: res.tex,
            hint: `Multiply all three sides by $${m}$, subtract $${b}$, then divide by $${a}$ (reversing both signs).`,
            solution: `$${lo * m} ${opToTex(op1)} ${formatPolyTex([a, b])} ${opToTex(op2)} ${hi * m} \\implies ${res.tex}$.`,
            docKey: "alg-inequalities",
            workspaceLink: { mode: "algebra", state: { raw: `${lo} ${op1} (${formatPolyStr([a, b])})/${m} ${op2} ${hi}` } }
          });
        }
        if (variant === "comp_and_or_neg") {
          const isAnd = Math.random() < 0.5;
          const a1 = -pick([2, 3, 4]), b1 = randNZ(-7, 7), c1 = randInt(-6, 8);
          const a2 = -pick([2, 3, 5]), b2 = randNZ(-7, 7), c2 = randInt(-6, 8);
          const op1 = pick(["<", "<=", ">", ">="]), op2 = pick(["<", "<=", ">", ">="]);
          const iv1 = solveLinIneqExact(a1, b1, op1, c1);
          const iv2 = solveLinIneqExact(a2, b2, op2, c2);
          const combined = isAnd ? intersectIntvLists(iv1, iv2) : unionIntvLists(iv1, iv2);
          if (combined.some((iv) => iv.lo !== -Infinity && iv.hi !== Infinity && endCmp(iv.lo, iv.hi) === 0)) {
            return generateQuestion("c1_lin_ineq", diff);
          }
          const res = formatIntvResult(combined);
          const word = isAnd ? "\\text{and}" : "\\text{or}";
          const eqTex = `${formatPolyTex([a1, b1])} ${opToTex(op1)} ${c1} \\quad ${word} \\quad ${formatPolyTex([a2, b2])} ${opToTex(op2)} ${c2}`;
          return base({
            variant,
            prompt: `Solve the compound inequality (simplify unions/intersections completely): $$${eqTex}$$`,
            promptClean: `Solve $${eqTex}$ in interval notation.`,
            inputType: "interval",
            fields: [{ key: "ans", label: "Interval notation", placeholder: "Interval notation, or 'no solution'", fmt: "interval", expected: res.str }],
            answerTex: res.tex,
            hint: `Solve both inequalities (flipping when dividing by negatives), then simplify their ${isAnd ? "intersection" : "union"} — it may collapse to one ray, $(-\\infty, \\infty)$, or $\\emptyset$.`,
            solution: `Individual solutions: $${formatIntvResult(iv1).tex}$ and $${formatIntvResult(iv2).tex}$. Their ${isAnd ? "intersection" : "union"} simplifies to $${res.tex}$.`,
            docKey: "alg-inequalities",
            workspaceLink: { mode: "algebra", state: { raw: `${formatPolyStr([a1, b1])} ${op1} ${c1}` } }
          });
        }
        // three_sided_x_all or three_sided_frac: ax + b op1 cx + d op2 ex + f
        const d1 = variant === "three_sided_frac" ? pick([2, 3]) : 1;
        const d2 = variant === "three_sided_frac" ? pick([2, 3, 4]) : 1;
        const a = randNZ(-3, 3), c = randNZ(-4, 4), e = randNZ(-3, 3);
        const aF = new Frac(a, d1), cF = new Frac(c, d2), eF = Frac.of(e);
        if (aF.eq(cF) || cF.eq(eF)) return generateQuestion("c1_lin_ineq", diff);
        const b = randNZ(-6, 6), d = randNZ(-6, 6), f = randNZ(-6, 6);
        const op1 = pick(["<", "<="]), op2 = pick(["<", "<="]);
        const iv1 = solveLinIneqExact(aF.sub(cF), new Frac(b, d1).sub(new Frac(d, d2)), op1, 0);
        const iv2 = solveLinIneqExact(cF.sub(eF), new Frac(d, d2).sub(f), op2, 0);
        const combined = intersectIntvLists(iv1, iv2);
        if (combined.some((iv) => iv.lo !== -Infinity && iv.hi !== Infinity && endCmp(iv.lo, iv.hi) === 0)) {
          return generateQuestion("c1_lin_ineq", diff);
        }
        // Keep mostly non-empty (~80% non-empty)
        if (!combined.length && Math.random() < 0.75) return generateQuestion("c1_lin_ineq", diff);
        const res = formatIntvResult(combined);
        const leftT = d1 === 1 ? formatPolyTex([a, b]) : `\\frac{${formatPolyTex([a, b])}}{${d1}}`;
        const midT = d2 === 1 ? formatPolyTex([c, d]) : `\\frac{${formatPolyTex([c, d])}}{${d2}}`;
        const rightT = formatPolyTex([e, f]);
        const eqTex = `${leftT} ${opToTex(op1)} ${midT} ${opToTex(op2)} ${rightT}`;
        return base({
          variant,
          prompt: `Split into two simultaneous inequalities and solve in interval notation: $$${eqTex}$$`,
          promptClean: `Solve $${eqTex}$ in interval notation.`,
          inputType: "interval",
          fields: [{ key: "ans", label: "Interval notation", placeholder: "Interval notation, or 'no solution'", fmt: "interval", expected: res.str }],
          answerTex: res.tex,
          hint: `Because $x$ appears in the outer expressions, split into ($${leftT} ${opToTex(op1)} ${midT}$) AND ($${midT} ${opToTex(op2)} ${rightT}$), then intersect.`,
          solution: `Left inequality gives $${formatIntvResult(iv1).tex}$ and right gives $${formatIntvResult(iv2).tex}$. Intersecting yields $${res.tex}$.`,
          docKey: "alg-inequalities",
          workspaceLink: { mode: "algebra", state: { raw: `${formatPolyStr([a, b])} ${op1} ${formatPolyStr([c, d])}` } }
        });
      }

      case "c1_abs_ineq": {
        if (diff === "easy") {
          const a = pick([1, 2, 3]), b = randNZ(-6, 6), c = randInt(2, 9);
          const op = pick(["<", "<=", ">", ">="]);
          const iv = solveAbsIneqExact(a, b, op, c);
          const res = formatIntvResult(iv);
          const eqTex = `|${formatPolyTex([a, b])}| ${opToTex(op)} ${c}`;
          return base({
            variant: op.startsWith("<") ? "abs_lt_easy" : "abs_gt_easy",
            prompt: `Solve the absolute value inequality in interval notation: $$${eqTex}$$`,
            promptClean: `Solve $${eqTex}$ in interval notation.`,
            inputType: "interval",
            fields: [{ key: "ans", label: "Interval notation", placeholder: "Interval notation, e.g. (-inf, a] U [b, inf)", fmt: "interval", expected: res.str }],
            answerTex: res.tex,
            hint: op.startsWith("<") ? `Rewrite $|u| ${opToTex(op)} ${c}$ as $-${c} ${opToTex(op)} u ${opToTex(op)} ${c}$.` : `Split $|u| ${opToTex(op)} ${c}$ into $u ${opToTex(flipIneqOp(op))} -${c}$ OR $u ${opToTex(op)} ${c}$.`,
            solution: `Solving yields $${res.tex}$.`,
            docKey: "alg-inequalities",
            workspaceLink: { mode: "algebra", state: { kind: "abs_ineq", a, b, c, op } }
          });
        }

        if (diff === "normal") {
          const variant = pick(["abs_shift_slide13", "abs_neg_inner", "abs_frac_inner"]);
          if (variant === "abs_frac_inner") {
            const d = pick([2, 3, 4]), a = pick([1, 2, 3]), b = randNZ(-6, 6), c = randInt(2, 6);
            const op = pick(["<", "<=", ">", ">="]);
            const iv = solveAbsIneqExact(new Frac(a, d), new Frac(b, d), op, c);
            const res = formatIntvResult(iv);
            const eqTex = `\\left|\\frac{${formatPolyTex([a, b])}}{${d}}\\right| ${opToTex(op)} ${c}`;
            return base({
              variant,
              prompt: `Solve the absolute value inequality in interval notation: $$${eqTex}$$`,
              promptClean: `Solve $${eqTex}$ in interval notation.`,
              inputType: "interval",
              fields: [{ key: "ans", label: "Interval notation", placeholder: "Interval notation, e.g. [a, b]", fmt: "interval", expected: res.str }],
              answerTex: res.tex,
              hint: `Multiply both sides by $${d}$ so $|${formatPolyTex([a, b])}| ${opToTex(op)} ${c * d}$, then split.`,
              solution: `$|${formatPolyTex([a, b])}| ${opToTex(op)} ${c * d} \\implies ${res.tex}$.`,
              docKey: "alg-inequalities",
              workspaceLink: { mode: "algebra", state: { kind: "abs_ineq", a, b, c: c * d, op } }
            });
          }
          if (variant === "abs_shift_slide13") {
            // Slide 13 Ex 6: p|ax + b| + q op r
            const p = pick([2, 3, 4]), a = pick([1, 2, 3]), b = randNZ(-6, 6), q = randNZ(-7, 7);
            const c = randInt(2, 8), r = p * c + q;
            const op = pick(["<", "<=", ">", ">="]);
            const iv = solveAbsIneqExact(a, b, op, c);
            const res = formatIntvResult(iv);
            const qPart = q < 0 ? `- ${Math.abs(q)}` : `+ ${q}`;
            const eqTex = `${p}|${formatPolyTex([a, b])}| ${qPart} ${opToTex(op)} ${r}`;
            return base({
              variant,
              prompt: `Isolate the absolute value and solve in interval notation: $$${eqTex}$$`,
              promptClean: `Solve $${eqTex}$ in interval notation.`,
              inputType: "interval",
              fields: [{ key: "ans", label: "Interval notation", placeholder: "Interval notation, e.g. (-inf, a] U [b, inf)", fmt: "interval", expected: res.str }],
              answerTex: res.tex,
              hint: `Isolate $|${formatPolyTex([a, b])}| ${opToTex(op)} ${c}$ first before splitting.`,
              solution: `Isolating gives $|${formatPolyTex([a, b])}| ${opToTex(op)} ${c} \\implies ${res.tex}$.`,
              docKey: "alg-inequalities",
              workspaceLink: { mode: "algebra", state: { kind: "abs_ineq", a, b, c, op } }
            });
          }
          const a = -pick([2, 3, 4]), b = randNZ(-7, 7), c = randInt(2, 9);
          const op = pick(["<", "<=", ">", ">="]);
          const iv = solveAbsIneqExact(a, b, op, c);
          const res = formatIntvResult(iv);
          const eqTex = `|${formatPolyTex([a, b])}| ${opToTex(op)} ${c}`;
          return base({
            variant,
            prompt: `Solve the absolute value inequality (watch the negative $x$-coefficient!): $$${eqTex}$$`,
            promptClean: `Solve $${eqTex}$ in interval notation.`,
            inputType: "interval",
            fields: [{ key: "ans", label: "Interval notation", placeholder: "Interval notation, e.g. (-inf, a) U (b, inf)", fmt: "interval", expected: res.str }],
            answerTex: res.tex,
            hint: `Note $|${formatPolyTex([a, b])}| = |${formatPolyTex([-a, -b])}|$, or flip inequality signs when dividing by $${a}$.`,
            solution: `Solving $|${formatPolyTex([a, b])}| ${opToTex(op)} ${c}$ yields $${res.tex}$.`,
            docKey: "alg-inequalities",
            workspaceLink: { mode: "algebra", state: { kind: "abs_ineq", a, b, c, op } }
          });
        }

        if (diff === "hard") {
          const variant = pick(["annulus_slide13", "neg_mult_slide13", "edge_case_abs"]);
          if (variant === "annulus_slide13") {
            // Slide 13 Ex 8: m < |ax + b| <= n -> TWO disjoint intervals!
            const a = pick([1, 2, 3]), b = randNZ(-6, 6);
            const m = randInt(1, 5), n = m + randInt(3, 6);
            const op1 = pick(["<", "<="]), op2 = pick(["<", "<="]);
            const iv = intersectIntvLists(solveAbsIneqExact(a, b, flipIneqOp(op1), m), solveAbsIneqExact(a, b, op2, n));
            const res = formatIntvResult(iv);
            const eqTex = `${m} ${opToTex(op1)} |${formatPolyTex([a, b])}| ${opToTex(op2)} ${n}`;
            return base({
              variant,
              prompt: `Solve the double-bounded absolute value inequality in interval notation: $$${eqTex}$$`,
              promptClean: `Solve $${eqTex}$ in interval notation.`,
              inputType: "interval",
              fields: [{ key: "ans", label: "Interval notation (use U)", placeholder: "Interval notation, e.g. [a, b) U (c, d]", fmt: "interval", expected: res.str }],
              answerTex: res.tex,
              hint: `Rewrite as two branches: $-${n} ${opToTex(op2)} ${formatPolyTex([a, b])} ${opToTex(op1)} -${m}$ OR $${m} ${opToTex(op1)} ${formatPolyTex([a, b])} ${opToTex(op2)} ${n}$.`,
              solution: `Solving both $-${n} ${opToTex(op2)} ${formatPolyTex([a, b])} ${opToTex(op1)} -${m}$ and $${m} ${opToTex(op1)} ${formatPolyTex([a, b])} ${opToTex(op2)} ${n}$ gives $${res.tex}$.`,
              docKey: "alg-inequalities",
              workspaceLink: { mode: "algebra", state: { raw: `${m} ${op1} |${formatPolyStr([a, b])}| ${op2} ${n}` } }
            });
          }
          if (variant === "neg_mult_slide13") {
            // Slide 13 Ex 7: r op -p|ax + b| + q -> isolate and flip!
            const p = -pick([2, 3, 4]), a = pick([2, 3, 4]), b = randNZ(-6, 6), q = randInt(-5, 6);
            const c = randInt(2, 7), r = p * c + q;
            const op = pick(["<", "<=", ">", ">="]);
            // r op p|ax+b| + q  <=>  p|ax+b| flip(op) r - q  <=>  |ax+b| op (r - q)/p = c  (two flips cancel!)
            // Wait: verify! r >= -2|3y+1| <=> -2|3y+1| <= r <=> |3y+1| >= r/(-2) = c!
            const effOp = op; // r op p|u| + q => (r-q) op p|u| => since p < 0, (r-q)/p flip(op) |u| => |u| op c!
            const iv = solveAbsIneqExact(a, b, effOp, c);
            const res = formatIntvResult(iv);
            const qPart = q === 0 ? "" : (q < 0 ? `- ${Math.abs(q)}` : `+ ${q}`);
            const eqTex = `${r} ${opToTex(op)} ${p}|${formatPolyTex([a, b])}| ${qPart}`.trim();
            return base({
              variant,
              prompt: `Solve the absolute value inequality (watch the negative multiplier!): $$${eqTex}$$`,
              promptClean: `Solve $${eqTex}$ in interval notation.`,
              inputType: "interval",
              fields: [{ key: "ans", label: "Interval notation", placeholder: "Interval notation, e.g. (-inf, a] U [b, inf)", fmt: "interval", expected: res.str }],
              answerTex: res.tex,
              hint: `Isolate $|${formatPolyTex([a, b])}|$ by dividing by $${p}$ and reversing the inequality direction.`,
              solution: `Isolating gives $|${formatPolyTex([a, b])}| ${opToTex(effOp)} ${c} \\implies ${res.tex}$.`,
              docKey: "alg-inequalities",
              workspaceLink: { mode: "algebra", state: { kind: "abs_ineq", a, b, c, op: effOp } }
            });
          }
          // edge_case_abs: |ax+b| > 0 (punctured line), or p|ax+b| + q op r with negative RHS (all reals or empty set)
          const a = pick([2, 3]), b = randNZ(-6, 6);
          const kind = pick(["punctured", "all_reals", "empty"]);
          if (kind === "punctured") {
            const iv = solveAbsIneqExact(a, b, ">", 0);
            const res = formatIntvResult(iv);
            const eqTex = `|${formatPolyTex([a, b])}| > 0`;
            return base({
              variant,
              prompt: `Solve the absolute value inequality (check the zero point carefully!): $$${eqTex}$$`,
              promptClean: `Solve $${eqTex}$ in interval notation.`,
              inputType: "interval",
              fields: [{ key: "ans", label: "Interval notation", placeholder: "Interval notation, e.g. (-inf, a) U (a, inf)", fmt: "interval", expected: res.str }],
              answerTex: res.tex,
              hint: `$|u| > 0$ holds for every $x$ EXCEPT where $u = 0$.`,
              solution: `$|${formatPolyTex([a, b])}| > 0$ holds whenever $${formatPolyTex([a, b])} \\ne 0$, i.e. $x \\ne ${new Frac(-b, a).tex()} \\implies ${res.tex}$.`,
              docKey: "alg-inequalities",
              workspaceLink: { mode: "algebra", state: { kind: "abs_ineq", a, b, c: 0, op: ">" } }
            });
          }
          const cNeg = -randInt(2, 6), q = randInt(4, 9), r = cNeg + q;
          const op = kind === "all_reals" ? pick([">", ">="]) : pick(["<", "<="]);
          const iv = solveAbsIneqExact(a, b, op, cNeg);
          const res = formatIntvResult(iv);
          const eqTex = `|${formatPolyTex([a, b])}| + ${q} ${opToTex(op)} ${r}`;
          return base({
            variant,
            prompt: `Solve the absolute value inequality in interval notation: $$${eqTex}$$`,
            promptClean: `Solve $${eqTex}$ in interval notation.`,
            inputType: "interval",
            fields: [{ key: "ans", label: "Interval notation", placeholder: "Interval notation, or 'no solution'", fmt: "interval", expected: res.str }],
            answerTex: res.tex,
            hint: `Isolate $|${formatPolyTex([a, b])}|$ first — notice the right side becomes negative!`,
            solution: `$|${formatPolyTex([a, b])}| ${opToTex(op)} ${cNeg}$ is ${kind === "all_reals" ? "always true" : "never true"}, so the solution is $${res.tex}$.`,
            docKey: "alg-inequalities",
            workspaceLink: { mode: "algebra", state: { kind: "abs_ineq", a, b, c: cNeg, op } }
          });
        }

        // EXTREME: shifted/scaled double-bounded annulus, |ax+b| op |cx+d| (square both sides!), or k - p|(ax+b)/d| op r
        const variant = pick(["annulus_shifted", "abs_vs_abs_ineq", "neg_frac_abs"]);
        if (variant === "abs_vs_abs_ineq") {
          // |a x + b| op |c x + d| with a > 0, c > 0, a != c -> square both sides -> ((a-c)x+(b-d))((a+c)x+(b+d)) op 0
          const a = pick([2, 3, 4]), c = pick([1, 2, 3]);
          if (a === c) return generateQuestion("c1_abs_ineq", diff);
          const b = randNZ(-6, 6), d = randNZ(-6, 6);
          const r1 = new Frac(d - b, a - c), r2 = new Frac(-b - d, a + c);
          if (r1.eq(r2)) return generateQuestion("c1_abs_ineq", diff);
          const lo = endCmp(r1, r2) < 0 ? r1 : r2;
          const hi = endCmp(r1, r2) < 0 ? r2 : r1;
          const op = pick(["<", "<=", ">", ">="]);
          const leadPos = (a * a - c * c) > 0;
          const closed = op === "<=" || op === ">=";
          const wantPos = op === ">" || op === ">=";
          // Between lo and hi, sign is -sgn(L). Outside, sign is +sgn(L).
          const outside = (leadPos && wantPos) || (!leadPos && !wantPos);
          const iv = outside
            ? [{ lb: "(", lo: -Infinity, hi: lo, rb: closed ? "]" : ")" }, { lb: closed ? "[" : "(", lo: hi, hi: Infinity, rb: ")" }]
            : [{ lb: closed ? "[" : "(", lo, hi, rb: closed ? "]" : ")" }];
          const res = formatIntvResult(iv);
          const eqTex = `|${formatPolyTex([a, b])}| ${opToTex(op)} |${formatPolyTex([c, d])}|`;
          return base({
            variant,
            prompt: `Solve the double absolute value inequality in interval notation: $$${eqTex}$$`,
            promptClean: `Solve $${eqTex}$ in interval notation.`,
            inputType: "interval",
            fields: [{ key: "ans", label: "Interval notation", placeholder: "Interval notation, e.g. (-inf, a) U (b, inf)", fmt: "interval", expected: res.str }],
            answerTex: res.tex,
            hint: `Since both sides are non-negative, square both sides and factor $(u - v)(u + v) ${opToTex(op)} 0$, then use a sign chart.`,
            solution: `Squaring gives $(${formatPolyTex([a - c, b - d])})(${formatPolyTex([a + c, b + d])}) ${opToTex(op)} 0$ with critical points $${lo.tex()}$ and $${hi.tex()}$. Sign analysis yields $${res.tex}$.`,
            docKey: "alg-inequalities",
            workspaceLink: { mode: "algebra", state: { raw: `|${formatPolyStr([a, b])}| ${op} |${formatPolyStr([c, d])}|` } }
          });
        }
        if (variant === "annulus_shifted") {
          // m op1 p|ax + b| + q op2 n (p can be positive or negative!)
          const p = pick([2, 3, -2]), a = pick([2, 3]), b = randNZ(-5, 5), q = randNZ(-6, 6);
          const c1 = randInt(1, 3), c2 = c1 + randInt(2, 5);
          const op1 = pick(["<", "<="]), op2 = pick(["<", "<="]);
          let loVal, hiVal, iv;
          if (p > 0) {
            loVal = p * c1 + q; hiVal = p * c2 + q;
            iv = intersectIntvLists(solveAbsIneqExact(a, b, flipIneqOp(op1), c1), solveAbsIneqExact(a, b, op2, c2));
          } else {
            // p < 0: p*c2 + q op1 p|u| + q op2 p*c1 + q => dividing by p flips: c2 flip(op1) |u| flip(op2) c1 => c1 op2 |u| op1 c2
            loVal = p * c2 + q; hiVal = p * c1 + q;
            iv = intersectIntvLists(solveAbsIneqExact(a, b, flipIneqOp(op2), c1), solveAbsIneqExact(a, b, op1, c2));
          }
          const res = formatIntvResult(iv);
          const qPart = q < 0 ? `- ${Math.abs(q)}` : `+ ${q}`;
          const eqTex = `${loVal} ${opToTex(op1)} ${p}|${formatPolyTex([a, b])}| ${qPart} ${opToTex(op2)} ${hiVal}`;
          return base({
            variant,
            prompt: `Isolate the absolute value and solve in interval notation: $$${eqTex}$$`,
            promptClean: `Solve $${eqTex}$ in interval notation.`,
            inputType: "interval",
            fields: [{ key: "ans", label: "Interval notation (use U)", placeholder: "Interval notation, e.g. [a, b) U (c, d]", fmt: "interval", expected: res.str }],
            answerTex: res.tex,
            hint: `Subtract $${q}$ from all three parts, divide by $${p}$${p < 0 ? " (flipping BOTH signs!)" : ""}, then solve the double-bounded absolute value inequality.`,
            solution: `Isolating gives $${c1} ${opToTex(p > 0 ? op1 : op2)} |${formatPolyTex([a, b])}| ${opToTex(p > 0 ? op2 : op1)} ${c2} \\implies ${res.tex}$.`,
            docKey: "alg-inequalities",
            workspaceLink: { mode: "algebra", state: { raw: `${loVal} ${op1} ${p}*|${formatPolyStr([a, b])}| ${qPart} ${op2} ${hiVal}` } }
          });
        }
        // neg_frac_abs: k - p|(ax + b)/d| op r
        const k = randInt(2, 9), p = pick([2, 3]), d = pick([2, 3, 4]), a = pick([2, 3]), b = randNZ(-6, 6);
        const c = randInt(1, 5), r = k - p * c;
        const op = pick(["<", "<=", ">", ">="]);
        // k - p|u| op r <=> -p|u| op r - k = -p*c <=> |u| flip(op) c
        const effOp = flipIneqOp(op);
        const iv = solveAbsIneqExact(new Frac(a, d), new Frac(b, d), effOp, c);
        const res = formatIntvResult(iv);
        const eqTex = `${k} - ${p}\\left|\\frac{${formatPolyTex([a, b])}}{${d}}\\right| ${opToTex(op)} ${r}`;
        return base({
          variant,
          prompt: `Solve the absolute value inequality in interval notation: $$${eqTex}$$`,
          promptClean: `Solve $${eqTex}$ in interval notation.`,
          inputType: "interval",
          fields: [{ key: "ans", label: "Interval notation", placeholder: "Interval notation, e.g. (-inf, a] U [b, inf)", fmt: "interval", expected: res.str }],
          answerTex: res.tex,
          hint: `Subtract $${k}$, divide by $-${p}$ (flipping the inequality), then multiply by $${d}$.`,
          solution: `Isolating gives $\\left|\\frac{${formatPolyTex([a, b])}}{${d}}\\right| ${opToTex(effOp)} ${c} \\implies |${formatPolyTex([a, b])}| ${opToTex(effOp)} ${c * d} \\implies ${res.tex}$.`,
          docKey: "alg-inequalities",
          workspaceLink: { mode: "algebra", state: { kind: "abs_ineq", a, b, c: c * d, op: effOp } }
        });
      }

      case "c2_circle": {
        const h = randNZ(-6, 6), k = randNZ(-6, 6);
        const r = diff === "extreme" ? 0 : randInt(2, 7);
        const A = (diff === "hard" || diff === "extreme") ? pick([2, 3]) : 1;
        const D = -2 * A * h, E = -2 * A * k, F = A * (h * h + k * k - r * r);
        const res = analyzeLinesCircles("circle", { A, D, E, F });
        return base({
          prompt: `Complete the square on the circle equation to find its center $(h, k)$ and radius $r$: $$${res.genTex}$$`,
          promptClean: `Find the center $(h, k)$ and radius $r$ of $${res.genTex}$.`,
          inputType: "number",
          fields: [
            { key: "h", label: "Center h", placeholder: "Exact integer or fraction", fmt: "number", expected: h },
            { key: "k", label: "Center k", placeholder: "Exact integer or fraction", fmt: "number", expected: k },
            { key: "r", label: "Radius r", placeholder: "Non-negative number", fmt: "number", expected: r }
          ],
          answerTex: `\\text{Center } (${h}, ${k}),\\; r = ${r}${r === 0 ? " \\text{ (degenerate point)}" : ""}`,
          hint: A > 1 ? `Divide by ${A} first, then complete the square in both $x$ and $y$.` : `Group $x$ and $y$ terms and add $(D/2)^2$ and $(E/2)^2$ to both sides.`,
          solution: `Standard form: $${res.stdTex}$, giving center $(${h}, ${k})$ and $r = ${r}$.`,
          docKey: "geo-circles",
          workspaceLink: { mode: "geometry", state: { kind: "circle", A, D, E, F } }
        });
      }

      case "c2_lines": {
        const x1 = randInt(-4, 4), y1 = randInt(-5, 5);
        const mNum = randNZ(-4, 4), mDen = diff === "easy" ? 1 : pick([2, 3, 4]);
        const mOrig = new Frac(mNum, mDen);
        const isPerp = diff !== "easy" && Math.random() < 0.6;
        const mTarget = isPerp ? mOrig.inv().neg() : mOrig;
        const bTarget = Frac.of(y1).sub(mTarget.mul(x1));
        const bRand = randInt(-5, 5);
        const stdA = mOrig.n < 0n ? -mOrig.n : mOrig.n;
        const stdB = mOrig.n < 0n ? mOrig.d : -mOrig.d;
        const stdAT = stdA === 1n ? "x" : `${stdA}x`;
        const stdBT = `${stdB < 0n ? "-" : "+"} ${stdB < 0n ? (-stdB === 1n ? "" : -stdB) : (stdB === 1n ? "" : stdB)}y`;
        const refEq = diff === "hard" || diff === "extreme"
          ? `${stdAT} ${stdBT} = ${randInt(2, 9)}`
          : `y = ${formatPolyTex([mOrig, bRand])}`;
        return base({
          prompt: `Find the slope $m$ and $y$-intercept $b$ of the line passing through $(${x1}, ${y1})$ that is **${isPerp ? "perpendicular" : "parallel"}** to $${refEq}$.`,
          promptClean: `Find $m$ and $b$ for the line $y = mx + b$ through $(${x1}, ${y1})$ ${isPerp ? "perpendicular" : "parallel"} to $${refEq}$.`,
          inputType: "number",
          fields: [
            { key: "m", label: "Slope m", placeholder: "Exact integer or fraction", fmt: "number", expected: mTarget.val() },
            { key: "b", label: "y-intercept b", placeholder: "Exact integer or fraction", fmt: "number", expected: bTarget.val() }
          ],
          answerTex: `m = ${mTarget.tex()}, \\quad b = ${bTarget.tex()}`,
          hint: isPerp ? `Extract $m_1 = ${mOrig.tex()}$, take the negative reciprocal $m_2 = -1/m_1$, then solve $b = y_1 - m_2 x_1$.` : `Parallel lines share equal slope $m = ${mOrig.tex()}$.`,
          solution: `Given slope $m_1 = ${mOrig.tex()}$, target slope is $m = ${mTarget.tex()}$. Plugging $(${x1}, ${y1})$ gives $b = ${y1} - (${mTarget.tex()})(${x1}) = ${bTarget.tex()}$.`,
          docKey: "geo-lines",
          workspaceLink: { mode: "geometry", state: { kind: "points", x1: 0, y1: 0, x2: Number(mOrig.d), y2: Number(mOrig.n), x3: x1, y3: y1 } }
        });
      }

      case "c2_domain": {
        if (diff === "easy") {
          const c = randNZ(-6, 6);
          return base({
            prompt: `Write the domain of $f(x) = \\sqrt{x ${c < 0 ? "+" : "-"} ${Math.abs(c)}}$ in interval notation.`,
            promptClean: `Find the domain of $f(x) = \\sqrt{x ${c < 0 ? "+" : "-"} ${Math.abs(c)}}$.`,
            inputType: "interval",
            fields: [{ key: "ans", label: "Domain (interval notation)", placeholder: "Interval notation, e.g. [a, inf)", fmt: "interval", expected: `[${c}, inf)` }],
            answerTex: `[${c}, \\infty)`,
            hint: `An even-index radical requires radicand $\\ge 0$.`,
            solution: `Require $x ${c < 0 ? "+" : "-"} ${Math.abs(c)} \\ge 0 \\implies x \\ge ${c}$, so domain is $[${c}, \\infty)$.`,
            docKey: "func-domain",
            workspaceLink: { mode: "functions", state: { family: "sqrt", a: 1, b: 1, h: c, k: 0 } }
          });
        }
        const fKind = "recip";
        const gKind = (diff === "hard" || diff === "extreme") ? "recip" : "sqrt";
        const fC = randInt(1, 4);
        const gC = randInt(-3, 4);
        const comp = analyzeCompositeDomain({ fKind, fC, gKind, gC });
        return base({
          prompt: `Given $${comp.fTex}$ and $${comp.gTex}$, find the exact domain of the composite function $(f \\circ g)(x)$ in interval notation.`,
          promptClean: `For $${comp.fTex}$ and $${comp.gTex}$, write the domain of $(f \\circ g)(x)$ in interval notation.`,
          inputType: "interval",
          fields: [{ key: "ans", label: "Domain of (f o g)(x)", placeholder: "Interval notation, e.g. [a, b) U (b, inf)", fmt: "interval", expected: comp.domainStr }],
          answerTex: comp.domainTex,
          hint: `Two-stage domain rule: $x$ must be in $\\text{Dom}(g)$ AND $g(x)$ must be in $\\text{Dom}(f)$ (never drop inner poles after simplifying!).`,
          solution: comp.steps.map((s) => `${s.title}: $${s.tex}$`).join(" → ") + ` ⇒ $${comp.domainTex}$.`,
          docKey: "func-composition",
          workspaceLink: { mode: "functions", state: { tab: "composite", fKind, fC, gKind, gC } }
        });
      }

      case "c2_sym_dq": {
        if (diff === "easy" || (diff === "normal" && Math.random() < 0.45)) {
          const bank = [
            { f: "f(x) = x^4 - 3x^2 + 5", ans: "Even", why: "$f(-x) = (-x)^4 - 3(-x)^2 + 5 = f(x)$." },
            { f: "g(x) = x^3 - 4x", ans: "Odd", why: "$g(-x) = (-x)^3 - 4(-x) = -x^3 + 4x = -g(x)$." },
            { f: "h(x) = x^2 + 2x", ans: "Neither", why: "$h(-x) = x^2 - 2x$, neither $h(x)$ nor $-h(x)$." },
            { f: "p(x) = \\frac{x}{x^2 + 1}", ans: "Odd", why: "$p(-x) = \\frac{-x}{(-x)^2+1} = -p(x)$." },
            { f: "q(x) = |x| - x^2", ans: "Even", why: "$q(-x) = |-x| - (-x)^2 = q(x)$." }
          ];
          const item = pick(bank);
          return base({
            prompt: `Determine whether $${item.f}$ is **Even**, **Odd**, or **Neither**.`,
            promptClean: `Classify $${item.f}$ as Even, Odd, or Neither.`,
            inputType: "choice",
            choices: ["Even", "Odd", "Neither"],
            answer: item.ans,
            answerTex: item.ans,
            hint: `Substitute $-x$ for $x$ and compare $f(-x)$ to $f(x)$ and $-f(x)$.`,
            solution: `${item.why} Therefore **${item.ans}**.`,
            docKey: "func-symmetry",
            workspaceLink: { mode: "functions" }
          });
        }
        // Difference quotient evaluation for quadratic f(x) = A x^2 + B x + C at specific (x, h) or derivative coefficient
        const A = randNZ(-3, 3), B = randNZ(-5, 5), C = randInt(-4, 4);
        const x0 = randInt(-2, 3), h0 = diff === "extreme" ? new Frac(1, 2) : Frac.of(randInt(1, 3));
        // (f(x+h)-f(x))/h = 2 A x + B + A h
        const dqVal = Frac.of(2 * A * x0 + B).add(h0.mul(A));
        return base({
          prompt: `Given $f(x) = ${formatPolyTex([A, B, C])}$, compute the exact value of the difference quotient $\\dfrac{f(x+h)-f(x)}{h}$ at $x = ${x0}$ and $h = ${h0.tex()}$.`,
          promptClean: `For $f(x) = ${formatPolyTex([A, B, C])}$, evaluate $\\dfrac{f(x+h)-f(x)}{h}$ at $x = ${x0},\\; h = ${h0.tex()}$.`,
          inputType: "number",
          fields: [{ key: "ans", label: "Difference quotient", placeholder: "Exact integer or fraction", fmt: "number", expected: dqVal.val() }],
          answerTex: dqVal.tex(),
          hint: `First simplify $\\frac{f(x+h)-f(x)}{h} = ${formatPolyTex([2 * A, B])} ${A < 0 ? "-" : "+"} ${Math.abs(A) === 1 ? "" : Math.abs(A)}h$, then substitute $x$ and $h$.`,
          solution: `Expanding $f(x+h)-f(x)$ and canceling $h$ yields $${formatPolyTex([2 * A, B])} ${A < 0 ? "-" : "+"} ${Math.abs(A) === 1 ? "" : Math.abs(A)}h$. At $x=${x0}, h=${h0.tex()}$, this equals $${dqVal.tex()}$.`,
          docKey: "func-dq",
          workspaceLink: { mode: "functions", state: { family: "quad", a: A, b: 1, h: 0, k: C, evalX: x0, dqH: h0.val() } }
        });
      }

      case "c3_vertex": {
        const a = diff === "easy" ? pick([1, -1]) : pick([2, -2, 3, -3]);
        const h = diff === "extreme" ? new Frac(randNZ(-5, 5), 2) : Frac.of(randNZ(-5, 5));
        const k = randInt(-7, 7);
        // a(x-h)^2 + k = a x^2 - 2ah x + (ah^2 + k)
        const b = h.mul(-2 * a), c = h.mul(h).mul(a).add(k);
        return base({
          prompt: `Find the vertex $(h, k)$ of the quadratic function $f(x) = ${formatPolyTex([a, b, c])}$.`,
          promptClean: `Find the vertex $(h, k)$ of $f(x) = ${formatPolyTex([a, b, c])}$.`,
          inputType: "number",
          fields: [
            { key: "h", label: "Vertex h", placeholder: "Exact integer or fraction", fmt: "number", expected: h.val() },
            { key: "k", label: "Vertex k", placeholder: "Exact integer or fraction", fmt: "number", expected: k }
          ],
          answerTex: `\\left(${h.tex()},\\; ${k}\\right)`,
          hint: `Use $h = -\\frac{b}{2a}$ and $k = f(h)$, or complete the square.`,
          solution: `$h = -\\frac{${b.tex()}}{2(${a})} = ${h.tex()}$, and $k = f(${h.tex()}) = ${k}$.`,
          docKey: "poly-vertex",
          workspaceLink: { mode: "polynomials", state: { coeffs: `${a}, ${b.str()}, ${c.str()}` } }
        });
      }

      case "c3_div_rem": {
        if (diff === "extreme") {
          // Find unknown parameter k so (x - c) divides x^3 + a x^2 + k x + b
          const c = randNZ(-3, 3);
          const a = randInt(-4, 4);
          const kVal = randNZ(-6, 6);
          const b = -(c * c * c + a * c * c + kVal * c);
          const aTerm = a === 0 ? "" : a === 1 ? " + x^2" : a === -1 ? " - x^2" : (a < 0 ? ` - ${Math.abs(a)}x^2` : ` + ${a}x^2`);
          const bTerm = b === 0 ? "" : (b < 0 ? ` - ${Math.abs(b)}` : ` + ${b}`);
          return base({
            prompt: `Find the value of $k$ such that $(x ${c < 0 ? "+" : "-"} ${Math.abs(c)})$ is a factor of $f(x) = x^3${aTerm} + kx${bTerm}$.`,
            promptClean: `Determine $k$ so that $(x ${c < 0 ? "+" : "-"} ${Math.abs(c)})$ divides $f(x) = x^3${aTerm} + kx${bTerm}$.`,
            inputType: "number",
            fields: [{ key: "ans", label: "Value of k", placeholder: "Exact integer or fraction", fmt: "number", expected: kVal }],
            answerTex: `k = ${kVal}`,
            hint: `By the Factor Theorem, $(x - c)$ is a factor iff $f(c) = 0$.`,
            solution: `Set $f(${c}) = (${c})^3 + (${a})(${c})^2 + k(${c}) + (${b}) = 0 \\implies ${c}k = ${c * kVal} \\implies k = ${kVal}$.`,
            docKey: "poly-division",
            workspaceLink: { mode: "polynomials", state: { coeffs: `1, ${a}, ${kVal}, ${b}`, synC: String(c) } }
          });
        }
        const coeffs = diff === "easy"
          ? [1, randNZ(-4, 4), randNZ(-5, 5), randNZ(-6, 6)]
          : [randNZ(1, 3), 0, randNZ(-5, 5), randNZ(-6, 6)]; // Missing power trap!
        const c = randNZ(-3, 3);
        const rem = evalPolyFrac(coeffs, c);
        return base({
          prompt: `Use the Remainder Theorem (or synthetic division) to find the remainder when $f(x) = ${formatPolyTex(coeffs)}$ is divided by $(x ${c < 0 ? "+" : "-"} ${Math.abs(c)})$.`,
          promptClean: `Find the remainder when $f(x) = ${formatPolyTex(coeffs)}$ is divided by $(x ${c < 0 ? "+" : "-"} ${Math.abs(c)})$.`,
          inputType: "number",
          fields: [{ key: "ans", label: "Remainder f(c)", placeholder: "Exact integer or fraction", fmt: "number", expected: rem.val() }],
          answerTex: rem.tex(),
          hint: `Watch for missing powers of $x$ (insert $0$ in synthetic division), or evaluate $f(${c})$ directly.`,
          solution: `By the Remainder Theorem, $R = f(${c}) = ${rem.tex()}$.`,
          docKey: "poly-division",
          workspaceLink: { mode: "polynomials", state: { coeffs: coeffs.join(", "), synC: String(c) } }
        });
      }

      case "c3_zeros": {
        const r1 = randNZ(-4, 4), r2 = randNZ(-4, 4);
        const r3 = diff === "easy" ? r1 : randNZ(-3, 3);
        const lead = diff === "hard" || diff === "extreme" ? pick([2, 3]) : 1;
        // Build (lead*x - 1)(x - r1)(x - r2) for hard/extreme, or (x-r1)(x-r2)(x-r3)
        let P, roots;
        if (diff === "easy" || diff === "normal") {
          P = polyMul(polyMul([1, -r1], [1, -r2]), [1, -r3]);
          roots = Array.from(new Set([r1, r2, r3])).sort((a, b) => a - b);
        } else {
          const p0 = randNZ(-2, 2);
          P = polyMul(polyMul([lead, -p0], [1, -r1]), [1, -r2]);
          const fRat = new Frac(p0, lead).val();
          roots = [fRat, r1, r2].filter((v, i, arr) => arr.findIndex((u) => Math.abs(u - v) < 1e-6) === i).sort((a, b) => a - b);
        }
        return base({
          prompt: `Find all distinct real zeros of $f(x) = ${formatPolyTex(P)}$.`,
          promptClean: `Find all real zeros of $f(x) = ${formatPolyTex(P)}$.`,
          inputType: "set",
          fields: [{ key: "ans", label: "Distinct real zeros", placeholder: "Comma-separated values", fmt: "set", expected: roots }],
          answerTex: `\\left\\{${roots.map((v) => Frac.fromNumber(v).tex()).join(", ")}\\right\\}`,
          hint: `Use the Rational Zero Theorem ($\\pm p/q$), test a root via synthetic division, then factor the remaining quadratic.`,
          solution: `Testing rational zeros and depressing to a quadratic yields zeros $\\left\\{${roots.map((v) => Frac.fromNumber(v).tex()).join(", ")}\\right\\}$.`,
          docKey: "poly-zeros",
          workspaceLink: { mode: "polynomials", state: { coeffs: P.map((f) => f.str()).join(", ") } }
        });
      }

      case "c3_rat_asym": {
        if (diff === "extreme") {
          // Prof. Zheng §3.5 Slide 13 style: f(x) = (2x^2 - 3x - 5)/(x^2 + 1) -> find f_max
          const bank = [
            { num: "2, -3, -5", den: "1, 0, 1" },
            { num: "1, 4, 1", den: "1, 0, 1" },
            { num: "3, -2, -1", den: "1, 0, 1" }
          ];
          const item = pick(bank);
          const res = analyzeRational(item.num, item.den);
          return base({
            prompt: `Using the discriminant method ($f(x) = a \\implies \\Delta \\ge 0$), find the exact **maximum value** $f_{\\max}$ of $$${res.origTex}$$`,
            promptClean: `Find the exact maximum value $f_{\\max}$ of $${res.origTex}$.`,
            inputType: "number",
            fields: [{ key: "ans", label: "Exact maximum value (use sqrt)", placeholder: "Exact radical expression, e.g. (a+sqrt(b))/c", fmt: "number", expected: res.discExtrema.fMaxVal }],
            answerTex: res.discExtrema.fMaxTex,
            hint: `Set $f(x) = a$, multiply by $x^2 + 1 > 0$, collect as a quadratic in $x$, and require $\\Delta(a) \\ge 0$.`,
            solution: `Requiring $\\Delta(a) = ${res.discExtrema.deltaPolyTex} \\ge 0$ bounds $a \\in [${res.discExtrema.fMinTex},\\; ${res.discExtrema.fMaxTex}]$, so $f_{\\max} = ${res.discExtrema.fMaxTex}$.`,
            docKey: "rat-asymptotes",
            workspaceLink: { mode: "rationals", state: { num: item.num, den: item.den } }
          });
        }
        // Hole vs VA + HA/SA
        const hole = randNZ(-4, 4);
        let va = randNZ(-4, 4);
        while (va === hole) va = randNZ(-4, 4);
        const aLead = pick([2, 3, -2]);
        const numP = diff === "easy"
          ? [aLead, randNZ(-5, 5)]
          : polyMul([aLead, randNZ(-4, 4)], [1, -hole]);
        const denQ = diff === "easy"
          ? [1, -va]
          : polyMul([1, -va], [1, -hole]);
        const res = analyzeRational(numP.map((x) => Frac.of(x).str()).join(", "), denQ.map((x) => Frac.of(x).str()).join(", "));
        return base({
          prompt: `Identify the **vertical asymptote** $x = v$ and **horizontal asymptote** $y = h$ of $$${res.origTex}$$`,
          promptClean: `Find the vertical asymptote $x = v$ and horizontal asymptote $y = h$ of $${res.origTex}$.`,
          inputType: "number",
          fields: [
            { key: "va", label: "Vertical asymptote x =", placeholder: "Exact integer or fraction", fmt: "number", expected: va },
            { key: "ha", label: "Horizontal asymptote y =", placeholder: "Exact integer or fraction", fmt: "number", expected: aLead }
          ],
          answerTex: `\\text{VA: } x = ${va}, \\quad \\text{HA: } y = ${aLead}${diff !== "easy" ? ` \\text{ (hole at } x = ${hole}\\text{)}` : ""}`,
          hint: `Factor numerator and denominator first! Common factors produce **holes**, not vertical asymptotes.`,
          solution: `Simplified form is $${res.redTex}$, so VA is $x = ${va}$ and equal degrees give HA $y = ${aLead}$.`,
          docKey: "rat-asymptotes",
          workspaceLink: { mode: "rationals", state: { num: numP.map((x) => Frac.of(x).str()).join(", "), den: denQ.map((x) => Frac.of(x).str()).join(", ") } }
        });
      }

      case "c3_sign_ineq": {
        const r1 = randInt(-5, -1), r2 = randInt(1, 5);
        const op = pick([">", ">=", "<", "<="]);
        const opTex = op === ">=" ? "\\ge" : op === "<=" ? "\\le" : op;
        let numStr, denStr;
        if (diff === "easy") {
          const P = polyMul([1, -r1], [1, -r2]);
          numStr = P.map((f) => f.str()).join(", ");
          denStr = "1";
        } else {
          // Rational inequality (x - r1)/(x - r2) op 0  (r2 is NEVER included even for >= / <=!)
          numStr = `1, ${-r1}`;
          denStr = `1, ${-r2}`;
        }
        const res = analyzeRational(numStr, denStr, op);
        const exprT = denStr === "1" ? `${formatPolyTex(res.P)} ${opTex} 0` : `\\frac{${formatPolyTex(res.P)}}{${formatPolyTex(res.Q)}} ${opTex} 0`;
        const solStr = res.intervals.filter((iv) => iv.ok).map((iv) => iv.labelStr).join(" U ") || "no solution";
        return base({
          prompt: `Solve the ${denStr === "1" ? "polynomial" : "rational"} inequality using a sign chart (interval notation): $$${exprT}$$`,
          promptClean: `Solve $${exprT}$ in interval notation.`,
          inputType: "interval",
          fields: [{ key: "ans", label: "Solution interval(s)", placeholder: "Interval notation, e.g. (-inf, a] U (b, inf)", fmt: "interval", expected: solStr }],
          answerTex: res.ineqSolTex,
          hint: `Find all zeros (numerator) and poles (denominator). Never include a denominator pole with a closed bracket!`,
          solution: `Sign chart test across critical points $${res.crits.map((c) => c.tex).join(", ")}$ yields $${res.ineqSolTex}$.`,
          docKey: "rat-inequalities",
          workspaceLink: { mode: "rationals", state: { num: numStr, den: denStr, ineqOp: op, tab: "signchart" } }
        });
      }

      case "c4_inverse": {
        const a = randNZ(1, 4), b = randNZ(-5, 5), c = diff === "easy" ? 0 : randNZ(1, 2), d = randNZ(1, 5);
        if (a * d - b * c === 0) return generateQuestion("c4_inverse", diff);
        const res = analyzeExpLog("inverse", { a, b, c, d });
        const xTest = randInt(1, 3);
        const invNum = (-d * xTest + b), invDen = (c * xTest - a);
        if (invDen === 0) return generateQuestion("c4_inverse", diff);
        const ansF = c === 0 ? new Frac(d * xTest - b, a) : new Frac(invNum, invDen);
        return base({
          prompt: `For the one-to-one function $${res.fTex}$, find $f^{-1}(${xTest})$.`,
          promptClean: `Given $${res.fTex}$, compute $f^{-1}(${xTest})$.`,
          inputType: "number",
          fields: [{ key: "ans", label: `Exact value of f⁻¹(${xTest})`, placeholder: "Exact integer or fraction", fmt: "number", expected: ansF.val() }],
          answerTex: ansF.tex(),
          hint: `Either find the formula $${res.invTex}$ first, or solve $f(y) = ${xTest}$ directly for $y$.`,
          solution: `Solving $f(y) = ${xTest}$ (or substituting into $${res.invTex}$) gives $f^{-1}(${xTest}) = ${ansF.tex()}$.`,
          docKey: "exp-inverse",
          workspaceLink: { mode: "explog", state: { kind: "inverse", a, b, c, d } }
        });
      }

      case "c4_log_eval": {
        if (diff === "easy") {
          const b = pick([2, 3, 4, 5]);
          const k = pick([-2, -1, 0, 1, 2, 3]);
          const arg = Frac.of(b).pow(k);
          return base({
            prompt: `Evaluate the exact logarithm without a calculator: $$\\log_{${b}}\\left(${arg.tex()}\\right)$$`,
            promptClean: `Evaluate $\\log_{${b}}\\left(${arg.tex()}\\right)$.`,
            inputType: "number",
            fields: [{ key: "ans", label: "Exact value", placeholder: "Exact integer or fraction", fmt: "number", expected: k }],
            answerTex: String(k),
            hint: `Ask: what power of ${b} equals $${arg.tex()}$?`,
            solution: `Since $${b}^{${k}} = ${arg.tex()}$, $\\log_{${b}}\\left(${arg.tex()}\\right) = ${k}$.`,
            docKey: "exp-logs",
            workspaceLink: { mode: "explog", state: { kind: "log_eval", base: b, arg: arg.str() } }
          });
        }
        if (diff === "extreme") {
          // Prof. Zheng §4.4 Example 6: (log_2 12)(log_12 8) telescoping change of base!
          const b1 = pick([2, 3, 5]), mid = pick([7, 11, 12, 13]), k = pick([2, 3, 4]);
          const top = Math.pow(b1, k);
          return base({
            prompt: `Evaluate exactly using the Change-of-Base formula: $$(\\log_{${b1}} ${mid})(\\log_{${mid}} ${top})$$`,
            promptClean: `Compute $(\\log_{${b1}} ${mid})(\\log_{${mid}} ${top})$.`,
            inputType: "number",
            fields: [{ key: "ans", label: "Exact value", placeholder: "Exact integer or fraction", fmt: "number", expected: k }],
            answerTex: String(k),
            hint: `Rewrite both factors with $\\ln$: $\\frac{\\ln ${mid}}{\\ln ${b1}} \\cdot \\frac{\\ln ${top}}{\\ln ${mid}}$.`,
            solution: `$\\frac{\\ln ${mid}}{\\ln ${b1}} \\cdot \\frac{\\ln ${top}}{\\ln ${mid}} = \\log_{${b1}}(${top}) = \\log_{${b1}}(${b1}^{${k}}) = ${k}$.`,
            docKey: "exp-logs",
            workspaceLink: { mode: "explog", state: { kind: "log_eval", base: b1, arg: String(top) } }
          });
        }
        // Condense and simplify: log_2(560) - log_2(7) - log_2(5) = log_2(16) = 4
        const b = pick([2, 3]), k = pick([2, 3, 4]);
        const d1 = pick([5, 7]), d2 = pick([3, 5]);
        const big = Math.pow(b, k) * d1 * d2;
        return base({
          prompt: `Condense into a single logarithm and evaluate exactly: $$\\log_{${b}}(${big}) - \\log_{${b}}(${d1}) - \\log_{${b}}(${d2})$$`,
          promptClean: `Evaluate $\\log_{${b}}(${big}) - \\log_{${b}}(${d1}) - \\log_{${b}}(${d2})$.`,
          inputType: "number",
          fields: [{ key: "ans", label: "Exact value", placeholder: "Exact integer or fraction", fmt: "number", expected: k }],
          answerTex: String(k),
          hint: `Apply the Quotient Property: $\\log_b A - \\log_b B - \\log_b C = \\log_b\\left(\\frac{A}{BC}\\right)$.`,
          solution: `$\\log_{${b}}\\left(\\frac{${big}}{${d1}\\cdot ${d2}}\\right) = \\log_{${b}}(${Math.pow(b, k)}) = ${k}$.`,
          docKey: "exp-logs",
          workspaceLink: { mode: "explog", state: { kind: "log_eval", base: b, arg: String(Math.pow(b, k)) } }
        });
      }

      case "c4_exp_eq": {
        const b = pick([2, 3, 5]);
        const p = diff === "easy" ? 1 : pick([2, 3]);
        const q = randNZ(-5, 5);
        const k = pick([-2, -1, 2, 3, 4]);
        const rhs = Frac.of(b).pow(k);
        const ans = new Frac(k - q, p);
        return base({
          prompt: `Solve the exact exponential equation: $$${b}^{${formatPolyTex([p, q])}} = ${rhs.tex()}$$`,
          promptClean: `Solve $${b}^{${formatPolyTex([p, q])}} = ${rhs.tex()}$.`,
          inputType: "number",
          fields: [{ key: "ans", label: "Exact solution x", placeholder: "Exact integer or fraction", fmt: "number", expected: ans.val() }],
          answerTex: ans.tex(),
          hint: `Express $${rhs.tex()}$ as a power of $${b}$ and equate exponents.`,
          solution: `$${b}^{${formatPolyTex([p, q])}} = ${b}^{${k}} \\implies ${formatPolyTex([p, q])} = ${k} \\implies x = ${ans.tex()}$.`,
          docKey: "exp-equations",
          workspaceLink: { mode: "explog", state: { kind: "exp_eq", b, px: p, q, rhs: rhs.str() } }
        });
      }

      case "c4_log_eq": {
        // log_2(x) + log_2(x - d) = k where r1*(r1 - d) = 2^k, extraneous root is -r2
        const pairs = [
          { b: 2, s1: 0, s2: -3, rhs: 2, valid: 4, ext: -1 },
          { b: 2, s1: 0, s2: -2, rhs: 3, valid: 4, ext: -2 },
          { b: 3, s1: 0, s2: -8, rhs: 2, valid: 9, ext: -1 },
          { b: 2, s1: 2, s2: -4, rhs: 4, valid: 6, ext: -4 }
        ];
        const item = pick(pairs);
        const res = analyzeExpLog("log_eq", { base: item.b, s1: item.s1, s2: item.s2, rhs: item.rhs });
        return base({
          prompt: `Solve the logarithmic equation and eliminate any extraneous roots: $$${res.eqTex}$$`,
          promptClean: `Solve $${res.eqTex}$.`,
          inputType: "set",
          fields: [{ key: "ans", label: "Valid solution(s)", placeholder: "Comma-separated values", fmt: "set", expected: [item.valid] }],
          answerTex: `\\{${item.valid}\\}`,
          hint: `Condense using $\\log_b u + \\log_b v = \\log_b(uv)$, solve the quadratic, and reject any root making an original log argument $\\le 0$.`,
          solution: `Condensing gives $(${formatPolyTex([1, item.s1])})(${formatPolyTex([1, item.s2])}) = ${Math.pow(item.b, item.rhs)}$, with candidates $x = ${item.valid}$ (valid) and $x = ${item.ext}$ (extraneous). Solution: $\\{${item.valid}\\}$.`,
          docKey: "exp-equations",
          workspaceLink: { mode: "explog", state: { kind: "log_eq", base: item.b, s1: item.s1, s2: item.s2, rhs: item.rhs } }
        });
      }

      case "c5_angles": {
        if (diff === "easy" || diff === "normal") {
          const deg = pick([150, 210, 225, 240, 300, 315, 330, -135, 420, 510]);
          const u = analyzeUnitCircle(deg);
          const askRef = diff === "normal";
          return base({
            prompt: askRef
              ? `Find the exact **reference angle** $\\theta'$ (in radians) for $\\theta = ${u.radTex}$.`
              : `Convert $\\theta = ${deg}^\\circ$ to exact **radians**.`,
            promptClean: askRef ? `Find the reference angle $\\theta'$ in radians for $\\theta = ${u.radTex}$.` : `Convert $${deg}^\\circ$ to exact radians.`,
            inputType: "number",
            fields: [{ key: "ans", label: "Radians (use pi)", placeholder: "Exact multiple of pi, e.g. a*pi/b", fmt: "number", expected: askRef ? (u.refDeg * Math.PI) / 180 : u.rad }],
            answerTex: askRef ? u.refRadTex : u.radTex,
            hint: askRef ? `Find the acute angle between the terminal side of $${u.radTex}$ and the $x$-axis.` : `Multiply degrees by $\\frac{\\pi}{180^\\circ}$.`,
            solution: askRef ? `Coterminal angle is $${u.cotermRadTex}$ (${u.quadrant}), so reference angle $\\theta' = ${u.refRadTex}$.` : `$${deg}^\\circ \\cdot \\frac{\\pi}{180^\\circ} = ${u.radTex}$.`,
            docKey: "trig-unitcircle",
            workspaceLink: { mode: "trig", state: { deg } }
          });
        }
        // Hard / Extreme: arc length s = r*theta or sector area A = 1/2 r^2 theta
        const r = pick([4, 6, 8, 10, 12]);
        const deg = pick([30, 45, 60, 120, 135, 150]);
        const thetaF = new Frac(deg, 180);
        const askArea = diff === "extreme";
        const coeffPi = askArea ? thetaF.mul(r * r).div(2) : thetaF.mul(r);
        const ansTex = formatPiFracTex(Number(coeffPi.n), Number(coeffPi.d));
        return base({
          prompt: `A sector of a circle of radius $r = ${r}$ has central angle $\\theta = ${deg}^\\circ$. Find the exact **${askArea ? "sector area $A$" : "arc length $s$"}**.`,
          promptClean: `Find the exact ${askArea ? "area" : "arc length"} of a sector with $r = ${r}$ and $\\theta = ${deg}^\\circ$.`,
          inputType: "number",
          fields: [{ key: "ans", label: askArea ? "Exact area (use pi)" : "Exact arc length (use pi)", placeholder: "Exact multiple of pi, e.g. a*pi/b", fmt: "number", expected: coeffPi.val() * Math.PI }],
          answerTex: ansTex,
          hint: `First convert $\\theta = ${deg}^\\circ$ to radians ($${formatPiFracTex(deg, 180)}$), then apply $${askArea ? "A = \\frac{1}{2}r^2\\theta" : "s = r\\theta"}$.`,
          solution: `$\\theta = ${formatPiFracTex(deg, 180)}$ rad $\\implies ${askArea ? `A = \\frac{1}{2}(${r})^2(${formatPiFracTex(deg, 180)})` : `s = ${r}(${formatPiFracTex(deg, 180)})`} = ${ansTex}$.`,
          docKey: "trig-unitcircle",
          workspaceLink: { mode: "trig", state: { deg, r } }
        });
      }

      case "c5_unit": {
        const pool = diff === "easy" ? [30, 45, 60, 90, 120, 150]
          : diff === "normal" ? [135, 210, 225, 240, 300, 315, 330]
            : [-120, -210, 420, 480, 510, -510, 690];
        const deg = pick(pool);
        const fn = pick(diff === "easy" ? ["sin", "cos", "tan"] : ["sin", "cos", "tan", "sec", "csc", "cot"]);
        const u = analyzeUnitCircle(deg);
        const ansT = u.vals[fn];
        const isUndef = ansT === "\\text{undefined}";
        const numVal = isUndef ? "undefined" : (
          fn === "sin" ? Math.sin(u.rad) : fn === "cos" ? Math.cos(u.rad)
            : fn === "tan" ? Math.tan(u.rad) : fn === "sec" ? 1 / Math.cos(u.rad)
              : fn === "csc" ? 1 / Math.sin(u.rad) : Math.cos(u.rad) / Math.sin(u.rad)
        );
        return base({
          prompt: `Evaluate the exact trigonometric value: $$\\${fn}\\left(${u.radTex}\\right)$$`,
          promptClean: `Evaluate $\\${fn}\\left(${u.radTex}\\right)$ exactly.`,
          inputType: "number",
          allowUndefined: true,
          fields: [{ key: "ans", label: "Exact value (or 'undefined')", placeholder: "Exact radical/fraction or 'undefined'", fmt: "number", expected: numVal }],
          answerTex: ansT,
          hint: `Reduce to coterminal angle $${u.cotermRadTex}$ (${u.quadrant}), find reference angle $${u.refRadTex}$, and apply ASTC sign.`,
          solution: `Coterminal angle is $${u.cotermRadTex}$ (${u.quadrant}, ref $${u.refRadTex}$), giving $\\${fn}(${u.radTex}) = ${ansT}$.`,
          docKey: "trig-unitcircle",
          workspaceLink: { mode: "trig", state: { deg } }
        });
      }

      case "c5_waves": {
        const A = pick([-4, -3, -2, 2, 3, 4, 5]);
        const B = diff === "easy" ? pick([2, 3, 4]) : pick([new Frac(1, 2), new Frac(2, 3), new Frac(3, 2), Frac.of(4)]);
        const bF = Frac.of(B);
        const fn = pick(["sin", "cos"]);
        const per = Frac.of(2).div(bF);
        const perTex = formatPiFracTex(Number(per.n), Number(per.d));
        return base({
          prompt: `For $y = ${A}\\${fn}\\left(${bF.tex()}x\\right)$, find the **amplitude** and **period**.`,
          promptClean: `Identify the amplitude and period of $y = ${A}\\${fn}\\left(${bF.tex()}x\\right)$.`,
          inputType: "number",
          fields: [
            { key: "amp", label: "Amplitude |A|", placeholder: "Positive number", fmt: "number", expected: Math.abs(A) },
            { key: "per", label: "Period (use pi)", placeholder: "Exact multiple of pi, e.g. a*pi/b", fmt: "number", expected: per.val() * Math.PI }
          ],
          answerTex: `\\text{Amplitude} = ${Math.abs(A)}, \\quad T = ${perTex}`,
          hint: `Amplitude is always positive ($|A|$), and period is $T = \\frac{2\\pi}{|B|}$.`,
          solution: `$|A| = |${A}| = ${Math.abs(A)}$ and $T = \\frac{2\\pi}{${bF.tex()}} = ${perTex}$.`,
          docKey: "trig-graphs",
          workspaceLink: { mode: "trig", state: { tab: "wave", fn, A, B: bF.str(), C: 0, D: 0 } }
        });
      }

      case "c5_invtrig": {
        const bank = [
          { fn: "asin", x: "sqrt(3)/2", xT: "\\frac{\\sqrt{3}}{2}", ans: Math.PI / 3, ansT: "\\frac{\\pi}{3}" },
          { fn: "asin", x: "-1/2", xT: "-\\frac{1}{2}", ans: -Math.PI / 6, ansT: "-\\frac{\\pi}{6}" },
          { fn: "acos", x: "-sqrt(2)/2", xT: "-\\frac{\\sqrt{2}}{2}", ans: (3 * Math.PI) / 4, ansT: "\\frac{3\\pi}{4}" },
          { fn: "acos", x: "-1/2", xT: "-\\frac{1}{2}", ans: (2 * Math.PI) / 3, ansT: "\\frac{2\\pi}{3}" },
          { fn: "atan", x: "-sqrt(3)", xT: "-\\sqrt{3}", ans: -Math.PI / 3, ansT: "-\\frac{\\pi}{3}" },
          { fn: "atan", x: "1", xT: "1", ans: Math.PI / 4, ansT: "\\frac{\\pi}{4}" },
          { fn: "asin", x: "pi", xT: "\\pi", ans: "undefined", ansT: "\\text{undefined}" },
          { fn: "acos", x: "2", xT: "2", ans: "undefined", ansT: "\\text{undefined}" }
        ];
        const pool = diff === "easy" ? bank.slice(0, 6) : bank;
        const item = pick(pool);
        const fnTex = item.fn === "asin" ? "\\sin^{-1}" : item.fn === "acos" ? "\\cos^{-1}" : "\\tan^{-1}";
        return base({
          prompt: `Find the exact value in radians (or type \`undefined\`): $$${fnTex}\\left(${item.xT}\\right)$$`,
          promptClean: `Evaluate $${fnTex}\\left(${item.xT}\\right)$ in radians (or write undefined).`,
          inputType: "number",
          allowUndefined: true,
          fields: [{ key: "ans", label: "Exact angle in radians (or 'undefined')", placeholder: "Exact multiple of pi, or 'undefined'", fmt: "number", expected: item.ans }],
          answerTex: item.ansT,
          hint: `Check domain $[-1,1]$ for $\\sin^{-1}/\\cos^{-1}$, and obey restricted ranges: $\\sin^{-1} \\in [-\\frac{\\pi}{2},\\frac{\\pi}{2}]$, $\\cos^{-1} \\in [0,\\pi]$, $\\tan^{-1} \\in (-\\frac{\\pi}{2},\\frac{\\pi}{2})$.`,
          solution: item.ans === "undefined"
            ? `$${item.xT}$ is outside $[-1, 1]$, so $${fnTex}(${item.xT})$ is **undefined**.`
            : `Within the restricted range, $${fnTex}\\left(${item.xT}\\right) = ${item.ansT}$.`,
          docKey: "trig-inverse",
          workspaceLink: { mode: "trig", state: { tab: "inverse", invFn: item.fn, invIn: item.x } }
        });
      }

      case "c6_sumdiff": {
        const angles = diff === "easy" ? [15, 75] : [15, 75, 105, 165, 195, 255];
        const angleDeg = pick(angles);
        const fn = pick(diff === "easy" ? ["sin", "cos"] : ["sin", "cos", "tan"]);
        const res = analyzeAnalyticTrig("sumdiff", { angleDeg, fn });
        const rad = (angleDeg * Math.PI) / 180;
        const expVal = fn === "sin" ? Math.sin(rad) : fn === "cos" ? Math.cos(rad) : Math.tan(rad);
        return base({
          prompt: `Use a sum or difference identity to find the exact value of $$\\${fn}\\left(${diff === "hard" || diff === "extreme" ? res.radTex : `${angleDeg}^\\circ`}\\right)$$`,
          promptClean: `Find the exact value of $\\${fn}(${diff === "hard" || diff === "extreme" ? res.radTex : `${angleDeg}^\\circ`})$.`,
          inputType: "number",
          fields: [{ key: "ans", label: "Exact value (use sqrt)", placeholder: "Exact radical expression using sqrt(...)", fmt: "number", expected: expVal }],
          answerTex: res.ansTex,
          hint: `Split $${angleDeg}^\\circ$ into two special angles (e.g. $45^\\circ \\pm 30^\\circ$ or $210^\\circ + 45^\\circ$).`,
          solution: res.steps.map((s) => `${s.title}: $${s.tex}$`).join(" → "),
          docKey: "atrig-sumdiff",
          workspaceLink: { mode: "analytic", state: { kind: "sumdiff", angleDeg, fn } }
        });
      }

      case "c6_aux_double": {
        if (diff === "easy" || (diff === "normal" && Math.random() < 0.5)) {
          // Prof. Zheng §6.2 Slide 10: A sin x + B cos x = k sin(x + alpha) -> find k
          const triples = [[3, 4, 5], [5, -12, 13], [8, 15, 17], [-3, 4, 5], [1, 1, Math.SQRT2], [1, -Math.sqrt(3), 2]];
          const t = pick(triples.slice(0, 4));
          const res = analyzeAnalyticTrig("aux", { A: t[0], B: t[1] });
          return base({
            prompt: `When $${res.exprTex}$ is rewritten as $k\\sin(x + \\alpha)$ with $k > 0$, find the exact amplitude $k$ and $\\cos\\alpha$.`,
            promptClean: `Rewrite $${res.exprTex}$ as $k\\sin(x + \\alpha)$ ($k > 0$) and give $k$ and $\\cos\\alpha$.`,
            inputType: "number",
            fields: [
              { key: "k", label: "Amplitude k", placeholder: "Exact positive value", fmt: "number", expected: t[2] },
              { key: "ca", label: "cos(α) = A/k", placeholder: "Exact fraction", fmt: "number", expected: t[0] / t[2] }
            ],
            answerTex: `k = ${t[2]}, \\quad \\cos\\alpha = ${new Frac(t[0], t[2]).tex()}`,
            hint: `Use $k = \\sqrt{A^2 + B^2}$, $\\cos\\alpha = A/k$, and $\\sin\\alpha = B/k$.`,
            solution: `$k = \\sqrt{(${t[0]})^2 + (${t[1]})^2} = ${t[2]}$ and $\\cos\\alpha = ${new Frac(t[0], t[2]).tex()}$.`,
            docKey: "atrig-sumdiff",
            workspaceLink: { mode: "analytic", state: { kind: "aux", A: t[0], B: t[1] } }
          });
        }
        // Double-angle sin(2t), cos(2t) given sin(t) & quadrant
        const pyth = pick([[3, 5, 2], [4, 5, 3], [5, 13, 2], [12, 13, 4]]);
        const res = analyzeAnalyticTrig("doublehalf", { num: pyth[0], den: pyth[1], quad: pyth[2] });
        const sinSign = (pyth[2] === 1 || pyth[2] === 2) ? 1 : -1;
        const cosSign = (pyth[2] === 1 || pyth[2] === 4) ? 1 : -1;
        const sVal = (sinSign * pyth[0]) / pyth[1];
        const cVal = (cosSign * Math.sqrt(pyth[1] * pyth[1] - pyth[0] * pyth[0])) / pyth[1];
        return base({
          prompt: `Given $\\sin\\theta = ${res.sinTex}$ with $\\theta$ in **Quadrant ${pyth[2]}**, find exact values of $\\sin 2\\theta$ and $\\cos 2\\theta$.`,
          promptClean: `Given $\\sin\\theta = ${res.sinTex}$ in Quadrant ${pyth[2]}, compute $\\sin 2\\theta$ and $\\cos 2\\theta$.`,
          inputType: "number",
          fields: [
            { key: "s2", label: "sin(2θ)", placeholder: "Exact fraction", fmt: "number", expected: 2 * sVal * cVal },
            { key: "c2", label: "cos(2θ)", placeholder: "Exact fraction", fmt: "number", expected: 1 - 2 * sVal * sVal }
          ],
          answerTex: `\\sin 2\\theta = ${res.sin2Tex}, \\quad \\cos 2\\theta = ${res.cos2Tex}`,
          hint: `First determine the sign of $\\cos\\theta$ in Quadrant ${pyth[2]}, then apply $\\sin 2\\theta = 2\\sin\\theta\\cos\\theta$ and $\\cos 2\\theta = 1 - 2\\sin^2\\theta$.`,
          solution: `$\\cos\\theta = ${res.cosTex}$, so $\\sin 2\\theta = ${res.sin2Tex}$ and $\\cos 2\\theta = ${res.cos2Tex}$.`,
          docKey: "atrig-doublehalf",
          workspaceLink: { mode: "analytic", state: { kind: "doublehalf", num: pyth[0], den: pyth[1], quad: pyth[2] } }
        });
      }

      case "c6_trigeq": {
        const bank = {
          easy: [
            { eq: "2\\sin x - 1 = 0", ans: [Math.PI / 6, (5 * Math.PI) / 6], ansT: "\\left\\{\\frac{\\pi}{6},\\; \\frac{5\\pi}{6}\\right\\}", id: "mult_sin" },
            { eq: "2\\cos x + \\sqrt{3} = 0", ans: [(5 * Math.PI) / 6, (7 * Math.PI) / 6], ansT: "\\left\\{\\frac{5\\pi}{6},\\; \\frac{7\\pi}{6}\\right\\}", id: "quad_cos" }
          ],
          normal: [
            { eq: "2\\sin(2x) - \\sqrt{3} = 0", ans: [Math.PI / 6, Math.PI / 3, (7 * Math.PI) / 6, (4 * Math.PI) / 3], ansT: "\\left\\{\\frac{\\pi}{6},\\; \\frac{\\pi}{3},\\; \\frac{7\\pi}{6},\\; \\frac{4\\pi}{3}\\right\\}", id: "mult_sin" },
            { eq: "2\\cos^2 x - \\cos x - 1 = 0", ans: [0, (2 * Math.PI) / 3, (4 * Math.PI) / 3], ansT: "\\left\\{0,\\; \\frac{2\\pi}{3},\\; \\frac{4\\pi}{3}\\right\\}", id: "quad_cos" }
          ],
          hard: [
            { eq: "\\tan x\\sin^2 x = \\tan x", ans: [0, Math.PI], ansT: "\\{0,\\; \\pi\\}", id: "factor_trap" },
            { eq: "\\sin\\left(\\frac{x}{2}\\right) + 1 = 0", ans: [], ansT: "\\emptyset", id: "half_sin" }
          ],
          extreme: [
            { eq: "\\tan x\\sin^2 x = \\tan x", ans: [0, Math.PI], ansT: "\\{0,\\; \\pi\\}", id: "factor_trap" },
            { eq: "2\\sin(2x) - \\sqrt{3} = 0", ans: [Math.PI / 6, Math.PI / 3, (7 * Math.PI) / 6, (4 * Math.PI) / 3], ansT: "\\left\\{\\frac{\\pi}{6},\\; \\frac{\\pi}{3},\\; \\frac{7\\pi}{6},\\; \\frac{4\\pi}{3}\\right\\}", id: "mult_sin" }
          ]
        };
        const item = pick(bank[diff]);
        return base({
          prompt: `Solve the trigonometric equation over the interval $[0, 2\\pi)$: $$${item.eq}$$`,
          promptClean: `Solve $${item.eq}$ on $[0, 2\\pi)$.`,
          inputType: "set",
          fields: [{ key: "ans", label: "Solutions in [0, 2π) (comma-separated, use pi or 'no solution')", placeholder: "Comma-separated multiples of pi, or 'no solution'", fmt: "set", expected: item.ans }],
          answerTex: item.ansT,
          hint: `For multiple angles $kx$, divide the general $+2n\\pi$ term by $k$ too. Never divide out a trig factor that could be $0$, and check domain exclusions for $\\tan x$.`,
          solution: `On $[0, 2\\pi)$, the exact solution set is $${item.ansT}$.`,
          docKey: "atrig-equations",
          workspaceLink: { mode: "analytic", state: { kind: "trigeq", eqId: item.id } }
        });
      }

      default:
        return generateQuestion("c1_complex", diff);
    }
  }

  function generateExam({ topicSubtypes = null, count = 10, difficulty = "normal" }) {
    const safeCount = Math.max(1, Math.min(30, Math.trunc(Number(count) || 10)));
    const diff = normDiff(difficulty);
    let pool = [];
    if (Array.isArray(topicSubtypes) && topicSubtypes.length) {
      pool = topicSubtypes.filter((id) => DRILL_TOPICS.some((t) => t.id === id));
    }
    if (!pool.length) pool = DRILL_TOPICS.map((t) => t.id);

    const qs = [];
    const usedPrompts = new Set();
    const usedVariants = new Set();
    // Shuffle pool order so topics spread evenly
    const shuffled = pool.slice().sort(() => Math.random() - 0.5);
    for (let i = 0; i < safeCount; i++) {
      const subId = shuffled[i % shuffled.length];
      let chosen = null;
      // Prefer an unseen (subId, variant) and unseen prompt to guarantee variety
      for (let attempt = 0; attempt < 18; attempt++) {
        const cand = generateQuestion(subId, diff);
        const vKey = cand.variant ? `${subId}:${cand.variant}` : null;
        if (!usedPrompts.has(cand.prompt) && (!vKey || !usedVariants.has(vKey))) {
          chosen = cand;
          break;
        }
        if (!chosen && !usedPrompts.has(cand.prompt)) chosen = cand;
      }
      if (!chosen) chosen = generateQuestion(subId, diff);
      usedPrompts.add(chosen.prompt);
      if (chosen.variant) usedVariants.add(`${subId}:${chosen.variant}`);
      qs.push(chosen);
    }
    return qs;
  }

  // =========================================================================
  // 13. DESMOS-STYLE FREE EXPRESSION PARSER, COMPILER & ANALYZER
  // =========================================================================
  const KNOWN_FUNCS = [
    "arcsin", "arccos", "arctan", "asinh", "acosh", "atanh",
    "sinh", "cosh", "tanh", "asin", "acos", "atan",
    "sqrt", "cbrt", "floor", "ceil", "round", "sign", "log10", "log2",
    "sin", "cos", "tan", "csc", "sec", "cot", "abs", "exp", "log", "ln"
  ];

  function preprocessExprRaw(raw) {
    return String(raw || "")
      .replace(/−|–|—/g, "-")
      .replace(/×|·/g, "*")
      .replace(/÷/g, "/")
      .replace(/π/g, "pi")
      .replace(/√/g, "sqrt")
      .replace(/²/g, "^2")
      .replace(/³/g, "^3")
      .replace(/⁴/g, "^4")
      .replace(/ˣ/g, "^x")
      .trim();
  }

  function tokenizeMathExpr(src, definedFnNames = new Set()) {
    const tokens = [];
    let i = 0;
    const n = src.length;
    while (i < n) {
      const ch = src[i];
      if (/\s/.test(ch)) { i++; continue; }
      if (/[0-9.]/.test(ch)) {
        let j = i;
        let seenDot = false;
        while (j < n && (/[0-9]/.test(src[j]) || (!seenDot && src[j] === "."))) {
          if (src[j] === ".") seenDot = true;
          j++;
        }
        const numStr = src.slice(i, j);
        if (numStr === ".") return { error: "Unexpected decimal point." };
        tokens.push({ type: "num", val: Number(numStr), raw: numStr });
        i = j;
        continue;
      }
      if ("+-*/^(),|".includes(ch)) {
        tokens.push({ type: "op", val: ch });
        i++;
        continue;
      }
      if (ch === "'") {
        tokens.push({ type: "prime", val: "'" });
        i++;
        continue;
      }
      if (/[a-zA-Z]/.test(ch)) {
        const logBaseM = src.slice(i).match(/^log_([0-9]+(?:\.[0-9]+)?|[a-zA-Z])\s*(?=\()/i);
        if (logBaseM) {
          tokens.push({ type: "fn", val: "logbase", base: logBaseM[1] });
          i += logBaseM[0].length;
          continue;
        }
        const rest = src.slice(i);
        const restLow = rest.toLowerCase();
        if (restLow.startsWith("pi") && !/[a-z]/i.test(rest[2] || "")) {
          tokens.push({ type: "const", val: "pi" });
          i += 2;
          continue;
        }
        if (restLow.startsWith("tau") && !/[a-z]/i.test(rest[3] || "")) {
          tokens.push({ type: "const", val: "tau" });
          i += 3;
          continue;
        }
        let matchedFn = null;
        for (const fn of KNOWN_FUNCS) {
          if (restLow.startsWith(fn)) {
            const nextCh = rest[fn.length] || "";
            if (nextCh === "" || nextCh === "(" || nextCh === " " || /[0-9x\-\|]/i.test(nextCh) || nextCh === "^") {
              matchedFn = fn;
              break;
            }
          }
        }
        if (matchedFn) {
          tokens.push({ type: "fn", val: matchedFn });
          i += matchedFn.length;
          continue;
        }
        if (ch === "e" && !definedFnNames.has("e")) {
          tokens.push({ type: "const", val: "e" });
        } else {
          tokens.push({ type: "id", val: ch });
        }
        i++;
        continue;
      }
      return { error: `Unexpected character "${ch}".` };
    }
    return { tokens };
  }

  function parseMathAST(src, definedFnNames = new Set()) {
    const tkRes = tokenizeMathExpr(src, definedFnNames);
    if (tkRes.error) return { error: tkRes.error };
    const tokens = tkRes.tokens;
    if (!tokens.length) return { empty: true };
    let pos = 0;
    const peek = (k = 0) => tokens[pos + k] || null;
    const eat = () => tokens[pos++];

    function startsPrimary(t) {
      if (!t) return false;
      return t.type === "num" || t.type === "id" || t.type === "const" || t.type === "fn" || (t.type === "op" && t.val === "(");
    }

    let absDepth = 0;
    function parseAdd() {
      let left = parseMul();
      if (!left) return null;
      while (peek() && peek().type === "op" && (peek().val === "+" || peek().val === "-")) {
        const op = eat().val;
        const right = parseMul();
        if (!right) return null;
        left = { type: "bin", op, left, right };
      }
      return left;
    }

    function parseMul() {
      let left = parseUnary();
      if (!left) return null;
      while (peek()) {
        const t = peek();
        if (t.type === "op" && (t.val === "*" || t.val === "/")) {
          const op = eat().val;
          const right = parseUnary();
          if (!right) return null;
          left = { type: "bin", op, left, right };
        } else if (startsPrimary(t) || (t.type === "op" && t.val === "|" && absDepth === 0)) {
          const right = parsePow();
          if (!right) return null;
          left = { type: "bin", op: "*", implicit: true, left, right };
        } else {
          break;
        }
      }
      return left;
    }

    function parseUnary() {
      const t = peek();
      if (t && t.type === "op" && (t.val === "+" || t.val === "-")) {
        const op = eat().val;
        const arg = parseUnary();
        if (!arg) return null;
        return op === "-" ? { type: "neg", arg } : arg;
      }
      return parsePow();
    }

    function parsePow() {
      let base = parsePrimary();
      if (!base) return null;
      if (peek() && peek().type === "op" && peek().val === "^") {
        eat();
        const exp = parseUnary();
        if (!exp) return null;
        return { type: "bin", op: "^", left: base, right: exp };
      }
      return base;
    }

    function parsePrimary() {
      const t = peek();
      if (!t) return null;
      if (t.type === "num") { eat(); return { type: "num", val: t.val, raw: t.raw }; }
      if (t.type === "const") { eat(); return { type: "const", val: t.val }; }
      if (t.type === "op" && t.val === "(") {
        eat();
        const inner = parseAdd();
        if (!inner || !peek() || peek().type !== "op" || peek().val !== ")") return null;
        eat();
        return { type: "paren", arg: inner };
      }
      if (t.type === "op" && t.val === "|") {
        eat();
        absDepth++;
        const inner = parseAdd();
        absDepth--;
        if (!inner || !peek() || peek().type !== "op" || peek().val !== "|") return null;
        eat();
        return { type: "call", name: "abs", barStyle: true, arg: inner };
      }
      if (t.type === "fn") {
        eat();
        let fnPow = null;
        if (peek() && peek().type === "op" && peek().val === "^") {
          eat();
          fnPow = parsePrimary();
          if (!fnPow) return null;
        }
        let arg = null;
        if (peek() && peek().type === "op" && peek().val === "(") {
          eat();
          arg = parseAdd();
          if (!arg || !peek() || peek().type !== "op" || peek().val !== ")") return null;
          eat();
        } else {
          arg = parsePow();
          if (!arg) return null;
        }
        const callNode = { type: "call", name: t.val, base: t.base || null, arg };
        return fnPow ? { type: "bin", op: "^", left: callNode, right: fnPow } : callNode;
      }
      if (t.type === "id") {
        eat();
        let derivOrder = 0;
        while (peek() && peek().type === "prime") { eat(); derivOrder++; }
        if (definedFnNames.has(t.val) && peek() && peek().type === "op" && peek().val === "(") {
          eat();
          const arg = parseAdd();
          if (!arg || !peek() || peek().type !== "op" || peek().val !== ")") return null;
          eat();
          return { type: "usercall", name: t.val, derivOrder, arg };
        }
        if (derivOrder > 0) return null;
        return { type: "var", name: t.val };
      }
      return null;
    }

    const ast = parseAdd();
    if (!ast || pos !== tokens.length) return { error: "Check parentheses or syntax." };
    return { ast };
  }

  function collectFreeParams(ast, out = new Set()) {
    if (!ast) return out;
    if (ast.type === "var" && ast.name !== "x") out.add(ast.name);
    if (ast.left) collectFreeParams(ast.left, out);
    if (ast.right) collectFreeParams(ast.right, out);
    if (ast.arg) collectFreeParams(ast.arg, out);
    return out;
  }

  function evalAST(ast, x, params, fnMap) {
    if (!ast) return NaN;
    switch (ast.type) {
      case "num": return ast.val;
      case "const":
        if (ast.val === "pi") return Math.PI;
        if (ast.val === "tau") return Math.PI * 2;
        if (ast.val === "e") return Math.E;
        return NaN;
      case "var":
        if (ast.name === "x") return x;
        return params && Object.prototype.hasOwnProperty.call(params, ast.name) ? Number(params[ast.name]) : 1;
      case "paren": return evalAST(ast.arg, x, params, fnMap);
      case "neg": return -evalAST(ast.arg, x, params, fnMap);
      case "bin": {
        const l = evalAST(ast.left, x, params, fnMap);
        const r = evalAST(ast.right, x, params, fnMap);
        if (ast.op === "+") return l + r;
        if (ast.op === "-") return l - r;
        if (ast.op === "*") return l * r;
        if (ast.op === "/") return Math.abs(r) < 1e-12 ? NaN : l / r;
        if (ast.op === "^") {
          if (l < 0 && !Number.isInteger(r)) {
            const inv = 1 / r;
            if (Math.abs(inv - Math.round(inv)) < 1e-9 && Math.abs(Math.round(inv)) % 2 === 1) {
              return -Math.pow(-l, r);
            }
          }
          return Math.pow(l, r);
        }
        return NaN;
      }
      case "call": {
        const v = evalAST(ast.arg, x, params, fnMap);
        switch (ast.name) {
          case "sin": return Math.sin(v);
          case "cos": return Math.cos(v);
          case "tan": { const c = Math.cos(v); return Math.abs(c) < 1e-9 ? NaN : Math.sin(v) / c; }
          case "csc": { const s = Math.sin(v); return Math.abs(s) < 1e-9 ? NaN : 1 / s; }
          case "sec": { const c = Math.cos(v); return Math.abs(c) < 1e-9 ? NaN : 1 / c; }
          case "cot": { const s = Math.sin(v); return Math.abs(s) < 1e-9 ? NaN : Math.cos(v) / s; }
          case "asin": case "arcsin": return Math.asin(v);
          case "acos": case "arccos": return Math.acos(v);
          case "atan": case "arctan": return Math.atan(v);
          case "sinh": return Math.sinh(v);
          case "cosh": return Math.cosh(v);
          case "tanh": return Math.tanh(v);
          case "asinh": return Math.asinh(v);
          case "acosh": return Math.acosh(v);
          case "atanh": return Math.atanh(v);
          case "sqrt": return v < -1e-12 ? NaN : Math.sqrt(Math.max(0, v));
          case "cbrt": return Math.cbrt(v);
          case "abs": return Math.abs(v);
          case "ln": return v <= 0 ? NaN : Math.log(v);
          case "log": case "log10": return v <= 0 ? NaN : Math.log10(v);
          case "log2": return v <= 0 ? NaN : Math.log2(v);
          case "logbase": {
            const b = Number(ast.base) || (params && Number(params[ast.base])) || 2;
            return (v <= 0 || b <= 0 || Math.abs(b - 1) < 1e-9) ? NaN : Math.log(v) / Math.log(b);
          }
          case "exp": return Math.exp(v);
          case "floor": return Math.floor(v);
          case "ceil": return Math.ceil(v);
          case "round": return Math.round(v);
          case "sign": return Math.sign(v);
          default: return NaN;
        }
      }
      case "usercall": {
        const fn = fnMap && fnMap[ast.name];
        if (!fn) return NaN;
        const v = evalAST(ast.arg, x, params, fnMap);
        if (!Number.isFinite(v)) return NaN;
        if (ast.derivOrder === 0) return fn(v);
        if (ast.derivOrder === 1) {
          const h = 1e-5;
          return (fn(v + h) - fn(v - h)) / (2 * h);
        }
        const h = 1e-3;
        return (fn(v + h) - 2 * fn(v) + fn(v - h)) / (h * h);
      }
      default: return NaN;
    }
  }

  function astToTex(ast) {
    if (!ast) return "";
    switch (ast.type) {
      case "num": return ast.raw;
      case "const": return ast.val === "pi" ? "\\pi" : ast.val === "tau" ? "2\\pi" : "e";
      case "var": return ast.name;
      case "paren": return `\\left(${astToTex(ast.arg)}\\right)`;
      case "neg": return `-${astToTex(ast.arg)}`;
      case "bin": {
        if (ast.op === "/") {
          if (ast.left.type === "neg") {
            const l = ast.left.arg.type === "paren" ? astToTex(ast.left.arg.arg) : astToTex(ast.left.arg);
            const r = ast.right.type === "paren" ? astToTex(ast.right.arg) : astToTex(ast.right);
            return `-\\frac{${l}}{${r}}`;
          }
          const l = ast.left.type === "paren" ? astToTex(ast.left.arg) : astToTex(ast.left);
          const r = ast.right.type === "paren" ? astToTex(ast.right.arg) : astToTex(ast.right);
          return `\\frac{${l}}{${r}}`;
        }
        if (ast.op === "^") {
          const l = astToTex(ast.left);
          const r = ast.right.type === "paren" ? astToTex(ast.right.arg) : astToTex(ast.right);
          return `${l}^{${r}}`;
        }
        if (ast.op === "*") {
          const l = astToTex(ast.left);
          const r = astToTex(ast.right);
          if (ast.implicit) return `${l}${r}`;
          return `${l} \\cdot ${r}`;
        }
        return `${astToTex(ast.left)} ${ast.op} ${astToTex(ast.right)}`;
      }
      case "call": {
        const inner = astToTex(ast.arg);
        if (ast.name === "sqrt") return `\\sqrt{${inner}}`;
        if (ast.name === "cbrt") return `\\sqrt[3]{${inner}}`;
        if (ast.name === "abs") return `\\left|${inner}\\right|`;
        if (ast.name === "floor") return `\\lfloor ${inner} \\rfloor`;
        if (ast.name === "ceil") return `\\lceil ${inner} \\rceil`;
        if (ast.name === "log2") return `\\log_2\\left(${inner}\\right)`;
        if (ast.name === "logbase") return `\\log_{${ast.base}}\\left(${inner}\\right)`;
        if (ast.name === "asin" || ast.name === "arcsin") return `\\sin^{-1}\\left(${inner}\\right)`;
        if (ast.name === "acos" || ast.name === "arccos") return `\\cos^{-1}\\left(${inner}\\right)`;
        if (ast.name === "atan" || ast.name === "arctan") return `\\tan^{-1}\\left(${inner}\\right)`;
        return `\\${ast.name}\\left(${inner}\\right)`;
      }
      case "usercall": {
        const primes = "'".repeat(ast.derivOrder || 0);
        return `${ast.name}${primes}\\left(${astToTex(ast.arg)}\\right)`;
      }
      default: return "";
    }
  }

  function compileExpressionList(items, globalParams = {}) {
    const definedFns = new Set();
    const fnMap = {};
    const freeParams = new Set();
    const compiled = [];

    const parsedMeta = items.map((item) => {
      const cleaned = preprocessExprRaw(item.raw);
      if (!cleaned) return { item, empty: true };
      const fnDef = cleaned.match(/^([a-zA-Z])\s*\(\s*x\s*\)\s*=\s*(.+)$/);
      if (fnDef) {
        definedFns.add(fnDef[1]);
        return { item, fnName: fnDef[1], body: fnDef[2].trim(), lhsTex: `${fnDef[1]}(x)` };
      }
      const yDef = cleaned.match(/^y\s*=\s*(.+)$/i);
      if (yDef) return { item, fnName: null, body: yDef[1].trim(), lhsTex: "y" };
      return { item, fnName: null, body: cleaned, lhsTex: null };
    });

    for (const meta of parsedMeta) {
      if (meta.empty) {
        compiled.push({ id: meta.item.id, raw: meta.item.raw, visible: meta.item.visible, colorIdx: meta.item.colorIdx, empty: true });
        continue;
      }
      const parsed = parseMathAST(meta.body, definedFns);
      if (parsed.error || parsed.empty) {
        compiled.push({
          id: meta.item.id, raw: meta.item.raw, visible: meta.item.visible, colorIdx: meta.item.colorIdx,
          error: parsed.error || "Enter an expression"
        });
        continue;
      }
      const localParams = collectFreeParams(parsed.ast, new Set());
      localParams.forEach((p) => { if (!definedFns.has(p)) freeParams.add(p); });
      const ast = parsed.ast;
      const evalFn = (x) => {
        try {
          const y = evalAST(ast, x, globalParams, fnMap);
          return Number.isFinite(y) ? y : NaN;
        } catch (_) { return NaN; }
      };
      if (meta.fnName) fnMap[meta.fnName] = evalFn;
      const bodyTex = astToTex(ast);
      const tex = meta.lhsTex ? `${meta.lhsTex} = ${bodyTex}` : bodyTex;
      compiled.push({
        id: meta.item.id, raw: meta.item.raw, visible: meta.item.visible, colorIdx: meta.item.colorIdx,
        fnName: meta.fnName, lhsTex: meta.lhsTex || "y", bodyTex, tex, ast,
        params: Array.from(localParams).filter((p) => !definedFns.has(p)),
        evalFn
      });
    }
    return { compiled, freeParams: Array.from(freeParams).sort() };
  }

  function findKeyPointsInView(compiledList, xMin, xMax, yMin, yMax) {
    const points = [];
    const spanX = xMax - xMin;
    const spanY = yMax - yMin;
    const N = 260;
    const dx = spanX / N;
    const eps = spanX * 1e-6;

    const addUnique = (pt) => {
      if (!Number.isFinite(pt.x) || !Number.isFinite(pt.y)) return;
      if (pt.x < xMin - spanX * 0.02 || pt.x > xMax + spanX * 0.02) return;
      if (pt.y < yMin - spanY * 0.05 || pt.y > yMax + spanY * 0.05) return;
      const snapZero = (v) => Math.abs(v) < Math.max(spanX, spanY) * 1e-5 ? 0 : v;
      pt.x = snapZero(pt.x);
      pt.y = snapZero(pt.y);
      const dup = points.some((p) => Math.abs(p.x - pt.x) < spanX * 0.015 && Math.abs(p.y - pt.y) < spanY * 0.02);
      if (!dup) points.push(pt);
    };

    const bisect = (fn, a, b) => {
      let fa = fn(a), fb = fn(b);
      if (!Number.isFinite(fa) || !Number.isFinite(fb)) return null;
      if (Math.abs(fa) < 1e-9) return a;
      if (Math.abs(fb) < 1e-9) return b;
      if (fa * fb > 0) return null;
      for (let k = 0; k < 28; k++) {
        const m = (a + b) / 2;
        const fm = fn(m);
        if (!Number.isFinite(fm)) return null;
        if (Math.abs(fm) < 1e-9 || (b - a) < eps) return m;
        if (fa * fm <= 0) { b = m; fb = fm; } else { a = m; fa = fm; }
      }
      return (a + b) / 2;
    };

    const visible = compiledList.filter((c) => c.visible && c.evalFn);
    for (const c of visible) {
      const f = c.evalFn;
      if (xMin <= 0 && xMax >= 0) {
        const y0 = f(0);
        if (Number.isFinite(y0)) addUnique({ x: 0, y: y0, kind: "y-intercept", exprId: c.id });
      }
      let prevX = xMin, prevY = f(xMin), prevPrevY = NaN;
      for (let i = 1; i <= N; i++) {
        const cx = xMin + i * dx;
        const cy = f(cx);
        if (Number.isFinite(prevY) && Number.isFinite(cy) && Math.abs(cy - prevY) < spanY * 0.6) {
          if (prevY * cy <= 0) {
            const rx = bisect(f, prevX, cx);
            if (rx !== null && Math.abs(f(rx)) < spanY * 0.05) {
              addUnique({ x: rx, y: 0, kind: "Zero", exprId: c.id });
            }
          }
          if (i >= 2 && Number.isFinite(prevPrevY) && Math.abs(prevY - prevPrevY) < spanY * 0.6) {
            const isMax = prevY > prevPrevY && prevY >= cy;
            const isMin = prevY < prevPrevY && prevY <= cy;
            if (isMax || isMin) {
              let lo = prevX - dx, hi = Math.min(xMax, cx + dx);
              const phi = 0.6180339887;
              for (let k = 0; k < 26; k++) {
                const m1 = hi - phi * (hi - lo);
                const m2 = lo + phi * (hi - lo);
                const v1 = f(m1), v2 = f(m2);
                if (!Number.isFinite(v1) || !Number.isFinite(v2)) break;
                if (isMax ? (v1 > v2) : (v1 < v2)) hi = m2; else lo = m1;
              }
              const ex = (lo + hi) / 2;
              const ey = f(ex);
              if (Number.isFinite(ey)) {
                addUnique({ x: ex, y: ey, kind: isMax ? "Local max" : "Local min", exprId: c.id });
                if (Math.abs(ey) < spanY * 0.004) addUnique({ x: ex, y: 0, kind: "Zero", exprId: c.id });
              }
            }
          }
        }
        prevPrevY = prevY;
        prevX = cx;
        prevY = cy;
      }
    }

    for (let a = 0; a < visible.length; a++) {
      for (let b = a + 1; b < visible.length; b++) {
        const diffFn = (x) => visible[a].evalFn(x) - visible[b].evalFn(x);
        let px = xMin, pd = diffFn(xMin);
        for (let i = 1; i <= N; i++) {
          const cx = xMin + i * dx;
          const cd = diffFn(cx);
          if (Number.isFinite(pd) && Number.isFinite(cd) && pd * cd <= 0 && Math.abs(cd - pd) < spanY * 0.6) {
            const ix = bisect(diffFn, px, cx);
            if (ix !== null) {
              const iy = visible[a].evalFn(ix);
              if (Number.isFinite(iy) && Math.abs(iy - visible[b].evalFn(ix)) < spanY * 0.02) {
                addUnique({ x: ix, y: iy, kind: "Intersection", exprId: visible[a].id });
              }
            }
          }
          px = cx;
          pd = cd;
        }
      }
    }
    return points;
  }

  function analyzeFreeExpression(compiledItem, x0 = 1, dqH = 0.5) {
    if (!compiledItem || !compiledItem.evalFn) return { error: "Enter a valid expression." };
    const f = compiledItem.evalFn;
    let evenOk = true, oddOk = true, validPairs = 0;
    const pts = [0.25, 0.5, 0.75, 1, 1.3, 1.7, 2.1, 2.7, 3.2, 4.1, 5.3];
    for (const t of pts) {
      const yp = f(t), ym = f(-t);
      if (Number.isFinite(yp) && Number.isFinite(ym)) {
        validPairs++;
        if (Math.abs(ym - yp) > 1e-5 * (1 + Math.abs(yp))) evenOk = false;
        if (Math.abs(ym + yp) > 1e-5 * (1 + Math.abs(yp))) oddOk = false;
      } else if (Number.isFinite(yp) !== Number.isFinite(ym)) {
        evenOk = false;
        oddOk = false;
      }
    }
    const symmetry = validPairs >= 3 && evenOk ? "Even" : validPairs >= 3 && oddOk ? "Odd" : "Neither";
    const symDetail = symmetry === "Even" ? "Symmetric about y-axis"
      : symmetry === "Odd" ? "Symmetric about origin"
        : "No y-axis or origin symmetry";

    const dh = Math.abs(Number(dqH)) < 0.005 ? 0.01 : Number(dqH);
    const y0 = f(x0);
    const y1 = f(x0 + dh);
    const secantSlope = (Number.isFinite(y0) && Number.isFinite(y1)) ? (y1 - y0) / dh : NaN;
    const eps = 1e-5;
    let tangentEst = NaN;
    if (Number.isFinite(y0)) {
      const fp = f(x0 + eps), fm = f(x0 - eps);
      if (Number.isFinite(fp) && Number.isFinite(fm)) {
        const dR = (fp - y0) / eps;
        const dL = (y0 - fm) / eps;
        const cand = (fp - fm) / (2 * eps);
        if (Math.abs(cand) < 1e5 && Math.abs(dR - dL) <= 0.1 * (1 + Math.abs(cand))) {
          tangentEst = cand;
        }
      }
    }
    const dqTable = [1, 0.1, 0.01, 0.001].map((hStep) => ({
      h: hStep,
      slope: (f(x0 + hStep) - y0) / hStep
    }));
    const yInt = f(0);
    return { symmetry, symDetail, x0, dh, y0, y1, secantSlope, tangentEst, dqTable, yInt };
  }

  // Format a detected real number cleanly as integer, simple fraction, pi-fraction, or clean decimal
  function formatDetectedNumTex(val, allowPi = false) {
    if (!Number.isFinite(val)) return val > 0 ? "\\infty" : "-\\infty";
    if (Math.abs(val) < 1e-5) return "0";
    // Integer check
    const rInt = Math.round(val);
    if (Math.abs(val - rInt) < 1e-4) return String(rInt);
    // Clean π-multiple check
    if (allowPi) {
      for (const den of [1, 2, 3, 4, 6, 8, 12]) {
        const k = Math.round((val / Math.PI) * den);
        if (k !== 0 && Math.abs(val - (k * Math.PI) / den) < 1e-4) {
          return formatPiFracTex(k, den);
        }
      }
    }
    // Simple rational p/q (q <= 12)
    for (const den of [2, 3, 4, 5, 6, 8, 10, 12]) {
      const num = Math.round(val * den);
      if (num !== 0 && Math.abs(val - num / den) < 1e-4) {
        return new Frac(num, den).tex("exact");
      }
    }
    return formatNumberClean(val, 2);
  }

  function analyzePrecalcFunction(compiledItem, viewBounds = null) {
    if (!compiledItem || !compiledItem.evalFn) return { error: "Enter a valid expression." };
    const f = compiledItem.evalFn;

    // 1. Symmetry
    let evenOk = true, oddOk = true, validPairs = 0;
    const symPts = [0.25, 0.5, 0.75, 1, 1.3, 1.7, 2.1, 2.7, 3.2, 4.1, 5.3];
    for (const t of symPts) {
      const yp = f(t), ym = f(-t);
      if (Number.isFinite(yp) && Number.isFinite(ym)) {
        validPairs++;
        if (Math.abs(ym - yp) > 1e-4 * (1 + Math.abs(yp))) evenOk = false;
        if (Math.abs(ym + yp) > 1e-4 * (1 + Math.abs(yp))) oddOk = false;
      } else if (Number.isFinite(yp) !== Number.isFinite(ym)) {
        evenOk = false;
        oddOk = false;
      }
    }
    const symmetry = validPairs >= 3 && evenOk ? "Even" : validPairs >= 3 && oddOk ? "Odd" : "Neither";

    // Helper: detect true VA (diverges rapidly as x -> c, never triggers on smooth fast-growing curves like x^3 or 2^x)
    const isPoleAt = (c) => {
      const f0 = f(c);
      const near = [f(c - 1e-4), f(c + 1e-4)].filter(Number.isFinite);
      const mid = [f(c - 0.05), f(c + 0.05)].filter(Number.isFinite);
      if (!near.length) return false;
      const maxNear = Math.max(...near.map(Math.abs));
      const maxMid = mid.length ? Math.max(...mid.map(Math.abs)) : 0;
      if (!Number.isFinite(f0) && maxNear > 40 && maxNear > maxMid * 2.5) return true;
      if (maxNear > 80 && maxNear > Math.max(20, maxMid * 6)) return true;
      // Sign flip with dramatic blow-up near c
      if (near.length === 2 && near[0] * near[1] < 0 && Math.abs(near[0] - near[1]) > Math.max(80, maxMid * 8)) return true;
      return false;
    };

    // 2. Scan domain intervals, poles (VAs), and extrema across [-30, 30]
    const S_LO = -30, S_HI = 30, STEPS = 1200;
    const step = (S_HI - S_LO) / STEPS;
    const xs = [], ys = [];
    for (let i = 0; i <= STEPS; i++) {
      const x = S_LO + i * step;
      xs.push(x);
      ys.push(f(x));
    }

    const bisectBoundary = (defX, nanX) => {
      let a = defX, b = nanX;
      for (let k = 0; k < 30; k++) {
        const m = (a + b) / 2;
        if (Number.isFinite(f(m))) a = m; else b = m;
      }
      return (a + b) / 2;
    };

    const bisectPole = (a, b) => {
      const invF = (x) => { const y = f(x); return Number.isFinite(y) && Math.abs(y) > 1e-9 ? 1 / y : 0; };
      let fa = invF(a), fb = invF(b);
      if (fa * fb > 0) return (a + b) / 2;
      for (let k = 0; k < 30; k++) {
        const m = (a + b) / 2;
        const fm = invF(m);
        if (Math.abs(fm) < 1e-10) return m;
        if (fa * fm <= 0) { b = m; fb = fm; } else { a = m; fa = fm; }
      }
      return (a + b) / 2;
    };

    const poles = [];
    const addPole = (p) => {
      if (!Number.isFinite(p)) return;
      if (!poles.some((q) => Math.abs(q - p) < 0.08)) poles.push(p);
    };

    // Detect poles & NaN domain gaps
    const domainBounds = []; // { x, side: 'start'|'end', closed: bool }
    let prevDef = Number.isFinite(ys[0]);
    for (let i = 1; i <= STEPS; i++) {
      const curDef = Number.isFinite(ys[i]);
      if (prevDef && !curDef) {
        // Could be a pole right on grid point or true domain end
        const nextDef = i + 1 <= STEPS && Number.isFinite(ys[i + 1]);
        if (nextDef && isPoleAt(xs[i])) {
          addPole(xs[i]);
        } else {
          const b = bisectBoundary(xs[i - 1], xs[i]);
          if (isPoleAt(b)) addPole(b);
          else {
            const snapped = Math.abs(b - Math.round(b)) < 1e-3 ? Math.round(b) : b;
            domainBounds.push({ x: snapped, side: "end", closed: Number.isFinite(f(snapped)) });
          }
        }
      } else if (!prevDef && curDef) {
        const prevPrevDef = i - 2 >= 0 && Number.isFinite(ys[i - 2]);
        if (prevPrevDef && isPoleAt(xs[i - 1])) {
          addPole(xs[i - 1]);
        } else {
          const b = bisectBoundary(xs[i], xs[i - 1]);
          if (isPoleAt(b)) addPole(b);
          else {
            const snapped = Math.abs(b - Math.round(b)) < 1e-3 ? Math.round(b) : b;
            domainBounds.push({ x: snapped, side: "start", closed: Number.isFinite(f(snapped)) });
          }
        }
      } else if (prevDef && curDef) {
        // Sign flip across steep jump -> candidate vertical asymptote (never triggers on monotone smooth growth)
        if (ys[i] * ys[i - 1] < 0 && Math.abs(ys[i] - ys[i - 1]) > 20) {
          const p = bisectPole(xs[i - 1], xs[i]);
          if (isPoleAt(p)) addPole(p);
        }
      }
      prevDef = curDef;
    }

    // Refine poles near clean integers or pi-fractions
    const cleanPoles = poles.sort((a, b) => a - b).map((p) => {
      const ri = Math.round(p);
      if (Math.abs(p - ri) < 1e-3 && isPoleAt(ri)) return ri;
      for (const den of [2, 3, 4, 6]) {
        const k = Math.round((p / Math.PI) * den);
        const cand = (k * Math.PI) / den;
        if (Math.abs(p - cand) < 2e-3 && isPoleAt(cand)) return cand;
      }
      return p;
    });

    // 3. Period & Amplitude detection
    let periodVal = null;
    let periodTex = null;
    let amplitudeVal = null;
    let amplitudeTex = null;
    let isPeriodic = false;
    let periodicHasPoles = false;

    const finiteYs = ys.filter((v) => Number.isFinite(v) && Math.abs(v) < 1e4);
    const ySpread = finiteYs.length ? (Math.max(...finiteYs) - Math.min(...finiteYs)) : 0;

    if (ySpread > 1e-4) {
      const testXs = [-5.13, -3.71, -2.42, -1.17, -0.31, 0.43, 1.29, 2.67, 3.89, 5.21, 6.73, 8.11];
      const checkPeriod = (T) => {
        if (!Number.isFinite(T) || T < 0.08 || T > 40) return false;
        let okCount = 0;
        for (const x of testXs) {
          const y1 = f(x), y2 = f(x + T), y3 = f(x - T);
          if (!Number.isFinite(y1) || !Number.isFinite(y2) || !Number.isFinite(y3)) continue;
          if (Math.abs(y1) > 1e3 || Math.abs(y2) > 1e3) continue;
          const tol = 1e-3 * (1 + Math.abs(y1));
          if (Math.abs(y1 - y2) > tol || Math.abs(y1 - y3) > tol) return false;
          okCount++;
        }
        return okCount >= 8;
      };

      // Candidate periods: exact pi-rationals, clean integers/rationals, plus peak-to-peak distance
      const cands = [];
      for (const den of [1, 2, 3, 4, 6]) {
        for (const num of [1, 2, 3, 4, 6, 8]) {
          cands.push((num * Math.PI) / den);
        }
      }
      for (const n of [0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10, 12]) cands.push(n);
      // Also gather consecutive local-max spacing in [-15, 15]
      const peakXs = [];
      for (let i = 2; i < STEPS - 2; i++) {
        if (Math.abs(xs[i]) > 15) continue;
        if (Number.isFinite(ys[i - 1]) && Number.isFinite(ys[i]) && Number.isFinite(ys[i + 1])) {
          if (ys[i] > ys[i - 1] && ys[i] >= ys[i + 1] && Math.abs(ys[i] - ys[i - 1]) < 10) {
            peakXs.push(xs[i]);
          }
        }
      }
      for (let i = 1; i < Math.min(peakXs.length, 6); i++) {
        cands.push(peakXs[i] - peakXs[0]);
      }
      // Also pole spacing for tan/sec/csc/cot
      if (cleanPoles.length >= 2) {
        cands.push(cleanPoles[1] - cleanPoles[0]);
        if (cleanPoles.length >= 3) cands.push(cleanPoles[2] - cleanPoles[0]);
      }

      const validPeriods = cands
        .filter((T) => T >= 0.08 && T <= 40 && checkPeriod(T))
        .sort((a, b) => a - b);

      if (validPeriods.length) {
        // Pick smallest fundamental period
        let T = validPeriods[0];
        for (const div of [2, 3, 4]) {
          if (checkPeriod(T / div)) T = T / div;
        }
        isPeriodic = true;
        periodVal = T;
        periodTex = formatDetectedNumTex(T, true);
        // Sample 1 full period densely for amplitude & poles
        let pMin = Infinity, pMax = -Infinity;
        periodicHasPoles = cleanPoles.length >= 2;
        if (!periodicHasPoles) {
          for (let k = 0; k <= 400; k++) {
            const v = f((k / 400) * T);
            if (!Number.isFinite(v) || Math.abs(v) > 1e4) { periodicHasPoles = true; break; }
            if (v < pMin) pMin = v;
            if (v > pMax) pMax = v;
          }
        }
        if (!periodicHasPoles && Number.isFinite(pMin) && Number.isFinite(pMax)) {
          amplitudeVal = (pMax - pMin) / 2;
          amplitudeTex = formatDetectedNumTex(amplitudeVal, false);
        }
      }
    }

    // 4. End behavior & Horizontal asymptotes
    const analyzeTail = (sign) => {
      // Detect fast exponential blow-up (e.g. 2^x, e^x) before IEEE-754 overflow to Infinity
      const expProbes = [20, 40, 80, 160].map((v) => f(sign * v));
      if (Number.isFinite(expProbes[0]) && Number.isFinite(expProbes[1])) {
        if (expProbes[1] > 1e5 && (expProbes[2] > expProbes[1] * 10 || !Number.isFinite(expProbes[2]))) {
          return { kind: "inf", sign: 1, tex: "\\infty" };
        }
        if (expProbes[1] < -1e5 && (expProbes[2] < expProbes[1] * 10 || !Number.isFinite(expProbes[2]))) {
          return { kind: "inf", sign: -1, tex: "-\\infty" };
        }
      }
      // Check if defined out at large |x|
      const probes = [200, 1000, 1370, 5000, 7310].map((v) => f(sign * v));
      const finite = probes.filter(Number.isFinite);
      if (finite.length < 3) return { kind: "dne" };
      if (isPeriodic) return { kind: "osc" };
      // Check convergence (HA)
      const tail3 = [f(sign * 2000), f(sign * 4370), f(sign * 9130)];
      if (tail3.every(Number.isFinite)) {
        const spread = Math.max(...tail3) - Math.min(...tail3);
        if (spread < 2e-3 && Math.abs(tail3[2]) < 1e4) {
          const L = Math.abs(tail3[2]) < 1e-4 ? 0 : tail3[2];
          return { kind: "ha", val: L, tex: formatDetectedNumTex(L, false) };
        }
        if (tail3[2] > 50 && tail3[2] >= tail3[0] - 1) return { kind: "inf", sign: 1, tex: "\\infty" };
        if (tail3[2] < -50 && tail3[2] <= tail3[0] + 1) return { kind: "inf", sign: -1, tex: "-\\infty" };
        // Moderate growth like ln(x) or sqrt(x)
        const vBig = f(sign * 1e6), vSmall = f(sign * 1e3);
        if (Number.isFinite(vBig) && Number.isFinite(vSmall)) {
          if (vBig - vSmall > 1) return { kind: "inf", sign: 1, tex: "\\infty" };
          if (vBig - vSmall < -1) return { kind: "inf", sign: -1, tex: "-\\infty" };
          if (Math.abs(vBig - vSmall) < 5e-3) return { kind: "ha", val: vBig, tex: formatDetectedNumTex(vBig, false) };
        }
      }
      return { kind: "osc" };
    };

    const leftTail = analyzeTail(-1);
    const rightTail = analyzeTail(1);

    // Format Horizontal Asymptotes
    const has = [];
    if (leftTail.kind === "ha") has.push(leftTail.val);
    if (rightTail.kind === "ha" && !has.some((v) => Math.abs(v - rightTail.val) < 1e-2)) {
      has.push(rightTail.val);
    }

    // Check open domain boundaries for one-sided logarithmic / reciprocal VAs (e.g. ln(x - 1) at x = 1)
    const oneSidedVAs = [];
    let boundPosInf = false, boundNegInf = false;
    for (const b of domainBounds) {
      if (b.closed) continue;
      const dir = b.side === "start" ? 1 : -1;
      const vFar = f(b.x + dir * 1e-2);
      const vMid = f(b.x + dir * 1e-5);
      const vNear = f(b.x + dir * 1e-10);
      if (Number.isFinite(vFar) && Number.isFinite(vMid) && Number.isFinite(vNear)) {
        if (vNear - vFar > 5 && vNear > vMid + 1.5) {
          boundPosInf = true;
          oneSidedVAs.push(b.x);
        } else if (vFar - vNear > 5 && vNear < vMid - 1.5) {
          boundNegInf = true;
          oneSidedVAs.push(b.x);
        }
      }
    }

    // Format Vertical Asymptotes
    let vaTex = "";
    const allVAs = [...cleanPoles, ...oneSidedVAs].sort((a, b) => a - b)
      .filter((v, idx, arr) => idx === 0 || Math.abs(v - arr[idx - 1]) > 1e-2);
    if (isPeriodic && periodicHasPoles && cleanPoles.length >= 2) {
      const firstPos = cleanPoles.find((p) => p >= -1e-4) ?? cleanPoles[0];
      const sp = cleanPoles[1] - cleanPoles[0];
      const baseT = Math.abs(firstPos) < 1e-3 ? "" : `${formatDetectedNumTex(firstPos, true)} + `;
      vaTex = `x = ${baseT}${formatDetectedNumTex(sp, true)}\\,n`;
    } else if (allVAs.length) {
      const shown = allVAs.slice(0, 4).map((p) => formatDetectedNumTex(p, true));
      vaTex = `x = ${shown.join(",\\; ")}${allVAs.length > 4 ? ",\\; \\dots" : ""}`;
    }

    const haTex = has.length ? `y = ${has.map((v) => formatDetectedNumTex(v, false)).join(",\\; ")}` : "";

    // 5. Build Domain interval string
    let domainTex = "(-\\infty, \\infty)";
    if (isPeriodic && periodicHasPoles && cleanPoles.length >= 2) {
      domainTex = `\\{x \\mid ${vaTex.replace("=", "\\neq")}\\}`;
    } else {
      // Combine hard domain starts/ends with isolated poles
      const starts = domainBounds.filter((b) => b.side === "start").sort((a, b) => a.x - b.x);
      const ends = domainBounds.filter((b) => b.side === "end").sort((a, b) => a.x - b.x);
      const leftOpen = leftTail.kind !== "dne" && Number.isFinite(f(-50));
      const rightOpen = rightTail.kind !== "dne" && Number.isFinite(f(50));

      const rawIntervals = [];
      if (leftOpen && rightOpen && !starts.length && !ends.length) {
        rawIntervals.push({ lb: "(", lo: -Infinity, hi: Infinity, rb: ")" });
      } else {
        // Pair segments cleanly
        const pts = [];
        if (leftOpen) pts.push({ x: -Infinity, side: "start", closed: false });
        for (const b of domainBounds.sort((a, b) => a.x - b.x)) pts.push(b);
        if (rightOpen) pts.push({ x: Infinity, side: "end", closed: false });
        for (let k = 0; k < pts.length; k++) {
          if (pts[k].side === "start") {
            const endPt = pts.slice(k + 1).find((p) => p.side === "end");
            if (endPt) {
              rawIntervals.push({
                lb: pts[k].closed ? "[" : "(",
                lo: pts[k].x,
                hi: endPt.x,
                rb: endPt.closed ? "]" : ")"
              });
            }
          }
        }
      }

      // Split intervals at isolated poles
      let finalIvs = rawIntervals.length ? rawIntervals : [{ lb: "(", lo: -Infinity, hi: Infinity, rb: ")" }];
      for (const p of cleanPoles.slice(0, 4)) {
        const nextIvs = [];
        for (const iv of finalIvs) {
          if (p > iv.lo + 1e-4 && p < iv.hi - 1e-4) {
            nextIvs.push({ lb: iv.lb, lo: iv.lo, hi: p, rb: ")" });
            nextIvs.push({ lb: "(", lo: p, hi: iv.hi, rb: iv.rb });
          } else {
            nextIvs.push(iv);
          }
        }
        finalIvs = nextIvs;
      }

      domainTex = finalIvs.map((iv) => {
        const loS = iv.lo === -Infinity ? "-\\infty" : formatDetectedNumTex(iv.lo, true);
        const hiS = iv.hi === Infinity ? "\\infty" : formatDetectedNumTex(iv.hi, true);
        return `${iv.lb}${loS}, ${hiS}${iv.rb}`;
      }).join(" \\cup ");
    }

    // 6. Build Range interval string
    let rangeTex = "(-\\infty, \\infty)";
    if (isPeriodic && !periodicHasPoles && Number.isFinite(amplitudeVal)) {
      let pMin = Infinity, pMax = -Infinity;
      for (let k = 0; k <= 400; k++) {
        const v = f((k / 400) * periodVal);
        if (Number.isFinite(v)) { if (v < pMin) pMin = v; if (v > pMax) pMax = v; }
      }
      rangeTex = `[${formatDetectedNumTex(pMin, false)},\\; ${formatDetectedNumTex(pMax, false)}]`;
    } else if (ySpread < 1e-6 && finiteYs.length) {
      rangeTex = `\\{${formatDetectedNumTex(finiteYs[0], false)}\\}`;
    } else {
      // Check if poles push to +inf and -inf
      let polePosInf = false, poleNegInf = false;
      for (const p of cleanPoles) {
        for (const d of [-1e-4, 1e-4]) {
          const v = f(p + d);
          if (Number.isFinite(v)) {
            if (v > 50) polePosInf = true;
            if (v < -50) poleNegInf = true;
          }
        }
      }
      const unbAbove = boundPosInf || polePosInf || (leftTail.kind === "inf" && leftTail.sign > 0) || (rightTail.kind === "inf" && rightTail.sign > 0);
      const unbBelow = boundNegInf || poleNegInf || (leftTail.kind === "inf" && leftTail.sign < 0) || (rightTail.kind === "inf" && rightTail.sign < 0);

      // Refine global min/max over finite samples + boundary points + local extrema
      let gMin = Infinity, gMax = -Infinity;
      let gMinX = 0, gMaxX = 0;
      for (let i = 0; i <= STEPS; i++) {
        const v = ys[i];
        if (!Number.isFinite(v) || Math.abs(v) > 1e5) continue;
        if (v < gMin) { gMin = v; gMinX = xs[i]; }
        if (v > gMax) { gMax = v; gMaxX = xs[i]; }
      }
      // Refine near gMinX and gMaxX with golden section
      const refineExt = (xInit, isMax) => {
        let lo = xInit - step * 2, hi = xInit + step * 2;
        const phi = 0.6180339887;
        for (let k = 0; k < 24; k++) {
          const m1 = hi - phi * (hi - lo), m2 = lo + phi * (hi - lo);
          const v1 = f(m1), v2 = f(m2);
          if (!Number.isFinite(v1) || !Number.isFinite(v2)) break;
          if (isMax ? (v1 > v2) : (v1 < v2)) hi = m2; else lo = m1;
        }
        const m = (lo + hi) / 2;
        const vm = f(m);
        return Number.isFinite(vm) ? vm : (isMax ? gMax : gMin);
      };
      if (!unbBelow && Number.isFinite(gMin)) gMin = Math.min(gMin, refineExt(gMinX, false));
      if (!unbAbove && Number.isFinite(gMax)) gMax = Math.max(gMax, refineExt(gMaxX, true));
      // Check domain endpoints too (e.g. sqrt(x + 2) at x = -2 -> y = 0)
      for (const b of domainBounds) {
        const vb = f(b.x);
        if (Number.isFinite(vb)) {
          if (vb < gMin) gMin = vb;
          if (vb > gMax) gMax = vb;
        }
      }
      // Also check HA values if approached from one side without ever reaching (e.g. 2^x + 1 -> (1, inf))
      let minClosed = true, maxClosed = true;
      for (const hv of has) {
        if (!unbBelow && Math.abs(gMin - hv) < 1e-2) {
          const hit = xs.some((xVal, idx) => Math.abs(xVal) <= 10 && Number.isFinite(ys[idx]) && Math.abs(ys[idx] - hv) < 1e-9);
          gMin = hv;
          if (!hit) minClosed = false;
        }
        if (!unbAbove && Math.abs(gMax - hv) < 1e-2) {
          const hit = xs.some((xVal, idx) => Math.abs(xVal) <= 10 && Number.isFinite(ys[idx]) && Math.abs(ys[idx] - hv) < 1e-9);
          gMax = hv;
          if (!hit) maxClosed = false;
        }
      }

      if (unbBelow && unbAbove) {
        // Check if a horizontal asymptote is never crossed (e.g. 1/(x - 1) -> (-inf, 0) U (0, inf))
        if (has.length === 1 && cleanPoles.length === 1) {
          const hv = has[0];
          const crossesHa = (() => {
            for (let i = 1; i <= STEPS; i++) {
              if (!Number.isFinite(ys[i - 1]) || !Number.isFinite(ys[i])) continue;
              if (Math.abs(ys[i] - ys[i - 1]) > 10) continue;
              if ((ys[i - 1] - hv) * (ys[i] - hv) <= 0) return true;
            }
            return false;
          })();
          if (!crossesHa) {
            const hT = formatDetectedNumTex(hv, false);
            rangeTex = `(-\\infty, ${hT}) \\cup (${hT}, \\infty)`;
          } else {
            rangeTex = "(-\\infty, \\infty)";
          }
        } else {
          rangeTex = "(-\\infty, \\infty)";
        }
      } else {
        const loS = unbBelow ? "-\\infty" : formatDetectedNumTex(gMin, true);
        const hiS = unbAbove ? "\\infty" : formatDetectedNumTex(gMax, true);
        const lb = unbBelow ? "(" : (minClosed ? "[" : "(");
        const rb = unbAbove ? ")" : (maxClosed ? "]" : ")");
        rangeTex = `${lb}${loS}, ${hiS}${rb}`;
      }
    }

    // 7. End behavior summary
    const fmtTail = (t) => t.kind === "dne" ? "—"
      : t.kind === "osc" ? "\\text{osc.}"
        : t.kind === "ha" ? t.tex
          : t.tex;
    const endBehaviorTex = `x\\to -\\infty: ${fmtTail(leftTail)}, \\quad x\\to \\infty: ${fmtTail(rightTail)}`;

    const yInt = f(0);
    return {
      symmetry,
      domainTex,
      rangeTex,
      vaTex,
      haTex,
      isPeriodic,
      periodVal,
      periodTex,
      amplitudeVal,
      amplitudeTex,
      periodicHasPoles,
      endBehaviorTex,
      yInt
    };
  }

  // Partial-tolerant live TeX renderer for inline KaTeX typing (like Desmos)
  const CARET_CH = "\uE000";
  const CARET_TEX = "\\htmlClass{katex-caret}{\\vphantom{x}}";
  const EMPTY_SLOT_TEX = "\\htmlClass{katex-slot}{\\vphantom{x}}";

  function renderPartialSide(src) {
    // Tokenize preserving CARET_CH exact positions
    const toks = [];
    let i = 0;
    const n = src.length;
    const norm = src
      .replace(/−|–|—/g, "-")
      .replace(/×/g, "*")
      .replace(/÷/g, "/")
      .replace(/π/g, "pi")
      .replace(/√/g, "sqrt")
      .replace(/²/g, "^2")
      .replace(/³/g, "^3");

    const len = norm.length;
    while (i < len) {
      const ch = norm[i];
      if (/\s/.test(ch)) { i++; continue; }
      if (ch === CARET_CH) { toks.push({ t: "caret" }); i++; continue; }
      if (/[0-9.]/.test(ch)) {
        let j = i, out = "";
        while (j < len && (/[0-9.]/.test(norm[j]) || norm[j] === CARET_CH)) {
          out += norm[j];
          j++;
        }
        toks.push({ t: "num", v: out });
        i = j;
        continue;
      }
      // Comparison & multi-char operators (<=, >=, !=, ≤, ≥, ≠, <, >)
      if (ch === "≤") { toks.push({ t: "cmp", v: "\\le" }); i++; continue; }
      if (ch === "≥") { toks.push({ t: "cmp", v: "\\ge" }); i++; continue; }
      if (ch === "≠") { toks.push({ t: "cmp", v: "\\neq" }); i++; continue; }
      if ((ch === "<" || ch === ">" || ch === "!") && norm[i + 1] === "=") {
        toks.push({ t: "cmp", v: ch === "<" ? "\\le" : ch === ">" ? "\\ge" : "\\neq" });
        i += 2;
        continue;
      }
      if (ch === "<" || ch === ">") {
        toks.push({ t: "cmp", v: ch });
        i++;
        continue;
      }
      if (ch === "°") { toks.push({ t: "sym", v: "^\\circ" }); i++; continue; }
      if (ch === "∞") { toks.push({ t: "sym", v: "\\infty" }); i++; continue; }
      if (ch === "∪") { toks.push({ t: "cmp", v: "\\cup" }); i++; continue; }
      if (ch === ";") { toks.push({ t: "cmp", v: ";" }); i++; continue; }
      if ("+-*/^(),|='[]".includes(ch)) {
        toks.push({ t: "op", v: ch });
        i++;
        continue;
      }
      if (/[a-zA-Z]/.test(ch)) {
        // Check log_b (even with caret right after _ like log_|)
        const logM = norm.slice(i).match(/^log_([0-9]+(?:\.[0-9]+)?|[a-zA-Z])?/i);
        if (logM) {
          toks.push({ t: "fn", v: "logbase", base: logM[1] || "" });
          i += logM[0].length;
          continue;
        }
        let j = i;
        while (j < len && /[a-zA-Z]/.test(norm[j])) j++;
        const word = norm.slice(i, j);
        const low = word.toLowerCase();
        if (low === "pi") { toks.push({ t: "sym", v: "\\pi" }); i = j; continue; }
        if (low === "tau") { toks.push({ t: "sym", v: "2\\pi" }); i = j; continue; }
        if (low === "inf" || low === "infinity") { toks.push({ t: "sym", v: "\\infty" }); i = j; continue; }
        if (word === "U") { toks.push({ t: "cmp", v: "\\cup" }); i = j; continue; }
        if (["none", "undefined", "dne", "no", "solution", "all", "reals", "real", "empty", "and", "or"].includes(low)) {
          toks.push({ t: "sym", v: `\\text{${word}}\\ ` });
          i = j;
          continue;
        }
        if (KNOWN_FUNCS.includes(low)) {
          toks.push({ t: "fn", v: low });
          i = j;
          continue;
        }
        let matched = null;
        for (const fn of KNOWN_FUNCS) {
          if (low.startsWith(fn) && low.length > fn.length && low.length <= fn.length + 2) {
            matched = fn;
            break;
          }
        }
        if (matched) {
          toks.push({ t: "fn", v: matched });
          i += matched.length;
          continue;
        }
        for (let k = 0; k < word.length; k++) {
          toks.push({ t: "id", v: word[k] });
        }
        i = j;
        continue;
      }
      toks.push({ t: "raw", v: ch });
      i++;
    }

    let pos = 0;
    const peek = (k = 0) => toks[pos + k] || null;
    const eat = () => toks[pos++];
    const eatCarets = () => {
      let c = "";
      while (peek() && peek().t === "caret") { eat(); c += CARET_CH; }
      return c;
    };

    function parseExpr(stopOps = new Set()) {
      let out = "";
      while (pos < toks.length) {
        const tk = peek();
        if (tk.t === "op" && stopOps.has(tk.v)) break;
        if (tk.t === "caret") { eat(); out += CARET_CH; continue; }
        if (tk.t === "cmp") { eat(); out += ` ${tk.v} `; continue; }
        if (tk.t === "op" && (tk.v === "+" || tk.v === "-" || tk.v === "=" || tk.v === ",")) {
          eat();
          const sp = tk.v === "," ? ",\\; " : ` ${tk.v} `;
          out += sp;
          continue;
        }
        out += parseMul(stopOps);
      }
      return out;
    }

    function parseMul(stopOps) {
      let left = parsePow(stopOps);
      while (pos < toks.length) {
        const preCaret = eatCarets();
        const tk = peek();
        if (!tk || tk.t === "cmp" || (tk.t === "op" && (stopOps.has(tk.v) || tk.v === "+" || tk.v === "-" || tk.v === "=" || tk.v === ","))) {
          left += preCaret;
          break;
        }
        if (tk.t === "op" && tk.v === "/") {
          eat();
          let numClean = left.trim();
          const hasLeadNeg = numClean.startsWith("-") && !numClean.startsWith("-\\frac");
          let numBody = hasLeadNeg ? numClean.slice(1).trim() : numClean;
          // Unwrap single outer \left(...\right) in numerator so (x^2-1)/(x+1) renders cleanly
          if (numBody.startsWith("\\left(") && numBody.endsWith("\\right)")) {
            const inner = numBody.slice(6, -7);
            let depth = 0, balanced = true;
            for (let k = 0; k < inner.length; k++) {
              if (inner.slice(k, k + 6) === "\\left(") { depth++; k += 5; }
              else if (inner.slice(k, k + 7) === "\\right)") { depth--; if (depth < 0) { balanced = false; break; } k += 6; }
            }
            if (balanced && depth === 0) numBody = inner;
          }
          const postSlashCaret = eatCarets();
          const denTok = peek();
          let den = "";
          if (!denTok || denTok.t === "cmp" || (denTok.t === "op" && (stopOps.has(denTok.v) || "+-=,)".includes(denTok.v)))) {
            den = postSlashCaret ? (EMPTY_SLOT_TEX + postSlashCaret) : EMPTY_SLOT_TEX;
          } else if (denTok.t === "op" && denTok.v === "(") {
            eat();
            const inner = parseExpr(new Set([")"]));
            const closed = peek() && peek().t === "op" && peek().v === ")";
            if (closed) eat();
            den = postSlashCaret + (inner || EMPTY_SLOT_TEX) + (closed ? "" : "\\htmlClass{katex-ghost}{)}");
          } else {
            den = postSlashCaret + parsePow(stopOps);
          }
          const numFinal = (numBody || EMPTY_SLOT_TEX) + preCaret;
          left = `${hasLeadNeg ? "-" : ""}\\frac{${numFinal}}{${den}}`;
          continue;
        }
        if (tk.t === "op" && tk.v === "*") {
          eat();
          const postCaret = eatCarets();
          const next = peek();
          if (!next || next.t === "cmp" || (next.t === "op" && (stopOps.has(next.v) || "+-=,)".includes(next.v)))) {
            left += `${preCaret} \\cdot ${postCaret}`;
          } else {
            left += `${preCaret} \\cdot ${postCaret}${parsePow(stopOps)}`;
          }
          continue;
        }
        // Implicit multiplication (guard against zero progress)
        const prevPos = pos;
        const rhs = parsePow(stopOps);
        left += preCaret + rhs;
        if (pos === prevPos) break;
      }
      return left;
    }

    function parsePow(stopOps) {
      let base = parseAtom(stopOps);
      const preCaret = eatCarets();
      if (peek() && peek().t === "op" && peek().v === "^") {
        eat();
        const postCaret = eatCarets();
        const next = peek();
        let exp = "";
        if (!next || (next.t === "op" && (stopOps.has(next.v) || "+-=,)*".includes(next.v)))) {
          exp = postCaret ? (EMPTY_SLOT_TEX + postCaret) : EMPTY_SLOT_TEX;
        } else if (next.t === "op" && next.v === "-") {
          eat();
          exp = `-${postCaret}${parseAtom(stopOps)}`;
        } else if (next.t === "op" && next.v === "(") {
          eat();
          const inner = parseExpr(new Set([")"]));
          const closed = peek() && peek().t === "op" && peek().v === ")";
          if (closed) eat();
          exp = postCaret + inner + (closed ? "" : "\\htmlClass{katex-ghost}{)}");
        } else {
          exp = postCaret + parseAtom(stopOps);
        }
        return `${base || EMPTY_SLOT_TEX}${preCaret}^{${exp}}`;
      }
      return base + preCaret;
    }

    function parseAtom(stopOps) {
      const leadCaret = eatCarets();
      const tk = peek();
      if (!tk) return leadCaret;
      if (tk.t === "num") { eat(); return leadCaret + tk.v; }
      if (tk.t === "sym") { eat(); return leadCaret + tk.v; }
      if (tk.t === "id") {
        eat();
        let primes = "";
        while (peek() && peek().t === "op" && peek().v === "'") { eat(); primes += "'"; }
        return leadCaret + tk.v + primes;
      }
      if (tk.t === "op" && (tk.v === "(" || tk.v === "[")) {
        const openCh = tk.v;
        eat();
        const inner = parseExpr(new Set([")", "]"]));
        const closeTok = peek();
        const closed = closeTok && closeTok.t === "op" && (closeTok.v === ")" || closeTok.v === "]");
        const closeCh = closed ? closeTok.v : (openCh === "(" ? ")" : "]");
        if (closed) eat();
        return closed
          ? `${leadCaret}\\left${openCh}${inner}\\right${closeCh}`
          : `${leadCaret}${openCh}${inner}\\htmlClass{katex-ghost}{${closeCh}}`;
      }
      if (tk.t === "op" && tk.v === "|") {
        eat();
        const inner = parseExpr(new Set(["|"]));
        const closed = peek() && peek().t === "op" && peek().v === "|";
        if (closed) eat();
        return closed
          ? `${leadCaret}\\left|${inner}\\right|`
          : `${leadCaret}|${inner}\\htmlClass{katex-ghost}{|}`;
      }
      if (tk.t === "fn") {
        eat();
        const fn = tk.v;
        if (fn === "sqrt" || fn === "cbrt") {
          const pre = eatCarets();
          if (peek() && peek().t === "op" && peek().v === "(") {
            eat();
            const inner = parseExpr(new Set([")"]));
            if (peek() && peek().t === "op" && peek().v === ")") eat();
            const body = inner || EMPTY_SLOT_TEX;
            return fn === "sqrt" ? `${leadCaret}${pre}\\sqrt{${body}}` : `${leadCaret}${pre}\\sqrt[3]{${body}}`;
          }
          return fn === "sqrt" ? `${leadCaret}\\sqrt{${pre || EMPTY_SLOT_TEX}}` : `${leadCaret}\\sqrt[3]{${pre || EMPTY_SLOT_TEX}}`;
        }
        if (fn === "abs") {
          const pre = eatCarets();
          if (peek() && peek().t === "op" && peek().v === "(") {
            eat();
            const inner = parseExpr(new Set([")"]));
            const closed = peek() && peek().t === "op" && peek().v === ")";
            if (closed) eat();
            return closed ? `${leadCaret}${pre}\\left|${inner}\\right|` : `${leadCaret}${pre}|${inner}\\htmlClass{katex-ghost}{|}`;
          }
        }
        const fnTex = fn === "log2" ? "\\log_{2}"
          : fn === "logbase" ? `\\log_{${tk.base || EMPTY_SLOT_TEX}}`
            : (fn === "asin" || fn === "arcsin") ? "\\sin^{-1}"
              : (fn === "acos" || fn === "arccos") ? "\\cos^{-1}"
                : (fn === "atan" || fn === "arctan") ? "\\tan^{-1}"
                  : fn === "floor" ? "\\operatorname{floor}"
                    : fn === "ceil" ? "\\operatorname{ceil}"
                      : `\\${fn}`;
        return `${leadCaret}${fnTex}`;
      }
      if (tk.t === "op" && tk.v === "-") {
        eat();
        return `${leadCaret}-${parseAtom(stopOps)}`;
      }
      // Fallback eat single unknown token so loop always advances
      eat();
      return leadCaret + (tk.v ? `\\text{${String(tk.v).replace(/[\\{}]/g, "")}}` : "");
    }

    const tex = parseExpr(new Set());
    return tex.split(CARET_CH).join(CARET_TEX);
  }

  function partialExprToTex(raw, caretPos = null) {
    const s = String(raw || "");
    const withCaret = (caretPos !== null && caretPos >= 0 && caretPos <= s.length)
      ? s.slice(0, caretPos) + CARET_CH + s.slice(caretPos)
      : s;
    if (!withCaret) return "";
    if (withCaret === CARET_CH) return CARET_TEX;
    return renderPartialSide(withCaret);
  }

  // =========================================================================
  // 14. FREE-FORM SYMBOLIC SOLVERS (ALGEBRA, POLYNOMIAL STUDIO, RATIONALS)
  // =========================================================================
  function evalAstToPoly(ast) {
    if (!ast) return null;
    switch (ast.type) {
      case "num": {
        const f = tryParseFrac(ast.raw);
        return f ? [f] : null;
      }
      case "var":
        return ast.name === "x" ? [Frac.of(1), Frac.of(0)] : null;
      case "paren": return evalAstToPoly(ast.arg);
      case "neg": {
        const p = evalAstToPoly(ast.arg);
        return p ? p.map((c) => c.neg()) : null;
      }
      case "bin": {
        if (ast.op === "+") {
          const l = evalAstToPoly(ast.left), r = evalAstToPoly(ast.right);
          return l && r ? polyAdd(l, r) : null;
        }
        if (ast.op === "-") {
          const l = evalAstToPoly(ast.left), r = evalAstToPoly(ast.right);
          return l && r ? polySub(l, r) : null;
        }
        if (ast.op === "*") {
          const l = evalAstToPoly(ast.left), r = evalAstToPoly(ast.right);
          return l && r ? polyMul(l, r) : null;
        }
        if (ast.op === "/") {
          const l = evalAstToPoly(ast.left), r = evalAstToPoly(ast.right);
          if (l && r && r.length === 1 && !r[0].isZero()) {
            return l.map((c) => c.div(r[0]));
          }
          return null;
        }
        if (ast.op === "^") {
          const base = evalAstToPoly(ast.left);
          const expP = evalAstToPoly(ast.right);
          if (!base || !expP || expP.length !== 1 || !expP[0].isInt()) return null;
          const n = Number(expP[0].n);
          if (n < 0 || n > 10) return null;
          let acc = [Frac.of(1)];
          for (let k = 0; k < n; k++) acc = polyMul(acc, base);
          return acc;
        }
        return null;
      }
      default: return null;
    }
  }

  function evalAstToRat(ast) {
    if (!ast) return null;
    switch (ast.type) {
      case "num": {
        const f = tryParseFrac(ast.raw);
        return f ? { num: [f], den: [Frac.of(1)] } : null;
      }
      case "var":
        return ast.name === "x" ? { num: [Frac.of(1), Frac.of(0)], den: [Frac.of(1)] } : null;
      case "paren": return evalAstToRat(ast.arg);
      case "neg": {
        const r = evalAstToRat(ast.arg);
        return r ? { num: r.num.map((c) => c.neg()), den: r.den } : null;
      }
      case "bin": {
        const L = evalAstToRat(ast.left), R = evalAstToRat(ast.right);
        if (!L || !R) return null;
        if (ast.op === "+") return { num: polyAdd(polyMul(L.num, R.den), polyMul(R.num, L.den)), den: polyMul(L.den, R.den) };
        if (ast.op === "-") return { num: polySub(polyMul(L.num, R.den), polyMul(R.num, L.den)), den: polyMul(L.den, R.den) };
        if (ast.op === "*") return { num: polyMul(L.num, R.num), den: polyMul(L.den, R.den) };
        if (ast.op === "/") {
          if (R.num.every((c) => c.isZero())) return null;
          return { num: polyMul(L.num, R.den), den: polyMul(L.den, R.num) };
        }
        if (ast.op === "^") {
          if (R.num.length !== 1 || R.den.length !== 1) return null;
          const eF = R.num[0].div(R.den[0]);
          if (!eF.isInt()) return null;
          const n = Number(eF.n);
          if (Math.abs(n) > 8) return null;
          let numA = [Frac.of(1)], denA = [Frac.of(1)];
          const bN = n >= 0 ? L.num : L.den;
          const bD = n >= 0 ? L.den : L.num;
          if (bD.every((c) => c.isZero())) return null;
          for (let k = 0; k < Math.abs(n); k++) {
            numA = polyMul(numA, bN);
            denA = polyMul(denA, bD);
          }
          return { num: numA, den: denA };
        }
        return null;
      }
      default: return null;
    }
  }

  function evalAstToComplex(ast) {
    if (!ast) return null;
    const cAdd = (a, b) => ({ re: a.re.add(b.re), im: a.im.add(b.im) });
    const cSub = (a, b) => ({ re: a.re.sub(b.re), im: a.im.sub(b.im) });
    const cMul = (a, b) => ({ re: a.re.mul(b.re).sub(a.im.mul(b.im)), im: a.re.mul(b.im).add(a.im.mul(b.re)) });
    const cDiv = (a, b) => {
      const den = b.re.mul(b.re).add(b.im.mul(b.im));
      if (den.isZero()) return null;
      return { re: a.re.mul(b.re).add(a.im.mul(b.im)).div(den), im: a.im.mul(b.re).sub(a.re.mul(b.im)).div(den) };
    };
    const cPow = (base, n) => {
      if (n < 0) {
        const inv = cDiv({ re: Frac.of(1), im: Frac.of(0) }, base);
        return inv ? cPow(inv, -n) : null;
      }
      // Fast cyclic shortcut for pure i^n
      if (base.re.isZero() && base.im.isOne()) {
        const m = ((n % 4) + 4) % 4;
        if (m === 0) return { re: Frac.of(1), im: Frac.of(0) };
        if (m === 1) return { re: Frac.of(0), im: Frac.of(1) };
        if (m === 2) return { re: Frac.of(-1), im: Frac.of(0) };
        return { re: Frac.of(0), im: Frac.of(-1) };
      }
      if (n > 20) return null;
      let acc = { re: Frac.of(1), im: Frac.of(0) };
      for (let k = 0; k < n; k++) acc = cMul(acc, base);
      return acc;
    };

    switch (ast.type) {
      case "num": {
        const f = tryParseFrac(ast.raw);
        return f ? { re: f, im: Frac.of(0) } : null;
      }
      case "var":
        return ast.name === "i" ? { re: Frac.of(0), im: Frac.of(1) } : null;
      case "paren": return evalAstToComplex(ast.arg);
      case "neg": {
        const z = evalAstToComplex(ast.arg);
        return z ? { re: z.re.neg(), im: z.im.neg() } : null;
      }
      case "bin": {
        const L = evalAstToComplex(ast.left), R = evalAstToComplex(ast.right);
        if (!L || !R) return null;
        if (ast.op === "+") return cAdd(L, R);
        if (ast.op === "-") return cSub(L, R);
        if (ast.op === "*") return cMul(L, R);
        if (ast.op === "/") return cDiv(L, R);
        if (ast.op === "^") {
          if (!R.im.isZero() || !R.re.isInt()) return null;
          return cPow(L, Number(R.re.n));
        }
        return null;
      }
      default: return null;
    }
  }

  function splitTopLevelRelation(raw) {
    const s = preprocessExprRaw(raw)
      .replace(/≤/g, "<=")
      .replace(/≥/g, ">=")
      .replace(/≠/g, "!=");
    let depth = 0, inAbs = false;
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (ch === "(") depth++;
      else if (ch === ")") depth = Math.max(0, depth - 1);
      else if (ch === "|") inAbs = !inAbs;
      if (depth === 0 && !inAbs) {
        if ((ch === "<" || ch === ">" || ch === "!") && s[i + 1] === "=") {
          return { lhs: s.slice(0, i).trim(), op: ch + "=", rhs: s.slice(i + 2).trim() };
        }
        if (ch === "=" || ch === "<" || ch === ">") {
          return { lhs: s.slice(0, i).trim(), op: ch, rhs: s.slice(i + 1).trim() };
        }
      }
    }
    return { lhs: s.trim(), op: null, rhs: null };
  }

  function splitTopLevelDivision(raw) {
    const s = preprocessExprRaw(raw);
    let depth = 0;
    let divPos = -1;
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (ch === "(") depth++;
      else if (ch === ")") depth = Math.max(0, depth - 1);
      else if (depth === 0 && ch === "/") {
        // Only split as polynomial division if left/right aren't simple numeric fraction like 1/2
        const left = s.slice(0, i).trim(), right = s.slice(i + 1).trim();
        if (/[x]/i.test(right)) divPos = i;
      }
    }
    if (divPos === -1) return null;
    return { num: s.slice(0, divPos).trim(), den: s.slice(divPos + 1).trim() };
  }

  function extractLinearCoeffs(poly) {
    if (!poly || poly.length > 2) return null;
    const a = poly.length === 2 ? poly[0] : Frac.of(0);
    const b = poly.length === 2 ? poly[1] : poly[0];
    return { a, b };
  }

  function solveFreeAlgebra(rawInput, mode = "exact") {
    const cleaned = preprocessExprRaw(rawInput);
    if (!cleaned) return { empty: true };
    const rel = splitTopLevelRelation(cleaned);

    // Case 1: No relation operator -> Complex arithmetic or polynomial expansion/factoring
    if (!rel.op) {
      const parsed = parseMathAST(rel.lhs);
      if (parsed.error || parsed.empty) return { error: parsed.error || "Invalid syntax." };
      const vars = collectFreeParams(parsed.ast, new Set());
      const hasX = /\bx\b/i.test(rel.lhs) || (parsed.ast && JSON.stringify(parsed.ast).includes('"name":"x"'));
      // Complex arithmetic (no x, uses i or pure numeric)
      if (!hasX) {
        const z = evalAstToComplex(parsed.ast);
        if (!z) return { error: "Invalid complex expression." };
        const exprTex = astToTex(parsed.ast);
        const resTex = formatComplexTex(z.re, z.im, mode);
        const mod2 = z.re.mul(z.re).add(z.im.mul(z.im));
        const modTex = mod2.isInt() ? formatSqrtRatioTex(1, Number(mod2.n), 1) : `\\sqrt{${mod2.tex(mode)}}`;
        const steps = [];
        // Special explanatory step for i^n
        if (parsed.ast.type === "bin" && parsed.ast.op === "^" && parsed.ast.left.type === "var" && parsed.ast.left.name === "i" && parsed.ast.right.type === "num") {
          const n = Math.trunc(parsed.ast.right.val);
          const m = ((n % 4) + 4) % 4;
          steps.push({ title: "Reduce exponent mod 4 (i⁴ = 1)", tex: `${n} \\equiv ${m} \\pmod{4} \\implies i^{${n}} = i^{${m}} = ${resTex}` });
        } else if (parsed.ast.type === "bin" && parsed.ast.op === "/") {
          const L = evalAstToComplex(parsed.ast.left), R = evalAstToComplex(parsed.ast.right);
          const conj = R ? formatComplexTex(R.re, R.im.neg(), mode) : "";
          const den = R ? R.re.mul(R.re).add(R.im.mul(R.im)) : Frac.of(1);
          steps.push({ title: "Multiply numerator and denominator by the conjugate", tex: `\\text{Conjugate: } ${conj}, \\qquad |z_2|^2 = ${den.tex(mode)}` });
          steps.push({ title: "Write in standard form a + bi", tex: `${exprTex} = ${resTex}` });
        } else {
          steps.push({ title: "Simplify into standard form a + bi", tex: `${exprTex} = ${resTex}` });
        }
        return {
          kind: "complex", badge: "Complex a + bi",
          exprTex, resultTex: resTex,
          reTex: z.re.tex(mode), imTex: z.im.tex(mode), modulusTex: modTex,
          steps
        };
      }
      // Bare polynomial expression -> expand & factor
      const poly = evalAstToPoly(parsed.ast);
      if (poly && poly.length >= 2) {
        const fact = factorPolynomialExact(poly);
        const allR = [
          ...fact.rationalRoots.map((r) => ({ tex: r.frac.tex(mode), val: r.frac.val(), frac: r.frac })),
          ...fact.extraRoots
        ];
        const stdTex = formatPolyTex(poly, "x", mode);
        const zerosTex = allR.length ? allR.map((r) => r.tex).join(",\\; ") : "\\text{No rational/quadratic zeros}";
        return {
          kind: "expr", badge: `Polynomial (deg ${poly.length - 1})`,
          exprTex: astToTex(parsed.ast), stdTex, zerosTex,
          steps: [
            { title: "Expanded standard form", tex: `${astToTex(parsed.ast)} = ${stdTex}` },
            { title: "Exact zeros (when set to 0)", tex: `x \\in \\{${zerosTex}\\}` }
          ]
        };
      }
      return { error: "Add = or an inequality (<, <=, >, >=) to solve for x." };
    }

    const pL = parseMathAST(rel.lhs);
    const pR = parseMathAST(rel.rhs);
    if (pL.error || pL.empty || pR.error || pR.empty) {
      return { error: "Incomplete expression." };
    }
    const opTexMap = { "=": "=", "<": "<", "<=": "\\le", ">": ">", ">=": "\\ge" };
    const eqTex = `${astToTex(pL.ast)} ${opTexMap[rel.op] || rel.op} ${astToTex(pR.ast)}`;

    // Case 2: Absolute value equation or inequality (|ax + b| op c, or k|ax + b| + m op r)
    const findAbsNode = (node) => {
      if (!node) return null;
      if (node.type === "call" && node.name === "abs") return node;
      if (node.type === "paren") return findAbsNode(node.arg);
      return null;
    };
    const unwrapAbsSide = (node) => {
      // Matches |u|, k*|u|, |u| + m, k*|u| + m
      const direct = findAbsNode(node);
      if (direct) return { absNode: direct, scale: Frac.of(1), shift: Frac.of(0) };
      if (node.type === "paren") return unwrapAbsSide(node.arg);
      if (node.type === "bin" && (node.op === "+" || node.op === "-")) {
        const lP = evalAstToPoly(node.left), rP = evalAstToPoly(node.right);
        if (rP && rP.length === 1) {
          const u = unwrapAbsSide(node.left);
          if (u) return { ...u, shift: node.op === "+" ? u.shift.add(rP[0]) : u.shift.sub(rP[0]) };
        }
        if (lP && lP.length === 1 && node.op === "+") {
          const u = unwrapAbsSide(node.right);
          if (u) return { ...u, shift: u.shift.add(lP[0]) };
        }
      }
      if (node.type === "bin" && node.op === "*") {
        const lP = evalAstToPoly(node.left), rP = evalAstToPoly(node.right);
        if (lP && lP.length === 1) {
          const u = unwrapAbsSide(node.right);
          if (u && u.shift.isZero()) return { ...u, scale: u.scale.mul(lP[0]) };
        }
        if (rP && rP.length === 1) {
          const u = unwrapAbsSide(node.left);
          if (u && u.shift.isZero()) return { ...u, scale: u.scale.mul(rP[0]) };
        }
      }
      return null;
    };

    const absL = unwrapAbsSide(pL.ast);
    const absR = unwrapAbsSide(pR.ast);
    if (absL || absR) {
      const side = absL || absR;
      const otherAst = absL ? pR.ast : pL.ast;
      let op = rel.op;
      if (!absL) {
        const flip = { "<": ">", "<=": ">=", ">": "<", ">=": "<=", "=": "=" };
        op = flip[op];
      }
      const otherP = evalAstToPoly(otherAst);
      const innerP = evalAstToPoly(side.absNode.arg);
      const lin = extractLinearCoeffs(innerP);
      if (otherP && otherP.length === 1 && lin && !lin.a.isZero() && !side.scale.isZero()) {
        let rhsC = otherP[0].sub(side.shift).div(side.scale);
        if (side.scale.isNeg()) {
          const flip = { "<": ">", "<=": ">=", ">": "<", ">=": "<=", "=": "=" };
          op = flip[op];
        }
        if (op === "=") {
          const steps = [{ title: "Isolate absolute value", tex: `\\left|${formatPolyTex(innerP, "x", mode)}\\right| = ${rhsC.tex(mode)}` }];
          if (rhsC.isNeg()) {
            steps.push({ title: "Non-negative check", tex: `|u| \\ge 0 \\text{ cannot equal } ${rhsC.tex(mode)} \\implies \\emptyset` });
            return { kind: "abs", badge: "Absolute value", eqTex, status: "No solution (negative RHS)", solTex: "\\emptyset", steps };
          }
          const x1 = rhsC.sub(lin.b).div(lin.a);
          const x2 = rhsC.neg().sub(lin.b).div(lin.a);
          const solTex = rhsC.isZero() ? `x = ${x1.tex(mode)}` : `x = ${x2.tex(mode)},\\; ${x1.tex(mode)}`;
          steps.push({ title: "Split into two linear equations", tex: `${formatPolyTex(innerP, "x", mode)} = \\pm ${rhsC.tex(mode)} \\implies ${solTex}` });
          return { kind: "abs", badge: "Absolute value", eqTex, status: rhsC.isZero() ? "Single solution" : "Two exact solutions", solTex, steps };
        }
        const res = analyzeAlgebra("abs_ineq", { a: lin.a.str(), b: lin.b.str(), op, c: rhsC.str() }, mode);
        if (!res.error) return { ...res, kind: "abs", badge: "Abs inequality", eqTex };
      }
    }

    // Case 3: Radical equation (k*sqrt(ax + b) + m = cx + d or swapped)
    const extractLinearSqrtSide = (node) => {
      if (!node) return null;
      if (node.type === "paren") return extractLinearSqrtSide(node.arg);
      if (node.type === "call" && node.name === "sqrt") return { k: Frac.of(1), inner: node.arg, m: Frac.of(0) };
      if (node.type === "neg") {
        const sub = extractLinearSqrtSide(node.arg);
        return sub ? { k: sub.k.neg(), inner: sub.inner, m: sub.m.neg() } : null;
      }
      if (node.type === "bin" && node.op === "*") {
        const lP = evalAstToPoly(node.left), rP = evalAstToPoly(node.right);
        if (lP && lP.length === 1) {
          const sub = extractLinearSqrtSide(node.right);
          if (sub && sub.m.isZero()) return { k: lP[0].mul(sub.k), inner: sub.inner, m: Frac.of(0) };
        }
        if (rP && rP.length === 1) {
          const sub = extractLinearSqrtSide(node.left);
          if (sub && sub.m.isZero()) return { k: rP[0].mul(sub.k), inner: sub.inner, m: Frac.of(0) };
        }
      }
      if (node.type === "bin" && (node.op === "+" || node.op === "-")) {
        const sgn = node.op === "+" ? 1 : -1;
        const lSub = extractLinearSqrtSide(node.left);
        const rP = evalAstToPoly(node.right);
        if (lSub && rP && rP.length === 1) {
          return { k: lSub.k, inner: lSub.inner, m: lSub.m.add(rP[0].mul(sgn)) };
        }
        const rSub = extractLinearSqrtSide(node.right);
        const lP = evalAstToPoly(node.left);
        if (rSub && lP && lP.length === 1) {
          return { k: rSub.k.mul(sgn), inner: rSub.inner, m: lP[0].add(rSub.m.mul(sgn)) };
        }
      }
      return null;
    };
    const sqL = extractLinearSqrtSide(pL.ast), sqR = extractLinearSqrtSide(pR.ast);
    if (rel.op === "=" && ((sqL && !sqR) || (sqR && !sqL))) {
      const sqSide = sqL || sqR;
      const rhsAst = sqL ? pR.ast : pL.ast;
      const inLin = extractLinearCoeffs(evalAstToPoly(sqSide.inner));
      const rhsLin = extractLinearCoeffs(evalAstToPoly(rhsAst));
      if (inLin && rhsLin && !inLin.a.isZero() && !sqSide.k.isZero()) {
        // k * sqrt(ax + b) + m = cx + d  =>  sqrt(ax + b) = (cx + (d - m)) / k
        const cAdj = rhsLin.a.div(sqSide.k);
        const dAdj = rhsLin.b.sub(sqSide.m).div(sqSide.k);
        const res = analyzeAlgebra("radical", {
          a: inLin.a.str(), b: inLin.b.str(), c: cAdj.str(), d: dAdj.str()
        }, mode);
        if (!res.error) return { ...res, badge: "Radical equation", eqTex };
      }
    }

    // Case 4: Polynomial / Rational Inequality (<, <=, >, >=)
    if (rel.op !== "=") {
      const rL = evalAstToRat(pL.ast), rR = evalAstToRat(pR.ast);
      if (rL && rR) {
        const diffNum = polySub(polyMul(rL.num, rR.den), polyMul(rR.num, rL.den));
        const diffDen = polyMul(rL.den, rR.den);
        const ratRes = analyzeRational(
          diffNum.map((c) => c.str()).join(", "),
          diffDen.map((c) => c.str()).join(", "),
          rel.op,
          mode
        );
        if (!ratRes.error) {
          const steps = [
            { title: "Move all terms to the left side", tex: `${ratRes.redTex} ${opTexMap[rel.op]} 0` },
            { title: "Find boundary points (zeros & denominator exclusions) and test each interval", tex: `\\text{Solution: } ${ratRes.ineqSolTex}` }
          ];
          return {
            kind: "ineq", badge: "Inequality", eqTex,
            solTex: ratRes.ineqSolTex, intervals: ratRes.intervals, steps
          };
        }
      }
    }

    // Case 5: Polynomial / Rational Equation (=)
    if (rel.op === "=") {
      const rL = evalAstToRat(pL.ast), rR = evalAstToRat(pR.ast);
      if (rL && rR) {
        const diffNum = polySub(polyMul(rL.num, rR.den), polyMul(rR.num, rL.den));
        const diffDen = polyMul(rL.den, rR.den);
        // Check denominator zeros to reject extraneous solutions!
        const denFact = diffDen.length > 1 ? factorPolynomialExact(diffDen) : { rationalRoots: [], extraRoots: [] };
        const denRoots = [
          ...denFact.rationalRoots.map((r) => ({ tex: r.frac.tex(mode), val: r.frac.val() })),
          ...denFact.extraRoots
        ];
        const excludedVals = denRoots.map((r) => r.val).filter((v) => v !== null);
        const isExcluded = (v) => v !== null && excludedVals.some((ev) => Math.abs(ev - v) < 1e-6);

        const deg = diffNum.length - 1;
        if (deg === 0) {
          const isZero = diffNum[0].isZero();
          return {
            kind: "linear", badge: isZero ? "Identity" : "Contradiction", eqTex,
            solTex: isZero ? "(-\\infty, \\infty)" : "\\emptyset",
            steps: [{ title: "Combine like terms", tex: `${diffNum[0].tex(mode)} = 0 \\implies ${isZero ? "\\text{All real numbers}" : "\\text{No solution}"}` }]
          };
        }
        if (deg === 1) {
          const sol = diffNum[1].neg().div(diffNum[0]);
          const excl = isExcluded(sol.val());
          const steps = [
            { title: "Move all terms to one side", tex: `${formatPolyTex(diffNum, "x", mode)} = 0` },
            { title: "Solve for x", tex: `x = ${sol.tex(mode)}${excl ? " \\;(\\text{excluded by denominator} \\implies \\emptyset)" : ""}` }
          ];
          return {
            kind: "linear", badge: "Linear equation", eqTex,
            solTex: excl ? "\\emptyset" : `x = ${sol.tex(mode)}`,
            steps
          };
        }
        if (deg === 2) {
          const qRes = analyzeAlgebra("quad", { a: diffNum[0].str(), b: diffNum[1].str(), c: diffNum[2].str() }, mode);
          if (!qRes.error) {
            if (excludedVals.length) {
              qRes.steps.push({ title: "Check denominator exclusions", tex: `\\text{Excluded: } x \\neq ${denRoots.map((r) => r.tex).join(",\\; ")}` });
            }
            return { ...qRes, badge: "Quadratic", eqTex };
          }
        }
        if (deg >= 3) {
          const fact = factorPolynomialExact(diffNum);
          const allR = [
            ...fact.rationalRoots.map((r) => ({ tex: r.frac.tex(mode), val: r.frac.val() })),
            ...fact.extraRoots
          ];
          const validRoots = allR.filter((r) => !isExcluded(r.val));
          const solTex = validRoots.length ? validRoots.map((r) => r.tex).join(",\\; ") : "\\text{No rational/quadratic roots}";
          const steps = [
            { title: "Standard form P(x) = 0", tex: `${formatPolyTex(diffNum, "x", mode)} = 0` },
            { title: "Factor using Rational Zero Theorem & quadratic formula", tex: `x \\in \\{${solTex}\\}` }
          ];
          return { kind: "poly_eq", badge: `Degree ${deg} equation`, eqTex, solTex, steps };
        }
      }

      // General numeric root finder fallback (e.g. 2^x = 16, sin(x) = 1/2, ln(x+1) = 2)
      const fn = (x) => evalAST(pL.ast, x, {}, {}) - evalAST(pR.ast, x, {}, {});
      const roots = [];
      let px = -20, py = fn(-20);
      for (let i = 1; i <= 800; i++) {
        const cx = -20 + i * 0.05;
        const cy = fn(cx);
        if (Number.isFinite(py) && Number.isFinite(cy) && py * cy <= 0 && Math.abs(cy - py) < 50) {
          let a = px, b = cx, fa = py;
          for (let k = 0; k < 30; k++) {
            const m = (a + b) / 2, fm = fn(m);
            if (!Number.isFinite(fm)) break;
            if (Math.abs(fm) < 1e-9) { a = b = m; break; }
            if (fa * fm <= 0) b = m; else { a = m; fa = fm; }
          }
          const rx = (a + b) / 2;
          if (Math.abs(fn(rx)) < 1e-4 && !roots.some((r) => Math.abs(r - rx) < 1e-3)) roots.push(rx);
        }
        px = cx; py = cy;
      }
      const solTex = roots.length ? roots.slice(0, 6).map((r) => formatDetectedNumTex(r, true)).join(",\\; ") : "\\text{No real solution in } [-20, 20]";
      return {
        kind: "numeric", badge: "Numeric solve", eqTex, solTex,
        steps: [
          { title: "Rewrite as F(x) = LHS − RHS = 0", tex: `${astToTex(pL.ast)} - \\left(${astToTex(pR.ast)}\\right) = 0` },
          { title: "Locate real solutions on [-20, 20]", tex: roots.length ? `x \\approx ${solTex}` : "\\text{No real intersections found on } [-20, 20]" }
        ]
      };
    }

    return { error: "Unsupported equation format." };
  }

  function solveFreePolynomial(rawInput, customSynC = "", mode = "exact") {
    let s = preprocessExprRaw(rawInput).replace(/^(?:[a-zA-Z]\s*\(\s*x\s*\)|y)\s*=\s*/i, "").trim();
    if (!s) return { empty: true };

    const divSplit = splitTopLevelDivision(s);
    let P = null, D = null, hasExplicitDiv = false;
    if (divSplit) {
      const pAst = parseMathAST(divSplit.num), dAst = parseMathAST(divSplit.den);
      if (pAst.error || dAst.error) return { error: "Invalid division syntax." };
      P = evalAstToPoly(pAst.ast);
      D = evalAstToPoly(dAst.ast);
      hasExplicitDiv = true;
    } else {
      const pAst = parseMathAST(s);
      if (!pAst.error && pAst.ast) P = evalAstToPoly(pAst.ast);
      if (!P) P = parseCoeffList(s);
    }
    if (!P || P.length < 2) return { error: "Degree must be ≥ 1." };

    // Determine best default synthetic test c & divisor if none explicitly typed
    let synC = String(customSynC || "").trim();
    if (hasExplicitDiv && D && D.length === 2 && !D[0].isZero() && !synC) {
      synC = D[1].neg().div(D[0]).str();
    }
    if (!D || D.length < 2) {
      const fact = factorPolynomialExact(P);
      const firstRat = fact.rationalRoots[0];
      if (firstRat) {
        if (!synC) synC = firstRat.frac.str();
        D = [Frac.of(1), firstRat.frac.neg()];
      } else {
        if (!synC) synC = "1";
        D = [Frac.of(1), Frac.of(-1)];
      }
    }
    if (!synC) synC = "1";

    const res = analyzePolynomial(
      P.map((c) => c.str()).join(", "),
      synC,
      D.map((c) => c.str()).join(", "),
      mode
    );
    if (res.error) return res;
    return { ...res, hasExplicitDiv, divTex: formatPolyTex(D, "x", mode), synCUsed: synC };
  }

  function solveFreeRational(rawInput, mode = "exact") {
    let s = preprocessExprRaw(rawInput).replace(/^(?:[a-zA-Z]\s*\(\s*x\s*\)|y)\s*=\s*/i, "").trim();
    if (!s) return { empty: true };

    const rel = splitTopLevelRelation(s);
    let ineqOp = ">=";
    let hasExplicitIneq = false;
    let rat = null;

    if (rel.op && ["<", "<=", ">", ">="].includes(rel.op)) {
      ineqOp = rel.op;
      hasExplicitIneq = true;
      const pL = parseMathAST(rel.lhs), pR = parseMathAST(rel.rhs);
      if (pL.error || pR.error || pL.empty || pR.empty) return { error: "Incomplete inequality." };
      const rL = evalAstToRat(pL.ast), rR = evalAstToRat(pR.ast);
      if (!rL || !rR) return { error: "Invalid rational expression." };
      rat = {
        num: polySub(polyMul(rL.num, rR.den), polyMul(rR.num, rL.den)),
        den: polyMul(rL.den, rR.den)
      };
    } else {
      const pAst = parseMathAST(rel.lhs);
      if (pAst.error || pAst.empty) return { error: pAst.error || "Invalid syntax." };
      rat = evalAstToRat(pAst.ast);
    }

    if (!rat || !rat.num.length || !rat.den.length) {
      return { error: "Invalid rational expression." };
    }
    const res = analyzeRational(
      rat.num.map((c) => c.str()).join(", "),
      rat.den.map((c) => c.str()).join(", "),
      ineqOp,
      mode
    );
    if (res.error) return res;
    return { ...res, hasExplicitIneq, ineqOp };
  }

  // ---- Bivariate Polynomial Evaluator (for Circles & Lines in x, y) ----
  function evalAstToPolyXY(ast) {
    // Returns Map keyed by "dx,dy" -> Frac (supports up to degree 2 in x and y)
    const addM = (a, b, sign = 1) => {
      const out = new Map(a);
      for (const [k, v] of b.entries()) {
        const cur = out.get(k) || Frac.of(0);
        const nxt = sign > 0 ? cur.add(v) : cur.sub(v);
        if (nxt.isZero()) out.delete(k); else out.set(k, nxt);
      }
      return out;
    };
    const mulM = (a, b) => {
      const out = new Map();
      for (const [k1, v1] of a.entries()) {
        const [x1, y1] = k1.split(",").map(Number);
        for (const [k2, v2] of b.entries()) {
          const [x2, y2] = k2.split(",").map(Number);
          if (x1 + x2 + y1 + y2 > 4) return null;
          const k = `${x1 + x2},${y1 + y2}`;
          const nxt = (out.get(k) || Frac.of(0)).add(v1.mul(v2));
          if (nxt.isZero()) out.delete(k); else out.set(k, nxt);
        }
      }
      return out;
    };
    if (!ast) return null;
    if (ast.type === "num") {
      const f = tryParseFrac(ast.raw);
      return f ? new Map(f.isZero() ? [] : [["0,0", f]]) : null;
    }
    if (ast.type === "var") {
      if (ast.name === "x") return new Map([["1,0", Frac.of(1)]]);
      if (ast.name === "y") return new Map([["0,1", Frac.of(1)]]);
      return null;
    }
    if (ast.type === "paren") return evalAstToPolyXY(ast.arg);
    if (ast.type === "neg") {
      const m = evalAstToPolyXY(ast.arg);
      if (!m) return null;
      const out = new Map();
      for (const [k, v] of m.entries()) out.set(k, v.neg());
      return out;
    }
    if (ast.type === "bin") {
      const L = evalAstToPolyXY(ast.left), R = evalAstToPolyXY(ast.right);
      if (!L || !R) return null;
      if (ast.op === "+") return addM(L, R, 1);
      if (ast.op === "-") return addM(L, R, -1);
      if (ast.op === "*") return mulM(L, R);
      if (ast.op === "/") {
        if (R.size === 1 && R.has("0,0") && !R.get("0,0").isZero()) {
          const d = R.get("0,0");
          const out = new Map();
          for (const [k, v] of L.entries()) out.set(k, v.div(d));
          return out;
        }
        return null;
      }
      if (ast.op === "^") {
        if (R.size === 1 && R.has("0,0") && R.get("0,0").isInt()) {
          const n = Number(R.get("0,0").n);
          if (n < 0 || n > 2) return null;
          let acc = new Map([["0,0", Frac.of(1)]]);
          for (let k = 0; k < n; k++) { acc = mulM(acc, L); if (!acc) return null; }
          return acc;
        }
        return null;
      }
    }
    return null;
  }

  function solveFreeGeometry(rawInput, mode = "exact") {
    const s = preprocessExprRaw(rawInput);
    if (!s) return { empty: true };

    // Case 1: List of 2 or 3 points: (-2, -3), (4, 1), (-1, 7)
    const ptMatches = Array.from(s.matchAll(/\(\s*([^,()]+)\s*,\s*([^,()]+)\s*\)/g));
    if (ptMatches.length >= 2 && !s.includes("=")) {
      const pts = ptMatches.slice(0, 3).map((m) => ({ x: tryParseFrac(m[1]), y: tryParseFrac(m[2]) }));
      if (pts.every((p) => p.x && p.y)) {
        const hasP3 = pts.length >= 3;
        const p3 = hasP3 ? pts[2] : { x: Frac.of(0), y: Frac.of(0) };
        const res = analyzeLinesCircles("points", {
          x1: pts[0].x.str(), y1: pts[0].y.str(),
          x2: pts[1].x.str(), y2: pts[1].y.str(),
          x3: p3.x.str(), y3: p3.y.str()
        }, mode);
        if (!res.error) return { ...res, hasP3, badge: hasP3 ? "Lines & triangle" : "Segment & line" };
        return res;
      }
    }

    // Case 2: Equation in x and y (Circle or Line), optional "; (px, py)" external point
    const [eqPart, extPart] = s.split(";");
    const rel = splitTopLevelRelation(eqPart);
    if (rel.op === "=") {
      const pL = parseMathAST(rel.lhs), pR = parseMathAST(rel.rhs);
      if (pL.error || pR.error || pL.empty || pR.empty) return { error: "Incomplete equation." };
      const mL = evalAstToPolyXY(pL.ast), mR = evalAstToPolyXY(pR.ast);
      if (!mL || !mR) return { error: "Enter a circle or line equation in x and y." };
      // Combine mL - mR
      const diff = new Map(mL);
      for (const [k, v] of mR.entries()) {
        const nxt = (diff.get(k) || Frac.of(0)).sub(v);
        if (nxt.isZero()) diff.delete(k); else diff.set(k, nxt);
      }
      const get = (k) => diff.get(k) || Frac.of(0);
      const A = get("2,0"), B = get("0,2"), XY = get("1,1");
      const D = get("1,0"), E = get("0,1"), F = get("0,0");

      if (!XY.isZero()) return { error: "Cross-term xy is not a circle or line." };

      // Circle: A == B != 0
      if (!A.isZero() || !B.isZero()) {
        if (!A.sub(B).isZero() || A.isZero()) return { error: "Circle requires equal x² and y² coefficients." };
        let px = "0", py = "0";
        if (extPart) {
          const pm = extPart.match(/\(\s*([^,()]+)\s*,\s*([^,()]+)\s*\)/);
          if (pm && tryParseFrac(pm[1]) && tryParseFrac(pm[2])) {
            px = tryParseFrac(pm[1]).str();
            py = tryParseFrac(pm[2]).str();
          }
        }
        const res = analyzeLinesCircles("circle", {
          A: A.str(), D: D.str(), E: E.str(), F: F.str(), px, py
        }, mode);
        if (!res.error) return { ...res, hasExt: Boolean(extPart), badge: "Circle" };
        return res;
      }

      // Line: Dx + Ey + F = 0
      if (!D.isZero() || !E.isZero()) {
        let p1, p2;
        if (!E.isZero()) {
          // y = (-Dx - F)/E
          p1 = { x: Frac.of(0), y: F.neg().div(E) };
          p2 = { x: Frac.of(1), y: D.neg().sub(F).div(E) };
        } else {
          // Vertical line x = -F/D
          const xv = F.neg().div(D);
          p1 = { x: xv, y: Frac.of(0) };
          p2 = { x: xv, y: Frac.of(1) };
        }
        let p3 = { x: Frac.of(0), y: Frac.of(0) }, hasP3 = false;
        if (extPart) {
          const pm = extPart.match(/\(\s*([^,()]+)\s*,\s*([^,()]+)\s*\)/);
          if (pm && tryParseFrac(pm[1]) && tryParseFrac(pm[2])) {
            p3 = { x: tryParseFrac(pm[1]), y: tryParseFrac(pm[2]) };
            hasP3 = true;
          }
        }
        const res = analyzeLinesCircles("points", {
          x1: p1.x.str(), y1: p1.y.str(),
          x2: p2.x.str(), y2: p2.y.str(),
          x3: p3.x.str(), y3: p3.y.str()
        }, mode);
        if (!res.error) return { ...res, hasP3, isLineEq: true, badge: "Line" };
      }
    }
    return { error: "Invalid circle, line, or coordinate syntax." };
  }

  function solveFreeExpLog(rawInput, mode = "exact") {
    let s = preprocessExprRaw(rawInput);
    if (!s) return { empty: true };
    const isFuncDef = /^(?:[a-zA-Z]\s*\(\s*x\s*\)|y)\s*=\s*/i.test(s);
    const bodyOnly = s.replace(/^(?:[a-zA-Z]\s*\(\s*x\s*\)|y)\s*=\s*/i, "").trim();
    const rel = splitTopLevelRelation(s);
    const hasLog = /\b(?:log|ln|log2|log_[0-9a-z]+)/i.test(s);
    const hasX = /\bx\b/i.test(bodyOnly) || (parseMathAST(bodyOnly).ast && JSON.stringify(parseMathAST(bodyOnly).ast).includes('"name":"x"'));

    // Case 1: Function inverse f^-1(x) (when written as f(x) = ..., y = ..., or bare expression in x without =)
    if (isFuncDef || (!rel.op && hasX)) {
      const pAst = parseMathAST(bodyOnly);
      if (pAst.error || pAst.empty) return { error: pAst.error || "Invalid syntax." };
      // 1a. Rational linear (ax + b)/(cx + d) or linear ax + b
      const rat = evalAstToRat(pAst.ast);
      if (rat && rat.num.length <= 2 && rat.den.length <= 2) {
        const a = rat.num.length === 2 ? rat.num[0] : Frac.of(0);
        const b = rat.num.length === 2 ? rat.num[1] : rat.num[0];
        const c = rat.den.length === 2 ? rat.den[0] : Frac.of(0);
        const d = rat.den.length === 2 ? rat.den[1] : rat.den[0];
        const res = analyzeExpLog("inverse", { a: a.str(), b: b.str(), c: c.str(), d: d.str() }, mode);
        if (!res.error) return { ...res, badge: "Inverse f⁻¹(x)" };
        return res;
      }
      // 1b. Simple exponential b^(px + q) + k -> inverse log
      const expM = bodyOnly.match(/^([0-9]+(?:\.[0-9]+)?|e)\^(?:\(([^)]+)\)|([+-]?[0-9./]*x|[a-zA-Z]))(?:\s*([+-]\s*[0-9./]+))?$/i);
      if (expM) {
        const baseStr = expM[1];
        const expExpr = expM[2] || expM[3];
        const linP = parseMathAST(expExpr);
        const lin = linP.ast ? extractLinearCoeffs(evalAstToPoly(linP.ast)) : null;
        const kF = expM[4] ? tryParseFrac(expM[4].replace(/\s+/g, "")) : Frac.of(0);
        if (lin && !lin.a.isZero() && kF) {
          const logFn = baseStr === "e" ? "\\ln" : `\\log_{${baseStr}}`;
          const xMinusK = kF.isZero() ? "x" : kF.isPos() ? `x - ${kF.tex(mode)}` : `x + ${kF.abs().tex(mode)}`;
          const logPart = `${logFn}(${xMinusK})`;
          const numT = lin.b.isZero() ? logPart : lin.b.isPos() ? `${logPart} - ${lin.b.tex(mode)}` : `${logPart} + ${lin.b.abs().tex(mode)}`;
          const invTex = lin.a.isOne() ? numT : `\\frac{${numT}}{${lin.a.tex(mode)}}`;
          return {
            kind: "inverse", badge: "Inverse f⁻¹(x)",
            fTex: `f(x) = ${astToTex(pAst.ast)}`,
            invTex: `f^{-1}(x) = ${invTex}`,
            steps: [
              { title: "Swap x and y", tex: `x = ${astToTex(pAst.ast).replace(/x/g, "y")}` },
              { title: "Isolate exponential and take logarithm", tex: `${logPart} = ${formatPolyTex([lin.a, lin.b], "y", mode)}` },
              { title: "Solve for y = f⁻¹(x)", tex: `f^{-1}(x) = ${invTex}` }
            ]
          };
        }
      }
      // 1c. Simple log log_b(px + q) + k or ln(px + q) + k -> inverse exp
      const logInvM = bodyOnly.match(/^(ln|log|log2|log_([0-9]+))\(\s*([^)]+)\s*\)(?:\s*([+-]\s*[0-9./]+))?$/i);
      if (logInvM) {
        const fnRaw = logInvM[1].toLowerCase();
        const baseTex = fnRaw === "ln" ? "e" : fnRaw === "log" ? "10" : fnRaw === "log2" ? "2" : logInvM[2];
        const linP = parseMathAST(logInvM[3]);
        const lin = linP.ast ? extractLinearCoeffs(evalAstToPoly(linP.ast)) : null;
        const kF = logInvM[4] ? tryParseFrac(logInvM[4].replace(/\s+/g, "")) : Frac.of(0);
        if (lin && !lin.a.isZero() && kF) {
          const expArg = kF.isZero() ? "x" : kF.isPos() ? `x - ${kF.tex(mode)}` : `x + ${kF.abs().tex(mode)}`;
          const powTex = `${baseTex}^{${expArg}}`;
          const numT = lin.b.isZero() ? powTex : lin.b.isPos() ? `${powTex} - ${lin.b.tex(mode)}` : `${powTex} + ${lin.b.abs().tex(mode)}`;
          const invTex = lin.a.isOne() ? numT : `\\frac{${numT}}{${lin.a.tex(mode)}}`;
          return {
            kind: "inverse", badge: "Inverse f⁻¹(x)",
            fTex: `f(x) = ${astToTex(pAst.ast)}`,
            invTex: `f^{-1}(x) = ${invTex}`,
            steps: [
              { title: "Swap x and y and isolate the logarithm", tex: `${expArg} = ${fnRaw === "ln" ? "\\ln" : `\\log_{${baseTex}}`}(${formatPolyTex([lin.a, lin.b], "y", mode)})` },
              { title: "Rewrite in exponential form", tex: `${powTex} = ${formatPolyTex([lin.a, lin.b], "y", mode)}` },
              { title: "Solve for y = f⁻¹(x)", tex: `f^{-1}(x) = ${invTex}` }
            ]
          };
        }
      }
      return { error: "Unsupported function for exact symbolic inverse." };
    }

    // Case 2: Log evaluation (no =, no x)
    if (!rel.op && !hasX) {
      const singleLogM = s.match(/^(ln|log|log2|log_([0-9./]+))\(\s*([^)]+)\s*\)$/i);
      if (singleLogM) {
        const fnRaw = singleLogM[1].toLowerCase();
        const argVal = parseMathValue(singleLogM[3]);
        if (fnRaw === "ln") {
          if (argVal === null || argVal <= 0) return { error: "Argument must be > 0." };
          const v = Math.log(argVal);
          const vInt = Math.round(v);
          const exact = Math.abs(v - vInt) < 1e-7 ? String(vInt) : formatNumberClean(v, 5);
          return {
            kind: "log_eval", badge: "Log evaluation",
            exprTex: `\\ln\\left(${partialExprToTex(singleLogM[3])}\\right)`,
            ansTex: exact,
            steps: [{ title: "Evaluate natural logarithm (base e)", tex: `\\ln\\left(${partialExprToTex(singleLogM[3])}\\right) = ${exact}` }]
          };
        }
        const bStr = fnRaw === "log" ? "10" : fnRaw === "log2" ? "2" : singleLogM[2];
        const res = analyzeExpLog("log_eval", { base: bStr, arg: singleLogM[3] }, mode);
        if (!res.error) return { ...res, badge: "Log evaluation" };
        return res;
      }
      // General numeric/log expression evaluation
      const pAst = parseMathAST(s);
      if (pAst.error || pAst.empty) return { error: pAst.error || "Invalid syntax." };
      const val = evalAST(pAst.ast, 0, {}, {});
      if (!Number.isFinite(val)) return { error: "Undefined expression." };
      const ansTex = formatDetectedNumTex(val, false);
      return {
        kind: "log_eval", badge: "Evaluation",
        exprTex: astToTex(pAst.ast), ansTex,
        steps: [{ title: "Evaluate exact value", tex: `${astToTex(pAst.ast)} = ${ansTex}` }]
      };
    }

    // Case 3: Equation (=)
    if (rel.op === "=") {
      const pL = parseMathAST(rel.lhs), pR = parseMathAST(rel.rhs);
      if (pL.error || pR.error || pL.empty || pR.empty) return { error: "Incomplete equation." };
      const eqTex = `${astToTex(pL.ast)} = ${astToTex(pR.ast)}`;

      // 3a. Sum or difference of two logs: log_b(a1*x + s1) +/- log_b(a2*x + s2) = k
      const twoLogM = rel.lhs.match(/^(log|log2|log_([0-9]+))\(\s*([^)]+)\s*\)\s*([+-])\s*(log|log2|log_([0-9]+))\(\s*([^)]+)\s*\)$/i);
      if (twoLogM) {
        const b1 = twoLogM[1].toLowerCase() === "log" ? "10" : twoLogM[1].toLowerCase() === "log2" ? "2" : twoLogM[2];
        const signOp = twoLogM[4];
        const b2 = twoLogM[5].toLowerCase() === "log" ? "10" : twoLogM[5].toLowerCase() === "log2" ? "2" : twoLogM[6];
        const l1 = extractLinearCoeffs(evalAstToPoly(parseMathAST(twoLogM[3]).ast));
        const l2 = extractLinearCoeffs(evalAstToPoly(parseMathAST(twoLogM[7]).ast));
        const kF = tryParseFrac(rel.rhs);
        if (b1 === b2 && l1 && l2 && kF) {
          if (signOp === "+" && l1.a.isOne() && l2.a.isOne()) {
            const res = analyzeExpLog("log_eq", { base: b1, s1: l1.b.str(), s2: l2.b.str(), rhs: kF.str() }, mode);
            if (!res.error) return { ...res, badge: "Log equation" };
          } else if (signOp === "-" && kF.isInt() && Math.abs(Number(kF.n)) <= 10) {
            const baseF = tryParseFrac(b1);
            if (baseF && baseF.isPos() && !baseF.isOne()) {
              const rhsPow = baseF.pow(Number(kF.n));
              // (l1.a*x + l1.b) / (l2.a*x + l2.b) = rhsPow  =>  (l1.a - rhsPow*l2.a)x = rhsPow*l2.b - l1.b
              const coefX = l1.a.sub(rhsPow.mul(l2.a));
              const rhsC = rhsPow.mul(l2.b).sub(l1.b);
              const valid = [], extraneous = [];
              if (!coefX.isZero()) {
                const cand = rhsC.div(coefX);
                const v1 = l1.a.mul(cand).add(l1.b);
                const v2 = l2.a.mul(cand).add(l2.b);
                if (v1.isPos() && v2.isPos()) valid.push(cand);
                else extraneous.push(cand);
              }
              return {
                kind: "log_eq", badge: "Log equation", eqTex,
                valid, extraneous,
                solTex: valid.length ? `\\left\\{${valid.map((v) => v.tex(mode)).join(", ")}\\right\\}` : "\\emptyset",
                extTex: extraneous.length ? extraneous.map((v) => v.tex(mode)).join(", ") : "\\text{None}",
                steps: [
                  { title: "Condense difference via Quotient Property", tex: `\\log_{${baseF.tex(mode)}}\\left(\\frac{${formatPolyTex([l1.a, l1.b], "x", mode)}}{${formatPolyTex([l2.a, l2.b], "x", mode)}}\\right) = ${kF.tex(mode)}` },
                  { title: "Rewrite in exponential form", tex: `\\frac{${formatPolyTex([l1.a, l1.b], "x", mode)}}{${formatPolyTex([l2.a, l2.b], "x", mode)}} = ${baseF.tex(mode)}^{${kF.tex(mode)}} = ${rhsPow.tex(mode)}` },
                  { title: "Solve linear equation and check log arguments > 0", tex: valid.length ? `x = ${valid[0].tex(mode)} \\; (\\text{valid})` : (extraneous.length ? `x = ${extraneous[0].tex(mode)} \\text{ rejected (non-positive log argument)} \\implies \\emptyset` : "\\text{No solution}") }
                ]
              };
            }
          }
        }
      }

      // 3b. Single log equation: log_b(ax + c) = k or ln(ax + c) = k
      const oneLogM = rel.lhs.match(/^(ln|log|log2|log_([0-9]+))\(\s*([^)]+)\s*\)$/i);
      if (oneLogM) {
        const fnRaw = oneLogM[1].toLowerCase();
        const lin = extractLinearCoeffs(evalAstToPoly(parseMathAST(oneLogM[3]).ast));
        const kF = tryParseFrac(rel.rhs);
        if (lin && !lin.a.isZero() && kF) {
          if (fnRaw === "ln") {
            const rhsTex = kF.isZero() ? "1" : kF.isOne() ? "e" : `e^{${kF.tex(mode)}}`;
            const numT = lin.b.isZero() ? rhsTex : lin.b.isPos() ? `${rhsTex} - ${lin.b.tex(mode)}` : `${rhsTex} + ${lin.b.abs().tex(mode)}`;
            const solTex = lin.a.isOne() ? `x = ${numT}` : `x = \\frac{${numT}}{${lin.a.tex(mode)}}`;
            return {
              kind: "log_eq", badge: "Log equation", eqTex, solTex, extTex: "\\text{None}", extraneous: [],
              steps: [
                { title: "Exponentiate both sides with base e", tex: `${formatPolyTex([lin.a, lin.b], "x", mode)} = ${rhsTex}` },
                { title: "Solve for x (automatically satisfies argument > 0)", tex: solTex }
              ]
            };
          }
          const bStr = fnRaw === "log" ? "10" : fnRaw === "log2" ? "2" : oneLogM[2];
          const bF = tryParseFrac(bStr);
          if (bF && kF.isInt() && Math.abs(Number(kF.n)) <= 12) {
            const rhsVal = bF.pow(Number(kF.n));
            const sol = rhsVal.sub(lin.b).div(lin.a);
            return {
              kind: "log_eq", badge: "Log equation", eqTex, solTex: `x = ${sol.tex(mode)}`, extTex: "\\text{None}", extraneous: [],
              steps: [
                { title: "Rewrite in exponential form", tex: `${formatPolyTex([lin.a, lin.b], "x", mode)} = ${bF.tex(mode)}^{${kF.tex(mode)}} = ${rhsVal.tex(mode)}` },
                { title: "Solve for x and verify argument > 0", tex: `x = ${sol.tex(mode)}` }
              ]
            };
          }
        }
      }

      // 3c. Single exponential equation: b^(px + q) = rhs
      const expEqM = rel.lhs.match(/^([0-9./]+|e)\^(?:\(([^)]+)\)|([+-]?[0-9./]*x|[a-zA-Z]))$/i);
      if (expEqM) {
        const bRaw = expEqM[1];
        const lin = extractLinearCoeffs(evalAstToPoly(parseMathAST(expEqM[2] || expEqM[3]).ast));
        const rhsF = tryParseFrac(rel.rhs);
        if (lin && !lin.a.isZero() && rhsF) {
          if (bRaw === "e") {
            if (!rhsF.isPos()) return { kind: "exp_eq", badge: "Exp equation", eqTex, solTex: "\\emptyset", steps: [{ title: "Range check", tex: "e^u > 0 \\text{ cannot equal } " + rhsF.tex(mode) }] };
            const lnT = rhsF.isOne() ? "0" : `\\ln(${rhsF.tex(mode)})`;
            const numT = lin.b.isZero() ? lnT : lin.b.isPos() ? `${lnT} - ${lin.b.tex(mode)}` : `${lnT} + ${lin.b.abs().tex(mode)}`;
            const solTex = lin.a.isOne() ? `x = ${numT}` : `x = \\frac{${numT}}{${lin.a.tex(mode)}}`;
            return {
              kind: "exp_eq", badge: "Exp equation", eqTex, solTex,
              steps: [
                { title: "Take ln of both sides", tex: `${formatPolyTex([lin.a, lin.b], "x", mode)} = ${lnT}` },
                { title: "Solve for x", tex: solTex }
              ]
            };
          }
          const res = analyzeExpLog("exp_eq", { b: bRaw, px: lin.a.str(), q: lin.b.str(), rhs: rhsF.str() }, mode);
          if (!res.error) return { ...res, badge: "Exp equation" };
          return res;
        }
      }

      // 3d. General numeric fallback for arbitrary exp/log equations
      const fn = (x) => evalAST(pL.ast, x, {}, {}) - evalAST(pR.ast, x, {}, {});
      const roots = [];
      let px = -30, py = fn(-30);
      for (let i = 1; i <= 1200; i++) {
        const cx = -30 + i * 0.05;
        const cy = fn(cx);
        if (Number.isFinite(py) && Number.isFinite(cy) && py * cy <= 0 && Math.abs(cy - py) < 50) {
          let a = px, b = cx, fa = py;
          for (let k = 0; k < 30; k++) {
            const m = (a + b) / 2, fm = fn(m);
            if (!Number.isFinite(fm)) break;
            if (Math.abs(fm) < 1e-9) { a = b = m; break; }
            if (fa * fm <= 0) b = m; else { a = m; fa = fm; }
          }
          const rx = (a + b) / 2;
          if (Math.abs(fn(rx)) < 1e-4 && !roots.some((r) => Math.abs(r - rx) < 1e-3)) roots.push(rx);
        }
        px = cx; py = cy;
      }
      const solValsTex = roots.length ? roots.slice(0, 6).map((r) => formatDetectedNumTex(r, false)).join(",\\; ") : "\\emptyset";
      const solTex = roots.length ? `x = ${solValsTex}` : "\\emptyset";
      return {
        kind: hasLog ? "log_eq" : "exp_eq",
        badge: hasLog ? "Log equation" : "Exp equation",
        eqTex, solTex,
        extTex: "\\text{None}", extraneous: [],
        steps: [
          { title: "Isolate and check domain constraints", tex: eqTex },
          { title: "Solution", tex: roots.length ? solTex : "\\text{No real solution}" }
        ]
      };
    }

    return { error: "Invalid exponential or logarithmic syntax." };
  }

  function solveFreeTrig(rawInput, mode = "exact") {
    const s = preprocessExprRaw(rawInput);
    if (!s) return { empty: true };

    // Case 1: Terminal point (x, y)
    const ptM = s.match(/^\(\s*([^,()]+)\s*,\s*([^,()]+)\s*\)$/);
    if (ptM) {
      const res = analyzeTerminalPoint(ptM[1], ptM[2], mode);
      if (!res.error) return { ...res, kind: "terminal", badge: "Terminal point" };
      return res;
    }

    // Case 2: Inverse trig asin(...), arcsin(...), sin^-1(...), acos(...), atan(...)
    const invM = s.match(/^(arcsin|arccos|arctan|asin|acos|atan|sin\^\(?-1\)?|cos\^\(?-1\)?|tan\^\(?-1\)?)\(\s*(.+)\s*\)$/i);
    if (invM) {
      const rawFn = invM[1].toLowerCase();
      const fn = rawFn.includes("sin") ? "asin" : rawFn.includes("cos") ? "acos" : "atan";
      const res = analyzeInverseTrig(fn, invM[2]);
      if (!res.error) return { ...res, kind: "inverse", badge: "Inverse trig" };
      return res;
    }

    // Case 3: Trig wave function in x: y = A*fn(B*x - C*pi) + D
    const waveBody = s.replace(/^(?:[a-zA-Z]\s*\(\s*x\s*\)|y)\s*=\s*/i, "").trim();
    if (/(?:^|[^a-z])(?:sin|cos|tan|csc)\s*\(/i.test(waveBody) && /x(?![a-z])/i.test(waveBody)) {
      const wm = waveBody.match(/^([+-]?\s*[0-9./]*)?\s*\*?\s*(sin|cos|tan|csc)\(\s*([^)]+)\s*\)(?:\s*([+-]\s*[0-9./]+))?$/i);
      if (wm) {
        const aRaw = (wm[1] || "").replace(/\s+/g, "");
        const A = aRaw === "" || aRaw === "+" ? "1" : aRaw === "-" ? "-1" : aRaw;
        const fn = wm[2].toLowerCase();
        const inner = wm[3].replace(/\s+/g, "");
        const D = wm[4] ? wm[4].replace(/\s+/g, "") : "0";
        // Parse Bx - C*pi or (B_num*x/B_den) - C*pi
        const inM = inner.match(/^([+-]?[0-9./]*)?\*?x(?:\/([0-9]+))?(?:([+-])([0-9./]*)\*?pi(?:\/([0-9]+))?)?$/i);
        if (inM) {
          const bRaw = inM[1] || "";
          const bNumStr = bRaw === "" || bRaw === "+" ? "1" : bRaw === "-" ? "-1" : bRaw;
          const bNumF = tryParseFrac(bNumStr);
          const bDenF = inM[2] ? Frac.of(Number(inM[2])) : Frac.of(1);
          const B = bNumF ? bNumF.div(bDenF).str() : bNumStr;
          let C = "0";
          if (inM[3]) {
            const sign = inM[3] === "-" ? 1 : -1; // B*x - C*pi => minus means positive C
            const num = inM[4] ? tryParseFrac(inM[4]) : Frac.of(1);
            const den = inM[5] ? Frac.of(Number(inM[5])) : Frac.of(1);
            if (num) C = num.div(den).mul(sign).str();
          }
          const res = analyzeTrigWave({ fn, A, B, C, D, mode });
          if (!res.error) return { ...res, kind: "wave", badge: "Trig wave" };
        }
      }
      return { error: "Wave form must be A·fn(Bx − Cπ) + D." };
    }

    // Case 4: Angle (degrees or radians) with optional ", r = 6"
    const [angPart, rPart] = s.split(",");
    let rVal = 6;
    if (rPart) {
      const rm = rPart.match(/r\s*=\s*([0-9./]+)/i) || rPart.match(/([0-9./]+)/);
      if (rm) {
        const parsedR = parseMathValue(rm[1]);
        if (parsedR !== null && parsedR > 0) rVal = parsedR;
      }
    }
    const angClean = angPart.trim();
    const isDegExplicit = /°|deg/i.test(angClean);
    const hasPi = /pi/i.test(angClean);
    const val = parseMathValue(angClean.replace(/°|deg|rad/gi, ""));
    if (val !== null && Number.isFinite(val)) {
      const deg = (!isDegExplicit && hasPi) ? (val * 180) / Math.PI : val;
      const u = analyzeUnitCircle(Math.round(deg * 100) / 100, rVal, mode);
      return { ...u, kind: "unit", rVal, badge: "Unit circle" };
    }

    return { error: "Invalid angle, trig wave, inverse trig, or point." };
  }

  function solveFreeAnalyticTrig(rawInput, mode = "exact") {
    const s = preprocessExprRaw(rawInput);
    if (!s) return { empty: true };

    // Case 1: Double & half-angle with quadrant: sin(x) = 3/5, Q2  (or cos(x) = -4/5, Q3)
    const quadM = s.match(/,\s*Q\s*([1-4])\s*$/i);
    if (quadM) {
      const quad = Number(quadM[1]);
      const eqOnly = s.slice(0, quadM.index).trim();
      const dm = eqOnly.match(/^(sin|cos)\s*\(?[a-zθ]\)?\s*=\s*([+-]?[0-9]+)\s*\/\s*([0-9]+)$/i);
      if (dm) {
        const fn = dm[1].toLowerCase();
        const num = Number(dm[2]), den = Number(dm[3]);
        if (fn === "sin") {
          const res = analyzeAnalyticTrig("doublehalf", { num, den, quad }, mode);
          if (!res.error) return { ...res, badge: "Double & half-angle" };
          return res;
        }
        // Convert cos = num/den to sin = ±sqrt(den^2 - num^2)/den when Pythagorean
        const rem = den * den - num * num;
        const sq = Math.round(Math.sqrt(rem));
        if (rem > 0 && sq * sq === rem) {
          const sinSign = (quad === 1 || quad === 2) ? 1 : -1;
          const res = analyzeAnalyticTrig("doublehalf", { num: sinSign * sq, den, quad }, mode);
          if (!res.error) return { ...res, badge: "Double & half-angle" };
          return res;
        }
      }
      return { error: "Require sin(x) = p/q, Qk with |p| < q." };
    }

    // Case 2: Trig equation (=)
    const rel = splitTopLevelRelation(s);
    if (rel.op === "=") {
      const compact = s.replace(/\s+/g, "").toLowerCase();
      // Classic factoring trap: tan(x)sin^2(x) = tan(x)
      if (/^tan\(?x\)?\*?sin\^2\(?x\)?=tan\(?x\)$/.test(compact)) {
        return { ...analyzeAnalyticTrig("trigeq", { eqMode: "factor_trap" }, mode), badge: "Trig equation" };
      }
      // Classic quadratic: 2cos^2(x) - cos(x) - 1 = 0
      if (/^2\*?cos\^2\(?x\)?-cos\(?x\)?-1=0$/.test(compact)) {
        return { ...analyzeAnalyticTrig("trigeq", { eqMode: "quad_cos" }, mode), badge: "Trig equation" };
      }
      // Linear / multiple-angle: a*fn(k*x) + b = c  or  fn(k*x) = c
      const linM = compact.match(/^([+-]?[0-9./]*)?\*?(sin|cos|tan)\(([^)]+)\)([+-][^=]+)?=(.+)$/);
      if (linM) {
        const aRaw = linM[1] || "";
        const aVal = aRaw === "" || aRaw === "+" ? 1 : aRaw === "-" ? -1 : parseMathValue(aRaw);
        const fn = linM[2];
        const argStr = linM[3];
        const bVal = linM[4] ? parseMathValue(linM[4]) : 0;
        const cVal = parseMathValue(linM[5]);
        // Extract k from k*x or x/m
        let kStr = null;
        if (argStr === "x") kStr = "1";
        else if (/^[0-9./]+\*?x$/.test(argStr)) kStr = argStr.replace(/\*?x$/, "");
        else if (/^x\/[0-9]+$/.test(argStr)) kStr = `1/${argStr.slice(2)}`;
        if (kStr && aVal !== null && aVal !== 0 && bVal !== null && cVal !== null) {
          const target = (cVal - bVal) / aVal;
          // Format target cleanly if special value
          const rhsStr = Math.abs(target - Math.sqrt(3) / 2) < 1e-6 ? "sqrt(3)/2"
            : Math.abs(target + Math.sqrt(3) / 2) < 1e-6 ? "-sqrt(3)/2"
              : Math.abs(target - Math.SQRT2 / 2) < 1e-6 ? "sqrt(2)/2"
                : Math.abs(target + Math.SQRT2 / 2) < 1e-6 ? "-sqrt(2)/2"
                  : Math.abs(target - Math.sqrt(3)) < 1e-6 ? "sqrt(3)"
                    : Math.abs(target + Math.sqrt(3)) < 1e-6 ? "-sqrt(3)"
                      : Math.abs(target - Math.sqrt(3) / 3) < 1e-6 ? "sqrt(3)/3"
                        : Math.abs(target + Math.sqrt(3) / 3) < 1e-6 ? "-sqrt(3)/3"
                          : String(target);
          const res = analyzeAnalyticTrig("trigeq", { eqMode: "linear", eqFn: fn, eqK: kStr, eqRhs: rhsStr }, mode);
          if (!res.error) return { ...res, badge: "Trig equation" };
          return res;
        }
      }
      // General numeric trig equation solver on [0, 2pi)
      const pL = parseMathAST(rel.lhs), pR = parseMathAST(rel.rhs);
      if (pL.error || pR.error || pL.empty || pR.empty) return { error: "Incomplete equation." };
      const diffFn = (x) => evalAST(pL.ast, x, {}, {}) - evalAST(pR.ast, x, {}, {});
      const roots = [];
      const N = 720, dx = (2 * Math.PI) / N;
      if (Math.abs(diffFn(0)) < 1e-6) roots.push(0);
      let px = 0, py = diffFn(0);
      for (let i = 1; i <= N; i++) {
        const cx = i * dx, cy = diffFn(cx);
        if (Number.isFinite(py) && Number.isFinite(cy) && Math.abs(cy - py) < 20) {
          if (py * cy <= 0) {
            let a = px, b = cx, fa = py;
            for (let k = 0; k < 28; k++) {
              const m = (a + b) / 2, fm = diffFn(m);
              if (!Number.isFinite(fm)) break;
              if (Math.abs(fm) < 1e-9) { a = b = m; break; }
              if (fa * fm <= 0) b = m; else { a = m; fa = fm; }
            }
            const rx = (a + b) / 2;
            if (rx < 2 * Math.PI - 1e-4 && Math.abs(diffFn(rx)) < 1e-4 && !roots.some((r) => Math.abs(r - rx) < 1e-2)) {
              roots.push(rx);
            }
          }
        }
        px = cx; py = cy;
      }
      const eqTex = `${astToTex(pL.ast)} = ${astToTex(pR.ast)}`;
      const intervalTex = roots.length
        ? `\\left\\{${roots.map((r) => formatDetectedNumTex(r, true)).join(",\\; ")}\\right\\}`
        : "\\emptyset";
      return {
        kind: "trigeq", badge: "Trig equation", kindLabel: "Solutions on [0, 2π)",
        eqTex, generalTex: "\\text{Periodic with } + 2n\\pi", intervalTex,
        steps: [
          { title: "Rewrite equation", tex: eqTex },
          { title: "Exact solutions on [0, 2π)", tex: `x \\in ${intervalTex}` }
        ]
      };
    }

    // Case 3: Exact trig angle evaluation: cos(15°), sin(75°), tan(105°), sin(5pi/12)
    const angEvM = s.match(/^(sin|cos|tan)\(\s*([^)]+)\s*\)$/i);
    if (angEvM && !/\bx\b/i.test(angEvM[2])) {
      const fn = angEvM[1].toLowerCase();
      const rawA = angEvM[2].trim();
      const hasPi = /pi/i.test(rawA);
      const val = parseMathValue(rawA.replace(/°|deg|rad/gi, ""));
      if (val !== null) {
        const deg = hasPi ? Math.round((val * 180) / Math.PI) : Math.round(val);
        const normDeg = ((deg % 360) + 360) % 360;
        if ([15, 75, 105, 165, 195, 255, 285, 345].includes(normDeg)) {
          const res = analyzeAnalyticTrig("sumdiff", { fn, angleDeg: normDeg }, mode);
          if (!res.error) return { ...res, badge: "Sum & difference" };
        }
        // Standard unit circle angle
        const u = analyzeUnitCircle(deg, 1, mode);
        return {
          kind: "sumdiff", badge: "Exact value", angleDeg: deg, radTex: u.radTex, ansTex: u.vals[fn],
          steps: [
            { title: "Locate angle on unit circle", tex: `${deg}^\\circ = ${u.radTex} \\quad (${u.quadrant})` },
            { title: "Evaluate exact ratio", tex: `\\${fn}(${deg}^\\circ) = ${u.vals[fn]}` }
          ]
        };
      }
    }

    // Case 4: Auxiliary wave A sin(x) + B cos(x)
    const auxCompact = s.replace(/\s+/g, "");
    const auxM = auxCompact.match(/^([+-]?[0-9./]*)?\*?sin\(?x\)?([+-][0-9./]*)?\*?cos\(?x\)?$/i);
    if (auxM) {
      const aR = auxM[1] || "";
      const bR = auxM[2] || "";
      const A = aR === "" || aR === "+" ? "1" : aR === "-" ? "-1" : aR;
      const B = bR === "+" ? "1" : bR === "-" ? "-1" : bR;
      const res = analyzeAnalyticTrig("aux", { A, B }, mode);
      if (!res.error) return { ...res, badge: "Auxiliary wave" };
      return res;
    }

    return { error: "Invalid analytic trig expression." };
  }

  const API = {
    Frac,
    tryParseFrac,
    simplifySqrtInt,
    formatSqrtRatioTex,
    formatSqrtRatioStr,
    formatComplexTex,
    formatComplexStr,
    formatPiFracTex,
    formatPiFracStr,
    formatNumberClean,
    formatPolyTex,
    formatPolyStr,
    parseCoeffList,
    polyAdd,
    polySub,
    polyMul,
    polyLongDiv,
    syntheticDivide,
    evalPolyFrac,
    evalPolyNum,
    rationalZeroCandidates,
    descartesSigns,
    factorPolynomialExact,
    FUNC_FAMILIES,
    SPECIAL_ANGLES,
    analyzeFunctionTransform,
    analyzeCompositeDomain,
    analyzeAlgebra,
    analyzeLinesCircles,
    analyzePolynomial,
    analyzeRational,
    analyzeExpLog,
    analyzeUnitCircle,
    analyzeTerminalPoint,
    analyzeTrigWave,
    analyzeInverseTrig,
    analyzeAnalyticTrig,
    parseMathValue,
    parseComplexInput,
    parseSetNumbers,
    parseIntervalInput,
    intervalsEqual,
    precheckAnswer,
    gradeAnswer,
    EXAM_TOPICS,
    DRILL_TOPICS,
    generateQuestion,
    generateExam,
    compileExpressionList,
    findKeyPointsInView,
    analyzeFreeExpression,
    analyzePrecalcFunction,
    partialExprToTex,
    solveFreeAlgebra,
    solveFreePolynomial,
    solveFreeRational,
    solveFreeGeometry,
    solveFreeExpLog,
    solveFreeTrig,
    solveFreeAnalyticTrig
  };

  if (typeof module !== "undefined" && module.exports) module.exports = API;
  if (root) root.CalculusEngine = API;
})(typeof window !== "undefined" ? window : globalThis);
