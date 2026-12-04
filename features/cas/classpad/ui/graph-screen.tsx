// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
"use client";
import { useEffect, useMemo, useRef, useState, type Dispatch, type MutableRefObject, type PointerEvent as ReactPointerEvent, type ReactNode, type SetStateAction } from "react";
import { classpadColors as C } from "@/shared/lib/tokens";
import { parse } from "../../math/ast";
import { print } from "../../math/print";
import { MathView } from "../../math/render";
import { selection as editSelection, setRow, type EditState } from "../../math/editor";
import { astToRow, rowToLinear } from "../../math/tree";
import type { Giac } from "../../engine/evaluate";
import type { ClassPadSettings } from "../engine";
import { parseClassPad } from "../engine/parse";
import { CloseBox, CopyPastePair, GearIcon, ScrollDown, ScrollUp } from "../skin/icons/chrome";
import { ToolFaces } from "../skin/icons/ToolFaces";
import type { GlyphId } from "../skin/icons/glyphs";
import { roleStyle, SkinText } from "../skin/SkinText";
import { KB_Y, MENU_H, SCREEN_H, SCREEN_W, STATUS_H, STATUS_Y, TOOLBAR_H, TOOLBAR_Y } from "../skin/metrics";
import type { ClassPadDoc, StatusField } from "../state/doc";
import { DEFAULT_FORMAT, lineColour, lineLabel, lineSign, type GLine, type GraphDoc, type LineKind, type Pane, type Rel, type VWin } from "../state/graph-doc";
import {
  CONFIRM, GT_BOUNDS, GT_CIRCLE, GT_DRAW_SHADE, GT_GRAPH_FORMAT_FIELDS, GT_MODIFY, GT_POINT, GT_SHEET_NAME, GT_TABLE_INPUT, GT_TEXT, GT_TWO_POINTS, GT_VIEW_WINDOW_IDS, GT_X_VALUE, GT_Y_VALUE, GT_ZOOM_FACTOR,
  gtViewWindowFields, promptFields,
} from "./app-dialogs";
import { DialogView, type DialogSpec, type DialogState, type Values } from "./dialog";
import type { Act } from "./key-data";
import { DropMenu, selStyle } from "./menu";
import type { MenuNode } from "./menu-tree";
import { textWidth } from "./measure";
import { MenuTitles, StatusButton, StatusRow, useTitleDrop } from "./bar-text";
import { GT_BARS as BARS, GT_TOOLBAR_ZONES, type GtMenuKey as MenuKey } from "./menu-bars";
import {
  boxWindow, CANVAS_H, CANVAS_W, DOTS_X, fmtCoord, fmtTick, fname, gsolve, initialWindow, integralBetween, integral, integerWindow, mapper,
  quickWindow, readable, roundWindow, sampleColumns, sampleParam, sampleRows, slopeOf, splitShade, squareWindow, trigWindow, typedNumber, xdot, ydot, zoomBy,
  defineLines, type Pt,
  paramsIn, numberSegs, segsText, segsCompute, bumpSeg, countNumbers, fmtParam, type Seg, type ParamVals,
} from "./graph-core";
import { SliderPanel, SLIDER_H, snap, startDyn, type Dyn } from "./graph-slider";
import { axisPos, drawGraph, type CurveData, type Overlay, type Sketch, CURVE_COLOURS } from "./graph-draw";
import {
  GT_ANALYSIS, GT_EDIT, GT_EDITOR_DIAMOND, GT_FILE, GT_GEAR, GT_GRAPH_DIAMOND, GT_TABLE_DIAMOND, GT_TABLE_EDIT, GT_TFACT, GT_TGRAPH, GT_TYPE, GT_ZOOM, VW_FILE, VW_MEMORY,
} from "./graph-menus";

/** What the app shell asks of the Graph & Table screen from its keys and icons. */
export type GraphHandle = {
  cursor: (d: "left" | "right" | "up" | "down") => boolean;
  key: (a: Act) => boolean;
  esc: () => boolean;
  /** The Graph Editor's input line is the one keys edit. */
  editing: () => boolean;
  exe: () => boolean;
  gear: () => void;
};

type Tool =
  | { k: "trace"; cur: number; x: number; y: number; dy?: number }
  | { k: "solve"; label: string; pts: Pt[]; i: number; curve: number; dy?: number }
  | { k: "bound"; item: string; stage: "Lower" | "Upper"; x: number; y: number; lower?: number; curve: number; cands?: Pt[]; ci: number }
  | { k: "integral"; label: string; a: number; b: number; v: number; curve: number; g?: number; squared?: boolean }
  | { k: "box" }
  | { k: "sketch"; item: string; x: number; y: number; step: number; p1?: [number, number]; text?: string; curve: number };

/** Direct Modify: the graphs it can change, each one's expression cut at its numbers, and the number picked. */
type Mod = { lines: number[]; at: number; segs: Record<number, Seg[]>; sel: number; step: number };

type Props = {
  doc: ClassPadDoc;
  patchGraph: (fn: (g: GraphDoc) => GraphDoc) => void;
  giac: () => Giac | null;
  ready: boolean;
  onStatus: (f: StatusField) => void;
  openDialog: (spec: DialogSpec, values: Values, onButton: (b: string, v: Values) => void) => void;
  notice: (title: string, message: string) => void;
  confirm: (title: string, message: string, onOk: () => void) => void;
  gear: (leaf: string) => void;
  gotoApp: (a: "main" | "launcher") => void;
  /** Main's lower graph window was closed from the graph screen. */
  onCloseLower: () => void;
  dialog: DialogState | null;
  onDialogChange: (id: string, v: string) => void;
  onDialogFocus: (id: string, caret?: number) => void;
  onDialogButton: (b: string) => void;
  keyboard: ReactNode;
  handle: MutableRefObject<GraphHandle | null>;
  clip: MutableRefObject<string>;
  onPickEdit: (c: EditState["cursor"]) => void;
  onSelectEdit: (a: EditState["cursor"], b: EditState["cursor"]) => void;
  /** The Main work area as the upper pane, when entered from Main. */
  mainSnapshot?: (height: number, top?: number) => ReactNode;
};

const mathStyle = roleStyle("math");
const FRAME = `1px solid ${C.classpadFrame}`;
/** Toolbar buttons by state: [id, x, width]. */
const TOOLBARS: Record<string, { zones: [string, number, number][] }> = {
  editor: { zones: GT_TOOLBAR_ZONES.editor! },
  graph: { zones: GT_TOOLBAR_ZONES.graph! },
  graph2: { zones: GT_TOOLBAR_ZONES.graph2! },
  table: { zones: GT_TOOLBAR_ZONES.table! },
};

const KINDS: Record<string, { kind: LineKind; rel: Rel }> = {
  "y=Type": { kind: "y", rel: "=" },
  "r=Type": { kind: "r", rel: "=" },
  ParamType: { kind: "param", rel: "=" },
  "x=Type": { kind: "x", rel: "=" },
  ShadeType: { kind: "shade", rel: "=" },
};
const ineqKind = (leaf: string): { kind: LineKind; rel: Rel } => ({ kind: leaf[0] === "y" ? "yineq" : "xineq", rel: leaf[1] as Rel });

const num = (n: number) => fmtCoord(n, 12);
const printText = (text: string): string => {
  try {
    return print(parseClassPad(text)).replace(/[*×]/g, "·");
  } catch {
    return text;
  }
};
export const lineRow = (text: string) => {
  try {
    return astToRow(parseClassPad(text));
  } catch {
    return [];
  }
};

/** Define the sheet's engine functions and sample every ticked line over the window. */
export async function computeCurves(giac: Giac, lines: GLine[], win: VWin, settings: ClassPadSettings, canvasH: number, vals?: ParamVals): Promise<CurveData[]> {
  const ok = await defineLines(giac, lines, settings, vals);
  const out: CurveData[] = [];
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i]!;
    if (!l.on || (!l.text.trim() && l.kind !== "param")) continue;
    const base = { i, colour: lineColour(i), style: l.style, kind: l.kind, rel: l.rel };
    const f = fname(i);
    if (!ok.has(f)) continue;
    if (l.kind === "y" || l.kind === "yineq") out.push({ ...base, cols: await sampleColumns(giac, f, win) });
    else if (l.kind === "x" || l.kind === "xineq") out.push({ ...base, rows: await sampleRows(giac, f, win, canvasH) });
    else if (l.kind === "r" || l.kind === "param") {
      if (l.kind === "param" && !ok.has(fname(i, 1))) continue;
      out.push({ ...base, pts: await sampleParam(giac, l.kind, i, win) });
    } else if (l.kind === "shade") {
      const sh = splitShade(l.text);
      if (!sh || !ok.has(fname(i, 1))) continue;
      out.push({
        ...base,
        cols: await sampleColumns(giac, f, win),
        hi: await sampleColumns(giac, fname(i, 1), win),
        from: sh.from ? await typedNumber(giac, sh.from, settings) : undefined,
        to: sh.to ? await typedNumber(giac, sh.to, settings) : undefined,
      });
    }
  }
  return out;
}

type Rect = { pane: Pane; idx: 0 | 1; top: number; bottom: number; focused: boolean };

