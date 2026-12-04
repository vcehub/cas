// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
/**
 * ClassPad Statistics: calculation layer. Pure TypeScript, no React, no imports.
 * Every function takes plain data and returns lines the screen only has to lay out.
 *
 * A result line is { label, value, text }: label as the device shows it, value the
 * number (or list / matrix / string) behind it, text the value as the device writes it.
 *
 * Functions
 *   formatStat(v)                          number -> device text (8 sig digits, 7 dp at most, E-notation below 0.01)
 *   oneVariable(x, freq?, settings?)       StatResult: x̄ Σx Σx² σx sx n minX Q1 Med Q3 maxX Mode ModeN ModeF
 *   twoVariable(x, y, freq?, settings?)    StatResult: x̄ … n ȳ Σy Σy² σy sy Σxy minX maxX minY maxY
 *   REGRESSION_TYPES                       the eleven types with name, model formula, shown lines
 *   regression(type, x, y, freq?)          RegressionResult: StatResult + model (predict, equation text) + residuals
 *   residuals(model, x, y)                 y - model(x) per row
 *   regressionCurve(model, xmin, xmax, n)  points for drawing the fitted curve
 *   DISTRIBUTIONS                          wizard entries with their input labels
 *   distribution(kind, params)             StatResult for the PD / CD / inverse wizards (normal, t, χ², F, binomial, Poisson, geometric, hypergeometric)
 *   confidenceInterval(kind, mode, p)      StatResult for the six intervals (two-sample ones included)
 *   hypothesisTest(kind, mode, p)          StatResult for the z / t / proportion tests, χ², GOF, ANOVA; others return notAvailable
 *   histogramBins(x, freq, hStart, hStep)  bars { lo, hi, xc, fc } as the trace shows them
 *   defaultInterval(x)                     { hStart, hStep } the Set Interval dialog offers
 *   boxPlot(x, freq?, showOutliers, s?)    five numbers, whisker ends, outliers, trace order
 *   scatterPoints(x, y)                    [{x,y}] in list order
 *   normalProbabilityPlot(x, freq?)        [{z, x}] sorted
 *   normalCurve(mean, sd, lo, hi, n)       points of the NDist curve
 * Types: StatLine, StatResult, StatSettings, NotAvailable.
 * Anything not offered returns { notAvailable: true, reason }.
 */

export type StatValue = number | string | number[] | number[][];
export type StatLine = { label: string; value: StatValue; text: string };
export type StatResult = {
  title: string;
  /** Second heading line in the result window (model formula, hypothesis such as μ≠0). */
  subtitle?: string;
  lines: StatLine[];
  /** System variables the calculation also sets (Expected, ModeStat), not shown as lines. */
  variables?: Record<string, StatValue>;
};
export type NotAvailable = { notAvailable: true; reason: string };
export type StatSettings = {
  /** Basic Format "Q1, Q3 on Data". Off by default. */
  q1q3OnData?: boolean;
};

export class StatError extends Error {
  constructor(
    public title: string,
    message: string,
  ) {
    super(message);
  }
}

// ------------------------------------------------------------------ formatting

/** The number as a statistics result window writes it. */
export function formatStat(v: number): string {
  if (Number.isNaN(v)) return "undef";
  if (v >= 5e298) return "5E+298";
  if (v <= -5e298) return "-5E+298";
  if (v === 0) return "0";
  const a = Math.abs(v);
  if (a >= 1e10) return sci(v, 7);
  const dp = Math.max(0, Math.min(7, 7 - Math.floor(Math.log10(a))));
  const r = Number(v.toFixed(dp));
  if (r === 0) return sci(v, 7);
  if (Math.abs(r) < 0.01) return sci(r, 7);
  return String(r);
}
function sci(v: number, digits: number): string {
  const s = Number(v.toPrecision(digits + 1)).toExponential();
  const [m, e] = s.split("e") as [string, string];
  return `${m}E${e}`;
}
const line = (label: string, value: StatValue): StatLine => ({
  label,
  value,
  text: typeof value === "number" ? formatStat(value) : Array.isArray(value) ? JSON.stringify(value) : value,
});
/** A probability the CD wizards show cut off, not rounded, at 7 decimals (a guess). */
const lineCut = (label: string, v: number): StatLine => ({ label, value: v, text: formatStat(Math.floor(v * 1e7 + 1e-6) / 1e7) });
const fmt15 = (v: number) => String(Number(v.toPrecision(15)));

// ------------------------------------------------------------------ special functions

const LANCZOS = [
  0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059,
  12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7,
];
export function lgamma(x: number): number {
  if (x < 0.5) return Math.log(Math.PI / Math.abs(Math.sin(Math.PI * x))) - lgamma(1 - x);
  x -= 1;
  let a = LANCZOS[0]!;
  const t = x + 7.5;
  for (let i = 1; i < 9; i++) a += LANCZOS[i]! / (x + i);
  return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a);
}
/** Regularised lower incomplete gamma P(a,x). */
function gammaP(a: number, x: number): number {
  if (x <= 0) return 0;
  if (x < a + 1) {
    let sum = 1 / a;
    let del = sum;
    for (let n = 1; n < 1000; n++) {
      del *= x / (a + n);
      sum += del;
      if (Math.abs(del) < Math.abs(sum) * 1e-16) break;
    }
    return sum * Math.exp(-x + a * Math.log(x) - lgamma(a));
  }
  let b = x + 1 - a;
  let c = 1e300;
  let d = 1 / b;
  let h = d;
  for (let i = 1; i < 1000; i++) {
    const an = -i * (i - a);
    b += 2;
    d = an * d + b;
    if (Math.abs(d) < 1e-300) d = 1e-300;
    c = b + an / c;
    if (Math.abs(c) < 1e-300) c = 1e-300;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < 1e-16) break;
  }
  return 1 - Math.exp(-x + a * Math.log(x) - lgamma(a)) * h;
}
function betacf(a: number, b: number, x: number): number {
  const tiny = 1e-300;
  const qab = a + b;
  const qap = a + 1;
  const qam = a - 1;
  let c = 1;
  let d = 1 - (qab * x) / qap;
  if (Math.abs(d) < tiny) d = tiny;
  d = 1 / d;
  let h = d;
  for (let m = 1; m <= 1000; m++) {
    const m2 = 2 * m;
    let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < tiny) d = tiny;
    c = 1 + aa / c;
    if (Math.abs(c) < tiny) c = tiny;
    d = 1 / d;
    h *= d * c;
    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < tiny) d = tiny;
    c = 1 + aa / c;
    if (Math.abs(c) < tiny) c = tiny;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < 1e-16) break;
  }
  return h;
}
/** Regularised incomplete beta I_x(a,b). */
function betaI(a: number, b: number, x: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const bt = Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x));
  return x < (a + 1) / (a + b + 2) ? (bt * betacf(a, b, x)) / a : 1 - (bt * betacf(b, a, 1 - x)) / b;
}

