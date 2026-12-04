import {
  confidenceInterval, DISTRIBUTIONS, distribution, hypothesisTest, StatError,
  type DistKind, type IntervalKind, type NotAvailable, type StatResult, type TestKind,
} from "../engine/stat-calc";
import { evalExpr, ExprError } from "../engine/stat-expr";
import { cellNumber, listNumbers, type StatDoc } from "../state/stat-doc";

/** The Test / Interval / Distribution / Inv. Distribution wizard: its commands, input pages and how a page's values reach stat-calc. */

export type WizType = "Test" | "Interval" | "Distribution" | "Inv. Distribution";
export type WField = {
  id: string;
  /** The label as the device draws it. */
  label: string;
  kind: "num" | "pick" | "list" | "freq" | "text";
  options?: string[];
  def?: string;
  help?: string;
};
export type WCommand = {
  type: WizType;
  name: string;
  /** The line the status bar shows while the wizard is on this command. */
  status: string;
  /** Whether the first page offers the List / Variable choice. */
  both: boolean;
  /** Set for the distribution commands. */
  dist?: DistKind;
  fields: (mode: "list" | "variable", values: Record<string, string>) => WField[];
  run: (mode: "list" | "variable", values: Record<string, string>, doc: StatDoc) => StatResult | NotAvailable;
};

const num = (id: string, label: string, def = "", help = ""): WField => ({ id, label, kind: "num", def, help });
const COND = (id: string, label: string, help: string): WField => ({ id, label, kind: "pick", options: ["≠", "<", ">"], def: "≠", help });
const listF = (id: string, label: string, def = "list1"): WField => ({ id, label, kind: "list", def });
const freqF = (id: string, label: string): WField => ({ id, label, kind: "freq", def: "1" });
const SIGMA = (id: string) => num(id, id, "", "population standard deviation, σ>0");
const CL = num("C-Level", "C-Level", "0.95", "confidence level, 0≤C<1");

/** A typed value as a number: fractions, π, simple sums, and ∞ for the ends of a range. */
export function fieldNumber(text: string, label: string): number {
  const t = text.trim().replace(/−/g, "-");
  if (t === "∞" || t === "+∞") return 5e298;
  if (t === "-∞") return -5e298;
  const v = cellNumber(t);
  if (v !== null) return v;
  try {
    const e = evalExpr(t, { list: () => null });
    if (typeof e === "number" && Number.isFinite(e)) return e;
  } catch (err) {
    if (!(err instanceof ExprError)) throw err;
  }
  throw new StatError("Error", `Argument ERROR (${label})`);
}

/** A list field: the list's numbers, or a frequency of 1. */
function listField(doc: StatDoc, name: string): number[] {
  const l = listNumbers(doc, name.trim());
  if (!l || !l.length) throw new StatError("Error", "Dimension ERROR");
  return l;
}
function freqField(doc: StatDoc, name: string | undefined): number[] | number {
  const f = (name ?? "1").trim();
  if (f === "1" || f === "") return 1;
  const l = listNumbers(doc, f);
  if (!l || !l.length) throw new StatError("Error", "Dimension ERROR");
  return l;
}

function params(fields: WField[], values: Record<string, string>, doc: StatDoc): Record<string, number | string | number[]> {
  const p: Record<string, number | string | number[]> = {};
  for (const f of fields) {
    const v = values[f.id] ?? f.def ?? "";
    if (f.kind === "num") p[f.id] = fieldNumber(v, f.label);
    else if (f.kind === "list") p[f.id] = listField(doc, v);
    else if (f.kind === "freq") p[f.id] = freqField(doc, v);
    else p[f.id] = v;
  }
  return p;
}

// ---------------------------------------------------------------- tests

