// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
import { isCommand, mapAst, type Ast } from "../../math/ast";
import { print } from "../../math/print";
import { evaluate, setupCommands, type Giac, type Settings } from "../../engine/evaluate";
import { fromEngine } from "./from-engine";
import { exactDecimals, NotAvailable, toEngine } from "./to-engine";
import { encodeUserNames, parseClassPad } from "./parse";
import { evalBase, showBase } from "./base";
import { deltaForms, logicIntervals, special, SPECIAL_NAMES, type Ctx } from "./special";
import { toEngineSettings, type ClassPadSettings } from "./settings";
export { resetNames } from "./parse";

export type { ClassPadSettings } from "./settings";
export { DEFAULT_CLASSPAD_SETTINGS } from "./settings";

export type ClassPadResult =
  | { ok: true; input: Ast; output: Ast; outputText: string; message?: string }
  | { ok: false; input?: Ast; error: { title: string; text: string } };

const fail = (title: string, text: string, input?: Ast): ClassPadResult => ({ ok: false, input, error: { title, text } });

export async function evaluateClassPad(
  text: string,
  giac: Giac,
  opts: { settings: ClassPadSettings; ans?: Ast; skipElement?: boolean },
): Promise<ClassPadResult> {
  if (/^\s*Clear_a_z\s*$/.test(text)) return done(text);
  // Define f(x)=…:f(3): the statements run one after the other and the last answer is shown
  if (/^\s*Define\b/.test(text)) {
    const parts = splitStatements(text);
    if (parts.length > 1) {
      let last: ClassPadResult | null = null;
      for (const part of parts) {
        last = await evaluateClassPad(part, giac, opts);
        if (!last.ok) return last;
        if (!/^\s*Define\b/.test(part)) opts = { ...opts, ans: last.output };
      }
      return last!;
    }
  }
  if (opts.ans && !opts.skipElement) opts = { ...opts, ans: encodeUserNames(opts.ans) };
  const base = opts.settings.base;
  if (base && base !== "Dec") {
    // base-N mode: whole numbers in that base, answered in it
    const n = evalBase(text, base);
    if (n !== null) {
      const output: Ast = { k: "sym", name: showBase(n, base) };
      return { ok: true, input: { k: "sym", name: text.trim() }, output, outputText: showBase(n, base) };
    }
  }
  let input: Ast;
  try {
    input = parseClassPad(text);
  } catch {
    return fail("Syntax ERROR", "The entry could not be read.");
  }
  // Define f(x)=piecewise([[v1,c1],[v2,c2],[other,]]): the engine's piecewise takes v1,c1,v2,c2,other side by side
  if (input.k === "define") input = { ...input, rhs: flatPiecewise(input.rhs) };
  // 5⇒lista[2]: the value goes into the one place and the answer is the whole list (or matrix) as it now stands.
  if (!opts.skipElement && input.k === "bin" && input.op === "→" && input.b.k === "call" && input.b.f === "index" && input.b.args[0]?.k === "sym") {
    const stored = await evaluateClassPad(text, giac, { ...opts, skipElement: true });
    if (!stored.ok) return stored;
    const whole = await evaluateClassPad(print(input.b.args[0]), giac, { ...opts, skipElement: true });
    return whole.ok ? { ...whole, input } : stored;
  }
  // apply(part)×rest: only the marked part is worked out, the rest stays as typed.
  const marked = await applyPart(input, text, giac, opts);
  if (marked) return marked;
  // expr|x(0)=3: a value given for a function at a point is put in place of that call
  const pointed = await withPointValues(input, opts, giac);
  if (pointed) return pointed;
  // ans|0≤x≤5π: a general solution (with its arbitrary integers) cut to the stated range.
  const family = await restrictFamily(input, opts.ans, opts.settings, giac);
  if (family) return family;
  if (opts.settings.algebra === "Assist") {
    const kept = assistant(input);
    if (kept) return { ok: true, input, output: kept, outputText: print(kept).replace(/\*/g, "·") };
  }
  // (1+√3·i)^4 in Cplx mode is left as typed; cExpand is what multiplies it out
  if (opts.settings.complex === "Cplx" && input.k === "bin" && input.op === "^" && input.b.k === "num" && /^[2-9]$|^\d{2,}$/.test(input.b.v) && freeSymbols(input.a).includes("i"))
    return { ok: true, input, output: input, outputText: print(input).replace(/\*/g, "·") };
  // y'=ky: a prime on a letter in a plain entry is the letter's derivative written out, not worked out
  const primed = await withPrimes(input, giac, opts);
  if (primed) return primed;
  // A polar operand (∠) in Cplx mode: the answer is given in polar form too (4∠105 from rect × polar).
  if (opts.settings.complex === "Cplx" && hasCall(input, "angp") && (input.k === "bin" || input.k === "neg")) {
    input = { k: "call", f: "compToPol", args: [input] };
  }
  const multi = multiStore(input);
  if (multi) {
    // {10,20,30}⇒{x,y,z}: each value goes to its own name; the answer is the list of values
    const values: Ast[] = [];
    for (const one of multi.stores) {
      const r = await evaluateClassPad(print(one), giac, opts);
      if (!r.ok) return r;
      values.push(r.output);
    }
    const output: Ast = multi.matrix ? { k: "mat", rows: values.map((v) => [v]) } : { k: "list", items: values };
    return { ok: true, input, output, outputText: print(output).replace(/\*/g, "·") };
  }
  const iv = logicIntervals(input);
  if (iv) return { ok: true, input, output: iv, outputText: print(iv).replace(/\*/g, "·") };
  const sp = headCall(input);
  const settings0 = toEngineSettings(opts.settings);
  if (sp && /^(δ|delta|diff|diffn|int)$/i.test(sp.f)) {
    const ctx0: Ctx = { settings: opts.settings, giac, run: async (a, o) => { const r = await evaluate(print(toEngine(a)), giac, { settings: { ...toEngineSettings(opts.settings), mode: o?.approx ? "approx" : "auto" }, ans: opts.ans }); return r.ok ? r.output : null; } };
    const dl = await deltaForms(input, ctx0);
    if (dl) return { ok: true, input, output: dl, outputText: print(dl).replace(/\*/g, "·") };
  }
  if (sp && SPECIAL_NAMES.has(sp.f.toLowerCase())) {
    for (const c of setupCommands(settings0)) await giac(c);
    const ctx: Ctx = {
      settings: opts.settings,
      giac,
      run: async (a, o) => {
        let e: Ast;
        try {
          e = toEngine(a, opts.settings.complex === "Cplx", opts.settings.angle);
        } catch {
          return null;
        }
        if ((opts.settings.number === "Standard" || o?.exact) && !o?.approx) e = exactDecimals(e);
        const st = { ...toEngineSettings({ ...opts.settings, ...(o?.exact ? { number: "Standard" as const } : {}), ...(o?.approx ? { number: "Decimal" as const } : {}), ...(o?.complex ? { complex: "Cplx" as const } : {}) }), ...(o?.digits ? { digits: o.digits } : {}) };
        for (const c of setupCommands(st)) await giac(c);
        const r = await evaluate(print(e), giac, { settings: st, ans: opts.ans });
        return r.ok ? r.output : null;
      },
    };
    const out = await special(sp.f, sp.args, ctx);
    if (out) {
      const output = fromEngine(out, opts.settings, { command: sp.f.toLowerCase(), args: sp.args });
      return { ok: true, input, output, outputText: print(output).replace(/\*/g, "·") };
    }
    if (out === null) return fail("ERROR", "The arguments do not fit this command.", input);
  }
  let engineAst: Ast;
  const head = headCommand(input);
  const solving = head === "solve";
  try {
    const logic = logicSolve(input);
    engineAst = toEngine(logic ?? input, opts.settings.complex === "Cplx", opts.settings.angle);
    // Standard mode: a typed decimal is the exact number it names and the answer is exact (10×0.4×0.6 is 12/5).
    // Commands that are numeric by nature (distributions, which are not plain arithmetic) are left alone by
    // exactDecimals and answer in decimals. solve reads decimals as exact in either mode, then answers in decimals.
    // The toolbar toggle (toggleResult below) flips one answer between the two forms.
    if (opts.settings.number === "Standard" || solving) engineAst = exactDecimals(engineAst);
  } catch (e) {
    if (e instanceof NotAvailable) return fail("Not available", "Not available yet");
    return fail("Syntax ERROR", "The entry could not be read.");
  }
  // degrees-minutes-seconds values are numeric by nature: an entry holding one answers in decimals
  const dmsEntry = hasCall(input, "dms") && head !== "dms" && head !== "todms";
  const settings = toEngineSettings({ ...opts.settings, number: solving ? "Standard" : dmsEntry ? "Decimal" : opts.settings.number });
  for (const c of setupCommands(settings)) await giac(c);
  const rel = engineAst.k === "bin" && ["=", "≠", "<", ">", "≤", "≥"].includes(engineAst.op) ? engineAst : null;
  if (rel) {
    // Each side of an equation or inequality is worked out on its own.
    const [l, rr] = [await evaluate(print(rel.a), giac, { settings, ans: opts.ans }), await evaluate(print(rel.b), giac, { settings, ans: opts.ans })];
    if (l.ok && rr.ok) {
      const output = fromEngine({ k: "bin", op: rel.op, a: l.output, b: rr.output }, opts.settings);
      return { ok: true, input, output, outputText: print(output).replace(/\*/g, "·") };
    }
  }
  const assumed = await assumeComplex(input, engineAst, opts.settings, giac);
  let r: Awaited<ReturnType<typeof evaluate>>;
  try {
    r = await evaluate(print(engineAst), giac, { settings, ans: opts.ans });
  } finally {
    for (const v of assumed) await giac(`purge(${v})`);
  }
  if (!r.ok) return fail("ERROR", r.error, input);
  const extremum = head === "fmax" || head === "fmin" ? await withExtremeValue(input, r.output, giac, settings, head) : null;
  let worked = r.output;
  if (assumed.length) worked = mapAst(worked, (y) => (y.k === "call" && COMPLEX_PARTS[y.f] ? { ...y, f: COMPLEX_PARTS[y.f]! } : y));
  if (solving) {
    worked = await resimplifySolutions(worked, giac, settings);
    // Typed decimals (or Decimal mode) keep the answer in decimals, except what comes out whole (x=60).
    if (opts.settings.number === "Decimal" || hasDecimal(input) || hasDecimal(worked)) worked = await numericize(worked, giac, settings);
  }
  if (opts.settings.angle === "Gra") worked = await ungrad(worked, giac, settings);
  // a closed form of a sum over n comes with its numerator multiplied out: (13n^2+13n)/2, not 13n(n+1)/2
  if (head === "sum" || head === "σ") worked = await expandedNumerator(worked, giac, settings);
  if (opts.settings.complex === "Real" && !solving && head !== "dsolve" && hasImaginary(worked)) return fail("Non-Real in Calc", "The answer is not a real number.", input);
  const output = extremum ?? fromEngine(worked, opts.settings, { command: head, args: headArgs(input) });
  return { ok: true, input, output, outputText: print(output).replace(/\*/g, "·") };
}

