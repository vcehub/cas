// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
import type { HowTo } from "../types";
import { ALGEBRA } from "./algebra";
import { BASICS } from "./basics";
import { CALCULUS } from "./calculus";
import { COMPLEX } from "./complex";
import { DE } from "./de";
import { FINANCE } from "./finance";
import { GRAPHS } from "./graphs";
import { MATRICES } from "./matrices";
import { PROBABILITY } from "./probability";
import { STATISTICS } from "./statistics";
import { VECTORS } from "./vectors";

/** Every entry, in browsing order. scripts/check-classpad-howto.mjs resolves each step and runs each example. */
export const HOWTOS: HowTo[] = [
  ...BASICS,
  ...ALGEBRA,
  ...CALCULUS,
  ...GRAPHS,
  ...PROBABILITY,
  ...STATISTICS,
  ...VECTORS,
  ...COMPLEX,
  ...DE,
  ...MATRICES,
  ...FINANCE,
];

export const howToById = (id: string) => HOWTOS.find((h) => h.id === id);
