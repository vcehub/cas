// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 the Axiom contributors (https://github.com/notnooob/axiom), from which this file was taken.
// Changes Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { palette } from "@/shared/lib/tokens";
import type { Giac } from "../engine/evaluate";
import { regression } from "../engine/stats";
import { RENAME_IN } from "../engine/translate";
import { parseNumbers } from "../graphs/analyze";
import type { GraphWindow } from "../graphs/model";
import type { DataStatsPage } from "../state/document";
import { toggleSelection } from "./keys";
import {
  autoBins,
  boxPlot,
  CAT_PLOTS,
  categoryCounts,
  categoryWindow,
  dotStacks,
  edgeBars,
  effectivePlot,
  equationFn,
  expandSummary,
  fitWindow,
  forceValues,
  histogramBars,
  layoutOf,
  logicalPage,
  normalCurve,
  normalScores,
  ONE_VAR,
  parseValues,
  pieSlices,
  POINT_PLOTS,
  residuals,
  splitGroups,
  swapWindow,
  ticks,
  yAxisTitle,
  type DataInfo,
  type Values,
} from "./plot";

/** The regressions worked out by the statistics procedures (an iterative fit) rather than stats.ts's closed forms. */

/** A function sampled at even steps (Plot Function's points), read between them. */
function sampled(f: [number, number][]): (x: number) => number {
  return (x) => {
    if (f.length < 2) return NaN;
    const step = f[1]![0] - f[0]![0];
    const i = Math.floor((x - f[0]![0]) / step);
    const a = f[i];
    const b = f[i + 1];
    if (!a) return NaN;
    if (!b) return Math.abs(x - a[0]) < 1e-9 ? a[1] : NaN;
    return a[1] + ((x - a[0]) / (b[0] - a[0])) * (b[1] - a[1]);
  };
}

const PLOT = palette.casSelect;
/** A box plot's fill, the handheld's blue. */
const BOX_FILL = palette.casStrip;
const STRIP = palette.casF5;
const FN = palette.casF2;
const SELECTED = palette.casF4;
/** A selected point's or bar's fill, under its heavy black edge, as the handheld marks a selection. */
const PALE = palette.casSelectSoft;
/** A pie chart's slices, in turn. */
const SLICES = [palette.casSelect, palette.casF4, palette.casF3, palette.casF2, palette.casF5, palette.casF6, palette.casStrip, palette.casLabel];

/** What each plot is called, for screen readers. */
const PLOT_NAMES: Record<DataStatsPage["plot"], string> = {
  dot: "dot plot",
  box: "box plot",
  histogram: "histogram",
  normprob: "normal probability plot",
  scatter: "scatter plot",
  xyline: "XY line plot",
  dotchart: "dot chart",
  bar: "bar chart",
  pie: "pie chart",
};

/** Text cut to fit a width, with an ellipsis, so long category names don't run into each other. */
function fit(g: CanvasRenderingContext2D, text: string, width: number): string {
  if (g.measureText(text).width <= width) return text;
  let t = text;
  while (t.length > 1 && g.measureText(`${t}…`).width > width) t = t.slice(0, -1);
  return `${t}…`;
}

/** A number as the page's Display Digits ask (Auto: up to 4 significant figures, trailing zeros dropped). */
export function shown(v: number, digits = "Auto"): string {
  if (!Number.isFinite(v)) return "undef";
  const m = /^Float(\d+)$/.exec(digits);
  const s = m ? v.toFixed(Number(m[1])) : String(Number(v.toPrecision(4)));
  return s.replace("-", "−");
}

/** A place Graph Trace stops at (or a point a click can select), on screen, with what it says there. */
type Stop = { sx: number; sy: number; text: string };
/** A point drawn on screen, by its place in the list (for Select All Points and clicks), and what hovering over it shows. */
type Mark = { sx: number; sy: number; r: number; index: number; text: string; tip: string };
/**
 * Something else the pointer can be over, on screen: a bar (its points, which
 * a click selects) or a part of a box plot (Q₁, the median …), with what
 * hovering shows and where.
 */
type Hot = { x0: number; y0: number; x1: number; y1: number; indices: number[]; tip: string; at: [number, number]; bar?: boolean };
/** A value with no dot of its own (in a histogram or box plot), by its place on screen: what a box dragged round it selects, ringed on a box plot. */
type Ghost = { sx: number; sy: number; index: number; ring: boolean };

/**
 * Data & Statistics: a list on the x-axis (dot plot, box plot, histogram,
 * normal probability plot) or up the y-axis, or two lists (scatter, XY
 * line), with "Click to add variable" along each axis, as the handheld lays
 * it out. A list of text plots as a dot, bar or pie chart. What Analyze
 * adds (a regression, a movable line, functions, values, a normal curve) is
 * drawn over the data.
 *
 * A plot up the y-axis is drawn as the same plot along x, turned: the
 * drawing works in "logical" coordinates (the plotted list along, its
 * counts up), and the canvas maps them across. Text is drawn upright.
 */
