// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
import { emptyEdit, type EditState } from "../math/editor";
import type { Row } from "../math/tree";
import { STANDARD, type GraphWindow, type Mark, type Tool } from "../graphs/model";

/**
 * One document of problems, each with any number of pages (1.1, 1.2, 2.1 …).
 * Variables live in the engine, so every page in a problem sees the same
 * ones; each problem has its own, as on the handheld (the engine is swapped
 * over when the active page moves to another problem).
 */
export type AppKind = "calculator" | "graphs" | "lists" | "datastats";

export type HistoryEntry = {
  id: number;
  input: Row;
  /** The linear text that was evaluated (what Enter on a history row pastes). */
  inputText: string;
  output: Row;
  outputText: string;
  /**
   * The answer at the precision it was worked out to, when the output shows
   * it rounded to Display Digits: what ans carries on with after a reload.
   */
  ansText?: string;
  /** An error replaces the output, shown as the handheld's message. */
  error?: string;
  /** The handheld's ⚠ message for the answer, a line per string ("" between paragraphs). */
  warning?: string[];
};

/** A selected history item: up-arrow from the entry line walks these. */
/**
 * A selected history item; `scroll` is how many steps a too-wide one has been
 * scrolled with →. A click puts a caret in it instead (`caret`): the arrows
 * move it and shift+arrows select part of the line, which stays read-only.
 */
export type HistorySelection = { entry: number; part: "input" | "output"; scroll?: number; caret?: EditState };

export type CalculatorPage = {
  kind: "calculator";
  id: number;
  /** The problem it belongs to, 1 … (missing on documents saved before problems: 1). */
  problem?: number;
  history: HistoryEntry[];
  edit: EditState;
  sel: HistorySelection | null;
};

export type GraphFunction = {
  /** 1 for f1 … */
  n: number;
  text: string;
  row: Row;
  hidden?: boolean;
};

/** A relation in x and y: x²+y²=4 draws a curve, y<x+1 shades a region. */
export type RelationOp = "=" | "<" | ">" | "≤" | "≥" | "≠";
export type GraphRelation = { n: number; text: string; row: Row; op: RelationOp; hidden?: boolean };

/** A parametric curve: x(t) and y(t) for t from tmin to tmax in steps of tstep. */
export type GraphParametric = {
  n: number;
  x: string;
  y: string;
  xRow: Row;
  yRow: Row;
  tmin: number;
  tmax: number;
  tstep: number;
  hidden?: boolean;
};

/**
 * A differential equation y′ = f(x, y) (Graph Entry → Diff Eq): d1 with its
 * own y (y1, or the next one the page's parametric curves leave free), a
 * slope field, and the solution through (x0, y0) when that's given.
 */
export type GraphDE = { n: number; y: number; rhs: string; row: Row; x0?: number; y0?: number; hidden?: boolean };

/** The Differential Equation dialog's settings, one set per page; defaults as on the handheld. */
export type DESettings = {
  method: "Euler" | "Runge-Kutta";
  iterations: number;
  field: "Slope" | "None";
  start: number;
  end: number;
  step: number;
  resolution: number;
};
export const DE_DEFAULTS: DESettings = { method: "Euler", iterations: 1, field: "Slope", start: -10, end: 10, step: 0.1, resolution: 14 };

/**
 * A slider on a Graphs page: it sets a variable (shared with the rest of the
 * problem) between min and max. step "auto" is a tenth of the range (see
 * sliderStep).
 */
export type Slider = {
  name: string;
  value: number;
  min: number;
  max: number;
  step: number | "auto";
  vertical?: boolean;
  minimized?: boolean;
  animating?: boolean;
  /** Display Digits, as the settings list names it ("Float 3", the default). */
  digits?: string;
  /** Show Variable and Show Scale turned off (both are on by default). */
  hideName?: boolean;
  hideScale?: boolean;
  /** Where Move put it, as fractions of the graph's width and height; unset, it takes the next place down the left. */
  at?: { x: number; y: number };
};

export type GraphsPage = {
  kind: "graphs";
  id: number;
  problem?: number;
  functions: GraphFunction[];
  /** Missing on documents saved before relations existed. */
  relations?: GraphRelation[];
  parametrics?: GraphParametric[];
  des?: GraphDE[];
  deSettings?: DESettings;
  sliders?: Slider[];
  /** The parametric entry line's five fields (x, y, tmin, tmax, tstep), or a Diff Eq's three (f, x0, y0), while it's open; `field` is the one being edited. */
  parDraft?: { field: number; rows: Row[]; fresh?: boolean };
  window: GraphWindow;
  /** The entry line: which f (or rel) it's editing, or null when hidden. */
  editing: number | null;
  /** "rel", "par" or "de" while the entry line edits a relation, a parametric or a Diff Eq, else a function. */
  entryKind?: "rel" | "par" | "de";
  edit: EditState;
  tool: Tool | null;
  marks: Mark[];
  table: boolean;
  grid: "none" | "dot" | "line";
  axes: boolean;
};

