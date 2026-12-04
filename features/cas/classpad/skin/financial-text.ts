// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
/**
 * Wording the Financial screens show: one-line field descriptions for the Help tab, and the labels of the Format
 * tab.
 */
const COMMON: Record<string, string> = {
  "I%": "Interest rate per year, in percent",
  PV: "Present value: the amount at the start",
  FV: "Future value: the amount at the end",
  PMT: "Payment made each period",
  "P/Y": "Payments per year",
  "C/Y": "Compounding periods per year",
  FC: "Fixed costs",
  VC: "Variable costs at this level of output",
  VCU: "Variable cost of one unit",
  SAL: "Sales revenue",
  INT: "Interest owed to bondholders",
  Days: "Length of the investment in days",
  d1: "A date: month 1 to 12, day 1 to 31, year 1902 to 2097",
  d2: "A date: month 1 to 12, day 1 to 31, year 1902 to 2097",
};

const BY_TYPE: Record<string, Record<string, string>> = {
  "Simple Interest": {
    SI: "Simple interest earned",
    SFV: "Principal plus simple interest",
  },
  "Compound Interest": { N: "Number of payment periods" },
  "Cash Flow": {
    Cash: "The list of cash flows, up to 80 entries",
    NPV: "Net present value",
    IRR: "Internal rate of return",
    PBP: "Payback period",
    NFV: "Net future value",
  },
  Amortization: {
    PM1: "First payment in the range",
    PM2: "Last payment in the range",
    BAL: "Principal still owing after payment PM2",
    INT: "Interest part of payment PM1",
    PRN: "Principal part of payment PM1",
    "ΣINT": "Interest paid across payments PM1 to PM2",
    "ΣPRN": "Principal paid across payments PM1 to PM2",
  },
  "Interest Conversion": {
    N: "Compounding periods per year",
    EFF: "Effective rate, in percent",
    APR: "Nominal rate, in percent",
  },
  "Cost/Sell/Margin": {
    Cost: "Cost",
    Sell: "Selling price",
    Margin: "Margin: the share of the selling price that is profit, in percent",
  },
  "Day Count": { Days: "Days between d1 and d2" },
  Depreciation: {
    N: "Useful life in years",
    j: "The year to calculate",
    YR1: "Months of depreciation in the first year",
    SL: "Year j by the straight-line method",
    FP: "Year j by the fixed-percentage method",
    SYD: "Year j by the sum-of-the-years'-digits method",
    DB: "Year j by the declining-balance method",
    RDV: "Value left after year j",
  },
  "Bond Calculation": {
    N: "Number of periods",
    RDV: "Redemption value",
    CPN: "Coupon rate per year",
    PRC: "Bond price",
    YLD: "Yield to maturity, in percent",
    INT: "Accrued interest for the part period",
    Cost: "Price plus accrued interest",
  },
  "Break-Even Point": {
    PRC: "Selling price of one unit",
    PRF: "Profit",
    QBE: "Units to sell to break even",
    SBE: "Sales revenue needed to break even",
    "r%": "Profit as a percent of sales",
  },
  "Margin of Safety": {
    SBE: "Sales revenue at break-even",
    MOS: "Margin of safety: the share of sales above break-even",
  },
  "Operating Leverage": { SAL: "Current sales revenue", DOL: "Degree of operating leverage" },
  "Financial Leverage": { EBIT: "Earnings before interest and taxes", DFL: "Degree of financial leverage" },
  "Combined Leverage": { SAL: "Current sales revenue", DCL: "Degree of combined leverage" },
  "Quantity Conversion": {
    PRC: "Selling price of one unit",
    QTY: "Units sold",
    mQTY: "Units made",
  },
};

export const finHelp = (type: string, key: string): string => BY_TYPE[type]?.[key] ?? COMMON[key] ?? "";

/** Format-tab labels (the Basic tab of the Financial Format dialog uses the first three) and option words. */
export const FORMAT_LABEL: Record<string, string> = {
  daysInYear: "Days in Year",
  paymentDate: "Payment Date",
  dateFormat: "Date Format",
  oddPeriod: "Odd Period",
  bondCompounding: "Compounding Frequency",
  bondInterval: "Bond Interval",
  profitMode: "Profit Amount/Ratio",
  breakEvenValue: "Break-Even Value",
};

export const FORMAT_OPTIONS: Record<string, { v: string; label: string }[]> = {
  daysInYear: [{ v: "360", label: "360 days" }, { v: "365", label: "365 days" }],
  paymentDate: [{ v: "Begin", label: "Beginning of period" }, { v: "End", label: "End of period" }],
  dateFormat: [{ v: "MM/DD/YYYY", label: "MM/DD/YYYY" }, { v: "DD/MM/YYYY", label: "DD/MM/YYYY" }, { v: "YYYY/MM/DD", label: "YYYY/MM/DD" }],
  oddPeriod: [{ v: "CI", label: "Compound (CI)" }, { v: "SI", label: "Simple (SI)" }, { v: "Off", label: "Off" }],
  bondCompounding: [{ v: "Annual", label: "Annual" }, { v: "Semi-annual", label: "Semi-annual" }],
  bondInterval: [{ v: "Term", label: "Term" }, { v: "Date", label: "Date" }],
  profitMode: [{ v: "PRF", label: "Amount (PRF)" }, { v: "r%", label: "Ratio (r%)" }],
  breakEvenValue: [{ v: "Quantity", label: "Quantity" }, { v: "Sales", label: "Sales" }],
};
