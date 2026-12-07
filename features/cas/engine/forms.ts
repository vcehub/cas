// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
/**
 * Which calculator's ways of writing an answer apply. The two calculators
 * share this engine but not every form: the first takes a shared ℯ^(u) out
 * of a sum, writes sin(π/12) as (√3−1)·√2/4, keeps six places below 1 at
 * Float 6 and answers domain(); the second does none of that, and its own
 * number formats are worked from ten significant digits.
 *
 * One page runs one calculator, so this is set once for the page: the
 * second calculator sets it in classpad/engine/settings.ts.
 */
export type Forms = "ti" | "classpad";

let forms: Forms = "ti";

export function setForms(which: Forms): void {
  forms = which;
}

/** True on the first calculator, where the forms above apply. */
export const tiForms = (): boolean => forms === "ti";
