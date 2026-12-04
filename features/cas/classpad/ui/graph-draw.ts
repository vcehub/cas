import { classpadColors as C } from "@/shared/lib/tokens";
import type { GraphFormat, LineKind, Rel, VWin } from "../state/graph-doc";
import { mapper, type Map2, type Samp } from "./graph-core";

/** The line colours, in cycle order. */
export const CURVE_COLOURS = [C.classpadCurve1, C.classpadCurve2, C.classpadCurve3, C.classpadCurve4, C.classpadInk];

/** One drawn line of the sheet, with the numbers behind it. */
export type CurveData = {
  i: number;
  colour: number;
  style: number;
  kind: LineKind;
  rel: Rel;
  /** y= lines: a value per pixel column. x= lines: a value per row, top first. */
  cols?: Samp;
  rows?: Samp;
  /** Polar and parametric curves, and the second function of a ShadeType line. */
  pts?: [number, number][];
  hi?: Samp;
  from?: number;
  to?: number;
};

export type Sketch =
  | { k: "plot"; x: number; y: number }
  | { k: "line"; x1: number; y1: number; x2: number; y2: number }
  | { k: "vline"; x: number }
  | { k: "hline"; y: number }
  | { k: "circle"; x: number; y: number; r: number }
  | { k: "text"; x: number; y: number; s: string }
  | { k: "inverse"; pts: [number, number][]; colour: number }
  | { k: "slope"; x: number; y: number; m: number };

export type Overlay = {
  pointer?: { x: number; y: number };
  box?: [number, number, number, number];
  integral?: { f: Samp; g?: Samp; a: number; b: number; squared?: boolean; lowerOnly?: boolean };
  segment?: [number, number, number, number];
  tablePoints?: { x: number; y: number; colour: number }[];
};

const dash = (style: number): number[] => (style === 1 ? [2, 3] : style === 2 ? [7, 4] : []);

function pattern(colour: string): CanvasPattern | null {
  const c = document.createElement("canvas");
  c.width = 2;
  c.height = 2;
  const x = c.getContext("2d");
  if (!x) return null;
  x.fillStyle = colour;
  x.fillRect(0, 0, 1, 1);
  x.fillRect(1, 1, 1, 1);
  return x.createPattern(c, "repeat");
}

/** Where a tick label sits: the axis, or the edge nearest the origin when the axis is off screen. */
export const axisPos = (m: Map2) => ({ ax: clamp(Math.round(m.px(0)), 0, m.w - 1), ay: clamp(Math.round(m.py(0)), 0, m.h - 1), onX: m.px(0) >= 0 && m.px(0) < m.w, onY: m.py(0) >= 0 && m.py(0) < m.h });
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

