// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
import type { ReactNode } from "react";

import { cog } from "./icons/glyphs";

/** The drawings on the keys outside the screen: the seven panel buttons under it, and the operator keys. They take the key's text colour. */

export type PanelIcon = "Settings" | "Menu" | "Main" | "Resize" | "Swap" | "Rotate" | "Esc";

const W = "currentColor";
/** Every panel icon is drawn in this one stroke: 1.6 wide, round ends, no fill. */
const line = { fill: "none", stroke: W, strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round" } as const;

const PANEL_ICONS: Record<PanelIcon, ReactNode> = {
  Settings: (
    <g fill="none" stroke={W}>
      {cog(11)}
    </g>
  ),
  Menu: (
    <g {...line}>
      <rect x="2" y="2" width="8.5" height="7.5" rx="1.5" />
      <rect x="13.5" y="2" width="8.5" height="7.5" rx="1.5" />
      <rect x="2" y="12.5" width="8.5" height="7.5" rx="1.5" />
      <rect x="13.5" y="12.5" width="8.5" height="7.5" rx="1.5" />
    </g>
  ),
  Main: (
    <g {...line}>
      <path d="M3 6.5 L9 15.5 M9 6.5 L3 15.5" />
      <path d="M13 8.5 H21 M13 13.5 H21" />
    </g>
  ),
  Resize: (
    <g {...line}>
      <rect x="2" y="2.5" width="6.5" height="17" rx="1.5" />
      <rect x="11.5" y="2.5" width="10.5" height="17" rx="1.5" />
      <path d="M14 11 H19.5 M16 9 L14 11 L16 13 M17.5 9 L19.5 11 L17.5 13" />
    </g>
  ),
  Swap: (
    <g {...line}>
      <path d="M3 7 H19 M15.5 3.5 L19 7 L15.5 10.5" />
      <path d="M21 15 H5 M8.5 11.5 L5 15 L8.5 18.5" />
    </g>
  ),
  Rotate: (
    <g {...line}>
      <rect x="3" y="3" width="8" height="12.5" rx="1.5" />
      <path d="M14 5.5 Q20 5.5 20 11.5 M17.5 9.5 L20 12 L22.2 9.5" />
      <path d="M9 19 H21" />
    </g>
  ),
  Esc: (
    <g {...line}>
      <path d="M8 6 L3 10.5 L8 15 M3 10.5 H16.5 a4.5 4.5 0 0 1 0 9 H8" />
    </g>
  ),
};

export function PanelGlyph({ name }: { name: PanelIcon }) {
  return (
    <svg aria-hidden width="24" height="22" viewBox="0 0 24 22" className="block">
      {PANEL_ICONS[name]}
    </svg>
  );
}

export type KeyGlyphId = "=" | "^" | "÷" | "×" | "−" | "+" | "back";

const stroke = (d: string, w = 2.3) => <path d={d} fill="none" stroke={W} strokeWidth={w} />;
const KEY_GLYPHS: Record<KeyGlyphId, ReactNode> = {
  "=": stroke("M3 6.4 H17 M3 11.6 H17"),
  "^": stroke("M3.5 13.5 L10 5 L16.5 13.5", 2),
  "÷": (
    <>
      {stroke("M2.5 9 H17.5")}
      <circle cx="10" cy="3.8" r="1.6" fill={W} />
      <circle cx="10" cy="14.2" r="1.6" fill={W} />
    </>
  ),
  "×": stroke("M4.5 3.5 L15.5 14.5 M15.5 3.5 L4.5 14.5"),
  "−": stroke("M3 9 H17"),
  "+": stroke("M3 9 H17 M10 2 V16"),
  back: <path d="M1 9 L8 3.6 V7 H19 V11 H8 V14.4 Z" fill={W} />,
};

export function KeyGlyph({ id }: { id: KeyGlyphId }) {
  return (
    <svg aria-hidden width="20" height="18" viewBox="0 0 20 18" className="block">
      {KEY_GLYPHS[id]}
    </svg>
  );
}
