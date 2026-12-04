import { GRAPH_TYPES, MARKS, SINGLE_TYPES, type GraphType } from "../state/stat-doc";
import type { Field } from "./dialog";
import type { SField } from "./stat-dialog";

/**
 * The fields of the dialogs the applications open themselves, as data. The screens build their dialogs from
 * these (so does anything a student sees), and "How do I…" resolves a dialog step against the same lists, so a
 * label that changes here fails the check rather than the card. No React in this file: the check runs in node.
 */

export type DialogApp = "main" | "statistics" | "graph" | "sequence" | "financial";

/** A dialog as the "How do I…" check sees it: where it opens, what it is called, its buttons and every label a step may name. */
export type AppDialog = { app: DialogApp; title: string; buttons: string[]; labels: string[]; /** The labels that are radio options, among `labels` (the rest are fields). */ options: string[] };

// ----------------------------------------------------------------------------------------- Statistics

export const ROW_Y = [66, 95, 125, 154, 184];
export const STAT_LISTS = ["list1", "list2", "list3", "list4", "list5", "list6"];

/** Set Calculation: One-Variable has XList and Freq, Two-Variable adds YList, a regression adds Copy Formula and Copy Residual. */
export const statCalcFields = (kind: "one" | "two" | "reg", lists: string[]): SField[] => {
  const f: SField[] = [{ t: "pick", id: "x", label: "XList:", options: lists, y: ROW_Y[0] }];
  if (kind !== "one") f.push({ t: "pick", id: "y", label: "YList:", options: lists, y: ROW_Y[1] });
  f.push({ t: "pick", id: "freq", label: "Freq:", options: ["1", ...lists], y: ROW_Y[2] });
  if (kind === "reg") {
    f.push({ t: "pick", id: "cf", label: "Copy Formula:", options: ["Off", ...Array.from({ length: 20 }, (_, i) => `y${i + 1}`)], x: 203, w: 97, y: ROW_Y[3] });
    f.push({ t: "pick", id: "cr", label: "Copy Residual:", options: ["Off", "On", ...lists], x: 203, w: 97, y: ROW_Y[4] });
  }
  return f;
};

/** Set StatGraphs: the fields follow the graph's type. */
export const statGraphFields = (type: GraphType, lists: string[]): SField[] => {
  const f: SField[] = [
    { t: "radio", id: "draw", label: "Draw:", options: [["On", "On"], ["Off", "Off"]], y: 67 },
    { t: "pick", id: "type", label: "Type:", options: GRAPH_TYPES, x: 110, w: 177 },
    { t: "pick", id: "x", label: "XList:", options: lists, x: 110, w: 177 },
  ];
  if (!SINGLE_TYPES.includes(type)) f.push({ t: "pick", id: "y", label: "YList:", options: lists, x: 110, w: 177 });
  f.push({ t: "pick", id: "freq", label: "Freq:", options: ["1", ...lists], x: 110, w: 177 });
  if (type === "Scatter" || type === "xyLine" || type === "NPPlot") f.push({ t: "pick", id: "mark", label: "Mark:", options: [...MARKS], x: 110, w: 177 });
  if (type === "MedBox") f.push({ t: "check", id: "outliers", label: "Show Outliers" });
  return f;
};

export const STAT_INTERVAL_FIELDS: SField[] = [{ t: "text", id: "s", label: "HStart:", y: 41, x: 108, w: 208 }, { t: "text", id: "w", label: "HStep:", y: 68, x: 108, w: 208 }];
export const STAT_ENTER_FIELDS: SField[] = [{ t: "text", id: "x", label: "x-value:", y: 45, x: 90, w: 218 }];
export const STAT_OPEN_LIST_FIELDS: SField[] = [{ t: "text", id: "n", label: "List:", y: 50, x: 52, w: 258 }];
export const STAT_SAVE_CSV_FIELDS: SField[] = [{ t: "text", id: "name", label: "File name:", y: 45, x: 100, w: 208 }];
export const STAT_CSV_FORMAT_FIELDS: SField[] = [{ t: "pick", id: "sep", label: "CSV Separator:", options: ["Comma", "Semicolon"], y: 40, x: 185, w: 115 }, { t: "pick", id: "dec", label: "CSV Decimal Symbol:", options: ["Period", "Comma"], y: 80, x: 185, w: 115 }];

// -------------------------------------------------------------------------------------- Graph & Table