type TestDef = { name: string; kind: TestKind; status: string; both: boolean; list: WField[]; vari: WField[] };
const TESTS: TestDef[] = [
  { name: "One-Sample Z-Test", kind: "z1", status: "OneSampleZTest", both: true,
    list: [COND("cond", "μ condition", "≠ two-tail, < lower one-tail, > upper one-tail"), num("μ0", "μ0", "0", "population mean to test against"), SIGMA("σ"), listF("List", "List"), freqF("Freq", "Freq")],
    vari: [COND("cond", "μ condition", "≠ two-tail, < lower one-tail, > upper one-tail"), num("μ0", "μ0", "0", "population mean to test against"), SIGMA("σ"), num("x̄", "x̄", "", "sample mean"), num("n", "n", "", "sample size, positive integer")] },
  { name: "Two-Sample Z-Test", kind: "z2", status: "TwoSampleZTest", both: true,
    list: [COND("cond", "μ1 condition", "population mean comparison"), SIGMA("σ1"), SIGMA("σ2"), listF("List(1)", "List(1)"), listF("List(2)", "List(2)", "list2"), freqF("Freq(1)", "Freq(1)"), freqF("Freq(2)", "Freq(2)")],
    vari: [COND("cond", "μ1 condition", "population mean comparison"), SIGMA("σ1"), SIGMA("σ2"), num("x̄1", "x̄1"), num("n1", "n1"), num("x̄2", "x̄2"), num("n2", "n2")] },
  { name: "One-Prop Z-Test", kind: "prop1", status: "OnePropZTest", both: false, list: [], vari: [COND("cond", "Prop condition", "sample proportion test direction"), num("p0", "p0", "", "expected sample proportion, 0<p0<1"), num("x", "x", "", "sample value, integer ≥0"), num("n", "n", "", "sample size, positive integer")] },
  { name: "Two-Prop Z-Test", kind: "prop2", status: "TwoPropZTest", both: false, list: [], vari: [COND("cond", "p1 condition", "sample proportion comparison"), num("x1", "x1"), num("n1", "n1"), num("x2", "x2"), num("n2", "n2")] },
  { name: "One-Sample t-Test", kind: "t1", status: "OneSampleTTest", both: true,
    list: [COND("cond", "μ condition", "≠ two-tail, < lower one-tail, > upper one-tail"), num("μ0", "μ0", "0"), listF("List", "List"), freqF("Freq", "Freq")],
    vari: [COND("cond", "μ condition", "≠ two-tail, < lower one-tail, > upper one-tail"), num("μ0", "μ0", "0"), num("x̄", "x̄"), num("sx", "sx"), num("n", "n")] },
  { name: "Two-Sample t-Test", kind: "t2", status: "TwoSampleTTest", both: true,
    list: [COND("cond", "μ1 condition", "population mean comparison"), listF("List(1)", "List(1)"), listF("List(2)", "List(2)", "list2"), freqF("Freq(1)", "Freq(1)"), freqF("Freq(2)", "Freq(2)"), { id: "Pooled", label: "Pooled", kind: "pick", options: ["Off", "On"], def: "Off" }],
    vari: [COND("cond", "μ1 condition", "population mean comparison"), num("x̄1", "x̄1"), num("sx1", "sx1"), num("n1", "n1"), num("x̄2", "x̄2"), num("sx2", "sx2"), num("n2", "n2"), { id: "Pooled", label: "Pooled", kind: "pick", options: ["Off", "On"], def: "Off" }] },
  { name: "Linear Reg t-Test", kind: "linregt", status: "LinearRegTTest", both: false, list: [], vari: [{ id: "cond", label: "β & ρ condition", kind: "pick", options: ["≠", "<", ">"], def: "≠" }, listF("XList", "XList"), listF("YList", "YList", "list2"), freqF("Freq", "Freq")] },
  { name: "χ² Test", kind: "chi2", status: "ChiTest", both: false, list: [], vari: [{ id: "Observed", label: "Observed", kind: "text", def: "[[1,2],[3,4]]", help: "matrix of observed counts, written [[a,b],[c,d]]" }] },
  { name: "χ² GOF Test", kind: "gof", status: "ChiGOFTest", both: false, list: [], vari: [listF("Observed", "Observed"), listF("Expected", "Expected", "list2"), num("df", "df", "", "degrees of freedom")] },
  { name: "Two-Sample F-Test", kind: "f2", status: "TwoSampleFTest", both: true, list: [COND("cond", "σ1 condition", "population standard deviation comparison"), listF("List(1)", "List(1)"), listF("List(2)", "List(2)", "list2"), freqF("Freq(1)", "Freq(1)"), freqF("Freq(2)", "Freq(2)")], vari: [COND("cond", "σ1 condition", "population standard deviation comparison"), num("sx1", "sx1"), num("n1", "n1"), num("sx2", "sx2"), num("n2", "n2")] },
  { name: "One-Way ANOVA", kind: "anova1", status: "OneWayANOVA", both: false, list: [], vari: ["List(1)", "List(2)", "List(3)", "List(4)", "List(5)", "List(6)"].map((l, i) => ({ id: l, label: l, kind: "list" as const, options: undefined, def: i < 2 ? `list${i + 1}` : "Off" })) },
  { name: "Two-Way ANOVA", kind: "anova2", status: "TwoWayANOVA", both: false, list: [], vari: [num("A", "Factor A", "2"), num("B", "Factor B", "2"), ...[0, 1, 2, 3].map((k) => listF(`(${Math.floor(k / 2) + 1},${(k % 2) + 1})`, `(${Math.floor(k / 2) + 1},${(k % 2) + 1})`, `list${k + 1}`))] },
];

