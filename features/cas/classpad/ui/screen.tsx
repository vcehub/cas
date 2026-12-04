// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
"use client";
import { useLayoutEffect, useRef, type MouseEvent as ReactMouseEvent, type ReactNode, type RefObject } from "react";
import { classpadColors as C } from "@/shared/lib/tokens";
import { MathView, cursorAtPoint, followDrag } from "../../math/render";
import { selection as editSelection, type EditState } from "../../math/editor";
import type { Cursor } from "../../math/cursor";
import type { ClassPadSettings } from "../engine";
import type { ClassPadDoc, Entry, StatusField } from "../state/doc";
import { CloseBox, GearIcon, ScrollDown, ScrollUp } from "../skin/icons/chrome";
import { ToolFace } from "../skin/icons/ToolFaces";
import type { GlyphId } from "../skin/icons/glyphs";
import { roleStyle, SkinText } from "../skin/SkinText";
import {
  KB_H, KB_Y, MENU_H, SCREEN_H, SCREEN_W, SCROLL_W, SCROLL_X, STATUS_H, STATUS_Y,
  TOOLBAR, TOOLBAR_H, TOOLBAR_Y, WINDOW_W, WINDOW_X, WINDOW_Y,
} from "../skin/metrics";
import { MenuTitles, StatusButton, StatusRow, useTitleDrop } from "./bar-text";
import { DialogView, type DialogState } from "./dialog";
import { DropMenu, selStyle } from "./menu";
import type { MenuNode } from "./menu-tree";

export type MenuId = "gear" | "Edit" | "Action" | "Interactive";
export type ToolPopup = "base" | "apps" | null;

/** Menu bar titles, left to right. */
const TITLES = ["Edit", "Action", "Interactive"] as const;

const mathStyle = roleStyle("math");
const BASES = ["Bin", "Oct", "Dec", "Hex"] as const;
const APPS = ["Graph", "Graph Editor", "3D Graph", "3D Editor", "Geometry", "Spreadsheet", "Conics", "Conics Editor", "Stat Editor", "DiffEq Editor", "Financial", "Probability", "Numeric Solver", "Sequence", "Verify"];

export function DeviceScreen({
  doc, editingId, selectedId, menus, menuOpen, dialog, popup, keyboard,
  lower, swapped, onCloseWork, isDisabled, onMenu, onPick, onToolbar, onPopupPick, onStatus, onPickEntry, onPickResult, onPickEdit, onSelectEdit,
  onDialogChange, onDialogFocus, onDialogButton,
}: {
  doc: ClassPadDoc;
  editingId: string | null;
  selectedId: string | null;
  menus: Record<MenuId, MenuNode[]>;
  menuOpen: MenuId | null;
  dialog: DialogState | null;
  popup: ToolPopup;
  keyboard: ReactNode;
  /** A graph window in the lower half: the work area takes the upper half. */
  lower?: ReactNode;
  /** The graph window is above and the work area below. */
  swapped?: boolean;
  /** The close box, when two windows share the screen. */
  onCloseWork?: () => void;
  isDisabled: (menu: MenuId, path: string[]) => boolean;
  onMenu: (m: MenuId | null) => void;
  onPick: (menu: MenuId, path: string[]) => void;
  onToolbar: (id: string) => void;
  onPopupPick: (kind: "base" | "apps", item: string) => void;
  onStatus: (f: StatusField) => void;
  onPickEntry: (id: string) => void;
  onPickResult: (id: string) => void;
  onPickEdit: (c: Cursor) => void;
  onSelectEdit: (from: Cursor, to: Cursor) => void;
  onDialogChange: (id: string, v: string) => void;
  onDialogFocus: (id: string, caret?: number) => void;
  onDialogButton: (b: string) => void;
}) {
  const shown = doc.keyboard;
  const winH = lower ? 211 : (shown ? KB_Y : STATUS_Y) - WINDOW_Y;
  const { row: titleRow, left: drop } = useTitleDrop(menuOpen);
  return (
    <div data-classpad-screen className="relative select-none overflow-hidden bg-classpadScreen" style={{ width: SCREEN_W, height: SCREEN_H }}>
      <MenuBar rowRef={titleRow} open={menuOpen} onMenu={onMenu} onClose={lower ? onCloseWork : undefined} />
      <Toolbar onToolbar={onToolbar} />
      <WorkArea doc={doc} height={winH} editingId={editingId} selectedId={selectedId} onPickEntry={onPickEntry} onPickResult={onPickResult} onPickEdit={onPickEdit} onSelectEdit={onSelectEdit} active={!!lower} top={lower && swapped ? 285 : undefined} />
      {lower && !shown && (
        <div data-lower-graph data-pane="graph" className="absolute" style={{ left: 3, top: swapped ? 69 : 285, width: 314, height: 211, border: `1px solid ${C.classpadFrame}`, background: C.classpadScreen }}>
          {lower}
        </div>
      )}
      {shown && (
        <div className="absolute left-0" style={{ top: KB_Y, width: SCREEN_W, height: KB_H }}>
          {keyboard}
        </div>
      )}
      <StatusBar settings={doc.settings} onStatus={onStatus} />
      {popup && <ToolPopupView kind={popup} onPick={onPopupPick} onClose={() => onToolbar("popup-close")} />}
      {menuOpen && (
        <DropMenu key={menuOpen} nodes={menus[menuOpen]} left={drop} disabled={(p) => isDisabled(menuOpen, p)} onPick={(p) => onPick(menuOpen, p)} onClose={() => onMenu(null)} />
      )}
      {dialog && <DialogView d={dialog} bottom={shown ? KB_Y - 1 : STATUS_Y} onChange={onDialogChange} onFocus={onDialogFocus} onButton={onDialogButton} />}
    </div>
  );
}

