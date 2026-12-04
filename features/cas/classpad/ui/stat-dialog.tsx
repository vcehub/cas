// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
"use client";
import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import { classpadColors as C } from "@/shared/lib/tokens";
import { ScrollDown, ScrollUp } from "../skin/icons/chrome";
import { SkinText } from "../skin/SkinText";
import { ROW_Y } from "./app-dialogs";
import { caretAt, caretFromClick } from "./field-caret";
import { FieldText } from "./field-text";
import { selStyle } from "./menu";

/** Dialogs of the Statistics application. Each is data (title, fields, values) drawn at fixed positions in screen units. */

export type SField =
  | { t: "pick"; id: string; label: string; options: string[]; /** Box left edge and width. */ x?: number; w?: number; /** Row top (the dialog's own grid when absent). */ y?: number; hint?: string }
  | { t: "text"; id: string; label: string; x?: number; w?: number; y?: number }
  | { t: "radio"; id: string; label: string; options: [string, string][]; y?: number }
  | { t: "check"; id: string; label: string; y?: number };

export type SDialog = {
  id: string;
  kind: "calc" | "graphs" | "interval" | "result" | "plain";
  title: string;
  sub?: string;
  top: number;
  bottom: number;
  fields: SField[];
  values: Record<string, string>;
  focus: string | null;
  /** The focused text field's content is selected: the next key replaces it. */
  fresh: boolean;
  /** Caret index in the focused text field; the end when absent. */
  caret?: number;
  buttons: string[];
  /** Nine tabs under the title (Set StatGraphs). */
  tab?: number;
  /** A stat result: heading, optional model drop-down text, and lines. */
  result?: { heading?: string; model?: string; lines: { label: string; text: string }[]; scroll: number };
  /** A message in the body instead of fields. */
  message?: string;
};

const border = `1px solid ${C.classpadFrame}`;
const raised: CSSProperties = {
  boxShadow: `inset 1px 1px 0 ${C.classpadKeyHi2}, inset -1px -1px 0 ${C.classpadKeyLo2}, 2px 2px 0 ${C.classpadShadow}`,
  border: `2px solid ${C.classpadDialogEdge}`,
};
export { ROW_Y };

function TitleBar({ title, onClose }: { title: string; onClose: () => void }) {
  return (
    <div className="absolute left-0 top-0 w-full" style={{ height: 30, background: `linear-gradient(to bottom, ${C.classpadTitle} 0, ${C.classpadTitleHi} 45%, ${C.classpadTitle} 100%)`, borderTop: `3px solid ${C.classpadInk}` }}>
      <span className="absolute flex items-center" style={{ left: 8, top: 0, height: 27 }}>
        <SkinText role="menu" colour="text-classpadScreen">{title}</SkinText>
      </span>
      <button type="button" aria-label="Close dialog" onClick={onClose} className="absolute flex items-center justify-center bg-classpadKeyHi2" style={{ right: 4, top: 1, width: 22, height: 22, border }}>
        <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden className="stroke-classpadInk" strokeWidth="2">
          <path d="M1 1 L11 11 M11 1 L1 11" />
        </svg>
      </button>
    </div>
  );
}

function Button({ label, w, hot, onClick }: { label: string; w: number; hot?: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex items-center justify-center bg-classpadScreen" style={{ width: w, height: 30, ...raised, ...(hot ? { background: C.classpadSel } : {}) }}>
      <SkinText role="menu">{label}</SkinText>
    </button>
  );
}

const Tri = () => (
  <svg width="9" height="8" viewBox="0 0 9 8" aria-hidden className="fill-classpadInk">
    <path d="M0 0 H9 L4.5 8Z" />
  </svg>
);

