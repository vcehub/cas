// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
"use client";
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { classpadColors as C } from "@/shared/lib/tokens";
import { KeyIcon } from "../skin/key-icons";
import { KB_H, SCREEN_W } from "../skin/metrics";
import { SkinText } from "../skin/SkinText";
import { CATALOG, CATALOG_FORMS, type CatalogItem } from "./catalog-data";
import { ABC_SETS, ABC_TABS, BOTTOM_ROW, KB_TABS_1, KB_TABS_2, KEY_SETS, keyHint, type AbcTab, type Act, type KeyDef } from "./key-data";
import { selStyle } from "./menu";

// Geometry in screen units, relative to the keyboard's top edge.
const TAB_X = 2;
const TAB_W = 62;
const TAB_TOP = 4;
const TAB_H = 30;
const ARROWS_Y = 184;
const GRID_X = 67;
const GRID_R = 313;
const GRID_TOP = 8;
const ROW_H = 33;
const BOTTOM_TOP = 177;
const ABC_TAB_TOP = 4;
const ABC_GRID_TOP = 40;

/** A key or tab face: a thin outline and a bevel, lighter in the middle. */
/** Keys are flat: a white face in a light grid. */
const bevel: CSSProperties = {};
const line = `1px solid ${C.classpadSep}`;

export type KeyboardState = { tab: string; page: 1 | 2; abc: AbcTab; caps: boolean };

export function SoftKeyboard({
  state,
  onState,
  onKey,
}: {
  state: KeyboardState;
  onState: (s: Partial<KeyboardState>) => void;
  onKey: (a: Act) => void;
}) {
  const abc = state.tab === "abc";
  return (
    <div className="absolute left-0 top-0 bg-classpadScreen" style={{ width: SCREEN_W, height: KB_H }}>
      {abc ? <AbcLayout state={state} onState={onState} onKey={onKey} /> : <SideLayout state={state} onState={onState} onKey={onKey} />}
    </div>
  );
}

function SideLayout({ state, onState, onKey }: { state: KeyboardState; onState: (s: Partial<KeyboardState>) => void; onKey: (a: Act) => void }) {
  const tabs = state.page === 1 ? KB_TABS_1 : KB_TABS_2;
  const set = KEY_SETS[state.tab];
  return (
    <>
      {tabs.map((name, i) => (
        <TabButton key={name} label={name} active={name === state.tab} top={TAB_TOP + i * TAB_H} onClick={() => onState({ tab: name })} />
      ))}
      <ArrowPair page={state.page} onPage={(p) => onState({ page: p, tab: p === 1 ? "Math1" : "Catalog" })} />
      {state.tab === "Catalog" ? (
        <Catalog onKey={onKey} />
      ) : set ? (
        <Grid rows={set.rows} bottom={set.bottom ?? BOTTOM_ROW} caps={state.caps} onKey={onKey} />
      ) : null}
    </>
  );
}

function TabButton({ label, active, top, onClick }: { label: string; active: boolean; top: number; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="absolute flex items-center justify-center bg-classpadScreen"
      style={{
        left: TAB_X,
        top,
        width: active ? TAB_W + 4 : TAB_W + 1,
        height: TAB_H + 1,
        borderTop: line,
        borderLeft: line,
        borderBottom: line,
        borderRight: active ? "none" : line,
        borderRadius: "6px 0 0 6px",
        ...(active ? { zIndex: 2 } : bevel),
      }}
    >
      <SkinText role="tab" shadow className={active ? "mr-[4px]" : "ml-[2px]"}>{label}</SkinText>
    </button>
  );
}

function ArrowPair({ page, onPage }: { page: 1 | 2; onPage: (p: 1 | 2) => void }) {
  const half = TAB_W / 2;
  const btn = (dir: "up" | "down", on: boolean) => (
    <button
      type="button"
      disabled={!on}
      aria-label={dir === "up" ? "Previous tabs" : "More tabs"}
      onClick={() => onPage(dir === "up" ? 1 : 2)}
      className="absolute flex items-center justify-center bg-classpadScreen"
      style={{ left: TAB_X + (dir === "up" ? 0 : half), top: ARROWS_Y, width: half + 1, height: 30, border: line, ...bevel }}
    >
      <svg width="9" height="8" viewBox="0 0 9 8" aria-hidden className={on ? "fill-classpadInk" : "fill-classpadDim"}>
        <path d={dir === "up" ? "M0 8 L4.5 0 L9 8 Z" : "M0 0 L9 0 L4.5 8 Z"} />
      </svg>
    </button>
  );
  return (
    <>
      {btn("up", page === 2)}
      {btn("down", page === 1)}
    </>
  );
}

