// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
import { REGRESSION_TYPES, StatError } from "../engine/stat-calc";
import { emptyStat } from "../state/stat-doc";
import { calcOne, calcReg, calcTwo } from "../ui/stat-run";
import type { StatExample, StatWindow } from "./types";

/**
 * What the Statistics application's result window lists for an entry's data: the lists go into a Statistics
 * document, and the numbers come out of the same calcOne / calcTwo / calcReg the Calc menu runs. No React, so
 * scripts/check-classpad-howto.mjs runs it too.
 */
export function statWindow(ex: StatExample): StatWindow {
  const doc = emptyStat();
  for (const [name, numbers] of Object.entries(ex.lists)) {
    doc.lists[name] = numbers.map(String);
    if (!doc.names.includes(name)) doc.names.push(name);
  }
  const src = { x: ex.x ?? "list1", y: ex.y ?? "list2", freq: ex.freq ?? "1" };
  try {
    let heading: string;
    let subtitle: string | undefined;
    let lines: { label: string; text: string }[];
    if (ex.calc === "One-Variable") {
      const r = calcOne(doc, { x: src.x, freq: src.freq });
      ({ lines } = r);
      heading = "One-Variable";
    } else if (ex.calc === "Two-Variable") {
      const r = calcTwo(doc, src);
      ({ lines } = r);
      heading = "Two-Variable";
    } else {
      const rt = REGRESSION_TYPES.find((r) => r.name === ex.calc);
      if (!rt) return { error: `no calculation called ${ex.calc}` };
      const r = calcReg(doc, rt.type, src);
      ({ lines } = r);
      heading = r.name;
      subtitle = r.subtitle;
    }
    const all = lines.map((l) => ({ label: l.label, text: l.text }));
    if (!ex.only) return { heading, subtitle, lines: all };
    const missing = ex.only.filter((o) => !all.some((l) => l.label === o));
    if (missing.length) return { error: `the window has no line ${missing.join(", ")} (it has ${all.map((l) => l.label).join(", ")})` };
    return { heading, subtitle, lines: ex.only.map((o) => all.find((l) => l.label === o)!) };
  } catch (e) {
    if (e instanceof StatError) return { error: `${e.title}: ${e.message}` };
    throw e;
  }
}
