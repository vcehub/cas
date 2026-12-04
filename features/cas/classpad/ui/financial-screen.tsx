// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
"use client";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type MutableRefObject, type ReactNode } from "react";
import { classpadColors as C } from "@/shared/lib/tokens";
import { activeFields, FIN_TYPES, type FinSettings } from "../engine/fin-calc";
import { KB_Y, MENU_H, SCREEN_H, SCREEN_W, STATUS_H, STATUS_Y, TOOLBAR_H, TOOLBAR_Y, WINDOW_W, WINDOW_X, WINDOW_Y } from "../skin/metrics";
import { finHelp } from "../skin/financial-text";
import { CloseBox, GearIcon, ScrollDown, ScrollUp } from "../skin/icons/chrome";
import { ToolFaces } from "../skin/icons/ToolFaces";
import { SkinText } from "../skin/SkinText";
import {
  addPage, applySolve, boxesOf, clearedPage, emptyFinDoc, FORMAT_ORDER, listEntries, loadFinDoc, saveFinDoc, statusSlots,
  type FinBox, type FinDoc, type FinPage,
} from "../state/financial-doc";
import { DialogView, type DialogState } from "./dialog";
import { FinancialFormatDialog, FormatSelect } from "./financial-format";
import { caretAt, caretFromClick, editField, type FieldEdit } from "./field-caret";
import { FieldText } from "./field-text";
import type { Act } from "./key-data";
import { DropMenu, selStyle } from "./menu";
import { CONFIRM, finListFields } from "./app-dialogs";
import { MenuTitles, StatusButton, StatusRow, useTitleDrop } from "./bar-text";
import { FIN_BAR as BAR, FIN_MENUS as MENUS, FIN_TOOLBAR_ZONES, type FinMenuId as MenuId } from "./menu-bars";

export type FinHandle = {
  /** A key from the soft keyboard or keypad; true when this screen took it. */
  key: (a: Act) => boolean;
  cursor: (dir: "left" | "right" | "up" | "down") => boolean;
  /** The Esc icon: close the topmost thing this screen has open (its list dialog, the format pane, a menu). */
  esc: () => boolean;
  /** The Settings icon: the gear menu. */
  gear: () => void;
};

// Geometry, in screen units .
const FRAME_BOTTOM = STATUS_Y;
const VIEW_TOP = WINDOW_Y + 1;
const ROW0 = 108; // top of the first box of a form
const ROW = 27;
const BOX_X = 100;
const BOX_W = 205;
const BOX_W_SCROLL = 180;
const BOX_H = 26;
const TAB_H = 24;
const HELP_TOP = 400; // tab strip when the Help pane is open
const FORMAT_TOP = 294; // and when the Format pane is open
const COLLAPSED_TOP = 468;
const SCROLL_X = 292;

const frame = `1px solid ${C.classpadFrame}`;
const tabTop = (t: FinPage["tab"], listing: boolean) => (listing || t === null ? COLLAPSED_TOP : t === "help" ? HELP_TOP : FORMAT_TOP);

type Props = {
  handle: MutableRefObject<FinHandle | null>;
  /** The page's clipboard, shared with the other screens, so Ctrl+C and Ctrl+V reach this one's fields. */
  clip?: MutableRefObject<string>;
  keyboardShown: boolean;
  keyboard: ReactNode;
  gear: (leaf: string) => void;
  gotoApp: (a: "main" | "launcher") => void;
  onKeyboard: () => void;
  notice: (title: string, message: string) => void;
  confirm: (title: string, message: string, onOk: () => void) => void;
  dialog: DialogState | null;
  onDialogChange: (id: string, v: string) => void;
  onDialogFocus: (id: string, caret?: number) => void;
  onDialogButton: (b: string) => void;
};

const ALLOWED = /^[0-9.+\-×÷*/^()ᴇe]$/;

