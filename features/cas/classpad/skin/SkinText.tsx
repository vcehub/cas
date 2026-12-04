// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
import type { CSSProperties, ReactNode } from "react";

/**
 * All text on the calculator's screen goes through here, so the faces and sizes are set in one place.
 * Interface text is Roboto Condensed and maths is STIX Two, both openly licensed and loaded by the page
 * as CSS variables. Sizes are in screen units (the screen is 320 by 528 and scaled as a whole).
 * `role` picks the face and size; `colour` is a Tailwind text-colour class.
 */
export type FontRole = "menu" | "status" | "key" | "keysmall" | "tab" | "math" | "mathsmall";

/** Interface face. STIX follows it for the symbols a text face lacks (arrows, Greek, operators). */
const UI = "var(--font-classpad-ui), var(--font-casmath), 'Arial Narrow', Arial, sans-serif";
/** Maths face, the one the shared renderer uses. */
const MATH = "var(--font-casmath), 'Times New Roman', Times, 'Liberation Serif', serif";

/** Height of a line of text on the screen, in screen units. */
export const TEXT_LINE = 22;

const BASE: CSSProperties = { lineHeight: `${TEXT_LINE}px`, letterSpacing: 0, fontSynthesis: "none" };

const ROLES: Record<FontRole, CSSProperties> = {
  menu: { ...BASE, fontFamily: UI, fontSize: 15, fontWeight: 500 },
  status: { ...BASE, fontFamily: UI, fontSize: 15, fontWeight: 500 },
  tab: { ...BASE, fontFamily: UI, fontSize: 14, fontWeight: 500 },
  key: { ...BASE, fontFamily: MATH, fontSize: 16, fontWeight: 400 },
  keysmall: { ...BASE, fontFamily: UI, fontSize: 10.5, fontWeight: 600 },
  math: { ...BASE, fontFamily: MATH, fontSize: 17, fontWeight: 400 },
  mathsmall: { ...BASE, fontFamily: MATH, fontSize: 12.5, fontWeight: 400 },
};

/** The lettering colour each role has unless the caller passes one. */
const INK: Record<FontRole, string> = {
  menu: "text-classpadUiInk",
  status: "text-classpadUiInk",
  tab: "text-classpadUiInk",
  key: "text-classpadUiInk",
  keysmall: "text-classpadUiInk",
  math: "text-classpadInk",
  mathsmall: "text-classpadInk",
};

/** The style of a role, for components (the maths renderer) that take a style instead of text. */
export const roleStyle = (role: FontRole): CSSProperties => ROLES[role];

export function SkinText({
  role,
  colour,
  className = "",
  style,
  children,
}: {
  role: FontRole;
  colour?: string;
  className?: string;
  style?: CSSProperties;
  /** Accepted and ignored: lettering carries no shadow. */
  shadow?: boolean;
  children: ReactNode;
}) {
  return (
    <span className={`${colour ?? INK[role]} whitespace-nowrap ${className}`} style={{ ...ROLES[role], ...style, display: "inline-block", verticalAlign: "top" }}>
      {children}
    </span>
  );
}
