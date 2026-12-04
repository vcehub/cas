// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
/** The Statistics application's document: lists, the stat graph settings and the last results. Kept under its own storage key. */

export const STAT_KEY = "vcehub.cas.classpad.stat.v1";

export type GraphType =
  | "Scatter" | "xyLine" | "NPPlot" | "Histogram" | "MedBox" | "NDist" | "Broken"
  | "LinearR" | "MedMed" | "QuadR" | "CubicR" | "QuartR" | "LogR" | "ExpR" | "abExpR" | "PowerR" | "SinR" | "LogisticR";

/** Type menu order. */
export const GRAPH_TYPES: GraphType[] = [
  "Scatter", "xyLine", "NPPlot", "Histogram", "MedBox", "NDist", "Broken",
  "LinearR", "MedMed", "QuadR", "CubicR", "QuartR", "LogR", "ExpR", "abExpR", "PowerR", "SinR", "LogisticR",
];
export const SINGLE_TYPES: GraphType[] = ["NPPlot", "Histogram", "MedBox", "NDist", "Broken"];
export const MARKS = ["square", "cross", "large dot", "dot"] as const;
export type Mark = (typeof MARKS)[number];

export type StatGraph = {
  type: GraphType;
  x: string;
  y: string;
  freq: string;
  mark: Mark;
  outliers: boolean;
  /** Histogram and Broken: the class start and width chosen in Set Interval. */
  hStart?: number;
  hStep?: number;
};

/** A result window as stored: its heading and its lines (label, text). */
export type StoredResult = { title: string; subtitle?: string; lines: { label: string; text: string }[]; model?: string };

export type CalcFields = { x: string; y: string; freq: string; copyFormula: string; copyResidual: string };

export type StatDoc = {
  /** The list shown in each column, left to right. */
  names: string[];
  /** Cell text by list name; a cell holds the number as written. */
  lists: Record<string, string[]>;
  /** The formula typed into a list's Cal line. */
  cal: Record<string, string>;
  /** The selected cell: r is a row from 0, -1 the Cal line, -2 the list-name cell. */
  c: number;
  r: number;
  top: number;
  left: number;
  /** 2, 3 or 4 columns on show. */
  cols: 2 | 3 | 4;
  graphs: StatGraph[];
  on: boolean[];
  graphFunction: boolean;
  prevReg: boolean;
  calc: CalcFields;
  /** Last regression: kept so a redraw puts the curve over the data. */
  reg: { type: string; coefs: number[]; x: string; y: string; freq: string } | null;
  winAuto: boolean;
  last: StoredResult | null;
};

export const DEFAULT_NAMES = ["list1", "list2", "list3", "list4", "list5", "list6"];
export const emptyGraph = (): StatGraph => ({ type: "Scatter", x: "list1", y: "list2", freq: "1", mark: "square", outliers: false });
export const emptyStat = (): StatDoc => ({
  names: [...DEFAULT_NAMES],
  lists: {},
  cal: {},
  c: 0,
  r: 0,
  top: 0,
  left: 0,
  cols: 3,
  graphs: Array.from({ length: 9 }, emptyGraph),
  on: [true, false, false, false, false, false, false, false, false],
  graphFunction: false,
  prevReg: false,
  calc: { x: "list1", y: "list2", freq: "1", copyFormula: "Off", copyResidual: "Off" },
  reg: null,
  winAuto: true,
  last: null,
});

export function loadStat(): StatDoc {
  try {
    const raw = localStorage.getItem(STAT_KEY);
    if (!raw) return emptyStat();
    const d = JSON.parse(raw) as Partial<StatDoc>;
    const e = emptyStat();
    if (!Array.isArray(d.names) || !d.lists) return e;
    return { ...e, ...d, calc: { ...e.calc, ...(d.calc ?? {}) }, graphs: e.graphs.map((g, i) => ({ ...g, ...(d.graphs?.[i] ?? {}) })), on: e.on.map((v, i) => d.on?.[i] ?? v) };
  } catch {
    return emptyStat();
  }
}
export function saveStat(d: StatDoc): void {
  try {
    localStorage.setItem(STAT_KEY, JSON.stringify(d));
  } catch {
    /* private window or full */
  }
}

// ---------------------------------------------------------------- cells

/** The number a cell holds, or null for an empty or non-numeric cell. Fractions a/b and E-notation are read. */
export function cellNumber(text: string | undefined): number | null {
  if (text === undefined) return null;
  const t = text.trim().replace(/−/g, "-").replace(/·/g, "*");
  if (!t) return null;
  const f = /^(-?[\d.]+(?:E[+-]?\d+)?)\/([\d.]+(?:E[+-]?\d+)?)$/i.exec(t);
  const v = f ? Number(f[1]) / Number(f[2]) : /^-?(\d+\.?\d*|\.\d+)(E[+-]?\d+)?$/i.test(t) ? Number(t) : NaN;
  return Number.isFinite(v) ? v : null;
}

/** A list's cells up to its last non-empty one. */
export function listCells(d: StatDoc, name: string): string[] {
  const cells = d.lists[name] ?? [];
  let n = cells.length;
  while (n > 0 && !(cells[n - 1] ?? "").trim()) n--;
  return cells.slice(0, n);
}
export const listLength = (d: StatDoc, name: string): number => listCells(d, name).length;

/** Whole numbers a list holds, in order, as a statistics calculation reads them; null if a cell is not a number. */
export function listNumbers(d: StatDoc, name: string): number[] | null {
  const cells = listCells(d, name);
  const out: number[] = [];
  for (const c of cells) {
    const v = cellNumber(c);
    if (v === null) return null;
    out.push(v);
  }
  return out;
}
