// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
/**
 * The Financial functions typed in Main (Action > Financial): each is one
 * calculation of the Financial application, so the arithmetic is fin-calc's
 * `solve`. Pure: numbers in, numbers out. Money paid out is negative, as in the
 * application. A result of null means the arguments do not fit (the caller
 * answers with its usual argument error).
 */
import { DEFAULT_FIN_SETTINGS, solve, type FinFields, type FinSettings } from "./fin-calc";

export type FinArg = number | number[];

type Spec = { type: string; keys: string[]; solveFor: string; optional?: number; settings?: Partial<FinSettings>; list?: string[] };

const compound = (keys: string[], solveFor: string): Spec => ({ type: "Compound Interest", keys: [...keys, "P/Y", "C/Y"], solveFor, optional: 2 });
const amort = (solveFor: string): Spec => ({ type: "Amortization", keys: ["PM1", "PM2", "I%", "PV", "PMT", "P/Y", "C/Y"], solveFor, optional: 2 });
const DATES = ["MM1", "DD1", "YYYY1", "MM2", "DD2", "YYYY2"];

/** Keyed by lower-case function name. */
export const FIN_SPECS: Record<string, Spec> = {
  simpint: { type: "Simple Interest", keys: ["Days", "I%", "PV"], solveFor: "SI" },
  simpfv: { type: "Simple Interest", keys: ["Days", "I%", "PV"], solveFor: "SFV" },
  cmpdfv: compound(["N", "I%", "PV", "PMT"], "FV"),
  cmpdir: compound(["N", "PV", "PMT", "FV"], "I%"),
  cmpdn: compound(["I%", "PV", "PMT", "FV"], "N"),
  cmpdpmt: compound(["N", "I%", "PV", "FV"], "PMT"),
  cmpdpv: compound(["N", "I%", "PMT", "FV"], "PV"),
  cashirr: { type: "Cash Flow", keys: ["Cash"], solveFor: "IRR", list: ["Cash"] },
  cashnfv: { type: "Cash Flow", keys: ["I%", "Cash"], solveFor: "NFV", list: ["Cash"] },
  cashnpv: { type: "Cash Flow", keys: ["I%", "Cash"], solveFor: "NPV", list: ["Cash"] },
  cashpbp: { type: "Cash Flow", keys: ["I%", "Cash"], solveFor: "PBP", list: ["Cash"] },
  amortbal: amort("BAL"),
  amortint: amort("INT"),
  amortprn: amort("PRN"),
  amortsumint: amort("ΣINT"),
  amortsumprn: amort("ΣPRN"),
  // convEff(N, I%): the rate is the nominal one; convNom(N, I%): the rate is the effective one
  conveff: { type: "Interest Conversion", keys: ["N", "APR"], solveFor: "EFF" },
  convnom: { type: "Interest Conversion", keys: ["N", "EFF"], solveFor: "APR" },
  pricecost: { type: "Cost/Sell/Margin", keys: ["Sell", "Margin"], solveFor: "Cost" },
  pricesell: { type: "Cost/Sell/Margin", keys: ["Cost", "Margin"], solveFor: "Sell" },
  pricemargin: { type: "Cost/Sell/Margin", keys: ["Cost", "Sell"], solveFor: "Margin" },
  daycount: { type: "Day Count", keys: DATES, solveFor: "Days" },
  bondpricedate: { type: "Bond Calculation", keys: [...DATES, "RDV", "CPN", "YLD"], solveFor: "PRC", settings: { bondInterval: "Date" } },
  bondpriceterm: { type: "Bond Calculation", keys: ["N", "RDV", "CPN", "YLD"], solveFor: "PRC", settings: { bondInterval: "Term" } },
  bondyielddate: { type: "Bond Calculation", keys: [...DATES, "RDV", "CPN", "PRC"], solveFor: "YLD", settings: { bondInterval: "Date" } },
  bondyieldterm: { type: "Bond Calculation", keys: ["N", "RDV", "CPN", "PRC"], solveFor: "YLD", settings: { bondInterval: "Term" } },
};

export const FIN_FUNCTION_NAMES: string[] = [
  "simpInt", "simpFV", "cmpdFV", "cmpdIR", "cmpdN", "cmpdPmt", "cmpdPV", "cashIRR", "cashNFV", "cashNPV", "cashPBP",
  "amortBal", "amortInt", "amortPrn", "amortSumInt", "amortSumPrn", "convEff", "convNom", "priceCost", "priceSell",
  "priceMargin", "dayCount", "bondPriceDate", "bondPriceTerm", "bondYieldDate", "bondYieldTerm",
];

/** The number the function answers with, a list for the bond price (price, accrued interest, cost); null when it does not fit. */
export function financeFunction(name: string, args: FinArg[], fin: Partial<FinSettings> = {}): number | number[] | null {
  const spec = FIN_SPECS[name.toLowerCase()];
  if (!spec) return null;
  const min = spec.keys.length - (spec.optional ?? 0);
  if (args.length < min || args.length > spec.keys.length) return null;
  const fields: FinFields = {};
  for (let k = 0; k < args.length; k++) {
    const key = spec.keys[k]!;
    const a = args[k]!;
    if (!!spec.list?.includes(key) !== Array.isArray(a)) return null;
    fields[key] = a;
  }
  const dated = spec.keys.includes("MM1");
  if (dated) {
    fields["d1"] = { m: fields["MM1"] as number, d: fields["DD1"] as number, y: fields["YYYY1"] as number };
    fields["d2"] = { m: fields["MM2"] as number, d: fields["DD2"] as number, y: fields["YYYY2"] as number };
  }
  const r = solve(spec.type, fields, spec.solveFor, { ...DEFAULT_FIN_SETTINGS, ...fin, ...spec.settings });
  if (!r.ok || typeof r.value !== "number") return null;
  if (spec.type === "Bond Calculation" && spec.solveFor === "PRC") {
    const get = (l: string) => r.others.find((o) => o.label === l)?.value;
    const [inte, cost] = [get("INT"), get("Cost")];
    return typeof inte === "number" && typeof cost === "number" ? [r.value, inte, cost] : null;
  }
  return r.value;
}
