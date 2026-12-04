// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
import type { ReactNode } from "react";

/** One line icon per application, drawn on a 32x32 grid in the colour of the surrounding text. */
const slope: [number, number, number][] = [
  [8, 8, 2], [16, 8, 4], [24, 8, 6],
  [8, 16, -1], [16, 16, 1], [24, 16, 3],
  [8, 24, -4], [16, 24, -2], [24, 24, 0],
];

const ICONS: Record<string, ReactNode> = {
  Main: (
    <>
      <path d="M4 11 L11 21 M11 11 L4 21" />
      <path d="M17 13 H28 M17 19 H28" />
    </>
  ),
  eActivity: (
    <>
      <path d="M8 4 H20 L26 10 V28 H8 Z" />
      <path d="M20 4 V10 H26 M12 16 H22 M12 21 H22" />
    </>
  ),
  Statistics: (
    <>
      <rect x="5" y="16" width="5" height="11" />
      <rect x="13" y="7" width="5" height="20" />
      <rect x="21" y="12" width="5" height="15" />
      <path d="M3 29 H29" />
    </>
  ),
  Spreadsheet: (
    <>
      <rect x="4" y="6" width="24" height="20" rx="2" />
      <path d="M4 12.7 H28 M4 19.3 H28 M12 6 V26 M20 6 V26" />
    </>
  ),
  "Graph&Table": (
    <>
      <path d="M6 4 V26 H28" />
      <path d="M8 23 Q14 23 17 14 T27 6" />
    </>
  ),
  Geometry: (
    <>
      <path d="M4 27 L13 6 L22 27 Z" />
      <circle cx="22" cy="20" r="6" />
    </>
  ),
  Conics: (
    <>
      <ellipse cx="16" cy="16" rx="13" ry="7" transform="rotate(-30 16 16)" />
      <circle cx="12" cy="18" r="1" fill="currentColor" />
      <circle cx="20" cy="14" r="1" fill="currentColor" />
    </>
  ),
  "DiffEq-Graph": (
    <>
      {slope.map(([cx, cy, dy], i) => (
        <path key={i} d={`M${cx - 3} ${cy + dy / 2} L${cx + 3} ${cy - dy / 2}`} />
      ))}
    </>
  ),
  NumSolve: (
    <>
      <path d="M4 11 L11 21 M11 11 L4 21" />
      <path d="M15 13 H20 M15 19 H20" />
      <path d="M23 12 Q23 9 26 9 Q29 9 29 12 Q29 14 26 16 V18" />
      <circle cx="26" cy="22.5" r="1" fill="currentColor" />
    </>
  ),
  Sequence: (
    <>
      {[5, 11, 17, 23, 29].map((x, i) => (
        <circle key={x} cx={x} cy={26 - i * 5} r="2" fill="currentColor" />
      ))}
      <path d="M3 29 H29" />
    </>
  ),
  Financial: (
    <>
      <circle cx="16" cy="16" r="12" />
      <path d="M20 12 Q20 10 16 10 Q12 10 12 13 Q12 15.5 16 16 Q20 16.5 20 19 Q20 22 16 22 Q12 22 12 20 M16 7 V10 M16 22 V25" />
    </>
  ),
  Program: <path d="M11 9 L4 16 L11 23 M21 9 L28 16 L21 23 M18 6 L14 26" />,
  "Data logger": <path d="M3 16 H8 L11 7 L16 25 L20 11 L23 16 H29" />,
  Communication: (
    <>
      <rect x="3" y="9" width="9" height="14" rx="1.5" />
      <rect x="20" y="9" width="9" height="14" rx="1.5" />
      <path d="M14 13 H18 M16 11 L18 13 L16 15 M18 20 H14 M16 18 L14 20 L16 22" />
    </>
  ),
  System: (
    <>
      <path d="M8 5 V27 M16 5 V27 M24 5 V27" />
      <circle cx="8" cy="11" r="3" fill="currentColor" />
      <circle cx="16" cy="21" r="3" fill="currentColor" />
      <circle cx="24" cy="14" r="3" fill="currentColor" />
    </>
  ),
};

export function AppIcon({ name, size = 32 }: { name: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="block">
      {ICONS[name] ?? null}
    </svg>
  );
}