export const normPdf = (z: number) => Math.exp(-0.5 * z * z) / Math.sqrt(2 * Math.PI);
export function normCdf(z: number): number {
  if (z === Infinity) return 1;
  if (z === -Infinity) return 0;
  const q = gammaP(0.5, (z * z) / 2); // erf(|z|/√2)
  return z >= 0 ? 0.5 + 0.5 * q : 0.5 - 0.5 * q;
}
/** Upper tail, accurate far out. */
function normSf(z: number): number {
  if (z < 0) return 1 - normSf(-z);
  if (z < 3) return 1 - normCdf(z);
  // continued-fraction erfc through the upper gamma
  const x = (z * z) / 2;
  const a = 0.5;
  let b = x + 1 - a;
  let c = 1e300;
  let d = 1 / b;
  let h = d;
  for (let i = 1; i < 1000; i++) {
    const an = -i * (i - a);
    b += 2;
    d = an * d + b;
    if (Math.abs(d) < 1e-300) d = 1e-300;
    c = b + an / c;
    if (Math.abs(c) < 1e-300) c = 1e-300;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < 1e-16) break;
  }
  return 0.5 * Math.exp(-x + a * Math.log(x) - lgamma(a)) * h;
}
export function invNorm(p: number): number {
  if (p <= 0) return -Infinity;
  if (p >= 1) return Infinity;
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
  const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
  const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
  let x: number;
  if (p < 0.02425) {
    const q = Math.sqrt(-2 * Math.log(p));
    x = (((((c[0]! * q + c[1]!) * q + c[2]!) * q + c[3]!) * q + c[4]!) * q + c[5]!) / ((((d[0]! * q + d[1]!) * q + d[2]!) * q + d[3]!) * q + 1);
  } else if (p > 1 - 0.02425) {
    const q = Math.sqrt(-2 * Math.log(1 - p));
    x = -(((((c[0]! * q + c[1]!) * q + c[2]!) * q + c[3]!) * q + c[4]!) * q + c[5]!) / ((((d[0]! * q + d[1]!) * q + d[2]!) * q + d[3]!) * q + 1);
  } else {
    const q = p - 0.5;
    const r = q * q;
    x = ((((((a[0]! * r + a[1]!) * r + a[2]!) * r + a[3]!) * r + a[4]!) * r + a[5]!) * q) / (((((b[0]! * r + b[1]!) * r + b[2]!) * r + b[3]!) * r + b[4]!) * r + 1);
  }
  for (let i = 0; i < 3; i++) {
    const e = (x < 0 ? normCdf(x) - p : -(normSf(x) - (1 - p))) ;
    const u = e * Math.sqrt(2 * Math.PI) * Math.exp((x * x) / 2);
    x -= u / (1 + (x * u) / 2);
  }
  return x;
}
const tCdf = (t: number, df: number) => {
  const x = df / (df + t * t);
  const tail = 0.5 * betaI(df / 2, 0.5, x);
  return t >= 0 ? 1 - tail : tail;
};
const tPdf = (t: number, df: number) => Math.exp(lgamma((df + 1) / 2) - lgamma(df / 2) - 0.5 * Math.log(df * Math.PI) - ((df + 1) / 2) * Math.log(1 + (t * t) / df));
const chiCdf = (x: number, df: number) => (x <= 0 ? 0 : gammaP(df / 2, x / 2));
const chiPdf = (x: number, df: number) => (x < 0 ? 0 : Math.exp((df / 2 - 1) * Math.log(x) - x / 2 - (df / 2) * Math.log(2) - lgamma(df / 2)));
const fCdf = (x: number, d1: number, d2: number) => (x <= 0 ? 0 : betaI(d1 / 2, d2 / 2, (d1 * x) / (d1 * x + d2)));
const fPdf = (x: number, d1: number, d2: number) =>
  x < 0 ? 0 : Math.exp(0.5 * (d1 * Math.log(d1 * x) + d2 * Math.log(d2) - (d1 + d2) * Math.log(d1 * x + d2)) - Math.log(x) - (lgamma(d1 / 2) + lgamma(d2 / 2) - lgamma((d1 + d2) / 2)));

function invert(cdf: (x: number) => number, p: number, lo: number, hi: number, twoSided = false): number {
  if (twoSided) {
    lo = -1;
    hi = 1;
    while (cdf(lo) > p) lo *= 2;
    while (cdf(hi) < p) hi *= 2;
  } else {
    while (cdf(hi) < p && hi < 1e300) hi *= 2;
  }
  for (let i = 0; i < 300; i++) {
    const mid = (lo + hi) / 2;
    if (mid === lo || mid === hi) break;
    if (cdf(mid) < p) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}
const lchoose = (n: number, k: number) => lgamma(n + 1) - lgamma(k + 1) - lgamma(n - k + 1);

// ------------------------------------------------------------------ data

type Data = { x: number[]; w: number[] };
function prep(x: number[], freq?: number[] | number | null): Data {
  if (!x.length) throw new StatError("Error", "Dimension ERROR");
  const w = Array.isArray(freq) ? freq : x.map(() => (typeof freq === "number" ? freq : 1));
  if (w.length !== x.length) throw new StatError("Error", "Dimension ERROR");
  if (w.some((f) => f < 0)) throw new StatError("Error", "Argument ERROR");
  return { x, w };
}
const wsum = (d: number[], w: number[]) => d.reduce((s, v, i) => s + v * w[i]!, 0);
const isWhole = (w: number[]) => w.every((f) => Number.isInteger(f));

function expand(d: Data): number[] {
  const out: number[] = [];
  d.x.forEach((v, i) => {
    for (let k = 0; k < d.w[i]!; k++) out.push(v);
  });
  return out;
}
const medianOf = (s: number[]) => (s.length % 2 ? s[(s.length - 1) / 2]! : (s[s.length / 2 - 1]! + s[s.length / 2]!) / 2);

/** minX, Q1, Med, Q3, maxX by the device's rules. */
export function fiveNumbers(x: number[], freq?: number[] | number | null, s: StatSettings = {}) {
  const d = prep(x, freq);
  const order = d.x.map((_, i) => i).filter((i) => d.w[i]! > 0).sort((a, b) => d.x[a]! - d.x[b]!);
  const vals = order.map((i) => d.x[i]!);
  const ws = order.map((i) => d.w[i]!);
  const min = vals[0]!;
  const max = vals[vals.length - 1]!;
  if (isWhole(ws)) {
    const all: number[] = [];
    vals.forEach((v, i) => {
      for (let k = 0; k < ws[i]!; k++) all.push(v);
    });
    const n = all.length;
    const med = medianOf(all);
    if (s.q1q3OnData) {
      const ratio = (p: number) => cumPick(vals, ws, p, true);
      return { min, q1: ratio(0.25), med, q3: ratio(0.75), max };
    }
    if (n === 1) return { min, q1: med, med, q3: med, max };
    const half = Math.floor(n / 2);
    const lower = all.slice(0, half);
    const upper = all.slice(n - half);
    return { min, q1: medianOf(lower), med, q3: medianOf(upper), max };
  }
  return { min, q1: cumPick(vals, ws, 0.25, !!s.q1q3OnData), med: cumPick(vals, ws, 0.5, false), q3: cumPick(vals, ws, 0.75, !!s.q1q3OnData), max };
}
/** Cumulative-ratio quartile: first value whose cumulative ratio exceeds p (or reaches it); an exact hit averages with the next value. */
function cumPick(vals: number[], ws: number[], p: number, atLeast: boolean): number {
  const total = ws.reduce((a, b) => a + b, 0);
  let c = 0;
  for (let i = 0; i < vals.length; i++) {
    c += ws[i]!;
    const r = c / total;
    if (Math.abs(r - p) < 1e-12) return atLeast ? vals[i]! : (vals[i]! + (vals[i + 1] ?? vals[i]!)) / 2;
    if (r > p) return vals[i]!;
  }
  return vals[vals.length - 1]!;
}

function moments(d: Data) {
  const n = d.w.reduce((a, b) => a + b, 0);
  const sum = wsum(d.x, d.w);
  const sum2 = d.x.reduce((s, v, i) => s + v * v * d.w[i]!, 0);
  const mean = sum / n;
  const ss = d.x.reduce((s, v, i) => s + (v - mean) ** 2 * d.w[i]!, 0);
  return { n, sum, sum2, mean, ss, sx: n > 1 ? Math.sqrt(ss / (n - 1)) : NaN, sigma: Math.sqrt(ss / n) };
}

function modes(d: Data) {
  const f = new Map<number, number>();
  d.x.forEach((v, i) => f.set(v, (f.get(v) ?? 0) + d.w[i]!));
  const top = Math.max(...f.values());
  const ms = [...f.entries()].filter(([, c]) => c === top).map(([v]) => v).sort((a, b) => a - b);
  return { ms, top };
}

export function oneVariable(x: number[], freq?: number[] | number | null, s: StatSettings = {}): StatResult {
  const d = prep(x, freq);
  const m = moments(d);
  const f = fiveNumbers(x, freq, s);
  const md = modes(d);
  const modeLine: StatLine =
    md.ms.length === 1 ? line("Mode", md.ms[0]!) : { label: "Mode", value: md.ms, text: "▶ModeStat" };
  return {
    title: "One-Variable",
    ...(md.ms.length > 1 ? { variables: { ModeStat: md.ms } } : {}),
    lines: [
      line("x̄", m.mean), line("Σx", m.sum), line("Σx²", m.sum2), line("σx", m.sigma), line("sx", m.sx), line("n", m.n),
      line("minX", f.min), line("Q1", f.q1), line("Med", f.med), line("Q3", f.q3), line("maxX", f.max),
      modeLine, line("ModeN", md.ms.length), line("ModeF", md.top),
    ],
  };
}

export function twoVariable(x: number[], y: number[], freq?: number[] | number | null, s: StatSettings = {}): StatResult {
  if (x.length !== y.length) throw new StatError("Error", "Dimension ERROR");
  const dx = prep(x, freq);
  const dy = prep(y, freq);
  const a = moments(dx);
  const b = moments(dy);
  void s;
  const xy = x.reduce((t, v, i) => t + v * y[i]! * dx.w[i]!, 0);
  const used = dx.w.map((w, i) => (w > 0 ? i : -1)).filter((i) => i >= 0);
  const xs = used.map((i) => x[i]!);
  const ys = used.map((i) => y[i]!);
  return {
    title: "Two-Variable",
    lines: [
      line("x̄", a.mean), line("Σx", a.sum), line("Σx²", a.sum2), line("σx", a.sigma), line("sx", a.sx), line("n", a.n),
      line("ȳ", b.mean), line("Σy", b.sum), line("Σy²", b.sum2), line("σy", b.sigma), line("sy", b.sx), line("Σxy", xy),
      line("minX", Math.min(...xs)), line("maxX", Math.max(...xs)), line("minY", Math.min(...ys)), line("maxY", Math.max(...ys)),
    ],
  };
}

// ------------------------------------------------------------------ regression

export type RegType = "linear" | "medmed" | "quad" | "cubic" | "quart" | "log" | "exp" | "abexp" | "power" | "sin" | "logistic";
export const REGRESSION_TYPES: { type: RegType; name: string; formula: string; shows: string[] }[] = [
  { type: "linear", name: "Linear Reg", formula: "y=a·x+b", shows: ["a", "b", "r", "r²", "MSe"] },
  { type: "medmed", name: "MedMed Line", formula: "y=a·x+b", shows: ["a", "b"] },
  { type: "quad", name: "Quadratic Reg", formula: "y=a·x²+b·x+c", shows: ["a", "b", "c", "r²", "MSe"] },
  { type: "cubic", name: "Cubic Reg", formula: "y=a·x³+b·x²+c·x+d", shows: ["a", "b", "c", "d", "r²", "MSe"] },
  { type: "quart", name: "Quartic Reg", formula: "y=a·x⁴+b·x³+c·x²+d·x+e", shows: ["a", "b", "c", "d", "e", "r²", "MSe"] },
  { type: "log", name: "Logarithmic Reg", formula: "y=a+b·ln(x)", shows: ["a", "b", "r", "r²", "MSe"] },
  { type: "exp", name: "Exponential Reg", formula: "y=a·e^(b·x)", shows: ["a", "b", "r", "r²", "MSe"] },
  { type: "abexp", name: "abExponential Reg", formula: "y=a·b^x", shows: ["a", "b", "r", "r²", "MSe"] },
  { type: "power", name: "Power Reg", formula: "y=a·x^b", shows: ["a", "b", "r", "r²", "MSe"] },
  { type: "sin", name: "Sinusoidal Reg", formula: "y=a·sin(b·x+c)+d", shows: ["a", "b", "c", "d", "MSe"] },
  { type: "logistic", name: "Logistic Reg", formula: "y=c/(1+a·e^(-b·x))", shows: ["a", "b", "c", "MSe"] },
];

export type RegModel = {
  type: RegType;
  coefs: number[];
  predict: (x: number) => number;
  /** y=… with the coefficients in, 15 significant digits, as the graph line shows it. */
  equation: string;
};
export type RegressionResult = StatResult & { name: string; model: RegModel; residuals: number[] };

function solveLinear(m: number[][], v: number[]): number[] {
  const n = m.length;
  const a = m.map((r, i) => [...r, v[i]!]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(a[r]![c]!) > Math.abs(a[p]![c]!)) p = r;
    [a[c], a[p]] = [a[p]!, a[c]!];
    if (Math.abs(a[c]![c]!) < 1e-300) throw new StatError("Error", "Math ERROR");
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const k = a[r]![c]! / a[c]![c]!;
      for (let j = c; j <= n; j++) a[r]![j]! -= k * a[c]![j]!;
    }
  }
  return a.map((row, i) => row[n]! / row[i]!);
}
/** Weighted polynomial least squares, highest power first. */
function polyFit(x: number[], y: number[], w: number[], deg: number): number[] {
  const s = Math.max(...x.map(Math.abs)) || 1;
  const u = x.map((v) => v / s);
  const k = deg + 1;
  const A: number[][] = [];
  const B: number[] = [];
  for (let i = 0; i < k; i++) {
    const row: number[] = [];
    for (let j = 0; j < k; j++) row.push(u.reduce((t, v, q) => t + v ** (i + j) * w[q]!, 0));
    A.push(row);
    B.push(u.reduce((t, v, q) => t + v ** i * y[q]! * w[q]!, 0));
  }
  let c = solveLinear(A, B);
  for (let it = 0; it < 2; it++) {
    const res = u.map((v, q) => y[q]! - c.reduce((t, cj, j) => t + cj * v ** j, 0));
    const rb = Array.from({ length: k }, (_, i) => u.reduce((t, v, q) => t + v ** i * res[q]! * w[q]!, 0));
    const dc = solveLinear(A, rb);
    c = c.map((cj, j) => cj + dc[j]!);
  }
  return c.map((cj, j) => cj / s ** j).reverse();
}
const polyEval = (c: number[], x: number) => c.reduce((t, ci) => t * x + ci, 0);

