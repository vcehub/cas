// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
import type { ReactNode } from "react";

import { classpadColors as C } from "@/shared/lib/tokens";

/**
 * Toolbar glyphs, one per function, drawn on a 24x24 grid in a single house style: 2 stroke, round joins and
 * caps, ink taken from the surrounding text colour. Solid shapes are used only where a line would read poorly
 * (arrow heads, plotted points). One glyph serves every application where the same function appears.
 */
const dot = (cx: number, cy: number, r = 1.5) => <circle cx={cx} cy={cy} r={r} fill="currentColor" stroke="none" />;
const tri = (d: string) => <path d={d} fill="currentColor" />;

/** A cog on the 24 grid, centred at (12, cy): a thick ring with eight square teeth. Shared with the menu bar's settings icon. */
export const cog = (cy = 12) => (
  <>
    <circle cx="12" cy={cy} r="4.4" strokeWidth={2.8} />
    <g strokeWidth={3.4} strokeLinecap="butt">
      {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
        <path key={a} d={`M12 ${cy - 9.2}v3.4`} transform={`rotate(${a} 12 ${cy})`} />
      ))}
    </g>
  </>
);

export const GLYPHS = {
  runone: (
    <>
      {tri("M5 5.5a1 1 0 0 1 1.55-.83l9 6.5a1 1 0 0 1 0 1.66l-9 6.5A1 1 0 0 1 5 18.5z")}
      <path d="M19.5 5v14" strokeWidth={2.4} />
    </>
  ),
  enter: <path d="M19 5v6a2 2 0 0 1-2 2H5 M9.5 8.5 5 13l4.5 4.5" />,
  graph: (
    <>
      <path d="M4 3.5v17h17" strokeWidth={1.6} />
      <path d="M7 6c1.5 9 3.3 11 5.5 11s4-2 5.5-11" stroke={C.classpadCurve1} strokeWidth={2.2} />
    </>
  ),
  table: <path d="M4 6.5A1.5 1.5 0 0 1 5.5 5h13A1.5 1.5 0 0 1 20 6.5v11a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z M4 10h16 M4 14.5h16 M10 5v14" />,
  type: <path d="M4 7l3.5 6 3.5-6 M7.5 13l-2 5.5 M14 10h6 M14 15h6" />,
  vw: <path d="M4 6.5A1.5 1.5 0 0 1 5.5 5h13A1.5 1.5 0 0 1 20 6.5v11a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z M7.5 12h9 M10 9.5L7.5 12l2.5 2.5 M14 9.5l2.5 2.5-2.5 2.5" />,
  tinput: <path d="M3.5 17h17 M5 13.5v7 M11 13.5v7 M17 13.5v7 M5.5 11c1.5-5 4.5-5 5.5 0" />,
  summary: (
    <>
      <path d="M4 6.5A1.5 1.5 0 0 1 5.5 5h13A1.5 1.5 0 0 1 20 6.5v11a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z M4 14.5h16 M10 9v10" />
      <rect x="5" y="6" width="14" height="3" fill="currentColor" stroke="none" />
    </>
  ),
  editor: (
    <>
      <path d="M9.5 7h10.5 M9.5 12h10.5 M9.5 17h10.5" />
      {dot(5, 7, 1.1)}
      {dot(5, 12, 1.1)}
      {dot(5, 17, 1.1)}
    </>
  ),
  box: (
    <>
      <rect x="3.5" y="3.5" width="11" height="9" rx="1" strokeDasharray="2.2 2.2" />
      <circle cx="14.5" cy="14.5" r="4.5" />
      <path d="M17.8 17.8l3.2 3.2" />
    </>
  ),
  auto: <path d="M12 4v16 M8.5 7.5L12 4l3.5 3.5 M8.5 16.5L12 20l3.5-3.5 M5 4h14 M5 20h14" />,
  trace: (
    <>
      <path d="M3 19c4 0 5-12 9-12s5 7 9 7" />
      <circle cx="12" cy="7" r="2.4" fill="currentColor" />
    </>
  ),
  Root: (
    <>
      <path d="M3 12h18 M4 20C8 20 10 4 20 4" />
      {dot(12, 12, 2)}
    </>
  ),
  Max: (
    <>
      <path d="M3 19C6 19 8 5 12 5s6 14 9 14 M8 5h8" />
      {dot(12, 5, 2)}
    </>
  ),
  Min: (
    <>
      <path d="M3 5c3 0 5 14 9 14s6-14 9-14 M8 19h8" />
      {dot(12, 19, 2)}
    </>
  ),
  tgraph: (
    <>
      <path d="M4.5 17l5-6.5 5 3.5 5-8" />
      {dot(4.5, 17)}
      {dot(9.5, 10.5)}
      {dot(14.5, 14)}
      {dot(19.5, 6)}
    </>
  ),
  tplot: (
    <>
      {dot(5, 17, 1.9)}
      {dot(10, 10, 1.9)}
      {dot(15, 14, 1.9)}
      {dot(20, 6, 1.9)}
    </>
  ),
  next: <path d="M9 5l7 7-7 7" strokeWidth={2.4} />,
  prev: <path d="M15 5l-7 7 7 7" strokeWidth={2.4} />,
  dropdown: <path d="M4.5 9l7.5 7.5L19.5 9" strokeWidth={3} />,
  statgraph: <path d="M3 20h18 M4.5 20v-7h4v7 M8.5 20V6h4v14 M12.5 20V9.5h4V20 M16.5 20v-5h3.5v5" />,
  gtapp: <path d="M4 6.5A1.5 1.5 0 0 1 5.5 5h13A1.5 1.5 0 0 1 20 6.5v11a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z M12 5v14 M6.5 15.5c2-5 3.5-5 4-8 M12 10h8 M12 14.5h8" />,
  main: (
    <>
      <path d="M7 3.5h10A2 2 0 0 1 19 5.5v13a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-13A2 2 0 0 1 7 3.5z M8 7.5h8" />
      {dot(9, 12.5, 1)}
      {dot(12, 12.5, 1)}
      {dot(15, 12.5, 1)}
      {dot(9, 16.5, 1)}
      {dot(12, 16.5, 1)}
      {dot(15, 16.5, 1)}
    </>
  ),
  decimal: (
    <>
      <ellipse cx="7.5" cy="12" rx="3" ry="5" />
      {dot(13.5, 16.5, 1.1)}
      <path d="M16.5 8.5l2.5-2v12" />
    </>
  ),
  statset: cog(),
  full: <path d="M4 9V4h5 M15 4h5v5 M20 15v5h-5 M9 20H4v-5" />,
  columns: <path d="M4 6.5A1.5 1.5 0 0 1 5.5 5h13A1.5 1.5 0 0 1 20 6.5v11a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z M9.3 5v14 M14.7 5v14" />,
  redraw: <path d="M19 12a7 7 0 1 1-2.1-5 M19 4v4h-4" />,
  distgraph: <path d="M3 19h18 M4 19C8 19 9 5 12 5s4 14 8 14" />,
  rectype: <path d="M4 18h5v-5h5V8h6 M17 4.5L20.5 8 17 11.5" />,
  cobweb: (
    <>
      <path d="M4 4v16h16 M5 19L20 4" strokeWidth={1.2} />
      <path d="M8 19V8.5h5v5h-2.5" />
    </>
  ),
  run: tri("M7 4l13 8-13 8z"),
  erase: <path d="M5 7h14 M10 7V4.5h4V7 M7 7l1 13h8l1-13 M10.5 11v6 M13.5 11v6" />,
  cut: <path d="M8.5 15L17 4 M15.5 15L7 4 M9.5 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z M19.5 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z" />,
  copy: <path d="M9.5 8h9a1.5 1.5 0 0 1 1.5 1.5v9a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 8 18.5v-9A1.5 1.5 0 0 1 9.5 8z M16 8V5.5A1.5 1.5 0 0 0 14.5 4h-9A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H8" />,
  paste: <path d="M7 5h10a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z M9.5 3h5v4h-5z M8.5 12h7 M8.5 16h7" />,
} satisfies Record<string, ReactNode>;