const T_ALL: WCommand[] = TESTS.map((t) => ({
  type: "Test",
  name: t.name,
  status: t.status,
  both: t.both,
  fields: (mode, values) => {
    if (t.kind === "anova2") {
      const a = Math.min(3, Math.max(2, Number(values["A"]) || 2));
      const b = Math.min(3, Math.max(2, Number(values["B"]) || 2));
      const cells: WField[] = [];
      for (let i = 1; i <= a; i++) for (let j = 1; j <= b; j++) cells.push(listF(`(${i},${j})`, `(${i},${j})`, `list${(i - 1) * b + j}`));
      return [num("A", "Factor A", "2"), num("B", "Factor B", "2"), ...cells];
    }
    return t.both && mode === "list" ? t.list : t.vari;
  },
  run: (mode, values, doc) => {
    const fields = t.both && mode === "list" ? t.list : t.vari;
    switch (t.kind) {
      case "chi2": {
        let m: unknown;
        try {
          m = JSON.parse(values["Observed"] ?? "[[1,2],[3,4]]");
        } catch {
          throw new StatError("Error", "Argument ERROR (Observed)");
        }
        if (!Array.isArray(m) || !Array.isArray(m[0])) throw new StatError("Error", "Argument ERROR (Observed)");
        return hypothesisTest("chi2", "variable", { Matrix: m as number[][] });
      }
      case "anova1": {
        const lists = (fields.map((f) => values[f.id] ?? f.def ?? "").filter((v) => v && v !== "Off") as string[]).map((n) => listField(doc, n));
        return hypothesisTest("anova1", "variable", { Lists: lists });
      }
      case "anova2": {
        const a = Number(values["A"]) || 2;
        const b = Number(values["B"]) || 2;
        const cells: number[][][] = [];
        for (let i = 1; i <= a; i++) {
          const row: number[][] = [];
          for (let j = 1; j <= b; j++) row.push(listField(doc, values[`(${i},${j})`] ?? `list${(i - 1) * b + j}`));
          cells.push(row);
        }
        return hypothesisTest("anova2", "variable", { Cells: cells } as never);
      }
      case "linregt":
      case "f2":
        return { notAvailable: true, reason: "This test is not available yet." };
      default:
        return hypothesisTest(t.kind, mode, params(fields, values, doc) as never);
    }
  },
}));

// ---------------------------------------------------------------- intervals

