// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
/**
 * ClassPad Financial: calculation layer. Pure TypeScript, no React, no imports.
 *
 * Functions
 *   FIN_TYPES                          the 15 calculation types in menu order: key, name, menu (Calc(1) / Calc(2)), fields
 *                                      (key, label as shown, kind input | calc | output | list | date | heading, group)
 *   FIN_FORMAT_SETTINGS                the format settings: key, label, options, default, which types use them
 *   DEFAULT_FIN_SETTINGS               settings object with the defaults
 *   activeFields(type, settings)       the fields the page shows for those settings (Bond: Term hides d1/d2, Date hides N)
 *   solve(type, fields, solveFor, s)   -> { ok:true, label, value, text, others[] } | { ok:false, title, message }
 *                                      others are the boxes the device fills in at the same time (SI with SFV, RDV, INT and Cost,
 *                                      SBE with QBE); for Amortization they are the four other result boxes.
 *                                      Money paid out is negative, received is positive.
 *   formatFin(v)                       number -> text, 10 significant digits, no trailing zeros
 *   formatDate(d, format)              {m,d,y} -> text in the chosen date format
 *   dayNumber(d)                       days since 1/1/1970, for day counts
 * Field keys equal the labels except Quantity Conversion's manufacturing quantity, key "mQTY" (label QTY).
 * Dates are { m, d, y }; the Cash list is a number[].
 */

export type FinDate = { m: number; d: number; y: number };
export type FinFieldKind = "input" | "calc" | "output" | "list" | "date" | "heading";
export type FinField = { key: string; label: string; kind: FinFieldKind; group?: string; help?: string };
export type FinSettings = {
  daysInYear: 360 | 365;
  paymentDate: "Begin" | "End";
  dateFormat: "MM/DD/YYYY" | "DD/MM/YYYY" | "YYYY/MM/DD";
  copyCommonFields: boolean;
  oddPeriod: "Off" | "CI" | "SI";
  bondCompounding: "Annual" | "Semi-annual";
  bondInterval: "Term" | "Date";
  profitMode: "PRF" | "r%";
  breakEvenValue: "Quantity" | "Sales";
};
export const DEFAULT_FIN_SETTINGS: FinSettings = {
  daysInYear: 365,
  paymentDate: "End",
  dateFormat: "MM/DD/YYYY",
  copyCommonFields: true,
  oddPeriod: "Off",
  bondCompounding: "Annual",
  bondInterval: "Term",
  profitMode: "PRF",
  breakEvenValue: "Quantity",
};
export const FIN_FORMAT_SETTINGS: { key: keyof FinSettings; label: string; options: (string | number | boolean)[]; default: string | number | boolean; types: string[] }[] = [
  { key: "daysInYear", label: "Days in year", options: [360, 365], default: 365, types: ["Simple Interest", "Day Count", "Bond Calculation"] },
  { key: "paymentDate", label: "Payment Date", options: ["Begin", "End"], default: "End", types: ["Compound Interest", "Amortization"] },
  { key: "dateFormat", label: "Date Format", options: ["MM/DD/YYYY", "DD/MM/YYYY", "YYYY/MM/DD"], default: "MM/DD/YYYY", types: ["Day Count", "Bond Calculation"] },
  { key: "copyCommonFields", label: "Automatically copy common fields to new calculation", options: [true, false], default: true, types: [] },
  { key: "oddPeriod", label: "Odd Period", options: ["CI", "SI", "Off"], default: "Off", types: ["Compound Interest"] },
  { key: "bondCompounding", label: "Compounding Frequency", options: ["Annual", "Semi-annual"], default: "Annual", types: ["Bond Calculation"] },
  { key: "bondInterval", label: "Bond Interval", options: ["Term", "Date"], default: "Term", types: ["Bond Calculation"] },
  { key: "profitMode", label: "Profit Amount/Ratio", options: ["PRF", "r%"], default: "PRF", types: ["Break-Even Point"] },
  { key: "breakEvenValue", label: "Break-Even Value", options: ["Quantity", "Sales"], default: "Quantity", types: ["Break-Even Point"] },
];