/** Graph View Window: the field ids in the order the dialog lists them, and the labels it prints (the dialog prints "max :" and "scale :" twice). */
export const GT_VIEW_WINDOW_IDS = ["xmin", "xmax", "xscl", "xdot", "ymin", "ymax", "yscl", "ydot", "tmin", "tmax", "tstep"] as const;
export const GT_VIEW_WINDOW_LABELS: Record<(typeof GT_VIEW_WINDOW_IDS)[number], string> = {
  xmin: "xmin :", xmax: "max :", xscl: "scale :", xdot: "dot :", ymin: "ymin :", ymax: "max :", yscl: "scale :", ydot: "dot :", tmin: "tθmin :", tmax: "tθmax :", tstep: "tθstep :",
};
export const gtViewWindowFields = (): Field[] => [
  { t: "check", id: "xlog", label: "x-log", x: 8 },
  { t: "check", id: "ylog", label: "y-log", x: 108, same: true },
  ...GT_VIEW_WINDOW_IDS.map((id) => ({ t: "text" as const, id, label: GT_VIEW_WINDOW_LABELS[id], compact: true })),
];

export const GT_GRAPH_FORMAT_FIELDS: Field[] = [
  { t: "select", id: "axes", label: "Axes", options: ["On", "Number", "Off"] },
  { t: "select", id: "grid", label: "Grid", options: ["Line", "Dot", "Off"] },
  { t: "select", id: "ineq", label: "Inequality Plot", options: ["Intersection", "Union"] },
  { t: "check", id: "labels", label: "Labels" },
  { t: "check", id: "gc", label: "G-Controller" },
  { t: "check", id: "gf", label: "Graph Function" },
  { t: "check", id: "co", label: "Coordinates" },
  { t: "check", id: "sim", label: "Simultaneous Graphs" },
  { t: "check", id: "der", label: "Derivative/Slope" },
];

/** Prompts that ask for numbers: [field id, label]. */
export type Prompt = [string, string][];
export const GT_TABLE_INPUT: Prompt = [["start", "Start:"], ["end", "End:"], ["step", "Step:"]];
export const GT_ZOOM_FACTOR: Prompt = [["x", "xFactor:"], ["y", "yFactor:"]];
export const GT_MODIFY: Prompt = [["step", "Step:"]];
export const GT_DRAW_SHADE: Prompt = [["lo", "Lower Func:"], ["hi", "Upper Func:"], ["a", "x min:"], ["b", "x max:"]];
/** The G-Solve prompts, all titled Enter Value. */
export const GT_Y_VALUE = "y-value:";
export const GT_X_VALUE = "x-value:";
export const GT_BOUNDS: Prompt = [["lo", "Lower:"], ["hi", "Upper:"]];
export const GT_POINT: Prompt = [["a", "x:"], ["b", "y:"]];
export const GT_TWO_POINTS: Prompt = [["a", "x1:"], ["b", "y1:"], ["c", "x2:"], ["d", "y2:"]];
export const GT_CIRCLE: Prompt = [["a", "x:"], ["b", "y:"], ["c", "r:"]];
export const GT_TEXT: Prompt = [["t", "Text:"]];
export const GT_SHEET_NAME: Prompt = [["n", "Name:"]];

/** A prompt as dialog fields. */
export const promptFields = (labels: Prompt): Field[] => labels.map(([id, label]) => ({ t: "text" as const, id, label, boxX: 52, boxW: 258 }));

// ----------------------------------------------------------------------------------------- Sequence

export const SEQ_TABLE_INPUT: Prompt = [["start", "Start:"], ["end", "End:"]];
export const seqTableInputFields = (): Field[] => SEQ_TABLE_INPUT.map(([id, label]) => ({ t: "text" as const, id, label, boxX: 62, boxW: 240 }));
export const SEQ_VIEW_WINDOW_IDS = ["xmin", "xmax", "xscl", "ymin", "ymax", "yscl"] as const;
export const SEQ_VIEW_WINDOW_LABELS: Record<(typeof SEQ_VIEW_WINDOW_IDS)[number], string> = { xmin: "xmin :", xmax: "max :", xscl: "scale :", ymin: "ymin :", ymax: "max :", yscl: "scale :" };
export const seqViewWindowFields = (): Field[] => SEQ_VIEW_WINDOW_IDS.map((id) => ({ t: "text" as const, id, label: SEQ_VIEW_WINDOW_LABELS[id], compact: true }));

// ----------------------------------------------------------------------------------------- Financial

export const finListFields = (): Field[] => [
  { t: "select", id: "name", label: "List variables", options: STAT_LISTS },
  { t: "text", id: "entries", label: "Entries", boxX: 62, boxW: 240 },
];

// ----------------------------------------------------------------------------------------- confirmations

/** The "Are you sure?" boxes: title and message, with the buttons OK and Cancel. The screens open them from here. */
export const CONFIRM = {
  clearVariables: { app: "main", title: "Clear All Variables", message: "Are you sure?" },
  clearAll: { app: "main", title: "Clear All", message: "Are you sure?" },
  defaultSetup: { app: "main", title: "Default Setup", message: "Reset Setup Data?" },
  graphClearAll: { app: "graph", title: "Clear All", message: "Are you sure?" },
  finDefaultSetup: { app: "financial", title: "Default Setup", message: "Reset Setup Data?" },
  statClearAll: { app: "statistics", title: "Clear All", message: "Clear all list data?" },
} as const satisfies Record<string, { app: DialogApp; title: string; message: string }>;

