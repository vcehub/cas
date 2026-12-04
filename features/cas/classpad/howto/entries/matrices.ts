// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
import type { HowTo, Step } from "../types";

/** A 2×2 matrix from the Math2 template key: Right between the top row's cells, Down and Left to the second row, Right to leave. */
const mat2 = (a: string, b: string, c: string, d: string): Step[] => [
  { kind: "key", tab: "Math2", key: "[■□/□□]", say: "This puts a 2×2 matrix on the line." },
  { kind: "type", text: a },
  { kind: "body", key: "Right" },
  { kind: "type", text: b },
  { kind: "body", key: "Down" },
  { kind: "body", key: "Left" },
  { kind: "type", text: c },
  { kind: "body", key: "Right" },
  { kind: "type", text: d },
  { kind: "body", key: "Right", say: "Right steps out of the brackets." },
];

export const MATRICES: HowTo[] = [
  {
    id: "matrix-inverse",
    title: "Inverse of a matrix",
    when: "A⁻¹, or solve a matrix equation",
    group: "matrices",
    subjects: ["general", "specialist"],
    words: ["inverse", "matrix inverse", "a inverse", "matrix equation", "solve ax=b"],
    ways: [
      {
        label: "With the template",
        steps: [
          { kind: "body", key: "Keyboard" },
          ...mat2("1", "2", "3", "4"),
          { kind: "key", tab: "Math1", key: "x⁻¹" },
          { kind: "body", key: "EXE" },
        ],
      },
      {
        label: "Typed in full",
        steps: [{ kind: "type", text: "[[1,2][3,4]]^-1" }, { kind: "body", key: "EXE" }],
      },
    ],
    syntax: "A^-1",
    example: [{ input: "[[1,2][3,4]]^-1", output: "[[-2,1][3/2,-1/2]]" }],
    watch: "A matrix with determinant 0 has no inverse and gives an error.",
  },
  {
    id: "determinant",
    title: "Determinant",
    when: "det(A), or check whether A has an inverse",
    group: "matrices",
    subjects: ["general", "specialist"],
    words: ["determinant", "det", "singular", "invertible"],
    ways: [
      {
        label: "From the Interactive menu",
        steps: [
          { kind: "type", text: "[[1,2][3,4]]" },
          { kind: "select" },
          { kind: "menu", app: "main", title: "Interactive", path: ["Matrix", "Calculation", "det"] },
        ],
      },
      {
        label: "From the Action menu",
        steps: [
          { kind: "menu", app: "main", title: "Action", path: ["Matrix", "Calculation", "det"] },
          { kind: "type", text: "[[1,2][3,4]])" },
          { kind: "body", key: "EXE" },
        ],
      },
    ],
    syntax: "det(A)",
    example: [{ input: "det([[1,2][3,4]])", output: "-2" }],
    watch: "A matrix stored in a letter can be selected the same way.",
  },
  {
    id: "transition-matrix",
    title: "Transition matrix after n steps",
    when: "Tⁿ S₀: the state after n steps, or the steady state",
    group: "matrices",
    subjects: ["general"],
    words: ["transition matrix", "markov", "steady state", "long term", "state matrix", "matrix power"],
    ways: [
      {
        steps: [
          { kind: "body", key: "Keyboard" },
          ...mat2("0.8", "0.3", "0.2", "0.7"),
          { kind: "type", text: "^10*" },
          { kind: "key", tab: "Math2", key: "[■/□]" },
          { kind: "type", text: "100" },
          { kind: "body", key: "Down" },
          { kind: "type", text: "100" },
          { kind: "body", key: "EXE" },
        ],
      },
    ],
    syntax: "T^n · S0",
    example: [{ input: "[[0.8,0.3][0.2,0.7]]^10*[[100][100]]", output: "[[119.9804688][80.01953125]]" }],
    watch: "Steady state: a large n, like 50.",
  },
  {
    id: "matrix-multiply",
    title: "Multiply matrices",
    when: "AB, or a matrix times a column",
    group: "matrices",
    subjects: ["general", "specialist"],
    words: ["multiply", "matrix product", "matrix multiplication", "order"],
    ways: [
      {
        label: "With the templates",
        steps: [
          { kind: "body", key: "Keyboard" },
          ...mat2("1", "2", "3", "4"),
          { kind: "type", text: "*" },
          { kind: "key", tab: "Math2", key: "[■/□]" },
          { kind: "type", text: "5" },
          { kind: "body", key: "Down" },
          { kind: "type", text: "6" },
          { kind: "body", key: "EXE" },
        ],
      },
      {
        label: "Typed in full",
        steps: [{ kind: "type", text: "[[1,2][3,4]]*[[5][6]]" }, { kind: "body", key: "EXE" }],
      },
    ],
    syntax: "A × B",
    example: [{ input: "[[1,2][3,4]]*[[5][6]]", output: "[[17][39]]" }],
    watch: "AB and BA usually differ.",
  },
  {
    id: "matrix-equation",
    title: "Solve a matrix equation",
    when: "AX = B: find X",
    group: "matrices",
    subjects: ["general", "specialist"],
    owns: ["matrix equation"],
    words: ["matrix equation", "ax = b", "solve with matrices", "unknown matrix"],
    ways: [
      {
        steps: [
          { kind: "type", text: "[[1,2][3,4]]⇒A\n" },
          { kind: "type", text: "[[5],[6]]⇒B\n" },
          { kind: "type", text: "A^-1*B" },
          { kind: "body", key: "EXE" },
        ],
      },
    ],
    syntax: "A^-1 · B",
    example: [
      { input: "[[1,2][3,4]]⇒A", output: "[[1,2][3,4]]" },
      { input: "[[5],[6]]⇒B", output: "[[5][6]]" },
      { input: "A^-1*B", output: "[[-4][9/2]]" },
    ],
    watch: "A⁻¹ on the left for AX = B. Type the letters from the Var tab, or AB reads as one name.",
  },
  {
    id: "transpose",
    title: "Transpose",
    when: "Aᵀ: rows become columns",
    group: "matrices",
    subjects: ["general", "specialist"],
    words: ["transpose", "trn", "a t", "rows and columns"],
    ways: [
      {
        inferred: true,
        steps: [
          { kind: "menu", app: "main", title: "Action", path: ["Matrix", "Create", "trn"] },
          { kind: "type", text: "[[1,2][3,4]])" },
          { kind: "body", key: "EXE" },
        ],
      },
    ],
    syntax: "trn(A)",
    example: [{ input: "trn([[1,2][3,4]])", output: "[[1,3][2,4]]" }],
  },
];
