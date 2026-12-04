// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
import { TOOLBAR } from "../skin/metrics";
import { emptyStat } from "../state/stat-doc";
import { actionText, ADVANCED_SPEC, BASIC_SPEC, GEOMETRY_SPEC, INTERACTIVE_DIALOGS } from "../ui/dialogs";
import { ABC_SETS, ABC_TABS, BOTTOM_ROW, KB_TABS, KEY_SETS, type AbcTab, type KeyDef } from "../ui/key-data";
import { APP_TILES } from "../ui/launcher-data";
import {
  FIN_BAR, FIN_MENUS, FIN_TOOLBAR_NAMES, FIN_TOOLBAR_ZONES, GT_BARS, GT_TOOLBAR_ZONES, SEQ_BARS, SEQ_DIAMOND_EDITOR, SEQ_DIAMOND_TABLE, SEQ_MENUS,
  SEQ_TOOLBAR_NAMES, SEQ_TOOLBAR_ZONES, ST_BAR_GRAPH, ST_BAR_LIST, ST_TOOLBAR,
} from "../ui/menu-bars";
import { APP_DIALOGS, labelCount, labelsOf, type AppDialog } from "../ui/app-dialogs";
import { CATALOG, CATALOG_FORMS } from "../ui/catalog-data";
import { ACTION_MENU, EDIT_MENU, GEAR_MENU, INTERACTIVE_MENU, type MenuNode } from "../ui/menu-tree";
import { GT_ANALYSIS, GT_EDIT, GT_EDITOR_DIAMOND, GT_FILE, GT_GEAR, GT_GRAPH_DIAMOND, GT_TABLE_DIAMOND, GT_TABLE_EDIT, GT_TFACT, GT_TGRAPH, GT_TYPE, GT_ZOOM } from "../ui/graph-menus";
import { ST_ANALYSIS, ST_CALC, ST_EDIT, ST_GEAR, ST_GRAPH_CALC, ST_ZOOM, stDiamondGraph, stDiamondList, stSetGraph } from "../ui/stat-menus";
import type { App, BodyKey, HowTo, Pane, Step, Way } from "./types";

/**
 * Every step of every way, resolved against the data the screens are built from. A step that names something
 * missing, moved or not built resolves to null, and the check fails on it.
 */

/** One thing on the card: how it is drawn, and the words. */
export type Part = { as: "app" | "title" | "item" | "tab" | "key" | "status" | "button" | "icon" | "text" | "field"; text: string };

export type Resolved = {
  parts: Part[];
  /** Relies on a menu position or a step marked inferred. */
  inferred: boolean;
};

// ----------------------------------------------------------------------------------------------- menus

type MenuSet = { /** Titles in the bar, left to right ("gear" first, as the Settings icon). */ bar: string[]; trees: Record<string, MenuNode[]> };

/** The menus of an application window, as that window's menu bar holds them. */
function menuSet(app: App, pane: Pane | undefined): MenuSet | null {
  switch (app) {
    case "main":
      return { bar: ["gear", "Edit", "Action", "Interactive"], trees: { gear: GEAR_MENU, Edit: EDIT_MENU, Action: ACTION_MENU, Interactive: INTERACTIVE_MENU } };
    case "graph": {
      const p = pane ?? "editor";
      if (p !== "editor" && p !== "graph" && p !== "table") return null;
      return {
        bar: ["gear", ...GT_BARS[p].map((b) => b.id)],
        trees: {
          gear: GT_GEAR,
          File: GT_FILE,
          Edit: p === "table" ? GT_TABLE_EDIT : GT_EDIT,
          Type: GT_TYPE,
          Zoom: GT_ZOOM,
          Analysis: GT_ANALYSIS,
          "T-Fact": GT_TFACT,
          Graph: GT_TGRAPH,
          diamond: p === "editor" ? GT_EDITOR_DIAMOND : p === "table" ? GT_TABLE_DIAMOND : GT_GRAPH_DIAMOND,
        },
      };
    }
    case "statistics": {
      const p = pane ?? "list";
      if (p !== "list" && p !== "graph") return null;
      const st = emptyStat();
      return {
        bar: ["gear", ...(p === "graph" ? ST_BAR_GRAPH : ST_BAR_LIST).map((b) => b.id)],
        trees: {
          gear: ST_GEAR,
          Edit: ST_EDIT,
          Calc: p === "graph" ? ST_GRAPH_CALC : ST_CALC,
          SetGraph: stSetGraph(st),
          diamond: p === "graph" ? stDiamondGraph(st) : stDiamondList(st),
          Zoom: ST_ZOOM,
          Analysis: ST_ANALYSIS,
        },
      };
    }
    case "financial":
      return { bar: ["gear", ...FIN_BAR.map((b) => b.id)], trees: FIN_MENUS };
    case "sequence": {
      const p = pane ?? "editor";
      if (p !== "editor" && p !== "graph" && p !== "table") return null;
      return { bar: ["gear", ...SEQ_BARS[p].map((b) => b.id)], trees: { ...SEQ_MENUS, diamond: p === "editor" ? SEQ_DIAMOND_EDITOR : SEQ_DIAMOND_TABLE } };
    }
  }
}