const f = (label: string, kind: FinFieldKind, extra: Partial<FinField> = {}): FinField => ({ key: label, label, kind, ...extra });
export const FIN_TYPES: { name: string; menu: "Calc(1)" | "Calc(2)"; fields: FinField[] }[] = [
  { name: "Simple Interest", menu: "Calc(1)", fields: [f("Days", "input"), f("I%", "input"), f("PV", "input"), f("SI", "calc"), f("SFV", "calc")] },
  { name: "Compound Interest", menu: "Calc(1)", fields: [f("N", "calc"), f("I%", "calc"), f("PV", "calc"), f("PMT", "calc"), f("FV", "calc"), f("P/Y", "input"), f("C/Y", "input")] },
  { name: "Cash Flow", menu: "Calc(1)", fields: [f("Cash", "list"), f("I%", "input"), f("NPV", "calc"), f("IRR", "calc"), f("PBP", "calc"), f("NFV", "calc")] },
  { name: "Amortization", menu: "Calc(1)", fields: [f("PM1", "input"), f("PM2", "input"), f("I%", "input"), f("PV", "input"), f("PMT", "input"), f("P/Y", "input"), f("C/Y", "input"), f("BAL", "calc"), f("INT", "calc"), f("PRN", "calc"), f("ΣINT", "calc"), f("ΣPRN", "calc")] },
  { name: "Interest Conversion", menu: "Calc(1)", fields: [f("N", "input"), f("EFF", "calc"), f("APR", "calc")] },
  { name: "Cost/Sell/Margin", menu: "Calc(1)", fields: [f("Cost", "calc"), f("Sell", "calc"), f("Margin", "calc")] },
  { name: "Day Count", menu: "Calc(1)", fields: [f("d1", "date"), f("d2", "date"), f("Days", "calc")] },
  { name: "Depreciation", menu: "Calc(1)", fields: [f("N", "input"), f("I%", "input"), f("PV", "input"), f("FV", "input"), f("j", "input"), f("YR1", "input"), f("SL", "calc"), f("FP", "calc"), f("SYD", "calc"), f("DB", "calc"), f("RDV", "output")] },
  { name: "Bond Calculation", menu: "Calc(1)", fields: [f("d1", "date"), f("d2", "date"), f("N", "input"), f("RDV", "input"), f("CPN", "input"), f("PRC", "calc"), f("YLD", "calc"), f("INT", "output"), f("Cost", "output")] },
  { name: "Break-Even Point", menu: "Calc(2)", fields: [f("PRC", "calc"), f("VCU", "calc"), f("FC", "calc"), f("PRF", "calc"), f("QBE", "calc"), f("SBE", "calc"), f("r%", "calc")] },
  { name: "Margin of Safety", menu: "Calc(2)", fields: [f("SAL", "calc"), f("SBE", "calc"), f("MOS", "calc")] },
  { name: "Operating Leverage", menu: "Calc(2)", fields: [f("SAL", "calc"), f("VC", "calc"), f("FC", "calc"), f("DOL", "calc")] },
  { name: "Financial Leverage", menu: "Calc(2)", fields: [f("EBIT", "calc"), f("INT", "calc"), f("DFL", "calc")] },
  { name: "Combined Leverage", menu: "Calc(2)", fields: [f("SAL", "calc"), f("VC", "calc"), f("FC", "calc"), f("INT", "calc"), f("DCL", "calc")] },
  {
    name: "Quantity Conversion",
    menu: "Calc(2)",
    fields: [f("Sales", "heading"), f("SAL", "calc", { group: "Sales" }), f("PRC", "calc", { group: "Sales" }), f("QTY", "calc", { group: "Sales" }), f("Manufacturing", "heading"), f("VC", "calc", { group: "Manufacturing" }), f("VCU", "calc", { group: "Manufacturing" }), { key: "mQTY", label: "QTY", kind: "calc", group: "Manufacturing" }],
  },
];

export function activeFields(type: string, s: FinSettings): FinField[] {
  const t = FIN_TYPES.find((x) => x.name === type);
  if (!t) return [];
  if (type === "Bond Calculation") return t.fields.filter((x) => (s.bondInterval === "Term" ? x.key !== "d1" && x.key !== "d2" : x.key !== "N"));
  if (type === "Break-Even Point") return t.fields.filter((x) => (s.profitMode === "PRF" ? x.key !== "r%" : x.key !== "PRF"));
  return t.fields;
}

// ------------------------------------------------------------------ results and formatting

export type FinValue = { label: string; value: number | FinDate; text: string };
export type FinSolve = ({ ok: true } & FinValue & { others: FinValue[] }) | { ok: false; title: string; message: string };
export type FinFields = Record<string, number | number[] | FinDate | undefined>;

