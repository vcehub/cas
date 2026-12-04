// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
import type { HowTo } from "../types";

export const DE: HowTo[] = [
  {
    id: "solve-de",
    title: "Solve a differential equation",
    when: "Find y given dy/dx, with or without a condition",
    group: "de",
    subjects: ["specialist"],
    words: ["differential equation", "desolve", "dsolve", "dy/dx =", "initial condition", "general solution", "particular solution"],
    ways: [
      {
        label: "With the keyboard",
        steps: [
          { kind: "body", key: "Keyboard" },
          { kind: "key", tab: "Math3", key: "dSlv", say: "It types dSolve and an open bracket." },
          { kind: "type", text: "y'=2y,x,y)" },
          { kind: "body", key: "EXE" },
        ],
      },
      {
        label: "From the Interactive menu",
        steps: [
          { kind: "type", text: "y'=2y" },
          { kind: "select" },
          { kind: "menu", app: "main", title: "Interactive", path: ["Advanced", "dSolve"] },
          { kind: "dialog", title: "dSolve", fields: [{ label: "No condition", value: "" }, { label: "Equation", value: "y'=2y" }, { label: "Inde var", value: "x" }, { label: "Depe var", value: "y" }], button: "OK" },
        ],
      },
    ],
    syntax: "dSolve(equation, x, y, condition)",
    example: [
      { input: "dSolve(y'=2y,x,y)", output: "{y=ℯ^(2·x)·const(1)}" },
      { input: "dSolve(y'=2y,x,y,x=0,y=3)", output: "{y=3·ℯ^(2·x)}" },
    ],
    watch: "Type y′ with the ′ key on Math3 or an apostrophe, then the condition as x=0, y=3.",
  },
];
