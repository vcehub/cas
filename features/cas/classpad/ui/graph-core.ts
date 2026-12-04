import { toGiac } from "../../engine/translate";
import { setupCommands, type Giac } from "../../engine/evaluate";
import { parseNumbers, rootsIn, valueAt } from "../../graphs/analyze";
import { parseClassPad } from "../engine/parse";
import { toEngine } from "../engine/to-engine";
import { toEngineSettings, type ClassPadSettings } from "../engine/settings";
import type { GLine, VWin } from "../state/graph-doc";
import { DEFAULT_WIN } from "../state/graph-doc";

/** Pure graph maths for the Graph & Table application: no React. */

// ---------------------------------------------------------------- numbers

/** The readout format: as many decimals as fit in `max` characters, trailing zeros dropped. */
export function fmtCoord(v: number, max = 9): string {
  if (!Number.isFinite(v)) return "Undefined";
  if (Math.abs(v) < 1e-10) return "0";
  const a = Math.abs(v);
  if (a >= 10 ** (max - 1) || a < 1e-4) {
    const s = v.toExponential(Math.max(0, max - 6)).replace(/\.?0+e/, "E").replace("e+", "E+").replace("e", "E");
    return s;
  }
  for (let d = max; d >= 0; d--) {
    const s = v.toFixed(d);
    if (s.length <= max) return s.includes(".") ? s.replace(/\.?0+$/, "") : s;
  }
  return String(Math.round(v));
}

/** Axis tick labels, the way they sit beside the ticks: plain decimals, short. */
export const fmtTick = (v: number): string => {
  const r = Number(v.toPrecision(10));
  return Math.abs(r) < 1e-12 ? "0" : String(r).replace("e", "E");
};

// ---------------------------------------------------------------- windows

/** Pixel dots across the graph in the half-height view; the window's xmin..xmax and ymin..ymax span this many. */
export const DOTS_X = 309;
export const DOTS_Y = 185;
/** The drawing area for the split view, in screen pixels. */
export const CANVAS_W = 312;
export const CANVAS_H = 187;

export const xdot = (w: VWin) => (w.xmax - w.xmin) / (DOTS_X - 1);
export const ydot = (w: VWin) => (w.ymax - w.ymin) / (DOTS_Y - 1);

/** Window to canvas pixel mapping for a canvas of the given height. */
export type Map2 = { px: (x: number) => number; py: (y: number) => number; ux: (p: number) => number; uy: (p: number) => number; w: number; h: number; xd: number; yd: number };
export function mapper(win: VWin, h = CANVAS_H): Map2 {
  const xd = xdot(win);
  const yd = ydot(win);
  const xc = (win.xmin + win.xmax) / 2;
  const yc = (win.ymin + win.ymax) / 2;
  const cx = CANVAS_W / 2;
  const cy = h / 2;
  return {
    px: (x) => cx + (x - xc) / xd,
    py: (y) => cy - (y - yc) / yd,
    ux: (p) => xc + (p - cx) * xd,
    uy: (p) => yc - (p - cy) * yd,
    w: CANVAS_W,
    h,
    xd,
    yd,
  };
}

const clone = (w: VWin): VWin => ({ ...w });
const trigScale = (a: ClassPadSettings["angle"]) => (a === "Deg" ? 90 : a === "Gra" ? 100 : Math.PI / 2);

/** The quick-zoom presets. */
export function quickWindow(id: string, w: VWin, angle: ClassPadSettings["angle"]): VWin {
  const o = clone(w);
  switch (id) {
    case "Quick Trig": {
      const s = trigScale(angle);
      return { ...o, xmin: -7.7 * s, xmax: 7.7 * s, xscl: s, ymin: -2.1, ymax: 2.1, yscl: 1 };
    }
    case "Quick log(x)":
      return { ...o, xmin: -2, xmax: 13.4, xscl: 2, ymin: -4.6, ymax: 4.6, yscl: 1 };
    case "Quick e^x":
      return { ...o, xmin: -2.2, xmax: 2.2, xscl: 1, ymin: -1.4, ymax: 9, yscl: 1 };
    case "Quick x^2":
      return { ...o, xmin: -7.7, xmax: 7.7, xscl: 2, ymin: -12, ymax: 80, yscl: 5 };
    case "Quick -x^2":
      return { ...o, xmin: -7.7, xmax: 7.7, xscl: 2, ymin: -80, ymax: 12, yscl: 5 };
    default:
      return { ...o, xmin: -10, xmax: 10, xscl: 1, ymin: -10, ymax: 10, yscl: 1 };
  }
}