type IntDef = { name: string; kind: IntervalKind; status: string; both: boolean; list: WField[]; vari: WField[] };
const POOLED: WField = { id: "Pooled", label: "Pooled", kind: "pick", options: ["Off", "On"], def: "Off" };
const INTERVALS: IntDef[] = [
  { name: "One-Sample Z Int", kind: "z1", status: "OneSampleZInt", both: true,
    list: [CL, SIGMA("σ"), listF("List", "List"), freqF("Freq", "Freq")], vari: [CL, SIGMA("σ"), num("x̄", "x̄"), num("n", "n")] },
  { name: "Two-Sample Z Int", kind: "z2", status: "TwoSampleZInt", both: true,
    list: [CL, SIGMA("σ1"), SIGMA("σ2"), listF("List(1)", "List(1)"), listF("List(2)", "List(2)", "list2"), freqF("Freq(1)", "Freq(1)"), freqF("Freq(2)", "Freq(2)")],
    vari: [CL, SIGMA("σ1"), SIGMA("σ2"), num("x̄1", "x̄1"), num("n1", "n1"), num("x̄2", "x̄2"), num("n2", "n2")] },
  { name: "One-Prop Z Int", kind: "prop1", status: "OnePropZInt", both: false, list: [], vari: [CL, num("x", "x"), num("n", "n")] },
  { name: "Two-Prop Z Int", kind: "prop2", status: "TwoPropZInt", both: false, list: [], vari: [CL, num("x1", "x1"), num("n1", "n1"), num("x2", "x2"), num("n2", "n2")] },
  { name: "One-Sample t Int", kind: "t1", status: "OneSampleTInt", both: true,
    list: [CL, listF("List", "List"), freqF("Freq", "Freq")], vari: [CL, num("x̄", "x̄"), num("sx", "sx"), num("n", "n")] },
  { name: "Two-Sample t Int", kind: "t2", status: "TwoSampleTInt", both: true,
    list: [CL, listF("List(1)", "List(1)"), listF("List(2)", "List(2)", "list2"), freqF("Freq(1)", "Freq(1)"), freqF("Freq(2)", "Freq(2)"), POOLED],
    vari: [CL, num("x̄1", "x̄1"), num("sx1", "sx1"), num("n1", "n1"), num("x̄2", "x̄2"), num("sx2", "sx2"), num("n2", "n2"), POOLED] },
];
const I_ALL: WCommand[] = INTERVALS.map((t) => ({
  type: "Interval",
  name: t.name,
  status: t.status,
  both: t.both,
  fields: (mode) => (t.both && mode === "list" ? t.list : t.vari),
  run: (mode, values, doc) => confidenceInterval(t.kind, mode, params(t.both && mode === "list" ? t.list : t.vari, values, doc) as never),
}));

// ---------------------------------------------------------------- distributions

const STATUS: Record<string, string> = {
  normalPD: "NormPD", normalCD: "NormCD", invNormal: "InvNormCD", tPD: "tPD", tCD: "tCD", invT: "InvtCD", chiPD: "ChiPD", chiCD: "ChiCD", invChi: "InvChiCD",
  fPD: "FPD", fCD: "FCD", invF: "InvFCD", binomPD: "BinomialPD", binomCD: "BinomialCD", invBinom: "InvBinomialCD", poisPD: "PoissonPD", poisCD: "PoissonCD",
  invPois: "InvPoissonCD", geoPD: "GeoPD", geoCD: "GeoCD", invGeo: "InvGeoCD", hyperPD: "HypergeoPD", hyperCD: "HypergeoCD", invHyper: "InvHypergeoCD",
};
const DEFAULTS: Record<string, string> = { σ: "1", μ: "0" };
const D_ALL: WCommand[] = DISTRIBUTIONS.map((d) => {
  const fields: WField[] = d.inputs.map((l) =>
    l === "Tail setting" ? { id: l, label: l, kind: "pick", options: ["Left", "Right", "Center"], def: "Left" } : num(l, l, DEFAULTS[l] ?? ""),
  );
  return {
    type: d.menu,
    name: d.name,
    status: STATUS[d.kind] ?? d.name,
    both: false,
    dist: d.kind as DistKind,
    fields: () => fields,
    run: (_m, values, doc) => {
      const p = params(fields, values, doc) as Record<string, number | string>;
      return distribution(d.kind as DistKind, p);
    },
  };
});

export const WIZARD: WCommand[] = [...T_ALL, ...I_ALL, ...D_ALL];
export const WIZ_TYPES: WizType[] = ["Test", "Interval", "Distribution", "Inv. Distribution"];
export const commandsOf = (t: WizType): WCommand[] => WIZARD.filter((c) => c.type === t);
