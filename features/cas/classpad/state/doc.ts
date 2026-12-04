// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
import { emptyEdit, type EditState } from "../../math/editor";
import type { Row } from "../../math/tree";
import type { ClassPadSettings } from "../engine";
import { DEFAULT_EXTRAS, type Extras } from "../ui/dialogs";
import type { KeyboardState } from "../ui/soft-keyboard";
import { emptyGraph, mergeGraph, type GraphDoc } from "./graph-doc";

export const STORAGE_KEY = "vcehub.cas.classpad.v1";

/** One calculation: what was typed, what came back. */
export type Entry = {
  id: string;
  inputText: string;
  input: Row;
  /** Absent for an error. */
  output?: Row;
  outputText?: string;
  error?: { title: string; text: string };
  /** Shown flipped by the Standard/Decimal toolbar button. */
  flipped?: boolean;
};

export type ClassPadDoc = {
  history: Entry[];
  edit: EditState;
  settings: ClassPadSettings;
  keyboard: boolean;
  kb: KeyboardState;
  /** Format fields the engine does not act on yet, kept so the dialogs round-trip. */
  extras: Extras;
  /** Number base results are shown in; null is ordinary decimal. */
  base: "Bin" | "Oct" | "Dec" | "Hex" | null;
  /** One-line input (Line key) instead of two-dimensional templates. */
  lineMode: boolean;
  /** The application on screen; each keeps its own state. */
  app: "main" | "graph" | "launcher";
  /** Where Esc or Main returns to from the launcher. */
  launcherPage: 0 | 1;
  /** Graph & Table. */
  graph: GraphDoc;
  /** The input line of the application that is not on screen. */
  stash: { main?: EditState; graph?: EditState };
  /** Main shows a graph window in its lower half. */
  mainGraph: boolean;
  /** Main's work area fills the screen (Resize) while the lower window is open. */
  mainFull: boolean;
  /** The two windows have changed places: the graph above, the work area below. */
  mainSwap: boolean;
};

export const DEFAULT_CP_SETTINGS: ClassPadSettings = {
  algebra: "Alg",
  number: "Standard",
  complex: "Real",
  angle: "Rad",
};

export const emptyDoc = (): ClassPadDoc => ({
  history: [],
  edit: emptyEdit(),
  settings: DEFAULT_CP_SETTINGS,
  keyboard: false,
  kb: { tab: "Math1", page: 1, abc: "abc", caps: false },
  extras: DEFAULT_EXTRAS,
  base: null,
  lineMode: false,
  app: "main",
  launcherPage: 0,
  graph: emptyGraph(),
  stash: {},
  mainGraph: false,
  mainFull: false,
  mainSwap: false,
});

export function loadDoc(): ClassPadDoc | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const d = JSON.parse(raw) as ClassPadDoc;
    if (!Array.isArray(d.history) || !d.settings || !d.edit) return null;
    const graph = mergeGraph(d.graph);
    const app = d.app === "graph" ? "graph" : "main";
    return { ...emptyDoc(), ...d, graph, edit: app === "graph" ? graph.edit : d.edit, app, kb: { ...emptyDoc().kb, ...(d.kb ?? {}) }, history: d.history.slice(-30) };
  } catch {
    return null;
  }
}

export function saveDoc(d: ClassPadDoc): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...d, history: d.history.slice(-30) }));
  } catch {
    /* private window or full: the calculator still works */
  }
}

let counter = 0;
export const newId = () => `${Date.now().toString(36)}${(counter++).toString(36)}`;

/** The modes' cycle on a tap of the status bar. */
export type StatusField = "algebra" | "number" | "complex" | "angle";

export function cycle(s: ClassPadSettings, field: StatusField): ClassPadSettings {
  switch (field) {
    case "algebra":
      return { ...s, algebra: s.algebra === "Alg" ? "Assist" : "Alg" };
    case "number":
      return { ...s, number: s.number === "Standard" ? "Decimal" : "Standard" };
    case "complex":
      return { ...s, complex: s.complex === "Real" ? "Cplx" : "Real" };
    default:
      return { ...s, angle: s.angle === "Rad" ? "Deg" : s.angle === "Deg" ? "Gra" : "Rad" };
  }
}