function lineFit(x: number[], y: number[], w: number[]) {
  const n = w.reduce((a, b) => a + b, 0);
  const mx = wsum(x, w) / n;
  const my = wsum(y, w) / n;
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  x.forEach((v, i) => {
    sxy += (v - mx) * (y[i]! - my) * w[i]!;
    sxx += (v - mx) ** 2 * w[i]!;
    syy += (y[i]! - my) ** 2 * w[i]!;
  });
  const slope = sxy / sxx;
  return { slope, icept: my - slope * mx, r: sxy / Math.sqrt(sxx * syy) };
}

/** Levenberg–Marquardt with a numerical Jacobian. */
function lm(res: (p: number[]) => number[], p0: number[], iters = 200): number[] {
  let p = [...p0];
  let lambda = 1e-3;
  const sse = (q: number[]) => res(q).reduce((s, v) => s + v * v, 0);
  let cur = sse(p);
  for (let it = 0; it < iters; it++) {
    const r = res(p);
    const J = p.map((pj, j) => {
      const h = 1e-7 * (Math.abs(pj) + 1e-3);
      const q = [...p];
      q[j] = pj + h;
      return res(q).map((v, i) => (v - r[i]!) / h);
    });
    const k = p.length;
    const A = Array.from({ length: k }, (_, i) => Array.from({ length: k }, (_, j) => J[i]!.reduce((s, v, q) => s + v * J[j]![q]!, 0)));
    const g = Array.from({ length: k }, (_, i) => J[i]!.reduce((s, v, q) => s + v * r[q]!, 0));
    let improved = false;
    for (let tries = 0; tries < 12; tries++) {
      const Al = A.map((row, i) => row.map((v, j) => (i === j ? v * (1 + lambda) + 1e-300 : v)));
      let dp: number[];
      try {
        dp = solveLinear(Al, g.map((v) => -v));
      } catch {
        lambda *= 10;
        continue;
      }
      const q = p.map((v, i) => v + dp[i]!);
      const e = sse(q);
      if (Number.isFinite(e) && e < cur) {
        const rel = (cur - e) / (cur + 1e-300);
        p = q;
        cur = e;
        lambda = Math.max(lambda / 10, 1e-12);
        improved = true;
        if (rel < 1e-15) return p;
        break;
      }
      lambda *= 10;
    }
    if (!improved) break;
  }
  return p;
}

function medMed(x: number[], y: number[]): number[] {
  const idx = x.map((_, i) => i).sort((a, b) => x[a]! - x[b]! || y[a]! - y[b]!);
  const n = idx.length;
  const r = n % 3;
  const k = Math.floor(n / 3);
  const left = r === 2 ? k + 1 : k;
  const right = left;
  const groups = [idx.slice(0, left), idx.slice(left, n - right), idx.slice(n - right)];
  const med = (g: number[], arr: number[]) => medianOf(g.map((i) => arr[i]!).sort((a, b) => a - b));
  const xs = groups.map((g) => med(g, x));
  const ys = groups.map((g) => med(g, y));
  const a = (ys[2]! - ys[0]!) / (xs[2]! - xs[0]!);
  const b = (ys[0]! + ys[1]! + ys[2]! - a * (xs[0]! + xs[1]! + xs[2]!)) / 3;
  return [a, b];
}