/**
 * Lists & Spreadsheet. Each column has an optional name (which makes it a
 * list variable for the whole problem), an optional column formula, and its
 * cells as typed ("=" starts a cell formula). `values` holds what each cell
 * shows after the last recalculation.
 */
export type ListsColumn = { name?: string; formula?: string; cells: string[]; values?: string[] };
/** row: 0 is the name row, 1 the ◆ formula row, 2… the cells (cell index row − 2). */
export type ListsSel = { row: number; col: number };
export type ListsPage = {
  kind: "lists";
  id: number;
  problem?: number;
  cols: ListsColumn[];
  sel: ListsSel;
  /** Actions ▸ Select (or ▲ from a column's name): the whole row or column of the selection is picked, for its context menu. Any key lets it go. */
  pick?: "row" | "col";
  /**
   * A block of cells, from the selected cell to this corner: dragged across with the
   * mouse or grown with shift and the arrows, as on the handheld. Copy, Cut and del
   * work on all of it; any other key lets it go.
   */
  block?: ListsSel;
  /** The cell being edited, or null. */
  edit: EditState | null;
  /**
   * Table ▸ Switch to Table: the page shows the problem's functions as a
   * table, x from start in steps of step. `fns`: the functions shown, by
   * number, in column order (all of them when unset); `col`: the selected column.
   */
  table?: {
    start: number;
    step: number;
    fns?: number[];
    col?: number;
    /** Function columns' widths set with Actions ▸ Resize, in cqw, by column; unset columns share what's left evenly. */
    widths?: Record<number, number>;
    /** Resize Column Width under way on the picked column: ◄ ► change it, Enter keeps it, Esc puts back `from`. */
    resize?: { from?: number };
  };
  /** Column widths set with Resize, in cqw, by column; unset is the standard width. */
  widths?: Record<number, number>;
  /**
   * A mode the arrows drive until Enter or Esc, as on the handheld: Move
   * Column (to: the gap it goes into), Resize Column Width (from: the width
   * before), Fill (how far the range reaches down and right).
   */
  mode?:
    | { kind: "move"; to: number }
    | { kind: "resize"; from: number }
    | { kind: "fill"; rows: number; cols: number }
    /** Resize Row Height: ▲ ▼ change the selected row's height. */
    | { kind: "rowsize"; from: number }
    /** Select Formula Range, while a formula is being edited: the arrows stretch a range from the cell, written into the formula at the cursor. */
    | { kind: "range"; base: EditState; to: { row: number; col: number } };
  /** Rows' heights (cqw) where Resize Row Height changed them. */
  heights?: Record<number, number>;
  /** Data ▸ Auto, Exact or Approximate for a column's formulas, in place of the document's setting. */
  colModes?: Record<number, "auto" | "exact" | "approx">;
  /** Color ▸ Fill Color and Text Color, by cell ("col:row" in the selection's rows). */
  styles?: Record<string, { fill?: string; text?: string }>;
};

/**
 * Data & Statistics: a plot of a list (x) or two lists (x against y), by
 * variable name, with what's been added to it from Analyze. `window` unset
 * fits the data.
 */
