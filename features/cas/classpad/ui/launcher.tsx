// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
"use client";
import { useRef, type ReactNode } from "react";
import { classpadColors as C } from "@/shared/lib/tokens";
import { AppIcon } from "../skin/app-icons";
import { cog } from "../skin/icons/glyphs";
import { SCREEN_H, SCREEN_W } from "../skin/metrics";
import { SkinText } from "../skin/SkinText";
import { APP_TILES } from "./launcher-data";

/** Each application's icon panel colour and name, broken where it has to wrap. Neighbouring tiles differ. */
const LOOK: Record<string, { colour: string; lines: string[] }> = {
  Main: { colour: C.classpadCurve1, lines: ["Main"] },
  eActivity: { colour: C.classpadCurve4, lines: ["eActivity"] },
  Statistics: { colour: C.classpadCurve3, lines: ["Statistics"] },
  Spreadsheet: { colour: C.classpadSelEdge, lines: ["Spread-", "sheet"] },
  "Graph&Table": { colour: C.classpadCurve2, lines: ["Graph&", "Table"] },
  Geometry: { colour: C.classpadCurve1, lines: ["Geometry"] },
  Conics: { colour: C.classpadUiInk, lines: ["Conics"] },
  "DiffEq-Graph": { colour: C.classpadCurve3, lines: ["DiffEq-", "Graph"] },
  NumSolve: { colour: C.classpadCurve4, lines: ["NumSolve"] },
  Sequence: { colour: C.classpadCurve2, lines: ["Sequence"] },
  Financial: { colour: C.classpadActive, lines: ["Financial"] },
  Program: { colour: C.classpadCurve1, lines: ["Program"] },
  "Data logger": { colour: C.classpadCurve3, lines: ["Data", "logger"] },
  Communication: { colour: C.classpadActive, lines: ["Commu-", "nication"] },
  System: { colour: C.classpadUiInk, lines: ["System"] },
};
const BUILT = new Set(["Main", "Statistics", "Graph&Table", "Sequence", "Financial"]);
const BAR_H = 27;
const PANEL_R = 6;

function Cog() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden fill="none" stroke={C.classpadUiInk}>
      {cog()}
    </svg>
  );
}

export function Launcher({ page, onPage, onOpen, children }: { page: 0 | 1; onPage: (p: 0 | 1) => void; onOpen: (name: string) => void; children?: ReactNode }) {
  const drag = useRef<number | null>(null);
  return (
    <div
      data-classpad-screen
      data-launcher
      className="relative select-none overflow-hidden bg-classpadScreen"
      style={{ width: SCREEN_W, height: SCREEN_H, touchAction: "pan-y" }}
      onPointerDown={(e) => (drag.current = e.clientX)}
      onPointerUp={(e) => {
        if (drag.current !== null && Math.abs(e.clientX - drag.current) > 40) onPage(e.clientX < drag.current ? 1 : 0);
        drag.current = null;
      }}
    >
      <div className="absolute left-0 top-0 flex items-center gap-[6px] pl-[8px]" style={{ width: SCREEN_W, height: BAR_H, background: C.classpadBar, borderBottom: `1px solid ${C.classpadBarLine}` }}>
        <SkinText role="menu">MENU</SkinText>
        <Cog />
      </div>
      {APP_TILES.filter((t) => t.page === page).map((t) => {
        const look = LOOK[t.name] ?? { colour: C.classpadUiInk, lines: [t.name] };
        return (
          <button
            key={t.name}
            type="button"
            aria-label={t.name}
            className="absolute flex items-stretch text-left active:translate-y-px"
            style={{ left: t.x, top: t.y, width: t.w, height: t.h, borderRadius: PANEL_R, border: `1px solid ${C.classpadKeyEdge}`, background: C.classpadKey, opacity: BUILT.has(t.name) ? 1 : 0.45 }}
            onClick={() => onOpen(t.name)}
          >
            <span className="flex shrink-0 items-center justify-center" style={{ width: t.h - 2, background: look.colour, color: C.classpadScreen, borderRadius: `${PANEL_R - 1}px 0 0 ${PANEL_R - 1}px` }}>
              <AppIcon name={t.name} size={32} />
            </span>
            <span className="flex flex-1 flex-col justify-center pl-[6px]">
              {look.lines.map((l) => (
                <SkinText key={l} role="menu">{l}</SkinText>
              ))}
            </span>
          </button>
        );
      })}
      {([0, 1] as const).map((p) => (
        <button key={p} type="button" aria-label={`Page ${p + 1}`} className="absolute flex items-center justify-center" style={{ left: 130 + p * 30, top: 496, width: 30, height: 24 }} onClick={() => onPage(p)}>
          <span style={{ width: 16, height: 4, borderRadius: 2, background: p === page ? C.classpadActive : C.classpadTrack }} />
        </button>
      ))}
      {children}
    </div>
  );
}