function sinFit(x: number[], y: number[], w: number[]): number[] {
  const n = x.length;
  const span = Math.max(...x) - Math.min(...x) || 1;
  const fitFor = (b: number) => {
    const S = x.map((v) => Math.sin(b * v));
    const C = x.map((v) => Math.cos(b * v));
    const cols = [S, C, x.map(() => 1)];
    const A = cols.map((p) => cols.map((q) => p.reduce((t, v, i) => t + v * q[i]! * w[i]!, 0)));
    const B = cols.map((p) => p.reduce((t, v, i) => t + v * y[i]! * w[i]!, 0));
    let c: number[];
    try {
      c = solveLinear(A, B);
    } catch {
      return { c: [0, 0, 0], e: Infinity };
    }
    const e = x.reduce((t, _, i) => t + (y[i]! - (c[0]! * S[i]! + c[1]! * C[i]! + c[2]!)) ** 2 * w[i]!, 0);
    return { c, e };
  };
  let best = { b: 1, e: Infinity };
  const bmax = Math.max(2, (Math.PI * n) / span);
  const steps = 4000;
  for (let i = 1; i <= steps; i++) {
    const b = (bmax * i) / steps;
    const { e } = fitFor(b);
    if (e < best.e) best = { b, e };
  }
  const db = bmax / steps;
  let lo = best.b - db;
  let hi = best.b + db;
  for (let i = 0; i < 80; i++) {
    const m1 = lo + (hi - lo) / 3;
    const m2 = hi - (hi - lo) / 3;
    if (fitFor(m1).e < fitFor(m2).e) hi = m2;
    else lo = m1;
  }
  const b = (lo + hi) / 2;
  const c = fitFor(b).c;
  let p = [Math.hypot(c[0]!, c[1]!), b, Math.atan2(c[1]!, c[0]!), c[2]!];
  p = lm((q) => x.map((v, i) => Math.sqrt(w[i]!) * (y[i]! - (q[0]! * Math.sin(q[1]! * v + q[2]!) + q[3]!))), p);
  return p;
}

function logisticFit(x: number[], y: number[], w: number[]): number[] {
  const ymax = Math.max(...y);
  const ymin = Math.min(...y);
  const trials: number[][] = [];
  for (const k of [1.01, 1.1, 1.5, 3]) {
    const c0 = ymax > 0 ? ymax * k : ymax + Math.abs(ymax) * 0.1 + 1;
    const ok = y.map((v) => v > 0 && v < c0);
    if (ok.every(Boolean)) {
      const ly = y.map((v) => Math.log(c0 / v - 1));
      const f = lineFit(x, ly, w);
      trials.push([Math.exp(f.icept), -f.slope, c0]);
    }
  }
  const slope = x.length > 1 ? (y[y.length - 1]! - y[0]!) / (x[x.length - 1]! - x[0]! || 1) : 1;
  trials.push([1, slope > 0 ? 1 : -1, ymax], [10, 0.5, ymax * 1.2], [1, 0.1, ymax - ymin + ymax]);
  let best: number[] | null = null;
  let bestE = Infinity;
  const res = (q: number[]) => x.map((v, i) => Math.sqrt(w[i]!) * (y[i]! - q[2]! / (1 + q[0]! * Math.exp(-q[1]! * v))));
  for (const t of trials) {
    const p = lm(res, t, 300);
    const e = res(p).reduce((s, v) => s + v * v, 0);
    if (Number.isFinite(e) && e < bestE) {
      bestE = e;
      best = p;
    }
  }
  return best ?? [1, 1, ymax];
}

export function regression(type: RegType, x: number[], y: number[], freq?: number[] | number | null): RegressionResult {
  if (x.length !== y.length) throw new StatError("Error", "Dimension ERROR");
  const d = prep(x, freq);
  const w = d.w;
  const meta = REGRESSION_TYPES.find((t) => t.type === type)!;
  const n = w.reduce((a, b) => a + b, 0);
  let coefs: number[];
  let predict: (v: number) => number;
  let r: number | undefined;
  let r2: number | undefined;
  let mse: number | undefined;
  const sseOf = (f: (v: number) => number) => x.reduce((t, v, i) => t + (y[i]! - f(v)) ** 2 * w[i]!, 0);
  const r2Of = (f: (v: number) => number) => {
    const my = wsum(y, w) / n;
    return 1 - sseOf(f) / y.reduce((t, v, i) => t + (v - my) ** 2 * w[i]!, 0);
  };
  const domain = (ok: boolean) => {
    if (!ok) throw new StatError("Error", "Domain ERROR");
  };
  switch (type) {
    case "linear": {
      const f = lineFit(x, y, w);
      coefs = [f.slope, f.icept];
      predict = (v) => coefs[0]! * v + coefs[1]!;
      r = f.r;
      r2 = f.r * f.r;
      mse = sseOf(predict) / (n - 2);
      break;
    }
    case "medmed": {
      coefs = medMed(expandPairs(x, y, w).x, expandPairs(x, y, w).y);
      predict = (v) => coefs[0]! * v + coefs[1]!;
      break;
    }
    case "quad":
    case "cubic":
    case "quart": {
      const deg = type === "quad" ? 2 : type === "cubic" ? 3 : 4;
      coefs = polyFit(x, y, w, deg);
      predict = (v) => polyEval(coefs, v);
      r2 = r2Of(predict);
      mse = sseOf(predict) / (n - deg - 1);
      break;
    }
    case "log": {
      domain(x.every((v) => v > 0));
      const f = lineFit(x.map(Math.log), y, w);
      coefs = [f.icept, f.slope];
      predict = (v) => coefs[0]! + coefs[1]! * Math.log(v);
      r = f.r;
      r2 = f.r * f.r;
      mse = sseOf(predict) / (n - 2);
      break;
    }
    case "exp":
    case "abexp": {
      domain(y.every((v) => v > 0));
      const ly = y.map(Math.log);
      const f = lineFit(x, ly, w);
      coefs = type === "exp" ? [Math.exp(f.icept), f.slope] : [Math.exp(f.icept), Math.exp(f.slope)];
      predict = type === "exp" ? (v) => coefs[0]! * Math.exp(coefs[1]! * v) : (v) => coefs[0]! * coefs[1]! ** v;
      r = f.r;
      r2 = f.r * f.r;
      mse = x.reduce((t, v, i) => t + (ly[i]! - (f.icept + f.slope * v)) ** 2 * w[i]!, 0) / (n - 2);
      break;
    }
    case "power": {
      domain(y.every((v) => v > 0) && x.every((v) => v > 0));
      const lx = x.map(Math.log);
      const ly = y.map(Math.log);
      const f = lineFit(lx, ly, w);
      coefs = [Math.exp(f.icept), f.slope];
      predict = (v) => coefs[0]! * v ** coefs[1]!;
      r = f.r;
      r2 = f.r * f.r;
      mse = lx.reduce((t, v, i) => t + (ly[i]! - (f.icept + f.slope * v)) ** 2 * w[i]!, 0) / (n - 2);
      break;
    }
    case "sin": {
      coefs = sinFit(x, y, w);
      predict = (v) => coefs[0]! * Math.sin(coefs[1]! * v + coefs[2]!) + coefs[3]!;
      mse = sseOf(predict) / (n - 2);
      break;
    }
    default: {
      coefs = logisticFit(x, y, w);
      predict = (v) => coefs[2]! / (1 + coefs[0]! * Math.exp(-coefs[1]! * v));
      mse = sseOf(predict) / (n - 2);
    }
  }
  const names = ["a", "b", "c", "d", "e"];
  const lines: StatLine[] = [];
  const cf = coefs;
  // logistic is a, b, c with c the carrying capacity: coefs already [a, b, c]
  for (const lab of meta.shows) {
    if (lab === "r") lines.push(line("r", r!));
    else if (lab === "r²") lines.push(line("r²", r2!));
    else if (lab === "MSe") lines.push(line("MSe", mse!));
    else lines.push(line(lab, cf[names.indexOf(lab)]!));
  }
  const model: RegModel = { type, coefs: cf, predict, equation: equationText(type, cf) };
  return {
    title: "Stat Calculation",
    subtitle: meta.formula,
    name: meta.name,
    lines,
    model,
    residuals: x.map((v, i) => y[i]! - predict(v)),
  };
}
function expandPairs(x: number[], y: number[], w: number[]) {
  const ox: number[] = [];
  const oy: number[] = [];
  x.forEach((v, i) => {
    for (let k = 0; k < Math.round(w[i]!); k++) {
      ox.push(v);
      oy.push(y[i]!);
    }
  });
  return { x: ox, y: oy };
}
function equationText(type: RegType, c: number[]): string {
  const f = (v: number) => (v < 0 ? `(${fmt15(v)})` : fmt15(v));
  const sgn = (v: number) => (v < 0 ? `-${fmt15(-v)}` : `+${fmt15(v)}`);
  switch (type) {
    case "linear":
    case "medmed":
      return `y=${fmt15(c[0]!)}·x${sgn(c[1]!)}`;
    case "quad":
      return `y=${fmt15(c[0]!)}·x^2${sgn(c[1]!)}·x${sgn(c[2]!)}`;
    case "cubic":
      return `y=${fmt15(c[0]!)}·x^3${sgn(c[1]!)}·x^2${sgn(c[2]!)}·x${sgn(c[3]!)}`;
    case "quart":
      return `y=${fmt15(c[0]!)}·x^4${sgn(c[1]!)}·x^3${sgn(c[2]!)}·x^2${sgn(c[3]!)}·x${sgn(c[4]!)}`;
    case "log":
      return `y=${fmt15(c[0]!)}${sgn(c[1]!)}·ln(x)`;
    case "exp":
      return `y=${fmt15(c[0]!)}·e^(${fmt15(c[1]!)}·x)`;
    case "abexp":
      return `y=${fmt15(c[0]!)}·${f(c[1]!)}^x`;
    case "power":
      return `y=${fmt15(c[0]!)}·x^${f(c[1]!)}`;
    case "sin":
      return `y=${fmt15(c[0]!)}·sin(${fmt15(c[1]!)}·x${sgn(c[2]!)})${sgn(c[3]!)}`;
    default:
      return `y=${fmt15(c[2]!)}/(1+${fmt15(c[0]!)}·e^(-${f(c[1]!)}·x))`;
  }
}

