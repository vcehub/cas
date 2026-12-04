// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
import { classpadColors as C } from "@/shared/lib/tokens";
import { cog, glyphBody } from "./glyphs";

/** Small fixed-size drawings for the screen's own chrome: settings, close, battery, scroll-bar ends, copy and paste. */

/** Settings gear in the menu bar, 24x22. */
export function GearIcon() {
  return (
    <svg width={24} height={22} viewBox="0 0 24 22" fill="none" stroke={C.classpadUiInk} aria-hidden="true" className="block">
      {cog(11)}
    </svg>
  );
}

/** The cross that closes the window, 26x24. Dim when there is nothing to close. */
export function CloseBox({ dim = false }: { dim?: boolean }) {
  return (
    <svg width={26} height={24} viewBox="0 0 26 24" fill="none" aria-hidden="true" className="block">
      <path d="M8 7l10 10M18 7L8 17" stroke={dim ? C.classpadTrack : C.classpadUiInk} strokeWidth={2.2} strokeLinecap="round" />
    </svg>
  );
}

/** Cross for a dark dialog title bar, 21x20, in light ink. */
export function DialogClose() {
  return (
    <svg width={21} height={20} viewBox="0 0 21 20" fill="none" aria-hidden="true" className="block">
      <path d="M6 5l9 10M15 5L6 15" stroke={C.classpadScreen} strokeWidth={2.2} strokeLinecap="round" />
    </svg>
  );
}

function ScrollEnd({ up }: { up: boolean }) {
  return (
    <svg width={21} height={22} viewBox="0 0 21 22" fill="none" aria-hidden="true" className="block">
      <rect x="1" y="1" width="19" height="20" rx="4" fill={C.classpadBar} />
      <path d={up ? "M6 13.5l4.5-5 4.5 5" : "M6 8.5l4.5 5 4.5-5"} stroke={C.classpadUiInk} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Top end of a scroll bar, 21x22. */
export const ScrollUp = () => <ScrollEnd up />;
/** Bottom end of a scroll bar, 21x22. */
export const ScrollDown = () => <ScrollEnd up={false} />;

/** The copy and paste buttons that sit at the end of an entry line, 66x21. */
export function CopyPastePair() {
  return (
    <svg width={66} height={21} viewBox="0 0 66 21" fill="none" aria-hidden="true" className="block">
      {[0, 33].map((x) => (
        <rect key={x} x={x + 0.5} y="0.5" width="32" height="20" rx="4" fill={C.classpadScreen} stroke={C.classpadSep} />
      ))}
      <g stroke={C.classpadUiInk} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" color={C.classpadUiInk}>
        <svg x="9.5" y="2.5" width="14" height="16" viewBox="0 0 24 24">{glyphBody("copy")}</svg>
        <svg x="42.5" y="2.5" width="14" height="16" viewBox="0 0 24 24">{glyphBody("paste")}</svg>
      </g>
    </svg>
  );
}
