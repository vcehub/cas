// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
import { mapAst, type Ast, type BinOp } from "../../math/ast";
import { print } from "../../math/print";
import { unmangle } from "./parse";
import type { ClassPadSettings } from "./settings";

/** What the entry was, so the answer takes the form that command gives. */
export type Context = { command: string | null; args?: Ast[] };

const sym = (name: string): Ast => ({ k: "sym", name });
const REL = new Set<string>(["=", "≠", "<", ">", "≤", "≥"]);
const isRel = (a: Ast): a is Extract<Ast, { k: "bin" }> => a.k === "bin" && REL.has(a.op);

/** Re-dress the shared engine's result into the form the ClassPad shows. */
export function fromEngine(a: Ast, s: ClassPadSettings, ctx: Context = { command: null }): Ast {
  let out = sortSums(tidy(a, s), s.descending === false);
  if (ctx.command === "solve" || ctx.command === "dsolve") out = solutionSet(out, ctx.command);
  else out = tidyRelations(out);
  if (ctx.command === "impdiff" && ctx.args?.[2]?.k === "sym") return { k: "bin", op: "=", a: sym(`${ctx.args[2].name}'`), b: out };
  // eigenvalues are listed largest first, matching the order of the unit eigenvectors (eigVc)
  if (ctx.command === "eigvl" && out.k === "list") {
    const keyed = out.items.map((x) => ({ x, v: approxValue(x) }));
    if (keyed.every((e) => e.v !== null)) out = { ...out, items: keyed.sort((p, q) => q.v! - p.v!).map((e) => e.x) };
  }
  if (ctx.command === "factor" || ctx.command === "rfactor") out = sortFactors(out);
  if (ctx.command && SPLITS.has(ctx.command)) out = splitFractions(out);
  // dSolve without starting values writes a fractional coefficient as a decimal: 0.5·x^2+const(1)
  if (ctx.command === "dsolve" && (ctx.args?.length ?? 0) <= 3) out = decimalCoefficients(out);
  // tCollect writes the sum of angles before the difference: cos(a+b)+cos(a-b)
  if (ctx.command === "tcollect") out = mapAst(out, (x) => {
    if (!(x.k === "bin" && x.op === "+")) return x;
    const ts = chain(x, "+" as never);
    return ts.length < 2 ? x : ts.sort((p, q) => (print(p) < print(q) ? -1 : 1)).reduce((acc, t): Ast => ({ k: "bin", op: "+", a: acc, b: t }));
  });
  out = sortProducts(sortSums(out, s.descending === false));
  // A whole number added to a plain square root, as the whole answer, is written first: 2+√2, not √2+2.
  // (Inside a function, over a denominator or with other terms the engine order stays: ln(√3+2), √3/2+1.)
  if (out.k === "bin" && out.op === "+" && out.a.k === "call" && out.a.f === "√" && out.a.args[0]?.k === "num" && out.b.k === "num" && /^\d+$/.test(out.b.v)) out = { ...out, a: out.b, b: out.a };
  return out;
}

/** Number and name differences that hold for every answer. */
function tidy(a: Ast, s: ClassPadSettings): Ast {
  return mapAst(a, (x) => {
    if (x.k === "num") return { ...x, v: formatNumber(x.v, s) };
    if (x.k === "bin" && x.op === "^" && x.b.k === "bin" && x.b.op === "/" && x.b.a.k === "num" && x.b.a.v === "1" && x.b.b.k === "num" && x.b.b.v === "2") return { k: "call", f: "√", args: [x.a] };
    if (x.k === "call" && x.f === "heavisidesym") return { ...x, f: "H" };
    if (x.k === "call" && x.f.startsWith("zq")) return { ...x, f: unmangle(x.f) };
    if (x.k === "sym") {
      if (x.name.startsWith("zq")) return sym(unmangle(x.name));
      if (x.name === "Done") return sym("done");
      if (x.name === "undef") return sym("Undefined");
      if (x.name === "true") return sym("TRUE");
      if (x.name === "false") return sym("FALSE");
    }
    return x;
  });
}

