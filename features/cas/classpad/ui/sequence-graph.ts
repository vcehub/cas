import { evalNumber } from "../state/financial-doc";
import { DEFAULT_WIN } from "../state/graph-doc";
import { buildTable, recurFn, rowsOf, SEQ_NAMES, termFn, type SeqDoc, type SeqName, type SeqTable, type SeqWin } from "../state/sequence-doc";
import { mapper, niceScale, type Map2 } from "./graph-core";

/** Pure maths for the Sequence graph window: the points to draw, the cobweb path, the automatic window. No React. */

/** The sequences the table shows, in order, with their colour index (a, b, c take the first three line colours). */
export const activeSeqs = (d: SeqDoc): SeqName[] => {
  const rows = rowsOf(d);
  return SEQ_NAMES.filter((_, i) => rows[i]!.on && rows[i]!.expr.trim() !== "");
};
export const seqColour = (nm: SeqName): number => SEQ_NAMES.indexOf(nm);

export type Series = { name: SeqName; colour: number; pts: [number, number][] };

/** The table's terms as points (n, a_n); terms the table shows as Undefined are left out. */
export function seriesOf(d: SeqDoc): Series[] {
  const a = evalNumber(d.start);
  const b = evalNumber(d.end);
  if (a === undefined || b === undefined || !Number.isInteger(a) || !Number.isInteger(b) || b < a) return [];
  const get = termFn(d);
  return activeSeqs(d).map((nm) => {
    const pts: [number, number][] = [];
    for (let n = a; n <= Math.min(b, a + 998); n++) {
      const v = get(nm, n);
      if (Number.isFinite(v)) pts.push([n, v]);
    }
    return { name: nm, colour: seqColour(nm), pts };
  });
}

export const toVWin = (w: SeqWin) => ({ ...DEFAULT_WIN, ...w });
export const mapperFor = (w: SeqWin, h: number): Map2 => mapper(toVWin(w), h);

// ---------------------------------------------------------------------------------------------------- cobweb

export type Web = { name: SeqName; f: (x: number) => number; pts: [number, number][]; first: number };

/** Why a cobweb cannot be drawn, or null when it can. */
export function webProblem(d: SeqDoc): string | null {
  const nm = activeSeqs(d)[0];
  if (!nm || !recurFn(d, nm)) return "A cobweb needs an a(n+1) recursion with its first term, on the Recursive tab.";
  return null;
}

/** The web after `steps` segments: up (or down) to the curve, across to the line y = x, and so on. */
export function webOf(d: SeqDoc, steps: number): Web | null {
  const nm = activeSeqs(d)[0];
  const r = nm ? recurFn(d, nm) : null;
  if (!nm || !r) return null;
  const pts: [number, number][] = [[r.x0, 0]];
  let x = r.x0;
  for (let s = 1; s <= Math.min(steps, 400); s++) {
    if (s % 2) {
      pts.push([x, r.f(x)]);
    } else {
      const y = pts[pts.length - 1]![1];
      pts.push([y, y]);
      x = y;
    }
  }
  return { name: nm, f: r.f, pts, first: r.first };
}

// ---------------------------------------------------------------------------------------------------- windows

const span = (lo: number, hi: number, below = 0.1, above = 0.1): [number, number] => {
  if (!(hi > lo)) return [lo - 1, hi + 1];
  return [lo - (hi - lo) * below, hi + (hi - lo) * above];
};

/** A window that fits the drawing: the table's range of n and the terms (graph), or the orbit of the first term (cobweb). */
export function autoWindow(d: SeqDoc, kind: SeqDoc["graph"]): SeqWin {
  if (kind === "cobweb") {
    const w = webOf(d, 24);
    const vals = (w?.pts ?? []).flatMap(([x, y]) => [x, y]).filter((v) => Number.isFinite(v) && Math.abs(v) < 1e9);
    const [lo, hi] = span(Math.min(0, ...vals), Math.max(0, ...vals));
    const s = niceScale(hi - lo);
    return { xmin: lo, xmax: hi, xscl: s, ymin: lo, ymax: hi, yscl: s };
  }
  const a = evalNumber(d.start) ?? 1;
  const b = evalNumber(d.end) ?? a + 4;
  const ys = seriesOf(d).flatMap((s) => s.pts.map((p) => p[1])).filter((v) => Math.abs(v) < 1e12);
  const xpad = Math.max(1, (b - a) * 0.1);
  const [ylo, yhi] = span(Math.min(0, ...ys), Math.max(0, ...ys), 0.2, 0.08);
  return { xmin: a - xpad, xmax: b + xpad, xscl: Math.max(1, niceScale(b - a + 2 * xpad)), ymin: ylo, ymax: yhi, yscl: niceScale(yhi - ylo) };
}

export function zoomWin(w: SeqWin, out: boolean): SeqWin {
  const f = out ? 2 : 0.5;
  const cx = (w.xmin + w.xmax) / 2;
  const cy = (w.ymin + w.ymax) / 2;
  const hx = ((w.xmax - w.xmin) / 2) * f;
  const hy = ((w.ymax - w.ymin) / 2) * f;
  return { ...w, xmin: cx - hx, xmax: cx + hx, ymin: cy - hy, ymax: cy + hy };
}

// ---------------------------------------------------------------------------------------------------- trace and link

/** The pointer for a trace at term n of a sequence, or null when that term is not defined. */
export function tracePoint(d: SeqDoc, nm: SeqName, n: number): [number, number] | null {
  const v = termFn(d)(nm, n);
  return Number.isFinite(v) ? [n, v] : null;
}

/** The first term of the first sequence the graph shows: where a new trace starts. */
export function traceStart(d: SeqDoc): { seq: SeqName; n: number } | null {
  const s = seriesOf(d).find((x) => x.pts.length);
  return s ? { seq: s.name, n: s.pts[0]![0] } : null;
}

/** Move a trace one term along its sequence (skipping undefined terms) or to the next sequence. */
export function traceStep(d: SeqDoc, cur: { seq: SeqName; n: number }, dir: "left" | "right" | "up" | "down"): { seq: SeqName; n: number } {
  const all = seriesOf(d).filter((s) => s.pts.length);
  const mine = all.find((s) => s.name === cur.seq);
  if (!mine) return cur;
  if (dir === "left" || dir === "right") {
    const at = mine.pts.findIndex((p) => p[0] === cur.n);
    const to = mine.pts[Math.min(mine.pts.length - 1, Math.max(0, (at < 0 ? 0 : at) + (dir === "right" ? 1 : -1)))]!;
    return { seq: cur.seq, n: to[0] };
  }
  const k = all.indexOf(mine);
  const next = all[(k + (dir === "up" ? -1 : 1) + all.length) % all.length]!;
  const near = next.pts.reduce((best, p) => (Math.abs(p[0] - cur.n) < Math.abs(best[0] - cur.n) ? p : best), next.pts[0]!);
  return { seq: next.name, n: near[0] };
}

/** Where link trace puts the pointer: the point of the selected table cell, never for column n. */
export function linkPoint(table: SeqTable | null, sel: [number, number] | null): { seq: SeqName; n: number; y: number } | null {
  if (!table || !sel || sel[1] === 0) return null;
  const row = table.rows[sel[0]];
  const h = table.heads[sel[1]];
  const y = row?.[sel[1]];
  if (!row || !h?.seq || y === null || y === undefined) return null;
  return { seq: h.seq, n: row[0] as number, y };
}

/** The same table the table pane shows, so the graph never draws a term the table does not. */
export const tableOf = (d: SeqDoc): SeqTable | null => buildTable(d);
