// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
import type { HowTo } from "../types";

export const STATISTICS: HowTo[] = [
  {
    id: "list-mean-sd",
    title: "Mean, median and standard deviation of a list",
    when: "Summarise a small data set",
    group: "statistics",
    subjects: ["methods", "specialist", "general"],
    words: ["mean", "average", "median", "standard deviation", "sd", "variance", "summary statistics", "list"],
    ways: [
      {
        label: "In Main",
        steps: [
          { kind: "menu", app: "main", title: "Action", path: ["List", "Statistics", "mean"] },
          { kind: "type", text: "{2,4,4,5})\n", say: "The list goes in braces." },
        ],
      },
      {
        label: "In the Statistics application",
        steps: [
          { kind: "launch", app: "statistics" },
          { kind: "type", text: "2\n4\n4\n5\n", say: "Type the values down the first list, one to a row." },
          { kind: "menu", app: "statistics", pane: "list", title: "Calc", path: ["One-Variable"] },
          { kind: "dialog", app: "statistics", title: "Set Calculation", fields: [{ label: "XList", value: "list1" }, { label: "Freq", value: "1" }], button: "OK" },
        ],
      },
    ],
    syntax: "mean(list)",
    statWindow: { lists: { list1: [2, 4, 4, 5] }, calc: "One-Variable", only: ["x̄", "σx", "sx"] },
    example: [
      { input: "mean({2,4,4,5})", output: "15/4" },
      { input: "stdDev({2,4,4,5})", output: "√(57)/6" },
    ],
    watch: "In Main, stdDev is the sample standard deviation, sx. The population one, σx, is only in the One-Variable window.",
  },
  {
    id: "one-variable-stats",
    title: "One-variable statistics",
    when: "Every summary at once: mean, sd, quartiles, five-number summary",
    group: "statistics",
    subjects: ["general", "methods"],
    words: ["one variable", "onevar", "quartiles", "five number summary", "iqr", "summary statistics", "q1", "q3", "mean", "standard deviation", "statistics", "list"],
    ways: [
      {
        steps: [
          { kind: "launch", app: "statistics" },
          { kind: "type", text: "2\n4\n4\n5\n9\n", say: "Type the values down the first list, one to a row." },
          { kind: "menu", app: "statistics", pane: "list", title: "Calc", path: ["One-Variable"] },
          { kind: "dialog", app: "statistics", title: "Set Calculation", fields: [{ label: "XList", value: "list1" }, { label: "Freq", value: "1" }], button: "OK" },
        ],
      },
    ],
    statWindow: { lists: { list1: [2, 4, 4, 5, 9] }, calc: "One-Variable", only: ["x̄", "σx", "sx", "n", "minX", "Q1", "Med", "Q3", "maxX"] },
    example: [],
    watch: "Leave Freq at 1 unless the data come with a frequency list. sx divides by n − 1 and σx by n.",
  },
  {
    id: "linear-regression",
    title: "Least-squares regression line",
    when: "Fit a line to bivariate data; find r and r²",
    group: "statistics",
    subjects: ["general"],
    words: ["regression", "least squares", "line of best fit", "correlation", "r squared", "coefficient of determination", "linreg", "scatter plot"],
    ways: [
      {
        steps: [
          { kind: "launch", app: "statistics" },
          { kind: "type", text: "1\n2\n3\n4\n", say: "Type the explanatory variable down the first list." },
          { kind: "body", key: "Right" },
          { kind: "body", key: "Up" },
          { kind: "body", key: "Up" },
          { kind: "body", key: "Up" },
          { kind: "body", key: "Up", say: "Move back to the top of the second list." },
          { kind: "type", text: "2\n4\n5\n8\n", say: "Type the response variable down the second list." },
          { kind: "menu", app: "statistics", pane: "list", title: "Calc", path: ["Regression", "Linear Reg"] },
          { kind: "dialog", app: "statistics", title: "Set Calculation", fields: [{ label: "XList", value: "list1" }, { label: "YList", value: "list2" }, { label: "Freq", value: "1" }], button: "OK" },
        ],
      },
      {
        label: "Draw the scatter plot first",
        steps: [
          { kind: "launch", app: "statistics" },
          { kind: "type", text: "1\n2\n3\n4\n" },
          { kind: "body", key: "Right" },
          { kind: "body", key: "Up" },
          { kind: "body", key: "Up" },
          { kind: "body", key: "Up" },
          { kind: "body", key: "Up" },
          { kind: "type", text: "2\n4\n5\n8\n" },
          { kind: "toolbar", app: "statistics", pane: "list", button: "Set StatGraphs" },
          { kind: "dialog", app: "statistics", title: "Set StatGraphs", fields: [{ label: "Type", value: "Scatter" }, { label: "XList", value: "list1" }, { label: "YList", value: "list2" }, { label: "Freq", value: "1" }], button: "Set" },
        ],
      },
    ],
    statWindow: { lists: { list1: [1, 2, 3, 4], list2: [2, 4, 5, 8] }, calc: "Linear Reg", only: ["a", "b", "r", "r²"] },
    example: [],
    watch: "The explanatory variable is the XList and the response is the YList. Swap them and the line changes.",
  },
  {
    id: "proportion-interval",
    title: "Confidence interval for a proportion",
    when: "An approximate 95% confidence interval for p",
    group: "statistics",
    subjects: ["methods"],
    words: ["confidence interval", "proportion", "sample proportion", "p hat", "margin of error", "95%"],
    ways: [
      {
        steps: [
          { kind: "launch", app: "statistics" },
          { kind: "menu", app: "statistics", pane: "list", title: "Calc", path: ["Interval"], say: "The next screen has you pick One-Prop Z Int, then asks for the confidence level, the number of successes x and the sample size n." },
        ],
      },
    ],
    example: [
      { input: 'invNormCDf("R",0.025,1,0)', output: "1.959963985" },
      { input: "0.45+{-1,1}*ans*√(0.45*0.55/100)", output: "{0.3524930229,0.5475069771}" },
    ],
    watch: "The wizard asks for the count of successes and n, not the proportion. The Main lines are the by-hand check.",
  },
  {
    id: "mean-interval",
    title: "Confidence interval for a mean",
    when: "An approximate confidence interval for μ with σ known",
    group: "statistics",
    subjects: ["specialist"],
    words: ["confidence interval", "mean", "z interval", "sample mean", "x bar"],
    ways: [
      {
        steps: [
          { kind: "launch", app: "statistics" },
          { kind: "menu", app: "statistics", pane: "list", title: "Calc", path: ["Interval"], say: "The next screen has you pick One-Sample Z Int, then asks for the confidence level, σ, the sample mean x̄ and the sample size n." },
        ],
      },
    ],
    example: [
      { input: 'invNormCDf("R",0.025,1,0)', output: "1.959963985" },
      { input: "52+{-1,1}*ans*4/√(30)", output: "{50.56864469,53.43135531}" },
    ],
    watch: "σ is the population standard deviation. Do not enter a sample sx there.",
  },
  {
    id: "hypothesis-test",
    title: "Hypothesis test for a mean",
    when: "Find the p-value for a test of μ",
    group: "statistics",
    subjects: ["specialist"],
    words: ["hypothesis test", "p value", "z test", "null hypothesis", "significance", "reject", "pvalue"],
    ways: [
      {
        steps: [
          { kind: "launch", app: "statistics" },
          { kind: "menu", app: "statistics", pane: "list", title: "Calc", path: ["Test"], say: "The next screen has you pick One-Sample Z-Test, then asks for the condition (≠, < or >), μ0, σ, the sample mean x̄ and the sample size n." },
        ],
      },
    ],
    example: [{ input: "normCDf((52-50)/(4/√(30)),∞,1,0)", output: "3.08494966E-3" }],
    watch: "Set the alternative hypothesis (≠, < or >) to match H₁ before you read the p-value.",
  },
  {
    id: "z-score",
    title: "Standardised score",
    when: "How many standard deviations a value is from the mean",
    group: "statistics",
    subjects: ["general", "methods"],
    owns: ["z score", "standardised score"],
    words: ["standardise", "standard score", "z", "how many standard deviations"],
    ways: [
      {
        steps: [{ kind: "type", text: "(75-60)/10\n", say: "Take the value, subtract the mean, then divide by the standard deviation." }],
      },
    ],
    syntax: "(x − mean) / sd",
    example: [{ input: "(75-60)/10", output: "3/2" }],
    watch: "Put brackets round the top, or only the mean is divided by the standard deviation.",
  },
];
