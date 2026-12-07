// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 the Axiom contributors (https://github.com/notnooob/axiom), from which this file was taken.
// Changes Copyright (C) 2026 VCE Hub (rootPowers; a point left out that has a parameter in it). Part of the /cas calculator: https://github.com/vcehub/cas
/**
 * domain(Expr, Var) as the handheld answers it: Giac works out where the
 * expression is real and domain.ts writes that the handheld's way. A
 * periodic expression (tan(x), 1/sin(2x), √(sin(x))) is done here instead,
 * since Giac only looks at one period (domain(tan(x),x) is x≠π/2 there).
 */
import { isCommand, mapAst, parse, sym, type Ast } from "../math/ast";
import { print } from "../math/print";
import { bare, endText, familyText, frac, intoPeriod, readDomain, toParts, type Part, type PiFrac } from "./domain";
import { format } from "./format";
import { toGiac } from "./translate";
import type { EvalResult, Giac, Settings } from "./evaluate";

const TRIG = new Set(["sin", "cos", "tan", "sec", "csc", "cot"]);

const hasName = (a: Ast, name: string): boolean => {
  let found = false;
  mapAst(a, (x) => {
    if (x.k === "sym" && x.name === name) found = true;
    return x;
  });
  return found;
};

/**
 * x^(1/3) and x^(2/3) are real for every x on the handheld (odd roots of
 * negatives are real in Real mode), but Giac's domain() says x≥0: the power
 * is written without its odd root first, so only what it does to x shows
 * (x^(−1/3) still leaves out 0).
 */
function withoutOddRoots(a: Ast): Ast {
  return mapAst(a, (x) => {
    if (!(x.k === "bin" && x.op === "^")) return x;
    const e = x.b.k === "neg" ? x.b.a : x.b;
    if (!(e.k === "bin" && e.op === "/" && e.a.k === "num" && e.b.k === "num")) return x;
    const q = Number(e.b.v);
    if (!Number.isInteger(q) || q % 2 === 0) return x;
    const p: Ast = { k: "num", v: e.a.v };
    return { ...x, b: x.b.k === "neg" ? { k: "neg", a: p } : p };
  });
}

/**
 * (√(x))^2 is only real for x≥0 on the handheld (0≤x<∞), but Giac reads it
 * as x before it looks: a whole power of a root is asked about as the root
 * times itself, which has the same domain.
 */
function rootPowers(a: Ast): Ast {
  return mapAst(a, (x) => {
    if (!(x.k === "bin" && x.op === "^" && x.b.k === "num" && /^\d+$/.test(x.b.v) && Number(x.b.v) >= 2)) return x;
    if (!(x.a.k === "call" && (x.a.f === "√" || x.a.f === "sqrt") && x.a.args.length === 1)) return x;
    return { k: "bin", op: "*", a: x.a, b: x.a };
  });
}

/** A Giac rational ("3", "-1/2") as a fraction, or null. */
function rational(t: string): PiFrac | null {
  // Giac can add the decimal after an exact fraction: -1/4=-0.25.
  const m = /^\(?(-?\d+)(?:\/(\d+))?\)?$/.exec(t.replace(/\s/g, "").replace(/=.*$/, ""));
  return m ? frac(Number(m[1]), Number(m[2] ?? 1)) : null;
}

type Family = { P: PiFrac; c: PiFrac };

/**
 * A periodic domain, or null to leave it to the general path: every sin …
 * cot of the variable has a linear argument a·x+b (b a rational multiple
 * of π) with the same |a|, and the only restrictions are the poles of
 * tan, sec, csc and cot, a sin, cos or tan dividing, and a √ or ln of a sin
 * or cos.
 */