/** y minus the model, one value per row (what Copy Residual stores). Positive means above the curve. */
export function residuals(model: RegModel, x: number[], y: number[]): number[] {
  return x.map((v, i) => y[i]! - model.predict(v));
}
export function regressionCurve(model: RegModel, xmin: number, xmax: number, n = 200): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  for (let i = 0; i <= n; i++) {
    const x = xmin + ((xmax - xmin) * i) / n;
    const y = model.predict(x);
    if (Number.isFinite(y)) out.push({ x, y });
  }
  return out;
}

// ------------------------------------------------------------------ distributions

export type DistInput = { label: string; kind?: "tail" };
export type DistKind =
  | "normalPD" | "normalCD" | "invNormal"
  | "tPD" | "tCD" | "invT"
  | "chiPD" | "chiCD" | "invChi"
  | "fPD" | "fCD" | "invF"
  | "binomPD" | "binomCD" | "invBinom"
  | "poisPD" | "poisCD" | "invPois"
  | "geoPD" | "geoCD" | "invGeo"
  | "hyperPD" | "hyperCD" | "invHyper";
export const DISTRIBUTIONS: { kind: DistKind; name: string; menu: "Distribution" | "Inv. Distribution"; inputs: string[] }[] = [
  { kind: "normalPD", name: "Normal PD", menu: "Distribution", inputs: ["x", "σ", "μ"] },
  { kind: "normalCD", name: "Normal CD", menu: "Distribution", inputs: ["Lower", "Upper", "σ", "μ"] },
  { kind: "tPD", name: "Student's t PD", menu: "Distribution", inputs: ["x", "df"] },
  { kind: "tCD", name: "Student's t CD", menu: "Distribution", inputs: ["Lower", "Upper", "df"] },
  { kind: "chiPD", name: "χ² PD", menu: "Distribution", inputs: ["x", "df"] },
  { kind: "chiCD", name: "χ² CD", menu: "Distribution", inputs: ["Lower", "Upper", "df"] },
  { kind: "fPD", name: "F PD", menu: "Distribution", inputs: ["x", "n:df", "d:df"] },
  { kind: "fCD", name: "F CD", menu: "Distribution", inputs: ["Lower", "Upper", "n:df", "d:df"] },
  { kind: "binomPD", name: "Binomial PD", menu: "Distribution", inputs: ["x", "Numtrial", "pos"] },
  { kind: "binomCD", name: "Binomial CD", menu: "Distribution", inputs: ["Lower", "Upper", "Numtrial", "pos"] },
  { kind: "poisPD", name: "Poisson PD", menu: "Distribution", inputs: ["x", "λ"] },
  { kind: "poisCD", name: "Poisson CD", menu: "Distribution", inputs: ["Lower", "Upper", "λ"] },
  { kind: "geoPD", name: "Geometric PD", menu: "Distribution", inputs: ["x", "pos"] },
  { kind: "geoCD", name: "Geometric CD", menu: "Distribution", inputs: ["Lower", "Upper", "pos"] },
  { kind: "hyperPD", name: "Hypergeometric PD", menu: "Distribution", inputs: ["x", "n", "M", "N"] },
  { kind: "hyperCD", name: "Hypergeometric CD", menu: "Distribution", inputs: ["Lower", "Upper", "n", "M", "N"] },
  { kind: "invNormal", name: "Inverse Normal CD", menu: "Inv. Distribution", inputs: ["Tail setting", "prob", "σ", "μ"] },
  { kind: "invT", name: "Inverse t CD", menu: "Inv. Distribution", inputs: ["prob", "df"] },
  { kind: "invChi", name: "Inverse χ² CD", menu: "Inv. Distribution", inputs: ["prob", "df"] },
  { kind: "invF", name: "Inverse F CD", menu: "Inv. Distribution", inputs: ["prob", "n:df", "d:df"] },
  { kind: "invBinom", name: "Inverse Binomial CD", menu: "Inv. Distribution", inputs: ["prob", "Numtrial", "pos"] },
  { kind: "invPois", name: "Inverse Poisson CD", menu: "Inv. Distribution", inputs: ["prob", "λ"] },
  { kind: "invGeo", name: "Inverse Geo CD", menu: "Inv. Distribution", inputs: ["prob", "pos"] },
  // The list ends at Inverse Geo CD: Inverse Hypergeometric CD is not offered here.
];

const BIG = 5e298;
const clampInf = (v: number) => (v === Infinity ? BIG : v === -Infinity ? -BIG : v);
const echo = (params: Record<string, number | string>, labels: string[]): StatLine[] =>
  labels.map((l) => {
    const v = params[l]!;
    return typeof v === "number" ? line(l, clampInf(v)) : { label: l, value: v, text: v };
  });
const num = (params: Record<string, number | string>, k: string): number => {
  const v = params[k];
  if (typeof v !== "number" || Number.isNaN(v)) throw new StatError("Error", `Argument ERROR (${k})`);
  return v;
};
const lo = (v: number) => (v <= -BIG ? -Infinity : v);
const hi = (v: number) => (v >= BIG ? Infinity : v);

function discrete(kind: "binom" | "pois" | "geo" | "hyper", p: Record<string, number | string>) {
  switch (kind) {
    case "binom": {
      const n = num(p, "Numtrial");
      const q = num(p, "pos");
      if (q < 0 || q > 1 || n < 0) throw new StatError("Error", "Argument ERROR");
      return {
        min: 0,
        max: n,
        pmf: (k: number) => (k < 0 || k > n ? 0 : q === 0 ? (k === 0 ? 1 : 0) : q === 1 ? (k === n ? 1 : 0) : Math.exp(lchoose(n, k) + k * Math.log(q) + (n - k) * Math.log(1 - q))),
      };
    }
    case "pois": {
      const l = num(p, "λ");
      if (l <= 0) throw new StatError("Error", "Argument ERROR");
      return { min: 0, max: Infinity, pmf: (k: number) => (k < 0 ? 0 : Math.exp(-l + k * Math.log(l) - lgamma(k + 1))) };
    }
    case "geo": {
      const q = num(p, "pos");
      if (q <= 0 || q > 1) throw new StatError("Error", "Argument ERROR");
      return { min: 1, max: Infinity, pmf: (k: number) => (k < 1 ? 0 : (1 - q) ** (k - 1) * q) };
    }
    default: {
      const n = num(p, "n");
      const M = num(p, "M");
      const N = num(p, "N");
      return {
        min: Math.max(0, n - (N - M)),
        max: Math.min(n, M),
        pmf: (k: number) => (k < Math.max(0, n - (N - M)) || k > Math.min(n, M) ? 0 : Math.exp(lchoose(M, k) + lchoose(N - M, n - k) - lchoose(N, n))),
      };
    }
  }
}

function cdfRange(d: ReturnType<typeof discrete>, a: number, b: number): number {
  const from = Math.max(Math.ceil(a), d.min);
  const to = Math.min(Math.floor(b), d.max);
  let s = 0;
  if (!Number.isFinite(to)) {
    // upper tail beyond the sum: use complement
    let below = 0;
    for (let k = d.min; k < from; k++) below += d.pmf(k);
    return Math.max(0, 1 - below);
  }
  for (let k = from; k <= to; k++) s += d.pmf(k);
  return Math.min(1, s);
}
function invDiscrete(d: ReturnType<typeof discrete>, prob: number): number[] {
  if (prob < 0 || prob > 1) throw new StatError("Error", "Argument ERROR");
  let c = 0;
  for (let k = d.min; k <= d.max && k < 1e7; k++) {
    c += d.pmf(k);
    if (c >= prob - 1e-12) {
      const exact = Math.abs(c - prob) < 1e-12 && k < d.max;
      return exact ? [k, k + 1] : [k];
    }
  }
  return [d.max];
}