/** The items a label path goes through, level by level, or null when one is missing. */
export function walkMenu(app: App, pane: Pane | undefined, title: string, path: string[]): { items: MenuNode[]; inferred: boolean } | null {
  const set = menuSet(app, pane);
  if (!set || !set.bar.includes(title)) return null;
  let level: MenuNode[] | undefined = set.trees[title];
  if (!level || !path.length) return null;
  const items: MenuNode[] = [];
  for (const label of path) {
    const item: MenuNode | undefined = level?.find((n) => n.l === label);
    if (!item) return null;
    items.push(item);
    level = item.s ?? [];
  }
  // A path has to end on an item that does something, not on a submenu that opens.
  if (items[items.length - 1]!.s?.length) return null;
  return { items, inferred: items.some((n) => n.inferred) };
}

// -------------------------------------------------------------------------------------------- toolbars

/** What each toolbar button is called on the card. A button not named here is not described yet. */
const MAIN_TOOLBAR: Record<string, string> = {
  "tb-decfrac": "0.5 ↔ ½",
  "tb-hand": "Hand",
  "tb-simp": "Simp",
  "tb-graph": "Graph window",
  "tb-drop2": "Application list",
};
const GT_TOOLBAR: Record<string, Record<string, string>> = {
  editor: { graph: "Graph", table: "Table", type: "Type", vw: "View Window", tinput: "Table Input", summary: "Summary" },
  graph: { editor: "Graph Editor", table: "Table", vw: "View Window", tinput: "Table Input", box: "Zoom Box", auto: "Zoom Auto", trace: "Trace", next: "Next toolbar" },
  graph2: { Root: "Root", Max: "Max", Min: "Min", summary: "Summary", prev: "Previous toolbar" },
  table: { tgraph: "Graph", tplot: "Plot", editor: "Graph Editor", vw: "View Window", tinput: "Table Input" },
};

/** The id a toolbar button has on the page, for a button named on the card. Null when there is no such button. */
export function toolbarId(app: App, pane: Pane | undefined, button: string): { id: string; name: string } | null {
  if (app === "main") {
    const name = MAIN_TOOLBAR[button];
    return name && TOOLBAR.some((b) => b.id === button) ? { id: button, name } : null;
  }
  if (app === "graph") {
    const p = pane ?? "editor";
    // The graph window has a second page of buttons; the second page is named "graph2".
    const keys = p === "graph" ? (["graph", "graph2"] as const) : ([p] as const);
    for (const k of keys) {
      const name = GT_TOOLBAR[k]?.[button];
      if (name && GT_TOOLBAR_ZONES[k as keyof typeof GT_TOOLBAR_ZONES].some((z) => z[0] === button)) return { id: button, name };
    }
    return null;
  }
  if (app === "statistics") {
    // The buttons carry no names on the screen, only their place from the left ("tool 0"…); the table names what each does.
    const p = pane ?? "list";
    const at = p === "list" || p === "graph" ? ST_TOOLBAR[p].indexOf(button) : -1;
    return at >= 0 ? { id: `tool ${at}`, name: button } : null;
  }
  if (app === "sequence") {
    const p = pane ?? "editor";
    if (p !== "editor" && p !== "graph" && p !== "table") return null;
    const name = SEQ_TOOLBAR_NAMES[button];
    return name && SEQ_TOOLBAR_ZONES[p].some((z) => z[0] === button) ? { id: name, name } : null;
  }
  if (app === "financial") {
    const name = FIN_TOOLBAR_NAMES[button];
    return name && FIN_TOOLBAR_ZONES.some((z) => z[0] === button) ? { id: button, name } : null;
  }
  return null;
}

// ----------------------------------------------------------------------------------------------- keys

