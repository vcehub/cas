// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
"use client";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type MutableRefObject, type ReactNode } from "react";
import { classpadColors as C } from "@/shared/lib/tokens";
import type { ClassPadSettings } from "../engine";
import { KB_Y, MENU_H, SCREEN_H, SCREEN_W, STATUS_H, STATUS_Y, TOOLBAR_H, TOOLBAR_Y } from "../skin/metrics";
import { CloseBox, CopyPastePair, GearIcon, ScrollDown, ScrollUp } from "../skin/icons/chrome";
import { ToolFaces } from "../skin/icons/ToolFaces";
import type { GlyphId } from "../skin/icons/glyphs";
import { SkinText } from "../skin/SkinText";
import { evalNumber } from "../state/financial-doc";
import {
  buildTable, cellText, dropLast, emptySeq, loadSeq, RTYPES, rowsOf, saveSeq, SEQ_NAMES, seqNum, termToken, TKINDS,
  type RType, type SeqDoc, type SeqGraph, type SeqName, type SeqRow, type SeqTable, type SeqWin, type TKind,
} from "../state/sequence-doc";
import { DialogView, type DialogState } from "./dialog";
import { SequenceGraphPane, webLabelText } from "./sequence-graph-pane";
import { autoWindow, traceStart, traceStep, webOf, webProblem, zoomWin } from "./sequence-graph";
import type { Act } from "./key-data";
import { DropMenu, selStyle } from "./menu";
import { SEQ_VIEW_WINDOW_IDS, seqTableInputFields, seqViewWindowFields } from "./app-dialogs";
import { DiamondMark, MenuTitles, StatusButton, StatusRow, useTitleDrop } from "./bar-text";
import { SEQ_BARS, SEQ_TOOLBAR_NAMES, SEQ_TOOLBAR_ZONES, SEQ_DIAMOND_EDITOR as DIAMOND_EDITOR, SEQ_DIAMOND_TABLE as DIAMOND_TABLE, SEQ_MENUS as MENUS, type SeqMenuId as MenuId } from "./menu-bars";

export type SeqHandle = {
  key: (a: Act) => boolean;
  cursor: (dir: "left" | "right" | "up" | "down") => boolean;
  /** An icon-panel button (Resize, Swap, Esc, Settings). */
  icon: (name: string) => void;
};

const ARIA: Record<string, string> = { ...SEQ_TOOLBAR_NAMES, run: "RUN" };
const COLOURS: Record<SeqName, string> = { a: C.classpadCurve1, b: C.classpadCurve2, c: C.classpadCurve3 };
const frame = `1px solid ${C.classpadFrame}`;

// Geometry, in screen units.
const ED_TOP = 70;
const ED_H = 210; // editor frame, split view
const TB_TOP = 285;
const TB_H = 211;
const FULL_TOP = 69;
const ROW_REC = 52;
const ROW_EXP = 27;
const COL_W = 85;
const ROW_PITCH = 18;