/**
 * The toolbar button that flips one result between its exact and decimal forms:
 * the same entry is worked again in the other number mode. Settings stay as
 * they are for every other line.
 */
export function toggleResult(
  text: string,
  giac: Giac,
  opts: { settings: ClassPadSettings; ans?: Ast },
): Promise<ClassPadResult> {
  const number = opts.settings.number === "Standard" ? "Decimal" : "Standard";
  return evaluateClassPad(text, giac, { ...opts, settings: { ...opts.settings, number } });
}

/**
 * Assistant mode does not simplify on its own. An arithmetic expression that
 * holds a symbol (x^2+2x+3x+6) is shown as typed, and expand of a binomial
 * square stops at the three-term expansion with its working left in
 * (x^2+2·x·1+1^2) instead of collecting like terms. Everything else (plain
 * numbers, commands) is worked as usual. Null when the entry is not one of these.
 */
function assistant(a: Ast): Ast | null {
  const hasSymbol = (x: Ast) => {
    let found = false;
    mapAst(x, (y) => {
      if (y.k === "sym" && !["π", "ℯ", "i", "e"].includes(y.name)) found = true;
      return y;
    });
    return found;
  };
  const plainArith = (x: Ast): boolean => {
    let ok = true;
    mapAst(x, (y) => {
      if (!(y.k === "num" || y.k === "sym" || y.k === "neg" || (y.k === "bin" && ["+", "-", "*", "/", "^"].includes(y.op)))) ok = false;
      return y;
    });
    return ok;
  };
  if (a.k === "call" && a.f.toLowerCase() === "expand" && a.args.length === 1) {
    const p = a.args[0]!;
    if (p.k === "bin" && p.op === "^" && p.b.k === "num" && p.b.v === "2" && p.a.k === "bin" && (p.a.op === "+" || p.a.op === "-")) {
      const [u, v] = [p.a.a, p.a.b];
      const sq = (z: Ast): Ast => ({ k: "bin", op: "^", a: z, b: { k: "num", v: "2" } });
      const cross: Ast = { k: "bin", op: "*", a: { k: "bin", op: "*", a: { k: "num", v: "2" }, b: u }, b: v };
      return { k: "bin", op: "+", a: { k: "bin", op: p.a.op, a: sq(u), b: cross }, b: sq(v) };
    }
    return null;
  }
  return plainArith(a) && hasSymbol(a) ? a : null;
}

