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
        { id: "c6_sumdiff", label: "Sum & difference identities", section: "§6.2", keywords: "sum difference 15 75 105 255 cos alpha minus beta quadrant" },
        { id: "c6_aux_double", label: "k·sin(x+α), double & half-angle", section: "§6.2–6.3", keywords: "auxiliary angle double angle half angle triple quadruple power reducing quadrant" },
        { id: "c6_prodsum", label: "Product-to-sum & sum-to-product", section: "§6.4", keywords: "product to sum sum to product trig identity evaluate solve" },
        { id: "c6_trigeq", label: "Trigonometric equations on [0, 2π)", section: "§6.5", keywords: "trig equation solve interval multiple angle factoring root loss squaring extraneous" }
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

      // ---------------------------------------------------------------------
      // MODULE 2 (§2.1–2.8): LINES, CIRCLES & FUNCTIONS — OVERHAULED
      // ---------------------------------------------------------------------
      case "c2_circle": {
        if (diff === "easy") {
          const variant = pick(["circ_std_read", "dist_midpoint", "circ_gen_monic"]);
          if (variant === "circ_std_read") {
            const h = randNZ(-7, 7), k = randNZ(-7, 7), r = randInt(2, 8);
            const eqTex = `(${formatLinFactorTex(h, "x")})^2 + (${formatLinFactorTex(k, "y")})^2 = ${r * r}`;
            return base({
              variant,
              prompt: `Identify the center $(h, k)$ and radius $r$ of the circle: $$${eqTex}$$`,
              promptClean: `Find the center $(h, k)$ and radius $r$ of $${eqTex}$.`,
              inputType: "number",
              fields: [
                { key: "h", label: "Center h", placeholder: "Exact integer or fraction", fmt: "number", expected: h },
                { key: "k", label: "Center k", placeholder: "Exact integer or fraction", fmt: "number", expected: k },
                { key: "r", label: "Radius r", placeholder: "Non-negative number", fmt: "number", expected: r }
              ],
              answerTex: `\\text{Center } (${h}, ${k}),\\; r = ${r}`,
              hint: `Match $(x - h)^2 + (y - k)^2 = r^2$ — watch the signs on $h$ and $k$, and take $\\sqrt{${r * r}}$.`,
              solution: `Comparing with $(x - h)^2 + (y - k)^2 = r^2$ gives $(h, k) = (${h}, ${k})$ and $r = \\sqrt{${r * r}} = ${r}$.`,
              docKey: "geo-circles",
              workspaceLink: { mode: "geometry", state: { kind: "circle", A: 1, D: -2 * h, E: -2 * k, F: h * h + k * k - r * r } }
            });
          }
          if (variant === "dist_midpoint") {
            // Pythagorean triple distance + exact midpoint
            const [dx0, dy0, dist] = pick([[3, 4, 5], [6, 8, 10], [5, 12, 13], [8, 6, 10], [4, 3, 5]]);
            const sx = pick([-1, 1]), sy = pick([-1, 1]);
            const x1 = randInt(-5, 5), y1 = randInt(-5, 5);
            const x2 = x1 + sx * dx0, y2 = y1 + sy * dy0;
            const mx = new Frac(x1 + x2, 2), my = new Frac(y1 + y2, 2);
            return base({
              variant,
              prompt: `For the segment joining $A(${x1}, ${y1})$ and $B(${x2}, ${y2})$, find the exact **distance** $d$ and midpoint $(x_m, y_m)$.`,
              promptClean: `Find the distance $d$ and midpoint $(x_m, y_m)$ between $(${x1}, ${y1})$ and $(${x2}, ${y2})$.`,
              inputType: "number",
              fields: [
                { key: "d", label: "Distance d", placeholder: "Positive number", fmt: "number", expected: dist },
                { key: "mx", label: "Midpoint x_m", placeholder: "Exact integer or fraction", fmt: "number", expected: mx.val() },
                { key: "my", label: "Midpoint y_m", placeholder: "Exact integer or fraction", fmt: "number", expected: my.val() }
              ],
              answerTex: `d = ${dist}, \\quad M = \\left(${mx.tex()},\\; ${my.tex()}\\right)`,
              hint: `Use $d = \\sqrt{(x_2-x_1)^2 + (y_2-y_1)^2}$ and $M = \\left(\\frac{x_1+x_2}{2}, \\frac{y_1+y_2}{2}\\right)$.`,
              solution: `$d = \\sqrt{(${x2 - x1})^2 + (${y2 - y1})^2} = \\sqrt{${dist * dist}} = ${dist}$, and $M = \\left(${mx.tex()}, ${my.tex()}\\right)$.`,
              docKey: "geo-lines",
              workspaceLink: { mode: "geometry", state: { kind: "points", x1, y1, x2, y2 } }
            });
          }
          const h = randNZ(-6, 6), k = randNZ(-6, 6), r = randInt(2, 7);
          const D = -2 * h, E = -2 * k, F = h * h + k * k - r * r;
          const res = analyzeLinesCircles("circle", { A: 1, D, E, F });
          return base({
            variant,
            prompt: `Complete the square on the circle equation to find its center $(h, k)$ and radius $r$: $$${res.genTex}$$`,
            promptClean: `Find the center $(h, k)$ and radius $r$ of $${res.genTex}$.`,
            inputType: "number",
            fields: [
              { key: "h", label: "Center h", placeholder: "Exact integer or fraction", fmt: "number", expected: h },
              { key: "k", label: "Center k", placeholder: "Exact integer or fraction", fmt: "number", expected: k },
              { key: "r", label: "Radius r", placeholder: "Non-negative number", fmt: "number", expected: r }
            ],
            answerTex: `\\text{Center } (${h}, ${k}),\\; r = ${r}`,
            hint: `Group $x$ and $y$ terms and add $(D/2)^2$ and $(E/2)^2$ to both sides.`,
            solution: `Standard form: $${res.stdTex}$, giving center $(${h}, ${k})$ and $r = ${r}$.`,
            docKey: "geo-circles",
            workspaceLink: { mode: "geometry", state: { kind: "circle", A: 1, D, E, F } }
          });
        }

        if (diff === "normal") {
          const variant = pick(["circ_diameter", "circ_nonmonic", "right_tri_x"]);
          if (variant === "circ_diameter") {
            // Slide 12 Ex 2: circle from diameter endpoints (x1, y1) and (x2, y2)
            const [rx, ry, r] = pick([[3, 4, 5], [4, 3, 5], [5, 12, 13], [6, 8, 10], [0, 4, 4], [5, 0, 5]]);
            const h = randInt(-4, 4), k = randInt(-4, 4);
            const sx = pick([-1, 1]), sy = pick([-1, 1]);
            const x1 = h - sx * rx, y1 = k - sy * ry;
            const x2 = h + sx * rx, y2 = k + sy * ry;
            return base({
              variant,
              prompt: `A circle has diameter endpoints $A(${x1}, ${y1})$ and $B(${x2}, ${y2})$. Find its center $(h, k)$ and radius $r$.`,
              promptClean: `Find the center $(h, k)$ and radius $r$ of the circle with diameter endpoints $(${x1}, ${y1})$ and $(${x2}, ${y2})$.`,
              inputType: "number",
              fields: [
                { key: "h", label: "Center h", placeholder: "Exact integer or fraction", fmt: "number", expected: h },
                { key: "k", label: "Center k", placeholder: "Exact integer or fraction", fmt: "number", expected: k },
                { key: "r", label: "Radius r", placeholder: "Non-negative number", fmt: "number", expected: r }
              ],
              answerTex: `\\text{Center } (${h}, ${k}),\\; r = ${r}`,
              hint: `The center is the midpoint of $AB$, and the radius is half the diameter length $\\frac{1}{2}|AB|$.`,
              solution: `Midpoint gives $(h, k) = (${h}, ${k})$, and $r = \\sqrt{(${x2 - h})^2 + (${y2 - k})^2} = ${r}$.`,
              docKey: "geo-circles",
              workspaceLink: { mode: "geometry", state: { kind: "circle", A: 1, D: -2 * h, E: -2 * k, F: h * h + k * k - r * r } }
            });
          }
          if (variant === "right_tri_x") {
            // Slide 6 Skill Practice: M(x1,y1), P(x2,y2), Q(x,y3) forms a right angle at P!
            // (P - M) · (Q - P) = 0 => (x2-x1)(x-x2) + (y2-y1)(y3-y2) = 0
            const x1 = randInt(-4, 2), y1 = randInt(-4, 2);
            const dx = pick([2, 3, 4, -2, -3]), dy = pick([2, 3, 4, -2, -3]);
            const x2 = x1 + dx, y2 = y1 + dy;
            const t = randNZ(-2, 2);
            const x3 = x2 - dy * t, y3 = y2 + dx * t;
            return base({
              variant,
              prompt: `Find the value of $x$ so that the triangle with vertices $M(${x1}, ${y1})$, $P(${x2}, ${y2})$, and $Q(x, ${y3})$ has a **right angle at $P$**.`,
              promptClean: `Find $x$ such that $\\angle MPQ = 90^\\circ$ for $M(${x1}, ${y1})$, $P(${x2}, ${y2})$, and $Q(x, ${y3})$.`,
              inputType: "number",
              fields: [{ key: "ans", label: "Value of x", placeholder: "Exact integer or fraction", fmt: "number", expected: x3 }],
              answerTex: `x = ${x3}`,
              hint: `Use perpendicular slopes $m_{MP} \\cdot m_{PQ} = -1$ (or Pythagoras $|MP|^2 + |PQ|^2 = |MQ|^2$).`,
              solution: `$m_{MP} = \\frac{${dy}}{${dx}}$, so $m_{PQ} = \\frac{${y3 - y2}}{x - (${x2})} = -\\frac{${dx}}{${dy}} \\implies x = ${x3}$.`,
              docKey: "geo-lines",
              workspaceLink: { mode: "geometry", state: { kind: "points", x1, y1, x2, y2, x3, y3 } }
            });
          }
          const h = randNZ(-5, 5), k = randNZ(-5, 5), r = randInt(2, 6);
          const A = pick([2, 3]);
          const D = -2 * A * h, E = -2 * A * k, F = A * (h * h + k * k - r * r);
          const res = analyzeLinesCircles("circle", { A, D, E, F });
          return base({
            variant,
            prompt: `Divide out the leading coefficient and complete the square to find $(h, k)$ and $r$: $$${res.genTex}$$`,
            promptClean: `Find the center $(h, k)$ and radius $r$ of $${res.genTex}$.`,
            inputType: "number",
            fields: [
              { key: "h", label: "Center h", placeholder: "Exact integer or fraction", fmt: "number", expected: h },
              { key: "k", label: "Center k", placeholder: "Exact integer or fraction", fmt: "number", expected: k },
              { key: "r", label: "Radius r", placeholder: "Non-negative number", fmt: "number", expected: r }
            ],
            answerTex: `\\text{Center } (${h}, ${k}),\\; r = ${r}`,
            hint: `Divide every term by $${A}$ first, then complete the square in $x$ and $y$.`,
            solution: `Dividing by $${A}$ and completing the square gives $${res.stdTex}$, so center $(${h}, ${k})$ and $r = ${r}$.`,
            docKey: "geo-circles",
            workspaceLink: { mode: "geometry", state: { kind: "circle", A, D, E, F } }
          });
        }

        if (diff === "hard") {
          const variant = pick(["circ_origin_dist", "circ_factored_slide15", "circ_frac_center"]);
          if (variant === "circ_origin_dist") {
            // Slide 14 Ex 5: shortest or longest distance from origin to circle!
            const [h0, k0, oc] = pick([[3, 4, 5], [4, 3, 5], [6, 8, 10], [5, 12, 13], [8, 6, 10]]);
            const h = h0 * pick([-1, 1]), k = k0 * pick([-1, 1]);
            const r = randInt(1, oc - 2); // Origin strictly outside circle!
            const askMax = Math.random() < 0.5;
            const ans = askMax ? oc + r : oc - r;
            const D = -2 * h, E = -2 * k, F = h * h + k * k - r * r;
            const res = analyzeLinesCircles("circle", { A: 1, D, E, F });
            return base({
              variant,
              prompt: `Find the **${askMax ? "longest" : "shortest"} distance** from the origin $(0, 0)$ to a point on the circle: $$${res.genTex}$$`,
              promptClean: `Find the ${askMax ? "longest" : "shortest"} distance from $(0, 0)$ to the circle $${res.genTex}$.`,
              inputType: "number",
              fields: [{ key: "ans", label: askMax ? "Longest distance" : "Shortest distance", placeholder: "Exact non-negative value", fmt: "number", expected: ans }],
              answerTex: String(ans),
              hint: `Complete the square to find center $C(h, k)$ and radius $r$, compute $d(O, C) = \\sqrt{h^2 + k^2}$, then ${askMax ? "add" : "subtract"} $r$.`,
              solution: `Center is $C(${h}, ${k})$ and $r = ${r}$. Since $d(O, C) = \\sqrt{(${h})^2+(${k})^2} = ${oc}$, the ${askMax ? "longest" : "shortest"} distance is $${oc} ${askMax ? "+" : "-"} ${r} = ${ans}$.`,
              docKey: "geo-circles",
              workspaceLink: { mode: "geometry", state: { kind: "circle", A: 1, D, E, F } }
            });
          }
          if (variant === "circ_factored_slide15") {
            // Slide 15 Ex 6: (x - x1)(x - x2) + (y - y1)(y - y2) = 0 -> diameter endpoints (x1, y1) and (x2, y2)!
            const [rx, ry, r] = pick([[3, 4, 5], [4, 3, 5], [6, 8, 10], [5, 12, 13]]);
            const h = randInt(-3, 4), k = randInt(-3, 4);
            const x1 = h - rx, x2 = h + rx, y1 = k - ry, y2 = k + ry;
            const eqTex = `(${formatLinFactorTex(x1, "x")})(${formatLinFactorTex(x2, "x")}) + (${formatLinFactorTex(y1, "y")})(${formatLinFactorTex(y2, "y")}) = 0`;
            return base({
              variant,
              prompt: `Expand and complete the square to find the center $(h, k)$ and radius $r$ of the circle: $$${eqTex}$$`,
              promptClean: `Find the center $(h, k)$ and radius $r$ of $${eqTex}$.`,
              inputType: "number",
              fields: [
                { key: "h", label: "Center h", placeholder: "Exact integer or fraction", fmt: "number", expected: h },
                { key: "k", label: "Center k", placeholder: "Exact integer or fraction", fmt: "number", expected: k },
                { key: "r", label: "Radius r", placeholder: "Non-negative number", fmt: "number", expected: r }
              ],
              answerTex: `\\text{Center } (${h}, ${k}),\\; r = ${r}`,
              hint: `Expand both products into general form (or note that $(x-x_1)(x-x_2)+(y-y_1)(y-y_2)=0$ has diameter endpoints $(${x1}, ${y1})$ and $(${x2}, ${y2})$).`,
              solution: `Expanding gives $(x - (${h}))^2 + (y - (${k}))^2 = ${r * r}$, so center $(${h}, ${k})$ and $r = ${r}$.`,
              docKey: "geo-circles",
              workspaceLink: { mode: "geometry", state: { kind: "circle", A: 1, D: -2 * h, E: -2 * k, F: h * h + k * k - r * r } }
            });
          }
          // Fractional center (h/2, k/2) from 2x^2 + 2y^2 + Dx + Ey + F = 0
          const hn = pick([-5, -3, -1, 1, 3, 5]), kn = pick([-5, -3, -1, 1, 3, 5]);
          const hF = new Frac(hn, 2), kF = new Frac(kn, 2);
          const r = pick([2, 3, 4, 5]);
          // 4(x - hn/2)^2 + 4(y - kn/2)^2 = 4 r^2 => 4x^2 + 4y^2 - 4*hn x - 4*kn y + (hn^2 + kn^2 - 4r^2) = 0
          const A = 4, D = -4 * hn, E = -4 * kn, F = hn * hn + kn * kn - 4 * r * r;
          const res = analyzeLinesCircles("circle", { A, D, E, F });
          return base({
            variant,
            prompt: `Complete the square to find the exact center $(h, k)$ and radius $r$: $$${res.genTex}$$`,
            promptClean: `Find $(h, k)$ and $r$ of $${res.genTex}$.`,
            inputType: "number",
            fields: [
              { key: "h", label: "Center h", placeholder: "Exact integer or fraction", fmt: "number", expected: hF.val() },
              { key: "k", label: "Center k", placeholder: "Exact integer or fraction", fmt: "number", expected: kF.val() },
              { key: "r", label: "Radius r", placeholder: "Non-negative number", fmt: "number", expected: r }
            ],
            answerTex: `\\text{Center } \\left(${hF.tex()},\\; ${kF.tex()}\\right),\\; r = ${r}`,
            hint: `Divide by $${A}$ first so the coefficients of $x^2$ and $y^2$ are $1$, then complete the square.`,
            solution: `Dividing by $${A}$ yields $${res.stdTex}$, giving center $\\left(${hF.tex()}, ${kF.tex()}\\right)$ and $r = ${r}$.`,
            docKey: "geo-circles",
            workspaceLink: { mode: "geometry", state: { kind: "circle", A, D, E, F } }
          });
        }

        // EXTREME: factored circle + shortest/longest origin dist (Slide 15 Ex 6!), parameter k for target radius/degeneracy, or radical origin distance
        const variant = pick(["circ_factored_origin", "circ_param_k", "circ_origin_rad"]);
        if (variant === "circ_factored_origin") {
          const [h0, k0, oc] = pick([[3, 4, 5], [4, 3, 5], [5, 12, 13], [6, 8, 10]]);
          const h = h0 * pick([-1, 1]), k = k0 * pick([-1, 1]);
          const [rx, ry, r] = pick([[3, 4, 5], [1, 0, 1], [0, 3, 3], [2, 0, 2]]).map((v) => v);
          if (r >= oc) return generateQuestion("c2_circle", diff);
          const x1 = h - rx, x2 = h + rx, y1 = k - ry, y2 = k + ry;
          if (rx === 0 || ry === 0) {
            // Use genuine distinct factors: pick h, k with r = sqrt(rx^2+ry^2) < oc
            const h2 = 3, k2 = 4, rx2 = 2, ry2 = 2; // oc = 5, r = 2*sqrt(2)
            const askMax = Math.random() < 0.5;
            const eqTex = `(${formatLinFactorTex(h2 - rx2, "x")})(${formatLinFactorTex(h2 + rx2, "x")}) + (${formatLinFactorTex(k2 - ry2, "y")})(${formatLinFactorTex(k2 + ry2, "y")}) = 0`;
            const ansVal = askMax ? 5 + 2 * Math.SQRT2 : 5 - 2 * Math.SQRT2;
            const ansTex = askMax ? `5 + 2\\sqrt{2}` : `5 - 2\\sqrt{2}`;
            return base({
              variant,
              prompt: `Find the exact **${askMax ? "longest" : "shortest"} distance** from the origin $(0, 0)$ to the circle: $$${eqTex}$$`,
              promptClean: `Find the exact ${askMax ? "longest" : "shortest"} distance from $(0, 0)$ to $${eqTex}$.`,
              inputType: "number",
              fields: [{ key: "ans", label: "Exact distance (use sqrt)", placeholder: "Exact value using sqrt(...)", fmt: "number", expected: ansVal }],
              answerTex: ansTex,
              hint: `Find center $(h, k)$ and radius $r$, compute $d(O, C) = \\sqrt{h^2 + k^2}$, then ${askMax ? "add" : "subtract"} $r$.`,
              solution: `Center is $(3, 4)$ so $d(O, C) = 5$, and $r = \\sqrt{2^2 + 2^2} = 2\\sqrt{2}$. Distance is $${ansTex}$.`,
              docKey: "geo-circles",
              workspaceLink: { mode: "geometry", state: { kind: "circle", A: 1, D: -6, E: -8, F: 17 } }
            });
          }
          const askMax = Math.random() < 0.5;
          const ans = askMax ? oc + r : oc - r;
          const eqTex = `(${formatLinFactorTex(x1, "x")})(${formatLinFactorTex(x2, "x")}) + (${formatLinFactorTex(y1, "y")})(${formatLinFactorTex(y2, "y")}) = 0`;
          return base({
            variant,
            prompt: `Find the exact **${askMax ? "longest" : "shortest"} distance** from the origin $(0, 0)$ to the circle: $$${eqTex}$$`,
            promptClean: `Find the exact ${askMax ? "longest" : "shortest"} distance from $(0, 0)$ to $${eqTex}$.`,
            inputType: "number",
            fields: [{ key: "ans", label: "Exact distance", placeholder: "Exact non-negative value", fmt: "number", expected: ans }],
            answerTex: String(ans),
            hint: `Expand and complete the square to get center $C(${h}, ${k})$ and $r = ${r}$, then compute $|d(O, C) ${askMax ? "+" : "-"} r|$.`,
            solution: `Center $C(${h}, ${k})$ has $d(O, C) = ${oc}$ and $r = ${r}$, so ${askMax ? "longest" : "shortest"} distance is $${oc} ${askMax ? "+" : "-"} ${r} = ${ans}$.`,
            docKey: "geo-circles",
            workspaceLink: { mode: "geometry", state: { kind: "circle", A: 1, D: -2 * h, E: -2 * k, F: h * h + k * k - r * r } }
          });
        }
        if (variant === "circ_param_k") {
          const A = pick([1, 2, 3]), h = randNZ(-5, 5), k = randNZ(-5, 5);
          const targetR = pick([0, 3, 4, 5]);
          const cAns = A * (h * h + k * k - targetR * targetR);
          const D = -2 * A * h, E = -2 * A * k;
          const aStr = A === 1 ? "" : String(A);
          const dStr = D < 0 ? `- ${Math.abs(D)}x` : `+ ${D}x`;
          const eStr = E < 0 ? `- ${Math.abs(E)}y` : `+ ${E}y`;
          const eqTex = `${aStr}x^2 + ${aStr}y^2 ${dStr} ${eStr} + c = 0`;
          return base({
            variant,
            prompt: targetR === 0
              ? `Find the constant $c$ so that $${eqTex}$ represents a **degenerate single point** ($r = 0$).`
              : `Find the constant $c$ so that $${eqTex}$ is a circle of radius $r = ${targetR}$.`,
            promptClean: targetR === 0 ? `Find $c$ so $${eqTex}$ is a single point.` : `Find $c$ so $${eqTex}$ has radius $r = ${targetR}$.`,
            inputType: "number",
            fields: [{ key: "ans", label: "Constant c", placeholder: "Exact integer or fraction", fmt: "number", expected: cAns }],
            answerTex: `c = ${cAns}`,
            hint: `${A > 1 ? `Divide by $${A}$ first, then complete ` : "Complete "}the square and set the right-hand side equal to $r^2 = ${targetR * targetR}$.`,
            solution: `Completing the square gives $(x - (${h}))^2 + (y - (${k}))^2 = ${h * h + k * k} - \\frac{c}{${A}} = ${targetR * targetR} \\implies c = ${cAns}$.`,
            docKey: "geo-circles",
            workspaceLink: { mode: "geometry", state: { kind: "circle", A, D, E, F: cAns } }
          });
        }
        // circ_origin_rad: exact radical shortest/longest distance from origin (Slide 14 Ex 5 exact radical style!)
        const h = randNZ(-5, 5), k = randNZ(-5, 5);
        const ocSq = h * h + k * k;
        if (Number.isInteger(Math.sqrt(ocSq)) || ocSq <= 9) return generateQuestion("c2_circle", diff);
        const r = randInt(1, Math.floor(Math.sqrt(ocSq)) - 1);
        const askMax = Math.random() < 0.5;
        const { out, rem } = simplifyRadParts(ocSq);
        const radTex = out === 1 ? `\\sqrt{${rem}}` : `${out}\\sqrt{${rem}}`;
        const ansVal = askMax ? Math.sqrt(ocSq) + r : Math.sqrt(ocSq) - r;
        const ansTex = askMax ? `${radTex} + ${r}` : `${radTex} - ${r}`;
        const D = -2 * h, E = -2 * k, F = ocSq - r * r;
        const res = analyzeLinesCircles("circle", { A: 1, D, E, F });
        return base({
          variant,
          prompt: `Find the exact **${askMax ? "longest" : "shortest"} distance** from the origin $(0, 0)$ to a point on: $$${res.genTex}$$`,
          promptClean: `Find the exact ${askMax ? "longest" : "shortest"} distance from $(0, 0)$ to $${res.genTex}$.`,
          inputType: "number",
          fields: [{ key: "ans", label: "Exact distance (use sqrt)", placeholder: "Exact radical expression using sqrt(...)", fmt: "number", expected: ansVal }],
          answerTex: ansTex,
          hint: `Find center $C(h, k)$ and $r$, compute $d(O, C) = \\sqrt{h^2 + k^2}$, then take $d(O, C) ${askMax ? "+" : "-"} r$.`,
          solution: `Center is $(${h}, ${k})$ with $r = ${r}$, so $d(O, C) = \\sqrt{${ocSq}} = ${radTex}$ and distance $= ${ansTex}$.`,
          docKey: "geo-circles",
          workspaceLink: { mode: "geometry", state: { kind: "circle", A: 1, D, E, F } }
        });
      }

      case "c2_lines": {
        if (diff === "easy") {
          const variant = pick(["line_std_read", "line_pt_slope", "aroc_quad"]);
          if (variant === "line_std_read") {
            const A = randNZ(-6, 6), B = pick([2, 3, 4, -2, -3, -4]), C = randNZ(-12, 12);
            const m = new Frac(-A, B), b = new Frac(C, B);
            const eqTex = `${formatPolyTex([A, 0])} ${B < 0 ? `- ${Math.abs(B)}y` : `+ ${B}y`} = ${C}`;
            return base({
              variant,
              prompt: `Rewrite $${eqTex}$ in slope-intercept form $y = mx + b$ and identify $m$ and $b$.`,
              promptClean: `Find the slope $m$ and $y$-intercept $b$ of $${eqTex}$.`,
              inputType: "number",
              fields: [
                { key: "m", label: "Slope m", placeholder: "Exact integer or fraction", fmt: "number", expected: m.val() },
                { key: "b", label: "y-intercept b", placeholder: "Exact integer or fraction", fmt: "number", expected: b.val() }
              ],
              answerTex: `m = ${m.tex()}, \\quad b = ${b.tex()}`,
              hint: `Solve for $y$: isolate $${B}y$ and divide every term by $${B}$.`,
              solution: `$${B}y = ${formatPolyTex([-A, C])} \\implies y = ${formatPolyTex([m, b])}$, so $m = ${m.tex()}$ and $b = ${b.tex()}$.`,
              docKey: "geo-lines",
              workspaceLink: { mode: "geometry", state: { raw: `${A}x + ${B}y = ${C}` } }
            });
          }
          if (variant === "aroc_quad") {
            // Slide 19 Ex 6: Average rate of change of f(x) = a x^2 + b x + c on [x1, x2]
            const a = pick([1, 2, -1, -2]), b = randInt(-4, 4), c = randInt(-5, 5);
            const x1 = randInt(-3, 2), x2 = x1 + randInt(1, 4);
            const y1 = a * x1 * x1 + b * x1 + c, y2 = a * x2 * x2 + b * x2 + c;
            const aroc = new Frac(y2 - y1, x2 - x1);
            return base({
              variant,
              prompt: `Compute the **average rate of change** of $f(x) = ${formatPolyTex([a, b, c])}$ over the interval $[${x1},\\; ${x2}]$.`,
              promptClean: `Find the average rate of change of $f(x) = ${formatPolyTex([a, b, c])}$ on $[${x1}, ${x2}]$.`,
              inputType: "number",
              fields: [{ key: "ans", label: "Average rate of change", placeholder: "Exact integer or fraction", fmt: "number", expected: aroc.val() }],
              answerTex: aroc.tex(),
              hint: `Evaluate $\\frac{f(${x2}) - f(${x1})}{${x2} - (${x1})}$.`,
              solution: `$f(${x2}) = ${y2}$, $f(${x1}) = ${y1}$, so $\\frac{${y2} - (${y1})}{${x2 - x1}} = ${aroc.tex()}$.`,
              docKey: "func-dq",
              workspaceLink: { mode: "functions", state: { family: "quad", a, b: 1, h: 0, k: c } }
            });
          }
          // Point-slope to slope-intercept
          const x1 = randNZ(-5, 5), y1 = randNZ(-6, 6), m = randNZ(-5, 5);
          const b = y1 - m * x1;
          return base({
            variant,
            prompt: `Find the slope-intercept equation $y = mx + b$ of the line passing through $(${x1}, ${y1})$ with slope $m = ${m}$.`,
            promptClean: `Find $m$ and $b$ for the line through $(${x1}, ${y1})$ with slope $${m}$.`,
            inputType: "number",
            fields: [
              { key: "m", label: "Slope m", placeholder: "Exact integer or fraction", fmt: "number", expected: m },
              { key: "b", label: "y-intercept b", placeholder: "Exact integer or fraction", fmt: "number", expected: b }
            ],
            answerTex: `y = ${formatPolyTex([m, b])}`,
            hint: `Use $y - y_1 = m(x - x_1)$ and solve for $y$.`,
            solution: `$y - (${y1}) = ${m}(x - (${x1})) \\implies y = ${formatPolyTex([m, b])}$.`,
            docKey: "geo-lines",
            workspaceLink: { mode: "geometry", state: { kind: "points", x1, y1, x2: x1 + 1, y2: y1 + m } }
          });
        }

        if (diff === "normal") {
          const variant = pick(["line_two_pts", "line_par_perp_si", "aroc_rat"]);
          if (variant === "line_two_pts") {
            const x1 = randInt(-5, 3), x2 = x1 + randNZ(2, 6);
            const y1 = randInt(-6, 6), y2 = randInt(-6, 6);
            const m = new Frac(y2 - y1, x2 - x1);
            const b = Frac.of(y1).sub(m.mul(x1));
            return base({
              variant,
              prompt: `Find the slope $m$ and $y$-intercept $b$ of the line passing through $(${x1}, ${y1})$ and $(${x2}, ${y2})$.`,
              promptClean: `Find $m$ and $b$ for the line through $(${x1}, ${y1})$ and $(${x2}, ${y2})$.`,
              inputType: "number",
              fields: [
                { key: "m", label: "Slope m", placeholder: "Exact integer or fraction", fmt: "number", expected: m.val() },
                { key: "b", label: "y-intercept b", placeholder: "Exact integer or fraction", fmt: "number", expected: b.val() }
              ],
              answerTex: `m = ${m.tex()}, \\quad b = ${b.tex()}`,
              hint: `Compute $m = \\frac{y_2 - y_1}{x_2 - x_1}$ first, then $b = y_1 - m x_1$.`,
              solution: `$m = \\frac{${y2} - (${y1})}{${x2} - (${x1})} = ${m.tex()}$, and $b = ${y1} - (${m.tex()})(${x1}) = ${b.tex()}$.`,
              docKey: "geo-lines",
              workspaceLink: { mode: "geometry", state: { kind: "points", x1, y1, x2, y2 } }
            });
          }
          if (variant === "aroc_rat") {
            const k = randNZ(-6, 6), c = randInt(-3, 3);
            let x1 = randInt(-2, 4), x2 = x1 + randInt(1, 4);
            while (x1 + c === 0 || x2 + c === 0) { x1++; x2++; }
            const y1 = new Frac(k, x1 + c), y2 = new Frac(k, x2 + c);
            const aroc = y2.sub(y1).div(x2 - x1);
            const fTex = `f(x) = \\frac{${k}}{${formatPolyTex([1, c])}}`;
            return base({
              variant,
              prompt: `Find the exact **average rate of change** of $${fTex}$ over $[${x1},\\; ${x2}]$.`,
              promptClean: `Compute the average rate of change of $${fTex}$ on $[${x1}, ${x2}]$.`,
              inputType: "number",
              fields: [{ key: "ans", label: "Average rate of change", placeholder: "Exact integer or fraction", fmt: "number", expected: aroc.val() }],
              answerTex: aroc.tex(),
              hint: `Compute $\\frac{f(${x2}) - f(${x1})}{${x2} - (${x1})}$ using exact fractions.`,
              solution: `$f(${x2}) = ${y2.tex()}$, $f(${x1}) = ${y1.tex()}$, so $\\frac{${y2.tex()} - (${y1.tex()})}{${x2 - x1}} = ${aroc.tex()}$.`,
              docKey: "func-dq",
              workspaceLink: { mode: "functions" }
            });
          }
          // Parallel / perpendicular to y = mx + b
          const x1 = randInt(-4, 4), y1 = randInt(-5, 5);
          const mOrig = new Frac(randNZ(-4, 4), pick([2, 3, 4]));
          const isPerp = Math.random() < 0.6;
          const mTarget = isPerp ? mOrig.inv().neg() : mOrig;
          const bTarget = Frac.of(y1).sub(mTarget.mul(x1));
          const refEq = `y = ${formatPolyTex([mOrig, randInt(-5, 5)])}`;
          return base({
            variant,
            prompt: `Find $m$ and $b$ for the line through $(${x1}, ${y1})$ that is **${isPerp ? "perpendicular" : "parallel"}** to $${refEq}$.`,
            promptClean: `Find $m$ and $b$ for $y = mx + b$ through $(${x1}, ${y1})$ ${isPerp ? "perpendicular" : "parallel"} to $${refEq}$.`,
            inputType: "number",
            fields: [
              { key: "m", label: "Slope m", placeholder: "Exact integer or fraction", fmt: "number", expected: mTarget.val() },
              { key: "b", label: "y-intercept b", placeholder: "Exact integer or fraction", fmt: "number", expected: bTarget.val() }
            ],
            answerTex: `m = ${mTarget.tex()}, \\quad b = ${bTarget.tex()}`,
            hint: isPerp ? `Take the negative reciprocal of $${mOrig.tex()}$, then solve $b = y_1 - m x_1$.` : `Parallel lines share slope $m = ${mOrig.tex()}$.`,
            solution: `Target slope is $m = ${mTarget.tex()}$ and $b = ${y1} - (${mTarget.tex()})(${x1}) = ${bTarget.tex()}$.`,
            docKey: "geo-lines",
            workspaceLink: { mode: "geometry", state: { kind: "points", x1: 0, y1: 0, x2: Number(mOrig.d), y2: Number(mOrig.n), x3: x1, y3: y1 } }
          });
        }

        if (diff === "hard") {
          const variant = pick(["line_par_perp_std", "perp_bisector", "line_param_k"]);
          if (variant === "perp_bisector") {
            const x1 = randInt(-4, 2), y1 = randInt(-4, 3);
            const dx = pick([2, 4, 6]), dy = pick([-4, -2, 2, 4]);
            const x2 = x1 + dx, y2 = y1 + dy;
            const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
            const mSeg = new Frac(dy, dx);
            const mBis = mSeg.inv().neg();
            const bBis = Frac.of(my).sub(mBis.mul(mx));
            return base({
              variant,
              prompt: `Find the slope $m$ and $y$-intercept $b$ of the **perpendicular bisector** of the segment joining $A(${x1}, ${y1})$ and $B(${x2}, ${y2})$.`,
              promptClean: `Find $m$ and $b$ for the perpendicular bisector of segment $A(${x1}, ${y1})$ to $B(${x2}, ${y2})$.`,
              inputType: "number",
              fields: [
                { key: "m", label: "Slope m", placeholder: "Exact integer or fraction", fmt: "number", expected: mBis.val() },
                { key: "b", label: "y-intercept b", placeholder: "Exact integer or fraction", fmt: "number", expected: bBis.val() }
              ],
              answerTex: `m = ${mBis.tex()}, \\quad b = ${bBis.tex()}`,
              hint: `Find the midpoint $M(${mx}, ${my})$ of $AB$ and take the negative reciprocal of slope $m_{AB} = ${mSeg.tex()}$.`,
              solution: `Midpoint is $M(${mx}, ${my})$ and $m_{AB} = ${mSeg.tex()} \\implies m_\\perp = ${mBis.tex()} \\implies b = ${bBis.tex()}$.`,
              docKey: "geo-lines",
              workspaceLink: { mode: "geometry", state: { kind: "points", x1, y1, x2, y2 } }
            });
          }
          if (variant === "line_param_k") {
            const A = pick([2, 3, 4, 5]), B = randNZ(-5, 5), C = randInt(2, 11);
            const isPerp = Math.random() < 0.6;
            const mRef = new Frac(-A, B);
            const mNeed = isPerp ? mRef.inv().neg() : mRef;
            const x1 = randInt(-3, 3), y1 = randInt(-4, 4), y2 = y1 + randNZ(-5, 5);
            // (y2 - y1)/(k - x1) = mNeed => k = x1 + (y2 - y1)/mNeed
            const kAns = Frac.of(x1).add(Frac.of(y2 - y1).div(mNeed));
            const refEq = `${A}x ${B < 0 ? `- ${Math.abs(B)}y` : `+ ${B}y`} = ${C}`;
            return base({
              variant,
              prompt: `Find the value of $k$ so that the line through $(${x1}, ${y1})$ and $(k, ${y2})$ is **${isPerp ? "perpendicular" : "parallel"}** to $${refEq}$.`,
              promptClean: `Find $k$ so the line through $(${x1}, ${y1})$ and $(k, ${y2})$ is ${isPerp ? "perpendicular" : "parallel"} to $${refEq}$.`,
              inputType: "number",
              fields: [{ key: "ans", label: "Value of k", placeholder: "Exact integer or fraction", fmt: "number", expected: kAns.val() }],
              answerTex: `k = ${kAns.tex()}`,
              hint: `Read the slope $m_1 = ${mRef.tex()}$ from $${refEq}$, set $\\frac{${y2} - (${y1})}{k - (${x1})} = ${mNeed.tex()}$, and solve for $k$.`,
              solution: `Required slope is $${mNeed.tex()}$, so $\\frac{${y2 - y1}}{k - (${x1})} = ${mNeed.tex()} \\implies k = ${kAns.tex()}$.`,
              docKey: "geo-lines",
              workspaceLink: { mode: "geometry" }
            });
          }
          // Parallel/perpendicular to standard form Ax + By = C
          const x1 = randInt(-5, 5), y1 = randInt(-5, 5);
          const A = pick([2, 3, 4, 5]), B = randNZ(-5, 5), C = randInt(1, 11);
          const mOrig = new Frac(-A, B);
          const isPerp = Math.random() < 0.6;
          const mTarget = isPerp ? mOrig.inv().neg() : mOrig;
          const bTarget = Frac.of(y1).sub(mTarget.mul(x1));
          const refEq = `${A}x ${B < 0 ? `- ${Math.abs(B)}y` : `+ ${B}y`} = ${C}`;
          return base({
            variant,
            prompt: `Find $m$ and $b$ for the line passing through $(${x1}, ${y1})$ that is **${isPerp ? "perpendicular" : "parallel"}** to $${refEq}$.`,
            promptClean: `Find $m$ and $b$ for $y = mx + b$ through $(${x1}, ${y1})$ ${isPerp ? "perpendicular" : "parallel"} to $${refEq}$.`,
            inputType: "number",
            fields: [
              { key: "m", label: "Slope m", placeholder: "Exact integer or fraction", fmt: "number", expected: mTarget.val() },
              { key: "b", label: "y-intercept b", placeholder: "Exact integer or fraction", fmt: "number", expected: bTarget.val() }
            ],
            answerTex: `m = ${mTarget.tex()}, \\quad b = ${bTarget.tex()}`,
            hint: `Solve $${refEq}$ for $y$ to get $m_1 = ${mOrig.tex()}$, then find $m$ and $b$.`,
            solution: `Slope of $${refEq}$ is $${mOrig.tex()}$, so $m = ${mTarget.tex()}$ and $b = ${bTarget.tex()}$.`,
            docKey: "geo-lines",
            workspaceLink: { mode: "geometry" }
          });
        }

        // EXTREME: Foot of the perpendicular (projection of point onto line), AROC of radical function, or intersection of perpendicular bisector + axis
        const variant = pick(["foot_perp", "aroc_sqrt", "collinear_k"]);
        if (variant === "foot_perp") {
          // Foot of perpendicular from P(px, py) to line Ax + By = C
          const A = pick([1, 2, 3]), B = pick([-3, -2, -1, 1, 2, 3]);
          const fx = randInt(-3, 3), fy = randInt(-3, 3);
          const C = A * fx + B * fy;
          const t = randNZ(-2, 2);
          const px = fx + A * t, py = fy + B * t;
          const lineTex = `${formatPolyTex([A, 0])} ${B < 0 ? `- ${Math.abs(B) === 1 ? "" : Math.abs(B)}y` : `+ ${B === 1 ? "" : B}y`} = ${C}`;
          return base({
            variant,
            prompt: `Find the **foot of the perpendicular** $(x_0, y_0)$ dropped from the point $P(${px}, ${py})$ onto the line $${lineTex}$.`,
            promptClean: `Find the intersection $(x_0, y_0)$ of $${lineTex}$ with the line through $P(${px}, ${py})$ perpendicular to it.`,
            inputType: "number",
            fields: [
              { key: "x0", label: "x_0", placeholder: "Exact integer or fraction", fmt: "number", expected: fx },
              { key: "y0", label: "y_0", placeholder: "Exact integer or fraction", fmt: "number", expected: fy }
            ],
            answerTex: `(${fx},\\; ${fy})`,
            hint: `Write the equation of the perpendicular line through $P(${px}, ${py})$ (slope $${new Frac(B, A).tex()}$) and intersect it with $${lineTex}$.`,
            solution: `Perpendicular line through $P(${px}, ${py})$ has slope $${new Frac(B, A).tex()}$. Solving the $2\\times 2$ linear system with $${lineTex}$ gives $(${fx}, ${fy})$.`,
            docKey: "geo-lines",
            workspaceLink: { mode: "geometry" }
          });
        }
        if (variant === "aroc_sqrt") {
          const a = pick([2, 3, 4]);
          const u1 = pick([1, 2, 3]), u2 = u1 + pick([2, 3, 4]);
          const x1 = randInt(-2, 3);
          const b = u1 * u1 - a * x1;
          const dxF = new Frac(u2 * u2 - u1 * u1, a);
          const x2F = Frac.of(x1).add(dxF);
          const aroc = Frac.of(u2 - u1).div(dxF);
          return base({
            variant,
            prompt: `Compute the exact **average rate of change** of $f(x) = \\sqrt{${formatPolyTex([a, b])}}$ on $\\left[${x1},\\; ${x2F.tex()}\\right]$.`,
            promptClean: `Find the average rate of change of $f(x) = \\sqrt{${formatPolyTex([a, b])}}$ on $\\left[${x1}, ${x2F.tex()}\\right]$.`,
            inputType: "number",
            fields: [{ key: "ans", label: "Average rate of change", placeholder: "Exact integer or fraction", fmt: "number", expected: aroc.val() }],
            answerTex: aroc.tex(),
            hint: `Evaluate $f(${x1}) = ${u1}$ and $f(${x2F.tex()}) = ${u2}$, then divide by $\\Delta x = ${dxF.tex()}$.`,
            solution: `$\\frac{${u2} - ${u1}}{${x2F.tex()} - (${x1})} = \\frac{${u2 - u1}}{${dxF.tex()}} = ${aroc.tex()}$.`,
            docKey: "func-dq",
            workspaceLink: { mode: "functions" }
          });
        }
        // collinear_k: 3 points (x1,y1), (x2,y2), (k, y3) collinear with fractional slope
        const x1 = randInt(-4, 2), y1 = randInt(-4, 4);
        const dx = pick([2, 3, 4, 5]), dy = randNZ(-5, 5);
        const x2 = x1 + dx, y2 = y1 + dy;
        const y3 = y1 + randNZ(-6, 6);
        if (y3 === y2) return generateQuestion("c2_lines", diff);
        const kAns = Frac.of(x1).add(new Frac((y3 - y1) * dx, dy));
        return base({
          variant,
          prompt: `Find the exact value of $k$ so that the three points $(${x1}, ${y1})$, $(${x2}, ${y2})$, and $(k, ${y3})$ are **collinear**.`,
          promptClean: `Find $k$ so $(${x1}, ${y1})$, $(${x2}, ${y2})$, and $(k, ${y3})$ lie on the same line.`,
          inputType: "number",
          fields: [{ key: "ans", label: "Value of k", placeholder: "Exact integer or fraction", fmt: "number", expected: kAns.val() }],
          answerTex: `k = ${kAns.tex()}`,
          hint: `Equate the slope between the first two points with the slope to $(k, ${y3})$.`,
          solution: `$\\frac{${dy}}{${dx}} = \\frac{${y3} - (${y1})}{k - (${x1})} \\implies k = ${kAns.tex()}$.`,
          docKey: "geo-lines",
          workspaceLink: { mode: "geometry", state: { kind: "points", x1, y1, x2, y2 } }
        });
      }

      case "c2_domain": {
        if (diff === "easy") {
          const variant = pick(["dom_rad_signed", "dom_rat_quad", "piecewise_eval"]);
          if (variant === "dom_rad_signed") {
            const a = pick([1, 2, -1, -2]), b = randNZ(-7, 7);
            const iv = solveLinIneqExact(a, b, ">=", 0);
            const res = formatIntvResult(iv);
            return base({
              variant,
              prompt: `Write the domain of $f(x) = \\sqrt{${formatPolyTex([a, b])}}$ in interval notation.`,
              promptClean: `Find the domain of $f(x) = \\sqrt{${formatPolyTex([a, b])}}$.`,
              inputType: "interval",
              fields: [{ key: "ans", label: "Domain (interval notation)", placeholder: "Interval notation, e.g. [a, inf)", fmt: "interval", expected: res.str }],
              answerTex: res.tex,
              hint: `Require the radicand $${formatPolyTex([a, b])} \\ge 0$${a < 0 ? " (flip the inequality when dividing by a negative!)" : ""}.`,
              solution: `$${formatPolyTex([a, b])} \\ge 0 \\implies ${res.tex}$.`,
              docKey: "func-domain",
              workspaceLink: { mode: "functions", state: { family: "sqrt", a: 1, b: a, h: -b / a, k: 0 } }
            });
          }
          if (variant === "dom_rat_quad") {
            // Slide 12 Ex 8b: x / (x^2 - k^2)
            const k = pick([2, 3, 4, 5]);
            const solStr = `(-inf, -${k}) U (-${k}, ${k}) U (${k}, inf)`;
            const solTex = `(-\\infty, -${k}) \\cup (-${k}, ${k}) \\cup (${k}, \\infty)`;
            return base({
              variant,
              prompt: `Write the domain of $g(x) = \\dfrac{x + ${randInt(1, 5)}}{x^2 - ${k * k}}$ in interval notation.`,
              promptClean: `Find the domain of $g(x) = \\dfrac{x + 1}{x^2 - ${k * k}}$ in interval notation.`,
              inputType: "interval",
              fields: [{ key: "ans", label: "Domain (use U)", placeholder: "Interval notation, e.g. (-inf, a) U (a, b) U (b, inf)", fmt: "interval", expected: solStr }],
              answerTex: solTex,
              hint: `Exclude all zeros of the denominator $x^2 - ${k * k} = (x + ${k})(x - ${k}) = 0$.`,
              solution: `Denominator vanishes at $x = \\pm ${k}$, so domain is $${solTex}$.`,
              docKey: "func-domain",
              workspaceLink: { mode: "rationals", state: { num: "1, 1", den: `1, 0, ${-k * k}` } }
            });
          }
          // Piecewise evaluation
          const cut = randInt(-2, 3);
          const a1 = pick([2, 3, -2]), b1 = randNZ(-5, 5);
          const c2 = randNZ(-4, 4);
          const xA = cut - randInt(1, 3), xB = cut + randInt(0, 3);
          const valA = a1 * xA + b1, valB = xB * xB + c2;
          const totalV = valA + valB;
          const pwTex = `f(x) = \\begin{cases} ${formatPolyTex([a1, b1])}, & x < ${cut} \\\\ ${formatPolyTex([1, 0, c2])}, & x \\ge ${cut} \\end{cases}`;
          return base({
            variant,
            prompt: `For the piecewise function $$${pwTex}$$ compute the exact value of $f(${xA}) + f(${xB})$.`,
            promptClean: `Given $${pwTex}$, evaluate $f(${xA}) + f(${xB})$.`,
            inputType: "number",
            fields: [{ key: "ans", label: `Value of f(${xA}) + f(${xB})`, placeholder: "Exact integer or fraction", fmt: "number", expected: totalV }],
            answerTex: String(totalV),
            hint: `Check which branch each input belongs to: $${xA} < ${cut}$ uses the top rule, $${xB} \\ge ${cut}$ uses the bottom rule.`,
            solution: `$f(${xA}) = ${valA}$ and $f(${xB}) = ${valB}$, so $f(${xA}) + f(${xB}) = ${totalV}$.`,
            docKey: "func-domain",
            workspaceLink: { mode: "functions" }
          });
        }

        if (diff === "normal") {
          const variant = pick(["comp_eval", "dom_rad_over_lin", "transform_pt"]);
          if (variant === "comp_eval") {
            // Suggested Ex 19: (f o g)(a) and (g o f)(b)
            const c1 = randNZ(-3, 4), c2 = randNZ(-4, 4), k2 = randInt(1, 5);
            const x0 = randInt(-2, 4);
            const gx = 2 * x0 + c2;
            const fgx = gx * gx + c1 * gx;
            const fx = x0 * x0 + c1 * x0;
            const gfx = 2 * fx + c2;
            return base({
              variant,
              prompt: `Given $f(x) = ${formatPolyTex([1, c1, 0])}$ and $g(x) = ${formatPolyTex([2, c2])}$, evaluate $(f \\circ g)(${x0})$ and $(g \\circ f)(${x0})$.`,
              promptClean: `For $f(x) = ${formatPolyTex([1, c1, 0])}$ and $g(x) = ${formatPolyTex([2, c2])}$, find $(f \\circ g)(${x0})$ and $(g \\circ f)(${x0})$.`,
              inputType: "number",
              fields: [
                { key: "fg", label: `(f o g)(${x0})`, placeholder: "Exact integer", fmt: "number", expected: fgx },
                { key: "gf", label: `(g o f)(${x0})`, placeholder: "Exact integer", fmt: "number", expected: gfx }
              ],
              answerTex: `(f\\circ g)(${x0}) = ${fgx}, \\quad (g\\circ f)(${x0}) = ${gfx}`,
              hint: `Compute $(f \\circ g)(${x0}) = f(g(${x0}))$ from the inside out, and $(g \\circ f)(${x0}) = g(f(${x0}))$.`,
              solution: `$g(${x0}) = ${gx} \\implies f(${gx}) = ${fgx}$; $f(${x0}) = ${fx} \\implies g(${fx}) = ${gfx}$.`,
              docKey: "func-composition",
              workspaceLink: { mode: "functions" }
            });
          }
          if (variant === "dom_rad_over_lin") {
            // sqrt(x - a) / (x - b) with b > a (punctured ray!) or 1 / sqrt(a - b x) (strictly open!)
            const a = randInt(-4, 2), b = a + randInt(1, 5);
            const solStr = `[${a}, ${b}) U (${b}, inf)`;
            const solTex = `[${a}, ${b}) \\cup (${b}, \\infty)`;
            return base({
              variant,
              prompt: `Write the domain of $f(x) = \\dfrac{\\sqrt{${formatLinFactorTex(a)}}}{${formatLinFactorTex(b)}}$ in interval notation.`,
              promptClean: `Find the domain of $f(x) = \\dfrac{\\sqrt{${formatLinFactorTex(a)}}}{${formatLinFactorTex(b)}}$.`,
              inputType: "interval",
              fields: [{ key: "ans", label: "Domain (interval notation)", placeholder: "Interval notation, e.g. [a, b) U (b, inf)", fmt: "interval", expected: solStr }],
              answerTex: solTex,
              hint: `Enforce BOTH $${formatLinFactorTex(a)} \\ge 0$ (closed at $${a}$) and $${formatLinFactorTex(b)} \\ne 0$ (open hole at $${b}$).`,
              solution: `We need $x \\ge ${a}$ and $x \\ne ${b}$, giving $${solTex}$.`,
              docKey: "func-domain",
              workspaceLink: { mode: "functions" }
            });
          }
          // Transformation point tracking: Slide 14 Ex 7: y = a f(b x - c) + k
          const x0 = pick([-4, -2, 2, 4, 6]), y0 = randNZ(-4, 4);
          const a = pick([-2, -1, 2, 3]), b = pick([2, -1, 1]), h = randNZ(-4, 4), k = randNZ(-5, 5);
          // For y = a f(b(x - h)) + k, point (x0, y0) maps to (x0/b + h, a*y0 + k)
          const xNew = new Frac(x0, b).add(h), yNew = a * y0 + k;
          const insideT = b === 1 ? formatLinFactorTex(h) : b === -1 ? `-(${formatLinFactorTex(h)})` : `${b}(${formatLinFactorTex(h)})`;
          const kPart = k < 0 ? `- ${Math.abs(k)}` : `+ ${k}`;
          const aPart = a === -1 ? "-" : String(a);
          const trTex = `g(x) = ${aPart}f\\!\\left(${insideT}\\right) ${kPart}`;
          return base({
            variant,
            prompt: `Suppose the point $(${x0}, ${y0})$ lies on the graph of $y = f(x)$. Find the corresponding image point $(x', y')$ on the graph of $${trTex}$.`,
            promptClean: `If $(${x0}, ${y0})$ is on $y = f(x)$, find its image $(x', y')$ on $${trTex}$.`,
            inputType: "number",
            fields: [
              { key: "xn", label: "Image x'", placeholder: "Exact integer or fraction", fmt: "number", expected: xNew.val() },
              { key: "yn", label: "Image y'", placeholder: "Exact integer or fraction", fmt: "number", expected: yNew }
            ],
            answerTex: `\\left(${xNew.tex()},\\; ${yNew}\\right)`,
            hint: `Solve $${insideT} = ${x0}$ for $x'$, and compute $y' = ${a}(${y0}) ${kPart}$.`,
            solution: `Setting $${insideT} = ${x0}$ gives $x' = ${xNew.tex()}$, and $y' = ${a}(${y0}) ${kPart} = ${yNew}$.`,
            docKey: "func-transformations",
            workspaceLink: { mode: "functions" }
          });
        }

        if (diff === "hard") {
          const variant = pick(["comp_recip_sqrt", "comp_recip_recip", "dom_quad_rad"]);
          if (variant === "dom_quad_rad") {
            // sqrt(r^2 - x^2) or sqrt(x^2 - r^2) or sqrt((x - r1)(x - r2))
            const r1 = randInt(-5, -1), r2 = randInt(1, 5);
            const insideClosed = Math.random() < 0.5;
            // insideClosed: -(x - r1)(x - r2) >= 0 -> [r1, r2]; else (x-r1)(x-r2) >= 0 -> (-inf, r1] U [r2, inf)
            const P = insideClosed ? [-1, r1 + r2, -r1 * r2] : [1, -(r1 + r2), r1 * r2];
            const solStr = insideClosed ? `[${r1}, ${r2}]` : `(-inf, ${r1}] U [${r2}, inf)`;
            const solTex = insideClosed ? `[${r1},\\; ${r2}]` : `(-\\infty, ${r1}] \\cup [${r2}, \\infty)`;
            return base({
              variant,
              prompt: `Find the exact domain of $f(x) = \\sqrt{${formatPolyTex(P)}}$ in interval notation.`,
              promptClean: `Write the domain of $f(x) = \\sqrt{${formatPolyTex(P)}}$ in interval notation.`,
              inputType: "interval",
              fields: [{ key: "ans", label: "Domain (interval notation)", placeholder: "Interval notation, e.g. [a, b] or (-inf, a] U [b, inf)", fmt: "interval", expected: solStr }],
              answerTex: solTex,
              hint: `Factor the quadratic radicand and solve $${formatPolyTex(P)} \\ge 0$ via a sign chart.`,
              solution: `Factoring gives $${insideClosed ? "-" : ""}(${formatLinFactorTex(r1)})(${formatLinFactorTex(r2)}) \\ge 0 \\implies ${solTex}$.`,
              docKey: "func-domain",
              workspaceLink: { mode: "functions" }
            });
          }
          const fKind = "recip";
          const gKind = variant === "comp_recip_recip" ? "recip" : "sqrt";
          const fC = randInt(1, 4), gC = randInt(-3, 4);
          const comp = analyzeCompositeDomain({ fKind, fC, gKind, gC });
          return base({
            variant,
            prompt: `Given $${comp.fTex}$ and $${comp.gTex}$, find the exact domain of $(f \\circ g)(x)$ in interval notation.`,
            promptClean: `For $${comp.fTex}$ and $${comp.gTex}$, write the domain of $(f \\circ g)(x)$ in interval notation.`,
            inputType: "interval",
            fields: [{ key: "ans", label: "Domain of (f o g)(x)", placeholder: "Interval notation, e.g. [a, b) U (b, inf)", fmt: "interval", expected: comp.domainStr }],
            answerTex: comp.domainTex,
            hint: `Two-stage rule: $x \\in \\text{Dom}(g)$ AND $g(x) \\in \\text{Dom}(f)$ (never drop inner poles after simplifying!).`,
            solution: comp.steps.map((s) => `${s.title}: $${s.tex}$`).join(" → ") + ` ⇒ $${comp.domainTex}$.`,
            docKey: "func-composition",
            workspaceLink: { mode: "functions", state: { tab: "composite", fKind, fC, gKind, gC } }
          });
        }

        // EXTREME: sqrt o recip composite domain (rational inequality!), quotient domain (f/g), or reflected-shifted radical domain/range
        const variant = pick(["comp_sqrt_recip", "quot_domain", "reflected_rad_dom_rng"]);
        if (variant === "comp_sqrt_recip") {
          // f(x) = sqrt(x - c), g(x) = a/(x - d) => a/(x - d) - c >= 0 => (-c x + (a + c d))/(x - d) >= 0
          const a = pick([2, 3, 4, 6]), c = pick([1, 2]), d = randInt(-3, 3);
          // Critical points: x = d (open pole) and x = d + a/c (closed zero, > d since a,c > 0)
          // Sign for large x: -c/1 < 0, so >= 0 holds strictly on (d, d + a/c]!
          const hiF = Frac.of(d).add(new Frac(a, c));
          const solStr = `(${d}, ${hiF.str()}]`;
          const solTex = `\\left(${d},\\; ${hiF.tex()}\\right]`;
          const fTex = `f(x) = \\sqrt{${formatLinFactorTex(c)}}`, gTex = `g(x) = \\frac{${a}}{${formatLinFactorTex(d)}}`;
          return base({
            variant,
            prompt: `Given $${fTex}$ and $${gTex}$, find the exact domain of $(f \\circ g)(x)$ in interval notation.`,
            promptClean: `For $${fTex}$ and $${gTex}$, find the domain of $(f \\circ g)(x)$ in interval notation.`,
            inputType: "interval",
            fields: [{ key: "ans", label: "Domain of (f o g)(x)", placeholder: "Interval notation, e.g. (a, b]", fmt: "interval", expected: solStr }],
            answerTex: solTex,
            hint: `Require $x \\ne ${d}$ AND $\\frac{${a}}{${formatLinFactorTex(d)}} - ${c} \\ge 0$. Combine into a single fraction and use a sign chart!`,
            solution: `$\\frac{${a} - ${c}(${formatLinFactorTex(d)})}{${formatLinFactorTex(d)}} \\ge 0$ has zero $${hiF.tex()}$ (closed) and pole $${d}$ (open), yielding $${solTex}$.`,
            docKey: "func-composition",
            workspaceLink: { mode: "functions" }
          });
        }
        if (variant === "quot_domain") {
          // Domain of (f/g)(x) where f(x) = sqrt(x - a), g(x) = sqrt(b - x) with a < b -> [a, b) (b is excluded because g(b)=0!)
          const a = randInt(-5, 1), b = a + randInt(3, 8);
          const solStr = `[${a}, ${b})`;
          const solTex = `[${a},\\; ${b})`;
          return base({
            variant,
            prompt: `Given $f(x) = \\sqrt{${formatLinFactorTex(a)}}$ and $g(x) = \\sqrt{${b} - x}$, find the exact domain of $\\left(\\dfrac{f}{g}\\right)(x)$ in interval notation.`,
            promptClean: `For $f(x) = \\sqrt{${formatLinFactorTex(a)}}$ and $g(x) = \\sqrt{${b} - x}$, find the domain of $(f/g)(x)$.`,
            inputType: "interval",
            fields: [{ key: "ans", label: "Domain of (f/g)(x)", placeholder: "Interval notation, e.g. [a, b)", fmt: "interval", expected: solStr }],
            answerTex: solTex,
            hint: `You need $\\text{Dom}(f) \\cap \\text{Dom}(g)$ AND $g(x) \\ne 0$ (watch the bracket at $x = ${b}$!).`,
            solution: `$x \\ge ${a}$ and $${b} - x > 0 \\implies x < ${b}$, giving $${solTex}$.`,
            docKey: "func-domain",
            workspaceLink: { mode: "functions" }
          });
        }
        // Reflected radical domain & range (Slide 15 Ex 8: n(x) = -sqrt(-x + c) + k)
        const c = randNZ(-5, 6), b = pick([-1, -2]), k = randNZ(-5, 5), a = pick([-1, -2]);
        // Domain: b x + c >= 0 => x <= -c/b; Range: a < 0 => (-inf, k]
        const domBound = new Frac(-c, b);
        const domStr = `(-inf, ${domBound.str()}]`, rngStr = `(-inf, ${k}]`;
        const aPart = a === -1 ? "-" : String(a);
        const kPart = k < 0 ? `- ${Math.abs(k)}` : `+ ${k}`;
        const fTex = `n(x) = ${aPart}\\sqrt{${formatPolyTex([b, c])}} ${kPart}`;
        return base({
          variant,
          prompt: `Find the **domain** and **range** of the reflected radical function $${fTex}$ in interval notation.`,
          promptClean: `Write the domain and range of $${fTex}$ in interval notation.`,
          inputType: "interval",
          fields: [
            { key: "dom", label: "Domain", placeholder: "Interval notation, e.g. (-inf, a]", fmt: "interval", expected: domStr },
            { key: "rng", label: "Range", placeholder: "Interval notation, e.g. (-inf, b]", fmt: "interval", expected: rngStr }
          ],
          answerTex: `\\text{Dom: } (-\\infty, ${domBound.tex()}], \\quad \\text{Rng: } (-\\infty, ${k}]`,
          hint: `For domain, require $${formatPolyTex([b, c])} \\ge 0$. For range, note $${aPart}\\sqrt{\\cdots} \\le 0$, then add $${k}$.`,
          solution: `Domain: $${formatPolyTex([b, c])} \\ge 0 \\implies (-\\infty, ${domBound.tex()}]$. Range: since $${aPart}\\sqrt{\\cdots} \\le 0$, $n(x) \\le ${k} \\implies (-\\infty, ${k}]$.`,
          docKey: "func-transformations",
          workspaceLink: { mode: "functions" }
        });
      }

      case "c2_sym_dq": {
        if (diff === "easy") {
          const variant = pick(["sym_basic", "dq_quad_easy", "sym_mixed"]);
          if (variant === "sym_basic" || variant === "sym_mixed") {
            const bank = [
              { f: "f(x) = x^4 - 3x^2 + 5", ans: "Even", why: "$f(-x) = (-x)^4 - 3(-x)^2 + 5 = f(x)$." },
              { f: "g(x) = x^3 - 4x", ans: "Odd", why: "$g(-x) = (-x)^3 - 4(-x) = -g(x)$." },
              { f: "h(x) = x^2 + 2x", ans: "Neither", why: "$h(-x) = x^2 - 2x$, neither $h(x)$ nor $-h(x)$." },
              { f: "p(x) = \\dfrac{x}{x^2 + 1}", ans: "Odd", why: "$p(-x) = \\frac{-x}{x^2+1} = -p(x)$." },
              { f: "q(x) = |x| - x^2", ans: "Even", why: "$q(-x) = |-x| - (-x)^2 = q(x)$." },
              { f: "r(x) = x|x|", ans: "Odd", why: "$r(-x) = (-x)|-x| = -x|x| = -r(x)$." },
              { f: "s(x) = \\sqrt{x^2 + 9}", ans: "Even", why: "$s(-x) = \\sqrt{(-x)^2+9} = s(x)$." },
              { f: "t(x) = x^3 + 1", ans: "Neither", why: "$t(-x) = -x^3 + 1$, neither $t(x)$ nor $-t(x)$." }
            ];
            const item = pick(bank);
            return base({
              variant,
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
          const A = pick([1, 2, -1]), B = randNZ(-4, 4), C = randInt(-4, 4);
          const x0 = randInt(-2, 3), h0 = randInt(1, 3);
          const dqVal = 2 * A * x0 + B + A * h0;
          return base({
            variant,
            prompt: `For $f(x) = ${formatPolyTex([A, B, C])}$, evaluate the difference quotient $\\dfrac{f(x+h)-f(x)}{h}$ at $x = ${x0}$ and $h = ${h0}$.`,
            promptClean: `For $f(x) = ${formatPolyTex([A, B, C])}$, compute $\\dfrac{f(x+h)-f(x)}{h}$ at $x = ${x0},\\; h = ${h0}$.`,
            inputType: "number",
            fields: [{ key: "ans", label: "Difference quotient", placeholder: "Exact integer or fraction", fmt: "number", expected: dqVal }],
            answerTex: String(dqVal),
            hint: `Simplify $\\frac{f(x+h)-f(x)}{h} = ${formatPolyTex([2 * A, B])} ${A < 0 ? "-" : "+"} ${Math.abs(A) === 1 ? "" : Math.abs(A)}h$, then substitute.`,
            solution: `Canceling $h$ gives $${formatPolyTex([2 * A, B])} ${A < 0 ? "-" : "+"} ${Math.abs(A) === 1 ? "" : Math.abs(A)}h = ${dqVal}$.`,
            docKey: "func-dq",
            workspaceLink: { mode: "functions", state: { family: "quad", a: A, b: 1, h: 0, k: C, evalX: x0, dqH: h0 } }
          });
        }

        if (diff === "normal") {
          const variant = pick(["dq_quad_coeffs", "dq_quad_eval", "sym_tricky"]);
          if (variant === "dq_quad_coeffs") {
            const A = randNZ(-4, 4), B = randNZ(-6, 6), C = randNZ(-7, 7);
            return base({
              variant,
              prompt: `For $f(x) = ${formatPolyTex([A, B, C])}$, the simplified difference quotient has the form $\\dfrac{f(x+h)-f(x)}{h} = px + qh + r$. Find $p, q, r$.`,
              promptClean: `Simplify $\\dfrac{f(x+h)-f(x)}{h} = px + qh + r$ for $f(x) = ${formatPolyTex([A, B, C])}$ and give $p, q, r$.`,
              inputType: "number",
              fields: [
                { key: "p", label: "Coeff p (of x)", placeholder: "Exact integer", fmt: "number", expected: 2 * A },
                { key: "q", label: "Coeff q (of h)", placeholder: "Exact integer", fmt: "number", expected: A },
                { key: "r", label: "Constant r", placeholder: "Exact integer", fmt: "number", expected: B }
              ],
              answerTex: `p = ${2 * A},\\; q = ${A},\\; r = ${B}`,
              hint: `Expand $f(x+h) = ${A}(x^2 + 2xh + h^2) ${B < 0 ? "-" : "+"} ${Math.abs(B)}(x+h) ${C < 0 ? "-" : "+"} ${Math.abs(C)}$, subtract $f(x)$, and divide by $h$.`,
              solution: `$\\frac{f(x+h)-f(x)}{h} = ${2 * A}x ${A < 0 ? "-" : "+"} ${Math.abs(A)}h ${B < 0 ? "-" : "+"} ${Math.abs(B)}$, so $p = ${2 * A}, q = ${A}, r = ${B}$.`,
              docKey: "func-dq",
              workspaceLink: { mode: "functions", state: { family: "quad", a: A, b: 1, h: 0, k: C } }
            });
          }
          if (variant === "sym_tricky") {
            const bank = [
              { f: "f(x) = \\dfrac{x^3 - 2x}{x^4 + 1}", ans: "Odd", why: "Odd numerator divided by even denominator is Odd." },
              { f: "g(x) = \\dfrac{x^2 - 1}{x^3 + x}", ans: "Odd", why: "Even numerator divided by odd denominator is Odd." },
              { f: "h(x) = x^2|x| - 3", ans: "Even", why: "$h(-x) = (-x)^2|-x| - 3 = x^2|x| - 3 = h(x)$." },
              { f: "m(x) = \\dfrac{x}{x + 1}", ans: "Neither", why: "$m(-x) = \\frac{-x}{-x+1} = \\frac{x}{x-1}$, neither $m(x)$ nor $-m(x)$." },
              { f: "n(x) = \\dfrac{x^2}{1 + |x|}", ans: "Even", why: "$n(-x) = \\frac{(-x)^2}{1 + |-x|} = n(x)$." }
            ];
            const item = pick(bank);
            return base({
              variant,
              prompt: `Classify $${item.f}$ as **Even**, **Odd**, or **Neither**.`,
              promptClean: `Determine whether $${item.f}$ is Even, Odd, or Neither.`,
              inputType: "choice",
              choices: ["Even", "Odd", "Neither"],
              answer: item.ans,
              answerTex: item.ans,
              hint: `Replace every $x$ with $-x$ and simplify signs carefully.`,
              solution: `${item.why} Therefore **${item.ans}**.`,
              docKey: "func-symmetry",
              workspaceLink: { mode: "functions" }
            });
          }
          const A = randNZ(-3, 3), B = randNZ(-5, 5), C = randInt(-5, 5);
          const x0 = randInt(-3, 3), h0 = pick([new Frac(1, 2), new Frac(1, 3), Frac.of(2)]);
          const dqVal = Frac.of(2 * A * x0 + B).add(h0.mul(A));
          return base({
            variant,
            prompt: `Given $f(x) = ${formatPolyTex([A, B, C])}$, evaluate $\\dfrac{f(x+h)-f(x)}{h}$ at $x = ${x0}$ and $h = ${h0.tex()}$.`,
            promptClean: `For $f(x) = ${formatPolyTex([A, B, C])}$, compute $\\dfrac{f(x+h)-f(x)}{h}$ at $x = ${x0},\\; h = ${h0.tex()}$.`,
            inputType: "number",
            fields: [{ key: "ans", label: "Difference quotient", placeholder: "Exact integer or fraction", fmt: "number", expected: dqVal.val() }],
            answerTex: dqVal.tex(),
            hint: `Simplify to $${formatPolyTex([2 * A, B])} ${A < 0 ? "-" : "+"} ${Math.abs(A) === 1 ? "" : Math.abs(A)}h$, then plug in $x$ and $h$.`,
            solution: `At $x = ${x0}, h = ${h0.tex()}$, the difference quotient equals $${dqVal.tex()}$.`,
            docKey: "func-dq",
            workspaceLink: { mode: "functions", state: { family: "quad", a: A, b: 1, h: 0, k: C, evalX: x0, dqH: h0.val() } }
          });
        }

        if (diff === "hard") {
          const variant = pick(["dq_recip", "dq_cubic", "dq_radical"]);
          if (variant === "dq_recip") {
            // f(x) = k/(x + c) => DQ = -k / ((x+h+c)(x+c))
            const k = randNZ(-6, 6), c = randInt(-3, 4);
            let x0 = randInt(-2, 4), h0 = randInt(1, 3);
            while (x0 + c === 0 || x0 + h0 + c === 0) x0++;
            const dq = new Frac(-k, (x0 + h0 + c) * (x0 + c));
            const fTex = `f(x) = \\frac{${k}}{${formatPolyTex([1, c])}}`;
            return base({
              variant,
              prompt: `Given $${fTex}$, simplify and evaluate the difference quotient $\\dfrac{f(x+h)-f(x)}{h}$ at $x = ${x0}$ and $h = ${h0}$.`,
              promptClean: `For $${fTex}$, evaluate $\\dfrac{f(x+h)-f(x)}{h}$ at $x = ${x0},\\; h = ${h0}$.`,
              inputType: "number",
              fields: [{ key: "ans", label: "Difference quotient", placeholder: "Exact integer or fraction", fmt: "number", expected: dq.val() }],
              answerTex: dq.tex(),
              hint: `Combine over common denominator $(x+h ${c < 0 ? "-" : "+"} ${Math.abs(c)})(x ${c < 0 ? "-" : "+"} ${Math.abs(c)})$ and cancel $h$ to get $\\frac{${-k}}{(x+h ${c < 0 ? "-" : "+"} ${Math.abs(c)})(x ${c < 0 ? "-" : "+"} ${Math.abs(c)})}$.`,
              solution: `$\\frac{f(x+h)-f(x)}{h} = \\frac{${-k}}{(${x0 + h0 + c})(${x0 + c})} = ${dq.tex()}$.`,
              docKey: "func-dq",
              workspaceLink: { mode: "functions" }
            });
          }
          if (variant === "dq_cubic") {
            // f(x) = a x^3 + b x -> DQ = a(3x^2 + 3xh + h^2) + b
            const a = pick([1, -1, 2]), b = randNZ(-4, 4);
            const x0 = randInt(-2, 2), h0 = pick([1, 2]);
            const dq = a * (3 * x0 * x0 + 3 * x0 * h0 + h0 * h0) + b;
            return base({
              variant,
              prompt: `For the cubic $f(x) = ${formatPolyTex([a, 0, b, 0])}$, compute $\\dfrac{f(x+h)-f(x)}{h}$ at $x = ${x0}$ and $h = ${h0}$.`,
              promptClean: `For $f(x) = ${formatPolyTex([a, 0, b, 0])}$, evaluate $\\dfrac{f(x+h)-f(x)}{h}$ at $x = ${x0},\\; h = ${h0}$.`,
              inputType: "number",
              fields: [{ key: "ans", label: "Difference quotient", placeholder: "Exact integer or fraction", fmt: "number", expected: dq }],
              answerTex: String(dq),
              hint: `Use $(x+h)^3 = x^3 + 3x^2 h + 3xh^2 + h^3$, cancel $h$ to get $${a}(3x^2 + 3xh + h^2) ${b < 0 ? "-" : "+"} ${Math.abs(b)}$.`,
              solution: `Simplifying gives $${a}(3(${x0})^2 + 3(${x0})(${h0}) + (${h0})^2) ${b < 0 ? "-" : "+"} ${Math.abs(b)} = ${dq}$.`,
              docKey: "func-dq",
              workspaceLink: { mode: "functions" }
            });
          }
          // dq_radical: f(x) = sqrt(x + c) -> 1 / (sqrt(x+h+c) + sqrt(x+c))
          const u = pick([1, 2, 3]), v = u + pick([1, 2, 3]);
          const c = randInt(-3, 5);
          const x0 = u * u - c, h0 = v * v - u * u;
          const dq = new Frac(1, u + v);
          return base({
            variant,
            prompt: `Rationalize the numerator of $\\dfrac{f(x+h)-f(x)}{h}$ for $f(x) = \\sqrt{${formatPolyTex([1, c])}}$ and evaluate at $x = ${x0}$, $h = ${h0}$.`,
            promptClean: `For $f(x) = \\sqrt{${formatPolyTex([1, c])}}$, compute $\\dfrac{f(x+h)-f(x)}{h}$ at $x = ${x0},\\; h = ${h0}$.`,
            inputType: "number",
            fields: [{ key: "ans", label: "Difference quotient", placeholder: "Exact integer or fraction", fmt: "number", expected: dq.val() }],
            answerTex: dq.tex(),
            hint: `Multiply top and bottom by the conjugate $\\sqrt{x+h+c} + \\sqrt{x+c}$ to obtain $\\frac{1}{\\sqrt{x+h+c} + \\sqrt{x+c}}$.`,
            solution: `$\\frac{1}{\\sqrt{${v * v}} + \\sqrt{${u * u}}} = \\frac{1}{${v} + ${u}} = ${dq.tex()}$.`,
            docKey: "func-dq",
            workspaceLink: { mode: "functions" }
          });
        }

        // EXTREME: linear/linear reciprocal DQ, scaled radical DQ, or symmetry parameter k
        const variant = pick(["dq_mobius", "dq_rad_scaled", "sym_param_k"]);
        if (variant === "dq_mobius") {
          // f(x) = (a x + b)/(x + c) -> DQ = (a c - b) / ((x+h+c)(x+c))
          const a = pick([2, 3, -2]), b = randNZ(-5, 5), c = randNZ(-3, 4);
          if (a * c - b === 0) return generateQuestion("c2_sym_dq", diff);
          let x0 = randInt(-2, 3);
          const h0 = new Frac(1, 2);
          while (x0 + c === 0) x0++;
          const denom = Frac.of(x0 + c).add(h0).mul(x0 + c);
          const dq = Frac.of(a * c - b).div(denom);
          const fTex = `f(x) = \\frac{${formatPolyTex([a, b])}}{${formatPolyTex([1, c])}}`;
          return base({
            variant,
            prompt: `Compute the exact difference quotient $\\dfrac{f(x+h)-f(x)}{h}$ for $${fTex}$ at $x = ${x0}$ and $h = ${h0.tex()}$.`,
            promptClean: `For $${fTex}$, evaluate $\\dfrac{f(x+h)-f(x)}{h}$ at $x = ${x0},\\; h = ${h0.tex()}$.`,
            inputType: "number",
            fields: [{ key: "ans", label: "Difference quotient", placeholder: "Exact integer or fraction", fmt: "number", expected: dq.val() }],
            answerTex: dq.tex(),
            hint: `Combine $f(x+h)-f(x)$ over $(x+h+c)(x+c)$ and cancel $h$ to get $\\frac{${a * c - b}}{(x+h+c)(x+c)}$.`,
            solution: `Simplifying gives $\\frac{${a * c - b}}{(${Frac.of(x0 + c).add(h0).tex()})(${x0 + c})} = ${dq.tex()}$.`,
            docKey: "func-dq",
            workspaceLink: { mode: "functions" }
          });
        }
        if (variant === "dq_rad_scaled") {
          const a = pick([2, 3, 4]), u = pick([1, 2, 3]), v = u + pick([1, 2]);
          const x0 = randInt(-2, 3), b = u * u - a * x0;
          const hF = new Frac(v * v - u * u, a);
          const dq = new Frac(a, u + v);
          return base({
            variant,
            prompt: `Compute the exact difference quotient $\\dfrac{f(x+h)-f(x)}{h}$ for $f(x) = \\sqrt{${formatPolyTex([a, b])}}$ at $x = ${x0}$ and $h = ${hF.tex()}$.`,
            promptClean: `For $f(x) = \\sqrt{${formatPolyTex([a, b])}}$, evaluate $\\dfrac{f(x+h)-f(x)}{h}$ at $x = ${x0},\\; h = ${hF.tex()}$.`,
            inputType: "number",
            fields: [{ key: "ans", label: "Difference quotient", placeholder: "Exact integer or fraction", fmt: "number", expected: dq.val() }],
            answerTex: dq.tex(),
            hint: `Rationalizing the numerator gives $\\frac{${a}}{\\sqrt{${a}(x+h)+(${b})} + \\sqrt{${a}x+(${b})}}$.`,
            solution: `$\\frac{${a}}{${v} + ${u}} = ${dq.tex()}$.`,
            docKey: "func-dq",
            workspaceLink: { mode: "functions" }
          });
        }
        // sym_param_k: find k so f(x) = (x + k)^2 + (x - m)^2 is Even (requires 2k - 2m = 0 => k = m)
        const isOdd = Math.random() < 0.5;
        if (isOdd) {
          const c = randNZ(-5, 5), m = pick([2, 3]);
          const kAns = new Frac(c, m);
          const fTex = `g(x) = x^3 + (${m}k ${c < 0 ? `+ ${Math.abs(c)}` : `- ${c}`})x^2 - 5x`;
          return base({
            variant,
            prompt: `Find the exact value of $k$ so that $${fTex}$ is an **Odd** function.`,
            promptClean: `Determine $k$ so $${fTex}$ is Odd.`,
            inputType: "number",
            fields: [{ key: "ans", label: "Value of k", placeholder: "Exact integer or fraction", fmt: "number", expected: kAns.val() }],
            answerTex: `k = ${kAns.tex()}`,
            hint: `An odd polynomial can only contain odd powers of $x$, so the $x^2$ coefficient must be $0$.`,
            solution: `Setting $${m}k ${c < 0 ? `+ ${Math.abs(c)}` : `- ${c}`} = 0$ yields $k = ${kAns.tex()}$.`,
            docKey: "func-symmetry",
            workspaceLink: { mode: "functions" }
          });
        }
        const m = randNZ(-6, 6);
        const fTex = `f(x) = (x + k)^2 + (${formatLinFactorTex(m)})^2`;
        const coeffExpr = m > 0 ? `2k - ${2 * m}` : `2k + ${2 * Math.abs(m)}`;
        return base({
          variant,
          prompt: `Find the value of $k$ so that $${fTex}$ is an **Even** function.`,
          promptClean: `Find $k$ so $${fTex}$ is Even.`,
          inputType: "number",
          fields: [{ key: "ans", label: "Value of k", placeholder: "Exact integer or fraction", fmt: "number", expected: m }],
          answerTex: `k = ${m}`,
          hint: `Expand $f(x)$ and require the odd-power ($x^1$) coefficient $${coeffExpr}$ to vanish.`,
          solution: `Expanding gives $2x^2 + (${coeffExpr})x + (k^2 + ${m * m})$. Requiring $${coeffExpr} = 0$ gives $k = ${m}$.`,
          docKey: "func-symmetry",
          workspaceLink: { mode: "functions" }
        });
      }

      // ---------------------------------------------------------------------
      // MODULE 3 (§3.1–3.6): POLYNOMIALS & RATIONALS — OVERHAULED
      // ---------------------------------------------------------------------
      case "c3_vertex": {
        if (diff === "easy") {
          const variant = pick(["vert_monic", "vert_range", "vert_from_vform"]);
          const a = pick([1, -1, 2, -2]), h = randNZ(-6, 6), k = randNZ(-7, 7);
          if (variant === "vert_range") {
            const b = -2 * a * h, c = a * h * h + k;
            const rngStr = a > 0 ? `[${k}, inf)` : `(-inf, ${k}]`;
            const rngTex = a > 0 ? `[${k}, \\infty)` : `(-\\infty, ${k}]`;
            return base({
              variant,
              prompt: `Find the **range** of the quadratic function $f(x) = ${a === 1 ? "" : a === -1 ? "-" : a}(${formatLinFactorTex(h)})^2 ${k < 0 ? `- ${Math.abs(k)}` : `+ ${k}`}$ in interval notation.`,
              promptClean: `Write the range of $f(x) = ${a === 1 ? "" : a === -1 ? "-" : a}(${formatLinFactorTex(h)})^2 ${k < 0 ? `- ${Math.abs(k)}` : `+ ${k}`}$ in interval notation.`,
              inputType: "interval",
              fields: [{ key: "ans", label: "Range (interval notation)", placeholder: "Interval notation, e.g. [a, inf) or (-inf, a]", fmt: "interval", expected: rngStr }],
              answerTex: rngTex,
              hint: `Since $a = ${a} ${a > 0 ? "> 0$ (opens up)" : "< 0$ (opens down)"}, the vertex $y$-value $k = ${k}$ is the ${a > 0 ? "minimum" : "maximum"}.`,
              solution: `Parabola opens ${a > 0 ? "upward" : "downward"} from vertex $(${h}, ${k})$, so range is $${rngTex}$.`,
              docKey: "poly-vertex",
              workspaceLink: { mode: "polynomials", state: { coeffs: `${a}, ${b}, ${c}` } }
            });
          }
          if (variant === "vert_from_vform") {
            const r = pick([1, 2, 3]), a2 = pick([-1, -2, 2, 3]);
            const k2 = -a2 * r * r; // Guarantees clean integer x-intercepts h ± r!
            const sol = formatFracSetTex([h - r, h + r]);
            const vTex = `${a2 === -1 ? "-" : a2}(${formatLinFactorTex(h)})^2 ${k2 < 0 ? `- ${Math.abs(k2)}` : `+ ${k2}`}`;
            return base({
              variant,
              prompt: `Find all $x$-intercepts ($x$-values) of $f(x) = ${vTex}$.`,
              promptClean: `Find the $x$-intercepts of $f(x) = ${vTex}$.`,
              inputType: "set",
              fields: [{ key: "ans", label: "x-intercepts", placeholder: "Comma-separated values", fmt: "set", expected: sol.expected }],
              answerTex: sol.tex,
              hint: `Set $f(x) = 0$, isolate $(${formatLinFactorTex(h)})^2 = ${r * r}$, and take $\\pm\\sqrt{${r * r}}$.`,
              solution: `$(${formatLinFactorTex(h)})^2 = ${r * r} \\implies x = ${h} \\pm ${r} \\implies x \\in ${sol.tex}$.`,
              docKey: "poly-vertex",
              workspaceLink: { mode: "polynomials", state: { coeffs: `${a2}, ${-2 * a2 * h}, ${a2 * h * h + k2}` } }
            });
          }
          const a1 = pick([1, -1]), b = -2 * a1 * h, c = a1 * h * h + k;
          return base({
            variant,
            prompt: `Find the vertex $(h, k)$ of $f(x) = ${formatPolyTex([a1, b, c])}$.`,
            promptClean: `Find the vertex $(h, k)$ of $f(x) = ${formatPolyTex([a1, b, c])}$.`,
            inputType: "number",
            fields: [
              { key: "h", label: "Vertex h", placeholder: "Exact integer or fraction", fmt: "number", expected: h },
              { key: "k", label: "Vertex k", placeholder: "Exact integer or fraction", fmt: "number", expected: k }
            ],
            answerTex: `(${h},\\; ${k})`,
            hint: `Use $h = -\\frac{b}{2a}$ and $k = f(h)$.`,
            solution: `$h = ${h}$ and $k = f(${h}) = ${k}$.`,
            docKey: "poly-vertex",
            workspaceLink: { mode: "polynomials", state: { coeffs: `${a1}, ${b}, ${c}` } }
          });
        }

        if (diff === "normal") {
          const variant = pick(["vert_nonmonic", "proj_max", "fence_wall"]);
          if (variant === "proj_max") {
            // Slide 6 Ex 3: h(t) = -5 t^2 + v0 t + h0 -> max height time and max height
            const tPeak = randInt(2, 6), v0 = 10 * tPeak, h0 = pick([15, 20, 25, 35, 40]);
            const hMax = 5 * tPeak * tPeak + h0;
            return base({
              variant,
              prompt: `A stone's height (in meters) after $t$ seconds is $h(t) = -5t^2 + ${v0}t + ${h0}$. Find the time $t_{\\max}$ of maximum height and the maximum height $h_{\\max}$.`,
              promptClean: `For $h(t) = -5t^2 + ${v0}t + ${h0}$, find $t_{\\max}$ and $h_{\\max}$.`,
              inputType: "number",
              fields: [
                { key: "t", label: "Time t_max (s)", placeholder: "Positive number", fmt: "number", expected: tPeak },
                { key: "h", label: "Max height h_max (m)", placeholder: "Positive number", fmt: "number", expected: hMax }
              ],
              answerTex: `t_{\\max} = ${tPeak}\\text{ s}, \\quad h_{\\max} = ${hMax}\\text{ m}`,
              hint: `The maximum occurs at the vertex $t = -\\frac{b}{2a} = -\\frac{${v0}}{2(-5)}$.`,
              solution: `$t_{\\max} = \\frac{${v0}}{10} = ${tPeak}$ s, and $h(${tPeak}) = -5(${tPeak})^2 + ${v0}(${tPeak}) + ${h0} = ${hMax}$ m.`,
              docKey: "poly-vertex",
              workspaceLink: { mode: "polynomials", state: { coeffs: `-5, ${v0}, ${h0}` } }
            });
          }
          if (variant === "fence_wall") {
            // Slide 7 Ex 4: fencing L meters against a wall -> A(x) = x(L - 2x), max at x = L/4, A_max = L^2 / 8
            const L = pick([80, 120, 160, 200, 240, 280]);
            const wOpt = L / 4, aMax = (L * L) / 8;
            return base({
              variant,
              prompt: `A rectangular lot is enclosed against a solid wall using $${L}\\text{ m}$ of fencing on the three open sides. Find the optimal side width $x$ (perpendicular to the wall) and the **maximum area** $A_{\\max}$.`,
              promptClean: `With $${L}\\text{ m}$ of fencing on 3 sides against a wall, find the width $x$ maximizing area and $A_{\\max}$.`,
              inputType: "number",
              fields: [
                { key: "x", label: "Optimal width x (m)", placeholder: "Positive number", fmt: "number", expected: wOpt },
                { key: "A", label: "Max area A_max (m²)", placeholder: "Positive number", fmt: "number", expected: aMax }
              ],
              answerTex: `x = ${wOpt}\\text{ m}, \\quad A_{\\max} = ${aMax}\\text{ m}^2`,
              hint: `Write length $= ${L} - 2x$, so $A(x) = x(${L} - 2x) = -2x^2 + ${L}x$, and find its vertex.`,
              solution: `$A(x) = -2x^2 + ${L}x$ peaks at $x = \\frac{${L}}{4} = ${wOpt}$ m with $A_{\\max} = ${wOpt}(${L - 2 * wOpt}) = ${aMax}\\text{ m}^2$.`,
              docKey: "poly-vertex",
              workspaceLink: { mode: "polynomials", state: { coeffs: `-2, ${L}, 0` } }
            });
          }
          const a = pick([2, -2, 3, -3, 4]), h = randNZ(-5, 5), k = randInt(-8, 8);
          const b = -2 * a * h, c = a * h * h + k;
          return base({
            variant,
            prompt: `Find the vertex $(h, k)$ of $f(x) = ${formatPolyTex([a, b, c])}$.`,
            promptClean: `Find the vertex $(h, k)$ of $f(x) = ${formatPolyTex([a, b, c])}$.`,
            inputType: "number",
            fields: [
              { key: "h", label: "Vertex h", placeholder: "Exact integer or fraction", fmt: "number", expected: h },
              { key: "k", label: "Vertex k", placeholder: "Exact integer or fraction", fmt: "number", expected: k }
            ],
            answerTex: `(${h},\\; ${k})`,
            hint: `Use $h = -\\frac{b}{2a}$ and $k = f(h)$, or complete the square.`,
            solution: `$h = -\\frac{${b}}{2(${a})} = ${h}$ and $k = f(${h}) = ${k}$.`,
            docKey: "poly-vertex",
            workspaceLink: { mode: "polynomials", state: { coeffs: `${a}, ${b}, ${c}` } }
          });
        }

        if (diff === "hard") {
          const variant = pick(["vert_frac_slide5", "proj_impact", "recover_quad"]);
          if (variant === "vert_frac_slide5") {
            // Slide 5 Ex 2c: f(x) = (1/p)x^2 + (b/q)x + c
            const a = new Frac(1, pick([2, 3])), h = new Frac(randNZ(-5, 5), pick([2, 3])), k = new Frac(randNZ(-5, 5), pick([2, 3, 6]));
            const b = h.mul(a).mul(-2), c = h.mul(h).mul(a).add(k);
            return base({
              variant,
              prompt: `Find the exact vertex $(h, k)$ of the fractional-coefficient quadratic: $$f(x) = ${formatPolyTex([a, b, c])}$$`,
              promptClean: `Find the exact vertex $(h, k)$ of $f(x) = ${formatPolyTex([a, b, c])}$.`,
              inputType: "number",
              fields: [
                { key: "h", label: "Vertex h", placeholder: "Exact integer or fraction", fmt: "number", expected: h.val() },
                { key: "k", label: "Vertex k", placeholder: "Exact integer or fraction", fmt: "number", expected: k.val() }
              ],
              answerTex: `\\left(${h.tex()},\\; ${k.tex()}\\right)`,
              hint: `Compute $h = -\\frac{b}{2a}$ carefully with exact fractions, then evaluate $k = f(h)$.`,
              solution: `$h = -\\frac{${b.tex()}}{2(${a.tex()})} = ${h.tex()}$ and $k = f(${h.tex()}) = ${k.tex()}$.`,
              docKey: "poly-vertex",
              workspaceLink: { mode: "polynomials", state: { coeffs: `${a.str()}, ${b.str()}, ${c.str()}` } }
            });
          }
          if (variant === "proj_impact") {
            // Slide 6 Ex 3b: h(t) = -5(t - tPos)(t + tNeg) = -5t^2 + 5(tPos-tNeg)t + 5*tPos*tNeg
            const tPos = randInt(4, 9), tNeg = randInt(1, 3);
            const v0 = 5 * (tPos - tNeg), h0 = 5 * tPos * tNeg;
            return base({
              variant,
              prompt: `A projectile's height is $h(t) = -5t^2 + ${v0}t + ${h0}$ (in meters, $t \\ge 0$). Find the exact time $t > 0$ when it hits the ground ($h(t) = 0$).`,
              promptClean: `Find $t > 0$ when $h(t) = -5t^2 + ${v0}t + ${h0} = 0$.`,
              inputType: "number",
              fields: [{ key: "ans", label: "Impact time t (s)", placeholder: "Positive number", fmt: "number", expected: tPos }],
              answerTex: `t = ${tPos}\\text{ s}`,
              hint: `Divide $-5t^2 + ${v0}t + ${h0} = 0$ by $-5$, factor, and discard the negative time.`,
              solution: `$-5(t - ${tPos})(t + ${tNeg}) = 0 \\implies t = ${tPos}$ s (since $t > 0$).`,
              docKey: "poly-vertex",
              workspaceLink: { mode: "polynomials", state: { coeffs: `-5, ${v0}, ${h0}` } }
            });
          }
          // recover_quad: vertex (h, k) and passes through (x1, y1) -> find a and f(x2)
          const h = randNZ(-4, 4), k = randNZ(-6, 6), a = pick([-3, -2, 2, 3]);
          const dx = pick([1, 2, -2]), x1 = h + dx, y1 = a * dx * dx + k;
          const x2 = h + (dx === 1 ? -2 : 1), y2 = a * (x2 - h) * (x2 - h) + k;
          return base({
            variant,
            prompt: `A parabola has vertex $(${h}, ${k})$ and passes through $(${x1}, ${y1})$. Find the leading coefficient $a$ and the value $f(${x2})$.`,
            promptClean: `A quadratic $f(x)$ has vertex $(${h}, ${k})$ and $f(${x1}) = ${y1}$. Find $a$ and $f(${x2})$.`,
            inputType: "number",
            fields: [
              { key: "a", label: "Leading coeff a", placeholder: "Exact integer or fraction", fmt: "number", expected: a },
              { key: "y2", label: `Value f(${x2})`, placeholder: "Exact integer or fraction", fmt: "number", expected: y2 }
            ],
            answerTex: `a = ${a}, \\quad f(${x2}) = ${y2}`,
            hint: `Write $f(x) = a(${formatLinFactorTex(h)})^2 ${k < 0 ? `- ${Math.abs(k)}` : `+ ${k}`}$, plug in $(${x1}, ${y1})$ to find $a$, then evaluate $f(${x2})$.`,
            solution: `$${y1} = a(${dx})^2 + (${k}) \\implies a = ${a}$. Thus $f(${x2}) = ${a}(${x2 - h})^2 + (${k}) = ${y2}$.`,
            docKey: "poly-vertex",
            workspaceLink: { mode: "polynomials", state: { coeffs: `${a}, ${-2 * a * h}, ${a * h * h + k}` } }
          });
        }

        // EXTREME: parameter k for target min/max, divided pen optimization, or open-box volume equation (Slide 20 Ex 10!)
        const variant = pick(["vert_param_ext", "fence_divided", "open_box_eq"]);
        if (variant === "vert_param_ext") {
          const a = pick([2, 3, -2, -3]), h = new Frac(randNZ(-5, 5), 2), targetK = randNZ(-6, 6);
          const bF = h.mul(-2 * a);
          if (bF.d !== 1n) return generateQuestion("c3_vertex", diff);
          const b = Number(bF.n);
          const cAns = h.mul(h).mul(a).add(targetK);
          const fTex = `${a}x^2 ${b < 0 ? `- ${Math.abs(b)}x` : `+ ${b}x`} + c`;
          return base({
            variant,
            prompt: `Find the exact constant $c$ so that the **${a > 0 ? "minimum" : "maximum"} value** of $f(x) = ${fTex}$ is $${targetK}$.`,
            promptClean: `Determine $c$ so the ${a > 0 ? "minimum" : "maximum"} of $f(x) = ${fTex}$ equals $${targetK}$.`,
            inputType: "number",
            fields: [{ key: "ans", label: "Constant c", placeholder: "Exact integer or fraction", fmt: "number", expected: cAns.val() }],
            answerTex: `c = ${cAns.tex()}`,
            hint: `Find $h = -\\frac{b}{2a} = ${h.tex()}$, then solve $f(${h.tex()}) = ${targetK}$ for $c$.`,
            solution: `Vertex occurs at $h = ${h.tex()}$. Setting $f(${h.tex()}) = ${h.mul(h).mul(-a).tex()} + c = ${targetK}$ gives $c = ${cAns.tex()}$.`,
            docKey: "poly-vertex",
            workspaceLink: { mode: "polynomials", state: { coeffs: `${a}, ${b}, ${cAns.str()}` } }
          });
        }
        if (variant === "fence_divided") {
          // Divided pen: L meters makes 2 sides of length y and (d+2) dividers of width x => 2y + (d+2)x = L
          const nDiv = pick([1, 2]); // 3 or 4 vertical segments
          const m = nDiv + 2; // 3 or 4
          const xOpt = pick([10, 15, 20, 25, 30]);
          const L = 2 * m * xOpt; // A(x) = x(L - m x)/2 -> max at x = L/(2m) = xOpt, A_max = m * xOpt^2 / 2
          const aMax = new Frac(m * xOpt * xOpt, 2);
          return base({
            variant,
            prompt: `A rectangular field is enclosed and divided into $${nDiv + 1}$ equal parallel pens using $${nDiv}$ interior divider${nDiv > 1 ? "s" : ""} (total $${m}$ parallel width fences of length $x$ and $2$ outer length fences of length $y$). With $${L}\\text{ m}$ of total fencing, find the **maximum total area**.`,
            promptClean: `With $${L}\\text{ m}$ of fencing satisfying $${m}x + 2y = ${L}$, find the maximum area $A = xy$.`,
            inputType: "number",
            fields: [{ key: "ans", label: "Maximum total area (m²)", placeholder: "Exact positive value", fmt: "number", expected: aMax.val() }],
            answerTex: `${aMax.tex()}\\text{ m}^2`,
            hint: `Solve $${m}x + 2y = ${L}$ for $y$, substitute into $A(x) = xy$, and find the vertex.`,
            solution: `$y = \\frac{${L} - ${m}x}{2} \\implies A(x) = -\\frac{${m}}{2}x^2 + ${L / 2}x$, peaking at $x = ${xOpt}$ with $A_{\\max} = ${aMax.tex()}\\text{ m}^2$.`,
            docKey: "poly-vertex",
            workspaceLink: { mode: "polynomials", state: { coeffs: `${-m / 2}, ${L / 2}, 0` } }
          });
        }
        // open_box_eq: Slide 20 Ex 10: V(x) = x(s - 2x)^2 = V0 -> find valid x in (0, s/2)
        const s = pick([6, 8, 10, 12]), xSol = pick([1, 2]);
        const v0 = xSol * (s - 2 * xSol) * (s - 2 * xSol);
        // x(s-2x)^2 - v0 = (x - xSol)(4x^2 - (4s - 4xSol)x + v0/xSol) -> find all valid roots in (0, s/2)!
        const qa = 4, qb = 4 * xSol - 4 * s, qc = v0 / xSol;
        const disc = qb * qb - 4 * qa * qc;
        const validRoots = [xSol];
        if (disc >= 0) {
          const rA = (-qb - Math.sqrt(disc)) / (2 * qa), rB = (-qb + Math.sqrt(disc)) / (2 * qa);
          for (const rv of [rA, rB]) {
            if (rv > 1e-6 && rv < s / 2 - 1e-6 && !validRoots.some((u) => Math.abs(u - rv) < 1e-6)) validRoots.push(rv);
          }
        }
        validRoots.sort((a, b) => a - b);
        const ansTex = validRoots.length === 1
          ? `\\{${xSol}\\}`
          : `\\left\\{${validRoots.map((v) => Number.isInteger(v) ? String(v) : (Math.abs(v - (-qb - Math.sqrt(disc)) / (2 * qa)) < 1e-6 ? formatQuadIrrationalTex(-qb, disc, 2 * qa).minus : formatQuadIrrationalTex(-qb, disc, 2 * qa).plus)).join(",\\; ")}\\right\\}`;
        return base({
          variant,
          prompt: `An open box is formed from a $${s}\\text{ m} \\times ${s}\\text{ m}$ square sheet by cutting squares of side $x$ from each corner, giving volume $V(x) = x(${s} - 2x)^2$ ($0 < x < ${s / 2}$). Find all exact values of $x$ for which $V(x) = ${v0}$.`,
          promptClean: `Solve $x(${s} - 2x)^2 = ${v0}$ for $0 < x < ${s / 2}$.`,
          inputType: "set",
          fields: [{ key: "ans", label: `Valid x in (0, ${s / 2})`, placeholder: "Comma-separated exact values (use sqrt if needed)", fmt: "set", expected: validRoots }],
          answerTex: ansTex,
          hint: `Expand $4x^3 - ${4 * s}x^2 + ${s * s}x - ${v0} = 0$, test integer divisors of $${v0}$ via synthetic division, solve the quadratic, and keep only $0 < x < ${s / 2}$.`,
          solution: `Factoring out $(x - ${xSol})$ leaves $4x^2 ${qb}x + ${qc} = 0$. Keeping roots strictly in $(0, ${s / 2})$ yields $${ansTex}$.`,
          docKey: "poly-zeros",
          workspaceLink: { mode: "polynomials", state: { coeffs: `4, ${-4 * s}, ${s * s}, ${-v0}` } }
        });
      }

      case "c3_div_rem": {
        if (diff === "easy") {
          const variant = pick(["rem_basic", "factor_yn", "rem_missing_pow"]);
          if (variant === "factor_yn") {
            const isFactor = Math.random() < 0.5;
            const c = randNZ(-3, 3), r2 = randNZ(-4, 4), r3 = randNZ(-4, 4);
            const P = polyMul(polyMul([1, -c], [1, -r2]), [1, -r3]);
            if (!isFactor) P[P.length - 1] = P[P.length - 1].add(randNZ(-5, 5));
            const rem = evalPolyFrac(P, c);
            return base({
              variant,
              prompt: `Use the Factor Theorem to determine whether $(${formatLinFactorTex(c)})$ is a factor of $f(x) = ${formatPolyTex(P)}$.`,
              promptClean: `Is $(${formatLinFactorTex(c)})$ a factor of $f(x) = ${formatPolyTex(P)}$?`,
              inputType: "choice",
              choices: ["Yes, it is a factor", "No, not a factor"],
              answer: isFactor ? "Yes, it is a factor" : "No, not a factor",
              answerTex: isFactor ? "\\text{Yes } (f(" + c + ") = 0)" : `\\text{No } (f(${c}) = ${rem.tex()} \\ne 0)`,
              hint: `By the Factor Theorem, $(${formatLinFactorTex(c)})$ is a factor iff $f(${c}) = 0$.`,
              solution: `$f(${c}) = ${rem.tex()}$, so $(${formatLinFactorTex(c)})$ is ${isFactor ? "" : "not "}a factor.`,
              docKey: "poly-division",
              workspaceLink: { mode: "polynomials", state: { coeffs: P.map((f) => f.str()).join(", "), synC: String(c) } }
            });
          }
          const coeffs = variant === "rem_missing_pow"
            ? [pick([1, 2]), 0, randNZ(-5, 5), randNZ(-6, 6)]
            : [1, randNZ(-4, 4), randNZ(-5, 5), randNZ(-6, 6)];
          const c = randNZ(-3, 3);
          const rem = evalPolyFrac(coeffs, c);
          return base({
            variant,
            prompt: `Find the remainder when $f(x) = ${formatPolyTex(coeffs)}$ is divided by $(${formatLinFactorTex(c)})$.`,
            promptClean: `Find the remainder when $f(x) = ${formatPolyTex(coeffs)}$ is divided by $(${formatLinFactorTex(c)})$.`,
            inputType: "number",
            fields: [{ key: "ans", label: "Remainder f(c)", placeholder: "Exact integer or fraction", fmt: "number", expected: rem.val() }],
            answerTex: rem.tex(),
            hint: `Use the Remainder Theorem $R = f(${c})$ (or synthetic division — insert $0$ for any missing power of $x$!).`,
            solution: `$R = f(${c}) = ${rem.tex()}$.`,
            docKey: "poly-division",
            workspaceLink: { mode: "polynomials", state: { coeffs: coeffs.join(", "), synC: String(c) } }
          });
        }

        if (diff === "normal") {
          const variant = pick(["find_k_factor", "depress_given_zero", "long_div_nonmonic"]);
          if (variant === "depress_given_zero") {
            // Slide 9 Ex 9: given c is a zero of cubic, find ALL zeros!
            const c = randNZ(-5, 5), lead = pick([1, 2, 3]);
            const q1 = randNZ(-5, 5), r2 = randNZ(-4, 4);
            const P = polyMul([1, -c], polyMul([lead, -q1], [1, -r2]));
            const sol = formatFracSetTex([c, new Frac(q1, lead), r2]);
            return base({
              variant,
              prompt: `Given that $x = ${c}$ is a zero of $f(x) = ${formatPolyTex(P)}$, use synthetic division to find **all** zeros of $f(x)$.`,
              promptClean: `Given $f(${c}) = 0$, find all zeros of $f(x) = ${formatPolyTex(P)}$.`,
              inputType: "set",
              fields: [{ key: "ans", label: "All zeros", placeholder: "Comma-separated values", fmt: "set", expected: sol.expected }],
              answerTex: sol.tex,
              hint: `Divide $f(x)$ by $(${formatLinFactorTex(c)})$ synthetically to get a quadratic, then factor it.`,
              solution: `Depressing by $x = ${c}$ leaves $${formatPolyTex(polyMul([lead, -q1], [1, -r2]))} = 0$, giving all zeros $${sol.tex}$.`,
              docKey: "poly-division",
              workspaceLink: { mode: "polynomials", state: { coeffs: P.map((f) => f.str()).join(", "), synC: String(c) } }
            });
          }
          if (variant === "long_div_nonmonic") {
            // Slide 2 Ex 1: (A x^3 + B x^2 + C x + D) ÷ (p x + q) -> find exact remainder
            const p = pick([2, 3]), q = randNZ(-3, 3);
            const c = new Frac(-q, p);
            const Q = [pick([1, 2]), randNZ(-3, 3), randNZ(-3, 3)];
            const R = randNZ(-9, 9);
            const prod = polyMul(Q, [p, q]);
            prod[prod.length - 1] = prod[prod.length - 1].add(R);
            return base({
              variant,
              prompt: `Use polynomial long division (or the Remainder Theorem) to find the exact remainder when $${formatPolyTex(prod)}$ is divided by $(${formatPolyTex([p, q])})$.`,
              promptClean: `Find the remainder of $(${formatPolyTex(prod)}) \\div (${formatPolyTex([p, q])})$.`,
              inputType: "number",
              fields: [{ key: "ans", label: "Remainder", placeholder: "Exact integer or fraction", fmt: "number", expected: R }],
              answerTex: String(R),
              hint: `Divide term-by-term (or evaluate $f\\!\\left(${c.tex()}\\right)$ by the Remainder Theorem).`,
              solution: `Long division yields quotient $${formatPolyTex(Q)}$ and remainder $R = f\\!\\left(${c.tex()}\\right) = ${R}$.`,
              docKey: "poly-division",
              workspaceLink: { mode: "polynomials", state: { coeffs: prod.map((f) => f.str()).join(", "), synC: c.str() } }
            });
          }
          const c = randNZ(-3, 3), a = randNZ(-4, 4), kVal = randNZ(-6, 6);
          const b = -(c * c * c + a * c * c + kVal * c);
          const aTerm = a === 1 ? " + x^2" : a === -1 ? " - x^2" : (a < 0 ? ` - ${Math.abs(a)}x^2` : ` + ${a}x^2`);
          const bTerm = b === 0 ? "" : (b < 0 ? ` - ${Math.abs(b)}` : ` + ${b}`);
          return base({
            variant,
            prompt: `Find $k$ such that $(${formatLinFactorTex(c)})$ is a factor of $f(x) = x^3${aTerm} + kx${bTerm}$.`,
            promptClean: `Determine $k$ so $(${formatLinFactorTex(c)})$ divides $f(x) = x^3${aTerm} + kx${bTerm}$.`,
            inputType: "number",
            fields: [{ key: "ans", label: "Value of k", placeholder: "Exact integer or fraction", fmt: "number", expected: kVal }],
            answerTex: `k = ${kVal}`,
            hint: `Set $f(${c}) = 0$ and solve for $k$.`,
            solution: `$f(${c}) = 0 \\implies ${c}k = ${c * kVal} \\implies k = ${kVal}$.`,
            docKey: "poly-division",
            workspaceLink: { mode: "polynomials", state: { coeffs: `1, ${a}, ${kVal}, ${b}`, synC: String(c) } }
          });
        }

        if (diff === "hard") {
          const variant = pick(["find_k_nonzero_rem", "quad_div_rem", "rem_complex_eval"]);
          if (variant === "quad_div_rem") {
            // Slide 4 Ex 2: (deg 4) ÷ (x^2 + d) -> find linear remainder r(x) = m x + b
            const d = pick([1, 2, 3, -2]);
            const Q = [pick([1, 2, 3]), randNZ(-3, 3), randNZ(-3, 3)];
            const m = randNZ(-5, 5), b = randNZ(-6, 6);
            const P = polyMul(Q, [1, 0, d]);
            P[P.length - 2] = P[P.length - 2].add(m);
            P[P.length - 1] = P[P.length - 1].add(b);
            return base({
              variant,
              prompt: `Use polynomial long division to divide $(${formatPolyTex(P)}) \\div (${formatPolyTex([1, 0, d])})$. Write the linear remainder $r(x) = mx + b$ by entering $m$ and $b$.`,
              promptClean: `Find $m$ and $b$ in the remainder $r(x) = mx + b$ of $(${formatPolyTex(P)}) \\div (${formatPolyTex([1, 0, d])})$.`,
              inputType: "number",
              fields: [
                { key: "m", label: "Remainder slope m", placeholder: "Exact integer", fmt: "number", expected: m },
                { key: "b", label: "Remainder const b", placeholder: "Exact integer", fmt: "number", expected: b }
              ],
              answerTex: `r(x) = ${formatPolyTex([m, b])}`,
              hint: `Insert $+ 0x$ in the divisor $(x^2 + 0x ${d < 0 ? `- ${Math.abs(d)}` : `+ ${d}`})$ and stop when the remainder degree drops below $2$.`,
              solution: `Quotient is $${formatPolyTex(Q)}$ and remainder is $r(x) = ${formatPolyTex([m, b])}$, so $m = ${m}, b = ${b}$.`,
              docKey: "poly-division",
              workspaceLink: { mode: "polynomials", state: { coeffs: P.map((f) => f.str()).join(", ") } }
            });
          }
          if (variant === "rem_complex_eval") {
            // Slide 7 Ex 7c: evaluate f(a + bi) via Remainder Theorem!
            const a = pick([1, 2, -1]), b = pick([1, 2, -2]);
            const c1 = randNZ(-3, 3), c0 = randInt(-6, 10);
            // f(x) = x^3 + c1*x + c0 at z = a + bi
            // z^3 = (a^3 - 3ab^2) + (3a^2 b - b^3)i
            const re = (a * a * a - 3 * a * b * b) + c1 * a + c0;
            const im = (3 * a * a * b - b * b * b) + c1 * b;
            return base({
              variant,
              prompt: `Evaluate the complex remainder $f(${formatComplexTex(a, b)})$ for $f(x) = ${formatPolyTex([1, 0, c1, c0])}$ in standard form $a + bi$.`,
              promptClean: `Compute $f(${formatComplexTex(a, b)})$ for $f(x) = ${formatPolyTex([1, 0, c1, c0])}$ in standard form.`,
              inputType: "complex",
              fields: [{ key: "ans", label: "Standard form a + bi", placeholder: "Standard form a + bi", fmt: "complex", expected: { re, im } }],
              answerTex: formatComplexTex(re, im),
              hint: `Use synthetic division with $c = ${formatComplexTex(a, b)}$ (remember $0$ for $x^2$!) or expand $(${formatComplexTex(a, b)})^3$ directly.`,
              solution: `$f(${formatComplexTex(a, b)}) = ${formatComplexTex(re, im)}$.`,
              docKey: "poly-division",
              workspaceLink: { mode: "polynomials", state: { coeffs: `1, 0, ${c1}, ${c0}` } }
            });
          }
          const c = randNZ(-3, 3), a = randNZ(-4, 4), kVal = randNZ(-6, 6), targetR = randNZ(-8, 8);
          const b = targetR - (c * c * c + a * c * c + kVal * c);
          const aTerm = a === 1 ? " + x^2" : a === -1 ? " - x^2" : (a < 0 ? ` - ${Math.abs(a)}x^2` : ` + ${a}x^2`);
          const bTerm = b === 0 ? "" : (b < 0 ? ` - ${Math.abs(b)}` : ` + ${b}`);
          return base({
            variant,
            prompt: `Find $k$ so that dividing $f(x) = x^3${aTerm} + kx${bTerm}$ by $(${formatLinFactorTex(c)})$ leaves remainder $R = ${targetR}$.`,
            promptClean: `Find $k$ so $f(x) = x^3${aTerm} + kx${bTerm}$ has remainder $${targetR}$ upon division by $(${formatLinFactorTex(c)})$.`,
            inputType: "number",
            fields: [{ key: "ans", label: "Value of k", placeholder: "Exact integer or fraction", fmt: "number", expected: kVal }],
            answerTex: `k = ${kVal}`,
            hint: `By the Remainder Theorem, set $f(${c}) = ${targetR}$ and solve for $k$.`,
            solution: `$f(${c}) = ${targetR} \\implies ${c}k = ${c * kVal} \\implies k = ${kVal}$.`,
            docKey: "poly-division",
            workspaceLink: { mode: "polynomials", state: { coeffs: `1, ${a}, ${kVal}, ${b}`, synC: String(c) } }
          });
        }

        // EXTREME: two-unknown (a, b) system from 2 remainder conditions, leading coeff from g(0) = C (Slide 15 Ex 6b!), or shortcut remainder mod (x-r1)(x-r2)
        const variant = pick(["two_unknowns_rem", "construct_poly_g0", "shortcut_quad_rem"]);
        if (variant === "two_unknowns_rem") {
          // f(x) = x^3 + a x^2 + b x + c0 given f(1) = R1 and f(-2) = R2 -> find (a, b)
          const c1 = pick([1, 2]), c2 = pick([-1, -2, -3]);
          const a = randNZ(-5, 5), b = randNZ(-5, 5), c0 = randNZ(-6, 6);
          const R1 = c1 * c1 * c1 + a * c1 * c1 + b * c1 + c0;
          const R2 = c2 * c2 * c2 + a * c2 * c2 + b * c2 + c0;
          const c0Part = c0 < 0 ? `- ${Math.abs(c0)}` : `+ ${c0}`;
          return base({
            variant,
            prompt: `The polynomial $f(x) = x^3 + ax^2 + bx ${c0Part}$ leaves remainder $${R1}$ when divided by $(${formatLinFactorTex(c1)})$ and remainder $${R2}$ when divided by $(${formatLinFactorTex(c2)})$. Find $a$ and $b$.`,
            promptClean: `For $f(x) = x^3 + ax^2 + bx ${c0Part}$ with $f(${c1}) = ${R1}$ and $f(${c2}) = ${R2}$, find $a$ and $b$.`,
            inputType: "number",
            fields: [
              { key: "a", label: "Coeff a", placeholder: "Exact integer or fraction", fmt: "number", expected: a },
              { key: "b", label: "Coeff b", placeholder: "Exact integer or fraction", fmt: "number", expected: b }
            ],
            answerTex: `a = ${a}, \\quad b = ${b}`,
            hint: `Use the Remainder Theorem to write a $2\\times 2$ linear system from $f(${c1}) = ${R1}$ and $f(${c2}) = ${R2}$.`,
            solution: `Solving $${c1 * c1}a + ${c1}b = ${R1 - c1 * c1 * c1 - c0}$ and $${c2 * c2}a ${c2}b = ${R2 - c2 * c2 * c2 - c0}$ yields $a = ${a}, b = ${b}$.`,
            docKey: "poly-division",
            workspaceLink: { mode: "polynomials", state: { coeffs: `1, ${a}, ${b}, ${c0}` } }
          });
        }
        if (variant === "construct_poly_g0") {
          // Slide 15 Ex 6b: g(x) = A (x - r1)^1 (x - r2)^3 given g(0) = C -> find A and g(x0)
          const r1 = pick([-3, -2, -1, 1, 2]), r2 = pick([2, 3, -2]);
          if (r1 === r2) return generateQuestion("c3_div_rem", diff);
          const A = pick([-2, -1, 2, 3]);
          const g0 = A * (-r1) * (-r2) * (-r2) * (-r2);
          const xTest = pick([1, -1, 2].filter((v) => v !== r1 && v !== r2));
          const gx = A * (xTest - r1) * Math.pow(xTest - r2, 3);
          return base({
            variant,
            prompt: `A degree-$4$ polynomial $g(x)$ has zeros $x = ${r1}$ (multiplicity $1$) and $x = ${r2}$ (multiplicity $3$), and satisfies $g(0) = ${g0}$. Find the leading coefficient $a_4$ and $g(${xTest})$.`,
            promptClean: `Degree-$4$ $g(x)$ has zeros $${r1}$ (mult. $1$) and $${r2}$ (mult. $3$) with $g(0) = ${g0}$. Find $a_4$ and $g(${xTest})$.`,
            inputType: "number",
            fields: [
              { key: "a", label: "Leading coeff a_4", placeholder: "Exact integer or fraction", fmt: "number", expected: A },
              { key: "gx", label: `Value g(${xTest})`, placeholder: "Exact integer or fraction", fmt: "number", expected: gx }
            ],
            answerTex: `a_4 = ${A}, \\quad g(${xTest}) = ${gx}`,
            hint: `Write $g(x) = a_4(${formatLinFactorTex(r1)})(${formatLinFactorTex(r2)})^3$, plug in $x = 0$ to solve for $a_4$, then evaluate $g(${xTest})$.`,
            solution: `$g(0) = a_4(${-r1})(${-r2})^3 = ${g0} \\implies a_4 = ${A}$, giving $g(${xTest}) = ${gx}$.`,
            docKey: "poly-zeros",
            workspaceLink: { mode: "polynomials" }
          });
        }
        // shortcut_quad_rem: remainder when f(x) = x^n + a x + b is divided by (x - r1)(x - r2)
        const n = pick([5, 6, 7]), a = randNZ(-4, 4), b = randNZ(-5, 5);
        const r1 = 1, r2 = pick([-1, 2]);
        const f1 = Math.pow(r1, n) + a * r1 + b;
        const f2 = Math.pow(r2, n) + a * r2 + b;
        const m = new Frac(f2 - f1, r2 - r1);
        const d = Frac.of(f1).sub(m.mul(r1));
        return base({
          variant,
          prompt: `Without full long division, find the linear remainder $r(x) = mx + d$ when $f(x) = x^{${n}} ${a < 0 ? `- ${Math.abs(a)}x` : `+ ${a}x`} ${b < 0 ? `- ${Math.abs(b)}` : `+ ${b}`}$ is divided by $(${formatLinFactorTex(r1)})(${formatLinFactorTex(r2)})$.`,
          promptClean: `Find $m$ and $d$ in the remainder $r(x) = mx + d$ of $f(x) = x^{${n}} ${a < 0 ? `- ${Math.abs(a)}x` : `+ ${a}x`} ${b < 0 ? `- ${Math.abs(b)}` : `+ ${b}`}$ divided by $(${formatLinFactorTex(r1)})(${formatLinFactorTex(r2)})$.`,
          inputType: "number",
          fields: [
            { key: "m", label: "Slope m", placeholder: "Exact integer or fraction", fmt: "number", expected: m.val() },
            { key: "d", label: "Constant d", placeholder: "Exact integer or fraction", fmt: "number", expected: d.val() }
          ],
          answerTex: `r(x) = ${formatPolyTex([m, d])}`,
          hint: `Write $f(x) = (${formatLinFactorTex(r1)})(${formatLinFactorTex(r2)})q(x) + mx + d$, then plug in $x = ${r1}$ and $x = ${r2}$!`,
          solution: `$r(${r1}) = f(${r1}) = ${f1}$ and $r(${r2}) = f(${r2}) = ${f2} \\implies m = ${m.tex()},\\; d = ${d.tex()}$.`,
          docKey: "poly-division",
          workspaceLink: { mode: "polynomials" }
        });
      }

      case "c3_zeros": {
        if (diff === "easy") {
          const variant = pick(["zeros_factored", "touch_or_cross", "cubic_gcf_group"]);
          if (variant === "touch_or_cross") {
            const r1 = randNZ(-5, 5), r2 = randNZ(-5, 5);
            if (r1 === r2) return generateQuestion("c3_zeros", diff);
            const m1 = pick([1, 2, 3, 4]), m2 = pick([1, 2, 3, 4]);
            const askFirst = Math.random() < 0.5;
            const targetR = askFirst ? r1 : r2, targetM = askFirst ? m1 : m2;
            const isEven = targetM % 2 === 0;
            const fTex = `f(x) = (${formatLinFactorTex(r1)})${m1 === 1 ? "" : `^{${m1}}`}(${formatLinFactorTex(r2)})${m2 === 1 ? "" : `^{${m2}}`}`;
            return base({
              variant,
              prompt: `At the zero $x = ${targetR}$, does the graph of $${fTex}$ **cross** the $x$-axis or **touch and turn around**?`,
              promptClean: `Classify the behavior of $${fTex}$ at $x = ${targetR}$.`,
              inputType: "choice",
              choices: ["Crosses the x-axis", "Touches and turns around"],
              answer: isEven ? "Touches and turns around" : "Crosses the x-axis",
              answerTex: isEven ? `\\text{Touches (even multiplicity } ${targetM}\\text{)}` : `\\text{Crosses (odd multiplicity } ${targetM}\\text{)}`,
              hint: `Odd multiplicity → crosses the $x$-axis; even multiplicity → touches and turns around.`,
              solution: `$x = ${targetR}$ has multiplicity $${targetM}$ (${isEven ? "even" : "odd"}), so the graph **${isEven ? "touches and turns around" : "crosses the x-axis"}**.`,
              docKey: "poly-zeros",
              workspaceLink: { mode: "polynomials" }
            });
          }
          if (variant === "zeros_factored") {
            const r1 = randNZ(-5, 5), a = pick([2, 3]), b = randNZ(-5, 5);
            const sol = formatFracSetTex([0, r1, new Frac(-b, a)]);
            const fTex = `m(x) = x^2(${formatLinFactorTex(r1)})^3(${formatPolyTex([a, b])})^2`;
            return base({
              variant,
              prompt: `Find all distinct real zeros of the factored polynomial $${fTex}$.`,
              promptClean: `Find all distinct real zeros of $${fTex}$.`,
              inputType: "set",
              fields: [{ key: "ans", label: "Distinct real zeros", placeholder: "Comma-separated values", fmt: "set", expected: sol.expected }],
              answerTex: sol.tex,
              hint: `Set each distinct factor equal to $0$ (do not forget the $x^2$ factor giving $x = 0$!).`,
              solution: `The factors give $x = 0, ${r1}, ${new Frac(-b, a).tex()}$, so zeros are $${sol.tex}$.`,
              docKey: "poly-zeros",
              workspaceLink: { mode: "polynomials" }
            });
          }
          const r1 = randNZ(-4, 4), r2 = randNZ(-4, 4);
          const P = polyMul([1, 0], polyMul([1, -r1], [1, -r2]));
          const sol = formatFracSetTex([0, r1, r2]);
          return base({
            variant,
            prompt: `Factor out the GCF and find all distinct real zeros of $f(x) = ${formatPolyTex(P)}$.`,
            promptClean: `Find all real zeros of $f(x) = ${formatPolyTex(P)}$.`,
            inputType: "set",
            fields: [{ key: "ans", label: "Distinct real zeros", placeholder: "Comma-separated values", fmt: "set", expected: sol.expected }],
            answerTex: sol.tex,
            hint: `Factor out $x$ first, then factor the remaining quadratic.`,
            solution: `$f(x) = x(${formatLinFactorTex(r1)})(${formatLinFactorTex(r2)}) \\implies x \\in ${sol.tex}$.`,
            docKey: "poly-zeros",
            workspaceLink: { mode: "polynomials", state: { coeffs: P.map((f) => f.str()).join(", ") } }
          });
        }

        if (diff === "normal") {
          const variant = pick(["rzt_monic", "end_behavior_factored", "biquad_zeros"]);
          if (variant === "end_behavior_factored") {
            // Slide 14 Ex 1b: Leading term test on factored polynomial!
            const sign = pick([-1, 1]), m1 = pick([1, 2]), m2 = pick([1, 2, 3]), m3 = pick([1, 2]);
            const deg = m1 + m2 + m3;
            const isEven = deg % 2 === 0;
            const ans = isEven
              ? (sign > 0 ? "Rises left, rises right" : "Falls left, falls right")
              : (sign > 0 ? "Falls left, rises right" : "Rises left, falls right");
            const coeff = sign > 0 ? pick(["2", "\\frac{1}{4}", "3"]) : pick(["-2", "-\\frac{1}{3}", "-4"]);
            const fTex = `g(x) = ${coeff}x${m1 === 1 ? "" : `^{${m1}}`}(2x - 3)${m2 === 1 ? "" : `^{${m2}}`}(x + 4)${m3 === 1 ? "" : `^{${m3}}`}`;
            return base({
              variant,
              prompt: `Use the Leading Term Test to determine the end behavior of $${fTex}$.`,
              promptClean: `Determine the end behavior of $${fTex}$.`,
              inputType: "choice",
              choices: ["Rises left, rises right", "Falls left, falls right", "Falls left, rises right", "Rises left, falls right"],
              answer: ans,
              answerTex: `\\text{${ans} (deg } ${deg}\\text{, lead } ${sign > 0 ? "> 0" : "< 0"}\\text{)}`,
              hint: `Sum the factor exponents ($${m1} + ${m2} + ${m3} = ${deg}$) for degree, and check the sign of the leading coefficient.`,
              solution: `Leading term has degree $${deg}$ (${isEven ? "even" : "odd"}) and ${sign > 0 ? "positive" : "negative"} coefficient → **${ans}**.`,
              docKey: "poly-zeros",
              workspaceLink: { mode: "polynomials" }
            });
          }
          if (variant === "biquad_zeros") {
            // Slide 12 Skill Practice: x^4 - (u1+u2)x^2 + u1*u2
            const s1 = pick([1, 2, 3]), s2 = pick([2, 3, 4]);
            if (s1 === s2) return generateQuestion("c3_zeros", diff);
            const P = [1, 0, -(s1 * s1 + s2 * s2), 0, s1 * s1 * s2 * s2];
            const sol = formatFracSetTex([-s2, -s1, s1, s2]);
            return base({
              variant,
              prompt: `Find all real zeros of the quartic polynomial $f(x) = ${formatPolyTex(P)}$.`,
              promptClean: `Find all real zeros of $f(x) = ${formatPolyTex(P)}$.`,
              inputType: "set",
              fields: [{ key: "ans", label: "All real zeros", placeholder: "Comma-separated values", fmt: "set", expected: sol.expected }],
              answerTex: sol.tex,
              hint: `Factor as $(x^2 - ${s1 * s1})(x^2 - ${s2 * s2})$ and split both differences of squares.`,
              solution: `$(x^2 - ${s1 * s1})(x^2 - ${s2 * s2}) = 0 \\implies x \\in ${sol.tex}$.`,
              docKey: "poly-zeros",
              workspaceLink: { mode: "polynomials", state: { coeffs: P.join(", ") } }
            });
          }
          const r1 = randNZ(-4, 4), r2 = randNZ(-4, 4), r3 = randNZ(-3, 3);
          const P = polyMul(polyMul([1, -r1], [1, -r2]), [1, -r3]);
          const sol = formatFracSetTex([r1, r2, r3]);
          return base({
            variant,
            prompt: `Find all distinct real zeros of $f(x) = ${formatPolyTex(P)}$.`,
            promptClean: `Find all real zeros of $f(x) = ${formatPolyTex(P)}$.`,
            inputType: "set",
            fields: [{ key: "ans", label: "Distinct real zeros", placeholder: "Comma-separated values", fmt: "set", expected: sol.expected }],
            answerTex: sol.tex,
            hint: `Use the Rational Zero Theorem ($\\pm p/q$), depress via synthetic division, then factor the quadratic.`,
            solution: `Factoring yields zeros $${sol.tex}$.`,
            docKey: "poly-zeros",
            workspaceLink: { mode: "polynomials", state: { coeffs: P.map((f) => f.str()).join(", ") } }
          });
        }

        if (diff === "hard") {
          const variant = pick(["rzt_nonmonic", "depress_irrat", "descartes_signs"]);
          if (variant === "depress_irrat") {
            // Slide 11 Ex 2: (x - r1)(x^2 - 2h x + (h^2 - d)) -> 1 rational + 2 irrational zeros!
            const r1 = randNZ(-3, 3), h = randNZ(-3, 3), d = pick([2, 3, 5, 6, 7]);
            const P = polyMul([1, -r1], [1, -2 * h, h * h - d]);
            const roots = [r1, h - Math.sqrt(d), h + Math.sqrt(d)].sort((a, b) => a - b);
            return base({
              variant,
              prompt: `Find **all** exact real zeros (rational and irrational) of $f(x) = ${formatPolyTex(P)}$.`,
              promptClean: `Find all exact real zeros of $f(x) = ${formatPolyTex(P)}$.`,
              inputType: "set",
              fields: [{ key: "ans", label: "All real zeros (use sqrt, +-)", placeholder: "Comma-separated exact values, e.g. a, b +- sqrt(c)", fmt: "set", expected: roots }],
              answerTex: `\\left\\{${r1},\\; ${h} - \\sqrt{${d}},\\; ${h} + \\sqrt{${d}}\\right\\}`,
              hint: `Find the rational zero $x = ${r1}$ via the Rational Zero Theorem, depress to a quadratic, and apply the quadratic formula.`,
              solution: `$f(x) = (${formatLinFactorTex(r1)})(${formatPolyTex([1, -2 * h, h * h - d])})$, giving $x = ${r1}$ and $x = ${h} \\pm \\sqrt{${d}}$.`,
              docKey: "poly-zeros",
              workspaceLink: { mode: "polynomials", state: { coeffs: P.map((f) => f.str()).join(", ") } }
            });
          }
          if (variant === "descartes_signs") {
            // Slide 17 Ex 7: Descartes' Rule of Signs -> max possible positive & negative real zeros
            const coeffs = [
              pick([1, 2]),
              randNZ(-6, 6),
              randNZ(-6, 6),
              randNZ(-6, 6),
              randNZ(-6, 6),
              randNZ(-6, 6)
            ];
            const countSignChanges = (arr) => {
              const nz = arr.filter((v) => v !== 0);
              let ch = 0;
              for (let i = 1; i < nz.length; i++) if ((nz[i] > 0) !== (nz[i - 1] > 0)) ch++;
              return ch;
            };
            const posMax = countSignChanges(coeffs);
            const negCoeffs = coeffs.map((v, i) => ((coeffs.length - 1 - i) % 2 === 1 ? -v : v));
            const negMax = countSignChanges(negCoeffs);
            return base({
              variant,
              prompt: `Using **Descartes' Rule of Signs**, find the **maximum** number of positive real zeros and the **maximum** number of negative real zeros of $$f(x) = ${formatPolyTex(coeffs)}$$`,
              promptClean: `By Descartes' Rule of Signs, find the max positive and max negative real zeros of $f(x) = ${formatPolyTex(coeffs)}$.`,
              inputType: "number",
              fields: [
                { key: "pos", label: "Max positive zeros", placeholder: "Non-negative integer", fmt: "number", expected: posMax },
                { key: "neg", label: "Max negative zeros", placeholder: "Non-negative integer", fmt: "number", expected: negMax }
              ],
              answerTex: `\\text{Max positive: } ${posMax}, \\quad \\text{Max negative: } ${negMax}`,
              hint: `Count sign changes in $f(x)$ for max positive zeros, and sign changes in $f(-x)$ (flipping odd-degree signs) for max negative zeros.`,
              solution: `$f(x)$ has $${posMax}$ sign change(s) and $f(-x) = ${formatPolyTex(negCoeffs)}$ has $${negMax}$ sign change(s).`,
              docKey: "poly-zeros",
              workspaceLink: { mode: "polynomials", state: { coeffs: coeffs.join(", ") } }
            });
          }
          const lead = pick([2, 3]), p0 = randNZ(-2, 2), r1 = randNZ(-4, 4), r2 = randNZ(-4, 4);
          const P = polyMul(polyMul([lead, -p0], [1, -r1]), [1, -r2]);
          const sol = formatFracSetTex([new Frac(p0, lead), r1, r2]);
          return base({
            variant,
            prompt: `Find all distinct real zeros of $f(x) = ${formatPolyTex(P)}$.`,
            promptClean: `Find all real zeros of $f(x) = ${formatPolyTex(P)}$.`,
            inputType: "set",
            fields: [{ key: "ans", label: "Distinct real zeros", placeholder: "Comma-separated values", fmt: "set", expected: sol.expected }],
            answerTex: sol.tex,
            hint: `Use the Rational Zero Theorem ($\\pm p/q$ with $q \\mid ${lead}$), depress synthetically, and factor.`,
            solution: `Factoring yields $f(x) = (${formatPolyTex([lead, -p0])})(${formatLinFactorTex(r1)})(${formatLinFactorTex(r2)})$, so zeros are $${sol.tex}$.`,
            docKey: "poly-zeros",
            workspaceLink: { mode: "polynomials", state: { coeffs: P.map((f) => f.str()).join(", ") } }
          });
        }

        // EXTREME: Conjugate Zeros Theorem degree-4 (Slide 15 Ex 5!), degree-4 with 4 real zeros, or minimal integer poly constant term (Slide 15 Ex 6a!)
        const variant = pick(["conj_zeros_deg4", "deg4_four_real", "conj_build_const"]);
        if (variant === "conj_zeros_deg4") {
          // Given a + bi is a zero of degree-4 real poly (x^2 - 2ax + a^2+b^2)(x - r1)(x - r2) -> find the REAL zeros!
          const a = randNZ(-3, 3), b = pick([1, 2, 3, 4]);
          const r1 = randNZ(-4, 4), r2 = randNZ(-4, 4);
          const Qcomp = [1, -2 * a, a * a + b * b];
          const Qreal = polyMul([1, -r1], [1, -r2]);
          const P = polyMul(Qcomp, Qreal);
          const sol = formatFracSetTex([r1, r2]);
          return base({
            variant,
            prompt: `Given that $${formatComplexTex(a, b)}$ is a zero of the real polynomial $$f(x) = ${formatPolyTex(P)}$$ use the **Conjugate Zeros Theorem** to find all **real** zeros of $f(x)$.`,
            promptClean: `Given $f(${formatComplexTex(a, b)}) = 0$, find all real zeros of $f(x) = ${formatPolyTex(P)}$.`,
            inputType: "set",
            fields: [{ key: "ans", label: "Real zeros", placeholder: "Comma-separated values", fmt: "set", expected: sol.expected }],
            answerTex: sol.tex,
            hint: `Its conjugate $${formatComplexTex(a, -b)}$ is also a zero! Multiply $(x - (${formatComplexTex(a, b)}))(x - (${formatComplexTex(a, -b)})) = ${formatPolyTex(Qcomp)}$, then divide $f(x)$ by it.`,
            solution: `Dividing $f(x)$ by $${formatPolyTex(Qcomp)}$ leaves $${formatPolyTex(Qreal)} = 0$, giving real zeros $${sol.tex}$.`,
            docKey: "poly-zeros",
            workspaceLink: { mode: "polynomials", state: { coeffs: P.map((f) => f.str()).join(", ") } }
          });
        }
        if (variant === "conj_build_const") {
          // Slide 15 Ex 6a: degree-3 poly with integer coeffs, zeros p/q and a+bi -> find constant term & f(1) for minimal positive leading coeff q
          const q = pick([2, 3]), p = pick([-3, -1, 1, 2, 3].filter((v) => igcd(Math.abs(v), q) === 1));
          const a = randNZ(-3, 3), b = pick([1, 2, 3]);
          // f(x) = (q x - p)((x - a)^2 + b^2) = (q x - p)(x^2 - 2ax + (a^2 + b^2))
          const P = polyMul([q, -p], [1, -2 * a, a * a + b * b]);
          const constTerm = Number(P[3].n);
          const f1 = Number(evalPolyFrac(P, 1).n);
          return base({
            variant,
            prompt: `Let $f(x)$ be the degree-$3$ polynomial with **integer coefficients** and smallest positive leading coefficient whose zeros include $\\dfrac{${p}}{${q}}$ and $${formatComplexTex(a, b)}$. Find its constant term $a_0$ and $f(1)$.`,
            promptClean: `Minimal integer-coefficient cubic $f(x)$ ($a_3 > 0$) has zeros $${new Frac(p, q).tex()}$ and $${formatComplexTex(a, b)}$. Find $f(0)$ and $f(1)$.`,
            inputType: "number",
            fields: [
              { key: "c0", label: "Constant term f(0)", placeholder: "Exact integer", fmt: "number", expected: constTerm },
              { key: "f1", label: "Value f(1)", placeholder: "Exact integer", fmt: "number", expected: f1 }
            ],
            answerTex: `f(0) = ${constTerm}, \\quad f(1) = ${f1}`,
            hint: `By the Conjugate Zeros Theorem, $f(x) = (${formatPolyTex([q, -p])})((x - (${a}))^2 + ${b * b})$.`,
            solution: `$f(x) = ${formatPolyTex(P)}$, so $f(0) = ${constTerm}$ and $f(1) = ${f1}$.`,
            docKey: "poly-zeros",
            workspaceLink: { mode: "polynomials", state: { coeffs: P.map((f) => f.str()).join(", ") } }
          });
        }
        // deg4_four_real: Slide 12 Ex 3 style (2x - p)(x - r1)(x - r2)(x - r3)
        const lead = pick([1, 2]), p0 = lead === 1 ? randNZ(-3, 3) : pick([-3, -1, 1, 3]);
        const r1 = randNZ(-3, 3), r2 = randNZ(-3, 3), r3 = randNZ(-2, 2);
        const P = polyMul(polyMul([lead, -p0], [1, -r1]), polyMul([1, -r2], [1, -r3]));
        const sol = formatFracSetTex([new Frac(p0, lead), r1, r2, r3]);
        return base({
          variant,
          prompt: `Find all distinct real zeros of the degree-$4$ polynomial: $$f(x) = ${formatPolyTex(P)}$$`,
          promptClean: `Find all real zeros of $f(x) = ${formatPolyTex(P)}$.`,
          inputType: "set",
          fields: [{ key: "ans", label: "Distinct real zeros", placeholder: "Comma-separated values", fmt: "set", expected: sol.expected }],
          answerTex: sol.tex,
          hint: `Use the Rational Zero Theorem ($\\pm p/q$) twice with synthetic division to depress to a quadratic.`,
          solution: `Complete factorization gives distinct real zeros $${sol.tex}$.`,
          docKey: "poly-zeros",
          workspaceLink: { mode: "polynomials", state: { coeffs: P.map((f) => f.str()).join(", ") } }
        });
      }

      case "c3_rat_asym": {
        if (diff === "easy") {
          const variant = pick(["rat_basic_vaha", "rat_ha_degree", "rat_multi_va"]);
          if (variant === "rat_multi_va") {
            // Slide 4 Ex 2b-c: factor quadratic denominator -> 2 VAs or NO VA (x^2 + k)
            const noVa = Math.random() < 0.25;
            if (noVa) {
              const k = pick([1, 4, 9, 16]), a = pick([2, 3, 4]);
              return base({
                variant,
                prompt: `Find all vertical asymptotes ($x$-values) of $h(x) = \\dfrac{${a}x^2}{x^2 + ${k}}$.`,
                promptClean: `Find all vertical asymptotes of $h(x) = \\dfrac{${a}x^2}{x^2 + ${k}}$.`,
                inputType: "set",
                fields: [{ key: "ans", label: "Vertical asymptote(s)", placeholder: "Comma-separated values, or 'no solution'", fmt: "set", expected: [] }],
                answerTex: "\\emptyset \\text{ (no vertical asymptote)}",
                hint: `Check whether $x^2 + ${k} = 0$ has any real solutions!`,
                solution: `Since $x^2 + ${k} > 0$ for all real $x$, there are **no** vertical asymptotes ($\\emptyset$).`,
                docKey: "rat-asymptotes",
                workspaceLink: { mode: "rationals", state: { num: `${a}, 0, 0`, den: `1, 0, ${k}` } }
              });
            }
            const lead = pick([1, 2, 3]), p0 = randNZ(-3, 3), r2 = randNZ(-4, 4);
            const Q = polyMul([lead, -p0], [1, -r2]);
            let numC = randNZ(-5, 5);
            while (numC === -r2 || new Frac(-numC, 1).eq(new Frac(p0, lead))) numC = randNZ(-5, 5);
            const sol = formatFracSetTex([new Frac(p0, lead), r2]);
            return base({
              variant,
              prompt: `Find all vertical asymptotes ($x$-values) of $g(x) = \\dfrac{${formatPolyTex([1, numC])}}{${formatPolyTex(Q)}}$.`,
              promptClean: `Find the vertical asymptotes of $g(x) = \\dfrac{${formatPolyTex([1, numC])}}{${formatPolyTex(Q)}}$.`,
              inputType: "set",
              fields: [{ key: "ans", label: "Vertical asymptote(s)", placeholder: "Comma-separated values, or 'no solution'", fmt: "set", expected: sol.expected }],
              answerTex: sol.tex,
              hint: `Factor the denominator into $(${formatPolyTex([lead, -p0])})(${formatLinFactorTex(r2)})$ and confirm no factor cancels with the numerator.`,
              solution: `The irreducible denominator vanishes at $x \\in ${sol.tex}$.`,
              docKey: "rat-asymptotes",
              workspaceLink: { mode: "rationals", state: { num: `1, ${numC}`, den: Q.map((f) => f.str()).join(", ") } }
            });
          }
          if (variant === "rat_ha_degree") {
            const kind = pick(["bottom", "equal", "top"]);
            const a = pick([2, 3, 4, 6]), b = pick([1, 2, 3]);
            const fTex = kind === "bottom"
              ? `\\frac{${a}x^2 + 1}{${b === 1 ? "" : b}x^4 + 3}`
              : kind === "equal"
                ? `\\frac{${a}x^2 + 5x - 1}{${b === 1 ? "" : b}x^2 + 2}`
                : `\\frac{${a}x^3 - 4x}{${b === 1 ? "" : b}x^2 + 1}`;
            const haF = kind === "bottom" ? Frac.of(0) : new Frac(a, b);
            return base({
              variant,
              prompt: `Find the horizontal asymptote $y = h$ of $f(x) = ${fTex}$ (type \`undefined\` if none exists).`,
              promptClean: `Find the horizontal asymptote $y$ of $f(x) = ${fTex}$ (or write undefined).`,
              inputType: "number",
              allowUndefined: true,
              fields: [{ key: "ans", label: "Horizontal asymptote y =", placeholder: "Exact value or 'undefined'", fmt: "number", expected: kind === "top" ? "undefined" : haF.val() }],
              answerTex: kind === "top" ? "\\text{None (undefined)}" : `y = ${haF.tex()}`,
              hint: `Compare degrees $n$ (numerator) and $m$ (denominator): $n < m \\implies y = 0$; $n = m \\implies y = a_n/b_m$; $n > m \\implies$ no HA.`,
              solution: kind === "bottom" ? `Bottom-heavy ($2 < 4$) $\\implies y = 0$.` : kind === "equal" ? `Equal degrees ($2 = 2$) $\\implies y = ${haF.tex()}$.` : `Top-heavy ($3 > 2$) $\\implies$ no horizontal asymptote.`,
              docKey: "rat-asymptotes",
              workspaceLink: { mode: "rationals" }
            });
          }
          const va = randNZ(-5, 5), aLead = pick([2, 3, -2, -3]), bNum = randNZ(-6, 6);
          if (aLead * va + bNum === 0) return generateQuestion("c3_rat_asym", diff);
          const fTex = `\\frac{${formatPolyTex([aLead, bNum])}}{${formatLinFactorTex(va)}}`;
          return base({
            variant,
            prompt: `Identify the vertical asymptote $x = v$ and horizontal asymptote $y = h$ of $f(x) = ${fTex}$.`,
            promptClean: `Find the vertical asymptote $x = v$ and horizontal asymptote $y = h$ of $f(x) = ${fTex}$.`,
            inputType: "number",
            fields: [
              { key: "va", label: "Vertical asymptote x =", placeholder: "Exact integer or fraction", fmt: "number", expected: va },
              { key: "ha", label: "Horizontal asymptote y =", placeholder: "Exact integer or fraction", fmt: "number", expected: aLead }
            ],
            answerTex: `\\text{VA: } x = ${va}, \\quad \\text{HA: } y = ${aLead}`,
            hint: `Set denominator $= 0$ for VA, and take the ratio of leading coefficients for HA.`,
            solution: `VA is $x = ${va}$ and equal degrees give HA $y = ${aLead}$.`,
            docKey: "rat-asymptotes",
            workspaceLink: { mode: "rationals", state: { num: `${aLead}, ${bNum}`, den: `1, ${-va}` } }
          });
        }

        if (diff === "normal") {
          const variant = pick(["rat_hole_va", "rat_slant", "rat_ha_cross"]);
          if (variant === "rat_slant") {
            // Slide 9 Ex 4: slant asymptote y = m x + b
            const m = pick([1, 2, 3, -2]), b = randNZ(-5, 5), va = randNZ(-4, 4), rem = randNZ(-7, 7);
            const P = polyMul([m, b], [1, -va]);
            P[P.length - 1] = P[P.length - 1].add(rem);
            const fTex = `\\frac{${formatPolyTex(P)}}{${formatLinFactorTex(va)}}`;
            return base({
              variant,
              prompt: `Find the **slant asymptote** $y = mx + b$ of $f(x) = ${fTex}$.`,
              promptClean: `Find $m$ and $b$ for the slant asymptote $y = mx + b$ of $f(x) = ${fTex}$.`,
              inputType: "number",
              fields: [
                { key: "m", label: "Slant slope m", placeholder: "Exact integer or fraction", fmt: "number", expected: m },
                { key: "b", label: "Slant intercept b", placeholder: "Exact integer or fraction", fmt: "number", expected: b }
              ],
              answerTex: `y = ${formatPolyTex([m, b])}`,
              hint: `Divide numerator by $(${formatLinFactorTex(va)})$ via synthetic or long division — the linear quotient is the slant asymptote!`,
              solution: `Dividing gives $${formatPolyTex([m, b])} + \\frac{${rem}}{${formatLinFactorTex(va)}}$, so slant asymptote is $y = ${formatPolyTex([m, b])}$.`,
              docKey: "rat-asymptotes",
              workspaceLink: { mode: "rationals", state: { num: P.map((f) => f.str()).join(", "), den: `1, ${-va}` } }
            });
          }
          if (variant === "rat_ha_cross") {
            // Slide 7 Ex 3d: where h(x) = (a x^2 + b x + c)/(d x^2 + e) crosses its HA y = a/d!
            const d = pick([1, 2]), a = d * pick([2, 3, 4]), b = randNZ(-9, 9), e = pick([1, 2, 3, 4]);
            const c = randNZ(-7, 7);
            const ha = a / d;
            // (a x^2 + b x + c)/(d x^2 + e) = a/d => b x + c = ha * e => x = (ha*e - c)/b
            const xCross = new Frac(ha * e - c, b);
            const fTex = `\\frac{${formatPolyTex([a, b, c])}}{${formatPolyTex([d, 0, e])}}`;
            return base({
              variant,
              prompt: `Find the exact $x$-coordinate where $h(x) = ${fTex}$ crosses its horizontal asymptote $y = ${ha}$.`,
              promptClean: `Find the $x$-value where $h(x) = ${fTex}$ intersects its horizontal asymptote.`,
              inputType: "number",
              fields: [{ key: "ans", label: "Crossing x-value", placeholder: "Exact integer or fraction", fmt: "number", expected: xCross.val() }],
              answerTex: `x = ${xCross.tex()}`,
              hint: `Set $h(x) = ${ha}$, cross-multiply, notice the $x^2$ terms cancel, and solve for $x$.`,
              solution: `$${formatPolyTex([a, b, c])} = ${ha}(${formatPolyTex([d, 0, e])}) \\implies ${b}x = ${ha * e - c} \\implies x = ${xCross.tex()}$.`,
              docKey: "rat-asymptotes",
              workspaceLink: { mode: "rationals", state: { num: `${a}, ${b}, ${c}`, den: `${d}, 0, ${e}` } }
            });
          }
          // Hole + VA + HA
          const hole = randNZ(-4, 4);
          let va = randNZ(-4, 4);
          while (va === hole) va = randNZ(-4, 4);
          const aLead = pick([2, 3, -2]), cNum = randNZ(-4, 4);
          if (aLead * va + cNum === 0) return generateQuestion("c3_rat_asym", diff);
          const numP = polyMul([aLead, cNum], [1, -hole]);
          const denQ = polyMul([1, -va], [1, -hole]);
          const holeY = new Frac(aLead * hole + cNum, hole - va);
          const fTex = `\\frac{${formatPolyTex(numP)}}{${formatPolyTex(denQ)}}`;
          return base({
            variant,
            prompt: `Factor and simplify $f(x) = ${fTex}$ to find its **vertical asymptote** $x = v$ and **hole** $(x_h, y_h)$.`,
            promptClean: `Find the vertical asymptote $x = v$ and hole $(x_h, y_h)$ of $f(x) = ${fTex}$.`,
            inputType: "number",
            fields: [
              { key: "va", label: "Vertical asymptote x =", placeholder: "Exact integer or fraction", fmt: "number", expected: va },
              { key: "hx", label: "Hole x_h", placeholder: "Exact integer or fraction", fmt: "number", expected: hole },
              { key: "hy", label: "Hole y_h", placeholder: "Exact integer or fraction", fmt: "number", expected: holeY.val() }
            ],
            answerTex: `\\text{VA: } x = ${va}, \\quad \\text{Hole: } \\left(${hole},\\; ${holeY.tex()}\\right)`,
            hint: `Cancel the common factor $(${formatLinFactorTex(hole)})$ first, then plug $x = ${hole}$ into the reduced fraction to find $y_h$.`,
            solution: `Canceling $(${formatLinFactorTex(hole)})$ gives $\\frac{${formatPolyTex([aLead, cNum])}}{${formatLinFactorTex(va)}}$, so VA is $x = ${va}$ and hole is $\\left(${hole}, ${holeY.tex()}\\right)$.`,
            docKey: "rat-asymptotes",
            workspaceLink: { mode: "rationals", state: { num: numP.map((f) => f.str()).join(", "), den: denQ.map((f) => f.str()).join(", ") } }
          });
        }

        if (diff === "hard") {
          const variant = pick(["rat_slant_frac", "rat_ha_cross_full", "rat_hole_va_ha_nonmonic"]);
          if (variant === "rat_slant_frac") {
            // Slant asymptote of (a x^2 + b x + c)/(d x + e) with non-monic denominator d > 1
            const d = pick([2, 3]), e = randNZ(-5, 5);
            const a = pick([1, 2, 3, 4, 5]), b = randNZ(-6, 6), c = randNZ(-7, 7);
            const divRes = polyLongDiv([a, b, c], [d, e]);
            if (divRes.remainder[0].isZero()) return generateQuestion("c3_rat_asym", diff);
            const m = divRes.quotient[0], bSlant = divRes.quotient[1];
            const fTex = `\\frac{${formatPolyTex([a, b, c])}}{${formatPolyTex([d, e])}}`;
            return base({
              variant,
              prompt: `Find the exact **slant asymptote** $y = mx + b$ of $f(x) = ${fTex}$.`,
              promptClean: `Find $m$ and $b$ for the slant asymptote $y = mx + b$ of $f(x) = ${fTex}$.`,
              inputType: "number",
              fields: [
                { key: "m", label: "Slant slope m", placeholder: "Exact integer or fraction", fmt: "number", expected: m.val() },
                { key: "b", label: "Slant intercept b", placeholder: "Exact integer or fraction", fmt: "number", expected: bSlant.val() }
              ],
              answerTex: `y = ${formatPolyTex([m, bSlant])}`,
              hint: `Use polynomial long division by $(${formatPolyTex([d, e])})$ — watch fractional coefficients!`,
              solution: `Long division yields quotient $y = ${formatPolyTex([m, bSlant])}$ (remainder $${divRes.remainder[0].tex()}$).`,
              docKey: "rat-asymptotes",
              workspaceLink: { mode: "rationals", state: { num: `${a}, ${b}, ${c}`, den: `${d}, ${e}` } }
            });
          }
          if (variant === "rat_ha_cross_full") {
            const d = pick([1, 2]), a = d * pick([2, 3, -2]), b = randNZ(-7, 7), e = randNZ(-4, 4);
            const c = randNZ(-6, 6), f0 = randNZ(-5, 5);
            const ha = a / d;
            // (a x^2 + b x + c) = ha(d x^2 + e x + f0) => (b - ha*e)x = ha*f0 - c
            if (b - ha * e === 0) return generateQuestion("c3_rat_asym", diff);
            const xCross = new Frac(ha * f0 - c, b - ha * e);
            if (evalPolyFrac([d, e, f0], xCross).isZero()) return generateQuestion("c3_rat_asym", diff);
            const fTex = `\\frac{${formatPolyTex([a, b, c])}}{${formatPolyTex([d, e, f0])}}`;
            return base({
              variant,
              prompt: `Find the horizontal asymptote $y = h$ and the exact $x$-coordinate where $f(x) = ${fTex}$ crosses it.`,
              promptClean: `Find the HA $y = h$ and HA-crossing $x$ of $f(x) = ${fTex}$.`,
              inputType: "number",
              fields: [
                { key: "ha", label: "HA y =", placeholder: "Exact integer or fraction", fmt: "number", expected: ha },
                { key: "xc", label: "Crossing x =", placeholder: "Exact integer or fraction", fmt: "number", expected: xCross.val() }
              ],
              answerTex: `y = ${ha}, \\quad x = ${xCross.tex()}`,
              hint: `HA is $y = ${ha}$. Solve $f(x) = ${ha}$ for $x$.`,
              solution: `$${formatPolyTex([a, b, c])} = ${ha}(${formatPolyTex([d, e, f0])}) \\implies (${b - ha * e})x = ${ha * f0 - c} \\implies x = ${xCross.tex()}$.`,
              docKey: "rat-asymptotes",
              workspaceLink: { mode: "rationals", state: { num: `${a}, ${b}, ${c}`, den: `${d}, ${e}, ${f0}` } }
            });
          }
          const hole = randNZ(-3, 3), d = pick([2, 3]), p0 = randNZ(-4, 4);
          const vaF = new Frac(p0, d);
          if (vaF.eq(hole)) return generateQuestion("c3_rat_asym", diff);
          const a = pick([2, 3, 5, -3]), cNum = randNZ(-4, 4);
          if (vaF.mul(a).add(cNum).isZero()) return generateQuestion("c3_rat_asym", diff);
          const numP = polyMul([a, cNum], [1, -hole]);
          const denQ = polyMul([d, -p0], [1, -hole]);
          const haF = new Frac(a, d);
          const fTex = `\\frac{${formatPolyTex(numP)}}{${formatPolyTex(denQ)}}`;
          return base({
            variant,
            prompt: `Identify the **vertical asymptote** $x = v$, **horizontal asymptote** $y = h$, and **hole $x$-coordinate** $x_h$ of $f(x) = ${fTex}$.`,
            promptClean: `Find VA $x = v$, HA $y = h$, and hole $x_h$ of $f(x) = ${fTex}$.`,
            inputType: "number",
            fields: [
              { key: "va", label: "VA x =", placeholder: "Exact integer or fraction", fmt: "number", expected: vaF.val() },
              { key: "ha", label: "HA y =", placeholder: "Exact integer or fraction", fmt: "number", expected: haF.val() },
              { key: "hx", label: "Hole x_h =", placeholder: "Exact integer or fraction", fmt: "number", expected: hole }
            ],
            answerTex: `\\text{VA: } x = ${vaF.tex()},\\; \\text{HA: } y = ${haF.tex()},\\; \\text{Hole: } x = ${hole}`,
            hint: `Factor numerator and denominator to cancel $(${formatLinFactorTex(hole)})$ first.`,
            solution: `Reduced form $\\frac{${formatPolyTex([a, cNum])}}{${formatPolyTex([d, -p0])}}$ gives VA $x = ${vaF.tex()}$, HA $y = ${haF.tex()}$, hole at $x = ${hole}$.`,
            docKey: "rat-asymptotes",
            workspaceLink: { mode: "rationals", state: { num: numP.map((f) => f.str()).join(", "), den: denQ.map((f) => f.str()).join(", ") } }
          });
        }

        // EXTREME: Discriminant method f_max, f_min, and both [f_min, f_max] across dynamically generated quadratics over x^2 + k!
        const variant = pick(["disc_fmax", "disc_fmin", "disc_both"]);
        const a = pick([1, 2, 3]), b = randNZ(-5, 5), c = randNZ(-6, 5), k = pick([1, 2, 4]);
        const numStr = `${a}, ${b}, ${c}`, denStr = `1, 0, ${k}`;
        const res = analyzeRational(numStr, denStr);
        if (!res.discExtrema || !Number.isFinite(res.discExtrema.fMaxVal) || !Number.isFinite(res.discExtrema.fMinVal)) {
          return generateQuestion("c3_rat_asym", diff);
        }
        if (variant === "disc_both") {
          return base({
            variant,
            prompt: `Using the discriminant method ($f(x) = y \\implies \\Delta \\ge 0$), find the exact **minimum** $f_{\\min}$ and **maximum** $f_{\\max}$ of $$${res.origTex}$$`,
            promptClean: `Find the exact $f_{\\min}$ and $f_{\\max}$ of $${res.origTex}$.`,
            inputType: "number",
            fields: [
              { key: "min", label: "Exact f_min (use sqrt)", placeholder: "Exact radical expression", fmt: "number", expected: res.discExtrema.fMinVal },
              { key: "max", label: "Exact f_max (use sqrt)", placeholder: "Exact radical expression", fmt: "number", expected: res.discExtrema.fMaxVal }
            ],
            answerTex: `f_{\\min} = ${res.discExtrema.fMinTex}, \\quad f_{\\max} = ${res.discExtrema.fMaxTex}`,
            hint: `Set $f(x) = y$, multiply by $x^2 + ${k} > 0$, collect as a quadratic in $x$, and solve $\\Delta(y) \\ge 0$.`,
            solution: `$\\Delta(y) = ${res.discExtrema.deltaPolyTex} \\ge 0$ gives $y \\in [${res.discExtrema.fMinTex},\\; ${res.discExtrema.fMaxTex}]$.`,
            docKey: "rat-asymptotes",
            workspaceLink: { mode: "rationals", state: { num: numStr, den: denStr } }
          });
        }
        const isMax = variant === "disc_fmax";
        return base({
          variant,
          prompt: `Using the discriminant method ($f(x) = y \\implies \\Delta \\ge 0$), find the exact **${isMax ? "maximum" : "minimum"} value** $${isMax ? "f_{\\max}" : "f_{\\min}"}$ of $$${res.origTex}$$`,
          promptClean: `Find the exact ${isMax ? "maximum" : "minimum"} value of $${res.origTex}$.`,
          inputType: "number",
          fields: [{ key: "ans", label: `Exact ${isMax ? "f_max" : "f_min"} (use sqrt)`, placeholder: "Exact radical expression using sqrt(...)", fmt: "number", expected: isMax ? res.discExtrema.fMaxVal : res.discExtrema.fMinVal }],
          answerTex: isMax ? res.discExtrema.fMaxTex : res.discExtrema.fMinTex,
          hint: `Set $f(x) = y$, clear $x^2 + ${k} > 0$, and enforce discriminant $\\Delta(y) \\ge 0$.`,
          solution: `$\\Delta(y) = ${res.discExtrema.deltaPolyTex} \\ge 0$ bounds $y \\in [${res.discExtrema.fMinTex},\\; ${res.discExtrema.fMaxTex}]$, so $${isMax ? `f_{\\max} = ${res.discExtrema.fMaxTex}` : `f_{\\min} = ${res.discExtrema.fMinTex}`}$.`,
          docKey: "rat-asymptotes",
          workspaceLink: { mode: "rationals", state: { num: numStr, den: denStr } }
        });
      }

      case "c3_sign_ineq": {
        const op = pick([">", ">=", "<", "<="]);
        const opTex = opToTex(op);
        if (diff === "easy") {
          const variant = pick(["quad_factored", "quad_expanded", "rat_simple_pole"]);
          const r1 = randInt(-5, -1), r2 = randInt(1, 5);
          if (variant === "rat_simple_pole") {
            const numStr = `1, ${-r1}`, denStr = `1, ${-r2}`;
            const res = analyzeRational(numStr, denStr, op);
            const solStr = res.intervals.filter((iv) => iv.ok).map((iv) => iv.labelStr).join(" U ") || "no solution";
            const exprT = `\\frac{${formatLinFactorTex(r1)}}{${formatLinFactorTex(r2)}} ${opTex} 0`;
            return base({
              variant,
              prompt: `Solve the rational inequality using a sign chart (interval notation): $$${exprT}$$`,
              promptClean: `Solve $${exprT}$ in interval notation.`,
              inputType: "interval",
              fields: [{ key: "ans", label: "Solution interval(s)", placeholder: "Interval notation, e.g. (-inf, a] U (b, inf)", fmt: "interval", expected: solStr }],
              answerTex: res.ineqSolTex,
              hint: `Critical points are $x = ${r1}$ (zero) and $x = ${r2}$ (pole — ALWAYS open bracket!).`,
              solution: `Sign chart across $${r1}, ${r2}$ yields $${res.ineqSolTex}$.`,
              docKey: "rat-inequalities",
              workspaceLink: { mode: "rationals", state: { num: numStr, den: denStr, ineqOp: op, tab: "signchart" } }
            });
          }
          const P = polyMul([1, -r1], [1, -r2]);
          const numStr = P.map((f) => f.str()).join(", ");
          const res = analyzeRational(numStr, "1", op);
          const solStr = res.intervals.filter((iv) => iv.ok).map((iv) => iv.labelStr).join(" U ") || "no solution";
          const exprT = variant === "quad_factored"
            ? `(${formatLinFactorTex(r1)})(${formatLinFactorTex(r2)}) ${opTex} 0`
            : `${formatPolyTex(P)} ${opTex} 0`;
          return base({
            variant,
            prompt: `Solve the quadratic inequality in interval notation: $$${exprT}$$`,
            promptClean: `Solve $${exprT}$ in interval notation.`,
            inputType: "interval",
            fields: [{ key: "ans", label: "Solution interval(s)", placeholder: "Interval notation, e.g. (-inf, a] U [b, inf)", fmt: "interval", expected: solStr }],
            answerTex: res.ineqSolTex,
            hint: `Find zeros $${r1}$ and $${r2}$ and test signs on the three intervals.`,
            solution: `Sign chart gives $${res.ineqSolTex}$.`,
            docKey: "rat-inequalities",
            workspaceLink: { mode: "rationals", state: { num: numStr, den: "1", ineqOp: op, tab: "signchart" } }
          });
        }

        if (diff === "normal") {
          const variant = pick(["quad_rearrange_slide16", "cubic_ineq_slide17", "rat_nonzero_rhs_slide19"]);
          if (variant === "quad_rearrange_slide16") {
            // Slide 16 Ex 1-2: a x(x - p) op c - b x -> move to LHS -> (a x - q1)(x - r2) op 0
            const a = pick([2, 3]), q1 = randNZ(-5, 5), r2 = randNZ(-4, 4);
            if (new Frac(q1, a).eq(r2)) return generateQuestion("c3_sign_ineq", diff);
            const p = randNZ(-3, 3);
            const P = polyMul([a, -q1], [1, -r2]);
            // a x(x - p) = a x^2 - a p x. So a x^2 - a p x op -(P[1] + a*p)x - P[2]
            const rhsB = -(Number(P[1].n) + a * p), rhsC = -Number(P[2].n);
            const numStr = P.map((f) => f.str()).join(", ");
            const res = analyzeRational(numStr, "1", op);
            const solStr = res.intervals.filter((iv) => iv.ok).map((iv) => iv.labelStr).join(" U ") || "no solution";
            const exprT = `${a}x(${formatLinFactorTex(p)}) ${opTex} ${formatPolyTex([rhsB, rhsC])}`;
            return base({
              variant,
              prompt: `Rearrange to compare with $0$ and solve in interval notation: $$${exprT}$$`,
              promptClean: `Solve $${exprT}$ in interval notation.`,
              inputType: "interval",
              fields: [{ key: "ans", label: "Solution interval(s)", placeholder: "Interval notation, e.g. (-inf, a) U (b, inf)", fmt: "interval", expected: solStr }],
              answerTex: res.ineqSolTex,
              hint: `Move all terms to the left side to get $${formatPolyTex(P)} ${opTex} 0$, factor, and run a sign chart.`,
              solution: `Collecting terms gives $${formatPolyTex(P)} = (${formatPolyTex([a, -q1])})(${formatLinFactorTex(r2)}) ${opTex} 0 \\implies ${res.ineqSolTex}$.`,
              docKey: "rat-inequalities",
              workspaceLink: { mode: "rationals", state: { num: numStr, den: "1", ineqOp: op, tab: "signchart" } }
            });
          }
          if (variant === "cubic_ineq_slide17") {
            const r1 = randInt(-4, -2), r2 = pick([-1, 0, 1]), r3 = randInt(2, 4);
            const P = polyMul(polyMul([1, -r1], [1, -r2]), [1, -r3]);
            const numStr = P.map((f) => f.str()).join(", ");
            const res = analyzeRational(numStr, "1", op);
            const solStr = res.intervals.filter((iv) => iv.ok).map((iv) => iv.labelStr).join(" U ") || "no solution";
            const exprT = `${formatPolyTex(P)} ${opTex} 0`;
            return base({
              variant,
              prompt: `Factor and solve the cubic inequality in interval notation: $$${exprT}$$`,
              promptClean: `Solve $${exprT}$ in interval notation.`,
              inputType: "interval",
              fields: [{ key: "ans", label: "Solution interval(s)", placeholder: "Interval notation, e.g. (-inf, a] U [b, c]", fmt: "interval", expected: solStr }],
              answerTex: res.ineqSolTex,
              hint: `Factor into $(${formatLinFactorTex(r1)})(${formatLinFactorTex(r2)})(${formatLinFactorTex(r3)}) ${opTex} 0$ and test all 4 intervals.`,
              solution: `Zeros are $${r1}, ${r2}, ${r3}$; sign chart yields $${res.ineqSolTex}$.`,
              docKey: "rat-inequalities",
              workspaceLink: { mode: "rationals", state: { num: numStr, den: "1", ineqOp: op, tab: "signchart" } }
            });
          }
          // Slide 19 Ex 7a: (a x + b)/(x - p) op c (NEVER cross-multiply!)
          const p = randNZ(-4, 4), c = pick([2, 3, -2]), r0 = randNZ(-5, 5);
          if (r0 === p) return generateQuestion("c3_sign_ineq", diff);
          const leadDiff = pick([1, 2, -1]);
          // (leadDiff*(x - r0))/(x - p) op 0  <=>  ((leadDiff + c)x - (leadDiff*r0 + c*p))/(x - p) op c
          const a = leadDiff + c, b = -(leadDiff * r0 + c * p);
          if (a === 0) return generateQuestion("c3_sign_ineq", diff);
          const numStr = `${leadDiff}, ${-leadDiff * r0}`, denStr = `1, ${-p}`;
          const res = analyzeRational(numStr, denStr, op);
          const solStr = res.intervals.filter((iv) => iv.ok).map((iv) => iv.labelStr).join(" U ") || "no solution";
          const exprT = `\\frac{${formatPolyTex([a, b])}}{${formatLinFactorTex(p)}} ${opTex} ${c}`;
          return base({
            variant,
            prompt: `Solve the rational inequality (move $${c}$ to the left — never cross-multiply!): $$${exprT}$$`,
            promptClean: `Solve $${exprT}$ in interval notation.`,
            inputType: "interval",
            fields: [{ key: "ans", label: "Solution interval(s)", placeholder: "Interval notation, e.g. (-inf, a) U [b, inf)", fmt: "interval", expected: solStr }],
            answerTex: res.ineqSolTex,
            hint: `Subtract $${c}$ and combine over $(${formatLinFactorTex(p)})$ to get $\\frac{${formatPolyTex([leadDiff, -leadDiff * r0])}}{${formatLinFactorTex(p)}} ${opTex} 0$.`,
            solution: `Combining gives $\\frac{${formatPolyTex([leadDiff, -leadDiff * r0])}}{${formatLinFactorTex(p)}} ${opTex} 0 \\implies ${res.ineqSolTex}$.`,
            docKey: "rat-inequalities",
            workspaceLink: { mode: "rationals", state: { num: numStr, den: denStr, ineqOp: op, tab: "signchart" } }
          });
        }

        if (diff === "hard") {
          const variant = pick(["rat_two_frac_slide19", "rat_quad_lin_rhs", "poly_even_mult_strict"]);
          if (variant === "rat_two_frac_slide19") {
            // Slide 19 Ex 7b: A/(x - p) op B/(x - q)
            const p = randInt(-4, 0), q = p + randInt(2, 6);
            const A = pick([1, 2, 3]), B = pick([1, 2, 3]);
            // (A(x-q) - B(x-p))/((x-p)(x-q)) = ((A-B)x + (Bp - Aq))/((x-p)(x-q))
            const n1 = A - B, n0 = B * p - A * q;
            const numStr = n1 === 0 ? String(n0) : `${n1}, ${n0}`;
            const Q = polyMul([1, -p], [1, -q]);
            const denStr = Q.map((f) => f.str()).join(", ");
            const res = analyzeRational(numStr, denStr, op);
            const solStr = res.intervals.filter((iv) => iv.ok).map((iv) => iv.labelStr).join(" U ") || "no solution";
            const exprT = `\\frac{${A}}{${formatLinFactorTex(p)}} ${opTex} \\frac{${B}}{${formatLinFactorTex(q)}}`;
            return base({
              variant,
              prompt: `Combine over a common denominator and solve in interval notation: $$${exprT}$$`,
              promptClean: `Solve $${exprT}$ in interval notation.`,
              inputType: "interval",
              fields: [{ key: "ans", label: "Solution interval(s)", placeholder: "Interval notation, e.g. (a, b) U (c, inf)", fmt: "interval", expected: solStr }],
              answerTex: res.ineqSolTex,
              hint: `Move the right fraction to the left and combine over $(${formatLinFactorTex(p)})(${formatLinFactorTex(q)})$ — never cross-multiply!`,
              solution: `Combining gives $\\frac{${n1 === 0 ? n0 : formatPolyTex([n1, n0])}}{(${formatLinFactorTex(p)})(${formatLinFactorTex(q)})} ${opTex} 0 \\implies ${res.ineqSolTex}$.`,
              docKey: "rat-inequalities",
              workspaceLink: { mode: "rationals", state: { num: numStr, den: denStr, ineqOp: op, tab: "signchart" } }
            });
          }
          if (variant === "rat_quad_lin_rhs") {
            // Slide 19 Ex 7c: (x^2 + k)/(x - p) op c -> (x^2 - c x + (k + c p))/(x - p) op 0
            const r1 = randInt(-4, -1), r2 = randInt(1, 5);
            let p = randInt(-2, 3);
            while (p === r1 || p === r2) p++;
            const c = r1 + r2;
            if (c === 0) return generateQuestion("c3_sign_ineq", diff);
            const k = r1 * r2 - c * p;
            const P = polyMul([1, -r1], [1, -r2]);
            const numStr = P.map((f) => f.str()).join(", "), denStr = `1, ${-p}`;
            const res = analyzeRational(numStr, denStr, op);
            const solStr = res.intervals.filter((iv) => iv.ok).map((iv) => iv.labelStr).join(" U ") || "no solution";
            const exprT = `\\frac{${formatPolyTex([1, 0, k])}}{${formatLinFactorTex(p)}} ${opTex} ${c}`;
            return base({
              variant,
              prompt: `Solve the rational inequality in interval notation: $$${exprT}$$`,
              promptClean: `Solve $${exprT}$ in interval notation.`,
              inputType: "interval",
              fields: [{ key: "ans", label: "Solution interval(s)", placeholder: "Interval notation, e.g. (-inf, a) U [b, c]", fmt: "interval", expected: solStr }],
              answerTex: res.ineqSolTex,
              hint: `Subtract $${c}$ and combine over $(${formatLinFactorTex(p)})$ to get $\\frac{${formatPolyTex(P)}}{${formatLinFactorTex(p)}} ${opTex} 0$.`,
              solution: `Factoring the numerator gives $\\frac{(${formatLinFactorTex(r1)})(${formatLinFactorTex(r2)})}{${formatLinFactorTex(p)}} ${opTex} 0 \\implies ${res.ineqSolTex}$.`,
              docKey: "rat-inequalities",
              workspaceLink: { mode: "rationals", state: { num: numStr, den: denStr, ineqOp: op, tab: "signchart" } }
            });
          }
          // Even-multiplicity touch-point trap (strict < or > so no isolated single-point brackets!)
          const opStrict = pick(["<", ">"]);
          const r1 = randInt(-4, 0), r2 = r1 + randInt(2, 6);
          const firstSq = Math.random() < 0.5;
          const P = firstSq ? polyMul(polyMul([1, -r1], [1, -r1]), [1, -r2]) : polyMul([1, -r1], polyMul([1, -r2], [1, -r2]));
          const numStr = P.map((f) => f.str()).join(", ");
          const res = analyzeRational(numStr, "1", opStrict);
          const solStr = res.intervals.filter((iv) => iv.ok).map((iv) => iv.labelStr).join(" U ") || "no solution";
          const exprT = firstSq
            ? `(${formatLinFactorTex(r1)})^2(${formatLinFactorTex(r2)}) ${opStrict} 0`
            : `(${formatLinFactorTex(r1)})(${formatLinFactorTex(r2)})^2 ${opStrict} 0`;
          return base({
            variant,
            prompt: `Solve the polynomial inequality (watch the even-multiplicity root — sign does NOT flip there!): $$${exprT}$$`,
            promptClean: `Solve $${exprT}$ in interval notation.`,
            inputType: "interval",
            fields: [{ key: "ans", label: "Solution interval(s)", placeholder: "Interval notation, e.g. (-inf, a) U (a, b)", fmt: "interval", expected: solStr }],
            answerTex: res.ineqSolTex,
            hint: `A squared factor $(x - r)^2$ is always $\\ge 0$ and vanishes at $x = r$ (excluded by strict $${opStrict}$!).`,
            solution: `Sign chart respecting the squared touch point gives $${res.ineqSolTex}$.`,
            docKey: "rat-inequalities",
            workspaceLink: { mode: "rationals", state: { num: numStr, den: "1", ineqOp: opStrict, tab: "signchart" } }
          });
        }

        // EXTREME: Quartic inequality (Slide 18 Ex 6), quadratic/quadratic rational (4 critical pts!), or repeated-pole rational!
        const variant = pick(["quartic_4root", "rat_quad_over_quad", "rat_repeated_pole"]);
        if (variant === "quartic_4root") {
          const s1 = pick([1, 2]), s2 = s1 + pick([1, 2]);
          const P = [1, 0, -(s1 * s1 + s2 * s2), 0, s1 * s1 * s2 * s2];
          const numStr = P.join(", ");
          const res = analyzeRational(numStr, "1", op);
          const solStr = res.intervals.filter((iv) => iv.ok).map((iv) => iv.labelStr).join(" U ") || "no solution";
          const exprT = `${formatPolyTex(P)} ${opTex} 0`;
          return base({
            variant,
            prompt: `Factor completely and solve the quartic inequality in interval notation: $$${exprT}$$`,
            promptClean: `Solve $${exprT}$ in interval notation.`,
            inputType: "interval",
            fields: [{ key: "ans", label: "Solution interval(s)", placeholder: "Interval notation, e.g. [a, b] U [c, d]", fmt: "interval", expected: solStr }],
            answerTex: res.ineqSolTex,
            hint: `Factor as $(x^2 - ${s1 * s1})(x^2 - ${s2 * s2}) = (x+${s2})(x+${s1})(x-${s1})(x-${s2})$ and test all 5 regions.`,
            solution: `Sign chart across $-${s2}, -${s1}, ${s1}, ${s2}$ yields $${res.ineqSolTex}$.`,
            docKey: "rat-inequalities",
            workspaceLink: { mode: "rationals", state: { num: numStr, den: "1", ineqOp: op, tab: "signchart" } }
          });
        }
        if (variant === "rat_repeated_pole") {
          const r1 = randInt(-4, -1), r2 = randInt(2, 5), p = pick([0, 1]);
          const P = polyMul([1, -r1], [1, -r2]), Q = polyMul([1, -p], [1, -p]);
          const numStr = P.map((f) => f.str()).join(", "), denStr = Q.map((f) => f.str()).join(", ");
          const res = analyzeRational(numStr, denStr, op);
          const solStr = res.intervals.filter((iv) => iv.ok).map((iv) => iv.labelStr).join(" U ") || "no solution";
          const exprT = `\\frac{${formatPolyTex(P)}}{(${formatLinFactorTex(p)})^2} ${opTex} 0`;
          return base({
            variant,
            prompt: `Solve the rational inequality (watch the squared denominator pole at $x = ${p}$!): $$${exprT}$$`,
            promptClean: `Solve $${exprT}$ in interval notation.`,
            inputType: "interval",
            fields: [{ key: "ans", label: "Solution interval(s)", placeholder: "Interval notation, e.g. [a, b) U (b, c]", fmt: "interval", expected: solStr }],
            answerTex: res.ineqSolTex,
            hint: `$(${formatLinFactorTex(p)})^2 > 0$ everywhere except $x = ${p}$, where the fraction is undefined (always split open at $x = ${p}$!).`,
            solution: `Sign depends on $(${formatLinFactorTex(r1)})(${formatLinFactorTex(r2)})$ while excluding $x = ${p}$, giving $${res.ineqSolTex}$.`,
            docKey: "rat-inequalities",
            workspaceLink: { mode: "rationals", state: { num: numStr, den: denStr, ineqOp: op, tab: "signchart" } }
          });
        }
        // rat_quad_over_quad: (x - r1)(x - r2) / (x^2 - p^2) op 0
        const p = pick([2, 3]);
        const r1 = pick([-5, -4, -1]), r2 = pick([1, 4, 5]);
        if (Math.abs(r1) === p || Math.abs(r2) === p) return generateQuestion("c3_sign_ineq", diff);
        const P = polyMul([1, -r1], [1, -r2]), Q = [1, 0, -p * p];
        const numStr = P.map((f) => f.str()).join(", "), denStr = Q.join(", ");
        const res = analyzeRational(numStr, denStr, op);
        const solStr = res.intervals.filter((iv) => iv.ok).map((iv) => iv.labelStr).join(" U ") || "no solution";
        const exprT = `\\frac{${formatPolyTex(P)}}{x^2 - ${p * p}} ${opTex} 0`;
        return base({
          variant,
          prompt: `Solve the rational inequality with $4$ critical points in interval notation: $$${exprT}$$`,
          promptClean: `Solve $${exprT}$ in interval notation.`,
          inputType: "interval",
          fields: [{ key: "ans", label: "Solution interval(s)", placeholder: "Interval notation, e.g. (-inf, a] U (b, c] U (d, inf)", fmt: "interval", expected: solStr }],
          answerTex: res.ineqSolTex,
          hint: `Factor numerator $(${formatLinFactorTex(r1)})(${formatLinFactorTex(r2)})$ and denominator $(x+${p})(x-${p})$. Keep poles $\\pm ${p}$ strictly open.`,
          solution: `Sign chart across all 4 critical points yields $${res.ineqSolTex}$.`,
          docKey: "rat-inequalities",
          workspaceLink: { mode: "rationals", state: { num: numStr, den: denStr, ineqOp: op, tab: "signchart" } }
        });
      }

      // ---------------------------------------------------------------------
      // MODULE 4 (§4.1–4.5): EXP & LOGARITHMS — OVERHAULED
      // ---------------------------------------------------------------------
      case "c4_inverse": {
        if (diff === "easy") {
          const variant = pick(["inv_linear", "one_to_one_choice", "exp_asym_range"]);
          if (variant === "one_to_one_choice") {
            const bank = [
              { f: "f(x) = 3x - 7", ans: "One-to-one", why: "Non-horizontal linear functions pass the Horizontal Line Test." },
              { f: "g(x) = x^2 + 4", ans: "Not one-to-one", why: "$g(2) = g(-2) = 8$, failing the Horizontal Line Test." },
              { f: "h(x) = x^3 - 2", ans: "One-to-one", why: "$h(x)$ is strictly increasing everywhere." },
              { f: "p(x) = |x - 3|", ans: "Not one-to-one", why: "$p(4) = p(2) = 1$, failing the Horizontal Line Test." },
              { f: "q(x) = 2^x + 1", ans: "One-to-one", why: "Exponential functions are strictly monotonic." },
              { f: "r(x) = \\{(1,4),\\; (2,3),\\; (-2,4)\\}", ans: "Not one-to-one", why: "Two different inputs $1$ and $-2$ share output $4$." },
              { f: "s(x) = \\sqrt{x - 5}", ans: "One-to-one", why: "Square-root functions are strictly increasing on $[5, \\infty)$." }
            ];
            const item = pick(bank);
            return base({
              variant,
              prompt: `Determine whether $${item.f}$ is **One-to-one** or **Not one-to-one**.`,
              promptClean: `Is $${item.f}$ One-to-one or Not one-to-one?`,
              inputType: "choice",
              choices: ["One-to-one", "Not one-to-one"],
              answer: item.ans,
              answerTex: item.ans,
              hint: `Apply the Horizontal Line Test: can two distinct inputs produce the same output?`,
              solution: `${item.why} Hence **${item.ans}**.`,
              docKey: "exp-inverse",
              workspaceLink: { mode: "explog" }
            });
          }
          if (variant === "exp_asym_range") {
            // Slide 18 Skill Practice 2: f(x) = a * b^(x + h) + k -> range in interval notation
            const a = pick([2, 3, -1, -2, -3]), b = pick(["2", "3", "\\frac{1}{2}", "\\frac{1}{3}"]);
            const h = randNZ(-4, 4), k = randNZ(-6, 6);
            const rngStr = a > 0 ? `(${k}, inf)` : `(-inf, ${k})`;
            const rngTex = a > 0 ? `(${k}, \\infty)` : `(-\\infty, ${k})`;
            const aPart = a === -1 ? "-" : `${a}\\cdot `;
            const kPart = k < 0 ? `- ${Math.abs(k)}` : `+ ${k}`;
            const fTex = `f(x) = ${aPart}\\left(${b}\\right)^{${formatPolyTex([1, h])}} ${kPart}`;
            return base({
              variant,
              prompt: `Find the **range** of the transformed exponential function $${fTex}$ in interval notation.`,
              promptClean: `Write the range of $${fTex}$ in interval notation.`,
              inputType: "interval",
              fields: [{ key: "ans", label: "Range (interval notation)", placeholder: "Interval notation, e.g. (a, inf) or (-inf, a)", fmt: "interval", expected: rngStr }],
              answerTex: rngTex,
              hint: `Since $\\left(${b}\\right)^{u} > 0$ strictly, multiplying by $${a}$ makes it ${a > 0 ? "$> 0$" : "$< 0$"}, then shift by $${k}$ (open at the horizontal asymptote $y = ${k}$!).`,
              solution: `Horizontal asymptote is $y = ${k}$ and $a = ${a} ${a > 0 ? "> 0" : "< 0"}$, so range is $${rngTex}$.`,
              docKey: "exp-logs",
              workspaceLink: { mode: "explog" }
            });
          }
          const a = randNZ(-5, 5), b = randNZ(-7, 7), xTest = randInt(-4, 5);
          const ansF = new Frac(xTest - b, a);
          return base({
            variant,
            prompt: `For the one-to-one function $f(x) = ${formatPolyTex([a, b])}$, find $f^{-1}(${xTest})$.`,
            promptClean: `Given $f(x) = ${formatPolyTex([a, b])}$, compute $f^{-1}(${xTest})$.`,
            inputType: "number",
            fields: [{ key: "ans", label: `Exact value of f⁻¹(${xTest})`, placeholder: "Exact integer or fraction", fmt: "number", expected: ansF.val() }],
            answerTex: ansF.tex(),
            hint: `Solve $f(y) = ${xTest}$, i.e., $${formatPolyTex([a, b], "y")} = ${xTest}$.`,
            solution: `$${formatPolyTex([a, b], "y")} = ${xTest} \\implies y = ${ansF.tex()}$.`,
            docKey: "exp-inverse",
            workspaceLink: { mode: "explog", state: { kind: "inverse", a, b, c: 0, d: 1 } }
          });
        }

        if (diff === "normal") {
          const variant = pick(["inv_rational", "inv_restricted_quad", "log_domain_lin"]);
          if (variant === "inv_restricted_quad") {
            // Slide 8 Ex 5a: f(x) = a(x - h)^2 + k for x >= h or x <= h -> find f^{-1}(y0)
            const h = randNZ(-4, 4), k = randNZ(-5, 5), a = pick([1, 2]), rightSide = Math.random() < 0.5;
            const d = pick([1, 2, 3, 4]);
            const y0 = a * d * d + k;
            const ans = rightSide ? h + d : h - d;
            const fTex = `f(x) = ${a === 1 ? "" : a}(${formatLinFactorTex(h)})^2 ${k < 0 ? `- ${Math.abs(k)}` : `+ ${k}`}`;
            const domNote = rightSide ? `x \\ge ${h}` : `x \\le ${h}`;
            return base({
              variant,
              prompt: `For the restricted one-to-one function $${fTex}$ with domain $${domNote}$, find $f^{-1}(${y0})$.`,
              promptClean: `Given $${fTex}$ ($${domNote}$), compute $f^{-1}(${y0})$.`,
              inputType: "number",
              fields: [{ key: "ans", label: `Exact value of f⁻¹(${y0})`, placeholder: "Exact integer or fraction", fmt: "number", expected: ans }],
              answerTex: String(ans),
              hint: `Solve $f(y) = ${y0}$ and select the branch matching $${rightSide ? `y \\ge ${h}` : `y \\le ${h}`}$!`,
              solution: `$(${formatLinFactorTex(h, "y")})^2 = ${d * d} \\implies y = ${h} \\pm ${d}$. Choosing $${rightSide ? `y \\ge ${h}` : `y \\le ${h}`}$ gives $f^{-1}(${y0}) = ${ans}$.`,
              docKey: "exp-inverse",
              workspaceLink: { mode: "explog" }
            });
          }
          if (variant === "log_domain_lin") {
            // Slide 17 Ex 9a: domain of log_b(a x + c) (strictly open!)
            const a = pick([-3, -2, -1, 2, 3]), c = randNZ(-7, 7), b = pick([2, 3, 5, 10]);
            const iv = solveLinIneqExact(a, c, ">", 0);
            const res = formatIntvResult(iv);
            const logFn = b === 10 ? "\\log" : `\\log_{${b}}`;
            return base({
              variant,
              prompt: `Find the domain of $f(x) = ${logFn}(${formatPolyTex([a, c])})$ in interval notation.`,
              promptClean: `Write the domain of $f(x) = ${logFn}(${formatPolyTex([a, c])})$ in interval notation.`,
              inputType: "interval",
              fields: [{ key: "ans", label: "Domain (interval notation)", placeholder: "Interval notation, e.g. (-inf, a) or (a, inf)", fmt: "interval", expected: res.str }],
              answerTex: res.tex,
              hint: `Logarithm arguments must be **strictly positive** ($${formatPolyTex([a, c])} > 0$, open parenthesis!).`,
              solution: `Solving $${formatPolyTex([a, c])} > 0$ gives $${res.tex}$.`,
              docKey: "exp-logs",
              workspaceLink: { mode: "explog" }
            });
          }
          const a = randNZ(1, 4), b = randNZ(-5, 5), c = randNZ(1, 3), d = randNZ(-5, 5);
          if (a * d - b * c === 0) return generateQuestion("c4_inverse", diff);
          const xTest = randInt(-2, 4);
          const invDen = c * xTest - a;
          if (invDen === 0) return generateQuestion("c4_inverse", diff);
          const ansF = new Frac(-d * xTest + b, invDen);
          const res = analyzeExpLog("inverse", { a, b, c, d });
          return base({
            variant,
            prompt: `For the one-to-one rational function $${res.fTex}$, find $f^{-1}(${xTest})$.`,
            promptClean: `Given $${res.fTex}$, compute $f^{-1}(${xTest})$.`,
            inputType: "number",
            fields: [{ key: "ans", label: `Exact value of f⁻¹(${xTest})`, placeholder: "Exact integer or fraction", fmt: "number", expected: ansF.val() }],
            answerTex: ansF.tex(),
            hint: `Solve $f(y) = ${xTest}$ directly for $y$ (or find $${res.invTex}$ first).`,
            solution: `Solving $f(y) = ${xTest}$ yields $f^{-1}(${xTest}) = ${ansF.tex()}$.`,
            docKey: "exp-inverse",
            workspaceLink: { mode: "explog", state: { kind: "inverse", a, b, c, d } }
          });
        }

        if (diff === "hard") {
          const variant = pick(["log_domain_quad", "inv_domain_swap", "inv_cubic_exp"]);
          if (variant === "log_domain_quad") {
            // Slide 17 Ex 9b-c: domain of log_b(-x^2 + bx + c) -> open bounded interval (r1, r2)!
            const r1 = randInt(-6, -1), r2 = randInt(1, 6);
            const P = [-1, r1 + r2, -r1 * r2];
            const solStr = `(${r1}, ${r2})`, solTex = `(${r1},\\; ${r2})`;
            const logFn = pick(["\\ln", "\\log", "\\log_2"]);
            return base({
              variant,
              prompt: `Find the domain of $h(x) = ${logFn}(${formatPolyTex(P)})$ in interval notation.`,
              promptClean: `Write the domain of $h(x) = ${logFn}(${formatPolyTex(P)})$ in interval notation.`,
              inputType: "interval",
              fields: [{ key: "ans", label: "Domain (interval notation)", placeholder: "Interval notation, e.g. (a, b)", fmt: "interval", expected: solStr }],
              answerTex: solTex,
              hint: `Require $${formatPolyTex(P)} > 0$, factor as $-(${formatLinFactorTex(r1)})(${formatLinFactorTex(r2)}) > 0$, and keep endpoints open.`,
              solution: `$-(${formatLinFactorTex(r1)})(${formatLinFactorTex(r2)}) > 0$ holds strictly on $${solTex}$.`,
              docKey: "exp-logs",
              workspaceLink: { mode: "explog" }
            });
          }
          if (variant === "inv_domain_swap") {
            // Domain of f^{-1} = Range of f!
            const a = pick([2, 3, -2, -3]), h = randNZ(-5, 5), k = randNZ(-6, 6);
            const domInvStr = a > 0 ? `[${k}, inf)` : `(-inf, ${k}]`;
            const domInvTex = a > 0 ? `[${k}, \\infty)` : `(-\\infty, ${k}]`;
            const kPart = k < 0 ? `- ${Math.abs(k)}` : `+ ${k}`;
            const fTex = `f(x) = ${a}\\sqrt{${formatLinFactorTex(h)}} ${kPart}`;
            return base({
              variant,
              prompt: `Without computing the formula for $f^{-1}$, find the **domain of $f^{-1}$** for $${fTex}$ in interval notation.`,
              promptClean: `Write the domain of $f^{-1}$ for $${fTex}$ in interval notation.`,
              inputType: "interval",
              fields: [{ key: "ans", label: "Domain of f⁻¹", placeholder: "Interval notation, e.g. [a, inf) or (-inf, a]", fmt: "interval", expected: domInvStr }],
              answerTex: domInvTex,
              hint: `Remember: $\\text{Dom}(f^{-1}) = \\text{Range}(f)$!`,
              solution: `Since $\\sqrt{${formatLinFactorTex(h)}} \\ge 0$ and $a = ${a}$, $\\text{Range}(f) = ${domInvTex} = \\text{Dom}(f^{-1})$.`,
              docKey: "exp-inverse",
              workspaceLink: { mode: "explog" }
            });
          }
          // Slide 18 Skill Practice 1c: cubic inverse a(x - b)^3 + c -> f^{-1}(y0)
          const a = pick([2, 3, -2]), b = randNZ(-4, 4), c = randNZ(-5, 5), d = randNZ(-3, 3);
          const y0 = a * d * d * d + c, xAns = b + d;
          const cPart = c < 0 ? `- ${Math.abs(c)}` : `+ ${c}`;
          const fTex = `h(x) = ${a}(${formatLinFactorTex(b)})^3 ${cPart}`;
          return base({
            variant,
            prompt: `For the one-to-one cubic $${fTex}$, find the exact value of $h^{-1}(${y0})$.`,
            promptClean: `Given $${fTex}$, compute $h^{-1}(${y0})$.`,
            inputType: "number",
            fields: [{ key: "ans", label: `Exact value of h⁻¹(${y0})`, placeholder: "Exact integer or fraction", fmt: "number", expected: xAns }],
            answerTex: String(xAns),
            hint: `Solve $${a}(${formatLinFactorTex(b, "y")})^3 ${cPart} = ${y0}$ for $y$ using the cube root.`,
            solution: `$(${formatLinFactorTex(b, "y")})^3 = ${d * d * d} \\implies y - (${b}) = ${d} \\implies y = ${xAns}$.`,
            docKey: "exp-inverse",
            workspaceLink: { mode: "explog" }
          });
        }

        // EXTREME: rational log domain ln((x-a)/(x-b)), nested f^{-1}(f^{-1}(y0)), or Slide 17 Ex 5c (a x^2 e^x + b x e^x + c e^x = 0)
        const variant = pick(["log_domain_rat", "inv_nested", "exp_factor_zero"]);
        if (variant === "log_domain_rat") {
          const a = randInt(-5, 0), b = a + randInt(2, 6);
          const flipSign = Math.random() < 0.45;
          const solStr = flipSign ? `(${a}, ${b})` : `(-inf, ${a}) U (${b}, inf)`;
          const solTex = flipSign ? `(${a},\\; ${b})` : `(-\\infty, ${a}) \\cup (${b}, \\infty)`;
          const argTex = flipSign
            ? `\\frac{${b} - x}{${formatLinFactorTex(a)}}`
            : `\\frac{${formatLinFactorTex(a)}}{${formatLinFactorTex(b)}}`;
          return base({
            variant,
            prompt: `Find the exact domain of $f(x) = \\ln\\!\\left(${argTex}\\right)$ in interval notation.`,
            promptClean: `Write the domain of $f(x) = \\ln\\!\\left(${argTex}\\right)$ in interval notation.`,
            inputType: "interval",
            fields: [{ key: "ans", label: "Domain (interval notation)", placeholder: "Interval notation, e.g. (-inf, a) U (b, inf)", fmt: "interval", expected: solStr }],
            answerTex: solTex,
            hint: `Require $${argTex} > 0$ using a sign chart — both numerator zero and denominator pole stay strictly open!`,
            solution: `Sign chart for $${argTex} > 0$ across $${a}$ and $${b}$ yields $${solTex}$.`,
            docKey: "exp-logs",
            workspaceLink: { mode: "explog" }
          });
        }
        if (variant === "exp_factor_zero") {
          // Slide 17 Ex 5c: (a x^2 + b x + c) e^x = 0 -> e^x > 0 always, factor quadratic!
          const a = pick([2, 3]), q1 = randNZ(-5, 5), r2 = randNZ(-4, 4);
          const P = polyMul([a, -q1], [1, -r2]);
          const sol = formatFracSetTex([new Frac(q1, a), r2]);
          const b = Number(P[1].n), c = Number(P[2].n);
          const bPart = b === 0 ? "" : (b < 0 ? `- ${Math.abs(b)}xe^x` : `+ ${b}xe^x`);
          const cPart = c < 0 ? `- ${Math.abs(c)}e^x` : `+ ${c}e^x`;
          const eqTex = `${a}x^2 e^x ${bPart} ${cPart} = 0`;
          return base({
            variant,
            prompt: `Factor and find all real solutions: $$${eqTex}$$`,
            promptClean: `Solve $${eqTex}$.`,
            inputType: "set",
            fields: [{ key: "ans", label: "Solution set", placeholder: "Comma-separated values", fmt: "set", expected: sol.expected }],
            answerTex: sol.tex,
            hint: `Factor out $e^x$! Since $e^x > 0$ for all real $x$, only the polynomial factor can equal $0$.`,
            solution: `$e^x(${formatPolyTex(P)}) = e^x(${formatPolyTex([a, -q1])})(${formatLinFactorTex(r2)}) = 0 \\implies x \\in ${sol.tex}$.`,
            docKey: "exp-equations",
            workspaceLink: { mode: "algebra", state: { kind: "quad", a, b, c } }
          });
        }
        // inv_nested: given f(x) = (ax + b)/(x + d), compute f^{-1}(f^{-1}(y0))
        const a = pick([2, 3, -2]), b = randNZ(-4, 4), d = randNZ(-4, 4);
        if (a * d - b === 0) return generateQuestion("c4_inverse", diff);
        const x0 = randInt(-3, 4);
        if (x0 + d === 0) return generateQuestion("c4_inverse", diff);
        const y1 = new Frac(a * x0 + b, x0 + d);
        if (y1.add(d).isZero()) return generateQuestion("c4_inverse", diff);
        const y0 = y1.mul(a).add(b).div(y1.add(d)); // So f(f(x0)) = y0 => f^{-1}(f^{-1}(y0)) = x0!
        if (y0.d > 6n) return generateQuestion("c4_inverse", diff);
        const fTex = `f(x) = \\frac{${formatPolyTex([a, b])}}{${formatPolyTex([1, d])}}`;
        return base({
          variant,
          prompt: `For the one-to-one function $${fTex}$, find the exact value of $f^{-1}\\!\\left(f^{-1}\\!\\left(${y0.tex()}\\right)\\right)$.`,
          promptClean: `Given $${fTex}$, compute $f^{-1}\\!\\left(f^{-1}\\!\\left(${y0.tex()}\\right)\\right)$.`,
          inputType: "number",
          fields: [{ key: "ans", label: "Exact value", placeholder: "Exact integer or fraction", fmt: "number", expected: x0 }],
          answerTex: String(x0),
          hint: `Apply $f^{-1}$ twice: first solve $f(u) = ${y0.tex()}$ to get $u = ${y1.tex()}$, then solve $f(x) = u$.`,
          solution: `$f^{-1}\\!\\left(${y0.tex()}\\right) = ${y1.tex()}$, and $f^{-1}\\!\\left(${y1.tex()}\\right) = ${x0}$.`,
          docKey: "exp-inverse",
          workspaceLink: { mode: "explog", state: { kind: "inverse", a, b, c: 1, d } }
        });
      }

      case "c4_log_eval": {
        if (diff === "easy") {
          const variant = pick(["log_basic_pow", "log_frac_base", "log_inv_id"]);
          if (variant === "log_frac_base") {
            // Slide 6 Ex 3: log_9(3) = 1/2, log_{1/2}(8) = -3, log_{1/3}(9) = -2
            const bank = [
              { expr: "\\log_9(3)", val: 0.5, tex: "\\frac{1}{2}", why: "$9^{1/2} = 3$" },
              { expr: "\\log_{16}(2)", val: 0.25, tex: "\\frac{1}{4}", why: "$16^{1/4} = 2$" },
              { expr: "\\log_{1/2}(8)", val: -3, tex: "-3", why: "$(1/2)^{-3} = 8$" },
              { expr: "\\log_{1/3}(9)", val: -2, tex: "-2", why: "$(1/3)^{-2} = 9$" },
              { expr: "\\log_{25}(5)", val: 0.5, tex: "\\frac{1}{2}", why: "$25^{1/2} = 5$" },
              { expr: "\\log_{1/4}(64)", val: -3, tex: "-3", why: "$(1/4)^{-3} = 64$" }
            ];
            const item = pick(bank);
            return base({
              variant,
              prompt: `Evaluate the exact logarithm without a calculator: $$${item.expr}$$`,
              promptClean: `Evaluate $${item.expr}$.`,
              inputType: "number",
              fields: [{ key: "ans", label: "Exact value", placeholder: "Exact integer or fraction", fmt: "number", expected: item.val }],
              answerTex: item.tex,
              hint: `Set the logarithm equal to $y$, rewrite in exponential form, and match common bases.`,
              solution: `Since ${item.why}, $${item.expr} = ${item.tex}$.`,
              docKey: "exp-logs",
              workspaceLink: { mode: "explog" }
            });
          }
          if (variant === "log_inv_id") {
            // Slide 11 Ex 6: b^(log_b(N)) or ln(e^k) + log(10^m)
            const b = pick([2, 3, 5, 7]), N = randInt(3, 19), k = randNZ(-5, 6);
            const ans = N + k;
            const expr = `${b}^{\\log_{${b}}(${N})} + \\ln(e^{${k}})`;
            return base({
              variant,
              prompt: `Simplify using inverse logarithm properties: $$${expr}$$`,
              promptClean: `Evaluate $${expr}$.`,
              inputType: "number",
              fields: [{ key: "ans", label: "Exact value", placeholder: "Exact integer or fraction", fmt: "number", expected: ans }],
              answerTex: String(ans),
              hint: `Use $b^{\\log_b u} = u$ and $\\ln(e^k) = k$.`,
              solution: `$${b}^{\\log_{${b}}(${N})} = ${N}$ and $\\ln(e^{${k}}) = ${k}$, so sum $= ${ans}$.`,
              docKey: "exp-logs",
              workspaceLink: { mode: "explog" }
            });
          }
          const b = pick([2, 3, 4, 5]), k = pick([-3, -2, -1, 0, 1, 2, 3]);
          const arg = Frac.of(b).pow(k);
          return base({
            variant,
            prompt: `Evaluate the exact logarithm without a calculator: $$\\log_{${b}}\\left(${arg.tex()}\\right)$$`,
            promptClean: `Evaluate $\\log_{${b}}\\left(${arg.tex()}\\right)$.`,
            inputType: "number",
            fields: [{ key: "ans", label: "Exact value", placeholder: "Exact integer or fraction", fmt: "number", expected: k }],
            answerTex: String(k),
            hint: `Ask: what power of $${b}$ equals $${arg.tex()}$?`,
            solution: `Since $${b}^{${k}} = ${arg.tex()}$, the value is $${k}$.`,
            docKey: "exp-logs",
            workspaceLink: { mode: "explog", state: { kind: "log_eval", base: b, arg: arg.str() } }
          });
        }

        if (diff === "normal") {
          const variant = pick(["log_condense_quot", "log_rad_e10", "log_power_sum"]);
          if (variant === "log_rad_e10") {
            // Slide 9 Ex 5: ln(e^a / root_n(e^b)) or log(10^a * root_n(10^b))
            const isLn = Math.random() < 0.5;
            const a = pick([1, 2, 3]), b = pick([1, 2, 3, 4]), n = pick([2, 3, 4]);
            const isDiv = Math.random() < 0.5;
            const ans = isDiv ? Frac.of(a).sub(new Frac(b, n)) : Frac.of(a).add(new Frac(b, n));
            const baseSym = isLn ? "e" : "10", logSym = isLn ? "\\ln" : "\\log";
            const radSym = n === 2 ? `\\sqrt{${baseSym}${b === 1 ? "" : `^{${b}}`}}` : `\\sqrt[${n}]{${baseSym}${b === 1 ? "" : `^{${b}}`}}`;
            const topSym = a === 1 ? baseSym : `${baseSym}^{${a}}`;
            const expr = isDiv ? `${logSym}\\!\\left(\\frac{${topSym}}{${radSym}}\\right)` : `${logSym}\\!\\left(${topSym}\\cdot ${radSym}\\right)`;
            return base({
              variant,
              prompt: `Evaluate the exact logarithm using exponent laws: $$${expr}$$`,
              promptClean: `Evaluate $${expr}$.`,
              inputType: "number",
              fields: [{ key: "ans", label: "Exact value", placeholder: "Exact integer or fraction", fmt: "number", expected: ans.val() }],
              answerTex: ans.tex(),
              hint: `Rewrite the argument as a single power of $${baseSym}$: $${baseSym}^{${a} ${isDiv ? "-" : "+"} \\frac{${b}}{${n}}}$.`,
              solution: `Argument equals $${baseSym}^{${ans.tex()}}$, so the logarithm equals $${ans.tex()}$.`,
              docKey: "exp-logs",
              workspaceLink: { mode: "explog" }
            });
          }
          if (variant === "log_power_sum") {
            // 2 log_b(u) + log_b(v) - log_b(w) = k
            const b = pick([2, 3]), k = pick([2, 3, 4]);
            const u = pick([2, 3, 5, 6]), v = pick([2, 3, 4]);
            const prod = u * u * v;
            const target = Math.pow(b, k);
            // Make w so (u^2 * v) / w = b^k? Better: pick w = u * m, then u^2 * v / w = (u*v)/m -> instead build (2 log_b(a) + log_b(b^k * c / a^2))? Clean:
            const c = pick([3, 5, 7]);
            const a = b * c; // a^2 = b^2 * c^2 -> 2 log_b(b*c) - 2 log_b(c) + log_b(b^k) = k + 2!
            const ans = 2 + k;
            const expr = `2\\log_{${b}}(${a}) - 2\\log_{${b}}(${c}) + \\log_{${b}}(${target})`;
            return base({
              variant,
              prompt: `Condense using logarithm laws and evaluate exactly: $$${expr}$$`,
              promptClean: `Evaluate $${expr}$.`,
              inputType: "number",
              fields: [{ key: "ans", label: "Exact value", placeholder: "Exact integer or fraction", fmt: "number", expected: ans }],
              answerTex: String(ans),
              hint: `Pull coefficients into exponents and combine into $\\log_{${b}}\\left(\\frac{${a}^2 \\cdot ${target}}{${c}^2}\\right)$.`,
              solution: `$\\frac{${a}^2}{${c}^2} = ${b}^2$, so $\\log_{${b}}(${b}^2 \\cdot ${b}^{${k}}) = ${ans}$.`,
              docKey: "exp-logs",
              workspaceLink: { mode: "explog" }
            });
          }
          const b = pick([2, 3]), k = pick([2, 3, 4]), d1 = pick([5, 7]), d2 = pick([3, 5]);
          const big = Math.pow(b, k) * d1 * d2;
          return base({
            variant,
            prompt: `Condense into a single logarithm and evaluate exactly: $$\\log_{${b}}(${big}) - \\log_{${b}}(${d1}) - \\log_{${b}}(${d2})$$`,
            promptClean: `Evaluate $\\log_{${b}}(${big}) - \\log_{${b}}(${d1}) - \\log_{${b}}(${d2})$.`,
            inputType: "number",
            fields: [{ key: "ans", label: "Exact value", placeholder: "Exact integer or fraction", fmt: "number", expected: k }],
            answerTex: String(k),
            hint: `Combine as $\\log_{${b}}\\left(\\frac{${big}}{${d1}\\cdot ${d2}}\\right)$.`,
            solution: `$\\log_{${b}}\\left(\\frac{${big}}{${d1 * d2}}\\right) = \\log_{${b}}(${Math.pow(b, k)}) = ${k}$.`,
            docKey: "exp-logs",
            workspaceLink: { mode: "explog", state: { kind: "log_eval", base: b, arg: String(Math.pow(b, k)) } }
          });
        }

        if (diff === "hard") {
          const variant = pick(["log_pow_base_arg", "log_cob_telescope", "log_given_pq"]);
          if (variant === "log_pow_base_arg") {
            // log_{b^m}(b^n) = n/m (e.g. log_8(32) = 5/3, log_{27}(1/9) = -2/3)
            const b = pick([2, 3]), m = pick([2, 3, 4]), n = pick([-3, -2, 3, 4, 5]);
            if (n % m === 0) return generateQuestion("c4_log_eval", diff);
            const baseVal = Math.pow(b, m), argF = Frac.of(b).pow(n);
            const ans = new Frac(n, m);
            return base({
              variant,
              prompt: `Evaluate the exact logarithm using a common base: $$\\log_{${baseVal}}\\left(${argF.tex()}\\right)$$`,
              promptClean: `Evaluate $\\log_{${baseVal}}\\left(${argF.tex()}\\right)$.`,
              inputType: "number",
              fields: [{ key: "ans", label: "Exact value", placeholder: "Exact integer or fraction", fmt: "number", expected: ans.val() }],
              answerTex: ans.tex(),
              hint: `Rewrite both base $${baseVal} = ${b}^{${m}}$ and argument $${argF.tex()} = ${b}^{${n}}$ as powers of $${b}$.`,
              solution: `$\\frac{\\log_{${b}}(${b}^{${n}})}{\\log_{${b}}(${b}^{${m}})} = ${ans.tex()}$.`,
              docKey: "exp-logs",
              workspaceLink: { mode: "explog" }
            });
          }
          if (variant === "log_given_pq") {
            // Given log_b(x) = p, log_b(y) = q, evaluate log_b(x^m * sqrt(y) / b^k)
            const p = randNZ(-4, 6), q = pick([-4, -2, 2, 4, 6]), m = pick([2, 3]), k = randNZ(1, 4);
            const ans = new Frac(2 * m * p + q - 2 * k, 2);
            return base({
              variant,
              prompt: `Given $\\log_b(x) = ${p}$ and $\\log_b(y) = ${q}$, compute the exact value of $$\\log_b\\!\\left(\\frac{x^{${m}}\\sqrt{y}}{b^{${k}}}\\right)$$`,
              promptClean: `If $\\log_b x = ${p}$ and $\\log_b y = ${q}$, find $\\log_b\\!\\left(\\dfrac{x^{${m}}\\sqrt{y}}{b^{${k}}}\\right)$.`,
              inputType: "number",
              fields: [{ key: "ans", label: "Exact value", placeholder: "Exact integer or fraction", fmt: "number", expected: ans.val() }],
              answerTex: ans.tex(),
              hint: `Expand into $${m}\\log_b x + \\frac{1}{2}\\log_b y - ${k}\\log_b b$.`,
              solution: `$${m}(${p}) + \\frac{1}{2}(${q}) - ${k} = ${ans.tex()}$.`,
              docKey: "exp-logs",
              workspaceLink: { mode: "explog" }
            });
          }
          // Slide 8 Ex 6: (log_b1 mid)(log_mid b1^k) or (log_b e)(ln b^k)
          const b1 = pick([2, 3, 5]), mid = pick([7, 11, 12, 13]), k = pick([2, 3, 4]);
          const top = Math.pow(b1, k);
          return base({
            variant,
            prompt: `Evaluate exactly using the Change-of-Base formula: $$(\\log_{${b1}} ${mid})(\\log_{${mid}} ${top})$$`,
            promptClean: `Compute $(\\log_{${b1}} ${mid})(\\log_{${mid}} ${top})$.`,
            inputType: "number",
            fields: [{ key: "ans", label: "Exact value", placeholder: "Exact integer or fraction", fmt: "number", expected: k }],
            answerTex: String(k),
            hint: `Rewrite with $\\ln$: $\\frac{\\ln ${mid}}{\\ln ${b1}} \\cdot \\frac{\\ln ${top}}{\\ln ${mid}}$ and cancel $\\ln ${mid}$.`,
            solution: `Canceling gives $\\log_{${b1}}(${top}) = \\log_{${b1}}(${b1}^{${k}}) = ${k}$.`,
            docKey: "exp-logs",
            workspaceLink: { mode: "explog" }
          });
        }

        // EXTREME: 3-term telescoping chain, compound exponent b^(p log_b u + q log_b v), or mixed power-base sum
        const variant = pick(["log_chain3", "log_exp_combo", "log_nested3"]);
        if (variant === "log_chain3") {
          const b = pick([2, 3]), m1 = pick([5, 7, 11]), m2 = pick([6, 10, 13]), k = pick([3, 4, 5]), p = pick([2, 3]);
          // (log_{b^p} m1)(log_{m1} m2)(log_{m2} b^k) = k/p
          const ans = new Frac(k, p);
          const expr = `(\\log_{${Math.pow(b, p)}} ${m1})(\\log_{${m1}} ${m2})(\\log_{${m2}} ${Math.pow(b, k)})`;
          return base({
            variant,
            prompt: `Evaluate the 3-factor telescoping logarithm product exactly: $$${expr}$$`,
            promptClean: `Compute $${expr}$.`,
            inputType: "number",
            fields: [{ key: "ans", label: "Exact value", placeholder: "Exact integer or fraction", fmt: "number", expected: ans.val() }],
            answerTex: ans.tex(),
            hint: `Convert all three factors using $\\frac{\\ln(\\text{arg})}{\\ln(\\text{base})}$ and cancel intermediate terms.`,
            solution: `Telescoping leaves $\\log_{${Math.pow(b, p)}}(${Math.pow(b, k)}) = \\frac{${k}}{${p}} = ${ans.tex()}$.`,
            docKey: "exp-logs",
            workspaceLink: { mode: "explog" }
          });
        }
        if (variant === "log_exp_combo") {
          const b = pick([2, 3, 5]), u = pick([2, 3, 4]), v = pick([2, 3, 5]), p = pick([2, 3]), q = pick([-1, 1, 2]);
          const ans = Frac.of(u).pow(p).mul(Frac.of(v).pow(q));
          const qStr = q === 1 ? `+ \\log_{${b}}(${v})` : q === -1 ? `- \\log_{${b}}(${v})` : `+ ${q}\\log_{${b}}(${v})`;
          const expr = `${b}^{${p}\\log_{${b}}(${u}) ${qStr}}`;
          return base({
            variant,
            prompt: `Evaluate exactly without a calculator: $$${expr}$$`,
            promptClean: `Evaluate $${expr}$.`,
            inputType: "number",
            fields: [{ key: "ans", label: "Exact value", placeholder: "Exact integer or fraction", fmt: "number", expected: ans.val() }],
            answerTex: ans.tex(),
            hint: `Condense the exponent into a single $\\log_{${b}}(\\dots)$, then apply $b^{\\log_b A} = A$.`,
            solution: `Exponent condenses to $\\log_{${b}}\\left(${ans.tex()}\\right)$, so the result is $${ans.tex()}$.`,
            docKey: "exp-logs",
            workspaceLink: { mode: "explog" }
          });
        }
        // Nested logs: log_a(log_b(c^k))
        const a = pick([2, 3]), b = pick([2, 3]), innerExp = Math.pow(a, pick([1, 2]));
        const N = Math.pow(b, innerExp);
        const ans = Math.round(Math.log(innerExp) / Math.log(a));
        const expr = `\\log_{${a}}\\left(\\log_{${b}}(${N})\\right)`;
        return base({
          variant,
          prompt: `Evaluate the nested logarithm from the inside out: $$${expr}$$`,
          promptClean: `Evaluate $${expr}$.`,
          inputType: "number",
          fields: [{ key: "ans", label: "Exact value", placeholder: "Exact integer or fraction", fmt: "number", expected: ans }],
          answerTex: String(ans),
          hint: `First evaluate the inner logarithm $\\log_{${b}}(${N}) = ${innerExp}$, then take $\\log_{${a}}$ of that.`,
          solution: `$\\log_{${b}}(${N}) = ${innerExp} \\implies \\log_{${a}}(${innerExp}) = ${ans}$.`,
          docKey: "exp-logs",
          workspaceLink: { mode: "explog" }
        });
      }

      case "c4_exp_eq": {
        if (diff === "easy") {
          const variant = pick(["exp_same_base", "exp_isolated_shift", "exp_both_e"]);
          if (variant === "exp_both_e") {
            const a = pick([2, 3, 4]), b = randNZ(-6, 6), c = pick([-2, -1, 1, 2]);
            if (a === c) return generateQuestion("c4_exp_eq", diff);
            const d = randNZ(-6, 6);
            const ans = new Frac(d - b, a - c);
            const eqTex = `e^{${formatPolyTex([a, b])}} = e^{${formatPolyTex([c, d])}}`;
            return base({
              variant,
              prompt: `Solve the exponential equation: $$${eqTex}$$`,
              promptClean: `Solve $${eqTex}$.`,
              inputType: "number",
              fields: [{ key: "ans", label: "Exact solution x", placeholder: "Exact integer or fraction", fmt: "number", expected: ans.val() }],
              answerTex: ans.tex(),
              hint: `Equate the exponents directly since $e^u$ is one-to-one.`,
              solution: `$${formatPolyTex([a, b])} = ${formatPolyTex([c, d])} \\implies x = ${ans.tex()}$.`,
              docKey: "exp-equations",
              workspaceLink: { mode: "explog" }
            });
          }
          if (variant === "exp_isolated_shift") {
            const b = pick([2, 3, 5]), a = pick([2, 3, 4]), k = pick([2, 3]), q = randNZ(-5, 5), c = randNZ(-7, 9);
            const rhs = a * Math.pow(b, k) + c;
            const ans = k - q;
            const cPart = c < 0 ? `- ${Math.abs(c)}` : `+ ${c}`;
            const eqTex = `${a}\\cdot ${b}^{${formatPolyTex([1, q])}} ${cPart} = ${rhs}`;
            return base({
              variant,
              prompt: `Isolate the exponential term and solve: $$${eqTex}$$`,
              promptClean: `Solve $${eqTex}$.`,
              inputType: "number",
              fields: [{ key: "ans", label: "Exact solution x", placeholder: "Exact integer or fraction", fmt: "number", expected: ans }],
              answerTex: String(ans),
              hint: `Subtract $${c}$ and divide by $${a}$ to get $${b}^{${formatPolyTex([1, q])}} = ${Math.pow(b, k)}$.`,
              solution: `$${b}^{${formatPolyTex([1, q])}} = ${b}^{${k}} \\implies x = ${ans}$.`,
              docKey: "exp-equations",
              workspaceLink: { mode: "explog" }
            });
          }
          const b = pick([2, 3, 5]), q = randNZ(-5, 5), k = pick([-2, -1, 2, 3, 4]);
          const rhs = Frac.of(b).pow(k);
          const ans = k - q;
          return base({
            variant,
            prompt: `Solve the exact exponential equation: $$${b}^{${formatPolyTex([1, q])}} = ${rhs.tex()}$$`,
            promptClean: `Solve $${b}^{${formatPolyTex([1, q])}} = ${rhs.tex()}$.`,
            inputType: "number",
            fields: [{ key: "ans", label: "Exact solution x", placeholder: "Exact integer or fraction", fmt: "number", expected: ans }],
            answerTex: String(ans),
            hint: `Express $${rhs.tex()}$ as a power of $${b}$ and equate exponents.`,
            solution: `$${b}^{${formatPolyTex([1, q])}} = ${b}^{${k}} \\implies x = ${ans}$.`,
            docKey: "exp-equations",
            workspaceLink: { mode: "explog", state: { kind: "exp_eq", b, px: 1, q, rhs: rhs.str() } }
          });
        }

        if (diff === "normal") {
          const variant = pick(["exp_common_base_both", "exp_quad_exponent", "exp_ln_exact"]);
          if (variant === "exp_common_base_both") {
            // Slide 9 Ex 1b & Suggested Ex 19b-c: (b^m)^(p x + q) = (b^n)^(r x + s)
            const [b, m, n] = pick([[2, 3, 4], [3, 2, 3], [5, 2, -1], [2, 2, -3], [3, 2, -2]]);
            const p = pick([1, 2]), q = randNZ(-4, 4), r = pick([1, 2, 3]), s = randNZ(-4, 4);
            if (m * p === n * r) return generateQuestion("c4_exp_eq", diff);
            const ans = new Frac(n * s - m * q, m * p - n * r);
            const leftB = Frac.of(b).pow(m).tex(), rightB = Frac.of(b).pow(n).tex();
            const lParen = m < 0 ? `\\left(${leftB}\\right)` : leftB;
            const rParen = n < 0 ? `\\left(${rightB}\\right)` : rightB;
            const eqTex = `${lParen}^{${formatPolyTex([p, q])}} = ${rParen}^{${formatPolyTex([r, s])}}`;
            return base({
              variant,
              prompt: `Rewrite both sides using a common base and solve: $$${eqTex}$$`,
              promptClean: `Solve $${eqTex}$.`,
              inputType: "number",
              fields: [{ key: "ans", label: "Exact solution x", placeholder: "Exact integer or fraction", fmt: "number", expected: ans.val() }],
              answerTex: ans.tex(),
              hint: `Convert both bases to powers of $${b}$ ($${leftB} = ${b}^{${m}}$, $${rightB} = ${b}^{${n}}$) and equate exponents.`,
              solution: `$${m}(${formatPolyTex([p, q])}) = ${n}(${formatPolyTex([r, s])}) \\implies x = ${ans.tex()}$.`,
              docKey: "exp-equations",
              workspaceLink: { mode: "explog" }
            });
          }
          if (variant === "exp_quad_exponent") {
            const b = pick([2, 3, 5]), r1 = randNZ(-4, 4), r2 = randNZ(-4, 4);
            if (r1 === r2) return generateQuestion("c4_exp_eq", diff);
            const B = -(r1 + r2), C = r1 * r2;
            const k = pick([1, 2, 3]);
            // b^(x^2 + B x + C + k) = b^k => x^2 + B x + C = 0
            const sol = formatFracSetTex([r1, r2]);
            const eqTex = `${b}^{${formatPolyTex([1, B, C + k])}} = ${Math.pow(b, k)}`;
            return base({
              variant,
              prompt: `Find all exact solutions to the exponential equation: $$${eqTex}$$`,
              promptClean: `Solve $${eqTex}$.`,
              inputType: "set",
              fields: [{ key: "ans", label: "Solution set", placeholder: "Comma-separated values", fmt: "set", expected: sol.expected }],
              answerTex: sol.tex,
              hint: `Write $${Math.pow(b, k)} = ${b}^{${k}}$, equate exponents, and solve the resulting quadratic.`,
              solution: `$${formatPolyTex([1, B, C + k])} = ${k} \\implies ${formatPolyTex([1, B, C])} = 0 \\implies x \\in ${sol.tex}$.`,
              docKey: "exp-equations",
              workspaceLink: { mode: "explog" }
            });
          }
          // Slide 11 Ex 3b: a e^(k x) = c -> exact ln(...)
          const a = pick([2, 3, 4, 5]), m = pick([2, 3, 5, 7]), k = pick([2, 3, -2, -3]);
          const rhs = a * m;
          const ansVal = Math.log(m) / k;
          const ansTex = k < 0 ? `-\\frac{\\ln ${m}}{${Math.abs(k)}}` : `\\frac{\\ln ${m}}{${k}}`;
          const eqTex = `${a}e^{${k}x} = ${rhs}`;
          return base({
            variant,
            prompt: `Solve for the **exact** value of $x$ using natural logarithms: $$${eqTex}$$`,
            promptClean: `Find the exact solution to $${eqTex}$.`,
            inputType: "number",
            fields: [{ key: "ans", label: "Exact x (use ln)", placeholder: "Exact expression using ln(...)", fmt: "number", expected: ansVal }],
            answerTex: ansTex,
            hint: `Divide by $${a}$ to isolate $e^{${k}x} = ${m}$, then take $\\ln$ of both sides.`,
            solution: `$e^{${k}x} = ${m} \\implies ${k}x = \\ln ${m} \\implies x = ${ansTex}$.`,
            docKey: "exp-equations",
            workspaceLink: { mode: "explog" }
          });
        }

        if (diff === "hard") {
          const variant = pick(["exp_qform_1valid", "exp_qform_2valid", "exp_diff_bases_ln"]);
          if (variant === "exp_diff_bases_ln") {
            // Slide 11 Ex 4: a^(p x + q) = c^(r x + s)
            const a = pick([2, 3, 4]), c = pick([3, 5, 7].filter((v) => v !== a));
            const p = pick([1, 2]), q = randNZ(-4, 4), r = pick([1, 2, 3]), s = randNZ(-4, 4);
            const denVal = p * Math.log(a) - r * Math.log(c);
            if (Math.abs(denVal) < 0.05) return generateQuestion("c4_exp_eq", diff);
            const ansVal = (s * Math.log(c) - q * Math.log(a)) / denVal;
            const eqTex = `${a}^{${formatPolyTex([p, q])}} = ${c}^{${formatPolyTex([r, s])}}`;
            const numTex = `${s}\\ln ${c} ${-q < 0 ? `- ${Math.abs(q)}\\ln ${a}` : `+ ${-q}\\ln ${a}`}`;
            const denTex = `${p === 1 ? "" : p}\\ln ${a} - ${r === 1 ? "" : r}\\ln ${c}`;
            return base({
              variant,
              prompt: `Take logarithms of both sides to find the **exact** solution $x$: $$${eqTex}$$`,
              promptClean: `Find the exact solution to $${eqTex}$.`,
              inputType: "number",
              fields: [{ key: "ans", label: "Exact x (use ln)", placeholder: "Exact expression using ln(...)", fmt: "number", expected: ansVal }],
              answerTex: `\\frac{${numTex}}{${denTex}}`,
              hint: `Take $\\ln$ of both sides, bring down exponents, expand, gather $x$ terms on one side, and factor out $x$.`,
              solution: `$(${formatPolyTex([p, q])})\\ln ${a} = (${formatPolyTex([r, s])})\\ln ${c} \\implies x = \\frac{${numTex}}{${denTex}}$.`,
              docKey: "exp-equations",
              workspaceLink: { mode: "explog" }
            });
          }
          if (variant === "exp_qform_2valid") {
            // b^(2x) - (b^r1 + b^r2) b^x + b^(r1+r2) = 0 -> TWO exact roots!
            const b = pick([2, 3]);
            const r1 = pick([-1, 0, 1]), r2 = r1 + pick([1, 2]);
            const u1 = Frac.of(b).pow(r1), u2 = Frac.of(b).pow(r2);
            if (u1.d !== 1n) {
              // Use integer powers r1=0,1 and r2=1,2,3 so coefficients stay crisp integers!
              const p1 = 0, p2 = pick([1, 2, 3]);
              const v1 = 1, v2 = Math.pow(b, p2);
              const eqTex = `${b}^{2x} - ${v1 + v2}\\cdot ${b}^x + ${v1 * v2} = 0`;
              const sol = formatFracSetTex([p1, p2]);
              return base({
                variant,
                prompt: `Solve the quadratic-in-form exponential equation: $$${eqTex}$$`,
                promptClean: `Solve $${eqTex}$.`,
                inputType: "set",
                fields: [{ key: "ans", label: "Solution set", placeholder: "Comma-separated values", fmt: "set", expected: sol.expected }],
                answerTex: sol.tex,
                hint: `Let $u = ${b}^x > 0$ so $u^2 - ${v1 + v2}u + ${v1 * v2} = 0$, factor, then solve $${b}^x = u_i$.`,
                solution: `$(u - ${v1})(u - ${v2}) = 0 \\implies ${b}^x \\in \\{${v1}, ${v2}\\} \\implies x \\in ${sol.tex}$.`,
                docKey: "exp-equations",
                workspaceLink: { mode: "explog" }
              });
            }
            const v1 = Number(u1.n), v2 = Number(u2.n);
            const eqTex = `${b}^{2x} - ${v1 + v2}\\cdot ${b}^x + ${v1 * v2} = 0`;
            const sol = formatFracSetTex([r1, r2]);
            return base({
              variant,
              prompt: `Solve the quadratic-in-form exponential equation: $$${eqTex}$$`,
              promptClean: `Solve $${eqTex}$.`,
              inputType: "set",
              fields: [{ key: "ans", label: "Solution set", placeholder: "Comma-separated values", fmt: "set", expected: sol.expected }],
              answerTex: sol.tex,
              hint: `Let $u = ${b}^x > 0$, factor $u^2 - ${v1 + v2}u + ${v1 * v2} = 0$, and solve for $x$.`,
              solution: `$(u - ${v1})(u - ${v2}) = 0 \\implies ${b}^x \\in \\{${v1}, ${v2}\\} \\implies x \\in ${sol.tex}$.`,
              docKey: "exp-equations",
              workspaceLink: { mode: "explog" }
            });
          }
          // Slide 12 Ex 5: b^(2x) + B b^x + C = 0 with 1 positive u = b^r and 1 negative u (discard!)
          const b = pick([2, 3, 5]), r = pick([1, 2]), uPos = Math.pow(b, r), uNeg = -pick([1, 2, 3, 4, 6]);
          const B = -(uPos + uNeg), C = uPos * uNeg;
          const bPart = B === 0 ? "" : B === 1 ? `+ ${b}^x` : B === -1 ? `- ${b}^x` : (B < 0 ? `- ${Math.abs(B)}\\cdot ${b}^x` : `+ ${B}\\cdot ${b}^x`);
          const eqTex = `${b}^{2x} ${bPart} ${C < 0 ? `- ${Math.abs(C)}` : `+ ${C}`} = 0`;
          return base({
            variant,
            prompt: `Solve the quadratic-in-form exponential equation (remember $${b}^x > 0$!): $$${eqTex}$$`,
            promptClean: `Solve $${eqTex}$.`,
            inputType: "set",
            fields: [{ key: "ans", label: "Valid real solution(s)", placeholder: "Exact value(s)", fmt: "set", expected: [r] }],
            answerTex: `\\{${r}\\}`,
            hint: `Substitute $u = ${b}^x > 0$, factor, and discard the negative root $u = ${uNeg}$.`,
            solution: `$(u - ${uPos})(u + ${-uNeg}) = 0 \\implies ${b}^x = ${uPos}$ (since $${b}^x > 0$) $\\implies x = ${r}$.`,
            docKey: "exp-equations",
            workspaceLink: { mode: "explog" }
          });
        }

        // EXTREME: Slide 16 Skill Practice a (e^x - k e^-x = m), b (9^x - a*3^(x+1) = c), or Slide 12 Ex 6 (cubic b^(3x) + b^x = k)
        const variant = pick(["exp_neg_recip", "exp_shifted_sq", "exp_cubic_slide12"]);
        if (variant === "exp_neg_recip") {
          // Slide 16 Skill Practice a: e^x - k e^{-x} = m -> multiply by e^x -> u^2 - m u - k = 0 with u1 > 0, u2 < 0
          const uPos = pick([2, 3, 4, 5, 6, 9]), uNeg = -pick([1, 2, 3]);
          const m = uPos + uNeg, k = -uPos * uNeg; // u^2 - m u - k = (u - uPos)(u - uNeg)
          const eqTex = `e^x - ${k}e^{-x} = ${m}`;
          const mTerm = m === 0 ? "" : m === 1 ? "- e^x" : m === -1 ? "+ e^x" : (m > 0 ? `- ${m}e^x` : `+ ${Math.abs(m)}e^x`);
          return base({
            variant,
            prompt: `Solve for the exact real solution $x$ (use $\\ln$): $$${eqTex}$$`,
            promptClean: `Find the exact real solution to $${eqTex}$.`,
            inputType: "number",
            fields: [{ key: "ans", label: "Exact x (use ln)", placeholder: "Exact expression using ln(...)", fmt: "number", expected: Math.log(uPos) }],
            answerTex: `\\ln ${uPos}`,
            hint: `Multiply every term by $e^x$ to form $(e^x)^2 ${mTerm} - ${k} = 0$, factor, and discard the negative root.`,
            solution: `$(e^x - ${uPos})(e^x + ${-uNeg}) = 0 \\implies e^x = ${uPos}$ (since $e^x > 0$) $\\implies x = \\ln ${uPos}$.`,
            docKey: "exp-equations",
            workspaceLink: { mode: "explog" }
          });
        }
        if (variant === "exp_shifted_sq") {
          // Slide 16 Skill Practice b: 9^x - a * 3^(x+1) + c = 0 (or 4^x - a * 2^(x+1) + c = 0)
          const b = pick([2, 3]);
          const r1 = pick([1, 2]), uPos = Math.pow(b, r1);
          const m = pick([1, 2, 3]);
          // (u - uPos)(u + uNeg) = u^2 - (b*m) u - c  =>  uNeg = b*m - uPos (wait: want uPos - uNeg = b*m => uNeg = uPos - b*m!)
          const u2 = uPos - b * m;
          if (u2 === 0 || u2 === uPos) return generateQuestion("c4_exp_eq", diff);
          // (u - uPos)(u + u2)? Wait: let's expand (u - uPos)(u - uOther) = u^2 - (uPos + uOther) u + uPos*uOther
          // Need uPos + uOther = b * m => uOther = b * m - uPos!
          const uOther = b * m - uPos;
          if (uOther >= 0) return generateQuestion("c4_exp_eq", diff);
          const rhs = -uPos * uOther; // u^2 - (b*m) u = rhs => (b^2)^x - m * b^(x+1) = rhs!
          const eqTex = `${b * b}^x - ${m === 1 ? "" : `${m}\\cdot `}${b}^{x+1} = ${rhs}`;
          return base({
            variant,
            prompt: `Solve the exponential equation by rewriting $${b * b}^x = (${b}^x)^2$ and $${b}^{x+1} = ${b}\\cdot ${b}^x$: $$${eqTex}$$`,
            promptClean: `Solve $${eqTex}$.`,
            inputType: "set",
            fields: [{ key: "ans", label: "Valid real solution(s)", placeholder: "Exact value(s)", fmt: "set", expected: [r1] }],
            answerTex: `\\{${r1}\\}`,
            hint: `Let $u = ${b}^x > 0$ to get $u^2 - ${b * m}u - ${rhs} = 0$, factor, and discard $u = ${uOther} < 0$.`,
            solution: `$(u - ${uPos})(u + ${-uOther}) = 0 \\implies ${b}^x = ${uPos} \\implies x = ${r1}$.`,
            docKey: "exp-equations",
            workspaceLink: { mode: "explog" }
          });
        }
        // Slide 12 Ex 6: b^(3x) + b^x = k (strictly increasing cubic in u = b^x -> unique real root!)
        const b = pick([2, 3]), r = pick([1, 2]), u = Math.pow(b, r);
        const k = u * u * u + u;
        const eqTex = `${b}^{3x} + ${b}^x = ${k}`;
        return base({
          variant,
          prompt: `Solve the cubic-in-form exponential equation: $$${eqTex}$$`,
          promptClean: `Solve $${eqTex}$.`,
          inputType: "number",
          fields: [{ key: "ans", label: "Exact real solution x", placeholder: "Exact integer or fraction", fmt: "number", expected: r }],
          answerTex: String(r),
          hint: `Let $u = ${b}^x > 0$: $u^3 + u - ${k} = 0$ factors as $(u - ${u})(u^2 + ${u}u + ${u * u + 1}) = 0$.`,
          solution: `Since $u^2 + ${u}u + ${u * u + 1}$ has $\\Delta < 0$, the unique real root is $u = ${b}^x = ${u} \\implies x = ${r}$.`,
          docKey: "exp-equations",
          workspaceLink: { mode: "explog" }
        });
      }

      case "c4_log_eq": {
        if (diff === "easy") {
          const variant = pick(["log_single_exp", "log_equiv_lin", "log_shifted_single"]);
          if (variant === "log_equiv_lin") {
            // Slide 13 Ex 7a: log_b(a x + c) = log_b(d x + e)
            const b = pick([2, 3, 5, 10]), a = pick([2, 3, 4]), d = pick([1, 2]);
            if (a === d) return generateQuestion("c4_log_eq", diff);
            const xSol = randInt(2, 7);
            const c = randNZ(-5, 5);
            const argVal = a * xSol + c;
            if (argVal <= 0) return generateQuestion("c4_log_eq", diff);
            const e = argVal - d * xSol;
            const logFn = b === 10 ? "\\log" : `\\log_{${b}}`;
            const eqTex = `${logFn}(${formatPolyTex([a, c])}) = ${logFn}(${formatPolyTex([d, e])})`;
            return base({
              variant,
              prompt: `Solve the logarithmic equation and check domain validity: $$${eqTex}$$`,
              promptClean: `Solve $${eqTex}$.`,
              inputType: "set",
              fields: [{ key: "ans", label: "Valid solution(s)", placeholder: "Exact value(s), or 'no solution'", fmt: "set", expected: [xSol] }],
              answerTex: `\\{${xSol}\\}`,
              hint: `By the Equivalence Property, set $${formatPolyTex([a, c])} = ${formatPolyTex([d, e])}$ and check both arguments are $> 0$.`,
              solution: `$${formatPolyTex([a, c])} = ${formatPolyTex([d, e])} \\implies x = ${xSol}$ (argument $= ${argVal} > 0$, valid).`,
              docKey: "exp-equations",
              workspaceLink: { mode: "explog" }
            });
          }
          if (variant === "log_shifted_single") {
            const b = pick([2, 3]), p = pick([2, 3, 4]), q = randNZ(-5, 6), k = pick([2, 3]);
            const r = p * k + q, a = pick([2, 3]), c = randNZ(-5, 5);
            const xSol = new Frac(Math.pow(b, k) - c, a);
            const qPart = q < 0 ? `- ${Math.abs(q)}` : `+ ${q}`;
            const eqTex = `${p}\\log_{${b}}(${formatPolyTex([a, c])}) ${qPart} = ${r}`;
            const sol = formatFracSetTex([xSol]);
            return base({
              variant,
              prompt: `Isolate the logarithm and solve: $$${eqTex}$$`,
              promptClean: `Solve $${eqTex}$.`,
              inputType: "set",
              fields: [{ key: "ans", label: "Solution(s)", placeholder: "Exact integer or fraction", fmt: "set", expected: sol.expected }],
              answerTex: sol.tex,
              hint: `Isolate $\\log_{${b}}(${formatPolyTex([a, c])}) = ${k}$ first, then convert to exponential form.`,
              solution: `$${formatPolyTex([a, c])} = ${b}^{${k}} = ${Math.pow(b, k)} \\implies x = ${xSol.tex()}$.`,
              docKey: "exp-equations",
              workspaceLink: { mode: "explog" }
            });
          }
          const b = pick([2, 3, 4]), k = pick([2, 3]), a = pick([2, 3]), c = randNZ(-5, 5);
          const xSol = new Frac(Math.pow(b, k) - c, a);
          const sol = formatFracSetTex([xSol]);
          const eqTex = `\\log_{${b}}(${formatPolyTex([a, c])}) = ${k}`;
          return base({
            variant,
            prompt: `Solve by converting to exponential form: $$${eqTex}$$`,
            promptClean: `Solve $${eqTex}$.`,
            inputType: "set",
            fields: [{ key: "ans", label: "Solution(s)", placeholder: "Exact integer or fraction", fmt: "set", expected: sol.expected }],
            answerTex: sol.tex,
            hint: `Rewrite $\\log_b u = k$ as $u = b^k$.`,
            solution: `$${formatPolyTex([a, c])} = ${b}^{${k}} = ${Math.pow(b, k)} \\implies x = ${xSol.tex()}$.`,
            docKey: "exp-equations",
            workspaceLink: { mode: "explog" }
          });
        }

        if (diff === "normal") {
          const variant = pick(["log_sum_quad", "log_diff_quot", "log_both_sides_ln"]);
          if (variant === "log_diff_quot") {
            // log_b(a x + c) - log_b(x + d) = k
            const b = pick([2, 3]), k = pick([1, 2]), m = Math.pow(b, k);
            const d = randNZ(-4, 4), xSol = Math.max(2, -d + randInt(2, 6));
            const a = pick([m + 1, m + 2, m - 1].filter((v) => v > 0));
            const c = m * (xSol + d) - a * xSol;
            const eqTex = `\\log_{${b}}(${formatPolyTex([a, c])}) - \\log_{${b}}(${formatPolyTex([1, d])}) = ${k}`;
            return base({
              variant,
              prompt: `Condense using the Quotient Property and solve: $$${eqTex}$$`,
              promptClean: `Solve $${eqTex}$.`,
              inputType: "set",
              fields: [{ key: "ans", label: "Valid solution(s)", placeholder: "Exact value(s), or 'no solution'", fmt: "set", expected: [xSol] }],
              answerTex: `\\{${xSol}\\}`,
              hint: `Combine as $\\log_{${b}}\\left(\\frac{${formatPolyTex([a, c])}}{${formatPolyTex([1, d])}}\\right) = ${k}$, convert to exponential form, and verify both arguments $> 0$.`,
              solution: `$\\frac{${formatPolyTex([a, c])}}{${formatPolyTex([1, d])}} = ${m} \\implies x = ${xSol}$ (both arguments $> 0$).`,
              docKey: "exp-equations",
              workspaceLink: { mode: "explog" }
            });
          }
          if (variant === "log_both_sides_ln") {
            // Slide 13 Ex 7b: ln(x - a) = ln(x + c) - ln(x) => x(x - a) = x + c => x^2 - (a+1)x - c = 0
            const rPos = randInt(4, 9), rNeg = -randInt(1, 3);
            const a = rPos + rNeg - 1;
            const c = -rPos * rNeg;
            if (rPos - a <= 0 || a <= 0) return generateQuestion("c4_log_eq", diff);
            const eqTex = `\\ln(${formatLinFactorTex(a)}) = \\ln(${formatPolyTex([1, c])}) - \\ln x`;
            return base({
              variant,
              prompt: `Solve the natural-log equation and eliminate any extraneous roots: $$${eqTex}$$`,
              promptClean: `Solve $${eqTex}$.`,
              inputType: "set",
              fields: [{ key: "ans", label: "Valid solution(s)", placeholder: "Exact value(s), or 'no solution'", fmt: "set", expected: [rPos] }],
              answerTex: `\\{${rPos}\\}`,
              hint: `Move $\\ln x$ to the left (or condense the right side), equate arguments to form a quadratic, and enforce every log argument $> 0$.`,
              solution: `$x(${formatLinFactorTex(a)}) = ${formatPolyTex([1, c])} \\implies (${formatLinFactorTex(rPos)})(${formatLinFactorTex(rNeg)}) = 0$. Rejecting $x = ${rNeg}$ leaves $\\{${rPos}\\}$.`,
              docKey: "exp-equations",
              workspaceLink: { mode: "explog" }
            });
          }
          const pairs = [
            { b: 2, s1: 0, s2: -3, rhs: 2, valid: 4, ext: -1 },
            { b: 2, s1: 0, s2: -2, rhs: 3, valid: 4, ext: -2 },
            { b: 3, s1: 0, s2: -8, rhs: 2, valid: 9, ext: -1 },
            { b: 2, s1: 2, s2: -4, rhs: 4, valid: 6, ext: -4 },
            { b: 10, s1: 0, s2: 3, rhs: 1, valid: 2, ext: -5 },
            { b: 2, s1: 1, s2: -5, rhs: 4, valid: 7, ext: -3 }
          ];
          const item = pick(pairs);
          const res = analyzeExpLog("log_eq", { base: item.b, s1: item.s1, s2: item.s2, rhs: item.rhs });
          return base({
            variant,
            prompt: `Solve the logarithmic equation and eliminate any extraneous roots: $$${res.eqTex}$$`,
            promptClean: `Solve $${res.eqTex}$.`,
            inputType: "set",
            fields: [{ key: "ans", label: "Valid solution(s)", placeholder: "Comma-separated values", fmt: "set", expected: [item.valid] }],
            answerTex: `\\{${item.valid}\\}`,
            hint: `Condense using $\\log_b u + \\log_b v = \\log_b(uv)$, solve the quadratic, and reject any root making an original argument $\\le 0$.`,
            solution: `Candidates are $x = ${item.valid}$ (valid) and $x = ${item.ext}$ (extraneous), giving $\\{${item.valid}\\}$.`,
            docKey: "exp-equations",
            workspaceLink: { mode: "explog", state: { kind: "log_eq", base: item.b, s1: item.s1, s2: item.s2, rhs: item.rhs } }
          });
        }

        if (diff === "hard") {
          const variant = pick(["log_nested_slide15", "log_quad_in_u", "log_three_term_slide16"]);
          if (variant === "log_nested_slide15") {
            // Slide 15 Ex 8a: log_a(log_b(c x + d)) = k
            const a = pick([2, 3]), b = pick([2, 3]), k = a === 2 ? pick([1, 2]) : 1;
            const inner = Math.pow(a, k);
            const rhs = Math.pow(b, inner);
            const c = pick([1, 2, 3]), d = randNZ(-5, 5);
            const xSol = new Frac(rhs - d, c);
            const sol = formatFracSetTex([xSol]);
            const eqTex = `\\log_{${a}}\\left(\\log_{${b}}(${formatPolyTex([c, d])})\\right) = ${k}`;
            return base({
              variant,
              prompt: `Unwrap the nested logarithm and solve for $x$: $$${eqTex}$$`,
              promptClean: `Solve $${eqTex}$.`,
              inputType: "set",
              fields: [{ key: "ans", label: "Solution(s)", placeholder: "Exact integer or fraction", fmt: "set", expected: sol.expected }],
              answerTex: sol.tex,
              hint: `Convert to exponential form twice: first $\\log_{${b}}(${formatPolyTex([c, d])}) = ${a}^{${k}} = ${inner}$, then $${formatPolyTex([c, d])} = ${b}^{${inner}}$.`,
              solution: `$\\log_{${b}}(${formatPolyTex([c, d])}) = ${inner} \\implies ${formatPolyTex([c, d])} = ${rhs} \\implies x = ${xSol.tex()}$.`,
              docKey: "exp-equations",
              workspaceLink: { mode: "explog" }
            });
          }
          if (variant === "log_quad_in_u") {
            // Slide 15 Ex 8b & Slide 16 d: (log_b x)^2 - log_b(x^p) + q = 0 -> u = log_b x -> x = b^u1, b^u2 (BOTH valid!)
            const b = pick([2, 3, 10]);
            const u1 = pick([-1, 0, 1]), u2 = u1 + pick([1, 2]);
            const p = u1 + u2, q = u1 * u2;
            const x1 = Frac.of(b).pow(u1), x2 = Frac.of(b).pow(u2);
            const sol = formatFracSetTex([x1, x2]);
            const logFn = b === 10 ? "\\log" : `\\log_{${b}}`;
            const pPart = p === 0 ? "" : p === 1 ? `- ${logFn}(x)` : p === -1 ? `+ ${logFn}(x)` : (p > 0 ? `- ${logFn}(x^{${p}})` : `+ ${logFn}(x^{${Math.abs(p)}})`);
            const qPart = q === 0 ? "" : (q < 0 ? `- ${Math.abs(q)}` : `+ ${q}`);
            const eqTex = `(${logFn} x)^2 ${pPart} ${qPart} = 0`;
            return base({
              variant,
              prompt: `Solve the quadratic-in-form logarithmic equation: $$${eqTex}$$`,
              promptClean: `Solve $${eqTex}$.`,
              inputType: "set",
              fields: [{ key: "ans", label: "All valid solutions", placeholder: "Comma-separated values", fmt: "set", expected: sol.expected }],
              answerTex: sol.tex,
              hint: `Use the power rule on $${logFn}(x^p)$ and set $u = ${logFn} x$ to factor (negative $u$ is STILL valid because $x = ${b}^u > 0$!).`,
              solution: `$${formatPolyTex([1, -p, q], "u")} = 0 \\implies u \\in \\{${u1}, ${u2}\\} \\implies x \\in ${sol.tex}$.`,
              docKey: "exp-equations",
              workspaceLink: { mode: "explog" }
            });
          }
          // Slide 16 Skill Practice e: log_b(x) + log_b(x - a) = 1 + log_b(x + c)
          // x(x - a) = b(x + c) => x^2 - (a + b)x - b*c = 0
          const b = pick([2, 3]);
          const rPos = randInt(4, 9), rNeg = -randInt(1, 3);
          const a = rPos + rNeg - b;
          const bc = -rPos * rNeg;
          if (a <= 0 || bc % b !== 0 || rPos <= a) return generateQuestion("c4_log_eq", diff);
          const c = bc / b;
          const eqTex = `\\log_{${b}} x + \\log_{${b}}(${formatLinFactorTex(a)}) = 1 + \\log_{${b}}(${formatPolyTex([1, c])})`;
          return base({
            variant,
            prompt: `Solve the logarithmic equation and check every candidate against all three log domains: $$${eqTex}$$`,
            promptClean: `Solve $${eqTex}$.`,
            inputType: "set",
            fields: [{ key: "ans", label: "Valid solution(s)", placeholder: "Exact value(s), or 'no solution'", fmt: "set", expected: [rPos] }],
            answerTex: `\\{${rPos}\\}`,
            hint: `Write $1 = \\log_{${b}}(${b})$, condense both sides, equate arguments $x(${formatLinFactorTex(a)}) = ${b}(${formatPolyTex([1, c])})$, and filter $x > ${a}$.`,
            solution: `Equating arguments yields $(${formatLinFactorTex(rPos)})(${formatLinFactorTex(rNeg)}) = 0$. Rejecting $x = ${rNeg}$ leaves $\\{${rPos}\\}$.`,
            docKey: "exp-equations",
            workspaceLink: { mode: "explog" }
          });
        }

        // EXTREME: Change-of-base log equation (log_b x + log_{b^2} x = k), 2-valid-root quadratic log eq, or empty-set domain trap!
        const variant = pick(["log_cob_eq", "log_2valid_quad", "log_empty_trap"]);
        if (variant === "log_cob_eq") {
          // log_b(x) + log_{b^2}(x) = k => (3/2) log_b(x) = k => log_b(x) = 2k/3
          const b = pick([2, 3]), m = pick([1, 2, -1]), k = new Frac(3 * m, 2);
          const xSol = Frac.of(b).pow(m);
          const sol = formatFracSetTex([xSol]);
          const eqTex = `\\log_{${b}}(x) + \\log_{${b * b}}(x) = ${k.tex()}`;
          return base({
            variant,
            prompt: `Use Change-of-Base to unify the bases and solve: $$${eqTex}$$`,
            promptClean: `Solve $${eqTex}$.`,
            inputType: "set",
            fields: [{ key: "ans", label: "Exact solution", placeholder: "Exact integer or fraction", fmt: "set", expected: sol.expected }],
            answerTex: sol.tex,
            hint: `Convert $\\log_{${b * b}}(x) = \\frac{\\log_{${b}}(x)}{\\log_{${b}}(${b * b})} = \\frac{1}{2}\\log_{${b}}(x)$, then combine like terms!`,
            solution: `$\\frac{3}{2}\\log_{${b}}(x) = ${k.tex()} \\implies \\log_{${b}}(x) = ${m} \\implies x = ${xSol.tex()}$.`,
            docKey: "exp-equations",
            workspaceLink: { mode: "explog" }
          });
        }
        if (variant === "log_empty_trap") {
          // log_b(x - p) + log_b(x - q) = k where BOTH quadratic roots fail x > max(p, q) -> empty set!
          // Choose r1 < p, r2 < q with (x - p)(x - q) - b^k = (x - r1)(x - r2)
          // Actually: for (x - p)(x - q) = b^k, sum of roots is p+q, product is p*q - b^k. Since p+q > 2*min, wait: one root is ALWAYS > max(p, q) for (x-p)(x-q)=b^k > 0!
          // For TRUE empty set, use log_b(x - p) = log_b(a - x) + k? No, use log_b(p - x) + log_b(x - q) = k with p - q small so max of (p-x)(x-q) = ((p-q)/2)^2 < b^k!
          // YES! Or log_b(x - a) + log_b(x - c) = log_b(d - x): check!
          // Super clean & realistic exam trap: log_b(x - 1) = log_b(x + 3) + 1 -> (x - 1)/(x + 3) = b -> x = (-3b - 1)/(b - 1) < 0 -> EXTRANEOUS!
          const b = pick([2, 3]), a = randInt(1, 5), c = randInt(1, 5);
          // (x - a) = b(x + c) => (1 - b)x = a + b c => x = -(a + b c)/(b - 1) < 0, which makes x - a < 0!
          const xCand = new Frac(-(a + b * c), b - 1);
          const eqTex = `\\log_{${b}}(${formatLinFactorTex(a)}) - \\log_{${b}}(${formatPolyTex([1, c])}) = 1`;
          return base({
            variant,
            prompt: `Solve the logarithmic equation and check domain validity: $$${eqTex}$$`,
            promptClean: `Solve $${eqTex}$.`,
            inputType: "set",
            fields: [{ key: "ans", label: "Valid solution(s)", placeholder: "Comma-separated values, or 'no solution'", fmt: "set", expected: [] }],
            answerTex: "\\emptyset \\text{ (no solution)}",
            hint: `Condense to a quotient, solve for $x$, and check whether the candidate keeps BOTH original log arguments strictly positive!`,
            solution: `$\\frac{${formatLinFactorTex(a)}}{${formatPolyTex([1, c])}} = ${b} \\implies x = ${xCand.tex()}$, which makes $${formatLinFactorTex(a)} < 0$ (extraneous). Hence $\\emptyset$.`,
            docKey: "exp-equations",
            workspaceLink: { mode: "explog" }
          });
        }
        // log_2valid_quad: log_b(x^2 - a x + c) = k where BOTH roots are valid!
        const b = pick([2, 3]), k = pick([1, 2]), rhs = Math.pow(b, k);
        const r1 = randNZ(-4, 4), r2 = randNZ(-4, 4);
        if (r1 === r2) return generateQuestion("c4_log_eq", diff);
        const B = -(r1 + r2), C = r1 * r2 + rhs;
        const sol = formatFracSetTex([r1, r2]);
        const eqTex = `\\log_{${b}}(${formatPolyTex([1, B, C])}) = ${k}`;
        return base({
          variant,
          prompt: `Solve the logarithmic equation and verify every solution: $$${eqTex}$$`,
          promptClean: `Solve $${eqTex}$.`,
          inputType: "set",
          fields: [{ key: "ans", label: "Valid solution(s)", placeholder: "Comma-separated values, or 'no solution'", fmt: "set", expected: sol.expected }],
          answerTex: sol.tex,
          hint: `Convert to exponential form $${formatPolyTex([1, B, C])} = ${rhs}$ — remember negative $x$ CAN be valid if the entire argument equals $${rhs} > 0$!`,
          solution: `$${formatPolyTex([1, B, C - rhs])} = (${formatLinFactorTex(r1)})(${formatLinFactorTex(r2)}) = 0 \\implies x \\in ${sol.tex}$ (both give argument $${rhs} > 0$).`,
          docKey: "exp-equations",
          workspaceLink: { mode: "explog" }
        });
      }

      // ---------------------------------------------------------------------
      // MODULE 5 (§5.1–5.7): TRIGONOMETRIC FUNCTIONS — OVERHAULED
      // ---------------------------------------------------------------------
      case "c5_angles": {
        if (diff === "easy") {
          const variant = pick(["deg_to_rad", "rad_to_deg", "coterm_deg"]);
          if (variant === "rad_to_deg") {
            const deg = pick([-240, -135, -60, 15, 75, 120, 150, 210, 225, 300, 315]);
            const u = analyzeUnitCircle(deg);
            return base({
              variant,
              prompt: `Convert $\\theta = ${u.radTex}$ radians to exact **degrees**.`,
              promptClean: `Convert $${u.radTex}$ rad to degrees.`,
              inputType: "number",
              fields: [{ key: "ans", label: "Degrees", placeholder: "Exact number (without °)", fmt: "number", expected: deg }],
              answerTex: `${deg}^\\circ`,
              hint: `Multiply by $\\frac{180^\\circ}{\\pi}$ (replace $\\pi$ with $180^\\circ$).`,
              solution: `$${u.radTex} \\cdot \\frac{180^\\circ}{\\pi} = ${deg}^\\circ$.`,
              docKey: "trig-unitcircle",
              workspaceLink: { mode: "trig", state: { deg } }
            });
          }
          if (variant === "coterm_deg") {
            const baseDeg = pick([30, 45, 60, 120, 135, 150, 210, 225, 240, 300, 315, 330]);
            const turns = pick([-2, -1, 2, 3]);
            const deg = baseDeg + 360 * turns;
            return base({
              variant,
              prompt: `Find the angle in $[0^\\circ, 360^\\circ)$ that is **coterminal** with $\\theta = ${deg}^\\circ$.`,
              promptClean: `Find the angle in $[0^\\circ, 360^\\circ)$ coterminal with $${deg}^\\circ$.`,
              inputType: "number",
              fields: [{ key: "ans", label: "Coterminal angle (degrees)", placeholder: "Angle in [0, 360)", fmt: "number", expected: baseDeg }],
              answerTex: `${baseDeg}^\\circ`,
              hint: `Add or subtract multiples of $360^\\circ$ until the angle lands in $[0^\\circ, 360^\\circ)$.`,
              solution: `$${deg}^\\circ ${turns > 0 ? `- ${turns}(360^\\circ)` : `+ ${-turns}(360^\\circ)`} = ${baseDeg}^\\circ$.`,
              docKey: "trig-unitcircle",
              workspaceLink: { mode: "trig", state: { deg } }
            });
          }
          const deg = pick([150, 210, 225, 240, 300, 315, 330, -135, -210, 420]);
          const u = analyzeUnitCircle(deg);
          return base({
            variant,
            prompt: `Convert $\\theta = ${deg}^\\circ$ to exact **radians**.`,
            promptClean: `Convert $${deg}^\\circ$ to exact radians.`,
            inputType: "number",
            fields: [{ key: "ans", label: "Radians (use pi)", placeholder: "Exact multiple of pi, e.g. a*pi/b", fmt: "number", expected: u.rad }],
            answerTex: u.radTex,
            hint: `Multiply degrees by $\\frac{\\pi}{180^\\circ}$ and reduce the fraction.`,
            solution: `$${deg}^\\circ \\cdot \\frac{\\pi}{180^\\circ} = ${u.radTex}$.`,
            docKey: "trig-unitcircle",
            workspaceLink: { mode: "trig", state: { deg } }
          });
        }

        if (diff === "normal") {
          const variant = pick(["ref_angle_rad", "dms_to_dec", "arc_length"]);
          if (variant === "dms_to_dec") {
            // Slide 8 Ex 1: DMS to exact decimal degrees
            const d = randInt(25, 165), m = pick([12, 15, 18, 24, 27, 30, 36, 42, 45, 48]), s = pick([0, 18, 36, 54]);
            const dec = d + m / 60 + s / 3600;
            const decStr = Number(dec.toFixed(4)).toString();
            return base({
              variant,
              prompt: `Convert the degree–minute–second angle $${d}^\\circ ${m}' ${s}''$ to exact **decimal degrees**.`,
              promptClean: `Convert $${d}^\\circ ${m}' ${s}''$ to decimal degrees.`,
              inputType: "number",
              fields: [{ key: "ans", label: "Decimal degrees", placeholder: "Exact decimal or fraction", fmt: "number", expected: dec }],
              answerTex: `${decStr}^\\circ`,
              hint: `Use $1' = \\frac{1}{60}^\\circ$ and $1'' = \\frac{1}{3600}^\\circ$: compute $${d} + \\frac{${m}}{60} + \\frac{${s}}{3600}$.`,
              solution: `$${d} + \\frac{${m}}{60} + \\frac{${s}}{3600} = ${decStr}^\\circ$.`,
              docKey: "trig-unitcircle",
              workspaceLink: { mode: "trig" }
            });
          }
          if (variant === "arc_length") {
            const r = pick([4, 6, 8, 9, 10, 12, 15]), deg = pick([30, 45, 60, 120, 135, 150, 210]);
            const coeffPi = new Frac(deg, 180).mul(r);
            const ansTex = formatPiFracTex(Number(coeffPi.n), Number(coeffPi.d));
            return base({
              variant,
              prompt: `A circle of radius $r = ${r}$ has central angle $\\theta = ${deg}^\\circ$. Find the exact **arc length** $s$.`,
              promptClean: `Find the exact arc length $s$ for $r = ${r}$ and $\\theta = ${deg}^\\circ$.`,
              inputType: "number",
              fields: [{ key: "ans", label: "Exact arc length (use pi)", placeholder: "Exact multiple of pi, e.g. a*pi/b", fmt: "number", expected: coeffPi.val() * Math.PI }],
              answerTex: ansTex,
              hint: `Convert $\\theta = ${deg}^\\circ$ to radians first ($s = r\\theta$ requires radians!).`,
              solution: `$\\theta = ${formatPiFracTex(deg, 180)}$ rad $\\implies s = ${r}\\cdot ${formatPiFracTex(deg, 180)} = ${ansTex}$.`,
              docKey: "trig-unitcircle",
              workspaceLink: { mode: "trig", state: { deg, r } }
            });
          }
          const deg = pick([150, 210, 225, 240, 300, 315, 330, -135, 420, 510, -210]);
          const u = analyzeUnitCircle(deg);
          return base({
            variant,
            prompt: `Find the exact **reference angle** $\\theta'$ (in radians) for $\\theta = ${u.radTex}$.`,
            promptClean: `Find the reference angle $\\theta'$ in radians for $\\theta = ${u.radTex}$.`,
            inputType: "number",
            fields: [{ key: "ans", label: "Reference angle (use pi)", placeholder: "Exact multiple of pi, e.g. a*pi/b", fmt: "number", expected: (u.refDeg * Math.PI) / 180 }],
            answerTex: u.refRadTex,
            hint: `Reduce to coterminal angle $${u.cotermRadTex}$ (${u.quadrant}), then measure the acute angle to the $x$-axis.`,
            solution: `Coterminal is $${u.cotermRadTex}$ (${u.quadrant}), so $\\theta' = ${u.refRadTex}$.`,
            docKey: "trig-unitcircle",
            workspaceLink: { mode: "trig", state: { deg } }
          });
        }

        if (diff === "hard") {
          const variant = pick(["sector_area", "invert_arc_area", "angular_linear_speed"]);
          if (variant === "invert_arc_area") {
            // Given arc length s and sector area A, find radius r and central angle theta!
            const r = pick([4, 6, 8, 10, 12]), deg = pick([30, 45, 60, 90, 120, 150]);
            const thF = new Frac(deg, 180);
            const sF = thF.mul(r), aF = thF.mul(r * r).div(2);
            return base({
              variant,
              prompt: `A circular sector has arc length $s = ${formatPiFracTex(Number(sF.n), Number(sF.d))}$ and area $A = ${formatPiFracTex(Number(aF.n), Number(aF.d))}$. Find the radius $r$ and central angle $\\theta$ (in radians).`,
              promptClean: `A sector has $s = ${formatPiFracTex(Number(sF.n), Number(sF.d))}$ and $A = ${formatPiFracTex(Number(aF.n), Number(aF.d))}$. Find $r$ and $\\theta$ (rad).`,
              inputType: "number",
              fields: [
                { key: "r", label: "Radius r", placeholder: "Positive number", fmt: "number", expected: r },
                { key: "th", label: "Angle θ (rad, use pi)", placeholder: "Exact multiple of pi", fmt: "number", expected: thF.val() * Math.PI }
              ],
              answerTex: `r = ${r}, \\quad \\theta = ${formatPiFracTex(deg, 180)}`,
              hint: `Combine $s = r\\theta$ and $A = \\frac{1}{2}r^2\\theta = \\frac{1}{2}rs$ to find $r = \\frac{2A}{s}$, then $\\theta = \\frac{s}{r}$.`,
              solution: `$r = \\frac{2A}{s} = ${r}$ and $\\theta = \\frac{s}{r} = ${formatPiFracTex(deg, 180)}$.`,
              docKey: "trig-unitcircle",
              workspaceLink: { mode: "trig", state: { deg, r } }
            });
          }
          if (variant === "angular_linear_speed") {
            // Slide 15 Ex 8: RPM -> exact angular speed (rad/min) & linear speed
            const rpm = pick([30, 45, 60, 90, 120]), r = pick([2, 3, 4, 5]);
            const omegaPi = 2 * rpm, vPi = 2 * rpm * r;
            return base({
              variant,
              prompt: `A wheel of radius $r = ${r}\\text{ m}$ rotates at $${rpm}\\text{ rpm}$. Find the exact **angular speed** $\\omega$ (in rad/min) and **linear speed** $v$ (in m/min) in terms of $\\pi$.`,
              promptClean: `A wheel ($r = ${r}\\text{ m}$) spins at $${rpm}\\text{ rpm}$. Find exact $\\omega$ (rad/min) and $v$ (m/min).`,
              inputType: "number",
              fields: [
                { key: "w", label: "Angular speed ω (rad/min)", placeholder: "Exact multiple of pi", fmt: "number", expected: omegaPi * Math.PI },
                { key: "v", label: "Linear speed v (m/min)", placeholder: "Exact multiple of pi", fmt: "number", expected: vPi * Math.PI }
              ],
              answerTex: `\\omega = ${omegaPi}\\pi\\text{ rad/min}, \\quad v = ${vPi}\\pi\\text{ m/min}`,
              hint: `Each revolution is $2\\pi$ rad, so $\\omega = 2\\pi \\cdot \\text{rpm}$ and $v = r\\omega$.`,
              solution: `$\\omega = ${rpm}(2\\pi) = ${omegaPi}\\pi$ rad/min, and $v = ${r}(${omegaPi}\\pi) = ${vPi}\\pi$ m/min.`,
              docKey: "trig-unitcircle",
              workspaceLink: { mode: "trig" }
            });
          }
          const r = pick([4, 6, 8, 10, 12, 15]), deg = pick([30, 45, 60, 120, 135, 150]);
          const coeffPi = new Frac(deg, 180).mul(r * r).div(2);
          const ansTex = formatPiFracTex(Number(coeffPi.n), Number(coeffPi.d));
          return base({
            variant,
            prompt: `A sector of radius $r = ${r}$ has central angle $\\theta = ${deg}^\\circ$. Find the exact **sector area** $A$.`,
            promptClean: `Find the exact area $A$ of a sector with $r = ${r}$ and $\\theta = ${deg}^\\circ$.`,
            inputType: "number",
            fields: [{ key: "ans", label: "Exact area (use pi)", placeholder: "Exact multiple of pi, e.g. a*pi/b", fmt: "number", expected: coeffPi.val() * Math.PI }],
            answerTex: ansTex,
            hint: `Convert $\\theta = ${deg}^\\circ$ to radians ($${formatPiFracTex(deg, 180)}$), then apply $A = \\frac{1}{2}r^2\\theta$.`,
            solution: `$A = \\frac{1}{2}(${r})^2\\left(${formatPiFracTex(deg, 180)}\\right) = ${ansTex}$.`,
            docKey: "trig-unitcircle",
            workspaceLink: { mode: "trig", state: { deg, r } }
          });
        }

        // EXTREME: Non-special radian reference angle (Slide 6 Ex 3e: -13pi/12), rad/s unit-conversion speed, or coterminal in [0, 2pi) for huge negative/positive fractions
        const variant = pick(["ref_nonspecial_rad", "coterm_rad_large", "speed_rad_sec"]);
        if (variant === "ref_nonspecial_rad") {
          const bank = [
            { num: -13, den: 12, refN: 1, refD: 12, quad: "QII" },
            { num: 19, den: 12, refN: 5, refD: 12, quad: "QIV" },
            { num: -23, den: 10, refN: 3, refD: 10, quad: "QIV" },
            { num: 31, den: 8, refN: 1, refD: 8, quad: "QIV" },
            { num: -17, den: 9, refN: 1, refD: 9, quad: "QI" },
            { num: 25, den: 7, refN: 3, refD: 7, quad: "QIV" }
          ];
          const it = pick(bank);
          const thTex = formatPiFracTex(it.num, it.den), refTex = formatPiFracTex(it.refN, it.refD);
          return base({
            variant,
            prompt: `Find the exact **reference angle** $\\theta'$ (in radians) for the non-special angle $\\theta = ${thTex}$.`,
            promptClean: `Find the exact reference angle $\\theta'$ for $\\theta = ${thTex}$.`,
            inputType: "number",
            fields: [{ key: "ans", label: "Reference angle (use pi)", placeholder: "Exact multiple of pi, e.g. a*pi/b", fmt: "number", expected: (it.refN * Math.PI) / it.refD }],
            answerTex: refTex,
            hint: `Reduce $\\theta$ modulo $2\\pi$ into $[0, 2\\pi)$, identify its quadrant (${it.quad}), and find the positive distance to $0, \\pi$, or $2\\pi$.`,
            solution: `Coterminal angle lies in ${it.quad}, at acute distance $${refTex}$ from the horizontal axis.`,
            docKey: "trig-unitcircle",
            workspaceLink: { mode: "trig" }
          });
        }
        if (variant === "speed_rad_sec") {
          // RPM -> rad/s and m/s!
          const rpm = pick([45, 75, 90, 150, 180]), r = pick([2, 3, 4, 6]);
          const wSec = new Frac(2 * rpm, 60), vSec = wSec.mul(r);
          return base({
            variant,
            prompt: `A turbine blade of radius $r = ${r}\\text{ m}$ spins at $${rpm}\\text{ rpm}$. Find the exact angular speed $\\omega$ in **rad/s** and tip linear speed $v$ in **m/s** (use $\\pi$).`,
            promptClean: `Radius $r = ${r}\\text{ m}$ spinning at $${rpm}\\text{ rpm}$: find exact $\\omega$ (rad/s) and $v$ (m/s).`,
            inputType: "number",
            fields: [
              { key: "w", label: "ω (rad/s, use pi)", placeholder: "Exact multiple of pi", fmt: "number", expected: wSec.val() * Math.PI },
              { key: "v", label: "v (m/s, use pi)", placeholder: "Exact multiple of pi", fmt: "number", expected: vSec.val() * Math.PI }
            ],
            answerTex: `\\omega = ${formatPiFracTex(Number(wSec.n), Number(wSec.d))}\\text{ rad/s}, \\quad v = ${formatPiFracTex(Number(vSec.n), Number(vSec.d))}\\text{ m/s}`,
            hint: `Convert minutes to seconds: $\\omega = \\frac{2\\pi \\cdot ${rpm}}{60}$ rad/s, then $v = r\\omega$.`,
            solution: `$\\omega = \\frac{${2 * rpm}\\pi}{60} = ${formatPiFracTex(Number(wSec.n), Number(wSec.d))}$ rad/s and $v = ${formatPiFracTex(Number(vSec.n), Number(vSec.d))}$ m/s.`,
            docKey: "trig-unitcircle",
            workspaceLink: { mode: "trig" }
          });
        }
        // Coterminal in [0, 2pi) for large negative/positive fraction
        const den = pick([3, 4, 6, 8, 12]), rem = pick([1, 5, 7, 11].filter((v) => v < 2 * den && igcd(v, den) === 1));
        const turns = pick([-3, -2, 2, 3, 4]);
        const num = rem + turns * 2 * den;
        const thTex = formatPiFracTex(num, den), ansTex = formatPiFracTex(rem, den);
        return base({
          variant,
          prompt: `Find the exact angle in $[0, 2\\pi)$ that is **coterminal** with $\\theta = ${thTex}$.`,
          promptClean: `Find the angle in $[0, 2\\pi)$ coterminal with $${thTex}$.`,
          inputType: "number",
          fields: [{ key: "ans", label: "Coterminal angle in [0, 2π)", placeholder: "Exact multiple of pi", fmt: "number", expected: (rem * Math.PI) / den }],
          answerTex: ansTex,
          hint: `Add or subtract multiples of $2\\pi = \\frac{${2 * den}\\pi}{${den}}$ until the numerator lies in $[0, ${2 * den})$.`,
          solution: `$${thTex} ${turns > 0 ? `- ${turns}(2\\pi)` : `+ ${-turns}(2\\pi)`} = ${ansTex}$.`,
          docKey: "trig-unitcircle",
          workspaceLink: { mode: "trig" }
        });
      }

      case "c5_unit": {
        if (diff === "easy") {
          const variant = pick(["uc_basic", "rt_tri_pyth", "uc_combo_slide7"]);
          if (variant === "rt_tri_pyth") {
            // §5.2 Slide 4 Ex 1: right triangle legs -> sin and tan of smaller/larger angle
            const [a, b, c] = pick([[3, 4, 5], [5, 12, 13], [8, 15, 17], [7, 24, 25]]);
            const sinF = new Frac(a, c), tanF = new Frac(a, b);
            return base({
              variant,
              prompt: `A right triangle has legs of length $${a}$ and $${b}$. For the **smaller** acute angle $\\theta$, find exact values of $\\sin\\theta$ and $\\tan\\theta$.`,
              promptClean: `Right triangle with legs $${a}$ and $${b}$: find $\\sin\\theta$ and $\\tan\\theta$ for the smaller acute angle $\\theta$.`,
              inputType: "number",
              fields: [
                { key: "s", label: "sin(θ)", placeholder: "Exact fraction", fmt: "number", expected: sinF.val() },
                { key: "t", label: "tan(θ)", placeholder: "Exact fraction", fmt: "number", expected: tanF.val() }
              ],
              answerTex: `\\sin\\theta = ${sinF.tex()}, \\quad \\tan\\theta = ${tanF.tex()}`,
              hint: `The smaller angle is opposite the shorter leg ($${a}$). Find hypotenuse $c = \\sqrt{${a}^2 + ${b}^2} = ${c}$.`,
              solution: `Hypotenuse $c = ${c}$, opposite $= ${a}$, adjacent $= ${b} \\implies \\sin\\theta = ${sinF.tex()},\\; \\tan\\theta = ${tanF.tex()}$.`,
              docKey: "trig-unitcircle",
              workspaceLink: { mode: "trig" }
            });
          }
          if (variant === "uc_combo_slide7") {
            const bank = [
              { expr: "\\tan 60^\\circ - \\tan 30^\\circ", val: Math.sqrt(3) - 1 / Math.sqrt(3), tex: "\\frac{2\\sqrt{3}}{3}", why: "$\\sqrt{3} - \\frac{\\sqrt{3}}{3} = \\frac{2\\sqrt{3}}{3}$" },
              { expr: "2\\sin\\frac{\\pi}{3}\\cos\\frac{\\pi}{3}", val: Math.sqrt(3) / 2, tex: "\\frac{\\sqrt{3}}{2}", why: "$2\\left(\\frac{\\sqrt{3}}{2}\\right)\\left(\\frac{1}{2}\\right) = \\frac{\\sqrt{3}}{2}$" },
              { expr: "\\sin^2\\frac{\\pi}{4} + \\cos\\frac{\\pi}{3}", val: 1, tex: "1", why: "$\\frac{1}{2} + \\frac{1}{2} = 1$" },
              { expr: "\\sec 60^\\circ + \\csc 30^\\circ", val: 4, tex: "4", why: "$2 + 2 = 4$" }
            ];
            const it = pick(bank);
            return base({
              variant,
              prompt: `Evaluate the exact trigonometric expression: $$${it.expr}$$`,
              promptClean: `Evaluate $${it.expr}$ exactly.`,
              inputType: "number",
              fields: [{ key: "ans", label: "Exact value", placeholder: "Exact integer, fraction, or radical", fmt: "number", expected: it.val }],
              answerTex: it.tex,
              hint: `Substitute each special-angle value from the $30^\\circ\\text{–}60^\\circ\\text{–}90^\\circ$ or $45^\\circ\\text{–}45^\\circ\\text{–}90^\\circ$ triangle.`,
              solution: `${it.why}.`,
              docKey: "trig-unitcircle",
              workspaceLink: { mode: "trig" }
            });
          }
          const deg = pick([30, 45, 60, 90, 120, 135, 150]), fn = pick(["sin", "cos", "tan"]);
          const u = analyzeUnitCircle(deg);
          const ansT = u.vals[fn], isUndef = ansT === "\\text{undefined}";
          const numVal = isUndef ? "undefined" : (fn === "sin" ? Math.sin(u.rad) : fn === "cos" ? Math.cos(u.rad) : Math.tan(u.rad));
          return base({
            variant,
            prompt: `Evaluate the exact trigonometric value: $$\\${fn}\\left(${u.radTex}\\right)$$`,
            promptClean: `Evaluate $\\${fn}\\left(${u.radTex}\\right)$ exactly.`,
            inputType: "number",
            allowUndefined: true,
            fields: [{ key: "ans", label: "Exact value (or 'undefined')", placeholder: "Exact radical/fraction or 'undefined'", fmt: "number", expected: numVal }],
            answerTex: ansT,
            hint: `Locate $${u.radTex}$ in ${u.quadrant} with reference angle $${u.refRadTex}$.`,
            solution: `$\\${fn}\\left(${u.radTex}\\right) = ${ansT}$.`,
            docKey: "trig-unitcircle",
            workspaceLink: { mode: "trig", state: { deg } }
          });
        }

        if (diff === "normal") {
          const variant = pick(["uc_all6", "terminal_pt", "given_ratio_pyth"]);
          if (variant === "terminal_pt") {
            // §5.3 Slide 4 Ex 1 & Suggested Ex 21: terminal point P(x, y)
            const [a, b, r] = pick([[3, 4, 5], [5, 12, 13], [8, 15, 17], [4, 3, 5]]);
            const x = a * pick([-1, 1]), y = b * pick([-1, 1]);
            const sinF = new Frac(y, r), cosF = new Frac(x, r), tanF = new Frac(y, x);
            return base({
              variant,
              prompt: `The point $P(${x}, ${y})$ lies on the terminal side of angle $\\theta$ in standard position. Find exact values of $\\sin\\theta$, $\\cos\\theta$, and $\\tan\\theta$.`,
              promptClean: `Terminal point $P(${x}, ${y})$: find exact $\\sin\\theta$, $\\cos\\theta$, $\\tan\\theta$.`,
              inputType: "number",
              fields: [
                { key: "s", label: "sin(θ)", placeholder: "Exact fraction", fmt: "number", expected: sinF.val() },
                { key: "c", label: "cos(θ)", placeholder: "Exact fraction", fmt: "number", expected: cosF.val() },
                { key: "t", label: "tan(θ)", placeholder: "Exact fraction", fmt: "number", expected: tanF.val() }
              ],
              answerTex: `\\sin\\theta = ${sinF.tex()},\\; \\cos\\theta = ${cosF.tex()},\\; \\tan\\theta = ${tanF.tex()}`,
              hint: `Compute $r = \\sqrt{x^2 + y^2} = ${r} > 0$, then $\\sin\\theta = y/r$, $\\cos\\theta = x/r$, $\\tan\\theta = y/x$.`,
              solution: `$r = ${r} \\implies \\sin\\theta = ${sinF.tex()},\\; \\cos\\theta = ${cosF.tex()},\\; \\tan\\theta = ${tanF.tex()}$.`,
              docKey: "trig-unitcircle",
              workspaceLink: { mode: "trig" }
            });
          }
          if (variant === "given_ratio_pyth") {
            // §5.3 Slide 9 Ex 6-7: given sin or cos + sign/quadrant -> find other two
            const [p, q, r] = pick([[3, 4, 5], [4, 3, 5], [5, 12, 13], [12, 5, 13], [8, 15, 17]]);
            const quad = pick([2, 3, 4]);
            const sgnS = (quad === 1 || quad === 2) ? 1 : -1;
            const sgnC = (quad === 1 || quad === 4) ? 1 : -1;
            const sinF = new Frac(sgnS * p, r), cosF = new Frac(sgnC * q, r), tanF = sinF.div(cosF);
            return base({
              variant,
              prompt: `Given $\\sin\\theta = ${sinF.tex()}$ with $\\cos\\theta ${sgnC > 0 ? "> 0" : "< 0"}$, find exact values of $\\cos\\theta$ and $\\tan\\theta$.`,
              promptClean: `If $\\sin\\theta = ${sinF.tex()}$ and $\\cos\\theta ${sgnC > 0 ? "> 0" : "< 0"}$, find $\\cos\\theta$ and $\\tan\\theta$.`,
              inputType: "number",
              fields: [
                { key: "c", label: "cos(θ)", placeholder: "Exact fraction", fmt: "number", expected: cosF.val() },
                { key: "t", label: "tan(θ)", placeholder: "Exact fraction", fmt: "number", expected: tanF.val() }
              ],
              answerTex: `\\cos\\theta = ${cosF.tex()}, \\quad \\tan\\theta = ${tanF.tex()}`,
              hint: `$\\theta$ lies in Quadrant ${quad}. Use $\\cos^2\\theta = 1 - \\sin^2\\theta$ with the proper quadrant sign.`,
              solution: `In Q${quad}, $\\cos\\theta = ${cosF.tex()}$ and $\\tan\\theta = \\frac{\\sin\\theta}{\\cos\\theta} = ${tanF.tex()}$.`,
              docKey: "trig-unitcircle",
              workspaceLink: { mode: "trig" }
            });
          }
          const deg = pick([135, 180, 210, 225, 240, 270, 300, 315, 330]);
          const fn = pick(["sin", "cos", "tan", "sec", "csc", "cot"]);
          const u = analyzeUnitCircle(deg);
          const ansT = u.vals[fn], isUndef = ansT === "\\text{undefined}";
          const numVal = isUndef ? "undefined" : (
            fn === "sin" ? Math.sin(u.rad) : fn === "cos" ? Math.cos(u.rad)
              : fn === "tan" ? Math.tan(u.rad) : fn === "sec" ? 1 / Math.cos(u.rad)
                : fn === "csc" ? 1 / Math.sin(u.rad) : Math.cos(u.rad) / Math.sin(u.rad)
          );
          return base({
            variant,
            prompt: `Evaluate the exact trigonometric value (or type \`undefined\`): $$\\${fn}\\left(${u.radTex}\\right)$$`,
            promptClean: `Evaluate $\\${fn}\\left(${u.radTex}\\right)$ (or write undefined).`,
            inputType: "number",
            allowUndefined: true,
            fields: [{ key: "ans", label: "Exact value (or 'undefined')", placeholder: "Exact radical/fraction or 'undefined'", fmt: "number", expected: numVal }],
            answerTex: ansT,
            hint: `Use reference angle $${u.refRadTex}$ in ${u.quadrant} and apply ASTC sign.`,
            solution: `$\\${fn}\\left(${u.radTex}\\right) = ${ansT}$.`,
            docKey: "trig-unitcircle",
            workspaceLink: { mode: "trig", state: { deg } }
          });
        }

        if (diff === "hard") {
          const variant = pick(["uc_large_neg", "given_ratio_rad", "find_two_angles_slide11"]);
          if (variant === "given_ratio_rad") {
            // Suggested Ex 24-25: non-Pythagorean sin/cos with radical answer!
            const [p, r, rem] = pick([[4, 7, 33], [2, 5, 21], [3, 7, 40], [5, 8, 39], [2, 7, 45]]);
            const quad = pick([2, 3, 4]);
            const sgnS = (quad === 1 || quad === 2) ? 1 : -1;
            const sgnC = (quad === 1 || quad === 4) ? 1 : -1;
            const { out, rem: radInner } = simplifyRadParts(rem);
            const radT = out === 1 ? `\\sqrt{${radInner}}` : `${out}\\sqrt{${radInner}}`;
            const sinF = new Frac(sgnS * p, r);
            const cosVal = (sgnC * Math.sqrt(rem)) / r;
            const cosTex = `${sgnC < 0 ? "-" : ""}\\frac{${radT}}{${r}}`;
            const tanVal = (sgnS * p) / (sgnC * Math.sqrt(rem));
            const tanSign = (sgnS * sgnC) < 0 ? "-" : "";
            return base({
              variant,
              prompt: `Given $\\sin\\theta = ${sinF.tex()}$ for $\\theta$ in **Quadrant ${quad}**, find exact values of $\\cos\\theta$ and $\\tan\\theta$.`,
              promptClean: `If $\\sin\\theta = ${sinF.tex()}$ in Q${quad}, find exact $\\cos\\theta$ and $\\tan\\theta$.`,
              inputType: "number",
              fields: [
                { key: "c", label: "cos(θ) (use sqrt)", placeholder: "Exact radical fraction", fmt: "number", expected: cosVal },
                { key: "t", label: "tan(θ) (use sqrt)", placeholder: "Exact radical fraction", fmt: "number", expected: tanVal }
              ],
              answerTex: `\\cos\\theta = ${cosTex}, \\quad \\tan\\theta = ${tanSign}\\frac{${p}}{${radT}}`,
              hint: `Compute $|\\cos\\theta| = \\frac{\\sqrt{${r}^2 - ${p}^2}}{${r}} = \\frac{${radT}}{${r}}$ and affix Quadrant ${quad} signs.`,
              solution: `In Q${quad}, $\\cos\\theta = ${cosTex}$ and $\\tan\\theta = ${tanSign}\\frac{${p}}{${radT}}$.`,
              docKey: "trig-unitcircle",
              workspaceLink: { mode: "trig" }
            });
          }
          if (variant === "find_two_angles_slide11") {
            // §5.3 Slide 11 Ex 9: find two angles in [0, 2pi)
            const bank = [
              { eq: "\\cot\\theta = -\\frac{\\sqrt{3}}{3}", ans: [(2 * Math.PI) / 3, (5 * Math.PI) / 3], tex: "\\left\\{\\frac{2\\pi}{3},\\; \\frac{5\\pi}{3}\\right\\}" },
              { eq: "\\csc\\theta = 2", ans: [Math.PI / 6, (5 * Math.PI) / 6], tex: "\\left\\{\\frac{\\pi}{6},\\; \\frac{5\\pi}{6}\\right\\}" },
              { eq: "\\sec\\theta = -\\sqrt{2}", ans: [(3 * Math.PI) / 4, (5 * Math.PI) / 4], tex: "\\left\\{\\frac{3\\pi}{4},\\; \\frac{5\\pi}{4}\\right\\}" },
              { eq: "\\csc\\theta = -\\frac{2\\sqrt{3}}{3}", ans: [(4 * Math.PI) / 3, (5 * Math.PI) / 3], tex: "\\left\\{\\frac{4\\pi}{3},\\; \\frac{5\\pi}{3}\\right\\}" },
              { eq: "\\sec\\theta = 2", ans: [Math.PI / 3, (5 * Math.PI) / 3], tex: "\\left\\{\\frac{\\pi}{3},\\; \\frac{5\\pi}{3}\\right\\}" }
            ];
            const it = pick(bank);
            return base({
              variant,
              prompt: `Find the two exact angles $\\theta \\in [0, 2\\pi)$ satisfying $${it.eq}$.`,
              promptClean: `Find both $\\theta \\in [0, 2\\pi)$ satisfying $${it.eq}$.`,
              inputType: "set",
              fields: [{ key: "ans", label: "Angles in [0, 2π) (use pi)", placeholder: "Comma-separated multiples of pi", fmt: "set", expected: it.ans }],
              answerTex: it.tex,
              hint: `Invert the reciprocal function into $\\sin, \\cos$, or $\\tan$, then find both matching quadrants on $[0, 2\\pi)$.`,
              solution: `The two matching angles in $[0, 2\\pi)$ are $${it.tex}$.`,
              docKey: "trig-unitcircle",
              workspaceLink: { mode: "trig" }
            });
          }
          const deg = pick([-510, -210, -120, 420, 480, 510, 690, 810, 2025, -900]);
          const fn = pick(["sin", "cos", "tan", "sec", "csc", "cot"]);
          const u = analyzeUnitCircle(deg);
          const ansT = u.vals[fn], isUndef = ansT === "\\text{undefined}";
          const numVal = isUndef ? "undefined" : (
            fn === "sin" ? Math.sin(u.rad) : fn === "cos" ? Math.cos(u.rad)
              : fn === "tan" ? Math.tan(u.rad) : fn === "sec" ? 1 / Math.cos(u.rad)
                : fn === "csc" ? 1 / Math.sin(u.rad) : Math.cos(u.rad) / Math.sin(u.rad)
          );
          return base({
            variant,
            prompt: `Evaluate the exact value (or type \`undefined\`): $$\\${fn}\\left(${Math.random() < 0.5 ? `${deg}^\\circ` : u.radTex}\\right)$$`,
            promptClean: `Evaluate $\\${fn}(${deg}^\\circ)$ exactly (or write undefined).`,
            inputType: "number",
            allowUndefined: true,
            fields: [{ key: "ans", label: "Exact value (or 'undefined')", placeholder: "Exact radical/fraction or 'undefined'", fmt: "number", expected: numVal }],
            answerTex: ansT,
            hint: `Reduce modulo $360^\\circ$ (or $2\\pi$) to coterminal $${u.cotermDeg}^\\circ$ (${u.quadrant}, ref $${u.refDeg}^\\circ$).`,
            solution: `Coterminal angle is $${u.cotermDeg}^\\circ$ (${u.quadrant}), giving $${ansT}$.`,
            docKey: "trig-unitcircle",
            workspaceLink: { mode: "trig", state: { deg } }
          });
        }

        // EXTREME: §5.4 Slide 22 Ex 6 (multi-term period/Pythagorean), §5.4 Slide 14 Ex 1 (radical unit-circle point), or given tan in Q2/3/4 -> sin, cos
        const variant = pick(["uc_ident_slide22", "uc_radical_pt", "given_tan_quad"]);
        if (variant === "uc_ident_slide22") {
          const bank = [
            { expr: "\\cos^2\\!\\left(-\\frac{\\pi}{6}\\right) - \\sin^2\\!\\left(\\frac{11\\pi}{6}\\right)", val: 0.5, tex: "\\frac{1}{2}", why: "$\\left(\\frac{\\sqrt{3}}{2}\\right)^2 - \\left(-\\frac{1}{2}\\right)^2 = \\frac{3}{4} - \\frac{1}{4} = \\frac{1}{2}$" },
            { expr: "\\sec^2\\!\\left(\\theta + \\frac{9\\pi}{4}\\right) - \\tan^2\\!\\left(\\theta + \\frac{\\pi}{4}\\right)", val: 1, tex: "1", why: "By period $2\\pi$, $\\sec^2(\\theta + \\frac{\\pi}{4}) - \\tan^2(\\theta + \\frac{\\pi}{4}) = 1$" },
            { expr: "\\sin^2(\\theta + 2\\pi) + \\cos^2(\\theta - 4\\pi)", val: 1, tex: "1", why: "By period $2\\pi$, $\\sin^2\\theta + \\cos^2\\theta = 1$" },
            { expr: "\\sec\\!\\left(-\\frac{5\\pi}{3}\\right) + \\csc\\!\\left(\\frac{7\\pi}{6}\\right)", val: 0, tex: "0", why: "$2 + (-2) = 0$" },
            { expr: "\\tan\\!\\left(\\frac{13\\pi}{3}\\right)\\cdot\\cot\\!\\left(-\\frac{5\\pi}{6}\\right)", val: 3, tex: "3", why: "$(\\sqrt{3})(\\sqrt{3}) = 3$" }
          ];
          const it = pick(bank);
          return base({
            variant,
            prompt: `Simplify and evaluate exactly using periodicity, even/odd, and Pythagorean identities: $$${it.expr}$$`,
            promptClean: `Evaluate $${it.expr}$ exactly.`,
            inputType: "number",
            fields: [{ key: "ans", label: "Exact value", placeholder: "Exact integer, fraction, or radical", fmt: "number", expected: it.val }],
            answerTex: it.tex,
            hint: `Use periodicity ($2\\pi$ for $\\sin/\\cos/\\sec/\\csc$, $\\pi$ for $\\tan/\\cot$) and Pythagorean identities before computing.`,
            solution: `${it.why}.`,
            docKey: "trig-unitcircle",
            workspaceLink: { mode: "trig" }
          });
        }
        if (variant === "uc_radical_pt") {
          // §5.4 Slide 14 Ex 1: P(-2/3, -sqrt(5)/3) on unit circle -> find sec t and cot t
          const [a, den, rem] = pick([[2, 3, 5], [1, 3, 8], [2, 5, 21], [3, 5, 16], [1, 4, 15]]);
          if (Number.isInteger(Math.sqrt(rem))) return generateQuestion("c5_unit", diff);
          const sx = pick([-1, 1]), sy = pick([-1, 1]);
          const { out, rem: ri } = simplifyRadParts(rem);
          const radT = out === 1 ? `\\sqrt{${ri}}` : `${out}\\sqrt{${ri}}`;
          const xT = new Frac(sx * a, den).tex();
          const yT = `${sy < 0 ? "-" : ""}\\frac{${radT}}{${den}}`;
          const secF = new Frac(den, sx * a);
          const cotVal = (sx * a) / (sy * Math.sqrt(rem));
          const cotSign = (sx * sy) < 0 ? "-" : "";
          return base({
            variant,
            prompt: `The real number $t$ corresponds to the unit-circle point $P\\!\\left(${xT},\\; ${yT}\\right)$. Find exact values of $\\sec t$ and $\\cot t$.`,
            promptClean: `Unit-circle point $P\\!\\left(${xT}, ${yT}\\right)$: find exact $\\sec t$ and $\\cot t$.`,
            inputType: "number",
            fields: [
              { key: "sec", label: "sec(t)", placeholder: "Exact fraction", fmt: "number", expected: secF.val() },
              { key: "cot", label: "cot(t) (use sqrt)", placeholder: "Exact radical fraction", fmt: "number", expected: cotVal }
            ],
            answerTex: `\\sec t = ${secF.tex()}, \\quad \\cot t = ${cotSign}\\frac{${a}}{${radT}}`,
            hint: `On the unit circle, $\\sec t = 1/x$ and $\\cot t = x/y$.`,
            solution: `$\\sec t = \\frac{1}{${xT}} = ${secF.tex()}$ and $\\cot t = \\frac{x}{y} = ${cotSign}\\frac{${a}}{${radT}}$.`,
            docKey: "trig-unitcircle",
            workspaceLink: { mode: "trig" }
          });
        }
        // given_tan_quad: given tan(theta) = ±p/q in Q2/Q3/Q4 -> find sin & cos
        const [p, q, r] = pick([[3, 4, 5], [5, 12, 13], [8, 15, 17], [2, 3, Math.sqrt(13)]]);
        const quad = pick([2, 3, 4]);
        const sgnS = quad === 2 ? 1 : -1, sgnC = quad === 4 ? 1 : -1;
        const tanF = new Frac(sgnS * sgnC * p, q);
        const sVal = (sgnS * p) / r, cVal = (sgnC * q) / r;
        const rIsInt = Number.isInteger(r);
        const sTex = rIsInt ? new Frac(sgnS * p, r).tex() : `${sgnS < 0 ? "-" : ""}\\frac{${p}}{\\sqrt{${p * p + q * q}}}`;
        const cTex = rIsInt ? new Frac(sgnC * q, r).tex() : `${sgnC < 0 ? "-" : ""}\\frac{${q}}{\\sqrt{${p * p + q * q}}}`;
        return base({
          variant,
          prompt: `Given $\\tan\\theta = ${tanF.tex()}$ with $\\theta$ in **Quadrant ${quad}**, find exact values of $\\sin\\theta$ and $\\cos\\theta$.`,
          promptClean: `If $\\tan\\theta = ${tanF.tex()}$ in Q${quad}, find exact $\\sin\\theta$ and $\\cos\\theta$.`,
          inputType: "number",
          fields: [
            { key: "s", label: "sin(θ)", placeholder: "Exact fraction or radical", fmt: "number", expected: sVal },
            { key: "c", label: "cos(θ)", placeholder: "Exact fraction or radical", fmt: "number", expected: cVal }
          ],
          answerTex: `\\sin\\theta = ${sTex}, \\quad \\cos\\theta = ${cTex}`,
          hint: `Build a reference triangle with opposite $${p}$, adjacent $${q}$, hypotenuse $\\sqrt{${p * p + q * q}}$, then apply Quadrant ${quad} signs.`,
          solution: `In Q${quad}, $\\sin\\theta = ${sTex}$ and $\\cos\\theta = ${cTex}$.`,
          docKey: "trig-unitcircle",
          workspaceLink: { mode: "trig" }
        });
      }

      case "c5_waves": {
        if (diff === "easy") {
          const variant = pick(["wave_amp_per", "wave_range_shift", "tan_period_easy"]);
          if (variant === "wave_range_shift") {
            const A = pick([-4, -3, -2, 2, 3, 5]), D = randNZ(-5, 6), fn = pick(["sin", "cos"]);
            const lo = D - Math.abs(A), hi = D + Math.abs(A);
            const dPart = D < 0 ? `- ${Math.abs(D)}` : `+ ${D}`;
            return base({
              variant,
              prompt: `Find the **range** of $y = ${A}\\${fn}(x) ${dPart}$ in interval notation.`,
              promptClean: `Write the range of $y = ${A}\\${fn}(x) ${dPart}$ in interval notation.`,
              inputType: "interval",
              fields: [{ key: "ans", label: "Range (interval notation)", placeholder: "Interval notation, e.g. [a, b]", fmt: "interval", expected: `[${lo}, ${hi}]` }],
              answerTex: `[${lo},\\; ${hi}]`,
              hint: `Range of $A\\${fn}(x) + D$ is $[D - |A|,\\; D + |A|]$.`,
              solution: `$[${D} - ${Math.abs(A)},\\; ${D} + ${Math.abs(A)}] = [${lo},\\; ${hi}]$.`,
              docKey: "trig-graphs",
              workspaceLink: { mode: "trig", state: { tab: "wave", fn, A, B: "1", C: 0, D } }
            });
          }
          if (variant === "tan_period_easy") {
            // §5.6: period of tan(Bx) or cot(Bx) is pi/|B|, NOT 2pi/|B|!
            const A = pick([2, 3, -2, -4]), B = pick([2, 3, 4, new Frac(1, 2), new Frac(1, 3)]);
            const bF = Frac.of(B), fn = pick(["tan", "cot"]);
            const per = Frac.of(1).div(bF);
            const perTex = formatPiFracTex(Number(per.n), Number(per.d));
            return base({
              variant,
              prompt: `Find the exact **period** $T$ of $y = ${A}\\${fn}\\left(${bF.tex()}x\\right)$.`,
              promptClean: `Find the period of $y = ${A}\\${fn}\\left(${bF.tex()}x\\right)$.`,
              inputType: "number",
              fields: [{ key: "ans", label: "Period T (use pi)", placeholder: "Exact multiple of pi", fmt: "number", expected: per.val() * Math.PI }],
              answerTex: `T = ${perTex}`,
              hint: `For $\\tan(Bx)$ and $\\cot(Bx)$, the fundamental period is $T = \\frac{\\pi}{|B|}$ (not $\\frac{2\\pi}{|B|}$!).`,
              solution: `$T = \\frac{\\pi}{${bF.tex()}} = ${perTex}$.`,
              docKey: "trig-graphs",
              workspaceLink: { mode: "trig" }
            });
          }
          const A = pick([-4, -3, -2, 2, 3, 4, 5]), B = pick([2, 3, 4, 5]), fn = pick(["sin", "cos"]);
          const per = new Frac(2, B), perTex = formatPiFracTex(Number(per.n), Number(per.d));
          return base({
            variant,
            prompt: `For $y = ${A}\\${fn}(${B}x)$, find the **amplitude** and **period**.`,
            promptClean: `Identify the amplitude and period of $y = ${A}\\${fn}(${B}x)$.`,
            inputType: "number",
            fields: [
              { key: "amp", label: "Amplitude |A|", placeholder: "Positive number", fmt: "number", expected: Math.abs(A) },
              { key: "per", label: "Period (use pi)", placeholder: "Exact multiple of pi", fmt: "number", expected: per.val() * Math.PI }
            ],
            answerTex: `\\text{Amplitude} = ${Math.abs(A)}, \\quad T = ${perTex}`,
            hint: `Amplitude is $|A|$ (always positive) and period is $T = \\frac{2\\pi}{|B|}$.`,
            solution: `$|A| = ${Math.abs(A)}$ and $T = \\frac{2\\pi}{${B}} = ${perTex}$.`,
            docKey: "trig-graphs",
            workspaceLink: { mode: "trig", state: { tab: "wave", fn, A, B: String(B), C: 0, D: 0 } }
          });
        }

        if (diff === "normal") {
          const variant = pick(["wave_pi_B_rational_T", "wave_phase_shift", "wave_frac_B"]);
          if (variant === "wave_pi_B_rational_T") {
            // y = A cos((p*pi/q) x) -> rational period 2q/p (pi cancels!)
            const A = pick([-5, -3, 2, 4]), p = pick([1, 2, 3]), q = pick([2, 3, 4, 5]);
            if (p === q) return generateQuestion("c5_waves", diff);
            const fn = pick(["sin", "cos"]);
            const per = new Frac(2 * q, p);
            const bTex = formatPiFracTex(p, q);
            return base({
              variant,
              prompt: `Find the **amplitude** and exact **period** of $y = ${A}\\${fn}\\left(${bTex}x\\right)$.`,
              promptClean: `Find the amplitude and period of $y = ${A}\\${fn}\\left(${bTex}x\\right)$.`,
              inputType: "number",
              fields: [
                { key: "amp", label: "Amplitude |A|", placeholder: "Positive number", fmt: "number", expected: Math.abs(A) },
                { key: "per", label: "Period T", placeholder: "Exact integer or fraction", fmt: "number", expected: per.val() }
              ],
              answerTex: `\\text{Amplitude} = ${Math.abs(A)}, \\quad T = ${per.tex()}`,
              hint: `Compute $T = \\frac{2\\pi}{|B|}$ — notice the $\\pi$ factors cancel cleanly!`,
              solution: `$|A| = ${Math.abs(A)}$ and $T = \\frac{2\\pi}{${bTex}} = ${per.tex()}$.`,
              docKey: "trig-graphs",
              workspaceLink: { mode: "trig" }
            });
          }
          if (variant === "wave_phase_shift") {
            // Suggested Ex 30: y = A cos(Bx + C) -> period and signed phase shift -C/B
            const A = pick([-3, -2, 2, 3, 4]), B = pick([2, 3, 4]), fn = pick(["sin", "cos"]);
            const cNum = pick([-1, 1, -2, 2, -3, 3]), cDen = pick([2, 3, 4]);
            const cF = new Frac(cNum, cDen);
            const shiftF = cF.neg().div(B);
            const perF = new Frac(2, B);
            const cTex = formatPiFracTex(Math.abs(Number(cF.n)), Number(cF.d));
            const inside = `${B}x ${cF.isNeg() ? `- ${cTex}` : `+ ${cTex}`}`;
            return base({
              variant,
              prompt: `For $y = ${A}\\${fn}\\left(${inside}\\right)$, find the exact **period** $T$ and **phase shift** $\\phi = -C/B$ (negative = left, positive = right).`,
              promptClean: `Find the period $T$ and phase shift $\\phi = -C/B$ of $y = ${A}\\${fn}\\left(${inside}\\right)$.`,
              inputType: "number",
              fields: [
                { key: "per", label: "Period T (use pi)", placeholder: "Exact multiple of pi", fmt: "number", expected: perF.val() * Math.PI },
                { key: "ph", label: "Phase shift (use pi)", placeholder: "Signed multiple of pi", fmt: "number", expected: shiftF.val() * Math.PI }
              ],
              answerTex: `T = ${formatPiFracTex(Number(perF.n), Number(perF.d))}, \\quad \\phi = ${formatPiFracTex(Number(shiftF.n), Number(shiftF.d))}`,
              hint: `Factor out $${B}$ inside: $${B}\\left(x ${cF.isNeg() ? "-" : "+"} ${formatPiFracTex(Math.abs(Number(shiftF.n)), Number(shiftF.d))}\\right)$ (or set $${inside} = 0$).`,
              solution: `$T = \\frac{2\\pi}{${B}} = ${formatPiFracTex(Number(perF.n), Number(perF.d))}$ and phase shift is $${formatPiFracTex(Number(shiftF.n), Number(shiftF.d))}$.`,
              docKey: "trig-graphs",
              workspaceLink: { mode: "trig" }
            });
          }
          const A = pick([-4, -3, 2, 3, 5]), bF = pick([new Frac(1, 2), new Frac(2, 3), new Frac(3, 2), new Frac(3, 4)]);
          const fn = pick(["sin", "cos"]), per = Frac.of(2).div(bF);
          const perTex = formatPiFracTex(Number(per.n), Number(per.d));
          return base({
            variant,
            prompt: `For $y = ${A}\\${fn}\\left(${bF.tex()}x\\right)$, find the **amplitude** and **period**.`,
            promptClean: `Find the amplitude and period of $y = ${A}\\${fn}\\left(${bF.tex()}x\\right)$.`,
            inputType: "number",
            fields: [
              { key: "amp", label: "Amplitude |A|", placeholder: "Positive number", fmt: "number", expected: Math.abs(A) },
              { key: "per", label: "Period T (use pi)", placeholder: "Exact multiple of pi", fmt: "number", expected: per.val() * Math.PI }
            ],
            answerTex: `\\text{Amplitude} = ${Math.abs(A)}, \\quad T = ${perTex}`,
            hint: `Divide $2\\pi$ by the fraction $${bF.tex()}$ (multiply by its reciprocal).`,
            solution: `$|A| = ${Math.abs(A)}$ and $T = \\frac{2\\pi}{${bF.tex()}} = ${perTex}$.`,
            docKey: "trig-graphs",
            workspaceLink: { mode: "trig", state: { tab: "wave", fn, A, B: bF.str(), C: 0, D: 0 } }
          });
        }

        if (diff === "hard") {
          const variant = pick(["wave_full_3param", "tan_first_va", "wave_first_max"]);
          if (variant === "tan_first_va") {
            // §5.6 Slide 12 Ex 3-4: y = A tan(Bx) or cot(x + pi/4) + D -> period and smallest positive VA!
            const isTan = Math.random() < 0.5;
            if (isTan) {
              const B = pick([2, 3, 4, new Frac(1, 2), new Frac(2, 3)]);
              const bF = Frac.of(B), per = Frac.of(1).div(bF), va = new Frac(1, 2).div(bF);
              return base({
                variant,
                prompt: `For $y = 3\\tan\\left(${bF.tex()}x\\right)$, find the exact **period** $T$ and the **smallest positive vertical asymptote** $x > 0$.`,
                promptClean: `Find period $T$ and smallest positive VA $x > 0$ of $y = 3\\tan\\left(${bF.tex()}x\\right)$.`,
                inputType: "number",
                fields: [
                  { key: "per", label: "Period T (use pi)", placeholder: "Exact multiple of pi", fmt: "number", expected: per.val() * Math.PI },
                  { key: "va", label: "Smallest positive VA (use pi)", placeholder: "Exact multiple of pi", fmt: "number", expected: va.val() * Math.PI }
                ],
                answerTex: `T = ${formatPiFracTex(Number(per.n), Number(per.d))}, \\quad x = ${formatPiFracTex(Number(va.n), Number(va.d))}`,
                hint: `$\\tan(u)$ has its first positive VA at $u = \\frac{\\pi}{2}$. Solve $${bF.tex()}x = \\frac{\\pi}{2}$.`,
                solution: `$T = \\frac{\\pi}{${bF.tex()}} = ${formatPiFracTex(Number(per.n), Number(per.d))}$, and VA at $${bF.tex()}x = \\frac{\\pi}{2} \\implies x = ${formatPiFracTex(Number(va.n), Number(va.d))}$.`,
                docKey: "trig-graphs",
                workspaceLink: { mode: "trig" }
              });
            }
            const shiftD = pick([3, 4, 6]); // cot(x + pi/shiftD) + 2 -> first positive VA at x + pi/d = pi => x = (d-1)pi/d
            const vaF = new Frac(shiftD - 1, shiftD);
            return base({
              variant,
              prompt: `For $y = \\cot\\!\\left(x + \\dfrac{\\pi}{${shiftD}}\\right) + 2$, find the exact **period** $T$ and the **smallest positive vertical asymptote** $x > 0$.`,
              promptClean: `Find period $T$ and smallest positive VA $x > 0$ of $y = \\cot\\left(x + \\frac{\\pi}{${shiftD}}\\right) + 2$.`,
              inputType: "number",
              fields: [
                { key: "per", label: "Period T (use pi)", placeholder: "Exact multiple of pi", fmt: "number", expected: Math.PI },
                { key: "va", label: "Smallest positive VA (use pi)", placeholder: "Exact multiple of pi", fmt: "number", expected: vaF.val() * Math.PI }
              ],
              answerTex: `T = \\pi, \\quad x = ${formatPiFracTex(shiftD - 1, shiftD)}`,
              hint: `$\\cot(u)$ has vertical asymptotes at $u = n\\pi$. Set $x + \\frac{\\pi}{${shiftD}} = \\pi$ for the first positive VA.`,
              solution: `$T = \\pi$, and $x + \\frac{\\pi}{${shiftD}} = \\pi \\implies x = ${formatPiFracTex(shiftD - 1, shiftD)}$.`,
              docKey: "trig-graphs",
              workspaceLink: { mode: "trig" }
            });
          }
          if (variant === "wave_first_max") {
            // Smallest x in [0, T) where y = A sin(Bx) or A cos(Bx) reaches its MAXIMUM (negative A flips max <-> min!)
            const A = pick([-4, -3, -2, 2, 3, 5]), B = pick([2, 3, 4]), fn = pick(["sin", "cos"]);
            // sin max at B x = pi/2 (A>0) or 3pi/2 (A<0); cos max at B x = 0 (A>0) or pi (A<0)
            const uMax = fn === "sin" ? (A > 0 ? new Frac(1, 2) : new Frac(3, 2)) : (A > 0 ? Frac.of(0) : Frac.of(1));
            const xMax = uMax.div(B);
            return base({
              variant,
              prompt: `On one fundamental period $[0, T)$, find the exact $x$-coordinate where $y = ${A}\\${fn}(${B}x)$ attains its **maximum** value $${Math.abs(A)}$.`,
              promptClean: `Find $x \\in [0, T)$ where $y = ${A}\\${fn}(${B}x)$ attains its maximum.`,
              inputType: "number",
              fields: [{ key: "ans", label: "x at maximum (use pi)", placeholder: "Exact multiple of pi", fmt: "number", expected: xMax.val() * Math.PI }],
              answerTex: xMax.isZero() ? "0" : formatPiFracTex(Number(xMax.n), Number(xMax.d)),
              hint: `Because $A = ${A} ${A < 0 ? "< 0$ (reflected!), maximum occurs where $\\" + fn + "(" + B + "x) = -1$" : "> 0$, maximum occurs where $\\" + fn + "(" + B + "x) = 1$"}.`,
              solution: `Solving $\\${fn}(${B}x) = ${A > 0 ? 1 : -1}$ on $[0, 2\\pi)$ gives $${B}x = ${uMax.isZero() ? "0" : formatPiFracTex(Number(uMax.n), Number(uMax.d))} \\implies x = ${xMax.isZero() ? "0" : formatPiFracTex(Number(xMax.n), Number(xMax.d))}$.`,
              docKey: "trig-graphs",
              workspaceLink: { mode: "trig", state: { tab: "wave", fn, A, B: String(B), C: 0, D: 0 } }
            });
          }
          // Full 3-parameter readout
          const A = pick([-5, -3, 2, 4]), B = pick([2, 3]), cNum = pick([-1, 1, -2, 2]), cDen = pick([3, 4]), D = randNZ(-4, 5);
          const cF = new Frac(cNum, cDen), perF = new Frac(2, B), shiftF = cF.neg().div(B);
          const fn = pick(["sin", "cos"]);
          const cTex = formatPiFracTex(Math.abs(Number(cF.n)), Number(cF.d));
          const dPart = D < 0 ? `- ${Math.abs(D)}` : `+ ${D}`;
          const eqTex = `y = ${A}\\${fn}\\!\\left(${B}x ${cF.isNeg() ? `- ${cTex}` : `+ ${cTex}`}\\right) ${dPart}`;
          return base({
            variant,
            prompt: `For $${eqTex}$, find the **amplitude**, **period**, and **phase shift** ($-C/B$).`,
            promptClean: `Find amplitude, period, and phase shift of $${eqTex}$.`,
            inputType: "number",
            fields: [
              { key: "amp", label: "Amplitude |A|", placeholder: "Positive number", fmt: "number", expected: Math.abs(A) },
              { key: "per", label: "Period T (use pi)", placeholder: "Exact multiple of pi", fmt: "number", expected: perF.val() * Math.PI },
              { key: "ph", label: "Phase shift (use pi)", placeholder: "Signed multiple of pi", fmt: "number", expected: shiftF.val() * Math.PI }
            ],
            answerTex: `|A| = ${Math.abs(A)},\\; T = ${formatPiFracTex(Number(perF.n), Number(perF.d))},\\; \\phi = ${formatPiFracTex(Number(shiftF.n), Number(shiftF.d))}`,
            hint: `Factor out $B = ${B}$ from the argument before reading the phase shift!`,
            solution: `$|A| = ${Math.abs(A)}$, $T = \\frac{2\\pi}{${B}} = ${formatPiFracTex(Number(perF.n), Number(perF.d))}$, phase shift $= ${formatPiFracTex(Number(shiftF.n), Number(shiftF.d))}$.`,
            docKey: "trig-graphs",
            workspaceLink: { mode: "trig" }
          });
        }

        // EXTREME: sec/csc range, reverse-engineer |A|, B, D from range & period, or shifted tan VA!
        const variant = pick(["sec_csc_range", "reverse_wave_params", "tan_shifted_va"]);
        if (variant === "sec_csc_range") {
          const A = pick([-4, -3, -2, 2, 3, 5]), D = randNZ(-5, 5), fn = pick(["sec", "csc"]);
          const lo = D - Math.abs(A), hi = D + Math.abs(A);
          const solStr = `(-inf, ${lo}] U [${hi}, inf)`, solTex = `(-\\infty, ${lo}] \\cup [${hi}, \\infty)`;
          const dPart = D < 0 ? `- ${Math.abs(D)}` : `+ ${D}`;
          return base({
            variant,
            prompt: `Find the **range** of $y = ${A}\\${fn}(2x) ${dPart}$ in interval notation.`,
            promptClean: `Write the range of $y = ${A}\\${fn}(2x) ${dPart}$ in interval notation.`,
            inputType: "interval",
            fields: [{ key: "ans", label: "Range (use U)", placeholder: "Interval notation, e.g. (-inf, a] U [b, inf)", fmt: "interval", expected: solStr }],
            answerTex: solTex,
            hint: `Since $|\\${fn}(u)| \\ge 1$, multiplying by $${A}$ leaves $(-\\infty, -${Math.abs(A)}] \\cup [${Math.abs(A)}, \\infty)$, then shift vertically by $${D}$.`,
            solution: `Shifting by $${D}$ gives $${solTex}$.`,
            docKey: "trig-graphs",
            workspaceLink: { mode: "trig" }
          });
        }
        if (variant === "reverse_wave_params") {
          const A = pick([2, 3, 4, 5]), D = randNZ(-5, 6), B = pick([new Frac(1, 2), new Frac(2, 3), Frac.of(3), Frac.of(4)]);
          const per = Frac.of(2).div(B);
          const lo = D - A, hi = D + A;
          const perTex = formatPiFracTex(Number(per.n), Number(per.d));
          return base({
            variant,
            prompt: `A wave $y = A\\sin(Bx) + D$ ($A > 0, B > 0$) has **range** $[${lo},\\; ${hi}]$ and **period** $T = ${perTex}$. Find exact values of $A, B, D$.`,
            promptClean: `Find $A > 0, B > 0, D$ for $y = A\\sin(Bx) + D$ with range $[${lo}, ${hi}]$ and period $${perTex}$.`,
            inputType: "number",
            fields: [
              { key: "A", label: "Amplitude A", placeholder: "Positive number", fmt: "number", expected: A },
              { key: "B", label: "Frequency B", placeholder: "Exact positive number", fmt: "number", expected: B.val() },
              { key: "D", label: "Midline D", placeholder: "Exact integer or fraction", fmt: "number", expected: D }
            ],
            answerTex: `A = ${A},\\; B = ${B.tex()},\\; D = ${D}`,
            hint: `Use $A = \\frac{\\max - \\min}{2}$, $D = \\frac{\\max + \\min}{2}$, and $B = \\frac{2\\pi}{T}$.`,
            solution: `$A = \\frac{${hi} - (${lo})}{2} = ${A}$, $D = \\frac{${hi} + (${lo})}{2} = ${D}$, $B = \\frac{2\\pi}{${perTex}} = ${B.tex()}$.`,
            docKey: "trig-graphs",
            workspaceLink: { mode: "trig" }
          });
        }
        // tan_shifted_va: y = A tan(B x - pi/c) -> period and smallest positive VA!
        const B = pick([2, 3]), cDen = pick([3, 4, 6]);
        // B x - pi/cDen = pi/2 => B x = pi*(1/2 + 1/cDen) => x = (1/2 + 1/cDen)/B * pi
        const vaF = new Frac(1, 2).add(new Frac(1, cDen)).div(B);
        const perF = new Frac(1, B);
        // Check if vaF - perF > 0! If so, smallest positive VA is vaF - perF!
        const firstPosVa = vaF.sub(perF).isPos() ? vaF.sub(perF) : vaF;
        return base({
          variant,
          prompt: `For $y = 2\\tan\\!\\left(${B}x - \\dfrac{\\pi}{${cDen}}\\right)$, find the exact **period** $T$ and the **smallest positive vertical asymptote** $x > 0$.`,
          promptClean: `Find period $T$ and smallest positive VA $x > 0$ of $y = 2\\tan\\left(${B}x - \\frac{\\pi}{${cDen}}\\right)$.`,
          inputType: "number",
          fields: [
            { key: "per", label: "Period T (use pi)", placeholder: "Exact multiple of pi", fmt: "number", expected: perF.val() * Math.PI },
            { key: "va", label: "Smallest positive VA (use pi)", placeholder: "Exact multiple of pi", fmt: "number", expected: firstPosVa.val() * Math.PI }
          ],
          answerTex: `T = ${formatPiFracTex(Number(perF.n), Number(perF.d))}, \\quad x = ${formatPiFracTex(Number(firstPosVa.n), Number(firstPosVa.d))}`,
          hint: `Solve $${B}x - \\frac{\\pi}{${cDen}} = \\frac{\\pi}{2} + n\\pi$ and pick the smallest positive $x > 0$!`,
          solution: `Period $T = ${formatPiFracTex(Number(perF.n), Number(perF.d))}$, and smallest positive VA is $x = ${formatPiFracTex(Number(firstPosVa.n), Number(firstPosVa.d))}$.`,
          docKey: "trig-graphs",
          workspaceLink: { mode: "trig" }
        });
      }

      case "c5_invtrig": {
        if (diff === "easy") {
          const variant = pick(["inv_pos", "inv_neg", "inv_undef"]);
          const banks = {
            inv_pos: [
              { fn: "asin", x: "sqrt(3)/2", xT: "\\frac{\\sqrt{3}}{2}", ans: Math.PI / 3, ansT: "\\frac{\\pi}{3}" },
              { fn: "asin", x: "1/2", xT: "\\frac{1}{2}", ans: Math.PI / 6, ansT: "\\frac{\\pi}{6}" },
              { fn: "acos", x: "sqrt(2)/2", xT: "\\frac{\\sqrt{2}}{2}", ans: Math.PI / 4, ansT: "\\frac{\\pi}{4}" },
              { fn: "acos", x: "0", xT: "0", ans: Math.PI / 2, ansT: "\\frac{\\pi}{2}" },
              { fn: "atan", x: "sqrt(3)", xT: "\\sqrt{3}", ans: Math.PI / 3, ansT: "\\frac{\\pi}{3}" },
              { fn: "atan", x: "1", xT: "1", ans: Math.PI / 4, ansT: "\\frac{\\pi}{4}" }
            ],
            inv_neg: [
              { fn: "asin", x: "-1/2", xT: "-\\frac{1}{2}", ans: -Math.PI / 6, ansT: "-\\frac{\\pi}{6}" },
              { fn: "asin", x: "-sqrt(3)/2", xT: "-\\frac{\\sqrt{3}}{2}", ans: -Math.PI / 3, ansT: "-\\frac{\\pi}{3}" },
              { fn: "acos", x: "-sqrt(2)/2", xT: "-\\frac{\\sqrt{2}}{2}", ans: (3 * Math.PI) / 4, ansT: "\\frac{3\\pi}{4}" },
              { fn: "acos", x: "-1/2", xT: "-\\frac{1}{2}", ans: (2 * Math.PI) / 3, ansT: "\\frac{2\\pi}{3}" },
              { fn: "acos", x: "-1", xT: "-1", ans: Math.PI, ansT: "\\pi" },
              { fn: "atan", x: "-sqrt(3)", xT: "-\\sqrt{3}", ans: -Math.PI / 3, ansT: "-\\frac{\\pi}{3}" },
              { fn: "atan", x: "-1", xT: "-1", ans: -Math.PI / 4, ansT: "-\\frac{\\pi}{4}" }
            ],
            inv_undef: [
              { fn: "asin", x: "2", xT: "2", ans: "undefined", ansT: "\\text{undefined}" },
              { fn: "asin", x: "pi", xT: "\\pi", ans: "undefined", ansT: "\\text{undefined}" },
              { fn: "acos", x: "-3/2", xT: "-\\frac{3}{2}", ans: "undefined", ansT: "\\text{undefined}" },
              { fn: "acos", x: "sqrt(3)", xT: "\\sqrt{3}", ans: "undefined", ansT: "\\text{undefined}" }
            ]
          };
          const item = pick(banks[variant]);
          const fnTex = item.fn === "asin" ? "\\sin^{-1}" : item.fn === "acos" ? "\\cos^{-1}" : "\\tan^{-1}";
          return base({
            variant,
            prompt: `Find the exact value in radians (or type \`undefined\`): $$${fnTex}\\left(${item.xT}\\right)$$`,
            promptClean: `Evaluate $${fnTex}\\left(${item.xT}\\right)$ in radians (or write undefined).`,
            inputType: "number",
            allowUndefined: true,
            fields: [{ key: "ans", label: "Exact angle in radians (or 'undefined')", placeholder: "Exact multiple of pi, or 'undefined'", fmt: "number", expected: item.ans }],
            answerTex: item.ansT,
            hint: `Check domain $[-1, 1]$ for $\\sin^{-1}/\\cos^{-1}$ and restricted ranges: $\\sin^{-1} \\in [-\\frac{\\pi}{2},\\frac{\\pi}{2}]$, $\\cos^{-1} \\in [0,\\pi]$, $\\tan^{-1} \\in (-\\frac{\\pi}{2},\\frac{\\pi}{2})$.`,
            solution: item.ans === "undefined"
              ? `$${item.xT} \\notin [-1, 1]$, so **undefined**.`
              : `In the restricted range, $${fnTex}\\left(${item.xT}\\right) = ${item.ansT}$.`,
            docKey: "trig-inverse",
            workspaceLink: { mode: "trig", state: { tab: "inverse", invFn: item.fn, invIn: item.x } }
          });
        }

        if (diff === "normal") {
          const variant = pick(["inv_cancel_trap", "fwd_of_inv_pyth", "inv_sum_two"]);
          if (variant === "inv_cancel_trap") {
            const bank = [
              { expr: "\\sin^{-1}\\!\\left(\\sin\\frac{5\\pi}{6}\\right)", ans: Math.PI / 6, tex: "\\frac{\\pi}{6}", why: "$\\sin\\frac{5\\pi}{6} = \\frac{1}{2}$ and $\\sin^{-1}(\\frac{1}{2}) = \\frac{\\pi}{6} \\in [-\\frac{\\pi}{2}, \\frac{\\pi}{2}]$" },
              { expr: "\\cos^{-1}\\!\\left(\\cos\\frac{4\\pi}{3}\\right)", ans: (2 * Math.PI) / 3, tex: "\\frac{2\\pi}{3}", why: "$\\cos\\frac{4\\pi}{3} = -\\frac{1}{2}$ and $\\cos^{-1}(-\\frac{1}{2}) = \\frac{2\\pi}{3} \\in [0, \\pi]$" },
              { expr: "\\tan^{-1}\\!\\left(\\tan\\frac{3\\pi}{4}\\right)", ans: -Math.PI / 4, tex: "-\\frac{\\pi}{4}", why: "$\\tan\\frac{3\\pi}{4} = -1$ and $\\tan^{-1}(-1) = -\\frac{\\pi}{4} \\in (-\\frac{\\pi}{2}, \\frac{\\pi}{2})$" },
              { expr: "\\sin^{-1}\\!\\left(\\sin\\frac{4\\pi}{3}\\right)", ans: -Math.PI / 3, tex: "-\\frac{\\pi}{3}", why: "$\\sin\\frac{4\\pi}{3} = -\\frac{\\sqrt{3}}{2} \\implies -\\frac{\\pi}{3}$" },
              { expr: "\\cos^{-1}\\!\\left(\\cos\\left(-\\frac{\\pi}{4}\\right)\\right)", ans: Math.PI / 4, tex: "\\frac{\\pi}{4}", why: "$\\cos(-\\frac{\\pi}{4}) = \\frac{\\sqrt{2}}{2} \\implies \\frac{\\pi}{4}$" }
            ];
            const it = pick(bank);
            return base({
              variant,
              prompt: `Evaluate carefully (watch the restricted range — do NOT blindly cancel!): $$${it.expr}$$`,
              promptClean: `Evaluate $${it.expr}$ in radians.`,
              inputType: "number",
              fields: [{ key: "ans", label: "Exact angle (use pi)", placeholder: "Exact multiple of pi", fmt: "number", expected: it.ans }],
              answerTex: it.tex,
              hint: `Evaluate the inner trig function first, then map into the inverse function's restricted range!`,
              solution: `${it.why}.`,
              docKey: "trig-inverse",
              workspaceLink: { mode: "trig", state: { tab: "inverse" } }
            });
          }
          if (variant === "fwd_of_inv_pyth") {
            const [a, b, c] = pick([[3, 4, 5], [4, 3, 5], [5, 12, 13], [12, 5, 13], [8, 15, 17]]);
            const neg = Math.random() < 0.5;
            const sgn = neg ? -1 : 1;
            const kind = pick(["sin_acos", "tan_asin", "cos_atan"]);
            if (kind === "sin_acos") {
              // acos(±a/c) is in Q1 or Q2 -> sin is ALWAYS positive b/c!
              const ansF = new Frac(b, c);
              const expr = `\\sin\\!\\left(\\cos^{-1}\\!\\left(${new Frac(sgn * a, c).tex()}\\right)\\right)`;
              return base({
                variant,
                prompt: `Evaluate the exact trigonometric composition: $$${expr}$$`,
                promptClean: `Evaluate $${expr}$ exactly.`,
                inputType: "number",
                fields: [{ key: "ans", label: "Exact value", placeholder: "Exact integer or fraction", fmt: "number", expected: ansF.val() }],
                answerTex: ansF.tex(),
                hint: `Let $\\theta = \\cos^{-1}(${new Frac(sgn * a, c).tex()}) \\in [0, \\pi]$ (so $\\sin\\theta \\ge 0$) and build a right triangle.`,
                solution: `Since $\\theta \\in [0, \\pi]$, $\\sin\\theta = +\\frac{${b}}{${c}} = ${ansF.tex()}$.`,
                docKey: "trig-inverse",
                workspaceLink: { mode: "trig", state: { tab: "inverse" } }
              });
            }
            if (kind === "tan_asin") {
              const ansF = new Frac(sgn * a, b);
              const expr = `\\tan\\!\\left(\\sin^{-1}\\!\\left(${new Frac(sgn * a, c).tex()}\\right)\\right)`;
              return base({
                variant,
                prompt: `Evaluate the exact trigonometric composition: $$${expr}$$`,
                promptClean: `Evaluate $${expr}$ exactly.`,
                inputType: "number",
                fields: [{ key: "ans", label: "Exact value", placeholder: "Exact integer or fraction", fmt: "number", expected: ansF.val() }],
                answerTex: ansF.tex(),
                hint: `Let $\\theta = \\sin^{-1}(${new Frac(sgn * a, c).tex()}) \\in [-\\frac{\\pi}{2}, \\frac{\\pi}{2}]$, where $\\cos\\theta = +\\frac{${b}}{${c}} > 0$.`,
                solution: `$\\tan\\theta = \\frac{\\sin\\theta}{\\cos\\theta} = ${ansF.tex()}$.`,
                docKey: "trig-inverse",
                workspaceLink: { mode: "trig", state: { tab: "inverse" } }
              });
            }
            const ansF = new Frac(b, c);
            const expr = `\\cos\\!\\left(\\tan^{-1}\\!\\left(${new Frac(sgn * a, b).tex()}\\right)\\right)`;
            return base({
              variant,
              prompt: `Evaluate the exact trigonometric composition: $$${expr}$$`,
              promptClean: `Evaluate $${expr}$ exactly.`,
              inputType: "number",
              fields: [{ key: "ans", label: "Exact value", placeholder: "Exact integer or fraction", fmt: "number", expected: ansF.val() }],
              answerTex: ansF.tex(),
              hint: `For $\\theta = \\tan^{-1}(u) \\in (-\\frac{\\pi}{2}, \\frac{\\pi}{2})$, $\\cos\\theta$ is ALWAYS positive!`,
              solution: `Hypotenuse is $${c}$ and $\\cos\\theta > 0$ on $(-\\frac{\\pi}{2}, \\frac{\\pi}{2})$, giving $${ansF.tex()}$.`,
              docKey: "trig-inverse",
              workspaceLink: { mode: "trig", state: { tab: "inverse" } }
            });
          }
          // inv_sum_two: sin^-1(u) + cos^-1(v)
          const bank = [
            { expr: "\\sin^{-1}\\!\\left(-\\frac{1}{2}\\right) + \\cos^{-1}\\!\\left(-\\frac{1}{2}\\right)", ans: Math.PI / 2, tex: "\\frac{\\pi}{2}", why: "$-\\frac{\\pi}{6} + \\frac{2\\pi}{3} = \\frac{\\pi}{2}$" },
            { expr: "\\tan^{-1}(1) - \\sin^{-1}\\!\\left(-\\frac{\\sqrt{2}}{2}\\right)", ans: Math.PI / 2, tex: "\\frac{\\pi}{2}", why: "$\\frac{\\pi}{4} - (-\\frac{\\pi}{4}) = \\frac{\\pi}{2}$" },
            { expr: "\\cos^{-1}\\!\\left(-\\frac{\\sqrt{3}}{2}\\right) + \\tan^{-1}(-\\sqrt{3})", ans: Math.PI / 2, tex: "\\frac{\\pi}{2}", why: "$\\frac{5\\pi}{6} - \\frac{\\pi}{3} = \\frac{\\pi}{2}$" },
            { expr: "\\sin^{-1}\\!\\left(\\frac{\\sqrt{3}}{2}\\right) + \\cos^{-1}\\!\\left(-\\frac{\\sqrt{2}}{2}\\right)", ans: (13 * Math.PI) / 12, tex: "\\frac{13\\pi}{12}", why: "$\\frac{\\pi}{3} + \\frac{3\\pi}{4} = \\frac{13\\pi}{12}$" }
          ];
          const it = pick(bank);
          return base({
            variant,
            prompt: `Evaluate the exact sum in radians: $$${it.expr}$$`,
            promptClean: `Evaluate $${it.expr}$ in radians.`,
            inputType: "number",
            fields: [{ key: "ans", label: "Exact angle (use pi)", placeholder: "Exact multiple of pi", fmt: "number", expected: it.ans }],
            answerTex: it.tex,
            hint: `Evaluate each inverse trig term in its restricted range first, then combine fractions of $\\pi$.`,
            solution: `${it.why}.`,
            docKey: "trig-inverse",
            workspaceLink: { mode: "trig", state: { tab: "inverse" } }
          });
        }

        if (diff === "hard") {
          const variant = pick(["fwd_inv_rad_neg", "inv_mixed_cancel", "inv_domain_intv"]);
          if (variant === "inv_domain_intv") {
            const a = pick([2, 3, -2]), b = randNZ(-5, 5), fn = pick(["\\sin^{-1}", "\\cos^{-1}"]);
            // -1 <= a x + b <= 1
            const iv = intersectIntvLists(solveLinIneqExact(a, b, ">=", -1), solveLinIneqExact(a, b, "<=", 1));
            const res = formatIntvResult(iv);
            return base({
              variant,
              prompt: `Find the exact **domain** of $f(x) = ${fn}(${formatPolyTex([a, b])})$ in interval notation.`,
              promptClean: `Write the domain of $f(x) = ${fn}(${formatPolyTex([a, b])})$ in interval notation.`,
              inputType: "interval",
              fields: [{ key: "ans", label: "Domain (interval notation)", placeholder: "Interval notation, e.g. [a, b]", fmt: "interval", expected: res.str }],
              answerTex: res.tex,
              hint: `The domain of $${fn}(u)$ is $-1 \\le u \\le 1$. Solve $-1 \\le ${formatPolyTex([a, b])} \\le 1$.`,
              solution: `$-1 \\le ${formatPolyTex([a, b])} \\le 1 \\implies ${res.tex}$.`,
              docKey: "trig-inverse",
              workspaceLink: { mode: "trig", state: { tab: "inverse" } }
            });
          }
          if (variant === "inv_mixed_cancel") {
            const bank = [
              { expr: "\\cos^{-1}\\!\\left(\\sin\\frac{5\\pi}{6}\\right)", ans: Math.PI / 3, tex: "\\frac{\\pi}{3}", why: "$\\sin\\frac{5\\pi}{6} = \\frac{1}{2} \\implies \\cos^{-1}(\\frac{1}{2}) = \\frac{\\pi}{3}$" },
              { expr: "\\sin^{-1}\\!\\left(\\cos\\frac{2\\pi}{3}\\right)", ans: -Math.PI / 6, tex: "-\\frac{\\pi}{6}", why: "$\\cos\\frac{2\\pi}{3} = -\\frac{1}{2} \\implies \\sin^{-1}(-\\frac{1}{2}) = -\\frac{\\pi}{6}$" },
              { expr: "\\sin^{-1}\\!\\left(\\sin\\frac{11\\pi}{6}\\right)", ans: -Math.PI / 6, tex: "-\\frac{\\pi}{6}", why: "$\\sin\\frac{11\\pi}{6} = -\\frac{1}{2} \\implies -\\frac{\\pi}{6}$" },
              { expr: "\\cos^{-1}\\!\\left(\\cos\\frac{7\\pi}{4}\\right)", ans: Math.PI / 4, tex: "\\frac{\\pi}{4}", why: "$\\cos\\frac{7\\pi}{4} = \\frac{\\sqrt{2}}{2} \\implies \\frac{\\pi}{4}$" },
              { expr: "\\tan^{-1}\\!\\left(\\cot\\frac{5\\pi}{6}\\right)", ans: -Math.PI / 3, tex: "-\\frac{\\pi}{3}", why: "$\\cot\\frac{5\\pi}{6} = -\\sqrt{3} \\implies -\\frac{\\pi}{3}$" }
            ];
            const it = pick(bank);
            return base({
              variant,
              prompt: `Evaluate the exact composition in radians: $$${it.expr}$$`,
              promptClean: `Evaluate $${it.expr}$ in radians.`,
              inputType: "number",
              fields: [{ key: "ans", label: "Exact angle (use pi)", placeholder: "Exact multiple of pi", fmt: "number", expected: it.ans }],
              answerTex: it.tex,
              hint: `Compute the inner trig ratio first, then apply the outer inverse function within its restricted range.`,
              solution: `${it.why}.`,
              docKey: "trig-inverse",
              workspaceLink: { mode: "trig", state: { tab: "inverse" } }
            });
          }
          // Non-Pythagorean forward-of-inverse with negative input
          const bank = [
            { expr: "\\sec\\!\\left(\\tan^{-1}\\!\\left(-\\frac{2}{3}\\right)\\right)", val: Math.sqrt(13) / 3, tex: "\\frac{\\sqrt{13}}{3}", why: "$\\theta \\in (-\\frac{\\pi}{2}, 0)$ has $\\sec\\theta > 0$, hyp $= \\sqrt{13}$" },
            { expr: "\\tan\\!\\left(\\cos^{-1}\\!\\left(-\\frac{2}{5}\\right)\\right)", val: -Math.sqrt(21) / 2, tex: "-\\frac{\\sqrt{21}}{2}", why: "$\\theta \\in QII$ has $\\sin\\theta = \\frac{\\sqrt{21}}{5},\\; \\cos\\theta = -\\frac{2}{5}$" },
            { expr: "\\csc\\!\\left(\\cos^{-1}\\!\\left(-\\frac{1}{4}\\right)\\right)", val: 4 / Math.sqrt(15), tex: "\\frac{4\\sqrt{15}}{15}", why: "$\\theta \\in QII$ has $\\sin\\theta = \\frac{\\sqrt{15}}{4} > 0$" },
            { expr: "\\cos\\!\\left(\\sin^{-1}\\!\\left(-\\frac{2}{7}\\right)\\right)", val: Math.sqrt(45) / 7, tex: "\\frac{3\\sqrt{5}}{7}", why: "$\\theta \\in QIV$ has $\\cos\\theta = +\\frac{\\sqrt{45}}{7} = \\frac{3\\sqrt{5}}{7}$" }
          ];
          const it = pick(bank);
          return base({
            variant,
            prompt: `Evaluate the exact radical value: $$${it.expr}$$`,
            promptClean: `Evaluate $${it.expr}$ exactly.`,
            inputType: "number",
            fields: [{ key: "ans", label: "Exact value (use sqrt)", placeholder: "Exact radical fraction", fmt: "number", expected: it.val }],
            answerTex: it.tex,
            hint: `Determine the quadrant from the inverse function's restricted range, then complete the right triangle.`,
            solution: `${it.why}, giving $${it.tex}$.`,
            docKey: "trig-inverse",
            workspaceLink: { mode: "trig", state: { tab: "inverse" } }
          });
        }

        // EXTREME: double-angle of inverse trig, sum of two inverse trigs, or solve inverse-trig equation!
        const variant = pick(["inv_double_angle", "inv_sum_angle", "inv_solve_eq"]);
        if (variant === "inv_double_angle") {
          const bank = [
            { expr: "\\sin\\!\\left(2\\cos^{-1}\\!\\left(-\\frac{3}{5}\\right)\\right)", val: -24 / 25, tex: "-\\frac{24}{25}", why: "$\\theta \\in QII$: $\\cos\\theta=-\\frac{3}{5}, \\sin\\theta=\\frac{4}{5} \\implies 2\\sin\\theta\\cos\\theta = -\\frac{24}{25}$" },
            { expr: "\\cos\\!\\left(2\\sin^{-1}\\!\\left(-\\frac{5}{13}\\right)\\right)", val: 119 / 169, tex: "\\frac{119}{169}", why: "$1 - 2\\left(-\\frac{5}{13}\\right)^2 = 1 - \\frac{50}{169} = \\frac{119}{169}$" },
            { expr: "\\cos\\!\\left(2\\tan^{-1}\\!\\left(\\frac{3}{4}\\right)\\right)", val: 7 / 25, tex: "\\frac{7}{25}", why: "$\\cos\\theta = \\frac{4}{5}, \\sin\\theta = \\frac{3}{5} \\implies \\frac{16-9}{25} = \\frac{7}{25}$" },
            { expr: "\\sin\\!\\left(2\\tan^{-1}\\!\\left(-\\frac{5}{12}\\right)\\right)", val: -120 / 169, tex: "-\\frac{120}{169}", why: "$\\theta \\in QIV$: $\\sin\\theta=-\\frac{5}{13}, \\cos\\theta=\\frac{12}{13} \\implies -\\frac{120}{169}$" }
          ];
          const it = pick(bank);
          return base({
            variant,
            prompt: `Use a double-angle identity to evaluate exactly: $$${it.expr}$$`,
            promptClean: `Evaluate $${it.expr}$ exactly.`,
            inputType: "number",
            fields: [{ key: "ans", label: "Exact value", placeholder: "Exact fraction", fmt: "number", expected: it.val }],
            answerTex: it.tex,
            hint: `Let $\\theta$ equal the inverse trig angle, find $\\sin\\theta$ and $\\cos\\theta$ with correct restricted-range signs, then apply the double-angle formula.`,
            solution: `${it.why}.`,
            docKey: "trig-inverse",
            workspaceLink: { mode: "trig", state: { tab: "inverse" } }
          });
        }
        if (variant === "inv_sum_angle") {
          const bank = [
            { expr: "\\cos\\!\\left(\\sin^{-1}\\!\\left(\\frac{3}{5}\\right) + \\cos^{-1}\\!\\left(-\\frac{5}{13}\\right)\\right)", val: (-20 - 36) / 65, tex: "-\\frac{56}{65}", why: "$\\left(\\frac{4}{5}\\right)\\left(-\\frac{5}{13}\\right) - \\left(\\frac{3}{5}\\right)\\left(\\frac{12}{13}\\right) = -\\frac{56}{65}$" },
            { expr: "\\sin\\!\\left(\\tan^{-1}\\!\\left(\\frac{3}{4}\\right) - \\sin^{-1}\\!\\left(\\frac{5}{13}\\right)\\right)", val: (36 - 20) / 65, tex: "\\frac{16}{65}", why: "$\\left(\\frac{3}{5}\\right)\\left(\\frac{12}{13}\\right) - \\left(\\frac{4}{5}\\right)\\left(\\frac{5}{13}\\right) = \\frac{16}{65}$" },
            { expr: "\\cos\\!\\left(\\tan^{-1}\\!\\left(-\\frac{4}{3}\\right) - \\cos^{-1}\\!\\left(\\frac{12}{13}\\right)\\right)", val: (36 - 20) / 65, tex: "\\frac{16}{65}", why: "$\\left(\\frac{3}{5}\\right)\\left(\\frac{12}{13}\\right) + \\left(-\\frac{4}{5}\\right)\\left(\\frac{5}{13}\\right) = \\frac{16}{65}$" }
          ];
          const it = pick(bank);
          return base({
            variant,
            prompt: `Use a sum or difference identity to evaluate exactly: $$${it.expr}$$`,
            promptClean: `Evaluate $${it.expr}$ exactly.`,
            inputType: "number",
            fields: [{ key: "ans", label: "Exact value", placeholder: "Exact fraction", fmt: "number", expected: it.val }],
            answerTex: it.tex,
            hint: `Call the two angles $\\alpha$ and $\\beta$, find $(\\sin\\alpha, \\cos\\alpha)$ and $(\\sin\\beta, \\cos\\beta)$, and expand.`,
            solution: `${it.why}.`,
            docKey: "trig-inverse",
            workspaceLink: { mode: "analytic" }
          });
        }
        // Solve exact inverse trig equation: a sin^-1(b x + c) = k pi/m
        const bank = [
          { eq: "2\\sin^{-1}(3x - 1) = \\frac{\\pi}{3}", ans: 0.5, tex: "\\frac{1}{2}", why: "$\\sin^{-1}(3x-1) = \\frac{\\pi}{6} \\implies 3x - 1 = \\frac{1}{2} \\implies x = \\frac{1}{2}$" },
          { eq: "3\\cos^{-1}(2x + 1) = 2\\pi", ans: -0.75, tex: "-\\frac{3}{4}", why: "$\\cos^{-1}(2x+1) = \\frac{2\\pi}{3} \\implies 2x + 1 = -\\frac{1}{2} \\implies x = -\\frac{3}{4}$" },
          { eq: "4\\tan^{-1}(2x - 3) = -\\pi", ans: 1, tex: "1", why: "$\\tan^{-1}(2x-3) = -\\frac{\\pi}{4} \\implies 2x - 3 = -1 \\implies x = 1$" },
          { eq: "2\\cos^{-1}(4x - 1) = \\frac{\\pi}{2}", ans: (2 + Math.SQRT2) / 8, tex: "\\frac{2 + \\sqrt{2}}{8}", why: "$4x - 1 = \\cos\\frac{\\pi}{4} = \\frac{\\sqrt{2}}{2} \\implies x = \\frac{2+\\sqrt{2}}{8}$" }
        ];
        const it = pick(bank);
        return base({
          variant,
          prompt: `Solve the inverse trigonometric equation for the exact value of $x$: $$${it.eq}$$`,
          promptClean: `Solve $${it.eq}$ for $x$.`,
          inputType: "number",
          fields: [{ key: "ans", label: "Exact solution x", placeholder: "Exact fraction or radical", fmt: "number", expected: it.ans }],
          answerTex: it.tex,
          hint: `Isolate the inverse trig function first, check that the RHS lies in its restricted range, then apply the forward trig function.`,
          solution: `${it.why}.`,
          docKey: "trig-inverse",
          workspaceLink: { mode: "trig", state: { tab: "inverse" } }
        });
      }

      // ---------------------------------------------------------------------
      // MODULE 6 (§6.1–6.5): ANALYTIC TRIGONOMETRY — OVERHAULED (4 SUBTYPES)
      // ---------------------------------------------------------------------
      case "c6_sumdiff": {
        if (diff === "easy") {
          const variant = pick(["sd_reverse_recog", "sd_15_75", "sd_tan_reverse"]);
          if (variant === "sd_reverse_recog") {
            // Slide 5 Ex 2 & Slide 11 Skill Practice 1a
            const bank = [
              { expr: "\\sin 25^\\circ\\cos 35^\\circ + \\cos 25^\\circ\\sin 35^\\circ", val: Math.sqrt(3) / 2, tex: "\\frac{\\sqrt{3}}{2}", why: "$\\sin(25^\\circ + 35^\\circ) = \\sin 60^\\circ = \\frac{\\sqrt{3}}{2}$" },
              { expr: "\\cos 110^\\circ\\cos 50^\\circ + \\sin 110^\\circ\\sin 50^\\circ", val: 0.5, tex: "\\frac{1}{2}", why: "$\\cos(110^\\circ - 50^\\circ) = \\cos 60^\\circ = \\frac{1}{2}$" },
              { expr: "\\sin 80^\\circ\\cos 50^\\circ - \\cos 80^\\circ\\sin 50^\\circ", val: 0.5, tex: "\\frac{1}{2}", why: "$\\sin(80^\\circ - 50^\\circ) = \\sin 30^\\circ = \\frac{1}{2}$" },
              { expr: "\\cos 70^\\circ\\cos 50^\\circ - \\sin 70^\\circ\\sin 50^\\circ", val: -0.5, tex: "-\\frac{1}{2}", why: "$\\cos(70^\\circ + 50^\\circ) = \\cos 120^\\circ = -\\frac{1}{2}$" }
            ];
            const it = pick(bank);
            return base({
              variant,
              prompt: `Recognize the sum/difference identity in reverse and evaluate exactly: $$${it.expr}$$`,
              promptClean: `Evaluate $${it.expr}$ exactly.`,
              inputType: "number",
              fields: [{ key: "ans", label: "Exact value", placeholder: "Exact fraction or radical", fmt: "number", expected: it.val }],
              answerTex: it.tex,
              hint: `Collapse the expanded form back into a single $\\sin(u \\pm v)$ or $\\cos(u \\pm v)$!`,
              solution: `${it.why}.`,
              docKey: "atrig-sumdiff",
              workspaceLink: { mode: "analytic" }
            });
          }
          if (variant === "sd_tan_reverse") {
            const bank = [
              { expr: "\\frac{\\tan 75^\\circ - \\tan 15^\\circ}{1 + \\tan 75^\\circ\\tan 15^\\circ}", val: Math.sqrt(3), tex: "\\sqrt{3}", why: "$\\tan(75^\\circ - 15^\\circ) = \\tan 60^\\circ = \\sqrt{3}$" },
              { expr: "\\frac{\\tan 20^\\circ + \\tan 25^\\circ}{1 - \\tan 20^\\circ\\tan 25^\\circ}", val: 1, tex: "1", why: "$\\tan(20^\\circ + 25^\\circ) = \\tan 45^\\circ = 1$" },
              { expr: "\\frac{\\tan 80^\\circ - \\tan 50^\\circ}{1 + \\tan 80^\\circ\\tan 50^\\circ}", val: Math.sqrt(3) / 3, tex: "\\frac{\\sqrt{3}}{3}", why: "$\\tan(80^\\circ - 50^\\circ) = \\tan 30^\\circ = \\frac{\\sqrt{3}}{3}$" }
            ];
            const it = pick(bank);
            return base({
              variant,
              prompt: `Collapse using the tangent sum/difference identity and evaluate exactly: $$${it.expr}$$`,
              promptClean: `Evaluate $${it.expr}$ exactly.`,
              inputType: "number",
              fields: [{ key: "ans", label: "Exact value", placeholder: "Exact integer or radical", fmt: "number", expected: it.val }],
              answerTex: it.tex,
              hint: `Match $\\frac{\\tan u \\pm \\tan v}{1 \\mp \\tan u\\tan v} = \\tan(u \\pm v)$.`,
              solution: `${it.why}.`,
              docKey: "atrig-sumdiff",
              workspaceLink: { mode: "analytic" }
            });
          }
          const angleDeg = pick([15, 75]), fn = pick(["sin", "cos"]);
          const res = analyzeAnalyticTrig("sumdiff", { angleDeg, fn });
          const rad = (angleDeg * Math.PI) / 180;
          return base({
            variant,
            prompt: `Use a sum or difference identity to find the exact value of $$\\${fn}(${angleDeg}^\\circ)$$`,
            promptClean: `Find the exact value of $\\${fn}(${angleDeg}^\\circ)$.`,
            inputType: "number",
            fields: [{ key: "ans", label: "Exact value (use sqrt)", placeholder: "Exact radical expression using sqrt(...)", fmt: "number", expected: fn === "sin" ? Math.sin(rad) : Math.cos(rad) }],
            answerTex: res.ansTex,
            hint: `Split $${angleDeg}^\\circ$ as $45^\\circ ${angleDeg === 15 ? "-" : "+"} 30^\\circ$.`,
            solution: res.steps.map((s) => `${s.title}: $${s.tex}$`).join(" → "),
            docKey: "atrig-sumdiff",
            workspaceLink: { mode: "analytic", state: { kind: "sumdiff", angleDeg, fn } }
          });
        }

        if (diff === "normal") {
          const variant = pick(["sd_quad_two_angles", "sd_rad_12", "sd_tan_exact"]);
          if (variant === "sd_quad_two_angles") {
            // Slide 6 Ex 3-4: given sin alpha in Q1..4 and cos beta in Q1..4 -> exact sin(a ± b) or cos(a ± b)
            const [a1, a2, a3] = pick([[3, 4, 5], [4, 3, 5]]);
            const [b1, b2, b3] = pick([[5, 12, 13], [12, 5, 13]]);
            const qA = pick([2, 3, 4]), qB = pick([2, 3, 4]);
            const sA = new Frac((qA <= 2 ? 1 : -1) * a1, a3), cA = new Frac((qA === 1 || qA === 4 ? 1 : -1) * a2, a3);
            const cB = new Frac((qB === 1 || qB === 4 ? 1 : -1) * b1, b3), sB = new Frac((qB <= 2 ? 1 : -1) * b2, b3);
            const target = pick(["sin_plus", "sin_minus", "cos_plus", "cos_minus"]);
            const ansF = target === "sin_plus" ? sA.mul(cB).add(cA.mul(sB))
              : target === "sin_minus" ? sA.mul(cB).sub(cA.mul(sB))
                : target === "cos_plus" ? cA.mul(cB).sub(sA.mul(sB))
                  : cA.mul(cB).add(sA.mul(sB));
            const tTex = target === "sin_plus" ? "\\sin(\\alpha + \\beta)"
              : target === "sin_minus" ? "\\sin(\\alpha - \\beta)"
                : target === "cos_plus" ? "\\cos(\\alpha + \\beta)" : "\\cos(\\alpha - \\beta)";
            return base({
              variant,
              prompt: `Given $\\sin\\alpha = ${sA.tex()}$ ($\\alpha$ in **Q${qA}**) and $\\cos\\beta = ${cB.tex()}$ ($\\beta$ in **Q${qB}**), find the exact value of $${tTex}$.`,
              promptClean: `If $\\sin\\alpha = ${sA.tex()}$ (Q${qA}) and $\\cos\\beta = ${cB.tex()}$ (Q${qB}), find $${tTex}$.`,
              inputType: "number",
              fields: [{ key: "ans", label: "Exact fraction", placeholder: "Exact fraction", fmt: "number", expected: ansF.val() }],
              answerTex: ansF.tex(),
              hint: `Find $\\cos\\alpha = ${cA.tex()}$ (Q${qA}) and $\\sin\\beta = ${sB.tex()}$ (Q${qB}), then substitute into the $${tTex}$ formula.`,
              solution: `$\\cos\\alpha = ${cA.tex()}$ and $\\sin\\beta = ${sB.tex()} \\implies ${tTex} = ${ansF.tex()}$.`,
              docKey: "atrig-sumdiff",
              workspaceLink: { mode: "analytic" }
            });
          }
          const angleDeg = variant === "sd_tan_exact" ? pick([15, 75, 105, 165, 255]) : pick([105, 165, 195, 255]);
          const fn = variant === "sd_tan_exact" ? "tan" : pick(["sin", "cos"]);
          const res = analyzeAnalyticTrig("sumdiff", { angleDeg, fn });
          const rad = (angleDeg * Math.PI) / 180;
          const expVal = fn === "sin" ? Math.sin(rad) : fn === "cos" ? Math.cos(rad) : Math.tan(rad);
          return base({
            variant,
            prompt: `Use a sum or difference identity to find the exact value of $$\\${fn}\\left(${variant === "sd_rad_12" ? res.radTex : `${angleDeg}^\\circ`}\\right)$$`,
            promptClean: `Find the exact value of $\\${fn}(${variant === "sd_rad_12" ? res.radTex : `${angleDeg}^\\circ`})$.`,
            inputType: "number",
            fields: [{ key: "ans", label: "Exact value (use sqrt)", placeholder: "Exact radical expression using sqrt(...)", fmt: "number", expected: expVal }],
            answerTex: res.ansTex,
            hint: `Decompose into two special angles (multiples of $30^\\circ, 45^\\circ, 60^\\circ$) and rationalize.`,
            solution: res.steps.map((s) => `${s.title}: $${s.tex}$`).join(" → "),
            docKey: "atrig-sumdiff",
            workspaceLink: { mode: "analytic", state: { kind: "sumdiff", angleDeg, fn } }
          });
        }

        if (diff === "hard") {
          const variant = pick(["sd_tan_two_angles", "sd_nonpyth_two_angles", "sd_rad_neg_tan"]);
          if (variant === "sd_tan_two_angles") {
            const [a1, a2, a3] = pick([[3, 4, 5], [4, 3, 5]]);
            const [b1, b2, b3] = pick([[5, 12, 13], [12, 5, 13]]);
            const qA = pick([2, 3, 4]), qB = pick([2, 3, 4]);
            const sA = new Frac((qA <= 2 ? 1 : -1) * a1, a3), cA = new Frac((qA === 1 || qA === 4 ? 1 : -1) * a2, a3);
            const cB = new Frac((qB === 1 || qB === 4 ? 1 : -1) * b1, b3), sB = new Frac((qB <= 2 ? 1 : -1) * b2, b3);
            const tA = sA.div(cA), tB = sB.div(cB);
            const isPlus = Math.random() < 0.5;
            const numF = isPlus ? tA.add(tB) : tA.sub(tB);
            const denF = isPlus ? Frac.of(1).sub(tA.mul(tB)) : Frac.of(1).add(tA.mul(tB));
            if (denF.isZero()) return generateQuestion("c6_sumdiff", diff);
            const ansF = numF.div(denF);
            const opS = isPlus ? "+" : "-";
            return base({
              variant,
              prompt: `Given $\\sin\\alpha = ${sA.tex()}$ (Q${qA}) and $\\cos\\beta = ${cB.tex()}$ (Q${qB}), find the exact value of $\\tan(\\alpha ${opS} \\beta)$.`,
              promptClean: `If $\\sin\\alpha = ${sA.tex()}$ (Q${qA}) and $\\cos\\beta = ${cB.tex()}$ (Q${qB}), compute $\\tan(\\alpha ${opS} \\beta)$.`,
              inputType: "number",
              fields: [{ key: "ans", label: "Exact fraction", placeholder: "Exact fraction", fmt: "number", expected: ansF.val() }],
              answerTex: ansF.tex(),
              hint: `Find $\\tan\\alpha = ${tA.tex()}$ and $\\tan\\beta = ${tB.tex()}$, then apply $\\tan(\\alpha ${opS} \\beta) = \\frac{\\tan\\alpha ${opS} \\tan\\beta}{1 ${isPlus ? "-" : "+"} \\tan\\alpha\\tan\\beta}$.`,
              solution: `$\\frac{${tA.tex()} ${opS} (${tB.tex()})}{1 ${isPlus ? "-" : "+"} (${tA.tex()})(${tB.tex()})} = ${ansF.tex()}$.`,
              docKey: "atrig-sumdiff",
              workspaceLink: { mode: "analytic" }
            });
          }
          if (variant === "sd_nonpyth_two_angles") {
            // Suggested Ex 31: sin alpha = -4/5 (Q3), cos beta = -5/8 (Q2) -> cos(alpha - beta) = (15 - 4 sqrt(39))/40
            const bank = [
              { prompt: `Given $\\sin\\alpha = -\\frac{4}{5}$ ($\\alpha$ in **QIII**) and $\\cos\\beta = -\\frac{5}{8}$ ($\\beta$ in **QII**), find exact $\\cos(\\alpha - \\beta)$.`, val: (15 - 4 * Math.sqrt(39)) / 40, tex: "\\frac{15 - 4\\sqrt{39}}{40}", why: "$\\cos\\alpha=-\\frac{3}{5},\\; \\sin\\beta=\\frac{\\sqrt{39}}{8} \\implies (-\\frac{3}{5})(-\\frac{5}{8}) + (-\\frac{4}{5})(\\frac{\\sqrt{39}}{8})$" },
              { prompt: `Given $\\cos\\alpha = -\\frac{3}{5}$ ($\\alpha$ in **QII**) and $\\sin\\beta = -\\frac{2}{3}$ ($\\beta$ in **QIV**), find exact $\\sin(\\alpha + \\beta)$.`, val: (4 * Math.sqrt(5) + 6) / 15, tex: "\\frac{4\\sqrt{5} + 6}{15}", why: "$\\sin\\alpha=\\frac{4}{5},\\; \\cos\\beta=\\frac{\\sqrt{5}}{3} \\implies (\\frac{4}{5})(\\frac{\\sqrt{5}}{3}) + (-\\frac{3}{5})(-\\frac{2}{3})$" },
              { prompt: `Given $\\sin\\alpha = \\frac{1}{3}$ ($\\alpha$ in **QII**) and $\\cos\\beta = -\\frac{4}{5}$ ($\\beta$ in **QIII**), find exact $\\cos(\\alpha + \\beta)$.`, val: (8 * Math.SQRT2 + 3) / 15, tex: "\\frac{8\\sqrt{2} + 3}{15}", why: "$\\cos\\alpha=-\\frac{2\\sqrt{2}}{3},\\; \\sin\\beta=-\\frac{3}{5} \\implies (-\\frac{2\\sqrt{2}}{3})(-\\frac{4}{5}) - (\\frac{1}{3})(-\\frac{3}{5})$" }
            ];
            const it = pick(bank);
            return base({
              variant,
              prompt: it.prompt,
              promptClean: it.prompt,
              inputType: "number",
              fields: [{ key: "ans", label: "Exact value (use sqrt)", placeholder: "Exact radical fraction", fmt: "number", expected: it.val }],
              answerTex: it.tex,
              hint: `Use $\\sin^2 + \\cos^2 = 1$ with the quadrant signs for both angles, then apply the sum/difference identity.`,
              solution: `${it.why} $= ${it.tex}$.`,
              docKey: "atrig-sumdiff",
              workspaceLink: { mode: "analytic" }
            });
          }
          const angleDeg = pick([105, 165, 195, 255]), fn = "tan";
          const res = analyzeAnalyticTrig("sumdiff", { angleDeg, fn });
          const rad = (angleDeg * Math.PI) / 180;
          return base({
            variant,
            prompt: `Use a tangent sum or difference identity to evaluate exactly: $$\\tan\\left(${res.radTex}\\right)$$`,
            promptClean: `Find the exact value of $\\tan\\left(${res.radTex}\\right)$.`,
            inputType: "number",
            fields: [{ key: "ans", label: "Exact value (use sqrt)", placeholder: "Exact radical expression", fmt: "number", expected: Math.tan(rad) }],
            answerTex: res.ansTex,
            hint: `Convert $${res.radTex} = ${angleDeg}^\\circ$, split into two special angles, and rationalize the denominator.`,
            solution: res.steps.map((s) => `${s.title}: $${s.tex}$`).join(" → "),
            docKey: "atrig-sumdiff",
            workspaceLink: { mode: "analytic", state: { kind: "sumdiff", angleDeg, fn } }
          });
        }

        // EXTREME: Reciprocal givens (sec/csc) -> both cos(a-b) and sin(a+b), shifted angle cos(alpha + pi/3), or tan of inverse-trig sum
        const variant = pick(["sd_recip_both", "sd_shift_pi3", "sd_tan_invtrig"]);
        if (variant === "sd_recip_both") {
          const [a1, a2, a3] = pick([[3, 4, 5], [4, 3, 5]]);
          const [b1, b2, b3] = pick([[5, 12, 13], [8, 15, 17]]);
          const qA = pick([2, 3]), qB = pick([3, 4]);
          const cA = new Frac((qA === 4 ? 1 : -1) * a2, a3), sA = new Frac((qA === 2 ? 1 : -1) * a1, a3);
          const sB = new Frac(-b1, b3), cB = new Frac((qB === 4 ? 1 : -1) * b2, b3);
          const cosDiff = cA.mul(cB).add(sA.mul(sB));
          const sinSum = sA.mul(cB).add(cA.mul(sB));
          return base({
            variant,
            prompt: `Given $\\sec\\alpha = ${cA.inv().tex()}$ ($\\alpha$ in **Q${qA}**) and $\\csc\\beta = ${sB.inv().tex()}$ ($\\beta$ in **Q${qB}**), find exact values of $\\cos(\\alpha - \\beta)$ and $\\sin(\\alpha + \\beta)$.`,
            promptClean: `If $\\sec\\alpha = ${cA.inv().tex()}$ (Q${qA}) and $\\csc\\beta = ${sB.inv().tex()}$ (Q${qB}), compute $\\cos(\\alpha - \\beta)$ and $\\sin(\\alpha + \\beta)$.`,
            inputType: "number",
            fields: [
              { key: "cd", label: "cos(α - β)", placeholder: "Exact fraction", fmt: "number", expected: cosDiff.val() },
              { key: "ss", label: "sin(α + β)", placeholder: "Exact fraction", fmt: "number", expected: sinSum.val() }
            ],
            answerTex: `\\cos(\\alpha-\\beta) = ${cosDiff.tex()}, \\quad \\sin(\\alpha+\\beta) = ${sinSum.tex()}`,
            hint: `Invert to get $\\cos\\alpha = ${cA.tex()}$ and $\\sin\\beta = ${sB.tex()}$, find the missing legs with quadrant signs, then expand.`,
            solution: `$\\sin\\alpha = ${sA.tex()},\\; \\cos\\beta = ${cB.tex()} \\implies \\cos(\\alpha-\\beta) = ${cosDiff.tex()},\\; \\sin(\\alpha+\\beta) = ${sinSum.tex()}$.`,
            docKey: "atrig-sumdiff",
            workspaceLink: { mode: "analytic" }
          });
        }
        if (variant === "sd_shift_pi3") {
          const [p, q, r] = pick([[3, 4, 5], [4, 3, 5], [5, 12, 13]]);
          const quad = pick([2, 3, 4]);
          const sA = new Frac((quad <= 2 ? 1 : -1) * p, r), cA = new Frac((quad === 4 ? 1 : -1) * q, r);
          const isCos = Math.random() < 0.5;
          // cos(a + pi/3) = (1/2) cos a - (sqrt(3)/2) sin a; sin(a - pi/6) = (sqrt(3)/2) sin a - (1/2) cos a
          const ansVal = isCos ? (0.5 * cA.val() - (Math.sqrt(3) / 2) * sA.val()) : ((Math.sqrt(3) / 2) * sA.val() - 0.5 * cA.val());
          const targetT = isCos ? "\\cos\\!\\left(\\alpha + \\frac{\\pi}{3}\\right)" : "\\sin\\!\\left(\\alpha - \\frac{\\pi}{6}\\right)";
          const n1 = isCos ? Number(cA.n) : Number(sA.n), n2 = isCos ? -Number(sA.n) : -Number(cA.n);
          const ansTex = isCos
            ? `\\frac{${n1} ${n2 < 0 ? `- ${Math.abs(n2)}\\sqrt{3}` : `+ ${n2}\\sqrt{3}`}}{${2 * r}}`
            : `\\frac{${n1}\\sqrt{3} ${n2 < 0 ? `- ${Math.abs(n2)}` : `+ ${n2}`}}{${2 * r}}`;
          return base({
            variant,
            prompt: `Given $\\sin\\alpha = ${sA.tex()}$ with $\\alpha$ in **Quadrant ${quad}**, find the exact value of $${targetT}$.`,
            promptClean: `If $\\sin\\alpha = ${sA.tex()}$ in Q${quad}, evaluate $${targetT}$.`,
            inputType: "number",
            fields: [{ key: "ans", label: "Exact value (use sqrt)", placeholder: "Exact radical fraction", fmt: "number", expected: ansVal }],
            answerTex: ansTex,
            hint: `Find $\\cos\\alpha = ${cA.tex()}$ in Q${quad}, then expand $${targetT}$ using special values at $\\frac{\\pi}{3}$ or $\\frac{\\pi}{6}$.`,
            solution: `Expanding gives $${ansTex}$.`,
            docKey: "atrig-sumdiff",
            workspaceLink: { mode: "analytic" }
          });
        }
        // tan(sin^-1(3/5) + cos^-1(-5/13))
        const bank = [
          { expr: "\\tan\\!\\left(\\sin^{-1}\\!\\left(\\frac{3}{5}\\right) + \\cos^{-1}\\!\\left(-\\frac{5}{13}\\right)\\right)", val: -33 / 56, tex: "-\\frac{33}{56}", why: "$\\tan\\alpha = \\frac{3}{4},\\; \\tan\\beta = -\\frac{12}{5} \\implies \\frac{3/4 - 12/5}{1 + 36/20} = -\\frac{33}{56}$" },
          { expr: "\\tan\\!\\left(\\cos^{-1}\\!\\left(\\frac{4}{5}\\right) - \\sin^{-1}\\!\\left(-\\frac{5}{13}\\right)\\right)", val: 56 / 33, tex: "\\frac{56}{33}", why: "$\\tan\\alpha = \\frac{3}{4},\\; \\tan\\beta = -\\frac{5}{12} \\implies \\frac{3/4 + 5/12}{1 - 15/48} = \\frac{56}{33}$" }
        ];
        const it = pick(bank);
        return base({
          variant,
          prompt: `Evaluate the exact tangent of the inverse-trig combination: $$${it.expr}$$`,
          promptClean: `Evaluate $${it.expr}$ exactly.`,
          inputType: "number",
          fields: [{ key: "ans", label: "Exact fraction", placeholder: "Exact fraction", fmt: "number", expected: it.val }],
          answerTex: it.tex,
          hint: `Extract $\\tan\\alpha$ and $\\tan\\beta$ from the restricted-range right triangles, then apply $\\tan(\\alpha \\pm \\beta)$.`,
          solution: `${it.why}.`,
          docKey: "atrig-sumdiff",
          workspaceLink: { mode: "analytic" }
        });
      }

      case "c6_aux_double": {
        if (diff === "easy") {
          const variant = pick(["aux_basic", "dbl_reverse_recog", "cos2_direct"]);
          if (variant === "dbl_reverse_recog") {
            const bank = [
              { expr: "2\\sin 15^\\circ\\cos 15^\\circ", val: 0.5, tex: "\\frac{1}{2}", why: "$\\sin(30^\\circ) = \\frac{1}{2}$" },
              { expr: "\\cos^2\\!\\left(\\frac{\\pi}{8}\\right) - \\sin^2\\!\\left(\\frac{\\pi}{8}\\right)", val: Math.SQRT2 / 2, tex: "\\frac{\\sqrt{2}}{2}", why: "$\\cos\\!\\left(\\frac{\\pi}{4}\\right) = \\frac{\\sqrt{2}}{2}$" },
              { expr: "1 - 2\\sin^2\\!\\left(\\frac{\\pi}{12}\\right)", val: Math.sqrt(3) / 2, tex: "\\frac{\\sqrt{3}}{2}", why: "$\\cos\\!\\left(\\frac{\\pi}{6}\\right) = \\frac{\\sqrt{3}}{2}$" },
              { expr: "\\frac{2\\tan 15^\\circ}{1 - \\tan^2 15^\\circ}", val: Math.sqrt(3) / 3, tex: "\\frac{\\sqrt{3}}{3}", why: "$\\tan(30^\\circ) = \\frac{\\sqrt{3}}{3}$" }
            ];
            const it = pick(bank);
            return base({
              variant,
              prompt: `Recognize the double-angle identity and evaluate exactly: $$${it.expr}$$`,
              promptClean: `Evaluate $${it.expr}$ exactly.`,
              inputType: "number",
              fields: [{ key: "ans", label: "Exact value", placeholder: "Exact fraction or radical", fmt: "number", expected: it.val }],
              answerTex: it.tex,
              hint: `Collapse into $\\sin(2\\theta)$, $\\cos(2\\theta)$, or $\\tan(2\\theta)$!`,
              solution: `${it.why}.`,
              docKey: "atrig-doublehalf",
              workspaceLink: { mode: "analytic" }
            });
          }
          if (variant === "cos2_direct") {
            const [p, q] = pick([[2, 3], [3, 5], [1, 4], [2, 5], [3, 4]]);
            const sgn = pick([-1, 1]);
            const sF = new Frac(sgn * p, q);
            const c2F = Frac.of(1).sub(sF.mul(sF).mul(2));
            return base({
              variant,
              prompt: `Given $\\sin\\theta = ${sF.tex()}$, find the exact value of $\\cos(2\\theta)$ (no quadrant needed!).`,
              promptClean: `If $\\sin\\theta = ${sF.tex()}$, compute $\\cos(2\\theta)$.`,
              inputType: "number",
              fields: [{ key: "ans", label: "cos(2θ)", placeholder: "Exact fraction", fmt: "number", expected: c2F.val() }],
              answerTex: c2F.tex(),
              hint: `Use $\\cos(2\\theta) = 1 - 2\\sin^2\\theta$ directly!`,
              solution: `$\\cos(2\\theta) = 1 - 2\\left(${sF.tex()}\\right)^2 = ${c2F.tex()}$.`,
              docKey: "atrig-doublehalf",
              workspaceLink: { mode: "analytic" }
            });
          }
          const t = pick([[3, 4, 5], [5, -12, 13], [8, 15, 17], [-3, 4, 5]]);
          const res = analyzeAnalyticTrig("aux", { A: t[0], B: t[1] });
          return base({
            variant,
            prompt: `When $${res.exprTex}$ is rewritten as $k\\sin(x + \\alpha)$ ($k > 0$), find $k$ and $\\cos\\alpha$.`,
            promptClean: `Rewrite $${res.exprTex}$ as $k\\sin(x + \\alpha)$ ($k > 0$) and give $k$ and $\\cos\\alpha$.`,
            inputType: "number",
            fields: [
              { key: "k", label: "Amplitude k", placeholder: "Exact positive value", fmt: "number", expected: t[2] },
              { key: "ca", label: "cos(α) = A/k", placeholder: "Exact fraction", fmt: "number", expected: t[0] / t[2] }
            ],
            answerTex: `k = ${t[2]}, \\quad \\cos\\alpha = ${new Frac(t[0], t[2]).tex()}`,
            hint: `Use $k = \\sqrt{A^2 + B^2}$ and $\\cos\\alpha = A/k$.`,
            solution: `$k = ${t[2]}$ and $\\cos\\alpha = ${new Frac(t[0], t[2]).tex()}$.`,
            docKey: "atrig-sumdiff",
            workspaceLink: { mode: "analytic", state: { kind: "aux", A: t[0], B: t[1] } }
          });
        }

        if (diff === "normal") {
          const variant = pick(["dbl_sin_cos", "dbl_tan", "half_special_deg"]);
          if (variant === "half_special_deg") {
            // Slide 18 Ex 4: sin 67.5, cos 112.5, sin 22.5, tan(pi/8), tan(3pi/8)
            const bank = [
              { expr: "\\sin 67.5^\\circ", val: Math.sqrt(2 + Math.SQRT2) / 2, tex: "\\frac{\\sqrt{2 + \\sqrt{2}}}{2}", why: "$+\\sqrt{\\frac{1 - \\cos 135^\\circ}{2}} = \\frac{\\sqrt{2+\\sqrt{2}}}{2}$" },
              { expr: "\\cos 112.5^\\circ", val: -Math.sqrt(2 - Math.SQRT2) / 2, tex: "-\\frac{\\sqrt{2 - \\sqrt{2}}}{2}", why: "QII $\\implies -\\sqrt{\\frac{1 + \\cos 225^\\circ}{2}} = -\\frac{\\sqrt{2-\\sqrt{2}}}{2}$" },
              { expr: "\\tan\\!\\left(\\frac{\\pi}{8}\\right)", val: Math.SQRT2 - 1, tex: "\\sqrt{2} - 1", why: "$\\frac{1 - \\cos(\\pi/4)}{\\sin(\\pi/4)} = \\sqrt{2} - 1$" },
              { expr: "\\tan\\!\\left(\\frac{3\\pi}{8}\\right)", val: Math.SQRT2 + 1, tex: "\\sqrt{2} + 1", why: "$\\frac{1 - \\cos(3\\pi/4)}{\\sin(3\\pi/4)} = \\sqrt{2} + 1$" }
            ];
            const it = pick(bank);
            return base({
              variant,
              prompt: `Use a half-angle identity to find the exact value of $$${it.expr}$$`,
              promptClean: `Find the exact value of $${it.expr}$.`,
              inputType: "number",
              fields: [{ key: "ans", label: "Exact value (use sqrt)", placeholder: "Exact radical expression using sqrt(...)", fmt: "number", expected: it.val }],
              answerTex: it.tex,
              hint: `Choose the quadrant sign of the half-angle first, then substitute $\\cos(2\\theta)$!`,
              solution: `${it.why}.`,
              docKey: "atrig-doublehalf",
              workspaceLink: { mode: "analytic" }
            });
          }
          const pyth = pick([[3, 5, 2], [4, 5, 3], [5, 13, 2], [12, 13, 4], [8, 17, 3]]);
          const res = analyzeAnalyticTrig("doublehalf", { num: pyth[0], den: pyth[1], quad: pyth[2] });
          const sSign = (pyth[2] <= 2) ? 1 : -1, cSign = (pyth[2] === 1 || pyth[2] === 4) ? 1 : -1;
          const sF = new Frac(sSign * pyth[0], pyth[1]);
          const cF = new Frac(cSign * Math.round(Math.sqrt(pyth[1] * pyth[1] - pyth[0] * pyth[0])), pyth[1]);
          const s2 = sF.mul(cF).mul(2), c2 = Frac.of(1).sub(sF.mul(sF).mul(2)), t2 = s2.div(c2);
          if (variant === "dbl_tan") {
            return base({
              variant,
              prompt: `Given $\\sin\\theta = ${sF.tex()}$ with $\\theta$ in **Quadrant ${pyth[2]}**, find exact values of $\\sin(2\\theta)$ and $\\tan(2\\theta)$.`,
              promptClean: `If $\\sin\\theta = ${sF.tex()}$ in Q${pyth[2]}, find $\\sin(2\\theta)$ and $\\tan(2\\theta)$.`,
              inputType: "number",
              fields: [
                { key: "s2", label: "sin(2θ)", placeholder: "Exact fraction", fmt: "number", expected: s2.val() },
                { key: "t2", label: "tan(2θ)", placeholder: "Exact fraction", fmt: "number", expected: t2.val() }
              ],
              answerTex: `\\sin 2\\theta = ${s2.tex()}, \\quad \\tan 2\\theta = ${t2.tex()}`,
              hint: `Find $\\cos\\theta = ${cF.tex()}$, compute $\\sin 2\\theta$ and $\\cos 2\\theta$, then $\\tan 2\\theta = \\frac{\\sin 2\\theta}{\\cos 2\\theta}$.`,
              solution: `$\\sin 2\\theta = ${s2.tex()}$, $\\cos 2\\theta = ${c2.tex()}$, so $\\tan 2\\theta = ${t2.tex()}$.`,
              docKey: "atrig-doublehalf",
              workspaceLink: { mode: "analytic", state: { kind: "doublehalf", num: pyth[0], den: pyth[1], quad: pyth[2] } }
            });
          }
          return base({
            variant,
            prompt: `Given $\\sin\\theta = ${res.sinTex}$ with $\\theta$ in **Quadrant ${pyth[2]}**, find exact values of $\\sin(2\\theta)$ and $\\cos(2\\theta)$.`,
            promptClean: `If $\\sin\\theta = ${res.sinTex}$ in Q${pyth[2]}, find $\\sin(2\\theta)$ and $\\cos(2\\theta)$.`,
            inputType: "number",
            fields: [
              { key: "s2", label: "sin(2θ)", placeholder: "Exact fraction", fmt: "number", expected: s2.val() },
              { key: "c2", label: "cos(2θ)", placeholder: "Exact fraction", fmt: "number", expected: c2.val() }
            ],
            answerTex: `\\sin 2\\theta = ${s2.tex()}, \\quad \\cos 2\\theta = ${c2.tex()}`,
            hint: `Determine $\\cos\\theta = ${cF.tex()}$ in Q${pyth[2]}, then apply $\\sin 2\\theta = 2\\sin\\theta\\cos\\theta$ and $\\cos 2\\theta = 1 - 2\\sin^2\\theta$.`,
            solution: `$\\sin 2\\theta = ${s2.tex()}$ and $\\cos 2\\theta = ${c2.tex()}$.`,
            docKey: "atrig-doublehalf",
            workspaceLink: { mode: "analytic", state: { kind: "doublehalf", num: pyth[0], den: pyth[1], quad: pyth[2] } }
          });
        }

        if (diff === "hard") {
          const variant = pick(["half_quad_slide19", "aux_max_min", "triple_angle_slide15"]);
          if (variant === "half_quad_slide19") {
            // Slide 19 Ex 6 & Skill Practice 3: half-angle with interval quadrant halving!
            const bank = [
              { given: "\\sin\\alpha = -\\frac{4}{5}", range: "\\pi < \\alpha < \\frac{3\\pi}{2}", sH: 2 / Math.sqrt(5), cH: -1 / Math.sqrt(5), tH: -2, sT: "\\frac{2\\sqrt{5}}{5}", cT: "-\\frac{\\sqrt{5}}{5}", tT: "-2", qH: "QII ($\\frac{\\pi}{2} < \\frac{\\alpha}{2} < \\frac{3\\pi}{4}$)" },
              { given: "\\cos\\alpha = \\frac{5}{13}", range: "\\frac{3\\pi}{2} < \\alpha < 2\\pi", sH: 2 / Math.sqrt(13), cH: -3 / Math.sqrt(13), tH: -2 / 3, sT: "\\frac{2\\sqrt{13}}{13}", cT: "-\\frac{3\\sqrt{13}}{13}", tT: "-\\frac{2}{3}", qH: "QII ($\\frac{3\\pi}{4} < \\frac{\\alpha}{2} < \\pi$)" },
              { given: "\\cos\\alpha = -\\frac{7}{25}", range: "\\pi < \\alpha < \\frac{3\\pi}{2}", sH: 4 / 5, cH: -3 / 5, tH: -4 / 3, sT: "\\frac{4}{5}", cT: "-\\frac{3}{5}", tT: "-\\frac{4}{3}", qH: "QII ($\\frac{\\pi}{2} < \\frac{\\alpha}{2} < \\frac{3\\pi}{4}$)" },
              { given: "\\sin\\alpha = \\frac{24}{25}", range: "\\frac{\\pi}{2} < \\alpha < \\pi", sH: 4 / 5, cH: 3 / 5, tH: 4 / 3, sT: "\\frac{4}{5}", cT: "\\frac{3}{5}", tT: "\\frac{4}{3}", qH: "QI ($\\frac{\\pi}{4} < \\frac{\\alpha}{2} < \\frac{\\pi}{2}$)" }
            ];
            const it = pick(bank);
            return base({
              variant,
              prompt: `Given $${it.given}$ with $${it.range}$, find exact values of $\\sin\\!\\left(\\dfrac{\\alpha}{2}\\right)$ and $\\tan\\!\\left(\\dfrac{\\alpha}{2}\\right)$.`,
              promptClean: `If $${it.given}$ and $${it.range}$, compute $\\sin(\\alpha/2)$ and $\\tan(\\alpha/2)$.`,
              inputType: "number",
              fields: [
                { key: "sh", label: "sin(α/2)", placeholder: "Exact fraction or radical", fmt: "number", expected: it.sH },
                { key: "th", label: "tan(α/2)", placeholder: "Exact integer or fraction", fmt: "number", expected: it.tH }
              ],
              answerTex: `\\sin\\frac{\\alpha}{2} = ${it.sT}, \\quad \\tan\\frac{\\alpha}{2} = ${it.tT}`,
              hint: `Divide the inequality $${it.range}$ by $2$ to find the quadrant of $\\frac{\\alpha}{2}$: ${it.qH}!`,
              solution: `Halving the interval places $\\frac{\\alpha}{2}$ in ${it.qH}, yielding $\\sin\\frac{\\alpha}{2} = ${it.sT}$ and $\\tan\\frac{\\alpha}{2} = ${it.tT}$.`,
              docKey: "atrig-doublehalf",
              workspaceLink: { mode: "analytic" }
            });
          }
          if (variant === "aux_max_min") {
            const [A, B, k] = pick([[3, 4, 5], [5, -12, 13], [-8, 15, 17], [6, -8, 10]]);
            const C = randNZ(-6, 7);
            const cPart = C < 0 ? `- ${Math.abs(C)}` : `+ ${C}`;
            const bPart = B < 0 ? `- ${Math.abs(B)}\\cos x` : `+ ${B}\\cos x`;
            const fTex = `f(x) = ${A}\\sin x ${bPart} ${cPart}`;
            return base({
              variant,
              prompt: `Use the auxiliary-angle form $k\\sin(x + \\alpha) ${cPart}$ to find the exact **minimum** and **maximum** values of $${fTex}$.`,
              promptClean: `Find the exact minimum and maximum values of $${fTex}$.`,
              inputType: "number",
              fields: [
                { key: "min", label: "Minimum value", placeholder: "Exact integer", fmt: "number", expected: C - k },
                { key: "max", label: "Maximum value", placeholder: "Exact integer", fmt: "number", expected: C + k }
              ],
              answerTex: `f_{\\min} = ${C - k}, \\quad f_{\\max} = ${C + k}`,
              hint: `Compute amplitude $k = \\sqrt{A^2 + B^2} = ${k}$, so the range is $[${C} - ${k},\\; ${C} + ${k}]$.`,
              solution: `$k = \\sqrt{(${A})^2 + (${B})^2} = ${k} \\implies f_{\\min} = ${C - k},\\; f_{\\max} = ${C + k}$.`,
              docKey: "atrig-sumdiff",
              workspaceLink: { mode: "analytic", state: { kind: "aux", A, B } }
            });
          }
          // Slide 15 Ex 2: sin(3x) = 3sin x - 4sin^3 x or cos(3x) = 4cos^3 x - 3cos x
          const isSin = Math.random() < 0.5;
          const [p, q] = pick([[1, 3], [2, 3], [1, 4], [3, 4], [2, 5]]);
          const sgn = pick([-1, 1]);
          const vF = new Frac(sgn * p, q);
          const ansF = isSin
            ? vF.mul(3).sub(vF.pow(3).mul(4))
            : vF.pow(3).mul(4).sub(vF.mul(3));
          const fn = isSin ? "sin" : "cos";
          return base({
            variant,
            prompt: `Use the triple-angle identity to compute exact $\\${fn}(3\\theta)$ given $\\${fn}\\theta = ${vF.tex()}$.`,
            promptClean: `If $\\${fn}\\theta = ${vF.tex()}$, find exact $\\${fn}(3\\theta)$.`,
            inputType: "number",
            fields: [{ key: "ans", label: `${fn}(3θ)`, placeholder: "Exact fraction", fmt: "number", expected: ansF.val() }],
            answerTex: ansF.tex(),
            hint: isSin ? `Apply $\\sin 3\\theta = 3\\sin\\theta - 4\\sin^3\\theta$.` : `Apply $\\cos 3\\theta = 4\\cos^3\\theta - 3\\cos\\theta$.`,
            solution: isSin
              ? `$3\\left(${vF.tex()}\\right) - 4\\left(${vF.tex()}\\right)^3 = ${ansF.tex()}$.`
              : `$4\\left(${vF.tex()}\\right)^3 - 3\\left(${vF.tex()}\\right) = ${ansF.tex()}$.`,
            docKey: "atrig-doublehalf",
            workspaceLink: { mode: "analytic" }
          });
        }

        // EXTREME: Quadruple-angle sin(4t), cos(4t) (Slide 14 Skill Practice 1!), Power-reducing range of sin^4 x + cos^2 x (Slide 16 Ex 3!), or full half-angle tan(a/2)
        const variant = pick(["quad_angle_4t", "power_reduce_range", "half_quad_all2"]);
        if (variant === "quad_angle_4t") {
          // Slide 14 Skill Practice 1: cos theta = -3/5 in QIII -> sin(4t) and cos(4t)!
          const pyth = pick([[3, 4, 5, 3], [4, 3, 5, 2], [3, 4, 5, 4]]);
          const quad = pyth[3];
          const cF = new Frac((quad === 1 || quad === 4 ? 1 : -1) * pyth[0], pyth[2]);
          const sF = new Frac((quad <= 2 ? 1 : -1) * pyth[1], pyth[2]);
          const s2 = sF.mul(cF).mul(2), c2 = cF.mul(cF).sub(sF.mul(sF));
          const s4 = s2.mul(c2).mul(2), c4 = c2.mul(c2).sub(s2.mul(s2));
          return base({
            variant,
            prompt: `Given $\\cos\\theta = ${cF.tex()}$ with $\\theta$ in **Quadrant ${quad}**, apply the double-angle formulas twice to find exact values of $\\sin(4\\theta)$ and $\\cos(4\\theta)$.`,
            promptClean: `If $\\cos\\theta = ${cF.tex()}$ in Q${quad}, find exact $\\sin(4\\theta)$ and $\\cos(4\\theta)$.`,
            inputType: "number",
            fields: [
              { key: "s4", label: "sin(4θ)", placeholder: "Exact fraction", fmt: "number", expected: s4.val() },
              { key: "c4", label: "cos(4θ)", placeholder: "Exact fraction", fmt: "number", expected: c4.val() }
            ],
            answerTex: `\\sin 4\\theta = ${s4.tex()}, \\quad \\cos 4\\theta = ${c4.tex()}`,
            hint: `First compute $\\sin 2\\theta = ${s2.tex()}$ and $\\cos 2\\theta = ${c2.tex()}$, then use $\\sin 4\\theta = 2\\sin 2\\theta\\cos 2\\theta$ and $\\cos 4\\theta = \\cos^2 2\\theta - \\sin^2 2\\theta$.`,
            solution: `$\\sin 2\\theta = ${s2.tex()},\\; \\cos 2\\theta = ${c2.tex()} \\implies \\sin 4\\theta = ${s4.tex()},\\; \\cos 4\\theta = ${c4.tex()}$.`,
            docKey: "atrig-doublehalf",
            workspaceLink: { mode: "analytic" }
          });
        }
        if (variant === "power_reduce_range") {
          // Slide 16 Ex 3: f(x) = sin^4 x + cos^2 x = (1 - t)^2 + t = t^2 - t + 1 (t = cos^2 x in [0,1]) -> range [3/4, 1]!
          // Generalized: a * sin^4 x + a * cos^2 x + c => range [3a/4 + c, a + c]
          const a = pick([1, 2, 4]), c = randInt(-3, 4);
          const loF = new Frac(3 * a, 4).add(c), hiF = Frac.of(a + c);
          const aStr = a === 1 ? "" : String(a);
          const cPart = c === 0 ? "" : (c < 0 ? `- ${Math.abs(c)}` : `+ ${c}`);
          const fTex = `f(x) = ${aStr}\\sin^4 x + ${aStr}\\cos^2 x ${cPart}`.trim();
          return base({
            variant,
            prompt: `Using power-reducing identities (or $t = \\cos^2 x \\in [0, 1]$), find the exact **range** of $${fTex}$ in interval notation.`,
            promptClean: `Find the exact range of $${fTex}$ in interval notation.`,
            inputType: "interval",
            fields: [{ key: "ans", label: "Range (interval notation)", placeholder: "Interval notation, e.g. [a, b]", fmt: "interval", expected: `[${loF.str()}, ${hiF.str()}]` }],
            answerTex: `\\left[${loF.tex()},\\; ${hiF.tex()}\\right]`,
            hint: `Power-reducing gives $\\sin^4 x + \\cos^2 x = \\frac{7}{8} + \\frac{1}{8}\\cos 4x$ (or $(t - \\frac{1}{2})^2 + \\frac{3}{4}$ for $t \\in [0, 1]$)!`,
            solution: `Since $\\sin^4 x + \\cos^2 x = \\frac{7}{8} + \\frac{1}{8}\\cos(4x) \\in \\left[\\frac{3}{4}, 1\\right]$, multiplying by $${a}$ and shifting by $${c}$ gives $\\left[${loF.tex()},\\; ${hiF.tex()}\\right]$.`,
            docKey: "atrig-doublehalf",
            workspaceLink: { mode: "analytic" }
          });
        }
        // Half-angle cos(a/2) and sin(a/2) from non-Pythagorean QIII/QIV
        const bank = [
          { given: "\\cos\\alpha = -\\frac{1}{9}", range: "\\pi < \\alpha < \\frac{3\\pi}{2}", sH: Math.sqrt(5) / 3, cH: -2 / 3, sT: "\\frac{\\sqrt{5}}{3}", cT: "-\\frac{2}{3}" },
          { given: "\\cos\\alpha = \\frac{1}{8}", range: "\\frac{3\\pi}{2} < \\alpha < 2\\pi", sH: Math.sqrt(7) / 4, cH: -3 / 4, sT: "\\frac{\\sqrt{7}}{4}", cT: "-\\frac{3}{4}" },
          { given: "\\cos\\alpha = -\\frac{17}{18}", range: "\\pi < \\alpha < \\frac{3\\pi}{2}", sH: Math.sqrt(35) / 6, cH: -1 / 6, sT: "\\frac{\\sqrt{35}}{6}", cT: "-\\frac{1}{6}" }
        ];
        const it = pick(bank);
        return base({
          variant,
          prompt: `Given $${it.given}$ with $${it.range}$, find exact values of $\\sin\\!\\left(\\dfrac{\\alpha}{2}\\right)$ and $\\cos\\!\\left(\\dfrac{\\alpha}{2}\\right)$.`,
          promptClean: `If $${it.given}$ and $${it.range}$, find exact $\\sin(\\alpha/2)$ and $\\cos(\\alpha/2)$.`,
          inputType: "number",
          fields: [
            { key: "sh", label: "sin(α/2) (use sqrt)", placeholder: "Exact radical fraction", fmt: "number", expected: it.sH },
            { key: "ch", label: "cos(α/2)", placeholder: "Exact fraction", fmt: "number", expected: it.cH }
          ],
          answerTex: `\\sin\\frac{\\alpha}{2} = ${it.sT}, \\quad \\cos\\frac{\\alpha}{2} = ${it.cT}`,
          hint: `Halving the interval places $\\frac{\\alpha}{2}$ in Quadrant II ($\\sin > 0,\\; \\cos < 0$).`,
          solution: `$\\sin\\frac{\\alpha}{2} = +\\sqrt{\\frac{1-\\cos\\alpha}{2}} = ${it.sT}$ and $\\cos\\frac{\\alpha}{2} = -\\sqrt{\\frac{1+\\cos\\alpha}{2}} = ${it.cT}$.`,
          docKey: "atrig-doublehalf",
          workspaceLink: { mode: "analytic" }
        });
      }

      case "c6_prodsum": {
        if (diff === "easy") {
          const variant = pick(["p2s_deg", "s2p_deg", "s2p_quot_eval"]);
          if (variant === "p2s_deg") {
            const verified = [
              { expr: "\\cos 15^\\circ\\cos 75^\\circ", val: 0.25, tex: "\\frac{1}{4}", why: "$\\frac{1}{2}[\\cos(-60^\\circ) + \\cos 90^\\circ] = \\frac{1}{2}(\\frac{1}{2} + 0) = \\frac{1}{4}$" },
              { expr: "\\sin 75^\\circ\\sin 15^\\circ", val: 0.25, tex: "\\frac{1}{4}", why: "$\\frac{1}{2}[\\cos 60^\\circ - \\cos 90^\\circ] = \\frac{1}{2}(\\frac{1}{2} - 0) = \\frac{1}{4}$" },
              { expr: "\\sin 15^\\circ\\cos 75^\\circ", val: (2 - Math.sqrt(3)) / 4, tex: "\\frac{2 - \\sqrt{3}}{4}", why: "$\\frac{1}{2}[\\sin 90^\\circ + \\sin(-60^\\circ)] = \\frac{2 - \\sqrt{3}}{4}$" },
              { expr: "\\sin 75^\\circ\\cos 15^\\circ", val: (2 + Math.sqrt(3)) / 4, tex: "\\frac{2 + \\sqrt{3}}{4}", why: "$\\frac{1}{2}[\\sin 90^\\circ + \\sin 60^\\circ] = \\frac{2 + \\sqrt{3}}{4}$" }
            ];
            const it = pick(verified);
            return base({
              variant,
              prompt: `Use a product-to-sum identity to find the exact value of $$${it.expr}$$`,
              promptClean: `Evaluate $${it.expr}$ exactly.`,
              inputType: "number",
              fields: [{ key: "ans", label: "Exact value", placeholder: "Exact fraction or radical", fmt: "number", expected: it.val }],
              answerTex: it.tex,
              hint: `Convert the product into $\\frac{1}{2}[\\dots]$ using angles $u + v = 90^\\circ$ and $u - v = \\pm 60^\\circ$.`,
              solution: `${it.why}.`,
              docKey: "atrig-sumdiff",
              workspaceLink: { mode: "analytic" }
            });
          }
          if (variant === "s2p_deg") {
            const verified = [
              { expr: "\\sin 75^\\circ + \\sin 15^\\circ", val: Math.sqrt(6) / 2, tex: "\\frac{\\sqrt{6}}{2}", why: "$2\\sin 45^\\circ\\cos 30^\\circ = \\frac{\\sqrt{6}}{2}$" },
              { expr: "\\cos 75^\\circ + \\cos 195^\\circ", val: -Math.SQRT2 / 2, tex: "-\\frac{\\sqrt{2}}{2}", why: "$2\\cos 135^\\circ\\cos 60^\\circ = 2(-\\frac{\\sqrt{2}}{2})(\\frac{1}{2}) = -\\frac{\\sqrt{2}}{2}$" },
              { expr: "\\sin 75^\\circ - \\sin 15^\\circ", val: Math.SQRT2 / 2, tex: "\\frac{\\sqrt{2}}{2}", why: "$2\\sin 30^\\circ\\cos 45^\\circ = 2(\\frac{1}{2})(\\frac{\\sqrt{2}}{2}) = \\frac{\\sqrt{2}}{2}$" },
              { expr: "\\cos 15^\\circ - \\cos 75^\\circ", val: Math.SQRT2 / 2, tex: "\\frac{\\sqrt{2}}{2}", why: "$-2\\sin 45^\\circ\\sin(-30^\\circ) = \\frac{\\sqrt{2}}{2}$" }
            ];
            const it = pick(verified);
            return base({
              variant,
              prompt: `Use a sum-to-product identity to evaluate exactly: $$${it.expr}$$`,
              promptClean: `Evaluate $${it.expr}$ exactly.`,
              inputType: "number",
              fields: [{ key: "ans", label: "Exact value (use sqrt)", placeholder: "Exact radical expression", fmt: "number", expected: it.val }],
              answerTex: it.tex,
              hint: `Apply sum-to-product using $\\frac{x+y}{2}$ and $\\frac{x-y}{2}$ — both become special unit-circle angles!`,
              solution: `${it.why}.`,
              docKey: "atrig-sumdiff",
              workspaceLink: { mode: "analytic" }
            });
          }
          // Slide 6 Ex 5: (sin 5x + sin x)/(cos 5x + cos x) = tan(3x) evaluated at x = pi/9 or pi/12
          const bank = [
            { expr: "\\frac{\\sin(5\\cdot 15^\\circ) + \\sin(15^\\circ)}{\\cos(5\\cdot 15^\\circ) + \\cos(15^\\circ)}", val: 1, tex: "1", why: "Collapses to $\\tan(3\\cdot 15^\\circ) = \\tan 45^\\circ = 1$" },
            { expr: "\\frac{\\sin 75^\\circ + \\sin 15^\\circ}{\\cos 75^\\circ + \\cos 15^\\circ}", val: 1, tex: "1", why: "$\\frac{2\\sin 45^\\circ\\cos 30^\\circ}{2\\cos 45^\\circ\\cos 30^\\circ} = \\tan 45^\\circ = 1$" },
            { expr: "\\frac{\\sin 80^\\circ + \\sin 40^\\circ}{\\cos 80^\\circ + \\cos 40^\\circ}", val: Math.sqrt(3), tex: "\\sqrt{3}", why: "$\\frac{2\\sin 60^\\circ\\cos 20^\\circ}{2\\cos 60^\\circ\\cos 20^\\circ} = \\tan 60^\\circ = \\sqrt{3}$" }
          ];
          const it = pick(bank);
          return base({
            variant,
            prompt: `Apply sum-to-product to both numerator and denominator to evaluate exactly: $$${it.expr}$$`,
            promptClean: `Evaluate $${it.expr}$ exactly.`,
            inputType: "number",
            fields: [{ key: "ans", label: "Exact value", placeholder: "Exact integer or radical", fmt: "number", expected: it.val }],
            answerTex: it.tex,
            hint: `Use $\\frac{\\sin x + \\sin y}{\\cos x + \\cos y} = \\tan\\!\\left(\\frac{x+y}{2}\\right)$!`,
            solution: `${it.why}.`,
            docKey: "atrig-sumdiff",
            workspaceLink: { mode: "analytic" }
          });
        }

        if (diff === "normal") {
          const variant = pick(["p2s_rad_slide3", "s2p_rad_slide5", "s2p_quot_neg_slide6"]);
          if (variant === "p2s_rad_slide3") {
            const bank = [
              { expr: "\\cos\\!\\left(\\frac{\\pi}{12}\\right)\\cos\\!\\left(\\frac{7\\pi}{12}\\right)", val: -0.25, tex: "-\\frac{1}{4}", why: "$\\frac{1}{2}[\\cos(-\\frac{\\pi}{2}) + \\cos(\\frac{2\\pi}{3})] = \\frac{1}{2}(0 - \\frac{1}{2}) = -\\frac{1}{4}$" },
              { expr: "\\sin\\!\\left(\\frac{5\\pi}{12}\\right)\\cos\\!\\left(\\frac{\\pi}{12}\\right)", val: (2 + Math.sqrt(3)) / 4, tex: "\\frac{2 + \\sqrt{3}}{4}", why: "$\\frac{1}{2}[\\sin\\frac{\\pi}{2} + \\sin\\frac{\\pi}{3}] = \\frac{2+\\sqrt{3}}{4}$" },
              { expr: "\\sin\\!\\left(\\frac{7\\pi}{12}\\right)\\sin\\!\\left(\\frac{\\pi}{12}\\right)", val: 0.25, tex: "\\frac{1}{4}", why: "$\\frac{1}{2}[\\cos\\frac{\\pi}{2} - \\cos\\frac{2\\pi}{3}] = \\frac{1}{2}(0 + \\frac{1}{2}) = \\frac{1}{4}$" },
              { expr: "\\cos\\!\\left(\\frac{5\\pi}{12}\\right)\\sin\\!\\left(\\frac{\\pi}{12}\\right)", val: (2 - Math.sqrt(3)) / 4, tex: "\\frac{2 - \\sqrt{3}}{4}", why: "$\\frac{1}{2}[\\sin\\frac{\\pi}{2} - \\sin\\frac{\\pi}{3}] = \\frac{2-\\sqrt{3}}{4}$" }
            ];
            const it = pick(bank);
            return base({
              variant,
              prompt: `Use a product-to-sum formula to find the exact value of $$${it.expr}$$`,
              promptClean: `Evaluate $${it.expr}$ exactly.`,
              inputType: "number",
              fields: [{ key: "ans", label: "Exact value", placeholder: "Exact fraction or radical", fmt: "number", expected: it.val }],
              answerTex: it.tex,
              hint: `Apply product-to-sum with sum and difference of the radian angles.`,
              solution: `${it.why}.`,
              docKey: "atrig-sumdiff",
              workspaceLink: { mode: "analytic" }
            });
          }
          if (variant === "s2p_rad_slide5") {
            const verified = [
              { expr: "\\sin\\!\\left(\\frac{7\\pi}{12}\\right) - \\sin\\!\\left(\\frac{\\pi}{12}\\right)", val: Math.SQRT2 / 2, tex: "\\frac{\\sqrt{2}}{2}", why: "$2\\sin\\frac{\\pi}{4}\\cos\\frac{\\pi}{3} = \\frac{\\sqrt{2}}{2}$" },
              { expr: "\\cos\\!\\left(\\frac{5\\pi}{12}\\right) + \\cos\\!\\left(\\frac{\\pi}{12}\\right)", val: Math.sqrt(6) / 2, tex: "\\frac{\\sqrt{6}}{2}", why: "$2\\cos\\frac{\\pi}{4}\\cos\\frac{\\pi}{6} = \\frac{\\sqrt{6}}{2}$" },
              { expr: "\\cos\\!\\left(\\frac{11\\pi}{12}\\right) - \\cos\\!\\left(\\frac{5\\pi}{12}\\right)", val: -Math.sqrt(6) / 2, tex: "-\\frac{\\sqrt{6}}{2}", why: "$-2\\sin\\frac{2\\pi}{3}\\sin\\frac{\\pi}{4} = -\\frac{\\sqrt{6}}{2}$" },
              { expr: "\\sin\\!\\left(\\frac{11\\pi}{12}\\right) + \\sin\\!\\left(\\frac{5\\pi}{12}\\right)", val: Math.sqrt(6) / 2, tex: "\\frac{\\sqrt{6}}{2}", why: "$2\\sin\\frac{2\\pi}{3}\\cos\\frac{\\pi}{4} = \\frac{\\sqrt{6}}{2}$" }
            ];
            const it = pick(verified);
            return base({
              variant,
              prompt: `Use a sum-to-product formula to find the exact value of $$${it.expr}$$`,
              promptClean: `Evaluate $${it.expr}$ exactly.`,
              inputType: "number",
              fields: [{ key: "ans", label: "Exact value (use sqrt)", placeholder: "Exact radical expression", fmt: "number", expected: it.val }],
              answerTex: it.tex,
              hint: `Compute the average $\\frac{x+y}{2}$ and half-difference $\\frac{x-y}{2}$ — both are special radian angles!`,
              solution: `${it.why}.`,
              docKey: "atrig-sumdiff",
              workspaceLink: { mode: "analytic" }
            });
          }
          // Slide 6 Ex 6: (cos 3x - cos x)/(sin 3x - sin x) = -tan(2x)
          const bank = [
            { expr: "\\frac{\\cos 75^\\circ - \\cos 15^\\circ}{\\sin 75^\\circ - \\sin 15^\\circ}", val: -1, tex: "-1", why: "$\\frac{-2\\sin 45^\\circ\\sin 30^\\circ}{2\\sin 30^\\circ\\cos 45^\\circ} = -\\tan 45^\\circ = -1$" },
            { expr: "\\frac{\\cos 80^\\circ - \\cos 40^\\circ}{\\sin 80^\\circ - \\sin 40^\\circ}", val: -Math.sqrt(3), tex: "-\\sqrt{3}", why: "$-\\tan 60^\\circ = -\\sqrt{3}$" },
            { expr: "\\frac{\\cos 50^\\circ - \\cos 10^\\circ}{\\sin 50^\\circ - \\sin 10^\\circ}", val: -Math.sqrt(3) / 3, tex: "-\\frac{\\sqrt{3}}{3}", why: "$-\\tan 30^\\circ = -\\frac{\\sqrt{3}}{3}$" }
          ];
          const it = pick(bank);
          return base({
            variant,
            prompt: `Simplify using sum-to-product identities and evaluate exactly: $$${it.expr}$$`,
            promptClean: `Evaluate $${it.expr}$ exactly.`,
            inputType: "number",
            fields: [{ key: "ans", label: "Exact value", placeholder: "Exact integer or radical", fmt: "number", expected: it.val }],
            answerTex: it.tex,
            hint: `Use $\\frac{\\cos x - \\cos y}{\\sin x - \\sin y} = -\\tan\\!\\left(\\frac{x+y}{2}\\right)$ — watch the leading negative sign!`,
            solution: `${it.why}.`,
            docKey: "atrig-sumdiff",
            workspaceLink: { mode: "analytic" }
          });
        }

        if (diff === "hard") {
          const variant = pick(["s2p_eq_3x_x", "p2s_half_deg", "p2s_coeff_match"]);
          if (variant === "s2p_eq_3x_x") {
            // Slide 11 Ex 9 of §6.5: cos 3x + cos x = 0, sin 3x + sin x = 0, cos 3x - cos x = 0
            const bank = [
              { eq: "\\cos(3x) + \\cos x = 0", ans: [Math.PI / 4, Math.PI / 2, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (3 * Math.PI) / 2, (7 * Math.PI) / 4], tex: "\\left\\{\\frac{\\pi}{4},\\; \\frac{\\pi}{2},\\; \\frac{3\\pi}{4},\\; \\frac{5\\pi}{4},\\; \\frac{3\\pi}{2},\\; \\frac{7\\pi}{4}\\right\\}", why: "$2\\cos(2x)\\cos x = 0$" },
              { eq: "\\sin(3x) + \\sin x = 0", ans: [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2], tex: "\\left\\{0,\\; \\frac{\\pi}{2},\\; \\pi,\\; \\frac{3\\pi}{2}\\right\\}", why: "$2\\sin(2x)\\cos x = 0$" },
              { eq: "\\cos(3x) - \\cos x = 0", ans: [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2], tex: "\\left\\{0,\\; \\frac{\\pi}{2},\\; \\pi,\\; \\frac{3\\pi}{2}\\right\\}", why: "$-2\\sin(2x)\\sin x = 0$" }
            ];
            const it = pick(bank);
            return base({
              variant,
              prompt: `Factor using a sum-to-product identity and solve over $[0, 2\\pi)$: $$${it.eq}$$`,
              promptClean: `Solve $${it.eq}$ on $[0, 2\\pi)$.`,
              inputType: "set",
              fields: [{ key: "ans", label: "Solutions in [0, 2π) (use pi)", placeholder: "Comma-separated multiples of pi", fmt: "set", expected: it.ans }],
              answerTex: it.tex,
              hint: `Convert the sum/difference into a product (${it.why}) and set each factor equal to $0$ on $[0, 2\\pi)$.`,
              solution: `${it.why} yields $${it.tex}$.`,
              docKey: "atrig-equations",
              workspaceLink: { mode: "analytic" }
            });
          }
          if (variant === "p2s_half_deg") {
            const bank = [
              { expr: "\\sin 52.5^\\circ\\cos 7.5^\\circ", val: (Math.sqrt(3) + Math.SQRT2) / 4, tex: "\\frac{\\sqrt{3} + \\sqrt{2}}{4}", why: "$\\frac{1}{2}[\\sin 60^\\circ + \\sin 45^\\circ] = \\frac{\\sqrt{3}+\\sqrt{2}}{4}$" },
              { expr: "\\cos 52.5^\\circ\\cos 7.5^\\circ", val: (Math.SQRT2 + 1) / 4, tex: "\\frac{\\sqrt{2} + 1}{4}", why: "$\\frac{1}{2}[\\cos 45^\\circ + \\cos 60^\\circ] = \\frac{\\sqrt{2}+1}{4}$" },
              { expr: "\\sin 37.5^\\circ\\sin 7.5^\\circ", val: (Math.sqrt(3) - Math.SQRT2) / 4, tex: "\\frac{\\sqrt{3} - \\sqrt{2}}{4}", why: "$\\frac{1}{2}[\\cos 30^\\circ - \\cos 45^\\circ] = \\frac{\\sqrt{3}-\\sqrt{2}}{4}$" }
            ];
            const it = pick(bank);
            return base({
              variant,
              prompt: `Use a product-to-sum formula to evaluate exactly: $$${it.expr}$$`,
              promptClean: `Evaluate $${it.expr}$ exactly.`,
              inputType: "number",
              fields: [{ key: "ans", label: "Exact value (use sqrt)", placeholder: "Exact radical fraction", fmt: "number", expected: it.val }],
              answerTex: it.tex,
              hint: `Notice the sum and difference of the two angles are special angles ($30^\\circ, 45^\\circ, 60^\\circ$)!`,
              solution: `${it.why}.`,
              docKey: "atrig-sumdiff",
              workspaceLink: { mode: "analytic" }
            });
          }
          // Algebraic product-to-sum frequencies (Slide 3 Ex 1)
          const a = pick([5, 6, 7, 8]), b = pick([2, 3, 4]);
          const p = a + b, q = a - b;
          return base({
            variant,
            prompt: `Rewrite $2\\sin(${a}x)\\cos(${b}x)$ as $\\sin(px) + \\sin(qx)$ ($p > q > 0$) and give $p$ and $q$.`,
            promptClean: `Write $2\\sin(${a}x)\\cos(${b}x) = \\sin(px) + \\sin(qx)$ ($p > q > 0$) and find $p, q$.`,
            inputType: "number",
            fields: [
              { key: "p", label: "Frequency p", placeholder: "Positive integer", fmt: "number", expected: p },
              { key: "q", label: "Frequency q", placeholder: "Positive integer", fmt: "number", expected: q }
            ],
            answerTex: `p = ${p}, \\quad q = ${q}`,
            hint: `Use $2\\sin u\\cos v = \\sin(u + v) + \\sin(u - v)$.`,
            solution: `$2\\sin(${a}x)\\cos(${b}x) = \\sin(${p}x) + \\sin(${q}x)$, so $p = ${p},\\; q = ${q}$.`,
            docKey: "atrig-sumdiff",
            workspaceLink: { mode: "analytic" }
          });
        }

        // EXTREME: Harder sum-to-product equations, classic triple-product cos20 cos40 cos80 = 1/8, or pi/24 product-to-sum!
        const variant = pick(["s2p_eq_hard", "triple_prod_classic", "p2s_rad24"]);
        if (variant === "s2p_eq_hard") {
          const bank = [
            { eq: "\\sin(3x) - \\sin x = 0", ans: [0, Math.PI / 4, (3 * Math.PI) / 4, Math.PI, (5 * Math.PI) / 4, (7 * Math.PI) / 4], tex: "\\left\\{0,\\; \\frac{\\pi}{4},\\; \\frac{3\\pi}{4},\\; \\pi,\\; \\frac{5\\pi}{4},\\; \\frac{7\\pi}{4}\\right\\}", why: "$2\\sin x\\cos(2x) = 0$" },
            { eq: "\\sin(2x) + \\sin x = 0", ans: [0, (2 * Math.PI) / 3, Math.PI, (4 * Math.PI) / 3], tex: "\\left\\{0,\\; \\frac{2\\pi}{3},\\; \\pi,\\; \\frac{4\\pi}{3}\\right\\}", why: "$\\sin x(2\\cos x + 1) = 0$" },
            { eq: "\\cos(2x) + \\cos x = 0", ans: [Math.PI / 3, Math.PI, (5 * Math.PI) / 3], tex: "\\left\\{\\frac{\\pi}{3},\\; \\pi,\\; \\frac{5\\pi}{3}\\right\\}", why: "$2\\cos\\frac{3x}{2}\\cos\\frac{x}{2} = 0$ (or $(2\\cos x - 1)(\\cos x + 1) = 0$)" }
          ];
          const it = pick(bank);
          return base({
            variant,
            prompt: `Solve the trigonometric equation over $[0, 2\\pi)$ using sum-to-product (or double-angle) factoring: $$${it.eq}$$`,
            promptClean: `Solve $${it.eq}$ on $[0, 2\\pi)$.`,
            inputType: "set",
            fields: [{ key: "ans", label: "Solutions in [0, 2π) (use pi)", placeholder: "Comma-separated multiples of pi", fmt: "set", expected: it.ans }],
            answerTex: it.tex,
            hint: `Factor into ${it.why} and list ALL distinct solutions in $[0, 2\\pi)$.`,
            solution: `${it.why} yields $${it.tex}$.`,
            docKey: "atrig-equations",
            workspaceLink: { mode: "analytic" }
          });
        }
        if (variant === "triple_prod_classic") {
          const verified = [
            { expr: "\\cos 20^\\circ\\cos 40^\\circ\\cos 80^\\circ", val: 0.125, tex: "\\frac{1}{8}", why: "Multiply top & bottom by $8\\sin 20^\\circ$ and telescope $\\sin(2\\theta)$: $\\frac{\\sin 160^\\circ}{8\\sin 20^\\circ} = \\frac{1}{8}$" },
            { expr: "\\sin 10^\\circ\\sin 50^\\circ\\sin 70^\\circ", val: 0.125, tex: "\\frac{1}{8}", why: "Using cofunctions $\\cos 80^\\circ\\cos 40^\\circ\\cos 20^\\circ = \\frac{1}{8}$" },
            { expr: "\\frac{\\sin 85^\\circ - \\sin 25^\\circ}{\\cos 85^\\circ + \\cos 25^\\circ}", val: Math.sqrt(3) / 3, tex: "\\frac{\\sqrt{3}}{3}", why: "$\\frac{2\\sin 30^\\circ\\cos 55^\\circ}{2\\cos 55^\\circ\\cos 30^\\circ} = \\tan 30^\\circ = \\frac{\\sqrt{3}}{3}$" },
            { expr: "\\frac{\\sin 100^\\circ - \\sin 10^\\circ}{\\cos 100^\\circ + \\cos 10^\\circ}", val: 1, tex: "1", why: "$\\frac{2\\sin 45^\\circ\\cos 55^\\circ}{2\\cos 55^\\circ\\cos 45^\\circ} = \\tan 45^\\circ = 1$" }
          ];
          const it = pick(verified);
          return base({
            variant,
            prompt: `Evaluate this classic analytic-trigonometry expression exactly: $$${it.expr}$$`,
            promptClean: `Find the exact value of $${it.expr}$.`,
            inputType: "number",
            fields: [{ key: "ans", label: "Exact value", placeholder: "Exact fraction or radical", fmt: "number", expected: it.val }],
            answerTex: it.tex,
            hint: `Apply sum-to-product (or telescope $\\sin 2\\theta = 2\\sin\\theta\\cos\\theta$) so the non-special angle cancels cleanly!`,
            solution: `${it.why}.`,
            docKey: "atrig-sumdiff",
            workspaceLink: { mode: "analytic" }
          });
        }
        // pi/24 product-to-sum!
        const bank24 = [
          { expr: "\\sin\\!\\left(\\frac{13\\pi}{24}\\right)\\cos\\!\\left(\\frac{5\\pi}{24}\\right)", val: (Math.SQRT2 + Math.sqrt(3)) / 4, tex: "\\frac{\\sqrt{2} + \\sqrt{3}}{4}", why: "$\\frac{1}{2}[\\sin\\frac{3\\pi}{4} + \\sin\\frac{\\pi}{3}] = \\frac{\\sqrt{2} + \\sqrt{3}}{4}$" },
          { expr: "\\cos\\!\\left(\\frac{7\\pi}{24}\\right)\\cos\\!\\left(\\frac{\\pi}{24}\\right)", val: (Math.SQRT2 + 1) / 4, tex: "\\frac{\\sqrt{2} + 1}{4}", why: "$\\frac{1}{2}[\\cos\\frac{\\pi}{4} + \\cos\\frac{\\pi}{3}] = \\frac{\\sqrt{2} + 1}{4}$" },
          { expr: "\\sin\\!\\left(\\frac{11\\pi}{24}\\right)\\sin\\!\\left(\\frac{5\\pi}{24}\\right)", val: (Math.SQRT2 + 1) / 4, tex: "\\frac{\\sqrt{2} + 1}{4}", why: "$\\frac{1}{2}[\\cos\\frac{\\pi}{4} - \\cos\\frac{2\\pi}{3}] = \\frac{\\sqrt{2} + 1}{4}$" }
        ];
        const it = pick(bank24);
        return base({
          variant,
          prompt: `Use a product-to-sum formula to find the exact value of $$${it.expr}$$`,
          promptClean: `Evaluate $${it.expr}$ exactly.`,
          inputType: "number",
          fields: [{ key: "ans", label: "Exact value (use sqrt)", placeholder: "Exact radical fraction", fmt: "number", expected: it.val }],
          answerTex: it.tex,
          hint: `Both $u + v$ and $u - v$ reduce cleanly to special multiples of $\\frac{\\pi}{4}$ and $\\frac{\\pi}{3}$!`,
          solution: `${it.why}.`,
          docKey: "atrig-sumdiff",
          workspaceLink: { mode: "analytic" }
        });
      }

      case "c6_trigeq": {
        const bank = {
          easy: [
            { v: "lin_sin", eq: "2\\sin x - 1 = 0", ans: [Math.PI / 6, (5 * Math.PI) / 6], ansT: "\\left\\{\\frac{\\pi}{6},\\; \\frac{5\\pi}{6}\\right\\}", id: "mult_sin", why: "$\\sin x = \\frac{1}{2}$ in QI and QII" },
            { v: "lin_cos", eq: "2\\cos x + \\sqrt{3} = 0", ans: [(5 * Math.PI) / 6, (7 * Math.PI) / 6], ansT: "\\left\\{\\frac{5\\pi}{6},\\; \\frac{7\\pi}{6}\\right\\}", id: "quad_cos", why: "$\\cos x = -\\frac{\\sqrt{3}}{2}$ in QII and QIII" },
            { v: "lin_tan_slide7", eq: "2\\tan x = \\sqrt{3} - \\tan x", ans: [Math.PI / 6, (7 * Math.PI) / 6], ansT: "\\left\\{\\frac{\\pi}{6},\\; \\frac{7\\pi}{6}\\right\\}", id: "mult_sin", why: "$3\\tan x = \\sqrt{3} \\implies \\tan x = \\frac{\\sqrt{3}}{3}$" },
            { v: "lin_cos_slide7", eq: "3\\cos x = 2\\sqrt{2} - \\cos x", ans: [Math.PI / 4, (7 * Math.PI) / 4], ansT: "\\left\\{\\frac{\\pi}{4},\\; \\frac{7\\pi}{4}\\right\\}", id: "quad_cos", why: "$4\\cos x = 2\\sqrt{2} \\implies \\cos x = \\frac{\\sqrt{2}}{2}$" }
          ],
          normal: [
            { v: "mult_sin2x", eq: "2\\sin(2x) - \\sqrt{3} = 0", ans: [Math.PI / 6, Math.PI / 3, (7 * Math.PI) / 6, (4 * Math.PI) / 3], ansT: "\\left\\{\\frac{\\pi}{6},\\; \\frac{\\pi}{3},\\; \\frac{7\\pi}{6},\\; \\frac{4\\pi}{3}\\right\\}", id: "mult_sin", why: "$2x \\in \\{\\frac{\\pi}{3}, \\frac{2\\pi}{3}, \\frac{7\\pi}{3}, \\frac{8\\pi}{3}\\}$" },
            { v: "half_cos", eq: "2\\cos\\!\\left(\\frac{x}{2}\\right) - \\sqrt{3} = 0", ans: [Math.PI / 3], ansT: "\\left\\{\\frac{\\pi}{3}\\right\\}", id: "half_sin", why: "$\\frac{x}{2} \\in [0, \\pi) \\implies \\frac{x}{2} = \\frac{\\pi}{6} \\implies x = \\frac{\\pi}{3}$" },
            { v: "shift_tan_slide9", eq: "\\tan\\!\\left(x - \\frac{\\pi}{4}\\right) = -1", ans: [0, Math.PI], ansT: "\\{0,\\; \\pi\\}", id: "mult_sin", why: "$x - \\frac{\\pi}{4} = \\frac{3\\pi}{4} + n\\pi \\implies x = \\pi + n\\pi$" },
            { v: "quad_sin_slide10", eq: "2\\sin^2 x + 7\\sin x - 4 = 0", ans: [Math.PI / 6, (5 * Math.PI) / 6], ansT: "\\left\\{\\frac{\\pi}{6},\\; \\frac{5\\pi}{6}\\right\\}", id: "quad_cos", why: "$(2\\sin x - 1)(\\sin x + 4) = 0$; discard $\\sin x = -4$" },
            { v: "quad_cos", eq: "2\\cos^2 x - \\cos x - 1 = 0", ans: [0, (2 * Math.PI) / 3, (4 * Math.PI) / 3], ansT: "\\left\\{0,\\; \\frac{2\\pi}{3},\\; \\frac{4\\pi}{3}\\right\\}", id: "quad_cos", why: "$(2\\cos x + 1)(\\cos x - 1) = 0$" }
          ],
          hard: [
            { v: "pyth_sub_slide10", eq: "6\\cos^2 x - 7\\sin x = 1", ans: [Math.PI / 6, (5 * Math.PI) / 6], ansT: "\\left\\{\\frac{\\pi}{6},\\; \\frac{5\\pi}{6}\\right\\}", id: "quad_cos", why: "$6(1-\\sin^2 x) - 7\\sin x = 1 \\implies (3\\sin x + 5)(2\\sin x - 1) = 0$" },
            { v: "sec_tan_slide12", eq: "\\sec^2 x - \\tan x = 1", ans: [0, Math.PI / 4, Math.PI, (5 * Math.PI) / 4], ansT: "\\left\\{0,\\; \\frac{\\pi}{4},\\; \\pi,\\; \\frac{5\\pi}{4}\\right\\}", id: "factor_trap", why: "$(1+\\tan^2 x) - \\tan x = 1 \\implies \\tan x(\\tan x - 1) = 0$" },
            { v: "factor_trap_tan", eq: "\\tan x\\sin^2 x = \\tan x", ans: [0, Math.PI], ansT: "\\{0,\\; \\pi\\}", id: "factor_trap", why: "$\\tan x(\\sin^2 x - 1) = -\\tan x\\cos^2 x = 0$, excluding $\\cos x = 0$ where $\\tan x$ is undefined" },
            { v: "factor_trap_cot", eq: "\\cot x\\cos^2 x = \\cot x", ans: [Math.PI / 2, (3 * Math.PI) / 2], ansT: "\\left\\{\\frac{\\pi}{2},\\; \\frac{3\\pi}{2}\\right\\}", id: "factor_trap", why: "$\\cot x(\\cos^2 x - 1) = 0$, excluding $\\sin x = 0$ where $\\cot x$ is undefined" },
            { v: "dbl_angle_eq", eq: "\\sin(2x) = \\cos x", ans: [Math.PI / 6, Math.PI / 2, (5 * Math.PI) / 6, (3 * Math.PI) / 2], ansT: "\\left\\{\\frac{\\pi}{6},\\; \\frac{\\pi}{2},\\; \\frac{5\\pi}{6},\\; \\frac{3\\pi}{2}\\right\\}", id: "mult_sin", why: "$\\cos x(2\\sin x - 1) = 0$ (never divide by $\\cos x$!)" }
          ],
          extreme: [
            { v: "sq_ext_slide11", eq: "\\sin x + 1 = \\cos x", ans: [0, (3 * Math.PI) / 2], ansT: "\\left\\{0,\\; \\frac{3\\pi}{2}\\right\\}", id: "factor_trap", why: "Squaring gives $\\sin x(\\sin x + 1) = 0$; checking original rejects $x = \\pi$ (extraneous!)" },
            { v: "sq_ext_cos", eq: "\\cos x + 1 = \\sin x", ans: [Math.PI / 2, Math.PI], ansT: "\\left\\{\\frac{\\pi}{2},\\; \\pi\\right\\}", id: "factor_trap", why: "Squaring gives $\\cos x(\\cos x + 1) = 0$; checking original rejects $x = \\frac{3\\pi}{2}$ (extraneous!)" },
            { v: "triple_angle_eq", eq: "2\\sin(3x) = \\sqrt{3}", ans: [Math.PI / 9, (2 * Math.PI) / 9, (7 * Math.PI) / 9, (8 * Math.PI) / 9, (13 * Math.PI) / 9, (14 * Math.PI) / 9], ansT: "\\left\\{\\frac{\\pi}{9},\\; \\frac{2\\pi}{9},\\; \\frac{7\\pi}{9},\\; \\frac{8\\pi}{9},\\; \\frac{13\\pi}{9},\\; \\frac{14\\pi}{9}\\right\\}", id: "mult_sin", why: "$3x \\in [0, 6\\pi)$ has $6$ solutions with $\\sin(3x) = \\frac{\\sqrt{3}}{2}$" },
            { v: "dbl_cos2x_eq", eq: "\\cos(2x) + \\sin x = 0", ans: [Math.PI / 2, (7 * Math.PI) / 6, (11 * Math.PI) / 6], ansT: "\\left\\{\\frac{\\pi}{2},\\; \\frac{7\\pi}{6},\\; \\frac{11\\pi}{6}\\right\\}", id: "quad_cos", why: "$1 - 2\\sin^2 x + \\sin x = 0 \\implies (2\\sin x + 1)(\\sin x - 1) = 0$" },
            { v: "half_empty_trap", eq: "\\sin\\!\\left(\\frac{x}{2}\\right) + 1 = 0", ans: [], ansT: "\\emptyset \\text{ (no solution)}", id: "half_sin", why: "Since $x \\in [0, 2\\pi) \\implies \\frac{x}{2} \\in [0, \\pi)$, $\\sin(x/2) \\ge 0$ can never equal $-1$" },
            { v: "aux_eq_ext", eq: "\\sqrt{3}\\sin x + \\cos x = 1", ans: [0, (2 * Math.PI) / 3], ansT: "\\left\\{0,\\; \\frac{2\\pi}{3}\\right\\}", id: "mult_sin", why: "Rewrite as $2\\sin(x + \\frac{\\pi}{6}) = 1 \\implies x + \\frac{\\pi}{6} \\in \\{\\frac{\\pi}{6}, \\frac{5\\pi}{6}\\}$" }
          ]
        };
        const item = pick(bank[diff]);
        return base({
          variant: item.v,
          prompt: `Solve the trigonometric equation over the interval $[0, 2\\pi)$: $$${item.eq}$$`,
          promptClean: `Solve $${item.eq}$ on $[0, 2\\pi)$.`,
          inputType: "set",
          fields: [{ key: "ans", label: "Solutions in [0, 2π) (comma-separated, use pi or 'no solution')", placeholder: "Comma-separated multiples of pi, or 'no solution'", fmt: "set", expected: item.ans }],
          answerTex: item.ansT,
          hint: `For multiple angles $kx$, solve over $[0, 2k\\pi)$ then divide by $k$. Never divide out a factor that can equal $0$, and check for extraneous roots if squaring both sides!`,
          solution: `${item.why}, giving $${item.ansT}$ on $[0, 2\\pi)$.`,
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