async function periodicDomain(
  expr: Ast,
  v: string,
  X: string,
  giac: Giac,
  settings: Settings,
  evaluate: (text: string) => Promise<EvalResult>,
): Promise<string | null> {
  const calls: { f: string; u: Ast }[] = [];
  mapAst(expr, (x) => {
    if (x.k === "call" && TRIG.has(x.f) && x.args.length === 1 && hasName(x.args[0]!, v)) calls.push({ f: x.f, u: x.args[0]! });
    return x;
  });
  if (!calls.length) return null;
  const lin = new Map<string, { a: PiFrac; b: PiFrac }>();
  for (const c of calls) {
    const U = toGiac(c.u, settings);
    if (lin.has(U)) continue;
    const a = rational((await giac(`normal(diff(${U},${X}))`)).trim());
    const b = rational((await giac(`normal(subst(${U},${X}=0)/pi)`)).trim());
    if (!a || a.p === 0 || !b) return null;
    lin.set(U, { a, b });
  }
  const as = [...lin.values()].map((l) => Math.abs(l.a.p / l.a.q));
  if (as.some((x) => x !== as[0])) return null;
  // The rest of the expression, the sin … cot taken out, must be real for every x.
  let k = 0;
  const rest = mapAst(expr, (x) => (x.k === "call" && TRIG.has(x.f) && x.args.length === 1 && hasName(x.args[0]!, v) ? sym(`trig${k++}_`) : x));
  if ((await giac(`domain(${toGiac(rest, settings)},${X})`)).trim() !== X) return null;

  const holes: Family[] = [];
  let interval: { P: PiFrac; lo: PiFrac; hi: PiFrac; closed: boolean } | null = null;
  // Zeros of sin(a·x+b) are x = (kπ − b)/a, of cos x = (π/2 + kπ − b)/a: period π/|a|.
  const zeros = (u: Ast, of: "sin" | "cos"): Family | null => {
    const l = lin.get(toGiac(u, settings));
    if (!l) return null;
    const P = frac(l.a.q, Math.abs(l.a.p));
    const start = of === "sin" ? frac(-l.b.p, l.b.q) : frac(l.b.q - 2 * l.b.p, 2 * l.b.q);
    const c = frac(start.p * l.a.q, start.q * l.a.p);
    return { P, c: intoPeriod(c, P) };
  };
  const addHoles = (f: Family | null): boolean => {
    if (!f) return false;
    if (!holes.some((h) => h.P.p === f.P.p && h.P.q === f.P.q && h.c.p === f.c.p && h.c.q === f.c.q)) holes.push(f);
    return true;
  };
  /** sin(u)≥0 is 2kπ ≤ u ≤ 2kπ+π, cos(u)≥0 is 2kπ−π/2 ≤ u ≤ 2kπ+π/2: in x, one interval a period. */
  const nonNegative = (w: Ast, closed: boolean): boolean => {
    if (!(w.k === "call" && (w.f === "sin" || w.f === "cos"))) return false;
    const l = lin.get(toGiac(w.args[0]!, settings));
    if (!l || interval) return false;
    const [u0, u1] = w.f === "sin" ? [frac(0, 1), frac(1, 1)] : [frac(-1, 2), frac(1, 2)];
    const at = (u: PiFrac) => frac((u.p * l.b.q - l.b.p * u.q) * l.a.q, u.q * l.b.q * l.a.p);
    let [lo, hi] = l.a.p > 0 ? [at(u0), at(u1)] : [at(u1), at(u0)];
    const P = frac(2 * l.a.q, Math.abs(l.a.p));
    const moved = intoPeriod(lo, P);
    const shift = frac(moved.p * lo.q - lo.p * moved.q, moved.q * lo.q);
    lo = moved;
    hi = frac(hi.p * shift.q + shift.p * hi.q, hi.q * shift.q);
    interval = { P, lo, hi, closed };
    return true;
  };
  const strip = (d: Ast): Ast => {
    let x = d;
    for (;;) {
      if (x.k === "bin" && x.op === "^" && x.b.k === "num") x = x.a;
      else if (x.k === "bin" && x.op === "*" && x.a.k === "num") x = x.b;
      else if (x.k === "neg") x = x.a;
      else return x;
    }
  };
  let ok = true;
  // A denominator that is another trig equation (sin(x)−1/2): its zeros, as solve writes them for every period.
  const solved: Ast[] = [];
  mapAst(expr, (x) => {
    if (!ok) return x;
    if (x.k === "call" && x.args.length === 1 && hasName(x.args[0]!, v)) {
      if (x.f === "tan" || x.f === "sec") ok = addHoles(zeros(x.args[0]!, "cos"));
      else if (x.f === "cot" || x.f === "csc") ok = addHoles(zeros(x.args[0]!, "sin"));
      else if (x.f === "√" || x.f === "sqrt") {
        const w = x.args[0]!;
        if (calls.some((c) => hasName(w, v) && print(c.u) !== print(w)) && !nonNegative(w, true)) ok = false;
      } else if (x.f === "ln" || x.f === "log") {
        const w = x.args[0]!;
        // ln(sin(x)) is 2·n·π<x<2·n·π+π and x≠n·π on the handheld: the zeros of
        // sin, the ends already left out, are listed again.
        if (!nonNegative(w, false)) ok = false;
        else if (w.k === "call") ok = addHoles(zeros(w.args[0]!, w.f as "sin" | "cos"));
      }
    }
    const den = x.k === "bin" && x.op === "/" ? x.b : x.k === "bin" && x.op === "^" && x.b.k === "neg" ? x.a : null;
    if (den && hasName(den, v)) {
      const d = strip(den);
      if (d.k === "call" && (d.f === "sin" || d.f === "tan")) ok = addHoles(zeros(d.args[0]!, "sin"));
      else if (d.k === "call" && d.f === "cos") ok = addHoles(zeros(d.args[0]!, "cos"));
      else solved.push(d);
    }
    return x;
  });
  if (!ok) return null;
  const others: string[] = [];
  for (const d of solved) {
    const r = await evaluate(`solve(${print(d)}=0,${v})`);
    if (!r.ok) return null;
    if (r.outputText === "false") continue;
    const each: Ast[] = [];
    const walk = (y: Ast): void => {
      if (y.k === "bin" && y.op === "or") {
        walk(y.a);
        walk(y.b);
      } else each.push(y);
    };
    walk(r.output);
    for (const y of each) {
      if (!(y.k === "bin" && y.op === "=")) return null;
      others.push(`${v}≠${print(y.b)}`);
    }
  }

  // Each family takes the problem's next n, as solve's general answers do.
  const counted = /^\[(\d+),(\d+)\]$/.exec((await giac("cas_cnt_")).replace(/\s/g, ""));
  const counts = counted ? { c: Number(counted[1]), n: Number(counted[2]) } : { c: 0, n: 0 };
  const next = () => `n${++counts.n}`;
  const parts: string[] = [];
  const iv = interval as { P: PiFrac; lo: PiFrac; hi: PiFrac; closed: boolean } | null;
  if (iv) {
    const n = next();
    const op = iv.closed ? "≤" : "<";
    parts.push(`${endText(n, iv.P, iv.lo)}${op}${v}${op}${endText(n, iv.P, iv.hi)}`);
  }
  for (const h of holes) parts.push(`${v}≠${familyText(next(), h.P, h.c)}`);
  await giac(`cas_cnt_:=[${counts.c},${counts.n}]`);
  parts.push(...others);
  return parts.length ? parts.join(" and ") : `-∞<${v}<∞`;
}

