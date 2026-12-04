// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
/**
 * Pixel metrics of the device screen, in screen units (one unit is one pixel
 * of a 320 by 528 screen). Everything that sizes the device lives here.
 */
export const SCREEN_W = 320;
export const SCREEN_H = 528;

export const MENU_H = 27; // menu bar
export const TOOLBAR_Y = 27;
export const TOOLBAR_H = 37; // toolbar strip (buttons sit 1 unit in)
export const WINDOW_Y = 69; // top of the work area border
export const STATUS_Y = 496; // top of the status bar
export const STATUS_H = SCREEN_H - STATUS_Y;
export const WINDOW_X = 3;
export const WINDOW_W = 314; // border to border

/** The soft keyboard, when shown, takes the lower part of the screen. */
export const KB_Y = 281;
export const KB_H = STATUS_Y - KB_Y;
export const KB_TAB_W = 65;
export const KB_COLS = 5;

export const SCROLL_X = 292;
export const SCROLL_W = 21;

/** Work area text: line pitch and padding. */
export const LINE_PAD_X = 5;
export const INPUT_H = 24;
export const RESULT_H = 40;

/** Main toolbar buttons: id, x and width. */
export const TOOLBAR: readonly { id: string; x: number; w: number }[] = [
  { id: "tb-decfrac", x: 3, w: 38 },
  { id: "tb-hand", x: 42, w: 40 },
  { id: "tb-intret", x: 83, w: 40 },
  { id: "tb-simp", x: 124, w: 40 },
  { id: "tb-intpen", x: 165, w: 40 },
  { id: "tb-drop1", x: 206, w: 22 },
  { id: "tb-graph", x: 229, w: 38 },
  { id: "tb-drop2", x: 268, w: 22 },
  { id: "tb-next", x: 298, w: 22 },
];