export function drawGraph(
  ctx: CanvasRenderingContext2D,
  win: VWin,
  h: number,
  fmt: GraphFormat,
  curves: CurveData[],
  sketches: Sketch[],
  over: Overlay,
): void {
  const m = mapper(win, h);
  const W = m.w;
  ctx.setLineDash([]);
  ctx.fillStyle = C.classpadScreen;
  ctx.fillRect(0, 0, W, h);

  // grid
  if (fmt.grid !== "Off") {
    ctx.fillStyle = C.classpadGrid;
    const gx = win.xscl > 0 ? win.xscl : 1;
    const gy = win.yscl > 0 ? win.yscl : 1;
    const k0 = Math.ceil(m.ux(0) / gx);
    const k1 = Math.floor(m.ux(W - 1) / gx);
    const j0 = Math.ceil(m.uy(h - 1) / gy);
    const j1 = Math.floor(m.uy(0) / gy);
    if (k1 - k0 < 400 && j1 - j0 < 400) {
      for (let k = k0; k <= k1; k++) {
        const x = Math.round(m.px(k * gx));
        if (fmt.grid === "Line") ctx.fillRect(x, 0, 1, h);
        else for (let j = j0; j <= j1; j++) ctx.fillRect(x, Math.round(m.py(j * gy)), 1, 1);
      }
      if (fmt.grid === "Line") for (let j = j0; j <= j1; j++) ctx.fillRect(0, Math.round(m.py(j * gy)), W, 1);
    }
  }

  // axes and ticks
  if (fmt.axes !== "Off") {
    const { ax, ay, onX, onY } = axisPos(m);
    ctx.fillStyle = C.classpadInk;
    if (onY) ctx.fillRect(0, ay, W, 1);
    if (onX) ctx.fillRect(ax, 0, 1, h);
    const gx = win.xscl > 0 ? win.xscl : 1;
    const gy = win.yscl > 0 ? win.yscl : 1;
    for (let k = Math.ceil(m.ux(0) / gx); k <= Math.floor(m.ux(W - 1) / gx) && k < 400 + Math.ceil(m.ux(0) / gx); k++) ctx.fillRect(Math.round(m.px(k * gx)), ay - 2, 1, 5);
    for (let j = Math.ceil(m.uy(h - 1) / gy); j <= Math.floor(m.uy(0) / gy) && j < 400 + Math.ceil(m.uy(h - 1) / gy); j++) ctx.fillRect(ax - 2, Math.round(m.py(j * gy)), 5, 1);
  }

  const pat = (i: number) => pattern(CURVE_COLOURS[i % 5]!);

  // inequalities: shaded as an intersection of every ticked one, or each on its own
  const ineq = curves.filter((c) => c.kind === "yineq" || c.kind === "xineq");
  if (ineq.length) {
    const shadeOne = (cs: CurveData[], colour: number) => {
      const img = ctx.getImageData(0, 0, W, h);
      const px = new Uint32Array(img.data.buffer);
      const col = parseInt(CURVE_COLOURS[colour % 5]!.slice(1), 16);
      const abgr = 0xff000000 | ((col & 0xff) << 16) | (col & 0xff00) | ((col >> 16) & 0xff);
      for (let y = 0; y < h; y++)
        for (let x = 0; x < W; x++) {
          if ((x + y) % 2) continue;
          let all = true;
          for (const c of cs) {
            let ok: boolean;
            if (c.kind === "yineq") {
              const b = c.cols?.ys[x];
              if (b === undefined || !Number.isFinite(b)) ok = false;
              else {
                const yy = m.uy(y);
                ok = c.rel === ">" ? yy > b : c.rel === "<" ? yy < b : c.rel === "≥" ? yy >= b : yy <= b;
              }
            } else {
              const b = c.rows?.xs[y];
              if (b === undefined || !Number.isFinite(b)) ok = false;
              else {
                const xx = m.ux(x);
                ok = c.rel === ">" ? xx > b : c.rel === "<" ? xx < b : c.rel === "≥" ? xx >= b : xx <= b;
              }
            }
            if (!ok) {
              all = false;
              break;
            }
          }
          if (all) px[y * W + x] = abgr;
        }
      ctx.putImageData(img, 0, 0);
    };
    if (fmt.ineq === "Intersection") shadeOne(ineq, ineq[0]!.colour);
    else for (const c of ineq) shadeOne([c], c.colour);
  }

  // shade between two curves
  for (const c of curves) {
    if (c.kind !== "shade" || !c.cols || !c.hi) continue;
    const p = pat(c.colour);
    if (!p) continue;
    ctx.fillStyle = p;
    for (let x = 0; x < W; x++) {
      const xv = c.cols.xs[x]!;
      if ((c.from !== undefined && xv < c.from) || (c.to !== undefined && xv > c.to)) continue;
      const lo = m.py(c.cols.ys[x]!);
      const hi = m.py(c.hi.ys[x]!);
      if (!Number.isFinite(lo) || !Number.isFinite(hi)) continue;
      ctx.fillRect(x, Math.min(lo, hi), 1, Math.abs(lo - hi));
    }
  }

  // integral shading
  if (over.integral) {
    const { f, g, a, b, squared } = over.integral;
    ctx.fillStyle = pattern(CURVE_COLOURS[0]!) ?? C.classpadShade;
    const x0 = Math.min(a, b);
    const x1 = Math.max(a, b);
    for (let x = 0; x < W; x++) {
      const xv = f.xs[x]!;
      if (xv < x0 || xv > x1) continue;
      const y1 = f.ys[x]!;
      if (!Number.isFinite(y1)) continue;
      if (squared) {
        const r = Math.abs(m.py(0) - m.py(y1));
        ctx.fillRect(x, m.py(0) - r, 1, 2 * r);
      } else {
        const y0 = g ? g.ys[x]! : 0;
        const top = m.py(y1);
        const bot = m.py(y0);
        ctx.fillRect(x, Math.min(top, bot), 1, Math.abs(top - bot));
      }
    }
  }

  // curves
  ctx.lineJoin = "round";
  for (const c of curves) {
    if (c.kind === "yineq" || c.kind === "xineq" || c.kind === "shade") {
      if (c.kind !== "shade") strokeBoundary(ctx, c, m);
      continue;
    }
    ctx.strokeStyle = CURVE_COLOURS[c.colour % 5]!;
    ctx.lineWidth = c.style === 4 ? 6 : c.style === 3 ? 4 : 3;
    ctx.setLineDash(dash(c.style));
    ctx.beginPath();
    let pen = false;
    const jump = h * 1.5;
    const go = (x: number, y: number, last?: [number, number]) => {
      if (!Number.isFinite(x) || !Number.isFinite(y) || Math.abs(y) > 1e6 || Math.abs(x) > 1e6) {
        pen = false;
        return undefined;
      }
      if (pen && last && (Math.abs(last[1] - y) > jump || Math.abs(last[0] - x) > jump * 2)) pen = false;
      if (pen) ctx.lineTo(x + 0.5, y + 0.5);
      else ctx.moveTo(x + 0.5, y + 0.5);
      pen = true;
      return [x, y] as [number, number];
    };
    let last: [number, number] | undefined;
    if (c.kind === "y" && c.cols) {
      for (let x = 0; x < c.cols.ys.length; x++) last = go(x, m.py(c.cols.ys[x]!), last);
    } else if (c.kind === "x" && c.rows) {
      for (let y = 0; y < c.rows.xs.length; y++) last = go(m.px(c.rows.xs[y]!), y, last);
    } else if (c.pts) {
      for (const [x, y] of c.pts) last = go(m.px(x), m.py(y), last);
    }
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // sketches (green)
  ctx.strokeStyle = C.classpadCurve3;
  ctx.fillStyle = C.classpadCurve3;
  ctx.lineWidth = 1;
  for (const s of sketches) {
    switch (s.k) {
      case "plot":
        ctx.fillRect(Math.round(m.px(s.x)) - 1, Math.round(m.py(s.y)) - 1, 3, 3);
        break;
      case "line":
        ctx.beginPath();
        ctx.moveTo(m.px(s.x1) + 0.5, m.py(s.y1) + 0.5);
        ctx.lineTo(m.px(s.x2) + 0.5, m.py(s.y2) + 0.5);
        ctx.stroke();
        break;
      case "slope": {
        // a line through the point, across the whole canvas
        ctx.beginPath();
        ctx.moveTo(0.5, m.py(s.y + s.m * (m.ux(0) - s.x)) + 0.5);
        ctx.lineTo(W - 0.5, m.py(s.y + s.m * (m.ux(W - 1) - s.x)) + 0.5);
        ctx.stroke();
        break;
      }
      case "vline":
        ctx.fillRect(Math.round(m.px(s.x)), 0, 1, h);
        break;
      case "hline":
        ctx.fillRect(0, Math.round(m.py(s.y)), W, 1);
        break;
      case "circle":
        ctx.beginPath();
        ctx.ellipse(m.px(s.x) + 0.5, m.py(s.y) + 0.5, Math.abs(s.r / m.xd), Math.abs(s.r / m.yd), 0, 0, Math.PI * 2);
        ctx.stroke();
        break;
      case "inverse":
        ctx.strokeStyle = CURVE_COLOURS[s.colour % 5]!;
        ctx.lineWidth = 3;
        ctx.beginPath();
        s.pts.forEach(([x, y], k) => (k ? ctx.lineTo(m.px(x), m.py(y)) : ctx.moveTo(m.px(x), m.py(y))));
        ctx.stroke();
        ctx.lineWidth = 1;
        ctx.strokeStyle = C.classpadCurve3;
        break;
      default:
        break;
    }
  }

  if (over.segment) {
    ctx.strokeStyle = C.classpadCurve3;
    ctx.beginPath();
    ctx.moveTo(m.px(over.segment[0]) + 0.5, m.py(over.segment[1]) + 0.5);
    ctx.lineTo(m.px(over.segment[2]) + 0.5, m.py(over.segment[3]) + 0.5);
    ctx.stroke();
  }
  for (const p of over.tablePoints ?? []) {
    ctx.fillStyle = CURVE_COLOURS[p.colour % 5]!;
    ctx.fillRect(Math.round(m.px(p.x)) - 2, Math.round(m.py(p.y)) - 2, 5, 5);
  }

  if (over.box) {
    const [x0, y0, x1, y1] = over.box;
    ctx.strokeStyle = C.classpadInk;
    ctx.setLineDash([2, 2]);
    ctx.strokeRect(Math.min(x0, x1) + 0.5, Math.min(y0, y1) + 0.5, Math.abs(x1 - x0), Math.abs(y1 - y0));
    ctx.setLineDash([]);
  }

  // pointer: dotted guides to the axes and the hollow cross
  if (over.pointer) {
    const x = Math.round(m.px(over.pointer.x));
    const y = Math.round(m.py(over.pointer.y));
    const { ax, ay } = axisPos(m);
    ctx.fillStyle = C.classpadInk;
    for (let i = Math.min(x, ax); i <= Math.max(x, ax); i += 2) ctx.fillRect(i, y, 1, 1);
    for (let j = Math.min(y, ay); j <= Math.max(y, ay); j += 2) ctx.fillRect(x, j, 1, 1);
    ctx.lineWidth = 2;
    ctx.strokeStyle = C.classpadCurve4;
    ctx.fillStyle = C.classpadScreen;
    const a = 3;
    const b = 8;
    ctx.beginPath();
    ctx.moveTo(x - a, y - b);
    ctx.lineTo(x + a, y - b);
    ctx.lineTo(x + a, y - a);
    ctx.lineTo(x + b, y - a);
    ctx.lineTo(x + b, y + a);
    ctx.lineTo(x + a, y + a);
    ctx.lineTo(x + a, y + b);
    ctx.lineTo(x - a, y + b);
    ctx.lineTo(x - a, y + a);
    ctx.lineTo(x - b, y + a);
    ctx.lineTo(x - b, y - a);
    ctx.lineTo(x - a, y - a);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = C.classpadCurve4;
    ctx.fillRect(x, y, 1, 1);
  }
}

/** The boundary of an inequality line: solid for ≤ ≥, dotted for < >. */
function strokeBoundary(ctx: CanvasRenderingContext2D, c: CurveData, m: Map2) {
  ctx.strokeStyle = CURVE_COLOURS[c.colour % 5]!;
  ctx.lineWidth = 3;
  ctx.setLineDash(c.rel === "<" || c.rel === ">" ? [2, 3] : dash(c.style));
  ctx.beginPath();
  let pen = false;
  if (c.kind === "yineq" && c.cols) {
    c.cols.ys.forEach((v, x) => {
      const y = m.py(v);
      if (!Number.isFinite(y)) return void (pen = false);
      if (pen) ctx.lineTo(x + 0.5, y + 0.5);
      else ctx.moveTo(x + 0.5, y + 0.5);
      pen = true;
    });
  } else if (c.rows) {
    c.rows.xs.forEach((v, y) => {
      const x = m.px(v);
      if (!Number.isFinite(x)) return void (pen = false);
      if (pen) ctx.lineTo(x + 0.5, y + 0.5);
      else ctx.moveTo(x + 0.5, y + 0.5);
      pen = true;
    });
  }
  ctx.stroke();
  ctx.setLineDash([]);
}