type Props = {
  handle: MutableRefObject<SeqHandle | null>;
  /** The page's clipboard, shared with the other screens, so Ctrl+C and Ctrl+V reach this one's fields. */
  clip?: MutableRefObject<string>;
  keyboardShown: boolean;
  keyboard: ReactNode;
  settings: ClassPadSettings;
  onStatus: (f: "angle" | "complex") => void;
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

// ---------------------------------------------------------------------------------------------------- expression text

const TOKEN = /(\[[abc](?::[012]|E)\])/;
const SUB: CSSProperties = { position: "relative", top: 5, display: "inline-block" };
const SUP: CSSProperties = { position: "relative", top: -5, display: "inline-block" };

/** Term brackets become a letter with its subscript, ^ raises the next character. */
/** Which glyph each Sequence toolbar button wears. */
const SEQ_GLYPH: Record<string, GlyphId> = {
  grid: "table", kinds: "dropdown", input: "tinput", type: "rectype", cobweb: "cobweb", run: "run", erase: "erase",
  editor: "editor", vw: "vw", graph: "tgraph", plot: "tplot",
};

export function SeqText({ text, role = "math", tint }: { text: string; role?: "math" | "menu"; tint?: string }) {
  const colour = tint ? "text-[inherit]" : undefined;
  const out: ReactNode[] = [];
  text.split(TOKEN).forEach((chunk, i) => {
    const m = /^\[([abc])(?::([012])|E)\]$/.exec(chunk);
    if (m) {
      const sub = m[2] === undefined ? "nE" : m[2] === "0" ? "n" : `n+${m[2]}`;
      out.push(
        <span key={i} className="inline-flex">
          <SkinText role={role} colour={colour}>{m[1]}</SkinText>
          <span style={SUB}><SkinText role="mathsmall" colour={colour}>{sub}</SkinText></span>
        </span>,
      );
      return;
    }
    const parts = chunk.split(/\^(\d+|n)/);
    parts.forEach((p, j) => {
      if (!p) return;
      if (j % 2) out.push(<span key={`${i}.${j}`} style={SUP}><SkinText role="mathsmall" colour={colour}>{p}</SkinText></span>);
      else out.push(<SkinText key={`${i}.${j}`} role={role} colour={colour}>{p}</SkinText>);
    });
  });
  return <span className="inline-flex items-baseline" style={tint ? { color: tint } : undefined}>{out}</span>;
}

/** a with its subscript: the label of a sequence line or table column. */
function Name({ name, sub, tint, role = "math" }: { name: string; sub: string; tint?: string; role?: "math" | "menu" }) {
  const colour = tint ? "text-[inherit]" : undefined;
  return (
    <span className="inline-flex" style={tint ? { color: tint } : undefined}>
      <SkinText role={role} colour={colour}>{name}</SkinText>
      <span style={SUB}><SkinText role="mathsmall" colour={colour}>{sub}</SkinText></span>
    </span>
  );
}

const initNames = (d: SeqDoc) => {
  const t = RTYPES[d.rtype]!;
  return t.order === 1 ? [t.first] : [t.first, t.first + 1];
};

// ---------------------------------------------------------------------------------------------------- the screen

export function SequenceScreen(p: Props) {
  const [doc, setDocState] = useState<SeqDoc>(emptySeq);
  const [loaded, setLoaded] = useState(false);
  const [menu, setMenu] = useState<MenuId | null>(null);
  const [kinds, setKinds] = useState(false);
  const [input, setInput] = useState<DialogState | null>(null);
  const docRef = useRef(doc);
  docRef.current = doc;
  const inputRef = useRef<DialogState | null>(null);
  inputRef.current = input;
  const inputKind = useRef<"table" | "vw">("table");
  const ownClip = useRef("");
  const clip = p.clip ?? ownClip;
  const propsRef = useRef(p);
  propsRef.current = p;

  useEffect(() => {
    const d = loadSeq();
    docRef.current = d;
    setDocState(d);
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (loaded) saveSeq(doc);
  }, [doc, loaded]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setMenu(null);
      setKinds(false);
      setInput(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const patch = useCallback((fn: (d: SeqDoc) => SeqDoc) => {
    const n = fn(docRef.current);
    docRef.current = n;
    setDocState(n);
  }, []);
  const setRow = useCallback(
    (i: number, fn: (r: SeqRow) => SeqRow) =>
      patch((d) => (d.tab === "recursive" ? { ...d, rec: d.rec.map((r, k) => (k === i ? fn(r) : r)) } : { ...d, exp: d.exp.map((r, k) => (k === i ? fn(r) : r)) })),
    [patch],
  );

  const table: SeqTable | null = buildTable(doc);
  const kb = p.keyboardShown;
  const isRec = doc.tab === "recursive";

  // ---- actions ----
  const editText = (fn: (cur: string, fresh: boolean) => string) => {
    const d = docRef.current;
    if (d.focus !== "editor") return;
    setRow(d.row, (r) => (d.part === "expr" ? { ...r, expr: fn(r.expr, d.fresh) } : { ...r, init: d.part === "i0" ? [fn(r.init[0], d.fresh), r.init[1]] : [r.init[0], fn(r.init[1], d.fresh)] }));
    patch((x) => ({ ...x, fresh: false }));
  };
  const activeText = () => {
    const d = docRef.current;
    const r = rowsOf(d)[d.row]!;
    return d.part === "expr" ? r.expr : d.part === "i0" ? r.init[0] : r.init[1];
  };
  const insert = (t: string) => {
    const d = docRef.current;
    patch((x) => ({ ...x, focus: "editor" }));
    // a formula line takes the token; an initial-value line takes only numbers
    if (d.part !== "expr" && !/^[0-9.+\-ᴇ]$/.test(t) ) return;
    editText((cur, fresh) => (fresh ? "" : cur) + t);
  };

  const makeTable = (k?: TKind) => {
    const d = docRef.current;
    if (evalNumber(d.start) === undefined || evalNumber(d.end) === undefined) {
      openInput(k);
      return;
    }
    patch((x) => ({ ...x, made: true, tkind: k ?? x.tkind, focus: "table", full: x.full ?? null, sel: [0, 0], tscroll: 0 }));
  };

  const openInput = (then?: TKind) => {
    const d = docRef.current;
    inputKind.current = "table";
    const spec = {
      title: "Sequence Table Input",
      fields: seqTableInputFields(),
      buttons: ["OK", "Cancel"],
    };
    setInput({ spec, values: { start: d.start, end: d.end }, focus: "start", fresh: true, onButton: () => undefined, message: undefined });
    void then;
  };
  const inputButton = (b: string) => {
    const c = inputRef.current;
    setInput(null);
    if (!c || b !== "OK") return;
    if (inputKind.current === "vw") {
      const v = (id: string) => evalNumber(c.values[id] ?? "");
      const w = { xmin: v("xmin"), xmax: v("xmax"), xscl: v("xscl"), ymin: v("ymin"), ymax: v("ymax"), yscl: v("yscl") };
      const all = Object.values(w);
      if (!all.every((n): n is number => n !== undefined && Number.isFinite(n)) || !(w.xmax! > w.xmin!) || !(w.ymax! > w.ymin!)) {
        propsRef.current.notice("Error", "The window is not valid.");
        return;
      }
      patch((x) => ({ ...x, win: w as SeqWin, winAuto: false }));
      return;
    }
    patch((x) => ({ ...x, start: c.values.start ?? x.start, end: c.values.end ?? x.end, made: true, focus: "table", sel: [0, 0], tscroll: 0 }));
  };

  const openViewWindow = () => {
    const d = docRef.current;
    inputKind.current = "vw";
    const num = (n: number) => String(Number(n.toPrecision(10)));
    const ids = SEQ_VIEW_WINDOW_IDS;
    const spec = { title: "View Window", scroll: true, fields: seqViewWindowFields(), buttons: ["OK", "Cancel"] };
    setInput({ spec, values: Object.fromEntries(ids.map((id) => [id, num(d.win[id])])), focus: "xmin", fresh: true, onButton: () => undefined, message: undefined });
  };

  /** Draw the table's terms (connect or plot) or the cobweb, in the graph window above the table. */
  const startGraph = (kind: Exclude<SeqGraph, "off">) => {
    const d = docRef.current;
    if (kind === "cobweb") {
      const why = webProblem(d);
      if (why) return propsRef.current.notice("Cobweb", why);
    } else if (evalNumber(d.start) === undefined || evalNumber(d.end) === undefined) return openInput();
    const next: SeqDoc = { ...d, graph: kind, made: kind === "cobweb" ? d.made : true };
    patch((x) => ({ ...next, win: x.winAuto ? autoWindow(next, kind) : x.win, tr: null, web: 0, focus: "graph", full: x.full ? "graph" : null, sel: x.sel ?? (next.made ? [0, 0] : null) }));
  };
  const startTrace = () => {
    const d = docRef.current;
    if (d.graph === "cobweb") return patch((x) => ({ ...x, web: 0, focus: "graph" }));
    const st = traceStart(d);
    if (!st) return propsRef.current.notice("Trace", "There is nothing to trace.");
    patch((x) => ({ ...x, tr: st, focus: "graph" }));
  };
  const pickZoom = (leaf: string) => {
    const d = docRef.current;
    if (leaf === "Auto") patch((x) => ({ ...x, win: autoWindow(x, x.graph), winAuto: true }));
    else patch((x) => ({ ...x, win: zoomWin(x.win, leaf === "Zoom Out"), winAuto: false }));
    void d;
  };
  const startLink = () => {
    const d = docRef.current;
    if (d.graph === "off") return propsRef.current.notice("Link", "Draw a graph first.");
    patch((x) => ({ ...x, link: true }));
  };

  const pickEdit = (leaf: string) => {
    const d = docRef.current;
    switch (leaf) {
      case "Cut":
        clip.current = activeText();
        editText(() => "");
        break;
      case "Copy":
        clip.current = activeText();
        break;
      case "Paste":
        if (clip.current) editText((c, f) => (f ? "" : c) + clip.current);
        break;
      case "Select All":
        patch((x) => ({ ...x, fresh: true }));
        break;
      case "Clear All":
        patch((x) => ({ ...emptySeq(), start: x.start, end: x.end, focus: "editor", tab: x.tab, rtype: x.rtype }));
        break;
    }
    void d;
  };

  const onPick = (m: MenuId, path: string[]) => {
    setMenu(null);
    const leaf = path[path.length - 1]!;
    if (m === "Edit") return pickEdit(leaf);
    if (m === "Type") {
      const i = RTYPES.findIndex((t) => t.label === leaf);
      if (i >= 0) patch((d) => ({ ...d, rtype: i as RType, made: false }));
      return;
    }
    if (m === "n,an") {
      if (leaf === "n") return insert("n");
      const e = /^([abc])nE$/.exec(leaf);
      if (e) return insert(termToken(e[1] as SeqName, "E"));
      const t = /^([abc])n(?:\+([12]))?$/.exec(leaf);
      if (t) insert(termToken(t[1] as SeqName, (t[2] ? Number(t[2]) : 0) as 0 | 1 | 2));
      return;
    }
    if (m === "diamond") {
      if (leaf === "On" || leaf === "Off") {
        if (path[0] === "Σdisplay") patch((d) => ({ ...d, sigma: leaf === "On" }));
        else propsRef.current.notice("Set Sequence", "Set Sequence is not available yet.");
        return;
      }
      if (leaf === "StepDisp") return propsRef.current.notice("Set Sequence", "StepDisp is not available yet.");
      if (leaf === "Clear Sheet") return pickEdit("Clear All");
      if (leaf === "Delete Table") return patch((d) => ({ ...d, made: false, sel: null, graph: "off", tr: null, link: false, focus: d.focus === "graph" ? "editor" : d.focus, full: d.full === "graph" ? "editor" : d.full }));
      if (leaf === "ReTable") return patch((d) => ({ ...d, made: true }));
      if (leaf === "Link") return startLink();
      return propsRef.current.notice(leaf, `${leaf} is not available yet.`);
    }
    if (m === "Graph") return startGraph(leaf === "Connect" ? "connect" : "plot");
    if (m === "Zoom") return pickZoom(leaf);
    if (m === "Analysis") return startTrace();
    // gear
    switch (leaf) {
      case "Keyboard":
        propsRef.current.onKeyboard();
        break;
      case "Main":
        propsRef.current.gotoApp("main");
        break;
      default:
        propsRef.current.gear(leaf);
    }
  };

  const toolbar = (id: string) => {
    const d = docRef.current;
    switch (id) {
      case "grid":
        makeTable();
        break;
      case "kinds":
        setKinds(true);
        break;
      case "input":
        openInput();
        break;
      case "type":
        if (d.tab === "recursive") setMenu("Type");
        else insert("n");
        break;
      case "erase":
        editText(() => "");
        break;
      case "editor":
        patch((x) => ({ ...x, focus: "editor", graph: "off", tr: null, link: false, full: x.full ? "editor" : null }));
        break;
      case "graph":
        startGraph("connect");
        break;
      case "plot":
        startGraph("plot");
        break;
      case "cobweb":
        startGraph("cobweb");
        break;
      case "vw":
        openViewWindow();
        break;
      case "run":
        propsRef.current.notice("RUN", "RUN is not available yet.");
        break;
      default:
        propsRef.current.notice("Sequence", "That button is not available yet.");
    }
  };

  // ---- keys ----
  const key = (a: Act): boolean => {
    if (a.k === "tab") {
      const c = inputRef.current;
      const ts = c ? c.spec.fields.filter((x): x is Extract<typeof x, { t: "text" }> => x.t === "text") : [];
      if (!c || !ts.length) return false;
      const at = ts.findIndex((x) => x.id === c.focus);
      setInput({ ...c, focus: ts[(at + (a.back ? -1 : 1) + ts.length) % ts.length]!.id, fresh: true });
      return true;
    }
    if (a.k === "selall") return true;
    if (propsRef.current.dialog) return true;
    const c = inputRef.current;
    if (c) {
      const f = c.focus;
      const edit = (fn: (cur: string, fresh: boolean) => string) => f && setInput({ ...c, values: { ...c.values, [f]: fn(c.values[f] ?? "", c.fresh) }, fresh: false });
      if (a.k === "text") edit((cur, fresh) => (fresh ? a.t : cur + a.t));
      else if (a.k === "back") edit((cur, fresh) => (fresh ? "" : cur.slice(0, -1)));
      else if (a.k === "exe") {
        const texts = c.spec.fields.filter((x) => x.t === "text");
        const at = texts.findIndex((x) => "id" in x && x.id === f);
        if (at >= 0 && at < texts.length - 1) setInput({ ...c, focus: (texts[at + 1] as { id: string }).id, fresh: true });
        else inputButton("OK");
      }
      return true;
    }
    if (menu || kinds) return true;
    const d = docRef.current;
    if (d.focus === "graph") {
      // EXE draws the next segment of the cobweb
      if (a.k === "exe" && d.graph === "cobweb") patch((x) => ({ ...x, web: Math.min(x.web + 1, 400) }));
      return true;
    }
    if (d.focus === "table") {
      if (a.k === "exe") {
        // EXE in the table is a no-op here (cell values are read-only)
      }
      return true;
    }
    switch (a.k) {
      case "text": {
        const ch = a.t === "*" ? "×" : a.t === "−" ? "-" : a.t;
        if (ch.length === 1 && /^[0-9.+\-×÷/^()nπeᴇ]$/.test(ch)) insert(ch === "e" ? "e" : ch);
        break;
      }
      case "fn":
        if (d.part === "expr") editText((cur, fresh) => (fresh ? "" : cur) + a.t.replace(/\)$/, "") );
        break;
      case "back":
        editText((cur, fresh) => (fresh ? "" : dropLast(cur)));
        break;
      case "exe":
        // EXE ends the line: from a formula to its first initial value, then on to the next sequence
        patch((x) => {
          const names = x.tab === "recursive" ? initNames(x) : [];
          const part = x.part === "expr" ? (names.length ? "i0" : "expr") : x.part === "i0" && names.length > 1 ? "i1" : "expr";
          const row = part === "expr" && (x.part !== "expr" || !names.length) ? Math.min(x.row + 1, 2) : x.row;
          return { ...x, part: part as SeqDoc["part"], row, fresh: part !== "expr" };
        });
        break;
      case "copy":
        clip.current = activeText();
        break;
      case "paste":
        if (clip.current) editText((c, f) => (f ? "" : c) + clip.current);
        break;
      default:
        break;
    }
    return true;
  };
  const cursor = (dir: "left" | "right" | "up" | "down"): boolean => {
    if (propsRef.current.dialog || inputRef.current) return true;
    const d = docRef.current;
    const t = buildTable(d);
    if (d.focus === "graph") {
      const tr = d.tr;
      if (tr && d.graph !== "cobweb") patch((x) => ({ ...x, tr: traceStep(x, tr, dir) }));
      return true;
    }
    if (d.focus === "table" && t) {
      const [r, c] = d.sel ?? [0, 0];
      const nr = Math.min(Math.max(r + (dir === "down" ? 1 : dir === "up" ? -1 : 0), 0), Math.max(t.rows.length - 1, 0));
      const nc = Math.min(Math.max(c + (dir === "right" ? 1 : dir === "left" ? -1 : 0), 0), t.heads.length - 1);
      patch((x) => ({ ...x, sel: [nr, nc], tscroll: Math.min(Math.max(x.tscroll, nr - 8), nr) }));
      return true;
    }
    if (d.focus === "editor" && (dir === "up" || dir === "down")) {
      const order: { row: number; part: SeqDoc["part"] }[] = [];
      for (let i = 0; i < 3; i++) {
        order.push({ row: i, part: "expr" });
        if (d.tab === "recursive") initNames(d).forEach((_, k) => order.push({ row: i, part: k ? "i1" : "i0" }));
      }
      const at = order.findIndex((o) => o.row === d.row && o.part === d.part);
      const nx = order[Math.min(Math.max(at + (dir === "down" ? 1 : -1), 0), order.length - 1)]!;
      patch((x) => ({ ...x, row: nx.row, part: nx.part, fresh: nx.part !== "expr" }));
    }
    return true;
  };
  const icon = (name: string) => {
    if (name === "Resize") patch((d) => ({ ...d, full: d.full ? null : d.focus }));
    else if (name === "Swap") patch((d) => (d.full ? d : { ...d, swapped: !d.swapped }));
    else if (name === "Esc") {
      // with nothing open, Esc ends a trace or link trace
      if (!menu && !kinds && !input) patch((d) => ({ ...d, tr: null, link: false }));
      setMenu(null);
      setKinds(false);
      setInput(null);
    } else if (name === "Settings") setMenu("gear");
  };
  p.handle.current = { key, cursor, icon };

  // ---- layout ----
  const topId = doc.graph !== "off" ? "graph" : "editor";
  const showEditor = doc.full ? doc.full === topId : true;
  const showTable = doc.full ? doc.full === "table" : true;
  const bottom = kb ? KB_Y : STATUS_Y;
  // Swap puts the table above; with a full-screen window or the soft keyboard up there is one window, so no swap shows
  const sw = doc.swapped && !doc.full && !kb;
  const edTop = doc.full === topId ? FULL_TOP : sw ? TB_TOP : ED_TOP;
  const edH = doc.full === topId ? bottom - FULL_TOP - 1 : sw ? TB_H : kb && doc.focus === topId ? bottom - ED_TOP - 1 : ED_H;
  const tbTop = doc.full === "table" ? FULL_TOP : sw ? ED_TOP : TB_TOP;
  const tbH = doc.full === "table" ? bottom - FULL_TOP - 1 : sw ? ED_H : kb && doc.focus === "table" ? bottom - TB_TOP - 1 : TB_H;
  const bar = SEQ_BARS[doc.focus];
  const { row: titleRow, left: dropLeft } = useTitleDrop(menu);
  const menuNodes = menu === "diamond" ? (doc.focus === "editor" ? DIAMOND_EDITOR : DIAMOND_TABLE) : menu ? MENUS[menu] : [];
  const order1 = RTYPES[doc.rtype]!.order === 1;
  const disabled = (path: string[]) => {
    if (menu === "gear") return path[0] === "Close";
    if (menu === "Type") return !isRec;
    if (menu === "n,an") {
      const l = path[path.length - 1]!;
      if (!isRec) return l !== "n" && l !== "Explicit" && path.length === 1;
      if (/n\+2$/.test(l)) return true;
      if (/n\+1$/.test(l)) return order1;
    }
    return false;
  };
  const zones = SEQ_TOOLBAR_ZONES[doc.focus];

  const selStyleBox = (focus: boolean): CSSProperties => (focus ? { boxShadow: `0 0 0 3px ${C.classpadActive}` } : {});

  return (
    <div data-classpad-screen data-sequence className="relative select-none overflow-hidden bg-classpadScreen" style={{ width: SCREEN_W, height: SCREEN_H }}>
      {/* menu bar */}
      <div className="absolute left-0 top-0 z-[25] border-b border-classpadBarLine bg-classpadBar" style={{ width: SCREEN_W, height: MENU_H }}>
        <button type="button" aria-label="Settings" className="absolute" style={{ left: 8, top: 3, ...(menu === "gear" ? { ...selStyle, left: 3, top: 0, width: 35, height: 26, display: "flex", alignItems: "center", justifyContent: "center" } : {}) }} onClick={() => setMenu(menu === "gear" ? null : "gear")}>
          <GearIcon />
        </button>
        <MenuTitles
          rowRef={titleRow}
          ids={bar.map((b) => b.id)}
          open={menu}
          labelButtons
          onToggle={(id) => setMenu(menu === id ? null : id)}
          renderTitle={(id) =>
            id === "diamond" ? <DiamondMark labelled={false} /> : id === "n,an" ? (
              <span className="inline-flex"><SkinText role="menu">n,a</SkinText><span style={SUB}><SkinText role="mathsmall">n</SkinText></span></span>
            ) : (
              <SkinText role="menu">{id}</SkinText>
            )
          }
        />
        <span className="absolute" style={{ left: 294, top: 2 }}>
          <CloseBox dim />
        </span>
      </div>

      {/* toolbar */}
      <div className="absolute left-0 overflow-hidden" style={{ top: TOOLBAR_Y, width: SCREEN_W, height: TOOLBAR_H }}>
        <ToolFaces
          zones={zones
            .filter(([id]) => !(doc.focus === "editor" && doc.tab === "explicit" && id === "type"))
            .map(([id, x, w]) => [id === "type" && w <= 26 ? "dropdown" : (SEQ_GLYPH[id] ?? "dropdown"), x, w] as const)}
        />
        {doc.focus === "editor" && doc.tab === "explicit" && (
          <span className="absolute top-0 bg-classpadBar" style={{ left: 104, width: 68, height: TOOLBAR_H }} />
        )}
        {doc.focus === "editor" && doc.tab === "explicit" && (
          <span className="pointer-events-none absolute flex items-center justify-center border border-classpadKeyEdge bg-classpadKey" style={{ left: 106, top: 2, width: 40, height: TOOLBAR_H - 5, borderRadius: 4 }}>
            <SkinText role="menu">n</SkinText>
          </span>
        )}
        {zones.filter(([id, x]) => !(doc.focus === "editor" && doc.tab === "explicit" && id === "type" && x >= 140)).map(([id, x, w], i) => (
          <button key={`${id}${i}`} type="button" aria-label={doc.focus === "editor" && doc.tab === "explicit" && id === "type" ? "n" : (ARIA[id] ?? id)} className="absolute top-0" style={{ left: x, width: w, height: TOOLBAR_H }} onClick={() => toolbar(id)} />
        ))}
      </div>

      {showEditor && doc.graph !== "off" && (
        <SequenceGraphPane
          doc={doc}
          table={table}
          top={edTop}
          height={edH}
          ring={selStyleBox(doc.focus === "graph" && !doc.full)}
          onFocus={() => patch((d) => ({ ...d, focus: "graph", full: d.full ? "graph" : null }))}
          label={webOf(doc, 0) ? <SeqText text={webLabelText(doc, webOf(doc, 0)!.name)} tint={C.classpadCurve1} /> : null}
        />
      )}
      {showEditor && doc.graph === "off" && (
        <EditorPane
          doc={doc}
          top={edTop}
          height={edH}
          focused={doc.focus === "editor"}
          ring={selStyleBox(doc.focus === "editor" && !doc.full)}
          onTab={(t) => patch((d) => ({ ...d, tab: t, row: 0, part: "expr", fresh: false, made: false }))}
          onCheck={(i) => setRow(i, (r) => ({ ...r, on: !r.on }))}
          onLine={(row, part) => patch((d) => ({ ...d, focus: "editor", row, part, fresh: part !== "expr" }))}
          onFocus={() => patch((d) => ({ ...d, focus: "editor", full: d.full ? "editor" : null }))}
        />
      )}
      {showTable && (
        <TablePane
          doc={doc}
          table={table}
          top={tbTop}
          height={tbH}
          ring={selStyleBox(doc.focus === "table" && !doc.full)}
          onFocus={() => patch((d) => ({ ...d, focus: "table", full: d.full ? "table" : null }))}
          onSel={(r, c) => patch((d) => ({ ...d, focus: "table", sel: [r, c] }))}
          onScroll={(s) => patch((d) => ({ ...d, tscroll: s }))}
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
          {(["angle", "complex"] as const).map((f) => (
            <StatusButton key={f} onClick={() => p.onStatus(f)}>
              <SkinText role="status">{p.settings[f]}</SkinText>
            </StatusButton>
          ))}
        </StatusRow>
        <span className="absolute" style={{ left: 270, top: 9, width: 1, height: 21, background: C.classpadKeyHi2 }} />
        <span className="absolute" style={{ left: 272, top: 9, width: 1, height: 21, background: C.classpadKeyHi2 }} />
      </div>

      {kinds && <KindsPanel current={doc.tkind} onPick={(k) => { setKinds(false); patch((d) => ({ ...d, tkind: k })); makeTable(k); }} onClose={() => setKinds(false)} />}
      {menu && <DropMenu key={menu} nodes={menuNodes} left={dropLeft} disabled={disabled} onPick={(pp) => onPick(menu, pp)} onClose={() => setMenu(null)} />}
      {input && <DialogView d={input} bottom={bottom} onChange={(id, v) => setInput((c) => (c ? { ...c, values: { ...c.values, [id]: v } } : c))} onFocus={(id) => setInput((c) => (c ? { ...c, focus: id, fresh: true } : c))} onButton={inputButton} />}
      {p.dialog && <DialogView d={p.dialog} bottom={bottom} onChange={p.onDialogChange} onFocus={p.onDialogFocus} onButton={p.onDialogButton} />}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------- the editor

function EditorPane({
  doc, top, height, focused, ring, onTab, onCheck, onLine, onFocus,
}: {
  doc: SeqDoc;
  top: number;
  height: number;
  focused: boolean;
  ring: CSSProperties;
  onTab: (t: SeqDoc["tab"]) => void;
  onCheck: (i: number) => void;
  onLine: (row: number, part: SeqDoc["part"]) => void;
  onFocus: () => void;
}) {
  const isRec = doc.tab === "recursive";
  const t = RTYPES[doc.rtype]!;
  const names = t.order === 1 ? [t.first] : [t.first, t.first + 1];
  const rows = isRec ? doc.rec : doc.exp;
  const pitch = isRec ? ROW_REC * 1 + (names.length - 1) * 26 : ROW_EXP;
  const tab = (id: SeqDoc["tab"], label: string, x: number, w: number) => (
    <button key={id} type="button" aria-label={label} onClick={() => onTab(id)} className="absolute flex items-center justify-center" style={{ left: x, top: 3, width: w, height: 21, border: frame, borderBottom: doc.tab === id ? "none" : frame, borderRadius: "6px 6px 0 0", background: doc.tab === id ? C.classpadScreen : C.classpadBar, zIndex: 2 }}>
      <SkinText role="tab">{label}</SkinText>
    </button>
  );
  return (
    <div data-pane="editor" className="absolute bg-classpadScreen" style={{ left: 3, top, width: 314, height, border: frame, ...ring }} onPointerDown={onFocus}>
      <div className="absolute" style={{ left: 0, right: 0, top: 23, height: 1, background: C.classpadFrame }} />
      {tab("recursive", "Recursive", 4, 69)}
      {tab("explicit", "Explicit", 77, 76)}
      {rows.map((r, i) => {
        const y = 30 + i * pitch;
        const colour = COLOURS[SEQ_NAMES[i]!];
        const name = SEQ_NAMES[i]!;
        const activeExpr = focused && doc.row === i && doc.part === "expr";
        return (
          <div key={i}>
            <button type="button" aria-label={`Sequence ${name}`} onClick={() => onCheck(i)} className="absolute flex items-center justify-center bg-classpadScreen" style={{ left: 8, top: y + 1, width: 17, height: 17, border: `1px solid ${C.classpadTickEdge}` }}>
              {r.on && (
                <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden className="stroke-classpadInk" fill="none" strokeWidth="2">
                  <path d="M1 6 L5 10 L11 1" />
                </svg>
              )}
            </button>
            <div data-line={`${name}-expr`} className="absolute flex items-center" style={{ left: 32, top: y + 1, height: 24, width: 270 }} onClick={() => onLine(i, "expr")}>
              <Name name={name} sub={isRec ? (t.order === 1 ? "n+1" : "n+2") : "nE"} tint={colour} />
              <span style={{ color: colour }}>
                <SkinText role="math" colour="text-[inherit]">{r.expr ? "=" : ":"}</SkinText>
              </span>
              {r.expr ? (
                <span style={activeExpr && doc.fresh ? { background: C.classpadActive } : undefined}><SeqText text={r.expr} tint={colour} /></span>
              ) : (
                <span className="ml-[3px] inline-block" style={{ width: 8, height: 13, border: `1px solid ${colour}`, ...(activeExpr ? { background: C.classpadSel } : {}) }} />
              )}
              {activeExpr && r.expr && !doc.fresh && <span className="inline-block" style={{ width: 1, height: 18, background: C.classpadInk }} />}
            </div>
            {isRec &&
              names.map((k, j) => {
                const part = j ? "i1" : "i0";
                const active = focused && doc.row === i && doc.part === part;
                return (
                  <div key={j} data-line={`${name}-${part}`} className="absolute flex items-center" style={{ left: 50, top: y + 26 + j * 26, height: 24 }} onClick={() => onLine(i, part)}>
                    <Name name={name} sub={String(k)} />
                    <SkinText role="math">=</SkinText>
                    <span style={active && doc.fresh ? { background: C.classpadActive } : undefined}>
                      <SkinText role="math" colour={active && doc.fresh ? "text-classpadScreen" : undefined}>{r.init[j]}</SkinText>
                    </span>
                    {active && !doc.fresh && <span className="inline-block" style={{ width: 1, height: 18, background: C.classpadInk }} />}
                  </div>
                );
              })}
          </div>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------- the table

function TablePane({
  doc, table, top, height, ring, onFocus, onSel, onScroll,
}: {
  doc: SeqDoc;
  table: SeqTable | null;
  top: number;
  height: number;
  ring: CSSProperties;
  onFocus: () => void;
  onSel: (r: number, c: number) => void;
  onScroll: (s: number) => void;
}) {
  const split = !doc.full;
  const [hs, setHs] = useState(0);
  const entryH = 27;
  const listH = height - entryH;
  const headY = split ? 20 : 22;
  const firstY = headY + 21;
  const visible = Math.max(1, Math.floor((listH - 22 - firstY) / ROW_PITCH));
  const heads = table?.heads ?? [{ text: "n", kind: "n" as const }, { text: "a", seq: "a" as const, kind: "an" as const }];
  const sel = doc.sel;
  const selText = table && sel ? (sel[1] === 0 ? String(table.rows[sel[0]]?.[0] ?? "") : seqNum(table.rows[sel[0]]?.[sel[1]] ?? null)) : "";
  const shown = table ? table.rows.slice(doc.tscroll, doc.tscroll + visible) : [];
  const nCols = heads.length;
  const maxHs = Math.max(0, nCols - 3);
  const hsel = Math.min(hs, maxHs);
  const colX = (i: number) => 14 + (i - hsel) * (COL_W + 5);
  const colour = (i: number) => (i === 0 ? undefined : COLOURS[heads[i]!.seq ?? "a"]);
  const barRows = table ? table.rows.length : 0;
  return (
    <div data-pane="table" className="absolute bg-classpadScreen" style={{ left: 3, top, width: 314, height, border: frame, ...ring }} onPointerDown={onFocus}>
      <div className="absolute overflow-hidden" style={{ left: 0, top: 0, width: 291, height: listH - 22 }}>
        {doc.full && doc.tab === "recursive" && table && (
          <span className="absolute" style={{ left: 6, top: 2 }}>
            <SeqText text={`[a:${RTYPES[doc.rtype]!.order}]=${doc.rec[0]!.expr}`} tint={C.classpadCurve1} />
          </span>
        )}
        {heads.map((h, i) => (
          <div key={i} className="absolute" style={{ left: colX(i), top: headY, width: COL_W - 4, textAlign: "center" }}>
            <div className="flex items-center justify-center" style={{ height: 20 }}>
              {h.kind === "n" ? (
                <SkinText role="math">n</SkinText>
              ) : h.kind === "an" ? (
                <Name name={h.seq!} sub={doc.tab === "explicit" ? "nE" : "n"} tint={colour(i)} />
              ) : (
                <span style={{ color: colour(i) }}><SkinText role="math" colour="text-[inherit]">{h.text}</SkinText></span>
              )}
            </div>
            <div style={{ height: 1, background: i === 0 ? C.classpadCurve1 : C.classpadCurve1 }} />
          </div>
        ))}
        {/* the matrix brackets */}
        <span className="absolute" style={{ left: 8, top: firstY - 2, width: 4, height: Math.max(ROW_PITCH, (table ? Math.min(visible, shown.length || 1) : 1) * ROW_PITCH + 2), borderLeft: `1px solid ${C.classpadCurve1}`, borderTop: `1px solid ${C.classpadCurve1}`, borderBottom: `1px solid ${C.classpadCurve1}` }} />
        <span className="absolute" style={{ left: colX(nCols - 1) + COL_W - 6, top: firstY - 2, width: 4, height: Math.max(ROW_PITCH, (table ? Math.min(visible, shown.length || 1) : 1) * ROW_PITCH + 2), borderRight: `1px solid ${C.classpadCurve1}`, borderTop: `1px solid ${C.classpadCurve1}`, borderBottom: `1px solid ${C.classpadCurve1}` }} />
        {!table && (
          <div className="absolute" style={{ left: 0, top: firstY, width: 288 }}>
            {heads.map((_, i) => (
              <span key={i} className="absolute flex items-center justify-end" style={{ left: colX(i), top: 0, width: COL_W - 4, height: ROW_PITCH, paddingRight: 6 }}>
                <SkinText role="math">Null</SkinText>
              </span>
            ))}
          </div>
        )}
        {shown.map((r, ri) => (
          <div key={ri} className="absolute" style={{ left: 0, top: firstY + ri * ROW_PITCH, width: 288, height: ROW_PITCH }}>
            {r.map((v, ci) => {
              const on = sel && sel[0] === doc.tscroll + ri && sel[1] === ci;
              return (
                <button key={ci} type="button" data-cell={`${doc.tscroll + ri}.${ci}`} onClick={() => onSel(doc.tscroll + ri, ci)} className="absolute flex items-center justify-end" style={{ left: colX(ci), top: 0, width: COL_W - 4, height: ROW_PITCH, paddingRight: 6, background: on ? (ci === 0 ? C.classpadInk : colour(ci)) : undefined }}>
                  <SkinText role="math" colour={on ? "text-classpadScreen" : undefined}>
                    <span style={on ? undefined : { color: colour(ci) }}>{ci === 0 ? String(v) : cellText(v)}</span>
                  </SkinText>
                </button>
              );
            })}
          </div>
        ))}
      </div>
      {/* vertical scroll bar */}
      <div className="absolute" style={{ right: 0, top: 0, width: 21, height: listH }}>
        <div className="absolute bg-classpadTrack" style={{ left: 0, top: 26, width: 21, height: listH - 52 }} />
        <button type="button" aria-label="Scroll up" className="absolute left-0 top-[2px]" onClick={() => onScroll(Math.max(0, doc.tscroll - 1))}>
          <ScrollUp />
        </button>
        <button type="button" aria-label="Scroll down" className="absolute left-0" style={{ bottom: 2 }} onClick={() => onScroll(Math.min(Math.max(0, barRows - visible), doc.tscroll + 1))}>
          <ScrollDown />
        </button>
      </div>
      {/* horizontal scroll bar */}
      <div className="absolute" style={{ left: 0, top: listH - 22, width: 291, height: 21 }}>
        <div className="absolute bg-classpadTrack" style={{ left: 24, top: 0, width: 291 - 48, height: 21 }} />
        <button type="button" aria-label="Scroll left" className="absolute left-0 top-0" style={{ transform: "rotate(-90deg)" }} onClick={() => setHs(Math.max(0, hsel - 1))}>
          <ScrollUp />
        </button>
        <button type="button" aria-label="Scroll right" className="absolute right-0 top-0" style={{ transform: "rotate(90deg)" }} onClick={() => setHs(Math.min(maxHs, hsel + 1))}>
          <ScrollUp />
        </button>
      </div>
      {/* the line under the table: the selected cell in full, and the copy and paste buttons */}
      <div className="absolute left-0 bg-classpadScreen" style={{ top: listH, width: 312, height: entryH, borderTop: frame }}>
        <span className="absolute flex items-center" style={{ left: 4, top: 0, height: entryH - 1 }}>
          <SkinText role="math">{selText}</SkinText>
        </span>
        <span className="absolute" style={{ right: 0, top: 0 }}>
          <CopyPastePair />
        </span>
      </div>
    </div>
  );
}

/** The table-kind drop-down: five buttons stacked under the table button. */
function KindsPanel({ current, onPick, onClose }: { current: TKind; onPick: (k: TKind) => void; onClose: () => void }) {
  const glyph = ["▦", "b−a", "b/a", "a/b", "a+b"];
  return (
    <>
      <div className="absolute inset-0 z-10" onPointerDown={onClose} />
      <div className="absolute z-20 bg-classpadScreen" style={{ left: 3, top: 64, width: 48, border: frame, boxShadow: `2px 2px 2px ${C.classpadShadow}` }}>
        {TKINDS.map((k, i) => (
          <button key={k} type="button" aria-label={k} className="flex w-full items-center justify-center" style={{ height: 30, ...(i === current ? selStyle : {}) }} onClick={() => onPick(i as TKind)}>
            <SkinText role="keysmall" colour="text-classpadInk">{glyph[i]}</SkinText>
          </button>
        ))}
      </div>
    </>
  );
}
