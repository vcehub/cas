"use client";
import { useEffect, type MutableRefObject } from "react";
import { flushSync } from "react-dom";
import type { Act } from "./key-data";

/**
 * The computer keyboard, the clipboard, the wheel and touch scrolling for the ClassPad page. The device has no keyboard,
 * so the shortcuts here are ours (listed on the "Keyboard shortcuts" card); the gestures (tap to place the cursor, drag to
 * select, scroll bars) stay the device's.
 *
 * Everything the page can do is passed in as `api`, read at the moment of each event, so the listeners are added once.
 */
export type KeyApi = {
  device: () => HTMLElement | null;
  act: (a: Act) => void;
  /** A key that does what the cursor pad does. */
  cursor: (dir: "left" | "right" | "up" | "down") => void;
  /** The input line is what keys edit (Main, or the Graph Editor's line), and no dialog is in the way. */
  lineKeys: () => boolean;
  dialogOpen: () => boolean;
  /** A dialog, list editor or Financial form is up, so a text field takes Home and End. */
  fieldKeys: () => boolean;
  /** Esc: the topmost menu, list, dialog or window state. */
  esc: () => void;
  /** Home, End, Shift+arrows, Delete and the like on the input line. */
  line: (k: "home" | "end" | "selectHome" | "selectEnd" | "selectLeft" | "selectRight" | "delete") => void;
  tab: (back: boolean) => boolean;
  selectAll: () => void;
  undo: (redo: boolean) => void;
  copy: (cut: boolean) => void;
  paste: (text: string) => void;
};

const OTHER_FIELD = "input, textarea, select, [contenteditable]:not([contenteditable=false])";
const ARROWS = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down" } as const;

export function useClassPadKeys(api: MutableRefObject<KeyApi>) {
  useEffect(() => {
    const dev = () => api.current.device();
    /** Where an event came from: the device itself, nothing in particular, or somewhere else on the page. */
    const where = (t: EventTarget | null): "device" | "body" | "other" => {
      const el = t as HTMLElement | null;
      if (!el || el === (document.body as unknown) || el === (document.documentElement as unknown)) return "body";
      if (!(el instanceof HTMLElement)) return "body";
      if (el.closest(OTHER_FIELD)) return "other";
      return dev()?.contains(el) ? "device" : "other";
    };
    const modal = () => !!document.querySelector('[aria-modal="true"]');

    // On a computer the calculator takes the keyboard as the page opens, so typing works without a click. Not when the
    // visitor is already somewhere (the search bar, a form), and not on a phone, where focus would raise the keyboard.
    if (window.matchMedia("(hover: hover) and (pointer: fine)").matches && !new URLSearchParams(window.location.search).has("how")) {
      const a = document.activeElement;
      if (!a || a === document.body) dev()?.focus({ preventScroll: true });
    }

    const onKey = (e: KeyboardEvent) => {
      const a = api.current;
      if (e.defaultPrevented || e.isComposing || e.altKey) return;
      const from = where(e.target);
      if (from === "other" || modal()) return;
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key;
      if (from === "body") {
        // Nothing has the focus: a typed character is for the calculator (space is left for scrolling the page), and so
        // is Escape; every other key, and every shortcut, stays the browser's.
        if (key === "Escape") return void a.esc();
        if (mod || key.length !== 1 || key === " ") return;
        dev()?.focus({ preventScroll: true });
      }
      if (mod) {
        switch (key.toLowerCase()) {
          case "a": e.preventDefault(); return a.selectAll();
          case "c": e.preventDefault(); return a.copy(false);
          case "x": e.preventDefault(); return a.copy(true);
          case "z": e.preventDefault(); return a.undo(e.shiftKey);
          case "y": e.preventDefault(); return a.undo(true);
          case "/": e.preventDefault(); return a.act({ k: "tpl", id: "frac" }); // the fraction key
          default: return; // Ctrl+V reaches the paste listener; the rest is the browser's (reload, find, Ctrl+G is How do I)
        }
      }
      if (key === "Escape") {
        e.preventDefault();
        return a.esc();
      }
      if (key === "Tab") {
        if (a.tab(e.shiftKey)) e.preventDefault();
        return;
      }
      const line = a.lineKeys();
      if (key in ARROWS) {
        const dir = ARROWS[key as keyof typeof ARROWS];
        e.preventDefault();
        if (e.shiftKey && line && (dir === "left" || dir === "right")) return a.line(dir === "left" ? "selectLeft" : "selectRight");
        return a.cursor(dir);
      }
      if (key === "Enter") {
        e.preventDefault();
        return a.act({ k: "exe" });
      }
      if (key === "Backspace") {
        e.preventDefault();
        return a.act({ k: "back" });
      }
      if (key === "Delete") {
        e.preventDefault();
        return line ? a.line("delete") : a.act({ k: "caret", m: "delete" });
      }
      if ((key === "Home" || key === "End") && !line && !e.shiftKey && a.fieldKeys()) {
        e.preventDefault();
        return a.act({ k: "caret", m: key === "Home" ? "home" : "end" });
      }
      if ((key === "Home" || key === "End") && line) {
        e.preventDefault();
        return a.line(e.shiftKey ? (key === "Home" ? "selectHome" : "selectEnd") : key === "Home" ? "home" : "end");
      }
      if (key.length === 1) {
        e.preventDefault();
        // * and / are the device's multiply and divide keys
        const t = key === "*" ? "×" : key === "/" && line ? "÷" : key;
        a.act({ k: "text", t });
      }
    };
    const onPaste = (e: ClipboardEvent) => {
      const from = where(e.target);
      if (from === "other" || modal()) return;
      const text = (e.clipboardData?.getData("text") ?? "").replace(/\s+/g, " ").trim();
      if (!text) return;
      e.preventDefault();
      api.current.paste(text);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("paste", onPaste);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("paste", onPaste);
    };
  }, [api]);
}