/** 10 significant digits, trailing zeros dropped, E-notation outside 1e-9 .. 1e10. */
export function formatFin(v: number): string {
  if (Number.isNaN(v)) return "undef";
  if (v === 0) return "0";
  const a = Math.abs(v);
  if (a >= 1e10 || a < 1e-9) {
    const [m, e] = Number(v.toPrecision(10)).toExponential().split("e") as [string, string];
    return `${m}E${e}`;
  }
  return String(Number(v.toPrecision(10)));
}
export function formatDate(d: FinDate, format: FinSettings["dateFormat"]): string {
  if (format === "DD/MM/YYYY") return `${d.d}/${d.m}/${d.y}`;
  if (format === "YYYY/MM/DD") return `${d.y}/${d.m}/${d.d}`;
  return `${d.m}/${d.d}/${d.y}`;
}
const val = (label: string, value: number): FinValue => ({ label, value, text: formatFin(value) });
const dval = (label: string, value: FinDate, s: FinSettings): FinValue => ({ label, value, text: formatDate(value, s.dateFormat) });
const fail = (message: string): FinSolve => ({ ok: false, title: "Error", message });
const done = (main: FinValue, others: FinValue[] = []): FinSolve => ({ ok: true, ...main, others });

class Missing extends Error {}
const need = (fl: FinFields, k: string): number => {
  const v = fl[k];
  if (typeof v !== "number" || Number.isNaN(v)) throw new Missing(k);
  return v;
};
const opt = (fl: FinFields, k: string, dflt: number): number => {
  const v = fl[k];
  return typeof v === "number" && !Number.isNaN(v) ? v : dflt;
};

// ------------------------------------------------------------------ dates

/** Days since 1/1/1970 (proleptic Gregorian). */
export function dayNumber(d: FinDate): number {
  const y = d.m <= 2 ? d.y - 1 : d.y;
  const era = Math.floor(y / 400);
  const yoe = y - era * 400;
  const doy = Math.floor((153 * (d.m + (d.m > 2 ? -3 : 9)) + 2) / 5) + d.d - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468;
}
function fromDayNumber(z: number): FinDate {
  z += 719468;
  const era = Math.floor(z / 146097);
  const doe = z - era * 146097;
  const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365);
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const d = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const m = mp < 10 ? mp + 3 : mp - 9;
  return { y: yoe + era * 400 + (m <= 2 ? 1 : 0), m, d };
}
const validDate = (d: FinDate) => {
  const r = fromDayNumber(dayNumber(d));
  return r.y === d.y && r.m === d.m && r.d === d.d;
};
/** 30/360 serial: months of 30 days. */
function days360(d: FinDate): number {
  return d.y * 360 + (d.m - 1) * 30 + (d.d - 1);
}
function between360(a: FinDate, b: FinDate): number {
  let d1 = a.d;
  let d2 = b.d;
  if (d1 === 31) d1 = 30;
  if (d2 === 31 && d1 >= 30) d2 = 30;
  return (b.y - a.y) * 360 + (b.m - a.m) * 30 + (d2 - d1);
}
function dateOf(fl: FinFields, k: string): FinDate {
  const v = fl[k];
  if (!v || typeof v !== "object" || Array.isArray(v)) throw new Missing(k);
  if (!validDate(v)) throw new Error("date");
  return v;
}
function addMonths(d: FinDate, k: number, day: number): FinDate {
  const t = d.y * 12 + (d.m - 1) + k;
  const y = Math.floor(t / 12);
  const m = (t % 12 + 12) % 12 + 1;
  const last = fromDayNumber(dayNumber({ y: m === 12 ? y + 1 : y, m: m === 12 ? 1 : m + 1, d: 1 }) - 1).d;
  return { y, m, d: Math.min(day, last) };
}

// ------------------------------------------------------------------ root finding

function bisect(fn: (x: number) => number, lo: number, hi: number): number {
  let flo = fn(lo);
  for (let i = 0; i < 300; i++) {
    const mid = (lo + hi) / 2;
    const fm = fn(mid);
    if (fm === 0 || mid === lo || mid === hi) return mid;
    if (Math.sign(fm) === Math.sign(flo)) {
      lo = mid;
      flo = fm;
    } else hi = mid;
  }
  return (lo + hi) / 2;
}
/** The sign change nearest the start of the grid; null when none. */
function firstRoot(fn: (x: number) => number, grid: number[]): number | null {
  let prev = fn(grid[0]!);
  if (prev === 0) return grid[0]!;
  for (let k = 1; k < grid.length; k++) {
    const cur = fn(grid[k]!);
    if (Number.isFinite(prev) && Number.isFinite(cur) && (cur === 0 || Math.sign(cur) !== Math.sign(prev))) return bisect(fn, grid[k - 1]!, grid[k]!);
    prev = cur;
  }
  return null;
}
const linspace = (a: number, b: number, n: number) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);

// ------------------------------------------------------------------ compound interest and amortization

