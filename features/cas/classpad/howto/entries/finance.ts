// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
import type { HowTo } from "../types";

export const FINANCE: HowTo[] = [
  {
    id: "finance-solver",
    title: "Loans, annuities and investments",
    when: "Find the repayment, the term, the interest rate or the balance",
    group: "finance",
    subjects: ["general"],
    words: ["finance solver", "financial", "loan", "repayment", "annuity", "reducing balance", "investment", "tvm", "interest", "perpetuity", "mortgage", "pay off", "how long", "term of the loan", "balance owing", "interest rate"],
    ways: [
      {
        steps: [
          { kind: "launch", app: "financial" },
          { kind: "menu", app: "financial", title: "Calc(1)", path: ["Compound Interest"] },
          { kind: "type", text: "300\n6\n300000\n\n0\n12\n12", say: "N is the number of payments, I% the yearly rate, PV the loan, FV what is left at the end, and P/Y and C/Y the payments and compoundings a year. EXE moves to the next box, and the PMT box is skipped." },
          { kind: "body", key: "Up" },
          { kind: "body", key: "Up" },
          { kind: "body", key: "Up", say: "Back on the PMT box, the one left empty. Tap Solve at the bottom left of the screen to fill it in." },
        ],
      },
    ],
    example: [{ input: "cmpdPmt(300,6,300000,0,12,12)", output: "-1932.904204" }],
    watch: "Money paid out is negative, so a repayment on a loan comes back negative.",
  },
  {
    id: "tvm-functions",
    title: "One finance value on the entry line",
    when: "A repayment or a term without opening the Financial application",
    group: "finance",
    subjects: ["general"],
    owns: ["cmpdpmt", "tvm pmt"],
    words: ["cmpdpmt", "cmpdn", "cmpdfv", "cmpdpv", "cmpdir", "tvm", "pmt", "repayment", "payment", "number of payments"],
    ways: [
      {
        inferred: true,
        steps: [
          { kind: "menu", app: "main", title: "Action", path: ["Financial", "cmpdPmt"] },
          { kind: "type", text: "300,6,300000,0,12,12)" },
          { kind: "body", key: "EXE" },
        ],
      },
    ],
    syntax: "cmpdPmt(N, I%, PV, FV, P/Y, C/Y)",
    example: [{ input: "cmpdPmt(300,6,300000,0,12,12)", output: "-1932.904204" }],
    watch: "Money paid out is negative, so a repayment comes back negative.",
  },
  {
    id: "compound-interest",
    title: "Compound interest and effective rate",
    when: "Grow an amount, or compare rates compounded differently",
    group: "finance",
    subjects: ["general"],
    words: ["compound interest", "effective rate", "eff", "nominal", "compounding", "growth", "conveff"],
    ways: [
      {
        label: "In the Financial application",
        steps: [
          { kind: "launch", app: "financial" },
          { kind: "menu", app: "financial", title: "Calc(1)", path: ["Interest Conversion"] },
          { kind: "type", text: "12\n\n6", say: "N is the number of compoundings a year and APR is the nominal yearly rate. EXE moves to the next box." },
          { kind: "body", key: "Up", say: "Back on the EFF box. Tap Solve at the bottom left of the screen to fill in the effective rate." },
        ],
      },
      {
        label: "In Main",
        inferred: true,
        steps: [
          { kind: "menu", app: "main", title: "Action", path: ["Financial", "convEff"] },
          { kind: "type", text: "12,6)" },
          { kind: "body", key: "EXE" },
        ],
      },
    ],
    syntax: "convEff(compounds per year, nominal rate %)",
    example: [
      { input: "cmpdFV(10,5,-1000,0,1,1)", output: "1628.894627" },
      { input: "convEff(12,6)", output: "6.167781186" },
    ],
    watch: "The number of years times compounds per year is N.",
  },
  {
    id: "recurrence-relation",
    title: "Terms of a recurrence relation",
    when: "Generate the first few terms of uₙ₊₁ = a·uₙ + b",
    group: "finance",
    subjects: ["general"],
    words: ["recurrence relation", "terms", "first five terms", "recursion", "depreciation", "recurrence", "u n plus 1", "sequence table"],
    ways: [
      {
        steps: [
          { kind: "launch", app: "sequence" },
          { kind: "menu", app: "sequence", pane: "editor", title: "Type", path: ["a(n+1)Type a1"], say: "This type asks for the first term, a1." },
          { kind: "type", text: "0.9*" },
          { kind: "menu", app: "sequence", pane: "editor", title: "n,an", path: ["an"], say: "The previous term, an, comes from this menu." },
          { kind: "type", text: "+500\n", say: "The rule is a(n+1) = 0.9 × an + 500." },
          { kind: "type", text: "2000\n", say: "The first term, a1." },
          { kind: "toolbar", app: "sequence", pane: "editor", button: "input" },
          { kind: "dialog", app: "sequence", title: "Sequence Table Input", fields: [{ label: "Start", value: "1" }, { label: "End", value: "5" }], button: "OK" },
        ],
      },
    ],
    example: [
      { input: "2000", output: "2000" },
      { input: "0.9*ans+500", output: "2300" },
      { input: "0.9*ans+500", output: "2570" },
    ],
    watch: "The type decides which term you enter first, a0 or a1.",
  },
  {
    id: "nth-term",
    title: "A list of terms from a rule",
    when: "The first n terms of a sequence given its nth-term rule",
    group: "finance",
    subjects: ["general", "methods"],
    words: ["seq", "sequence", "nth term", "geometric sequence", "arithmetic sequence", "list of terms"],
    ways: [
      {
        inferred: true,
        steps: [
          { kind: "menu", app: "main", title: "Action", path: ["List", "Create", "seq"] },
          { kind: "type", text: "n^2+1,n,1,5)" },
          { kind: "body", key: "EXE" },
        ],
      },
    ],
    syntax: "seq(rule, n, first, last)",
    example: [{ input: "seq(n^2+1,n,1,5)", output: "{2,5,10,17,26}" }],
  },
  {
    id: "balance-after",
    title: "Balance after n payments",
    when: "What's still owing after 12 repayments",
    group: "finance",
    subjects: ["general"],
    words: ["balance", "owing", "outstanding", "after n payments", "bal", "amortbal"],
    ways: [
      {
        label: "In the Financial application",
        steps: [
          { kind: "launch", app: "financial" },
          { kind: "menu", app: "financial", title: "Calc(1)", path: ["Amortization"] },
          { kind: "type", text: "1\n12\n6\n20000\n-386.66\n12\n12\n", say: "PM1 and PM2 are the first and last payment counted, then the yearly rate, the loan, the repayment (negative), and P/Y and C/Y. EXE moves to the next box, and the last one lands on BAL. Tap Solve at the bottom left of the screen to fill it in." },
        ],
      },
      {
        label: "In Main",
        inferred: true,
        steps: [
          { kind: "menu", app: "main", title: "Action", path: ["Financial", "amortBal"] },
          { kind: "type", text: "1,12,6,20000,-386.66,12,12)" },
          { kind: "body", key: "EXE" },
        ],
      },
    ],
    syntax: "amortBal(PM1, PM2, I%, PV, Pmt, P/Y, C/Y)",
    example: [{ input: "amortBal(1,12,6,20000,-386.66,12,12)", output: "16463.88769" }],
    watch: "The balance is the one after PM2.",
  },
  {
    id: "amortisation",
    title: "Interest and principal in a payment",
    when: "How much of repayment 1 is interest, and how much is principal",
    group: "finance",
    subjects: ["general"],
    owns: ["amortisation", "amortization"],
    words: ["amortisation table", "schedule", "interest paid", "principal", "amortint", "amortprn"],
    ways: [
      {
        label: "In the Financial application",
        steps: [
          { kind: "launch", app: "financial" },
          { kind: "menu", app: "financial", title: "Calc(1)", path: ["Amortization"] },
          { kind: "type", text: "1\n1\n6\n20000\n-386.66\n12\n12\n", say: "PM1 and PM2 are both 1, so it looks at the first payment only." },
          { kind: "body", key: "Down", say: "The cursor is on the INT box, the interest in that payment. Tap Solve at the bottom left of the screen to fill it in, then move down to PRN for the principal." },
        ],
      },
      {
        label: "In Main",
        inferred: true,
        steps: [
          { kind: "menu", app: "main", title: "Action", path: ["Financial", "amortInt"] },
          { kind: "type", text: "1,1,6,20000,-386.66,12,12)" },
          { kind: "body", key: "EXE" },
        ],
      },
    ],
    syntax: "amortInt(PM1, PM2, I%, PV, Pmt, P/Y, C/Y)",
    example: [
      { input: "amortInt(1,1,6,20000,-386.66,12,12)", output: "-100" },
      { input: "amortPrn(1,1,6,20000,-386.66,12,12)", output: "-286.66" },
    ],
    watch: "There is no full table. Set PM1 and PM2 to a range for the totals ΣINT and ΣPRN.",
  },
];
