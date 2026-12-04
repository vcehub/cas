import type { ClassPadSettings } from "../engine";
import type { DialogSpec, Values } from "./dialog";

/** An Interactive dialog: its fields, starting values from the selection, and the command line it builds. */
export type InteractiveDialog = { spec: DialogSpec; init: (sel: string) => Values; build: (v: Values) => string };

const ok = ["OK", "Cancel"];
const text = (id: string, label: string) => ({ t: "text" as const, id, label });
const radio = (id: string, ...rows: [string, string][][]) => ({ t: "radio" as const, id, rows: rows.map((r) => r.map(([v, label]) => ({ v, label }))) });
const args = (...a: (string | undefined)[]) => {
  const out = [...a];
  while (out.length && !out[out.length - 1]) out.pop();
  return out.map((x) => x ?? "").join(",");
};
const four = (title: string, labels: [string, string, string, string], build: (v: Values) => string, init: (s: string) => Values): InteractiveDialog => ({
  spec: { title, fields: [text("a", labels[0]), text("b", labels[1]), text("c", labels[2]), text("d", labels[3])], buttons: ok },
  init,
  build,
});
const three = (title: string, labels: [string, string, string], init: (s: string) => Values): InteractiveDialog => ({
  spec: { title, fields: [text("e", labels[0]), text("v", labels[1]), text("a", labels[2])], buttons: ok },
  init,
  build: (v) => `${title}(${args(v.e, v.v, v.a)})`,
});
const two = (title: string, labels: [string, string]): InteractiveDialog => ({
  spec: { title, fields: [text("a", labels[0]), text("b", labels[1])], buttons: ok },
  init: (s) => ({ a: s }),
  build: (v) => `${title}(${args(v.a, v.b)})`,
});

const dist = (name: string, labels: string[], hints?: Record<string, string>, init: Values = {}): InteractiveDialog => ({
  spec: { title: name, fields: labels.map((l, i) => text(`f${i}`, l)), buttons: ok, hints },
  init: () => init,
  build: (v) => `${name}(${args(...labels.map((_, i) => v[`f${i}`]))})`,
});

const tails: Record<string, string> = { Left: "L", Right: "R", Center: "C" };
const xInit = (s: string): Values => ({ e: s, v: "x" });