/** A drop-down box: the value, a rule, a triangle. */
function Pick({ f, d, open, onOpen, y, onChange }: { f: Extract<SField, { t: "pick" }>; d: SDialog; open: boolean; onOpen: () => void; y: number; onChange: (v: string) => void }) {
  const x = f.x ?? 105;
  const w = f.w ?? 195;
  const val = d.values[f.id] ?? "";
  const list = useRef<HTMLDivElement>(null);
  const hot = d.focus === f.id;
  return (
    <>
      <span className="absolute flex items-center" style={{ left: 14, top: y - 2, height: 25 }}>
        <SkinText role="menu">{f.label}</SkinText>
      </span>
      <button type="button" aria-label={f.label} data-dialog-label={f.label} data-dialog-kind="select" onClick={onOpen} className="absolute flex items-center bg-classpadScreen" style={{ left: x, top: y - 2, width: w, height: 25, border, borderRadius: 4, paddingLeft: 8, ...(hot ? selStyle : {}) }}>
        <SkinText role="menu">{val}</SkinText>
        <span className="absolute flex items-center justify-center" style={{ right: 0, top: 0, width: 24, height: 23, borderLeft: border }}>
          <Tri />
        </span>
      </button>
      {open && (
        <div className="absolute z-10" style={{ left: x, top: y + 23, width: w }}>
          <div ref={list} className="overflow-y-auto bg-classpadScreen" style={{ width: w - 24, maxHeight: 24 * 5 + 2, border, scrollbarWidth: "none" }}>
            {f.options.map((o) => (
              <button key={o} type="button" className="flex w-full items-center text-left" style={{ height: 24, paddingLeft: 8, ...(o === val ? selStyle : {}) }} onClick={() => onChange(o)}>
                <SkinText role="menu">{o}</SkinText>
              </button>
            ))}
          </div>
          {f.options.length > 5 && (
            <div className="absolute" style={{ left: w - 24, top: 0, width: 24, height: 24 * 5 + 2, border, background: C.classpadTrack }}>
              <button type="button" aria-label="Scroll up" className="absolute left-0 top-0 flex items-center justify-center bg-classpadKey" style={{ width: 22, height: 22, border }} onClick={() => list.current?.scrollBy({ top: -24 })}>
                <svg width="9" height="8" viewBox="0 0 9 8" aria-hidden className="fill-classpadInk"><path d="M0 8 H9 L4.5 0Z" /></svg>
              </button>
              <button type="button" aria-label="Scroll down" className="absolute bottom-0 left-0 flex items-center justify-center bg-classpadKey" style={{ width: 22, height: 22, border }} onClick={() => list.current?.scrollBy({ top: 24 })}>
                <Tri />
              </button>
            </div>
          )}
        </div>
      )}
    </>
  );
}

const TABS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

