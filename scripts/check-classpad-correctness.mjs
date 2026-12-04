#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
/**
 * ClassPad adapter correctness check, independent of the fixtures: random
 * entries in ClassPad syntax go through evaluateClassPad() and each answer is
 * checked against a calculation written here (plain JavaScript, not Giac), so
 * a wrong argument mapping that no fixture happens to exercise shows up.
 *
 * Families (last two: everyday student input, habits-methods and habits-specialist): solve (polynomials, trig with a domain), diff at a point,
 * definite integrals, normCDf, invNormCDf (σ before μ), binomialPDf,
 * binomialCDf, simultaneous linear equations, decimal arithmetic in
 * Standard (exact fraction) and Decimal (decimal) mode.
 *
 *   node scripts/check-classpad-correctness.mjs [--n 40] [--seed 1] [--only solve,normcdf] [--show 10]
 */
import { execFileSync } from "node:child_process";
import { rmSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const args = process.argv.slice(2);
const opt = (name, dflt) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : dflt);
const N = Number(opt("n", 40));
const ONLY = opt("only", "") ? new Set(opt("only", "").split(",")) : null;
const SHOW = Number(opt("show", 10));

const build = path.join(root, "node_modules/.cache/classpad-correctness-build");
rmSync(build, { recursive: true, force: true });
execFileSync(
  path.join(root, "node_modules/.bin/tsc"),
  [
    path.join(root, "features/cas/classpad/engine/index.ts"),
    "--outDir", build, "--rootDir", path.join(root, "features/cas"),
    "--module", "commonjs", "--target", "es2022", "--skipLibCheck", "--strict",
  ],
  { stdio: "inherit" },
);
const require = createRequire(import.meta.url);
const { evaluateClassPad, resetNames, DEFAULT_CLASSPAD_SETTINGS } = require(path.join(build, "classpad/engine/index.js"));
const M = require(path.join(root, "public/cas/giac/1.9.0/giacwasm.js"));
await new Promise((res) => (M.calledRun ? res() : (M.onRuntimeInitialized = res)));
const caseval = M.cwrap("caseval", "string", ["string"]);
const quiet = (fn) => {
  const [log, err, warn] = [console.log, console.error, console.warn];
  console.log = console.error = console.warn = () => {};
  try { return fn(); } finally { Object.assign(console, { log, error: err, warn }); }
};
const giac = async (c) => quiet(() => { try { return caseval(c); } catch (e) { return `Error: ${e}`; } });

