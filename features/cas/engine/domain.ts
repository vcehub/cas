// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 the Axiom contributors (https://github.com/notnooob/axiom), from which this file was taken.
// Part of the /cas calculator: https://github.com/vcehub/cas
/**
 * domain(): the handheld's answer, written from Giac's. Giac gives x for
 * "every real", x>=0 for a half-line and [x<=-2,x>=2] for two pieces; the
 * handheld always writes the interval out in full (−∞<x<∞, 0≤x<∞,
 * −∞<x≤−2 or 2≤x<∞), puts the points left out first (x≠0 and −1≤x<∞), and
 * joins two pieces that only meet at a point left out into one (x≠0, not
 * x<0 or x>0). A periodic function's domain is written for every period with
 * the problem's n constants: x≠(2·n1−1)·π/2 for tan(x).
 *
 * Pure: evaluate.ts asks Giac and hands the text here.
 */

/** An end of a piece: Giac's text for it and its value (NaN when it has a parameter in it). */
export type End = { v: string; n: number; closed: boolean };
export type Hole = { v: string; n: number };
export type Part = { lo: End | null; hi: End | null; holes: Hole[] };

/** s split at sep where no bracket is open. */
export function splitTop(s: string, sep: string): string[] {
  const out: string[] = [];
  let d = 0;
  let start = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === "(" || c === "[") d++;
    else if (c === ")" || c === "]") d--;
    else if (d === 0 && s.startsWith(sep, i)) {
      out.push(s.slice(start, i));
      start = i + sep.length;
    }
  }
  out.push(s.slice(start));
  return out.map((p) => p.trim());
}

/** Outer brackets that close at the last character taken off: ((x>=-2) and (x<=2)), [x<0,x>0]. */
export function bare(s: string): string {
  let r = s.trim();
  const wrapped = (t: string): boolean => {
    let d = 0;
    for (let i = 0; i < t.length; i++) {
      if (t[i] === "(" || t[i] === "[") d++;
      else if (t[i] === ")" || t[i] === "]") d--;
      if (d === 0) return i > 0 && i === t.length - 1;
    }
    return false;
  };
  while (wrapped(r)) r = r.slice(1, -1).trim();
  return r;
}

/**
 * Giac's domain() answer as pieces, each a conjunction of bounds and points
 * left out. "all" for every real (Giac answers the variable itself), [] for
 * none, null for something else (a condition that isn't a bound on X).
 */
export function readDomain(raw: string, X: string): { atoms: { op: string; v: string }[] }[] | "all" | null {
  const text = raw.trim();
  if (text === X) return "all";
  if (/^\[\s*\]$/.test(text) || text === "false") return [];
  const name = X.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const xFirst = new RegExp(`^${name}(>=|<=|<>|>|<)(.+)$`);
  const xLast = new RegExp(`^(.+?)(>=|<=|<>|>|<)${name}$`);
  const flip: Record<string, string> = { ">": "<", "<": ">", ">=": "<=", "<=": ">=", "<>": "<>" };
  // A list is a union; a single answer is one piece.
  const list = text.startsWith("[") ? splitTop(text.slice(1, -1), ",") : [text];
  const out: { atoms: { op: string; v: string }[] }[] = [];
  for (const piece of list) {
    const atoms: { op: string; v: string }[] = [];
    const inner = bare(piece);
    if (inner === X) {
      out.push({ atoms });
      continue;
    }
    for (const atom of splitTop(inner, " and ").map(bare)) {
      const m = xFirst.exec(atom);
      const r = m ? null : xLast.exec(atom);
      if (!m && !r) return null;
      atoms.push(m ? { op: m[1]!, v: bare(m[2]!) } : { op: flip[r![2]!]!, v: bare(r![1]!) });
    }
    out.push({ atoms });
  }
  return out;
}

/**
 * Bounds and points left out, with their values, into pieces: the tighter
 * end wins, a point left out at a closed end opens it (x≥−3 and x≠−3 is
 * −3<x), a point outside its piece goes, and two pieces that meet at a
 * point both leave out become one with that point left out.
 */
