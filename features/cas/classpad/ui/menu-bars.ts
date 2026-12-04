// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
import { FIN_TYPES } from "../engine/fin-calc";
import { RTYPES } from "../state/sequence-doc";
import type { Pane } from "../state/graph-doc";
import type { MenuNode } from "./menu-tree";
import { GEAR_MENU } from "./menu-tree";

/**
 * The menu bars of the applications that draw their own: which titles sit in the bar of each window, and the
 * menus the Financial and Sequence applications hold. The screens and "How do I…" read the same data.
 */

export type GtMenuKey = "gear" | "File" | "Edit" | "Type" | "Zoom" | "Analysis" | "T-Fact" | "Graph" | "diamond";

/** Graph & Table, menu bar titles by the focused pane, left to right. */
export const GT_BARS: Record<Pane, { id: GtMenuKey }[]> = {
  main: [],
  editor: [{ id: "File" }, { id: "Edit" }, { id: "Type" }, { id: "diamond" }],
  graph: [{ id: "Edit" }, { id: "Zoom" }, { id: "Analysis" }, { id: "diamond" }],
  table: [{ id: "Edit" }, { id: "T-Fact" }, { id: "Graph" }, { id: "diamond" }],
};

export type StMenuKey = "gear" | "Edit" | "Calc" | "SetGraph" | "diamond" | "Zoom" | "Analysis";
export const ST_BAR_LIST: { id: StMenuKey }[] = [{ id: "Edit" }, { id: "Calc" }, { id: "SetGraph" }, { id: "diamond" }];
export const ST_BAR_GRAPH: { id: StMenuKey }[] = [{ id: "Zoom" }, { id: "Analysis" }, { id: "Calc" }, { id: "diamond" }];

const node = (l: string, s?: MenuNode[]): MenuNode => ({ l, s });

export type FinMenuId = "gear" | "Edit" | "Calc(1)" | "Calc(2)";
export const FIN_MENUS: Record<FinMenuId, MenuNode[]> = {
  gear: GEAR_MENU,
  Edit: ["Cut", "Copy", "Paste", "Delete", "Delete Page", "Clear Page", "Clear All"].map((l) => node(l)),
  "Calc(1)": FIN_TYPES.filter((t) => t.menu === "Calc(1)").map((t) => node(t.name)),
  "Calc(2)": FIN_TYPES.filter((t) => t.menu === "Calc(2)").map((t) => node(t.name)),
};
export const FIN_BAR: { id: FinMenuId }[] = [
  { id: "Edit"  },
  { id: "Calc(1)"  },
  { id: "Calc(2)"  },
];

export type SeqMenuId = "gear" | "Edit" | "Type" | "n,an" | "Graph" | "Zoom" | "Analysis" | "diamond";
const SEQ_N_AN: MenuNode[] = [
  ...["n", "an", "bn", "cn", "an+1", "bn+1", "cn+1", "an+2", "bn+2", "cn+2"].map((l) => node(l)),
  node("Explicit", ["anE", "bnE", "cnE"].map((l) => node(l))),
];
export const SEQ_MENUS: Record<SeqMenuId, MenuNode[]> = {
  gear: GEAR_MENU,
  Edit: ["Cut", "Copy", "Paste", "Select All", "Clear All"].map((l) => node(l)),
  Type: RTYPES.map((t) => node(t.label)),
  "n,an": SEQ_N_AN,
  Graph: [node("Connect"), node("G-Plot")],
  Zoom: ["Auto", "Zoom In", "Zoom Out"].map((l) => node(l)),
  Analysis: [node("Trace")],
  diamond: [],
};
export const SEQ_DIAMOND_EDITOR: MenuNode[] = [node("Σdisplay", [node("On"), node("Off")]), node("Set Sequence", [node("On"), node("Off"), node("StepDisp")]), node("Clear Sheet")];
export const SEQ_DIAMOND_TABLE: MenuNode[] = ["Table to List", "ReTable", "Delete Table", "Link"].map((l) => node(l));