function MenuBar({ rowRef, open, onMenu, onClose }: { rowRef: RefObject<HTMLDivElement | null>; open: MenuId | null; onMenu: (m: MenuId | null) => void; onClose?: () => void }) {
  return (
    <div className="absolute left-0 top-0 z-[25] border-b border-classpadBarLine bg-classpadBar" style={{ width: SCREEN_W, height: MENU_H }}>
      <button type="button" aria-label="Settings" className="absolute" style={{ left: 8, top: 3, ...(open === "gear" ? { ...selStyle, left: 3, top: 0, width: 35, height: 26, display: "flex", alignItems: "center", justifyContent: "center" } : {}) }} onClick={() => onMenu(open === "gear" ? null : "gear")}>
        <GearIcon />
      </button>
      <MenuTitles rowRef={rowRef} ids={TITLES} open={open} onToggle={(id) => onMenu(open === id ? null : id)} />
      {onClose ? (
        <button type="button" aria-label="Close" className="absolute" style={{ left: 294, top: 2 }} onClick={onClose}>
          <CloseBox />
        </button>
      ) : (
        <span className="absolute" style={{ left: 294, top: 2 }}>
          <CloseBox dim />
        </span>
      )}
    </div>
  );
}

const MAIN_GLYPH: Record<string, GlyphId> = {
  "tb-decfrac": "fracdec", "tb-hand": "runone", "tb-intret": "enter", "tb-simp": "simp", "tb-intpen": "base10",
  "tb-drop1": "dropdown", "tb-graph": "graph", "tb-drop2": "dropdown", "tb-next": "next",
};

function Toolbar({ onToolbar }: { onToolbar: (id: string) => void }) {
  return (
    <div className="absolute left-0" style={{ top: TOOLBAR_Y, width: SCREEN_W, height: TOOLBAR_H }}>
      <span className="absolute left-0 top-0 bg-classpadBar" style={{ width: SCREEN_W, height: TOOLBAR_H }} />
      {TOOLBAR.map((b) => (
        <button key={b.id} type="button" aria-label={b.id} className="absolute top-0 active:translate-y-px" style={{ left: b.x, width: b.w, height: TOOLBAR_H }} onClick={() => onToolbar(b.id)}>
          <ToolFace glyph={MAIN_GLYPH[b.id] ?? null} w={b.w} dim={b.id === "tb-next"} />
        </button>
      ))}
    </div>
  );
}