/** The interval and points left out of one piece, as the handheld writes them. */
function partText(p: Part, v: string, show: (t: string) => string): string {
  // One point left out whose place depends on a parameter is written as the
  // interval either side of it: domain(1/(x+y),y) is −∞<y<−x or −x<y<∞.
  if (!p.lo && !p.hi && p.holes.length === 1 && Number.isNaN(p.holes[0]!.n)) {
    const h = show(p.holes[0]!.v);
    return `-∞<${v}<${h} or ${h}<${v}<∞`;
  }
  const out = p.holes.map((h) => `${v}≠${show(h.v)}`);
  if (p.lo || p.hi || !p.holes.length) {
    const lo = p.lo ? `${show(p.lo.v)}${p.lo.closed ? "≤" : "<"}` : "-∞<";
    const hi = p.hi ? `${p.hi.closed ? "≤" : "<"}${show(p.hi.v)}` : "<∞";
    out.push(`${lo}${v}${hi}`);
  }
  return out.join(" and ");
}

export async function domainCommand(input: Ast, call: Ast, giac: Giac, settings: Settings, evaluate: (text: string) => Promise<EvalResult>): Promise<EvalResult | null> {
  if (!(call.k === "call" && call.f === "domain" && call.args.length === 2)) return null;
  const [e, v] = call.args as [Ast, Ast];
  if (v.k !== "sym") return null;
  // A user's function is worked out first, so it's its rule that's looked at.
  let expr = e;
  let userCall = false;
  mapAst(e, (y) => {
    if (y.k === "call" && !isCommand(y.f)) userCall = true;
    return y;
  });
  if (userCall) {
    const ex = await evaluate(print(e));
    if (!ex.ok) return ex;
    if (ex.output.k !== "call" || ex.output.f !== "domain") expr = ex.output;
  }
  expr = rootPowers(withoutOddRoots(expr));
  const X = toGiac(v, settings);
  let text = await periodicDomain(expr, v.name, X, giac, settings, evaluate);
  if (text === null) {
    const raw = (await giac(`domain(${toGiac(expr, settings)},${X})`)).trim();
    const read = readDomain(raw, X);
    if (read === null) return null;
    if (read === "all") text = `-∞<${v.name}<∞`;
    else if (!read.length) text = "false";
    else {
      const values = await Promise.all(
        read.map((p) =>
          Promise.all(
            p.atoms.map(async (a) => {
              const n = Number((await giac(`evalf(${a.v})`)).trim());
              return { ...a, n: Number.isFinite(n) ? n : NaN };
            }),
          ),
        ),
      );
      const show = (t: string): string => print(format(bare(t), { hint: "plain", digits: settings.digits }));
      text = toParts(values).map((p) => partText(p, v.name, show)).join(" or ");
    }
  }
  const output = parse(text);
  return { ok: true, input, output, outputText: print(output) };
}