/** Sequence, menu bar titles by the focused window. */
export const SEQ_BARS: Record<"editor" | "graph" | "table", { id: SeqMenuId }[]> = {
  editor: [{ id: "Edit"  }, { id: "Type"  }, { id: "n,an"  }, { id: "diamond"  }],
  graph: [{ id: "Edit"  }, { id: "Zoom"  }, { id: "Analysis"  }, { id: "diamond"  }],
  table: [{ id: "Edit"  }, { id: "Graph"  }, { id: "diamond"  }],
};

/** Graph & Table toolbars by state: [button, x, width]. */
export const GT_TOOLBAR_ZONES: Record<"editor" | "graph" | "graph2" | "table", [string, number, number][]> = {
  editor: [["graph", 0, 41], ["table", 41, 42], ["type", 83, 40], ["typedrop", 123, 24], ["vw", 147, 42], ["tinput", 190, 40], ["summary", 230, 41]],
  graph: [["editor", 0, 41], ["table", 41, 42], ["vw", 83, 42], ["tinput", 125, 41], ["box", 166, 41], ["auto", 207, 41], ["trace", 248, 49], ["next", 297, 23]],
  graph2: [["Root", 0, 41], ["Max", 41, 42], ["Min", 83, 42], ["summary", 125, 41], ["prev", 297, 23]],
  table: [["tgraph", 0, 41], ["tplot", 41, 42], ["editor", 83, 42], ["vw", 125, 41], ["tinput", 166, 41]],
};

/**
 * Statistics toolbar, button by button from the left: what each does, in the order its buttons sit (the screen
 * labels them "tool 0"…"tool 6"). The list editor and the stat graph have a toolbar each.
 */
export const ST_TOOLBAR: Record<"list" | "graph", string[]> = {
  list: ["Graph", "Graph & Table", "Main", "Decimal", "Set StatGraphs", "Full screen", "Columns"],
  graph: ["List editor", "Graph & Table", "Redraw", "View Window", "Trace", "Set StatGraphs", "Main"],
};

/** Sequence toolbars by the focused window: [button, x, width]. A "type" button shows only on the recursive sheet. */
export const SEQ_TOOLBAR_ZONES: Record<"editor" | "graph" | "table", [string, number, number][]> = {
  editor: [["grid", 0, 41], ["kinds", 42, 22], ["input", 66, 40], ["type", 106, 42], ["type", 148, 22], ["cobweb", 172, 38], ["run", 212, 38], ["erase", 252, 38]],
  graph: [["grid", 0, 41], ["kinds", 42, 22], ["editor", 66, 42], ["vw", 108, 40], ["input", 150, 40], ["run", 192, 40]],
  table: [["graph", 0, 41], ["plot", 42, 41], ["cobweb", 83, 41], ["editor", 124, 41], ["vw", 165, 41], ["input", 206, 41], ["run", 247, 41]],
};
/** What each Sequence button is called on the screen (its aria-label) and on the card. "run" does nothing yet, so it has no name. */
export const SEQ_TOOLBAR_NAMES: Record<string, string> = { kinds: "Table kinds", grid: "Table", input: "Table Input", type: "Type list", erase: "Delete expression", cobweb: "Cobweb", editor: "Editor", vw: "View Window", graph: "Graph connect", plot: "Graph plot" };

/** Financial toolbar: [button, x, width]. "table" and "more" do nothing yet. */
export const FIN_TOOLBAR_ZONES = [["prev", 0, 41], ["next", 42, 41], ["cut", 83, 41], ["copy", 124, 41], ["paste", 165, 41], ["table", 206, 41], ["more", 247, 21]] as const;
export const FIN_TOOLBAR_NAMES: Record<string, string> = { prev: "Previous page", next: "Next page", cut: "Cut", copy: "Copy", paste: "Paste" };