/** The ClassPad writes every inequality with the smaller side on the left: a>b is b<a. */
function tidyRelations(a: Ast): Ast {
  return mapAst(a, (x) => {
    if (x.k === "bin" && x.op === "and") {
      const p = x.a;
      const q = x.b;
      if (isRel(p) && isRel(q) && p.op !== "=" && q.op !== "=" && p.op !== "≠" && q.op !== "≠" && JSON.stringify(p.b) === JSON.stringify(q.a)) return { k: "bin", op: q.op as BinOp, a: p, b: q.b };
      return x;
    }
    if (x.k === "bin" && (x.op === ">" || x.op === "≥")) return { ...x, op: (x.op === ">" ? "<" : "≤") as BinOp, a: x.b, b: x.a };
    return x;
  });
}

function chain(a: Ast, op: "or" | "and"): Ast[] {
  return a.k === "bin" && a.op === op ? [...chain(a.a, op), ...chain(a.b, op)] : [a];
}

/** A solution set in braces: {x=1,x=2}, {x=1,y=2}, {{x=1,y=2},{x=3,y=4}}. */
function solutionSet(a: Ast, command: string): Ast {
  if (a.k === "sym" && a.name === "FALSE") return sym("No Solution");
  if (a.k === "sym" && a.name === "false") return sym("No Solution");
  if (a.k === "list" && a.items.length === 0) return sym("No Solution");
  // x={}: the unknown has no value that fits
  if (/^\{?[^={}]+=\{\}\}?$/.test(print(a).replace(/\s/g, ""))) return sym("No Solution");
  const alts = sortByValue(chain(a, "or"));
  const groups = alts.map((alt) => chain(alt, "and"));
  const isSystem = (g: Ast[]) => g.length > 1 && g.every((r) => isRel(r) && r.op === "=" && r.a.k === "sym");
  if (!groups.flat().every((r) => isRel(r))) return tidyRelations(a);
  const constants = (x: Ast, i: number) =>
    mapAst(x, (y) => {
      if (y.k === "sym" && /^n\d+$/.test(y.name)) return { k: "call", f: "constn", args: [{ k: "num", v: String(i + 1) }] } as Ast;
      if (y.k === "sym" && /^c\d+$/.test(y.name) && command === "dsolve") return { k: "call", f: "const", args: [{ k: "num", v: y.name.slice(1) }] } as Ast;
      return y;
    });
  const rel = (r: Ast) => (tidyRelations(r) as Ast);
  const elems: Ast[] = groups.map((g, i) => {
    const items = g.map((r) => constants(rel(r), i));
    if (isSystem(g)) return { k: "list", items } as Ast;
    // an interval typed as one inequality chain stays together
    if (items.length > 1) return joinInterval(items);
    return items[0]!;
  });
  if (elems.length === 1 && elems[0]!.k === "list") return elems[0]!;
  return { k: "list", items: elems };
}

/**
 * A number for an expression of numbers, π, e and the common functions, with
 * the arbitrary integer of a general solution taken as 0; null when it has
 * anything else in it. Used to put solutions in ascending order.
 */
export function approxValue(a: Ast): number | null {
  const f = (x: Ast): number => {
    if (x.k === "num") return Number(x.v);
    if (x.k === "sym" && /^n\d+$/.test(x.name)) return 0;
    if (x.k === "sym" && x.name === "π") return Math.PI;
    if (x.k === "sym" && (x.name === "ℯ" || x.name === "e")) return Math.E;
    if (x.k === "neg") return -f(x.a);
    if (x.k === "call" && x.f === "√" && x.args.length === 1) return Math.sqrt(f(x.args[0]!));
    if (x.k === "call" && (x.f === "ln" || x.f === "sin" || x.f === "cos" || x.f === "tan" || x.f === "abs") && x.args.length === 1) return Math[x.f === "ln" ? "log" : x.f](f(x.args[0]!));
    if (x.k === "bin") {
      const [p, q] = [f(x.a), f(x.b)];
      if (x.op === "+") return p + q;
      if (x.op === "-") return p - q;
      if (x.op === "*") return p * q;
      if (x.op === "/") return p / q;
      if (x.op === "^") return p ** q;
    }
    throw new Error("not numeric");
  };
  try {
    const v = f(a);
    return Number.isFinite(v) ? v : null;
  } catch {
    return null;
  }
}

