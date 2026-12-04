// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
import type { CSSProperties } from "react";
import { classpadColors as C } from "@/shared/lib/tokens";
import { SkinText, type FontRole } from "../skin/SkinText";

/**
 * A field's text with its caret drawn where the caret is. `caret` is an index into `text`, or null for no caret
 * (the field is not being edited); `selected` paints the whole text as selected instead.
 */
export function FieldText({ role = "key", colour, text, caret, selected, selStyle }: { role?: FontRole; colour?: string; text: string; caret: number | null; selected?: boolean; selStyle?: CSSProperties }) {
  const part = (t: string) => (t ? <SkinText role={role} colour={colour} className="!whitespace-pre">{t}</SkinText> : null);
  if (selected) return <span data-field-text style={selStyle}>{part(text)}</span>;
  if (caret === null) return <span data-field-text>{part(text)}</span>;
  return (
    <span data-field-text className="inline-flex items-center">
      {part(text.slice(0, caret))}
      <span data-field-caret className="inline-block" style={{ width: 1, height: 18, background: C.classpadInk }} />
      {part(text.slice(caret))}
    </span>
  );
}
