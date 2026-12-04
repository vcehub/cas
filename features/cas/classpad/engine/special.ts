// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
import { bin, call, mapAst, num, parse as parseGiac, sym, type Ast, type BinOp } from "../../math/ast";
import { print } from "../../math/print";
import type { Giac } from "../../engine/evaluate";
import type { ClassPadSettings } from "./settings";
import { convertBase } from "./base";
import { approxValue, fromEngine } from "./from-engine";
import { mangle, rememberName } from "./parse";
import { FIN_SPECS, financeFunction, type FinArg } from "./fin-functions";

/**
 * Commands that need more than a rename: they work out some of their
 * arguments first, run Giac directly, or compose several evaluations. Each
 * answers with the final Ast (already worked out), or null when the arguments
 * are not of a kind it handles.
 */
export type Ctx = {
  settings: ClassPadSettings;
  giac: Giac;
  /** Work an Ast out with the shared engine; null when it fails. `approx` forces decimals, `complex` allows non-real answers. */
  run: (a: Ast, o?: { approx?: boolean; complex?: boolean; digits?: number; exact?: boolean }) => Promise<Ast | null>;
};

const INF = (a: Ast) => (a.k === "sym" && a.name === "∞" ? "inf" : a.k === "neg" && a.a.k === "sym" && a.a.name === "∞" ? "-inf" : null);

/** A number as the screen writes it: ten significant digits, trailing zeros dropped. */
export function numAst(x: number): Ast {
  if (Number.isInteger(x) && Math.abs(x) < 1e15) return num(String(x));
  const t = Number(x.toPrecision(10));
  return num(String(t));
}

async function value(a: Ast, c: Ctx, digits?: number): Promise<number | null> {
  const r = await c.run(a, { approx: true, digits });
  if (!r) return null;
  const v = r.k === "num" ? Number(r.full ?? r.v) : r.k === "neg" && r.a.k === "num" ? -Number(r.a.v) : NaN;
  return Number.isFinite(v) ? v : null;
}

/** Arguments as plain numbers (infinity allowed as ±Infinity). */
async function numbers(args: Ast[], c: Ctx): Promise<number[] | null> {
  const out: number[] = [];
  for (const a of args) {
    const i = INF(a);
    if (i) {
      out.push(i === "inf" ? Infinity : -Infinity);
      continue;
    }
    const v = await value(a, c);
    if (v === null) return null;
    out.push(v);
  }
  return out;
}

async function raw(cmd: string, c: Ctx): Promise<Ast | null> {
  const r = await c.giac(cmd);
  const v = Number(r.trim());
  return Number.isFinite(v) ? numAst(v) : null;
}

const g = (x: number) => (x === Infinity ? "inf" : x === -Infinity ? "-inf" : String(x));

/** Probability between lo and hi for a distribution on x>0, from its CDF as a Giac function. */
const between = (cdf: (x: number) => string, lo: number, hi: number) =>
  `evalf(${hi === Infinity ? "1" : cdf(hi)}-${lo <= 0 ? "0" : cdf(lo)})`;

/** C(n,k) exactly as a big integer. */
const choose = (n: number, k: number): bigint => {
  if (k < 0 || k > n) return 0n;
  let r = 1n;
  for (let i = 1; i <= k; i++) r = (r * BigInt(n - k + i)) / BigInt(i);
  return r;
};
const ratio = (p: bigint, q: bigint): number => {
  // p/q as a double without overflowing on large factorials
  const shift = BigInt(Math.max(0, Math.max(p.toString(2).length, q.toString(2).length) - 1000));
  return Number(p >> shift) / Number(q >> shift);
};

const hyperPdf = (x: number, n: number, M: number, N: number): number => ratio(choose(M, x) * choose(N - M, n - x), choose(N, n));

const asList = (a: Ast): Ast[] | null => (a.k === "list" ? a.items : a.k === "mat" && a.rows.length === 1 ? a.rows[0]! : null);
const plainNum = (a: Ast): number | null => (a.k === "num" ? Number(a.v) : a.k === "neg" && a.a.k === "num" ? -Number(a.a.v) : null);

/** The polynomial through the points (xs[i], ys[i]) in the variable v, as an Ast to expand (Lagrange form). */
function lagrange(xs: Ast[], ys: Ast[], v: Ast): Ast {
  let total: Ast | null = null;
  for (let i = 0; i < xs.length; i++) {
    let term: Ast = ys[i]!;
    for (let j = 0; j < xs.length; j++) {
      if (j === i) continue;
      term = bin("*", term, bin("/", bin("-", v, xs[j]!), bin("-", xs[i]!, xs[j]!)));
    }
    total = total ? bin("+", total, term) : term;
  }
  return total!;
}

/** r e^(iθ) with the exponent written π·i/4 rather than π/4·i. */
function expForm(r: Ast, theta: Ast): Ast {
  const i = sym("i");
  const exponent: Ast =
    theta.k === "bin" && theta.op === "/" ? bin("/", bin("*", theta.a, i), theta.b) : theta.k === "neg" && theta.a.k === "bin" && theta.a.op === "/" ? { k: "neg", a: bin("/", bin("*", theta.a.a, i), theta.a.b) } : bin("*", theta, i);
  const e = bin("^", sym("ℯ"), exponent);
  return r.k === "num" && r.v === "1" ? e : bin("*", r, e);
}

/** A whole number as its prime factors: 324 is 2^2·3^4. */
function primeLogs(n: number, base10: boolean): Ast | null {
  if (!Number.isInteger(n) || n < 2 || n > 1e12) return null;
  const parts: Ast[] = [];
  let m = n;
  for (let p = 2; p * p <= m; p++) {
    let e = 0;
    while (m % p === 0) {
      m /= p;
      e++;
    }
    if (e) parts.push(e === 1 ? call(base10 ? "log" : "ln", num(p)) : bin("*", num(e), call(base10 ? "log" : "ln", num(p))));
  }
  if (m > 1) parts.push(call(base10 ? "log" : "ln", num(m)));
  // the device writes the largest prime first: 4·log(3)+2·log(2)
  return parts.reverse().reduce((a, b) => bin("+", a, b));
}

