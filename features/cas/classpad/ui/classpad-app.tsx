"use client";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { parse } from "../../math/ast";
import { HandheldSwitch } from "../../handheld-switch";
import {
  backspace, deleteForward, emptyEdit, extendSelection, growMatrix, insertTemplate, insertText, keyOnSelection, moveEnd, moveHome, moveLeft, moveRight,
  nextSlot, rowText, selectAll, selectBetween, selection, selectionText, setRow, typeChar, type EditState,
} from "../../math/editor";
import { astToRow, rowToLinear } from "../../math/tree";
import { CasEngine } from "../../engine/client";
import { DEFAULT_SETTINGS } from "../../engine/evaluate";
import { evaluateClassPad, toggleResult, type ClassPadSettings } from "../engine";
import { SCREEN_H, SCREEN_W } from "../skin/metrics";
import { FIN_STORAGE_KEY } from "../state/financial-doc";
import { emptyGraph, type GraphDoc } from "../state/graph-doc";
import { SEQ_STORAGE_KEY } from "../state/sequence-doc";
import { STAT_KEY } from "../state/stat-doc";
import { cycle, emptyDoc, loadDoc, newId, saveDoc, type ClassPadDoc, type Entry, type StatusField } from "../state/doc";
import { IconPanel, Keypad } from "./body";
import { moveVerticalClassPad } from "./vertical";
import { useClassPadKeys, useDeviceScroll, type KeyApi } from "./keys-hook";
import { systemSolveText } from "./system-solve";
import { CONFIRM } from "./app-dialogs";
import type { DialogSpec, DialogState, Values } from "./dialog";
import {
  actionText, ADVANCED_SPEC, applyBasic, BASIC_SPEC, basicValues, DEFAULT_EXTRAS, GEOMETRY_SPEC, INTERACTIVE_DIALOGS, NEEDS_MORE,
} from "./dialogs";
import { editField, type FieldEdit } from "./field-caret";
import { type Act } from "./key-data";
import { ACTION_MENU, EDIT_MENU, GEAR_MENU, INTERACTIVE_MENU, type MenuNode } from "./menu-tree";
import { DeviceScreen, type MenuId, type ToolPopup } from "./screen";
import { SoftKeyboard } from "./soft-keyboard";
import { GraphScreen, LowerGraph, lineRow, type GraphHandle } from "./graph-screen";
import { WorkArea } from "./screen";
import { DialogView } from "./dialog";
import { Launcher } from "./launcher";
import { FinancialScreen, type FinHandle } from "./financial-screen";
import { SequenceScreen, type SeqHandle } from "./sequence-screen";
import { StatScreen, type StatHandle } from "./stat-screen";
import { HowToBar, SyntaxHint } from "../howto/howto";
import { syntaxOf } from "../howto/paths";
import { playWay, type ShowMeApi } from "../howto/player";
import { ShowMeRing } from "../howto/ring";
import type { HowTo } from "../howto/types";
import { FeedbackMenu, useClassPadFeedback, tellAboutNotice } from "./page-feedback";
import { PageBelow } from "./page-below";

const AUTO_ANS = new Set(["+", "-", "×", "÷", "^"]);

/** A submenu with nothing in it is a plain row. */
const flat = (nodes: MenuNode[]): MenuNode[] => nodes.map((n) => ({ ...n, s: n.s && n.s.length ? flat(n.s) : undefined }));
const MENUS: Record<MenuId, MenuNode[]> = { gear: flat(GEAR_MENU), Edit: flat(EDIT_MENU), Action: flat(ACTION_MENU), Interactive: flat(INTERACTIVE_MENU) };

/** What a template key types where the input is one line of text (Line mode, dialog fields). */
const LINEAR: Record<string, string> = {
  frac: "/", pow: "^", sqrt: "√(", nroot: "√(", abs: "abs(", exp: "e^(", logbase: "log(", deriv: "diff(", nderiv: "diff(",
  integral: "int(", defintegral: "int(", limit: "lim(", sum: "sum(", product: "prod(", piecewise2: "piecewise(", system2: "{",
  matrix: "[[", rowmatrix: "[[", colmatrix: "[[",
};

const ansOf = (e: Entry | undefined) => {
  if (!e?.outputText) return undefined;
  try {
    return parse(e.outputText);
  } catch {
    return undefined;
  }
};

/** Set the live input line; in Graph & Table it is also the line being edited there. */
const withEdit = (d: ClassPadDoc, edit: EditState): ClassPadDoc => (d.app === "graph" ? { ...d, edit, graph: { ...d.graph, edit } } : { ...d, edit });

const dropSel = (e: EditState): EditState => (selection(e) ? keyOnSelection(e, { k: "text" } as never).edit : e);

/** The dark frame round the screen, the height of the panel buttons under it, the key panel's width beside the screen, and the gap between the two: page pixels. */
const BEZEL = 10;
const PANEL_H = 52;
const KEYS_W = 320;
/** The key panel's height (its rows and padding are fixed sizes, see ui/body.tsx). */
const KEYPAD_H = 354;
const GAP = 24;

