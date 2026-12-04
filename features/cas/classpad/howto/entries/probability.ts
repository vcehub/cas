// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
import type { HowTo } from "../types";

export const PROBABILITY: HowTo[] = [
  {
    id: "binomial-exactly",
    title: "Binomial: exactly k successes",
    when: "X ~ Bi(n, p): find Pr(X = k)",
    group: "probability",
    subjects: ["methods"],
    owns: ["binomial", "binompdf", "binomialpdf"],
    words: ["binomial", "binompdf", "exactly", "pr x equals", "successes", "trials", "bi", "binomialpdf"],
    ways: [
      {
        steps: [
          { kind: "menu", app: "main", title: "Interactive", path: ["Distribution/Inv. Dist", "Discrete", "binomialPDf"] },
          { kind: "dialog", title: "binomialPDf", fields: [{ label: "x", value: "4" }, { label: "Numtrial", value: "10" }, { label: "pos", value: "0.3" }], button: "OK" },
        ],
      },
    ],
    syntax: "binomialPDf(k, n, p)",
    example: [{ input: "binomialPDf(4,10,0.3)", output: "0.200120949" }],
    watch: "The number of successes comes first, then n (Numtrial), then p (pos).",
  },
  {
    id: "binomial-range",
    title: "Binomial: a range of successes",
    when: "Find Pr(X ≤ 3), or Pr(2 ≤ X ≤ 5)",
    group: "probability",
    subjects: ["methods"],
    owns: ["binomcdf", "binomialcdf"],
    words: ["binomial", "binomcdf", "at most", "at least", "no more than", "between", "cumulative"],
    ways: [
      {
        steps: [
          { kind: "menu", app: "main", title: "Interactive", path: ["Distribution/Inv. Dist", "Discrete", "binomialCDf"] },
          { kind: "dialog", title: "binomialCDf", fields: [{ label: "Lower", value: "0" }, { label: "Upper", value: "3" }, { label: "Numtrial", value: "10" }, { label: "pos", value: "0.3" }], button: "OK" },
        ],
      },
    ],
    syntax: "binomialCDf(lower, upper, n, p)",
    example: [{ input: "binomialCDf(0,3,10,0.3)", output: "0.6496107184" }],
    watch: "Both bounds are included, and Pr(X ≤ 3) needs a lower bound of 0, not a blank. Pr(X < 3) is upper bound 2.",
  },
  {
    id: "at-least-one",
    title: "At least one, and finding n",
    when: "Pr(X ≥ 1), or the fewest trials for a probability above 0.95",
    group: "probability",
    subjects: ["methods"],
    words: ["at least one", "find n", "how many trials", "minimum number", "smallest n", "complement"],
    ways: [
      {
        steps: [
          { kind: "body", key: "Keyboard" },
          { kind: "key", tab: "Math1", key: "solve(" },
          { kind: "type", text: "1-0.9" },
          { kind: "key", tab: "Math1", key: "□ⁿ", say: "The power key: n goes in the raised box.", inferred: true },
          { kind: "type", text: "n" },
          { kind: "body", key: "Right" },
          { kind: "type", text: "≥0.95,n)\n" },
        ],
        inferred: true,
      },
    ],
    syntax: "solve(1 − (1 − p)^n ≥ target, n)",
    example: [
      { input: "1-binomialPDf(0,10,0.3)", output: "0.9717524751" },
      { input: "solve(1-0.9^n≥0.95,n)", output: "{28.43315881≤n}" },
    ],
    watch: "Round n up, to 29.",
  },
  {
    id: "normal-probability",
    title: "Normal probability",
    when: "X ~ N(μ, σ²): find Pr(a < X < b)",
    group: "probability",
    subjects: ["methods", "specialist"],
    owns: ["normal", "normcdf", "normalcdf", "normal cdf"],
    words: ["normal", "normcdf", "bell curve", "normal distribution", "pr", "probability", "distribution"],
    ways: [
      {
        steps: [
          { kind: "menu", app: "main", title: "Interactive", path: ["Distribution/Inv. Dist", "Continuous", "normCDf"] },
          { kind: "dialog", title: "normCDf", fields: [{ label: "Lower", value: "50" }, { label: "Upper", value: "60" }, { label: "σ", value: "4" }, { label: "μ", value: "55" }], button: "OK" },
        ],
      },
    ],
    syntax: "normCDf(lower, upper, σ, μ)",
    example: [{ input: "normCDf(50,60,4,55)", output: "0.7887004527" }],
    watch: "σ comes before μ, and it is the standard deviation, not the variance.",
  },
  {
    id: "inverse-normal",
    title: "Inverse normal",
    when: "Find k so that Pr(X < k) = 0.9",
    group: "probability",
    subjects: ["methods", "specialist"],
    words: ["inverse normal", "invnorm", "invnormcdf", "percentile", "find k", "quantile", "cut off"],
    ways: [
      {
        steps: [
          { kind: "menu", app: "main", title: "Interactive", path: ["Distribution/Inv. Dist", "Inverse", "invNormCDf"] },
          { kind: "dialog", title: "invNormCDf", fields: [{ label: "Tail setting", value: "Left" }, { label: "prob", value: "0.9" }, { label: "σ", value: "4" }, { label: "μ", value: "55" }], button: "OK" },
        ],
      },
    ],
    syntax: 'invNormCDf("L", area, σ, μ)',
    example: [{ input: 'invNormCDf("L",0.9,4,55)', output: "60.12620626" }],
    watch: "Set the tail: Left for Pr(X < k), Right for Pr(X > k). The wrong tail gives the mirror-image answer.",
  },
  {
    id: "find-mean-or-sd",
    title: "Find μ or σ from a probability",
    when: "Pr(X < 60) = 0.9; find σ",
    group: "probability",
    subjects: ["methods", "specialist"],
    words: ["find sigma", "find mean", "unknown standard deviation", "unknown mean", "find mu", "given a probability", "standard deviation given"],
    ways: [
      {
        steps: [
          { kind: "body", key: "Keyboard" },
          { kind: "key", tab: "Math1", key: "solve(" },
          { kind: "type", text: "normCDf(-" },
          { kind: "key", tab: "Math2", key: "∞" },
          { kind: "type", text: ",60,σ,55)=0.9,σ)\n" },
        ],
      },
    ],
    syntax: "solve(normCDf(−∞, 60, σ, 55) = 0.9, σ)",
    example: [{ input: "solve(normCDf(-∞,60,σ,55)=0.9,σ)", output: "{σ=3.90152073}" }],
    watch: "The unknown goes in the σ slot, which comes before μ.",
  },
  {
    id: "combinations",
    title: "Combinations and permutations",
    when: "How many ways to choose or arrange r of n",
    group: "probability",
    subjects: ["methods", "specialist", "general"],
    words: ["combinations", "choose", "ncr", "npr", "permutations", "arrangements", "selections"],
    ways: [
      {
        steps: [
          { kind: "body", key: "Keyboard" },
          { kind: "key", tab: "Advance", key: "nCr" },
          { kind: "type", text: "(10,3)\n" },
        ],
      },
    ],
    syntax: "nCr(n, r)  and  nPr(n, r)",
    example: [
      { input: "nCr(10,3)", output: "120" },
      { input: "nPr(10,3)", output: "720" },
    ],
    watch: "nCr is choose (order does not matter); nPr is arrange.",
  },
  {
    id: "pdf-find-k",
    title: "Probability density: find k",
    when: "f(x) = kx on [0, 2] is a pdf; find k",
    group: "probability",
    subjects: ["methods", "specialist"],
    words: ["pdf", "probability density function", "find k", "continuous random variable", "integrates to 1"],
    ways: [
      {
        steps: [
          { kind: "body", key: "Keyboard" },
          { kind: "key", tab: "Math1", key: "solve(" },
          { kind: "key", tab: "Math2", key: "∫" },
          { kind: "type", text: "0" },
          { kind: "body", key: "Right" },
          { kind: "type", text: "2" },
          { kind: "body", key: "Right" },
          { kind: "type", text: "k*x" },
          { kind: "body", key: "Right" },
          { kind: "type", text: "x" },
          { kind: "body", key: "Right" },
          { kind: "type", text: "=1,k)\n" },
        ],
      },
    ],
    syntax: "solve(∫(f(x), x, a, b) = 1, k)",
    example: [{ input: "solve(int(k*x,x,0,2)=1,k)", output: "{k=1/2}" }],
    watch: "Name k after the equation, as the variable to solve for.",
  },
  {
    id: "pdf-mean",
    title: "Probability density: mean and variance",
    when: "E(X) and Var(X) of a continuous random variable",
    group: "probability",
    subjects: ["methods", "specialist"],
    words: ["expected value", "mean", "variance", "e of x", "var x", "pdf", "continuous"],
    ways: [
      {
        steps: [
          { kind: "body", key: "Keyboard" },
          { kind: "key", tab: "Math2", key: "∫" },
          { kind: "type", text: "0" },
          { kind: "body", key: "Right" },
          { kind: "type", text: "2" },
          { kind: "body", key: "Right" },
          { kind: "type", text: "x*x/2" },
          { kind: "body", key: "Right" },
          { kind: "type", text: "x" },
          { kind: "body", key: "EXE" },
        ],
      },
    ],
    syntax: "E(X) = ∫(x·f(x), x, a, b), Var(X) = ∫(x²·f(x), x, a, b) − E(X)²",
    example: [
      { input: "int(x*x/2,x,0,2)", output: "4/3" },
      { input: "int(x^2*x/2,x,0,2)-(4/3)^2", output: "2/9" },
    ],
    watch: "Var(X) is E(X²) minus E(X) squared, not E(X²) alone.",
  },
  {
    id: "pdf-median",
    title: "Probability density: median",
    when: "The median of a continuous random variable",
    group: "probability",
    subjects: ["methods"],
    words: ["median", "pdf", "continuous", "half the area", "percentile"],
    ways: [
      {
        steps: [
          { kind: "body", key: "Keyboard" },
          { kind: "key", tab: "Math1", key: "solve(" },
          { kind: "key", tab: "Math2", key: "∫" },
          { kind: "type", text: "0" },
          { kind: "body", key: "Right" },
          { kind: "type", text: "m" },
          { kind: "body", key: "Right" },
          { kind: "type", text: "x/2" },
          { kind: "body", key: "Right" },
          { kind: "type", text: "x" },
          { kind: "body", key: "Right" },
          { kind: "type", text: "=1/2,m)" },
          { kind: "key", tab: "Math3", key: "|" },
          { kind: "type", text: "0≤m≤2\n" },
        ],
      },
    ],
    syntax: "solve(∫(f(x), x, a, m) = 1/2, m) | a ≤ m ≤ b",
    example: [{ input: "solve(int(x/2,x,0,m)=1/2,m)|0≤m≤2", output: "{m=√(2)}" }],
    watch: "Type 1/2, not 0.5, to keep it exact.",
  },
  {
    id: "discrete-expected-value",
    title: "Discrete distribution: mean and variance",
    when: "E(X) and Var(X) from a probability table",
    group: "probability",
    subjects: ["methods", "specialist"],
    words: ["expected value", "e of x", "variance", "probability table", "discrete random variable", "mean"],
    ways: [
      {
        steps: [
          { kind: "menu", app: "main", title: "Action", path: ["List", "Calculation", "sum"] },
          { kind: "type", text: "{0,1,2}*{0.2,0.5,0.3})\n" },
        ],
      },
    ],
    syntax: "sum({x values} · {probabilities})",
    example: [
      { input: "sum({0,1,2}*{0.2,0.5,0.3})", output: "1.1" },
      { input: "sum({0,1,2}^2*{0.2,0.5,0.3})-1.1^2", output: "0.49" },
    ],
    watch: "Var(X) = E(X²) − E(X)². The variance command in the List menu treats the list as a sample, so it is the wrong tool here.",
  },
];