function periodRate(I: number, PY: number, CY: number): number {
  return PY === 1 && CY === 1 ? I / 100 : (1 + I / (100 * CY)) ** (CY / PY) - 1;
}
function rateFromPeriod(i: number, PY: number, CY: number): number {
  return PY === 1 && CY === 1 ? i * 100 : ((1 + i) ** (PY / CY) - 1) * CY * 100;
}
/** Coefficients of γ·PV + α·PMT + β·FV = 0. */
function coeffs(n: number, i: number, S: number, odd: FinSettings["oddPeriod"]) {
  const intg = Math.trunc(n);
  const frac = n - intg;
  const eff = odd === "Off" ? n : intg;
  const beta = (1 + i) ** -eff;
  const gamma = odd === "CI" ? (1 + i) ** frac : odd === "SI" ? 1 + i * frac : 1;
  const alpha = Math.abs(i) < 1e-12 ? eff : ((1 + i * S) * (1 - beta)) / i;
  return { alpha, beta, gamma };
}

function compound(fl: FinFields, solveFor: string, s: FinSettings): FinSolve {
  const PY = opt(fl, "P/Y", 1);
  const CY = opt(fl, "C/Y", 1);
  if (PY <= 0 || CY <= 0) return fail("P/Y and C/Y must be positive.");
  const S = s.paymentDate === "Begin" ? 1 : 0;
  const odd = s.oddPeriod;
  const get = (k: string) => (k === solveFor ? 0 : need(fl, k));
  switch (solveFor) {
    case "N": {
      const I = need(fl, "I%");
      const PV = need(fl, "PV");
      const PMT = need(fl, "PMT");
      const FV = need(fl, "FV");
      const i = periodRate(I, PY, CY);
      if (Math.abs(i) < 1e-12) {
        if (PMT === 0) return fail("No solution.");
        return done(val("N", -(PV + FV) / PMT));
      }
      if (odd === "Off") {
        const num = (1 + i * S) * PMT - FV * i;
        const den = (1 + i * S) * PMT + PV * i;
        const q = num / den;
        if (!(q > 0)) return fail("No solution.");
        return done(val("N", Math.log(q) / Math.log(1 + i)));
      }
      const g = (n: number) => {
        const c = coeffs(n, i, S, odd);
        return c.gamma * PV + c.alpha * PMT + c.beta * FV;
      };
      const r = firstRoot(g, linspace(0.0001, 2000, 20000));
      return r === null ? fail("No solution.") : done(val("N", r));
    }
    case "I%": {
      const n = need(fl, "N");
      const PV = need(fl, "PV");
      const PMT = need(fl, "PMT");
      const FV = need(fl, "FV");
      const g = (i: number) => {
        const c = coeffs(n, i, S, odd);
        return c.gamma * PV + c.alpha * PMT + c.beta * FV;
      };
      const grid = [...linspace(-0.2, 0.5, 1400), ...linspace(0.5, 20, 400).slice(1)].filter((x) => Math.abs(x) > 1e-14);
      const pos = grid.filter((x) => x > 0);
      const neg = grid.filter((x) => x < 0).reverse();
      const r = firstRoot(g, [1e-12, ...pos]) ?? firstRoot(g, [-1e-12, ...neg]);
      return r === null ? fail("No solution.") : done(val("I%", rateFromPeriod(r, PY, CY)));
    }
    default: {
      const n = need(fl, "N");
      const I = need(fl, "I%");
      const i = periodRate(I, PY, CY);
      const PV = get("PV");
      const PMT = get("PMT");
      const FV = get("FV");
      const c = coeffs(n, i, S, odd);
      if (solveFor === "PV") return done(val("PV", -(c.alpha * PMT + c.beta * FV) / c.gamma));
      if (solveFor === "PMT") return c.alpha === 0 ? fail("No solution.") : done(val("PMT", -(c.gamma * PV + c.beta * FV) / c.alpha));
      if (solveFor === "FV") return done(val("FV", -(c.gamma * PV + c.alpha * PMT) / c.beta));
      return fail("Not a solvable field.");
    }
  }
}

