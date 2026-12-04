// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
"use client";
import type { PointerEvent as ReactPointerEvent } from "react";
import { classpadColors as C } from "@/shared/lib/tokens";
import { SkinText } from "../skin/SkinText";
import { fmtCoord } from "./graph-core";

/** The state of Dynamic Graph: one value and one range per parameter, and which parameters the sliders hold. */
export type Range = { min: number; max: number; step: number };
export type Dyn = {
  /** Every parameter of the ticked lines, in order of appearance. */
  params: string[];
  vals: Record<string, number>;
  rng: Record<string, Range>;
  /** The parameter on each slider (at most three). */
  sl: string[];
  /** Sliders hidden (the status bar shows their icon). */
  mini: boolean;
  /** The slider last touched: the cursor keys move it. */
  at: number;
};

export const DEFAULT_RANGE: Range = { min: -10, max: 10, step: 1 };
export const SLIDER_W = 160;
export const SLIDER_H = 50;

/** A value moved onto the range's step grid and kept inside the range. */
export function snap(v: number, r: Range): number {
  const k = Math.round((v - r.min) / r.step);
  return Math.min(r.max, Math.max(r.min, Number((r.min + k * r.step).toPrecision(12))));
}

export function startDyn(params: string[]): Dyn {
  return {
    params,
    vals: Object.fromEntries(params.map((p) => [p, 1])),
    rng: Object.fromEntries(params.map((p) => [p, { ...DEFAULT_RANGE }])),
    sl: params.slice(0, 3),
    mini: false,
    at: 0,
  };
}

const TRACK_X = 20;
const TRACK_W = SLIDER_W - 2 * TRACK_X - 4;

/** One slider box: title bar (menu, name, close), the three numbers, and the bar with its two arrows. */
export function SliderPanel({
  name, value, range, left, top, onStep, onSet, onMenu, onClose, onTouch,
}: {
  name: string;
  value: number;
  range: Range;
  left: number;
  top: number;
  onStep: (dir: -1 | 1) => void;
  onSet: (v: number) => void;
  onMenu: () => void;
  onClose: () => void;
  onTouch: () => void;
}) {
  const span = range.max - range.min;
  const frac = span > 0 ? Math.min(1, Math.max(0, (value - range.min) / span)) : 0;
  const at = (e: ReactPointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * TRACK_W;
    onSet(snap(range.min + (Math.min(TRACK_W, Math.max(0, x)) / TRACK_W) * span, range));
  };
  const arrow = (dir: -1 | 1) => (
    <button
      type="button"
      aria-label={`${name} ${dir < 0 ? "down" : "up"}`}
      data-slider-step={dir}
      className="absolute flex items-center justify-center"
      style={{ left: dir < 0 ? 2 : SLIDER_W - TRACK_X + 1, top: 30, width: 17, height: 16, border: `1px solid ${C.classpadFrame}`, background: C.classpadKey }}
      onClick={() => {
        onTouch();
        onStep(dir);
      }}
    >
      <svg width="6" height="9" viewBox="0 0 6 9" aria-hidden className="fill-classpadInk">
        <path d={dir < 0 ? "M6 0 L6 9 L0 4.5Z" : "M0 0 L6 4.5 L0 9Z"} />
      </svg>
    </button>
  );
  return (
    <div data-slider={name} className="absolute z-[5]" style={{ left, top, width: SLIDER_W, height: SLIDER_H, border: `1px solid ${C.classpadFrame}`, background: C.classpadBar }} onPointerDown={onTouch}>
      <div className="absolute left-0 top-0 w-full" style={{ height: 15, background: C.classpadTitle }}>
        <button type="button" aria-label={`${name} menu`} data-slider-menu className="absolute flex flex-col justify-center" style={{ left: 2, top: 0, width: 16, height: 15, gap: 2 }} onClick={onMenu}>
          {[0, 1, 2].map((k) => (
            <span key={k} className="block bg-classpadScreen" style={{ width: 10, height: 2, marginLeft: 3 }} />
          ))}
        </button>
        <span className="absolute flex w-full items-center justify-center" style={{ top: 0, left: 0, height: 15, pointerEvents: "none" }}>
          <SkinText role="status" style={{ color: C.classpadScreen }}>{name}</SkinText>
        </span>
        <button type="button" aria-label={`${name} close`} data-slider-close className="absolute flex items-center justify-center" style={{ right: 2, top: 0, width: 16, height: 15 }} onClick={onClose}>
          <svg width="9" height="9" viewBox="0 0 9 9" aria-hidden>
            <path d="M1 1 L8 8 M8 1 L1 8" stroke={C.classpadScreen} strokeWidth="2" />
          </svg>
        </button>
      </div>
      <span className="absolute flex items-center" style={{ left: 4, top: 15, height: 15 }}><SkinText role="keysmall" colour="text-classpadInk">{fmtCoord(range.min, 7)}</SkinText></span>
      <span data-slider-value className="absolute flex w-full items-center justify-center" style={{ left: 0, top: 15, height: 15, pointerEvents: "none" }}><SkinText role="keysmall" colour="text-classpadInk">{fmtCoord(value, 9)}</SkinText></span>
      <span className="absolute flex items-center" style={{ right: 4, top: 15, height: 15 }}><SkinText role="keysmall" colour="text-classpadInk">{fmtCoord(range.max, 7)}</SkinText></span>
      {arrow(-1)}
      <div
        data-slider-track
        className="absolute"
        style={{ left: TRACK_X, top: 30, width: TRACK_W, height: 16, background: C.classpadScreen, border: `1px solid ${C.classpadFrame}`, touchAction: "none" }}
        onPointerDown={(e) => {
          onTouch();
          e.currentTarget.setPointerCapture(e.pointerId);
          at(e);
        }}
        onPointerMove={(e) => e.buttons && at(e)}
      >
        <span className="absolute" style={{ left: 0, top: 6, width: "100%", height: 2, background: C.classpadTrack }} />
        <span className="absolute" style={{ left: `calc(${frac * 100}% - ${frac * 14}px)`, top: 1, width: 14, height: 12, border: `1px solid ${C.classpadFrame}`, background: C.classpadActive }} />
      </div>
      {arrow(1)}
    </div>
  );
}
