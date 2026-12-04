// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
import type { FontRole } from "../skin/SkinText";
import { textWidth } from "./measure";

/**
 * A caret for the plain-text fields (dialog boxes, list cells, the list entry line, Financial boxes). A field keeps its
 * text as a string and, next to it, `caret`: an index into that string, or undefined for "at the end". While the field's
 * text is selected (`fresh`) the caret is not used: the next key replaces the text, and the first arrow press collapses
 * the selection to its start or end.
 */
export type CaretOp = "left" | "right" | "home" | "end" | "delete";
export type FieldEdit = { ins: string } | { op: CaretOp | "back" | "clear" };

/** Where the caret is for drawing and for the next key. */
export const caretAt = (text: string, caret: number | undefined, fresh: boolean): number =>
  fresh ? text.length : Math.max(0, Math.min(text.length, caret ?? text.length));

/** One key applied to a field: text typed at the caret, a delete either side of it, or a caret move. */
export function editField(text: string, caret: number | undefined, fresh: boolean, e: FieldEdit): { text: string; caret: number } {
  const c = caretAt(text, caret, fresh);
  if ("ins" in e) return fresh ? { text: e.ins, caret: e.ins.length } : { text: text.slice(0, c) + e.ins + text.slice(c), caret: c + e.ins.length };
  switch (e.op) {
    case "clear":
      return { text: "", caret: 0 };
    case "back":
      if (fresh) return { text: "", caret: 0 };
      return c > 0 ? { text: text.slice(0, c - 1) + text.slice(c), caret: c - 1 } : { text, caret: 0 };
    case "delete":
      if (fresh) return { text: "", caret: 0 };
      return { text: text.slice(0, c) + text.slice(c + 1), caret: c };
    case "left":
      return { text, caret: fresh ? 0 : Math.max(0, c - 1) };
    case "right":
      return { text, caret: fresh ? text.length : Math.min(text.length, c + 1) };
    case "home":
      return { text, caret: 0 };
    default:
      return { text, caret: text.length };
  }
}

/**
 * The character boundary nearest a click in a field. The field's text sits in an element marked `data-field-text`;
 * the click's x is turned into screen units (the screen is scaled) and compared with the width of each prefix.
 */
export function caretFromClick(ev: { clientX: number; currentTarget: Element }, role: FontRole, text: string): number {
  const span = ev.currentTarget.querySelector<HTMLElement>("[data-field-text]");
  if (!span || !text) return 0;
  const r = span.getBoundingClientRect();
  const scale = r.width / (span.offsetWidth || 1) || 1;
  const x = (ev.clientX - r.left) / scale;
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i <= text.length; i++) {
    const d = Math.abs(textWidth(role, text.slice(0, i)) - x);
    if (d < bestD) {
      best = i;
      bestD = d;
    }
  }
  return best;
}