const hasCall = (a: Ast, f: string): boolean => {
  let found = false;
  mapAst(a, (x) => {
    if (x.k === "call" && x.f === f) found = true;
    return x;
  });
  return found;
};

const hasImaginary = (a: Ast): boolean => {
  let found = false;
  mapAst(a, (x) => {
    if (x.k === "sym" && x.name === "i") found = true;
    return x;
  });
  return found;
};

const REL_OPS = ["=", "≠", "<", ">", "≤", "≥"];
const isRelation = (a: Ast): boolean => a.k === "bin" && REL_OPS.includes(a.op);

/**
 * x^2>1 and x<0: conditions joined by and, in one unknown, are solved and
 * answered as one condition.
 */
function logicSolve(a: Ast): Ast | null {
  // only and-chains: the engine cannot solve an or of inequalities
  const onlyAnd = (x: Ast): boolean => (x.k === "bin" && x.op === "and" ? onlyAnd(x.a) && onlyAnd(x.b) : isRelation(x));
  if (!(a.k === "bin" && a.op === "and") || !onlyAnd(a)) return null;
  const names = new Set<string>();
  mapAst(a, (x) => {
    if (x.k === "sym" && !["π", "ℯ", "i"].includes(x.name)) names.add(x.name);
    return x;
  });
  if (names.size !== 1) return null;
  return { k: "call", f: "solve", args: [a, { k: "sym", name: [...names][0]! }] };
}