/** Wizard result lines for a distribution entry. Params are keyed by the input labels (see DISTRIBUTIONS). */
export function distribution(kind: DistKind, params: Record<string, number | string>): StatResult {
  const meta = DISTRIBUTIONS.find((d) => d.kind === kind)!;
  const out = (first: StatLine[], inputs: string[]): StatResult => ({ title: meta.name, lines: [...first, ...echo(params, inputs)] });
  switch (kind) {
    case "normalPD": {
      const x = num(params, "x");
      const s = num(params, "σ");
      const m = num(params, "μ");
      if (s <= 0) throw new StatError("Error", "Argument ERROR");
      return out([line("prob", normPdf((x - m) / s) / s)], ["x", "σ", "μ"]);
    }
    case "normalCD": {
      const a = lo(num(params, "Lower"));
      const b = hi(num(params, "Upper"));
      const s = num(params, "σ");
      const m = num(params, "μ");
      if (s <= 0) throw new StatError("Error", "Argument ERROR");
      const za = (a - m) / s;
      const zb = (b - m) / s;
      const prob = zb > 0 && za > 0 ? normSf(za) - normSf(zb) : normCdf(zb) - normCdf(za);
      return { title: meta.name, lines: [lineCut("prob", prob), line("z Low", clampInf(za)), line("z Up", clampInf(zb)), ...echo(params, ["σ", "μ"])] };
    }
    case "invNormal": {
      const tail = String(params["Tail setting"] ?? "Left");
      const p = num(params, "prob");
      const s = num(params, "σ");
      const m = num(params, "μ");
      if (p < 0 || p > 1 || s <= 0) throw new StatError("Error", "Argument ERROR");
      const tl: StatLine[] = [];
      if (tail === "Center") {
        tl.push(line("x₁InvN", m + s * invNorm((1 - p) / 2)), line("x₂InvN", m + s * invNorm(1 - (1 - p) / 2)));
      } else tl.push(line("x₁InvN", m + s * invNorm(tail === "Right" ? 1 - p : p)));
      return { title: meta.name, lines: [...tl, ...echo(params, ["prob", "σ", "μ"])] };
    }
    case "tPD": {
      const df = num(params, "df");
      return out([line("prob", tPdf(num(params, "x"), df))], ["x", "df"]);
    }
    case "tCD": {
      const df = num(params, "df");
      const a = lo(num(params, "Lower"));
      const b = hi(num(params, "Upper"));
      return { title: meta.name, lines: [lineCut("prob", tCdf(b, df) - tCdf(a, df)), line("t Low", clampInf(a)), line("t Up", clampInf(b)), ...echo(params, ["df"])] };
    }
    case "invT": {
      const p = num(params, "prob");
      const df = num(params, "df");
      return out([line("xInv", invert((v) => tCdf(v, df), p, 0, 1, true))], ["prob", "df"]);
    }
    case "chiPD":
      return out([line("prob", chiPdf(num(params, "x"), num(params, "df")))], ["x", "df"]);
    case "chiCD": {
      const df = num(params, "df");
      return out([lineCut("prob", chiCdf(hi(num(params, "Upper")), df) - chiCdf(lo(num(params, "Lower")), df))], ["Lower", "Upper", "df"]);
    }
    case "invChi": {
      const df = num(params, "df");
      return out([line("xInv", invert((v) => chiCdf(v, df), num(params, "prob"), 0, 1))], ["prob", "df"]);
    }
    case "fPD":
      return out([line("prob", fPdf(num(params, "x"), num(params, "n:df"), num(params, "d:df")))], ["x", "n:df", "d:df"]);
    case "fCD": {
      const n1 = num(params, "n:df");
      const d1 = num(params, "d:df");
      return out([lineCut("prob", fCdf(hi(num(params, "Upper")), n1, d1) - fCdf(lo(num(params, "Lower")), n1, d1))], ["Lower", "Upper", "n:df", "d:df"]);
    }
    case "invF": {
      const n1 = num(params, "n:df");
      const d1 = num(params, "d:df");
      return out([line("xInv", invert((v) => fCdf(v, n1, d1), num(params, "prob"), 0, 1))], ["prob", "n:df", "d:df"]);
    }
    case "binomPD":
    case "poisPD":
    case "geoPD":
    case "hyperPD": {
      const d = discrete(kind.slice(0, -2) as "binom", params);
      const x = num(params, "x");
      return out([line("prob", Number.isInteger(x) ? d.pmf(x) : 0)], meta.inputs);
    }
    case "binomCD":
    case "poisCD":
    case "geoCD":
    case "hyperCD": {
      const d = discrete(kind.slice(0, -2) as "binom", params);
      return out([lineCut("prob", cdfRange(d, num(params, "Lower"), num(params, "Upper")))], meta.inputs);
    }
    default: {
      const fam = { invBinom: "binom", invPois: "pois", invGeo: "geo", invHyper: "hyper" } as const;
      const d = discrete(fam[kind as keyof typeof fam], params);
      const r = invDiscrete(d, num(params, "prob"));
      const first = [line("xInv", r[0]!)];
      if (r.length > 1) first.push(line("½xInv", r[1]!));
      return out(first, meta.inputs);
    }
  }
}

// ------------------------------------------------------------------ intervals and tests

type P = Record<string, number | number[] | string | number[][] | boolean | undefined>;
const pn = (p: P, k: string): number => {
  const v = p[k];
  if (typeof v !== "number" || Number.isNaN(v)) throw new StatError("Error", `Argument ERROR (${k})`);
  return v;
};
const pl = (p: P, k: string): number[] => {
  const v = p[k];
  if (!Array.isArray(v) || (v.length && Array.isArray(v[0]))) throw new StatError("Error", `Argument ERROR (${k})`);
  return v as number[];
};
function listStats(p: P, listKey: string, freqKey: string) {
  const l = pl(p, listKey);
  const f = p[freqKey] as number[] | number | undefined;
  const d = prep(l, f ?? 1);
  return moments(d);
}
const cLevel = (p: P) => {
  const c = pn(p, "C-Level");
  if (c < 0 || c >= 1) throw new StatError("Error", "Argument ERROR");
  return c;
};

export type IntervalKind = "z1" | "z2" | "prop1" | "prop2" | "t1" | "t2";
/**
 * mode "list" reads lists (keys List, Freq, or List(1), List(2), Freq(1), Freq(2)),
 * "variable" reads summary values (x̄, sx, n, σ, x, ...). C-Level is a decimal, 0.95.
 */
