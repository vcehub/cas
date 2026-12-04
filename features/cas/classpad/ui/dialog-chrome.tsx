// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
"use client";
import type { CSSProperties } from "react";
import { classpadColors as C } from "@/shared/lib/tokens";
import { SkinText } from "../skin/SkinText";
import { DialogClose } from "../skin/icons/chrome";

/**
 * The parts a dialog is dressed in, in screen units:
 * the window frame, the title bar, the push button, the tick box and the drop-down field.
 */

const hard = (...stops: [string, number][]): string => {
  let at = 0;
  return stops.map(([c, n]) => { const s = `${c} ${at}px ${at + n}px`; at += n; return s; }).join(",");
};

/** The dialog window: a dark one-pixel frame, fading to white over four pixels, and a three-row foot. */
export const DIALOG_FRAME: CSSProperties = {
  background: [
    `linear-gradient(to bottom, transparent calc(100% - 3px), ${C.classpadSep} calc(100% - 3px) calc(100% - 2px), ${C.classpadDialogEdge} calc(100% - 2px) calc(100% - 1px), ${C.classpadTickEdge} calc(100% - 1px))`,
    `linear-gradient(to right, ${hard([C.classpadDialogEdge, 1], [C.classpadEdgeGlow, 1], [C.classpadKeyHi2, 1], [C.classpadKeyLo, 1], [C.classpadKeyHalf, 1])}, ${C.classpadScreen} 5px calc(100% - 5px), ${C.classpadKeyHalf} calc(100% - 5px) calc(100% - 4px), ${C.classpadKeyLo} calc(100% - 4px) calc(100% - 3px), ${C.classpadKeyHi2} calc(100% - 3px) calc(100% - 2px), ${C.classpadEdgeGlow} calc(100% - 2px) calc(100% - 1px), ${C.classpadDialogEdge} calc(100% - 1px))`,
  ].join(","),
};

const TITLE_ROWS = [C.classpadInk, C.classpadInk, C.classpadInk, C.classpadInk, C.classpadInk, C.classpadTitleRing1, C.classpadTitleRing2, C.classpadTitleRing3, C.classpadTitle, C.classpadDialogEdge];
const TITLE_BG = [
  `linear-gradient(to right, ${hard([C.classpadInk, 1], [C.classpadTitleRing1, 1], [C.classpadTitleRing3, 1], [C.classpadDialogEdge, 1])}, transparent 4px calc(100% - 4px), ${C.classpadDialogEdge} calc(100% - 4px) calc(100% - 3px), ${C.classpadTitleRing3} calc(100% - 3px) calc(100% - 2px), ${C.classpadTitleRing1} calc(100% - 2px) calc(100% - 1px), ${C.classpadInk} calc(100% - 1px)) 0 5px / 100% 21px no-repeat`,
  `linear-gradient(to bottom, ${hard(...TITLE_ROWS.map((c) => [c, 1] as [string, number]))}, ${C.classpadTitleHi} 10px 26px, ${hard([C.classpadDialogEdge, 1], [C.classpadTitle, 1], [C.classpadTitleRing3, 1], [C.classpadInk, 2]).replace(/(\d+)px (\d+)px/g, (_, a, b) => `${+a + 26}px ${+b + 26}px`)})`,
].join(",");

/** The title bar's drop shadow onto the window below it. */
export const TITLE_SHADOW = `linear-gradient(to bottom, ${hard([C.classpadEdgeGlow, 1], [C.classpadBtnMid, 1], [C.classpadKeyHi, 1], [C.classpadField, 1], [C.classpadKeyHalf, 1])})`;

export function TitleBar({ title, onClose }: { title: string; onClose: () => void }) {
  return (
    <>
      <div className="absolute" style={{ left: -1, top: 0, width: "calc(100% + 2px)", height: 31, background: TITLE_BG }}>
        <span className="absolute" style={{ left: 4, right: 4, top: 1, height: 1, background: C.classpadSheen }} />
        <span className="absolute" style={{ left: 12, top: 6 }}>
          <SkinText role="menu" colour="text-classpadScreen">{title}</SkinText>
        </span>
        <button type="button" aria-label="Close dialog" onClick={onClose} className="absolute" style={{ left: 288, top: 6, width: 21, height: 20 }}>
          <DialogClose />
        </button>
      </div>
      <div className="absolute" style={{ left: -1, top: 31, width: "calc(100% + 2px)", height: 5, background: TITLE_SHADOW }} />
    </>
  );
}

/**
 * A push button: a three-line ring (light, dark, mid) with a pale inner edge, and a soft shadow to its lower right.
 */