function amortization(fl: FinFields, solveFor: string, s: FinSettings): FinSolve {
  const PM1 = need(fl, "PM1");
  const PM2 = need(fl, "PM2");
  const I = need(fl, "I%");
  const PV = need(fl, "PV");
  const PMT = need(fl, "PMT");
  const PY = opt(fl, "P/Y", 1);
  const CY = opt(fl, "C/Y", 1);
  if (!Number.isInteger(PM1) || !Number.isInteger(PM2) || PM1 < 1 || PM2 < PM1) return fail("PM1 and PM2 must be whole numbers with PM1 ≤ PM2.");
  const i = periodRate(I, PY, CY);
  const begin = s.paymentDate === "Begin";
  let bal = PV;
  let sumInt = 0;
  let sumPrn = 0;
  let intK = 0;
  let prnK = 0;
  for (let k = 1; k <= PM2; k++) {
    const interest = begin && k === 1 ? 0 : -i * bal;
    const principal = PMT - interest;
    bal += principal;
    if (k === PM1) {
      intK = interest;
      prnK = principal;
    }
    if (k >= PM1) {
      sumInt += interest;
      sumPrn += principal;
    }
  }
  const all: FinValue[] = [val("BAL", bal), val("INT", intK), val("PRN", prnK), val("ΣINT", sumInt), val("ΣPRN", sumPrn)];
  const main = all.find((v) => v.label === solveFor);
  if (!main) return fail("Not a solvable field.");
  return done(main, all.filter((v) => v !== main));
}

// ------------------------------------------------------------------ the rest

function simple(fl: FinFields, solveFor: string, s: FinSettings): FinSolve {
  const days = need(fl, "Days");
  const I = need(fl, "I%");
  const PV = need(fl, "PV");
  const si1 = (days * PV * (I / 100)) / s.daysInYear;
  const SI = val("SI", -si1);
  const SFV = val("SFV", -(PV + si1));
  if (solveFor === "SI") return done(SI, [SFV]);
  if (solveFor === "SFV") return done(SFV, [SI]);
  return fail("Not a solvable field.");
}

function npvAt(cash: number[], i: number): number {
  return cash.reduce((t, c, k) => t + c / (1 + i) ** k, 0);
}
function cashFlow(fl: FinFields, solveFor: string): FinSolve {
  const cash = fl["Cash"];
  if (!Array.isArray(cash) || cash.length < 2) throw new Missing("Cash");
  const n = cash.length - 1;
  if (solveFor === "IRR") {
    const g = (i: number) => npvAt(cash, i);
    const r = firstRoot(g, [1e-12, ...linspace(0.001, 20, 4000)]) ?? firstRoot(g, [-1e-12, ...linspace(-0.001, -0.99, 2000)]);
    return r === null ? fail("No solution.") : done(val("IRR", r * 100));
  }
  const i = need(fl, "I%") / 100;
  if (solveFor === "NPV") return done(val("NPV", npvAt(cash, i)));
  if (solveFor === "NFV") return done(val("NFV", npvAt(cash, i) * (1 + i) ** n));
  if (solveFor === "PBP") {
    if (cash[0]! >= 0) return done(val("PBP", 0));
    const partial = (m: number) => cash.slice(0, m + 1).reduce((t, c, k) => t + c / (1 + i) ** k, 0);
    for (let m = 1; m < n + 1; m++) {
      const a = partial(m);
      const b = partial(m + 1);
      if (a < 0 && b >= 0 && m + 1 <= n) return done(val("PBP", m - a / (b - a)));
    }
    return fail("The payback period does not occur.");
  }
  return fail("Not a solvable field.");
}

function interestConversion(fl: FinFields, solveFor: string): FinSolve {
  const n = need(fl, "N");
  if (solveFor === "EFF") {
    const apr = need(fl, "APR");
    return done(val("EFF", ((1 + apr / 100 / n) ** n - 1) * 100));
  }
  if (solveFor === "APR") {
    const eff = need(fl, "EFF");
    return done(val("APR", ((1 + eff / 100) ** (1 / n) - 1) * n * 100));
  }
  return fail("Not a solvable field.");
}

function costSell(fl: FinFields, solveFor: string): FinSolve {
  if (solveFor === "Cost") return done(val("Cost", need(fl, "Sell") * (1 - need(fl, "Margin") / 100)));
  if (solveFor === "Sell") return done(val("Sell", need(fl, "Cost") / (1 - need(fl, "Margin") / 100)));
  if (solveFor === "Margin") return done(val("Margin", (1 - need(fl, "Cost") / need(fl, "Sell")) * 100));
  return fail("Not a solvable field.");
}

function dayCount(fl: FinFields, solveFor: string, s: FinSettings): FinSolve {
  const exact = s.daysInYear === 365;
  if (solveFor === "Days") {
    const a = dateOf(fl, "d1");
    const b = dateOf(fl, "d2");
    return done(val("Days", exact ? dayNumber(b) - dayNumber(a) : between360(a, b)));
  }
  const days = need(fl, "Days");
  if (solveFor === "d2") {
    const a = dateOf(fl, "d1");
    return done(dval("d2", exact ? fromDayNumber(dayNumber(a) + days) : from360(days360(a) + days), s));
  }
  if (solveFor === "d1") {
    const b = dateOf(fl, "d2");
    return done(dval("d1", exact ? fromDayNumber(dayNumber(b) - days) : from360(days360(b) - days), s));
  }
  return fail("Not a solvable field.");
}
function from360(n: number): FinDate {
  const y = Math.floor(n / 360);
  const r = n - y * 360;
  return { y, m: Math.floor(r / 30) + 1, d: (r % 30) + 1 };
}

