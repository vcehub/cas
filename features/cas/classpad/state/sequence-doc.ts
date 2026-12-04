// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
import { evalNumber } from "./financial-doc";

/** The Sequence application's document: the editor's two tabs, the table range and kind, and what is selected. */
export const SEQ_STORAGE_KEY = "vcehub.cas.classpad.sequence.v1";

export type SeqName = "a" | "b" | "c";
export const SEQ_NAMES: SeqName[] = ["a", "b", "c"];
export type SeqRow = { on: boolean; expr: string; init: [string, string] };
export type RType = 0 | 1 | 2 | 3;
/** The four recursive types: which term the formula gives, and the initial terms asked for. */
export const RTYPES: { order: 1 | 2; first: 0 | 1; label: string }[] = [
  { order: 1, first: 0, label: "a(n+1)Type a0" },
  { order: 1, first: 1, label: "a(n+1)Type a1" },
  { order: 2, first: 0, label: "a(n+2)Type a0,a1" },
  { order: 2, first: 1, label: "a(n+2)Type a1,a2" },
];
export type TKind = 0 | 1 | 2 | 3 | 4;
export const TKINDS = ["ordered pairs", "arithmetic", "geometric", "progression of difference", "Fibonacci"] as const;

/** The graph window's View Window: x is the term number n. */
export type SeqWin = { xmin: number; xmax: number; xscl: number; ymin: number; ymax: number; yscl: number };
export const DEFAULT_SEQ_WIN: SeqWin = { xmin: 0, xmax: 6, xscl: 1, ymin: -4.6, ymax: 4.6, yscl: 1 };
export type SeqGraph = "off" | "connect" | "plot" | "cobweb";

export type SeqDoc = {
  tab: "recursive" | "explicit";
  rtype: RType;
  rec: SeqRow[];
  exp: SeqRow[];
  row: number;
  part: "expr" | "i0" | "i1";
  /** The active line's text is selected: the next key replaces it. */
  fresh: boolean;
  start: string;
  end: string;
  tkind: TKind;
  sigma: boolean;
  focus: "editor" | "table" | "graph";
  /** One pane fills the screen (Resize). */
  full: "editor" | "table" | "graph" | null;
  /** The table is the upper window and the editor (or graph) the lower one (Swap). */
  swapped: boolean;
  /** Selected table cell [row, column] of the generated table. */
  sel: [number, number] | null;
  /** The table has been generated (Table Input OK). */
  made: boolean;
  tscroll: number;
  /** The graph window: what it draws, its View Window, and whether the window still follows the data (never set by hand). */
  graph: SeqGraph;
  win: SeqWin;
  winAuto: boolean;
  /** Trace: the term the pointer sits on. */
  tr: { seq: SeqName; n: number } | null;
  /** Cobweb: how many segments of the web have been drawn. */
  web: number;
  /** Link trace is on: the pointer follows the selected table cell. */
  link: boolean;
};

const blankRow = (): SeqRow => ({ on: false, expr: "", init: ["0", "0"] });
export const emptySeq = (): SeqDoc => ({
  tab: "recursive",
  rtype: 0,
  rec: [{ ...blankRow(), on: true }, blankRow(), blankRow()],
  exp: [{ ...blankRow(), on: true }, blankRow(), blankRow()],
  row: 0,
  part: "expr",
  fresh: false,
  start: "1",
  end: "5",
  tkind: 0,
  sigma: false,
  focus: "editor",
  full: null,
  swapped: false,
  sel: null,
  made: false,
  tscroll: 0,
  graph: "off",
  win: DEFAULT_SEQ_WIN,
  winAuto: true,
  tr: null,
  web: 0,
  link: false,
});