/**
 * The engine sometimes leaves a correct but unreduced answer (3ln(2)/(14ln(2))).
 * Each solution is worked out again as an expression, and the result is taken
 * only when it equals the original at several sample points and is shorter.
 */
async function resimplifySolutions(a: Ast, giac: Giac, settings: Settings): Promise<Ast> {
  const go = async (x: Ast): Promise<Ast> => {
    if (x.k === "bin" && (x.op === "or" || x.op === "and")) return { ...x, a: await go(x.a), b: await go(x.b) };
    if (x.k === "list") return { ...x, items: await Promise.all(x.items.map(go)) };
    if (x.k === "bin" && x.op === "=" && x.a.k === "sym") return { ...x, b: await asOneFraction(await simplifiedIfEqual(x.b, giac, settings), giac, settings) };
    return x;
  };
  return go(a);
}

/** The number an evaluation came out as (with its sign), or null. */
const plain = (r: { ok: true; output: Ast } | { ok: false }): number | null => {
  if (!r.ok) return null;
  const o = r.output;
  const n = o.k === "num" ? o : o.k === "neg" && o.a.k === "num" ? o.a : null;
  if (!n || n.k !== "num") return null;
  const v = Number(n.full ?? n.v);
  return Number.isFinite(v) ? (o.k === "neg" ? -v : v) : null;
};

/**
 * "Variable is Real" off, in Complex mode: a variable is a complex number, so re(x), im(x)
 * and conjg(x) of a bare variable stay unevaluated. Only entries that ask for one of those
 * are touched (assuming a variable complex changes other answers too), and only variables that hold
 * no value. Returns the names assumed, to be purged after the entry is worked.
 */
async function assumeComplex(typed: Ast, a: Ast, s: ClassPadSettings, giac: Giac): Promise<string[]> {
  if (s.complex !== "Cplx" || s.variableReal) return [];
  if (!["re", "im", "conjg"].some((f) => hasCall(typed, f))) return [];
  const out: string[] = [];
  for (const v of freeSymbols(a)) {
    if (!/^[A-Za-z][A-Za-z0-9_]*$/.test(v) || v === "i") continue;
    const val = (await giac(v)).trim().split("\n").pop()!.trim();
    if (val !== v) continue;
    await giac(`assume(${v},complex)`);
    out.push(v);
  }
  return out;
}

/** Giac's names for the parts of a complex variable, as the ClassPad writes them. */
const COMPLEX_PARTS: Record<string, string> = { real: "re", imag: "im", conj: "conjg" };

const freeSymbols = (a: Ast): string[] => {
  const names = new Set<string>();
  mapAst(a, (x) => {
    if (x.k === "sym" && !["π", "ℯ", "e"].includes(x.name)) names.add(x.name);
    return x;
  });
  return [...names];
};

/** Giac's own simplification, accepted only after a numeric check at three sample points (it can flip signs on mixed radicals). */
export async function simplifiedIfEqual(a: Ast, giac: Giac, settings: Settings): Promise<Ast> {
  const text = print(a);
  if (text.length > 160 || freeSymbols(a).includes("i")) return a;
  if (a.k === "num" || a.k === "sym") return a;
  const exact = { ...settings, mode: "exact" as const, complex: "real" as const };
  // the shared engine's own reductions, each tried in turn; the first that checks out and is shorter wins
  for (const form of [text, `comDenom(${text})`, `expand(${text})`]) {
    const r = await evaluate(form, giac, { settings: exact });
    if (!r.ok || print(r.output).length >= text.length) continue;
    if (await sameNumbers(a, r.output, giac, settings)) return r.output;
  }
  return a;
}

