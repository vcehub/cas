// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
import type { Act } from "../ui/key-data";
import { CATALOG } from "../ui/catalog-data";
import { APP_TILE, STATUS_CYCLE, toolbarId } from "./paths";
import type { AbcSub, BodyKey, Step, Way } from "./types";

/**
 * Show me: plays a way on the device itself. Menus, keys, toolbar buttons and the status bar are the real
 * buttons of the page, found by their labels and clicked a step at a time with a ring on the one about to be
 * tapped, so what happens is what a tap would do. Text goes in through the same key handler the keyboard uses.
 * A way's last step is only shown, never pressed, when it is EXE or a dialog's button: the student does that.
 */

export type ShowMeApi = {
  /** The device element (the scaled case). */
  device: () => HTMLElement | null;
  /** Reduced motion: no pauses. */
  still: boolean;
  /** True once a newer Show me has started, or the page has gone. */
  cancelled: () => boolean;
  /** A key as the soft keyboard sends it. */
  act: (a: Act) => void;
  /** Select the whole entry line. */
  select: () => void;
  /** Fill one dialog field (by label), when the dialog belongs to the page's own screen. Returns false when there is no such dialog or field. */
  fill: (label: string, value: string, kind?: "option" | "field") => boolean;
  /** Put a ring on an element of the device, or take it off. */
  ring: (el: HTMLElement | null) => void;
  /** Say what is happening or what went wrong, for the screen reader and the page. */
  say: (text: string) => void;
};

const textOf = (el: Element) => (el.textContent ?? "").replace(/\s+/g, " ").trim();
const PAGE_2 = ["Catalog", "Advance", "Number"];

/** How long each beat lasts, in ms. `tap` is how long the ring sits on a target before it is tapped; `after` is how long it stays once tapped. */
// Paced to be followed by someone who has never used the device: about a second and a half per tap.
const BEAT = { open: 1500, level: 1300, tap: 1200, after: 450, char: 110, field: 800, gap: 500 };
/** Under reduced motion the pauses go, but a ring still stays up long enough to be seen. */
const STILL_HOLD = 260;

const bare = (t: string) => t.replace(/:\s*$/, "").trim();