export const BODY_KEYS: BodyKey[] = ["Keyboard", "EXE", "Clear", "Shift", "←", "Up", "Down", "Left", "Right", "Settings", "Menu", "Main", "Resize", "Swap", "Rotate", "Esc"];
const STATUS: Record<string, string[]> = { algebra: ["Alg", "Assist"], number: ["Standard", "Decimal"], complex: ["Real", "Cplx"], angle: ["Rad", "Deg", "Gra"] };
export const STATUS_CYCLE = STATUS;

/** Keys of a soft keyboard tab, with their labels. The tab's own five-column grid and the bottom row. */
export function keysOf(tab: string, sub?: AbcTab): KeyDef[] {
  if (tab === "abc") return ABC_SETS[sub ?? "abc"].flat();
  const set = KEY_SETS[tab];
  return set ? [...set.rows.flat(), ...(set.bottom ?? BOTTOM_ROW)] : [];
}

// --------------------------------------------------------------------------------------------- dialogs

const bare = (s: string) => s.replace(/:\s*$/, "").trim();
type Pooled = Omit<AppDialog, "app"> & { app: AppDialog["app"] | "main" };

/** Main's own dialogs (the Interactive menu's, the format dialogs): title and every label a step may name, from the data they are built from. */
const mainDialogs = (): Pooled[] =>
  [...Object.values(INTERACTIVE_DIALOGS).map((d) => d.spec), BASIC_SPEC, ADVANCED_SPEC, GEOMETRY_SPEC].map((spec) => {
    return { app: "main", title: spec.title, buttons: spec.buttons, ...labelsOf(spec.fields) };
  });

/**
 * The dialog a step names, or null. Main's dialogs and the format dialogs resolve whatever `app` says; an
 * application's own (Statistics, Graph & Table, Sequence, Financial) resolve against the lists its screen is built
 * from, in ui/app-dialogs.ts. A label that two fields of one dialog share needs `nth`.
 */
export function dialogFor(step: Extract<Step, { kind: "dialog" }>): Pooled | null {
  const pool: Pooled[] = [...APP_DIALOGS.filter((d) => !step.app || d.app === step.app || (step.app === "main" && d.app === "main")), ...mainDialogs()];
  for (const d of pool) {
    if (d.title !== step.title || !d.buttons.includes(step.button)) continue;
    const ok = step.fields.every((f) => {
      const n = labelCount(d, f.label, f.kind);
      return n > 0 && (f.nth !== undefined ? f.nth < n : n === 1 || d.app === "main");
    });
    if (ok) return d;
  }
  return null;
}

// ------------------------------------------------------------------------------------------- the steps

/** The tile name on the launcher for an application, as the launcher spells it. */
export const APP_TILE: Record<App, string> = { main: "Main", graph: "Graph&Table", statistics: "Statistics", financial: "Financial", sequence: "Sequence" };

