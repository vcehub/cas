// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
import {
  activeFields, DEFAULT_FIN_SETTINGS, FIN_TYPES, solve, type FinDate, type FinField, type FinFields, type FinSettings, type FinSolve,
} from "../engine/fin-calc";

/** The Financial application's document: its format settings, the stack of pages and the lists the Cash box can point at. */
export const FIN_STORAGE_KEY = "vcehub.cas.classpad.financial.v1";

export type FinPage = {
  id: string;
  type: string;
  /** Box contents as typed. A date is three boxes: key "d1.m", "d1.d", "d1.y". Cash holds a list name. */
  values: Record<string, string>;
  /** The box the cursor is in (a field key), or null. */
  focus: string | null;
  /** The text of the focused box is selected: the next key replaces it. */
  fresh: boolean;
  /** The box that was last solved for, drawn selected. */
  hl: string | null;
  /** Which bottom pane is open. */
  tab: "help" | "format" | null;
  scroll: number;
};

export type FinDoc = {
  settings: FinSettings;
  pages: FinPage[];
  page: number;
  /** List variables for the Cash box: name to its entries as typed. */
  lists: Record<string, string>;
};

export const emptyFinDoc = (): FinDoc => ({ settings: DEFAULT_FIN_SETTINGS, pages: [], page: 0, lists: {} });

export function loadFinDoc(): FinDoc {
  try {
    const raw = localStorage.getItem(FIN_STORAGE_KEY);
    if (!raw) return emptyFinDoc();
    const d = JSON.parse(raw) as FinDoc;
    if (!d || !Array.isArray(d.pages) || !d.settings) return emptyFinDoc();
    const pages = d.pages.filter((p) => FIN_TYPES.some((t) => t.name === p.type));
    return { settings: { ...DEFAULT_FIN_SETTINGS, ...d.settings }, pages, page: Math.min(Math.max(d.page ?? 0, 0), Math.max(pages.length - 1, 0)), lists: d.lists ?? {} };
  } catch {
    return emptyFinDoc();
  }
}

export function saveFinDoc(d: FinDoc): void {
  try {
    localStorage.setItem(FIN_STORAGE_KEY, JSON.stringify(d));
  } catch {
    /* private window or full: the application still works */
  }
}

let counter = 0;
const newId = () => `${Date.now().toString(36)}${(counter++).toString(36)}`;

// ---------------------------------------------------------------------------------------------------- pages

/** The boxes of a page: one per field, a date field counts as three. */
export type FinBox = { id: string; field: FinField; part?: "m" | "d" | "y" };

const dateOrder = (s: FinSettings): ("m" | "d" | "y")[] => (s.dateFormat === "DD/MM/YYYY" ? ["d", "m", "y"] : s.dateFormat === "YYYY/MM/DD" ? ["y", "m", "d"] : ["m", "d", "y"]);

/** Boxes in the order the cursor visits them. */
export function boxesOf(type: string, s: FinSettings): FinBox[] {
  const out: FinBox[] = [];
  for (const f of activeFields(type, s)) {
    if (f.kind === "heading") continue;
    if (f.kind === "date") for (const part of dateOrder(s)) out.push({ id: `${f.key}.${part}`, field: f, part });
    else out.push({ id: f.key, field: f });
  }
  return out;
}

export const firstFocus = (type: string, s: FinSettings): string | null => boxesOf(type, s)[0]?.id ?? null;

/** Fields a new page starts with: P/Y and C/Y read 1 on a blank Compound Interest page. */
const defaults = (type: string): Record<string, string> => (type === "Compound Interest" ? { "P/Y": "1", "C/Y": "1" } : {});

export function newPage(type: string, prev: FinPage | undefined, s: FinSettings): FinPage {
  const values = defaults(type);
  if (prev && s.copyCommonFields) {
    // Values copy across by name into the boxes that take input; results stay behind.
    for (const f of FIN_TYPES.find((t) => t.name === type)?.fields ?? []) {
      if (f.kind !== "input" && f.kind !== "date" && f.kind !== "list") continue;
      for (const k of f.kind === "date" ? [`${f.key}.m`, `${f.key}.d`, `${f.key}.y`] : [f.key]) {
        const v = prev.values[k];
        if (v !== undefined && v !== "") values[k] = v;
      }
    }
  }
  return { id: newId(), type, values, focus: firstFocus(type, s), fresh: false, hl: null, tab: "help", scroll: 0 };
}

/** Clear Page: every box back to its starting value. */
export const clearedPage = (p: FinPage, s: FinSettings): FinPage => ({ ...p, values: defaults(p.type), focus: firstFocus(p.type, s), fresh: false, hl: null, scroll: 0 });

/** Choosing a type adds a page after the current one and drops every page beyond it. */
export function addPage(d: FinDoc, type: string): FinDoc {
  const keep = d.pages.slice(0, d.page + 1);
  const pg = newPage(type, keep[keep.length - 1], d.settings);
  return { ...d, pages: [...keep, pg], page: keep.length };
}

// ---------------------------------------------------------------------------------------------------- numbers

