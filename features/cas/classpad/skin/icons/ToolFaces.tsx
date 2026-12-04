// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
import { classpadColors as C } from "@/shared/lib/tokens";
import { Glyph, type GlyphId } from "./glyphs";

const BAR_W = 320;
const BAR_H = 37;
const NARROW = 26;

/** One button face: outlined key, optionally lit, with its glyph centred. Narrow buttons hold a small arrow. */
export function ToolFace({ glyph, w, lit = false, dim = false }: { glyph: GlyphId | null; w: number; lit?: boolean; dim?: boolean }) {
  const narrow = w <= NARROW;
  return (
    <span
      className="pointer-events-none absolute flex items-center justify-center"
      style={{
        left: 1,
        top: 1,
        width: w - 2,
        height: BAR_H - 2,
        borderRadius: 5,
        border: `1px solid ${lit ? C.classpadSelEdge : C.classpadSep}`,
        background: lit ? C.classpadSel : C.classpadScreen,
        color: dim ? C.classpadDim : C.classpadInk,
        boxSizing: "border-box",
      }}
    >
      {glyph && <Glyph id={glyph} size={narrow ? 13 : 22} />}
    </span>
  );
}

/** A whole toolbar strip: the bar ground and a face for each [glyph, x, width] zone. `lit` and `dim` hold zone indexes. */
export function ToolFaces({ zones, lit = [], dim = [] }: { zones: readonly (readonly [GlyphId | null, number, number])[]; lit?: readonly number[]; dim?: readonly number[] }) {
  return (
    <div className="pointer-events-none absolute left-0 top-0 bg-classpadBar" style={{ width: BAR_W, height: BAR_H }}>
      {zones.map(([glyph, x, w], i) => (
        <span key={`${x}-${i}`} className="absolute top-0" style={{ left: x, width: w, height: BAR_H }}>
          <ToolFace glyph={glyph} w={w} lit={lit.includes(i)} dim={dim.includes(i)} />
        </span>
      ))}
    </div>
  );
}