function depreciation(fl: FinFields, solveFor: string): FinSolve {
  const n = need(fl, "N");
  const I = need(fl, "I%");
  const PV = need(fl, "PV");
  const FV = need(fl, "FV");
  const j = need(fl, "j");
  const YR1 = need(fl, "YR1");
  const part = YR1 < 12;
  const last = part ? n + 1 : n;
  if (!Number.isInteger(j) || j < 1 || j > last || YR1 < 1 || YR1 > 12 || n <= 0) return fail("Check j, N and YR1.");
  const base = PV - FV;
  const amounts: number[] = [];
  const rdv: number[] = [];
  const push = (a: number) => {
    amounts.push(a);
    rdv.push((rdv[rdv.length - 1] ?? base) - a);
  };
  const nPrime = n - YR1 / 12;
  const intg = Math.trunc(nPrime);
  const frac = nPrime - intg;
  const Zp = ((intg + 1) * (intg + 2 * frac)) / 2;
  const Z = (n * (n + 1)) / 2;
  const syd1 = (n / Z) * (YR1 / 12) * base;
  for (let k = 1; k <= j; k++) {
    const prev = rdv[k - 2] ?? base;
    let a: number;
    switch (solveFor) {
      case "SL":
        a = k === 1 ? (base / n) * (YR1 / 12) : k === n + 1 ? (base / n) * ((12 - YR1) / 12) : base / n;
        break;
      case "FP":
        a = k === 1 ? PV * (I / 100) * (YR1 / 12) : k === n + 1 ? rdv[k - 2]! : (prev + FV) * (I / 100);
        break;
      case "DB":
        a = k === 1 ? PV * (I / (100 * n)) * (YR1 / 12) : k === n + 1 ? rdv[k - 2]! : (prev + FV) * (I / (100 * n));
        break;
      case "SYD":
        a = k === 1 ? syd1 : k === n + 1 ? ((nPrime - (n + 1) + 2) / Zp) * (base - syd1) * ((12 - YR1) / 12) : ((nPrime - k + 2) / Zp) * (base - syd1);
        break;
      default:
        return fail("Not a solvable field.");
    }
    push(a);
  }
  return done(val(solveFor, amounts[j - 1]!), [val("RDV", rdv[j - 1]!)]);
}

type Bond = { M: number; A: number; D: number; B: number; N: number; date: boolean };
function bondGeometry(fl: FinFields, s: FinSettings): Bond {
  const M = s.bondCompounding === "Annual" ? 1 : 2;
  if (s.bondInterval === "Term") return { M, A: 0, D: 1, B: 1, N: need(fl, "N"), date: false };
  const d1 = dateOf(fl, "d1");
  const d2 = dateOf(fl, "d2");
  if (dayNumber(d2) <= dayNumber(d1)) throw new Error("date");
  const step = 12 / M;
  let k = 0;
  while (dayNumber(addMonths(d2, -(k + 1) * step, d2.d)) > dayNumber(d1)) k++;
  const next = addMonths(d2, -k * step, d2.d);
  const prev = addMonths(d2, -(k + 1) * step, d2.d);
  const D = between360(prev, next);
  const A = between360(prev, d1);
  return { M, A, D, B: D - A, N: k + 1, date: true };
}
function bondPrice(b: Bond, RDV: number, CPN: number, YLD: number): number {
  const y = YLD / 100 / b.M;
  const c = CPN / b.M;
  if (!b.date) {
    let sum = 0;
    for (let k = 1; k <= b.N; k++) sum += c / (1 + y) ** k;
    return -(RDV / (1 + y) ** b.N + sum);
  }
  if (b.N <= 1) return -(RDV + c) / (1 + (b.B / b.D) * y) + (b.A / b.D) * c;
  let sum = 0;
  for (let k = 1; k <= b.N; k++) sum += c / (1 + y) ** (k - 1 + b.B / b.D);
  return -(RDV / (1 + y) ** (b.N - 1 + b.B / b.D) + sum) + (b.A / b.D) * c;
}
function bond(fl: FinFields, solveFor: string, s: FinSettings): FinSolve {
  const b = bondGeometry(fl, s);
  const RDV = need(fl, "RDV");
  const CPN = need(fl, "CPN");
  const accrued = b.date ? -(b.A / b.D) * (CPN / b.M) : 0;
  let prc: number;
  let yld: number;
  if (solveFor === "PRC") {
    yld = need(fl, "YLD");
    prc = bondPrice(b, RDV, CPN, yld);
  } else if (solveFor === "YLD") {
    prc = -Math.abs(need(fl, "PRC"));
    const g = (y: number) => bondPrice(b, RDV, CPN, y) - prc;
    const r = firstRoot(g, linspace(-50, 200, 5000));
    if (r === null) return fail("No solution.");
    yld = r;
  } else return fail("Not a solvable field.");
  const main = solveFor === "PRC" ? val("PRC", prc) : val("YLD", yld);
  return done(main, [...(solveFor === "YLD" ? [val("PRC", prc)] : []), val("INT", accrued), val("Cost", prc + accrued)]);
}