// ----------------------------------------------------------------------------------------- the catalogue of them

const bare = (s: string) => s.replace(/:\s*$/, "").trim();
type AnyField = Field | SField;
/** Every label a step may name in a dialog: a field's own, or a radio option's (listed again in `options`). */
export const labelsOf = (fields: AnyField[]): { labels: string[]; options: string[] } => {
  const labels: string[] = [];
  const options: string[] = [];
  for (const f of fields) {
    if (f.t === "radio") {
      const opts = "rows" in f ? f.rows.flat().map((o) => o.label) : f.options.map(([, label]) => label);
      for (const o of opts) {
        labels.push(bare(o));
        options.push(bare(o));
      }
    } else if (f.t !== "heading") labels.push(bare(f.label));
  }
  return { labels, options };
};
const dialog = (app: DialogApp, title: string, fields: AnyField[], buttons: string[]): AppDialog => ({ app, title, buttons, ...labelsOf(fields) });

/** The dialogs the applications open themselves. One title can appear more than once (Set Calculation has three shapes). */
export const APP_DIALOGS: AppDialog[] = [
  dialog("statistics", "Set Calculation", statCalcFields("one", STAT_LISTS), ["OK", "Cancel"]),
  dialog("statistics", "Set Calculation", statCalcFields("two", STAT_LISTS), ["OK", "Cancel"]),
  dialog("statistics", "Set Calculation", statCalcFields("reg", STAT_LISTS), ["OK", "Cancel"]),
  // Set StatGraphs: the union of what the types show, so a step may name Mark or Show Outliers.
  dialog("statistics", "Set StatGraphs", [...statGraphFields("Scatter", STAT_LISTS), ...statGraphFields("MedBox", STAT_LISTS).filter((f) => f.t === "check")], ["Set", "Cancel"]),
  dialog("statistics", "Set Interval", STAT_INTERVAL_FIELDS, ["OK", "Cancel"]),
  dialog("statistics", "Enter Value", STAT_ENTER_FIELDS, ["OK", "Cancel"]),
  dialog("statistics", "Open List", STAT_OPEN_LIST_FIELDS, ["OK", "Cancel"]),
  dialog("statistics", "Save CSV", STAT_SAVE_CSV_FIELDS, ["Save", "Cancel"]),
  dialog("statistics", "CSV Format", STAT_CSV_FORMAT_FIELDS, ["OK", "Cancel"]),

  dialog("graph", "View Window", gtViewWindowFields(), ["OK", "Cancel", "Default"]),
  dialog("graph", "Graph Format", GT_GRAPH_FORMAT_FIELDS, ["Set", "Cancel", "Default"]),
  dialog("graph", "Table Input", promptFields(GT_TABLE_INPUT), ["OK", "Cancel"]),
  dialog("graph", "Zoom Factor", promptFields(GT_ZOOM_FACTOR), ["OK", "Cancel"]),
  dialog("graph", "Modify", promptFields(GT_MODIFY), ["OK", "Cancel"]),
  dialog("graph", "Draw Shade", promptFields(GT_DRAW_SHADE), ["OK", "Cancel"]),
  dialog("graph", "Text", promptFields(GT_TEXT), ["OK", "Cancel"]),
  dialog("graph", "Sheet Name", promptFields(GT_SHEET_NAME), ["OK", "Cancel"]),
  ...([[["v", GT_X_VALUE]], [["v", GT_Y_VALUE]], GT_BOUNDS, GT_POINT, GT_TWO_POINTS, GT_CIRCLE] as Prompt[]).map((p) => dialog("graph", "Enter Value", promptFields(p), ["OK", "Cancel"])),

  dialog("sequence", "Sequence Table Input", seqTableInputFields(), ["OK", "Cancel"]),
  dialog("sequence", "View Window", seqViewWindowFields(), ["OK", "Cancel"]),

  dialog("financial", "List variables", finListFields(), ["OK", "Cancel"]),
  ...Object.values(CONFIRM).map((c) => dialog(c.app, c.title, [], ["OK", "Cancel"])),
];

/**
 * How many fields of a dialog a step's label could mean. `kind` says which it is after: "option" a radio option, "field" a text
 * box, drop-down or tick (Expand has an option "Expression" and a text field "Expression"); left out, either counts.
 */
export const labelCount = (d: { labels: string[]; options: string[] }, label: string, kind?: "option" | "field") => {
  const want = bare(label);
  const nOpt = d.options.filter((l) => l === want).length;
  const nAll = d.labels.filter((l) => l === want).length;
  return kind === "option" ? nOpt : kind === "field" ? nAll - nOpt : nAll;
};