/** Whether two expressions agree at three sample points for their free symbols. */
async function sameNumbers(a: Ast, b: Ast, giac: Giac, settings: Settings): Promise<boolean> {
  const names = [...new Set([...freeSymbols(a), ...freeSymbols(b)])];
  const samples = [[0.7, 1.9, 2.6, 3.3], [1.3, -2.1, 0.45, 5.2], [2.2, 0.35, -1.6, 1.1]];
  for (const row of samples) {
    const at = (e: Ast) => print(e) + (names.length ? "|" + names.map((n, i) => `${n}=${row[i % row.length]}`).join(" and ") : "");
    const [p, q] = [await evaluate(at(a), giac, { settings: { ...settings, mode: "approx" } }), await evaluate(at(b), giac, { settings: { ...settings, mode: "approx" } })];
    const [u, v] = [plain(p), plain(q)];
    if (u === null || v === null || Math.abs(u - v) > 1e-8 * Math.max(1, Math.abs(u))) return false;
  }
  return true;
}

/** a⇒x for each pair when a list (or column matrix) of values is stored into a list (or column matrix) of names. */
function multiStore(a: Ast): { stores: Ast[]; matrix: boolean } | null {
  if (!(a.k === "bin" && a.op === "→")) return null;
  const col = (m: Ast): Ast[] | null => (m.k === "mat" && m.rows.every((r) => r.length === 1) ? m.rows.map((r) => r[0]!) : null);
  const [vals, names, matrix] = a.a.k === "list" && a.b.k === "list" ? [a.a.items, a.b.items, false] : [col(a.a), col(a.b), true];
  if (!vals || !names || vals.length !== names.length || !names.every((n) => n.k === "sym")) return null;
  return { stores: vals.map((v, i) => ({ k: "bin", op: "→", a: v, b: names[i]! }) as Ast), matrix: matrix as boolean };
}

const done = (text: string): ClassPadResult => ({ ok: true, input: { k: "sym", name: text.trim() }, output: { k: "sym", name: "done" }, outputText: "done" });

/** The entry as a plain command call (not inside a with-bar or a store). */
function headCall(a: Ast): { f: string; args: Ast[] } | null {
  if (a.k === "not") return { f: "not", args: [a.a] };
  return a.k === "call" ? { f: a.f, args: a.args } : null;
}

/** The command an entry is, through any with-bar and store: solve(...)|x>0 is solve. */
function headCommand(a: Ast): string | null {
  if (a.k === "bin" && (a.op === "|" || a.op === "→")) return headCommand(a.a);
  if (a.k === "call") return a.f.toLowerCase();
  return null;
}

function headArgs(a: Ast): Ast[] | undefined {
  if (a.k === "bin" && (a.op === "|" || a.op === "→")) return headArgs(a.a);
  return a.k === "call" ? a.args : undefined;
}

/** fMax and fMin answer {MaxValue=…,x=…}: the value is the function there. */
async function withExtremeValue(input: Ast, at: Ast, giac: Giac, settings: Settings, head: string): Promise<Ast | null> {
  if (input.k !== "call" || at.k !== "bin" || at.op !== "=") return null;
  const f = input.args[0]!;
  const v = input.args[1] && input.args[1].k === "sym" ? input.args[1] : { k: "sym", name: "x" } as Ast;
  // an extremum "at infinity" is the limit of the function there
  const atInf = at.b.k === "sym" && at.b.name === "∞" ? "inf" : at.b.k === "neg" && at.b.a.k === "sym" && at.b.a.name === "∞" ? "-inf" : null;
  const r = await evaluate(
    atInf ? `limit(${print(toEngine(f))},${print(v)},${atInf})` : print(toEngine({ k: "bin", op: "|", a: f, b: { k: "bin", op: "=", a: v, b: at.b } })),
    giac,
    { settings },
  );
  if (!r.ok) return null;
  const name = head === "fmax" ? "MaxValue" : "MinValue";
  const eq = (l: string, rhs: Ast): Ast => ({ k: "bin", op: "=", a: { k: "sym", name: l }, b: rhs });
  return { k: "list", items: [eq(name, fromEngine(r.output, { algebra: "Alg", number: "Standard", complex: "Real", angle: "Rad" })), at] };
}

const hasDecimal = (a: Ast): boolean => {
  let d = false;
  mapAst(a, (x) => {
    if (x.k === "num" && x.v.includes(".")) d = true;
    return x;
  });
  return d;
};

