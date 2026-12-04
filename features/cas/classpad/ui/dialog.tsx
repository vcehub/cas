// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
"use client";
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { classpadColors as C } from "@/shared/lib/tokens";
import { ScrollDown, ScrollUp } from "../skin/icons/chrome";
import { SkinText } from "../skin/SkinText";
import { FIELD_FACE, PushButton, SelectBox, TickBox, TitleBar as Title, DIALOG_FRAME } from "./dialog-chrome";
import { caretAt, caretFromClick } from "./field-caret";
import { FieldText } from "./field-text";
import { DropMenu, selStyle } from "./menu";
import type { MenuNode } from "./menu-tree";

/** A dialog's contents, as data: fields in on-screen order. */
export type Field =
  | { t: "radio"; id: string; rows: { v: string; label: string }[][] }
  | { t: "text"; id: string; label: string; when?: (v: Values) => boolean; boxX?: number; boxW?: number; /** A bare row: label, colon, value, no frame. */ compact?: boolean }
  | { t: "select"; id: string; label: string; options: string[] }
  | { t: "check"; id: string; label: string; /** Place at this x, on the previous row. */ x?: number; same?: boolean }
  | { t: "heading"; label: string };

export type Values = Record<string, string>;

export type DialogSpec = {
  title: string;
  fields: Field[];
  buttons: string[];
  /** Hint line under the fields, by the focused field's id. */
  hints?: Record<string, string>;
  /** The fields scroll inside a fixed box (View Window). */
  scroll?: boolean;
  /** A strip of menus under the title: titles with their rows. */
  menus?: { title: string; nodes: MenuNode[] }[];
  onMenu?: (title: string, leaf: string) => void;
};

export type DialogState = {
  spec: DialogSpec;
  values: Values;
  focus: string | null;
  /** The focused field's text is selected: the next key replaces it. */
  fresh: boolean;
  /** Where the caret is in the focused field's text; the end when absent. */
  caret?: number;
  /** A text-only message in a small box. */
  message?: string;
  /** On a message box: send what it says to us. Drawn as a second button, never the one Enter or Esc presses. */
  tell?: () => void;
  onButton: (button: string, values: Values) => void;
};