export function DataStatsApp({
  page,
  giac,
  ready,
  defined,
  toGiac,
  onAxis,
  onPage,
  onData,
  onWindow,
  onInfo,
  onSay,
}: {
  page: DataStatsPage;
  giac: Giac | null;
  ready: boolean;
  /** The problem's variable names, a new set each time a definition changes, so the lists are fetched again then. */
  defined: ReadonlySet<string>;
  /** A typed expression (TI syntax) as the engine's own. */
  toGiac: (text: string) => string;
  onAxis: (axis: "x" | "y") => void;
  /** A change made on the page itself: the movable line, a text dragged, points selected. */
  onPage: (fn: (p: DataStatsPage) => DataStatsPage) => void;
  /** A point dragged to new values: each list's item (from 0) and what it now holds. */
  onData?: (changes: { name: string; index: number; value: number }[]) => void;
  /** The window as drawn, for Zoom In/Out and Window Settings. */
  onWindow: (w: GraphWindow | null) => void;
  /** What the lists turned out to be, which changes what the menu offers. */
  onInfo?: (info: DataInfo) => void;
  /** Graph Trace's readout, for screen readers. */
  onSay?: (text: string) => void;
}) {
  const [raw, setRaw] = useState<{ x: Values | null; y: Values | null; xFreq: number[]; yFreq: number[]; split: string[] | null; edges: number[] | null }>({
    x: null,
    y: null,
    xFreq: [],
    yFreq: [],
    split: null,
    edges: null,
  });
  const [extra, setExtra] = useState<{
    fns: [number, number][][];
    values: { at: number; label: string }[];
    shade?: { parts: [number, number][][]; area: number; label?: string };
  }>({ fns: [], values: [] });
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  // What the last drawing put where: points (for clicks), texts (for dragging) and the trace's readout.
  const marks = useRef<Mark[]>([]);
  const textBoxes = useRef<{ x: number; y: number; w: number; h: number }[]>([]);
  const hots = useRef<Hot[]>([]);
  const ghosts = useRef<Ghost[]>([]);
  // What the pointer is over (its label, as the handheld shows one), and a box being dragged round points.
  const [hover, setHover] = useState<{ text: string; x: number; y: number; centre: boolean } | null>(null);
  const [lasso, setLasso] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  // A new plot under a still pointer: what it was over has gone.
  useEffect(() => setHover(null), [page.plot, page.x, page.y, page.split, page.bins, page.window]);
  const said = useRef("");

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // The lists' values, fetched afresh when the page's variables change: an opened document's are replayed after the page shows.
  useEffect(() => {
    if (!giac || !ready) return;
    let cancelled = false;
    void (async () => {
      const get = async (name?: string) => (name ? await giac(`evalf(${RENAME_IN[name] ?? name})`) : "");
      const x = page.x ? parseValues(await get(page.x)) : null;
      const y = page.y ? parseValues(await get(page.y)) : null;
      const xFreq = parseNumbers(await get(page.xSummary));
      const yFreq = parseNumbers(await get(page.ySummary));
      const s = page.split ? parseValues(await get(page.split)) : null;
      // A split list of numbers splits by each number, as categories.
      const split = s ? (forceValues(s, "cat").cats ?? null) : null;
      let edges: number[] | null = null;
      if (page.binEdges)
        try {
          edges = parseNumbers(await giac(`evalf(${toGiac(page.binEdges)})`)).filter(Number.isFinite);
        } catch {
          edges = [];
        }
      if (!cancelled) setRaw({ x, y, xFreq, yFreq, split, edges });
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- toGiac changes each render; the bins' text stands for it
  }, [giac, ready, defined, page.x, page.y, page.xSummary, page.ySummary, page.split, page.binEdges]);

  // A point being dragged: the item's new values in the x and y lists, drawn (and worked into every
  // statistic) until the lists come back from the engine with them.
  const [nudge, setNudge] = useState<{ index: number; x?: number; y?: number } | null>(null);
  useEffect(() => setNudge(null), [raw]);
  const nudged = (v: Values | null, value: number | undefined) =>
    v && nudge && value !== undefined && !v.cats ? { ...v, nums: v.nums.map((n, i) => (i === nudge.index ? value : n)) } : v;
  // Force Numeric / Force Categorical, then which list is plotted: x along, or y up (drawn turned).
  const nx = nudge?.x;
  const ny = nudge?.y;
  const xv = useMemo(() => {
    const v = nudged(raw.x, nx);
    return v ? forceValues(v, page.forceX) : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- nudge.index is part of nx's change
  }, [raw.x, page.forceX, nx, nudge?.index]);
  const yv = useMemo(() => {
    const v = nudged(raw.y, ny);
    return v ? forceValues(v, page.forceY) : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- nudge.index is part of ny's change
  }, [raw.y, page.forceY, ny, nudge?.index]);
  const lay = layoutOf(xv, yv);
  const both = lay === "bothCat";
  const main = lay && lay !== "bothCat" ? lay.main : null;
  const two = Boolean(lay && lay !== "bothCat" && lay.two);
  const vertical = main === "y";
  const mainV = vertical ? yv : xv;
  const otherV = two ? (vertical ? xv : yv) : null;
  const summary = vertical ? page.xSummary : page.ySummary;
  const freq = vertical ? raw.xFreq : raw.yFreq;
  // A list of text is categorical: it makes dot charts, bar charts and pie charts, not dot plots.
  const categorical = Boolean(mainV?.cats);
  const plot = effectivePlot(logicalPage(page, { main, two }), categorical);
  const info: DataInfo = { xText: Boolean(raw.x?.cats), yText: Boolean(raw.y?.cats), main, categorical, two };
  const infoKey = JSON.stringify(info);
  const tellInfo = useRef(onInfo);
  tellInfo.current = onInfo;
  useEffect(() => {
    tellInfo.current?.(JSON.parse(infoKey) as DataInfo);
  }, [infoKey]);

  const one = ONE_VAR.includes(plot) || CAT_PLOTS.includes(plot);
  const cats = mainV?.cats;
  const nums = mainV?.nums;
  // Each category's count (or its summary list's total), in the page's Sort order.
  const counts = useMemo(() => (cats ? categoryCounts(cats, summary ? freq : undefined, page.sort) : null), [cats, summary, freq, page.sort]);
  // A summary list counts each value that many times; it has to hold whole numbers to do that.
  const expanded = useMemo(() => (!cats && summary && nums ? expandSummary(nums, freq) : null), [cats, summary, nums, freq]);
  const badSummary = Boolean(!cats && summary && !expanded);
  // Categorical values become their category's column number (0, 1 …), so a y list plots in columns.
  const xs = useMemo(() => {
    if (cats && counts) {
      const at = new Map(counts.map((c, i) => [c.name, i]));
      return cats.map((c) => at.get(c) ?? NaN);
    }
    return expanded ?? (summary ? [] : (nums ?? []));
  }, [cats, counts, expanded, summary, nums]);
  // The one-list plots leave out what isn't a number (an empty cell, text forced numeric).
  const values = useMemo(() => (one && !cats ? xs.filter(Number.isFinite) : xs), [one, cats, xs]);
  // Split Categories by Variable: the numbers in a band for each category of the split list.
  const bands = useMemo(
    () => (page.split && raw.split && one && !cats && !summary && nums ? splitGroups(nums, raw.split) : null),
    [page.split, raw.split, one, cats, summary, nums],
  );
  // Kept between renders, so what's worked out from them (the regression, the drawing) isn't redone each time.
  const ys = useMemo(() => (one || !otherV ? [] : otherV.nums.slice(0, xs.length)), [one, otherV, xs.length]);
  const pts = useMemo(
    () =>
      one
        ? []
        : xs
            .slice(0, ys.length)
            .map((x, i) => [x, ys[i]!] as [number, number])
            .filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y)),
    [one, xs, ys],
  );
  const edges = plot === "histogram" && page.binEdges && raw.edges && raw.edges.length > 1 ? raw.edges : null;
  const usable = !both && (counts ? counts.length > 0 : values.length > 0) && (one || pts.length > 0);
  const fitted = useMemo((): GraphWindow | null => {
    if (!usable) return null;
    if (counts && one) return categoryWindow(counts, plot);
    // Categories against a y list: a column for each category, the y list's spread up the side.
    if (counts) return { ...fitWindow({ ...page, plot }, pts.map((p) => p[0]), pts.map((p) => p[1])), xmin: -0.6, xmax: counts.length - 0.4 };
    if (edges) {
      const bars = edgeBars(values, edges, page.histScale);
      const span = edges.at(-1)! - edges[0]!;
      return { xmin: edges[0]! - span * 0.04, xmax: edges.at(-1)! + span * 0.04, ymin: 0, ymax: Math.max(1e-9, ...bars.map((b) => b.h)) * 1.15, xscl: 1, yscl: 1 };
    }
    const f = fitWindow({ ...page, plot }, values, ys);
    // Split bands: each band's stacks or bars are drawn on the tallest band's scale.
    if (bands && plot !== "box") {
      const tallest = bands.map((b) => fitWindow({ ...page, plot }, b.values, []).ymax);
      return { ...f, ymax: Math.max(...tallest) };
    }
    return f;
  }, [usable, counts, one, plot, page, pts, values, ys, edges, bands]);
  // The window is kept as the screen shows it; a plot up the y-axis works in it turned.
  const w: GraphWindow | null = page.window ? (vertical ? swapWindow(page.window) : page.window) : fitted;
  const tellWindow = useRef(onWindow);
  tellWindow.current = onWindow;
  const shownKey = JSON.stringify(w && (vertical ? swapWindow(w) : w));
  useEffect(() => {
    // A block, not an arrow's value: React would take what onWindow returns for a clean-up.
    tellWindow.current(JSON.parse(shownKey) as GraphWindow | null);
  }, [shownKey]);

  // Plot Function and Plot Value: worked out by the engine over the window (again when a slider moves).
  const fnKey = JSON.stringify([page.functions, page.values, page.shade, w && [w.xmin, w.xmax], xs.length]);
  useEffect(() => {
    if (!giac || !ready || !w) return;
    let cancelled = false;
    void (async () => {
      const fns: [number, number][][] = [];
      for (const f of page.functions ?? []) {
        try {
          const step = (w.xmax - w.xmin) / 120;
          const ys2 = parseNumbers(await giac(`evalf(seq(${toGiac(f)},x,${w.xmin},${w.xmax},${step}))`));
          fns.push(ys2.map((y, i) => [w.xmin + i * step, y]));
        } catch {
          fns.push([]);
        }
      }
      const vals: { at: number; label: string }[] = [];
      for (const v of page.values ?? []) {
        try {
          const at = parseNumbers(await giac(`evalf(${toGiac(v)})`))[0];
          if (at !== undefined) vals.push({ at, label: `${v} = ${shown(at, page.digits)}` });
        } catch {
          // A value that doesn't work out isn't drawn.
        }
      }
      // Shade Under Function: the curve between the bounds, and the area the engine works out under it.
      let shade: { parts: [number, number][][]; area: number; label?: string } | undefined;
      const s = page.shade;
      const f = s ? page.functions?.[s.fn] : undefined;
      if (s && f) {
        try {
          const parts: [number, number][][] = [];
          let total = 0;
          for (const r of [s, ...(s.also ? [s.also] : [])]) {
            const [a, b] = parseNumbers(await giac(`evalf([${toGiac(r.from)},${toGiac(r.to)}])`));
            if (!(Number.isFinite(a) && Number.isFinite(b) && a !== b)) continue;
            const lo = Math.min(a!, b!);
            const step = (Math.max(a!, b!) - lo) / 100;
            const ys2 = parseNumbers(await giac(`evalf(seq(${toGiac(f)},x,${lo},${lo + 100 * step},${step}))`));
            const area = parseNumbers(await giac(`evalf(int(${toGiac(f)},x,${a},${b}))`))[0];
            parts.push(ys2.slice(0, 101).map((y, i) => [lo + i * step, y]));
            total += area ?? NaN;
          }
          if (parts.length) shade = { parts, area: total, label: s.label };
        } catch {
          // Bounds that don't work out shade nothing.
        }
      }
      if (!cancelled) setExtra({ fns, values: vals, shade });
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fnKey stands for them
  }, [giac, ready, fnKey]);

  const reg = useMemo(() => {
    // Categories have no numeric x for a regression to fit.
    if (!page.regression || pts.length < 2 || counts) return null;
    try {
      const [rx, ry] = [pts.map((p) => p[0]), pts.map((p) => p[1])];
      const r = regression(page.regression, rx, ry);
      const r2 = r.rows.find(([k]) => k === "r²" || k === "R²");
      return { eqn: r.regEqn ?? "", r2: typeof r2?.[1] === "number" ? r2[1] : undefined };
    } catch {
      return null;
    }
  }, [page.regression, pts, counts]);

  // What residuals are measured from, as the handheld picks: the regression, else the movable line, else the first function.
  const movable = page.movable;
  const firstFn = extra.fns[0];
  const against = useMemo<((x: number) => number) | null>(() => {
    if (one || counts) return null;
    if (reg) return equationFn(reg.eqn);
    if (movable && movable.vx === undefined) return (x) => movable.m * x + movable.b;
    if (firstFn?.length) return sampled(firstFn);
    return null;
  }, [one, counts, reg, movable, firstFn]);
  const resid = useMemo(() => (against ? residuals(pts, against) : []), [against, pts]);
  const residualPlot = Boolean(page.residualPlot && against && resid.length && !vertical);

  // The curves Graph Trace can follow after the data (▲ ▼ move between them), each with its name.
  const curves = useMemo(() => {
    const out: { f: (x: number) => number; name: string }[] = [];
    if (one && !counts) {
      extra.fns.forEach((f, i) => out.push({ f: sampled(f), name: `f(x) = ${page.functions?.[i]}` }));
      return out;
    }
    if (counts) return out;
    if (reg) out.push({ f: equationFn(reg.eqn), name: "regression" });
    if (movable && movable.vx === undefined) out.push({ f: (x) => movable.m * x + movable.b, name: "movable line" });
    extra.fns.forEach((f, i) => out.push({ f: sampled(f), name: `f(x) = ${page.functions?.[i]}` }));
    return out;
  }, [one, counts, reg, movable, extra.fns, page.functions]);

  // Movable line: dragging near its middle slides it, nearer an end turns it about the middle.
  const drag = useRef<
    | { mode: "slide" | "turn" | "vslide"; cx: number }
    | { mode: "text"; i: number; dx: number; dy: number }
    | { mode: "box"; x0: number; y0: number }
    /** A point: it moves along the plotted list (along), up the other one (up), or both. */
    | { mode: "point"; index: number; x0: number; y0: number; moved: boolean; along: boolean; up: boolean }
    | null
  >(null);
  const toWorld = (e: ReactPointerEvent) => {
    const r = canvas.current!.getBoundingClientRect();
    // With the residual plot under it, the data fills the top two thirds.
    const h = residualPlot ? r.height * (2 / 3) : r.height;
    return { x: w!.xmin + ((e.clientX - r.left) / r.width) * (w!.xmax - w!.xmin), y: w!.ymax - ((e.clientY - r.top) / h) * (w!.ymax - w!.ymin) };
  };

  const fs = Math.max(9, size.w * 0.028);

  useEffect(() => {
    const c = canvas.current;
    if (!c || !size.w || !size.h) return;
    const dpr = window.devicePixelRatio || 1;
    c.width = size.w * dpr;
    c.height = size.h * dpr;
    const g = c.getContext("2d");
    if (!g) return;
    const screen = () => g.setTransform(dpr, 0, 0, dpr, 0, 0);
    // The screen's maths face, by the name the page loaded it under, for the labels drawn on the canvas.
    const mathStack = () => `${getComputedStyle(c).getPropertyValue("--font-casmath").trim() || "Times New Roman"}, "Times New Roman", Times, serif`;
    screen();
    g.fillStyle = palette.casScreen;
    g.fillRect(0, 0, size.w, size.h);
    g.font = `${fs}px Arial, Helvetica, sans-serif`;
    marks.current = [];
    hots.current = [];
    ghosts.current = [];
    const stops: Stop[] = [];

    // Insert Text: drawn upright on the screen, over everything; the selected one boxed.
    const drawTexts = () => {
      screen();
      g.font = `${fs}px Arial, Helvetica, sans-serif`;
      g.textAlign = "left";
      textBoxes.current = (page.texts ?? []).map((t, i) => {
        const x = t.x * size.w;
        const y = t.y * size.h;
        const tw = g.measureText(t.text).width;
        g.fillStyle = palette.casInk;
        g.fillText(t.text, x, y + fs * 0.8);
        if (page.textSel === i) {
          g.strokeStyle = PLOT;
          g.setLineDash([3, 2]);
          g.lineWidth = 1;
          g.strokeRect(x - 2, y - 1, tw + 4, fs * 1.1);
          g.setLineDash([]);
        }
        return { x: x - 2, y: y - 1, w: tw + 4, h: fs * 1.1 };
      });
    };
    // Graph Trace: a ring at the stop and what it says there; the readout goes to screen readers too.
    const drawTrace = () => {
      if (!page.trace) return;
      screen();
      const targets = [stops, ...curveStops()];
      const k = ((page.trace.target % targets.length) + targets.length) % targets.length;
      const list = targets[k]!;
      if (!list.length) return;
      const s = list[((page.trace.i % list.length) + list.length) % list.length]!;
      g.strokeStyle = SELECTED;
      g.lineWidth = 2;
      g.beginPath();
      g.arc(s.sx, s.sy, fs * 0.45, 0, Math.PI * 2);
      g.stroke();
      g.font = `${fs}px Arial, Helvetica, sans-serif`;
      const tw = g.measureText(s.text).width;
      const bx = Math.min(Math.max(2, s.sx + fs * 0.6), size.w - tw - fs * 0.6);
      const by = Math.max(fs * 0.2, Math.min(s.sy - fs * 1.8, size.h - fs * 1.6));
      g.fillStyle = "rgba(255,255,255,0.92)";
      g.fillRect(bx - 3, by, tw + 6, fs * 1.3);
      g.strokeStyle = SELECTED;
      g.lineWidth = 1;
      g.strokeRect(bx - 3, by, tw + 6, fs * 1.3);
      g.fillStyle = palette.casInk;
      g.textAlign = "left";
      g.fillText(s.text, bx, by + fs * 0.95);
      if (said.current !== s.text) {
        said.current = s.text;
        onSay?.(s.text);
      }
    };
    let curveStops: () => Stop[][] = () => [];

    if (!w) {
      g.fillStyle = palette.casInk;
      g.textAlign = "center";
      g.font = `${fs * 1.4}px ${mathStack()}`;
      g.fillText(
        both
          ? "Two categorical lists: split one by the other"
          : badSummary
            ? "Frequencies must be whole numbers"
            : page.x || page.y
              ? "No data in this variable"
              : "No lists yet. Name a spreadsheet column first.",
        size.w / 2,
        size.h / 2,
      );
      drawTexts();
      return;
    }

    // A pie chart has no axes: each category's slice, named, clockwise from the top.
    if (plot === "pie" && counts) {
      const total = counts.reduce((n, c) => n + c.n, 0);
      const cx = size.w / 2;
      const cy = size.h / 2;
      const r = Math.min(size.w, size.h) * 0.34;
      pieSlices(counts).forEach((sl, i) => {
        g.fillStyle = SLICES[i % SLICES.length]!;
        g.beginPath();
        g.moveTo(cx, cy);
        g.arc(cx, cy, r, sl.from, sl.to);
        g.closePath();
        g.fill();
        g.strokeStyle = palette.casScreen;
        g.lineWidth = 1.5;
        g.stroke();
        if (!sl.share) return;
        const mid = (sl.from + sl.to) / 2;
        const lx = cx + Math.cos(mid) * r * 1.1;
        const ly = cy + Math.sin(mid) * r * 1.1;
        g.fillStyle = palette.casInk;
        g.textAlign = Math.cos(mid) > 0.15 ? "left" : Math.cos(mid) < -0.15 ? "right" : "center";
        const room = Math.cos(mid) > 0.15 ? size.w - lx : Math.cos(mid) < -0.15 ? lx : size.w;
        const full = `${sl.name}: ${shown(sl.n, page.digits)} (${shown((sl.n / (total || 1)) * 100, page.digits)}%)`;
        // Show All Labels adds each slice's count and share of the whole.
        g.fillText(fit(g, page.labels ? full : sl.name, room - fs * 0.3), lx, ly + (Math.sin(mid) > 0.5 ? fs * 0.8 : Math.sin(mid) < -0.5 ? 0 : fs * 0.35));
        stops.push({ sx: cx + Math.cos(mid) * r * 0.6, sy: cy + Math.sin(mid) * r * 0.6, text: full });
      });
      drawTrace();
      drawTexts();
      return;
    }

    // Logical coordinates: the plotted list along (width lw), its counts or the other list up (height lh).
    // Up the y-axis, the canvas turns them: screen x = lh − y, screen y = lw − x.
    const lw = vertical ? size.h : size.w;
    const lh = vertical ? size.w : size.h;
    const logical = () => (vertical ? g.setTransform(0, -dpr, -dpr, 0, lh * dpr, lw * dpr) : screen());
    const S = (lx: number, ly: number): [number, number] => (vertical ? [lh - ly, lw - lx] : [lx, ly]);
    /** Text at a logical place, drawn upright: the place as it falls on the screen, with the alignment given for each way round. */
    const put = (text: string, at: [number, number], align: CanvasRenderingContext2D["textAlign"], turned?: { dx: number; dy: number; align: CanvasRenderingContext2D["textAlign"] }) => {
      const [sx, sy] = S(at[0], at[1]);
      screen();
      g.textAlign = vertical && turned ? turned.align : align;
      g.fillText(text, sx + (vertical && turned ? turned.dx : 0), sy + (vertical && turned ? turned.dy : 0));
      logical();
    };
    logical();

    // One-list plots stand on the axis with its numbers beside it; two-list plots put the axes through 0.
    // Show Residual Plot gives the lower third to the residuals.
    const plotH = one ? lh - fs * (vertical ? 3.2 : 1.6) : residualPlot ? lh * (2 / 3) : lh;
    const X = (x: number) => ((x - w.xmin) / (w.xmax - w.xmin)) * lw;
    // Split bands: each band its own height, stacked from the top; Y works in the band being drawn.
    let bandTop = 0;
    let bandH = plotH;
    const Y = (y: number) => bandTop + ((w.ymax - y) / (w.ymax - w.ymin)) * bandH;

    // Grid behind everything: a line at every x tick (not between categories), and every y tick where
    // y means something (a histogram's or bar chart's scale, a normal probability plot's z; not dot or box plots).
    const yMeans = (!one || plot === "histogram" || plot === "normprob" || plot === "bar") && !bands;
    // A scale that counts things is numbered in whole numbers: no half a student.
    const counting = (plot === "histogram" && (page.histScale ?? "count") === "count") || plot === "bar";
    const yTicks = () => (counting ? ticks(w.ymin, w.ymax).filter((t) => Number.isInteger(t)) : ticks(w.ymin, w.ymax));
    g.strokeStyle = palette.casRule;
    g.lineWidth = 0.5;
    g.beginPath();
    if (!counts)
      for (const t of ticks(w.xmin, w.xmax)) {
        g.moveTo(X(t), 0);
        g.lineTo(X(t), plotH);
      }
    if (yMeans)
      for (const t of yTicks()) {
        g.moveTo(0, Y(t));
        g.lineTo(lw, Y(t));
      }
    g.stroke();

    // A histogram's frequencies (or a normal probability plot's z) up the left edge, as the handheld numbers them.
    // Drawn again once the bars are in (below), so a bar at the edge doesn't cover them.
    const scaleNumbers = () => {
      for (const t of yTicks()) {
        const y = Y(t);
        if (y < fs * 0.8 || y > plotH - fs * 0.3) continue;
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(fs * 0.4, y);
        g.stroke();
        put(shown(t), [fs * 0.55, y + fs * 0.35], "left", { dx: 0, dy: -fs * 0.9, align: "center" });
      }
    };

    // Axes and tick labels.
    g.strokeStyle = palette.casInk;
    g.fillStyle = palette.casLabel;
    g.lineWidth = 1;
    const base = one ? plotH : Y(Math.max(w.ymin, Math.min(w.ymax, 0)));
    g.beginPath();
    g.moveTo(0, base);
    g.lineTo(lw, base);
    // Categories have no x = 0: the y-axis stays at the left edge.
    const left = counts ? 0 : X(Math.max(w.xmin, Math.min(w.xmax, 0)));
    if (!one) {
      g.moveTo(left, 0);
      g.lineTo(left, plotH);
    }
    g.stroke();
    if (counts) {
      // Each category's name under its column (above the axis for a y list, as numbers are); up the y-axis, beside it.
      const room = (one ? X(1) - X(0) : vertical ? lh * 0.4 : X(1) - X(0)) - fs * 0.3;
      counts.forEach((c, i) => {
        if (X(i) < 0 || X(i) > lw) return;
        // Up the y-axis, the name ends just left of the axis: 1.3 em back from where it sits under a column, less a gap.
        const name = fit(g, c.name, vertical && one ? fs * 2.7 : room);
        if (one) put(name, [X(i), base + fs * 1.3], "center", { dx: fs * 0.9, dy: fs * 0.35, align: "right" });
        else put(name, [X(i), plotH - fs * 0.4], "center", { dx: 0, dy: -fs * 0.4, align: "left" });
      });
    } else
      for (const t of ticks(w.xmin, w.xmax)) {
        g.beginPath();
        g.moveTo(X(t), base);
        g.lineTo(X(t), base + (one ? fs * 0.4 : -fs * 0.4));
        g.stroke();
        put(shown(t), [X(t), one ? base + fs * 1.3 : base - fs * 0.6], "center", { dx: one ? fs * 0.9 : fs * 0.2, dy: fs * 0.35, align: one ? "right" : "left" });
      }
    if (!one) {
      for (const t of ticks(w.ymin, w.ymax))
        if (t !== 0 || counts) put(shown(t), [left + fs * 0.3, Y(t) + fs * 0.35], "left", { dx: 0, dy: -fs * 0.2, align: "center" });
    } else if (yMeans) scaleNumbers();

    const dotR = Math.max(2.5, size.w * 0.008);
    const dot = (x: number, y: number, r = dotR) => {
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    };
    /** A point a click can select: its screen place, kept for hit-testing. */
    const mark = (lx: number, ly: number, r: number, index: number, text: string, tip = text) => {
      const [sx, sy] = S(lx, ly);
      marks.current.push({ sx, sy, r, index, text, tip });
    };
    /** A bar or a part of a box plot, from its logical corners: what's under the pointer there, and what it says. */
    const hot = (lx0: number, ly0: number, lx1: number, ly1: number, indices: number[], tip: string, at: [number, number], bar = false) => {
      const [ax, ay] = S(lx0, ly0);
      const [bx, by] = S(lx1, ly1);
      hots.current.push({ x0: Math.min(ax, bx), y0: Math.min(ay, by), x1: Math.max(ax, bx), y1: Math.max(ay, by), indices, tip, at: S(at[0], at[1]), bar });
    };
    const ghost = (lx: number, ly: number, index: number, ring: boolean) => {
      const [sx, sy] = S(lx, ly);
      ghosts.current.push({ sx, sy, index, ring });
    };
    const stop = (lx: number, ly: number, text: string) => {
      const [sx, sy] = S(lx, ly);
      stops.push({ sx, sy, text });
    };
    const label = (text: string, at: [number, number]) => {
      g.fillStyle = palette.casInk;
      put(text, at, "center", { dx: fs * 0.3, dy: fs * 0.35, align: "left" });
    };
    const name = vertical ? page.y : page.x;
    g.fillStyle = g.strokeStyle = PLOT;

    /** One numeric list's plot, in the band set by bandTop and bandH. */
    const drawOne = (vals: number[], idx: number[], tag: string) => {
      g.fillStyle = g.strokeStyle = PLOT;
      const bottom = bandTop + bandH;
      if (plot === "dot") {
        const r = Math.max(3, size.w * 0.009);
        const seen = new Map<number, number>();
        dotStacks(vals).forEach(([x, h], j) => {
          const ly = bottom - 2 - (h - 0.5) * r * 2.3;
          dot(X(x), ly, r);
          mark(X(x), ly, r, idx[j]!, `${tag}${name} = ${shown(x, page.digits)}`, shown(x, page.digits));
          seen.set(x, h);
        });
        // One stop for each value, at the top of its stack.
        for (const [x, h] of [...seen].sort((a, b) => a[0] - b[0]))
          stop(X(x), bottom - 2 - (h - 0.5) * r * 2.3, `${tag}${name} = ${shown(x, page.digits)}${h > 1 ? ` (${h} values)` : ""}`);
      } else if (plot === "box") {
        const b = boxPlot(vals, page.extendWhiskers);
        const mid = bandTop + bandH * 0.5;
        const half = bandH * 0.14;
        g.lineWidth = 1.5;
        // Filled, with its lines in black, as the handheld draws a box plot.
        g.fillStyle = page.fill ?? BOX_FILL;
        g.fillRect(X(b.q1), mid - half, X(b.q3) - X(b.q1), half * 2);
        g.strokeStyle = palette.casInk;
        g.strokeRect(X(b.q1), mid - half, X(b.q3) - X(b.q1), half * 2);
        g.beginPath();
        g.moveTo(X(b.median), mid - half);
        g.lineTo(X(b.median), mid + half);
        g.moveTo(X(b.lo), mid);
        g.lineTo(X(b.q1), mid);
        g.moveTo(X(b.q3), mid);
        g.lineTo(X(b.hi), mid);
        g.stroke();
        for (const o of b.outliers) {
          g.beginPath();
          g.moveTo(X(o) - 4, mid - 4);
          g.lineTo(X(o) + 4, mid + 4);
          g.moveTo(X(o) + 4, mid - 4);
          g.lineTo(X(o) - 4, mid + 4);
          g.stroke();
        }
        const five: [string, number][] = [
          [page.extendWhiskers || !b.outliers.length ? "minX" : "Lower whisker", b.lo],
          ["Q1", b.q1],
          ["Median", b.median],
          ["Q3", b.q3],
          [page.extendWhiskers || !b.outliers.length ? "maxX" : "Upper whisker", b.hi],
        ];
        const outs = b.outliers.map((o): [string, number] => ["Outlier", o]);
        for (const [k, v] of [...five, ...outs].sort((p, q) => p[1] - q[1])) stop(X(v), mid, `${tag}${k} = ${shown(v, page.digits)}`);
        // Hovering over a part names it, above the box (Q₁: 2, Median: 3); the values have no dots, but a box dragged round them selects them.
        const TIP: Record<string, string> = { minX: "MinX", maxX: "MaxX", Q1: "Q₁", Q3: "Q₃" };
        for (const [k, v] of [...five, ...outs]) {
          const at = vals.flatMap((u, j) => (u === v ? [idx[j]!] : []));
          hot(X(v) - 4, mid - half - 2, X(v) + 4, mid + half + 2, k === "Outlier" ? at : [], `${tag}${TIP[k] ?? k}: ${shown(v, page.digits)}`, [X(v), mid - half - fs * 0.2]);
        }
        vals.forEach((v, j) => ghost(X(v), mid, idx[j]!, true));
      } else if (plot === "histogram") {
        const bins = page.bins ?? autoBins(vals);
        const bars = edges ? edgeBars(vals, edges, page.histScale) : histogramBars(vals, bins, page.histScale);
        bars.forEach((bin, k) => {
          // Its points, for a click to select and for hovering to count: the last bar takes its right edge too.
          const last = k === bars.length - 1;
          const inBar = vals.flatMap((v, j) => (v >= bin.from && (v < bin.to || (last && v <= bin.to)) ? [idx[j]!] : []));
          const n = inBar.length;
          hot(X(bin.from), Y(bin.h), X(bin.to), Y(0), inBar, `${tag}[${bin.from.toFixed(3)}, ${bin.to.toFixed(3)}) ${n} ${n === 1 ? "point" : "points"}`, [(X(bin.from) + X(bin.to)) / 2, Y(bin.h) - fs * 0.2], true);
          g.fillStyle = page.fill ?? palette.casSelectParent;
          g.fillRect(X(bin.from), Y(bin.h), X(bin.to) - X(bin.from), Y(0) - Y(bin.h));
          g.strokeStyle = PLOT;
          g.strokeRect(X(bin.from), Y(bin.h), X(bin.to) - X(bin.from), Y(0) - Y(bin.h));
          if (page.labels) label(shown(bin.h, page.digits), [(X(bin.from) + X(bin.to)) / 2, Y(bin.h) - fs * 0.3]);
          stop((X(bin.from) + X(bin.to)) / 2, Y(bin.h), `${tag}[${shown(bin.from, page.digits)}, ${shown(bin.to, page.digits)}): ${shown(bin.h, page.digits)}`);
        });
        vals.forEach((v, j) => ghost(X(v), Y(0) - 2, idx[j]!, false));
        if (page.normalPdf && vals.length > 1 && !edges) {
          // The normal curve with the data's mean and sd, on the bars' scale.
          const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
          const sd = Math.sqrt(vals.reduce((a, b) => a + (b - mean) ** 2, 0) / (vals.length - 1));
          g.strokeStyle = palette.casF3;
          g.lineWidth = 1.5;
          g.beginPath();
          for (let i = 0; i <= 160; i++) {
            const x = w.xmin + ((w.xmax - w.xmin) * i) / 160;
            const y = normalCurve(x, mean, sd, vals.length, bins.width, page.histScale);
            if (i) g.lineTo(X(x), Y(y));
            else g.moveTo(X(x), Y(y));
          }
          g.stroke();
        }
      } else if (plot === "normprob") {
        const order = vals.map((v, j) => [v, idx[j]!] as const).sort((a, b) => a[0] - b[0]);
        normalScores(vals).forEach(([x, z], j) => {
          dot(X(x), Y(z));
          mark(X(x), Y(z), dotR, order[j]![1], `${tag}${name} = ${shown(x, page.digits)}, z = ${shown(z, page.digits)}`, `(${shown(x, page.digits)},${shown(z, page.digits)})`);
          stop(X(x), Y(z), `${tag}${name} = ${shown(x, page.digits)}, z = ${shown(z, page.digits)}`);
        });
      }
    };

    if (plot === "dotchart" && counts && cats) {
      // A stack of dots over each category, one for each time it appears; tall stacks get smaller dots to fit.
      const most = Math.max(1, ...counts.map((c) => Math.round(c.n)));
      const r = Math.min(Math.max(3, size.w * 0.009), (plotH - fs) / (most * 2.3));
      counts.forEach((c, i) => {
        // Without a summary list, each dot is one of the list's entries, in order.
        const items = summary ? [] : cats.flatMap((k, j) => (k === c.name ? [j] : []));
        for (let h = 1; h <= Math.round(c.n); h++) {
          const ly = plotH - 2 - (h - 0.5) * r * 2.3;
          dot(X(i), ly, r);
          if (items[h - 1] !== undefined) mark(X(i), ly, r, items[h - 1]!, `${name} = ${c.name}`, c.name);
        }
        stop(X(i), plotH - 2 - (Math.round(c.n) - 0.5) * r * 2.3, `${c.name}: ${shown(c.n, page.digits)}`);
      });
    } else if (plot === "bar" && counts) {
      const half = (X(1) - X(0)) * 0.32;
      counts.forEach((c, i) => {
        const inBar = summary || !cats ? [] : cats.flatMap((k, j) => (k === c.name ? [j] : []));
        hot(X(i) - half, Y(c.n), X(i) + half, Y(0), inBar, `${c.name}: ${shown(c.n, page.digits)}`, [X(i), Y(c.n) - fs * 0.2], true);
        g.fillStyle = page.fill ?? palette.casSelectParent;
        g.fillRect(X(i) - half, Y(c.n), half * 2, Y(0) - Y(c.n));
        g.strokeStyle = PLOT;
        g.strokeRect(X(i) - half, Y(c.n), half * 2, Y(0) - Y(c.n));
        if (page.labels) label(shown(c.n, page.digits), [X(i), Y(c.n) - fs * 0.3]);
        stop(X(i), Y(c.n), `${c.name}: ${shown(c.n, page.digits)}`);
      });
    } else if (one && bands) {
      // A band for each category of the split list, named at its left, each with its own plot of the values in it.
      const gap = fs * 0.3;
      const each = (plotH - gap * (bands.length - 1)) / bands.length;
      bands.forEach((b, k) => {
        bandTop = k * (each + gap);
        bandH = each;
        const idx = (nums ?? []).flatMap((v, j) => (raw.split?.[j] === b.name && Number.isFinite(v) ? [j] : []));
        drawOne(b.values, idx, `${b.name}: `);
        if (k) {
          g.strokeStyle = palette.casRule;
          g.lineWidth = 0.5;
          g.beginPath();
          g.moveTo(0, bandTop - gap / 2);
          g.lineTo(lw, bandTop - gap / 2);
          g.stroke();
        }
        g.fillStyle = palette.casLabel;
        put(fit(g, b.name, lw * 0.4), [fs * 0.3, bandTop + fs * 1.1], "left", { dx: -fs * 0.9, dy: 0, align: "right" });
      });
      bandTop = 0;
      bandH = plotH;
    } else if (one) {
      const idx = expanded ? values.map((_, j) => j) : (nums ?? []).flatMap((v, j) => (Number.isFinite(v) ? [j] : []));
      drawOne(values, idx, "");
    } else {
      const ordered = pts.slice().sort((a, b) => a[0] - b[0]);
      if (plot === "xyline" || page.connect) {
        g.lineWidth = 1.2;
        g.beginPath();
        ordered.forEach(([x, y], i) => (i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y))));
        g.stroke();
      }
      const yName = vertical ? page.x : page.y;
      const xText = (x: number) => (counts ? (counts[x]?.name ?? "") : shown(x, page.digits));
      const pair = (x: number, y: number) => `${name} = ${xText(x)}, ${yName} = ${shown(y, page.digits)}`;
      xs.slice(0, ys.length).forEach((x, j) => {
        const y = ys[j]!;
        if (!Number.isFinite(x) || !Number.isFinite(y)) return;
        dot(X(x), Y(y));
        mark(X(x), Y(y), dotR, j, pair(x, y), `(${xText(x)},${shown(y, page.digits)})`);
      });
      for (const [x, y] of ordered) stop(X(x), Y(y), pair(x, y));
    }

    // Selected points (Select All Points, or a click): ringed, and what a single one is, said at the top left.
    const sel = page.selected;
    if (sel) {
      screen();
      const has = (i: number) => sel === "all" || sel.includes(i);
      const chosen = marks.current.filter((m) => has(m.index));
      // As the handheld marks what's selected: filled pale inside a heavy black edge, a dot, a bar
      // holding any selected value, or a ring on a box plot's line for each selected value.
      g.strokeStyle = palette.casInk;
      g.lineWidth = 2.5;
      for (const h of hots.current)
        if (h.bar && h.indices.some(has)) {
          g.fillStyle = PALE;
          g.fillRect(h.x0, h.y0, h.x1 - h.x0, h.y1 - h.y0);
          g.strokeRect(h.x0, h.y0, h.x1 - h.x0, h.y1 - h.y0);
        }
      const rings = ghosts.current.filter((gh) => gh.ring && has(gh.index));
      for (const m of [...chosen, ...rings.map((gh) => ({ sx: gh.sx, sy: gh.sy, r: Math.max(3, size.w * 0.009) }))]) {
        g.fillStyle = PALE;
        g.beginPath();
        g.arc(m.sx, m.sy, m.r, 0, Math.PI * 2);
        g.fill();
        g.stroke();
      }
      const count = chosen.length || ghosts.current.filter((gh) => has(gh.index)).length;
      g.fillStyle = SELECTED;
      g.textAlign = "left";
      if (count) g.fillText(chosen.length === 1 ? chosen[0]!.text : `${count} points selected`, fs * 0.5, fs * 1.3);
      logical();
    }

    // The scale's numbers once more, over any bar that covered them.
    if (one && yMeans && (plot === "histogram" || plot === "bar")) {
      g.strokeStyle = palette.casInk;
      g.fillStyle = palette.casInk;
      g.lineWidth = 1;
      g.font = `${fs}px Arial, Helvetica, sans-serif`;
      scaleNumbers();
    }

    // What Analyze added, with its equation written at the top, as on the handheld.
    const labels: { text: string; colour: string }[] = [];
    const curve = (f: (x: number) => number, colour: string) => {
      g.strokeStyle = colour;
      g.lineWidth = 1.6;
      g.beginPath();
      let on = false;
      for (let i = 0; i <= 200; i++) {
        const x = w.xmin + ((w.xmax - w.xmin) * i) / 200;
        const y = f(x);
        if (!Number.isFinite(y)) {
          on = false;
          continue;
        }
        if (on) g.lineTo(X(x), Y(y));
        else g.moveTo(X(x), Y(y));
        on = true;
      }
      g.stroke();
    };
    if (reg) {
      curve(equationFn(reg.eqn), palette.casF1);
      labels.push({ text: `y = ${reg.eqn.replace(/(-?\d+\.\d{5,})/g, (n) => shown(Number(n), page.digits)).replace(/\*/g, "·").replace(/\+[-−]/g, "−")}`, colour: palette.casF1 });
      if (page.diagnostics && reg.r2 !== undefined) labels.push({ text: `r² = ${shown(reg.r2, page.digits)}`, colour: palette.casF1 });
    }
    if (page.movable?.vx !== undefined) {
      // One list's movable line: up the plot at its x, labelled with it.
      const vx = page.movable.vx;
      g.strokeStyle = palette.casInk;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(X(vx), Y(w.ymin));
      g.lineTo(X(vx), Y(w.ymax));
      g.stroke();
      g.fillStyle = palette.casInk;
      g.textAlign = "left";
      g.font = `${fs}px ${mathStack()}`;
      g.fillText(shown(vx, page.digits), X(vx) + fs * 0.6, Y((w.ymin + w.ymax) / 2));
    } else if (page.movable) {
      const { m, b } = page.movable;
      curve((x) => m * x + b, palette.casLabel);
      labels.push({ text: `y = ${shown(m, page.digits)}·x ${b < 0 ? "−" : "+"} ${shown(Math.abs(b), page.digits)}`, colour: palette.casLabel });
    }
    if (extra.shade) {
      let drawn = false;
      for (const part of extra.shade.parts) {
        const sp = part.filter(([, y]) => Number.isFinite(y));
        if (sp.length < 2) continue;
        g.fillStyle = "rgba(214, 39, 28, 0.18)";
        g.beginPath();
        g.moveTo(X(sp[0]![0]), Y(0));
        for (const [x, y] of sp) g.lineTo(X(x), Y(y));
        g.lineTo(X(sp.at(-1)![0]), Y(0));
        g.closePath();
        g.fill();
        drawn = true;
      }
      // Shade P value names its area as the test's P value; Shade Under Function shows the area it worked out.
      if (drawn) labels.push({ text: extra.shade.label ?? `Area = ${shown(extra.shade.area, page.digits)}`, colour: FN });
    }
    extra.fns.forEach((f, i) => {
      g.strokeStyle = FN;
      g.lineWidth = 1.6;
      g.beginPath();
      f.forEach(([x, y], j) => (j && Number.isFinite(y) ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y))));
      g.stroke();
      labels.push({ text: `f(x) = ${page.functions?.[i]}`, colour: FN });
    });
    for (const v of extra.values) {
      g.strokeStyle = palette.casF3;
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(X(v.at), 0);
      g.lineTo(X(v.at), plotH);
      g.stroke();
      labels.push({ text: v.label, colour: palette.casF3 });
    }
    // Residuals: from the regression, else the movable line, else the first plotted function.
    if (against && resid.length) {
      const f = against;
      if (page.residualSquares) {
        g.strokeStyle = palette.casF5;
        g.fillStyle = "rgba(138, 92, 194, 0.15)";
        g.lineWidth = 1;
        let sum = 0;
        for (const [x, r] of resid) {
          sum += r * r;
          // A square on screen: as wide as the gap is tall.
          const side = Math.abs(Y(f(x)) - Y(f(x) + r));
          g.fillRect(X(x), Math.min(Y(f(x)), Y(f(x) + r)), side, side);
          g.strokeRect(X(x), Math.min(Y(f(x)), Y(f(x) + r)), side, side);
        }
        labels.push({ text: `Sum of squares = ${shown(sum, page.digits)}`, colour: palette.casF5 });
      }
      if (residualPlot) {
        const top = plotH + fs * 0.4;
        const h = size.h - top - fs * 0.3;
        const big = Math.max(...resid.map(([, r]) => Math.abs(r)), 1e-9) * 1.15;
        const RY = (r: number) => top + h / 2 - (r / big) * (h / 2);
        g.strokeStyle = palette.casInk;
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(0, plotH);
        g.lineTo(size.w, plotH);
        g.stroke();
        g.strokeStyle = palette.casRule;
        g.beginPath();
        g.moveTo(0, RY(0));
        g.lineTo(size.w, RY(0));
        g.stroke();
        g.fillStyle = PLOT;
        for (const [x, r] of resid) dot(X(x), RY(r));
        g.fillStyle = palette.casLabel;
        g.textAlign = "left";
        g.fillText(`residual (±${shown(big, page.digits)})`, fs * 0.3, top + fs * 0.9);
      }
    }

    // Each curve's stops for Graph Trace: a fiftieth of the window apart, starting in the middle.
    curveStops = () =>
      curves.map((cv) => {
        const out: Stop[] = [];
        const dx = (w.xmax - w.xmin) / 50;
        for (let i = -25; i <= 25; i++) {
          const x = (w.xmin + w.xmax) / 2 + i * dx;
          const y = cv.f(x);
          if (!Number.isFinite(y)) continue;
          const [sx, sy] = S(X(x), Y(y));
          out.push({ sx, sy, text: `${cv.name}: x = ${shown(x, page.digits)}, y = ${shown(y, page.digits)}` });
        }
        // Start in the middle of the window.
        const mid = Math.floor(out.length / 2);
        return [...out.slice(mid), ...out.slice(0, mid)];
      });

    screen();
    g.textAlign = "right";
    // Hide Text: the lines and shading stay, what they say doesn't (a class can guess the equation first).
    (page.hideText ? [] : labels).forEach((l, i) => {
      g.fillStyle = l.colour;
      g.fillText(l.text, size.w - fs * 0.5, fs * (1.3 + i * 1.25));
    });
    drawTrace();
    drawTexts();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- onSay only reports; it needn't redraw
  }, [size, w, page, plot, counts, cats, badSummary, both, values, xs, ys, pts, one, reg, extra, against, resid, residualPlot, vertical, bands, edges, curves, expanded, nums, raw.split, summary, fs]);

  // A trace that's ended starts its readout afresh next time.
  useEffect(() => {
    if (!page.trace) said.current = "";
  }, [page.trace]);

  // The axis the counts run along names what they measure (Frequency, z-Quantile …), or the summary list.
  const countTitle = one && !summary ? yAxisTitle({ ...page, plot }) : undefined;
  const axisLabel = (axis: "x" | "y") => {
    const name = axis === "x" ? (page.x ?? page.xSummary) : (page.y ?? page.ySummary);
    // The axis the plot doesn't run along carries its title when there's no list on it.
    const countsAxis = (vertical ? "x" : "y") === axis;
    const title = countsAxis && main && !(axis === "x" ? page.x : page.y) ? countTitle : undefined;
    return (
      <button
        type="button"
        tabIndex={-1}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => onAxis(axis)}
        aria-label={title ? `${axis}-axis: ${title}; add a ${axis} variable` : name ? `${axis} variable ${name}; change` : `Add ${axis} variable`}
        className={`${axis === "x"
            ? "flex h-[7cqw] w-full items-center justify-center bg-casRule text-[3.6cqw] text-casLabel"
            : "flex h-full w-[7cqw] items-center justify-center bg-casRule text-[3.6cqw] text-casLabel"} focus-visible:outline-none hover:opacity-90 active:opacity-80 disabled:opacity-50 disabled:pointer-events-none`}
      >
        <span className={axis === "y" ? "-rotate-90 whitespace-nowrap" : ""}>
          {name ? (
            <b className="font-casmath text-[1.1em] text-casInk">{name}</b>
          ) : title ? (
            <span className="text-casInk">{title}</span>
          ) : (
            "Click to add variable"
          )}
        </span>
      </button>
    );
  };

  /** The nearest point within reach of a place on the canvas. */
  const pointAt = (px: number, py: number): Mark | null => {
    let best: Mark | null = null;
    let bestD = Infinity;
    for (const m of marks.current) {
      const d = Math.hypot(m.sx - px, m.sy - py);
      if (d <= Math.max(m.r * 2, 7) && d < bestD) [best, bestD] = [m, d];
    }
    return best;
  };
  /** Every point's place in its list, drawn as a dot or not. */
  const allIndices = () => [...new Set([...marks.current.map((m) => m.index), ...ghosts.current.map((g) => g.index), ...hots.current.flatMap((h) => h.indices)])];
  const select = (ids: number[]) => onPage((p) => ({ ...p, selected: toggleSelection(p.selected, ids, allIndices()), textSel: undefined }));
  /** What hovering at a place shows: a point's value beside it, else a bar's or a box plot part's above it. */
  const hoverAt = (px: number, py: number): { text: string; x: number; y: number; centre: boolean } | null => {
    const m = pointAt(px, py);
    if (m) return { text: m.tip, x: m.sx + m.r + 2, y: m.sy - m.r, centre: false };
    const h = hots.current.find((t) => px >= t.x0 && px <= t.x1 && py >= t.y0 && py <= t.y1);
    return h ? { text: h.tip, x: h.at[0], y: h.at[1], centre: true } : null;
  };
  /** Where a corner of a dragged box is on the axes: x alone for one list, (x, y) for two. */
  const cornerText = (px: number, py: number): string => {
    if (!w || !size.w) return "";
    const f = (v: number) => v.toFixed(3);
    const dataH = residualPlot ? size.h * (2 / 3) : size.h;
    if (vertical) {
      const x = w.xmin + ((size.h - py) / size.h) * (w.xmax - w.xmin);
      return one ? f(x) : `(${f(w.ymin + ((size.w - px) / size.w) * (w.ymax - w.ymin))}, ${f(x)})`;
    }
    const x = w.xmin + (px / size.w) * (w.xmax - w.xmin);
    return one ? f(x) : `(${f(x)}, ${f(w.ymax - (py / dataH) * (w.ymax - w.ymin))})`;
  };

  /**
   * A place on the canvas as values: along the plotted list, and up the other
   * one (two lists), undoing the turn of a plot up the y-axis.
   */
  const valuesAt = (px: number, py: number) => {
    const [lw, lh] = vertical ? [size.h, size.w] : [size.w, size.h];
    const [lx, ly] = vertical ? [lw - py, lh - px] : [px, py];
    const high = residualPlot ? lh * (2 / 3) : lh;
    return { along: w!.xmin + (lx / lw) * (w!.xmax - w!.xmin), up: w!.ymax - (ly / high) * (w!.ymax - w!.ymin) };
  };
  /** A dragged value as the handheld stores it: to three decimals. */
  const three = (v: number) => Number(v.toFixed(3));
  // Which way a point can be dragged: along a numeric list plotted as dots (not counted from a summary list), and
  // up a numeric list against it in a scatter or XY line plot.
  const alongOk = Boolean(onData && !summary && !cats && (plot === "dot" || plot === "scatter" || plot === "xyline"));
  const upOk = Boolean(onData && two && otherV && !otherV.cats && (plot === "scatter" || plot === "xyline"));
  /** The x and y lists' names, by which way the plot runs. */
  const alongKey = vertical ? "y" : "x";
  const upKey = vertical ? "x" : "y";

  const summaryNote = summary ? `, summary list ${summary}` : "";
  const ariaLabel = `Data and statistics: ${PLOT_NAMES[plot]}${main ? ` of ${main === "y" ? page.y : page.x}` : ""}${two ? ` against ${main === "y" ? page.x : page.y}` : ""}${summaryNote}${
    bands ? `, split by ${page.split}` : ""
  }${countTitle && main ? `, ${countTitle} on the ${vertical ? "x" : "y"}-axis` : ""}${counts ? `: ${counts.map((c) => `${c.name} ${shown(c.n, page.digits)}`).join(", ")}` : ""}`;

  return (
    <div className="absolute inset-0 flex flex-col bg-casScreen font-casui">
      <div aria-hidden className="h-[0.8cqw] shrink-0" style={{ background: STRIP }} />
      <div className="flex min-h-0 flex-1">
        {axisLabel("y")}
        <div ref={box} className="relative min-w-0 flex-1">
          <canvas
            ref={canvas}
            className="absolute inset-0 h-full w-full"
            aria-label={ariaLabel}
            onPointerDown={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              const px = e.clientX - r.left;
              const py = e.clientY - r.top;
              // A text first: pick it up to move it.
              const ti = textBoxes.current.findIndex((b) => px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h);
              if (ti >= 0) {
                const t = page.texts![ti]!;
                drag.current = { mode: "text", i: ti, dx: px / r.width - t.x, dy: py / r.height - t.y };
                onPage((p) => ({ ...p, textSel: ti, selected: undefined }));
                e.currentTarget.setPointerCapture(e.pointerId);
                return;
              }
              // Then the movable line: a vertical one slides along x.
              if (page.movable?.vx !== undefined && w) {
                const p = toWorld(e);
                if (Math.abs(p.x - page.movable.vx) <= (w.xmax - w.xmin) * 0.04) {
                  drag.current = { mode: "vslide", cx: 0 };
                  e.currentTarget.setPointerCapture(e.pointerId);
                  return;
                }
              } else if (page.movable && w && !vertical) {
                const p = toWorld(e);
                const { m, b } = page.movable;
                if (Math.abs(m * p.x + b - p.y) <= (w.ymax - w.ymin) * 0.08) {
                  const cx = (w.xmin + w.xmax) / 2;
                  drag.current = { mode: page.movable.lock || Math.abs(p.x - cx) > (w.xmax - w.xmin) * 0.2 ? "turn" : "slide", cx };
                  e.currentTarget.setPointerCapture(e.pointerId);
                  return;
                }
              }
              // Then a point or a bar: a click adds it to what's selected, or lets it go if it's selected
              // already. On nothing, a drag draws a box round points, and a click lets everything go.
              // A point: a click selects it, a drag moves it, changing the data, as on the handheld.
              const hit = pointAt(px, py);
              if (hit && w && (alongOk || upOk)) {
                drag.current = { mode: "point", index: hit.index, x0: px, y0: py, moved: false, along: alongOk, up: upOk };
                e.currentTarget.setPointerCapture(e.pointerId);
                return;
              }
              if (hit) return select([hit.index]);
              const bar = hots.current.find((h) => h.bar && px >= h.x0 && px <= h.x1 && py >= h.y0 && py <= h.y1);
              if (bar) return bar.indices.length ? select(bar.indices) : undefined;
              drag.current = { mode: "box", x0: px, y0: py };
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerLeave={() => setHover(null)}
            onPointerMove={(e) => {
              const d = drag.current;
              const r = e.currentTarget.getBoundingClientRect();
              const [px, py] = [e.clientX - r.left, e.clientY - r.top];
              if (!d) return setHover(hoverAt(px, py));
              if (d.mode === "box") return setLasso({ x0: d.x0, y0: d.y0, x1: px, y1: py });
              if (d.mode === "point") {
                if (Math.abs(px - d.x0) + Math.abs(py - d.y0) > 3) d.moved = true;
                if (!d.moved || !w) return;
                const v = valuesAt(px, py);
                const next: { index: number; x?: number; y?: number } = { index: d.index };
                if (d.along) next[alongKey] = three(v.along);
                if (d.up) next[upKey] = three(v.up);
                setNudge(next);
                // Where it is, beside it: (x, y) for two lists, as the handheld shows it while dragging.
                const at = (key: "x" | "y") => (next[key] ?? (key === "x" ? xv : yv)?.nums[d.index] ?? NaN).toFixed(3);
                setHover({ text: d.up ? `(${at("x")}, ${at("y")})` : at(alongKey), x: px + fs * 0.6, y: py - fs * 0.3, centre: false });
                return;
              }
              if (d.mode === "text") {
                const r = e.currentTarget.getBoundingClientRect();
                const x = Math.min(0.95, Math.max(0, (e.clientX - r.left) / r.width - d.dx));
                const y = Math.min(0.95, Math.max(0, (e.clientY - r.top) / r.height - d.dy));
                onPage((p) => ({ ...p, texts: (p.texts ?? []).map((t, j) => (j === d.i ? { ...t, x, y } : t)) }));
                return;
              }
              if (!page.movable || !w) return;
              const p = toWorld(e);
              if (d.mode === "vslide") return onPage((q) => (q.movable ? { ...q, movable: { ...q.movable, vx: Number(p.x.toPrecision(6)) } } : q));
              const { m, b, lock } = page.movable;
              const set = (m2: number, b2: number) => onPage((q) => (q.movable ? { ...q, movable: { ...q.movable, m: m2, b: b2 } } : q));
              if (lock) set(p.x ? p.y / p.x : m, 0);
              else if (d.mode === "slide") set(m, p.y - m * p.x);
              else {
                // Turn about the line's point at the middle of the window.
                const cy = m * d.cx + b;
                const m2 = p.x !== d.cx ? (p.y - cy) / (p.x - d.cx) : m;
                set(m2, cy - m2 * d.cx);
              }
            }}
            onPointerUp={(e) => {
              const d = drag.current;
              drag.current = null;
              if (d?.mode === "point") {
                if (!d.moved || !nudge) return select([d.index]);
                const changes = (["x", "y"] as const).flatMap((key) => {
                  const name = key === "x" ? page.x : page.y;
                  const value = nudge[key];
                  return name && value !== undefined ? [{ name, index: d.index, value }] : [];
                });
                onData?.(changes);
                // The point moved stays selected, as on the handheld.
                onPage((p) => ({ ...p, selected: p.selected === "all" || p.selected?.includes(d.index) ? p.selected : [d.index], textSel: undefined }));
                // Should the lists not change (a formula's values), the point goes back.
                const mine = nudge;
                setTimeout(() => setNudge((n) => (n === mine ? null : n)), 3000);
                return;
              }
              if (d?.mode !== "box") return;
              setLasso(null);
              const r = e.currentTarget.getBoundingClientRect();
              const [px, py] = [e.clientX - r.left, e.clientY - r.top];
              if (Math.abs(px - d.x0) + Math.abs(py - d.y0) <= 4) {
                if (page.selected || page.textSel !== undefined) onPage((p) => ({ ...p, selected: undefined, textSel: undefined }));
                return;
              }
              const [x0, x1] = [Math.min(d.x0, px), Math.max(d.x0, px)];
              const [y0, y1] = [Math.min(d.y0, py), Math.max(d.y0, py)];
              const ids = [...marks.current, ...ghosts.current].filter((m) => m.sx >= x0 && m.sx <= x1 && m.sy >= y0 && m.sy <= y1).map((m) => m.index);
              if (ids.length) onPage((p) => ({ ...p, selected: toggleSelection(p.selected, ids, allIndices(), true), textSel: undefined }));
            }}
            style={{ cursor: hover ? "pointer" : "default" }}
          />
          {/* What the pointer is over, as the handheld labels it: a point's value or coordinates beside it, a bar's or a box plot part's above it. */}
          {hover && !lasso && (
            <div
              aria-hidden
              className="pointer-events-none absolute whitespace-nowrap font-casmath text-casInk"
              style={{ left: hover.x, top: hover.y, fontSize: fs, transform: hover.centre ? "translate(-50%, -100%)" : "translate(0, -100%)" }}
            >
              {hover.text}
            </div>
          )}
          {/* A box dragged round points: dashed, with where its sides are on the axes at two corners. */}
          {lasso && (
            <>
              <div
                aria-hidden
                className="pointer-events-none absolute border border-dashed border-casInk"
                style={{ left: Math.min(lasso.x0, lasso.x1), top: Math.min(lasso.y0, lasso.y1), width: Math.abs(lasso.x1 - lasso.x0), height: Math.abs(lasso.y1 - lasso.y0) }}
              />
              {[
                [lasso.x0, lasso.y0],
                [lasso.x1, lasso.y1],
              ].map(([x, y], k) => (
                <div
                  key={k}
                  aria-hidden
                  className="pointer-events-none absolute whitespace-nowrap font-casmath text-casInk"
                  style={{ left: x! + 3, top: y!, fontSize: fs * 0.9, transform: "translate(0, -100%)" }}
                >
                  {cornerText(x!, y!)}
                </div>
              ))}
            </>
          )}
        </div>
      </div>
      <div className="flex shrink-0">
        <div className="w-[7cqw] bg-casRule" />
        {axisLabel("x")}
      </div>
    </div>
  );
}

/** Whether the page's plot is one Select All Points works on. */
export const pointPlot = (plot: DataStatsPage["plot"]) => POINT_PLOTS.includes(plot);