export function resolveStep(step: Step): Resolved | null {
  const done = (parts: Part[], inferred = false): Resolved => ({ parts, inferred: inferred || step.inferred === true });
  switch (step.kind) {
    case "launch":
      return APP_TILES.some((t) => t.name === APP_TILE[step.app]) ? done([{ as: "app", text: APP_TILE[step.app] }]) : null;
    case "menu": {
      const w = walkMenu(step.app, step.pane, step.title, step.path);
      if (!w) return null;
      return done([{ as: "title", text: step.title }, ...step.path.map((l): Part => ({ as: "item", text: l }))], w.inferred);
    }
    case "tab":
      if (step.sub && (step.tab !== "abc" || !ABC_TABS.includes(step.sub))) return null;
      return KB_TABS.includes(step.tab as (typeof KB_TABS)[number]) ? done([{ as: "tab", text: step.tab }, ...(step.sub ? [{ as: "tab", text: step.sub } as Part] : [])]) : null;
    case "key": {
      if (!KB_TABS.includes(step.tab as (typeof KB_TABS)[number]) && step.tab !== "abc") return null;
      if (step.sub && (step.tab !== "abc" || !ABC_TABS.includes(step.sub))) return null;
      const hits = keysOf(step.tab, step.sub).filter((k) => !k.blank && k.label === step.key);
      if (hits.length === 0 || (hits.length > 1 && step.nth === undefined) || (step.nth !== undefined && step.nth >= hits.length)) return null;
      return done([{ as: "tab", text: step.tab }, ...(step.sub && step.sub !== "abc" ? [{ as: "tab", text: step.sub } as Part] : []), { as: "key", text: step.key }]);
    }
    case "catalog": {
      switch (step.pick) {
        case "form":
          return CATALOG_FORMS.includes(step.value) && (step.value === "All" || CATALOG.some((c) => c.kind === step.value)) ? done([{ as: "item", text: step.value }]) : null;
        case "letter":
          return /^[A-Z]$/.test(step.value) && CATALOG.some((c) => c.t[0]!.toUpperCase() === step.value) ? done([{ as: "key", text: step.value }]) : null;
        case "command":
          return CATALOG.some((c) => c.t === step.value) ? done([{ as: "item", text: step.value }]) : null;
        case "input":
          return done([{ as: "button", text: "INPUT" }]);
      }
      return null;
    }
    case "status": {
      const cycle = STATUS[step.field];
      const at = cycle?.indexOf(step.to) ?? -1;
      if (!cycle || at < 0) return null;
      // The word to tap is the one before the target in the cycle.
      return done([{ as: "status", text: cycle[(at + cycle.length - 1) % cycle.length]! }, { as: "status", text: step.to }]);
    }
    case "toolbar": {
      const b = toolbarId(step.app, step.pane, step.button);
      return b ? done([{ as: "button", text: b.name }]) : null;
    }
    case "body":
      return BODY_KEYS.includes(step.key) ? done([{ as: "icon", text: step.key }]) : null;
    case "type":
      return step.text ? done([{ as: "text", text: step.text.replace(/\n/g, " ") }]) : null;
    case "select":
    case "answer":
      return done([]);
    case "dialog": {
      const d = dialogFor(step);
      const nth = (n: number | undefined) => (n === undefined ? "" : ` (${n + 1}${["st", "nd", "rd"][n] ?? "th"})`);
      return d ? done([{ as: "title", text: step.title }, ...step.fields.map((f): Part => ({ as: "field", text: `${bare(f.label)}${nth(f.nth)} ${f.value}`.trim() })), { as: "button", text: step.button }]) : null;
    }
  }
}

/** A way resolved, or null when any step is missing. `inferred` is what the check compares the way's own flag with. */
export function resolveWay(way: Way): { steps: Resolved[]; inferred: boolean } | null {
  const steps: Resolved[] = [];
  for (const s of way.steps) {
    const r = resolveStep(s);
    if (!r) return null;
    steps.push(r);
  }
  return { steps, inferred: steps.some((r) => r.inferred) };
}

// ---------------------------------------------------------------------------------------- the command

/** What the first way puts on the entry line, if it is a command a student could also type ("solve("). */
export function typedName(entry: HowTo): string | null {
  for (const s of entry.ways[0]?.steps ?? []) {
    if (s.kind === "key" && /^[A-Za-z][\w⁻¹]*\($/.test(s.key)) return s.key;
    if (s.kind === "menu" && s.app === "main" && (s.title === "Action" || s.title === "Interactive")) {
      const t = actionText(s.path[s.path.length - 1]!);
      if (t?.fn) return t.text;
    }
    if (s.kind === "type") {
      const m = /^([A-Za-z]\w*)\(/.exec(s.text);
      if (m) return m[0];
    }
  }
  return null;
}

export const syntaxOf = (entry: HowTo): string | null => entry.syntax ?? null;

// -------------------------------------------------------------------------------------------- landing

/** What the page should show once Show me has played a way's last step, for scripts/walk-classpad-howto.py. */
export type Landing = { id: string; text?: string; dialog?: string; changed?: boolean; word?: string };

export function landing(entry: HowTo): Landing {
  const way = entry.ways[0]!;
  const last = way.steps[way.steps.length - 1]!;
  const id = entry.id;
  switch (last.kind) {
    case "dialog":
      return { id, dialog: last.title };
    case "status":
      return { id, word: last.to };
    case "catalog": {
      // INPUT puts the picked command on the line.
      const picked = [...way.steps].reverse().find((x) => x.kind === "catalog" && x.pick === "command");
      return picked && last.pick === "input" && picked.kind === "catalog" ? { id, text: picked.value.trim() } : { id, changed: true };
    }
    case "menu": {
      const leaf = last.path[last.path.length - 1]!;
      if (last.app === "main" && last.title === "Interactive") {
        const d = INTERACTIVE_DIALOGS[leaf];
        if (d) return { id, dialog: d.spec.title };
      }
      if (last.app === "main" && last.title === "Action") {
        const t = actionText(leaf);
        if (t) return { id, text: t.text.trim() };
      }
      if (last.title === "gear" && leaf.endsWith("Format")) return { id, dialog: leaf };
      return { id, changed: true };
    }
    default:
      return { id, changed: true };
  }
}