/** Every constant that is not a whole number (1/2, π/6, √2) as a decimal; symbols and whole numbers are left. */
async function numericize(a: Ast, giac: Giac, settings: Settings): Promise<Ast> {
  const closed = (x: Ast): boolean => {
    let ok = true;
    mapAst(x, (y) => {
      if (y.k === "sym" && !["π", "ℯ"].includes(y.name)) ok = false;
      if (y.k === "call" && !["√", "sqrt", "ln", "sin", "cos", "tan", "abs", "exp"].includes(y.f)) ok = false;
      if (!["num", "sym", "neg", "bin", "call"].includes(y.k)) ok = false;
      if (y.k === "bin" && !["+", "-", "*", "/", "^"].includes(y.op)) ok = false;
      return y;
    });
    return ok;
  };
  const go = async (x: Ast): Promise<Ast> => {
    if (x.k === "num" && /^-?\d+$/.test(x.v)) return x;
    if ((x.k === "neg" && x.a.k === "num" && /^\d+$/.test(x.a.v)) || x.k === "sym" || x.k === "str") return x;
    if (closed(x)) {
      const r = await evaluate(print(x), giac, { settings: { ...settings, mode: "approx" } });
      return r.ok ? r.output : x;
    }
    if (x.k === "bin") return { ...x, a: await go(x.a), b: await go(x.b) };
    if (x.k === "neg") return { ...x, a: await go(x.a) };
    if (x.k === "list") return { ...x, items: await Promise.all(x.items.map(go)) };
    return x;
  };
  return go(a);
}

/** Replace the first apply(...) call anywhere inside an Ast by the given Ast. */
function replaceApply(a: Ast, by: Ast): { out: Ast; found: Ast | null } {
  let found: Ast | null = null;
  const out = mapAst(a, (x) => {
    if (!found && x.k === "call" && x.f.toLowerCase() === "apply" && x.args.length === 1) {
      found = x.args[0]!;
      return by;
    }
    return x;
  });
  return { out, found };
}

/**
 * apply(part): only the marked part of an expression is worked out and the
 * rest is left exactly as typed (a derivative left as a derivative). On its
 * own, apply(e) is just e worked out. Null when the entry holds no apply.
 */
async function applyPart(input: Ast, text: string, giac: Giac, opts: { settings: ClassPadSettings; ans?: Ast }): Promise<ClassPadResult | null> {
  const probe = replaceApply(input, { k: "sym", name: "\u0000" });
  if (!probe.found) return null;
  const r = await evaluateClassPad(print(probe.found), giac, opts);
  if (!r.ok) return r;
  if (input.k === "call") return { ...r, input };
  const out = replaceApply(input, r.output).out;
  void text;
  return { ok: true, input, output: out, outputText: print(out).replace(/\*/g, "·") };
}

/** The bounds lo and hi of a typed range (lo≤x≤hi, or two conditions joined by and), as Asts; null when it is not one. */
function rangeBounds(cond: Ast): { v: string; lo: Ast; hi: Ast } | null {
  const le = (o: string) => o === "≤" || o === "<";
  if (cond.k === "bin" && le(cond.op) && cond.a.k === "bin" && le(cond.a.op) && cond.a.b.k === "sym") return { v: cond.a.b.name, lo: cond.a.a, hi: cond.b };
  if (cond.k === "bin" && cond.op === "and" && cond.a.k === "bin" && cond.b.k === "bin") {
    const [p, q] = [cond.a, cond.b];
    const lower = (r: Ast) => r.k === "bin" && r.a.k === "sym" && (r.op === "≥" || r.op === ">") ? { v: r.a.name, e: r.b } : r.k === "bin" && r.b.k === "sym" && le(r.op) ? { v: r.b.name, e: r.a } : null;
    const upper = (r: Ast) => r.k === "bin" && r.a.k === "sym" && le(r.op) ? { v: r.a.name, e: r.b } : r.k === "bin" && r.b.k === "sym" && (r.op === "≥" || r.op === ">") ? { v: r.b.name, e: r.a } : null;
    const [l, u] = [lower(p), upper(q)];
    if (l && u && l.v === u.v) return { v: l.v, lo: l.e, hi: u.e };
  }
  return null;
}

/**
 * A general solution (x=2π·n+π/6, with its arbitrary integers) cut to a typed
 * range: every whole number n in a wide window is tried, the values inside the
 * range are kept, and they are listed in ascending order.
 */