/** Zoom In and Out about the centre, by the factors. */
export function zoomBy(w: VWin, fx: number, fy: number, out: boolean): VWin {
  const cx = (w.xmin + w.xmax) / 2;
  const cy = (w.ymin + w.ymax) / 2;
  const kx = out ? fx : 1 / fx;
  const ky = out ? fy : 1 / fy;
  const hx = ((w.xmax - w.xmin) / 2) * kx;
  const hy = ((w.ymax - w.ymin) / 2) * ky;
  return { ...w, xmin: cx - hx, xmax: cx + hx, ymin: cy - hy, ymax: cy + hy };
}

/** Make a dot the same size in both directions: the y range follows the x range. */
export function squareWindow(w: VWin): VWin {
  const yc = (w.ymin + w.ymax) / 2;
  const half = (xdot(w) * (DOTS_Y - 1)) / 2;
  return { ...w, ymin: yc - half, ymax: yc + half };
}

/** Round the dot to one significant figure and the window edges onto it. */
export function roundWindow(w: VWin): VWin {
  const r = (d: number) => Number(d.toPrecision(1));
  const dx = r(xdot(w));
  const dy = r(ydot(w));
  const cx = Math.round((w.xmin + w.xmax) / 2 / dx) * dx;
  const cy = Math.round((w.ymin + w.ymax) / 2 / dy) * dy;
  const hx = (dx * (DOTS_X - 1)) / 2;
  const hy = (dy * (DOTS_Y - 1)) / 2;
  const f = (v: number) => Number(v.toPrecision(12));
  return { ...w, xmin: f(cx - hx), xmax: f(cx + hx), ymin: f(cy - hy), ymax: f(cy + hy) };
}

/** Dot value 1: whole-number coordinates. */
export function integerWindow(w: VWin): VWin {
  return { ...w, xmin: -(DOTS_X - 1) / 2, xmax: (DOTS_X - 1) / 2, ymin: -(DOTS_Y - 1) / 2, ymax: (DOTS_Y - 1) / 2 };
}

export function trigWindow(w: VWin, angle: ClassPadSettings["angle"]): VWin {
  const s = trigScale(angle);
  const t = angle === "Deg" ? 360 : angle === "Gra" ? 400 : 2 * Math.PI;
  return { ...w, xmin: -7.7 * s, xmax: 7.7 * s, xscl: s, ymin: -2.1, ymax: 2.1, yscl: 1, tmin: 0, tmax: t, tstep: t / 120 };
}

export const initialWindow = (angle: ClassPadSettings["angle"]): VWin => {
  const t = angle === "Deg" ? 360 : angle === "Gra" ? 400 : 2 * Math.PI;
  return { ...DEFAULT_WIN, tmax: t, tstep: t / 120 };
};

/** Box zoom: the rectangle (canvas pixels) fills the window. */
export function boxWindow(w: VWin, m: Map2, a: [number, number], b: [number, number]): VWin {
  const x0 = Math.min(a[0], b[0]);
  const x1 = Math.max(a[0], b[0]);
  const y0 = Math.min(a[1], b[1]);
  const y1 = Math.max(a[1], b[1]);
  if (x1 - x0 < 3 || y1 - y0 < 3) return w;
  // The new window's edges sit on the rectangle's edges, dot to dot.
  return { ...w, xmin: m.ux(x0), xmax: m.ux(x1), ymax: m.uy(y0), ymin: m.uy(y1), xscl: niceScale(m.ux(x1) - m.ux(x0)), yscl: niceScale(m.uy(y0) - m.uy(y1)) };
}

/** A tick spacing that gives ten to twenty ticks across a span. */
export function niceScale(span: number): number {
  if (!(span > 0)) return 1;
  const raw = span / 10;
  const p = 10 ** Math.floor(Math.log10(raw));
  const m = raw / p;
  return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p;
}

// ---------------------------------------------------------------- compiling lines

