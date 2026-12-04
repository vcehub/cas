// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
"use client";

import { useLayoutEffect, useRef } from "react";
import { classpadColors as C } from "@/shared/lib/tokens";

/** Where the ring goes, in device units (the case's own pixels, before it is scaled to the page). */
export type RingBox = { x: number; y: number; w: number; h: number };

/**
 * The ring Show me puts on what it is about to tap: a dark line with a pale one outside it, so it reads on the
 * screen's white and on the case's dark alike, and a soft halo. It drops in from a little larger unless the
 * visitor prefers reduced motion, when it is simply there.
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
        boxShadow: `0 0 0 3px ${C.classpadInk}, 0 0 0 6px ${C.classpadScreen}, 0 0 14px 8px ${C.classpadActive}`,
      }}
    />
  );
}