// ------------------------------------------------------------ random
let seed = Number(opt("seed", 1)) >>> 0;
const rand = () => {
  seed = (seed + 0x6d2b79f5) >>> 0;
  let t = seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const int = (lo, hi) => lo + Math.floor(rand() * (hi - lo + 1));
const nz = (lo, hi) => { let v = 0; while (v === 0) v = int(lo, hi); return v; };
const pick = (xs) => xs[Math.floor(rand() * xs.length)];
const sg = (v) => (v < 0 ? `-${-v}` : `+${v}`);

// ------------------------------------------------------------ independent maths
/** Numeric value of an answer Ast (not Giac). NaN when it cannot be worked out. */
function value(a, env = {}) {
  const r = (x) => value(x, env);
  switch (a.k) {
    case "num": return Number(a.v.replace(/\.$/, ""));
    case "sym":
      if (a.name === "π") return Math.PI;
      if (a.name === "ℯ") return Math.E;
      if (a.name === "∞") return Infinity;
      return a.name in env ? env[a.name] : NaN;
    case "neg": return -r(a.a);
    case "bin":
      switch (a.op) {
        case "+": return r(a.a) + r(a.b);
        case "-": return r(a.a) - r(a.b);
        case "*": return r(a.a) * r(a.b);
        case "/": return r(a.a) / r(a.b);
        case "^": return r(a.a) ** r(a.b);
        default: return NaN;
      }
    case "call": {
      const v = a.args.map(r);
      const f = { "√": Math.sqrt, sqrt: Math.sqrt, sin: Math.sin, cos: Math.cos, tan: Math.tan, ln: Math.log, abs: Math.abs, "sin⁻¹": Math.asin, "cos⁻¹": Math.acos, "tan⁻¹": Math.atan, exp: Math.exp }[a.f];
      return f ? f(...v) : NaN;
    }
    default: return NaN;
  }
}
const close = (x, y, tol = 1e-6) => Number.isFinite(x) && Number.isFinite(y) && Math.abs(x - y) <= tol * Math.max(1, Math.abs(y));

/** Simpson's rule. */
function simpson(f, a, b, n = 4000) {
  const h = (b - a) / n;
  let s = f(a) + f(b);
  for (let i = 1; i < n; i++) s += f(a + i * h) * (i % 2 ? 4 : 2);
  return (s * h) / 3;
}
const phi = (x) => Math.exp(-x * x / 2) / Math.sqrt(2 * Math.PI);
/** Standard normal CDF by integrating the density (independent of any library). */
function Phi(z) {
  if (z === Infinity) return 1;
  if (z === -Infinity) return 0;
  if (Math.abs(z) > 9) return z > 0 ? 1 : 0;
  return 0.5 + simpson(phi, 0, z, 6000);
}
function invPhi(p) {
  let lo = -10, hi = 10;
  for (let i = 0; i < 200; i++) { const mid = (lo + hi) / 2; if (Phi(mid) < p) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
}
const choose = (n, k) => { let r = 1; for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i; return r; };
const binPdf = (x, n, p) => choose(n, x) * p ** x * (1 - p) ** (n - x);

// ------------------------------------------------------------ families
const counts = {};
const failures = [];
const settingsDeg = { ...DEFAULT_CLASSPAD_SETTINGS };
const run = async (input, settings = settingsDeg) => {
  resetNames();
  quiet(() => caseval("restart"));
  try { return await evaluateClassPad(input, giac, { settings }); } catch (e) { return { ok: false, error: { title: "Crash", text: String(e) } }; }
};
const text = (r) => (r.ok ? r.outputText : `${r.error.title}: ${r.error.text}`);
async function family(name, one) {
  if (ONLY && !ONLY.has(name)) return;
  counts[name] = { ok: 0, n: 0 };
  for (let i = 0; i < N; i++) {
    const before = failures.length;
    await one();
    counts[name].n++;
    if (failures.length === before) counts[name].ok++;
    else failures[failures.length - 1].family = name;
  }
}
const fail = (input, got, why) => failures.push({ input, got, why });
/** The solutions in an answer like {x=1,x=2} as numbers. */
const solutions = (o) => (o.k === "list" ? o.items : [o]).map((e) => (e.k === "bin" && e.op === "=" ? value(e.b) : NaN));

/** Solutions the independent way: sign changes and touch points of F on a fine grid. */
function rootsOf(F, lo, hi, n = 20000) {
  const out = [];
  const h = (hi - lo) / n;
  let prev = F(lo);
  for (let i = 1; i <= n; i++) {
    const x = lo + i * h;
    const cur = F(x);
    if (prev === 0) out.push(lo + (i - 1) * h);
    else if (prev * cur < 0) {
      let [a, b] = [lo + (i - 1) * h, x];
      for (let k = 0; k < 80; k++) { const m = (a + b) / 2; if (F(a) * F(m) <= 0) b = m; else a = m; }
      out.push((a + b) / 2);
    }
    prev = cur;
  }
  // an end point that is itself a solution (the domain is closed)
  if (Math.abs(F(hi)) < 1e-9 && !out.some((v) => Math.abs(v - hi) < 1e-6)) out.push(hi);
  if (Math.abs(F(lo)) < 1e-9 && !out.some((v) => Math.abs(v - lo) < 1e-6)) out.unshift(lo);
  return out.filter((v, i, xs) => i === 0 || Math.abs(v - xs[i - 1]) > 1e-6);
}

await family("solve-poly", async () => {
  const roots = [nz(-6, 6), nz(-6, 6), int(-6, 6)].slice(0, pick([2, 3]));
  const coeffs = roots.reduce((p, r) => { const q = Array(p.length + 1).fill(0); p.forEach((c, i) => { q[i] += c; q[i + 1] -= c * r; }); return q; }, [1]);
  const k = nz(-3, 3);
  const text0 = coeffs.map((c, i) => `${sg(c * k)}·x^${coeffs.length - 1 - i}`).join("").replace(/^\+/, "");
  const input = `solve(${text0}=0,x)`;
  const r = await run(input);
  if (!r.ok) return fail(input, text(r), "error"), input;
  const got = solutions(r.output).sort((a, b) => a - b);
  const want = [...new Set(roots)].sort((a, b) => a - b);
  if (got.length !== want.length || got.some((v, i) => !close(v, want[i]))) fail(input, text(r), `want ${want.join(",")}`);
  return input;
});

await family("solve-trig", async () => {
  const [fnName, F] = pick([["sin", Math.sin], ["cos", Math.cos], ["tan", Math.tan]]);
  const k = pick([1, 2, 3]);
  const c = pick([0, 0.5, -0.5, 1, -1, 2, -2].filter((v) => fnName === "tan" || Math.abs(v) <= 1));
  // Radians, domain 0..2π typed after the bar
  const input = `solve(${fnName}(${k}x)=${c},x)|0≤x≤2π`;
  const r = await run(input, { ...DEFAULT_CLASSPAD_SETTINGS, angle: "Rad" });
  if (!r.ok) return fail(input, text(r), "error"), input;
  const got = solutions(r.output).sort((a, b) => a - b);
  const want = rootsOf((x) => F(k * x) - c, 0, 2 * Math.PI);
  const wantAll = fnName === "tan" ? want.filter((x) => Math.abs(Math.cos(k * x)) > 1e-3) : want;
  if (Math.abs(c) !== 1) {
    if (got.length !== wantAll.length || got.some((v, i) => !close(v, wantAll[i], 1e-6))) fail(input, text(r), `want ${wantAll.map((v) => v.toFixed(6)).join(",")}`);
  } else if (got.some((v) => !(v >= -1e-9 && v <= 2 * Math.PI + 1e-9) || !close(F(k * v), c, 1e-6))) fail(input, text(r), "an answer is out of range or does not satisfy the equation");
  return input;
});

await family("diff-at", async () => {
  const a = nz(-3, 3), b = nz(-3, 3), c = int(-4, 4);
  const [txt, f] = pick([
    [`${a}x^3${sg(b)}x^2${sg(c)}x`, (x) => a * x ** 3 + b * x ** 2 + c * x],
    [`${a}e^(${b}x)`, (x) => a * Math.exp(b * x)],
    [`sin(${Math.abs(b)}x)${sg(a)}x^2`, (x) => Math.sin(Math.abs(b) * x) + a * x * x],
    [`ln(x^2+${Math.abs(a) + 1})`, (x) => Math.log(x * x + Math.abs(a) + 1)],
  ]);
  const x0 = nz(-3, 3);
  const input = `diff(${txt},x,1,${x0})`;
  const r = await run(input, { ...DEFAULT_CLASSPAD_SETTINGS, angle: "Rad" });
  if (!r.ok) return fail(input, text(r), "error"), input;
  const h = 1e-5;
  const want = (f(x0 + h) - f(x0 - h)) / (2 * h);
  if (!close(value(r.output), want, 1e-5)) fail(input, text(r), `want ${want}`);
  return input;
});

await family("int-definite", async () => {
  const a = nz(-3, 3), b = nz(-3, 3), c = int(-4, 4);
  const [txt, f] = pick([
    [`${a}x^2${sg(b)}x${sg(c)}`, (x) => a * x * x + b * x + c],
    [`${a}e^(${b}x)`, (x) => a * Math.exp(b * x)],
    [`${a}cos(${Math.abs(b)}x)`, (x) => a * Math.cos(Math.abs(b) * x)],
    [`x^3${sg(a)}x`, (x) => x ** 3 + a * x],
  ]);
  const [lo, hi] = [int(-2, 1), int(2, 4)];
  const input = `int(${txt},x,${lo},${hi})`;
  const r = await run(input, { ...DEFAULT_CLASSPAD_SETTINGS, angle: "Rad" });
  if (!r.ok) return fail(input, text(r), "error"), input;
  const want = simpson(f, lo, hi);
  if (!close(value(r.output), want, 1e-6)) fail(input, text(r), `want ${want}`);
  return input;
});

await family("normcdf", async () => {
  const [mu, sigma] = [int(-20, 100), int(1, 15)];
  const [lo, hi] = [mu + int(-30, 5) / 10 * sigma, mu + int(6, 35) / 10 * sigma];
  const input = pick([`normCDf(${lo},${hi},${sigma},${mu})`, `normCDf(-∞,${hi},${sigma},${mu})`, `normCDf(${lo},∞,${sigma},${mu})`]);
  const r = await run(input);
  if (!r.ok) return fail(input, text(r), "error"), input;
  const z = (v) => (v - mu) / sigma;
  const [l, h] = input.includes("-∞") ? [-Infinity, hi] : input.includes(",∞") ? [lo, Infinity] : [lo, hi];
  const want = Phi(z(h)) - Phi(z(l));
  if (!close(value(r.output), want, 1e-7)) fail(input, text(r), `want ${want}`);
  return input;
});

await family("invnormcdf", async () => {
  const [mu, sigma] = [int(-20, 100), int(1, 15)];
  const p = int(5, 95) / 100;
  const tail = pick(["L", "R", "C"]);
  const input = `invNormCDf("${tail}",${p},${sigma},${mu})`;
  const r = await run(input);
  if (!r.ok) return fail(input, text(r), "error"), input;
  const z = tail === "L" ? invPhi(p) : tail === "R" ? invPhi(1 - p) : invPhi((1 + p) / 2);
  const want = mu + sigma * z;
  // the centre tail answers the upper bound; the lower bound is its mirror
  const got = value(r.output);
  const okVal = tail === "C" ? close(got, mu - sigma * z, 1e-6) || close(got, want, 1e-6) : close(got, want, 1e-6);
  if (!okVal) fail(input, text(r), `want ${want}`);
  return input;
});

await family("binomialpdf", async () => {
  const [n, p] = [int(2, 30), int(1, 9) / 10];
  const x = int(0, n);
  const input = `binomialPDf(${x},${n},${p})`;
  const r = await run(input);
  if (!r.ok) return fail(input, text(r), "error"), input;
  if (!close(value(r.output), binPdf(x, n, p), 1e-7)) fail(input, text(r), `want ${binPdf(x, n, p)}`);
  return input;
});

await family("binomialcdf", async () => {
  const [n, p] = [int(2, 30), int(1, 9) / 10];
  const lo = int(0, n);
  const hi = int(lo, n);
  const input = `binomialCDf(${lo},${hi},${n},${p})`;
  const r = await run(input);
  if (!r.ok) return fail(input, text(r), "error"), input;
  let want = 0;
  for (let k = lo; k <= hi; k++) want += binPdf(k, n, p);
  if (!close(value(r.output), want, 1e-6)) fail(input, text(r), `want ${want}`);
  return input;
});

await family("linear-system", async () => {
  let [a, b, c, d] = [nz(-5, 5), nz(-5, 5), nz(-5, 5), nz(-5, 5)];
  while (a * d - b * c === 0) d = nz(-5, 5);
  const [e, f] = [int(-9, 9), int(-9, 9)];
  const input = `solve({${a}x${sg(b)}y=${e},${c}x${sg(d)}y=${f}},{x,y})`;
  const r = await run(input);
  if (!r.ok) return fail(input, text(r), "error"), input;
  const eqs = r.output.k === "list" && r.output.items.every((i) => i.k === "bin") ? r.output.items : r.output.k === "list" && r.output.items.length === 1 && r.output.items[0].k === "list" ? r.output.items[0].items : [];
  const env = {};
  for (const q of eqs) if (q.k === "bin" && q.a.k === "sym") env[q.a.name] = value(q.b);
  if (!(close(a * env.x + b * env.y, e, 1e-7) && close(c * env.x + d * env.y, f, 1e-7))) fail(input, text(r), "does not satisfy the equations");
  return input;
});

// Decimal arithmetic: in Standard mode a typed decimal is the exact number, so the answer is the exact
// (reduced) fraction; in Decimal mode the answer is a plain decimal.
const gcdI = (a, b) => (b === 0 ? Math.abs(a) : gcdI(b, a % b));
await family("decimal-arithmetic", async () => {
  const hundredths = () => int(1, 199); // 0.01 to 1.99
  const [x, y, z] = [hundredths(), hundredths(), hundredths()];
  const f = (h) => (h / 100).toFixed(2).replace(/0$/, "");
  const op = pick(["+", "-"]);
  const input = `${f(x)}×${f(y)}${op}${f(z)}`;
  // exact value over 10000
  let num = x * y + (op === "+" ? 1 : -1) * z * 100;
  let den = 10000;
  const g = gcdI(num, den) || 1;
  num /= g; den /= g;
  const want = num / den;
  const std = await run(input, { ...DEFAULT_CLASSPAD_SETTINGS, number: "Standard" });
  if (!std.ok) return fail(input, text(std), "Standard: error"), input;
  const exact = den === 1 ? `${num}` : `${num}/${den}`;
  if (std.outputText.replace(/\s/g, "").replace(/−/g, "-") !== exact && !(num === 0 && std.outputText === "0")) fail(input, text(std), `Standard: want ${exact}`);
  const dec = await run(input, { ...DEFAULT_CLASSPAD_SETTINGS, number: "Decimal" });
  if (!dec.ok) return fail(input, text(dec), "Decimal: error"), input;
  if (/[/√]/.test(dec.outputText) || !close(Number(dec.outputText.replace("−", "-")), want, 1e-9)) fail(input, text(dec), `Decimal: want ${want}`);
  return input;
});


// ------------------------------------------------------------ everyday student input
// What a Methods or Specialist student types in a SAC or exam (habits from the 2025 Exam 2 worked solutions),
// each with an expected answer worked out here in plain JavaScript. Lines run in order from a fresh engine;
// the last line's answer is checked. Two families: "habits-methods" and "habits-specialist".
const seqRun = async (lines, settings) => {
  resetNames();
  quiet(() => caseval("restart"));
  let ans, r;
  for (const line of lines) {
    try { r = await evaluateClassPad(line, giac, { settings, ans }); } catch (e) { return { ok: false, error: { title: "Crash", text: String(e) } }; }
    if (r.ok) ans = r.output;
  }
  return r;
};
const items = (o) => (o.k === "list" ? o.items : [o]);
/** Names and numbers of an answer {x=1,y=2} (or {MaxValue=4,x=2}) as an object. */
const named = (o) => { const e = {}; for (const q of items(o)) if (q.k === "bin" && q.op === "=" && q.a.k === "sym") e[q.a.name] = value(q.b); return e; };
/** An answer's text with the minus sign, dots and spaces made plain, for the few complex answers. */
const plainText = (r) => r.outputText.replace(/\s/g, "").replace(/−/g, "-").replace(/·/g, "");
const sameSet = (got, want, tol = 1e-6) => got.length === want.length && [...got].sort((a, b) => a - b).every((v, i) => close(v, [...want].sort((a, b) => a - b)[i], tol));
const R_ = { ...DEFAULT_CLASSPAD_SETTINGS, angle: "Rad" };
const C_ = { ...R_, complex: "Cplx" };
const num1 = (want, tol = 1e-6) => (r) => (close(value(r.output), want, tol) ? null : `want ${want}`);
const roots1 = (want) => (r) => (sameSet(solutions(r.output), want) ? null : `want ${want.map((v) => +v.toFixed(6)).join(",")}`);
const lineAt = (want, at) => (r) => { const q = items(r.output)[0]; const v = q ? value(q.k === "bin" && q.op === "=" ? q.b : q, { x: at }) : NaN; return close(v, want) ? null : `want ${want} at x=${at}`; };
const extremum = (valueName, wantV, wantX) => (r) => { const e = named(r.output); return close(e[valueName], wantV) && close(e.x, wantX) ? null : `want ${valueName}=${wantV}, x=${wantX}`; };
const textIs = (want) => (r) => (plainText(r) === want ? null : `want ${want}`);
const pi = Math.PI;
const NORM = Phi;

const METHODS = [
  ["Define then f(2)", ["Define f(x)=x^3-6x^2+9x", "f(2)"], R_, num1(2)],
  ["Define then solve f(x)=0", ["Define f(x)=2x^2-3x+1", "solve(f(x)=0,x)"], R_, roots1([0.5, 1])],
  ["Define exponential then f(ln(2))", ["Define f(x)=e^(2x)-3", "f(ln(2))"], R_, num1(1)],
  ["composite f(g(1))", ["Define f(x)=x^2", "Define g(x)=3x+2", "f(g(1))"], R_, num1(25)],
  ["Define then derivative at a point", ["Define f(x)=x^3-3x", "diff(f(x),x,1,2)"], R_, num1(9)],
  ["Define then definite integral", ["Define f(x)=x^2-4x+5", "int(f(x),x,0,3)"], R_, num1(6)],
  ["piecewise Define, two values", ["Define k(x)=piecewise([[2x,x≤1],[x+1,x>1]])", "k(0)+k(5)"], R_, num1(6)],
  ["piecewise Define, integral across the break", ["Define k(x)=piecewise([[2x,x≤1],[x+1,x>1]])", "int(k(x),x,0,3)"], R_, num1(7)],
  ["Define and use on one line", ["Define f(x)=x^2-1:f(3)"], R_, num1(8)],
  ["sin on 0..2π", ["solve(2sin(x)=1,x)|0≤x≤2π"], R_, roots1([pi / 6, 5 * pi / 6])],
  ["cos(2x) on 0..π", ["solve(cos(2x)=1/2,x)|0≤x≤π"], R_, roots1([pi / 6, 5 * pi / 6])],
  ["tan x=1 on 0..2π", ["solve(tan(x)=1,x)|0≤x≤2π"], R_, roots1([pi / 4, 5 * pi / 4])],
  ["2cos x+√3=0 on 0..2π", ["solve(2cos(x)+√(3)=0,x)|0≤x≤2π"], R_, roots1([5 * pi / 6, 7 * pi / 6])],
  ["sin x=0.3 on 0..2π (decimal)", ["solve(sin(x)=0.3,x)|0≤x≤2π"], R_, roots1([Math.asin(0.3), pi - Math.asin(0.3)])],
  ["x^3-4x=0 with x>0", ["solve(x^3-4x=0,x)|x>0"], R_, roots1([2])],
  ["e^x=5", ["solve(e^x=5,x)"], R_, roots1([Math.log(5)])],
  ["log equation", ["solve(ln(x)+ln(x-2)=ln(3),x)"], R_, roots1([3])],
  ["abs equation", ["solve(abs(2x-3)=5,x)"], R_, roots1([4, -1])],
  ["cos x=0.5 in degrees 0..360", ["solve(cos(x)=0.5,x)|0≤x≤360"], { ...R_, angle: "Deg" }, roots1([60, 300])],
  ["derivative at a point, cubic", ["diff(x^3-2x,x,1,2)"], R_, num1(10)],
  ["tangent line", ["tanLine(x^2+1,x,2)"], R_, lineAt(17, 5)],
  ["normal line", ["normal(x^2,x,1)"], R_, lineAt(0, 3)],
  ["tangent to e^(2x) at 0", ["tanLine(e^(2x),x,0)"], R_, lineAt(3, 1)],
  ["tangent to sin x at π/2", ["tanLine(sin(x),x,π/2)"], R_, lineAt(1, 2)],
  ["derivative of x e^x at 0", ["diff(x·e^x,x,1,0)"], R_, num1(1)],
  ["∫x² 0..3", ["int(x^2,x,0,3)"], R_, num1(9)],
  ["area with |x²-1|", ["int(abs(x^2-1),x,0,2)"], R_, num1(2)],
  ["area between x+2 and x²", ["int(x+2-x^2,x,-1,2)"], R_, num1(4.5)],
  ["improper ∫e^(-x)", ["int(e^(-x),x,0,∞)"], R_, num1(1)],
  ["∫√x 0..4", ["int(sqrt(x),x,0,4)"], R_, num1(16 / 3)],
  ["fMax parabola", ["fMax(-x^2+4x,x,0,5)"], R_, extremum("MaxValue", 4, 2)],
  ["fMin cubic", ["fMin(x^3-3x,x,0,3)"], R_, extremum("MinValue", -2, 1)],
  ["fMax sin on 0..π", ["fMax(sin(x),x,0,π)"], R_, extremum("MaxValue", 1, pi / 2)],
  ["fMin x+1/x", ["fMin(x+1/x,x,0.5,4)"], R_, extremum("MinValue", 2, 1)],
  ["fMax on a function never defined is no string", ["fMax(f(x)-g(x),x,-12,2)"], R_, (r) => (/Unable|"/.test(text(r)) ? "a message string as an answer" : null), true],
  ["fMax with five arguments", ["fMax(f(x)-g(x),x,-12,2,4)"], R_, (r) => (/Unable|"/.test(text(r)) ? "a message string as an answer" : null), true],
  ["lcm of polynomials has no abs", ["lcm(x^2-1,x^2+2x-3)"], R_, (r) => (!/abs/.test(r.outputText) && close(value(r.output, { x: 1.7 }), (1.7 + 1) * (1.7 ** 2 + 3.4 - 3)) ? null : "want (x+1)(x²+2x-3)")],
  ["lcm of integers", ["lcm(-4,6)"], R_, num1(12)],
  ["normCDf within one σ", ["normCDf(-1,1,1,0)"], R_, num1(NORM(1) - NORM(-1))],
  ["normCDf upper tail", ["normCDf(90,∞,15,100)"], R_, num1(1 - NORM(-10 / 15))],
  ["invNormCDf left tail", ["invNormCDf(\"L\",0.9,2,50)"], R_, num1(50 + 2 * invPhi(0.9))],
  ["binomialPDf", ["binomialPDf(3,10,0.5)"], R_, num1(binPdf(3, 10, 0.5))],
  ["binomialCDf small", ["binomialCDf(0,2,10,0.3)"], R_, num1(binPdf(0, 10, 0.3) + binPdf(1, 10, 0.3) + binPdf(2, 10, 0.3))],
  ["binomial at least 7", ["binomialCDf(7,10,10,0.9)"], R_, num1([7, 8, 9, 10].reduce((s, k) => s + binPdf(k, 10, 0.9), 0))],
  ["two linear equations", ["solve({2x+3y=7,x-y=-1},{x,y})"], R_, (r) => { const e = named(r.output.k === "list" && r.output.items[0]?.k === "list" ? r.output.items[0] : r.output); return close(e.x, 4 / 5) && close(e.y, 9 / 5) ? null : "want x=4/5, y=9/5"; }],
  ["line meets parabola", ["solve({y=x^2,y=x+2},{x,y})"], R_, (r) => { const sets = r.output.k === "list" && r.output.items.every((q) => q.k === "list") ? r.output.items.map(named) : []; const pts = sets.map((e) => [e.x, e.y]).sort((a, b) => a[0] - b[0]); return pts.length === 2 && close(pts[0][0], -1) && close(pts[0][1], 1) && close(pts[1][0], 2) && close(pts[1][1], 4) ? null : "want (-1,1) and (2,4)"; }],
  ["sum and product", ["solve({x+y=5,x·y=6},{x,y})"], R_, (r) => { const sets = r.output.k === "list" && r.output.items.every((q) => q.k === "list") ? r.output.items.map(named) : []; const pts = sets.map((e) => `${e.x},${e.y}`).sort().join(" "); return pts === "2,3 3,2" ? null : "want (2,3) and (3,2)"; }],
  ["constant then bracket: π(x+1/2) at 1", ["Define f(x)=π(x+1/2)", "f(1)"], R_, num1(1.5 * pi)],
  ["constant then bracket: ⅇ(2+1) is a product", ["ⅇ(2+1)"], R_, num1(3 * Math.E)],
  ["constant then bracket: 2π(3-1)", ["2π(3-1)"], R_, num1(4 * pi)],
];

const SPECIALIST = [
  ["complex roots of z²+2z+5", ["solve(z^2+2z+5=0,z)"], C_, (r) => { const t = plainText(r); return /z=-1\+2i/.test(t) && /z=-1-2i/.test(t) ? null : "want z=-1±2i"; }],
  ["product of complex numbers", ["(3+2i)(1-i)"], C_, textIs("5-i")],
  ["modulus", ["abs(3+4i)"], C_, num1(5)],
  ["argument", ["arg(1+i)"], C_, num1(pi / 4)],
  ["cExpand (1+i)^6", ["cExpand((1+i)^6)"], C_, textIs("-8i")],
  ["cube roots of unity", ["solve(z^3=1,z)"], C_, (r) => { const t = plainText(r); const n = (t.match(/z=/g) ?? []).length; return n === 3 && /z=1/.test(t) && /i/.test(t) ? null : "want three roots"; }],
  ["dot product", ["dotP([1,2,3],[4,-5,6])"], R_, num1(12)],
  ["cross product", ["crossP([1,0,0],[0,1,0])"], R_, (r) => (plainText(r).replace(/[,[\]]+/g, " ").trim() === "0 0 1" ? null : "want [0,0,1]")],
  ["vector length", ["norm([3,4,12])"], R_, num1(13)],
  ["angle between vectors", ["angle([1,0],[1,1])"], R_, num1(pi / 4)],
  ["dSolve y'=2y", ["dSolve(y'=2y,x,y,x=0,y=3)"], R_, (r) => { const q = items(r.output)[0]; return q && q.k === "bin" && close(value(q.b, { x: 1 }), 3 * Math.exp(2)) ? null : "want y=3e^(2x)"; }],
  ["dSolve y'=xy", ["dSolve(y'=x·y,x,y,x=0,y=1)"], R_, (r) => { const q = items(r.output)[0]; return q && q.k === "bin" && close(value(q.b, { x: 2 }), Math.exp(2)) ? null : "want y=e^(x^2/2)"; }],
  ["dSolve y'=cos x", ["dSolve(y'=cos(x),x,y,x=0,y=2)"], R_, (r) => { const q = items(r.output)[0]; return q && q.k === "bin" && close(value(q.b, { x: 1 }), Math.sin(1) + 2) ? null : "want y=sin(x)+2"; }],
  ["implicit differentiation", ["impDiff(x^2+y^2-25,x,y)"], R_, (r) => { const o = r.output; const e = o.k === "bin" && o.op === "=" ? o.b : o; return close(value(e, { x: 3, y: 4 }), -0.75) ? null : "want -x/y"; }],
  ["product rule", ["diff(x^2·sin(x),x,1,1)"], R_, num1(2 * Math.sin(1) + Math.cos(1))],
  ["arctan integral", ["int(1/(1+x^2),x,0,1)"], R_, num1(pi / 4)],
  ["sin² = 1/4 on 0..π", ["solve(sin(x)^2=1/4,x)|0≤x≤π"], R_, roots1([pi / 6, 5 * pi / 6])],
  ["infinite series", ["sum(1/n^2,n,1,∞)"], R_, num1(pi * pi / 6, 1e-6)],
  ["limit sin x over x", ["lim(sin(x)/x,x,0)"], R_, num1(1)],
  ["determinant", ["det([[2,1],[5,3]])"], R_, num1(1)],
];
for (const [name, list] of [["habits-methods", METHODS], ["habits-specialist", SPECIALIST]]) {
  if (ONLY && !ONLY.has(name)) continue;
  counts[name] = { ok: 0, n: 0 };
  for (const [label, lines, settings, check, errorOk] of list) {
    const r = await seqRun(lines, settings);
    counts[name].n++;
    const input = `${label}: ${lines.join(" ; ")}`;
    const why = !r.ok && !errorOk ? "error" : check(r);
    if (why) { failures.push({ input, got: text(r), why, family: name }); } else counts[name].ok++;
  }
}

// ------------------------------------------------------------ report
let total = 0, ok = 0;
for (const [name, c] of Object.entries(counts)) {
  console.log(`${name.padEnd(16)} ${c.ok}/${c.n}`);
  total += c.n;
  ok += c.ok;
}
console.log(`all              ${ok}/${total}`);
const byFamily = new Map();
for (const fl of failures) (byFamily.get(fl.family) ?? byFamily.set(fl.family, []).get(fl.family)).push(fl);
for (const [name, list] of byFamily) {
  console.log(`\n${name}: ${list.length} problem(s)`);
  for (const fl of list.slice(0, SHOW)) console.log(`  ${fl.input}\n    → ${fl.got}\n    ${fl.why}`);
}
process.exit(0);
