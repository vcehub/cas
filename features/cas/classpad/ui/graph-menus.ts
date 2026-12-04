import type { MenuNode } from "./menu-tree";

/** Menu trees of the Graph & Table application, in the order the device draws them. */

export const GT_GEAR: MenuNode[] = [
  { l: "Variable Manager" },
  { l: "View Window", sep: true },
  { l: "Basic Format" },
  { l: "Graph Format" },
  { l: "Geometry Format" },
  { l: "Advanced Format" },
  { l: "Financial Format" },
  { l: "Default Setup", sep: true },
  // Window lists the windows of the application; its items are a guess.
  { l: "Window", sep: true, inferred: true, s: [{ l: "Main" }, { l: "Graph Editor" }, { l: "Graph" }, { l: "Table" }] },
  { l: "Keyboard", sep: true },
  { l: "Close" },
];

export const GT_FILE: MenuNode[] = [{ l: "Open Graph Memory" }, { l: "Save Graph Memory" }];

export const GT_EDIT: MenuNode[] = [{ l: "Cut" }, { l: "Copy" }, { l: "Paste" }, { l: "Select All", sep: true }, { l: "Clear All" }];

const INEQ = ["y>Type", "y<Type", "y≥Type", "y≤Type", "x>Type", "x<Type", "x≥Type", "x≤Type"];
export const GT_TYPE: MenuNode[] = [
  { l: "y=Type" },
  { l: "r=Type" },
  { l: "ParamType" },
  { l: "x=Type" },
  { l: "Inequality", inferred: true, s: INEQ.map((l) => ({ l })) },
  { l: "ShadeType" },
];

export const GT_EDITOR_DIAMOND: MenuNode[] = [
  { l: "Dynamic Graph" },
  { l: "Draw Shade" },
  { l: "Built-In", s: [
    "y=a·x+b", "y=a·x^2+b·x+c", "y=a·x^3+b·x^2+c·x+d", "y=a·sin(b·x+c)+d", "y=a·cos(b·x+c)+d", "y=a·tan(b·x+c)+d",
    "y=a·log(b·x+c)+d", "y=a·ln(b·x+c)+d", "y=a·e^(b·x+c)+d", "y=a^(b·x+c)+d", "y=a/(b·x+c)+d",
  ].map((l) => ({ l })) },
  { l: "Sheet", inferred: true, s: [{ l: "Clear Sheet" }, { l: "Default Name" }] },
];

export const GT_ZOOM: MenuNode[] = [
  { l: "Box" },
  { l: "Factor" },
  { l: "Zoom In" },
  { l: "Zoom Out" },
  { l: "Auto" },
  { l: "Original" },
  { l: "Square" },
  { l: "Round" },
  { l: "Integer" },
  { l: "Previous" },
  { l: "Initialize" },
  { l: "Quick", s: ["Quick Trig", "Quick log(x)", "Quick e^x", "Quick x^2", "Quick -x^2", "Quick Standard"].map((l) => ({ l })) },
];

export const GT_ANALYSIS: MenuNode[] = [
  { l: "Trace" },
  { l: "Sketch", s: ["Cls", "Plot", "Line", "Text", "Tangent", "Normal", "Inverse", "Circle", "Vertical", "Horizontal"].map((l) => ({ l })) },
  { l: "G-Solve", s: [
    { l: "x-Cal/y-Cal", s: [{ l: "x-Cal" }, { l: "y-Cal" }] },
    { l: "Root" },
    { l: "Min" },
    { l: "Max" },
    { l: "fMin" },
    { l: "fMax" },
    { l: "y-Intercept" },
    { l: "Intersection" },
    { l: "Integral", s: [{ l: "∫dx" }, { l: "∫dx Root" }, { l: "∫dx Intersection" }] },
    { l: "Inflection" },
    { l: "Distance" },
    { l: "π∫f(x)²dx" },
  ] },
  { l: "Modify" },
];

export const GT_GRAPH_DIAMOND: MenuNode[] = [
  { l: "Open Picture" },
  { l: "Save Picture" },
  { l: "Clear Picture", sep: true },
  { l: "Fade I/O", sep: true },
  { l: "Dynamic Graph" },
  { l: "Draw Shade" },
  { l: "Built-In", sep: true, s: GT_EDITOR_DIAMOND[2]!.s },
  { l: "ReDraw" },
];

export const GT_TABLE_EDIT: MenuNode[] = [{ l: "Clear All" }];
export const GT_TFACT: MenuNode[] = [{ l: "Delete" }, { l: "Insert" }, { l: "Add" }];
export const GT_TGRAPH: MenuNode[] = [{ l: "G-Connect" }, { l: "G-Plot" }];
export const GT_TABLE_DIAMOND: MenuNode[] = [{ l: "Table to List" }, { l: "ReTable" }, { l: "Delete Table" }, { l: "Link" }];

export const VW_FILE: MenuNode[] = [{ l: "Open File" }, { l: "Save File" }];
export const VW_MEMORY: MenuNode[] = [{ l: "Initial" }, { l: "Trigonometric" }, { l: "Standard" }, { l: "Picture" }, { l: "Auto" }];
