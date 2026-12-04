// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
"use client";
import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent, type MutableRefObject, type ReactNode } from "react";
import { classpadColors as C } from "@/shared/lib/tokens";
import { regressionCurve, REGRESSION_TYPES, StatError, type NotAvailable, type RegType, type StatResult } from "../engine/stat-calc";
import type { Giac } from "../../engine/evaluate";
import { cellText, evalExpr, ExprError, type Val } from "../engine/stat-expr";
import { CloseBox, CopyPastePair, GearIcon, ScrollDown, ScrollUp } from "../skin/icons/chrome";
import { ToolFaces } from "../skin/icons/ToolFaces";
import type { GlyphId } from "../skin/icons/glyphs";
import { SkinText } from "../skin/SkinText";
import { KB_Y, MENU_H, SCREEN_H, SCREEN_W, STATUS_H, STATUS_Y, TOOLBAR_H, TOOLBAR_Y } from "../skin/metrics";
import {
  cellNumber, emptyStat, listNumbers, loadStat, saveStat, type GraphType, type StatDoc,
} from "../state/stat-doc";
import type { ClassPadDoc, StatusField } from "../state/doc";
import { DialogView, type DialogState } from "./dialog";
import { caretAt, caretFromClick, editField, type FieldEdit } from "./field-caret";
import { FieldText } from "./field-text";
import type { Act } from "./key-data";
import { DropMenu, selStyle } from "./menu";
import type { MenuNode } from "./menu-tree";
import { CONFIRM, STAT_CSV_FORMAT_FIELDS, STAT_ENTER_FIELDS, STAT_INTERVAL_FIELDS, STAT_OPEN_LIST_FIELDS, STAT_SAVE_CSV_FIELDS, statCalcFields, statGraphFields } from "./app-dialogs";
import { StatDialogView, type SDialog, type SField } from "./stat-dialog";
import { distPlot, distTicks, drawDist, type DistPlot } from "./stat-dist";
import { autoView, calcOne, calcReg, calcTwo, drawItems, regTypeByName, stored, type DrawItem, type View } from "./stat-run";
import { BOX_AXIS, drawCursor, drawStat, fmtStat, pixMap, type Stop } from "./stat-draw";
import { commandsOf, fieldNumber, WIZ_TYPES, type WCommand, type WField, type WizType } from "./stat-wizard";
import { overlayCurves, curveAt } from "./stat-overlay";
import { csvText, CsvError, loadCsvFormat, parseCsv, saveCsvFormat, type CsvFormat } from "./stat-csv";
import { MenuTitles, StatusButton, StatusRow, useTitleDrop } from "./bar-text";
import { ST_BAR_GRAPH as BAR_GRAPH, ST_BAR_LIST as BAR_LIST, type StMenuKey as MenuKey } from "./menu-bars";
import { ST_ANALYSIS, ST_CALC, ST_EDIT, ST_GEAR, ST_GRAPH_CALC, ST_ZOOM, stDiamondGraph, stDiamondList, stSetGraph } from "./stat-menus";

/** The Statistics application: the Stat Editor (list editor), the stat graph window and the Test/Interval/Distribution wizard share the screen. */

export type StatHandle = {
  key: (a: Act) => boolean;
  cursor: (d: "left" | "right" | "up" | "down") => boolean;
  esc: () => boolean;
  exe: () => boolean;
  gear: () => void;
  resize: () => void;
  /** The Swap icon: the two windows change places. */
  swap: () => void;
};

type Props = {
  doc: ClassPadDoc;
  ready: boolean;
  onStatus: (f: StatusField) => void;
  notice: (title: string, message: string) => void;
  confirm: (title: string, message: string, onOk: () => void) => void;
  gear: (leaf: string) => void;
  gotoApp: (a: "main" | "graph" | "launcher") => void;
  keyboard: ReactNode;
  handle: MutableRefObject<StatHandle | null>;
  clip: MutableRefObject<string>;
  /** The engine's function runner, for drawing Graph Editor lines over a statistical graph. */
  giac?: () => Giac | null;
  /** The engine, for entries stat-expr cannot read. */
  evalText?: (text: string) => Promise<string | null>;
  /** Put a regression formula on line i of the Graph Editor. */
  copyFormula: (i: number, text: string) => void;
  /** The app's own message boxes (errors, confirmations). */
  dialog: DialogState | null;
  onDialogChange: (id: string, v: string) => void;
  onDialogFocus: (id: string, caret?: number) => void;
  onDialogButton: (b: string) => void;
};

/** The list editor's entry line: its text, where the caret is (the end when absent) and whether the text is selected. */
type EntryLine = { text: string; fresh: boolean; caret?: number };
type Trace = { k: "stop"; it: number; i: number } | { k: "curve"; it: number; x: number };
type Wiz = {
  type: WizType;
  cmd: string;
  mode: "list" | "variable";
  help: boolean;
  page: 1 | 2 | 3;
  values: Record<string, string>;
  focus: string | null;
  fresh: boolean;
  /** Caret index in the focused box's text; the end when absent. */
  caret?: number;
  open: string | null;
  scroll: number;
  result?: StatResult;
  dplot?: DistPlot | null;
};

const FRAME = `1px solid ${C.classpadFrame}`;
const ZONES = [0, 41, 83, 124, 165, 206, 248, 297];
const MAX_ROWS = 9999;
/** The toolbar faces, in the order of ST_TOOLBAR, then the next-page arrow. */
const TB_FACES: Record<"list" | "graph", readonly (readonly [GlyphId, number, number])[]> = {
  list: [["statgraph", 0, 41], ["gtapp", 41, 41], ["main", 83, 41], ["decimal", 124, 41], ["statset", 165, 41], ["full", 206, 41], ["columns", 248, 41], ["next", 297, 23]],
  graph: [["editor", 0, 41], ["gtapp", 41, 41], ["redraw", 83, 41], ["vw", 124, 41], ["trace", 165, 41], ["statset", 206, 41], ["main", 248, 41], ["next", 297, 23]],
};

const HEADER_Y = 69;
const ROWS_Y = 92;
const ROW_PITCH = 18;
const LISTNAMES = ["list1", "list2", "list3", "list4", "list5", "list6"];

const listChoices = (d: StatDoc): string[] => {
  const s = new Set<string>([...LISTNAMES, ...d.names, ...Object.keys(d.lists)]);
  return [...s];
};
const parseList = (s: string): number[] | null => {
  const m = /^\{(.*)\}$/.exec(s.trim());
  if (!m) return null;
  const out = m[1]!.split(",").map((t) => cellNumber(t.trim()) ?? NaN);
  return out.some(Number.isNaN) ? null : out;
};

type Rect = { kind: "list" | "graph" | "wizard" | "dist"; idx: 0 | 1; top: number; bottom: number; focused: boolean };

