// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
// The application grid behind the Menu key: tiles by page. Shared by the launcher and "How do I…".
export const APP_TILES: { page: 0 | 1; name: string; x: number; y: number; w: number; h: number }[] = [
  { page: 0, name: "Main", x: 7, y: 45, w: 305, h: 56 },
  ...(["eActivity", "Statistics", "Spreadsheet", "Graph&Table", "Geometry", "Conics", "DiffEq-Graph", "NumSolve", "Sequence", "Financial"] as const).map((name, i) => ({
    page: 0 as const,
    name,
    x: i % 2 ? 166 : 7,
    y: 124 + Math.floor(i / 2) * 78,
    w: 146,
    h: 56,
  })),
  ...(["Program", "Data logger", "Communication", "System"] as const).map((name, i) => ({
    page: 1 as const,
    name,
    x: i % 2 ? 166 : 7,
    y: 45 + Math.floor(i / 2) * 79,
    w: 146,
    h: 56,
  })),
];

