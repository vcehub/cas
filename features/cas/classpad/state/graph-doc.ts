// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
import { emptyEdit, type EditState } from "../../math/editor";
import type { Row } from "../../math/tree";

/** The kinds of line the Graph Editor holds. */
export type LineKind = "y" | "r" | "param" | "x" | "shade" | "yineq" | "xineq";
export type Rel = "=" | ">" | "<" | "≥" | "≤";

/** One function line. A parametric line carries two expressions (xt and yt) under one tick box. */
export type GLine = {
  kind: LineKind;
  rel: Rel;
  text: string;
  row: Row;
  text2: string;
  row2: Row;
  on: boolean;
  /** Line style: 0 solid, 1 dotted, 2 dashed, 3 thick. */
  style: number;
};

export type Sheet = { name: string; lines: GLine[] };

/** The View Window's fields. */
export type VWin = {
  xmin: number;
  xmax: number;
  xscl: number;
  ymin: number;
  ymax: number;
  yscl: number;
  tmin: number;
  tmax: number;
  tstep: number;
  xlog: boolean;
  ylog: boolean;
};

export type Pane = "editor" | "graph" | "table" | "main";

export type GraphFormat = {
  axes: "On" | "Number" | "Off";
  grid: "Line" | "Dot" | "Off";
  ineq: "Intersection" | "Union";
  labels: boolean;
  gController: boolean;
  graphFunction: boolean;
  coordinates: boolean;
  derivative: boolean;
  simul: boolean;
};

export const DEFAULT_FORMAT: GraphFormat = {
  axes: "Number",
  grid: "Line",
  ineq: "Intersection",
  labels: true,
  gController: true,
  graphFunction: true,
  coordinates: true,
  derivative: false,
  simul: false,
};

export const LINES_PER_SHEET = 20;
export const emptyLine = (): GLine => ({ kind: "y", rel: "=", text: "", row: [], text2: "", row2: [], on: false, style: 0 });
export const emptySheet = (n: number): Sheet => ({ name: `Sheet${n}`, lines: Array.from({ length: LINES_PER_SHEET }, emptyLine) });

/** The window the device starts with (half-height view). */
export const DEFAULT_WIN: VWin = {
  xmin: -7.7, xmax: 7.7, xscl: 1, ymin: -4.6, ymax: 4.6, yscl: 1,
  tmin: 0, tmax: 2 * Math.PI, tstep: (2 * Math.PI) / 120, xlog: false, ylog: false,
};

export type TableSetup = { start: string; end: string; step: string };

export type GraphDoc = {
  sheets: Sheet[];
  sheet: number;
  /** The type new lines take (the toolbar's Type button). */
  type: { kind: LineKind; rel: Rel };
  /** The line being edited, or -1; sub is 0 for the expression, 1 for a parametric line's yt. */
  active: number;
  sub: 0 | 1;
  edit: EditState;
  win: VWin;
  prevWin: VWin | null;
  origWin: VWin | null;
  format: GraphFormat;
  /** Upper and lower pane; null means the lower half is not open. */
  panes: [Pane, Pane | null];
  /** Which of the two has the blue frame. */
  focus: 0 | 1;
  /** The focused pane fills the screen. */
  full: boolean;
  table: TableSetup;
  tableConnect: boolean;
  zoomFactor: [number, number];
  /** First or second page of the graph toolbar. */
  tbPage: 1 | 2;
  /** Entered from Main: the Main work area is the upper pane. */
  withMain: boolean;
};

export const emptyGraph = (): GraphDoc => ({
  sheets: [1, 2, 3, 4, 5].map(emptySheet),
  sheet: 0,
  type: { kind: "y", rel: "=" },
  active: 0,
  sub: 0,
  edit: emptyEdit(),
  win: DEFAULT_WIN,
  prevWin: null,
  origWin: null,
  format: DEFAULT_FORMAT,
  panes: ["editor", "graph"],
  focus: 0,
  full: false,
  table: { start: "-10", end: "10", step: "1" },
  tableConnect: true,
  zoomFactor: [2, 2],
  tbPage: 1,
  withMain: false,
});

/** Merge a saved graph document over the defaults (a missing field takes the default). */
export function mergeGraph(saved: Partial<GraphDoc> | undefined): GraphDoc {
  const d = emptyGraph();
  if (!saved || !Array.isArray(saved.sheets) || saved.sheets.length !== 5) return d;
  return {
    ...d,
    ...saved,
    edit: saved.edit ?? d.edit,
    win: { ...d.win, ...(saved.win ?? {}) },
    format: { ...d.format, ...(saved.format ?? {}) },
    table: { ...d.table, ...(saved.table ?? {}) },
    sheets: saved.sheets.map((s, i) => ({ name: s.name ?? `Sheet${i + 1}`, lines: Array.from({ length: LINES_PER_SHEET }, (_, j) => ({ ...emptyLine(), ...(s.lines?.[j] ?? {}) })) })),
  };
}

/** The label before a line's expression: y1, r2, xt3 / yt3, x4, y5> and so on. */
export function lineLabel(l: GLine, i: number): [string] | [string, string] {
  const n = i + 1;
  switch (l.kind) {
    case "y":
      return [`y${n}`];
    case "r":
      return [`r${n}`];
    case "param":
      return [`xt${n}`, `yt${n}`];
    case "x":
      return [`x${n}`];
    case "shade":
      return [`y${n}◆`];
    case "yineq":
      return [`y${n}`];
    default:
      return [`x${n}`];
  }
}

/** The sign shown between the label and the expression. */
export const lineSign = (l: GLine): string => (l.kind === "yineq" || l.kind === "xineq" ? l.rel : l.kind === "shade" ? "" : "=");

/** The line's colour index (0 blue, 1 red, 2 green, 3 magenta, 4 black), cycling through the five. */
export const lineColour = (i: number): number => i % 5;
