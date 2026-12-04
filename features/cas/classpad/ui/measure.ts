// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
import { roleStyle, type FontRole } from "../skin/SkinText";

const cache = new Map<string, number>();

/**
 * The width, in screen units, that `text` takes when set in a role's face. It is read from a hidden span set
 * inside the screen, so the page's font variables apply and the scale does not (layout widths ignore it).
 * Before the page has a screen, or on the server, it falls back to a rough guess.
 */
export function textWidth(role: FontRole, text: string): number {
  if (!text) return 0;
  const key = `${role}\u0000${text}`;
  const hit = cache.get(key);
  if (hit !== undefined) return hit;
  const host = typeof document === "undefined" ? null : document.querySelector<HTMLElement>("[data-classpad-screen]");
  if (!host) return text.length * 7;
  const probe = document.createElement("span");
  const face = roleStyle(role);
  Object.assign(probe.style, {
    fontFamily: String(face.fontFamily),
    fontSize: `${face.fontSize}px`,
    fontWeight: String(face.fontWeight),
    position: "absolute",
    visibility: "hidden",
    whiteSpace: "pre",
    left: "0",
    top: "0",
  });
  probe.textContent = text;
  host.appendChild(probe);
  const w = probe.getBoundingClientRect().width / (host.getBoundingClientRect().width / host.offsetWidth || 1);
  host.removeChild(probe);
  if (document.fonts?.status === "loaded") cache.set(key, w);
  return w;
}