/** Degrees, minutes, seconds of a value in degrees: seconds stay exact when the value is rational. */
function dmsText(deg: Ast, c: Ctx): Promise<string | null> {
  return (async () => {
    const exact = await c.run(bin("*", deg, num(1)), { exact: true });
    const fr = exact ? rational(exact) : null;
    if (fr) {
      const neg = fr[0] < 0n;
      const n = neg ? -fr[0] : fr[0];
      const d = fr[1];
      const whole = n / d;
      const rem1 = (n % d) * 60n; // minutes numerator over d
      const m = rem1 / d;
      const rem2 = (rem1 % d) * 60n; // seconds numerator over d
      const gcd = (a: bigint, b: bigint): bigint => (b === 0n ? a : gcd(b, a % b));
      const gg = gcd(rem2, d) || 1n;
      const sn = rem2 / gg;
      const sd = d / gg;
      const sec = sd === 1n ? String(sn) : `${sn}/${sd}`;
      return `${neg ? "-" : ""}${whole}°${m}'${sec}"`;
    }
    // seconds carry ten digits, so the value needs more than Giac's usual twelve
    await c.giac("Digits:=20");
    const v = await value(deg, c, 15).finally(() => c.giac("Digits:=12"));
    if (v === null) return null;
    const a = Math.abs(v);
    const dd = Math.floor(a);
    const mm = Math.floor((a - dd) * 60);
    const ss = ((a - dd) * 60 - mm) * 60;
    return `${v < 0 ? "-" : ""}${dd}°${mm}'${Number(ss.toPrecision(10))}"`;
  })();
}

function rational(a: Ast): [bigint, bigint] | null {
  if (a.k === "num" && /^-?\d+$/.test(a.v)) return [BigInt(a.v), 1n];
  if (a.k === "neg") {
    const r = rational(a.a);
    return r ? [-r[0], r[1]] : null;
  }
  if (a.k === "bin" && a.op === "/") {
    const p = rational(a.a);
    const q = rational(a.b);
    if (p && q && q[0] !== 0n) return q[0] < 0n ? [-p[0] * q[1], -q[0] * p[1]] : [p[0] * q[1], q[0] * p[1]];
  }
  return null;
}

type Fn = (args: Ast[], c: Ctx) => Promise<Ast | null | undefined>;