/** Giac source for an expression typed on the device: the ClassPad parser, then the shared translator. */
export function toGiacExpr(text: string, s: ClassPadSettings): string {
  const t = text.replace(/θ/g, "t");
  const ast = parseClassPad(t);
  const e = toEngine(ast, s.complex === "Cplx", s.angle);
  return toGiac(e, { angle: s.angle === "Deg" ? "deg" : "rad" });
}

/** Does the text read as an expression? */
export function readable(text: string): boolean {
  try {
    toGiacExpr(text, { algebra: "Alg", number: "Standard", complex: "Real", angle: "Rad" } as ClassPadSettings);
    return true;
  } catch {
    return false;
  }
}

export const fname = (i: number, part: 0 | 1 = 0) => `cpg${i}${part ? "b" : "a"}_`;

/** The lower and upper functions and the x range of a ShadeType line: {lo,hi} | a<x<b. */
export function splitShade(text: string): { lo: string; hi: string; from?: string; to?: string } | null {
  const [head, cond] = text.split("|");
  const m = /^\s*\{(.*)\}\s*$/.exec(head ?? "");
  if (!m) return null;
  let depth = 0;
  let cut = -1;
  const s = m[1]!;
  for (let i = 0; i < s.length; i++) {
    const c = s[i]!;
    if ("([{".includes(c)) depth++;
    else if (")]}".includes(c)) depth--;
    else if (c === "," && depth === 0) cut = i;
  }
  if (cut < 0) return null;
  const out: { lo: string; hi: string; from?: string; to?: string } = { lo: s.slice(0, cut), hi: s.slice(cut + 1) };
  if (cond) {
    const two = /^\s*(.+?)\s*[<≤]\s*x\s*[<≤]\s*(.+?)\s*$/.exec(cond);
    if (two) {
      out.from = two[1];
      out.to = two[2];
    } else {
      const lo = /^\s*x\s*[>≥]\s*(.+?)\s*$/.exec(cond);
      const hi = /^\s*x\s*[<≤]\s*(.+?)\s*$/.exec(cond);
      if (lo) out.from = lo[1];
      if (hi) out.to = hi[1];
    }
  }
  return out;
}

/** Define the engine functions behind a sheet's lines. Returns the indexes that compiled. `vals` gives numbers to the parameters of lines that hold them. */
export async function defineLines(giac: Giac, lines: GLine[], s: ClassPadSettings, vals?: ParamVals): Promise<Set<string>> {
  if (vals && Object.keys(vals).length) lines = lines.map((l) => ({ ...l, text: substParams(l.text, vals), text2: substParams(l.text2, vals) }));
  for (const c of setupCommands(toEngineSettings(s))) await giac(c);
  const ok = new Set<string>();
  const def = async (name: string, v: string, text: string) => {
    if (!text.trim()) return;
    try {
      // Only a whole-expression restriction `expr|cond` is kept: the part before the bar is the function.
      const body = text.includes("|") && !text.trim().startsWith("{") ? restricted(text, v, s) : toGiacExpr(text, s);
      const r = await giac(`${name}(${v}):=${body}`);
      if (!/^Error/.test(r)) ok.add(name);
    } catch {
      /* the line does not read: it is not drawn */
    }
  };
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i]!;
    if (!l.text.trim() && l.kind !== "param") continue;
    if (l.kind === "y" || l.kind === "yineq") await def(fname(i), "x", l.text);
    else if (l.kind === "x" || l.kind === "xineq") await def(fname(i), "y", l.text);
    else if (l.kind === "r") await def(fname(i), "t", l.text);
    else if (l.kind === "param") {
      await def(fname(i), "t", l.text);
      await def(fname(i, 1), "t", l.text2);
    } else if (l.kind === "shade") {
      const sh = splitShade(l.text);
      if (!sh) continue;
      await def(fname(i), "x", sh.lo);
      await def(fname(i, 1), "x", sh.hi);
    }
  }
  return ok;
}