/** The two toolbar drop-downs: number bases, and the application palette. */
function ToolPopupView({ kind, onPick, onClose }: { kind: "base" | "apps"; onPick: (k: "base" | "apps", item: string) => void; onClose: () => void }) {
  const border = `1px solid ${C.classpadFrame}`;
  return (
    <>
      <div className="absolute inset-0 z-10" onPointerDown={onClose} />
      {kind === "base" ? (
        <div className="absolute z-20 bg-classpadScreen" style={{ left: 206, top: 64, width: 62, border, boxShadow: `2px 2px 2px ${C.classpadShadow}` }}>
          {BASES.map((b) => (
            <button key={b} type="button" className="block w-full text-left" style={{ height: 24, paddingLeft: 6 }} onClick={() => onPick("base", b)}>
              <SkinText role="menu">{b}</SkinText>
            </button>
          ))}
        </div>
      ) : (
        <div className="absolute z-20 grid grid-cols-3 bg-classpadScreen" style={{ left: 160, top: 64, width: 156, border, boxShadow: `2px 2px 2px ${C.classpadShadow}` }}>
          {APPS.map((a) => (
            <button key={a} type="button" title={a} className="flex items-center justify-center overflow-hidden" style={{ height: 36, border: `1px solid ${C.classpadSep}` }} onClick={() => onPick("apps", a)}>
              <SkinText role="keysmall" colour="text-classpadInk">{a.split(" ")[0]}</SkinText>
            </button>
          ))}
        </div>
      )}
    </>
  );
}

/** The empty-box cursor on a blank line. */
function EmptyBox() {
  return <span className="inline-block border border-classpadInk" style={{ width: 8, height: 12, marginLeft: 1 }} />;
}

const toBase = (text: string, base: ClassPadDoc["base"]): string | null => {
  if (!base || base === "Dec" || !/^-?\d+$/.test(text)) return null;
  const n = BigInt(text);
  const neg = n < 0n;
  const m = neg ? -n : n;
  const s = base === "Bin" ? "0b" + m.toString(2) : base === "Oct" ? "0o" + m.toString(8) : "0x" + m.toString(16).toUpperCase();
  return (neg ? "-" : "") + s;
};

/** The edit line, with dragging to select by mouse and by touch. */
function EditLine({ edit, onPickEdit, onSelectEdit, tint }: { edit: EditState; onPickEdit: (c: Cursor) => void; onSelectEdit: (a: Cursor, b: Cursor) => void; tint: boolean }) {
  const wrap = useRef<HTMLSpanElement>(null);
  const from = useRef<Cursor | null>(null);
  const box = () => wrap.current?.firstElementChild as HTMLElement | null;
  const at = (t: { clientX: number; clientY: number }) => {
    const b = box();
    return b ? cursorAtPoint(b, edit.row, t.clientX, t.clientY) : null;
  };
  return (
    <span
      ref={wrap}
      data-edit-line=""
      // the device's own highlight and caret instead of the handheld's the shared renderer paints
      className="inline-flex [&_.bg-casHistorySelect]:!bg-classpadSel [&_[data-cas-caret]]:!bg-classpadInk"
      style={{ touchAction: "none" }}
      onTouchStart={(e) => {
        const t = e.touches[0];
        const c = t && at(t);
        if (c) {
          from.current = c;
          onPickEdit(c);
        }
      }}
      onTouchMove={(e) => {
        const t = e.touches[0];
        const c = t && at(t);
        if (c && from.current) onSelectEdit(from.current, c);
      }}
      onTouchEnd={() => (from.current = null)}
    >
      <MathView
        row={edit.row}
        cursor={edit.cursor}
        selection={editSelection(edit)}
        onPick={onPickEdit}
        onSelect={onSelectEdit}
        onDoubleClick={() => onSelectEdit({ path: [], index: 0 }, { path: [], index: edit.row.length })}
        className={tint ? "bg-classpadSel/30" : ""}
      />
    </span>
  );
}