/** Keyed by the command's name as the menu spells it. */
export const INTERACTIVE_DIALOGS: Record<string, InteractiveDialog> = {
  solve: {
    spec: {
      title: "solve",
      fields: [
        radio("mode", [["solve", "Solve"]], [["num", "Solve numerically"]]),
        text("eq", "Equation:"),
        text("var", "Variable:"),
        { t: "text", id: "val", label: "Value:", when: (v) => v.mode === "num" },
        { t: "text", id: "lo", label: "Lower:", when: (v) => v.mode === "num" },
        { t: "text", id: "hi", label: "Upper:", when: (v) => v.mode === "num" },
      ],
      buttons: ok,
    },
    init: (s) => ({ mode: "solve", eq: s, var: "x", val: "0", lo: "-∞", hi: "∞" }),
    build: (v) => (v.mode === "num" ? `solve(${args(v.eq, v.var, v.val, v.lo, v.hi)})` : `solve(${args(v.eq, v.var)})`),
  },
  dSolve: {
    spec: {
      title: "dSolve",
      fields: [
        radio("mode", [["none", "No condition"]], [["cond", "Include condition"]]),
        text("eq", "Equation:"),
        text("ind", "Inde var:"),
        text("dep", "Depe var:"),
        { t: "text", id: "c1", label: "Condition:", when: (v) => v.mode === "cond" },
        { t: "text", id: "c2", label: "Condition:", when: (v) => v.mode === "cond" },
      ],
      buttons: ok,
    },
    init: (s) => ({ mode: "cond", eq: s, ind: "x", dep: "y", c1: "", c2: "" }),
    build: (v) => `dSolve(${args(v.eq, v.ind, v.dep, ...(v.mode === "cond" ? [v.c1, v.c2] : []))})`,
  },
  diff: {
    spec: {
      title: "diff",
      fields: [
        radio("mode", [["d", "Differentiation"]], [["at", "Derivative at value"]]),
        text("e", "Expression:"),
        text("v", "Variable:"),
        text("n", "Order:"),
        { t: "text", id: "val", label: "Value:", when: (v) => v.mode === "at" },
      ],
      buttons: ok,
    },
    init: (s) => ({ mode: "d", e: s, v: "x", n: "1", val: "" }),
    build: (v) => `diff(${args(v.e, v.v, v.n, v.mode === "at" ? v.val : "")})`,
  },
  "∫": {
    spec: {
      title: "∫",
      fields: [
        radio("mode", [["indef", "Indefinite integral"]], [["def", "Definite"], ["num", "Numeric"]]),
        text("e", "Expression:"),
        text("v", "Variable:"),
        { t: "text", id: "lo", label: "Lower:", when: (v) => v.mode !== "indef" },
        { t: "text", id: "hi", label: "Upper:", when: (v) => v.mode !== "indef" },
      ],
      buttons: ok,
    },
    init: (s) => ({ mode: "indef", e: s, v: "x", lo: "", hi: "" }),
    build: (v) => {
      const c = `int(${args(v.e, v.v, ...(v.mode === "indef" ? [] : [v.lo, v.hi]))})`;
      return v.mode === "num" ? `approx(${c})` : c;
    },
  },
  lim: {
    spec: { title: "lim", fields: [text("e", "Expression:"), text("v", "Variable:"), text("p", "Point:"), text("d", "Direction:")], buttons: ok },
    init: (s) => ({ e: s, v: "x", p: "", d: "0" }),
    build: (v) => `lim(${args(v.e, v.v, v.p, v.d && v.d !== "0" ? v.d : "")})`,
  },
  "Σ": four("Σ", ["Expression:", "Variable:", "Lower:", "Upper:"], (v) => `sum(${args(v.a, v.b, v.c, v.d)})`, (s) => ({ a: s, b: "k" })),
  "∏": four("∏", ["Expression:", "Variable:", "Lower:", "Upper:"], (v) => `prod(${args(v.a, v.b, v.c, v.d)})`, (s) => ({ a: s, b: "k" })),
  fMin: four("fMin", ["Expression:", "Variable:", "Lower:", "Upper:"], (v) => `fMin(${args(v.a, v.b, v.c, v.d)})`, (s) => ({ a: s, b: "x" })),
  fMax: four("fMax", ["Expression:", "Variable:", "Lower:", "Upper:"], (v) => `fMax(${args(v.a, v.b, v.c, v.d)})`, (s) => ({ a: s, b: "x" })),
  arcLen: four("arcLen", ["Expression:", "Variable:", "Lower:", "Upper:"], (v) => `arcLen(${args(v.a, v.b, v.c, v.d)})`, (s) => ({ a: s, b: "x" })),
  taylor: four("taylor", ["Expression:", "Variable:", "Order:", "Center:"], (v) => `taylor(${args(v.a, v.b, v.c, v.d)})`, (s) => ({ a: s, b: "x", c: "3", d: "0" })),
  tanLine: three("tanLine", ["Expression:", "Variable:", "Value:"], xInit),
  normal: three("normal", ["Expression:", "Variable:", "Value:"], xInit),
  mod: two("mod", ["Expression:", "Divisor:"]),
  factorOut: two("factorOut", ["Expression:", "Factor out:"]),
  gcd: two("gcd", ["Expression:", "Another:"]),
  lcm: two("lcm", ["Expression:", "Another:"]),
  expand: {
    spec: {
      title: "expand",
      fields: [radio("mode", [["exp", "Expression"]], [["pf", "Partial Fraction"]]), text("e", "Expression:"), { t: "text", id: "v", label: "Variable:", when: (v) => v.mode === "pf" }],
      buttons: ok,
    },
    init: (s) => ({ mode: "pf", e: s, v: "x" }),
    build: (v) => `expand(${args(v.e, v.mode === "pf" ? v.v : "")})`,
  },
  eliminate: three("eliminate", ["Equation:", "Variable:", "Subst into:"], (s) => ({ e: s })),
  invert: three("invert", ["Expression", "Variable", "Variable"], (s) => ({ e: s, v: "x", a: "y" })),
  sequence: {
    spec: {
      title: "sequence",
      fields: [radio("mode", [["one", "One list of data"]], [["two", "Two lists of data"]]), text("l", "List:"), { t: "text", id: "m", label: "Map to {}:", when: (v) => v.mode === "two" }, text("v", "Variable:")],
      buttons: ok,
    },
    init: (s) => ({ mode: "one", l: s, v: "x" }),
    build: (v) => `sequence(${args(v.l, v.mode === "two" ? v.m : "", v.v)})`,
  },
  Define: {
    spec: { title: "Define", fields: [text("n", "Func name:"), text("v", "Variable/s:"), text("e", "Expression:")], buttons: ok },
    init: (s) => ({ n: "f", v: "x", e: s }),
    build: (v) => `Define ${v.n}(${v.v})=${v.e}`,
  },
  normPDf: dist("normPDf", ["x", "σ", "μ"], undefined, { f1: "1", f2: "0" }),
  normCDf: dist("normCDf", ["Lower", "Upper", "σ", "μ"], { f0: "lower bound", f1: "upper bound", f2: "standard deviation σ", f3: "mean μ" }, { f2: "1", f3: "0" }),
  invNormCDf: {
    spec: {
      title: "invNormCDf",
      fields: [{ t: "select", id: "tail", label: "Tail setting", options: ["Left", "Right", "Center"] }, text("p", "prob"), text("s", "σ"), text("m", "μ")],
      buttons: ok,
      hints: { p: "the probability, from 0 to 1", m: "mean μ" },
    },
    init: () => ({ tail: "Left", s: "1", m: "0" }),
    build: (v) => `invNormCDf(${args(`"${tails[v.tail ?? "Left"]}"`, v.p, v.s, v.m)})`,
  },
  binomialPDf: dist("binomialPDf", ["x", "Numtrial", "pos"], { f2: "chance of success, from 0 to 1" }),
  binomialCDf: dist("binomialCDf", ["Lower", "Upper", "Numtrial", "pos"], { f3: "chance of success, from 0 to 1" }),
  invBinomialCDf: dist("invBinomialCDf", ["prob", "Numtrial", "pos"]),
  tPDf: dist("tPDf", ["x", "df"]),
  tCDf: dist("tCDf", ["Lower", "Upper", "df"]),
  chiPDf: dist("chiPDf", ["x", "df"]),
  chiCDf: dist("chiCDf", ["Lower", "Upper", "df"]),
  fPDf: dist("fPDf", ["x", "ndf", "ddf"]),
  fCDf: dist("fCDf", ["Lower", "Upper", "ndf", "ddf"]),
  poissonPDf: dist("poissonPDf", ["x", "λ"]),
  poissonCDf: dist("poissonCDf", ["Lower", "Upper", "λ"]),
  geoPDf: dist("geoPDf", ["x", "pos"]),
  geoCDf: dist("geoCDf", ["Lower", "Upper", "pos"]),
  hypergeoPDf: dist("hypergeoPDf", ["x", "n", "M", "N"]),
  hypergeoCDf: dist("hypergeoCDf", ["Lower", "Upper", "n", "M", "N"]),
  invTCDf: dist("invTCDf", ["prob", "df"]),
  invChiCDf: dist("invChiCDf", ["prob", "df"]),
  invFCDf: dist("invFCDf", ["prob", "ndf", "ddf"]),
  invPoissonCDf: dist("invPoissonCDf", ["prob", "λ"]),
  invGeoCDf: dist("invGeoCDf", ["prob", "pos"]),
  invHypergeoCDf: dist("invHypergeoCDf", ["prob", "n", "M", "N"]),
};