export function FinancialScreen(p: Props) {
  const [doc, setDocState] = useState<FinDoc>(emptyFinDoc);
  const [loaded, setLoaded] = useState(false);
  const [menu, setMenu] = useState<MenuId | null>(null);
  const [formatOpen, setFormatOpen] = useState(false);
  const [cash, setCash] = useState<DialogState | null>(null);
  const [fmtSel, setFmtSel] = useState<string | null>(null);
  const [pressed, setPressed] = useState<string | null>(null);
  const docRef = useRef(doc);
  docRef.current = doc;
  const ownClip = useRef("");
  const clip = p.clip ?? ownClip;
  const cashRef = useRef<DialogState | null>(null);
  cashRef.current = cash;
  const propsRef = useRef(p);
  propsRef.current = p;

  useEffect(() => {
    const d = loadFinDoc();
    docRef.current = d;
    setDocState(d);
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (loaded) saveFinDoc(doc);
  }, [doc, loaded]);
  // Esc closes whatever is open on this screen (the app's own handler closes its shared dialogs and menus)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setMenu(null);
      setFormatOpen(false);
      setCash(null);
      setFmtSel(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const patch = useCallback((fn: (d: FinDoc) => FinDoc) => {
    const n = fn(docRef.current);
    docRef.current = n;
    setDocState(n);
  }, []);
  const patchPage = useCallback((fn: (pg: FinPage, d: FinDoc) => FinPage) => patch((d) => (d.pages[d.page] ? { ...d, pages: d.pages.map((pg, i) => (i === d.page ? fn(pg, d) : pg)) } : d)), [patch]);

  const page = doc.pages[doc.page];
  const listing = !page;
  const kb = p.keyboardShown;
  const settings = doc.settings;
  const boxes: FinBox[] = page ? boxesOf(page.type, settings) : [];
  const focusBox = page ? boxes.find((b) => b.id === page.focus) : undefined;
  const bottom = kb ? KB_Y : FRAME_BOTTOM;

  // ---- actions ----
  const choose = (type: string) => {
    setMenu(null);
    setPressed(null);
    patch((d) => addPage(d, type));
  };
  const focusBoxId = (id: string, fresh = true) =>
    patchPage((pg) => ({ ...pg, focus: id, fresh: fresh && (pg.values[id] ?? "") !== "" }));
  const move = (dir: 1 | -1) => {
    const pg = docRef.current.pages[docRef.current.page];
    if (!pg) return;
    const bs = boxesOf(pg.type, docRef.current.settings);
    const i = bs.findIndex((b) => b.id === pg.focus);
    const next = bs[Math.min(Math.max((i < 0 ? 0 : i) + dir, 0), bs.length - 1)];
    if (next) focusBoxId(next.id);
  };
  const solveFor = (key: string) => {
    const d = docRef.current;
    const pg = d.pages[d.page];
    if (!pg) return;
    const r = applySolve(pg, d.lists, d.settings, key);
    if (!r.result.ok) {
      propsRef.current.notice(r.result.title, r.result.message);
      return;
    }
    patchPage(() => r.page);
  };
  // Where the caret is in the focused box. The page record has no field for it, so it is kept here with the page and box
  // it belongs to and the text it was set against; if the text has changed some other way (a Solve), the caret is at the end.
  const caretRef = useRef<{ key: string; text: string; at: number } | null>(null);
  const caretOf = (pg: FinPage): number | undefined => {
    const c = caretRef.current;
    return c && pg.focus && c.key === `${pg.id}:${pg.focus}` && c.text === (pg.values[pg.focus] ?? "") ? c.at : undefined;
  };
  const setValue = (e: FieldEdit) =>
    patchPage((pg) => {
      if (!pg.focus || pg.focus === "Cash") return pg;
      const cur = pg.values[pg.focus] ?? "";
      const r = editField(cur, caretOf(pg), pg.fresh, e);
      caretRef.current = { key: `${pg.id}:${pg.focus}`, text: r.text, at: r.caret };
      return { ...pg, values: { ...pg.values, [pg.focus]: r.text }, fresh: false, hl: pg.hl === pg.focus && r.text !== cur ? null : pg.hl };
    });
  /** A tap on a box: it puts the box in focus with its text selected; a tap on a box already being edited places the caret. */
  const tapBox = (id: string, at?: number) => {
    if (at === undefined) return focusBoxId(id);
    patchPage((pg) => {
      caretRef.current = { key: `${pg.id}:${id}`, text: pg.values[id] ?? "", at };
      return { ...pg, focus: id, fresh: false };
    });
  };

  const openCash = () => {
    const d = docRef.current;
    const pg = d.pages[d.page];
    if (!pg) return;
    const name = pg.values.Cash || "list1";
    const spec = {
      title: "List variables",
      fields: finListFields(),
      buttons: ["OK", "Cancel"],
    };
    setCash({ spec, values: { name, entries: d.lists[name] ?? "" }, focus: "entries", fresh: true, onButton: () => undefined });
  };
  const cashButton = (b: string) => {
    const c = cashRef.current;
    setCash(null);
    if (!c || b !== "OK") return;
    const name = c.values.name ?? "list1";
    patch((d) => ({ ...d, lists: { ...d.lists, [name]: c.values.entries ?? "" } }));
    patchPage((pg) => ({ ...pg, values: { ...pg.values, Cash: name }, hl: null }));
  };
  const cashChange = (id: string, v: string) =>
    setCash((c) => {
      if (!c) return c;
      if (id === "name") return { ...c, values: { name: v, entries: docRef.current.lists[v] ?? "" } };
      return { ...c, values: { ...c.values, [id]: v } };
    });

  const editLeaf = (leaf: string) => {
    const d = docRef.current;
    const pg = d.pages[d.page];
    const cur = pg?.focus ? (pg.values[pg.focus] ?? "") : "";
    switch (leaf) {
      case "Cut":
        clip.current = cur;
        setValue({ op: "clear" });
        break;
      case "Copy":
        clip.current = cur;
        break;
      case "Paste":
        if (clip.current) setValue({ ins: clip.current });
        break;
      case "Delete":
        setValue({ op: "clear" });
        break;
      case "Delete Page":
        patch((x) => {
          if (!x.pages[x.page]) return x;
          const pages = x.pages.filter((_, i) => i !== x.page);
          return { ...x, pages, page: Math.min(x.page, Math.max(pages.length - 1, 0)) };
        });
        break;
      case "Clear Page":
        patchPage((q, x) => clearedPage(q, x.settings));
        break;
      case "Clear All":
        patch((x) => ({ ...x, pages: [], page: 0 }));
        break;
    }
  };

  const onPick = (m: MenuId, path: string[]) => {
    setMenu(null);
    const leaf = path[path.length - 1]!;
    if (m === "Edit") return editLeaf(leaf);
    if (m === "Calc(1)" || m === "Calc(2)") return choose(leaf);
    switch (leaf) {
      case "Financial Format":
        setFormatOpen(true);
        break;
      case "Keyboard":
        p.onKeyboard();
        break;
      case "Main":
        p.gotoApp("main");
        break;
      case "Default Setup":
        p.confirm(CONFIRM.finDefaultSetup.title, CONFIRM.finDefaultSetup.message, () => patch((x) => ({ ...x, settings: emptyFinDoc().settings })));
        break;
      default:
        p.gear(leaf);
    }
  };

  const toolbar = (id: string) => {
    switch (id) {
      case "prev":
        patch((d) => ({ ...d, page: Math.max(d.page - 1, 0) }));
        break;
      case "next":
        patch((d) => ({ ...d, page: Math.min(d.page + 1, Math.max(d.pages.length - 1, 0)) }));
        break;
      case "cut":
      case "copy":
      case "paste":
        editLeaf(id === "cut" ? "Cut" : id === "copy" ? "Copy" : "Paste");
        break;
      case "table":
        p.notice("Table", "Table is not available yet.");
        break;
      default:
        p.notice("More", "More is not available yet.");
    }
  };

  // ---- keys ----
  /** Tab: the next box (the form's fields), or the next field of the cash-flow dialog; false at the ends, so the browser's Tab goes on. */
  const tabKey = (back: boolean): boolean => {
    const c = cashRef.current;
    if (c) {
      const ts = c.spec.fields.filter((x): x is Extract<typeof x, { t: "text" }> => x.t === "text");
      if (!ts.length) return false;
      const at = ts.findIndex((x) => x.id === c.focus);
      setCash({ ...c, focus: ts[(at + (back ? -1 : 1) + ts.length) % ts.length]!.id, fresh: true });
      return true;
    }
    const pg = docRef.current.pages[docRef.current.page];
    if (!pg || menu || formatOpen) return false;
    const bs = boxesOf(pg.type, docRef.current.settings);
    const i = bs.findIndex((b) => b.id === pg.focus);
    if (i < 0 || (back ? i === 0 : i === bs.length - 1)) return false;
    move(back ? -1 : 1);
    return true;
  };
  const key = (a: Act): boolean => {
    if (a.k === "tab") return tabKey(a.back ?? false);
    if (a.k === "selall") return true;
    if (propsRef.current.dialog) return true;
    // the opening list: EXE opens the type the arrows have lit
    if (listing) {
      if (a.k === "exe" && pressed) choose(pressed);
      return true;
    }
    const c = cashRef.current;
    if (c) {
      const f = c.focus;
      const edit = (e: FieldEdit) => {
        if (!f) return;
        const r = editField(c.values[f] ?? "", c.caret, c.fresh, e);
        setCash({ ...c, values: { ...c.values, [f]: r.text }, caret: r.caret, fresh: false });
      };
      if (a.k === "text") edit({ ins: a.t });
      else if (a.k === "back") edit({ op: "back" });
      else if (a.k === "caret") edit({ op: a.m });
      else if (a.k === "exe") cashButton("OK");
      return true;
    }
    if (menu || formatOpen) return true;
    const pg = docRef.current.pages[docRef.current.page];
    if (!pg) return true;
    switch (a.k) {
      case "text": {
        const ch = a.t === "−" ? "-" : a.t;
        if (ch.length === 1 && ALLOWED.test(ch) && pg.focus !== "Cash") setValue({ ins: ch === "ᴇ" ? "e" : ch });
        break;
      }
      case "back":
        setValue({ op: "back" });
        break;
      case "caret":
        if (pg.focus !== "Cash") setValue({ op: a.m });
        break;
      case "exe":
        move(1);
        break;
      case "copy":
        clip.current = pg.focus ? (pg.values[pg.focus] ?? "") : "";
        break;
      case "paste":
        if (clip.current) setValue({ ins: clip.current });
        break;
      default:
        break;
    }
    return true;
  };
  const cursor = (dir: "left" | "right" | "up" | "down"): boolean => {
    if (propsRef.current.dialog || formatOpen) return true;
    if (cashRef.current) {
      if (dir === "left" || dir === "right") key({ k: "caret", m: dir });
      return true;
    }
    if (listing) {
      if (dir === "up" || dir === "down") {
        const at = FIN_TYPES.findIndex((t) => t.name === pressed);
        setPressed(FIN_TYPES[Math.min(FIN_TYPES.length - 1, Math.max(0, at + (dir === "down" ? 1 : -1)))]!.name);
      }
      return true;
    }
    if (dir === "up") move(-1);
    else if (dir === "down") move(1);
    else if (!menu) key({ k: "caret", m: dir });
    return true;
  };
  const esc = (): boolean => {
    if (cashRef.current) {
      cashButton("Cancel");
      return true;
    }
    if (formatOpen) {
      setFormatOpen(false);
      return true;
    }
    if (menu) {
      setMenu(null);
      return true;
    }
    return false;
  };
  p.handle.current = { key, cursor, esc, gear: () => setMenu((m) => (m === "gear" ? null : "gear")) };

  // ---- view ----
  const viewH = (kb ? bottom : tabTop(page?.tab ?? null, listing)) - VIEW_TOP;
  const rowsOf = page ? activeFields(page.type, settings) : [];
  const extra = page?.type === "Day Count" ? 2 : 0;
  const contentH = ROW0 - VIEW_TOP + (rowsOf.length + extra) * ROW + 4;
  const overflow = !!page && contentH > viewH;
  const maxScroll = Math.max(0, contentH - viewH);
  const scroll = Math.min(page?.scroll ?? 0, maxScroll);

  // keep the focused box in view
  const focusRow = page ? rowIndexOf(page.type, settings, page.focus) : -1;
  useLayoutEffect(() => {
    if (!page || focusRow < 0 || !overflow) return;
    const top = ROW0 - VIEW_TOP + focusRow * ROW;
    const s = page.scroll;
    const want = top < s ? top - 4 : top + ROW > s + viewH ? top + ROW - viewH + 4 : s;
    const clamped = Math.min(Math.max(want, 0), maxScroll);
    if (clamped !== s) patchPage((pg) => ({ ...pg, scroll: clamped }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page?.focus, overflow, viewH, maxScroll]);

  const status = page ? statusSlots(page.type, settings) : [];
  const solveShown = !!focusBox && focusBox.field.kind === "calc";
  const { row: titleRow, left: dropLeft } = useTitleDrop(menu);
  const hasPrev = doc.page > 0 && !listing;
  const hasNext = doc.page < doc.pages.length - 1;

  return (
    <div data-classpad-screen data-financial className="relative select-none overflow-hidden bg-classpadScreen" style={{ width: SCREEN_W, height: SCREEN_H }}>
      {/* menu bar */}
      <div className="absolute left-0 top-0 z-[25] border-b border-classpadBarLine bg-classpadBar" style={{ width: SCREEN_W, height: MENU_H }}>
        <button type="button" aria-label="Settings" className="absolute" style={{ left: 8, top: 3, ...(menu === "gear" ? { ...selStyle, left: 3, top: 0, width: 35, height: 26, display: "flex", alignItems: "center", justifyContent: "center" } : {}) }} onClick={() => setMenu(menu === "gear" ? null : "gear")}>
          <GearIcon />
        </button>
        <MenuTitles rowRef={titleRow} ids={BAR.map((b) => b.id)} open={menu} onToggle={(id) => setMenu(menu === id ? null : id)} />
        <span className="absolute" style={{ left: 294, top: 2 }}>
          <CloseBox dim />
        </span>
      </div>

      {/* toolbar */}
      <div className="absolute left-0 overflow-hidden" style={{ top: TOOLBAR_Y, width: SCREEN_W, height: TOOLBAR_H }}>
        <ToolFaces
          zones={FIN_TOOLBAR_ZONES.map(([id, x, w]) => [id, x, w] as const)}
          lit={[...(hasPrev ? [0] : []), ...(hasNext ? [1] : [])]}
          dim={[...(hasPrev ? [] : [0]), ...(hasNext ? [] : [1])]}
        />
        {FIN_TOOLBAR_ZONES.map(([id, x, w]) => (
          <button key={id} type="button" aria-label={id} className="absolute top-0" style={{ left: x, width: w, height: TOOLBAR_H }} onClick={() => toolbar(id)} />
        ))}
      </div>

      {/* the window */}
      <div className="absolute bg-classpadScreen" style={{ left: WINDOW_X, top: WINDOW_Y, width: WINDOW_W, height: bottom - WINDOW_Y, border: frame }} />
      {listing ? (
        <ListView onChoose={choose} pressed={pressed} setPressed={setPressed} />
      ) : (
        <FormView
          page={page!}
          settings={settings}
          lists={doc.lists}
          viewH={viewH}
          overflow={overflow}
          scroll={scroll}
          onScroll={(s) => patchPage((pg) => ({ ...pg, scroll: Math.min(Math.max(s, 0), maxScroll) }))}
          caret={page ? caretOf(page) : undefined}
          onFocus={tapBox}
          onSolve={solveFor}
          onCash={openCash}
        />
      )}

      {/* tabs and their pane */}
      {!kb && (
        <Tabs
          page={page}
          listing={listing}
          settings={settings}
          focusKey={page?.focus ?? null}
          fmtSel={fmtSel}
          setFmtSel={setFmtSel}
          onTab={(t) => page && patchPage((pg) => ({ ...pg, tab: pg.tab === t ? null : t }))}
          onSetting={(k, v) => patch((d) => ({ ...d, settings: { ...d.settings, [k]: typeof d.settings[k] === "number" ? Number(v) : v } }))}
        />
      )}

      {kb && (
        <div className="absolute left-0" style={{ top: KB_Y, width: SCREEN_W, height: STATUS_Y - KB_Y }}>
          {p.keyboard}
        </div>
      )}

      {/* status bar */}
      <div className="absolute left-0 bg-classpadScreen" style={{ top: STATUS_Y, width: SCREEN_W, height: STATUS_H }}>
        <div className="absolute left-0 top-0 h-px w-full bg-classpadBarLine" />
        <div className="absolute left-0 w-full bg-classpadFrame opacity-80" style={{ top: 4, height: 1 }} />
        <StatusRow>
          {solveShown && (
            <StatusButton ariaLabel="Solve" onClick={() => focusBox && solveFor(focusBox.field.key)}>
              <SkinText role="status">Solve</SkinText>
            </StatusButton>
          )}
          {status.map((t, i) => (t ? <SkinText key={i} role="status">{t}</SkinText> : null))}
        </StatusRow>
        <span className="absolute" style={{ left: 270, top: 9, width: 1, height: 21, background: C.classpadKeyHi2 }} />
        <span className="absolute" style={{ left: 272, top: 9, width: 1, height: 21, background: C.classpadKeyHi2 }} />
        <span className="absolute" style={{ left: 270, top: 9, width: 3, height: 1, background: C.classpadDim }} />
      </div>

      {menu && <DropMenu key={menu} nodes={MENUS[menu]} left={dropLeft} disabled={(pp) => menu === "gear" && pp[0] === "Close"} onPick={(pp) => onPick(menu, pp)} onClose={() => setMenu(null)} />}
      {formatOpen && (
        <FinancialFormatDialog
          initial={settings}
          bottom={bottom}
          onSet={(s) => {
            setFormatOpen(false);
            patch((d) => ({ ...d, settings: s }));
          }}
          onCancel={() => setFormatOpen(false)}
        />
      )}
      {cash && <DialogView d={cash} bottom={bottom} onChange={cashChange} onFocus={(id, caret) => setCash((c) => (c ? (caret === undefined ? { ...c, focus: id, fresh: true } : { ...c, focus: id, fresh: false, caret }) : c))} onButton={cashButton} />}
      {p.dialog && <DialogView d={p.dialog} bottom={bottom} onChange={p.onDialogChange} onFocus={p.onDialogFocus} onButton={p.onDialogButton} />}
    </div>
  );
}

/** The row (0-based, headings counted) a box sits on. */
function rowIndexOf(type: string, s: FinSettings, id: string | null): number {
  if (!id) return -1;
  const fs = activeFields(type, s);
  return fs.findIndex((f) => f.key === id || id.startsWith(`${f.key}.`));
}

// ---------------------------------------------------------------------------------------------------- the opening list

function ListView({ onChoose, pressed, setPressed }: { onChoose: (type: string) => void; pressed: string | null; setPressed: (t: string | null) => void }) {
  return (
    <>
      <span className="absolute" style={{ left: 15, top: 75 }}>
        <SkinText role="menu" colour="text-classpadCurve1">Financial</SkinText>
      </span>
      {FIN_TYPES.map((t, i) => (
        <button
          key={t.name}
          type="button"
          className="absolute flex items-center text-left"
          style={{ left: 19, top: 106 + i * 20, height: 20, paddingLeft: 6, paddingRight: 6, ...(pressed === t.name ? { background: C.classpadUiInk } : {}) }}
          onPointerDown={() => setPressed(t.name)}
          onPointerUp={() => setPressed(null)}
          onPointerLeave={() => setPressed(null)}
          onClick={() => onChoose(t.name)}
        >
          <SkinText role="menu" colour={pressed === t.name ? "text-classpadScreen" : undefined}>{t.name}</SkinText>
        </button>
      ))}
    </>
  );
}

// ---------------------------------------------------------------------------------------------------- the form

const bevel: CSSProperties = {
  border: `1px solid ${C.classpadSep}`,
  padding: 0,
};

function CalcButton({ label, id, onClick, left = 14, top, width, pressedLook }: { label: string; id?: string; onClick: () => void; left?: number; top: number; width?: number; pressedLook?: boolean }) {
  return (
    <button type="button" data-calc={id ?? label} aria-label={label} onClick={onClick} className="absolute flex items-center justify-center bg-classpadScreen active:translate-y-px" style={{ left, top, height: 25, width, ...bevel }}>
      <span className="flex h-full w-full items-center justify-center" style={{ border: `2px solid ${C.classpadFrame}`, background: C.classpadKey, boxShadow: `inset 1px 1px 0 ${C.classpadKeyHi2}, inset -1px -1px 0 ${pressedLook ? C.classpadKeyHi : C.classpadKeyLo2}`, padding: "0 9px" }}>
        <SkinText role="menu">{label}</SkinText>
      </span>
    </button>
  );
}

function Box({ id, page, caret, left, width, onFocus, top, placeholder }: { id: string; page: FinPage; caret?: number; left: number; width: number; onFocus: (id: string, caret?: number) => void; top: number; placeholder?: string }) {
  const text = page.values[id] ?? "";
  const shown = text || placeholder || "";
  const focused = page.focus === id;
  const sel = focused && page.fresh && text !== "";
  return (
    <div data-box={id} onClick={(e) => (focused && !page.fresh ? onFocus(id, caretFromClick(e, "key", text)) : onFocus(id))} className="absolute flex items-center overflow-hidden bg-classpadScreen" style={{ left, top, width, height: BOX_H, border: frame, paddingLeft: 3 }}>
      <FieldText text={shown} caret={focused && !page.fresh ? (text ? caretAt(text, caret, false) : shown.length) : null} selected={sel} selStyle={{ background: C.classpadActive }} colour={sel ? "text-classpadScreen" : undefined} />
    </div>
  );
}

function FormView({
  page, caret, settings, lists, viewH, overflow, scroll, onScroll, onFocus, onSolve, onCash,
}: {
  page: FinPage;
  caret?: number;
  settings: FinSettings;
  lists: Record<string, string>;
  viewH: number;
  overflow: boolean;
  scroll: number;
  onScroll: (s: number) => void;
  onFocus: (id: string, caret?: number) => void;
  onSolve: (key: string) => void;
  onCash: () => void;
}) {
  const fields = activeFields(page.type, settings);
  const bw = overflow ? BOX_W_SCROLL : BOX_W;
  const y0 = ROW0 - VIEW_TOP; // first row, inside the clipped view
  const rows: ReactNode[] = [];
  let n = 0;
  const order = settings.dateFormat === "DD/MM/YYYY" ? (["d", "m", "y"] as const) : settings.dateFormat === "YYYY/MM/DD" ? (["y", "m", "d"] as const) : (["m", "d", "y"] as const);
  for (const f of fields) {
    const top = y0 + n * ROW;
    n++;
    if (f.kind === "heading") {
      rows.push(
        <span key={f.key} className="absolute flex items-center" style={{ left: 14, top, height: BOX_H }}>
          <SkinText role="menu">{f.label}</SkinText>
        </span>,
      );
      continue;
    }
    const label = f.kind === "calc" ? <CalcButton key={`${f.key}b`} label={f.label} id={f.key} top={top} onClick={() => onSolve(f.key)} /> : (
      <span key={`${f.key}l`} className="absolute flex items-center" style={{ left: 14, top, height: BOX_H }}>
        <SkinText role="menu">{f.label}</SkinText>
      </span>
    );
    rows.push(label);
    if (f.kind === "date") {
      const w = { m: 40, d: 40, y: 98 };
      let x = BOX_X;
      for (const part of order) {
        rows.push(<Box key={`${f.key}.${part}`} id={`${f.key}.${part}`} page={page} caret={caret} left={x} top={top} width={w[part]} onFocus={onFocus} />);
        x += w[part] + 4;
      }
    } else if (f.kind === "list") {
      const entries = listEntries(lists[page.values[f.key] ?? ""]).length;
      rows.push(
        <button key={f.key} type="button" aria-label="Cash list" onClick={onCash} className="absolute flex items-center justify-between bg-classpadScreen" style={{ left: BOX_X, top, width: bw, height: BOX_H, border: frame, paddingLeft: 5, paddingRight: 6 }}>
          <SkinText role="menu">{page.values[f.key] ? `${entries} entries` : "<empty>"}</SkinText>
          <svg width="9" height="8" viewBox="0 0 9 8" aria-hidden className="fill-classpadInk">
            <path d="M0 0 H9 L4.5 8Z" />
          </svg>
        </button>,
      );
    } else {
      rows.push(<Box key={f.key} id={f.key} page={page} caret={caret} left={BOX_X} top={top} width={bw} onFocus={onFocus} />);
    }
  }
  if (page.type === "Day Count") {
    rows.push(
      <CalcButton key="d2b" label="d2 = d1+Days" left={14} width={150} top={y0 + n * ROW + 1} onClick={() => onSolve("d2")} />,
      <CalcButton key="d1b" label="d1 = d2-Days" left={14} width={150} top={y0 + (n + 1) * ROW + 1} onClick={() => onSolve("d1")} />,
    );
  }
  return (
    <>
      <div className="absolute overflow-hidden" style={{ left: WINDOW_X + 1, top: VIEW_TOP, width: overflow ? SCROLL_X - WINDOW_X - 1 : WINDOW_W - 2, height: viewH }}>
        {/* rows are placed in screen x; the inner layer starts at screen x 0 */}
        <div className="absolute" style={{ left: -(WINDOW_X + 1), top: -scroll, width: SCREEN_W, height: 1 }}>
          <span className="absolute" style={{ left: 15, top: 5 }}>
            <SkinText role="menu" colour="text-classpadCurve1">{page.type}</SkinText>
          </span>
          {rows}
        </div>
      </div>
      {overflow && (
        <div className="absolute" style={{ left: SCROLL_X, top: VIEW_TOP, width: 21, height: viewH }}>
          <div className="absolute bg-classpadTrack" style={{ left: 0, top: 26, width: 21, height: viewH - 52 }} />
          <button type="button" aria-label="Scroll up" className="absolute left-0 top-[2px]" onClick={() => onScroll(scroll - ROW)}>
            <ScrollUp />
          </button>
          <button type="button" aria-label="Scroll down" className="absolute left-0" style={{ bottom: 2 }} onClick={() => onScroll(scroll + ROW)}>
            <ScrollDown />
          </button>
        </div>
      )}
    </>
  );
}

// ---------------------------------------------------------------------------------------------------- tabs and panes

function Tabs({
  page, listing, settings, focusKey, fmtSel, setFmtSel, onTab, onSetting,
}: {
  page: FinPage | undefined;
  listing: boolean;
  settings: FinSettings;
  focusKey: string | null;
  fmtSel: string | null;
  setFmtSel: (k: string | null) => void;
  onTab: (t: "help" | "format") => void;
  onSetting: (k: keyof FinSettings, v: string) => void;
}) {
  const open = listing ? null : page!.tab;
  const top = tabTop(open ?? null, listing);
  const active = open ?? "help";
  const tab = (id: "help" | "format", label: string, x: number, w: number) => {
    const on = active === id;
    return (
      <button
        key={id}
        type="button"
        aria-label={label}
        disabled={listing}
        onClick={() => onTab(id)}
        className="absolute flex items-center justify-center"
        style={{ left: x, top, width: w, height: TAB_H + (on && open ? 1 : 0), border: frame, borderBottom: on && open ? "none" : frame, borderRadius: "7px 7px 0 0", background: on ? C.classpadScreen : C.classpadBar, boxShadow: on ? undefined : `inset 2px 2px 0 ${C.classpadKeyHi2}`, zIndex: 3, cursor: listing ? "default" : "pointer" }}
      >
        <SkinText role="tab">{open === id ? `▼${label}` : label}</SkinText>
      </button>
    );
  };
  return (
    <>
      {open && <div className="absolute z-[2]" style={{ left: WINDOW_X + 1, top: top + TAB_H, width: WINDOW_W - 2, height: STATUS_Y - 2 - top - TAB_H, border: frame }} />}
      {tab("help", "Help", 4, 59)}
      {tab("format", "Format", 62, 58)}
      {open === "help" && page && (
        <div className="absolute z-[3]" style={{ left: 7, top: top + TAB_H, width: 304 }}>
          <SkinText role="menu" className="!whitespace-normal">{finHelp(page.type, focusKey ? focusKey.split(".")[0]! : "")}</SkinText>
        </div>
      )}
      {open === "format" && page && (
        <>
          {(FORMAT_ORDER[page.type] ?? []).map((k, i) => (
            <div key={k} className="absolute" style={{ left: 0, top: 0, zIndex: fmtSel === k ? 8 : 4 }}>
              <FormatSelect k={k} value={String(settings[k])} left={13} width={289} top={top + TAB_H + 2 + i * 55} open={fmtSel === k} onOpen={() => setFmtSel(fmtSel === k ? null : k)} onPick={(v) => { setFmtSel(null); onSetting(k, v); }} />
            </div>
          ))}
        </>
      )}
    </>
  );
}

