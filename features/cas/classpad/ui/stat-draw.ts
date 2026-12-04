import { classpadColors as C } from "@/shared/lib/tokens";
import { fmtCoord } from "./graph-core";
import { CURVE_COLOURS } from "./graph-draw";
import type { DrawItem, View } from "./stat-run";
import type { Mark } from "../state/stat-doc";

/** Canvas drawing of the statistical graphs, in device pixels (one canvas pixel is one screen unit). */

export type Pix = { px: (x: number) => number; py: (y: number) => number; ux: (p: number) => number; uy: (p: number) => number; w: number; h: number };
export function pixMap(v: View, w: number, h: number): Pix {
  const kx = (w - 1) / (v.xmax - v.xmin);
  const ky = (h - 1) / (v.ymax - v.ymin);
  return { px: (x) => (x - v.xmin) * kx, py: (y) => h - 1 - (y - v.ymin) * ky, ux: (p) => v.xmin + p / kx, uy: (y) => v.ymin + (h - 1 - y) / ky, w, h };
}

/** Where the box plot sits (rows from the top of the drawing area) and where the x axis falls on it. */
export const BOX_Y = 15;
export const BOX_AXIS = 91;

/** A trace stop: the pixel position and the readout. */
export type Stop = { x: number; y: number; ro: string[] };

/** The checkerboard the filled shapes use. */
function hatch(colour: string): CanvasPattern | string {
  const c = document.createElement("canvas");
  c.width = 2;
  c.height = 2;
  const x = c.getContext("2d");
  if (!x) return colour;
  x.fillStyle = colour;
  x.fillRect(1, 0, 1, 1);
  x.fillRect(0, 1, 1, 1);
  return x.createPattern(c, "repeat") ?? colour;
}

function mark(ctx: CanvasRenderingContext2D, m: Mark, x: number, y: number, colour: string) {
  const cx = Math.round(x);
  const cy = Math.round(y);
  ctx.fillStyle = colour;
  ctx.strokeStyle = colour;
  ctx.lineWidth = 1;
  switch (m) {
    case "square":
      ctx.strokeRect(cx - 2 + 0.5, cy - 2 + 0.5, 4, 4);
      break;
    case "cross":
      for (let k = -2; k <= 2; k++) {
        ctx.fillRect(cx + k, cy + k, 1, 1);
        ctx.fillRect(cx + k, cy - k, 1, 1);
      }
      break;
    case "large dot":
      ctx.fillRect(cx - 1, cy - 1, 3, 3);
      break;
    default:
      ctx.fillRect(cx, cy, 1, 1);
  }
}

/** The hollow plus the trace cursor is. */
export function drawCursor(ctx: CanvasRenderingContext2D, x: number, y: number) {
  const cx = Math.round(x);
  const cy = Math.round(y);
  ctx.fillStyle = C.classpadCurve4;
  ctx.fillRect(cx - 5, cy - 1, 11, 3);
  ctx.fillRect(cx - 1, cy - 5, 3, 11);
  ctx.fillStyle = C.classpadScreen;
  ctx.fillRect(cx - 4, cy, 9, 1);
  ctx.fillRect(cx, cy - 4, 1, 9);
}

export type Layer = { items: DrawItem[]; grid?: boolean; axisY?: number };