export function confidenceInterval(kind: IntervalKind, mode: "list" | "variable", p: P): StatResult | NotAvailable {
  const c = cLevel(p);
  const z = invNorm((1 + c) / 2);
  const ci = (lower: number, upper: number, name: string, rest: StatLine[]): StatResult => ({ title: name, lines: [line("Lower", lower), line("Upper", upper), ...rest] });
  switch (kind) {
    case "z1": {
      const sigma = pn(p, "σ");
      if (sigma <= 0) throw new StatError("Error", "Argument ERROR");
      if (mode === "list") {
        const m = listStats(p, "List", "Freq");
        const e = (z * sigma) / Math.sqrt(m.n);
        return ci(m.mean - e, m.mean + e, "One-Sample Z Int", [line("x̄", m.mean), line("sx", m.sx), line("n", m.n)]);
      }
      const xb = pn(p, "x̄");
      const n = pn(p, "n");
      const e = (z * sigma) / Math.sqrt(n);
      return ci(xb - e, xb + e, "One-Sample Z Int", [line("x̄", xb), line("n", n)]);
    }
    case "t1": {
      let xb: number;
      let sx: number;
      let n: number;
      if (mode === "list") {
        const m = listStats(p, "List", "Freq");
        [xb, sx, n] = [m.mean, m.sx, m.n];
      } else [xb, sx, n] = [pn(p, "x̄"), pn(p, "sx"), pn(p, "n")];
      const t = invert((v) => tCdf(v, n - 1), (1 + c) / 2, 0, 1, true);
      const e = (t * sx) / Math.sqrt(n);
      return ci(xb - e, xb + e, "One-Sample t Int", [line("x̄", xb), line("sx", sx), line("n", n)]);
    }
    case "prop1": {
      const x = pn(p, "x");
      const n = pn(p, "n");
      const ph = x / n;
      const e = z * Math.sqrt((ph * (1 - ph)) / n);
      return ci(ph - e, ph + e, "One-Prop Z Int", [line("p̂", ph), line("n", n)]);
    }
    case "prop2": {
      const [x1, n1, x2, n2] = [pn(p, "x1"), pn(p, "n1"), pn(p, "x2"), pn(p, "n2")];
      const [p1, p2] = [x1 / n1, x2 / n2];
      const e = z * Math.sqrt((p1 * (1 - p1)) / n1 + (p2 * (1 - p2)) / n2);
      return ci(p1 - p2 - e, p1 - p2 + e, "Two-Prop Z Int", [line("p̂1", p1), line("p̂2", p2), line("n1", n1), line("n2", n2)]);
    }
    case "z2": {
      const [s1, s2] = [pn(p, "σ1"), pn(p, "σ2")];
      const a = twoSample(p, mode);
      const e = z * Math.sqrt(s1 ** 2 / a.n1 + s2 ** 2 / a.n2);
      return ci(a.x1 - a.x2 - e, a.x1 - a.x2 + e, "Two-Sample Z Int", sampleLines(a, mode));
    }
    default: {
      const a = twoSample(p, mode);
      const pooled = p["Pooled"] === true || p["Pooled"] === "On";
      const { se, df } = tSe(a, pooled);
      const t = invert((v) => tCdf(v, df), (1 + c) / 2, 0, 1, true);
      return ci(a.x1 - a.x2 - t * se, a.x1 - a.x2 + t * se, "Two-Sample t Int", [...sampleLines(a, mode), ...(pooled ? [line("sp", Math.sqrt(pooledVar(a)))] : [line("df", df)])]);
    }
  }
}
type Two = { x1: number; x2: number; s1: number; s2: number; n1: number; n2: number };
function twoSample(p: P, mode: "list" | "variable"): Two {
  if (mode === "list") {
    const a = listStats(p, "List(1)", "Freq(1)");
    const b = listStats(p, "List(2)", "Freq(2)");
    return { x1: a.mean, x2: b.mean, s1: a.sx, s2: b.sx, n1: a.n, n2: b.n };
  }
  return { x1: pn(p, "x̄1"), x2: pn(p, "x̄2"), s1: p["sx1"] === undefined ? NaN : pn(p, "sx1"), s2: p["sx2"] === undefined ? NaN : pn(p, "sx2"), n1: pn(p, "n1"), n2: pn(p, "n2") };
}
const sampleLines = (a: Two, mode: "list" | "variable"): StatLine[] =>
  mode === "list"
    ? [line("x̄1", a.x1), line("x̄2", a.x2), line("sx1", a.s1), line("sx2", a.s2), line("n1", a.n1), line("n2", a.n2)]
    : [line("x̄1", a.x1), line("x̄2", a.x2), ...(Number.isNaN(a.s1) ? [] : [line("sx1", a.s1), line("sx2", a.s2)]), line("n1", a.n1), line("n2", a.n2)];
const pooledVar = (a: Two) => ((a.n1 - 1) * a.s1 ** 2 + (a.n2 - 1) * a.s2 ** 2) / (a.n1 + a.n2 - 2);
function tSe(a: Two, pooled: boolean) {
  if (pooled) return { se: Math.sqrt(pooledVar(a) * (1 / a.n1 + 1 / a.n2)), df: a.n1 + a.n2 - 2 };
  const v1 = a.s1 ** 2 / a.n1;
  const v2 = a.s2 ** 2 / a.n2;
  return { se: Math.sqrt(v1 + v2), df: (v1 + v2) ** 2 / (v1 ** 2 / (a.n1 - 1) + v2 ** 2 / (a.n2 - 1)) };
}

export type TestKind = "z1" | "z2" | "prop1" | "prop2" | "t1" | "t2" | "chi2" | "gof" | "anova1" | "anova2" | "f2" | "linregt";
const sym = (cond: string) => (cond === "<" || cond === ">" || cond === "≠" ? cond : "≠");
function pValue(stat: number, cond: string, cdf: (v: number) => number, sf?: (v: number) => number): number {
  const right = sf ? sf(stat) : 1 - cdf(stat);
  if (cond === "<") return cdf(stat);
  if (cond === ">") return right;
  return 2 * Math.min(cdf(stat), right);
}
const zSf = (z: number) => normSf(z);
/**
 * Tests. Keys: condition "≠" | "<" | ">" (μ, prop, p1, μ1 conditions share the key "cond");
 * μ0 / p0, σ / σ1 σ2, List / Freq, x̄ sx n, x n, x1 n1 x2 n2, Matrix, Observed / Expected / df, Lists.
 * Result subtitle is the hypothesis, e.g. μ≠0.
 */