const STEP = 50;
const SCROLL_BUTTONS = {
  up: 'button[aria-label="Scroll up"], button[aria-label="List up"]',
  down: 'button[aria-label="Scroll down"], button[aria-label="List down"]',
  left: 'button[aria-label="Scroll left"]',
  right: 'button[aria-label="Scroll right"]',
};
type Dir = keyof typeof SCROLL_BUTTONS;

/** The nearest pane around `from` that has a scroll button for `dir`: the screens that scroll by their own bars. */
function paneFor(from: Element, dev: HTMLElement, dir: Dir): { pane: HTMLElement; button: HTMLButtonElement } | null {
  for (let el: HTMLElement | null = from as HTMLElement; el && el !== dev; el = el.parentElement) {
    const b = el.querySelector<HTMLButtonElement>(SCROLL_BUTTONS[dir]);
    if (b) return { pane: el, button: b };
  }
  return null;
}

/** True when the element, or one of its parents inside the device, scrolls natively in that direction (the browser then does it). */
function nativeScroller(from: Element, dev: HTMLElement, vertical: boolean, positive: boolean): boolean {
  for (let el: HTMLElement | null = from as HTMLElement; el && el !== dev; el = el.parentElement) {
    const cs = getComputedStyle(el);
    if (vertical) {
      if (!/(auto|scroll)/.test(cs.overflowY) || el.scrollHeight <= el.clientHeight + 1) continue;
      if (positive ? el.scrollTop < el.scrollHeight - el.clientHeight - 1 : el.scrollTop > 0) return true;
    } else {
      if (!/(auto|scroll)/.test(cs.overflowX) || el.scrollWidth <= el.clientWidth + 1) continue;
      if (positive ? el.scrollLeft < el.scrollWidth - el.clientWidth - 1 : el.scrollLeft > 0) return true;
    }
  }
  return false;
}