export function loadSeq(): SeqDoc {
  try {
    const raw = localStorage.getItem(SEQ_STORAGE_KEY);
    if (!raw) return emptySeq();
    const d = JSON.parse(raw) as SeqDoc;
    if (!Array.isArray(d.rec) || !Array.isArray(d.exp)) return emptySeq();
    return { ...emptySeq(), ...d };
  } catch {
    return emptySeq();
  }
}
export function saveSeq(d: SeqDoc): void {
  try {
    localStorage.setItem(SEQ_STORAGE_KEY, JSON.stringify(d));
  } catch {
    /* private window or full */
  }
}

// ---------------------------------------------------------------------------------------------------- expressions

/**
 * An expression is plain text with term tokens in brackets: [a:0] is a_n, [a:1] a_(n+1), [a:2] a_(n+2), [aE] is a_nE.
 * A token deletes as one unit.
 */
export const termToken = (name: SeqName | "n", off: 0 | 1 | 2 | "E"): string => (name === "n" ? "n" : off === "E" ? `[${name}E]` : `[${name}:${off}]`);
export const dropLast = (s: string): string => (s.endsWith("]") && s.lastIndexOf("[") >= 0 ? s.slice(0, s.lastIndexOf("[")) : s.slice(0, -1));

type Tok = { t: "num"; v: number } | { t: "op"; v: string } | { t: "n" } | { t: "term"; name: SeqName; off: number | "E" } | { t: "fn"; v: string } | { t: "const"; v: number };
const FNS: Record<string, (x: number) => number> = {
  sqrt: Math.sqrt, "√": Math.sqrt, abs: Math.abs, sin: Math.sin, cos: Math.cos, tan: Math.tan, ln: Math.log, log: Math.log10, exp: Math.exp,
};

function tokenize(src: string): Tok[] | null {
  const out: Tok[] = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i]!;
    if (/\s/.test(c)) {
      i++;
    } else if (c === "[") {
      const m = /^\[([abc])(?::([012])|E)\]/.exec(src.slice(i));
      if (!m) return null;
      out.push({ t: "term", name: m[1] as SeqName, off: m[2] === undefined ? "E" : Number(m[2]) });
      i += m[0].length;
    } else if (/[0-9.]/.test(c)) {
      const m = /^(\d+\.?\d*|\.\d+)(ᴇ[+-]?\d+)?/.exec(src.slice(i));
      if (!m) return null;
      out.push({ t: "num", v: Number(m[0].replace("ᴇ", "e")) });
      i += m[0].length;
    } else if (c === "n") {
      out.push({ t: "n" });
      i++;
    } else if (c === "π") {
      out.push({ t: "const", v: Math.PI });
      i++;
    } else if (c === "e" && !/^[a-z]/.test(src[i + 1] ?? "")) {
      out.push({ t: "const", v: Math.E });
      i++;
    } else if (/[a-z√]/.test(c)) {
      const m = /^([a-z]+|√)/.exec(src.slice(i))!;
      if (!(m[0] in FNS)) return null;
      out.push({ t: "fn", v: m[0] });
      i += m[0].length;
    } else if ("+-×÷*/·^()".includes(c)) {
      out.push({ t: "op", v: c === "×" || c === "·" ? "*" : c === "÷" ? "/" : c });
      i++;
    } else if (c === "−") {
      out.push({ t: "op", v: "-" });
      i++;
    } else return null;
  }
  return out;
}

/** Does this text read as an expression at all? (Used to keep a bad line from drawing a table.) */
export const readable = (src: string): boolean => {
  const t = tokenize(src);
  if (!t) return false;
  try {
    parseExpr(t, () => 1, () => 1);
    return true;
  } catch {
    return false;
  }
};