/** Plays the way. Resolves true when every step was played, false when something was not found or Show me was cancelled. */
export async function playWay(way: Way, api: ShowMeApi): Promise<boolean> {
  const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, api.still ? 20 : ms));
  const dev = () => api.device();

  /** An element, once it exists. */
  const find = async (look: () => HTMLElement | null, ms = 2500): Promise<HTMLElement | null> => {
    const end = Date.now() + ms;
    for (;;) {
      const el = look();
      if (el || Date.now() > end || api.cancelled()) return el;
      await new Promise((r) => setTimeout(r, 40));
    }
  };
  const all = (sel: string, root: Element | null = dev()) => [...(root?.querySelectorAll<HTMLElement>(sel) ?? [])];
  const screen = () => dev()?.querySelector<HTMLElement>("[data-classpad-screen]") ?? null;

  /** A pause the ring is up for: shortened, not dropped, under reduced motion. */
  const hold = (ms: number) => new Promise<void>((r) => setTimeout(r, api.still ? Math.min(ms, STILL_HOLD) : ms));

  /** Ring it, hold, tap it, hold a moment longer so the tap can be followed. */
  const tap = async (el: HTMLElement, pause: number) => {
    api.ring(el);
    await hold(pause);
    if (api.cancelled()) return;
    el.click();
    await hold(BEAT.after);
    api.ring(null);
  };
  const fail = (what: string) => {
    api.ring(null);
    api.say(`Show me could not find ${what}.`);
    return false;
  };

  // The Catalog tab has no keys of its own, so its paging arrows count as the keyboard too.
  const keyboardShown = () => all("button[data-key]").length > 0 || all("button", screen()).some((b) => b.getAttribute("aria-label") === "More tabs" || b.getAttribute("aria-label") === "Previous tabs");
  /** A hard key by its label (the soft keyboard has keys of the same name; these have no data-key). */
  const hard = (label: string) => all("button").find((b) => b.getAttribute("aria-label") === label && !b.hasAttribute("data-key") && !b.closest("[data-classpad-screen]")) ?? null;
  // An icon-panel button carries its name as its aria-label; the text match is the fallback.
  const outside = (b: HTMLElement) => !b.closest("[data-classpad-screen]") && !b.hasAttribute("data-key");
  const icon = (name: string) => all("button").find((b) => outside(b) && b.getAttribute("aria-label") === name && !b.dataset.hard) ?? all("button").find((b) => outside(b) && !b.getAttribute("aria-label") && textOf(b) === name) ?? null;
  const ARROWS: Partial<Record<BodyKey, string>> = { Up: "up", Down: "down", Left: "left", Right: "right" };
  const bodyKey = (k: BodyKey): HTMLElement | null => (["Settings", "Menu", "Main", "Resize", "Swap", "Rotate", "Esc"].includes(k) ? icon(k) : hard(ARROWS[k] ?? k));

  const ensureKeyboard = async (): Promise<boolean> => {
    if (keyboardShown()) return true;
    const k = hard("Keyboard");
    if (!k) return false;
    await tap(k, BEAT.tap);
    return Boolean(await find(() => (keyboardShown() ? dev() : null)));
  };
  const tabButton = (name: string) => screen() && all("button", screen()).find((b) => textOf(b) === name && !b.hasAttribute("data-key")) || null;
  const openTab = async (name: string): Promise<HTMLElement | null> => {
    if (!(await ensureKeyboard())) return null;
    let b = tabButton(name);
    if (!b) {
      // The tab is on the other page of the tab column.
      const more = all("button", screen()).find((x) => x.getAttribute("aria-label") === (PAGE_2.includes(name) ? "More tabs" : "Previous tabs"));
      if (more && !(more as HTMLButtonElement).disabled) {
        await tap(more, BEAT.tap);
        b = await find(() => tabButton(name));
      }
    }
    if (!b) return null;
    await tap(b, BEAT.tap);
    return b;
  };

  /** One of the "abc" keyboard's sub-tabs, which has to be showing already. */
  const openSub = async (name: AbcSub): Promise<boolean> => {
    const b = all("button", screen()).find((x) => x.getAttribute("aria-label") === `Keys ${name}`);
    if (!b) return false;
    // The showing sub-tab is drawn above the others.
    if (b.style.zIndex === "2") return true;
    await tap(b, BEAT.tap);
    return true;
  };

  const typeText = async (text: string) => {
    for (let i = 0; i < text.length && !api.cancelled(); i++) {
      const c = text[i]!;
      if (c === "\n") api.act({ k: "exe" });
      else if (c === "^") {
        // A raised exponent: the key types it and steps out, as the x² and x⁻¹ keys do.
        const m = /^\^-?\d+/.exec(text.slice(i))!;
        api.act({ k: "text", t: m[0] });
        i += m[0].length - 1;
      } else api.act({ k: "text", t: c === "*" ? "×" : c });
      await wait(BEAT.char);
    }
  };

  const playStep = async (s: Step, last: boolean): Promise<boolean> => {
    switch (s.kind) {
      case "launch": {
        const menu = icon("Menu");
        if (!menu) return fail("the Menu icon");
        await tap(menu, BEAT.tap);
        const tile = await find(() => all("button", dev()?.querySelector("[data-launcher]") ?? null).find((b) => b.getAttribute("aria-label") === APP_TILE[s.app]) ?? null);
        if (!tile) return fail(`the ${APP_TILE[s.app]} tile`);
        await tap(tile, BEAT.open);
        return true;
      }
      case "menu": {
        const title =
          s.title === "gear"
            ? all("button", screen()).find((b) => b.getAttribute("aria-label") === "Settings")
            : s.title === "diamond"
              ? all("button", screen()).find((b) => b.querySelector('[aria-label="diamond"]'))
              : await find(() => all("button", screen()).find((b) => textOf(b) === s.title && !b.closest("[data-menu-panel]")) ?? null);
        if (!title) return fail(`the ${s.title} menu`);
        await tap(title, BEAT.open);
        for (const [depth, label] of s.path.entries()) {
          const row = await find(() => {
            const panel = all("[data-menu-panel]", screen())[depth];
            return panel ? (all("button", panel).find((b) => textOf(b) === label) ?? null) : null;
          });
          if (!row) return fail(`${label} in the menu`);
          if (api.cancelled()) return false;
          await tap(row, BEAT.level);
        }
        return true;
      }
      case "tab":
        if (!(await openTab(s.tab))) return fail(`the ${s.tab} tab`);
        if (s.sub && !(await openSub(s.sub))) return fail(`the ${s.sub} sub-tab`);
        return true;
      case "catalog":
        return playCatalog(s);
      case "key": {
        const tab = await openTab(s.tab);
        if (!tab) return fail(`the ${s.tab} tab`);
        if (s.tab === "abc" && !(await openSub(s.sub ?? "abc"))) return fail(`the ${s.sub ?? "abc"} sub-tab`);
        const keys = all("button[data-key]").filter((b) => b.getAttribute("aria-label") === s.key);
        const key = keys[s.nth ?? 0];
        if (!key) return fail(`the ${s.key} key`);
        await tap(key, BEAT.tap);
        return true;
      }
      case "status": {
        const cycle = STATUS_CYCLE[s.field]!;
        for (let n = 0; n < cycle.length; n++) {
          const words = all("button", screen()).filter((b) => cycle.includes(textOf(b)));
          const now = words.find((b) => textOf(b) !== "" && cycle.includes(textOf(b)));
          if (!now) return fail("the status bar");
          if (textOf(now) === s.to) return true;
          await tap(now, BEAT.tap);
          await wait(80);
        }
        return all("button", screen()).some((b) => textOf(b) === s.to);
      }
      case "toolbar": {
        const b = toolbarId(s.app, s.pane, s.button);
        const el = b && (await find(() => all("button", screen()).find((x) => x.getAttribute("aria-label") === b.id) ?? null));
        if (!el) return fail(`the ${s.button} toolbar button`);
        await tap(el, BEAT.tap);
        return true;
      }
      case "body": {
        if (s.key === "Keyboard") return ensureKeyboard() || fail("the Keyboard key");
        const el = bodyKey(s.key);
        if (!el) return fail(`the ${s.key} key`);
        // EXE as a way's last step is shown, not pressed.
        if (last && s.key === "EXE") {
          api.ring(el);
          return true;
        }
        await tap(el, BEAT.tap);
        return true;
      }
      case "type":
        await typeText(s.text);
        return true;
      case "select":
        await wait(BEAT.tap);
        api.select();
        return true;
      case "answer": {
        const results = all("[data-classpad-screen] [data-result]", dev());
        const el = results[results.length - 1];
        if (!el) return fail("an answer to tap");
        await tap(el, BEAT.tap);
        return true;
      }
      case "dialog": {
        const dlg = await find(() => all(`[role=dialog]`, dev()).find((d) => d.getAttribute("aria-label") === s.title) ?? null);
        if (!dlg) return fail(`the ${s.title} dialog`);
        await hold(BEAT.field);
        // Main's dialogs keep their values in the page, so they are filled there; every application's own dialog is filled by tapping it.
        const own = Boolean(s.app && s.app !== "main");
        for (const f of s.fields) {
          if (api.cancelled()) return false;
          if (!own && api.fill(f.label, f.value, f.kind)) {
            await hold(BEAT.field);
            continue;
          }
          if (!(await fillByTapping(dlg, f))) return fail(`the ${f.label} field`);
        }
        const button = all("button", dlg).find((b) => textOf(b) === s.button);
        if (!button) return fail(`the ${s.button} button`);
        if (last) {
          api.ring(button);
          return true;
        }
        await tap(button, BEAT.tap);
        return true;
      }
    }
  };

  /** Bring an element of a scrolling dialog box into view, inside the box only (the page and the device stay where they are). */
  const reveal = (el: HTMLElement) => {
    const box = el.closest<HTMLElement>(".overflow-y-auto");
    if (!box) return;
    const a = box.getBoundingClientRect();
    const b = el.getBoundingClientRect();
    if (b.top < a.top || b.bottom > a.bottom) box.scrollTop += b.top - a.top - 8;
  };

  /** One field of a dialog by tapping it, as a student would: a box is tapped and typed in, a drop-down opened and its row tapped, a radio or tick tapped. */
  const fillByTapping = async (dlg: HTMLElement, f: { label: string; value: string; nth?: number; kind?: "option" | "field" }): Promise<boolean> => {
    const want = bare(f.label);
    const el = all("[data-dialog-label]", dlg).filter((x) => bare(x.dataset.dialogLabel ?? "") === want && (f.kind === undefined || (x.dataset.dialogKind === "radio") === (f.kind === "option")))[f.nth ?? 0];
    if (!el) return false;
    reveal(el);
    switch (el.dataset.dialogKind) {
      case "text":
        if (f.value === "") return true;
        await tap(el, BEAT.tap);
        for (const c of f.value) {
          if (api.cancelled()) return false;
          api.act({ k: "text", t: c === "*" ? "×" : c });
          await wait(BEAT.char);
        }
        await hold(BEAT.field);
        return true;
      case "select": {
        await tap(el, BEAT.tap);
        const row = await find(() => all("button", dlg).find((b) => !b.hasAttribute("data-dialog-label") && textOf(b) === f.value) ?? null, 800);
        if (!row) return false;
        reveal(row);
        await tap(row, BEAT.level);
        return true;
      }
      case "check": {
        const on = el.getAttribute("aria-pressed") === "true";
        if (on !== /^(yes|on|true)$/i.test(f.value)) await tap(el, BEAT.tap);
        return true;
      }
      default:
        // A radio option: its label is the field.
        await tap(el, BEAT.tap);
        return true;
    }
  };

  /** The Catalog tab: form, letter, command, INPUT. */
  const playCatalog = async (s: Extract<Step, { kind: "catalog" }>): Promise<boolean> => {
    if (!(await openTab("Catalog"))) return fail("the Catalog tab");
    const named = (label: string) => all("button", screen()).find((b) => b.getAttribute("aria-label") === label) ?? null;
    if (s.pick === "input") {
      const b = named("INPUT");
      return b ? (await tap(b, BEAT.tap), true) : fail("the INPUT key");
    }
    if (s.pick === "form") {
      const open = named("Form");
      if (!open) return fail("the Form box");
      await tap(open, BEAT.tap);
      const row = await find(() => named(`Form ${s.value}`), 800);
      return row ? (await tap(row, BEAT.level), true) : fail(`the ${s.value} form`);
    }
    if (s.pick === "letter") {
      // The strip shows six letters; step it until the letter is there.
      for (let n = 0; n < 26; n++) {
        const b = named(`Catalog letter ${s.value}`);
        if (b) return (await tap(b, BEAT.tap), true);
        const shown = all("button", screen()).filter((x) => /^Catalog letter /.test(x.getAttribute("aria-label") ?? "")).map((x) => x.getAttribute("aria-label")!.slice(-1));
        const arrow = named(shown[0] !== undefined && s.value < shown[0] ? "Letters back" : "Letters on");
        if (!arrow) break;
        await tap(arrow, BEAT.after);
      }
      return fail(`the ${s.value} letter`);
    }
    // A command: scroll the list until its row shows, in the list's own order.
    const rows = () => all("button", screen()).filter((x) => /^Catalog command /.test(x.getAttribute("aria-label") ?? ""));
    const index = (b: HTMLElement) => CATALOG.findIndex((c) => `Catalog command ${c.t}` === b.getAttribute("aria-label"));
    const target = CATALOG.findIndex((c) => c.t === s.value);
    for (let n = 0; n < CATALOG.length; n++) {
      const b = named(`Catalog command ${s.value}`);
      if (b) return (await tap(b, BEAT.tap), true);
      const shown = rows();
      if (!shown.length || target < 0) break;
      const arrow = named(target < index(shown[0]!) ? "List up" : "List down");
      if (!arrow) break;
      // A row a click, quickly: the list is short enough that this is a few turns.
      arrow.click();
      await new Promise((r) => setTimeout(r, api.still ? 10 : 25));
    }
    return fail(`${s.value} in the Catalog list`);
  };

  for (const [i, s] of way.steps.entries()) {
    if (api.cancelled()) return false;
    if (!(await playStep(s, i === way.steps.length - 1))) return false;
    await wait(BEAT.gap);
  }
  return !api.cancelled();
}
