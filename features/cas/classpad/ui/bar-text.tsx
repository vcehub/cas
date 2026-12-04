// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
"use client";
import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { SCREEN_W } from "../skin/metrics";
import { SkinText } from "../skin/SkinText";
import { selStyle } from "./menu";

/** Menu bar titles start here, just right of the settings icon, and sit this far apart (button edge to button edge). */
export const TITLES_X = 36;
const TITLE_GAP = 8;
/** Status bar fields start here (the text itself sits 3 units in, at 5) and sit this far apart. */
const STATUS_X = 2;
const STATUS_GAP = 6;

/** The rotated square that stands for the diamond menu. */
export function DiamondMark({ labelled = true }: { labelled?: boolean }) {
  return <span aria-label={labelled ? "diamond" : undefined} className="inline-block bg-classpadUiInk" style={{ width: 9, height: 9, transform: "rotate(45deg)" }} />;
}

/**
 * Where a menu's drop-down opens: the left edge of the title button that opened it, read from the laid-out
 * bar (units are screen units because the layout is, whatever the scale). The diamond's menu is wide and
 * opens leftwards so that it stays on the screen.
 */
export function useTitleDrop(open: string | null) {
  const row = useRef<HTMLDivElement>(null);
  const [left, setLeft] = useState(35);
  useLayoutEffect(() => {
    if (!open || open === "gear") return;
    const el = Array.from(row.current?.querySelectorAll<HTMLElement>("[data-title]") ?? []).find((b) => b.dataset.title === open);
    if (!el) return;
    setLeft(open === "diamond" ? Math.max(3, Math.min(SCREEN_W - 190, el.offsetLeft - 97)) : el.offsetLeft);
  }, [open]);
  return { row, left: open === "gear" ? 3 : left };
}

/** The titles of a menu bar in one row. Each title is a button with its own highlight when its menu is open. */
export function MenuTitles<T extends string>({
  rowRef, ids, open, onToggle, renderTitle, labelButtons,
}: {
  rowRef: RefObject<HTMLDivElement | null>;
  ids: readonly T[];
  open: string | null;
  onToggle: (id: T) => void;
  renderTitle?: (id: T) => ReactNode;
  /** Give each button an aria-label of its id (the Sequence bar does). */
  labelButtons?: boolean;
}) {
  return (
    <div ref={rowRef} className="absolute flex items-center" style={{ left: TITLES_X, top: 1, height: 25, gap: TITLE_GAP }}>
      {ids.map((id) => (
        <button
          key={id}
          type="button"
          data-title={id}
          aria-label={labelButtons ? id : undefined}
          onClick={() => onToggle(id)}
          className="flex items-center"
          style={{ height: 25, paddingLeft: 3, paddingRight: 3, ...(open === id ? selStyle : {}) }}
        >
          {renderTitle ? renderTitle(id) : id === "diamond" ? <DiamondMark labelled={!labelButtons} /> : <SkinText role="menu">{id}</SkinText>}
        </button>
      ))}
    </div>
  );
}

/** The fields of a status bar in one row, centred between the bar's rule and its bottom edge. */
export function StatusRow({ children }: { children: ReactNode }) {
  return (
    <div className="absolute flex items-center" style={{ left: STATUS_X, top: 5, height: 27, gap: STATUS_GAP }}>
      {children}
    </div>
  );
}

/** One field of the status bar, a button that opens the setting it shows. */
export function StatusButton({ onClick, ariaLabel, children }: { onClick: () => void; ariaLabel?: string; children: ReactNode }) {
  return (
    <button type="button" aria-label={ariaLabel} onClick={onClick} className="flex items-center" style={{ height: 22, paddingLeft: 3, paddingRight: 3 }}>
      {children}
    </button>
  );
}