/** Commands that need more arguments than a selection supplies: the selection is pasted in and the line left open. */
export const NEEDS_MORE = new Set([
  "augment", "fill", "subList", "shift", "rotate", "swap", "mRow", "mRowAdd", "rowAdd", "subMat", "crossP", "dotP", "angle",
  "percentile", "polyEval", "sumSeq", "rewrite", "exchange", "andConnect", "impDiff", "rangeAppoint", "arrange", "replace",
]);

const SPECIAL: Record<string, string> = {
  "∫": "int(", "Σ": "sum(", "∏": "prod(", Clear_a_z: "Clear_a_z", DispStat: "DispStat", DelVar: "DelVar ", Define: "Define ",
  and: " and ", or: " or ", xor: " xor ", not: "not ",
};
/** The text a menu leaf types for an Action choice; null for one that does something else. */
export function actionText(label: string): { text: string; fn: boolean } | null {
  const s = SPECIAL[label];
  if (s) return { text: s, fn: s.endsWith("(") };
  if (label === "Clear All Variables") return null;
  return { text: `${label}(`, fn: true };
}

/** Basic Format: values in and out. */
export const NUMBER_FORMATS = ["Normal 1", "Normal 2", ...Array.from({ length: 10 }, (_, i) => `Fix ${i}`), ...Array.from({ length: 10 }, (_, i) => `Sci ${i}`)];
export const ANGLES: Record<string, ClassPadSettings["angle"]> = { Radian: "Rad", Degree: "Deg", Grad: "Gra" };

