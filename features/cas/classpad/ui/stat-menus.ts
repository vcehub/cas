import { REGRESSION_TYPES } from "../engine/stat-calc";
import type { StatDoc } from "../state/stat-doc";
import type { MenuNode } from "./menu-tree";

/** Menu trees of the Statistics application. */

/** Edit (list editor): rules after Close List, after CSV and after Insert Cell. */
export const ST_EDIT: MenuNode[] = [
  { l: "Open List" },
  { l: "Close List", sep: true },
  { l: "CSV", sep: true, inferred: true, s: [{ l: "Open CSV" }, { l: "Save CSV" }, { l: "CSV Format" }] },
  { l: "Jump", inferred: true, s: [{ l: "Top" }, { l: "Bottom" }] },
  { l: "Sort", inferred: true, s: [{ l: "Ascending" }, { l: "Descending" }] },
  { l: "Delete", inferred: true, s: [{ l: "Cell" }, { l: "Column" }, { l: "List Variable" }] },
  { l: "Insert Cell", sep: true },
  { l: "Cut" },
  { l: "Copy" },
  { l: "Paste" },
  { l: "Select All" },
  { l: "Clear All" },
];

const REG: MenuNode[] = REGRESSION_TYPES.map((r) => ({ l: r.name }));
const TESTS: MenuNode[] = [{ l: "Test" }, { l: "Interval" }, { l: "Distribution" }, { l: "Inv. Distribution" }, { l: "DispStat" }];

/** Calc in the list editor: rules after Two-Variable and after Regression. */
export const ST_CALC: MenuNode[] = [
  { l: "One-Variable" },
  { l: "Two-Variable", sep: true },
  { l: "Regression", sep: true, s: REG },
  ...TESTS,
];
/** Calc in the graph window: four rows, the regressions in a submenu. */
export const ST_GRAPH_CALC: MenuNode[] = [{ l: "One-Variable" }, { l: "Two-Variable" }, { l: "Regression", s: REG }, { l: "DispStat" }];

export const stSetGraph = (d: StatDoc): MenuNode[] => [
  { l: "Setting...", sep: true },
  ...d.on.map((on, i): MenuNode => ({ l: `StatGraph${i + 1}`, check: on, sep: i === 8 })),
  { l: "Graph Function", check: d.graphFunction, sep: true },
  { l: "Previous Reg", check: d.prevReg },
];

/** Diamond in the list editor: only Stat Window Auto is here. */
export const stDiamondList = (d: StatDoc): MenuNode[] => [{ l: "Stat Window Auto", check: d.winAuto, inferred: true }];
export const stDiamondGraph = (d: StatDoc): MenuNode[] => [{ l: "ReDraw" }, { l: "Stat Window Auto", check: d.winAuto }, { l: "Graph Function", check: d.graphFunction }];

export const ST_ZOOM: MenuNode[] = [
  { l: "Box" }, { l: "Factor" }, { l: "Zoom In" }, { l: "Zoom Out" }, { l: "Auto" }, { l: "Original" }, { l: "Previous" },
];
export const ST_ANALYSIS: MenuNode[] = [
  { l: "Trace" },
  { l: "Sketch", inferred: true, s: ["Cls", "Plot", "Line", "Text", "Tangent", "Normal", "Inverse", "Circle", "Vertical", "Horizontal"].map((l) => ({ l })) },
  { l: "Modify" },
];

export const ST_GEAR: MenuNode[] = [
  { l: "Variable Manager" },
  { l: "View Window", sep: true },
  { l: "Basic Format" },
  { l: "Graph Format" },
  { l: "Geometry Format" },
  { l: "Advanced Format" },
  { l: "Financial Format" },
  { l: "Default Setup", sep: true },
  { l: "Window", sep: true, inferred: true, s: [{ l: "Stat Editor" }, { l: "Main" }, { l: "Graph" }, { l: "Graph Editor" }] },
  { l: "Keyboard", sep: true },
  { l: "Close" },
];