/** Draw every item of one window onto the canvas. Returns the trace stops of each item, in order. */
export function drawStat(ctx: CanvasRenderingContext2D, items: DrawItem[], view: View, w: number, h: number, o: { grid?: boolean } = {}): Stop[][] {
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = C.classpadScreen;
  ctx.fillRect(0, 0, w, h);
  const boxOnly = items.length > 0 && items.every((it) => it.k === "box");
  const m = pixMap(view, w, h);
  const stops: Stop[][] = [];
  if (o.grid) {
    ctx.fillStyle = C.classpadGrid;
    const span = view.xmax - view.xmin;
    const step = 10 ** Math.floor(Math.log10(span / 8));
    for (let x = Math.ceil(view.xmin / step) * step; x <= view.xmax; x += step) ctx.fillRect(Math.round(m.px(x)), 0, 1, h);
    const ys = (view.ymax - view.ymin) / 6;
    const ystep = 10 ** Math.floor(Math.log10(ys));
    for (let y = Math.ceil(view.ymin / ystep) * ystep; y <= view.ymax; y += ystep) ctx.fillRect(0, Math.round(m.py(y)), w, 1);
  }
  // the x axis: a rule with a tick every 5 pixels, at y=0 when the window holds it
  const ay = boxOnly ? BOX_AXIS : view.ymin <= 0 && view.ymax >= 0 ? Math.round(m.py(0)) : h - 3;
  ctx.fillStyle = C.classpadInk;
  ctx.fillRect(0, ay, w, 1);
  for (let x = 2; x < w; x += 5) ctx.fillRect(x, ay - 3, 1, 3);
  for (let y = ay % 19; y < h; y += 19) if (Math.abs(y - ay) > 2) ctx.fillRect(2, y, 3, 1);

  items.forEach((it) => {
    const col = CURVE_COLOURS[it.colour % 5]!;
    if (it.k === "hist") {
      const pat = hatch(col);
      const s: Stop[] = [];
      for (const b of it.bars) {
        const x0 = Math.round(m.px(b.lo));
        const x1 = Math.round(m.px(b.hi));
        const y1 = Math.round(m.py(b.fc));
        if (!it.broken && b.fc > 0) {
          ctx.fillStyle = pat;
          ctx.fillRect(x0, y1, x1 - x0, ay - y1);
          ctx.fillStyle = C.classpadInk;
          ctx.fillRect(x0, y1, x1 - x0 + 1, 1);
          ctx.fillRect(x0, y1, 1, ay - y1);
          ctx.fillRect(x1, y1, 1, ay - y1);
        }
        s.push({ x: x0, y: y1, ro: [`xc=${fmt(b.xc)}`, `Fc=${fmt(b.fc)}`] });
      }
      if (it.broken) {
        ctx.strokeStyle = col;
        ctx.lineWidth = 1;
        ctx.beginPath();
        it.bars.forEach((b, k) => {
          const x = m.px((b.lo + b.hi) / 2);
          const y = m.py(b.fc);
          if (k === 0) ctx.moveTo(x + 0.5, y + 0.5);
          else ctx.lineTo(x + 0.5, y + 0.5);
        });
        ctx.stroke();
      }
      stops.push(s);
    } else if (it.k === "box") {
      const b = it.box;
      const x = (v: number) => Math.round(m.px(v));
      const y0 = BOX_Y - 5;
      const y1 = BOX_Y + 5;
      ctx.fillStyle = hatch(col);
      ctx.fillRect(x(b.q1), y0, x(b.q3) - x(b.q1), y1 - y0);
      ctx.fillStyle = C.classpadInk;
      ctx.fillRect(x(b.q1), y0, x(b.q3) - x(b.q1) + 1, 1);
      ctx.fillRect(x(b.q1), y1, x(b.q3) - x(b.q1) + 1, 1);
      ctx.fillRect(x(b.q1), y0, 1, y1 - y0 + 1);
      ctx.fillRect(x(b.q3), y0, 1, y1 - y0 + 1);
      ctx.fillRect(x(b.med), y0, 1, y1 - y0 + 1);
      ctx.fillRect(x(b.whiskerLow), BOX_Y, x(b.q1) - x(b.whiskerLow), 1);
      ctx.fillRect(x(b.q3), BOX_Y, x(b.whiskerHigh) - x(b.q3), 1);
      ctx.fillRect(x(b.whiskerLow), BOX_Y - 4, 1, 9);
      ctx.fillRect(x(b.whiskerHigh), BOX_Y - 4, 1, 9);
      for (const v of b.outliers) ctx.strokeRect(x(v) - 1.5, BOX_Y - 1.5, 3, 3);
      stops.push(b.trace.map((t) => ({ x: x(t.value), y: BOX_Y, ro: [`${t.label}=${fmt(t.value)}`] })));
    } else if (it.k === "scatter") {
      if (it.join) {
        ctx.strokeStyle = col;
        ctx.lineWidth = 1;
        ctx.beginPath();
        it.pts.forEach((p, k) => (k ? ctx.lineTo(m.px(p.x) + 0.5, m.py(p.y) + 0.5) : ctx.moveTo(m.px(p.x) + 0.5, m.py(p.y) + 0.5)));
        ctx.stroke();
      }
      it.pts.forEach((p) => mark(ctx, it.mark, m.px(p.x), m.py(p.y), col));
      stops.push(it.pts.map((p) => ({ x: m.px(p.x), y: m.py(p.y), ro: [`xc=${fmt(p.x)}`, `yc=${fmt(p.y)}`] })));
    } else if (it.k === "npp") {
      it.pts.forEach((p) => mark(ctx, it.mark, m.px(p.z), m.py(p.x), col));
      stops.push(it.pts.map((p) => ({ x: m.px(p.z), y: m.py(p.x), ro: [`xc=${fmt(p.z)}`, `yc=${fmt(p.x)}`] })));
    } else {
      ctx.strokeStyle = col;
      ctx.lineWidth = it.model ? 2 : 1;
      ctx.beginPath();
      let pen = false;
      for (const p of it.pts) {
        const x = m.px(p.x);
        const y = m.py(p.y);
        if (!Number.isFinite(y) || y < -h || y > 2 * h) {
          pen = false;
          continue;
        }
        if (pen) ctx.lineTo(x + 0.5, y + 0.5);
        else ctx.moveTo(x + 0.5, y + 0.5);
        pen = true;
      }
      ctx.stroke();
      stops.push([]);
    }
  });
  return stops;
}

/** The readout number: as many decimals as fit in nine characters (47.54453, 61.193065), as Graph & Table's. */
const fmt = (v: number): string => fmtCoord(v, 9);
export { fmt as fmtStat };