export function hypothesisTest(kind: TestKind, mode: "list" | "variable", p: P): StatResult | NotAvailable {
  const cond = sym(String(p["cond"] ?? "≠"));
  const res = (title: string, sub: string, lines: StatLine[], variables?: Record<string, StatValue>): StatResult => ({ title, subtitle: sub || undefined, lines, ...(variables ? { variables } : {}) });
  switch (kind) {
    case "z1": {
      const mu0 = pn(p, "μ0");
      const sigma = pn(p, "σ");
      let xb: number;
      let n: number;
      let extra: StatLine[] = [];
      if (mode === "list") {
        const m = listStats(p, "List", "Freq");
        xb = m.mean;
        n = m.n;
        extra = [line("sx", m.sx)];
      } else {
        xb = pn(p, "x̄");
        n = pn(p, "n");
      }
      const z = (xb - mu0) / (sigma / Math.sqrt(n));
      return res("One-Sample Z Test", `μ${cond}${formatStat(mu0)}`, [line("z", z), line("prob", pValue(z, cond, normCdf, zSf)), line("x̄", xb), ...extra, line("n", n)]);
    }
    case "t1": {
      const mu0 = pn(p, "μ0");
      let xb: number;
      let sx: number;
      let n: number;
      if (mode === "list") {
        const m = listStats(p, "List", "Freq");
        [xb, sx, n] = [m.mean, m.sx, m.n];
      } else [xb, sx, n] = [pn(p, "x̄"), pn(p, "sx"), pn(p, "n")];
      const t = (xb - mu0) / (sx / Math.sqrt(n));
      return res("One-Sample t Test", `μ${cond}${formatStat(mu0)}`, [line("t", t), line("prob", pValue(t, cond, (v) => tCdf(v, n - 1))), line("df", n - 1), line("x̄", xb), line("sx", sx), line("n", n)]);
    }
    case "z2": {
      const a = twoSample(p, mode);
      const z = (a.x1 - a.x2) / Math.sqrt(pn(p, "σ1") ** 2 / a.n1 + pn(p, "σ2") ** 2 / a.n2);
      return res("Two-Sample Z Test", `μ1${cond}μ2`, [line("z", z), line("prob", pValue(z, cond, normCdf, zSf)), ...sampleLines(a, mode)]);
    }
    case "t2": {
      const a = twoSample(p, mode);
      const pooled = p["Pooled"] === true || p["Pooled"] === "On";
      const { se, df } = tSe(a, pooled);
      const t = (a.x1 - a.x2) / se;
      return res("Two-Sample t Test", `μ1${cond}μ2`, [line("t", t), line("prob", pValue(t, cond, (v) => tCdf(v, df))), line("df", df), ...sampleLines(a, mode), ...(pooled ? [line("sp", Math.sqrt(pooledVar(a)))] : [])]);
    }
    case "prop1": {
      const p0 = pn(p, "p0");
      const x = pn(p, "x");
      const n = pn(p, "n");
      const ph = x / n;
      const z = (ph - p0) / Math.sqrt((p0 * (1 - p0)) / n);
      return res("One-Prop Z Test", `prop${cond}${formatStat(p0)}`, [line("z", z), line("prob", pValue(z, cond, normCdf, zSf)), line("p̂", ph), line("n", n)]);
    }
    case "prop2": {
      const [x1, n1, x2, n2] = [pn(p, "x1"), pn(p, "n1"), pn(p, "x2"), pn(p, "n2")];
      const [p1, p2] = [x1 / n1, x2 / n2];
      const pp = (x1 + x2) / (n1 + n2);
      const z = (p1 - p2) / Math.sqrt(pp * (1 - pp) * (1 / n1 + 1 / n2));
      return res("Two-Prop Z Test", `p1${cond}p2`, [line("z", z), line("prob", pValue(z, cond, normCdf, zSf)), line("p̂1", p1), line("p̂2", p2), line("p̂", pp), line("n1", n1), line("n2", n2)]);
    }
    case "chi2": {
      const obs = p["Matrix"] as number[][] | undefined;
      if (!obs || !obs.length) throw new StatError("Error", "Argument ERROR");
      const rows = obs.length;
      const cols = obs[0]!.length;
      const rs = obs.map((r) => r.reduce((a, b) => a + b, 0));
      const cs = obs[0]!.map((_, j) => obs.reduce((a, r) => a + r[j]!, 0));
      const tot = rs.reduce((a, b) => a + b, 0);
      const exp = obs.map((r, i) => r.map((_, j) => (rs[i]! * cs[j]!) / tot));
      const chi = obs.reduce((s, r, i) => s + r.reduce((t, o, j) => t + (o - exp[i]![j]!) ** 2 / exp[i]![j]!, 0), 0);
      const df = (rows - 1) * (cols - 1);
      return res("χ² Test", "", [line("χ²", chi), line("prob", 1 - chiCdf(chi, df)), line("df", df), line("Observed", obs)], { Expected: exp });
    }
    case "gof": {
      const obs = pl(p, "Observed");
      const exp = pl(p, "Expected");
      const df = pn(p, "df");
      const contrib = obs.map((o, i) => (o - exp[i]!) ** 2 / exp[i]!);
      const chi = contrib.reduce((a, b) => a + b, 0);
      return res("χ² GOF Test", "", [line("χ²", chi), line("prob", 1 - chiCdf(chi, df)), line("df", df), line("Contrib", contrib)]);
    }
    case "anova1": {
      const lists = p["Lists"] as number[][] | undefined;
      if (!lists || lists.length < 2) throw new StatError("Error", "Argument ERROR");
      const all = lists.flat();
      const N = all.length;
      const g = all.reduce((a, b) => a + b, 0) / N;
      const k = lists.length;
      let ssA = 0;
      let ssE = 0;
      for (const l of lists) {
        const m = l.reduce((a, b) => a + b, 0) / l.length;
        ssA += l.length * (m - g) ** 2;
        ssE += l.reduce((s, v) => s + (v - m) ** 2, 0);
      }
      const dfA = k - 1;
      const dfE = N - k;
      const F = ssA / dfA / (ssE / dfE);
      return res("One-Way ANOVA", "", [
        line("A df", dfA), line("A MS", ssA / dfA), line("A SS", ssA), line("A F", F), line("A p", 1 - fCdf(F, dfA, dfE)),
        line("Err df", dfE), line("Err MS", ssE / dfE), line("Err SS", ssE),
      ]);
    }
    case "anova2": {
      const cells = p["Cells"] as number[][][] | undefined; // cells[a][b] = replicate list
      if (!cells) throw new StatError("Error", "Argument ERROR");
      const A = cells.length;
      const B = cells[0]!.length;
      const r = cells[0]![0]!.length;
      const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
      const cm = cells.map((row) => row.map(mean));
      const g = mean(cm.flat());
      const am = cm.map(mean);
      const bm = Array.from({ length: B }, (_, j) => mean(cm.map((row) => row[j]!)));
      const ssA = B * r * am.reduce((s, v) => s + (v - g) ** 2, 0);
      const ssB = A * r * bm.reduce((s, v) => s + (v - g) ** 2, 0);
      const ssAB = r * cm.reduce((s, row, i) => s + row.reduce((t, v, j) => t + (v - am[i]! - bm[j]! + g) ** 2, 0), 0);
      const ssE = cells.reduce((s, row, i) => s + row.reduce((t, l, j) => t + l.reduce((u, v) => u + (v - cm[i]![j]!) ** 2, 0), 0), 0);
      const dfA = A - 1;
      const dfB = B - 1;
      const dfAB = dfA * dfB;
      const dfE = A * B * (r - 1);
      const msE = ssE / dfE;
      const part = (nm: string, ss: number, df: number): StatLine[] => {
        const F = ss / df / msE;
        return [line(`${nm} df`, df), line(`${nm} MS`, ss / df), line(`${nm} SS`, ss), line(`${nm} F`, F), line(`${nm} p`, 1 - fCdf(F, df, dfE))];
      };
      return res("Two-Way ANOVA", "", [...part("A", ssA, dfA), ...part("B", ssB, dfB), ...part("AB", ssAB, dfAB), line("Err df", dfE), line("Err MS", msE), line("Err SS", ssE)]);
    }
    default:
      return { notAvailable: true, reason: "This test is not available yet." };
  }
}

// ------------------------------------------------------------------ graph data

export type Bin = { lo: number; hi: number; xc: number; fc: number };
/** Bars from HStart, width HStep. A value sits in the bar where lo <= v < hi. xc is the left edge (what Trace reads), fc the frequency. */
export function histogramBins(x: number[], freq: number[] | number | null | undefined, hStart: number, hStep: number): Bin[] {
  const d = prep(x, freq);
  if (!(hStep > 0)) throw new StatError("Error", "Argument ERROR");
  const max = Math.max(...d.x);
  const bins: Bin[] = [];
  for (let k = 0; hStart + k * hStep <= max + 1e-12; k++) {
    const l = hStart + k * hStep;
    const h = hStart + (k + 1) * hStep;
    const eps = 1e-9 * hStep;
    const fc = d.x.reduce((s, v, i) => s + (v >= l - eps && v < h - eps ? d.w[i]! : 0), 0);
    bins.push({ lo: Number(l.toPrecision(12)), hi: Number(h.toPrecision(12)), xc: Number(l.toPrecision(12)), fc });
    if (bins.length > 5000) break;
  }
  return bins;
}
/** Set Interval defaults: start at the smallest value; step is (max-min)/9 rounded up to 2 dp (guessed). */
export function defaultInterval(x: number[]): { hStart: number; hStep: number } {
  const mn = Math.min(...x);
  const mx = Math.max(...x);
  const step = mx > mn ? Math.ceil(((mx - mn) / 9) * 100 - 1e-9) / 100 : 1;
  return { hStart: mn, hStep: step };
}
export type BoxPlot = {
  minX: number; q1: number; med: number; q3: number; maxX: number;
  /** Whisker ends: with outliers shown, the most extreme values inside the fences. */
  whiskerLow: number; whiskerHigh: number; outliers: number[];
  /** Trace stops in order, with the labels the readout uses. */
  trace: { label: string; value: number }[];
};
export function boxPlot(x: number[], freq?: number[] | number | null, showOutliers = false, s: StatSettings = {}): BoxPlot {
  const f = fiveNumbers(x, freq, s);
  const d = prep(x, freq);
  const iqr = f.q3 - f.q1;
  const inside = d.x.filter((v, i) => d.w[i]! > 0 && v >= f.q1 - 1.5 * iqr && v <= f.q3 + 1.5 * iqr);
  const outliers = showOutliers ? [...new Set(d.x.filter((v, i) => d.w[i]! > 0 && (v < f.q1 - 1.5 * iqr || v > f.q3 + 1.5 * iqr)))].sort((a, b) => a - b) : [];
  const wl = showOutliers ? Math.min(...inside) : f.min;
  const wh = showOutliers ? Math.max(...inside) : f.max;
  return {
    minX: f.min, q1: f.q1, med: f.med, q3: f.q3, maxX: f.max, whiskerLow: wl, whiskerHigh: wh, outliers,
    trace: [
      ...(showOutliers ? outliers.filter((v) => v < f.q1).map((v) => ({ label: "Outlier", value: v })) : []),
      { label: "minX", value: wl }, { label: "Q1", value: f.q1 }, { label: "Med", value: f.med }, { label: "Q3", value: f.q3 }, { label: "maxX", value: wh },
      ...(showOutliers ? outliers.filter((v) => v > f.q3).map((v) => ({ label: "Outlier", value: v })) : []),
    ],
  };
}
export const scatterPoints = (x: number[], y: number[]) => x.map((v, i) => ({ x: v, y: y[i]! }));
export function normalProbabilityPlot(x: number[], freq?: number[] | number | null): { z: number; x: number }[] {
  const all = expand(prep(x, freq)).sort((a, b) => a - b);
  const n = all.length;
  return all.map((v, i) => ({ z: invNorm((i + 1 - 0.375) / (n + 0.25)), x: v }));
}
export function normalCurve(mean: number, sd: number, lo2: number, hi2: number, n = 200): { x: number; y: number }[] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const x = lo2 + ((hi2 - lo2) * i) / n;
    return { x, y: normPdf((x - mean) / sd) / sd };
  });
}