/** expr|cond as a function of the variable that is undefined outside the condition (x|-2<x<2, x|x≥0). */
function restricted(text: string, v: string, s: ClassPadSettings): string {
  const bar = text.indexOf("|");
  const body = toGiacExpr(text.slice(0, bar), s);
  const toks = text.slice(bar + 1).split(/([<>≤≥])/).map((t) => t.trim());
  const operand = (t: string) => (t === "x" || t === "y" || t === "t" ? v : `(${toGiacExpr(t, s)})`);
  const op = (t: string) => (t === "≤" ? "<=" : t === "≥" ? ">=" : t);
  const tests: string[] = [];
  for (let i = 0; i + 2 < toks.length + 0; i += 2) tests.push(`(${operand(toks[i]!)}${op(toks[i + 1]!)}${operand(toks[i + 2]!)})`);
  return `when(${tests.join(" and ") || "true"},${body},undef)`;
}

// ---------------------------------------------------------------- sampling

export type Samp = { xs: number[]; ys: number[] };

/** One value per pixel column across the canvas. */
export async function sampleColumns(giac: Giac, name: string, win: VWin): Promise<Samp> {
  const xd = xdot(win);
  const x0 = (win.xmin + win.xmax) / 2 - (CANVAS_W / 2) * xd;
  const n = CANVAS_W - 1;
  const raw = await giac(`evalf(seq(${name}(${x0.toPrecision(15)}+k_*${xd.toPrecision(15)}),k_,0,${n}))`);
  const ys = parseNumbers(raw);
  const xs = ys.map((_, k) => x0 + k * xd);
  return { xs, ys };
}

/** For x= lines: one value per pixel row, top to bottom (y values from the top of the canvas down). */
export async function sampleRows(giac: Giac, name: string, win: VWin, h: number): Promise<Samp> {
  const yd = ydot(win);
  const y0 = (win.ymin + win.ymax) / 2 + (h / 2) * yd;
  const raw = await giac(`evalf(seq(${name}(${y0.toPrecision(15)}-k_*${yd.toPrecision(15)}),k_,0,${h - 1}))`);
  const xs = parseNumbers(raw);
  const ys = xs.map((_, k) => y0 - k * yd);
  return { xs, ys };
}

/** Points of a parametric or polar curve at t = tmin, tmin + step, ... */
export async function sampleParam(giac: Giac, kind: "param" | "r", i: number, win: VWin): Promise<[number, number][]> {
  const step = win.tstep > 0 ? win.tstep : (win.tmax - win.tmin) / 120;
  const count = Math.min(4000, Math.max(1, Math.floor((win.tmax - win.tmin) / step + 1e-9)));
  const tt = (k: string) => `${win.tmin.toPrecision(15)}+${k}*${step.toPrecision(15)}`;
  if (kind === "r") {
    const rs = parseNumbers(await giac(`evalf(seq(${fname(i)}(${tt("k_")}),k_,0,${count}))`));
    return rs.map((r, k) => {
      const t = win.tmin + k * step;
      return [r * Math.cos(t), r * Math.sin(t)] as [number, number];
    });
  }
  const xs = parseNumbers(await giac(`evalf(seq(${fname(i)}(${tt("k_")}),k_,0,${count}))`));
  const ys = parseNumbers(await giac(`evalf(seq(${fname(i, 1)}(${tt("k_")}),k_,0,${count}))`));
  return xs.map((x, k) => [x, ys[k] ?? NaN] as [number, number]);
}

// ---------------------------------------------------------------- G-Solve

export type Pt = { x: number; y: number };
const val = async (giac: Giac, f: string, x: number): Promise<Pt> => ({ x, y: await valueAt(giac, f, x) });

export async function solveRoot(giac: Giac, f: string, a: number, b: number): Promise<Pt[]> {
  const xs = await rootsIn(giac, `${f}(x_)=0`, a, b);
  return Promise.all(xs.map(async (x) => ({ x, y: 0 })));
}

/** Local maxima or minima in [a,b], left to right. */
export async function solveExtrema(giac: Giac, f: string, a: number, b: number, want: "max" | "min"): Promise<Pt[]> {
  const xs = await rootsIn(giac, `diff(${f}(x_),x_)=0`, a, b, false);
  const h = (b - a) / 4000;
  const out: Pt[] = [];
  for (const x of xs) {
    const [l, m, r] = await Promise.all([valueAt(giac, f, x - h), valueAt(giac, f, x), valueAt(giac, f, x + h)]);
    if (![l, m, r].every(Number.isFinite)) continue;
    const isMax = m >= l && m >= r && (m > l || m > r);
    const isMin = m <= l && m <= r && (m < l || m < r);
    if (want === "max" ? isMax : isMin) out.push({ x, y: m });
  }
  return out;
}