export function toParts(atoms: { op: string; v: string; n: number }[][]): Part[] {
  const parts: Part[] = [];
  for (const list of atoms) {
    let lo: End | null = null;
    let hi: End | null = null;
    const holes: Hole[] = [];
    for (const a of list) {
      const closed = a.op === ">=" || a.op === "<=";
      if (a.op === "<>") holes.push({ v: a.v, n: a.n });
      else if (a.op[0] === ">") {
        if (!lo || a.n > lo.n || (a.n === lo.n && !closed)) lo = { v: a.v, n: a.n, closed };
      } else if (!hi || a.n < hi.n || (a.n === hi.n && !closed)) hi = { v: a.v, n: a.n, closed };
    }
    if (lo && holes.some((h) => h.n === lo!.n)) lo = { ...lo, closed: false };
    if (hi && holes.some((h) => h.n === hi!.n)) hi = { ...hi, closed: false };
    const inside = holes.filter((h) => Number.isNaN(h.n) || ((!lo || h.n > lo.n || Number.isNaN(lo.n)) && (!hi || h.n < hi.n || Number.isNaN(hi.n))));
    const unique = [...new Map(inside.map((h) => [h.v, h])).values()];
    parts.push({ lo, hi, holes: unique });
  }
  const loOf = (p: Part) => (p.lo ? p.lo.n : -Infinity);
  if (parts.every((p) => !Number.isNaN(loOf(p)))) parts.sort((p, q) => loOf(p) - loOf(q));
  const merged: Part[] = [];
  for (const p of parts) {
    const last = merged[merged.length - 1];
    if (last && last.hi && p.lo && !last.hi.closed && !p.lo.closed && last.hi.n === p.lo.n && !Number.isNaN(p.lo.n)) {
      merged[merged.length - 1] = { lo: last.lo, hi: p.hi, holes: [...last.holes, { v: p.lo.v, n: p.lo.n }, ...p.holes] };
    } else merged.push(p);
  }
  for (const p of merged) if (p.holes.every((h) => !Number.isNaN(h.n))) p.holes.sort((a, b) => a.n - b.n);
  return merged;
}

/** A multiple of π as a fraction p/q (q > 0, in lowest terms). */
export type PiFrac = { p: number; q: number };

const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));
export const frac = (p: number, q: number): PiFrac => {
  const g = gcd(p, q) || 1;
  const s = q < 0 ? -1 : 1;
  return { p: (s * p) / g, q: (s * q) / g };
};
const sub = (a: PiFrac, b: PiFrac) => frac(a.p * b.q - b.p * a.q, a.q * b.q);
const times = (a: PiFrac, k: number) => frac(a.p * k, a.q);

/** c moved by whole periods into (−P, 0], as the handheld picks it: tan's poles are (2n−1)π/2, not (2n+1)π/2. */
export function intoPeriod(c: PiFrac, P: PiFrac): PiFrac {
  const k = Math.ceil((c.p * P.q) / (c.q * P.p) - 1e-12);
  return sub(c, times(P, k));
}

/** n·P + c as the handheld writes a family of points: n·π, (2·n−1)·π/2, (4·n−1)·π/4. */
export function familyText(n: string, P: PiFrac, c: PiFrac): string {
  if (c.p === 0) {
    const k = P.p === 1 ? `${n}*π` : `${P.p}*${n}*π`;
    return P.q === 1 ? k : `${k}/${P.q}`;
  }
  const L = (P.q * c.q) / gcd(P.q, c.q);
  const A = (P.p * L) / P.q;
  const B = (c.p * L) / c.q;
  const inner = `${A === 1 ? n : `${A}*${n}`}${B < 0 ? "-" : "+"}${Math.abs(B)}`;
  return L === 1 ? `(${inner})*π` : `(${inner})*π/${L}`;
}

/** n·P + c as an end of an interval, as the handheld writes one: 2·n·π, 2·n·π+π. */
export function endText(n: string, P: PiFrac, c: PiFrac): string {
  const head = P.q === 1 ? (P.p === 1 ? `${n}*π` : `${P.p}*${n}*π`) : P.p === 1 ? `${n}*π/${P.q}` : `${P.p}*${n}*π/${P.q}`;
  if (c.p === 0) return head;
  const m = Math.abs(c.p);
  const tail = (m === 1 ? "π" : `${m}*π`) + (c.q === 1 ? "" : `/${c.q}`);
  return `${head}${c.p < 0 ? "-" : "+"}${tail}`;
}