/** Solutions x=a, x=b of one unknown come in ascending order of value. */
/** Real and imaginary parts of a closed expression with i in it, or null. */
function approxComplex(a: Ast): [number, number] | null {
  const f = (x: Ast): [number, number] => {
    if (x.k === "num") return [Number(x.v), 0];
    if (x.k === "sym" && x.name === "i") return [0, 1];
    if (x.k === "sym" && x.name === "π") return [Math.PI, 0];
    if (x.k === "neg") {
      const [p, q] = f(x.a);
      return [-p, -q];
    }
    if (x.k === "call" && x.f === "√" && x.args.length === 1) {
      const [p, q] = f(x.args[0]!);
      if (q !== 0 || p < 0) throw new Error("no");
      return [Math.sqrt(p), 0];
    }
    if (x.k === "bin") {
      const [[p, q], [r, t]] = [f(x.a), f(x.b)];
      if (x.op === "+") return [p + r, q + t];
      if (x.op === "-") return [p - r, q - t];
      if (x.op === "*") return [p * r - q * t, p * t + q * r];
      if (x.op === "/") return [(p * r + q * t) / (r * r + t * t), (q * r - p * t) / (r * r + t * t)];
    }
    throw new Error("no");
  };
  try {
    return f(a);
  } catch {
    return null;
  }
}

function sortByValue(alts: Ast[]): Ast[] {
  if (alts.length < 2) return alts;
  // complex roots: by real part, then imaginary part (-i, i, 1)
  const cx = alts.map((alt) => (isRel(alt) && alt.op === "=" && alt.a.k === "sym" ? { alt, z: approxComplex(alt.b), v0: alt.a.name } : null));
  if (cx.every((k) => k && k.z) && new Set(cx.map((k) => k!.v0)).size === 1 && cx.some((k) => k!.z![1] !== 0)) {
    return cx.map((k, i) => ({ k: k!, i })).sort((p, q) => p.k.z![0] - q.k.z![0] || p.k.z![1] - q.k.z![1] || p.i - q.i).map((p) => p.k.alt);
  }
  const keyed = alts.map((alt) => (isRel(alt) && alt.op === "=" && alt.a.k === "sym" ? { alt, v: approxValue(alt.b), v0: alt.a.name } : null));
  if (keyed.some((k) => !k || k.v === null) || new Set(keyed.map((k) => k!.v0)).size !== 1) return alts;
  return keyed.map((k, i) => ({ k: k!, i })).sort((p, q) => p.k.v! - q.k.v! || p.i - q.i).map((p) => p.k.alt);
}

/** x>-1 and x<3 as -1<x<3. */
function joinInterval(items: Ast[]): Ast {
  const [p, q] = items;
  if (items.length === 2 && p && q && isRel(p) && isRel(q) && p.op !== "=" && q.op !== "=" && JSON.stringify(p.b) === JSON.stringify(q.a))
    return { k: "bin", op: q.op as BinOp, a: p, b: q.b };
  return items.reduce((x, y) => ({ k: "bin", op: "and", a: x, b: y }));
}

/**
 * A decimal as the screen writes it for the Basic Format number format:
 * Normal 1 (ten digits, exponent form below 0.01 and from 1E10), Normal 2
 * (exponent form below 1E-9), Fix n and Sci n. Exact integers and fractions
 * are left alone.
 */
export function formatNumber(v: string, s: ClassPadSettings): string {
  const decimal = /[.E]/.test(v);
  const x = Number(v);
  if (!Number.isFinite(x)) return v;
  const big = Math.abs(x) >= 1e10;
  if (!decimal && !(s.number === "Decimal" && big)) return v;
  const fmt = s.numberFormat ?? { kind: "normal1" as const };
  const expo = (m: string, e: number) => `${m}E${e < 0 ? "-" : "+"}${Math.abs(e)}`;
  const sci = (digits: number) => {
    const [m, e] = x.toExponential(digits).split("e");
    return expo(m!, Number(e));
  };
  const trim = (t: string) => (t.includes(".") ? t.replace(/0+$/, "").replace(/\.$/, "") : t);
  if (fmt.kind === "fix" && !big) return x.toFixed(fmt.digits ?? 2);
  if (fmt.kind === "sci") return sci((fmt.digits ?? 2) - 1 < 0 ? 0 : (fmt.digits ?? 2) - 1);
  // Normal 2 writes numbers between 1E-9 and 0.01 in plain decimals, cut (not rounded) after 11 places
  if (fmt.kind === "normal2" && x !== 0 && Math.abs(x) < 1e-2 && Math.abs(x) >= 1e-9) {
    const t = x.toFixed(14);
    const cut = t.slice(0, t.indexOf(".") + 12);
    return trim(cut);
  }
  const lowLimit = fmt.kind === "normal2" ? 1e-9 : 1e-2;
  if (x !== 0 && (Math.abs(x) < lowLimit || big)) {
    const [m, e] = x.toExponential(9).split("e");
    return expo(trim(m!), Number(e));
  }
  if (!decimal) return v;
  return v.includes("E") ? trim(x.toPrecision(10)) : v.replace(/^(-?\d+)\.$/, "$1").replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, "");
}

