// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
"use client";

import { useLayoutEffect, useRef } from "react";
import { casKeypad as C } from "@/shared/lib/tokens";

/** Where the ring goes, in pixels from the calculator's top left corner. */
export type RingBox = { x: number; y: number; w: number; h: number };

/**
 * The ring Show me puts on what it is about to press: a dark line with a pale
 * one outside it, so it reads on the screen and on the keypad alike, and a soft
 * glow. It drops in from a little larger unless the visitor prefers reduced
 * motion, when it is simply there.
 */
export function ShowMeRing({ box, still }: { box: RingBox; still: boolean }) {
  const el = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    if (still) return;
    el.current?.animate?.([{ transform: "scale(1.5)", opacity: 0 }, { transform: "scale(1)", opacity: 1 }], { duration: 200, easing: "ease-out" });
  }, [box.x, box.y, box.w, box.h, still]);
  const pad = 4;
  return (
    <span
      ref={el}
      aria-hidden
      data-show-me-ring
      className="pointer-events-none absolute z-50 rounded-[4px]"
      style={{
        left: box.x - pad,
        top: box.y - pad,
        width: box.w + 2 * pad,
        height: box.h + 2 * pad,
        boxShadow: `0 0 0 3px ${C.casBody}, 0 0 0 6px ${C.casKeyNum}, 0 0 14px 8px ${C.casCtrl}`,
      }}
    />
  );
}