/** Column edges: n equal columns between two x positions, rounded to whole units. */
const edges = (n: number, x0: number, x1: number) => Array.from({ length: n + 1 }, (_, i) => Math.round(x0 + ((x1 - x0) * i) / n));

function Grid({ rows, bottom, caps, onKey }: { rows: KeyDef[][]; bottom: KeyDef[]; caps: boolean; onKey: (a: Act) => void }) {
  const bEdges = edges(bottom.length, 68, GRID_R);
  return (
    <>
      {rows.map((r, ri) => {
        const e = edges(r.length, r.length === 5 ? 68 : GRID_X, GRID_R);
        return r.map((k, ci) => <Key key={`${ri}-${ci}`} def={k} caps={caps} x={e[ci]!} w={e[ci + 1]! - e[ci]! + 1} y={GRID_TOP + ri * ROW_H} h={ROW_H + 1} onKey={onKey} />);
      })}
      {bottom.map((k, ci) => (
        <Key key={`b${ci}`} def={k} caps={caps} x={bEdges[ci]!} w={bEdges[ci + 1]! - bEdges[ci]! + 1} y={BOTTOM_TOP} h={ROW_H + 1} onKey={onKey} />
      ))}
    </>
  );
}

function Key({ def, caps, x, y, w, h, onKey }: { def: KeyDef; caps: boolean; x: number; y: number; w: number; h: number; onKey: (a: Act) => void }) {
  const upper = caps && def.letter;
  const label = upper ? def.label.toUpperCase() : def.label;
  const act: Act = upper && def.act.k === "text" ? { k: "text", t: def.act.t.toUpperCase() } : def.act;
  const lit = def.capsKey && caps;
  let inner: ReactNode;
  if (def.icon) inner = <KeyIcon id={def.icon} w={w} h={h} />;
  else if (def.raise)
    inner = (
      <span className="inline-block" style={{ transform: "translateY(-3px)" }}>
        <SkinText role="key">{label}</SkinText>
      </span>
    );
  else {
    // A trailing power (x², sin⁻¹) is drawn as a small raised exponent; long names shrink to fit the key.
    const m = /^(.+?)(⁻¹|²)$/.exec(label);
    const base = m ? m[1]! : label;
    const fit = base.length <= 4 ? 1 : base.length === 5 ? 0.8 : 0.68;
    inner = (
      <span className="inline-flex items-start" style={fit < 1 ? { transform: `scale(${fit})` } : undefined}>
        <SkinText role={def.role ?? "key"} className={def.italic ? "italic" : ""}>
          {base}
        </SkinText>
        {m && (
          <span className="inline-block" style={{ transform: "translate(1px, -7px) scale(0.68)", transformOrigin: "left bottom" }}>
            <SkinText role={def.role ?? "key"}>{m[2] === "²" ? "2" : "-1"}</SkinText>
          </span>
        )}
      </span>
    );
  }
  return (
    <button
      type="button"
      disabled={def.blank}
      onClick={() => onKey(act)}
      aria-label={def.label || undefined}
      title={def.blank ? undefined : keyHint(act)}
      data-key=""
      className="absolute flex items-center justify-center"
      style={{
        left: x,
        top: y,
        width: w,
        height: h,
        border: line,
        background: def.blank ? C.classpadTrack : C.classpadScreen,
        ...(def.blank ? {} : lit ? selStyle : bevel),
      }}
    >
      {def.blank ? null : inner}
    </button>
  );
}

