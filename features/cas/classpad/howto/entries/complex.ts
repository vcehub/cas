// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
import type { HowTo } from "../types";

const CPLX = { complex: "Cplx" } as const;

export const COMPLEX: HowTo[] = [
  {
    id: "modulus-argument",
    title: "Modulus and argument",
    when: "|z| and Arg(z)",
    group: "complex",
    subjects: ["specialist"],
    words: ["modulus", "argument", "arg", "abs", "angle", "polar"],
    ways: [
      {
        label: "Argument",
        steps: [
          { kind: "status", field: "complex", to: "Cplx", say: "The status bar needs to read Cplx." },
          { kind: "menu", app: "main", title: "Action", path: ["Complex", "arg"] },
          { kind: "type", text: "1+i)" },
          { kind: "body", key: "EXE" },
        ],
      },
      {
        label: "Modulus",
        steps: [
          { kind: "status", field: "complex", to: "Cplx" },
          { kind: "body", key: "Keyboard" },
          { kind: "key", tab: "Math1", key: "|■|", say: "The absolute value template." },
          { kind: "type", text: "3+4i" },
          { kind: "body", key: "EXE" },
        ],
      },
    ],
    syntax: "arg(z), abs(z)",
    example: [
      { input: "arg(1+i)", output: "π/4", settings: CPLX },
      { input: "abs(3+4i)", output: "5", settings: CPLX },
    ],
    watch: "In Real mode a complex answer comes back as an error. Tap the status bar to Cplx first.",
  },
  {
    id: "polar-form",
    title: "Polar and Cartesian form",
    when: "Write z as r cis θ, or back as a + bi",
    group: "complex",
    subjects: ["specialist"],
    words: ["polar form", "cis", "cartesian form", "rectangular", "r cis theta", "convert"],
    ways: [
      {
        label: "To polar or trig form",
        steps: [
          { kind: "status", field: "complex", to: "Cplx" },
          { kind: "menu", app: "main", title: "Action", path: ["Complex", "compToTrig"] },
          { kind: "type", text: "1+i)" },
          { kind: "body", key: "EXE" },
        ],
      },
      {
        label: "Back to a + bi",
        steps: [
          { kind: "status", field: "complex", to: "Cplx" },
          { kind: "menu", app: "main", title: "Action", path: ["Complex", "compToRect"] },
          { kind: "type", text: "∠(√(2),π/4))" },
          { kind: "body", key: "EXE" },
        ],
      },
    ],
    syntax: "compToTrig(z), compToPol(z), compToRect(z)",
    example: [
      { input: "compToTrig(1+i)", output: "√(2)·(cos(π/4)+sin(π/4)·i)", settings: CPLX },
      { input: "compToPol(1+i)", output: "√(2)·ℯ^(π·i/4)", settings: CPLX },
      { input: "compToRect(∠(√(2),π/4))", output: "1+i", settings: CPLX },
    ],
    watch: "compToTrig gives r(cos θ + i sin θ), which is r cis θ written out.",
  },
  {
    id: "complex-roots",
    title: "Complex solutions",
    when: "Solve over C: z³ = 1, or a quadratic with no real roots",
    group: "complex",
    subjects: ["specialist"],
    words: ["complex roots", "csolve", "czeros", "solve over c", "cube roots", "roots of unity", "nth roots"],
    ways: [
      {
        steps: [
          { kind: "status", field: "complex", to: "Cplx", say: "Solve only gives complex roots in Cplx." },
          { kind: "body", key: "Keyboard" },
          { kind: "key", tab: "Math1", key: "solve(" },
          { kind: "type", text: "z^3=1,z)" },
          { kind: "body", key: "EXE" },
        ],
      },
    ],
    syntax: "solve(equation, z)",
    example: [
      { input: "solve(z^3=1,z)", output: "{z=-1/2-√(3)/2·i,z=-1/2+√(3)/2·i,z=1}", settings: CPLX },
      { input: "solve(z^2+2z+5=0,z)", output: "{z=-1-2·i,z=-1+2·i}", settings: CPLX },
    ],
    watch: "In Real mode the same solve leaves out the complex roots.",
  },
  {
    id: "complex-power",
    title: "Powers of a complex number",
    when: "De Moivre: (1 + i)⁸",
    group: "complex",
    subjects: ["specialist"],
    words: ["de moivre", "power", "complex power", "z to the n"],
    ways: [
      {
        steps: [
          { kind: "status", field: "complex", to: "Cplx" },
          { kind: "menu", app: "main", title: "Action", path: ["Complex", "cExpand"] },
          { kind: "type", text: "(1+i)^8)" },
          { kind: "body", key: "EXE" },
        ],
      },
    ],
    syntax: "cExpand((1 + i)^8)",
    example: [{ input: "cExpand((1+i)^8)", output: "16", settings: CPLX }],
    watch: "cExpand writes the answer as a + bi, so a power comes out in Cartesian form.",
  },
  {
    id: "conjugate",
    title: "Conjugate",
    when: "z̄, the complex conjugate",
    group: "complex",
    subjects: ["specialist"],
    owns: ["z bar"],
    words: ["conjugate", "conj", "conjg", "z bar"],
    ways: [
      {
        steps: [
          { kind: "status", field: "complex", to: "Cplx" },
          { kind: "menu", app: "main", title: "Action", path: ["Complex", "conjg"] },
          { kind: "type", text: "3+4i)" },
          { kind: "body", key: "EXE" },
        ],
      },
    ],
    syntax: "conjg(z)",
    example: [{ input: "conjg(3+4i)", output: "3-4·i", settings: CPLX }],
  },
  {
    id: "complex-mode",
    title: "Complex answers instead of errors",
    when: "√(−4) or a complex root comes back as an error or nothing",
    group: "complex",
    subjects: ["specialist"],
    words: ["complex mode", "rectangular", "real or complex", "non real", "settings", "cplx"],
    ways: [
      {
        label: "From the status bar",
        steps: [{ kind: "status", field: "complex", to: "Cplx", say: "Each tap swaps Real and Cplx." }],
      },
      {
        label: "From the settings",
        steps: [
          { kind: "menu", app: "main", title: "gear", path: ["Basic Format"] },
          { kind: "dialog", title: "Basic Format", fields: [{ label: "Complex Format", value: "Yes" }], button: "Set" },
        ],
      },
    ],
    example: [{ input: "√(-4)", output: "2·i", settings: CPLX }],
    watch: "The word stays on Cplx until you tap it back.",
  },
];
