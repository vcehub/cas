// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
import type { Group, Subject } from "../../howto/types";
import type { ClassPadSettings } from "../engine";

export type { Group, Subject };
export { GROUPS, SUBJECTS } from "../../howto/types";

/**
 * "How do I…" for the ClassPad page: a catalogue of tasks in a question's words. Each entry has one or more
 * ways, and a way is an ordered list of steps, plain data, each naming what to tap. Menu items are named by
 * label, so an item that moves or goes missing fails scripts/check-classpad-howto.mjs, not the page.
 *
 * A way starts in Main with an empty entry line, unless its first step is a `launch`. Show me plays the first
 * way on the device; the other ways are listed on the card.
 */

/** The applications the page has. A way that works in one says so by `launch`, then names it in later steps. */
export type App = "main" | "graph" | "statistics" | "financial" | "sequence";

/**
 * Which window's menu bar a step uses, where an application has several: Graph & Table has the graph editor,
 * the graph and the table, Statistics has the list editor and the graph, Sequence the editor, graph and table.
 * Main and Financial have one.
 */
export type Pane = "editor" | "graph" | "table" | "list";

/** The sub-tabs of the "abc" keyboard. */
export type AbcSub = "abc" | "αβγ" | "Math" | "Symbol";

/** The Catalog tab's Form drop-down. */
export type CatalogForm = "All" | "Func" | "Cmd" | "Sys";

/** The words of the status bar that cycle when tapped. `to` is the word it should read. */
export type StatusField = "algebra" | "number" | "complex" | "angle";

/**
 * The hard keys and icons outside the screen. "Keyboard" shows the soft keyboard (a step that finds it already
 * showing does nothing). Arrow keys move the cursor.
 */
export type BodyKey =
  | "Keyboard" | "EXE" | "Clear" | "Shift" | "←" | "Up" | "Down" | "Left" | "Right"
  | "Settings" | "Menu" | "Main" | "Resize" | "Swap" | "Rotate" | "Esc";

type Say = {
  /** A short line for the card, where the rendering of the step needs a word of help. */
  say?: string;
  /** Set when this step relies on behaviour that is a guess. */
  inferred?: boolean;
};

export type Step = Say &
  (
    /** The Menu icon, then the application's tile. Allowed anywhere in a way: open an application, work in it, and `launch` "main" to come back. */
    | { kind: "launch"; app: App }
    /**
     * A trip through a menu: the title in the menu bar ("Edit", "Action", "Interactive", "Zoom", "Analysis",
     * "Calc"…, or "gear" for the Settings icon at the left of the bar), then the labels down the levels.
     */
    | { kind: "menu"; app: App; pane?: Pane; title: string; path: string[] }
    /** A tab of the soft keyboard ("Math1"…"Var", "abc", then "Catalog", "Advance", "Number" a page further on). On "abc", `sub` also opens one of its sub-tabs. */
    | { kind: "tab"; tab: string; sub?: AbcSub }
    /**
     * A key on the soft keyboard, by its tab ("Math1"…"Number", or "abc") and the label the key carries. `nth` picks
     * among keys sharing a label. On "abc", `sub` names the sub-tab the key is on (opened first if it is not showing).
     */
    | { kind: "key"; tab: string; key: string; nth?: number; sub?: AbcSub }
    /**
     * The Catalog tab, one tap at a time (the tab opens by itself): `form` picks the Form drop-down ("All", "Func", "Cmd",
     * "Sys"), `letter` taps a letter of the strip, `command` taps a row of the list (the name as the list writes it,
     * "diff("), `input` taps INPUT, which puts the picked command on the line.
     */
    | { kind: "catalog"; pick: "form"; value: CatalogForm }
    | { kind: "catalog"; pick: "letter"; value: string }
    | { kind: "catalog"; pick: "command"; value: string }
    | { kind: "catalog"; pick: "input" }
    /** Tap a word of the status bar until it reads `to`. */
    | { kind: "status"; field: StatusField; to: string }
    /**
     * A toolbar button: Main's by its id ("tb-decfrac"), another application's by the button's name in that pane
     * (the tables in paths.ts and ui/menu-bars.ts: Graph & Table's, Statistics' ST_TOOLBAR, Sequence's, Financial's). The toolbar
     * changes with the window that has focus, so `pane` names it; the way has to have put that window in front.
     */
    | { kind: "toolbar"; app: App; pane?: Pane; button: string }
    /** A hard key or an icon on the panel under the screen. */
    | { kind: "body"; key: BodyKey }
    /** Text typed on the entry line (or, in the list editor and the graph editor, into the cell or line). "\n" presses EXE. Write a raised exponent as ^2 or ^-1, nothing longer. */
    | { kind: "type"; text: string }
    /** Drag across the line just typed so that it is selected, as the Interactive menu needs. */
    | { kind: "select" }
    /** Tap the last answer on the screen, which highlights it. */
    | { kind: "answer" }
    /**
     * Fill a dialog and press its button. A field is named by its label as the dialog shows it (a radio option by
     * its own label; a check box takes "Yes" or "No"). Name the application (`app`) for the dialogs of Statistics, Graph &
     * Table, Sequence and Financial. `nth` (from 0) picks among fields that share a label: Graph's View Window prints
     * "max", "scale" and "dot" twice, x first. `kind` tells a radio option ("option") from a text box, drop-down or tick ("field") that carries the same label: the expand dialog has both an option and a box called "Expression". Show me fills and presses unless this is the way's last step, which it leaves open for the student.
     */
    | { kind: "dialog"; app?: App; title: string; fields: { label: string; value: string; nth?: number; kind?: "option" | "field" }[]; button: string }
  );