/** A box holds a number or a short expression (12*10, 5/2, 2^3); undefined when it cannot be read. */
export function evalNumber(text: string): number | undefined {
  const s = text.replace(/\s+/g, "").replace(/×/g, "*").replace(/÷/g, "/").replace(/−/g, "-").replace(/ᴇ/gi, "e");
  if (!s) return undefined;
  let i = 0;
  const peek = () => s[i];
  const num = (): number => {
    const m = /^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i.exec(s.slice(i));
    if (!m) throw new Error("number");
    i += m[0].length;
    return Number(m[0]);
  };
  const atom = (): number => {
    if (peek() === "-") {
      i++;
      return -pow();
    }
    if (peek() === "+") {
      i++;
      return pow();
    }
    if (peek() === "(") {
      i++;
      const v = sum();
      if (peek() !== ")") throw new Error("paren");
      i++;
      return v;
    }
    return num();
  };
  const pow = (): number => {
    const b = atom();
    if (peek() === "^") {
      i++;
      return b ** pow();
    }
    return b;
  };
  const prod = (): number => {
    let v = pow();
    while (peek() === "*" || peek() === "/") {
      const op = s[i++];
      const r = pow();
      v = op === "*" ? v * r : v / r;
    }
    return v;
  };
  const sum = (): number => {
    let v = prod();
    while (peek() === "+" || peek() === "-") {
      const op = s[i++];
      const r = prod();
      v = op === "+" ? v + r : v - r;
    }
    return v;
  };
  try {
    const v = sum();
    return i === s.length && Number.isFinite(v) ? v : undefined;
  } catch {
    return undefined;
  }
}

/** The entries of a list as numbers (comma or space separated). */
export const listEntries = (text: string | undefined): number[] =>
  (text ?? "").split(/[,\s]+/).filter(Boolean).map((t) => evalNumber(t)).filter((v): v is number => v !== undefined);

/** What the page hands fin-calc: numbers, dates and the Cash list. Blank or unreadable boxes are left out. */
export function fieldsOf(p: FinPage, lists: Record<string, string>): FinFields {
  const out: FinFields = {};
  for (const f of FIN_TYPES.find((t) => t.name === p.type)?.fields ?? []) {
    if (f.kind === "heading") continue;
    if (f.kind === "date") {
      const m = evalNumber(p.values[`${f.key}.m`] ?? "");
      const d = evalNumber(p.values[`${f.key}.d`] ?? "");
      const y = evalNumber(p.values[`${f.key}.y`] ?? "");
      if (m !== undefined && d !== undefined && y !== undefined) out[f.key] = { m, d, y } satisfies FinDate;
    } else if (f.kind === "list") {
      const name = p.values[f.key];
      const e = name ? listEntries(lists[name]) : [];
      if (e.length) out[f.key] = e;
    } else {
      const v = evalNumber(p.values[f.key] ?? "");
      if (v !== undefined) out[f.key] = v;
    }
  }
  return out;
}

/** Solve for one field and write the answer (and the boxes that fill with it) into the page. */
export function applySolve(p: FinPage, lists: Record<string, string>, s: FinSettings, key: string): { page: FinPage; result: FinSolve } {
  const r = solve(p.type, fieldsOf(p, lists), key, s);
  if (!r.ok) return { page: p, result: r };
  const values = { ...p.values };
  const put = (k: string, v: { text: string; value: number | FinDate }) => {
    if (typeof v.value === "object") {
      values[`${k}.m`] = String(v.value.m);
      values[`${k}.d`] = String(v.value.d);
      values[`${k}.y`] = String(v.value.y);
    } else values[k] = v.text;
  };
  put(key, r);
  for (const o of r.others) put(o.label, o);
  return { page: { ...p, values, hl: key, focus: key.startsWith("d") && /^d[12]$/.test(key) ? `${key}.${dateOrder(s)[0]}` : key, fresh: true }, result: r };
}

// ---------------------------------------------------------------------------------------------------- the status bar

/** The settings that matter to a type, in the order the Format tab lists them and the status bar shows them. */
export const FORMAT_ORDER: Record<string, (keyof FinSettings)[]> = {
  "Simple Interest": ["daysInYear"],
  "Compound Interest": ["oddPeriod", "paymentDate"],
  Amortization: ["paymentDate"],
  "Day Count": ["daysInYear"],
  "Bond Calculation": ["daysInYear", "bondCompounding", "bondInterval"],
  "Break-Even Point": ["profitMode", "breakEvenValue"],
};

const STATUS_WORD: Partial<Record<keyof FinSettings, Record<string, string>>> = {
  daysInYear: { 360: "360", 365: "365" },
  paymentDate: { Begin: "Begin", End: "End" },
  oddPeriod: { Off: "", CI: "CI", SI: "SI" },
  bondCompounding: { Annual: "Annual", "Semi-annual": "Semi" },
  bondInterval: { Term: "Term", Date: "Date" },
  profitMode: { PRF: "PRF", "r%": "r%" },
  breakEvenValue: { Quantity: "Qty", Sales: "Sales" },
};

export const statusSlots = (type: string, s: FinSettings): string[] => (FORMAT_ORDER[type] ?? []).map((k) => STATUS_WORD[k]?.[String(s[k])] ?? "");

export const fieldLabel = (f: FinField) => f.label;