export function pushStyle(w: number, h = 32): CSSProperties {
  const ring = [
    `inset 0 0 0 1px ${C.classpadSep}`,
    `inset 0 0 0 2px ${C.classpadBtnDark}`,
    `inset 0 0 0 3px ${C.classpadBtnMid}`,
    `inset 1px 1px 0 3px ${C.classpadKeyHi2}`, // pale line inside the ring on the top and left
    `inset -1px -1px 0 3px ${C.classpadKeyHi2}`,
    `inset 2px 2px 0 3px ${C.classpadKeyLo}`,
    `inset -2px -2px 0 3px ${C.classpadKeyLo}`,
    `1px 1px 0 0 ${C.classpadKeyLo}`,
    `2px 2px 0 0 ${C.classpadKeyHalf}`,
    `0 1px 0 0 ${C.classpadKeyHi}`,
    `0 2px 0 0 ${C.classpadKeyHi2}`,
  ];
  return { width: w, height: h, background: C.classpadScreen, boxShadow: ring.join(",") };
}

export function PushButton({ label, w, onClick }: { label: string; w: number; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex items-center justify-center" style={{ ...pushStyle(w), paddingBottom: 4, paddingRight: 2 }}>
      <SkinText role="menu" shadow>{label}</SkinText>
    </button>
  );
}

/** The tick box: an 18-pixel square, pale, or blue with a dark check. */
const CHECK_ROWS: Record<number, number[]> = { 4: [12, 13], 5: [11, 12, 13], 6: [11, 12], 7: [4, 5, 6, 10, 11, 12], 8: [4, 5, 6, 10, 11], 9: [5, 6, 9, 10, 11], 10: [5, 6, 7, 9, 10, 11], 11: [5, 6, 7, 8, 9, 10], 12: [6, 7, 8, 9], 13: [6, 7, 8, 9], 14: [7, 8] };

export function TickBox({ on, className = "" }: { on: boolean; className?: string }) {
  return (
    <span
      className={`relative inline-block ${className}`}
      style={{
        width: 18,
        height: 18,
        border: `1px solid ${C.classpadTickEdge}`,
        background: on ? C.classpadSel : C.classpadKeyHalf,
        boxShadow: on ? `inset 0 0 0 1px ${C.classpadSelGlow}` : "none",
      }}
    >
      {on && (
        <svg width="18" height="18" viewBox="0 0 18 18" className="absolute" style={{ left: -1, top: -1 }} shapeRendering="crispEdges" aria-hidden>
          {Object.entries(CHECK_ROWS).flatMap(([y, xs]) => xs.map((x) => <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill={C.classpadInk} />))}
        </svg>
      )}
    </span>
  );
}

const FIELD_BANDS = `linear-gradient(to bottom, ${hard([C.classpadKeyHi2, 1], [C.classpadScreen, 1], [C.classpadKeyHalf, 1], [C.classpadKeyLo, 1], [C.classpadKeyHalf, 1])}, ${C.classpadScreen} 5px)`;
const ARROW_INK = [8, 6, 4, 2];

/** A drop-down field: a text pane, a divider and an arrow pane, rounded at the right. */
export function SelectBox({ left, top, w = 288, value, onClick, field }: { left: number; top: number; w?: number; value: string; onClick: () => void; /** The label, for "How do I…" to find the box. */ field?: string }) {
  const split = w - 27; // x of the divider, inside the frame
  return (
    <button type="button" onClick={onClick} data-dialog-label={field} data-dialog-kind={field ? "select" : undefined} className="absolute flex items-center" style={{ left, top, width: w, height: 26, border: `1px solid ${C.classpadFrame}`, borderRadius: "0 3px 3px 0", background: `${FIELD_BANDS}, ${C.classpadScreen}` }}>
      <span className="ml-[9px]">
        <SkinText role="menu" shadow>{value}</SkinText>
      </span>
      <span className="absolute" style={{ left: split - 1, top: 0, width: 1, bottom: 0, background: C.classpadKeyHi2 }} />
      <span className="absolute" style={{ left: split, top: -1, width: 2, bottom: -1, background: C.classpadFrame }} />
      <span className="absolute" style={{ left: split + 2, top: 0, width: 1, bottom: 0, background: C.classpadKeyHi2 }} />
      <svg width="8" height="10" viewBox="0 0 8 10" className="absolute" style={{ left: split + 10, top: 8 }} shapeRendering="crispEdges" aria-hidden>
        {ARROW_INK.map((w, i) => i > 0 && <rect key={`f${i}`} x={(8 - w) / 2 - 1} y={i * 2} width={w + 2} height="2" fill={C.classpadField} />)}
        <rect x="3" y="8" width="2" height="2" fill={C.classpadField} />
        {ARROW_INK.map((w, i) => <rect key={i} x={(8 - w) / 2} y={i * 2} width={w} height="2" fill={C.classpadDialogEdge} />)}
      </svg>
    </button>
  );
}

/** The face of a typing box: white, with a faint shade along the top and left. */
export const FIELD_FACE: CSSProperties = {
  background: `linear-gradient(to bottom, ${hard([C.classpadKeyLo, 2], [C.classpadKeyHalf, 1])}, ${C.classpadScreen} 3px)`,
  boxShadow: `inset 1px 0 0 0 ${C.classpadKeyHi2}`,
};