type Mono = { sign: 1 | -1; term: Ast; powers: Map<string, number>; constant: boolean };

/** One term of a sum as a monomial in plain symbols, or null when it has anything else in it. */
function mono(t: Ast): Mono | null {
  let sign: 1 | -1 = 1;
  let a = t;
  if (a.k === "neg") {
    sign = -1;
    a = a.a;
  }
  const powers = new Map<string, number>();
  let ok = true;
  const walk = (x: Ast) => {
    if (x.k === "num") return;
    // the arbitrary integer of a general solution counts as a variable, π as a constant
    if (x.k === "call" && (x.f === "constn" || x.f === "const")) powers.set("~" + x.f, (powers.get("~" + x.f) ?? 0) + 1);
    else if (x.k === "sym" && ["π", "ℯ", "∞", "i", "e"].includes(x.name)) return;
    else if (x.k === "sym" && !["π", "ℯ", "∞", "i", "e"].includes(x.name)) powers.set(x.name, (powers.get(x.name) ?? 0) + 1);
    else if (x.k === "bin" && x.op === "*") {
      walk(x.a);
      walk(x.b);
    } else if (x.k === "bin" && x.op === "/" && x.b.k === "num") walk(x.a);
    else if (x.k === "neg") {
      walk(x.a);
    } else if (x.k === "bin" && x.op === "^" && x.a.k === "sym" && x.b.k === "num" && /^\d+$/.test(x.b.v) && !["π", "ℯ", "i", "e"].includes(x.a.name))
      powers.set(x.a.name, (powers.get(x.a.name) ?? 0) + Number(x.b.v));
    else ok = false;
  };
  walk(a);
  return ok ? { sign, term: a, powers, constant: powers.size === 0 } : null;
}

function terms(a: Ast, sign: 1 | -1 = 1): { sign: 1 | -1; t: Ast }[] {
  if (a.k === "bin" && a.op === "+") return [...terms(a.a, sign), ...terms(a.b, sign)];
  if (a.k === "bin" && a.op === "-") return [...terms(a.a, sign), ...terms(a.b, (-sign) as 1 | -1)];
  if (a.k === "neg" && a.a.k === "bin" && (a.a.op === "+" || a.a.op === "-")) return terms(a.a, (-sign) as 1 | -1);
  if (a.k === "neg") return [{ sign: (-sign) as 1 | -1, t: a.a }];
  if (a.k === "num" && a.v.startsWith("-")) return [{ sign: (-sign) as 1 | -1, t: { ...a, v: a.v.slice(1) } }];
  return [{ sign, t: a }];
}

/**
 * Sums of plain monomials come out highest power first, constants last, and
 * for equal powers in alphabetical order of variable: -2a+10b, x^2+5x+6.
 */
