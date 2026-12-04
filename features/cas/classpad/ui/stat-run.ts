import {
  boxPlot, defaultInterval, histogramBins, normalProbabilityPlot, oneVariable, REGRESSION_TYPES, regression, regressionCurve, twoVariable,
  StatError, type RegModel, type RegressionResult, type RegType, type StatResult,
} from "../engine/stat-calc";
import { listNumbers, type StatDoc, type StatGraph, type StoredResult } from "../state/stat-doc";

/** What the Calc menu and the stat graphs ask of the document, turned into stat-calc calls. No React. */

type Src = { x: string; y?: string; freq: string };

function column(doc: StatDoc, name: string): number[] {
  const n = name.trim();
  if (!n) throw new StatError("Error", "Argument ERROR");
  const l = listNumbers(doc, n);
  if (!l || !l.length) throw new StatError("Error", "Dimension ERROR");
  return l;
}
/** Frequency 1, or the numbers of a list the same length as the data. */
export function freqOf(doc: StatDoc, name: string, n: number): number[] | number {
  const f = name.trim();
  if (!f || f === "1") return 1;
  const l = column(doc, f);
  if (l.length !== n) throw new StatError("Error", "Dimension ERROR");
  return l;
}

export function dataOf(doc: StatDoc, s: Src): { x: number[]; y: number[]; f: number[] | number } {
  const x = column(doc, s.x);
  const y = s.y !== undefined ? column(doc, s.y) : [];
  if (s.y !== undefined && y.length !== x.length) throw new StatError("Error", "Dimension ERROR");
  return { x, y, f: freqOf(doc, s.freq, x.length) };
}

export const calcOne = (doc: StatDoc, s: Src): StatResult => {
  const d = dataOf(doc, s);
  return oneVariable(d.x, d.f);
};
export const calcTwo = (doc: StatDoc, s: Src): StatResult => {
  const d = dataOf(doc, s);
  return twoVariable(d.x, d.y, d.f);
};
export const regTypeByName = (name: string) => REGRESSION_TYPES.find((r) => r.name === name)!;
export const calcReg = (doc: StatDoc, type: RegType, s: Src): RegressionResult => {
  const d = dataOf(doc, s);
  return regression(type, d.x, d.y, d.f);
};

export const stored = (r: StatResult & { name?: string }): StoredResult => ({
  title: r.name ?? r.title,
  subtitle: r.subtitle,
  lines: r.lines.map((l) => ({ label: l.label, text: l.text })),
});

// ---------------------------------------------------------------- graph data

export type View = { xmin: number; xmax: number; ymin: number; ymax: number };

export type DrawItem =
  | { k: "scatter"; pts: { x: number; y: number }[]; mark: StatGraph["mark"]; colour: number; join: boolean; trace: { x: number; y: number }[] }
  | { k: "hist"; bars: { lo: number; hi: number; xc: number; fc: number }[]; colour: number; broken: boolean }
  | { k: "box"; box: ReturnType<typeof boxPlot>; colour: number }
  | { k: "curve"; pts: { x: number; y: number }[]; colour: number; model?: RegModel; label?: string; /** A Graph Editor line drawn over the statistics (its row, 0-based). */ fn?: number }
  | { k: "npp"; pts: { z: number; x: number }[]; mark: StatGraph["mark"]; colour: number };

/** Graph tab colours: tabs 1 and 6 blue, 2 and 7 red, 3 and 8 green, 4 and 9 magenta, 5 black. */
export const tabColour = (i: number) => i % 5;

export function intervalOf(doc: StatDoc, g: StatGraph): { hStart: number; hStep: number } {
  if (g.hStart !== undefined && g.hStep !== undefined) return { hStart: g.hStart, hStep: g.hStep };
  return defaultInterval(column(doc, g.x));
}

const REG_OF: Record<string, RegType> = {
  LinearR: "linear", MedMed: "medmed", QuadR: "quad", CubicR: "cubic", QuartR: "quart", LogR: "log", ExpR: "exp", abExpR: "abexp", PowerR: "power", SinR: "sin", LogisticR: "logistic",
};