type NumFn = (name: SeqName, off: number | "E") => number;
function parseExpr(toks: Tok[], nv: () => number, term: NumFn): number {
  let i = 0;
  const peek = () => toks[i];
  const isOp = (v: string) => peek()?.t === "op" && (peek() as { v: string }).v === v;
  const startsValue = () => {
    const k = peek();
    return !!k && (k.t === "num" || k.t === "n" || k.t === "term" || k.t === "fn" || k.t === "const" || (k.t === "op" && k.v === "("));
  };
  const atom = (): number => {
    const k = toks[i++];
    if (!k) throw new Error("end");
    if (k.t === "num" || k.t === "const") return k.v;
    if (k.t === "n") return nv();
    if (k.t === "term") return term(k.name, k.off);
    if (k.t === "fn") {
      if (!isOp("(")) throw new Error("fn");
      i++;
      const v = sum();
      if (!isOp(")")) throw new Error("paren");
      i++;
      return FNS[k.v]!(v);
    }
    if (k.t === "op" && k.v === "(") {
      const v = sum();
      if (!isOp(")")) throw new Error("paren");
      i++;
      return v;
    }
    throw new Error("atom");
  };
  const unary = (): number => {
    if (isOp("-")) {
      i++;
      return -unary();
    }
    if (isOp("+")) {
      i++;
      return unary();
    }
    return power();
  };
  const power = (): number => {
    const b = atom();
    if (isOp("^")) {
      i++;
      return b ** unary();
    }
    return b;
  };
  const prod = (): number => {
    let v = unary();
    for (;;) {
      if (isOp("*")) {
        i++;
        v *= unary();
      } else if (isOp("/")) {
        i++;
        v /= unary();
      } else if (startsValue()) v *= unary(); // 0.5(n^2+n), 2n
      else return v;
    }
  };
  const sum = (): number => {
    let v = prod();
    while (isOp("+") || isOp("-")) {
      const plus = (toks[i++] as { v: string }).v === "+";
      const r = prod();
      v = plus ? v + r : v - r;
    }
    return v;
  };
  const v = sum();
  if (i !== toks.length) throw new Error("trailing");
  return v;
}

// ---------------------------------------------------------------------------------------------------- the table

export const rowsOf = (d: SeqDoc): SeqRow[] => (d.tab === "recursive" ? d.rec : d.exp);

/** One sequence's terms by index, calculated on demand; NaN where the term is not defined. */
export function termFn(d: SeqDoc): (name: SeqName, idx: number) => number {
  const rows = rowsOf(d);
  const memo = new Map<string, number>();
  const busy = new Set<string>();
  const t = RTYPES[d.rtype]!;
  const get = (name: SeqName, idx: number): number => {
    const key = `${name}${idx}`;
    const hit = memo.get(key);
    if (hit !== undefined) return hit;
    if (busy.has(key)) return NaN;
    busy.add(key);
    let v = NaN;
    const row = rows[SEQ_NAMES.indexOf(name)]!;
    const toks = tokenize(row.expr);
    try {
      if (d.tab === "explicit") {
        if (toks && toks.length) v = parseExpr(toks, () => idx, (nm, off) => (off === "E" ? get(nm, idx) : NaN));
      } else if (Number.isInteger(idx)) {
        const first = t.first;
        const initIdx = (k: number) => first + k;
        const init = [evalNumber(row.init[0]), evalNumber(row.init[1])];
        const k = idx - first;
        if (k >= 0 && k < t.order) v = init[k] ?? NaN;
        else if (k >= t.order && toks && toks.length) {
          const n = idx - t.order; // the formula gives a(n+order)
          v = parseExpr(toks, () => n, (nm, off) => (off === "E" ? NaN : get(nm, n + (off as number))));
        }
        void initIdx;
      }
    } catch {
      v = NaN;
    }
    busy.delete(key);
    memo.set(key, v);
    return v;
  };
  return get;
}

export type SeqTable = { heads: { text: string; seq?: SeqName; kind: "n" | "an" | "dfrn" | "quot" | "sum" | "sigma" }[]; rows: (number | null)[][] };