/** The greatest or least value of f on [a,b]: a local extremum or an end. */
export async function solveGlobal(giac: Giac, f: string, a: number, b: number, want: "max" | "min"): Promise<Pt[]> {
  const cands = [...(await solveExtrema(giac, f, a, b, want)), await val(giac, f, a), await val(giac, f, b)].filter((p) => Number.isFinite(p.y));
  if (!cands.length) return [];
  cands.sort((p, q) => (want === "max" ? q.y - p.y : p.y - q.y));
  return [cands[0]!];
}

export async function solveInflection(giac: Giac, f: string, a: number, b: number): Promise<Pt[]> {
  const xs = await rootsIn(giac, `diff(${f}(x_),x_,2)=0`, a, b, false);
  return Promise.all(xs.map((x) => val(giac, f, x)));
}

export async function solveIntersection(giac: Giac, f: string, g: string, a: number, b: number): Promise<Pt[]> {
  const xs = await rootsIn(giac, `${f}(x_)=${g}(x_)`, a, b);
  return Promise.all(xs.map((x) => val(giac, f, x)));
}

/** x for a given y: the points where the curve reaches it. */
export async function solveXcal(giac: Giac, f: string, y: number, a: number, b: number): Promise<Pt[]> {
  const xs = await rootsIn(giac, `${f}(x_)=${y.toPrecision(15)}`, a, b);
  return xs.map((x) => ({ x, y }));
}

export async function integral(giac: Giac, f: string, a: number, b: number, squared = false): Promise<number> {
  const g = squared ? `pi*(${f}(x_))^2` : `${f}(x_)`;
  return parseNumbers(await giac(`evalf(integrate(${g},x_,${a.toPrecision(15)},${b.toPrecision(15)}))`))[0] ?? NaN;
}

export async function slopeOf(giac: Giac, f: string, x: number): Promise<number> {
  return parseNumbers(await giac(`evalf(subst(diff(${f}(x_),x_),x_=${x.toPrecision(15)}))`))[0] ?? NaN;
}

/** A typed number from a dialog: a plain number, or an expression the engine can evaluate (2π, 1/3). */
export async function typedNumber(giac: Giac, text: string, s: ClassPadSettings): Promise<number> {
  const t = text.trim();
  if (/^[-+]?\d*\.?\d+(e[-+]?\d+)?$/i.test(t)) return Number(t);
  try {
    for (const c of setupCommands(toEngineSettings(s))) await giac(c);
    return parseNumbers(await giac(`evalf(${toGiacExpr(t, s)})`))[0] ?? NaN;
  } catch {
    return NaN;
  }
}

/** Next smaller or larger value of a sorted list (the left and right keys). */
export const stepIndex = (i: number, n: number, d: -1 | 1) => Math.min(n - 1, Math.max(0, i + d));

// ---------------------------------------------------------------- G-Solve entry point

export type SolveCtx = {
  /** Engine names of the drawn y= curves, in line order. */
  names: string[];
  win: VWin;
  /** Which curve the single-curve items work on, and which pair Intersection takes. */
  curve?: number;
  lower?: number;
  upper?: number;
  input?: number;
};

/** Pairs of curves, the first two first. */
export const curvePairs = (n: number): [number, number][] => {
  const out: [number, number][] = [];
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) out.push([i, j]);
  return out;
};

/** The solutions of one G-Solve item, left to right; null when the item needs something it was not given. */
export async function gsolve(giac: Giac, item: string, c: SolveCtx): Promise<Pt[] | null> {
  const f = c.names[c.curve ?? 0];
  if (!f) return null;
  const { xmin: a, xmax: b } = c.win;
  switch (item) {
    case "Root":
      return solveRoot(giac, f, a, b);
    case "Max":
    case "Min":
      return solveExtrema(giac, f, a, b, item === "Max" ? "max" : "min");
    case "fMax":
    case "fMin":
      return solveGlobal(giac, f, c.lower ?? a, c.upper ?? b, item === "fMax" ? "max" : "min");
    case "y-Intercept": {
      const p = await val(giac, f, 0);
      return Number.isFinite(p.y) ? [p] : [];
    }
    case "Inflection":
      return solveInflection(giac, f, a, b);
    case "Intersection": {
      const pairs = curvePairs(c.names.length);
      const pr = pairs[c.curve ?? 0];
      if (!pr) return [];
      return solveIntersection(giac, c.names[pr[0]]!, c.names[pr[1]]!, a, b);
    }
    case "y-Cal": {
      if (c.input === undefined) return null;
      const p = await val(giac, f, c.input);
      return [p];
    }
    case "x-Cal":
      if (c.input === undefined) return null;
      return solveXcal(giac, f, c.input, a, b);
    default:
      return null;
  }
}

