// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
import { CLASSPAD_COMMAND_NAMES } from "./catalog";
import { bin, call, mapAst, num, sym, type Ast } from "../../math/ast";

/**
 * One row per ClassPad command (lower-cased name): how it maps onto the shared
 * engine, which speaks the live calculator's syntax. A command with no row is
 * either a user's own function or, when it is a ClassPad command we have not
 * mapped, listed in UNMAPPED so it answers "not available yet" and never a
 * guess.
 */
export type Row =
  | { kind: "rename"; to: string }
  | { kind: "custom"; fn: (args: Ast[]) => Ast | null }
  | { kind: "unsupported" };

const rename = (to: string): Row => ({ kind: "rename", to });
const custom = (fn: (args: Ast[]) => Ast | null): Row => ({ kind: "custom", fn });
const X = sym("x");
const n = (v: number) => num(v);
const isList = (a: Ast) => a.k === "list";

/** A distribution command takes lists too, element by element. */
function elementwise(f: (a: Ast[]) => Ast): (args: Ast[]) => Ast | null {
  return (args) => {
    const lists = args.filter(isList) as Extract<Ast, { k: "list" }>[];
    if (lists.length === 0) return f(args);
    const len = lists[0]!.items.length;
    if (lists.some((l) => l.items.length !== len)) return null;
    const items: Ast[] = [];
    for (let i = 0; i < len; i++) items.push(f(args.map((a) => (a.k === "list" ? a.items[i]! : a))));
    return { k: "list", items };
  };
}
/**
 * A sum over a binomial's probabilities is symbolic work and answers exactly
 * (12/5), so its terms are written as n-choose-r times powers instead of the
 * numeric distribution function (which always answers in decimals).
 */
const openBinomial = (e: Ast): Ast =>
  mapAst(e, (y) =>
    y.k === "call" && y.f === "binomPdf" && y.args.length === 3
      ? bin("*", bin("*", call("nCr", y.args[0]!, y.args[2]!), bin("^", y.args[1]!, y.args[2]!)), bin("^", bin("-", n(1), y.args[1]!), bin("-", y.args[0]!, y.args[2]!)))
      : y,
  );
const outsideTrials = (k: Ast, trials: Ast): boolean => {
  if (k.k !== "num" || trials.k !== "num") return false;
  const [x, m] = [Number(k.v), Number(trials.v)];
  return x < 0 || x > m || !Number.isInteger(x);
};
const num0 = (a: Ast) => (a.k === "num" ? a.v : "NaN");
const dflt = (args: Ast[], i: number, v: Ast) => args[i] ?? v;

/** Tail letter of invNormCDf as the string it was typed with. */
const tailOf = (a: Ast | undefined) => (a && a.k === "str" ? a.v.toUpperCase() : a && a.k === "sym" ? a.name.toUpperCase() : null);

const invNormCDf = (args: Ast[]): Ast | null => {
  let tail = tailOf(args[0]);
  let rest = args;
  if (tail) rest = args.slice(1);
  else tail = "L";
  return elementwise((a) => {
    const p = a[0]!;
    const sigma = dflt(a, 1, n(1));
    const mu = dflt(a, 2, n(0));
    const area = tail === "R" ? bin("-", n(1), p) : tail === "C" ? bin("/", bin("-", n(1), p), n(2)) : p;
    return call("invNorm", area, mu, sigma);
  })(rest);
};

const lim = (args: Ast[]): Ast => call("limit", ...args);