export type Extras = { descending: boolean; variableReal: boolean; q1q3: boolean; advanced: Values; geometry: Values };
export const DEFAULT_EXTRAS: Extras = {
  descending: true,
  variableReal: false,
  q1q3: false,
  advanced: { transform: "Pure Math", fft: "Signal Processing", positive: "Yes" },
  geometry: { nf: "Fix 2", unit: "Off", mangle: "Degree", fangle: "Radian", axes: "Off", grid: "Off" },
};

const yn = (b: boolean) => (b ? "Yes" : "No");
const parseFormat = (s: string): ClassPadSettings["numberFormat"] => {
  const m = /^(Normal|Fix|Sci) (\d)$/.exec(s) ?? ["", "Normal", "1"];
  return m[1] === "Normal" ? { kind: m[2] === "1" ? "normal1" : "normal2" } : { kind: m[1] === "Fix" ? "fix" : "sci", digits: Number(m[2]) };
};
const showFormat = (f: ClassPadSettings["numberFormat"]) => (!f || f.kind === "normal1" ? "Normal 1" : f.kind === "normal2" ? "Normal 2" : `${f.kind === "fix" ? "Fix" : "Sci"} ${f.digits ?? 2}`);

export const BASIC_SPEC: DialogSpec = {
  title: "Basic Format",
  fields: [
    { t: "select", id: "folder", label: "Current Folder", options: ["main"] },
    { t: "select", id: "nf", label: "Number Format", options: NUMBER_FORMATS },
    { t: "select", id: "angle", label: "Angle", options: Object.keys(ANGLES) },
    { t: "heading", label: "Advanced" },
    { t: "check", id: "cplx", label: "Complex Format" },
    { t: "check", id: "dec", label: "Decimal Calculation" },
    { t: "check", id: "assist", label: "Assistant" },
    { t: "check", id: "desc", label: "Descending Order" },
    { t: "check", id: "vreal", label: "Variable is Real" },
    { t: "check", id: "q13", label: "Q1, Q3 on Data" },
  ],
  buttons: ["Set", "Cancel", "Default"],
};
export const basicValues = (s: ClassPadSettings, x: Extras): Values => ({
  folder: "main",
  nf: showFormat(s.numberFormat),
  angle: s.angle === "Deg" ? "Degree" : s.angle === "Gra" ? "Grad" : "Radian",
  cplx: yn(s.complex === "Cplx"),
  dec: yn(s.number === "Decimal"),
  assist: yn(s.algebra === "Assist"),
  desc: yn(x.descending),
  vreal: yn(x.variableReal),
  q13: yn(x.q1q3),
});
export const applyBasic = (v: Values, s: ClassPadSettings, x: Extras): { settings: ClassPadSettings; extras: Extras } => ({
  settings: {
    ...s,
    numberFormat: parseFormat(v.nf ?? "Normal 1"),
    angle: ANGLES[v.angle ?? "Radian"] ?? "Rad",
    complex: v.cplx === "Yes" ? "Cplx" : "Real",
    number: v.dec === "Yes" ? "Decimal" : "Standard",
    algebra: v.assist === "Yes" ? "Assist" : "Alg",
    descending: v.desc !== "No",
    variableReal: v.vreal === "Yes",
  },
  extras: { ...x, descending: v.desc === "Yes", variableReal: v.vreal === "Yes", q1q3: v.q13 === "Yes" },
});

export const ADVANCED_SPEC: DialogSpec = {
  title: "Advanced Format",
  fields: [
    { t: "select", id: "transform", label: "Fourier Transform > Transform Definition", options: ["Modern Physics", "Pure Math", "Probability", "Classical Physics", "Signal Processing"] },
    { t: "select", id: "fft", label: "FFT > FFT Scaling Constant", options: ["Pure Math", "Signal Processing", "Data Analysis"] },
    { t: "check", id: "positive", label: "Assume positive real" },
  ],
  buttons: ["Set", "Cancel", "Default"],
};
const ANG = ["Radian", "Degree", "Grad"];
export const GEOMETRY_SPEC: DialogSpec = {
  title: "Geometry Format",
  fields: [
    { t: "select", id: "nf", label: "Number Format", options: NUMBER_FORMATS },
    { t: "select", id: "unit", label: "Length Unit", options: ["Off", "mm", "cm", "m", "km", "in", "ft", "yd", "mi"] },
    { t: "select", id: "mangle", label: "Measure Angle", options: ANG },
    { t: "select", id: "fangle", label: "Function Angle", options: ANG },
    { t: "select", id: "axes", label: "Axes", options: ["On", "Off", "Number"] },
    { t: "select", id: "grid", label: "Grid", options: ["On", "Off", "Line"] },
  ],
  buttons: ["Set", "Cancel", "Default"],
};