const TABLE: Record<string, Fn> = {
  chipdf: async (a, c) => {
    const v = await numbers(a, c);
    return v && raw(`evalf(chisquare(${g(v[1]!)},${g(v[0]!)}))`, c);
  },
  chicdf: async (a, c) => {
    const v = await numbers(a, c);
    if (!v) return null;
    const cdf = (x: number) => `chisquare_cdf(${g(v[2]!)},${g(x)})`;
    return raw(between(cdf, v[0]!, v[1]!), c);
  },
  invchicdf: async (a, c) => {
    const v = await numbers(a, c);
    return v && raw(`evalf(chisquare_icdf(${g(v[1]!)},${g(1 - v[0]!)}))`, c);
  },
  fpdf: async (a, c) => {
    const v = await numbers(a, c);
    return v && raw(`evalf(fisher(${g(v[1]!)},${g(v[2]!)},${g(v[0]!)}))`, c);
  },
  fcdf: async (a, c) => {
    const v = await numbers(a, c);
    if (!v) return null;
    const cdf = (x: number) => `fisher_cdf(${g(v[2]!)},${g(v[3]!)},${g(x)})`;
    return raw(between(cdf, v[0]!, v[1]!), c);
  },
  invfcdf: async (a, c) => {
    const v = await numbers(a, c);
    return v && raw(`evalf(fisher_icdf(${g(v[1]!)},${g(v[2]!)},${g(1 - v[0]!)}))`, c);
  },
  hypergeopdf: async (a, c) => {
    const v = await numbers(a, c);
    return v && numAst(hyperPdf(v[0]!, v[1]!, v[2]!, v[3]!));
  },
  hypergeocdf: async (a, c) => {
    const v = await numbers(a, c);
    if (!v) return null;
    let s = 0;
    for (let x = Math.max(0, v[0]!); x <= v[1]!; x++) s += hyperPdf(x, v[2]!, v[3]!, v[4]!);
    return numAst(s);
  },
  invhypergeocdf: async (a, c) => {
    const v = await numbers(a, c);
    if (!v) return null;
    let s = 0;
    for (let x = 0; x <= v[1]!; x++) {
      s += hyperPdf(x, v[1]!, v[2]!, v[3]!);
      if (s >= v[0]! - 1e-12) return num(x);
    }
    return null;
  },
  invgeocdf: async (a, c) => {
    const v = await numbers(a, c);
    return v && num(Math.max(1, Math.ceil(Math.log(1 - v[0]!) / Math.log(1 - v[1]!) - 1e-12)));
  },
  invpoissoncdf: async (a, c) => {
    const v = await numbers(a, c);
    if (!v) return null;
    let term = Math.exp(-v[1]!);
    let s = term;
    for (let x = 0; x < 100000; x++) {
      if (s >= v[0]! - 1e-12) return num(x);
      term *= v[1]! / (x + 1);
      s += term;
    }
    return null;
  },

  gamma: async (a, c) => gammaOf(a, c),
  "γ": async (a, c) => gammaOf(a, c),
  rank: async (a, c) => {
    const m = a[0] && (await c.run(a[0]));
    if (!m || m.k !== "mat") return null;
    const g = `[${m.rows.map((row) => `[${row.map((x) => print(x)).join(",")}]`).join(",")}]`;
    const r = await c.giac(`rank(${g})`);
    return /^\d+$/.test(r.trim()) ? num(r.trim()) : null;
  },
  eigvc: async (a, c) => {
    // the device answers unit-length eigenvectors, as decimals, one per column
    const m = a[0] && (await c.run(call("eigVc", a[0]), { approx: true }));
    if (!m || m.k !== "mat") return null;
    const rows = m.rows.map((r) => r.map((x) => (x.k === "num" ? Number(x.v) : x.k === "neg" && x.a.k === "num" ? -Number(x.a.v) : NaN)));
    if (rows.flat().some((v) => !Number.isFinite(v))) return null;
    const cols = rows[0]!.map((_, j) => rows.map((r) => r[j]!));
    const unit = cols.map((col) => {
      const n = Math.hypot(...col);
      return col.map((v) => v / n);
    });
    return { k: "mat", rows: rows.map((_, i) => unit.map((col) => numAst(col[i]!))) };
  },

  // matrix decompositions: LU(m,L,U) and QR(m,Q,R) store the two factors under the names given and answer done
  lu: (a, c) => decompose("lu", a, c),
  qr: (a, c) => decompose("qr", a, c),

  // rewrites Giac has directly: cosh(x) as exponentials, exponentials as trig, like terms gathered by a variable
  trigtoexp: (a, c) => viaGiac("trig2exp(hyp2exp", a.slice(0, 1), c, ")"),
  collect: (a, c) => collectIn(a, c),
  simplify: (a, c) => simplifyIt(a, c),
  replace: (a, c) => replaceStored(a, c),
  laplace: (a, c) => laplaceOf(a, c),
  invlaplace: async (a, c) => {
    if (a.length < 2) return null;
    const e = (await c.run(a[0]!, { complex: true })) ?? a[0]!;
    return viaGiac("ilaplace", [expToExp(e), a[1]!, a[2] ?? sym("t")], c);
  },

  // coordinate conversions on a row vector (components in brackets), answered as a bracketed row
  topol: (a, c) => coordinates("pol", a, c),
  torect: (a, c) => coordinates("rect", a, c),
  tocyl: (a, c) => coordinates("cyl", a, c),
  tosph: (a, c) => coordinates("sph", a, c),

  // lists
  mode: async (a, c) => {
    const l = a[0] && asList(await (c.run(a[0]) as Promise<Ast>));
    if (!l) return null;
    const counts = new Map<string, { v: Ast; n: number }>();
    for (const x of l) {
      const k = print(x);
      counts.set(k, { v: x, n: (counts.get(k)?.n ?? 0) + 1 });
    }
    const top = Math.max(...[...counts.values()].map((e) => e.n));
    const modes = [...counts.values()].filter((e) => e.n === top).map((e) => e.v);
    return modes.length === 1 ? modes[0]! : { k: "list", items: modes };
  },
  q1: async (a, c) => quartile(a, c, 1),
  q3: async (a, c) => quartile(a, c, 3),
  percent: async (a, c) => {
    const l = a[0] && asList(await (c.run(a[0]) as Promise<Ast>));
    if (!l) return null;
    const total = bin("+", num(0), l.reduce((x, y) => bin("+", x, y)));
    return c.run({ k: "list", items: l.map((x) => bin("/", bin("*", num(100), x), total)) });
  },
  percentile: async (a, c) => {
    const l = a[0] && asList(await (c.run(a[0]) as Promise<Ast>));
    const p = a[1] && (await value(a[1], c));
    const vals = l?.map(plainNum);
    if (!l || p === null || p === undefined || !vals || vals.some((v) => v === null)) return null;
    const sorted = [...(vals as number[])].sort((x, y) => x - y);
    const pos = ((sorted.length - 1) * p) / 100;
    const k = Math.min(Math.floor(pos), sorted.length - 1);
    const hi = sorted[Math.min(k + 1, sorted.length - 1)]!;
    // the value at position 1+(n-1)p/100, kept exact: s_k + (pos-k)(s_k+1 - s_k)
    const posExact = bin("/", bin("*", num(sorted.length - 1), a[1]!), num(100));
    return c.run(bin("+", num(sorted[k]!), bin("*", bin("-", posExact, num(k)), num(hi - sorted[k]!))));
  },
  rotate: async (a, c) => shiftList(a, c, true),
  shift: async (a, c) => shiftList(a, c, false),
  sround: async (a, c) => {
    const v = await numbers(a, c);
    return v && v[1]! >= 1 ? numAst(Number(v[0]!.toPrecision(v[1]!))) : null;
  },
  polyeval: async (a, c) => {
    const l = a[0] && asList(a[0]);
    if (!l) return null;
    const v = a[1] ?? sym("x");
    return c.run(call("expand", l.reduce((acc, k) => bin("+", bin("*", acc, v), k))));
  },
  sequence: async (a, c) => {
    const [xs, ys, v] = seqArgs(a);
    return xs && ys ? c.run(call("expand", lagrange(xs, ys, v))) : null;
  },
  sumseq: async (a, c) => {
    const [xs, ys, v] = seqArgs(a);
    if (!xs || !ys) return null;
    // running totals of the terms, then the polynomial through them
    const sums: Ast[] = [];
    ys.forEach((y, i) => sums.push(i === 0 ? y : bin("+", sums[i - 1]!, y)));
    return c.run(call("expand", lagrange(xs, sums, v)));
  },

  rangeappoint: async (a, c) => {
    const [set, lo, hi] = [a[0], a[1] && (await value(a[1], c)), a[2] && (await value(a[2], c))];
    if (!set || lo === null || lo === undefined || hi === null || hi === undefined) return null;
    const items = set.k === "list" ? set.items : [set];
    const kept: Ast[] = [];
    for (const it of items) {
      const rhs = it.k === "bin" && it.op === "=" ? it.b : it;
      const v = approxValue(rhs);
      if (v === null) return null;
      if (v >= lo && v <= hi) kept.push(it);
    }
    return { k: "list", items: kept };
  },

  // equations
  rewrite: async (a, c) => {
    const r = a[0];
    if (!r || r.k !== "bin" || !["=", "<", ">", "≤", "≥", "≠"].includes(r.op)) return null;
    const lhs = await c.run(call("expand", bin("-", r.a, r.b)));
    return lhs ? { ...r, a: lhs, b: num(0) } : null;
  },
  absexpand: async (a) => {
    const r = a[0];
    if (!r || r.k !== "bin" || r.op !== "=" || r.a.k !== "call" || r.a.f !== "abs") return null;
    const inner = r.a.args[0]!;
    return bin("or", bin("=", inner, r.b), bin("=", inner, { k: "neg", a: r.b }));
  },
  eliminate: async (a, c) => {
    const [eq, v, other] = a;
    if (!eq || !v || !other || v.k !== "sym") return null;
    const solved = await c.run(call("solve", other, v));
    const sol = solved && solved.k === "bin" && solved.op === "=" ? solved.b : solved && solved.k === "list" && solved.items.length === 1 && solved.items[0]!.k === "bin" ? (solved.items[0] as Extract<Ast, { k: "bin" }>).b : null;
    if (!sol || eq.k !== "bin") return null;
    const sub = (e: Ast) => mapAst(e, (x) => (x.k === "sym" && x.name === v.name ? sol : x));
    const [l, r] = [await c.run(call("expand", sub(eq.a))), await c.run(call("expand", sub(eq.b)))];
    return l && r ? { ...eq, a: l, b: r } : null;
  },
  factorout: async (a, c) => {
    const [e, f] = a;
    if (!e || !f) return null;
    const rest = await c.run(call("expand", bin("/", e, f)));
    return rest ? bin("*", f, rest) : null;
  },
  arrange: async (a, c) => (a[0] ? c.run(call("expand", a[0])) : null),
  not: async (a, c) => {
    const r = a[0];
    if (r && r.k === "bin" && ["=", "<", ">", "≤", "≥", "≠"].includes(r.op)) {
      const flip: Record<string, string> = { "=": "≠", "≠": "=", "<": "≥", ">": "≤", "≤": ">", "≥": "<" };
      return { ...r, op: flip[r.op] as never };
    }
    return a[0] ? c.run({ k: "not", a: a[0] }) : null;
  },
  log: async (a) => {
    // log(10, 324): the logarithm of a whole number is split over its prime factors
    if (a.length !== 2) return undefined;
    const [b, x] = [plainNum(a[0]!), plainNum(a[1]!)];
    if (b === 10 && x !== null && x > 1) {
      const split = primeLogs(x, true);
      if (split) return split;
    }
    return undefined;
  },

  // degrees, minutes, seconds
  dms: async (a, c) => {
    const [d, m, s] = [a[0], a[1] ?? num(0), a[2] ?? num(0)];
    return d ? c.run(bin("+", bin("+", d, bin("/", m, num(60))), bin("/", s, num(3600)))) : null;
  },
  todms: async (a, c) => {
    if (!a[0]) return null;
    const t = await dmsText(a[0], c);
    return t === null ? null : sym(t);
  },
  baseconvert: async (a) => {
    const [n, from, to] = a.map(plainNum);
    const text = a[0] && a[0].k === "num" ? a[0].v : a[0] && a[0].k === "sym" ? a[0].name : null;
    if (text === null || from === null || to === null || from === undefined || to === undefined) return null;
    const r = convertBase(text, from, to);
    void n;
    return r === null ? null : sym(r);
  },

  // complex numbers
  comptopol: async (a, c) => polar(a, c),
  comptotrig: async (a, c) => {
    const z = a[0];
    if (!z) return null;
    const [r, th] = await modArg(z, c);
    if (!r || !th) return null;
    return bin("*", r, bin("+", call("cos", th), bin("*", call("sin", th), sym("i"))));
  },
  comptorect: async (a, c) => (a[0] ? c.run(a[0], { complex: true }) : null),
  cexpand: async (a, c) => (a[0] ? c.run(a[0], { complex: true }) : null),
  exptotrig: async (a, c) => {
    const e = a[0];
    if (!e) return null;
    // e^(i x) is cos(x)+i sin(x): matches the exponent's imaginary part only
    if (e.k === "bin" && e.op === "^" && e.a.k === "sym" && e.a.name === "ℯ") {
      const x = await c.run(bin("/", e.b, sym("i")), { complex: true });
      if (x && !print(x).includes("i")) return bin("+", call("cos", x), bin("*", call("sin", x), sym("i")));
    }
    return null;
  },
};