export function StatScreen(p: Props) {
  const [st, setSt] = useState<StatDoc>(() => (typeof window === "undefined" ? emptyStat() : loadStat()));
  const stRef = useRef(st);
  const upd = useCallback((fn: (d: StatDoc) => StatDoc) => {
    const n = fn(stRef.current);
    stRef.current = n;
    setSt(n);
  }, []);
  useEffect(() => saveStat(st), [st]);

  const csvInput = useRef<HTMLInputElement | null>(null);
  const csvFormat = useRef<CsvFormat>({ sep: "Comma", dec: "Period" });
  useEffect(() => {
    csvFormat.current = loadCsvFormat();
  }, []);
  /** Open CSV: the chosen file replaces what the editor shows; list1 takes column 1, list2 column 2, and so on. */
  const importCsv = async (file: File) => {
    try {
      const cols = parseCsv(await file.text(), csvFormat.current);
      const names = Array.from({ length: Math.max(6, cols.length) }, (_, i) => `list${i + 1}`);
      upd((x) => ({ ...x, names, lists: { ...x.lists, ...Object.fromEntries(names.map((n, i) => [n, cols[i] ?? []])) }, cal: {}, c: 0, r: 0, top: 0, left: 0 }));
      setEnt({ text: "", fresh: true });
    } catch (e) {
      if (e instanceof CsvError) p.notice(e.title, e.message);
      else throw e;
    }
  };

  const [ent, setEntState] = useState<EntryLine>({ text: "", fresh: true });
  const entRef = useRef(ent);
  const setEnt = (e: EntryLine) => {
    entRef.current = e;
    setEntState(e);
  };
  const [menu, setMenu] = useState<MenuKey | null>(null);
  const [dlgs, setDlgsState] = useState<SDialog[]>([]);
  const dlgRef = useRef<SDialog[]>([]);
  const setDlgs = (fn: (d: SDialog[]) => SDialog[]) => {
    const n = fn(dlgRef.current);
    dlgRef.current = n;
    setDlgsState(n);
  };
  const handlers = useRef<Record<string, (b: string, v: Record<string, string>, d: SDialog) => void>>({});
  const [lower, setLowerState] = useState<null | "graph" | "wizard">(null);
  const lowerRef = useRef<null | "graph" | "wizard">(null);
  const setLower = (v: null | "graph" | "wizard") => {
    lowerRef.current = v;
    if (!v) setSwapped(false);
    setLowerState(v);
  };
  const [focus, setFocus] = useState<0 | 1>(0);
  const [full, setFull] = useState(false);
  const [swapped, setSwapped] = useState(false);
  const [items, setItems] = useState<DrawItem[]>([]);
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const [view, setView] = useState<View>({ xmin: -10, xmax: 10, ymin: -10, ymax: 10 });
  const viewRef = useRef(view);
  const prevViews = useRef<View[]>([]);
  const [trace, setTrace] = useState<Trace | null>(null);
  const traceRef = useRef<Trace | null>(null);
  traceRef.current = trace;
  const stopsRef = useRef<Stop[][]>([]);
  const [wiz, setWizState] = useState<Wiz | null>(null);
  const wizRef = useRef<Wiz | null>(null);
  const setWiz = (fn: (w: Wiz | null) => Wiz | null) => {
    const n = fn(wizRef.current);
    wizRef.current = n;
    setWizState(n);
  };
  const kb = p.doc.keyboard;
  const [lastPick, setLastPick] = useState<Partial<Record<MenuKey, string>>>({});

  // ---- layout ----
  const upperDist = wiz?.page === 3 && wiz.dplot ? true : false;
  const rects: Rect[] = useMemo(() => {
    if (lower && !full && !kb) {
      const a = { kind: (upperDist ? "dist" : "list") as Rect["kind"], idx: 0 as const, focused: focus === 0 };
      const b = { kind: lower, idx: 1 as const, focused: focus === 1 };
      return swapped ? [{ ...b, top: 69, bottom: 279 }, { ...a, top: 285, bottom: 495 }] : [{ ...a, top: 69, bottom: 279 }, { ...b, top: 285, bottom: 495 }];
    }
    const which = lower && focus === 1 ? lower : "list";
    return [{ kind: which, idx: lower && focus === 1 ? 1 : 0, top: 69, bottom: kb && !full ? KB_Y - 2 : 495, focused: Boolean(lower) }];
  }, [lower, full, kb, focus, upperDist, swapped]);
  const focusKind = rects.find((r) => r.focused)?.kind;
  const focused: "list" | "graph" | "wizard" = focusKind === "graph" || focusKind === "wizard" ? focusKind : "list";
  const listRect = rects.find((r) => r.kind === "list");
  const nrows = listRect ? Math.floor((listRect.bottom - listRect.top + 69 - 171) / ROW_PITCH) : 6;
  const nrowsRef = useRef(nrows);
  nrowsRef.current = nrows;
  const gRect = rects.find((r) => r.kind === "graph");
  const canvasH = gRect ? gRect.bottom - gRect.top - 1 - 22 : 187;

  // ---- cells ----
  const nameAt = (d: StatDoc, c: number) => d.names[c] ?? "";
  const cellAt = (d: StatDoc, c: number, r: number) => d.lists[nameAt(d, c)]?.[r] ?? "";
  const scope = (d: StatDoc) => ({ list: (n: string) => listNumbers(d, n) });
  const entryFor = (d: StatDoc): string => (d.r === -2 ? nameAt(d, d.c) : d.r === -1 ? (d.cal[nameAt(d, d.c)] ?? "") : cellAt(d, d.c, d.r));

  const select = useCallback((c: number, r: number) => {
    upd((d) => {
      const cc = Math.max(0, Math.min(d.names.length - 1, c));
      const rr = Math.max(-2, Math.min(MAX_ROWS - 1, r));
      let top = d.top;
      if (rr >= 0) {
        if (rr < top) top = rr;
        if (rr >= top + nrowsRef.current) top = rr - nrowsRef.current + 1;
      }
      let left = d.left;
      if (cc < left) left = cc;
      if (cc >= left + d.cols) left = cc - d.cols + 1;
      const n = { ...d, c: cc, r: rr, top, left };
      setEnt({ text: entryFor(n), fresh: true });
      return n;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [upd]);

  const setCell = (d: StatDoc, c: number, r: number, text: string): StatDoc => {
    const name = nameAt(d, c);
    const arr = [...(d.lists[name] ?? [])];
    while (arr.length <= r) arr.push("");
    arr[r] = text;
    return { ...d, lists: { ...d.lists, [name]: arr } };
  };

  const fail = (e: unknown) => {
    if (e instanceof StatError) p.notice(e.title, e.message);
    else if (e instanceof ExprError) p.notice("Error", e.message);
    else throw e;
  };

  const evalVal = async (text: string, d: StatDoc): Promise<Val> => {
    try {
      return evalExpr(text, scope(d));
    } catch (e) {
      if (!(e instanceof ExprError) || !p.evalText) throw e;
      const o = await p.evalText(text);
      if (o === null) throw e;
      const l = parseList(o);
      if (l) return l;
      const v = cellNumber(o);
      if (v !== null) return v;
      throw e;
    }
  };

  const commit = async (stay = false) => {
    const d = stRef.current;
    const text = entRef.current.text.trim();
    try {
      if (d.r === -2) {
        if (!text) return;
        const name = text.slice(0, 8);
        upd((x) => ({ ...x, names: x.names.map((n, i) => (i === x.c ? name : n)) }));
        select(d.c, 0);
        return;
      }
      if (d.r === -1) {
        if (!text) {
          upd((x) => ({ ...x, cal: { ...x.cal, [nameAt(x, x.c)]: "" } }));
          return;
        }
        const v = await evalVal(text, d);
        if (!Array.isArray(v)) throw new StatError("Error", "Type Mismatch");
        const name = nameAt(d, d.c);
        upd((x) => ({ ...x, lists: { ...x.lists, [name]: v.map(cellText) }, cal: { ...x.cal, [name]: text } }));
        setEnt({ text, fresh: true });
        return;
      }
      if (!text) {
        if (!stay) select(d.c, d.r + 1);
        return;
      }
      let out = text;
      if (!/^-?(\d+\.?\d*|\.\d+)(E[+-]?\d+)?$/i.test(text)) {
        if (/^[A-Za-zα-ωΑ-Ω][A-Za-z0-9α-ωΑ-Ω_]*$/.test(text) && !listNumbers(d, text)) out = text;
        else {
          const v = await evalVal(text, d);
          if (Array.isArray(v)) throw new StatError("Error", "Type Mismatch");
          out = cellText(v);
        }
      }
      upd((x) => setCell(x, x.c, x.r, out));
      if (stay) setEnt({ text: out, fresh: true });
      else select(d.c, d.r + 1);
    } catch (e) {
      fail(e);
    }
  };

  // ---- Edit menu ----
  const editMenu = (path: string[]) => {
    const d = stRef.current;
    const name = nameAt(d, d.c);
    const leaf = path[path.length - 1]!;
    switch (leaf) {
      case "Open List":
        pushDialog({ id: "open", kind: "plain", title: "Open List", top: 0, bottom: 150, fields: STAT_OPEN_LIST_FIELDS, values: { n: name }, focus: "n", fresh: true, buttons: ["OK", "Cancel"] }, (b, v) => {
          popDialog("open");
          if (b === "OK" && v.n) {
            const nm = v.n.slice(0, 8);
            upd((x) => ({ ...x, names: x.names.map((n, i) => (i === x.c ? nm : n)) }));
            select(stRef.current.c, 0);
          }
        });
        break;
      case "Close List":
        upd((x) => {
          // the list leaves the display (its data stays in memory) and the next default name fills the column
          const rest = x.names.filter((_, i) => i !== x.c);
          const next = Array.from({ length: 99 }, (_, i) => `list${i + 1}`).find((n) => !rest.includes(n) && n !== name) ?? "list1";
          return { ...x, names: [...rest.slice(0, x.c), next, ...rest.slice(x.c)] };
        });
        select(stRef.current.c, 0);
        break;
      case "Top":
        select(d.c, 0);
        break;
      case "Bottom":
        select(d.c, (d.lists[name] ?? []).filter((_, i, a) => a.slice(i).some((s) => s.trim())).length);
        break;
      case "Ascending":
      case "Descending": {
        const cells = (d.lists[name] ?? []).slice();
        const nums = cells.filter((s) => cellNumber(s) !== null);
        nums.sort((a, b) => cellNumber(a)! - cellNumber(b)!);
        if (leaf === "Descending") nums.reverse();
        upd((x) => ({ ...x, lists: { ...x.lists, [name]: nums } }));
        break;
      }
      case "Cell":
        if (d.r >= 0)
          upd((x) => {
            const arr = [...(x.lists[name] ?? [])];
            arr.splice(d.r, 1);
            return { ...x, lists: { ...x.lists, [name]: arr } };
          });
        setEnt({ text: cellAt(stRef.current, d.c, d.r), fresh: true });
        break;
      case "Column":
        upd((x) => ({ ...x, lists: { ...x.lists, [name]: [] } }));
        setEnt({ text: "", fresh: true });
        break;
      case "List Variable":
        upd((x) => {
          const lists = { ...x.lists };
          delete lists[name];
          return { ...x, lists };
        });
        setEnt({ text: "", fresh: true });
        break;
      case "Insert Cell":
        if (d.r >= 0)
          upd((x) => {
            const arr = [...(x.lists[name] ?? [])];
            while (arr.length < d.r) arr.push("");
            arr.splice(d.r, 0, "");
            return { ...x, lists: { ...x.lists, [name]: arr } };
          });
        setEnt({ text: "", fresh: true });
        break;
      case "Copy":
        p.clip.current = cellAt(d, d.c, d.r);
        break;
      case "Cut":
        p.clip.current = cellAt(d, d.c, d.r);
        if (d.r >= 0) upd((x) => setCell(x, x.c, x.r, ""));
        setEnt({ text: "", fresh: true });
        break;
      case "Paste":
        if (d.r >= 0 && p.clip.current) upd((x) => setCell(x, x.c, x.r, p.clip.current));
        setEnt({ text: p.clip.current, fresh: true });
        break;
      case "Select All":
        setEnt({ text: entRef.current.text, fresh: true });
        break;
      case "Clear All":
        p.confirm(CONFIRM.statClearAll.title, CONFIRM.statClearAll.message, () => {
          upd((x) => ({ ...emptyStat(), graphs: x.graphs, on: x.on, calc: x.calc, winAuto: x.winAuto }));
          setEnt({ text: "", fresh: true });
        });
        break;
      case "Open CSV":
        csvInput.current?.click();
        break;
      case "Save CSV":
        pushDialog({ id: "csvsave", kind: "plain", title: "Save CSV", top: 100, bottom: 215, fields: STAT_SAVE_CSV_FIELDS, values: { name: "list" }, focus: "name", fresh: true, buttons: ["Save", "Cancel"] }, (b, v) => {
          popDialog("csvsave");
          if (b !== "Save") return;
          const name = (v.name ?? "").trim().replace(/[\\/:*?"<>|]/g, "") || "list";
          downloadText(`${name.replace(/\.csv$/i, "")}.csv`, csvText(stRef.current, csvFormat.current));
        });
        break;
      case "CSV Format":
        pushDialog(
          { id: "csvfmt", kind: "plain", title: "CSV Format", top: 80, bottom: 250, fields: STAT_CSV_FORMAT_FIELDS, values: { ...csvFormat.current }, focus: null, fresh: false, buttons: ["OK", "Cancel"] },
          (b, v) => {
            popDialog("csvfmt");
            if (b !== "OK") return;
            csvFormat.current = { sep: v.sep === "Semicolon" ? "Semicolon" : "Comma", dec: v.dec === "Comma" ? "Comma" : "Period" };
            saveCsvFormat(csvFormat.current);
          },
        );
        break;
    }
  };

  // ---- dialogs ----
  const pushDialog = (d: SDialog, h: (b: string, v: Record<string, string>, d: SDialog) => void) => {
    handlers.current[d.id] = h;
    setDlgs((s) => [...s.filter((x) => x.id !== d.id), d]);
  };
  const popDialog = (id?: string) => setDlgs((s) => (id ? s.filter((x) => x.id !== id) : s.slice(0, -1)));
  const patchTop = (fn: (d: SDialog) => SDialog) => setDlgs((s) => s.map((x, i) => (i === s.length - 1 ? fn(x) : x)));

  const dialogButton = (b: string) => {
    const top = dlgRef.current[dlgRef.current.length - 1];
    if (!top) return;
    handlers.current[top.id]?.(b, top.values, top);
  };

  const calcFields = (kind: "one" | "two" | "reg"): SField[] => statCalcFields(kind, listChoices(stRef.current));

  const showResult = (r: StatResult & { name?: string }, after: () => void, heading: string, model?: string) => {
    upd((d) => ({ ...d, last: stored(r) }));
    pushDialog({ id: "result", kind: "result", title: "Stat Calculation", top: 0, bottom: 279, fields: [], values: {}, focus: null, fresh: false, buttons: ["OK"], result: { heading, model, lines: r.lines.map((l) => ({ label: l.label, text: l.text })), scroll: 0 } }, (b) => {
      popDialog("result");
      after();
      void b;
    });
  };

  const openCalc = (which: "one" | "two" | string) => {
    const d = stRef.current;
    const kind: "one" | "two" | "reg" = which === "one" ? "one" : which === "two" ? "two" : "reg";
    const sub = which === "one" ? "One-Variable" : which === "two" ? "Two-Variable" : which;
    pushDialog(
      { id: "calc", kind: "calc", title: "Set Calculation", sub, top: 0, bottom: 377, fields: calcFields(kind), values: { x: d.calc.x, y: d.calc.y, freq: d.calc.freq, cf: d.calc.copyFormula, cr: d.calc.copyResidual }, focus: null, fresh: false, buttons: ["OK", "Cancel"] },
      (b, v) => {
        if (b !== "OK") return popDialog("calc");
        upd((x) => ({ ...x, calc: { x: v.x!, y: kind === "one" ? x.calc.y : v.y!, freq: v.freq!, copyFormula: v.cf ?? "Off", copyResidual: v.cr ?? "Off" } }));
        try {
          const src = { x: v.x!, y: kind === "one" ? undefined : v.y, freq: v.freq! };
          const doc = stRef.current;
          if (kind === "one") showResult(calcOne(doc, src), () => popDialog("calc"), "One-Variable");
          else if (kind === "two") showResult(calcTwo(doc, src), () => popDialog("calc"), "Two-Variable");
          else {
            const rt = regTypeByName(which);
            const r = calcReg(doc, rt.type as RegType, src);
            showResult(r, () => {
              popDialog("calc");
              if (v.cf && v.cf !== "Off") p.copyFormula(Number(v.cf.slice(1)) - 1, r.model.equation.replace(/^y=/, "").replace(/·/g, "*"));
              if (v.cr && v.cr !== "Off") {
                const target = v.cr === "On" ? "residual" : v.cr;
                upd((x) => ({ ...x, lists: { ...x.lists, [target]: r.residuals.map(cellText) } }));
              }
              upd((x) => ({ ...x, prevReg: true, reg: { type: rt.type, coefs: r.model.coefs, x: v.x!, y: v.y!, freq: v.freq! } }));
              drawGraph(true);
            }, r.name, r.subtitle);
          }
        } catch (e) {
          fail(e);
        }
      },
    );
  };

  // ---- Set StatGraphs ----
  const graphFields = (type: GraphType): SField[] => statGraphFields(type, listChoices(stRef.current));
  const graphValues = (d: StatDoc, tab: number): Record<string, string> => {
    const g = d.graphs[tab]!;
    return { draw: d.on[tab] ? "On" : "Off", type: g.type, x: g.x, y: g.y, freq: g.freq, mark: g.mark, outliers: g.outliers ? "Yes" : "No" };
  };
  const openSetGraph = () => {
    const d = stRef.current;
    pushDialog(
      { id: "graphs", kind: "graphs", title: "Set StatGraphs", top: 0, bottom: 377, fields: graphFields(d.graphs[0]!.type), values: graphValues(d, 0), focus: null, fresh: false, buttons: ["Set", "Cancel"], tab: 0 },
      (b, v, dd) => {
        if (b !== "Set") return popDialog("graphs");
        const t = dd.tab ?? 0;
        upd((x) => ({
          ...x,
          on: x.on.map((o, i) => (i === t ? v.draw === "On" : o)),
          graphs: x.graphs.map((g, i) => (i === t ? { ...g, type: v.type as GraphType, x: v.x!, y: v.y!, freq: v.freq!, mark: v.mark as never, outliers: v.outliers === "Yes", hStart: undefined, hStep: undefined } : g)),
        }));
        popDialog("graphs");
      },
    );
  };

  // ---- drawing the graphs ----
  /** Graph Function: the Graph Editor's ticked y= lines over the window, when SetGraph > Graph Function is on. */
  const fnCurves = async (v: View): Promise<DrawItem[]> => {
    const g = p.giac?.();
    if (!g || !stRef.current.graphFunction) return [];
    try {
      return await overlayCurves(g, p.doc.graph, p.doc.settings, v.xmin, v.xmax);
    } catch {
      return [];
    }
  };
  const buildItems = async (reg: boolean): Promise<{ items: DrawItem[]; view: View } | null> => {
    const d = stRef.current;
    const its: DrawItem[] = [];
    try {
      d.on.forEach((on, i) => {
        if (on) its.push(...drawItems(d, d.graphs[i]!, i));
      });
      const base = its.length ? its : [];
      const v = d.winAuto || !viewRef.current ? autoView(base) : viewRef.current;
      if (reg && d.prevReg && d.reg) {
        const r = calcReg(d, d.reg.type as RegType, { x: d.reg.x, y: d.reg.y, freq: d.reg.freq });
        if (!its.length) {
          const pts = r.model && d.reg ? drawItems(d, { ...d.graphs[0]!, type: "Scatter", x: d.reg.x, y: d.reg.y, freq: d.reg.freq }, 0) : [];
          its.push(...pts);
        }
        const vv = d.winAuto ? autoView(its) : v;
        its.push({ k: "curve", pts: regressionCurve(r.model, vv.xmin, vv.xmax, 309), colour: 0, model: r.model, label: r.model.equation });
        its.push(...(await fnCurves(vv)));
        return { items: its, view: vv };
      }
      its.push(...(await fnCurves(v)));
      return { items: its, view: v };
    } catch (e) {
      fail(e);
      return null;
    }
  };

  const finishDraw = async (reg: boolean) => {
    const b = await buildItems(reg);
    if (!b) return;
    prevViews.current = [];
    viewRef.current = b.view;
    setView(b.view);
    setItems(b.items);
    setTrace(null);
    setLower("graph");
    setFocus(1);
    setWiz(() => null);
  };

  const drawGraph = (reg = false) => {
    const d = stRef.current;
    const idx = d.on.map((o, i) => (o ? i : -1)).filter((i) => i >= 0);
    if (!idx.length && !(reg && d.reg)) return p.notice("Error", "No StatGraph is selected. Tick one in SetGraph.");
    const hs = idx.filter((i) => d.graphs[i]!.type === "Histogram" || d.graphs[i]!.type === "Broken");
    const ask = (k: number) => {
      if (k >= hs.length) return finishDraw(reg);
      const i = hs[k]!;
      const g = stRef.current.graphs[i]!;
      let init: { hStart: number; hStep: number };
      try {
        init = g.hStart !== undefined && g.hStep !== undefined ? { hStart: g.hStart, hStep: g.hStep } : drawItemsInterval(stRef.current, g.x);
      } catch (e) {
        return fail(e);
      }
      pushDialog(
        { id: "interval", kind: "interval", title: "Set Interval", top: 155, bottom: 277, fields: STAT_INTERVAL_FIELDS, values: { s: String(init.hStart), w: String(init.hStep) }, focus: "s", fresh: true, buttons: ["OK", "Cancel"] },
        (b, v) => {
          popDialog("interval");
          if (b !== "OK") return;
          try {
            const hStart = fieldNumber(v.s!, "HStart");
            const hStep = fieldNumber(v.w!, "HStep");
            if (!(hStep > 0)) throw new StatError("Error", "Argument ERROR");
            upd((x) => ({ ...x, graphs: x.graphs.map((gg, j) => (j === i ? { ...gg, hStart, hStep } : gg)) }));
            ask(k + 1);
          } catch (e) {
            fail(e);
          }
        },
      );
    };
    ask(0);
  };

  // ---- the wizard ----
  const openWizard = (type: WizType) => {
    const cmds = commandsOf(type);
    const c = cmds[0]!;
    setWiz(() => ({ type, cmd: c.name, mode: "list", help: false, page: 1, values: {}, focus: null, fresh: false, open: null, scroll: 0 }));
    setLower("wizard");
    setFocus(1);
    setFull(false);
  };
  const cmdOf = (w: Wiz): WCommand => commandsOf(w.type).find((c) => c.name === w.cmd) ?? commandsOf(w.type)[0]!;
  const wizFields = (w: Wiz): WField[] => cmdOf(w).fields(w.mode, w.values);
  const wizValue = (w: Wiz, f: WField) => w.values[f.id] ?? f.def ?? "";
  const wizNext = () => {
    const w = wizRef.current;
    if (!w) return;
    if (w.page === 1) {
      const fields = wizFields({ ...w, page: 2 });
      setWiz((x) => x && { ...x, page: 2, focus: fields.find((f) => f.kind === "num" || f.kind === "text")?.id ?? null, fresh: true, scroll: 0, open: null });
      return;
    }
    if (w.page === 2) {
      const cmd = cmdOf(w);
      const values: Record<string, string> = {};
      for (const f of wizFields(w)) values[f.id] = wizValue(w, f);
      try {
        const r = cmd.run(w.mode, values, stRef.current);
        if ("notAvailable" in r) return p.notice(cmd.name, (r as NotAvailable).reason);
        let dplot: DistPlot | null = null;
        if (cmd.dist) {
          const pr: Record<string, number | string> = {};
          for (const f of wizFields(w)) pr[f.id] = f.kind === "num" ? fieldNumber(values[f.id]!, f.label) : values[f.id]!;
          dplot = distPlot(cmd.dist, pr, r);
        }
        upd((d) => ({ ...d, last: { title: r.title, subtitle: r.subtitle, lines: r.lines.map((l) => ({ label: l.label, text: l.text })) } }));
        setWiz((x) => x && { ...x, page: 3, result: r, dplot, focus: null, scroll: 0, open: null });
      } catch (e) {
        fail(e);
      }
    }
  };
  const wizBack = () => setWiz((w) => w && (w.page === 3 ? { ...w, page: 2, result: undefined, dplot: null } : w.page === 2 ? { ...w, page: 1, focus: null } : w));
  const closeWizard = () => {
    setWiz(() => null);
    setLower(null);
    setFocus(0);
  };

  // ---- trace ----
  const traceable = (): number[] => items.map((it, i) => (it.k === "curve" && (it.model || it.fn !== undefined) ? i : stopsRef.current[i]?.length ? i : -1)).filter((i) => i >= 0);
  const startTrace = () => {
    const ts = traceable();
    if (!ts.length) return;
    const curveIdx = items.findIndex((it) => it.k === "curve" && (it.model || it.fn !== undefined));
    const it = curveIdx >= 0 ? curveIdx : ts[0]!;
    setTrace(items[it]!.k === "curve" ? { k: "curve", it, x: (view.xmin + view.xmax) / 2 } : { k: "stop", it, i: 0 });
  };
  const stepTrace = (dir: -1 | 1): boolean => {
    const t = traceRef.current;
    if (!t) return false;
    if (t.k === "stop") {
      const n = stopsRef.current[t.it]?.length ?? 0;
      setTrace({ ...t, i: Math.min(n - 1, Math.max(0, t.i + dir)) });
    } else {
      const dx = (view.xmax - view.xmin) / 308;
      setTrace({ ...t, x: Math.min(view.xmax, Math.max(view.xmin, t.x + dir * dx)) });
    }
    return true;
  };
  const switchTrace = (dir: -1 | 1) => {
    const t = traceRef.current;
    const ts = traceable();
    if (!t || ts.length < 2) return false;
    const k = ts.indexOf(t.it);
    const nx = ts[(k + dir + ts.length) % ts.length]!;
    setTrace(items[nx]!.k === "curve" ? { k: "curve", it: nx, x: (view.xmin + view.xmax) / 2 } : { k: "stop", it: nx, i: 0 });
    return true;
  };
  const enterValue = (first: string) => {
    const t = traceRef.current;
    if (!t || t.k !== "curve") return;
    pushDialog({ id: "enter", kind: "plain", title: "Enter Value", top: 100, bottom: 215, fields: STAT_ENTER_FIELDS, values: { x: first }, focus: "x", fresh: false, buttons: ["OK", "Cancel"] }, (b, v) => {
      popDialog("enter");
      if (b !== "OK") return;
      try {
        const x = fieldNumber(v.x!, "x-value");
        if (x < view.xmin || x > view.xmax) return p.notice("Error", "Domain error");
        setTrace({ k: "curve", it: t.it, x });
      } catch (e) {
        fail(e);
      }
    });
  };
  const zoom = (leaf: string) => {
    const v = viewRef.current;
    const set = (n: View) => {
      prevViews.current.push(v);
      viewRef.current = n;
      setView(n);
      finishRegCurves(n);
    };
    const cx = (v.xmin + v.xmax) / 2;
    const cy = (v.ymin + v.ymax) / 2;
    switch (leaf) {
      case "Zoom In":
        return set({ xmin: cx - (cx - v.xmin) / 2, xmax: cx + (v.xmax - cx) / 2, ymin: cy - (cy - v.ymin) / 2, ymax: cy + (v.ymax - cy) / 2 });
      case "Zoom Out":
        return set({ xmin: cx - (cx - v.xmin) * 2, xmax: cx + (v.xmax - cx) * 2, ymin: cy - (cy - v.ymin) * 2, ymax: cy + (v.ymax - cy) * 2 });
      case "Auto":
      case "Original":
        return set(autoView(items.filter((it) => !(it.k === "curve" && (it.model || it.fn !== undefined)))));
      case "Previous": {
        const pv = prevViews.current.pop();
        if (pv) {
          viewRef.current = pv;
          setView(pv);
          finishRegCurves(pv);
        }
        return;
      }
      default:
        return p.notice(leaf, `${leaf} is not available yet.`);
    }
  };
  /** The fitted curve is sampled over the window, so it is sampled again when the window changes. */
  const finishRegCurves = (v: View) => {
    setItems((its) => its.map((it) => (it.k === "curve" && it.model ? { ...it, pts: regressionCurve(it.model, v.xmin, v.xmax, 309) } : it)));
    if (!itemsRef.current.some((it) => it.k === "curve" && it.fn !== undefined)) return;
    void fnCurves(v).then((fs) => setItems((its) => [...its.filter((it) => !(it.k === "curve" && it.fn !== undefined)), ...fs]));
  };

  // ---- canvas ----
  const base = useRef<HTMLCanvasElement | null>(null);
  const over = useRef<HTMLCanvasElement | null>(null);
  const distCanvas = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const c = base.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx || lower !== "graph") return;
    ctx.imageSmoothingEnabled = false;
    stopsRef.current = drawStat(ctx, items, view, c.width, c.height);
     
  }, [items, view, canvasH, lower, rects.length]);
  useEffect(() => {
    const c = distCanvas.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx || !wiz?.dplot) return;
    drawDist(ctx, wiz.dplot, c.width, c.height);
  }, [wiz?.dplot, wiz?.page, rects.length]);

  const cursorPos = (): { x: number; y: number; ro: string[] } | null => {
    if (!trace || lower !== "graph") return null;
    if (trace.k === "stop") {
      const s = stopsRef.current[trace.it]?.[trace.i];
      return s ? { x: s.x, y: s.y, ro: s.ro } : null;
    }
    const it = items[trace.it];
    if (!it || it.k !== "curve" || !(it.model || it.fn !== undefined)) return null;
    const m = pixMap(view, 312, canvasH);
    const y = it.model ? it.model.predict(trace.x) : curveAt(it.pts, trace.x);
    return { x: m.px(trace.x), y: m.py(y), ro: [`xc=${fmtStat(trace.x)}`, `yc=${fmtStat(y)}`] };
  };
  const cur = cursorPos();
  useEffect(() => {
    const c = over.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    if (cur && cur.y > -20 && cur.y < c.height + 20) drawCursor(ctx, cur.x, cur.y);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trace, items, view, canvasH]);

  // ---- toolbar and menu ----
  const toolbar = (id: string) => {
    if (focused === "graph") {
      switch (id) {
        case "0":
          setLower(null);
          setFocus(0);
          setFull(false);
          return;
        case "1":
          return p.gotoApp("graph");
        case "2":
          return drawGraph(Boolean(stRef.current.prevReg && stRef.current.reg));
        case "3":
          // View Window: the Stat window is set by Stat Window Auto and has no dialog of its own yet
          return p.gear("View Window");
        case "4":
          return trace ? setTrace(null) : startTrace();
        case "5":
          return openSetGraph();
        case "6":
          return p.gotoApp("main");
        case "7":
          return p.notice("Toolbar", "The next toolbar page is not available yet.");
      }
      return;
    }
    if (focused === "wizard") return;
    switch (id) {
      case "0":
        return drawGraph(Boolean(stRef.current.prevReg && stRef.current.reg));
      case "1":
        return p.gotoApp("graph");
      case "2":
        return p.gotoApp("main");
      case "3":
        // convert the expression in the cell to a decimal, and stay on the cell (EXE would move down)
        return void commit(true);
      case "4":
        return openSetGraph();
      case "5":
        return setFull((f) => !f);
      case "6":
        return upd((d) => ({ ...d, cols: d.cols === 3 ? 4 : d.cols === 4 ? 2 : 3 }));
      case "7":
        return p.notice("Toolbar", "The next toolbar page is not available yet.");
    }
  };

  const pick = (m: MenuKey, path: string[]) => {
    setMenu(null);
    const leaf = path[path.length - 1]!;
    setLastPick((l) => ({ ...l, [m]: path[0]! }));
    switch (m) {
      case "gear":
        if (leaf === "Main") return p.gotoApp("main");
        if (leaf === "Graph" || leaf === "Graph Editor") return p.gotoApp("graph");
        if (leaf === "Stat Editor") return;
        if (leaf === "Close") return p.gotoApp("launcher");
        return p.gear(leaf);
      case "Edit":
        return editMenu(path);
      case "Calc":
        if (path[0] === "Regression") return openCalc(leaf);
        if (REGRESSION_TYPES.some((r) => r.name === leaf)) return openCalc(leaf);
        switch (leaf) {
          case "One-Variable":
            return openCalc("one");
          case "Two-Variable":
            return openCalc("two");
          case "DispStat": {
            const l = stRef.current.last;
            if (!l) return p.notice("DispStat", "There is no result to show.");
            return pushDialog({ id: "result", kind: "result", title: "Stat Calculation", top: 0, bottom: 279, fields: [], values: {}, focus: null, fresh: false, buttons: ["OK"], result: { heading: l.title, model: l.subtitle, lines: l.lines, scroll: 0 } }, () => popDialog("result"));
          }
          default:
            return openWizard(leaf as WizType);
        }
      case "SetGraph":
        if (leaf === "Setting...") return openSetGraph();
        if (leaf === "Graph Function") return upd((d) => ({ ...d, graphFunction: !d.graphFunction }));
        if (leaf === "Previous Reg") return upd((d) => ({ ...d, prevReg: !d.prevReg }));
        return upd((d) => ({ ...d, on: d.on.map((o, i) => (`StatGraph${i + 1}` === leaf ? !o : o)) }));
      case "diamond":
        if (leaf === "Stat Window Auto") return upd((d) => ({ ...d, winAuto: !d.winAuto }));
        if (leaf === "Graph Function") return upd((d) => ({ ...d, graphFunction: !d.graphFunction }));
        if (leaf === "ReDraw") return drawGraph(Boolean(stRef.current.prevReg && stRef.current.reg));
        return;
      case "Zoom":
        return zoom(leaf);
      case "Analysis":
        if (leaf === "Trace") return startTrace();
        if (path[0] === "Sketch") return p.notice(leaf, `${leaf} is not available yet.`);
        return p.notice(leaf, `${leaf} is not available on a statistical graph.`);
    }
  };

  // ---- keys ----
  const typeInto = (a: Act, cur: string, caret: number | undefined, fresh: boolean): { text: string; caret: number } | null => {
    const e: FieldEdit | null =
      a.k === "text" || a.k === "fn" ? { ins: a.t } : a.k === "ans" ? { ins: "ans" } : a.k === "paste" ? { ins: p.clip.current } : a.k === "back" ? { op: "back" } : a.k === "caret" ? { op: a.m } : null;
    return e ? editField(cur, caret, fresh, e) : null;
  };
  const key = (a: Act): boolean => {
    // a dialog open: keys go to its focused text field
    const top = dlgRef.current[dlgRef.current.length - 1];
    if (a.k === "selall") return true;
    if (top) {
      if (a.k === "tab") {
        const ts = top.fields.filter((x) => x.t === "text") as { id: string }[];
        if (!ts.length) return false;
        const at = ts.findIndex((x) => x.id === top.focus);
        patchTop((d) => ({ ...d, focus: ts[(at + (a.back ? -1 : 1) + ts.length) % ts.length]!.id, fresh: true }));
        return true;
      }
      if (a.k === "exe") {
        dialogButton(top.buttons[0]!);
        return true;
      }
      if (!top.focus) return true;
      const f = top.fields.find((x) => x.t === "text" && x.id === top.focus);
      if (!f) return true;
      const n = typeInto(a, top.values[top.focus] ?? "", top.caret, top.fresh);
      if (n !== null) patchTop((d) => ({ ...d, values: { ...d.values, [d.focus!]: n.text }, caret: n.caret, fresh: false }));
      return true;
    }
    if (a.k === "copy") {
      p.clip.current = entRef.current.text;
      return true;
    }
    const w = wizRef.current;
    if (lowerRef.current === "wizard" && w && focused === "wizard") {
      if (a.k === "tab") return w.page === 2 ? (cursor(a.back ? "up" : "down"), true) : false;
      if (a.k === "exe") return wizNext(), true;
      if (w.page === 2 && w.focus) {
        const n = typeInto(a, w.values[w.focus] ?? wizValueOf(w, w.focus), w.caret, w.fresh);
        if (n !== null) setWiz((x) => x && { ...x, values: { ...x.values, [x.focus!]: n.text }, caret: n.caret, fresh: false });
      }
      return true;
    }
    if (lowerRef.current === "graph" && focused === "graph") {
      if (a.k === "text" && /^\d$/.test(a.t) && traceRef.current?.k === "curve") {
        enterValue(a.t);
        return true;
      }
      return a.k === "exe" ? true : false;
    }
    if (a.k === "exe") {
      void commit();
      return true;
    }
    const n = typeInto(a, entRef.current.text, entRef.current.caret, entRef.current.fresh);
    if (n !== null) {
      setEnt({ text: n.text, caret: n.caret, fresh: false });
      return true;
    }
    return a.k === "none";
  };
  const wizValueOf = (w: Wiz, id: string): string => {
    const f = wizFields(w).find((x) => x.id === id);
    return f ? wizValue(w, f) : "";
  };

  const cursor = (dir: "left" | "right" | "up" | "down"): boolean => {
    if (dlgRef.current.length) {
      if (dir === "left" || dir === "right") key({ k: "caret", m: dir });
      return true;
    }
    const w = wizRef.current;
    if (lowerRef.current === "wizard" && w && focused === "wizard") {
      if (w.page === 2 && (dir === "left" || dir === "right")) key({ k: "caret", m: dir });
      if (w.page === 2 && (dir === "up" || dir === "down")) {
        const fs = wizFields(w).filter((f) => f.kind === "num" || f.kind === "text");
        const k = fs.findIndex((f) => f.id === w.focus);
        const nx = fs[Math.max(0, Math.min(fs.length - 1, k + (dir === "down" ? 1 : -1)))];
        if (nx) setWiz((x) => x && { ...x, focus: nx.id, fresh: true });
      }
      return true;
    }
    if (lowerRef.current === "graph" && focused === "graph") {
      if (traceRef.current) {
        if (dir === "left") stepTrace(-1);
        else if (dir === "right") stepTrace(1);
        else switchTrace(dir === "up" ? -1 : 1);
      }
      return true;
    }
    const d = stRef.current;
    // once the entry line is being edited (typed in, or tapped) the arrows move its caret; before that they change cell
    if ((dir === "left" || dir === "right") && !entRef.current.fresh) {
      key({ k: "caret", m: dir });
      return true;
    }
    if (dir === "left") select(d.c - 1, d.r);
    else if (dir === "right") select(d.c + 1, d.r);
    else if (dir === "down") select(d.c, d.r === -2 ? -1 : d.r === -1 ? 0 : d.r + 1);
    else select(d.c, d.r <= 0 ? (d.r === 0 ? -1 : -2) : d.r - 1);
    return true;
  };

  const esc = (): boolean => {
    if (dlgRef.current.length) {
      const top = dlgRef.current[dlgRef.current.length - 1]!;
      handlers.current[top.id]?.(top.buttons.includes("Cancel") ? "Cancel" : top.buttons[top.buttons.length - 1]!, top.values, top);
      return true;
    }
    if (menu) {
      setMenu(null);
      return true;
    }
    if (traceRef.current) {
      setTrace(null);
      return true;
    }
    return false;
  };

  const resize = () => setFull((f) => !f);
  // The active window keeps the blue frame wherever it goes; with one window on screen there is nothing to swap.
  const swap = () => {
    if (lowerRef.current && !full && !kb) setSwapped((s) => !s);
  };
  p.handle.current = { key, cursor, esc, exe: () => key({ k: "exe" }), gear: () => setMenu((m) => (m === "gear" ? null : "gear")), resize, swap };

  // ---- dialog events ----
  const dlgChange = (id: string, v: string) => {
    const top = dlgRef.current[dlgRef.current.length - 1];
    if (!top) return;
    if (top.kind === "graphs" && id === "type") {
      patchTop((d) => ({ ...d, values: { ...d.values, type: v }, fields: graphFields(v as GraphType) }));
      return;
    }
    patchTop((d) => ({ ...d, values: { ...d.values, [id]: v } }));
  };
  const dlgFocus = (id: string, caret?: number) => patchTop((d) => (caret === undefined ? { ...d, focus: id, fresh: true } : { ...d, focus: id, fresh: false, caret }));
  const dlgTab = (t: number) => {
    const d = stRef.current;
    patchTop((x) => ({ ...x, tab: t, values: graphValues(d, t), fields: graphFields(d.graphs[t]!.type), focus: null }));
  };
  const dlgScroll = (rows: number) => patchTop((d) => (d.result ? { ...d, result: { ...d.result, scroll: rows } } : d));

  // ---- menus ----
  const bar = focused === "graph" ? BAR_GRAPH : focused === "wizard" ? [] : BAR_LIST;
  const MENUS: Record<MenuKey, MenuNode[]> = {
    gear: ST_GEAR,
    Edit: ST_EDIT,
    Calc: focused === "graph" ? ST_GRAPH_CALC : ST_CALC,
    SetGraph: stSetGraph(st),
    diamond: focused === "graph" ? stDiamondGraph(st) : stDiamondList(st),
    Zoom: ST_ZOOM,
    Analysis: ST_ANALYSIS,
  };
  const { row: titleRow, left: dropLeft } = useTitleDrop(menu);

  const closeX = () => {
    if (focused === "wizard") return closeWizard();
    if (focused === "list") {
      // the active window is the list editor: with a graph below, that one is left alone on the screen; alone, the application closes
      if (lower) {
        setFocus(1);
        setFull(true);
      } else p.gotoApp("launcher");
      return;
    }
    if (focused === "graph") {
      setLower(null);
      setFocus(0);
      setFull(false);
      setTrace(null);
    }
  };

  const statusLeft = focused === "wizard" && wiz ? (wiz.page === 1 ? "" : cmdOf(wiz).status) : null;

  return (
    <div data-classpad-screen data-stat className="relative select-none overflow-hidden bg-classpadScreen" style={{ width: SCREEN_W, height: SCREEN_H }}>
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
        <ToolFaces
          zones={focused === "wizard" ? (wiz?.page === 3 && wiz.dplot ? [["distgraph", 0, 41]] : []) : TB_FACES[focused === "graph" ? "graph" : "list"]}
          lit={focused === "wizard" ? [0] : focused === "graph" && trace ? [4] : []}
        />
        {focused !== "wizard" && ZONES.map((x, i) => (
          <button key={i} type="button" aria-label={i === 7 ? "Next toolbar" : `tool ${i}`} className="absolute top-0" style={{ left: x, width: i === 7 ? 23 : 41, height: TOOLBAR_H }} onClick={() => toolbar(String(i))} />
        ))}
      </div>

      {rects.map((r) => (
        <div key={r.idx} data-pane={r.kind} data-focused={r.focused} className="absolute" style={{ zIndex: r.focused ? 2 : 0, left: 3, top: r.top, width: 314, height: r.bottom - r.top + 1, overflow: "hidden", border: FRAME, background: C.classpadScreen, boxShadow: r.focused && rects.length > 1 ? `0 0 0 3px ${C.classpadActive}` : "none" }} onPointerDownCapture={() => rects.length > 1 && !r.focused && setFocus(r.idx)}>
          {r.kind === "list" && <ListPane live={focused === "list"} d={st} top={69} bottom={69 + (r.bottom - r.top)} nrows={nrows} ent={ent} onEnt={(caret) => setEnt({ text: entRef.current.text, caret, fresh: false })} onSelect={select} onScroll={(top) => upd((d) => ({ ...d, top: Math.max(0, Math.min(MAX_ROWS - 1, top)) }))} onLeft={(l) => upd((d) => ({ ...d, left: Math.max(0, Math.min(d.names.length - d.cols, l)) }))} />}
          {r.kind === "graph" && (
            <>
              <div className="absolute overflow-hidden" style={{ left: 0, top: 0, width: 312, height: canvasH }}>
                <canvas ref={base} width={312} height={canvasH} style={{ width: 312, height: canvasH, imageRendering: "pixelated" }} />
                <canvas ref={over} width={312} height={canvasH} className="pointer-events-none absolute left-0 top-0" style={{ width: 312, height: canvasH, imageRendering: "pixelated" }} />
                <AxisLabels view={view} items={items} h={canvasH} />
                {cur && (
                  <>
                    <span className="absolute whitespace-nowrap" style={{ left: 4, top: canvasH - 21 }}><SkinText role="key" colour="text-classpadInk">{cur.ro[0] ?? ""}</SkinText></span>
                    {cur.ro[1] && <span className="absolute whitespace-nowrap" style={{ left: 164, top: canvasH - 21 }}><SkinText role="key" colour="text-classpadInk">{cur.ro[1]}</SkinText></span>}
                  </>
                )}
                {items.some((it) => it.k === "curve" && it.model) && (
                  <span className="absolute whitespace-nowrap" style={{ left: 4, top: 2 }}><SkinText role="key" colour="text-classpadCurve1">{(items.find((it) => it.k === "curve" && it.model) as Extract<DrawItem, { k: "curve" }>).label ?? ""}</SkinText></span>
                )}
                {trace?.k === "curve" && items[trace.it]?.k === "curve" && (items[trace.it] as Extract<DrawItem, { k: "curve" }>).fn !== undefined && (
                  <span className="absolute whitespace-nowrap" style={{ left: 4, top: 2 }}><SkinText role="key" colour="text-classpadInk">{(items[trace.it] as Extract<DrawItem, { k: "curve" }>).label ?? ""}</SkinText></span>
                )}
              </div>
              <span hidden data-overlay={JSON.stringify(items.flatMap((it) => (it.k === "curve" && it.fn !== undefined ? [{ label: it.label, n: it.pts.length, at2: curveAt(it.pts, 2) }] : [])))} />
              <div className="absolute" style={{ left: 0, top: canvasH, width: "100%", height: 1, background: C.classpadFrame }} />
              <div className="absolute" style={{ left: 0, top: canvasH + 1, width: 312, height: 21 }}>
                <span className="absolute whitespace-nowrap" style={{ left: 4, top: 1 }}><SkinText role="status" colour="text-classpadInk">{st.on.findIndex(Boolean) >= 0 ? `StatGraph${(trace?.k === "stop" || trace?.k === "curve" ? tabOf(st, items, trace.it) : st.on.findIndex(Boolean)) + 1}` : ""}</SkinText></span>
                <span className="absolute" style={{ right: 0, top: 0 }}><CopyPastePair /></span>
              </div>
            </>
          )}
          {r.kind === "dist" && wiz?.dplot && (
            <>
              <div className="absolute overflow-hidden" style={{ left: 0, top: 0, width: 312, height: 187 }}>
                <canvas ref={distCanvas} width={312} height={187} style={{ width: 312, height: 187, imageRendering: "pixelated" }} />
                <DistLabels d={wiz.dplot} />
              </div>
              <div className="absolute" style={{ left: 0, top: 187, width: "100%", height: 1, background: C.classpadFrame }} />
              <div className="absolute" style={{ left: 0, top: 188, width: 312, height: 21 }}>
                <span className="absolute" style={{ right: 0, top: 0 }}><CopyPastePair /></span>
              </div>
            </>
          )}
          {r.kind === "wizard" && wiz && <WizardPane w={wiz} d={st} cmd={cmdOf(wiz)} fields={wizFields(wiz)} valueOf={(f) => wizValue(wiz, f)} setW={setWiz} onNext={wizNext} onBack={wizBack} height={r.bottom - r.top - 1} />}
        </div>
      ))}

      {kb && <div className="absolute left-0" style={{ top: KB_Y, width: SCREEN_W, height: STATUS_Y - KB_Y }}>{p.keyboard}</div>}

      {/* status bar */}
      <div className="absolute left-0 bg-classpadScreen" style={{ top: STATUS_Y, width: SCREEN_W, height: STATUS_H }}>
        <div className="absolute left-0 top-0 h-px w-full bg-classpadBarLine" />
        <div className="absolute left-0 w-full bg-classpadFrame opacity-80" style={{ top: 4, height: 1 }} />
        <StatusRow>
          {statusLeft !== null ? (
            <SkinText role="status">{statusLeft}</SkinText>
          ) : (
            <>
              <StatusButton onClick={() => p.onStatus("angle")}>
                <SkinText role="status">{p.doc.settings.angle}</SkinText>
              </StatusButton>
              <SkinText role="status">Auto</SkinText>
              {focused === "list" && (
                <StatusButton onClick={() => p.onStatus("number")}>
                  <SkinText role="status">{p.doc.settings.number}</SkinText>
                </StatusButton>
              )}
            </>
          )}
        </StatusRow>
      </div>

      {menu && <DropMenu key={menu} nodes={MENUS[menu]} left={dropLeft} current={lastPick[menu] ?? MENUS[menu][0]?.l} onPick={(path) => pick(menu, path)} onClose={() => setMenu(null)} disabled={(pp) => menu === "gear" && pp[0] === "Close" && focused === "list" && false} />}
      {dlgs.map((d) => (
        <StatDialogView key={d.id} d={d} onChange={dlgChange} onFocus={dlgFocus} onButton={dialogButton} onTab={dlgTab} onScroll={dlgScroll} />
      ))}
      <input ref={csvInput} type="file" accept=".csv,text/csv,text/plain" aria-label="Open CSV file" className="hidden" onChange={(e) => {
        const f = e.target.files?.[0];
        e.target.value = "";
        if (f) void importCsv(f);
      }} />
      {p.dialog && <DialogView d={p.dialog} bottom={kb ? KB_Y - 1 : STATUS_Y} onChange={p.onDialogChange} onFocus={p.onDialogFocus} onButton={p.onDialogButton} />}
    </div>
  );
}

/** Hand the browser a text file to save (the device writes to its storage instead). */
function downloadText(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const drawItemsInterval = (d: StatDoc, x: string): { hStart: number; hStep: number } => {
  const l = listNumbers(d, x);
  if (!l || !l.length) throw new StatError("Error", "Dimension ERROR");
  const mn = Math.min(...l);
  const mx = Math.max(...l);
  return { hStart: mn, hStep: mx > mn ? Math.ceil(((mx - mn) / 9) * 100 - 1e-9) / 100 : 1 };
};
/** Which StatGraph tab an item came from (items are drawn in tab order; one item per tab, plus the regression curve). */
const tabOf = (d: StatDoc, items: DrawItem[], it: number): number => {
  const ons = d.on.map((o, i) => (o ? i : -1)).filter((i) => i >= 0);
  return ons[Math.min(it, ons.length - 1)] ?? 0;
};

// ---------------------------------------------------------------------------------------------------- the list pane

function ListPane({ live, d, top, bottom, nrows, ent, onEnt, onSelect, onScroll, onLeft }: {
  live: boolean; d: StatDoc; top: number; bottom: number; nrows: number; ent: EntryLine; onEnt: (caret: number) => void;
  onSelect: (c: number, r: number) => void; onScroll: (top: number) => void; onLeft: (l: number) => void;
}) {
  // children are placed in screen units: shift the pane's own origin away
  const B = bottom;
  const calY = B - 74;
  const cols = d.names.slice(d.left, d.left + d.cols);
  const colW = Math.floor(228 / d.cols);
  const xOf = (i: number) => 56 + i * colW;
  const sel = (c: number, r: number) => live && d.c === c && d.r === r;
  const entryLabel = d.r === -1 ? "Cal=" : d.r === -2 ? "Name=" : `[ ${d.r + 1}]=`;
  return (
    <div className="absolute" style={{ left: -4, top: -(top + 1), width: 320, height: 528 }}>
      <div className="absolute bg-classpadScreen" style={{ left: 4, top: top + 1, width: 312, height: calY - top + 22 }} />
      {/* header */}
      <div className="absolute" style={{ left: 4, top: 91, width: 280, height: 1, background: C.classpadInk }} />
      {cols.map((n, i) => (
        <button key={`${n}${i}`} type="button" className="absolute flex items-center text-left" style={{ left: xOf(i), top: HEADER_Y, width: colW, height: 22, paddingLeft: 5, ...(sel(d.left + i, -2) ? { background: C.classpadTitle } : {}) }} onClick={() => onSelect(d.left + i, -2)}>
          <SkinText role="key" colour={sel(d.left + i, -2) ? "text-classpadScreen" : "text-classpadInk"}>{n}</SkinText>
        </button>
      ))}
      {/* row numbers, cells */}
      {Array.from({ length: nrows }, (_, k) => {
        const r = d.top + k;
        const y = ROWS_Y + k * ROW_PITCH;
        return (
          <div key={r}>
            <span className="absolute flex items-center justify-end" style={{ left: 8, top: y - 1, width: 44, height: ROW_PITCH }}><SkinText role="menu" colour="text-classpadInk">{String(r + 1)}</SkinText></span>
            {cols.map((n, i) => {
              const s = sel(d.left + i, r);
              const t = shown(d.lists[n]?.[r] ?? "");
              return (
                <button key={`${n}${i}`} type="button" aria-label={`${n} row ${r + 1}`} className="absolute flex items-center justify-end" style={{ left: xOf(i) + 1, top: y - 1, width: colW - 2, height: ROW_PITCH, paddingRight: 3, ...(s ? { background: C.classpadTitle } : {}) }} onClick={() => onSelect(d.left + i, r)}>
                  <SkinText role="key" colour={s ? "text-classpadScreen" : "text-classpadInk"}>{t}</SkinText>
                </button>
              );
            })}
          </div>
        );
      })}
      {/* column rules */}
      {[55, ...cols.map((_, i) => xOf(i + 1) - 1)].map((x, i) => (
        <div key={i} className="absolute" style={{ left: x, top: HEADER_Y, width: 1, height: calY + 19 - HEADER_Y, background: C.classpadInk }} />
      ))}
      {/* Cal line */}
      <div className="absolute" style={{ left: 4, top: calY, width: 280, height: 1, background: C.classpadInk }} />
      <span className="absolute flex items-center" style={{ left: 12, top: calY + 1, height: 18 }}><SkinText role="menu" colour="text-classpadInk">Cal▶</SkinText></span>
      {cols.map((n, i) => (
        <button key={`cal${n}${i}`} type="button" className="absolute flex items-center text-left" style={{ left: xOf(i) + 1, top: calY + 1, width: colW - 2, height: 18, paddingLeft: 4, ...(sel(d.left + i, -1) ? { background: C.classpadTitle } : {}) }} onClick={() => onSelect(d.left + i, -1)}>
          {d.cal[n] && <SkinText role="key" colour={sel(d.left + i, -1) ? "text-classpadScreen" : "text-classpadInk"}>{`"${d.cal[n]}`}</SkinText>}
        </button>
      ))}
      {/* vertical scroll bar */}
      <button type="button" aria-label="Scroll up" className="absolute" style={{ left: 292, top: 72 }} onClick={() => onScroll(d.top - 1)}><ScrollUp /></button>
      <div className="absolute rounded bg-classpadTrack" style={{ left: 292, top: 100 + Math.min(1, d.top / 99) * (calY - 144), width: 21, height: 25 }} />
      <button type="button" aria-label="Scroll down" className="absolute" style={{ left: 292, top: calY + 22 - 22 + 0 }} onClick={() => onScroll(d.top + 1)}><ScrollDown /></button>
      {/* horizontal scroll bar */}
      <SBtn x={5} y={B - 53} dir="left" onClick={() => onLeft(d.left - 1)} />
      <div className="absolute rounded bg-classpadTrack" style={{ left: 29, top: B - 53, width: 118, height: 22 }} />
      <SBtn x={269} y={B - 53} dir="right" onClick={() => onLeft(d.left + 1)} />
      {/* entry line */}
      <span className="absolute flex items-center whitespace-nowrap" style={{ left: 6, top: B - 28, height: 26 }}><SkinText role="menu" colour="text-classpadInk">{entryLabel}</SkinText></span>
      <div data-entry-line onClick={(e) => onEnt(caretFromClick(e, "key", ent.text))} className="absolute flex items-center overflow-hidden bg-classpadScreen" style={{ left: 94, top: B - 28, width: 221, height: 26, border: `1px solid ${C.classpadFrame}`, paddingLeft: 3 }}>
        <FieldText colour="text-classpadInk" text={ent.text} caret={ent.fresh ? null : caretAt(ent.text, ent.caret, false)} selected={ent.fresh && !!ent.text} selStyle={{ background: C.classpadSel }} />
      </div>
    </div>
  );
}

/** A cell shows a long number to five significant digits (the column is narrow); the entry line has all of it. */
const shown = (t: string): string => {
  if (t.length <= 7) return t;
  const v = cellNumber(t);
  return v === null ? t : String(Number(v.toPrecision(5)));
};

function SBtn({ x, y, dir, onClick }: { x: number; y: number; dir: "left" | "right"; onClick: () => void }) {
  return (
    <button type="button" aria-label={`Scroll ${dir}`} className="absolute flex items-center justify-center rounded bg-classpadTrack" style={{ left: x, top: y, width: 22, height: 22 }} onClick={onClick}>
      <svg width="8" height="10" viewBox="0 0 8 10" aria-hidden className="fill-classpadScreen"><path d={dir === "left" ? "M8 0 V10 L0 5Z" : "M0 0 V10 L8 5Z"} /></svg>
    </button>
  );
}

// ---------------------------------------------------------------------------------------------------- graph labels

function AxisLabels({ view, items, h }: { view: View; items: DrawItem[]; h: number }) {
  if (!items.length) return null;
  const box = items.every((it) => it.k === "box");
  const ay = box ? BOX_AXIS : view.ymin <= 0 && view.ymax >= 0 ? Math.round(pixMap(view, 312, h).py(0)) : h - 3;
  const lab = (v: number) => String(Math.floor(Number(v.toPrecision(10))));
  const scatterLike = items.some((it) => it.k === "scatter" || it.k === "npp");
  return (
    <>
      <span className="absolute" style={{ left: 2, top: ay + 2 }}><SkinText role="mathsmall">{lab(view.xmin)}</SkinText></span>
      <span className="absolute text-right" style={{ right: 4, top: ay + 2 }}><SkinText role="mathsmall">{lab(view.xmax)}</SkinText></span>
      {scatterLike && (
        <>
          <span className="absolute" style={{ left: 3, top: 0 }}><SkinText role="mathsmall">y</SkinText></span>
          <span className="absolute" style={{ right: 4, top: ay - 14 }}><SkinText role="mathsmall">x</SkinText></span>
        </>
      )}
    </>
  );
}
function DistLabels({ d }: { d: DistPlot }) {
  const lab = (v: number) => String(Math.floor(Number(v.toPrecision(10))));
  const ticks = distTicks(d, 312);
  return (
    <>
      {d.k === "cont" && (
        <>
          <span className="absolute" style={{ left: 2, top: 158 }}><SkinText role="mathsmall">{lab(d.xmin)}</SkinText></span>
          <span className="absolute" style={{ right: 4, top: 158 }}><SkinText role="mathsmall">{lab(d.xmax)}</SkinText></span>
        </>
      )}
      {ticks.map((t) => (
        <span key={t.label} className="absolute" style={{ left: t.x - 3, top: 158 }}><SkinText role="mathsmall">{t.label}</SkinText></span>
      ))}
      <span className="absolute whitespace-nowrap" style={{ left: 4, top: 166 }}><SkinText role="key" colour="text-classpadInk">{d.ro[0] ?? ""}</SkinText></span>
      <span className="absolute whitespace-nowrap" style={{ left: d.k === "cont" ? 104 : 164, top: 166 }}><SkinText role="key" colour="text-classpadInk">{d.ro.slice(1).join(" ")}</SkinText></span>
    </>
  );
}

// ---------------------------------------------------------------------------------------------------- the wizard pane

function WizardPane({ w, d, cmd, fields, valueOf, setW, onNext, onBack, height }: {
  w: Wiz; d: StatDoc; cmd: WCommand; fields: WField[]; valueOf: (f: WField) => string; setW: (fn: (w: Wiz | null) => Wiz | null) => void;
  onNext: () => void; onBack: () => void; height: number;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const lists = listChoices(d);
  const cmds = commandsOf(w.type);
  const box = (x: number, y: number, ww: number, content: ReactNode, onClick?: (e: MouseEvent<HTMLElement>) => void, hot?: boolean) => (
    <div onClick={onClick} className="absolute flex items-center overflow-hidden bg-classpadScreen" style={{ left: x, top: y, width: ww, height: 26, border: FRAME, paddingLeft: 4, ...(hot ? selStyle : {}) }}>{content}</div>
  );
  const dd = (id: string, x: number, y: number, ww: number, value: string, options: string[], onPick: (v: string) => void, hot = false) => (
    <>
      <button type="button" aria-label={id} onClick={() => setOpen(open === id ? null : id)} className="absolute flex items-center bg-classpadScreen" style={{ left: x, top: y, width: ww, height: 26, border: FRAME, borderRadius: 4, paddingLeft: 10, ...(hot ? selStyle : {}) }}>
        <SkinText role="menu">{value}</SkinText>
        <span className="absolute flex items-center justify-center" style={{ right: 0, top: 0, width: 26, height: 24, borderLeft: FRAME }}>
          <svg width="9" height="8" viewBox="0 0 9 8" aria-hidden className="fill-classpadInk"><path d="M0 0 H9 L4.5 8Z" /></svg>
        </span>
      </button>
      {open === id && (
        <div className="absolute z-10 overflow-y-auto bg-classpadScreen" style={{ left: x, top: y + 26, width: ww, maxHeight: 24 * 5, border: FRAME }}>
          {options.map((o) => (
            <button key={o} type="button" className="flex w-full items-center text-left" style={{ height: 24, paddingLeft: 10, ...(o === value ? selStyle : {}) }} onClick={() => { onPick(o); setOpen(null); }}>
              <SkinText role="menu">{o}</SkinText>
            </button>
          ))}
        </div>
      )}
    </>
  );
  const btn = (label: string, x: number, wd: number, fn: () => void) => (
    <button type="button" onClick={fn} className="absolute flex items-center justify-center bg-classpadScreen" style={{ left: x, top: height - 42, width: wd, height: 30, boxShadow: `inset 1px 1px 0 ${C.classpadKeyHi2}, inset -1px -1px 0 ${C.classpadKeyLo2}`, border: `2px solid ${C.classpadDialogEdge}` }}>
      <SkinText role="menu">{label}</SkinText>
    </button>
  );
  const help = (
    <button type="button" aria-label="Help" className="absolute flex items-center" style={{ left: 133, top: height - 40, height: 26 }} onClick={() => setW((x) => x && { ...x, help: !x.help })}>
      <span className="mr-[6px] inline-flex items-center justify-center" style={{ width: 18, height: 18, border: FRAME, background: C.classpadScreen }}>
        {w.help && <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden className="stroke-classpadInk" fill="none" strokeWidth="2"><path d="M1 6 L5 10 L11 1" /></svg>}
      </span>
      <SkinText role="menu">Help</SkinText>
    </button>
  );
  const rule = <div className="absolute" style={{ left: 0, top: height - 50, width: "100%", height: 1, background: C.classpadFrame }} />;
  if (w.page === 1) {
    return (
      <>
        <span className="absolute flex items-center" style={{ left: 16, top: 7, height: 26 }}><SkinText role="menu">Type</SkinText></span>
        {dd("type", 96, 7, 207, w.type, WIZ_TYPES, (v) => setW((x) => x && { ...x, type: v as WizType, cmd: commandsOf(v as WizType)[0]!.name }))}
        {dd("cmd", 16, 47, 287, w.cmd, cmds.map((c) => c.name), (v) => setW((x) => x && { ...x, cmd: v }), true)}
        {cmd.both && (
          <>
            {(["list", "variable"] as const).map((m, i) => (
              <button key={m} type="button" onClick={() => setW((x) => x && { ...x, mode: m })} className="absolute flex items-center" style={{ left: 16 + i * 110, top: 88, height: 24 }}>
                <span className="mr-[5px] inline-block rounded-pill" style={{ width: 17, height: 17, border: FRAME, background: w.mode === m ? C.classpadSel : C.classpadScreen, boxShadow: w.mode === m ? `inset 0 0 0 2px ${C.classpadSelGlow}` : "none" }} />
                <SkinText role="menu">{m === "list" ? "List" : "Variable"}</SkinText>
              </button>
            ))}
          </>
        )}
        {w.help && <div className="absolute" style={{ left: 16, top: 118, width: 280 }}><SkinText role="keysmall" className="!whitespace-normal">{`${cmd.type}: ${cmd.name}`}</SkinText></div>}
        {rule}
        {help}
        {btn("Next >>", 215, 92, onNext)}
      </>
    );
  }
  if (w.page === 2) {
    const focusF = fields.find((f) => f.id === w.focus);
    return (
      <>
        <div className="absolute overflow-hidden" style={{ left: 0, top: 0, width: 290, height: height - 52 }}>
          <div className="absolute" style={{ left: 0, top: -w.scroll * 32, width: 290 }}>
            {fields.map((f, i) => {
              const y = 7 + i * 32;
              const v = valueOf(f);
              return (
                <div key={f.id}>
                  <span className="absolute flex items-center justify-end" style={{ left: 0, top: y - 2, width: 142, height: 26 }}><SkinText role="menu">{f.label}</SkinText></span>
                  {f.kind === "num" || f.kind === "text"
                    ? box(149, y - 2, 136, <FieldText colour="text-classpadInk" text={v} caret={w.focus === f.id && !w.fresh ? caretAt(v, w.caret, false) : null} selected={w.focus === f.id && w.fresh && !!v} selStyle={{ background: C.classpadSel }} />,
                      (e) => setW((x) => x && (x.focus === f.id && !x.fresh ? { ...x, caret: caretFromClick(e, "key", v) } : { ...x, focus: f.id, fresh: true })))
                    : dd(f.id, 149, y - 2, 136, v, f.kind === "pick" ? f.options! : f.kind === "freq" ? ["1", ...lists] : [...lists, ...(f.def === "Off" ? ["Off"] : [])], (o) => setW((x) => x && { ...x, values: { ...x.values, [f.id]: o } }))}
                </div>
              );
            })}
          </div>
        </div>
        {fields.length > 5 && (
          <div className="absolute" style={{ right: 2, top: 4, width: 21, height: height - 58 }}>
            <button type="button" aria-label="Scroll up" className="absolute left-0 top-0" onClick={() => setW((x) => x && { ...x, scroll: Math.max(0, x.scroll - 1) })}><ScrollUp /></button>
            <button type="button" aria-label="Scroll down" className="absolute bottom-0 left-0" onClick={() => setW((x) => x && { ...x, scroll: Math.min(Math.max(0, fields.length - 4), x.scroll + 1) })}><ScrollDown /></button>
          </div>
        )}
        {w.help && focusF?.help && <div className="absolute" style={{ left: 8, top: height - 74, width: 280 }}><SkinText role="keysmall">{focusF.help}</SkinText></div>}
        {rule}
        {btn("<< Back", 9, 94, onBack)}
        {help}
        {btn("Next >>", 215, 92, onNext)}
      </>
    );
  }
  const r = w.result!;
  const rows: { label: string; text: string }[] = [];
  const sub = r.subtitle && /^(μ|prop)([≠<>])(.+)$/.exec(r.subtitle);
  if (sub) rows.push({ label: `${sub[1]}${sub[2]}`, text: sub[3]! });
  rows.push(...r.lines.map((l) => ({ label: l.label, text: l.text })));
  return (
    <>
      <div data-wiz-lines={JSON.stringify(rows)} className="absolute overflow-hidden" style={{ left: 0, top: 0, width: 290, height: height - 52 }}>
        <div className="absolute" style={{ left: 0, top: -w.scroll * 28, width: 290 }}>
          {r.subtitle && !sub && <span className="absolute" style={{ left: 16, top: 6 }}><SkinText role="menu">{r.subtitle}</SkinText></span>}
          {rows.map((l, i) => {
            const y = 7 + i * 28 + (r.subtitle && !sub ? 22 : 0);
            return (
              <div key={`${l.label}${i}`}>
                <span className="absolute flex items-center justify-end" style={{ left: 0, top: y - 2, width: 144, height: 26 }}><SkinText role="menu">{l.label}</SkinText></span>
                {box(150, y - 2, 137, <SkinText role="key" colour="text-classpadInk">{l.text}</SkinText>, undefined, i === 0 && w.type !== "Test" && w.type !== "Interval" ? false : false)}
              </div>
            );
          })}
        </div>
      </div>
      {rows.length > 5 && (
        <div className="absolute" style={{ right: 2, top: 4, width: 21, height: height - 58 }}>
          <button type="button" aria-label="Scroll up" className="absolute left-0 top-0" onClick={() => setW((x) => x && { ...x, scroll: Math.max(0, x.scroll - 1) })}><ScrollUp /></button>
          <button type="button" aria-label="Scroll down" className="absolute bottom-0 left-0" onClick={() => setW((x) => x && { ...x, scroll: Math.min(Math.max(0, rows.length - 5), x.scroll + 1) })}><ScrollDown /></button>
        </div>
      )}
      {rule}
      {btn("<< Back", 9, 94, onBack)}
      {help}
    </>
  );
}