/**
 * The wheel and a touch drag over the device's windows. Lists that scroll natively (the work area's history, long menus) do
 * it themselves; the screens that scroll by their own bars (list editors, tables, the Catalog) get the bar's arrow pressed
 * a step at a time. The page is left to scroll only when the device cannot move any further.
 */
export function useDeviceScroll(device: { readonly current: HTMLElement | null }) {
  useEffect(() => {
    const dev = device.current;
    if (!dev) return;
    /** Press the arrow `n` times; true when something on the pane changed (so the page should not scroll as well). */
    const press = (from: Element, dir: Dir, n: number): boolean => {
      const hit = paneFor(from, dev, dir);
      if (!hit) return false;
      const before = hit.pane.innerHTML;
      // each press is drawn before the next, since a screen reads its scroll position from what it last drew
      for (let i = 0; i < n; i++) flushSync(() => hit.button.click());
      return hit.pane.innerHTML !== before;
    };
    let acc = 0;
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || !(e.target instanceof Element)) return;
      const horizontal = e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY);
      const d = (horizontal ? e.deltaX || e.deltaY : e.deltaY) * (e.deltaMode === 1 ? 16 : 1);
      if (!d) return;
      if (nativeScroller(e.target, dev, !horizontal, d > 0)) return;
      acc += d;
      const n = Math.trunc(Math.abs(acc) / STEP);
      if (!n) {
        if (paneFor(e.target, dev, horizontal ? "right" : "down")) e.preventDefault();
        return;
      }
      acc -= Math.sign(acc) * n * STEP;
      if (press(e.target, horizontal ? (d > 0 ? "right" : "left") : d > 0 ? "down" : "up", n)) e.preventDefault();
    };

    // touch: a drag up scrolls down, as a finger on glass does
    let t0: { x: number; y: number; moved: "x" | "y" | null; acc: number; el: Element } | null = null;
    const onStart = (e: TouchEvent) => {
      const t = e.touches[0];
      const el = e.target;
      if (!t || e.touches.length !== 1 || !(el instanceof Element)) return (t0 = null);
      // text being edited selects by drag, and a drawing pans by it: both keep their own touch handling
      for (let n: Element | null = el; n && n !== dev; n = n.parentElement) if (getComputedStyle(n).touchAction === "none") return (t0 = null);
      t0 = { x: t.clientX, y: t.clientY, moved: null, acc: 0, el };
    };
    const onMove = (e: TouchEvent) => {
      const t = e.touches[0];
      if (!t0 || !t) return;
      const dx = t.clientX - t0.x;
      const dy = t.clientY - t0.y;
      if (!t0.moved) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        t0.moved = Math.abs(dy) >= Math.abs(dx) ? "y" : "x";
      }
      const d = t0.moved === "y" ? -dy : -dx;
      t0.acc += d;
      t0.x = t.clientX;
      t0.y = t.clientY;
      const vertical = t0.moved === "y";
      if (nativeScroller(t0.el, dev, vertical, d > 0)) return;
      const n = Math.trunc(Math.abs(t0.acc) / 30);
      if (!n) return;
      t0.acc -= Math.sign(t0.acc) * n * 30;
      if (press(t0.el, vertical ? (d > 0 ? "down" : "up") : d > 0 ? "right" : "left", n) && e.cancelable) e.preventDefault();
    };
    const onEnd = () => (t0 = null);
    dev.addEventListener("wheel", onWheel, { passive: false });
    dev.addEventListener("touchstart", onStart, { passive: true });
    dev.addEventListener("touchmove", onMove, { passive: false });
    dev.addEventListener("touchend", onEnd);
    dev.addEventListener("touchcancel", onEnd);
    return () => {
      dev.removeEventListener("wheel", onWheel);
      dev.removeEventListener("touchstart", onStart);
      dev.removeEventListener("touchmove", onMove);
      dev.removeEventListener("touchend", onEnd);
      dev.removeEventListener("touchcancel", onEnd);
    };
  }, [device]);
}