/** Γ(x): worked out for a number as (x-1)!, left as Γ(x) when the argument has a letter in it. */
async function gammaOf(a: Ast[], c: Ctx): Promise<Ast | null> {
  const x = a[0];
  if (!x) return null;
  let symbolic = false;
  mapAst(x, (e) => {
    if (e.k === "sym" && e.name !== "π") symbolic = true;
    return e;
  });
  if (symbolic) return call("Γ", x);
  return c.run({ k: "post", op: "!", a: bin("-", x, num(1)) });
}

async function modArg(z: Ast, c: Ctx): Promise<[Ast | null, Ast | null]> {
  let r = await c.run(call("abs", z), { complex: true });
  // a modulus that came back as unreduced roots (4·√(4·(1/2)^2)) is worked through once more
  if (r && r.k !== "num") r = (await c.run(r, { complex: true })) ?? r;
  let th = await c.run(call("arg", z), { complex: true });
  if (th && c.settings.angle === "Gra") th = await c.run(bin("*", th, bin("/", num(10), num(9))), { complex: true });
  return [r, th];
}

async function polar(a: Ast[], c: Ctx): Promise<Ast | null> {
  const z = a[0];
  if (!z) return null;
  const [r, th] = await modArg(z, c);
  if (!r || !th) return null;
  return c.settings.angle === "Rad" ? expForm(r, th) : call("∠", r, th);
}

function seqArgs(a: Ast[]): [Ast[] | null, Ast[] | null, Ast] {
  let v: Ast = sym("x");
  const rest = [...a];
  if (rest.length && rest[rest.length - 1]!.k === "sym") v = rest.pop()!;
  const l1 = rest[0] && asList(rest[0]);
  const l2 = rest[1] ? asList(rest[1]) : null;
  if (!l1) return [null, null, v];
  if (l2) return [l1, l2, v];
  return [l1.map((_, i) => num(i + 1)), l1, v];
}

async function quartile(a: Ast[], c: Ctx, which: 1 | 3): Promise<Ast | null> {
  const l = a[0] && asList(a[0]);
  const vals = l?.map(plainNum);
  if (!l || !vals || vals.some((v) => v === null)) return null;
  const s = [...(vals as number[])].sort((x, y) => x - y);
  const half = Math.floor(s.length / 2);
  const part = which === 1 ? s.slice(0, half) : s.slice(s.length - half);
  return c.run(call("median", { k: "list", items: part.map((v) => num(v)) }));
}