function sortSums(a: Ast, ascending = false): Ast {
  return mapAst(a, (x) => {
    const negSum = x.k === "neg" && x.a.k === "bin" && (x.a.op === "+" || x.a.op === "-");
    if (!(x.k === "bin" && (x.op === "+" || x.op === "-")) && !negSum) return x;
    const ts = terms(x).map((t) => ({ ...t, m: mono(t.t) }));
    if (ts.length < 2 || ts.some((t) => !t.m)) {
      // A sum made only of fractions lists them by denominator, 2/(x+3)+5/(x-6) and (x+2)/3+(x+1)/4
      // (compared as written, so x+3 comes before x-6).
      if (!negSum && ts.length >= 2 && ts.every((t) => t.t.k === "bin" && t.t.op === "/" && t.sign === 1)) {
        const den = (t: (typeof ts)[number]) => print((t.t as { b: Ast }).b);
        const ordered = [...ts].sort((p, q) => (den(p) < den(q) ? -1 : den(p) > den(q) ? 1 : 0));
        if (ordered.some((t, i) => t !== ts[i])) return ordered.slice(1).reduce<Ast>((acc, t) => ({ k: "bin", op: "+", a: acc, b: t.t }), ordered[0]!.t);
        return x;
      }
      // -(√2-2) is written -√2+2 whatever the terms are
      if (!negSum) return x;
      let out: Ast = ts[0]!.sign === -1 ? { k: "neg", a: ts[0]!.t } : ts[0]!.t;
      for (const t of ts.slice(1)) out = { k: "bin", op: t.sign === -1 ? "-" : "+", a: out, b: t.t };
      return out;
    }
    const vars = [...new Set(ts.flatMap((t) => [...t.m!.powers.keys()]))].sort();
    const key = (t: (typeof ts)[number]) => {
      const p = t.m!.powers;
      return { max: Math.max(0, ...p.values()), vec: vars.map((v) => p.get(v) ?? 0), c: t.m!.constant };
    };
    const sorted = ts
      .map((t, i) => ({ t, i, k: key(t) }))
      .sort((p, q) => {
        // Basic Format "Descending Order" off: constants first, lowest powers first (1+x+x^2)
        const dir = ascending ? -1 : 1;
        if (p.k.c !== q.k.c) return (p.k.c ? 1 : -1) * dir;
        if (p.k.max !== q.k.max) return (q.k.max - p.k.max) * dir;
        for (let j = 0; j < vars.length; j++) if (p.k.vec[j] !== q.k.vec[j]) return (q.k.vec[j]! - p.k.vec[j]!) * dir;
        return p.i - q.i;
      })
      .map((p) => p.t);
    // A general-solution family whose period term is a bare π·n (x=π/12+π·n) is written with the starting
    // value first; with a numeric multiple of the period (2π·n+π/6, 360·n-60) the starting value comes last.
    if (sorted.length === 2 && sorted[0]!.sign === 1) {
      const bare = (t: (typeof sorted)[number]) => {
        if (!t.m!.powers.has("~constn") && !t.m!.powers.has("~const")) return false;
        const fs: Ast[] = [];
        const flat = (y: Ast): void => (y.k === "bin" && y.op === "*" ? (flat(y.a), flat(y.b)) : void fs.push(y));
        flat(t.t);
        return fs.length === 2 && fs.some((y) => y.k === "sym" && y.name === "π");
      };
      if (bare(sorted[0]!) && sorted[1]!.m!.constant) sorted.reverse();
    }
    let out: Ast = sorted[0]!.sign === -1 ? { k: "neg", a: sorted[0]!.t } : sorted[0]!.t;
    for (const t of sorted.slice(1)) out = { k: "bin", op: t.sign === -1 ? "-" : "+", a: out, b: t.t };
    return out;
  });
}

/** Factors of a product: numbers, then lone variables, then brackets by degree, larger constant first: x·(x²+1)·(x+1)·(x-1). */
function sortFactors(a: Ast): Ast {
  const fs: Ast[] = [];
  const flat = (x: Ast): void => {
    if (x.k === "bin" && x.op === "*") {
      flat(x.a);
      flat(x.b);
    } else fs.push(x);
  };
  flat(a);
  if (fs.length < 2) return a;
  const degree = (x: Ast): number => {
    if (x.k === "num" || (x.k === "bin" && x.op === "^" && x.a.k === "num")) return -2;
    if (x.k === "sym") return -1;
    if (x.k === "bin" && x.op === "^") return degree(x.a) * (x.b.k === "num" ? Number(x.b.v) : 1);
    let d = 0;
    mapAst(x, (y) => {
      if (y.k === "bin" && y.op === "^" && y.a.k === "sym" && y.b.k === "num") d = Math.max(d, Number(y.b.v));
      else if (y.k === "sym" && d < 1) d = 1;
      return y;
    });
    return d;
  };
  const lastConst = (x: Ast): number => {
    const t = terms(x.k === "bin" && x.op === "^" ? x.a : x);
    const c = t.find((y) => y.t.k === "num");
    return c ? Number(c.t.k === "num" ? c.t.v : 0) * c.sign : 0;
  };
  const sorted = fs.map((f, i) => ({ f, i })).sort((p, q) => {
    const dp = degree(p.f), dq = degree(q.f);
    const base = (x: Ast) => Number(x.k === "num" ? x.v : x.k === "bin" && x.a.k === "num" ? x.a.v : 0);
    if (dp === -2 && dq === -2) return base(p.f) - base(q.f);
    const rank = (d: number) => (d === -2 ? 0 : d === -1 ? 1 : 2);
    if (rank(dp) !== rank(dq)) return rank(dp) - rank(dq);
    if (dp !== dq) return dq - dp;
    return lastConst(q.f) - lastConst(p.f) || p.i - q.i;
  });
  return sorted.map((p) => p.f).reduce((x, y) => ({ k: "bin", op: "*", a: x, b: y }));
}