const TABLE: Record<string, Row> = {
  // calculus
  diff: custom((a) => {
    const f = a[0]!;
    const v = dflt(a, 1, X);
    const order = a[2] ?? n(1);
    const d = order.k === "num" && order.v === "1" ? call("d", f, v) : call("d", f, v, order);
    return a[3] ? bin("|", d, bin("=", v, a[3])) : d;
  }),
  diffn: custom((a) => call("d", a[0]!, dflt(a, 1, X), dflt(a, 2, n(1)))),
  int: custom((a) => {
    if (a.length === 1) return call("iPart", a[0]!);
    return call("∫", ...a);
  }),
  intg: rename("floor"),
  sum: custom((a) => (a.length >= 4 ? call("Σ", openBinomial(a[0]!), ...a.slice(1)) : call("sum", ...a))),
  prod: custom((a) => (a.length >= 4 ? call("Π", ...a) : call("product", ...a))),
  lim: custom(lim),
  tanLine: custom((a) => call("tangentLine", a[0]!, dflt(a, 1, X), a[2]!)),
  normal: custom((a) => call("normalLine", a[0]!, dflt(a, 1, X), a[2]!)),
  fMax: custom((a) => call("fMax", ...a)),
  fMin: custom((a) => call("fMin", ...a)),
  dSolve: custom((a) => {
    // dSolve(eq, x, y, x0=.., y0=..): the starting values join the equation as y(x0)=y0.
    const [eq, x, y] = [a[0]!, a[1]!, a[2]!];
    let cond: Ast = eq;
    for (let i = 3; i + 1 < a.length; i += 2) {
      const p = a[i]!, q = a[i + 1]!;
      if (p.k !== "bin" || q.k !== "bin") return null;
      cond = bin("and", cond, bin("=", call(y.k === "sym" ? y.name : "y", p.b), q.b));
    }
    return call("deSolve", cond, x, y);
  }),
  impDiff: rename("impDif"),
  arcLen: rename("arcLen"),
  taylor: custom((a) => call("taylor", a[0]!, dflt(a, 1, X), a[2]!, ...(a[3] ? [a[3]] : []))),
  // algebra
  solve: custom((a) => {
    // solve(eq|condition) keeps the condition inside the brackets
    if (a.length === 1 && a[0]!.k === "bin" && a[0]!.op === "|") return bin("|", call("solve", a[0]!.a, X), a[0]!.b);
    if (a.length === 1) return call("solve", a[0]!, X);
    // solve(eq, x, start, lower, upper): the search is limited to lower..upper
    if (a.length >= 5) return bin("|", call("solve", a[0]!, a[1]!), bin("and", bin("≤", a[3]!, a[1]!), bin("≤", a[1]!, a[4]!)));
    return call("solve", a[0]!, a[1]!);
  }),
  expand: rename("expand"),
  factor: rename("factor"),
  rFactor: custom((a) => call("factor", a[0]!, a[1] ?? X)),
  simplify: custom((a) => a[0]!),
  combine: rename("comDenom"),
  comDenom: rename("comDenom"),
  propFrac: rename("propFrac"),
  tExpand: rename("tExpand"),
  tCollect: rename("tCollect"),
  numerator: rename("getNum"),
  denominator: rename("getDenom"),
  approx: rename("approx"),
  // numbers
  abs: rename("abs"),
  sqrt: custom((a) => call("√", a[0]!)),
  log: custom((a) => (a.length === 1 ? call("log", a[0]!, n(10)) : call("log", a[1]!, a[0]!))),
  logb: custom((a) => call("log", a[1]!, a[0]!)),
  gcd: rename("gcd"),
  lcm: rename("lcm"),
  mod: rename("mod"),
  nCr: rename("nCr"),
  nPr: rename("nPr"),
  fRound: rename("round"),
  intPart: rename("iPart"),
  fpart: rename("fPart"),
  // complex
  conjg: rename("conj"),
  re: rename("real"),
  im: rename("imag"),
  // lists and matrices
  dim: rename("dim"),
  trn: custom((a) => ({ k: "post", op: "ᵀ", a: a[0]! })),
  ident: rename("identity"),
  det: rename("det"),
  rank: custom((a) => call("rank", ...a)),
  rref: rename("rref"),
  ref: rename("ref"),
  eigVl: rename("eigVl"),
  eigVc: rename("eigVc"),
  rowNorm: rename("rowNorm"),
  colNorm: rename("colNorm"),
  rowDim: rename("rowDim"),
  colDim: rename("colDim"),
  augment: rename("augment"),
  subMat: rename("subMat"),
  diag: rename("diag"),
  dotP: rename("dotP"),
  crossP: rename("crossP"),
  unitV: rename("unitV"),
  norm: rename("norm"),
  cuml: rename("cumulativeSum"),
  sortD: rename("SortD"),
  sortA: rename("SortA"),
  seq: rename("seq"),
  max: rename("max"),
  min: rename("min"),
  mean: rename("mean"),
  median: rename("median"),
  stdDev: rename("stDevSamp"),
  variance: rename("varSamp"),
  stdDevP: rename("stDevPop"),

  // functions and tests
  heaviside: custom((a) => {
    let symbolic = false;
    mapAst(a[0]!, (e) => {
      if (e.k === "sym" && e.name !== "π") symbolic = true;
      return e;
    });
    return symbolic ? call("heavisidesym", a[0]!) : call("when", bin("<", a[0]!, n(0)), n(0), call("when", bin(">", a[0]!, n(0)), n(1), bin("/", n(1), n(2))));
  }),
  judge: custom((a) => call("when", a[0]!, sym("true"), sym("false"))),
  Bin: custom(elementwise((a) => call("binomPdf", a[1]!, a[2]!, a[0]!))),
  signum: rename("sign"),
  arg: rename("angle"),
  toFrac: custom((a) => call("exact", a[0]!)),
  gamma: custom((a) => (a[0]!.k === "num" && /^\d+$/.test(a[0]!.v) ? { k: "post", op: "!", a: bin("-", a[0]!, n(1)) } : null)),
  // equations and inequalities
  getLeft: custom((a) => (a[0]!.k === "bin" ? a[0]!.a : call("left", a[0]!))),
  getRight: custom((a) => (a[0]!.k === "bin" ? a[0]!.b : call("right", a[0]!))),
  exchange: custom((a) => {
    const r = a[0]!;
    if (r.k !== "bin") return null;
    const flip: Record<string, string> = { "<": ">", ">": "<", "≤": "≥", "≥": "≤", "=": "=", "≠": "≠" };
    return flip[r.op] ? { ...r, op: flip[r.op] as never, a: r.b, b: r.a } : null;
  }),
  invert: custom((a) => {
    const [x, y] = a.length >= 3 ? [a[1]!, a[2]!] : [sym("x"), sym("y")];
    if (x.k !== "sym" || y.k !== "sym") return null;
    return mapAst(a[0]!, (e) => (e.k === "sym" && e.name === x.name ? y : e.k === "sym" && e.name === y.name ? x : e));
  }),
  andconnect: custom((a) => bin("and", a[0]!, a[1]!)),
  // lists and matrices
  fill: custom((a) => {
    if (a.length === 2) {
      const dim = a[1]!;
      const len = dim.k === "num" ? Number(dim.v) : dim.k === "mat" ? dim.rows[0]!.length : NaN;
      if (!(len >= 0 && len <= 1000)) return null;
      const items = Array.from({ length: len }, () => a[0]!);
      return dim.k === "mat" ? { k: "mat", rows: [items] } : { k: "list", items };
    }
    const [r, c] = [Number(num0(a[1]!)), Number(num0(a[2]!))];
    if (!(r >= 1 && c >= 1 && r * c <= 10000)) return null;
    return { k: "mat", rows: Array.from({ length: r }, () => Array.from({ length: c }, () => a[0]!)) };
  }),
  sublist: custom((a) => (a[1] && a[2] ? call("mid", a[0]!, a[1], bin("+", bin("-", a[2], a[1]), n(1))) : null)),
  swap: custom((a) => call("rowSwap", ...a)),
  mrow: rename("mRow"),
  mrowadd: rename("mRowAdd"),
  rowadd: rename("rowAdd"),
  listtomat: custom((a) => {
    if (!a.every((l) => l.k === "list")) return null;
    const ls = a as Extract<Ast, { k: "list" }>[];
    const len = ls[0]!.items.length;
    if (ls.some((l) => l.items.length !== len)) return null;
    return { k: "mat", rows: Array.from({ length: len }, (_, i) => ls.map((l) => l.items[i]!)) };
  }),
  mattolist: custom((a) => {
    const m = a[0]!;
    const col = a[1] && a[1].k === "num" ? Number(a[1].v) : NaN;
    if (m.k !== "mat" || !(col >= 1 && col <= (m.rows[0]?.length ?? 0))) return null;
    return { k: "list", items: m.rows.map((r) => r[col - 1]!) };
  }),
  angle: custom((a) => call("cos⁻¹", bin("/", call("dotP", a[0]!, a[1]!), bin("*", call("norm", a[0]!), call("norm", a[1]!))))),
  // distributions: ClassPad argument orders differ from the shared engine's
  normPDf: custom(elementwise((a) => call("normPdf", a[0]!, dflt(a, 2, n(0)), dflt(a, 1, n(1))))),
  normCDf: custom(elementwise((a) => call("normCdf", a[0]!, a[1]!, dflt(a, 3, n(0)), dflt(a, 2, n(1))))),
  invNormCDf: custom(invNormCDf),
  // a count outside 0..trials (or not whole) has probability 0
  binomialPDf: custom(elementwise((a) => (outsideTrials(a[0]!, a[1]!) ? n(0) : call("binomPdf", a[1]!, a[2]!, a[0]!)))),
  deltaList: rename("deltalist"),
  binomialCDf: custom(elementwise((a) => call("binomCdf", a[2]!, a[3]!, a[0]!, a[1]!))),
  invBinomialCDf: custom(elementwise((a) => call("invBinom", a[0]!, a[1]!, a[2]!))),
  poissonPDf: custom(elementwise((a) => call("poissPdf", a[1]!, a[0]!))),
  poissonCDf: custom(elementwise((a) => call("poissCdf", a[2]!, a[0]!, a[1]!))),
  geoPDf: custom(elementwise((a) => call("geomPdf", a[1]!, a[0]!))),
  geoCDf: custom(elementwise((a) => call("geomCdf", a[2]!, a[0]!, a[1]!))),
  tPDf: custom(elementwise((a) => call("tPdf", a[0]!, a[1]!))),
  tCDf: custom(elementwise((a) => call("tCdf", a[0]!, a[1]!, a[2]!))),
  invTCDf: custom(elementwise((a) => call("invt", bin("-", n(1), a[0]!), a[1]!))),
};

/** ClassPad command names with the spelling they are typed in; names are case-sensitive on the device. */
export const SPELLINGS = new Set(Object.keys(TABLE));
const BY_LOWER = new Map(Object.keys(TABLE).map((k) => [k.toLowerCase(), TABLE[k]!]));
export const lookup = (name: string): Row | undefined => BY_LOWER.get(name.toLowerCase());

/** A ClassPad command with no mapping yet: it answers "not available yet", never a guess. */
export const isUnmapped = (name: string): boolean => !BY_LOWER.has(name.toLowerCase()) && UNMAPPED.has(name.toLowerCase());
const UNMAPPED = new Set(CLASSPAD_COMMAND_NAMES.map((n) => n.toLowerCase()));