/** One StatGraph's drawing items; `win` is the window the curves are sampled over. */
export function drawItems(doc: StatDoc, g: StatGraph, i: number, win?: { xmin: number; xmax: number }): DrawItem[] {
  const colour = tabColour(i);
  const d = dataOf(doc, { x: g.x, y: ["Histogram", "MedBox", "NPPlot", "NDist", "Broken"].includes(g.type) ? undefined : g.y, freq: g.freq });
  switch (g.type) {
    case "Scatter":
    case "xyLine": {
      const pts = d.x.map((x, k) => ({ x, y: d.y[k]! }));
      return [{ k: "scatter", pts, mark: g.mark, colour, join: g.type === "xyLine", trace: pts }];
    }
    case "NPPlot":
      return [{ k: "npp", pts: normalProbabilityPlot(d.x, d.f), mark: g.mark, colour }];
    case "Histogram":
    case "Broken": {
      const iv = intervalOf(doc, g);
      return [{ k: "hist", bars: histogramBins(d.x, d.f, iv.hStart, iv.hStep), colour, broken: g.type === "Broken" }];
    }
    case "MedBox":
      return [{ k: "box", box: boxPlot(d.x, d.f, g.outliers), colour }];
    case "NDist": {
      const r = oneVariable(d.x, d.f);
      const mean = Number(r.lines.find((l) => l.label === "x̄")!.value);
      const sd = Number(r.lines.find((l) => l.label === "σx")!.value);
      const lo = win?.xmin ?? mean - 4 * sd;
      const hi = win?.xmax ?? mean + 4 * sd;
      const pts = Array.from({ length: 201 }, (_, k) => {
        const x = lo + ((hi - lo) * k) / 200;
        return { x, y: Math.exp(-0.5 * ((x - mean) / sd) ** 2) / (sd * Math.sqrt(2 * Math.PI)) };
      });
      return [{ k: "curve", pts, colour }];
    }
    default: {
      const t = REG_OF[g.type]!;
      const r = regression(t, d.x, d.y, d.f);
      const lo = win?.xmin ?? Math.min(...d.x);
      const hi = win?.xmax ?? Math.max(...d.x);
      return [{ k: "curve", pts: regressionCurve(r.model, lo, hi, 200), colour, model: r.model }];
    }
  }
}

/** The window "Stat Window Auto" picks: the data's range with a margin (the rule is a guess). */
export function autoView(items: DrawItem[]): View {
  let xmin = Infinity, xmax = -Infinity, ymin = Infinity, ymax = -Infinity;
  const add = (x: number, y: number) => {
    xmin = Math.min(xmin, x); xmax = Math.max(xmax, x); ymin = Math.min(ymin, y); ymax = Math.max(ymax, y);
  };
  for (const it of items) {
    if (it.k === "scatter") it.pts.forEach((p) => add(p.x, p.y));
    else if (it.k === "npp") it.pts.forEach((p) => add(p.z, p.x));
    else if (it.k === "hist") {
      it.bars.forEach((b) => { add(b.lo, 0); add(b.hi, b.fc); });
    } else if (it.k === "box") {
      add(it.box.whiskerLow, 0);
      add(it.box.whiskerHigh, 1);
      it.box.outliers.forEach((v) => add(v, 0));
    } else if (it.k === "curve" && !it.model && it.fn === undefined) it.pts.forEach((p) => add(p.x, p.y));
  }
  if (!Number.isFinite(xmin)) return { xmin: -10, xmax: 10, ymin: -10, ymax: 10 };
  const px = (xmax - xmin) / 16 || 1;
  const py = (ymax - ymin) * 0.215 || 1;
  const hist = items.some((it) => it.k === "hist");
  const box = items.some((it) => it.k === "box");
  if (hist) {
    // the tallest bar sits 27 rows from the top and the axis 27 rows above the bottom of the drawing area
    const top = ymax * 1.2 || 1;
    return { xmin: xmin - px, xmax: xmax + px, ymin: (-top * 27) / 159, ymax: top };
  }
  return { xmin: xmin - px, xmax: xmax + px, ymin: box ? -1.2 : ymin - py, ymax: box ? 1.4 : ymax + py };
}