/** The generated table, or null when Table Input has not been used. */
export function buildTable(d: SeqDoc): SeqTable | null {
  if (!d.made) return null;
  const a = evalNumber(d.start);
  const b = evalNumber(d.end);
  if (a === undefined || b === undefined || b < a || !Number.isInteger(a) || !Number.isInteger(b)) return { heads: [{ text: "n", kind: "n" }], rows: [] };
  const rows = rowsOf(d);
  const get = termFn(d);
  const on = SEQ_NAMES.filter((nm, i) => rows[i]!.on && rows[i]!.expr.trim() !== "");
  const heads: SeqTable["heads"] = [{ text: "n", kind: "n" }];
  const extra = d.tkind === 1 ? ["dfrn"] : d.tkind === 2 ? ["quot"] : d.tkind === 3 ? ["dfrn", "quot"] : d.tkind === 4 ? ["sum"] : [];
  for (const nm of on) {
    heads.push({ text: d.tab === "explicit" ? `${nm}E` : nm, seq: nm, kind: "an" });
    for (const e of extra) heads.push({ text: e === "dfrn" ? "Dfrn" : e === "quot" ? "Quot" : "Sum", seq: nm, kind: e as "dfrn" | "quot" | "sum" });
    if (d.sigma) heads.push({ text: `Σ${nm}`, seq: nm, kind: "sigma" });
  }
  const out: (number | null)[][] = [];
  const total: Record<string, number> = {};
  // the running total starts at the first defined term, so a recursive table that starts later still counts the earlier terms
  const from = d.tab === "recursive" ? RTYPES[d.rtype]!.first : a;
  for (const nm of on) {
    total[nm] = 0;
    for (let k = from; k < a; k++) {
      const x = get(nm, k);
      if (Number.isFinite(x)) total[nm] += x;
    }
  }
  for (let n = a; n <= Math.min(b, a + 998); n++) {
    const r: (number | null)[] = [n];
    for (const h of heads.slice(1)) {
      const nm = h.seq!;
      const v = get(nm, n);
      const prev = get(nm, n - 1);
      const fin = (x: number) => (Number.isFinite(x) ? x : null);
      if (h.kind === "an") r.push(fin(v));
      else if (h.kind === "dfrn") r.push(fin(v - prev));
      else if (h.kind === "quot") r.push(fin(d.tkind === 3 ? (v - prev) / (prev - get(nm, n - 2)) : v / prev));
      else if (h.kind === "sum") r.push(fin(v + prev));
      else {
        if (Number.isFinite(v)) total[nm] = (total[nm] ?? 0) + v;
        r.push(Number.isFinite(v) ? total[nm]! : null);
      }
    }
    out.push(r);
  }
  return { heads, rows: out };
}

/** 14 significant digits, no trailing zeros. */
export const seqNum = (v: number | null): string => (v === null ? "Undefined" : String(Number(v.toPrecision(14))));

/** A table cell: the exact value when it fits six characters, otherwise rounded to fill them (zeros kept). */
export function cellText(v: number | null): string {
  if (v === null) return "Undefined";
  const full = seqNum(v);
  if (full.length <= 6 || /e/i.test(full)) return full;
  const int = Math.trunc(Math.abs(v)).toString().length + (v < 0 ? 1 : 0);
  const dec = Math.max(0, 6 - int - 1);
  return v.toFixed(dec);
}

/** A recursion's formula as a function of the previous term (cobweb), with its first term; null when the line is not an a(n+1) recursion. */
export function recurFn(d: SeqDoc, name: SeqName): { f: (x: number) => number; x0: number; first: number } | null {
  const t = RTYPES[d.rtype]!;
  if (d.tab !== "recursive" || t.order !== 1) return null;
  const row = d.rec[SEQ_NAMES.indexOf(name)]!;
  const toks = tokenize(row.expr);
  const x0 = evalNumber(row.init[0]);
  if (!toks || !toks.length || x0 === undefined) return null;
  const f = (x: number): number => {
    try {
      return parseExpr(toks, () => t.first, (nm, off) => (nm === name && off === 0 ? x : NaN));
    } catch {
      return NaN;
    }
  };
  return { f, x0, first: t.first };
}