export function GraphScreen(p: Props) {
  const { doc } = p;
  const g = doc.graph;
  const settings = doc.settings;
  const sheet = g.sheets[g.sheet]!;
  const kb = doc.keyboard;
  // With Main above, the graph is the lower window; Swap in Main's pair puts it above.
  const pane0: Pane = g.withMain ? (doc.mainSwap ? "graph" : "main") : g.panes[0];
  const pane1: Pane | null = g.withMain ? (doc.mainSwap ? "main" : "graph") : g.panes[1];
  const panes: [Pane, Pane | null] = [pane0, pane1];
  const [menu, setMenu] = useState<MenuKey | null>(null);
  const [tool, setTool] = useState<Tool | null>(null);
  const [curves, setCurves] = useState<CurveData[]>([]);
  const [sketches, setSketches] = useState<Sketch[]>([]);
  const [msg, setMsg] = useState("");
  const [scroll, setScroll] = useState(0);
  const [over, setOver] = useState<Overlay>({});
  const [table, setTable] = useState<{ xs: number[]; cols: { i: number; name: string; vals: number[] }[]; sel: [number, number]; top: number } | null>(null);
  const [typeGrid, setTypeGrid] = useState(false);
  const [trackDy, setTrackDy] = useState<number | null>(null);
  const seq = useRef(0);
  const [mod, setMod] = useState<Mod | null>(null);
  const [modCurves, setModCurves] = useState<CurveData[]>([]);
  const [epoch, setEpoch] = useState(0);
  const [dyn, setDyn] = useState<Dyn | null>(null);
  const [sliderMenu, setSliderMenu] = useState<number | null>(null);
  const [play, setPlay] = useState<string | null>(null);
  const dynRef = useRef<Dyn | null>(null);
  dynRef.current = dyn;
  const playRef = useRef({ dir: 1, tops: 0 });

  // ---- layout ----
  const rects: Rect[] = useMemo(() => {
    const two = panes[1] !== null;
    if (!two || g.full || kb) {
      const idx: 0 | 1 = two && g.focus === 1 ? 1 : 0;
      return [{ pane: panes[idx]!, idx, top: 69, bottom: kb && !g.full ? KB_Y - 2 : 495, focused: true }];
    }
    return [
      { pane: panes[0], idx: 0, top: 69, bottom: 279, focused: g.focus === 0 },
      { pane: panes[1]!, idx: 1, top: 285, bottom: 495, focused: g.focus === 1 },
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps -- pane0 and pane1 stand for panes
  }, [pane0, pane1, g.focus, g.full, kb]);
  const focusedPane: Pane = (panes[g.focus] ?? panes[0]) as Pane;
  const gRect = rects.find((r) => r.pane === "graph");
  const canvasH = gRect ? gRect.bottom - gRect.top - 1 - 22 : CANVAS_H;
  const win = g.win;
  const m = useMemo(() => mapper(win, canvasH), [win, canvasH]);

  // ---- curves: define the engine functions, sample them ----
  const dynVals = dyn?.vals;
  const key = JSON.stringify([sheet.lines.map((l) => [l.kind, l.rel, l.text, l.text2, l.on, l.style]), win, settings.angle, settings.complex, canvasH, p.ready, dynVals ?? null, epoch]);
  useEffect(() => {
    const giac = p.giac();
    if (!giac || !p.ready || !gRect) return;
    const my = ++seq.current;
    let dead = false;
    void (async () => {
      const out = await computeCurves(giac, sheet.lines, win, settings, canvasH, dynVals);
      if (!dead && my === seq.current) setCurves(out);
    })();
    return () => {
      dead = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- key stands for the lines, window and settings
  }, [key]);

  // ---- Direct Modify: the changed graphs, drawn thick over the originals ----
  const modKey = mod ? JSON.stringify([mod.at, mod.segs, win, canvasH]) : "";
  useEffect(() => {
    const giac = p.giac();
    if (!mod || !giac || !p.ready) {
      setModCurves([]);
      return;
    }
    let dead = false;
    const active = mod.lines[mod.at]!;
    void (async () => {
      const drawn = mod.lines.filter((i) => i === active || segsText(mod.segs[i]!) !== segsText(numberSegs(printText(sheet.lines[i]!.text))));
      const lines = sheet.lines.map((l, i) => (drawn.includes(i) ? { ...l, text: segsCompute(mod.segs[i]!), on: true } : { ...l, on: false }));
      const out = (await computeCurves(giac, lines, win, settings, canvasH)).map((c) => ({ ...c, style: c.i === active ? 4 : 3 }));
      if (!dead) setModCurves(out);
    })();
    return () => {
      dead = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- modKey stands for the changes
  }, [modKey, p.ready]);

  /** The drawn y= curves, in line order: what the G-Solve items work on. */
  const yCurves = curves.filter((c) => c.kind === "y" && c.cols);
  const names = yCurves.map((c) => fname(c.i));

  // ---- the table ----
  const tkey = JSON.stringify([g.table, sheet.lines.map((l) => [l.kind, l.text, l.text2, l.on]), settings.angle, p.ready, focusedPane === "table" || panes.includes("table")]);
  useEffect(() => {
    const giac = p.giac();
    if (!giac || !p.ready || !panes.includes("table")) return;
    let dead = false;
    void (async () => {
      const [a, b, s] = await Promise.all([typedNumber(giac, g.table.start, settings), typedNumber(giac, g.table.end, settings), typedNumber(giac, g.table.step, settings)]);
      if (![a, b, s].every(Number.isFinite) || s === 0) return;
      const xs: number[] = [];
      for (let v = a, k = 0; (s > 0 ? v <= b + 1e-9 : v >= b - 1e-9) && k < 999; k++, v = a + k * s) xs.push(Number(v.toPrecision(12)));
      await defineLines(giac, sheet.lines, settings);
      const cols: { i: number; name: string; vals: number[] }[] = [];
      const list = `[${xs.join(",")}]`;
      for (let i = 0; i < sheet.lines.length; i++) {
        const l = sheet.lines[i]!;
        if (!l.on || l.kind !== g.type.kind && !(g.type.kind === "y" && l.kind === "y")) continue;
        if (l.kind !== "y" && l.kind !== "r" && l.kind !== "param") continue;
        const parse1 = async (nm: string) => {
          const raw = await giac(`evalf(seq(${nm}(xx_),xx_,${list}))`);
          return raw.replace(/^\[|\]$/g, "").split(",").map((t) => (/^-?[\d.]+(e[-+]?\d+)?$/i.test(t.trim().replace(/e\+?/, "e")) ? Number(t.trim().replace(/e\+?/, "e")) : NaN));
        };
        cols.push({ i, name: lineLabel(l, i)[0]!, vals: await parse1(fname(i)) });
        if (l.kind === "param") cols.push({ i, name: lineLabel(l, i)[1]!, vals: await parse1(fname(i, 1)) });
      }
      if (!dead) setTable((t) => ({ xs, cols, sel: t?.sel ?? [0, 0], top: t?.top ?? 0 }));
    })();
    return () => {
      dead = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tkey]);

  // ---- canvas ----
  const canvas = useRef<HTMLCanvasElement>(null);
  const pointer = tool && (tool.k === "trace" || tool.k === "solve" || tool.k === "bound" || tool.k === "sketch") ? pointerOf(tool) : null;
  useEffect(() => {
    const cv = canvas.current;
    const ctx = cv?.getContext("2d");
    if (!cv || !ctx) return;
    const o: Overlay = { ...over, pointer: pointer ?? undefined };
    if (tool?.k === "bound" && tool.lower !== undefined) o.pointer = pointer ?? undefined;
    drawGraph(ctx, win, canvasH, g.format, modCurves.length ? [...curves, ...modCurves] : curves, sketches, o);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [curves, modCurves, win, canvasH, g.format, sketches, over, pointer?.x, pointer?.y, tool?.k]);

  // ---- patches ----
  const setG = p.patchGraph;
  const setWin = (w: VWin) => setG((x) => ({ ...x, prevWin: x.win, origWin: x.origWin ?? x.win, win: w }));
  const setLine = (i: number, fn: (l: GLine) => GLine) =>
    setG((x) => ({ ...x, sheets: x.sheets.map((s, si) => (si === x.sheet ? { ...s, lines: s.lines.map((l, li) => (li === i ? fn(l) : l)) } : s)) }));
  const selectLine = (i: number, sub: 0 | 1 = 0) =>
    setG((x) => {
      const l = x.sheets[x.sheet]!.lines[i]!;
      const row = sub ? l.row2 : l.row;
      return { ...x, active: i, sub, edit: setRow(row), focus: x.panes[0] === "editor" ? 0 : 1, type: l.text || l.kind !== "y" ? { kind: l.kind, rel: l.rel } : x.type };
    });

  const exitMod = () => {
    setMod(null);
    setModCurves([]);
    // the changed graphs redefined the engine's functions: define the sheet's own again
    setEpoch((e) => e + 1);
  };
  const unsolved = () => {
    if (mod) exitMod();
    setTool(null);
    setOver({});
    setMsg("");
    setTrackDy(null);
  };

  /** A line's expression, first drawn y= curve for single-curve items. */
  const curveName = (c: number) => names[c] ?? names[0];
  const giacNow = () => p.giac();

  // ---- editor: commit a line ----
  const commit = (): boolean => {
    const x = docGraph();
    if (x.active < 0) return true;
    const i = x.active;
    const e = x.edit;
    const text = rowToLinear(e.row).trim();
    const l = x.sheets[x.sheet]!.lines[i]!;
    if (!text) {
      // an empty line: leave it empty and go on
      selectLine(Math.min(i + 1, 19));
      return true;
    }
    if (!readable(text.replace(/\|.*$/, "").replace(/^\{(.*)\}$/, "$1").replace(/,/g, "+") || "0")) {
      p.notice("Syntax ERROR", "The entry could not be read.");
      return true;
    }
    const kind = l.text || l.kind !== "y" ? l.kind : x.type.kind;
    const rel = l.text || l.kind !== "y" ? l.rel : x.type.rel;
    const row = lineRow(text);
    const useRow = row.length ? row : e.row;
    if (kind === "param" && x.sub === 0) {
      setLine(i, (ln) => ({ ...ln, kind, rel, text, row: useRow }));
      selectLine(i, 1);
      return true;
    }
    setLine(i, (ln) => (kind === "param" ? { ...ln, kind, rel, text2: text, row2: useRow, on: true } : { ...ln, kind, rel, text, row: useRow, on: true }));
    setG((y) => ({ ...y, active: Math.min(i + 1, 19), sub: 0, edit: setRow(y.sheets[y.sheet]!.lines[Math.min(i + 1, 19)]!.row), focus: y.focus }));
    return true;
  };
  const gRef = useRef(g);
  gRef.current = g;
  const docGraph = () => gRef.current;

  // ---- dialogs ----
  const askNumber = (title: string, labels: [string, string][], init: Values, done: (v: Values) => void) =>
    p.openDialog(
      { title, fields: promptFields(labels), buttons: ["OK", "Cancel"] },
      init,
      (b, v) => b === "OK" && done(v),
    );

  // ---- G-Solve and the rest of Analysis ----
  const lookY = async (x: number, ci: number): Promise<number> => {
    const giac = giacNow();
    const nm = curveName(ci);
    if (!giac || !nm) return NaN;
    return (await gsolve(giac, "y-Cal", { names: [nm], win, input: x }))?.[0]?.y ?? NaN;
  };

  const startTrace = async () => {
    unsolved();
    const first = curves.findIndex((c) => c.kind === "y" || c.kind === "x" || c.kind === "r" || c.kind === "param");
    if (first < 0) return;
    const c = curves[first]!;
    if (c.kind === "y") {
      const x = 0;
      const y = await lookY(x, yCurves.findIndex((q) => q.i === c.i));
      setTool({ k: "trace", cur: first, x, y: Number.isFinite(y) ? y : NaN });
      refreshDy(c.i, x);
    }
  };
  const refreshDy = async (lineIdx: number, x: number) => {
    const giac = giacNow();
    if (!giac) return;
    const d = await slopeOf(giac, fname(lineIdx), x);
    setTrackDy(Number.isFinite(d) ? d : null);
  };

  const traceTo = async (cur: number, x: number) => {
    const c = curves[cur];
    if (!c || c.kind !== "y") return;
    const ci = yCurves.findIndex((q) => q.i === c.i);
    const y = await lookY(x, ci);
    setTool({ k: "trace", cur, x, y });
    if (x < win.xmin || x > win.xmax) setWin({ ...win, xmin: win.xmin + (x - (win.xmin + win.xmax) / 2), xmax: win.xmax + (x - (win.xmin + win.xmax) / 2) });
    refreshDy(c.i, x);
  };

  const runSolve = async (item: string, extra?: { input?: number; lower?: number; upper?: number; curve?: number }) => {
    const giac = giacNow();
    if (!giac) return;
    if (!names.length) {
      return;
    }
    unsolved();
    const curve = extra?.curve ?? 0;
    const pts = await gsolve(giac, item, { names, win, curve, ...extra });
    if (!pts) return;
    if (!pts.length) {
      p.notice("Error", "No solution found.");
      return;
    }
    const label = item;
    setTool({ k: "solve", label, pts, i: 0, curve });
    const nmIdx = item === "Intersection" ? yCurves[0]!.i : yCurves[curve]?.i;
    if (nmIdx !== undefined && g.format.derivative) refreshDy(nmIdx, pts[0]!.x);
  };

  const startBound = async (item: string) => {
    unsolved();
    const giac = giacNow();
    if (!giac || !names.length) return;
    let cands: Pt[] | undefined;
    if (item === "∫dx Root") cands = await gsolve(giac, "Root", { names, win, curve: 0 }) ?? undefined;
    if (item === "∫dx Intersection") cands = await gsolve(giac, "Intersection", { names, win, curve: 0 }) ?? undefined;
    if ((item === "∫dx Root" || item === "∫dx Intersection") && !cands?.length) return;
    const first = cands?.[0];
    const x = first ? first.x : 0;
    const y = first ? first.y : await lookY(0, 0);
    setTool({ k: "bound", item, stage: "Lower", x, y, curve: 0, cands, ci: 0 });
  };

  const finishIntegral = async (item: string, a: number, b: number, curve: number) => {
    const giac = giacNow();
    if (!giac) return;
    const f = names[curve]!;
    const lo = Math.min(a, b);
    const hi = Math.max(a, b);
    if (item === "π∫f(x)²dx") {
      const v = await integral(giac, f, lo, hi, true);
      setTool({ k: "integral", label: item, a: lo, b: hi, v, curve, squared: true });
      setOver({ integral: { f: yCurves[curve]!.cols!, a: lo, b: hi, squared: true } });
      setMsg(`π∫f(x)²dx=${fmtCoord(v, 10)}`);
      return;
    }
    const second = item === "∫dx Intersection" ? 1 : undefined;
    const v = await integralBetween(giac, f, lo, hi, second !== undefined ? names[1] : undefined);
    setTool({ k: "integral", label: item, a: lo, b: hi, v, curve, g: second });
    setOver({ integral: { f: yCurves[curve]!.cols!, g: second !== undefined ? yCurves[1]?.cols : undefined, a: lo, b: hi } });
    setMsg(`∫dx=${fmtCoord(v, 10)}`);
  };

  const enterValue = (title: string, label: string, initial: string, then: (v: number) => void) =>
    p.openDialog({ title, fields: promptFields([["v", label]]), buttons: ["OK", "Cancel"] }, { v: initial }, async (b, v) => {
      if (b !== "OK") return;
      const giac = giacNow();
      const n = giac ? await typedNumber(giac, v.v ?? "", settings) : NaN;
      if (Number.isFinite(n)) then(n);
    });

  // ---- Direct Modify ----
  /** Ticked y= graphs that Modify can work on. */
  const modifiable = () => sheet.lines.map((l, i) => [l, i] as const).filter(([l]) => l.on && l.kind === "y" && l.text.trim()).map(([, i]) => i);
  const startMod = (step: number) => {
    const lines = modifiable();
    if (!lines.length) return p.notice("Error", "There is no graph to modify.");
    unsolved();
    setPlay(null);
    const segs = Object.fromEntries(lines.map((i) => [i, numberSegs(printText(sheet.lines[i]!.text))]));
    setMod({ lines, at: 0, segs, sel: countNumbers(segs[lines[0]!]!) ? 0 : -1, step });
  };
  /** Left and right change the picked number by the step; up and down move to the previous or next graph. */
  const modAct = (d: "left" | "right" | "up" | "down") => {
    if (!mod) return;
    if (d === "left" || d === "right") {
      if (mod.sel < 0) return;
      const i = mod.lines[mod.at]!;
      setMod({ ...mod, segs: { ...mod.segs, [i]: bumpSeg(mod.segs[i]!, mod.sel, d === "right" ? mod.step : -mod.step) } });
      return;
    }
    const n = mod.lines.length;
    const at = (mod.at + (d === "down" ? 1 : -1) + n) % n;
    setMod({ ...mod, at, sel: countNumbers(mod.segs[mod.lines[at]!]!) ? 0 : -1 });
  };
  const modBar = mod
    ? { segs: mod.segs[mod.lines[mod.at]!]!, sel: mod.sel, onPick: (k: number) => setMod({ ...mod, sel: k }) }
    : null;

  // ---- Dynamic Graph ----
  const lineParams = (): string[] => {
    const out: string[] = [];
    for (const l of sheet.lines) {
      if (!l.on || !l.text.trim()) continue;
      for (const q of [...paramsIn(l.text, l.kind), ...(l.kind === "param" ? paramsIn(l.text2, l.kind) : [])]) if (!out.includes(q)) out.push(q);
    }
    return out;
  };
  const showGraphPane = () => setG((x) => ({ ...x, panes: [x.panes[0] === "graph" ? "editor" : x.panes[0], "graph"], focus: 1 }));
  const startDynGraph = () => {
    const params = lineParams();
    if (!params.length) return p.notice("Error", "The graph functions have no parameter.");
    unsolved();
    showGraphPane();
    setPlay(null);
    setSliderMenu(null);
    setDyn(startDyn(params));
  };
  const closeDyn = () => {
    setDyn(null);
    setPlay(null);
    setSliderMenu(null);
  };
  const setParam = (q: string, v: number) => setDyn((d) => (d ? { ...d, vals: { ...d.vals, [q]: v } } : d));
  const stepSlider = (k: number, dir: -1 | 1) => {
    const d = dynRef.current;
    const q = d?.sl[k];
    if (!d || !q) return;
    const r = d.rng[q]!;
    setParam(q, snap(d.vals[q]! + dir * r.step, r));
  };
  const sliderSettings = (k0: number) => {
    const d = dyn;
    if (!d) return;
    const n = d.sl.length;
    const fields: DialogSpec["fields"] = [{ t: "select", id: "tab", label: "Slider", options: d.sl.map((_, k) => `Slider${k + 1}`) }];
    const init: Values = { tab: `Slider${k0 + 1}` };
    for (let k = 0; k < n; k++) {
      const q = d.sl[k]!;
      const r = d.rng[q]!;
      const when = (v: Values) => v.tab === `Slider${k + 1}`;
      fields.push(
        { t: "text", id: `p${k}`, label: "Parameter", when, boxX: 96, boxW: 60 },
        { t: "text", id: `v${k}`, label: "Value", when, boxX: 96, boxW: 150 },
        { t: "text", id: `lo${k}`, label: "Min", when, boxX: 96, boxW: 150 },
        { t: "text", id: `hi${k}`, label: "Max", when, boxX: 96, boxW: 150 },
        { t: "text", id: `st${k}`, label: "Step", when, boxX: 96, boxW: 150 },
      );
      Object.assign(init, { [`p${k}`]: q, [`v${k}`]: num(d.vals[q]!), [`lo${k}`]: num(r.min), [`hi${k}`]: num(r.max), [`st${k}`]: num(r.step) });
    }
    p.openDialog({ title: "Slider Settings", fields, buttons: ["OK", "Cancel"] }, init, async (b, v) => {
      if (b !== "OK") return;
      const giac = giacNow();
      const cur = dynRef.current;
      if (!giac || !cur) return;
      const sl = [...cur.sl];
      const vals = { ...cur.vals };
      const rng = { ...cur.rng };
      for (let k = 0; k < n; k++) {
        const was = cur.sl[k]!;
        const want = (v[`p${k}`] ?? "").trim();
        if (want !== was) {
          // a different parameter on this slider: it keeps its own value and range
          if (cur.params.includes(want) && !sl.includes(want)) sl[k] = want;
          continue;
        }
        const [val, lo, hi, st] = await Promise.all([`v${k}`, `lo${k}`, `hi${k}`, `st${k}`].map((id) => typedNumber(giac, v[id] ?? "", settings)));
        if (![val, lo, hi, st].every((z) => Number.isFinite(z)) || hi! <= lo! || st! <= 0) continue;
        rng[was] = { min: lo!, max: hi!, step: st! };
        vals[was] = Math.min(hi!, Math.max(lo!, val!));
      }
      setDyn({ ...cur, sl, vals, rng });
    });
  };
  const sliderPick = (k: number, path: string[]) => {
    setSliderMenu(null);
    if (path[0] === "Settings") return sliderSettings(k);
    if (path[0] === "Minimize") return setDyn((d) => (d ? { ...d, mini: true } : d));
    if (path[0] === "Auto Play" && path[1]) {
      const d = dynRef.current;
      const q = path[1];
      if (!d) return;
      playRef.current = { dir: d.vals[q]! >= d.rng[q]!.max ? -1 : 1, tops: 0 };
      setPlay(q);
    }
  };
  // Auto Play: the parameter walks between its limits, a few rounds, then stops
  useEffect(() => {
    if (!play) return;
    const id = setInterval(() => {
      const d = dynRef.current;
      const r = playRef.current;
      if (!d || !d.rng[play]) return setPlay(null);
      const rg = d.rng[play]!;
      let v = d.vals[play]! + r.dir * rg.step;
      if (v >= rg.max) {
        v = rg.max;
        r.dir = -1;
        r.tops++;
      } else if (v <= rg.min) {
        v = rg.min;
        r.dir = 1;
        if (r.tops >= 3) return setPlay(null);
      }
      setParam(play, Number(v.toPrecision(12)));
    }, 150);
    return () => clearInterval(id);
  }, [play]);

  const analysis = (path: string[]) => {
    const leaf = path[path.length - 1]!;
    const top = path[0]!;
    if (top === "Trace") return void startTrace();
    if (top === "Modify")
      return askNumber("Modify", GT_MODIFY, { step: "1" }, async (v) => {
        const giac = giacNow();
        const st = giac ? await typedNumber(giac, v.step ?? "", settings) : NaN;
        if (Number.isFinite(st) && st > 0) startMod(st);
      });
    if (top === "Sketch") return sketchItem(leaf);
    // G-Solve
    switch (leaf) {
      case "x-Cal":
        return enterValue("Enter Value", GT_Y_VALUE, "", (v) => void runSolve("x-Cal", { input: v }));
      case "y-Cal":
        return enterValue("Enter Value", GT_X_VALUE, "", (v) => void runSolve("y-Cal", { input: v }));
      case "fMax":
      case "fMin":
        return askNumber("Enter Value", GT_BOUNDS, { lo: num(win.xmin), hi: num(win.xmax) }, async (v) => {
          const giac = giacNow();
          if (!giac) return;
          const lo = await typedNumber(giac, v.lo ?? "", settings);
          const hi = await typedNumber(giac, v.hi ?? "", settings);
          if (Number.isFinite(lo) && Number.isFinite(hi)) void runSolve(leaf, { lower: Math.min(lo, hi), upper: Math.max(lo, hi) });
        });
      case "∫dx":
      case "∫dx Root":
      case "∫dx Intersection":
      case "π∫f(x)²dx":
        return void startBound(leaf);
      case "Distance":
        return askNumber("Enter Value", GT_TWO_POINTS, {}, async (v) => {
          const giac = giacNow();
          if (!giac) return;
          const [x1, y1, x2, y2] = await Promise.all(["a", "b", "c", "d"].map((k) => typedNumber(giac, v[k] ?? "", settings)));
          if (![x1, y1, x2, y2].every((n) => Number.isFinite(n as number))) return;
          unsolved();
          setOver({ segment: [x1!, y1!, x2!, y2!] });
          setMsg(`D=${fmtCoord(Math.hypot(x2! - x1!, y2! - y1!), 12)}`);
          setTool({ k: "solve", label: "Distance", pts: [{ x: x2!, y: y2! }], i: 0, curve: 0 });
        });
      default:
        return void runSolve(leaf);
    }
  };

  const sketchItem = async (leaf: string) => {
    if (leaf === "Cls") {
      setSketches([]);
      unsolved();
      return;
    }
    const giac = giacNow();
    if (leaf === "Inverse") {
      if (!giac || !yCurves.length) return;
      const c = yCurves[0]!;
      const pts: [number, number][] = c.cols!.xs.map((x, k) => [c.cols!.ys[k]!, x] as [number, number]).filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b));
      setSketches((s) => [...s, { k: "inverse", pts, colour: c.colour }]);
      setMsg(`x=${printText(sheet.lines[c.i]!.text).replace(/\bx\b/g, "y")}`);
      return;
    }
    if (leaf === "Text") {
      return p.openDialog({ title: "Text", fields: promptFields(GT_TEXT), buttons: ["OK", "Cancel"] }, { t: "" }, (b, v) => {
        if (b === "OK" && v.t) setTool({ k: "sketch", item: "Text", x: 0, y: 0, step: 0, text: v.t, curve: 0 });
      });
    }
    const first = yCurves[0];
    const y0 = first ? await lookY(0, 0) : 0;
    setTool({ k: "sketch", item: leaf, x: 0, y: Number.isFinite(y0) ? y0 : 0, step: 0, curve: 0 });
  };

  /** Draw the current sketch item at its pointer (EXE, or after the value dialog). */
  const drawSketch = async (t: Extract<Tool, { k: "sketch" }>, at?: { x?: number; y?: number; x2?: number; y2?: number; r?: number }) => {
    const giac = giacNow();
    const x = at?.x ?? t.x;
    switch (t.item) {
      case "Tangent":
      case "Normal": {
        if (!giac || !names.length) return;
        const nm = names[t.curve]!;
        const y = await lookY(x, t.curve);
        const d = await slopeOf(giac, nm, x);
        if (!Number.isFinite(y) || !Number.isFinite(d)) return;
        const m2 = t.item === "Tangent" ? d : d === 0 ? Infinity : -1 / d;
        if (Number.isFinite(m2)) setSketches((s) => [...s, { k: "slope", x, y, m: m2 }]);
        else setSketches((s) => [...s, { k: "vline", x }]);
        const c0 = y - m2 * x;
        setMsg(Number.isFinite(m2) ? `y=${m2 === 0 ? "" : m2 === 1 ? "x" : m2 === -1 ? "-x" : `${fmtCoord(m2, 10)}·x`}${m2 === 0 ? fmtCoord(c0, 10) : Math.abs(c0) < 1e-10 ? "" : c0 < 0 ? `-${fmtCoord(-c0, 10)}` : `+${fmtCoord(c0, 10)}`}` : `x=${fmtCoord(x, 10)}`);
        setTool({ ...t, x, y });
        break;
      }
      case "Vertical":
        setSketches((s) => [...s, { k: "vline", x }]);
        setMsg(`x=${fmtCoord(x, 10)}`);
        break;
      case "Horizontal": {
        const y = at?.y ?? t.y;
        setSketches((s) => [...s, { k: "hline", y }]);
        setMsg(`y=${fmtCoord(y, 10)}`);
        break;
      }
      case "Plot":
        setSketches((s) => [...s, { k: "plot", x, y: at?.y ?? t.y }]);
        break;
      case "Line":
        if (at?.x2 !== undefined) {
          setSketches((s) => [...s, { k: "line", x1: x, y1: at.y!, x2: at.x2!, y2: at.y2! }]);
          const dx = at.x2 - x;
          setMsg(dx === 0 ? `x=${fmtCoord(x, 10)}` : `y=${fmtCoord((at.y2! - at.y!) / dx, 10)}·x${at.y! - ((at.y2! - at.y!) / dx) * x < 0 ? "" : "+"}${fmtCoord(at.y! - ((at.y2! - at.y!) / dx) * x, 10)}`);
        }
        break;
      case "Circle":
        if (at?.r !== undefined) {
          setSketches((s) => [...s, { k: "circle", x, y: at.y!, r: at.r! }]);
          setMsg(`(x${x < 0 ? "+" : "-"}${fmtCoord(Math.abs(x), 10)})^2+(y${at.y! < 0 ? "+" : "-"}${fmtCoord(Math.abs(at.y!), 10)})^2=${fmtCoord(at.r! * at.r!, 10)}`);
        }
        break;
      default:
        break;
    }
  };

  const sketchDialog = (t: Extract<Tool, { k: "sketch" }>, first: string) => {
    switch (t.item) {
      case "Tangent":
      case "Normal":
      case "Vertical":
        return enterValue("Enter Value", GT_X_VALUE, first || fmtCoord(t.x, 12), (v) => void drawSketch(t, { x: v }));
      case "Horizontal":
        return enterValue("Enter Value", GT_Y_VALUE, first, (v) => void drawSketch(t, { y: v }));
      case "Plot":
        return askNumber("Enter Value", GT_POINT, { a: first }, async (v) => {
          const gi = giacNow();
          if (!gi) return;
          void drawSketch(t, { x: await typedNumber(gi, v.a ?? "", settings), y: await typedNumber(gi, v.b ?? "", settings) });
        });
      case "Line":
        return askNumber("Enter Value", GT_TWO_POINTS, { a: first }, async (v) => {
          const gi = giacNow();
          if (!gi) return;
          const [x1, y1, x2, y2] = await Promise.all(["a", "b", "c", "d"].map((k) => typedNumber(gi, v[k] ?? "", settings)));
          void drawSketch(t, { x: x1, y: y1, x2, y2 });
        });
      case "Circle":
        return askNumber("Enter Value", GT_CIRCLE, { a: first }, async (v) => {
          const gi = giacNow();
          if (!gi) return;
          const [x1, y1, r] = await Promise.all(["a", "b", "c"].map((k) => typedNumber(gi, v[k] ?? "", settings)));
          void drawSketch(t, { x: x1, y: y1, r });
        });
      default:
        return undefined;
    }
  };

  // ---- reading a tool ----
  function pointerOf(t: Tool): { x: number; y: number } | null {
    switch (t.k) {
      case "trace":
        return Number.isFinite(t.y) ? { x: t.x, y: t.y } : null;
      case "solve":
        return t.pts[t.i] ?? null;
      case "bound":
        return { x: t.x, y: t.y };
      case "sketch":
        return t.item === "Text" ? null : { x: t.x, y: t.y };
      default:
        return null;
    }
  }

  // ---- the shell's keys ----
  const moveTool = async (d: "left" | "right" | "up" | "down") => {
    const t = tool;
    if (!t) return false;
    const step = d === "left" ? -1 : 1;
    if (t.k === "trace") {
      if (d === "left" || d === "right") void traceTo(t.cur, t.x + step * m.xd);
      else {
        const list = curves.map((c, i) => [c, i] as const).filter(([c]) => c.kind === "y");
        const at = list.findIndex(([, i]) => i === t.cur);
        const nxt = list[(at + (d === "down" ? 1 : -1) + list.length) % list.length];
        if (nxt) void traceTo(nxt[1], t.x);
      }
      return true;
    }
    if (t.k === "solve") {
      if (d === "left" || d === "right") setTool({ ...t, i: Math.min(t.pts.length - 1, Math.max(0, t.i + step)) });
      else if (t.label !== "Distance") {
        const n = t.label === "Intersection" ? Math.max(1, (names.length * (names.length - 1)) / 2) : Math.max(1, names.length);
        const c = (t.curve + (d === "down" ? 1 : -1) + n) % n;
        void runSolve(t.label, { curve: c });
      }
      return true;
    }
    if (t.k === "bound") {
      if (t.cands) {
        const ci = Math.min(t.cands.length - 1, Math.max(0, t.ci + (d === "left" || d === "down" ? -1 : 1)));
        const c = t.cands[ci]!;
        setTool({ ...t, ci, x: c.x, y: c.y });
      } else if (d === "left" || d === "right") {
        const x = t.x + step * m.xd;
        setTool({ ...t, x, y: (await lookY(x, t.curve)) });
      }
      return true;
    }
    if (t.k === "sketch") {
      if (d === "left" || d === "right") {
        const x = t.x + step * m.xd;
        const y = names.length ? await lookY(x, t.curve) : t.y;
        setTool({ ...t, x, y: Number.isFinite(y) ? y : t.y });
      }
      return true;
    }
    return false;
  };

  const pan = (d: "left" | "right" | "up" | "down") => {
    const fx = (win.xmax - win.xmin) / 4;
    const fy = (win.ymax - win.ymin) / 4;
    const dx = d === "left" ? -fx : d === "right" ? fx : 0;
    const dy = d === "down" ? -fy : d === "up" ? fy : 0;
    setWin({ ...win, xmin: win.xmin + dx, xmax: win.xmax + dx, ymin: win.ymin + dy, ymax: win.ymax + dy });
  };

  p.handle.current = {
    cursor: (d) => {
      if (focusedPane === "editor") {
        if (d === "up" || d === "down") {
          const i = Math.min(19, Math.max(0, (g.active < 0 ? 0 : g.active) + (d === "down" ? 1 : -1)));
          selectLine(i);
          return true;
        }
        return false;
      }
      if (focusedPane === "table") {
        setTable((t) => {
          if (!t) return t;
          const [r, c] = t.sel;
          const nr = Math.min(t.xs.length - 1, Math.max(0, r + (d === "down" ? 1 : d === "up" ? -1 : 0)));
          const nc = Math.min(t.cols.length, Math.max(0, c + (d === "right" ? 1 : d === "left" ? -1 : 0)));
          return { ...t, sel: [nr, nc], top: nr < t.top ? nr : nr > t.top + 7 ? nr - 7 : t.top };
        });
        return true;
      }
      if (mod) {
        modAct(d);
        return true;
      }
      if (tool) {
        void moveTool(d);
        return true;
      }
      if (dyn && !dyn.mini && (d === "left" || d === "right")) {
        stepSlider(Math.min(dyn.at, dyn.sl.length - 1), d === "right" ? 1 : -1);
        return true;
      }
      pan(d);
      return true;
    },
    key: (a) => {
      if (focusedPane === "editor") return false;
      if (focusedPane === "graph" && a.k === "text" && /^[-0-9.]$/.test(a.t)) {
        if (tool?.k === "trace") enterValue("Enter Value", GT_X_VALUE, a.t, (v) => void traceTo(tool.cur, v));
        else if (tool?.k === "sketch") sketchDialog(tool, a.t);
        else if (tool?.k === "bound") {
          const b = tool;
          askNumber("Enter Value", GT_BOUNDS, { lo: a.t === "-" || a.t === "." ? a.t : a.t }, async (v) => {
            const gi = giacNow();
            if (!gi) return;
            const lo = await typedNumber(gi, v.lo ?? "", settings);
            const hi = await typedNumber(gi, v.hi ?? "", settings);
            if (Number.isFinite(lo) && Number.isFinite(hi)) void finishIntegral(b.item, lo, hi, b.curve);
          });
        } else if (tool?.k === "solve" && tool.label !== "Distance") enterValue("Enter Value", GT_X_VALUE, a.t, (v) => void traceTo(curves.findIndex((c) => c.kind === "y"), v));
      }
      return true;
    },
    editing: () => focusedPane === "editor" && !menu && !mod && !tool && !play,
    esc: () => {
      if (menu) {
        setMenu(null);
        return true;
      }
      if (sliderMenu !== null) {
        setSliderMenu(null);
        return true;
      }
      if (play) {
        setPlay(null);
        return true;
      }
      if (mod) {
        exitMod();
        return true;
      }
      if (tool) {
        unsolved();
        return true;
      }
      if (g.full) {
        setG((x) => ({ ...x, full: false }));
        return true;
      }
      return false;
    },
    exe: () => {
      if (focusedPane === "editor") return commit();
      if (mod) {
        // EXE picks the next number of the expression
        const n = countNumbers(mod.segs[mod.lines[mod.at]!]!);
        if (n) setMod({ ...mod, sel: (mod.sel + 1) % n });
        return true;
      }
      if (tool?.k === "bound") {
        const t = tool;
        if (t.stage === "Lower") {
          const nextCand = t.cands ? Math.min(t.cands.length - 1, t.ci + 1) : t.ci;
          const c = t.cands?.[nextCand];
          setTool({ ...t, stage: "Upper", lower: t.x, ci: nextCand, x: c ? c.x : t.x, y: c ? c.y : t.y });
        } else void finishIntegral(t.item, t.lower ?? 0, t.x, t.curve);
        return true;
      }
      if (tool?.k === "sketch") {
        if (tool.item === "Text") return true;
        if (["Tangent", "Normal", "Vertical", "Horizontal", "Plot"].includes(tool.item)) void drawSketch(tool);
        return true;
      }
      if (tool?.k === "trace" && g.panes.includes("table")) {
        // EXE with the pointer on a curve adds its point to the table's x list
        return true;
      }
      return true;
    },
    gear: () => setMenu("gear"),
  };

  // ---- canvas pointer events ----
  const drag = useRef<{ x: number; y: number; win: VWin; moved: boolean } | null>(null);
  const local = (e: { clientX: number; clientY: number }, el: HTMLElement): [number, number] => {
    const r = el.getBoundingClientRect();
    const k = r.width / CANVAS_W;
    return [(e.clientX - r.left) / k, (e.clientY - r.top) / k];
  };
  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    const t = e.target as HTMLElement;
    if (t.closest("[data-pan]")) return;
    const [x, y] = local(e, e.currentTarget);
    setG((s) => ({ ...s, focus: s.panes[0] === "graph" ? 0 : 1 }));
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x, y, win, moved: false };
    if (tool?.k === "box") setOver({ box: [x, y, x, y] });
  };
  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    const [x, y] = local(e, e.currentTarget);
    if (Math.abs(x - d.x) + Math.abs(y - d.y) > 2) d.moved = true;
    if (tool?.k === "box") {
      setOver({ box: [d.x, d.y, x, y] });
      return;
    }
    if (tool || mod) return;
    if (d.moved) {
      const dm = mapper(d.win, canvasH);
      const dx = -(x - d.x) * dm.xd;
      const dy = (y - d.y) * dm.yd;
      setG((s) => ({ ...s, win: { ...d.win, xmin: d.win.xmin + dx, xmax: d.win.xmax + dx, ymin: d.win.ymin + dy, ymax: d.win.ymax + dy } }));
    }
  };
  const onUp = async (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    const [x, y] = local(e, e.currentTarget);
    if (tool?.k === "box") {
      setOver({});
      setTool(null);
      if (d.moved) setWin(boxWindow(win, m, [d.x, d.y], [x, y]));
      return;
    }
    if (!d.moved) {
      const wx = m.ux(x);
      if (tool?.k === "trace") return void traceTo(tool.cur, wx);
      if (tool?.k === "sketch") {
        const t = tool;
        if (t.item === "Plot") return void drawSketch(t, { x: wx, y: m.uy(y) });
        if (t.item === "Text") {
          setSketches((s) => [...s, { k: "text", x: wx, y: m.uy(y), s: t.text ?? "" }]);
          setTool(null);
          return;
        }
        if (t.item === "Line") {
          if (!t.p1) return setTool({ ...t, p1: [wx, m.uy(y)], step: 1 });
          return void drawSketch(t, { x: t.p1[0], y: t.p1[1], x2: wx, y2: m.uy(y) });
        }
        if (t.item === "Circle") {
          if (!t.p1) return setTool({ ...t, p1: [wx, m.uy(y)], step: 1 });
          return void drawSketch(t, { x: t.p1[0], y: t.p1[1], r: Math.hypot(wx - t.p1[0], m.uy(y) - t.p1[1]) });
        }
        if (t.item === "Horizontal") return void drawSketch(t, { y: m.uy(y) });
        if (t.item === "Vertical" || t.item === "Tangent" || t.item === "Normal") {
          const yy = names.length ? await lookY(wx, t.curve) : m.uy(y);
          setTool({ ...t, x: wx, y: Number.isFinite(yy) ? yy : t.y });
          return;
        }
      }
      if (tool?.k === "bound" && !tool.cands) {
        const yy = await lookY(wx, tool.curve);
        setTool({ ...tool, x: wx, y: yy });
      }
    }
  };

  // ---- menus ----
  const pick = (path: string[]) => {
    const which = menu;
    setMenu(null);
    const leaf = path[path.length - 1]!;
    if (which === "gear") return gear(leaf);
    if (which === "File") return p.notice(leaf, `${leaf} is not available yet.`);
    if (which === "Edit") return focusedPane === "table" ? tableItem(leaf) : editMenu(leaf);
    if (which === "Type") {
      const k = KINDS[leaf] ?? (path[0] === "Inequality" ? ineqKind(leaf) : null);
      if (k) applyType(k);
      return;
    }
    if (which === "Zoom") return zoom(leaf);
    if (which === "Analysis") return analysis(path);
    if (which === "T-Fact" || which === "Graph" && focusedPane === "table") return tableItem(leaf);
    if (which === "diamond") return diamond(leaf, path);
  };

  /** The Type menu and its grid: the current line, and the lines after it, take this type. */
  const applyType = (k: { kind: LineKind; rel: Rel }) => {
    setG((x) => ({ ...x, type: k }));
    const i = g.active;
    if (i >= 0) setLine(i, (l) => ({ ...l, kind: k.kind, rel: k.rel, text2: k.kind === "param" ? l.text2 : "", row2: k.kind === "param" ? l.row2 : [] }));
  };

  const editMenu = (leaf: string) => {
    switch (leaf) {
      case "Clear All":
        return p.confirm(CONFIRM.graphClearAll.title, CONFIRM.graphClearAll.message, () => setG((x) => ({ ...x, sheets: x.sheets.map((s, i) => ({ name: `Sheet${i + 1}`, lines: s.lines.map((l) => ({ ...l, kind: "y", rel: "=", text: "", row: [], text2: "", row2: [], on: false })) })), active: 0, edit: setRow([]) })));
      case "Select All":
      case "Cut":
      case "Copy":
      case "Paste":
        return p.gear(`@edit:${leaf}`);
      default:
    }
  };

  const gear = (leaf: string) => {
    switch (leaf) {
      case "View Window":
        return viewWindow();
      case "Graph Format":
        return graphFormat();
      case "Main":
        return p.gotoApp("main");
      case "Graph Editor":
        return setG((x) => ({ ...x, panes: x.panes[0] === "editor" || x.panes[1] === "editor" ? x.panes : ["editor", x.panes[1] ?? "graph"], focus: x.panes[1] === "editor" ? 1 : 0 }));
      case "Graph":
      case "Table":
        return setG((x) => ({ ...x, panes: [x.panes[0], leaf === "Graph" ? "graph" : "table"], focus: 1 }));
      default:
        return p.gear(leaf);
    }
  };

  const zoom = (leaf: string) => {
    unsolved();
    switch (leaf) {
      case "Box":
        return setTool({ k: "box" });
      case "Factor":
        return askNumber("Zoom Factor", GT_ZOOM_FACTOR, { x: String(g.zoomFactor[0]), y: String(g.zoomFactor[1]) }, (v) => {
          const a = Number(v.x);
          const b = Number(v.y);
          if (a > 0 && b > 0) setG((x) => ({ ...x, zoomFactor: [a, b] }));
        });
      case "Zoom In":
        return setWin(zoomBy(win, g.zoomFactor[0], g.zoomFactor[1], false));
      case "Zoom Out":
        return setWin(zoomBy(win, g.zoomFactor[0], g.zoomFactor[1], true));
      case "Auto": {
        const ys = yCurves.flatMap((c) => c.cols!.ys.filter(Number.isFinite));
        if (!ys.length) return;
        let lo = Math.min(...ys);
        let hi = Math.max(...ys);
        if (hi - lo < 1e-9) {
          lo -= 1;
          hi += 1;
        }
        const pad = (hi - lo) * 0.1;
        return setWin({ ...win, ymin: lo - pad, ymax: hi + pad });
      }
      case "Original":
        return setG((x) => (x.origWin ? { ...x, prevWin: x.win, win: x.origWin } : x));
      case "Previous":
        return setG((x) => (x.prevWin ? { ...x, win: x.prevWin, prevWin: x.win } : x));
      case "Square":
        return setWin(squareWindow(win));
      case "Round":
        return setWin(roundWindow(win));
      case "Integer":
        return setWin(integerWindow(win));
      case "Initialize":
        return setWin(initialWindow(settings.angle));
      default:
        if (leaf.startsWith("Quick")) return setWin(quickWindow(leaf, win, settings.angle));
    }
  };

  const viewWindow = () => {
    const w = win;
    const ids = GT_VIEW_WINDOW_IDS;
    const vals = (v: VWin): Values => ({
      xlog: v.xlog ? "Yes" : "No", ylog: v.ylog ? "Yes" : "No",
      xmin: num(v.xmin), xmax: num(v.xmax), xscl: num(v.xscl), xdot: num(xdot(v)),
      ymin: num(v.ymin), ymax: num(v.ymax), yscl: num(v.yscl), ydot: num(ydot(v)),
      tmin: num(v.tmin), tmax: num(v.tmax), tstep: num(v.tstep),
    });
    const set = (v: VWin) => {
      for (const [k, val] of Object.entries(vals(v))) p.onDialogChange(k, val);
    };
    const spec: DialogSpec = {
      title: "View Window",
      scroll: true,
      menus: [{ title: "File", nodes: VW_FILE }, { title: "Memory", nodes: VW_MEMORY }],
      onMenu: (title, leaf) => {
        if (title === "File") return p.notice(leaf, `${leaf} is not available yet.`);
        if (leaf === "Initial") set(initialWindow(settings.angle));
        else if (leaf === "Trigonometric") set(trigWindow(win, settings.angle));
        else if (leaf === "Standard") set({ ...win, ...quickWindow("Quick Standard", win, settings.angle) });
        else if (leaf === "Picture") set(win);
        else if (leaf === "Auto") for (const k of ids) p.onDialogChange(k, "Auto");
      },
      fields: gtViewWindowFields(),
      buttons: ["OK", "Cancel", "Default"],
    };
    p.openDialog(spec, vals(w), async (b, v) => {
      if (b === "Default") {
        setTimeout(viewWindow, 0);
        setWin(initialWindow(settings.angle));
        return;
      }
      if (b !== "OK") return;
      const gi = giacNow();
      if (!gi) return;
      const n = async (id: string) => typedNumber(gi, v[id] ?? "", settings);
      if (v.xmin === "Auto") return void zoom("Auto");
      const out = { ...w, xlog: v.xlog === "Yes", ylog: v.ylog === "Yes" };
      out.xmin = await n("xmin"); out.xmax = await n("xmax"); out.xscl = await n("xscl");
      out.ymin = await n("ymin"); out.ymax = await n("ymax"); out.yscl = await n("yscl");
      out.tmin = await n("tmin"); out.tmax = await n("tmax"); out.tstep = await n("tstep");
      const dx = await n("xdot");
      const dy = await n("ydot");
      // a changed dot moves the far edge; a changed edge has moved the dot already
      if (Number.isFinite(dx) && Math.abs(dx - xdot(w)) > 1e-12 && v.xmax === vals(w).xmax) out.xmax = out.xmin + dx * (DOTS_X - 1);
      if (Number.isFinite(dy) && Math.abs(dy - ydot(w)) > 1e-12 && v.ymax === vals(w).ymax) out.ymax = out.ymin + dy * 184;
      if (!(out.xmax > out.xmin) || !(out.ymax > out.ymin) || ![out.xmin, out.xmax, out.xscl, out.ymin, out.ymax, out.yscl].every(Number.isFinite)) {
        p.notice("Error", "The window is not valid.");
        return;
      }
      if (!(out.tstep > 0) || !Number.isFinite(out.tstep)) out.tstep = w.tstep;
      setWin(out);
    });
  };

  const graphFormat = () => {
    const f = g.format;
    const vals = (x: typeof f): Values => ({
      axes: x.axes, grid: x.grid, ineq: x.ineq,
      labels: x.labels ? "Yes" : "No", gc: x.gController ? "Yes" : "No", gf: x.graphFunction ? "Yes" : "No", co: x.coordinates ? "Yes" : "No", sim: x.simul ? "Yes" : "No", der: x.derivative ? "Yes" : "No",
    });
    const spec: DialogSpec = {
      title: "Graph Format",
      scroll: true,
      fields: GT_GRAPH_FORMAT_FIELDS,
      buttons: ["Set", "Cancel", "Default"],
    };
    p.openDialog(spec, vals(f), (b, v) => {
      if (b === "Default") return void setTimeout(() => graphFormat(), 0), setG((x) => ({ ...x, format: DEFAULT_FORMAT }));
      if (b !== "Set") return;
      setG((x) => ({
        ...x,
        format: { axes: v.axes as typeof f.axes, grid: v.grid as typeof f.grid, ineq: v.ineq as typeof f.ineq, labels: v.labels === "Yes", gController: v.gc === "Yes", graphFunction: v.gf === "Yes", coordinates: v.co === "Yes", simul: v.sim === "Yes", derivative: v.der === "Yes" },
      }));
    });
  };

  const tableInput = () =>
    askNumber("Table Input", GT_TABLE_INPUT, g.table, (v) => setG((x) => ({ ...x, table: { start: v.start ?? "", end: v.end ?? "", step: v.step ?? "" } })));

  const tableItem = (leaf: string) => {
    if (leaf === "Clear All") return setTable(null);
    if (leaf === "G-Connect" || leaf === "G-Plot") {
      setG((x) => ({ ...x, tableConnect: leaf === "G-Connect", panes: [x.panes[0], "graph"], focus: 1 }));
      if (table) setOver({ tablePoints: table.cols.flatMap((c) => table.xs.map((x, k) => ({ x, y: c.vals[k]!, colour: lineColour(c.i) })).filter((q) => Number.isFinite(q.y))) });
      return;
    }
    p.notice(leaf, `${leaf} is not available yet.`);
  };

  const diamond = (leaf: string, path: string[]) => {
    if (focusedPane === "table") {
      if (leaf === "Link") {
        setG((x) => ({ ...x, panes: [x.panes[0], "graph"], focus: 1 }));
        return void startTrace();
      }
      if (leaf === "Delete Table") return setTable(null);
      return p.notice(leaf, `${leaf} is not available yet.`);
    }
    if (path[0] === "Built-In") {
      const t = leaf.replace(/^y=/, "").replace(/·/g, "");
      if (g.active < 0) return;
      setG((x) => ({ ...x, edit: setRow(lineRow(t)) }));
      return;
    }
    if (leaf === "Draw Shade")
      return askNumber("Draw Shade", GT_DRAW_SHADE, {}, (v) => {
        const i = g.active < 0 ? 0 : g.active;
        const text = `{${v.lo},${v.hi}}${v.a || v.b ? `|${v.a ? `${v.a}<` : ""}x${v.b ? `<${v.b}` : ""}`.replace(/^\|x<(.*)$/, "|x<$1") : ""}`;
        setLine(i, (l) => ({ ...l, kind: "shade", rel: "=", text, row: lineRow(text), on: true }));
      });
    if (leaf === "Clear Sheet") return setG((x) => ({ ...x, sheets: x.sheets.map((s, i) => (i === x.sheet ? { name: `Sheet${i + 1}`, lines: s.lines.map((l) => ({ ...l, kind: "y", rel: "=", text: "", row: [], text2: "", row2: [], on: false })) } : s)) }));
    if (leaf === "Default Name") return setG((x) => ({ ...x, sheets: x.sheets.map((s, i) => ({ ...s, name: `Sheet${i + 1}` })) }));
    if (leaf === "ReDraw") return setWin({ ...win });
    if (leaf === "Dynamic Graph") return startDynGraph();
    p.notice(leaf, `${leaf} is not available yet.`);
  };

  const toolbar = (id: string) => {
    switch (id) {
      case "graph":
        // a function with a parameter in it shows its sliders (the device's graph key does this)
        if (!dyn && lineParams().length) return startDynGraph();
        return showGraphPane();
      case "editor":
        return setG((x) => ({ ...x, focus: x.panes[0] === "editor" ? 0 : x.panes[1] === "editor" ? 1 : x.focus, panes: x.panes.includes("editor") ? x.panes : ["editor", x.panes[1] ?? "graph"] }));
      case "table":
        return setG((x) => ({ ...x, panes: [x.panes[0] === "table" ? "editor" : x.panes[0], "table"], focus: 1 }));
      case "type":
      case "typedrop":
        return setTypeGrid((v) => !v);
      case "vw":
        return viewWindow();
      case "tinput":
        return tableInput();
      case "box":
        return zoom("Box");
      case "auto":
        return zoom("Auto");
      case "trace":
        return void startTrace();
      case "next":
        return setG((x) => ({ ...x, tbPage: 2 }));
      case "prev":
        return setG((x) => ({ ...x, tbPage: 1 }));
      case "Root":
      case "Max":
      case "Min":
        return void runSolve(id);
      case "tgraph":
      case "tplot":
        return tableItem(id === "tgraph" ? "G-Connect" : "G-Plot");
      default:
        return p.notice(id === "summary" ? "Summary Table" : id, "Summary Table is not available yet.");
    }
  };

  // ---- readout ----
  const readout = (): { l1: string[]; l2: string[]; label?: string } | null => {
    if (mod) return { l1: [], l2: [], label: "Modify" };
    if (!tool) return null;
    const dy = g.format.derivative && trackDy !== null ? `dy/dx=${fmtCoord(trackDy)}` : "";
    switch (tool.k) {
      case "trace":
        return { l1: ["", dy], l2: Number.isFinite(tool.y) ? [`xc=${fmtCoord(tool.x)}`, `yc=${fmtCoord(tool.y)}`] : [`xc=${fmtCoord(tool.x)}`, "yc=Undefined"] };
      case "solve": {
        const q = tool.pts[tool.i]!;
        if (tool.label === "Distance") return { l1: [], l2: [], label: "Distance" };
        return { l1: [dy, ""], l2: [`xc=${fmtCoord(q.x)}`, `yc=${fmtCoord(q.y)}`], label: tool.label };
      }
      case "bound":
        return { l1: [], l2: [`xc=${fmtCoord(tool.x)}`, `yc=${fmtCoord(tool.y)}`], label: tool.stage };
      case "integral":
        return { l1: [`Lower=${fmtCoord(tool.a)}`, `Upper=${fmtCoord(tool.b)}`], l2: [tool.squared ? `π∫f(x)²dx=${fmtCoord(tool.v, 10)}` : `∫dx=${fmtCoord(tool.v, 10)}`, ""] };
      case "sketch":
        return tool.item === "Text" ? { l1: [], l2: [], label: "Text" } : { l1: [], l2: [`xc=${fmtCoord(tool.x)}`, `yc=${fmtCoord(tool.y)}`], label: tool.item };
      default:
        return null;
    }
  };
  const ro = readout();
  const label = (p2: Pane): string => {
    void p2;
    return "";
  };
  void label;

  const bar = BARS[focusedPane];
  const tbKey = focusedPane === "editor" ? "editor" : focusedPane === "table" ? "table" : g.tbPage === 2 ? "graph2" : "graph";
  const tb = TOOLBARS[tbKey]!;
  const MENUS: Partial<Record<MenuKey, MenuNode[]>> = {
    gear: GT_GEAR,
    File: GT_FILE,
    Edit: focusedPane === "table" ? GT_TABLE_EDIT : GT_EDIT,
    Type: GT_TYPE,
    Zoom: GT_ZOOM,
    Analysis: GT_ANALYSIS,
    "T-Fact": GT_TFACT,
    Graph: GT_TGRAPH,
    diamond: focusedPane === "editor" ? GT_EDITOR_DIAMOND : focusedPane === "table" ? GT_TABLE_DIAMOND : GT_GRAPH_DIAMOND,
  };
  /** The close box shuts the active window: the other one fills the screen; a lone window closes the application (Main's lower graph goes back to Main alone). */
  const closeX = () => {
    setMenu(null);
    if (g.withMain) return p.onCloseLower();
    if (g.panes[1]) {
      const keep = g.focus === 0 ? g.panes[1] : g.panes[0];
      return setG((x) => ({ ...x, panes: [keep, null], focus: 0, full: false }));
    }
    p.gotoApp("launcher");
  };
  const { row: titleRow, left: dropLeft } = useTitleDrop(menu);

  return (
    <div data-classpad-screen className="relative select-none overflow-hidden bg-classpadScreen" style={{ width: SCREEN_W, height: SCREEN_H }}>
      {/* menu bar */}
      <div className="absolute left-0 top-0 z-[25] border-b border-classpadBarLine bg-classpadBar" style={{ width: SCREEN_W, height: MENU_H }}>
        <button type="button" aria-label="Settings" className="absolute" style={{ left: 8, top: 3, ...(menu === "gear" ? { ...selStyle, left: 3, top: 0, width: 35, height: 26, display: "flex", alignItems: "center", justifyContent: "center" } : {}) }} onClick={() => setMenu(menu === "gear" ? null : "gear")}>
          <GearIcon />
        </button>
        <MenuTitles rowRef={titleRow} ids={bar.map((b) => b.id)} open={menu} onToggle={(id) => setMenu(menu === id ? null : id)} />
        <button type="button" aria-label="Close" className="absolute" style={{ left: 294, top: 2 }} onClick={closeX}>
          <CloseBox />
        </button>
      </div>
      {/* toolbar */}
      <div className="absolute left-0 overflow-hidden" style={{ top: TOOLBAR_Y, width: SCREEN_W, height: TOOLBAR_H }}>
        <ToolFaces zones={tb.zones.map(([id, x, w]) => [id as GlyphId, x, w] as const)} />
        {tb.zones.map(([id, x, w]) => (
          <button key={id} type="button" aria-label={id} className="absolute top-0" style={{ left: x, width: w, height: TOOLBAR_H }} onClick={() => toolbar(id)} />
        ))}
      </div>

      {rects.map((r) =>
        r.pane === "main" ? (
          <div key={r.idx} className="contents" onPointerDownCapture={() => p.gotoApp("main")}>
            {p.mainSnapshot?.(r.bottom - r.top + 1, r.top > 200 ? r.top : undefined)}
          </div>
        ) : (
        <div key={r.idx} data-pane={r.pane} data-focused={r.focused} className="absolute" style={{ zIndex: r.focused ? 2 : 0, left: 3, top: r.top, width: 314, height: r.bottom - r.top + 1, border: FRAME, background: C.classpadScreen, boxShadow: r.focused ? `0 0 0 3px ${C.classpadActive}` : "none" }} onPointerDownCapture={() => !r.focused && setG((s) => ({ ...s, focus: r.idx }))}>
          {r.pane === "editor" && (
            <EditorPane
              g={g}
              sheet={sheet}
              height={r.bottom - r.top - 1}
              focused={r.focused}
              scroll={scroll}
              onScroll={setScroll}
              onTab={(i) => setG((x) => ({ ...x, sheet: i, active: 0, sub: 0, edit: setRow(x.sheets[i]!.lines[0]!.row) }))}
              onRenameTab={(i) => p.openDialog({ title: "Sheet Name", fields: promptFields(GT_SHEET_NAME), buttons: ["OK", "Cancel"] }, { n: g.sheets[i]!.name }, (b, v) => b === "OK" && v.n && setG((x) => ({ ...x, sheets: x.sheets.map((s, si) => (si === i ? { ...s, name: v.n!.slice(0, 8) } : s)) })))}
              onSelect={selectLine}
              onTick={(i) => setLine(i, (l) => ({ ...l, on: !l.on }))}
              onStyle={(i) => setLine(i, (l) => ({ ...l, style: (l.style + 1) % 4 }))}
              onPickEdit={p.onPickEdit}
              onSelectEdit={p.onSelectEdit}
            />
          )}
          {r.pane === "graph" && (
            <GraphPaneView
              canvasRef={canvas}
              h={canvasH}
              win={win}
              m={m}
              curves={curves}
              g={g}
              ro={ro}
              msg={msg}
              box={tool?.k === "box"}
              onDown={onDown}
              onMove={onMove}
              onUp={onUp}
              onPan={mod ? modAct : pan}
              modBar={modBar}
              pointer={pointer}
              settings={settings}
              sheet={sheet}
              clip={p.clip}
              notice={p.notice}
            />
          )}
          {r.pane === "table" && <TablePane table={table} setTable={setTable} height={r.bottom - r.top - 1} msg={msg} setMsg={setMsg} />}
        </div>
      ))}

      {kb && <div className="absolute left-0" style={{ top: KB_Y, width: SCREEN_W, height: STATUS_Y - KB_Y }}>{p.keyboard}</div>}

      {/* status bar */}
      <div className="absolute left-0 bg-classpadScreen" style={{ top: STATUS_Y, width: SCREEN_W, height: STATUS_H }}>
        <div className="absolute left-0 top-0 h-px w-full bg-classpadBarLine" />
        <div className="absolute left-0 w-full bg-classpadFrame opacity-80" style={{ top: 4, height: 1 }} />
        <StatusRow>
          {(["angle", "complex"] as const).map((f) => (
            <StatusButton key={f} onClick={() => p.onStatus(f)}>
              <SkinText role="status">{settings[f]}</SkinText>
            </StatusButton>
          ))}
        </StatusRow>
      </div>

      {dyn && !dyn.mini && dyn.sl.map((q, k) => {
        const top = 285 - (dyn.sl.length - k) * (SLIDER_H + 2);
        return (
          <SliderPanel
            key={q}
            name={q}
            value={dyn.vals[q]!}
            range={dyn.rng[q]!}
            left={SCREEN_W - 164}
            top={top}
            onStep={(dir) => stepSlider(k, dir)}
            onSet={(v) => setParam(q, v)}
            onMenu={() => setSliderMenu(sliderMenu === k ? null : k)}
            onClose={closeDyn}
            onTouch={() => setDyn((d) => (d && d.at !== k ? { ...d, at: k } : d))}
          />
        );
      })}
      {dyn && dyn.mini && (
        <button type="button" aria-label="Sliders" data-slider-icon className="absolute z-[5] flex flex-col justify-center" style={{ left: 276, top: STATUS_Y + 8, width: 18, height: 18, gap: 3 }} onClick={() => setDyn((d) => (d ? { ...d, mini: false } : d))}>
          {[0, 1].map((r) => (
            <span key={r} className="block" style={{ height: 2, width: 14, marginLeft: 2, background: C.classpadUiInk }} />
          ))}
        </button>
      )}
      {sliderMenu !== null && dyn && dyn.sl[sliderMenu] && (
        <DropMenu
          key={`s${sliderMenu}`}
          nodes={[{ l: "Settings" }, { l: "Auto Play", s: dyn.params.map((q) => ({ l: q })) }, { l: "Minimize" }]}
          left={SCREEN_W - 164}
          top={285 - (dyn.sl.length - sliderMenu) * (SLIDER_H + 2) + 15}
          onPick={(path) => sliderPick(sliderMenu, path)}
          onClose={() => setSliderMenu(null)}
        />
      )}
      {typeGrid && <TypeGrid current={g.type} onPick={(k) => { setTypeGrid(false); applyType(k); }} onClose={() => setTypeGrid(false)} />}
      {menu && <DropMenu key={menu} nodes={MENUS[menu] ?? []} left={dropLeft} disabled={(pp) => (menu === "gear" && pp[0] === "Close") || (menu === "Analysis" && ((pp[pp.length - 1] === "Intersection" && yCurves.length < 2) || (pp[0] === "Modify" && (curves.some((c) => c.kind === "r") || sheet.lines.some((l) => l.on && /piecewise|\|/.test(l.text))))))} onPick={pick} onClose={() => setMenu(null)} />}
      {p.dialog && <DialogView d={p.dialog} bottom={kb ? KB_Y - 1 : STATUS_Y} onChange={p.onDialogChange} onFocus={p.onDialogFocus} onButton={p.onDialogButton} />}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------- editor pane

const ROW0 = 32;
const ROW_H = 27;
const hasNode = (row: GLine["row"], t: string): boolean => row.some((n) => n.t === t || (n.t === "group" && hasNode(n.arg, t)));
/** The height of an editor row: fractions and powers make it taller. */
const rowHeight = (row: GLine["row"]): number => (hasNode(row, "frac") ? 44 : hasNode(row, "sup") || hasNode(row, "sqrt") ? 34 : ROW_H);
const RowSign = ({ l }: { l: GLine }) => <>{lineSign(l)}</>;

function EditorPane({
  g, sheet, height, focused, scroll, onScroll, onTab, onRenameTab, onSelect, onTick, onStyle, onPickEdit, onSelectEdit,
}: {
  g: GraphDoc;
  sheet: GraphDoc["sheets"][number];
  height: number;
  focused: boolean;
  scroll: number;
  onScroll: (n: number) => void;
  onTab: (i: number) => void;
  onRenameTab: (i: number) => void;
  onSelect: (i: number, sub?: 0 | 1) => void;
  onTick: (i: number) => void;
  onStyle: (i: number) => void;
  onPickEdit: (c: EditState["cursor"]) => void;
  onSelectEdit: (a: EditState["cursor"], b: EditState["cursor"]) => void;
}) {
  // lines take one row each (taller with a fraction or a power in them), a parametric one takes two
  const rows: { i: number; sub: 0 | 1; top: number; h: number }[] = [];
  let y = 0;
  sheet.lines.forEach((l, i) => {
    const editing = g.active === i;
    const h0 = rowHeight(editing && g.sub === 0 ? g.edit.row : l.row);
    rows.push({ i, sub: 0, top: y, h: h0 });
    y += h0;
    if (l.kind === "param") {
      const h1 = rowHeight(editing && g.sub === 1 ? g.edit.row : l.row2);
      rows.push({ i, sub: 1, top: y, h: h1 });
      y += h1;
    }
  });
  const offset = scroll * ROW_H;
  void ROW0;
  const maxScroll = Math.max(0, Math.ceil((y - (height - ROW0 + 6)) / ROW_H));
  return (
    <div data-upright className="absolute inset-0 overflow-hidden" style={mathStyle}>
      <style href="classpad-gt-upright" precedence="default">{"[data-upright] .italic{font-style:normal}"}</style>
      {/* sheet tabs */}
      {g.sheets.map((s, i) => (
        <button key={i} type="button" className="absolute flex items-center justify-center" onClick={() => (i === g.sheet ? onRenameTab(i) : onTab(i))} style={{ left: i * 56 + 0, top: 1, width: 56, height: 23, borderRadius: "5px 5px 0 0", border: `1px solid ${C.classpadTickEdge}`, borderBottom: i === g.sheet ? "none" : `1px solid ${C.classpadTickEdge}`, background: i === g.sheet ? C.classpadScreen : C.classpadTab, zIndex: i === g.sheet ? 2 : 1 }}>
          <SkinText role="menu">{s.name}</SkinText>
        </button>
      ))}
      <div className="absolute" style={{ left: 0, right: 0, top: 25, height: 1, background: C.classpadTickEdge, zIndex: 1 }} />
      <div className="absolute overflow-hidden" style={{ left: 0, top: 26, width: 288, height: height - 27 }}>
        {rows.map(({ i, sub, top, h: rh }) => {
          const l = sheet.lines[i]!;
          const t = top - offset;
          if (t < -rh || t > height) return null;
          const colour = CURVE_COLOURS[lineColour(i)]!;
          const label = lineLabel(l, i)[sub] ?? "";
          const active = focused && g.active === i && g.sub === sub;
          const text = sub ? l.text2 : l.text;
          const row = sub ? l.row2 : l.row;
          const sign = sub || l.kind !== "param" ? (l.kind === "param" ? "=" : lineSign(l)) : "=";
          void RowSign;
          return (
            <div key={`${i}.${sub}`} className="absolute" style={{ left: 0, top: t, width: 288, height: rh, color: colour }} onClick={() => onSelect(i, sub)}>
              {sub === 0 && (
                <button type="button" aria-label={`tick ${i + 1}`} className="absolute flex items-center justify-center" onClick={(e) => { e.stopPropagation(); onTick(i); }} style={{ left: 5, top: (rh * (l.kind === "param" ? 2 : 1) - 18) / 2, width: 18, height: 18, border: `1px solid ${C.classpadTickEdge}`, background: l.on ? `linear-gradient(to bottom, ${C.classpadSelGlow}, ${C.classpadSel})` : `linear-gradient(135deg, ${C.classpadKeyHi2}, ${C.classpadScreen})` }}>
                  {l.on && <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden className="stroke-classpadInk" fill="none" strokeWidth="1.8"><path d="M1 6 L5 10 L11 1" /></svg>}
                </button>
              )}
              <span className="absolute flex items-center" style={{ left: 27, top: 0, height: rh }}>
                <span>{label}</span>
                {active ? (
                  <span className="flex items-center" style={{ color: C.classpadInk }}>
                    <span style={{ color: colour }}>{text || row.length ? sign : ":"}</span>
                    {g.edit.row.length ? (
                      <MathView row={g.edit.row} cursor={g.edit.cursor} selection={editSelection(g.edit)} onPick={onPickEdit} onSelect={onSelectEdit} />
                    ) : (
                      <span className="inline-block" style={{ width: 8, height: 12, marginLeft: 2, background: C.classpadSel, border: `1px solid ${C.classpadSelEdge}` }} />
                    )}
                  </span>
                ) : text ? (
                  <span className="flex items-center">
                    <span>{sign}</span>
                    <MathView row={row.length ? row : astRow(text)} />
                  </span>
                ) : (
                  <span className="flex items-center">
                    <span>:</span>
                    <span className="inline-block" style={{ width: 8, height: 12, marginLeft: 2, border: `1px solid ${colour}` }} />
                  </span>
                )}
              </span>
              {sub === 0 && (l.text || l.on) && (
                <button type="button" aria-label="style" onClick={(e) => { e.stopPropagation(); onStyle(i); }} className="absolute" style={{ left: 257, top: 6, width: 28, height: 12 }}>
                  <span className="absolute left-0 top-[2px] h-2 w-px" style={{ background: colour }} />
                  <span className="absolute right-0 top-[2px] h-2 w-px" style={{ background: colour }} />
                  <span className="absolute" style={{ left: 3, right: 3, top: 5, height: l.style === 3 ? 4 : 2, background: l.style === 0 || l.style === 3 ? colour : "transparent", borderTop: l.style === 1 ? `2px dotted ${colour}` : l.style === 2 ? `2px dashed ${colour}` : undefined }} />
                </button>
              )}
            </div>
          );
        })}
      </div>
      <div className="absolute" style={{ left: 288, top: 26, width: 21, height: height - 28 }}>
        <div className="absolute bg-classpadTrack" style={{ left: 0, top: 26, width: 21, height: height - 28 - 53 }} />
        <button type="button" aria-label="Scroll up" className="absolute left-0 top-[2px]" onClick={() => onScroll(Math.max(0, scroll - 1))}><ScrollUp /></button>
        <button type="button" aria-label="Scroll down" className="absolute left-0" style={{ bottom: 2 }} onClick={() => onScroll(Math.min(maxScroll, scroll + 1))}><ScrollDown /></button>
      </div>
    </div>
  );
}

const astRow = (text: string) => {
  try {
    return astToRow(parse(text));
  } catch {
    return [];
  }
};

// ---------------------------------------------------------------------------------------------------- graph pane

function GraphPaneView({
  canvasRef, h, win, m, curves, g, ro, msg, box, onDown, onMove, onUp, onPan, pointer, settings, sheet, clip, notice, modBar,
}: {
  modBar?: ModBar | null;
  canvasRef: MutableRefObject<HTMLCanvasElement | null>;
  h: number;
  win: VWin;
  m: ReturnType<typeof mapper>;
  curves: CurveData[];
  g: GraphDoc;
  ro: { l1: string[]; l2: string[]; label?: string } | null;
  msg: string;
  box: boolean;
  onDown: (e: ReactPointerEvent<HTMLDivElement>) => void;
  onMove: (e: ReactPointerEvent<HTMLDivElement>) => void;
  onUp: (e: ReactPointerEvent<HTMLDivElement>) => void;
  onPan: (d: "left" | "right" | "up" | "down") => void;
  pointer: { x: number; y: number } | null;
  settings: ClassPadSettings;
  sheet: GraphDoc["sheets"][number];
  clip: MutableRefObject<string>;
  notice: (t: string, m: string) => void;
}) {
  void settings;
  void box;
  const { ax, ay, onX, onY } = axisPos(m);
  const gx = win.xscl > 0 ? win.xscl : 1;
  const gy = win.yscl > 0 ? win.yscl : 1;
  const labels: ReactNode[] = [];
  if (g.format.axes === "Number" && g.format.labels !== undefined) {
    const k0 = Math.ceil(m.ux(0) / gx);
    const k1 = Math.floor(m.ux(m.w - 1) / gx);
    const ly = onY ? ay : ay;
    for (let k = k0; k <= k1 && k - k0 < 60; k++) {
      if ((k === 0 || k === -1) && onX && onY) continue;
      labels.push(<span key={`x${k}`} className="absolute flex items-center justify-center" style={{ left: Math.round(m.px(k * gx)) - 15, top: ly + 2, width: 30, height: 12 }}><SkinText role="keysmall" colour="text-classpadInk">{fmtTick(k * gx)}</SkinText></span>);
    }
    const j0 = Math.ceil(m.uy(h - 1) / gy);
    const j1 = Math.floor(m.uy(0) / gy);
    for (let j = j0; j <= j1 && j - j0 < 60; j++) {
      if (j === 0 && onX && onY) continue;
      labels.push(<span key={`y${j}`} className="absolute flex items-center justify-end" style={{ left: ax - 34, top: Math.round(m.py(j * gy)) - 6, width: 30, height: 12 }}><SkinText role="keysmall" colour="text-classpadInk">{fmtTick(j * gy)}</SkinText></span>);
    }
    if (onX && onY) labels.push(<span key="o" className="absolute flex items-center justify-end" style={{ left: ax - 34, top: ay + 2, width: 30, height: 12 }}><SkinText role="keysmall" colour="text-classpadInk">O</SkinText></span>);
  }
  const fnLabels = g.format.graphFunction
    ? curves.filter((c) => c.kind !== "shade").map((c, k) => {
        const l = sheet.lines[c.i]!;
        const nm = lineLabel(l, c.i);
        const tx = l.kind === "param" ? `${nm[0]}=${printText(l.text)}` : `${nm[0]}${lineSign(l)}${printText(l.text)}`;
        return (
          <span key={c.i} className="absolute whitespace-nowrap" style={{ left: 4, top: 2 + k * 17, ...mathStyle, color: CURVE_COLOURS[c.colour % 5] }}>{tx}</span>
        );
      })
    : null;
  // the pointer's label, beside it
  let plabel: ReactNode = null;
  if (pointer && g.format.coordinates) {
    const px = Math.round(m.px(pointer.x));
    const py = Math.round(m.py(pointer.y));
    const t = `(${fmtCoord(pointer.x, 6)},${fmtCoord(pointer.y, 6)})`;
    const tw = textWidth("mathsmall", t);
    const left = px + 8 + tw > m.w ? px - 8 - tw : px + 8;
    plabel = <span className="absolute whitespace-nowrap" style={{ left, top: py + 3 }}><SkinText role="mathsmall" colour="text-classpadInk">{t}</SkinText></span>;
  }
  const arrow = (d: "left" | "right" | "up" | "down") => {
    const vertical = d === "up" || d === "down";
    const style = {
      up: { left: m.w / 2 - 10, top: 1, width: 22, height: 17 },
      down: { left: m.w / 2 - 10, bottom: 1, width: 22, height: 17 },
      left: { left: 1, top: h / 2 - 12, width: 18, height: 24 },
      right: { right: 1, top: h / 2 - 12, width: 18, height: 24 },
    }[d];
    return (
      <button key={d} type="button" data-pan aria-label={`pan ${d}`} className="absolute flex items-center justify-center" onPointerDown={(e) => e.stopPropagation()} onClick={() => onPan(d)} style={{ ...style, border: `1px solid ${C.classpadFrame}`, background: `linear-gradient(to bottom, ${C.classpadKey}, ${C.classpadKeyHi2})`, borderRadius: 2 }}>
        <svg width={vertical ? 12 : 8} height={vertical ? 8 : 12} viewBox={vertical ? "0 0 12 8" : "0 0 8 12"} aria-hidden className="fill-classpadInk">
          <path d={{ up: "M0 8 L6 0 L12 8Z", down: "M0 0 L12 0 L6 8Z", left: "M8 0 L8 12 L0 6Z", right: "M0 0 L8 6 L0 12Z" }[d]} />
        </svg>
      </button>
    );
  };
  const line = (parts: string[], top: number) =>
    parts.map((t, i) => (t ? <span key={i} className="absolute whitespace-nowrap" style={{ left: i === 0 ? 4 : 164, top }}><SkinText role="key" colour="text-classpadInk">{t}</SkinText></span> : null));
  return (
    <>
      <div className="absolute overflow-hidden" style={{ left: 0, top: 0, width: CANVAS_W, height: h, touchAction: "none" }} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp}>
        <canvas ref={canvasRef} width={CANVAS_W} height={h} style={{ width: CANVAS_W, height: h, imageRendering: "pixelated" }} />
        {labels}
        {fnLabels}
        {plabel}
        {ro && (
          <>
            {line(ro.l1, h - 37)}
            {line(ro.l2, h - 21)}
            {ro.label && <span className="absolute whitespace-nowrap" style={{ right: 3, top: h - 37 }}><SkinText role="menu" colour="text-classpadInk">{ro.label}</SkinText></span>}
          </>
        )}
        {g.format.gController && (["up", "down", "left", "right"] as const).map(arrow)}
      </div>
      <div className="absolute" style={{ left: 0, top: h, width: "100%", height: 1, background: C.classpadFrame }} />
      <MessageBox top={h + 1} text={msg} clip={clip} notice={notice} modBar={modBar} />
    </>
  );
}

type ModBar = { segs: Seg[]; sel: number; onPick: (k: number) => void };

/** Direct Modify's expression: its numbers are buttons, the picked one is highlighted. */
function ModText({ bar }: { bar: ModBar }) {
  let k = -1;
  return (
    <span data-modify-bar data-text={segsText(bar.segs)} className="absolute flex items-center whitespace-nowrap" style={{ left: 4, top: 0, height: 21 }}>
      {bar.segs.map((g, i) => {
        if ("s" in g) return <SkinText key={i} role="status" colour="text-classpadInk">{g.s}</SkinText>;
        const me = ++k;
        return (
          <span key={i} data-modify-num={me} data-sel={me === bar.sel ? "1" : undefined} onClick={() => bar.onPick(me)} style={me === bar.sel ? { background: C.classpadSel, boxShadow: `inset 0 0 0 1px ${C.classpadSelEdge}` } : undefined}>
            <SkinText role="status" colour="text-classpadInk">{fmtParam(g.n)}</SkinText>
          </span>
        );
      })}
    </span>
  );
}

function MessageBox({ top, text, clip, notice, modBar }: { top: number; text: string; clip: MutableRefObject<string>; notice: (t: string, m: string) => void; modBar?: ModBar | null }) {
  void notice;
  return (
    <div className="absolute" style={{ left: 0, top, width: 312, height: 21 }}>
      {modBar ? <ModText bar={modBar} /> : <span className="absolute flex items-center whitespace-nowrap" style={{ left: 4, top: 0, height: 21 }}><SkinText role="status" colour="text-classpadInk">{text}</SkinText></span>}
      <span className="absolute" style={{ right: 0, top: 0 }}><CopyPastePair /></span>
      <button type="button" aria-label="Copy" className="absolute" style={{ right: 33, top: 0, width: 33, height: 21 }} onClick={() => (clip.current = text)} />
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------- table pane

const cellText = (v: number): string => {
  if (!Number.isFinite(v)) return "Error";
  const short = String(Number(v.toPrecision(10)));
  if (short.length <= 6) return short;
  for (let d = 5; d >= 0; d--) {
    const s = v.toFixed(d);
    if (s.length <= 6 || d === 0) return s;
  }
  return short;
};

function TablePane({ table, setTable, height, msg, setMsg }: { table: { xs: number[]; cols: { i: number; name: string; vals: number[] }[]; sel: [number, number]; top: number } | null; setTable: Dispatch<SetStateAction<typeof table>>; height: number; msg: string; setMsg: (s: string) => void }) {
  void msg;
  const canvasH = height - 22;
  const rowsShown = Math.floor((canvasH - 44) / 21);
  const t = table;
  const sel = t ? (t.sel[1] === 0 ? t.xs[t.sel[0]] : t.cols[t.sel[1] - 1]?.vals[t.sel[0]]) : undefined;
  useEffect(() => {
    setMsg(sel === undefined ? "" : Number.isFinite(sel) ? String(sel) : "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sel]);
  const colW = t ? Math.min(100, Math.floor(280 / Math.max(1, t.cols.length + 1))) : 100;
  return (
    <>
      <div className="absolute overflow-hidden" style={{ left: 0, top: 0, width: 292, height: canvasH, ...mathStyle }}>
        {t && (
          <>
            <div className="absolute" style={{ left: 16, top: 0 }}>
              <div className="absolute text-center" style={{ left: 0, width: colW, top: 4 }}>x</div>
              {t.cols.map((c, k) => (
                <div key={k} className="absolute text-center" style={{ left: (k + 1) * colW, width: colW, top: 4, color: CURVE_COLOURS[lineColour(c.i)] }}>{c.name}</div>
              ))}
              <div className="absolute" style={{ left: 0, top: 28, width: colW * (t.cols.length + 1), height: 1, background: C.classpadInk }} />
              {t.xs.slice(t.top, t.top + rowsShown).map((x, r) => (
                <div key={r + t.top} className="absolute" style={{ left: 0, top: 32 + r * 21, height: 21, width: colW * (t.cols.length + 1) }}>
                  {[x, ...t.cols.map((c) => c.vals[r + t.top]!)].map((v, k) => {
                    const on = t.sel[0] === r + t.top && t.sel[1] === k;
                    return (
                      <button key={k} type="button" className="absolute flex items-center justify-end" onClick={() => setTable((q) => (q ? { ...q, sel: [r + t.top, k] } : q))} style={{ left: k * colW, width: colW, height: 21, paddingRight: 6, background: on ? C.classpadInk : "transparent", color: on ? C.classpadScreen : k ? CURVE_COLOURS[lineColour(t.cols[k - 1]!.i)] : C.classpadInk }}>
                        {cellText(v)}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </>
        )}
      </div>
      <div className="absolute" style={{ left: 292, top: 0, width: 21, height: canvasH }}>
        <div className="absolute bg-classpadTrack" style={{ left: 0, top: 26, width: 21, height: canvasH - 53 }} />
        <button type="button" aria-label="Scroll up" className="absolute left-0 top-[2px]" onClick={() => setTable((q) => (q ? { ...q, top: Math.max(0, q.top - 1) } : q))}><ScrollUp /></button>
        <button type="button" aria-label="Scroll down" className="absolute left-0" style={{ bottom: 2 }} onClick={() => setTable((q) => (q ? { ...q, top: Math.min(Math.max(0, q.xs.length - rowsShown), q.top + 1) } : q))}><ScrollDown /></button>
      </div>
      <div className="absolute" style={{ left: 0, top: canvasH, width: "100%", height: 1, background: C.classpadFrame }} />
      <div className="absolute" style={{ left: 0, top: canvasH + 1, width: 312, height: 21 }}>
        <span className="absolute flex items-center whitespace-nowrap" style={{ left: 4, top: 0, height: 21 }}><SkinText role="status" colour="text-classpadInk">{sel !== undefined && Number.isFinite(sel) ? String(sel) : ""}</SkinText></span>
        <span className="absolute" style={{ right: 0, top: 0 }}><CopyPastePair /></span>
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------------------------------- type grid

const GRID: ({ l: string; k: { kind: LineKind; rel: Rel } } | null)[][] = [
  [
    { l: "y=", k: { kind: "y", rel: "=" } }, { l: "r=", k: { kind: "r", rel: "=" } }, { l: "y>", k: { kind: "yineq", rel: ">" } }, { l: "y<", k: { kind: "yineq", rel: "<" } },
    { l: "y≥", k: { kind: "yineq", rel: "≥" } }, { l: "y≤", k: { kind: "yineq", rel: "≤" } }, { l: "y◆", k: { kind: "shade", rel: "=" } },
  ],
  [
    { l: "xt", k: { kind: "param", rel: "=" } }, { l: "x=", k: { kind: "x", rel: "=" } }, { l: "x>", k: { kind: "xineq", rel: ">" } }, { l: "x<", k: { kind: "xineq", rel: "<" } },
    { l: "x≥", k: { kind: "xineq", rel: "≥" } }, { l: "x≤", k: { kind: "xineq", rel: "≤" } }, null,
  ],
];

/** The grid the arrow beside the Type button opens. */
function TypeGrid({ current, onPick, onClose }: { current: { kind: LineKind; rel: Rel }; onPick: (k: { kind: LineKind; rel: Rel }) => void; onClose: () => void }) {
  return (
    <>
      <div className="absolute inset-0 z-10" onPointerDown={onClose} />
      <div className="absolute z-20 bg-classpadScreen" style={{ left: 83, top: 64, width: 99, height: 283, border: FRAME, boxShadow: `2px 2px 2px ${C.classpadShadow}` }}>
        {GRID.map((col, ci) =>
          col.map((it, ri) =>
            it ? (
              <button key={`${ci}${ri}`} type="button" aria-label={it.l} className="absolute flex items-center justify-center" onClick={() => onPick(it.k)} style={{ left: 5 + ci * 46, top: 4 + ri * 39, width: 40, height: 32, borderRadius: 5, border: `1px solid ${C.classpadTickEdge}`, background: it.k.kind === current.kind && it.k.rel === current.rel ? C.classpadSel : C.classpadKey }}>
                <SkinText role="key" colour="text-classpadInk">{it.l}</SkinText>
              </button>
            ) : (
              <span key={`${ci}${ri}`} className="absolute" style={{ left: 5 + ci * 46, top: 4 + ri * 39, width: 40, height: 32, borderRadius: 5, border: `1px solid ${C.classpadTickEdge}`, background: C.classpadKey }} />
            ),
          ),
        )}
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------------------------------- Main's graph window

/** The graph window in Main's lower half: the active sheet's lines drawn, no tools until it is tapped. */
export function LowerGraph({ doc, giac, ready, onOpen, notice }: { doc: ClassPadDoc; giac: () => Giac | null; ready: boolean; onOpen: () => void; notice: (t: string, m: string) => void }) {
  const g = doc.graph;
  const sheet = g.sheets[g.sheet]!;
  const h = CANVAS_H;
  const m = useMemo(() => mapper(g.win, h), [g.win, h]);
  const [curves, setCurves] = useState<CurveData[]>([]);
  const canvas = useRef<HTMLCanvasElement>(null);
  const clip = useRef("");
  const key = JSON.stringify([sheet.lines.map((l) => [l.kind, l.rel, l.text, l.text2, l.on, l.style]), g.win, doc.settings.angle, ready]);
  useEffect(() => {
    const gi = giac();
    if (!gi || !ready) return;
    let dead = false;
    void computeCurves(gi, sheet.lines, g.win, doc.settings, h).then((c) => !dead && setCurves(c));
    return () => {
      dead = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- key stands for the lines and window
  }, [key]);
  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (ctx) drawGraph(ctx, g.win, h, g.format, curves, [], {});
  }, [curves, g.win, g.format, h]);
  const noop = () => undefined;
  return (
    <div className="absolute inset-0" onPointerDown={onOpen}>
      <GraphPaneView canvasRef={canvas} h={h} win={g.win} m={m} curves={curves} g={g} ro={null} msg="" box={false} onDown={noop} onMove={noop} onUp={noop} onPan={onOpen} pointer={null} settings={doc.settings} sheet={sheet} clip={clip} notice={notice} />
    </div>
  );
}
