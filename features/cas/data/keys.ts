// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 the Axiom contributors (https://github.com/notnooob/axiom), from which this file was taken.
// Changes Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
/**
 * Data & Statistics keys (pure): Graph Trace's arrows, and Esc or Del for
 * what's selected (points, or a text). Returns the new page, or null when
 * the key isn't the page's.
 */
import type { Key } from "../keys";
import type { DataStatsPage } from "../state/document";

export function dataKey(p: DataStatsPage, key: Key): DataStatsPage | null {
  if (p.trace) {
    const { target, i } = p.trace;
    // ◄ ► move along what's traced; ▲ ▼ go to the next thing to trace (the data, a regression, a function …).
    if (key.k === "left" || key.k === "right") return { ...p, trace: { target, i: i + (key.k === "right" ? 1 : -1) } };
    if (key.k === "up" || key.k === "down") return { ...p, trace: { target: target + (key.k === "down" ? 1 : -1), i: 0 } };
    if (key.k === "esc" || key.k === "enter") return { ...p, trace: undefined };
    return null;
  }
  if (p.textSel !== undefined) {
    if (key.k === "delete" || key.k === "backspace") return { ...p, texts: (p.texts ?? []).filter((_, j) => j !== p.textSel), textSel: undefined };
    if (key.k === "esc") return { ...p, textSel: undefined };
  }
  if (p.selected && key.k === "esc") return { ...p, selected: undefined };
  return null;
}

/** Whether Esc belongs to the page (ending a trace, or letting go of what's selected) rather than leaving the document. */
export const dataTakesEsc = (p: DataStatsPage) => Boolean(p.trace || p.selected || p.textSel !== undefined);

/**
 * A click on the plot, as the handheld takes one: a point (or every point
 * in a bar) is added to what's selected, or let go when it's all selected
 * already; `add` (a box dragged round some points) only adds. Nothing left
 * selected is undefined. `all` is every point's place in the list, for
 * Select All Points' "all".
 */
export function toggleSelection(selected: DataStatsPage["selected"], ids: number[], all: number[], add = false): DataStatsPage["selected"] {
  const now = new Set(selected === "all" ? all : (selected ?? []));
  const every = ids.length > 0 && ids.every((i) => now.has(i));
  for (const i of ids) {
    if (every && !add) now.delete(i);
    else now.add(i);
  }
  return now.size ? [...now].sort((a, b) => a - b) : undefined;
}
