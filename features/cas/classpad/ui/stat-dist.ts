import { classpadColors as C } from "@/shared/lib/tokens";
import { distribution, normPdf, type DistKind, type StatResult } from "../engine/stat-calc";
import { CURVE_COLOURS } from "./graph-draw";
import { drawCursor, fmtStat, pixMap } from "./stat-draw";

/** The graph a distribution wizard result draws in the upper pane: normal curves (shaded) and the bars of discrete distributions. */

export type DistPlot =
  | { k: "cont"; pdf: (x: number) => number; xmin: number; xmax: number; ymax: number; shade: [number, number][]; mark?: number; ro: string[] }
  | { k: "bars"; bars: { k: number; p: number }[]; xmin: number; xmax: number; ymax: number; hl: number[]; /** Every bar is filled (a PD), not only the highlighted ones. */ all: boolean; ro: string[]; trace: { x: number; p: number }[] };

const BIG = 5e298;
const bound = (v: number) => (v >= BIG ? "∞" : v <= -BIG ? "-∞" : fmtStat(v));

export function distPlot(kind: DistKind, p: Record<string, number | string>, res: StatResult): DistPlot | null {
  const n = (k: string) => Number(p[k]);
  const first = (l: string) => Number(res.lines.find((x) => x.label === l)?.value);
  switch (kind) {
    case "normalPD": {
      const [mu, s, x] = [n("μ"), n("σ"), n("x")];
      return { k: "cont", pdf: (t) => normPdf((t - mu) / s) / s, xmin: mu - 3.7 * s, xmax: mu + 3.7 * s, ymax: (normPdf(0) / s) * 1.1, shade: [], mark: x, ro: [`x=${fmtStat(x)}`, `y=${fmtStat(normPdf((x - mu) / s) / s)}`] };
    }
    case "normalCD": {
      const lo = first("z Low");
      const up = first("z Up");
      return { k: "cont", pdf: normPdf, xmin: -3.7, xmax: 3.7, ymax: normPdf(0) * 1.1, shade: [[Math.max(lo, -3.7), Math.min(up, 3.7)]], ro: [`p=${res.lines[0]!.text}`, `Lower=${bound(lo)}`, `Upper=${bound(up)}`] };
    }
    case "invNormal": {
      const [mu, s] = [n("μ"), n("σ")];
      const x1 = first("x₁InvN");
      const x2 = first("x₂InvN");
      const tail = String(p["Tail setting"]);
      const xmin = mu - 3.7 * s;
      const xmax = mu + 3.7 * s;
      const shade: [number, number][] = tail === "Left" ? [[xmin, x1]] : tail === "Right" ? [[x1, xmax]] : [[x1, x2]];
      return {
        k: "cont", pdf: (t) => normPdf((t - mu) / s) / s, xmin, xmax, ymax: (normPdf(0) / s) * 1.1, shade,
        ro: [Number.isFinite(x2) ? `x1=${res.lines[0]!.text}` : `x1=${res.lines[0]!.text}`, ...(Number.isFinite(x2) ? [`x2=${res.lines[1]!.text}`] : [])],
      };
    }
    case "binomPD": case "binomCD": case "poisPD": case "poisCD": case "geoPD": case "geoCD": case "hyperPD": case "hyperCD": {
      const pd = kind.endsWith("PD");
      const fam = kind.slice(0, -2);
      const pmfOf = (k: number) => Number(distribution((fam + "PD") as DistKind, { ...p, x: k }).lines[0]!.value);
      const top = fam === "binom" ? n("Numtrial") : fam === "hyper" ? Math.min(n("n"), n("M")) : Math.max(12, Math.ceil((pd ? n("x") : n("Upper")) + 5));
      const lo = fam === "geo" ? 1 : 0;
      const bars = Array.from({ length: Math.min(60, top - lo + 1) }, (_, i) => ({ k: lo + i, p: pmfOf(lo + i) }));
      const hl = pd ? [n("x")] : bars.filter((b) => b.k >= n("Lower") && b.k <= n("Upper")).map((b) => b.k);
      const x0 = pd ? n("x") : n("Lower");
      return {
        k: "bars", bars, xmin: lo - 0.08, xmax: lo + bars.length + 0.9, ymax: Math.max(...bars.map((b) => b.p)) * 1.27, hl, all: pd,
        ro: pd ? [`xc=${fmtStat(x0)}`, `Fc=${res.lines[0]!.text}`] : [`xc=${fmtStat(x0)}`, `Fc=${res.lines[0]!.text}`],
        trace: bars.map((b) => ({ x: b.k, p: b.p })),
      };
    }
    default:
      return null;
  }
}