/** A press on the line's empty stretch (right of the maths, or between its rows) places the cursor by x, and a drag from there selects. */
function pressOnLine(e: ReactMouseEvent<HTMLDivElement>, edit: EditState, onPickEdit: (c: Cursor) => void, onSelectEdit: (a: Cursor, b: Cursor) => void) {
  if (e.button !== 0 || (e.target as Element).closest("[data-i]")) return;
  const box = e.currentTarget.querySelector<HTMLElement>("[data-edit-line]")?.firstElementChild as HTMLElement | null | undefined;
  if (!box) return;
  e.preventDefault();
  const c = cursorAtPoint(box, edit.row, e.clientX, e.clientY);
  onPickEdit(c);
  followDrag(box, edit.row, c, onSelectEdit);
}

export function WorkArea({
  doc, height, editingId, selectedId, onPickEntry, onPickResult, onPickEdit, onSelectEdit, active, top,
}: {
  doc: ClassPadDoc;
  height: number;
  /** The blue frame of the pane that has the focus, when another window shares the screen. */
  active?: boolean;
  /** Where the window starts when it is not at the top (the two windows swapped). */
  top?: number;
  editingId: string | null;
  selectedId: string | null;
  onPickEntry: (id: string) => void;
  onPickResult: (id: string) => void;
  onPickEdit: (c: Cursor) => void;
  onSelectEdit: (a: Cursor, b: Cursor) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  // Where the pointer went down on an earlier line, so the cursor lands there once that line is the edit line.
  const pending = useRef<{ x: number; y: number; down: boolean } | null>(null);
  const startEdit = (id: string, e: ReactMouseEvent) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const p = { x: e.clientX, y: e.clientY, down: true };
    pending.current = p;
    window.addEventListener("mouseup", () => (p.down = false), { once: true });
    onPickEntry(id);
  };
  useLayoutEffect(() => {
    const p = pending.current;
    if (!p || !editingId) return;
    pending.current = null;
    const el = box.current?.querySelector<HTMLElement>("[data-edit-line]")?.firstElementChild as HTMLElement | null | undefined;
    if (!el) return;
    const c = cursorAtPoint(el, doc.edit.row, p.x, p.y);
    onPickEdit(c);
    if (p.down) followDrag(el, doc.edit.row, c, onSelectEdit);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editingId]);
  // The newest line is in view after EXE and while typing; a selected answer or an earlier line being edited is kept in view where it is.
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const target = editingId ? el.querySelector("[data-edit-line]")?.parentElement : selectedId ? el.querySelector(`[data-result][data-entry="${selectedId}"]`) : null;
    if (!target) {
      el.scrollTop = el.scrollHeight;
      return;
    }
    const r = target.getBoundingClientRect();
    const b = el.getBoundingClientRect();
    const k = b.height / el.clientHeight || 1;
    if (r.top < b.top) el.scrollTop -= (b.top - r.top) / k;
    else if (r.bottom > b.bottom) el.scrollTop += (r.bottom - b.bottom) / k;
  }, [doc.history.length, doc.edit.row, editingId, selectedId, height, doc.keyboard]);
  const edit = doc.edit;
  const editLine = (
    <div data-entry-line="" className="flex items-center" style={{ minHeight: 24, paddingLeft: 4 }} onMouseDown={(e) => pressOnLine(e, edit, onPickEdit, onSelectEdit)}>
      {edit.row.length === 0 ? <EmptyBox /> : <EditLine edit={edit} onPickEdit={onPickEdit} onSelectEdit={onSelectEdit} tint={doc.lineMode} />}
    </div>
  );
  return (
    <div data-pane="main" className="absolute border border-classpadFrame bg-classpadScreen" style={{ left: WINDOW_X, top: top ?? WINDOW_Y, width: WINDOW_W, height: height - 1, boxShadow: active ? `0 0 0 3px ${C.classpadActive}` : undefined }}>
      <div ref={box} className="absolute left-0 top-0 [&::-webkit-scrollbar]:hidden" style={{ width: SCROLL_X - WINDOW_X - 1, height: height - 3, overflowX: "hidden", overflowY: "auto", scrollbarWidth: "none", touchAction: "pan-y", ...mathStyle }}>
        {doc.history.map((e) => (
          <EntryRows key={e.id} e={e} base={doc.base} editing={editingId === e.id ? edit : null} selected={selectedId === e.id} onStartEdit={startEdit} onPickResult={onPickResult} onPickEdit={onPickEdit} onSelectEdit={onSelectEdit} />
        ))}
        {editingId === null && editLine}
      </div>
      <Scroll height={height - 3} box={box} />
    </div>
  );
}