async function shiftList(a: Ast[], c: Ctx, wrap: boolean): Promise<Ast | null> {
  const l = a[0] && asList(a[0]);
  const n = a[1] ? plainNum(a[1]) : -1;
  if (!l || n === null) return null;
  const len = l.length;
  const out: Ast[] = [];
  for (let i = 0; i < len; i++) {
    const j = i + n;
    out.push(wrap ? l[((j % len) + len) % len]! : j >= 0 && j < len ? l[j]! : sym("Undefined"));
  }
  void c;
  return { k: "list", items: out };
}

/** Financial functions: arguments worked out to numbers (a list for Cash), then the Financial application's arithmetic. */
for (const name of Object.keys(FIN_SPECS)) {
  TABLE[name] = async (a, c) => {
    const args: FinArg[] = [];
    for (const x of a) {
      if (x.k === "list") {
        const items = await numbers(x.items, c);
        if (!items) return null;
        args.push(items);
      } else {
        const v = await numbers([x], c);
        if (!v) return null;
        args.push(v[0]!);
      }
    }
    const r = financeFunction(name, args, c.settings.fin);
    if (r === null) return null;
    return Array.isArray(r) ? { k: "list", items: r.map(numAst) } : numAst(r);
  };
}

export const SPECIAL_NAMES = new Set(Object.keys(TABLE));

/** A result of undefined means the command is not special for these arguments (the ordinary mapping applies). */
export async function special(head: string, args: Ast[], c: Ctx): Promise<Ast | null | undefined> {
  const fn = TABLE[head.toLowerCase()];
  if (!fn) return undefined;
  return fn(args, c);
}


/**
 * The impulse function δ and its derivatives, written the way the screen
 * shows them. δ(x) with a symbol stays δ(x); a number other than 0 is 0; δ(0)
 * is left as δ(0). A derivative of order n is written δ^(n)(x). The derivative
 * of H is δ, and the integral of δ over an interval holding 0 is 1 (0 if it
 * holds none; with no bounds, H). Null when the entry is not about δ.
 */
export async function deltaForms(a: Ast, c: Ctx): Promise<Ast | null> {
  const isDelta = (x: Ast) => x.k === "call" && (x.f === "δ" || x.f.toLowerCase() === "delta");
  const orderOf = (x: Ast): { arg: Ast; n: number } | null => {
    if (!(x.k === "call" && isDelta(x))) return null;
    const n = x.args[1];
    return { arg: x.args[0]!, n: n && n.k === "num" ? Number(n.v) : 0 };
  };
  const hasName = (x: Ast) => {
    let found = false;
    mapAst(x, (y) => {
      if (y.k === "sym" && y.name !== "π" && y.name !== "ℯ") found = true;
      return y;
    });
    return found;
  };
  const shown = (arg: Ast, n: number): Ast => sym(n === 0 ? `δ(${print(arg)})` : `δ^(${n})(${print(arg)})`);
  if (a.k !== "call") return null;
  const f = a.f.toLowerCase();
  const d = orderOf(a);
  if (d) {
    if (d.n === 0 && !hasName(d.arg)) {
      const v = await numbers([d.arg], c);
      if (v) return v[0] === 0 ? shown(d.arg, 0) : num("0");
    }
    return shown(d.arg, d.n);
  }
  if ((f === "diff" || f === "diffn") && a.args.length >= 2) {
    const inner = orderOf(a.args[0]!);
    const ord = a.args[2] && a.args[2].k === "num" ? Number(a.args[2].v) : 1;
    if (inner && hasName(inner.arg)) return shown(inner.arg, inner.n + ord);
    const h = a.args[0]!;
    if (f === "diff" && ord === 1 && h.k === "call" && (h.f === "H" || h.f.toLowerCase() === "heaviside") && h.args.length === 1 && h.args[0]!.k !== "num") return sym(`δ(${print(h.args[0]!)})`);
  }
  if (f === "int" && a.args.length >= 2) {
    const inner = orderOf(a.args[0]!);
    if (inner && inner.n === 0) {
      if (a.args.length === 2) return sym(`H(${print(inner.arg)})`);
      if (a.args.length === 4) {
        const b = await numbers([a.args[2]!, a.args[3]!], c);
        if (b) return num(b[0]! < 0 && b[1]! > 0 ? "1" : "0");
      }
    }
  }
  return null;
}