/** dotchart, bar and pie draw categorical data: a list of text ("red", "blue" …). */
export type DataPlot = "dot" | "box" | "histogram" | "normprob" | "scatter" | "xyline" | "dotchart" | "bar" | "pie";
/** Actions ▸ Sort for categorical plots: the order the categories first appear in, by count, or A–Z. */
export type CategoryOrder = "list" | "value" | "alpha";
/** Histogram Scale: what a bar's height counts (Frequency, Percent or Density on the y-axis). */
export type HistScale = "count" | "percent" | "density";
export type DataStatsPage = {
  kind: "datastats";
  id: number;
  problem?: number;
  x?: string;
  y?: string;
  plot: DataPlot;
  window?: GraphWindow;
  connect?: boolean;
  extendWhiskers?: boolean;
  bins?: { width: number; start: number };
  /** Unset is Count, the handheld's default. */
  histScale?: HistScale;
  /** A regression command (LinRegMx, QuadReg …) shown with its equation. */
  regression?: string;
  /** The movable line: y = m·x + b, or with one list a vertical line at x = vx, as the handheld draws it then. */
  movable?: { m: number; b: number; lock?: boolean; vx?: number };
  /** Analyze ▸ Residuals: squares from each point to the curve, and a plot of the residuals under the data. */
  residualSquares?: boolean;
  residualPlot?: boolean;
  /** Plot Function: expressions in x. */
  functions?: string[];
  /** Plot Value: expressions (mean(a) …) drawn as vertical lines. */
  values?: string[];
  /** Shade Under Function: which plotted function (its index in functions) and the bounds, as typed; Shade P value adds the other tail (also) and names the area (label). */
  shade?: { fn: number; from: string; to: string; also?: { from: string; to: string }; label?: string };
  normalPdf?: boolean;
  /**
   * Add Y Summary List: how many of each x value (or category), in place of
   * a y variable. The plot counts each x that many times.
   */
  ySummary?: string;
  /** Show All Labels: counts on every bar and slice. */
  labels?: boolean;
  /** Unset is list order. */
  sort?: CategoryOrder;
  /** Add X Summary List: the frequencies for a y list plotted up the y-axis. */
  xSummary?: string;
  /** Variable Bin Width: the bins' boundaries, as typed (a list, or a list's name). */
  binEdges?: string;
  /** Force Numeric or Force Categorical for each list. */
  forceX?: "num" | "cat";
  forceY?: "num" | "cat";
  /** Split Categories by Variable: a categorical list that splits a numeric plot into one band per category. */
  split?: string;
  /** Insert Text: notes on the plot, placed as fractions of its width and height. */
  texts?: { text: string; x: number; y: number }[];
  /** Actions ▸ Hide Text: the analyses' equations and values (regressions, the movable line, functions, plotted values) are hidden, the lines stay. */
  hideText?: boolean;
  /** The text selected (clicked), for Del to remove. */
  textSel?: number;
  /** Selected points (Select All Points, or a click): their places in the list. */
  selected?: "all" | number[];
  /** Graph Trace: what's traced (0 the data, then each curve) and how far along. */
  trace?: { target: number; i: number };
  digits?: string;
  diagnostics?: boolean;
  /** The context menu's Color ▸ Fill Color: the plot's fill (unset, the usual blue). */
  fill?: string;
};

export type Page = CalculatorPage | GraphsPage | ListsPage | DataStatsPage;

export type CasDocument = {
  title: string;
  pages: Page[];
  active: number;
  /** The engine definitions of each problem other than the active one, by problem number. */
  problems?: Record<string, string[]>;
};

let nextId = 1;
export const newId = () => nextId++;

/** After restoring a saved document, keep new ids clear of the old ones. */
export function bumpIds(doc: CasDocument): void {
  for (const p of doc.pages) {
    nextId = Math.max(nextId, p.id + 1);
    if (p.kind === "calculator") for (const h of p.history) nextId = Math.max(nextId, h.id + 1);
  }
}

export function newPage(kind: AppKind, problem = 1): Page {
  if (kind === "calculator") return { kind, id: newId(), problem, history: [], edit: emptyEdit(), sel: null };
  if (kind === "lists") return { kind, id: newId(), problem, cols: [], sel: { row: 2, col: 0 }, edit: null };
  if (kind === "datastats") return { kind, id: newId(), problem, plot: "dot" };
  return {
    kind,
    id: newId(),
    problem,
    functions: [],
    window: STANDARD,
    editing: 1,
    edit: emptyEdit(),
    tool: null,
    marks: [],
    table: false,
    grid: "none",
    axes: true,
  };
}

export function newDocument(): CasDocument {
  return { title: "*Doc", pages: [newPage("calculator")], active: 0 };
}

export const problemOf = (p: Page | undefined): number => p?.problem ?? 1;

/** A page's label, problem.page: 2.1 is the first page of problem 2. */
export function pageLabel(doc: CasDocument, i: number): string {
  const p = doc.pages[i];
  const n = problemOf(p);
  const within = doc.pages.slice(0, i + 1).filter((q) => problemOf(q) === n).length;
  return `${n}.${within}`;
}

/** A new problem after the active one's last page: one Calculator page, active. */
export function insertProblem(doc: CasDocument): CasDocument {
  const current = problemOf(doc.pages[doc.active]);
  const next = Math.max(...doc.pages.map(problemOf)) + 1;
  let at = doc.active;
  while (at + 1 < doc.pages.length && problemOf(doc.pages[at + 1]) === current) at++;
  const pages = doc.pages.slice();
  pages.splice(at + 1, 0, newPage("calculator", next));
  return { ...doc, pages, active: at + 1 };
}