/** Zone ids that are the same drawing as another glyph. */
const ALIAS = { typedrop: "dropdown", more: "dropdown", kinds: "dropdown", drop1: "dropdown", drop2: "dropdown" } as const;

/** Glyphs that are lettering, not a drawing. */
const WORDS = {
  // an exact answer and its decimal, either way
  fracdec: (
    <>
      <span className="font-casmath text-[0.95em] font-normal leading-none">½</span>
      <svg width="8" height="9" viewBox="0 0 9 10" fill="none" stroke="currentColor" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden className="mx-[1px] self-center">
        <path d="M0.8 3h7.4 M6 0.9 8.2 3 6 5.1 M8.2 7.2H0.8 M3 5.1 0.8 7.2 3 9.3" />
      </svg>
      <span className="text-[0.8em]">.5</span>
    </>
  ),
  simp: <>Simp</>,
  base10: (
    <>
      <i className="font-casmath font-normal">n</i>
      <sub className="relative -bottom-[3px] text-[0.7em] leading-none">10</sub>
    </>
  ),
} satisfies Record<string, ReactNode>;

export type GlyphId = keyof typeof GLYPHS | keyof typeof ALIAS | keyof typeof WORDS;

export function glyphBody(id: Exclude<GlyphId, keyof typeof WORDS>): ReactNode {
  const key = (id in ALIAS ? ALIAS[id as keyof typeof ALIAS] : id) as keyof typeof GLYPHS;
  return GLYPHS[key];
}

export function Glyph({ id, size = 22 }: { id: GlyphId; size?: number }) {
  if (id in WORDS) {
    return (
      <span className="inline-flex items-baseline font-classpadui" style={{ fontSize: Math.round(size * 0.62), lineHeight: `${size}px`, fontWeight: 700, whiteSpace: "nowrap" }}>
        {WORDS[id as keyof typeof WORDS]}
      </span>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
      {glyphBody(id as Exclude<GlyphId, keyof typeof WORDS>)}
    </svg>
  );
}