const border = `1px solid ${C.classpadFrame}`;
export function DialogView({
  d,
  bottom,
  onChange,
  onFocus,
  onButton,
}: {
  d: DialogState;
  bottom: number;
  onChange: (id: string, v: string) => void;
  /** A tap on a field: with a caret index when the field already had the focus. */
  onFocus: (id: string, caret?: number) => void;
  onButton: (b: string) => void;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const scrollBox = useRef<HTMLDivElement>(null);
  // An open drop-down list in the dialog takes the arrows, Enter and Escape before anything behind it does.
  useEffect(() => {
    if (!open) return;
    const f = d.spec.fields.find((x) => x.t === "select" && x.id === open);
    const onKey = (e: KeyboardEvent) => {
      if (!["Escape", "Enter", "ArrowUp", "ArrowDown"].includes(e.key)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.key === "Escape" || e.key === "Enter") return setOpen(null);
      if (f?.t !== "select") return;
      const i = f.options.indexOf(d.values[f.id] ?? "");
      onChange(f.id, f.options[Math.min(f.options.length - 1, Math.max(0, i + (e.key === "ArrowDown" ? 1 : -1)))]!);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open, d.values, d.spec.fields, onChange]);
  const cancel = d.spec.buttons.includes("Cancel") ? "Cancel" : d.spec.buttons[d.spec.buttons.length - 1]!;
  if (d.message !== undefined) {
    return (
      <div className="absolute inset-0 z-30 flex items-center justify-center">
        <div role="dialog" aria-label={d.spec.title} className="relative bg-classpadScreen" style={{ width: 250, border: `1px solid ${C.classpadInk}`, boxShadow: `2px 2px 2px ${C.classpadShadow}` }}>
          <div style={{ height: 27, background: C.classpadTitle, paddingLeft: 8 }}>
            <SkinText role="menu" colour="text-classpadScreen">{d.spec.title}</SkinText>
          </div>
          <div className="px-[10px] py-[14px]">
            <SkinText role="menu" className="!whitespace-normal">{d.message}</SkinText>
          </div>
          <div className="flex justify-center gap-[10px] pb-[10px]">
            {d.spec.buttons.map((b) => (
              <PushButton key={b} label={b} w={76} onClick={() => onButton(b)} />
            ))}
            {d.tell && <PushButton label="Tell us" w={76} onClick={d.tell} />}
          </div>
        </div>
      </div>
    );
  }
  const tap = (id: string, text: string) => (e: MouseEvent<HTMLElement>) =>
    d.focus === id && !d.fresh ? onFocus(id, caretFromClick(e, "key", text)) : onFocus(id);
  const y0 = 36 + (d.spec.menus ? 28 : 0);
  let y = y0;
  const rows: ReactNode[] = [];
  d.spec.fields.forEach((f, i) => {
    if (f.t === "radio") {
      for (const r of f.rows) {
        r.forEach((o, j) => {
          const on = d.values[f.id] === o.v;
          rows.push(
            <button key={`${i}${o.v}`} type="button" data-dialog-label={o.label} data-dialog-kind="radio" onClick={() => onChange(f.id, o.v)} className="absolute flex items-center text-left" style={{ left: 14 + j * (r.length > 1 ? 130 : 0), top: y, height: 29, width: 120 }}>
              <span className="shrink-0 rounded-pill" style={{ width: 18, height: 18, marginRight: 5, border: `1px solid ${C.classpadTickEdge}`, background: on ? C.classpadSel : C.classpadKeyHalf, boxShadow: on ? `inset 0 0 0 1px ${C.classpadSelGlow}` : `inset 0 0 0 1px ${C.classpadField}` }} />
              <SkinText role="menu" shadow>{o.label}</SkinText>
            </button>,
          );
        });
        y += 29;
      }
      y += 2;
    } else if (f.t === "text") {
      if (f.when && !f.when(d.values)) return;
      const focused = d.focus === f.id;
      if (f.compact) {
        rows.push(
          <button key={i} type="button" data-dialog-label={f.label} data-dialog-kind="text" onClick={tap(f.id, d.values[f.id] ?? "")} className="absolute text-left" style={{ left: 0, top: y - 1, width: 270, height: 22 }}>
            <span className="absolute" style={{ left: /^(x|y)/.test(f.label) ? 5 : 14, top: 0 }}>
              <SkinText role="menu">{f.label}</SkinText>
            </span>
            <span className="absolute inline-flex items-center" style={{ left: 61, top: 0, height: 22 }}>
              <FieldText text={d.values[f.id] ?? ""} caret={focused && !d.fresh ? caretAt(d.values[f.id] ?? "", d.caret, d.fresh) : null} selected={focused && d.fresh && !!d.values[f.id]} selStyle={{ background: C.classpadSel }} />
            </span>
          </button>,
        );
        y += 22;
        return;
      }
      rows.push(
        <span key={i} className="absolute flex items-center" style={{ left: 11, top: y - 1, height: 26 }}>
          <SkinText role="menu" shadow>{f.label}</SkinText>
        </span>,
        <div key={`${i}b`} data-dialog-label={f.label} data-dialog-kind="text" onClick={tap(f.id, d.values[f.id] ?? "")} className="absolute flex items-center overflow-hidden" style={{ left: (f.boxX ?? 143) - 4, top: y - 1, width: f.boxW ?? 142, height: 26, border, paddingLeft: 3, ...FIELD_FACE }}>
          <FieldText text={d.values[f.id] ?? ""} caret={focused && !d.fresh ? caretAt(d.values[f.id] ?? "", d.caret, d.fresh) : null} selected={focused && d.fresh && !!d.values[f.id]} selStyle={{ background: C.classpadSel }} />
        </div>,
      );
      y += 29;
    } else if (f.t === "select") {
      rows.push(
        <span key={i} className="absolute" style={{ left: 11, top: y }}>
          <SkinText role="menu" shadow>{f.label}</SkinText>
        </span>,
        <SelectBox key={`${i}b`} field={f.label} left={12} top={y + 24} value={d.values[f.id] ?? ""} onClick={() => setOpen(open === f.id ? null : f.id)} />,
      );
      if (open === f.id)
        rows.push(
          <div key={`${i}l`} className="absolute z-10 overflow-y-auto bg-classpadScreen" style={{ left: 12, top: y + 50, width: 288, maxHeight: 150, border }}>
            {f.options.map((o) => (
              <button key={o} type="button" className="block w-full text-left" style={{ height: 22, paddingLeft: 8, ...(o === d.values[f.id] ? selStyle : {}) }} onClick={() => { onChange(f.id, o); setOpen(null); }}>
                <SkinText role="menu">{o}</SkinText>
              </button>
            ))}
          </div>,
        );
      y += 55;
    } else if (f.t === "check") {
      const on = d.values[f.id] === "Yes";
      rows.push(
        <button key={i} type="button" data-dialog-label={f.label} data-dialog-kind="check" aria-pressed={on} onClick={() => onChange(f.id, on ? "No" : "Yes")} className="absolute flex items-center" style={{ left: f.x ?? 18, top: (f.same ? y - 30 : y) - 1, height: 30 }}>
          <TickBox on={on} className="mr-[5px]" />
          <SkinText role="menu" shadow>{f.label}</SkinText>
        </button>,
      );
      if (!f.same) y += 30;
    } else {
      rows.push(
        <span key={i} className="absolute" style={{ left: 11, top: y }}>
          <SkinText role="menu" shadow>{f.label}</SkinText>
        </span>,
      );
      y += 24;
    }
  });
  const hint = d.focus && d.spec.hints?.[d.focus];
  const n = d.spec.buttons.length;
  // The buttons sit on a three-slot grid: 96 wide, 7 apart; two buttons take the outer slots.
  const slot = (i: number) => (n === 2 ? i * 2 : n === 1 ? 1 : i);
  return (
    <div role="dialog" aria-label={d.spec.title} className="absolute z-30 overflow-hidden" style={{ left: 3, top: 0, width: 314, height: bottom, ...DIALOG_FRAME }}>
      <div className="absolute" style={{ left: 1, right: 1, top: 0, bottom: 0 }}>
      <Title title={d.spec.title} onClose={() => onButton(cancel)} />
      {d.spec.menus && <DialogMenus spec={d.spec} />}
      {d.spec.scroll ? (
        <>
          <div ref={scrollBox} className="absolute overflow-y-auto" style={{ left: 0, right: 24, top: y0, bottom: 46, scrollbarWidth: "none" }}>
            <div className="relative" style={{ height: y - y0 }}>
              <div className="absolute" style={{ left: 0, top: -y0, width: "100%" }}>{rows}</div>
            </div>
          </div>
          <div className="absolute" style={{ right: 4, top: y0 - 2, width: 21, bottom: 48 }}>
            <div className="absolute bg-classpadTrack" style={{ left: 0, top: 26, width: 21, bottom: 26 }} />
            <button type="button" aria-label="Scroll up" className="absolute left-0 top-0" onClick={() => scrollBox.current?.scrollBy({ top: -22 })}><ScrollUp /></button>
            <button type="button" aria-label="Scroll down" className="absolute bottom-0 left-0" onClick={() => scrollBox.current?.scrollBy({ top: 22 })}><ScrollDown /></button>
          </div>
        </>
      ) : (
        rows
      )}
      {hint && (
        <div className="absolute" style={{ left: 10, bottom: 46 }}>
          <SkinText role="keysmall">{hint}</SkinText>
        </div>
      )}
      {d.spec.buttons.map((b, i) => (
        <span key={b} className="absolute" style={{ left: 5 + slot(i) * 103, bottom: 6 }}>
          <PushButton label={b} w={96} onClick={() => onButton(b)} />
        </span>
      ))}
      </div>
    </div>
  );
}

/** The File / Memory strip under a dialog's title: the titles sit in one row and a menu opens under its title. */
function DialogMenus({ spec }: { spec: DialogSpec }) {
  const [open, setOpen] = useState<{ title: string; left: number } | null>(null);
  const m = spec.menus!.find((x) => x.title === open?.title);
  return (
    <>
      <div className="absolute flex w-full" style={{ left: 5, top: 31, height: 26, gap: 8 }}>
        {spec.menus!.map((x) => (
          <button
            key={x.title}
            type="button"
            className="flex items-center"
            style={{ height: 26, paddingLeft: 3, paddingRight: 3, ...(open?.title === x.title ? selStyle : {}) }}
            onClick={(e) => setOpen(open?.title === x.title ? null : { title: x.title, left: e.currentTarget.offsetLeft + 5 })}
          >
            <SkinText role="menu">{x.title}</SkinText>
          </button>
        ))}
      </div>
      {m && open && <DropMenu key={m.title} nodes={m.nodes} left={open.left} top={58} onPick={(p) => { setOpen(null); spec.onMenu?.(m.title, p[p.length - 1]!); }} onClose={() => setOpen(null)} />}
    </>
  );
}
