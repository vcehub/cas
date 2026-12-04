import type { Giac } from "../../engine/evaluate";
import { parseNumbers } from "../../graphs/analyze";
import type { ClassPadSettings } from "../engine/settings";
import type { GraphDoc } from "../state/graph-doc";
import { lineColour } from "../state/graph-doc";
import { defineLines, fname } from "./graph-core";
import type { DrawItem } from "./stat-run";

/** Graph Function: the ticked y= lines of the Graph Editor's sheet drawn over a statistical graph, sampled across the stat window. */

export const OVERLAY_DOTS = 309;

export async function overlayCurves(giac: Giac, g: GraphDoc, settings: ClassPadSettings, xmin: number, xmax: number): Promise<DrawItem[]> {
  const sheet = g.sheets[g.sheet];
  if (!sheet) return [];
  const lines = sheet.lines.map((l) => (l.kind === "y" && l.on && l.text.trim() ? l : { ...l, on: false }));
  if (!lines.some((l) => l.on)) return [];
  const ok = await defineLines(giac, lines, settings);
  const out: DrawItem[] = [];
  const dx = (xmax - xmin) / (OVERLAY_DOTS - 1);
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i]!;
    if (!l.on || !ok.has(fname(i))) continue;
    const raw = await giac(`evalf(seq(${fname(i)}(${xmin.toPrecision(15)}+k_*${dx.toPrecision(15)}),k_,0,${OVERLAY_DOTS - 1}))`);
    const ys = parseNumbers(raw);
    const pts = ys.map((y, k) => ({ x: xmin + k * dx, y }));
    out.push({ k: "curve", pts, colour: lineColour(i), fn: i, label: `y${i + 1}=${l.text}` });
  }
  return out;
}

/** The value of a sampled curve at x (straight line between neighbouring samples), or NaN outside it. */
export function curveAt(pts: { x: number; y: number }[], x: number): number {
  if (!pts.length) return NaN;
  const dx = (pts[pts.length - 1]!.x - pts[0]!.x) / Math.max(1, pts.length - 1);
  if (!(dx > 0)) return NaN;
  const t = (x - pts[0]!.x) / dx;
  const k = Math.min(pts.length - 2, Math.max(0, Math.floor(t)));
  const a = pts[k]!;
  const b = pts[k + 1];
  if (!b) return a.y;
  return a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x);
}