/** Draw a distribution plot with the cyan grid the wizard graphs have. Returns the cursor position in pixels, if any. */
export function drawDist(ctx: CanvasRenderingContext2D, d: DistPlot, w: number, h: number): { x: number; y: number } | null {
  ctx.fillStyle = C.classpadScreen;
  ctx.fillRect(0, 0, w, h);
  const m = pixMap({ xmin: d.xmin, xmax: d.xmax, ymin: -(d.ymax * 31) / (h - 32), ymax: d.ymax }, w, h);
  const y0 = Math.round(m.py(0));
  ctx.fillStyle = C.classpadGrid;
  const span = d.xmax - d.xmin;
  const step = 10 ** Math.floor(Math.log10(span / 6));
  for (let x = Math.ceil(d.xmin / step) * step; x <= d.xmax; x += step) ctx.fillRect(Math.round(m.px(x)), 0, 1, h);
  for (let y = y0; y > 0; y -= 38) ctx.fillRect(0, y - 38, w, 1);
  ctx.fillStyle = C.classpadInk;
  ctx.fillRect(0, y0, w, 1);
  for (let x = 2; x < w; x += 5) ctx.fillRect(x, y0 - 3, 1, 3);
  ctx.fillRect(0, 0, 1, y0);
  const col = CURVE_COLOURS[0]!;
  const pat = document.createElement("canvas");
  pat.width = 2;
  pat.height = 2;
  const pc = pat.getContext("2d")!;
  pc.fillStyle = col;
  pc.fillRect(1, 0, 1, 1);
  pc.fillRect(0, 1, 1, 1);
  const fill = ctx.createPattern(pat, "repeat")!;
  if (d.k === "cont") {
    ctx.fillStyle = fill;
    for (const [a, b] of d.shade) {
      for (let px = Math.round(m.px(a)); px <= Math.round(m.px(b)); px++) {
        const y = Math.round(m.py(d.pdf(m.ux(px))));
        ctx.fillRect(px, y, 1, y0 - y);
      }
    }
    ctx.fillStyle = col;
    let prev = -1;
    for (let px = 0; px < w; px++) {
      const y = Math.round(m.py(d.pdf(m.ux(px))));
      ctx.fillRect(px, y, 1, prev >= 0 ? Math.max(1, Math.abs(y - prev)) : 1);
      prev = y;
    }
    if (d.mark !== undefined) {
      ctx.fillStyle = C.classpadInk;
      const x = Math.round(m.px(d.mark));
      ctx.fillRect(x, Math.round(m.py(d.pdf(d.mark))), 1, y0 - Math.round(m.py(d.pdf(d.mark))));
      const cy = Math.round(m.py(d.pdf(d.mark)));
      drawCursor(ctx, x, cy);
      return { x, y: cy };
    }
    return null;
  }
  let cur: { x: number; y: number } | null = null;
  for (const b of d.bars) {
    const x0 = Math.round(m.px(b.k));
    const x1 = Math.round(m.px(b.k + 1));
    const y1 = Math.round(m.py(b.p));
    ctx.fillStyle = d.all || d.hl.includes(b.k) ? fill : C.classpadScreen;
    ctx.fillRect(x0, y1, x1 - x0, y0 - y1);
    ctx.fillStyle = C.classpadInk;
    ctx.fillRect(x0, y1, x1 - x0 + 1, 1);
    ctx.fillRect(x0, y1, 1, y0 - y1);
    ctx.fillRect(x1, y1, 1, y0 - y1);
    if (b.k === d.hl[0]) cur = { x: Math.round((x0 + x1) / 2), y: y1 };
  }
  if (cur) drawCursor(ctx, cur.x, cur.y);
  return cur;
}

/** The x positions (pixels) and numerals drawn under a distribution plot's axis. */
export function distTicks(d: DistPlot, w: number): { x: number; label: string }[] {
  if (d.k !== "bars") return [];
  const out: { x: number; label: string }[] = [];
  const kx = (w - 1) / (d.xmax - d.xmin);
  const step = d.xmax - d.xmin > 30 ? 5 : 1;
  for (let v = Math.ceil(d.xmin); v <= d.xmax; v++) if (v % step === 0 && v >= 1) out.push({ x: Math.round((v - d.xmin) * kx), label: String(v) });
  return out;
}