/** The work area's scroll bar: arrows step a line, a press on the track pages toward it. */
function Scroll({ height, box }: { height: number; box: RefObject<HTMLDivElement | null> }) {
  return (
    <div className="absolute" style={{ left: SCROLL_X - WINDOW_X - 1, top: 0, width: SCROLL_W, height }}>
      <div
        data-scroll-track=""
        className="absolute bg-classpadTrack"
        style={{ left: 0, top: 26, width: SCROLL_W, height: height - 53 }}
        onClick={(e) => {
          const el = box.current;
          if (!el) return;
          const r = e.currentTarget.getBoundingClientRect();
          const max = el.scrollHeight - el.clientHeight;
          const at = max > 0 ? el.scrollTop / max : 0;
          el.scrollBy({ top: (e.clientY - r.top) / r.height > at ? el.clientHeight - ROW_STEP : -(el.clientHeight - ROW_STEP) });
        }}
      />
      <button type="button" aria-label="Scroll up" className="absolute left-0 top-[2px]" onClick={() => box.current?.scrollBy({ top: -ROW_STEP })}>
        <ScrollUp />
      </button>
      <button type="button" aria-label="Scroll down" className="absolute left-0" style={{ bottom: 2 }} onClick={() => box.current?.scrollBy({ top: ROW_STEP })}>
        <ScrollDown />
      </button>
    </div>
  );
}

/** One tap on a scroll arrow: a row of the history. */
const ROW_STEP = 24;

function EntryRows({
  e, base, editing, selected, onStartEdit, onPickResult, onPickEdit, onSelectEdit,
}: {
  e: Entry;
  base: ClassPadDoc["base"];
  editing: EditState | null;
  selected: boolean;
  onStartEdit: (id: string, e: ReactMouseEvent) => void;
  onPickResult: (id: string) => void;
  onPickEdit: (c: Cursor) => void;
  onSelectEdit: (a: Cursor, b: Cursor) => void;
}) {
  const based = e.outputText ? toBase(e.outputText, base) : null;
  return (
    <div>
      <div
        data-entry-line=""
        className="flex items-center"
        style={{ minHeight: 24, paddingLeft: 4, ...(editing ? {} : { cursor: "text" }) }}
        onMouseDown={(ev) => (editing ? pressOnLine(ev, editing, onPickEdit, onSelectEdit) : onStartEdit(e.id, ev))}
      >
        {editing ? <EditLine edit={editing} onPickEdit={onPickEdit} onSelectEdit={onSelectEdit} tint={false} /> : <MathView row={e.input} />}
      </div>
      {e.error ? (
        <div className="text-right" style={{ padding: "0 2px 0 0", marginTop: -2 }}>
          <SkinText role="menu">{e.error.title}</SkinText>
        </div>
      ) : e.output ? (
        <div className="flex justify-end" style={{ padding: "0 2px 0 0", marginTop: -2 }}>
          <span data-result data-entry={e.id} className={selected ? "bg-classpadActive" : ""} onClick={() => onPickResult(e.id)}>
            {based ? <SkinText role="math">{based}</SkinText> : <MathView row={e.output} />}
          </span>
        </div>
      ) : null}
    </div>
  );
}

function StatusBar({ settings, onStatus }: { settings: ClassPadSettings; onStatus: (f: StatusField) => void }) {
  return (
    <div className="absolute left-0 bg-classpadScreen" style={{ top: STATUS_Y, width: SCREEN_W, height: STATUS_H }}>
      <div className="absolute left-0 top-0 h-px w-full bg-classpadBarLine" />
      <div className="absolute left-0 w-full bg-classpadFrame opacity-80" style={{ top: 4, height: 1 }} />
      <StatusRow>
        {(["algebra", "number", "complex", "angle"] as const).map((f) => (
          <StatusButton key={f} onClick={() => onStatus(f)}>
            <SkinText role="status">{settings[f]}</SkinText>
          </StatusButton>
        ))}
      </StatusRow>
    </div>
  );
}