async function restrictFamily(input: Ast, ans: Ast | undefined, settings: ClassPadSettings, giac: Giac): Promise<ClassPadResult | null> {
  if (!(input.k === "bin" && input.op === "|" && input.a.k === "sym" && input.a.name.toLowerCase() === "ans") || !ans) return null;
  const items: Ast[] = [];
  const flat = (x: Ast): void => {
    if (x.k === "list") x.items.forEach(flat);
    else if (x.k === "bin" && (x.op === "or" || x.op === "and")) {
      flat(x.a);
      flat(x.b);
    }
    else items.push(x);
  };
  flat(ans);
  const hasConst = (x: Ast) => {
    let f = false;
    mapAst(x, (y) => {
      if (y.k === "call" && (y.f === "constn" || y.f === "const")) f = true;
      return y;
    });
    return f;
  };
  if (!items.length || !items.every((s) => s.k === "bin" && s.op === "=" && s.a.k === "sym" && hasConst(s.b))) return null;
  const range = rangeBounds(input.b);
  if (!range) return null;
  const one = async (e: Ast, approx: boolean): Promise<Ast | null> => {
    const r = await evaluateClassPad(print(e), giac, { settings: { ...settings, number: approx ? "Decimal" : "Standard" } });
    return r.ok ? r.output : null;
  };
  const num1 = async (e: Ast): Promise<number | null> => {
    const o = await one(e, true);
    if (!o) return null;
    const v = o.k === "num" ? Number(o.full ?? o.v) : o.k === "neg" && o.a.k === "num" ? -Number(o.a.v) : NaN;
    return Number.isFinite(v) ? v : null;
  };
  const [lo, hi] = [await num1(range.lo), await num1(range.hi)];
  if (lo === null || hi === null) return null;
  const kept: { v: number; e: Ast }[] = [];
  for (const s of items) {
    const rhs = (s as Extract<Ast, { k: "bin" }>).b;
    for (let k = -40; k <= 40; k++) {
      const at = mapAst(rhs, (y) => (y.k === "call" && (y.f === "constn" || y.f === "const") ? (k < 0 ? { k: "neg", a: { k: "num", v: String(-k) } } : { k: "num", v: String(k) }) : y));
      const v = await num1(at);
      if (v === null || v < lo - 1e-9 || v > hi + 1e-9) continue;
      if (kept.some((q) => Math.abs(q.v - v) < 1e-9)) continue;
      const exact = await one(at, false);
      if (exact) kept.push({ v, e: exact });
    }
  }
  if (!kept.length) return { ok: true, input, output: { k: "sym", name: "No Solution" }, outputText: "No Solution" };
  kept.sort((p, q) => p.v - q.v);
  const v = { k: "sym", name: range.v } as Ast;
  const output: Ast = { k: "list", items: kept.map((q) => ({ k: "bin", op: "=", a: v, b: q.e }) as Ast) };
  return { ok: true, input, output, outputText: print(output).replace(/\*/g, "·") };
}

/**
 * Gradian mode runs the engine in degrees, so a trig call it could not work
 * out still holds the argument scaled by 9/10 (sin(81/2) for sin(45)). The
 * argument is scaled back (10/9) so the answer shows what was typed.
 */
async function ungrad(a: Ast, giac: Giac, settings: Settings): Promise<Ast> {
  const calls: Ast[] = [];
  mapAst(a, (x) => {
    if (x.k === "call" && x.args.length === 1 && ["sin", "cos", "tan"].includes(x.f)) calls.push(x);
    return x;
  });
  if (!calls.length) return a;
  const back = new Map<string, Ast>();
  for (const c of calls) {
    const arg = (c as Extract<Ast, { k: "call" }>).args[0]!;
    const r = await evaluate(`(${print(arg)})*10/9`, giac, { settings: { ...settings, mode: "exact" } });
    if (r.ok) back.set(print(c), { ...(c as Extract<Ast, { k: "call" }>), args: [r.output] });
  }
  return mapAst(a, (x) => (x.k === "call" && back.has(print(x)) ? back.get(print(x))! : x));
}


/**
 * A sum of a plain term and a fraction with letters in its denominator
 * (6/(k+2)+k) is written as one fraction ((k^2+2k+6)/(k+2)), as the device
 * does for answers with a parameter in them. Taken only when the two agree
 * at three sample points.
 */
async function asOneFraction(a: Ast, giac: Giac, settings: Settings): Promise<Ast> {
  const terms = (x: Ast): Ast[] => (x.k === "bin" && (x.op === "+" || x.op === "-") ? [...terms(x.a), ...terms(x.b)] : [x]);
  const ts = terms(a);
  const symbolicDenominator = (t: Ast) => t.k === "bin" && t.op === "/" && freeSymbols(t.b).length > 0;
  if (ts.length < 2 || !ts.some(symbolicDenominator) || print(a).length > 120) return a;
  const exact = { ...settings, mode: "exact" as const, complex: "real" as const };
  const r = await evaluate(`comDenom(${print(a)})`, giac, { settings: exact });
  if (!r.ok || !(r.output.k === "bin" && r.output.op === "/" || r.output.k === "neg" && r.output.a.k === "bin" && r.output.a.op === "/")) return a;
  return (await sameNumbers(a, r.output, giac, settings)) ? r.output : a;
}