/** ∫dx between two x values; for an Intersection integral the area between curve f and curve g. */
export async function integralBetween(giac: Giac, f: string, a: number, b: number, g?: string): Promise<number> {
  const v = await integral(giac, f, a, b);
  return g ? v - (await integral(giac, g, a, b)) : v;
}

// ---------------------------------------------------------------- parameters (Dynamic Graph) and Modify

export type ParamVals = Record<string, number>;

/** Names the parser reads as functions: a run of letters in this set is never split into parameters. */
const FUN_WORDS = new Set(["sin", "cos", "tan", "asin", "acos", "atan", "sinh", "cosh", "tanh", "log", "ln", "abs", "exp", "sqrt", "root", "sign", "floor", "ceil", "int", "mod", "min", "max", "piecewise", "logbase", "arcsin", "arccos", "arctan", "frac", "fpart", "ipart", "round", "when"]);

/** Letters that are not parameters on a given kind of line: its own variable, e and i. */
const OWN: Record<string, string> = { y: "xe", yineq: "xe", shade: "xe", x: "ye", xineq: "ye", r: "te", param: "te" };

/** The parameters of a line's expression, left to right, each once. */
export function paramsIn(text: string, kind: GLine["kind"]): string[] {
  const own = (OWN[kind] ?? "xe") + "iθ";
  const out: string[] = [];
  for (const m of text.matchAll(/[A-Za-z]+/g)) {
    if (FUN_WORDS.has(m[0].toLowerCase())) continue;
    for (const ch of m[0]) if (!own.includes(ch) && !out.includes(ch)) out.push(ch);
  }
  return out;
}

const plain = (v: number): string => {
  const t = String(Number(v.toPrecision(12)));
  return /e/i.test(t) ? v.toFixed(12).replace(/\.?0+$/, "") : t;
};
export const fmtParam = plain;

/** The text with each parameter letter replaced by its value in brackets (a product such as ax splits into a·x). */
export function substParams(text: string, vals: ParamVals): string {
  return text.replace(/[A-Za-z]+/g, (run) => {
    if (FUN_WORDS.has(run.toLowerCase()) || ![...run].some((c) => c in vals)) return run;
    return [...run].map((c) => (c in vals ? `(${plain(vals[c]!)})` : c)).join("·");
  });
}

/** An expression cut into plain text and the numbers Direct Modify can change. */
export type Seg = { s: string } | { n: number };

export function numberSegs(text: string): Seg[] {
  const out: Seg[] = [];
  let at = 0;
  for (const m of text.matchAll(/(?<![A-Za-z_.\d])(\d+\.?\d*|\.\d+)/g)) {
    if (m.index! > at) out.push({ s: text.slice(at, m.index) });
    out.push({ n: Number(m[0]) });
    at = m.index! + m[0].length;
  }
  if (at < text.length) out.push({ s: text.slice(at) });
  return out;
}

/** The text as the message box shows it: a negative number sits as typed (x+-3). */
export const segsText = (segs: Seg[]): string => segs.map((g) => ("s" in g ? g.s : plain(g.n))).join("");
/** The text the engine reads: a negative number in brackets. */
export const segsCompute = (segs: Seg[]): string => segs.map((g) => ("s" in g ? g.s : g.n < 0 ? `(${plain(g.n)})` : plain(g.n))).join("");
/** Change the n-th number of the expression by delta. */
export function bumpSeg(segs: Seg[], which: number, delta: number): Seg[] {
  let k = -1;
  return segs.map((g) => {
    if ("s" in g) return g;
    k++;
    return k === which ? { n: Number((g.n + delta).toPrecision(12)) } : g;
  });
}
export const countNumbers = (segs: Seg[]): number => segs.filter((g) => "n" in g).length;
