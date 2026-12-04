// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
import type { HowTo } from "../types";

export const ALGEBRA: HowTo[] = [
  {
    id: "solve",
    title: "Solve an equation",
    when: "Solve for x, or find where an expression equals a value",
    group: "algebra",
    subjects: ["methods", "specialist", "general"],
    owns: ["solve", "solv"],
    words: ["solve", "equation", "find x", "roots", "x intercepts", "unknown", "quadratic", "cubic", "values of x", "for which", "such that"],
    ways: [
      {
        label: "With the keyboard",
        steps: [
          { kind: "body", key: "Keyboard" },
          { kind: "key", tab: "Math1", key: "solve(", say: "It types solve and an open bracket." },
          { kind: "type", text: "x^2-x-6=0,x)" },
          { kind: "body", key: "EXE" },
        ],
      },
      {
        label: "From the Interactive menu",
        steps: [
          { kind: "type", text: "x^2-x-6=0" },
          { kind: "select" },
          { kind: "menu", app: "main", title: "Interactive", path: ["Equation/Inequality", "solve"] },
          { kind: "dialog", title: "solve", fields: [{ label: "Solve", value: "" }, { label: "Variable", value: "x" }], button: "OK" },
        ],
      },
    ],
    syntax: "solve(equation, x)",
    example: [{ input: "solve(x^2-x-6=0,x)", output: "{x=-2,x=3}" }],
    watch: "Name the variable after the equation, or the calculator has to guess.",
  },
  {
    id: "simultaneous-equations",
    title: "Simultaneous equations",
    when: "Two or more equations, two or more unknowns",
    group: "algebra",
    subjects: ["methods", "specialist", "general"],
    words: ["simultaneous", "system", "two equations", "linear system", "solve together", "brace"],
    ways: [
      {
        steps: [
          { kind: "body", key: "Keyboard" },
          { kind: "key", tab: "Math1", key: "{■", say: "This is the brace, with a row for each equation." },
          { kind: "type", text: "x+2y=7" },
          { kind: "body", key: "Down", say: "Down moves to the next row." },
          { kind: "type", text: "3x-y=7" },
          { kind: "body", key: "EXE" },
        ],
      },
    ],
    example: [{ input: "solve({x+2y=7,3x-y=7},{x,y})", output: "{x=3,y=2}" }],
    watch: "One equation to a row. The unknowns are the letters the equations use.",
  },
  {
    id: "solve-on-a-domain",
    title: "Solve on a domain",
    when: "Solve for x ∈ [0, π], or 0 ≤ x ≤ 2π",
    group: "algebra",
    subjects: ["methods", "specialist"],
    words: ["domain", "interval", "restrict", "between", "trig equation", "general solution", "constn", "such that", "with"],
    ways: [
      {
        label: "Cut an answer down",
        steps: [
          { kind: "body", key: "Keyboard" },
          { kind: "key", tab: "Math1", key: "solve(" },
          { kind: "type", text: "sin(2x)=1/2,x)" },
          { kind: "body", key: "EXE", say: "Without a domain the answer has constn(1) in it, for any integer." },
          { kind: "key", tab: "Math1", key: "ans" },
          { kind: "key", tab: "Math3", key: "|", say: "The with bar." },
          { kind: "type", text: "0≤x≤π" },
          { kind: "body", key: "EXE" },
        ],
      },
      {
        label: "In one line",
        steps: [
          { kind: "body", key: "Keyboard" },
          { kind: "key", tab: "Math1", key: "solve(" },
          { kind: "type", text: "sin(2x)=1/2,x)" },
          { kind: "key", tab: "Math3", key: "|" },
          { kind: "type", text: "0≤x≤π" },
          { kind: "body", key: "EXE" },
        ],
      },
    ],
    syntax: "solve(equation, x) | a ≤ x ≤ b",
    example: [
      { input: "solve(sin(2x)=1/2,x)", output: "{x=π/12+π·constn(1),x=5·π/12+π·constn(2)}" },
      { input: "ans|0≤x≤π", output: "{x=π/12,x=5·π/12}" },
    ],
    watch: "The ≤ keys are on Math3. Write the domain after the closing bracket.",
  },
  {
    id: "factorise",
    title: "Factorise",
    when: "Factorise a polynomial, including over surds",
    group: "algebra",
    subjects: ["methods", "specialist", "general"],
    words: ["factor", "factorise", "factorize", "factors", "surd factors", "rfactor"],
    ways: [
      {
        label: "From the Interactive menu",
        steps: [
          { kind: "type", text: "x^2-5x+6" },
          { kind: "select" },
          { kind: "menu", app: "main", title: "Interactive", path: ["Transformation", "factor", "factor"] },
        ],
      },
      {
        label: "Over surds",
        steps: [
          { kind: "type", text: "x^2-2" },
          { kind: "select" },
          { kind: "menu", app: "main", title: "Interactive", path: ["Transformation", "factor", "rFactor"], say: "rFactor factors as far as the roots go, surds included." },
        ],
      },
    ],
    syntax: "factor(expression)",
    example: [
      { input: "factor(x^2-5x+6)", output: "(x-2)·(x-3)" },
      { input: "rFactor(x^2-2)", output: "(x+√(2))·(x-√(2))" },
    ],
    watch: "factor stays with whole numbers. A quadratic with surd roots needs rFactor.",
  },
  {
    id: "expand",
    title: "Expand",
    when: "Expand brackets, or write a power out in full",
    group: "algebra",
    subjects: ["methods", "specialist", "general"],
    words: ["expand", "multiply out", "brackets", "binomial expansion", "simplify"],
    ways: [
      {
        steps: [
          { kind: "type", text: "(x+2)^3" },
          { kind: "select" },
          { kind: "menu", app: "main", title: "Interactive", path: ["Transformation", "expand"] },
          { kind: "dialog", title: "expand", fields: [{ label: "Expression", value: "", kind: "option" }], button: "OK" },
        ],
      },
      {
        label: "Typed",
        steps: [
          { kind: "menu", app: "main", title: "Action", path: ["Transformation", "expand"] },
          { kind: "type", text: "(x+2)^3)" },
          { kind: "body", key: "EXE" },
        ],
      },
    ],
    syntax: "expand(expression)",
    example: [{ input: "expand((x+2)^3)", output: "x^3+6·x^2+12·x+8" }],
    watch: "The dialog opens on Partial Fraction. Choose Expression for brackets.",
  },
  {
    id: "partial-fractions",
    title: "Partial fractions",
    when: "Split a rational function before integrating it",
    group: "algebra",
    subjects: ["specialist"],
    words: ["partial fractions", "split fraction", "rational function", "decompose", "propfrac"],
    ways: [
      {
        steps: [
          { kind: "type", text: "1/(x^2-1)" },
          { kind: "select" },
          { kind: "menu", app: "main", title: "Interactive", path: ["Transformation", "expand"] },
          { kind: "dialog", title: "expand", fields: [{ label: "Partial Fraction", value: "" }, { label: "Variable", value: "x" }], button: "OK" },
        ],
      },
      {
        label: "When the top is the bigger degree",
        steps: [
          { kind: "type", text: "(x^2+1)/(x-1)" },
          { kind: "select" },
          { kind: "menu", app: "main", title: "Interactive", path: ["Transformation", "Fraction", "propFrac"] },
        ],
      },
    ],
    syntax: "expand(rational expression, x)",
    example: [
      { input: "expand(1/(x^2-1),x)", output: "1/(2·(x-1))-1/(2·(x+1))" },
      { input: "propFrac((x^2+1)/(x-1))", output: "2/(x-1)+x+1" },
    ],
    watch: "propFrac divides out first when the top's degree is at least the bottom's.",
  },
  {
    id: "inequality",
    title: "Solve an inequality",
    when: "Find the values of x where something is positive, or greater than",
    group: "algebra",
    subjects: ["methods", "specialist", "general"],
    words: ["inequality", "greater than", "less than", "positive", "negative", "range of values", "sign"],
    ways: [
      {
        steps: [
          { kind: "body", key: "Keyboard" },
          { kind: "key", tab: "Math1", key: "solve(" },
          { kind: "type", text: "x^2-4" },
          { kind: "key", tab: "Math3", key: ">" },
          { kind: "type", text: "0,x)" },
          { kind: "body", key: "EXE" },
        ],
      },
    ],
    syntax: "solve(inequality, x)",
    example: [{ input: "solve(x^2-4>0,x)", output: "{x<-2,2<x}" }],
    watch: "< > ≤ ≥ are on Math3. The answer is a list of conditions in braces.",
  },
  {
    id: "rearrange",
    title: "Make a letter the subject",
    when: "Rearrange a formula, or solve with parameters",
    group: "algebra",
    subjects: ["methods", "specialist", "general"],
    words: ["rearrange", "transpose", "subject", "literal equation", "parameter", "in terms of"],
    ways: [
      {
        steps: [
          { kind: "body", key: "Keyboard" },
          { kind: "key", tab: "Math1", key: "solve(" },
          { kind: "type", text: "a*x+b=c,x)" },
          { kind: "body", key: "EXE" },
        ],
      },
    ],
    syntax: "solve(equation, letter)",
    example: [{ input: "solve(a*x+b=c,x)", output: "{x=-(b-c)/a}" }],
    watch: "Name the letter you want. Type a*x, or the calculator reads ax as one letter.",
  },
  {
    id: "solve-numerically",
    title: "Solve numerically",
    when: "An equation with no exact answer, like cos(x) = x",
    group: "algebra",
    subjects: ["methods", "specialist", "general"],
    words: ["nsolve", "numerical solve", "approximate solution", "no exact", "false", "can't solve", "numsolve", "decimal solution"],
    ways: [
      {
        steps: [
          { kind: "type", text: "cos(x)=x" },
          { kind: "select" },
          { kind: "menu", app: "main", title: "Interactive", path: ["Equation/Inequality", "solve"] },
          { kind: "dialog", title: "solve", fields: [{ label: "Solve numerically", value: "" }, { label: "Variable", value: "x" }, { label: "Value", value: "0" }], button: "OK", say: "Value is the starting guess." },
        ],
      },
    ],
    syntax: "solve(equation, x, guess, lower, upper)",
    example: [{ input: "solve(cos(x)=x,x,0,-∞,∞)", output: "{x=0.7390851332}" }],
    watch: "It finds one solution near the guess. Narrow Lower and Upper to look for another.",
  },
  {
    id: "polynomial-remainder",
    title: "Remainder of a polynomial division",
    when: "Remainder theorem, or dividing one polynomial by another",
    group: "algebra",
    subjects: ["methods", "specialist"],
    words: ["remainder", "remainder theorem", "divide polynomial", "quotient", "long division", "divided by", "division"],
    ways: [
      {
        label: "Remainder theorem",
        steps: [
          { kind: "body", key: "Keyboard" },
          { kind: "type", text: "x^3+2x+1" },
          { kind: "key", tab: "Math3", key: "|", say: "Substitute the value that makes the divisor zero." },
          { kind: "type", text: "x=1" },
          { kind: "body", key: "EXE" },
        ],
      },
      {
        label: "The whole division",
        steps: [
          { kind: "type", text: "(x^3+2x+1)/(x-1)" },
          { kind: "select" },
          { kind: "menu", app: "main", title: "Interactive", path: ["Transformation", "Fraction", "propFrac"], say: "The quotient comes out with the remainder over the divisor." },
        ],
      },
    ],
    syntax: "p(x) | x = a",
    example: [
      { input: "x^3+2x+1|x=1", output: "4" },
      { input: "propFrac((x^3+2x+1)/(x-1))", output: "4/(x-1)+x^2+x+3" },
    ],
    watch: "The remainder on dividing by (x − a) is p(a). For (2x − 1), use x = 1/2.",
  },
  {
    id: "trig-expand",
    title: "Expand or collect trig",
    when: "Write sin(2x) in terms of sin x and cos x, or the reverse",
    group: "algebra",
    subjects: ["specialist"],
    words: ["trig identity", "double angle", "compound angle", "texpand", "tcollect", "simplify trig"],
    ways: [
      {
        label: "Expand",
        steps: [
          { kind: "type", text: "sin(2x)" },
          { kind: "select" },
          { kind: "menu", app: "main", title: "Interactive", path: ["Transformation", "tExpand"] },
        ],
      },
      {
        label: "Collect",
        steps: [
          { kind: "type", text: "2sin(x)cos(x)" },
          { kind: "select" },
          { kind: "menu", app: "main", title: "Interactive", path: ["Transformation", "tCollect"] },
        ],
      },
    ],
    syntax: "tExpand(expression)",
    example: [
      { input: "tExpand(sin(2x))", output: "2·sin(x)·cos(x)" },
      { input: "tCollect(2sin(x)cos(x))", output: "sin(2·x)" },
    ],
    watch: "Check the angle mode: Methods and Specialist work in radians.",
  },
  {
    id: "absolute-value",
    title: "Absolute value",
    when: "|x − 2| = 3, or the modulus of an expression",
    group: "algebra",
    subjects: ["methods", "specialist", "general"],
    owns: ["absolute value"],
    words: ["abs", "modulus", "absolute", "distance from"],
    ways: [
      {
        steps: [
          { kind: "body", key: "Keyboard" },
          { kind: "key", tab: "Math1", key: "solve(" },
          { kind: "key", tab: "Math1", key: "|■|", say: "This is the absolute value template." },
          { kind: "type", text: "x-2" },
          { kind: "body", key: "Right", say: "Right steps out of the bars." },
          { kind: "type", text: "=3,x)" },
          { kind: "body", key: "EXE" },
        ],
      },
    ],
    syntax: "abs(expression)",
    example: [{ input: "solve(abs(x-2)=3,x)", output: "{x=-1,x=5}" }],
    watch: "Type nothing after the bars until you have stepped out of them.",
  },
  {
    id: "logarithms",
    title: "Logarithms and exponential equations",
    when: "log base 2 of 8, or solve 2^x = 10",
    group: "algebra",
    subjects: ["methods", "specialist", "general"],
    owns: ["log", "logarithm", "exponential equation"],
    words: ["ln", "log base", "exponential equation", "index", "power equation", "e to the"],
    ways: [
      {
        label: "Any base",
        steps: [
          { kind: "body", key: "Keyboard" },
          { kind: "key", tab: "Math1", key: "logₙ", say: "It has two boxes, the base first and then the number." },
          { kind: "type", text: "2" },
          { kind: "body", key: "Right" },
          { kind: "type", text: "8" },
          { kind: "body", key: "EXE" },
        ],
      },
      {
        label: "Base 10",
        steps: [{ kind: "body", key: "Keyboard" }, { kind: "key", tab: "Math1", key: "log₁₀" }],
      },
    ],
    syntax: "log(base, value)",
    example: [
      { input: "log(2,8)", output: "3" },
      { input: "solve(2^x=10,x)", output: "{x=ln(10)/(ln(2))}" },
    ],
    watch: "The base comes first in log(2,8). ln is base e.",
  },
  {
    id: "polynomial-roots",
    title: "Roots of a polynomial",
    when: "Every real root of a cubic or quartic, as a list",
    group: "algebra",
    subjects: ["methods", "specialist"],
    words: ["polyroots", "roots", "cubic", "quartic", "polynomial", "zeros"],
    ways: [
      {
        steps: [
          { kind: "body", key: "Keyboard" },
          { kind: "key", tab: "Math1", key: "solve(" },
          { kind: "type", text: "x^3-6x^2+11x-6=0,x)" },
          { kind: "body", key: "EXE" },
        ],
      },
    ],
    syntax: "solve(polynomial=0, x)",
    example: [{ input: "solve(x^3-6x^2+11x-6=0,x)", output: "{x=1,x=2,x=3}" }],
    watch: "solve gives every root it can find exactly, so there is no separate roots command to look for.",
  },
  {
    id: "inverse-function",
    title: "Inverse function",
    when: "Find f⁻¹(x)",
    group: "algebra",
    subjects: ["methods", "specialist"],
    owns: ["inverse function"],
    words: ["f inverse", "inverse rule", "swap x and y", "one to one", "invert"],
    ways: [
      {
        label: "Solve, then swap",
        steps: [
          { kind: "body", key: "Keyboard" },
          { kind: "key", tab: "Math1", key: "solve(" },
          { kind: "type", text: "y=2x+3,x)" },
          { kind: "body", key: "EXE" },
        ],
      },
      {
        label: "With invert",
        steps: [
          { kind: "type", text: "y=2x+3" },
          { kind: "select" },
          { kind: "menu", app: "main", title: "Interactive", path: ["Assistant", "invert"] },
        ],
      },
    ],
    syntax: "solve(y = f(x), x), then swap x and y",
    example: [{ input: "solve(y=2x+3,x)", output: "{x=y/2-3/2}" }],
    watch: "Swap x and y yourself: this gives x = y/2 − 3/2, so f⁻¹(x) = x/2 − 3/2.",
  },
  {
    id: "composite-function",
    title: "Composite function",
    when: "Find g(h(x)), or check it's defined",
    group: "algebra",
    subjects: ["methods", "specialist"],
    owns: ["composite"],
    words: ["composite", "composition", "f of g", "g of h", "function of a function"],
    ways: [
      {
        steps: [
          { kind: "body", key: "Keyboard" },
          { kind: "key", tab: "Math3", key: "Define" },
          { kind: "type", text: "g(x)=x^2" },
          { kind: "body", key: "EXE" },
          { kind: "key", tab: "Math3", key: "Define" },
          { kind: "type", text: "h(x)=x+1" },
          { kind: "body", key: "EXE" },
          { kind: "type", text: "g(h(x))" },
          { kind: "body", key: "EXE" },
        ],
      },
    ],
    syntax: "Define both, then g(h(x))",
    example: [
      { input: "Define g(x)=x^2", output: "done" },
      { input: "Define h(x)=x+1", output: "done" },
      { input: "g(h(x))", output: "(x+1)^2" },
    ],
    watch: "Defined only when the range of h is inside the domain of g.",
  },
];