/** Top-level comma split of Giac's printed pair of matrices. */
function splitPair(t: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = "";
  for (const ch of t) {
    if ("([{".includes(ch)) depth++;
    if (")]}".includes(ch)) depth--;
    if (ch === "," && depth === 0) {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  out.push(cur);
  return out;
}

/** Factor a matrix in two and store the factors under the two names typed after it. */
async function decompose(kind: "lu" | "qr", a: Ast[], c: Ctx): Promise<Ast | null> {
  if (a.length !== 3 || a[1]!.k !== "sym" || a[2]!.k !== "sym") return null;
  const m = await c.run(a[0]!);
  if (!m || m.k !== "mat") return null;
  const text = `[${m.rows.map((row) => `[${row.map((x) => print(x)).join(",")}]`).join(",")}]`;
  // lu answers the row order first (kept as is when it is the identity), then the lower and upper factors
  const raw = (await c.giac(kind === "lu" ? `lu(${text})` : `simplify(qr(${text}))`)).trim().replace(/^matrix/, "").replace(/matrix/g, "");
  const parts = splitPair(raw);
  const factors = kind === "lu" ? parts.slice(1) : parts;
  if (factors.length !== 2 || (kind === "lu" && parts[0] !== "[" + [...Array(m.rows.length).keys()].join(",") + "]")) return null;
  for (const [i, name] of [a[1]!, a[2]!].entries()) {
    let f: Ast;
    try {
      f = parseGiac(factors[i]!, { giac: true });
    } catch {
      return null;
    }
    if (!(await c.run({ k: "bin", op: "→", a: f, b: name }))) return null;
  }
  return sym("done");
}

/**
 * or / xor / and between simple conditions on one unknown (x=3 or x>2,
 * x<2 xor x<3). The shared engine cannot combine them, so the number line is
 * cut at every bound, each piece (a gap or a bound itself) is tested against
 * the whole condition, and neighbouring pieces that pass are joined. The
 * answer is written with the unknown on the left (x>2, 2≤x<3) and several
 * pieces are joined with or. Null when a leaf is not "unknown versus number".
 */
export function logicIntervals(a: Ast): Ast | null {
  if (!(a.k === "bin" && ["or", "xor", "and"].includes(a.op))) return null;
  type Atom = { op: string; c: Ast; v: number };
  let unknown: string | null = null;
  const flip: Record<string, string> = { "<": ">", ">": "<", "≤": "≥", "≥": "≤", "=": "=", "≠": "≠" };
  const atoms: Atom[] = [];
  const leaf = (x: Ast): Atom | null => {
    if (!(x.k === "bin" && x.op in flip)) return null;
    const [l, r, op] = x.a.k === "sym" && !["π", "ℯ", "i"].includes(x.a.name) ? [x.a, x.b, x.op] : x.b.k === "sym" ? [x.b, x.a, flip[x.op]!] : [null, null, ""];
    if (!l || l.k !== "sym" || (unknown && unknown !== l.name)) return null;
    const v = approxValue(r!);
    if (v === null) return null;
    unknown = l.name;
    return { op, c: r!, v };
  };
  const tree = (x: Ast): unknown => {
    if (x.k === "bin" && (x.op === "or" || x.op === "xor" || x.op === "and")) {
      const [p, q] = [tree(x.a), tree(x.b)];
      return p && q ? { op: x.op, p, q } : null;
    }
    const t = leaf(x);
    if (!t) return null;
    atoms.push(t);
    return t;
  };
  const root = tree(a) as unknown;
  if (!root || !unknown) return null;
  const holds = (n: unknown, x: number): boolean => {
    const t = n as { op: string; p?: unknown; q?: unknown; v?: number };
    if (t.p !== undefined) {
      const [p, q] = [holds(t.p, x), holds(t.q, x)];
      return t.op === "and" ? p && q : t.op === "or" ? p || q : p !== q;
    }
    const at = n as Atom;
    return { "<": x < at.v, ">": x > at.v, "≤": x <= at.v, "≥": x >= at.v, "=": x === at.v, "≠": x !== at.v }[at.op]!;
  };
  // distinct bounds in order, each with the Ast it was written as
  const bounds: { v: number; c: Ast }[] = [];
  for (const t of atoms) if (!bounds.some((b) => Math.abs(b.v - t.v) < 1e-12)) bounds.push({ v: t.v, c: t.c });
  bounds.sort((p, q) => p.v - q.v);
  // pieces: gap before the first bound, then bound, gap, bound, ... gap after the last
  type Piece = { gap: boolean; at: number; lo?: number; hi?: number };
  const pieces: Piece[] = [];
  for (let i = 0; i <= bounds.length; i++) {
    const lo = i === 0 ? -Infinity : bounds[i - 1]!.v;
    const hi = i === bounds.length ? Infinity : bounds[i]!.v;
    pieces.push({ gap: true, at: lo === -Infinity ? hi - 1 : hi === Infinity ? lo + 1 : (lo + hi) / 2, lo: i - 1, hi: i });
    if (i < bounds.length) pieces.push({ gap: false, at: hi });
  }
  const on = pieces.map((p) => holds(root, p.at));
  if (!on.some(Boolean)) return sym("No Solution");
  if (on.every(Boolean)) return sym("TRUE");
  const x = sym(unknown);
  const rel = (op: string, l: Ast, r: Ast): Ast => ({ k: "bin", op: op as BinOp, a: l, b: r });
  const runs: Ast[] = [];
  for (let i = 0; i < pieces.length; ) {
    if (!on[i]) { i++; continue; }
    let j = i;
    while (j + 1 < pieces.length && on[j + 1]) j++;
    const first = pieces[i]!, last = pieces[j]!;
    // lower end: the bound just left of the run (closed when the bound itself is in), or minus infinity
    const loB = first.gap ? (first.lo! >= 0 ? bounds[first.lo!]! : null) : bounds[(i - 1) / 2]!;
    const loClosed = !first.gap;
    const hiB = last.gap ? (last.hi! < bounds.length ? bounds[last.hi!]! : null) : bounds[(j - 1) / 2]!;
    const hiClosed = !last.gap;
    if (loB && hiB && loB === hiB) runs.push(rel("=", x, loB.c));
    else if (loB && hiB) runs.push(rel(hiClosed ? "≤" : "<", rel(loClosed ? "≤" : "<", loB.c, x), hiB.c));
    else if (loB) runs.push(rel(loClosed ? "≥" : ">", x, loB.c));
    else if (hiB) runs.push(rel(hiClosed ? "≤" : "<", x, hiB.c));
    i = j + 1;
  }
  return runs.reduce((p, q) => ({ k: "bin", op: "or", a: p, b: q }));
}

/**
 * toPol, toRect, toCyl, toSph on a vector. Polar and spherical answers show the
 * angles with ∠: [r ∠(θ)], [ρ ∠(θ) ∠(φ)]; cylindrical is [r ∠(θ) z]. The angle
 * of (x,y) is the argument of x+iy, in the exact form the shared engine gives it.
 * Written as a bracketed row, spaces between the parts for the ∠ forms and commas
 * for rectangular (a guess).
 */
async function coordinates(kind: "pol" | "rect" | "cyl" | "sph", a: Ast[], c: Ctx): Promise<Ast | null> {
  const m = a[0];
  // a column vector [[x],[y]] goes to a column [[r],[∠θ]] (the angle written without brackets, ∠tan⁻¹(1/7))
  if (m && m.k === "mat" && kind === "pol" && m.rows.length === 2 && m.rows.every((r) => r.length === 1)) {
    const [x, y] = [m.rows[0]![0]!, m.rows[1]![0]!];
    const flat = bin("+", x, bin("*", sym("i"), y));
    const [r, th] = [await c.run(call("abs", flat), { complex: true }), await c.run(call("arg", flat), { complex: true })];
    if (!r || !th) return null;
    const show1 = (e: Ast) => print(fromEngine(e, c.settings)).replace(/\*/g, "·");
    return sym(`[[${show1(r)}],[∠${show1(th)}]]`);
  }
  if (!m || m.k !== "mat" || m.rows.length !== 1) return null;
  const v = m.rows[0]!;
  const I = sym("i");
  const run = (e: Ast) => c.run(e, { complex: true });
  const show = (e: Ast) => print(fromEngine(e, c.settings)).replace(/\*/g, "·");
  const part = async (e: Ast) => {
    const r = await run(e);
    return r ? r : null;
  };
  if (kind === "rect") {
    // [r, ∠θ] to [x, y]
    if (v.length !== 2 || v[1]!.k !== "call" || v[1]!.f !== "angp") return null;
    const th = (v[1] as { args: Ast[] }).args[0]!;
    const [x, y] = [await part(bin("*", v[0]!, call("cos", th))), await part(bin("*", v[0]!, call("sin", th)))];
    return x && y ? sym(`[${show(x)},${show(y)}]`) : null;
  }
  if (v.length !== (kind === "pol" ? 2 : 3)) return null;
  const [x, y] = [v[0]!, v[1]!];
  const flat = bin("+", x, bin("*", I, y));
  const r = await part(call("abs", flat));
  // In the first quadrant above the diagonal the angle is written from the vertical: π/2 - tan⁻¹(x/y)
  const [xv, yv] = [approxValue(x), approxValue(y)];
  let th = await part(call("arg", flat));
  if (th && xv !== null && yv !== null && xv > 0 && yv > xv) {
    const q = await part(call("tan⁻¹", bin("/", x, y)));
    if (q) th = bin("+", { k: "neg", a: q }, bin("/", sym("π"), num(2)));
  }
  if (!r || !th) return null;
  if (kind === "pol") return sym(`[${show(r)} ∠(${show(th)})]`);
  if (kind === "cyl") return sym(`[${show(r)} ∠(${show(th)}) ${show(v[2]!)}]`);
  const z = v[2]!;
  const rho = await part(call("√", bin("+", bin("+", bin("^", x, num(2)), bin("^", y, num(2))), bin("^", z, num(2)))));
  if (!rho) return null;
  const phi = await part(call("cos⁻¹", bin("/", z, rho)));
  return phi ? sym(`[${show(rho)} ∠(${show(th)}) ∠(${show(phi)})]`) : null;
}

/** Run one Giac function on the printed arguments and read its answer back as an Ast; null when it does not read. */
async function viaGiac(fn: string, args: Ast[], c: Ctx, close = ""): Promise<Ast | null> {
  const text = args.map((x) => print(x)).join(",");
  const raw = (await c.giac(`${fn}(${text})${close}`)).trim();
  if (!raw || /error|undef/i.test(raw)) return null;
  try {
    // exp(u) is written e^(u) and 1/e^(u) is e^(-u)
    const e = mapAst(parseGiac(raw, { giac: true }), (x) => (x.k === "call" && x.f === "exp" && x.args.length === 1 ? bin("^", sym("ℯ"), x.args[0]!) : x));
    return mapAst(e, (x) => (x.k === "bin" && x.op === "/" && x.a.k === "num" && x.a.v === "1" && x.b.k === "bin" && x.b.op === "^" && x.b.a.k === "sym" && x.b.a.name === "ℯ" ? bin("^", x.b.a, { k: "neg", a: x.b.b }) : x));
  } catch {
    return null;
  }
}


/** ℯ^u written as exp(u), the way Giac reads it. */
const expToExp = (a: Ast): Ast => mapAst(a, (x) => (x.k === "bin" && x.op === "^" && x.a.k === "sym" && x.a.name === "ℯ" ? call("exp", x.b) : x));

/**
 * collect(e): like terms gathered by powers of one letter, highest power first,
 * each coefficient as one bracket: x^2+(a+b)x. The letter is x when the
 * expression holds it, otherwise the letter with the highest power.
 */
async function collectIn(a: Ast[], c: Ctx): Promise<Ast | null> {
  const e = a[0];
  if (!e) return null;
  const ex = await c.run(call("expand", e));
  if (!ex) return null;
  const power = new Map<string, number>();
  mapAst(ex, (y) => {
    if (y.k === "sym" && !["π", "ℯ", "i"].includes(y.name)) power.set(y.name, Math.max(power.get(y.name) ?? 0, 1));
    if (y.k === "bin" && y.op === "^" && y.a.k === "sym" && y.b.k === "num") power.set(y.a.name, Math.max(power.get(y.a.name) ?? 0, Number(y.b.v)));
    return y;
  });
  if (!power.size) return ex;
  const v = power.has("x") ? "x" : [...power.entries()].sort((p, q) => q[1] - p[1] || (p[0] < q[0] ? -1 : 1))[0]![0];
  const raw = (await c.giac(`coeffs(${print(expToExp(ex))},${v})`)).trim();
  const m = /\[(.*)\]$/s.exec(raw);
  if (!m) return null;
  let list: Ast;
  try {
    list = parseGiac(`[${m[1]}]`, { giac: true });
  } catch {
    return null;
  }
  const cs = list.k === "mat" ? list.rows[0]! : list.k === "list" ? list.items : null;
  if (!cs) return null;
  const x = sym(v);
  let out: Ast | null = null;
  cs.forEach((co, i) => {
    const k = cs.length - 1 - i;
    if (co.k === "num" && co.v === "0") return;
    const mono: Ast = k === 0 ? co : co.k === "num" && co.v === "1" ? (k === 1 ? x : bin("^", x, num(k))) : bin("*", co, k === 1 ? x : bin("^", x, num(k)));
    out = out ? bin("+", out, mono) : mono;
  });
  return out;
}

const isPolynomial = (a: Ast): boolean => {
  let ok = true;
  mapAst(a, (x) => {
    if (x.k === "bin" && x.op === "^" && !(x.b.k === "num" && /^\d+$/.test(x.b.v))) ok = false;
    else if (x.k === "bin" && x.op === "/" && x.b.k !== "num") ok = false;
    else if (!["num", "sym", "neg", "bin"].includes(x.k)) ok = false;
    else if (x.k === "bin" && !["+", "-", "*", "^", "/"].includes(x.op)) ok = false;
    return x;
  });
  return ok;
};

/** simplify(e): the engine's simplification, and a polynomial is left multiplied out (2y^2-16y+29, not 2(y-4)^2-3). */
async function simplifyIt(a: Ast[], c: Ctx): Promise<Ast | null> {
  const e = a[0];
  if (!e) return null;
  const one = async (x: Ast): Promise<Ast | null> => {
    const r = await c.run(x);
    if (!r) return null;
    return isPolynomial(r) && freeLetters(r) ? ((await c.run(call("expand", r))) ?? r) : r;
  };
  if (e.k === "bin" && ["=", "<", ">", "≤", "≥", "≠"].includes(e.op)) {
    const [l, r] = [await one(e.a), await one(e.b)];
    if (!l || !r) return null;
    // 2x-3y+3(x+y)=20 is 5x=20: unknowns that cancel the same way on both sides stay as the engine leaves them
    return { ...e, a: l, b: r };
  }
  return one(e);
}

const freeLetters = (a: Ast): boolean => {
  let f = false;
  mapAst(a, (x) => {
    if (x.k === "sym" && !["π", "ℯ", "i"].includes(x.name)) f = true;
    return x;
  });
  return f;
};

/**
 * replace(e): the names that hold a stored value are swapped for it and
 * nothing else is worked out (3x+2s with 2x+1 in s is 2(2x+1)+3x). The terms
 * that took a stored value come first (a guess).
 */
async function replaceStored(a: Ast[], c: Ctx): Promise<Ast | null> {
  const e = a[0];
  if (!e) return null;
  const names = new Set<string>();
  mapAst(e, (x) => {
    if (x.k === "sym" && !["π", "ℯ", "i"].includes(x.name)) names.add(x.name);
    return x;
  });
  const values = new Map<string, Ast>();
  for (const n of names) {
    const r = await c.run(sym(n));
    if (r && !(r.k === "sym" && r.name === n)) values.set(n, r);
  }
  if (!values.size) return e;
  const terms = (x: Ast): Ast[] => (x.k === "bin" && x.op === "+" ? [...terms(x.a), ...terms(x.b)] : [x]);
  const has = (x: Ast) => {
    let f = false;
    mapAst(x, (y) => {
      if (y.k === "sym" && values.has(y.name)) f = true;
      return y;
    });
    return f;
  };
  const parts = terms(e);
  const swapped = parts.map((t) => (has(t) ? mapAst(t, (y) => (y.k === "sym" && values.has(y.name) ? values.get(y.name)! : y)) : t));
  const order = [...parts.map((t, i) => ({ t: swapped[i]!, k: has(t) ? 0 : 1 }))].sort((p, q) => p.k - q.k);
  return order.map((p) => p.t).reduce((p, q) => bin("+", p, q));
}

/**
 * laplace(f,t,s): the transform of an expression. laplace(eq,t,x,s) is the
 * transform of a differential equation in x(t): x' becomes s·Lp-x(0), x'' becomes
 * s^2·Lp-s·x(0)-x'(0), x becomes Lp (Lp stands for the transform of x), other
 * terms are transformed, and the answer is the new equation.
 */
async function laplaceOf(a: Ast[], c: Ctx): Promise<Ast | null> {
  const transform = async (f: Ast, t: Ast, s: Ast): Promise<Ast | null> => viaGiac("laplace", [expToExp(f), t, s], c);
  if (a.length === 3 && a[0]!.k !== "bin") a = [(await c.run(a[0]!, { complex: true })) ?? a[0]!, a[1]!, a[2]!];
  if (a.length === 3) return transform(a[0]!, a[1]!, a[2]!);
  if (a.length !== 4) return null;
  const [eq, t, fn, s] = [a[0]!, a[1]!, a[2]!, a[3]!];
  if (eq.k !== "bin" || eq.op !== "=" || fn.k !== "sym") return null;
  // the name is stored the way the parser stores a user name with a capital, so a typed Lp meets it
  const Lp = sym(mangle("Lp"));
  rememberName("Lp");
  const f0 = (k: number): Ast => (k === 0 ? call(fn.name, num(0)) : { k: "post", op: "'".repeat(k), a: call(fn.name, num(0)) } as Ast);
  const order = (x: Ast): number => (x.k === "post" && /^'+$/.test(x.op) ? 1 + order(x.a) : x.k === "sym" && x.name === fn.name ? 0 : -1);
  const touches = (x: Ast) => {
    let f = false;
    mapAst(x, (y) => {
      if (order(y) >= 0) f = true;
      return y;
    });
    return f;
  };
  const termsOf = (x: Ast): Ast[] => (x.k === "bin" && x.op === "+" ? [...termsOf(x.a), ...termsOf(x.b)] : x.k === "bin" && x.op === "-" ? [...termsOf(x.a), { k: "neg", a: x.b } as Ast] : [x]);
  const side = async (x: Ast): Promise<Ast[] | null> => {
    const out: Ast[] = [];
    for (const term of termsOf(x)) {
      if (!touches(term)) {
        const r = await transform(term, t, s);
        if (!r) return null;
        out.push(r);
        continue;
      }
      // the term is (coefficient)·x^(k): its transform replaces x^(k) with the transform's pieces
      let k = 0;
      mapAst(term, (y) => {
        k = Math.max(k, order(y));
        return y;
      });
      const sk = k === 0 ? null : k === 1 ? s : bin("^", s, num(k));
      const swap = (piece: Ast): Ast => mapAst(term, (y) => (order(y) === k ? piece : y));
      for (let j = k; j >= 1; j--) {
        // s^(k-j) times the initial value of the (j-1)th derivative, with a minus sign
        const w = k - j;
        const init: Ast = f0(j - 1);
        out.push(swap({ k: "neg", a: w === 0 ? init : w === 1 ? bin("*", s, init) : bin("*", bin("^", s, num(w)), init) }));
      }
      out.push(swap(sk ? bin("*", Lp, sk) : Lp));
    }
    return out;
  };
  const [l, r] = [await side(eq.a), await side(eq.b)];
  if (!l || !r) return null;
  const sum = (ts: Ast[]): Ast => ts.reduce((p, q) => (q.k === "neg" ? bin("-", p, q.a) : bin("+", p, q)));
  const lead = (ts: Ast[]): Ast => (ts[0]!.k === "neg" ? ts[0]! : ts[0]!);
  void lead;
  return bin("=", sum(l), sum(r));
}