const SPLITS = new Set(["solve", "dsolve", "int", "normal", "tanline", "taylor", "diff", "diffn"]);

const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));

/** (x^2+2)/2 as x^2/2+1: a sum over a plain number is written term by term. */
function splitFractions(a: Ast): Ast {
  return mapAst(a, (x) => {
    if (!(x.k === "bin" && x.op === "/" && x.b.k === "num" && /^\d+$/.test(x.b.v))) return x;
    const den = Number(x.b.v);
    const ts = terms(x.a);
    if (ts.length < 2) return x;
    const parts = ts.map(({ sign, t }) => {
      let coef = 1;
      let rest: Ast | null = t;
      if (t.k === "num" && /^\d+$/.test(t.v)) {
        coef = Number(t.v);
        rest = null;
      } else if (t.k === "bin" && t.op === "*" && t.a.k === "num" && /^\d+$/.test(t.a.v)) {
        coef = Number(t.a.v);
        rest = t.b;
      }
      const g = gcd(coef, den);
      const [c, d] = [coef / g, den / g];
      const top: Ast = rest ? (c === 1 ? rest : { k: "bin", op: "*", a: { k: "num", v: String(c) }, b: rest }) : { k: "num", v: String(c) };
      const term: Ast = d === 1 ? top : { k: "bin", op: "/", a: top, b: { k: "num", v: String(d) } };
      return { sign, t: term };
    });
    let out: Ast = parts[0]!.sign === -1 ? { k: "neg", a: parts[0]!.t } : parts[0]!.t;
    for (const p of parts.slice(1)) out = { k: "bin", op: p.sign === -1 ? "-" : "+", a: out, b: p.t };
    return out;
  });
}

/** A product of numbers and plain variables: the number first, then the variables in alphabetical order. */
function sortProducts(a: Ast): Ast {
  return mapAst(a, (x) => {
    if (!(x.k === "bin" && x.op === "*")) return x;
    const fs: Ast[] = [];
    const flat = (y: Ast): void => {
      if (y.k === "bin" && y.op === "*") {
        flat(y.a);
        flat(y.b);
      } else fs.push(y);
    };
    flat(x);
    const name = (y: Ast): string | null => (y.k === "sym" ? y.name : y.k === "bin" && y.op === "^" && y.a.k === "sym" ? y.a.name : null);
    const constant = (y: Ast) => y.k === "call" && (y.f === "constn" || y.f === "const");
    const pi = (y: Ast) => y.k === "sym" && y.name === "π";
    if (!fs.every((y) => y.k === "num" || pi(y) || name(y) !== null || constant(y)) || fs.some((y) => y.k === "sym" && ["ℯ", "i"].includes(y.name))) return x;
    const nums = fs.filter((y) => y.k === "num");
    const pis = fs.filter(pi);
    const vars = fs.filter((y) => y.k !== "num" && !pi(y) && !constant(y)).sort((p, q) => (name(p)! < name(q)! ? -1 : name(p)! > name(q)! ? 1 : 0));
    // number, π, letters in alphabetical order, the general-solution constant last
    return [...nums, ...pis, ...vars, ...fs.filter(constant)].reduce((p, q) => ({ k: "bin", op: "*", a: p, b: q }));
  });
}

/** x^2/2 as 0.5·x^2: a term divided by a whole number whose reciprocal is a short decimal. */
function decimalCoefficients(a: Ast): Ast {
  return mapAst(a, (x) => {
    if (!(x.k === "bin" && x.op === "/" && x.b.k === "num" && /^\d+$/.test(x.b.v) && x.a.k !== "num")) return x;
    const d = Number(x.b.v);
    const r = 1 / d;
    const t = Number(r.toPrecision(10));
    if (d < 2 || Math.abs(t * d - 1) > 1e-12 || String(t).length > 12) return x;
    return { k: "bin", op: "*", a: { k: "num", v: String(t) }, b: x.a };
  });
}