export function ClassPadApp() {
  const [doc, setDoc] = useState<ClassPadDoc>(emptyDoc);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState<MenuId | null>(null);
  const [dialog, setDialogState] = useState<DialogState | null>(null);
  const [popup, setPopup] = useState<ToolPopup>(null);
  const [scale, setScale] = useState(1);
  /** The frame round the screen, and the whole calculator with the key panel beside it on a wide window. */
  const frameW = SCREEN_W * scale + 2 * BEZEL;
  const [loaded, setLoaded] = useState(false);
  const engine = useRef<CasEngine | null>(null);
  const busy = useRef(false);
  const clip = useRef("");
  const graphHandle = useRef<GraphHandle | null>(null);
  const [wide, setWide] = useState(false);
  const total = wide ? KEYS_W + GAP + frameW : frameW;
  const deviceEl = useRef<HTMLDivElement>(null);
  // "How do I…": the syntax Show me leaves above the device, the ring on what it is about to tap, and what it says to a screen reader.
  const [hint, setHint] = useState<string | null>(null);
  const [ring, setRingState] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [said, setSaid] = useState("");
  // The syntax goes beside the title when it fits there, whole, and on its own line under the header when it does not.
  const headRef = useRef<HTMLDivElement>(null);
  const [beside, setBeside] = useState(true);
  const showRun = useRef(0);
  const shownLine = useRef<string | null>(null);
  const ringTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const docRef = useRef(doc);
  docRef.current = doc;
  const dialogRef = useRef<DialogState | null>(null);
  const kbHidden = useRef(false);
  const [fin, setFinState] = useState(false);
  const finRef = useRef(false);
  const escMainRef = useRef<() => void>(() => undefined);
  const finHandle = useRef<FinHandle | null>(null);
  const [seq, setSeqState] = useState(false);
  const seqRef = useRef(false);
  const seqHandle = useRef<SeqHandle | null>(null);
  const setSeq = useCallback((v: boolean) => {
    seqRef.current = v;
    setSeqState(v);
  }, []);
  const setFin = useCallback((v: boolean) => {
    finRef.current = v;
    setFinState(v);
  }, []);
  /** Counts Clear all, so the application on screen is started again after it. */
  const [cleared, setCleared] = useState(0);
  const [stat, setStatState] = useState(false);
  const statRef = useRef(false);
  const statHandle = useRef<StatHandle | null>(null);
  const setStat = useCallback((v: boolean) => {
    statRef.current = v;
    setStatState(v);
  }, []);
  const undo = useRef<EditState[]>([]);
  const redo = useRef<EditState[]>([]);
  const editingRef = useRef<string | null>(null);
  editingRef.current = editingId;

  const setDialog = useCallback((d: DialogState | null) => {
    dialogRef.current = d;
    setDialogState(d);
  }, []);

  useEffect(() => {
    const saved = loadDoc();
    if (saved) setDoc(saved);
    setLoaded(true);
    const e = new CasEngine(DEFAULT_SETTINGS);
    engine.current = e;
    return () => e.dispose();
  }, []);
  useEffect(() => {
    if (loaded) saveDoc(doc);
  }, [doc, loaded]);

  // The screen is as large as the column and the window allow. Wide windows put the key panel beside it.
  useEffect(() => {
    const forced = Number(new URLSearchParams(window.location.search).get("scale"));
    const fit = () => {
      const beside = window.matchMedia("(min-width: 1024px)").matches;
      setWide(beside);
      if (forced > 0) return setScale(forced);
      // clientWidth includes the page's side padding, which the calculator must not use.
      // The page column, not the calculator's own wrapper (that one is sized from the scale worked out here).
      const col = deviceEl.current?.parentElement?.parentElement;
      const pad = col ? parseFloat(getComputedStyle(col).paddingLeft) + parseFloat(getComputedStyle(col).paddingRight) : 0;
      const room = (col?.clientWidth ?? SCREEN_W + 2 * BEZEL) - pad - (beside ? KEYS_W + GAP : 0);
      const w = (room - 2 * BEZEL) / SCREEN_W;
      // The window should hold the whole screen and the panel buttons below it: under the page's heading on a wide
      // window (never smaller than the handheld's own size there), under the pinned nav on a phone.
      // What sits above the calculator on the page (the nav, the heading, a notice strip), measured, with a limit
      // so a tall stack up there cannot squeeze the screen.
      const top = deviceEl.current ? deviceEl.current.getBoundingClientRect().top + window.scrollY : 168;
      const above = beside ? Math.min(top, 230) + 12 : 64 + 24;
      const h = (window.innerHeight - above - 2 * BEZEL - PANEL_H) / SCREEN_H;
      setScale(Math.round(Math.max(beside ? 1 : 0.6, Math.min(w, h, 2)) * 100) / 100);
    };
    fit();
    window.addEventListener("resize", fit);
    // The page above can change height without the window changing (a notice closed, a hint shown).
    const ro = new ResizeObserver(fit);
    ro.observe(document.body);
    return () => {
      window.removeEventListener("resize", fit);
      ro.disconnect();
    };
  }, []);

  const patch = useCallback((fn: (d: ClassPadDoc) => ClassPadDoc) => {
    const n = fn(docRef.current);
    docRef.current = n;
    setDoc(n);
  }, []);

  /** Edit the input line; the previous line goes on the undo stack when its content changed. */
  const setEdit = useCallback(
    (fn: (e: EditState) => EditState) => {
      const cur = docRef.current.edit;
      const next = fn(cur);
      if (next.row !== cur.row) {
        undo.current.push(cur);
        if (undo.current.length > 50) undo.current.shift();
        redo.current = [];
      }
      patch((d) => withEdit(d, next));
    },
    [patch],
  );

  /** Notices already sent with "Tell us" this visit: the button is not offered for the same one twice. */
  const told = useRef(new Set<string>());
  const notice = useCallback(
    (title: string, message: string) => {
      const box = (text: string, tell?: () => void) => setDialog({ spec: { title, fields: [], buttons: ["OK"] }, values: {}, focus: null, fresh: false, message: text, onButton: () => setDialog(null), tell });
      const key = `${title}|${message}`;
      if (told.current.has(key)) return box(message);
      box(message, () => {
        told.current.add(key);
        const d = docRef.current;
        const app = statRef.current ? "statistics" : finRef.current ? "financial" : seqRef.current ? "sequence" : d.app === "graph" ? "graph" : "main";
        box("Sending…");
        void tellAboutNotice(d, app, title, message, rowToLinear(d.edit.row)).then((ok) => {
          // only if that box is still the one on the screen
          if (dialogRef.current?.message === "Sending…") box(ok ? "Sent. Thanks." : "That didn't send. The Feedback button is another way.");
          if (!ok) told.current.delete(key);
        });
      });
    },
    [setDialog],
  );

  const run = useCallback(async (text: string, settings: ClassPadSettings, ans?: ReturnType<typeof ansOf>) => {
    const e = engine.current;
    if (!e) return null;
    return evaluateClassPad(text, e.giac, { settings, ans });
  }, []);

  /** Run the input line (or the given text) and every line below an edited one. */
  const exe = useCallback(
    async (o?: { text?: string; only?: boolean }) => {
      const d = docRef.current;
      if (busy.current) return;
      const editing = editingRef.current;
      let text = o?.text ?? systemSolveText(d.edit.row) ?? rowToLinear(d.edit.row).trim();
      if (!text) {
        if (editing || !d.history.length) return;
        text = "ans";
      }
      busy.current = true;
      try {
        const idx = editing ? d.history.findIndex((h) => h.id === editing) : d.history.length;
        const out: Entry[] = d.history.slice(0, Math.max(idx, 0));
        const rerun = !o?.only && idx >= 0 && idx < d.history.length;
        const jobs = rerun ? d.history.slice(idx).map((h, j) => (j === 0 ? text : h.inputText)) : [text];
        const keep = o?.only && idx >= 0 && idx < d.history.length ? d.history.slice(idx + 1) : [];
        for (let j = 0; j < jobs.length; j++) {
          const t = jobs[j]!;
          const r = await run(t, d.settings, ansOf(out[out.length - 1]));
          if (!r) return;
          const id = editing && idx >= 0 && idx + j < d.history.length ? d.history[idx + j]!.id : newId();
          if (!r.ok) {
            if (j === 0) {
              notice(r.error.title, r.error.text);
              return;
            }
            out.push({ id, inputText: t, input: astToRow(parse(t)), error: r.error });
            continue;
          }
          out.push({ id, inputText: t, input: j === 0 && !o?.text ? d.edit.row : astToRow(r.input), output: astToRow(r.output), outputText: r.outputText });
        }
        out.push(...keep);
        undo.current = [];
        redo.current = [];
        setEditingId(null);
        setSelectedId(null);
        patch((cur) => ({ ...cur, history: out.slice(-30), edit: emptyEdit() }));
      } finally {
        busy.current = false;
      }
    },
    [notice, patch, run],
  );

  const flip = useCallback(async () => {
    const d = docRef.current;
    // The selected answer, or with nothing selected the answer just worked out: a student presses EXE and then this button.
    const picked = d.history.findIndex((h) => h.id === selectedId);
    const i = picked >= 0 ? picked : d.history.length - 1;
    const h = d.history[i];
    if (!h || busy.current) return;
    busy.current = true;
    try {
      const e = engine.current;
      if (!e) return;
      const opts = { settings: d.settings, ans: ansOf(d.history[i - 1]) };
      // flipped back means the entry as the current mode gives it; otherwise the engine's own exact/decimal toggle
      const r = h.flipped ? await evaluateClassPad(h.inputText, e.giac, opts) : await toggleResult(h.inputText, e.giac, opts);
      if (r?.ok)
        patch((cur) => ({
          ...cur,
          history: cur.history.map((x) => (x.id === h.id ? { ...x, output: astToRow(r.output), outputText: r.outputText, flipped: !h.flipped } : x)),
        }));
    } finally {
      busy.current = false;
    }
  }, [patch, selectedId]);

  // ---- dialogs ----
  const openDialog = useCallback(
    (spec: DialogSpec, values: Values, onButton: (b: string, v: Values) => void) => {
      const first = spec.fields.find((f) => f.t === "text");
      if (first && !docRef.current.keyboard) {
        kbHidden.current = true;
        patch((d) => ({ ...d, keyboard: true }));
      }
      // in Graph & Table a digit key opens Enter Value with that digit already typed: the next key must add to it, not replace it.
      // Only that dialog: another one whose default happens to be a single digit (Modify's step of 1) opens with it selected.
      const typed = docRef.current.app === "graph" && spec.title === "Enter Value" && first?.t === "text" && /^[-0-9.]$/.test(values[first.id] ?? "");
      setDialog({ spec, values, focus: first && first.t === "text" ? first.id : null, fresh: !typed, onButton });
    },
    [patch, setDialog],
  );

  const closeDialog = useCallback(() => {
    setDialog(null);
    if (kbHidden.current) {
      kbHidden.current = false;
      patch((d) => ({ ...d, keyboard: false }));
    }
  }, [patch, setDialog]);

  const dialogButton = (b: string) => {
    const d = dialogRef.current;
    if (!d) return;
    const handler = d.onButton;
    if (d.message === undefined) closeDialog();
    handler(b, d.values);
  };

  /** One key on the focused field of the open dialog: text typed at the caret, a delete, or a caret move. */
  const dialogField = (e: FieldEdit) => {
    const d = dialogRef.current;
    if (!d || !d.focus) return;
    const r = editField(d.values[d.focus] ?? "", d.caret, d.fresh, e);
    setDialog({ ...d, values: { ...d.values, [d.focus]: r.text }, caret: r.caret, fresh: false });
  };

  // ---- the input line ----
  const act = useCallback(
    (a: Act): void => {
      // outside a text field, Delete is Backspace and Home and End do nothing
      if (a.k === "caret" && !dialogRef.current && !statRef.current && !finRef.current) return a.m === "delete" ? act({ k: "back" }) : undefined;
      const dlg = dialogRef.current;
      // a message box (an error, a notice, a confirmation) takes Enter as its first button and nothing else
      if (dlg && dlg.message !== undefined) {
        if (a.k === "exe") dialogButton(dlg.spec.buttons[0]!);
        return;
      }
      if (dlg) {
        switch (a.k) {
          case "text": dialogField({ ins: a.t }); break;
          case "fn": dialogField({ ins: a.t }); break;
          case "tpl": dialogField({ ins: LINEAR[a.id] ?? "" }); break;
          case "back": dialogField({ op: "back" }); break;
          case "caret": dialogField({ op: a.m }); break;
          case "ans": dialogField({ ins: "ans" }); break;
          case "paste": dialogField({ ins: clip.current }); break;
          case "exe": {
            // in Graph & Table, EXE goes on to the next field, and presses OK from the last
            const texts = dlg.spec.fields.filter((f): f is Extract<typeof f, { t: "text" }> => f.t === "text" && (!f.when || f.when(dlg.values)));
            const at = texts.findIndex((f) => f.id === dlg.focus);
            if (docRef.current.app === "graph" && at >= 0 && at < texts.length - 1) setDialog({ ...dlg, focus: texts[at + 1]!.id, fresh: true });
            else dialogButton(dlg.spec.buttons[0]!);
            break;
          }
          default: break;
        }
        return;
      }
      if (statRef.current) {
        statHandle.current?.key(a);
        return;
      }
      if (finRef.current) {
        finHandle.current?.key(a);
        return;
      }
      if (seqRef.current) {
        seqHandle.current?.key(a);
        return;
      }
      const d = docRef.current;
      if (d.app === "launcher") return;
      if (d.app === "graph") {
        if (a.k === "exe") {
          graphHandle.current?.exe();
          return;
        }
        if (graphHandle.current?.key(a)) return;
      }
      const fresh = d.edit.row.length === 0 && editingRef.current === null && d.history.length > 0;
      switch (a.k) {
        case "text":
          setEdit((e0) => {
            const e = dropSel(e0);
            const s = fresh && AUTO_ANS.has(a.t[0]!) ? insertText(e, "ans") : e;
            // a lone ^ opens the power box and stays in it; ^2 and ^-1 (the x² and x⁻¹ keys) type their exponent and step out
            if (a.t === "^") return typeChar(s, "^");
            if (a.t.startsWith("^")) {
              let t = typeChar(s, "^");
              for (const c of a.t.slice(1)) t = typeChar(t, c);
              return moveRight(t);
            }
            return Array.from(a.t).length === 1 ? typeChar(s, a.t) : insertText(s, a.t);
          });
          break;
        case "fn":
          setEdit((e) => insertText(dropSel(e), a.t));
          break;
        case "tpl":
          setEdit((e0) => {
            const e = dropSel(e0);
            if (d.lineMode) return insertText(e, LINEAR[a.id] ?? "");
            // a matrix key pressed inside a matrix grows it (a column vector gets a row, and so on) rather than nesting another
            const grow = a.id === "colmatrix" ? "row" : a.id === "rowmatrix" ? "col" : a.id === "matrix" ? "both" : null;
            const grown = grow ? growMatrix(e, grow) : null;
            if (grown) return grown;
            return insertTemplate(fresh && a.id === "pow" ? insertText(e, "ans") : e, a.id);
          });
          break;
        case "dms":
          setEdit((e) => moveLeft(moveLeft(moveLeft(insertText(dropSel(e), "°′″")))));
          break;
        case "back":
          setEdit((e) => (selection(e) ? keyOnSelection(e, { k: "backspace" } as never).edit : backspace(e)));
          break;
        case "ans":
          setEdit((e) => insertText(dropSel(e), "ans"));
          break;
        case "copy":
          clip.current = selectionText(d.edit) || rowText(d.edit);
          break;
        case "paste":
          if (clip.current) setEdit((e) => insertText(dropSel(e), clip.current));
          break;
        case "line":
          patch((x) => ({ ...x, lineMode: !x.lineMode }));
          break;
        case "caps":
          patch((x) => ({ ...x, kb: { ...x.kb, caps: !x.kb.caps } }));
          break;
        case "exe":
          void exe();
          break;
        default:
          break;
      }
    },
    // dialogField and dialogButton only read refs
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [exe, patch, setEdit],
  );

  // set further down each render, so the pad and the keyboard reach the newest closures
  const tabRef = useRef<(back: boolean) => boolean>(() => false);
  const navRef = useRef<(dir: "up" | "down") => boolean>(() => false);

  const cursor = useCallback(
    (dir: "left" | "right" | "up" | "down") => {
      const dlg = dialogRef.current;
      if (dlg) {
        // in a dialog the pad's up and down walk its fields, as Tab does
        if (dlg.message === undefined && (dir === "up" || dir === "down")) tabRef.current(dir === "up");
        else if (dlg.message === undefined && dir !== "up" && dir !== "down") dialogField({ op: dir });
        return;
      }
      if (statRef.current) {
        statHandle.current?.cursor(dir);
        return;
      }
      if (finRef.current) {
        finHandle.current?.cursor(dir);
        return;
      }
      if (seqRef.current) {
        seqHandle.current?.cursor(dir);
        return;
      }
      if (docRef.current.app === "graph" && graphHandle.current?.cursor(dir)) return;
      if (docRef.current.app === "launcher") return;
      const cur = docRef.current.edit;
      // with part of the line selected, left and right go to that end of it
      if (selection(cur) && (dir === "left" || dir === "right")) return setEdit((e) => keyOnSelection(e, { k: dir } as never).edit);
      // up and down: through a fraction or matrix first, then into the history as the device's pad does
      if ((dir === "up" || dir === "down") && !moveVerticalClassPad({ row: cur.row, cursor: cur.cursor }, dir) && navRef.current(dir)) return;
      setEdit((e) => {
        const plain = { row: e.row, cursor: e.cursor };
        return dir === "left" ? moveLeft(plain) : dir === "right" ? moveRight(plain) : (moveVerticalClassPad(plain, dir) ?? plain);
      });
    },
    // dialogField only reads refs
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [setEdit],
  );

  const toggleKeyboard = () => {
    kbHidden.current = false;
    patch((d) => ({ ...d, keyboard: !d.keyboard }));
  };

  // ---- Interactive and Action ----
  const selectedText = (): string => {
    const d = docRef.current;
    const s = selectionText(d.edit);
    if (s) return s;
    return d.history.find((h) => h.id === selectedId)?.outputText ?? "";
  };

  const typeCommand = (label: string) => {
    const t = actionText(label);
    if (!t) return;
    setEdit((e) => (t.fn ? insertText(dropSel(e), t.text) : insertText(dropSel(e), t.text)));
  };

  const interactive = (label: string, fromDistribution = false) => {
    const sel = selectedText();
    const dlg = INTERACTIVE_DIALOGS[label];
    // With nothing selected a command's box still opens, every field left to fill in. One with no box is typed.
    if (!sel && !dlg && !fromDistribution) return typeCommand(label);
    if (dlg) {
      openDialog(dlg.spec, dlg.init(sel), (b, v) => {
        if (b === "OK") void exe({ text: dlg.build(v) });
      });
      return;
    }
    const t = actionText(label);
    if (!t) return;
    if (NEEDS_MORE.has(label)) {
      setEdit(() => typeChar(insertText(insertText(emptyEdit(), t.text), sel), ","));
      return;
    }
    void exe({ text: t.fn ? `${t.text}${sel})` : `${t.text}${sel}` });
  };

  const confirm = (title: string, message: string, onOk: () => void) =>
    setDialog({ spec: { title, fields: [], buttons: ["OK", "Cancel"] }, values: {}, focus: null, fresh: false, message, onButton: (b) => { setDialog(null); if (b === "OK") onOk(); } });

  const edit = (leaf: string) => {
    const d = docRef.current;
    switch (leaf) {
      case "Undo/Redo": {
        const prev = undo.current.pop();
        if (prev) {
          redo.current.push(d.edit);
          patch((x) => withEdit(x, prev));
        } else {
          const next = redo.current.pop();
          if (next) {
            undo.current.push(d.edit);
            patch((x) => withEdit(x, next));
          }
        }
        break;
      }
      case "Cut":
        clip.current = selectionText(d.edit) || rowText(d.edit);
        setEdit((e) => (selection(e) ? keyOnSelection(e, { k: "backspace" } as never).edit : emptyEdit()));
        break;
      case "Copy":
        clip.current = selectionText(d.edit) || rowText(d.edit);
        break;
      case "Paste":
        act({ k: "paste" });
        break;
      case "Select All":
        setEdit(selectAll);
        break;
      case "Delete": {
        if (selection(d.edit)) return setEdit((e) => keyOnSelection(e, { k: "backspace" } as never).edit);
        const gone = editingRef.current ?? selectedId;
        if (gone) {
          setEditingId(null);
          setSelectedId(null);
          patch((cur) => ({ ...cur, history: cur.history.filter((h) => h.id !== gone), edit: emptyEdit() }));
        }
        break;
      }
      case "Clear All Variables":
        confirm(CONFIRM.clearVariables.title, CONFIRM.clearVariables.message, () => void engine.current?.clearAll());
        break;
      case "Clear All":
        confirm(CONFIRM.clearAll.title, CONFIRM.clearAll.message, () => {
          setEditingId(null);
          setSelectedId(null);
          patch((cur) => ({ ...cur, history: [], edit: emptyEdit() }));
        });
        break;
    }
  };

  // ---- the gear menu ----
  const gear = (leaf: string) => {
    const d = docRef.current;
    if (leaf.startsWith("@edit:")) return edit(leaf.slice(6));
    switch (leaf) {
      case "Basic Format":
        openDialog(BASIC_SPEC, basicValues(d.settings, d.extras), (b, v) => {
          if (b === "Set") {
            const r = applyBasic(v, docRef.current.settings, docRef.current.extras);
            patch((x) => ({ ...x, settings: r.settings, extras: r.extras }));
          } else if (b === "Default") {
            // Default restores the initial values and keeps the dialog open.
            reopenBasic();
          }
        });
        break;
      case "Advanced Format":
        extrasDialog(ADVANCED_SPEC, "advanced");
        break;
      case "Geometry Format":
        extrasDialog(GEOMETRY_SPEC, "geometry");
        break;
      case "Default Setup":
        confirm(CONFIRM.defaultSetup.title, CONFIRM.defaultSetup.message, () => patch((x) => ({ ...x, settings: emptyDoc().settings, extras: DEFAULT_EXTRAS })));
        break;
      case "Keyboard":
        toggleKeyboard();
        break;
      case "Main":
        break;
      default:
        notice(leaf, `${leaf} is not available yet.`);
    }
  };
  const reopenBasic = () => {
    setTimeout(() => {
      const d = emptyDoc();
      openDialog(BASIC_SPEC, basicValues(d.settings, DEFAULT_EXTRAS), (b, v) => {
        if (b === "Set") {
          const r = applyBasic(v, docRef.current.settings, docRef.current.extras);
          patch((x) => ({ ...x, settings: r.settings, extras: r.extras }));
        } else if (b === "Default") reopenBasic();
      });
    }, 0);
  };
  const extrasDialog = (spec: DialogSpec, key: "advanced" | "geometry") => {
    const init = docRef.current.extras[key];
    openDialog(spec, init, (b, v) => {
      if (b === "Set") patch((x) => ({ ...x, extras: { ...x.extras, [key]: v } }));
      else if (b === "Default") setTimeout(() => extrasDialog(spec, key), 0);
    });
  };

  const onPick = (menu: MenuId, path: string[]) => {
    setMenuOpen(null);
    const leaf = path[path.length - 1]!;
    if (menu === "gear") return gear(leaf);
    if (menu === "Edit") return edit(leaf);
    if (path[0] === "Financial") return typeCommand(leaf);
    if (menu === "Action") {
      if (leaf === "Clear All Variables") return edit(leaf);
      return typeCommand(leaf);
    }
    interactive(leaf, path[0] === "Distribution/Inv. Dist");
  };

  const pickEntry = (id: string) => {
    const h = docRef.current.history.find((x) => x.id === id);
    if (!h) return;
    setEditingId(id);
    setSelectedId(null);
    patch((d) => ({ ...d, edit: setRow(astRowOf(h)) }));
  };

  // ---- the computer keyboard (the listeners are in keys-hook.ts) ----
  /** The input line is what keys edit: Main, or the Graph Editor's line, with no dialog or other editor in the way. */
  const lineKeys = () => {
    if (dialogRef.current || statRef.current || finRef.current || seqRef.current) return false;
    const d = docRef.current;
    return d.app === "main" || (d.app === "graph" && !!graphHandle.current?.editing());
  };
  const draft = useRef<EditState | null>(null);
  /** Up and down past the first or last line of the input: the entries and answers above it, newest first, then back to the line. */
  navRef.current = (dir) => {
    const d = docRef.current;
    if (d.app !== "main" || !d.history.length) return false;
    const stops: { id: string; out: boolean }[] = [];
    for (let i = d.history.length - 1; i >= 0; i--) {
      const h = d.history[i]!;
      if (h.output && !h.error) stops.push({ id: h.id, out: true });
      stops.push({ id: h.id, out: false });
    }
    const here = editingId ? stops.findIndex((s) => !s.out && s.id === editingId) : selectedId ? stops.findIndex((s) => s.out && s.id === selectedId) : -1;
    if (here < 0 && dir === "down") return false;
    const next = here + (dir === "up" ? 1 : -1);
    if (next >= stops.length) return true;
    // the line being typed waits while the history is browsed
    if (here < 0 || stops[here]!.out) draft.current = d.edit;
    if (next < 0) {
      setEditingId(null);
      setSelectedId(null);
      patch((x) => ({ ...x, edit: draft.current ?? emptyEdit() }));
      draft.current = null;
      return true;
    }
    const s = stops[next]!;
    if (s.out) {
      setEditingId(null);
      setSelectedId(s.id);
      if (here >= 0 && !stops[here]!.out) patch((x) => ({ ...x, edit: draft.current ?? emptyEdit() }));
    } else pickEntry(s.id);
    return true;
  };
  /** Tab and Shift+Tab: the next or previous text field of a dialog; in a template, the next box. */
  tabRef.current = (back) => {
    const dlg = dialogRef.current;
    if (dlg) {
      if (dlg.message !== undefined) return true;
      const texts = dlg.spec.fields.filter((f): f is Extract<typeof f, { t: "text" }> => f.t === "text" && (!f.when || f.when(dlg.values)));
      if (!texts.length) return false;
      const at = texts.findIndex((f) => f.id === dlg.focus);
      setDialog({ ...dlg, focus: texts[(at + (back ? -1 : 1) + texts.length) % texts.length]!.id, fresh: true });
      return true;
    }
    if (statRef.current) return statHandle.current?.key({ k: "tab", back }) ?? false;
    if (finRef.current) return finHandle.current?.key({ k: "tab", back }) ?? false;
    if (seqRef.current) return seqHandle.current?.key({ k: "tab", back }) ?? false;
    if (!back && lineKeys() && docRef.current.edit.cursor.path.length) {
      setEdit(nextSlot);
      return true;
    }
    return false;
  };
  const undoStep = (again: boolean) => {
    if (dialogRef.current || !lineKeys()) return;
    const d = docRef.current;
    const from = again ? redo : undo;
    const to = again ? undo : redo;
    const prev = from.current.pop();
    if (!prev) return;
    to.current.push(d.edit);
    patch((x) => withEdit(x, prev));
  };
  /** Ctrl+C and Ctrl+X on the real clipboard: a part of the line, else the selected answer, else the line; in a field, its text. */
  const copyOut = (cut: boolean) => {
    const dlg = dialogRef.current;
    let text = "";
    if (dlg) {
      if (dlg.message === undefined && dlg.focus) {
        text = dlg.values[dlg.focus] ?? "";
        if (cut) setDialog({ ...dlg, values: { ...dlg.values, [dlg.focus]: "" }, caret: 0, fresh: false });
      }
    } else if (lineKeys()) {
      const d = docRef.current;
      const sel = selectionText(d.edit);
      const ans = d.history.find((h) => h.id === selectedId)?.outputText;
      text = sel || ans || rowText(d.edit);
      if (cut && (sel || (!ans && text))) setEdit((e) => (selection(e) ? keyOnSelection(e, { k: "backspace" } as never).edit : emptyEdit()));
    } else {
      act({ k: "copy" });
      text = clip.current;
    }
    if (!text) return;
    clip.current = text;
    void navigator.clipboard?.writeText(text).catch(() => undefined);
  };
  const lineKey = (k: Parameters<KeyApi["line"]>[0]) =>
    setEdit((e) => {
      const n = e.row.length;
      const top = e.cursor.path.length === 0;
      switch (k) {
        case "home": return moveHome(e);
        case "end": return moveEnd(e);
        case "selectHome": return top ? { row: e.row, cursor: { path: [], index: 0 }, anchor: e.anchor ?? e.cursor.index } : e;
        case "selectEnd": return top ? { row: e.row, cursor: { path: [], index: n }, anchor: e.anchor ?? e.cursor.index } : e;
        case "selectLeft": return extendSelection(e, "left");
        case "selectRight": return extendSelection(e, "right");
        default: return selection(e) ? keyOnSelection(e, { k: "delete" } as never).edit : deleteForward(e);
      }
    });
  /** Esc: a dialog, then a menu or list, then a full-screen window back to its half. A selection stays. */
  const escKey = () => {
    // a message box is the topmost thing in every application
    if (dialogRef.current) return closeDialog();
    if (finRef.current) finHandle.current?.esc();
    else if (seqRef.current) seqHandle.current?.icon("Esc");
    else if (statRef.current) statHandle.current?.esc();
    else if (docRef.current.app === "graph") {
      if (dialogRef.current) closeDialog();
      else graphHandle.current?.esc();
    } else if (docRef.current.app === "main") escMainRef.current();
    else {
      setMenuOpen(null);
      setPopup(null);
    }
  };
  const keyApi = useRef<KeyApi>(null as unknown as KeyApi);
  keyApi.current = {
    device: () => deviceEl.current,
    act,
    cursor,
    lineKeys,
    dialogOpen: () => !!dialogRef.current,
    fieldKeys: () => (dialogRef.current ? dialogRef.current.message === undefined : !!(statRef.current || finRef.current)),
    esc: escKey,
    line: lineKey,
    tab: (back) => tabRef.current(back),
    selectAll: () => {
      const dlg = dialogRef.current;
      if (dlg) {
        if (dlg.message === undefined && dlg.focus) setDialog({ ...dlg, fresh: true });
      } else if (lineKeys()) setEdit(selectAll);
    },
    undo: undoStep,
    copy: copyOut,
    paste: (text) => {
      clip.current = text;
      act({ k: "paste" });
    },
  };
  useClassPadKeys(keyApi);
  useDeviceScroll(deviceEl);

  const toolbar = (id: string) => {
    const d = docRef.current;
    switch (id) {
      case "popup-close":
        setPopup(null);
        break;
      case "tb-decfrac":
        void flip();
        break;
      case "tb-hand":
        void exe({ only: true });
        break;
      case "tb-intret": {
        const row = d.edit.row;
        if (!row.length) break;
        setEditingId(null);
        patch((x) => ({ ...x, history: [...x.history, { id: newId(), inputText: rowToLinear(row), input: row, output: row, outputText: rowToLinear(row) }].slice(-30), edit: emptyEdit() }));
        break;
      }
      case "tb-simp": {
        const text = rowToLinear(d.edit.row).trim() || "ans";
        void exe({ text: `simplify(${text})` });
        break;
      }
      case "tb-intpen":
        patch((x) => ({ ...x, base: null }));
        break;
      case "tb-drop1":
        setPopup(popup === "base" ? null : "base");
        break;
      case "tb-drop2":
        setPopup(popup === "apps" ? null : "apps");
        break;
      case "tb-graph":
        patch((x) => ({ ...x, mainGraph: !x.mainGraph, mainFull: false, mainSwap: false }));
        break;
      default:
        break;
    }
  };

  const popupPick = (kind: "base" | "apps", item: string) => {
    setPopup(null);
    if (kind === "base") patch((x) => ({ ...x, base: item as ClassPadDoc["base"] }));
    else if (item === "Graph" || item === "Graph Editor") gotoApp("graph");
    else if (item === "Stat Editor") setStat(true);
    else if (item === "Financial") setFin(true);
    else if (item === "Sequence") setSeq(true);
    else notice(item, `${item} is not available yet.`);
  };

  const status = (f: StatusField) => patch((d) => ({ ...d, settings: cycle(d.settings, f) }));

  // ---- applications ----
  const patchGraph = useCallback(
    (fn: (g: GraphDoc) => GraphDoc) =>
      patch((d) => {
        const n = fn(d.graph);
        return { ...d, graph: n, edit: n.edit !== d.graph.edit ? n.edit : d.edit };
      }),
    [patch],
  );
  const gotoApp = useCallback(
    (a: "main" | "graph" | "launcher") => {
      setMenuOpen(null);
      setPopup(null);
      setFin(false);
      setSeq(false);
      setStat(false);
      if (dialogRef.current) closeDialog();
      patch((d) => {
        if (d.app === a) return d;
        const stash = { ...d.stash, ...(d.app !== "launcher" ? { [d.app]: d.edit } : {}) };
        const edit = a === "launcher" ? d.edit : (stash[a] ?? (a === "graph" ? d.graph.edit : emptyEdit()));
        // leaving Main's pair puts the graph back in its half of the screen
        const full = d.graph.withMain ? false : d.graph.full;
        return { ...d, app: a, stash, edit, graph: a === "graph" ? { ...d.graph, edit, withMain: false, full } : { ...d.graph, withMain: false, full } };
      });
    },
    [closeDialog, patch, setFin, setSeq, setStat],
  );
  /** Main's lower graph window was tapped: the graph's own menus and tools, Main above it. */
  const enterMainGraph = () =>
    patch((d) => ({ ...d, app: "graph", stash: { ...d.stash, main: d.edit }, edit: d.graph.edit, graph: { ...d.graph, withMain: true, focus: d.mainSwap ? 0 : 1, full: false } }));

  /** A result dragged from the work area into the graph window becomes the next free line of the sheet. */
  const dropResult = useCallback(
    (id: string) => {
      const h = docRef.current.history.find((x) => x.id === id);
      const raw = (h?.outputText ?? h?.inputText ?? "").replace(/\s+/g, "").replace(/·/g, "*");
      if (!raw) return;
      let kind: "y" | "x" | "r" = "y";
      let text = raw;
      const m = /^([yxr])=(.+)$/.exec(raw);
      if (m) {
        kind = m[1] as "y" | "x" | "r";
        text = m[2]!;
      }
      patchGraph((g) => {
        const sh = g.sheets[g.sheet]!;
        const at = sh.lines.findIndex((l) => !l.text);
        if (at < 0) return g;
        // the Graph Editor shows the line being edited from `edit`, so that line becomes the dropped one
        return { ...g, active: at, sub: 0 as const, edit: setRow(lineRow(text)), sheets: g.sheets.map((s, i) => (i === g.sheet ? { ...s, lines: s.lines.map((l, j) => (j === at ? { ...l, kind, rel: "=" as const, text, row: lineRow(text), on: true } : l)) } : s)) };
      });
    },
    [patchGraph],
  );
  const selectedRef = useRef<string | null>(null);
  selectedRef.current = selectedId;
  useEffect(() => {
    let drag: string | null = null;
    const down = (e: PointerEvent) => {
      const t = (e.target as HTMLElement | null)?.closest("[data-entry]");
      const id = t?.getAttribute("data-entry") ?? null;
      drag = id && id === selectedRef.current ? id : null;
    };
    const up = (e: PointerEvent) => {
      const id = drag;
      drag = null;
      if (!id || docRef.current.app !== "main" || !docRef.current.mainGraph) return;
      if (document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-lower-graph]")) dropResult(id);
    };
    window.addEventListener("pointerdown", down);
    window.addEventListener("pointerup", up);
    return () => {
      window.removeEventListener("pointerdown", down);
      window.removeEventListener("pointerup", up);
    };
  }, [dropResult]);

  /** Statistics: the engine for entries its own reader cannot take, and a regression formula copied to the Graph Editor. */
  const statEval = useCallback(async (text: string) => {
    const e = engine.current;
    if (!e) return null;
    const r = await evaluateClassPad(text, e.giac, { settings: docRef.current.settings });
    return r.ok ? r.outputText : null;
  }, []);
  const statCopyFormula = useCallback(
    (i: number, text: string) =>
      patchGraph((g) => ({
        ...g,
        sheets: g.sheets.map((sh, si) =>
          si === g.sheet ? { ...sh, lines: sh.lines.map((l, j) => (j === i ? { ...l, kind: "y" as const, rel: "=" as const, text, row: lineRow(text), on: true } : l)) } : sh,
        ),
      })),
    [patchGraph],
  );

  const openApp = (name: string) => {
    if (name === "Main") return gotoApp("main");
    if (name === "Graph&Table") return gotoApp("graph");
    if (name === "Statistics") return setStat(true);
    if (name === "Financial") return setFin(true);
    if (name === "Sequence") return setSeq(true);
    notice(name, `${name} is not available yet.`);
  };
  /** The close box in Main while a graph window shares the screen: Main is the active window, so the graph is left alone and fills the screen. */
  const closeMain = () => {
    setMenuOpen(null);
    setPopup(null);
    patch((d) => ({
      ...d,
      app: "graph",
      mainGraph: false,
      mainFull: false,
      mainSwap: false,
      stash: { ...d.stash, main: d.edit },
      edit: d.graph.edit,
      graph: { ...d.graph, panes: ["graph", null], focus: 0, full: false, withMain: false },
    }));
  };
  /** Esc in Main: the topmost transient thing goes (a dialog, a menu or list), then a full-screen window returns to its half. */
  const escMain = () => {
    if (dialogRef.current) return closeDialog();
    if (menuOpen || popup) {
      setMenuOpen(null);
      setPopup(null);
      return;
    }
    if (docRef.current.mainFull) patch((d) => ({ ...d, mainFull: false }));
  };
  escMainRef.current = escMain;
  const icon = (n: string) => {
    const d = docRef.current;
    if (n === "Menu") return gotoApp("launcher");
    if (n === "Main") return gotoApp("main");
    // a message box is the topmost thing in every application
    if (n === "Esc" && dialogRef.current) return closeDialog();
    if (finRef.current) {
      // one window: Resize, Swap and Rotate have nothing to act on
      if (n === "Esc") return void (dialogRef.current ? closeDialog() : finHandle.current?.esc());
      if (n === "Settings") return finHandle.current?.gear();
      return;
    }
    if (seqRef.current) return seqHandle.current?.icon(n);
    if (statRef.current) {
      if (n === "Esc") return void statHandle.current?.esc();
      if (n === "Resize") return statHandle.current?.resize();
      if (n === "Swap") return statHandle.current?.swap();
      if (n === "Settings") return statHandle.current?.gear();
      return;
    }
    if (d.app === "graph") {
      if (n === "Settings") return graphHandle.current?.gear();
      if (n === "Esc") return void (dialogRef.current ? closeDialog() : graphHandle.current?.esc());
      if (n === "Resize") return patchGraph((g) => ({ ...g, full: !g.full }));
      if (n === "Swap") {
        if (d.graph.withMain) return patch((x) => ({ ...x, mainSwap: !x.mainSwap, graph: { ...x.graph, focus: x.graph.focus === 0 ? 1 : 0 } }));
        return patchGraph((g) => (g.panes[1] ? { ...g, panes: [g.panes[1], g.panes[0]], focus: g.focus === 0 ? 1 : 0 } : g));
      }
      return;
    }
    if (d.app === "launcher") return;
    if (n === "Settings") setMenuOpen("gear");
    if (n === "Esc") escMain();
    // Resize and Swap need a second window; Main alone has nothing to act on
    if (d.mainGraph && n === "Resize") patch((x) => ({ ...x, mainFull: !x.mainFull }));
    if (d.mainGraph && !d.mainFull && n === "Swap") patch((x) => ({ ...x, mainSwap: !x.mainSwap }));
  };

  const dialogChange = (id: string, v: string) => {
    const d = dialogRef.current;
    if (d) setDialog({ ...d, values: { ...d.values, [id]: v } });
  };
  const dialogFocus = (id: string, caret?: number) => {
    const d = dialogRef.current;
    if (d) setDialog(caret === undefined ? { ...d, focus: id, fresh: true } : { ...d, focus: id, fresh: false, caret });
  };

  // ---- "How do I…": Show me ----
  const setRing = useCallback((el: HTMLElement | null) => {
    if (ringTimer.current) clearTimeout(ringTimer.current);
    const d = deviceEl.current;
    if (!el || !d) return setRingState(null);
    const a = d.getBoundingClientRect();
    const b = el.getBoundingClientRect();
    setRingState({ x: b.left - a.left, y: b.top - a.top, w: b.width, h: b.height });
    // A ring left on the last step (EXE, an OK button) goes when it has been looked at.
    ringTimer.current = setTimeout(() => setRingState(null), 8000);
  }, []);

  const fillField = (label: string, value: string, kind?: "option" | "field"): boolean => {
    const bare = (t: string) => t.replace(/:\s*$/, "").trim();
    const d = dialogRef.current;
    if (!d || d.message !== undefined) return false;
    const want = bare(label);
    for (const f of d.spec.fields) {
      if (f.t === "radio") {
        for (const row of f.rows) {
          for (const o of row) {
            if (kind !== "field" && bare(o.label) === want) {
              setDialog({ ...d, values: { ...d.values, [f.id]: o.v } });
              return true;
            }
          }
        }
      } else if (kind !== "option" && f.t !== "heading" && bare(f.label) === want) {
        if (value !== "") setDialog({ ...d, values: { ...d.values, [f.id]: value } });
        return true;
      }
    }
    return false;
  };

  /**
   * Show me plays an entry's first way on the device: through the real menus, with a ring and a pause at each
   * level, and lands on the command or its dialog. A way begins in Main unless its first step launches an
   * application. The student's own typing is never cleared: only the line the last Show me left, untouched.
   */
  const showMe = async (entry: HowTo) => {
    const way = entry.ways[0];
    if (!way) return;
    const run = ++showRun.current;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setHint(null);
    setRing(null);
    setMenuOpen(null);
    setPopup(null);
    if (dialogRef.current) closeDialog();
    setSaid(`Showing ${entry.title} on the calculator.`);
    const top = deviceEl.current?.getBoundingClientRect().top ?? 0;
    if (top < 0 || top > window.innerHeight * 0.5) deviceEl.current?.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" });
    if (way.steps[0]?.kind !== "launch") {
      gotoApp("main");
      await new Promise((r) => setTimeout(r, 60));
      const d = docRef.current;
      if (d.edit.row.length && JSON.stringify(d.edit.row) === shownLine.current) setEdit(() => emptyEdit());
    }
    const api: ShowMeApi = {
      device: () => deviceEl.current,
      still,
      cancelled: () => showRun.current !== run,
      act,
      select: () => setEdit(selectAll),
      fill: fillField,
      ring: setRing,
      say: setSaid,
    };
    const ok = await playWay(way, api);
    if (run !== showRun.current) return;
    if (ok) {
      setHint(syntaxOf(entry));
      setSaid(`${entry.title} is on the screen.`);
    }
    shownLine.current = docRef.current.app === "main" ? JSON.stringify(docRef.current.edit.row) : null;
  };
  useLayoutEffect(() => {
    const head = headRef.current;
    if (!head || !hint) return;
    const measure = () => {
      const title = head.querySelector<HTMLElement>("h1");
      const bar = head.querySelector<HTMLElement>("[data-howto-bar]");
      const probe = head.querySelector<HTMLElement>("[data-hint-probe]");
      if (!title || !bar || !probe) return;
      // title, hint and its Hide button, and the bar, with the gaps between them
      setBeside(title.offsetWidth + probe.offsetWidth + bar.offsetWidth + (head.querySelector<HTMLElement>("[data-feedback]")?.offsetWidth ?? 0) + (head.querySelector<HTMLElement>("[data-handheld]")?.offsetWidth ?? 0) + 80 + 5 * 16 <= head.clientWidth);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(head);
    return () => ro.disconnect();
  }, [hint]);
  // The syntax line goes when the next answer arrives.
  const answers = doc.history.length;
  useEffect(() => setHint(null), [answers]);
  const feedback = useClassPadFeedback(doc, stat ? "statistics" : fin ? "financial" : seq ? "sequence" : doc.app === "graph" ? "graph" : "main");

  return (
    <>
      <div ref={headRef} style={{ maxWidth: total }} className={`relative mx-auto mb-[12px] flex items-center justify-between gap-[16px] ${hint && !beside ? "lg:mb-[12px]" : "lg:mb-[16px]"}`}>
        <div className="flex shrink-0 items-center gap-[20px]">
          <h1 className="display-md m-0 text-ink">CAS</h1>
          <HandheldSwitch current="classpad" className="hidden lg:flex" />
        </div>
        {hint && <span aria-hidden data-hint-probe className="pointer-events-none invisible absolute left-0 top-0 whitespace-nowrap font-casmath text-body">{hint}</span>}
        {hint && beside && <SyntaxHint text={hint} onHide={() => setHint(null)} className="ml-auto" />}
        <HowToBar
          onShow={(entry) => void showMe(entry)}
          onPaste={(text) => {
            setHint(null);
            act(/\($/.test(text) ? { k: "fn", t: text } : { k: "text", t: text });
          }}
        />
      </div>
      {/* Which handheld's layout this is, and the way to the other one: beside the heading on a wide window, on its own row otherwise. */}
      <div className="mx-auto lg:hidden" style={{ maxWidth: total }}>
        <HandheldSwitch current="classpad" className={`max-[600px]:mb-[16px] ${hint && !beside ? "mb-[12px]" : "mb-[24px]"}`} />
      </div>
      {hint && !beside && <div className="mx-auto" style={{ maxWidth: total }}><SyntaxHint wrap text={hint} onHide={() => setHint(null)} className="mb-[16px] justify-between" /></div>}
      <p role="status" aria-live="polite" data-showme-status className="sr-only">
        {said}
      </p>
      {/* One cell on a wide window: the calculator, and over the empty space under its keys, the page's own buttons and notes. */}
      <div className="mx-auto lg:grid" style={{ width: total, maxWidth: "100%" }}>
      <div
        ref={deviceEl}
        data-classpad-device
        tabIndex={0}
        role="application"
        aria-roledescription="calculator"
        aria-label="CAS calculator"
        // a press anywhere on the calculator leaves the keyboard with it, and keeps a pressed key from taking the focus
        onMouseDown={(e) => {
          if (!(e.target as HTMLElement).closest("input, textarea")) e.preventDefault();
          deviceEl.current?.focus({ preventScroll: true });
        }}
        // Phones and narrow windows: the screen over the keys, as on the handheld. Wide windows: a large screen with the keys in a panel to its left.
        className="relative outline-none lg:flex lg:flex-row-reverse lg:items-start lg:justify-center lg:[grid-area:1/1]"
        style={{ columnGap: GAP }}
      >
        {/* On a phone the screen stays pinned under the nav while the key panel scrolls up over its lower part, so the
            line being typed is still in view from the number keys. Not on a phone on its side, where it would fill the window. */}
        <div className="shrink-0 rounded-[14px] bg-casBody max-lg:sticky max-lg:top-[64px] [@media(max-height:499px)]:static" style={{ width: frameW, padding: BEZEL }}>
          <div className="overflow-hidden rounded-[2px]" style={{ width: SCREEN_W * scale, height: SCREEN_H * scale }}>
            <div className="relative" style={{ width: SCREEN_W, height: SCREEN_H, transform: `scale(${scale})`, transformOrigin: "top left" }}>
        {stat ? (
          <StatScreen
            key={cleared}
            doc={doc}
            ready={loaded}
            onStatus={status}
            notice={notice}
            confirm={confirm}
            gear={gear}
            gotoApp={gotoApp}
            keyboard={<SoftKeyboard state={doc.kb} onState={(s) => patch((d) => ({ ...d, kb: { ...d.kb, ...s } }))} onKey={act} />}
            handle={statHandle}
            clip={clip}
            evalText={statEval}
            giac={() => engine.current?.giac ?? null}
            copyFormula={statCopyFormula}
            dialog={dialog}
            onDialogChange={dialogChange}
            onDialogFocus={dialogFocus}
            onDialogButton={dialogButton}
          />
        ) : seq ? (
          <SequenceScreen
            key={cleared}
            handle={seqHandle}
            clip={clip}
            keyboardShown={doc.keyboard}
            keyboard={<SoftKeyboard state={doc.kb} onState={(s) => patch((d) => ({ ...d, kb: { ...d.kb, ...s } }))} onKey={act} />}
            settings={doc.settings}
            onStatus={status}
            gear={gear}
            gotoApp={gotoApp}
            onKeyboard={toggleKeyboard}
            notice={notice}
            confirm={confirm}
            dialog={dialog}
            onDialogChange={dialogChange}
            onDialogFocus={dialogFocus}
            onDialogButton={dialogButton}
          />
        ) : fin ? (
          <FinancialScreen
            key={cleared}
            handle={finHandle}
            clip={clip}
            keyboardShown={doc.keyboard}
            keyboard={<SoftKeyboard state={doc.kb} onState={(s) => patch((d) => ({ ...d, kb: { ...d.kb, ...s } }))} onKey={act} />}
            gear={gear}
            gotoApp={gotoApp}
            onKeyboard={toggleKeyboard}
            notice={notice}
            confirm={confirm}
            dialog={dialog}
            onDialogChange={dialogChange}
            onDialogFocus={dialogFocus}
            onDialogButton={dialogButton}
          />
        ) : doc.app === "launcher" ? (
          <Launcher page={doc.launcherPage} onPage={(pg) => patch((d) => ({ ...d, launcherPage: pg }))} onOpen={openApp}>
            {dialog && <DialogView d={dialog} bottom={528} onChange={dialogChange} onFocus={dialogFocus} onButton={dialogButton} />}
          </Launcher>
        ) : doc.app === "graph" ? (
          <GraphScreen
            key={cleared}
            doc={doc}
            patchGraph={patchGraph}
            giac={() => engine.current?.giac ?? null}
            ready={loaded}
            onStatus={status}
            openDialog={openDialog}
            notice={notice}
            confirm={confirm}
            gear={gear}
            gotoApp={gotoApp}
            onCloseLower={() => {
              patch((d) => ({ ...d, mainGraph: false, mainFull: false, mainSwap: false }));
              gotoApp("main");
            }}
            dialog={dialog}
            onDialogChange={dialogChange}
            onDialogFocus={dialogFocus}
            onDialogButton={dialogButton}
            keyboard={<SoftKeyboard state={doc.kb} onState={(s) => patch((d) => ({ ...d, kb: { ...d.kb, ...s } }))} onKey={act} />}
            handle={graphHandle}
            clip={clip}
            onPickEdit={(c) => setEdit((e) => ({ row: e.row, cursor: c }))}
            onSelectEdit={(a, b) => setEdit((e) => selectBetween(e, a, b))}
            mainSnapshot={(h, top) => <WorkArea doc={doc} height={h} top={top} editingId={null} selectedId={null} onPickEntry={() => undefined} onPickResult={() => undefined} onPickEdit={() => undefined} onSelectEdit={() => undefined} />}
          />
        ) : (
        <DeviceScreen
            doc={doc}
            editingId={editingId}
            selectedId={selectedId}
            menus={MENUS}
            menuOpen={menuOpen}
            dialog={dialog}
            popup={popup}
            keyboard={<SoftKeyboard state={doc.kb} onState={(s) => patch((d) => ({ ...d, kb: { ...d.kb, ...s } }))} onKey={act} />}
            swapped={doc.mainSwap}
            onCloseWork={closeMain}
            lower={doc.mainGraph && !doc.mainFull ? <LowerGraph doc={doc} giac={() => engine.current?.giac ?? null} ready={loaded} onOpen={enterMainGraph} notice={notice} /> : undefined}
            isDisabled={(m, p) => m === "gear" && p[0] === "Close"}
            onMenu={(m) => {
              setPopup(null);
              setMenuOpen(m);
            }}
            onPick={onPick}
            onToolbar={toolbar}
            onPopupPick={popupPick}
            onStatus={status}
            onPickEntry={pickEntry}
            onPickResult={(id) => {
              // an answer and part of the line are not selected together
              setEdit((e) => (selection(e) ? { row: e.row, cursor: e.cursor } : e));
              setSelectedId((s) => (s === id ? null : id));
            }}
            onPickEdit={(c) => setEdit((e) => ({ row: e.row, cursor: c }))}
            onSelectEdit={(a, b) => setEdit((e) => selectBetween(e, a, b))}
            onDialogChange={dialogChange}
            onDialogFocus={dialogFocus}
            onDialogButton={dialogButton}
          />
        )}
            </div>
          </div>
          <IconPanel onIcon={icon} />
        </div>
        <Keypad onKey={act} onKeyboard={toggleKeyboard} onCursor={cursor} onClear={() => setEdit(() => emptyEdit())} className="relative z-10 mt-[12px] shrink-0 lg:mt-0 lg:w-[20rem]" />
        {ring && <ShowMeRing box={ring} still={typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches} />}
      </div>
    <PageBelow
      width={wide ? KEYS_W : total}
      side={wide ? { top: KEYPAD_H + 16 } : undefined}
      feedback={<FeedbackMenu onPick={feedback.open} className="w-full" />}
      screen={() => deviceEl.current?.querySelector<HTMLElement>("[data-classpad-screen]") ?? null}
      onDone={() => deviceEl.current?.focus({ preventScroll: true })}
      onClear={() => {
        // Everything typed on the page, in every application; the settings stay. Statistics, Sequence and Financial
        // keep their own saved state, so theirs is removed and the one on screen starts again from it.
        setEditingId(null);
        setSelectedId(null);
        for (const k of [STAT_KEY, SEQ_STORAGE_KEY, FIN_STORAGE_KEY]) {
          try {
            localStorage.removeItem(k);
          } catch {
            /* private window: nothing was saved */
          }
        }
        patch((cur) => ({ ...cur, history: [], edit: emptyEdit(), stash: {}, graph: emptyGraph() }));
        setCleared((n) => n + 1);
        void engine.current?.clearAll();
      }}
    />
      </div>
    {feedback.dialog}
    </>
  );
}

const astRowOf = (h: Entry) => {
  try {
    return astToRow(parse(h.inputText));
  } catch {
    return h.input;
  }
};