/** f(c)=v after a bar, for a call that is not a command: every f(c) in the left side becomes v (laplace answers carry x(0)). */
async function withPointValues(input: Ast, opts: { settings: ClassPadSettings; ans?: Ast }, giac: Giac): Promise<ClassPadResult | null> {
  if (!(input.k === "bin" && input.op === "|")) return null;
  const conds: Ast[] = [];
  const flat = (x: Ast): void => (x.k === "bin" && x.op === "and" ? (flat(x.a), flat(x.b)) : void conds.push(x));
  flat(input.b);
  const point = (x: Ast) => x.k === "bin" && x.op === "=" && x.a.k === "call" && !isCommand(x.a.f) && x.a.args.length >= 1 && x.a.args.every((q) => q.k === "num");
  if (!conds.every(point)) return null;
  let left: Ast = input.a;
  if (left.k === "sym" && left.name.toLowerCase() === "ans") {
    if (!opts.ans) return null;
    left = opts.ans;
  }
  for (const cnd of conds) {
    const c = cnd as Extract<Ast, { k: "bin" }>;
    const key = print(c.a);
    left = mapAst(left, (y) => (y.k === "call" && print(y) === key ? c.b : y));
  }
  const r = await evaluateClassPad(print(left), giac, opts);
  return r.ok ? { ...r, input } : r;
}


/** y' (a prime on a bare letter) in an entry that is not a command: the prime is carried as part of the name and put back on the way out. */
async function withPrimes(input: Ast, giac: Giac, opts: { settings: ClassPadSettings; ans?: Ast }): Promise<ClassPadResult | null> {
  if (headCommand(input) !== null && !(input.k === "bin" && input.op === "|")) return null;
  if (input.k === "call") return null;
  let found = false;
  const swapped = mapAst(input, (x) => {
    if (x.k === "post" && x.op === "'" && x.a.k === "sym" && /^[a-z]$/.test(x.a.name)) {
      found = true;
      return { k: "sym", name: `zq${x.a.name}pr7` } as Ast;
    }
    return x;
  });
  if (!found) return null;
  const r = await evaluateClassPad(print(swapped), giac, opts);
  if (!r.ok) return r;
  const back = mapAst(r.output, (x) => {
    const m = x.k === "sym" ? /^zq([a-z])pr7$/.exec(x.name) : null;
    return m ? ({ k: "post", op: "'", a: { k: "sym", name: m[1]! } } as Ast) : x;
  });
  return { ...r, input, output: back, outputText: print(back).replace(/\*/g, "·") };
}

/** A quotient over a plain number with a product in its numerator: the numerator is multiplied out. */
async function expandedNumerator(a: Ast, giac: Giac, settings: Settings): Promise<Ast> {
  if (!(a.k === "bin" && a.op === "/" && a.b.k === "num" && a.a.k === "bin" && a.a.op === "*")) return a;
  const r = await evaluate(`expand(${print(a.a)})`, giac, { settings: { ...settings, mode: "exact" } });
  return r.ok ? { ...a, a: r.output } : a;
}

/** The entry cut at its top-level colons (not inside brackets, not the := of an assignment). */
function splitStatements(text: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = "";
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if ("([{".includes(ch)) depth++;
    if (")]}".includes(ch)) depth--;
    if (ch === ":" && depth === 0 && text[i + 1] !== "=") {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  out.push(cur);
  return out.filter((p) => p.trim() !== "");
}

/** piecewise([[value,test],…]) (the template's rows) as the engine's flat piecewise(value,test,…,otherwise). */
function flatPiecewise(a: Ast): Ast {
  return mapAst(a, (x) => {
    if (!(x.k === "call" && x.f === "piecewise" && x.args.length === 1 && x.args[0]!.k === "mat")) return x;
    const flat: Ast[] = [];
    for (const row of (x.args[0] as Extract<Ast, { k: "mat" }>).rows) {
      const cells = row.filter((c) => !(c.k === "sym" && c.name === ""));
      if (cells.length >= 2) flat.push(cells[0]!, cells[1]!);
      else if (cells.length === 1) flat.push(cells[0]!);
    }
    return { ...x, args: flat };
  });
}