function AbcLayout({ state, onState, onKey }: { state: KeyboardState; onState: (s: Partial<KeyboardState>) => void; onKey: (a: Act) => void }) {
  const rows = ABC_SETS[state.abc];
  const tabEdges = edges(4, 2, 314);
  const returnKey: KeyDef = { label: "return", icon: "undo", act: { k: "none" }, role: "key" };
  const bottom: KeyDef[] = [BOTTOM_ROW[0]!, { label: "Space", act: { k: "text", t: " " }, role: "keysmall" }, { label: "EXE", act: { k: "exe" }, role: "keysmall" }];
  const be = [68, 117, 265, 314];
  return (
    <>
      {ABC_TABS.map((name, i) => (
        <button
          key={name}
          type="button"
          aria-label={`Keys ${name}`}
          onClick={() => onState({ abc: name })}
          className="absolute flex items-center justify-center bg-classpadScreen"
          style={{
            left: tabEdges[i],
            top: ABC_TAB_TOP,
            width: tabEdges[i + 1]! - tabEdges[i]! + 1,
            height: ABC_GRID_TOP - ABC_TAB_TOP + 1,
            borderTop: line,
            borderLeft: line,
            borderRight: line,
            borderRadius: "6px 6px 0 0",
            ...(name === state.abc ? { zIndex: 2, borderBottom: "none" } : { ...bevel, borderBottom: line }),
          }}
        >
          <SkinText role="tab">{name}</SkinText>
        </button>
      ))}
      {rows.map((r, ri) => {
        const re = edges(r.length, 5, GRID_R);
        return r.map((k, ci) => <Key key={`${ri}-${ci}`} def={k} caps={state.caps} x={re[ci]!} w={re[ci + 1]! - re[ci]! + 1} y={ABC_GRID_TOP + ri * ROW_H} h={ROW_H + 1} onKey={onKey} />);
      })}
      <Key def={returnKey} caps={false} x={3} y={BOTTOM_TOP} w={62} h={ROW_H + 1} onKey={() => onState({ tab: "Math1" })} />
      {bottom.map((k, ci) => (
        <Key key={`b${ci}`} def={k} caps={false} x={be[ci]!} w={be[ci + 1]! - be[ci]! + 1} y={BOTTOM_TOP} h={ROW_H + 1} onKey={onKey} />
      ))}
    </>
  );
}

/** The Catalog tab: pick a command by its first letter and insert it. */
const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const FORMS = CATALOG_FORMS;
const LIST_ROWS = 9;
const LIST_ROW_H = 18;

function Tri({ dir }: { dir: "l" | "r" | "u" | "d" }) {
  return (
    <svg width="9" height="9" viewBox="0 0 9 9" aria-hidden className="fill-classpadInk">
      <path d={{ l: "M7 0 L7 9 L1 4.5Z", r: "M2 0 L2 9 L8 4.5Z", u: "M0 7 L9 7 L4.5 1Z", d: "M0 2 L9 2 L4.5 8Z" }[dir]} />
    </svg>
  );
}

function Btn({ children, x, y, w, h, onClick, disabled = false, label }: { children: ReactNode; x: number; y: number; w: number; h: number; onClick: () => void; disabled?: boolean; /** Its name for "How do I…" and screen readers. */ label?: string }) {
  return (
    <button type="button" aria-label={label} disabled={disabled} onClick={onClick} className="absolute flex items-center justify-center bg-classpadScreen" style={{ left: x, top: y, width: w, height: h, border: line, ...bevel }}>
      {children}
    </button>
  );
}