function breakEven(fl: FinFields, solveFor: string, s: FinSettings): FinSolve {
  const ratio = s.profitMode === "r%";
  const n = (k: string) => (typeof fl[k] === "number" ? (fl[k] as number) : undefined);
  const PRC = solveFor === "PRC" ? undefined : n("PRC");
  const VCU = solveFor === "VCU" ? undefined : n("VCU");
  const FC = solveFor === "FC" ? undefined : n("FC");
  const PRF = solveFor === "PRF" ? undefined : n("PRF");
  const R = solveFor === "r%" ? undefined : n("r%");
  let QBE = solveFor === "QBE" ? undefined : n("QBE");
  const SBE = solveFor === "SBE" ? undefined : n("SBE");
  // margin per unit relation: QBE · m = FC + PRF  (amount)  or  QBE · (PRC(1-r/100) - VCU) = FC  (ratio)
  const unit = (prc: number, vcu: number, r: number) => (ratio ? prc * (1 - r / 100) - vcu : prc - vcu);
  const target = (fc: number, prf: number) => (ratio ? fc : fc + prf);
  const pr = ratio ? R : PRF;
  const prName = ratio ? "r%" : "PRF";
  if (QBE === undefined && SBE !== undefined && PRC !== undefined && solveFor !== "QBE" && solveFor !== "SBE") QBE = SBE / PRC;
  const out = (main: FinValue, others: FinValue[] = []) => done(main, others);
  if (solveFor === "QBE" || solveFor === "SBE") {
    if (PRC === undefined || VCU === undefined || FC === undefined || pr === undefined) throw new Missing("PRC/VCU/FC/" + prName);
    const q = target(FC, ratio ? 0 : pr) / unit(PRC, VCU, ratio ? pr : 0);
    const qv = val("QBE", q);
    const sv = val("SBE", q * PRC);
    return solveFor === "QBE" ? out(qv, [sv]) : out(sv, [qv]);
  }
  if (QBE === undefined) throw new Missing("QBE");
  const sbe = (prc: number) => val("SBE", QBE! * prc);
  switch (solveFor) {
    case "PRC": {
      if (VCU === undefined || FC === undefined || pr === undefined) throw new Missing("VCU");
      const prc = ratio ? (FC / QBE + VCU) / (1 - pr / 100) : (target(FC, pr) / QBE + VCU);
      return out(val("PRC", prc), [sbe(prc)]);
    }
    case "VCU": {
      if (PRC === undefined || FC === undefined || pr === undefined) throw new Missing("PRC");
      return out(val("VCU", ratio ? PRC * (1 - pr / 100) - FC / QBE : PRC - target(FC, pr) / QBE));
    }
    case "FC": {
      if (PRC === undefined || VCU === undefined || pr === undefined) throw new Missing("PRC");
      return out(val("FC", ratio ? QBE * unit(PRC, VCU, pr) : QBE * (PRC - VCU) - pr));
    }
    case "PRF": {
      if (PRC === undefined || VCU === undefined || FC === undefined) throw new Missing("PRC");
      return out(val("PRF", QBE * (PRC - VCU) - FC));
    }
    case "r%": {
      if (PRC === undefined || VCU === undefined || FC === undefined) throw new Missing("PRC");
      return out(val("r%", (1 - (FC / QBE + VCU) / PRC) * 100));
    }
    default:
      return fail("Not a solvable field.");
  }
}