export type Way = {
  /** What tells this way from the others, where the card needs it: "With the keyboard". */
  label?: string;
  steps: Step[];
  /** True when any menu position this way uses is marked inferred in the menu data, or a step is. The check recomputes it. */
  inferred?: boolean;
};

export type Example = {
  /** One line as typed. */
  input: string;
  /** What the engine gives, as the ClassPad shows it. Empty for a line with no answer (a graph's function). */
  output: string;
  /** The status bar settings for this line, where they differ from the defaults (Alg, Standard, Real, Rad). */
  settings?: Partial<ClassPadSettings>;
};

/**
 * What the Statistics application's result window lists for some data, shown on the card where a line typed in Main
 * would not give the same (the window gives the quartiles and both standard deviations together). The card computes
 * it with the code the Calc menu runs, and scripts/check-classpad-howto.mjs fails an entry whose numbers cannot be had.
 */
export type StatExample = {
  /** The data, by list name: { list1: [2, 4, 4, 5, 9] }. */
  lists: Record<string, number[]>;
  /** "One-Variable", "Two-Variable", or a regression as the Calc menu names it ("Linear Reg", "Quadratic Reg"…). */
  calc: string;
  /** The lists the calculation reads, where they are not list1, list2 and a frequency of 1. */
  x?: string;
  y?: string;
  freq?: string;
  /** The window's lines to show, by their labels in order ("x̄", "sx", "Q1"); every line when this is left out. */
  only?: string[];
};

/** A statWindow() answer: the heading, the lines as the window prints them, or why there is none. */
export type StatWindow = { heading: string; subtitle?: string; lines: { label: string; text: string }[] } | { error: string };

export type HowTo = {
  /** The URL slug: /cas/classpad?how=<id>. Use the id of the same task on /cas where there is one. */
  id: string;
  title: string;
  /** When you'd reach for it, in a question's words. */
  when: string;
  group: Group;
  subjects: Subject[];
  /** Words a student might search with, besides the title. */
  words: string[];
  /** Words this entry is the home for, outranking a title that happens to contain them. Use sparingly. */
  owns?: string[];
  ways: Way[];
  /** How the command is written. Required when the first way types or inserts a command. */
  syntax?: string;
  /** Lines run in a fresh engine in order; what the card shows is what the engine gives. Empty when `statWindow` shows the example. */
  example: Example[];
  /** The Statistics result window for the example's data, drawn on the card above `example`. */
  statWindow?: StatExample;
  /** The mistake this one is prone to, in one short sentence. */
  watch?: string;
  /**
   * A reference list in place of a single task: what to press on a computer keyboard, in titled groups. An entry
   * with these needs no way and has no Show me.
   */
  shortcuts?: { title: string; rows: { keys: string[]; does: string }[] }[];
};