function Catalog({ onKey }: { onKey: (a: Act) => void }) {
  const [start, setStart] = useState(0);
  const [form, setForm] = useState<(typeof FORMS)[number]>("All");
  const [formOpen, setFormOpen] = useState(false);
  const [sel, setSel] = useState(0);
  const [offset, setOffset] = useState(0);
  // Esc shuts the Form list before anything behind it
  useEffect(() => {
    if (!formOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopImmediatePropagation();
      setFormOpen(false);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [formOpen]);
  const items: CatalogItem[] = CATALOG.filter((c) => form === "All" || c.kind === form);
  const pick = items[sel];
  const jump = (letter: string) => {
    const i = items.findIndex((c) => c.t[0]!.toUpperCase() >= letter);
    const at = i < 0 ? Math.max(items.length - 1, 0) : i;
    setSel(at);
    setOffset(Math.min(at, Math.max(items.length - LIST_ROWS, 0)));
  };
  const insert = () => {
    if (!pick) return;
    onKey(pick.t.endsWith("(") ? { k: "fn", t: pick.t } : { k: "text", t: pick.t });
  };
  const strip = edges(8, 69, 312);
  const visible = items.slice(offset, offset + LIST_ROWS);
  const ink = pick ? "text-classpadInk" : "text-classpadDim";
  return (
    <>
      <Btn label="Letters back" x={strip[0]!} y={4} w={strip[1]! - strip[0]! + 1} h={31} onClick={() => setStart((s) => Math.max(0, s - 1))}>
        <Tri dir="l" />
      </Btn>
      {Array.from({ length: 6 }, (_, i) => {
        const letter = LETTERS[start + i]!;
        return (
          <Btn key={letter} label={`Catalog letter ${letter}`} x={strip[i + 1]!} y={4} w={strip[i + 2]! - strip[i + 1]! + 1} h={31} onClick={() => jump(letter)}>
            <SkinText role="key">{letter}</SkinText>
          </Btn>
        );
      })}
      <Btn label="Letters on" x={strip[7]!} y={4} w={strip[8]! - strip[7]! + 1} h={31} onClick={() => setStart((s) => Math.min(LETTERS.length - 6, s + 1))}>
        <Tri dir="r" />
      </Btn>
      <div className="absolute bg-classpadScreen" style={{ left: 69, top: 40, width: 162, height: LIST_ROWS * LIST_ROW_H + 2, border: line }}>
        {visible.map((c, i) => (
          <button
            key={c.t + i}
            type="button"
            aria-label={`Catalog command ${c.t}`}
            onClick={() => setSel(offset + i)}
            className="flex items-center text-left"
            style={{ height: LIST_ROW_H, paddingLeft: 2, width: 142, ...(offset + i === sel ? selStyle : {}) }}
          >
            <SkinText role="keysmall">{c.t}</SkinText>
          </button>
        ))}
      </div>
      <Btn label="List up" x={213} y={41} w={17} h={20} onClick={() => setOffset((o) => Math.max(0, o - 1))}>
        <Tri dir="u" />
      </Btn>
      <Btn label="List down" x={213} y={40 + LIST_ROWS * LIST_ROW_H - 20} w={17} h={20} onClick={() => setOffset((o) => Math.min(Math.max(items.length - LIST_ROWS, 0), o + 1))}>
        <Tri dir="d" />
      </Btn>
      <div className="absolute" style={{ left: 258, top: 44 }}>
        <SkinText role="keysmall">Form</SkinText>
      </div>
      <Btn label="Form" x={236} y={62} w={76} h={24} onClick={() => setFormOpen((o) => !o)}>
        <span className="flex w-full items-center justify-between px-[3px]">
          <SkinText role="keysmall">{form}</SkinText>
          <Tri dir="d" />
        </span>
      </Btn>
      {formOpen && (
        <div className="absolute z-10 bg-classpadScreen" style={{ left: 236, top: 86, width: 76, border: line }}>
          {FORMS.map((fm) => (
            <button
              key={fm}
              type="button"
              aria-label={`Form ${fm}`}
              className="flex w-full items-center text-left"
              style={{ height: 20, paddingLeft: 3, ...(fm === form ? selStyle : {}) }}
              onClick={() => {
                setForm(fm);
                setFormOpen(false);
                setSel(0);
                setOffset(0);
              }}
            >
              <SkinText role="keysmall">{fm}</SkinText>
            </button>
          ))}
        </div>
      )}
      <Btn label="INPUT" x={236} y={110} w={76} h={30} disabled={!pick} onClick={insert}>
        <SkinText role="keysmall" colour={ink}>INPUT</SkinText>
      </Btn>
      <Btn
        x={236}
        y={148}
        w={76}
        h={30}
        disabled={!pick}
        onClick={() => {
          insert();
          onKey({ k: "exe" });
        }}
      >
        <SkinText role="keysmall" colour={ink}>EXE</SkinText>
      </Btn>
    </>
  );
}
