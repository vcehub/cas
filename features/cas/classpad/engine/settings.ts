// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
import type { Settings } from "../../engine/evaluate";
import { setForms } from "../../engine/forms";

import type { FinSettings } from "./fin-calc";

export type ClassPadSettings = {
  algebra: "Alg" | "Assist";
  number: "Standard" | "Decimal";
  complex: "Real" | "Cplx";
  angle: "Rad" | "Deg" | "Gra";
  /** Basic Format number format; Normal 1 (ten significant digits, exponent form for very small or large) when absent. */
  /** Base-N mode of the Main screen; absent or Dec is ordinary arithmetic. */
  base?: "Bin" | "Oct" | "Dec" | "Hex";
  /** Basic Format "Descending Order"; polynomials are written lowest power first when false. Absent means on. */
  descending?: boolean;
  /** Basic Format "Variable is Real"; in Complex mode a variable is otherwise a complex number (re(x) stays re(x)). Absent means off. */
  variableReal?: boolean;
  /** Financial Format (days in year, payment date, compounding) for the Financial functions typed in Main; the application's defaults when absent. */
  fin?: Partial<FinSettings>;
  numberFormat?: { kind: "normal1" | "normal2" | "fix" | "sci"; digits?: number };
};

export const DEFAULT_CLASSPAD_SETTINGS: ClassPadSettings = {
  algebra: "Alg",
  number: "Standard",
  complex: "Real",
  angle: "Rad",
};

/** The shared engine's settings for a ClassPad's: ten significant digits, exact unless Decimal. */
export function toEngineSettings(s: ClassPadSettings): Settings {
  // This calculator's own forms, and ten significant digits whatever the size: the number formats here (Normal 1 …) are worked from those.
  setForms("classpad");
  return {
    // the shared engine knows degrees and radians; gradians are converted in to-engine.ts
    angle: s.angle === "Rad" ? "rad" : "deg",
    mode: s.number === "Decimal" ? "approx" : "auto",
    digits: 10,
    complex: s.complex === "Cplx" ? "rect" : "real",
  };
}