export function StatDialogView({
  d, onChange, onFocus, onButton, onTab, onScroll,
}: {
  d: SDialog;
  onChange: (id: string, v: string) => void;
  onFocus: (id: string, caret?: number) => void;
  onButton: (b: string) => void;
  onTab: (t: number) => void;
  onScroll: (rows: number) => void;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const cancel = d.buttons.includes("Cancel") ? "Cancel" : d.buttons[d.buttons.length - 1]!;
  const rows: ReactNode[] = [];
  let auto = 0;
  const yOf = (f: SField): number => f.y ?? (d.kind === "graphs" ? 94 + 30 * auto++ : ROW_Y[auto++] ?? 184);
  for (const f of d.fields) {
    const y = yOf(f);
    if (f.t === "pick") rows.push(<Pick key={f.id} f={f} d={d} y={y} open={open === f.id} onOpen={() => setOpen(open === f.id ? null : f.id)} onChange={(v) => { onChange(f.id, v); setOpen(null); }} />);
    else if (f.t === "text") {
      const focused = d.focus === f.id;
      const val = d.values[f.id] ?? "";
      rows.push(
        <span key={`${f.id}l`} className="absolute flex items-center" style={{ left: 5, top: y - 2, height: 25 }}>
          <SkinText role="menu">{f.label}</SkinText>
        </span>,
        <div key={f.id} data-dialog-label={f.label} data-dialog-kind="text" onClick={(e) => (focused && !d.fresh ? onFocus(f.id, caretFromClick(e, "key", val)) : onFocus(f.id))} className="absolute flex items-center overflow-hidden bg-classpadScreen" style={{ left: f.x ?? 108, top: y - 2, width: f.w ?? 208, height: 25, border, paddingLeft: 3 }}>
          <FieldText text={val} caret={focused && !d.fresh ? caretAt(val, d.caret, false) : null} selected={focused && d.fresh && !!val} selStyle={{ background: C.classpadSel }} />
        </div>,
      );
    } else if (f.t === "radio") {
      rows.push(
        <span key={`${f.id}l`} className="absolute flex items-center" style={{ left: 14, top: y - 7, height: 24 }}>
          <SkinText role="menu">{f.label}</SkinText>
        </span>,
      );
      f.options.forEach(([v, label], j) => {
        const on = d.values[f.id] === v;
        rows.push(
          <button key={`${f.id}${v}`} type="button" data-dialog-label={label} data-dialog-kind="radio" onClick={() => onChange(f.id, v)} className="absolute flex items-center" style={{ left: 111 + j * 100, top: y - 7, height: 24 }}>
            <span className="mr-[5px] inline-block rounded-pill" style={{ width: 17, height: 17, border: `1px solid ${C.classpadFrame}`, background: on ? C.classpadSel : C.classpadScreen, boxShadow: on ? `inset 0 0 0 2px ${C.classpadSelGlow}` : "none" }} />
            <SkinText role="menu">{label}</SkinText>
          </button>,
        );
      });
    } else {
      const on = d.values[f.id] === "Yes";
      rows.push(
        <button key={f.id} type="button" data-dialog-label={f.label} data-dialog-kind="check" aria-pressed={on} onClick={() => onChange(f.id, on ? "No" : "Yes")} className="absolute flex items-center" style={{ left: 14, top: y - 4, height: 24 }}>
          <span className="mr-[6px] inline-flex items-center justify-center" style={{ width: 18, height: 18, border, background: C.classpadScreen }}>
            {on && <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden className="stroke-classpadInk" fill="none" strokeWidth="2"><path d="M1 6 L5 10 L11 1" /></svg>}
          </span>
          <SkinText role="menu">{f.label}</SkinText>
        </button>,
      );
    }
  }
  const n = d.buttons.length;
  const res = d.result;
  return (
    <div role="dialog" aria-label={d.title} className="absolute z-30 overflow-hidden bg-classpadScreen" data-stat-dialog={d.kind} style={{ left: 3, top: d.top, width: 314, height: d.bottom - d.top, borderLeft: border, borderRight: border, borderBottom: `2px solid ${C.classpadDialogEdge}` }}>
      <TitleBar title={d.title} onClose={() => onButton(cancel)} />
      {/* everything below is placed in screen units: shift the dialog's own border and left edge away */}
      <div className="absolute" style={{ left: -4, top: 0, width: 320, bottom: 0 }}>
      {d.tab !== undefined && (
        <div className="absolute" style={{ left: 0, top: 34, width: 320, height: 26 }}>
          {TABS.map((t, i) => (
            <button
              key={t}
              type="button"
              aria-label={`Tab ${t}`}
              onClick={() => onTab(i)}
              className="absolute flex items-center justify-center"
              style={{ left: 8 + i * 32, top: i === d.tab ? 0 : 2, width: 33, height: i === d.tab ? 26 : 23, borderRadius: "6px 6px 0 0", border, borderBottom: i === d.tab ? "none" : border, background: i === d.tab ? C.classpadScreen : C.classpadKey, zIndex: i === d.tab ? 2 : 1 }}
            >
              <SkinText role="menu">{String(t)}</SkinText>
            </button>
          ))}
          <div className="absolute" style={{ left: 8, top: 25, width: 304, height: d.bottom - d.top - 34 - 25 - 42, borderLeft: border, borderRight: border, borderBottom: border, borderTop: border }} />
        </div>
      )}
      {d.sub && (
        <span className="absolute" style={{ left: 15, top: 38 }}>
          <SkinText role="menu">{d.sub}</SkinText>
        </span>
      )}
      {d.message !== undefined && (
        <div className="absolute" style={{ left: 14, top: 44, width: 286 }}>
          <SkinText role="menu" className="!whitespace-normal">{d.message}</SkinText>
        </div>
      )}
      {rows}
      {res && <ResultBox d={d} onScroll={onScroll} />}
      {d.buttons.map((b, i) => (
        <span key={b} className="absolute" style={{ left: n === 1 ? 113 : i ? 216 : 10, bottom: 4 }}>
          <Button label={b} w={94} onClick={() => onButton(b)} />
        </span>
      ))}
      </div>
    </div>
  );
}

const ROW = 16;
const VISIBLE = 9;
/** Text set to fit a result row. */
const LINE = { fontSize: 14, lineHeight: `${ROW}px` } as const;

/** The scrolling box of "label =value" lines. */
function ResultBox({ d, onScroll }: { d: SDialog; onScroll: (rows: number) => void }) {
  const r = d.result!;
  const max = Math.max(0, r.lines.length - VISIBLE);
  const top = 82;
  return (
    <>
      {r.heading !== undefined && (
        <span className="absolute" style={{ left: 15, top: 38 }}>
          <SkinText role="menu">{r.heading}</SkinText>
        </span>
      )}
      {r.model && (
        <div className="absolute flex items-center bg-classpadScreen" style={{ left: 13, top: 62, width: 118, height: 25, border, borderRadius: 4, paddingLeft: 6 }}>
          <SkinText role="menu">{r.model}</SkinText>
          <span className="absolute flex items-center justify-center" style={{ right: 0, top: 0, width: 24, height: 23, borderLeft: border }}>
            <Tri />
          </span>
        </div>
      )}
      <div
        data-result-lines={JSON.stringify(r.lines)}
        className="absolute overflow-hidden bg-classpadScreen"
        style={{ left: 10, top: r.model ? 93 : top, width: 299, height: r.model ? 142 : 156, border: `1px solid ${C.classpadFrame}` }}
        onWheel={(e) => onScroll(Math.max(0, Math.min(max, r.scroll + (e.deltaY > 0 ? 1 : -1))))}
      >
        {r.lines.slice(r.scroll, r.scroll + VISIBLE).map((l, i) => (
          <div key={`${l.label}${i}`} className="absolute whitespace-nowrap" style={{ left: -1, top: -1 + i * ROW, height: ROW }}>
            <span className="absolute flex items-center" style={{ left: 2, top: 0, height: ROW }}>
              <Lab text={l.label} style={LINE} />
            </span>
            <span className="absolute flex items-center" style={{ left: 85, top: 0, height: ROW }}>
              <SkinText role="key" style={LINE}>{`=${l.text}`}</SkinText>
            </span>
          </div>
        ))}
        <div className="absolute" style={{ right: 1, top: 2, width: 21, bottom: 2 }}>
          <button type="button" aria-label="Scroll up" className="absolute left-0 top-0" onClick={() => onScroll(Math.max(0, r.scroll - 1))}><ScrollUp /></button>
          <div className="absolute rounded bg-classpadTrack" style={{ left: 0, top: 25 + (max ? ((r.scroll / max) * (r.model ? 40 : 55)) : 0), width: 21, height: max ? 48 : 0 }} />
          <button type="button" aria-label="Scroll down" className="absolute bottom-0 left-0" onClick={() => onScroll(Math.min(max, r.scroll + 1))}><ScrollDown /></button>
        </div>
      </div>
    </>
  );
}

/** A result label with its subscripts and exponent drawn as the device does: σx, sx, Q1, Q3 and Σx², Σy². */
export function Lab({ text, style }: { text: string; style?: CSSProperties }) {
  const sub = /^([σsQ])(x|y|1|3)$/.exec(text);
  const sup = /^(Σ[xy])²$/.exec(text);
  if (!sub && !sup) return <SkinText role="key" style={style}>{text}</SkinText>;
  return (
    <span className="inline-flex items-center">
      <SkinText role="key" style={style}>{sub ? sub[1]! : sup![1]!}</SkinText>
      <span className="inline-block" style={{ transform: `translateY(${sub ? 4 : -4}px)`, marginLeft: 1 }}>
        <SkinText role="mathsmall" style={style ? { fontSize: 10.5, lineHeight: "12px" } : undefined}>{sub ? sub[2]! : "2"}</SkinText>
      </span>
    </span>
  );
}