function marginOfSafety(fl: FinFields, solveFor: string): FinSolve {
  if (solveFor === "MOS") return done(val("MOS", (need(fl, "SAL") - need(fl, "SBE")) / need(fl, "SAL")));
  const mos = need(fl, "MOS");
  if (solveFor === "SBE") return done(val("SBE", need(fl, "SAL") * (1 - mos)));
  if (solveFor === "SAL") return done(val("SAL", need(fl, "SBE") / (1 - mos)));
  return fail("Not a solvable field.");
}

/** Leverage family: ratio = g / (g - rest) where g = SAL-VC (or EBIT). */
function leverage(type: string, fl: FinFields, solveFor: string): FinSolve {
  if (type === "Financial Leverage") {
    if (solveFor === "DFL") return done(val("DFL", need(fl, "EBIT") / (need(fl, "EBIT") - need(fl, "INT"))));
    const d = need(fl, "DFL");
    if (solveFor === "INT") return done(val("INT", need(fl, "EBIT") * (1 - 1 / d)));
    if (solveFor === "EBIT") return done(val("EBIT", (need(fl, "INT") * d) / (d - 1)));
    return fail("Not a solvable field.");
  }
  const comb = type === "Combined Leverage";
  const key = comb ? "DCL" : "DOL";
  const intC = (skip: string) => (comb && skip !== "INT" ? need(fl, "INT") : 0);
  if (solveFor === key) {
    const g = need(fl, "SAL") - need(fl, "VC");
    return done(val(key, g / (g - need(fl, "FC") - intC(""))));
  }
  const d = need(fl, key);
  if (solveFor === "FC") return done(val("FC", (need(fl, "SAL") - need(fl, "VC")) * (1 - 1 / d) - intC("")));
  if (solveFor === "INT" && comb) return done(val("INT", (need(fl, "SAL") - need(fl, "VC")) * (1 - 1 / d) - need(fl, "FC")));
  const g = ((solveFor === "SAL" || solveFor === "VC" ? need(fl, "FC") + intC("") : 0) * d) / (d - 1);
  if (solveFor === "SAL") return done(val("SAL", g + need(fl, "VC")));
  if (solveFor === "VC") return done(val("VC", need(fl, "SAL") - g));
  return fail("Not a solvable field.");
}

function quantity(fl: FinFields, solveFor: string): FinSolve {
  if (solveFor === "SAL") return done(val("SAL", need(fl, "PRC") * need(fl, "QTY")));
  if (solveFor === "PRC") return done(val("PRC", need(fl, "SAL") / need(fl, "QTY")));
  if (solveFor === "QTY") return done(val("QTY", need(fl, "SAL") / need(fl, "PRC")));
  if (solveFor === "VC") return done(val("VC", need(fl, "VCU") * need(fl, "mQTY")));
  if (solveFor === "VCU") return done(val("VCU", need(fl, "VC") / need(fl, "mQTY")));
  if (solveFor === "mQTY") return done({ ...val("QTY", need(fl, "VC") / need(fl, "VCU")) });
  return fail("Not a solvable field.");
}

/**
 * Solve one field. `fields` holds the others (numbers; dates as {m,d,y}; Cash as number[]).
 * Missing inputs give { ok:false } naming the empty box, never a guess.
 */
export function solve(type: string, fields: FinFields, solveFor: string, settings: FinSettings = DEFAULT_FIN_SETTINGS): FinSolve {
  try {
    let r: FinSolve;
    switch (type) {
      case "Simple Interest": r = simple(fields, solveFor, settings); break;
      case "Compound Interest": r = compound(fields, solveFor, settings); break;
      case "Cash Flow": r = cashFlow(fields, solveFor); break;
      case "Amortization": r = amortization(fields, solveFor, settings); break;
      case "Interest Conversion": r = interestConversion(fields, solveFor); break;
      case "Cost/Sell/Margin": r = costSell(fields, solveFor); break;
      case "Day Count": r = dayCount(fields, solveFor, settings); break;
      case "Depreciation": r = depreciation(fields, solveFor); break;
      case "Bond Calculation": r = bond(fields, solveFor, settings); break;
      case "Break-Even Point": r = breakEven(fields, solveFor, settings); break;
      case "Margin of Safety": r = marginOfSafety(fields, solveFor); break;
      case "Operating Leverage":
      case "Financial Leverage":
      case "Combined Leverage": r = leverage(type, fields, solveFor); break;
      case "Quantity Conversion": r = quantity(fields, solveFor); break;
      default: return fail("Unknown calculation type.");
    }
    if (r.ok && !Number.isFinite(typeof r.value === "number" ? r.value : 0)) return fail("Math error.");
    return r;
  } catch (e) {
    if (e instanceof Missing) return fail(`Enter a value for ${e.message}.`);
    return fail("Invalid entry.");
  }
}
