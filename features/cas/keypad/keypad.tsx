// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
"use client";

import { Fragment, useState, type ReactNode } from "react";
import { cn } from "@/shared/lib/utils";
import type { Key } from "../keys";
import { constantsPanel, punctuationPanel, relationsPanel, trigPanel, type Panel } from "../menus/panels";

/**
 * The on-screen keypad: keys where a student's fingers
 * expect them, and the ctrl function printed above each key. It sends
 * the same Key events as the computer keyboard, so both drive the apps
 * identically. ctrl and shift apply to the next key, as on the handheld;
 * ctrl then shift is caps lock. Sizes are in cqw of the calculator's width,
 * with a floor so keys stay big enough to tap and read on a phone.
 *
 * Keys aren't in the tab order: focus stays on the calculator so typing
 * works, and every key has a keyboard equivalent. Each key's accessible name
 * says what it does and what ctrl makes it do.
 */
/** A screen the app opens: the catalog (on a tab) or the templates palette. */
export type Opener = { open: "catalog" | "templates"; tab?: number };
type Act = Key | Key[] | { panel: Panel } | Opener | "ctrl" | "shift" | null;
type Tone = "fn" | "num" | "light" | "ctrl";
type Spec = {
  face: ReactNode;
  label: string;
  act: Act;
  ctrl?: Act;
  /** What the key does after shift, where that's more than a capital (+ is ∫, − is d/dx). */
  shift?: Act;
  alt?: ReactNode;
  tone?: Tone;
  letter?: boolean;
  /** The computer keyboard's way to do what the key (and its ctrl function) does, shown on hover. */
  kbd?: string;
};

const key = (face: ReactNode, label: string, act: Act, more: Partial<Spec> = {}): Spec => ({
  face,
  label,
  act,
  ...more,
});
const ch = (c: string, face: ReactNode = c, more: Partial<Spec> = {}) => key(face, c, { k: "char", c }, more);
const num = (c: string, more: Partial<Spec> = {}) => ch(c, c, { tone: "num", ...more });
const letter = (c: string) =>
  key(c.toUpperCase(), c, { k: "char", c }, { letter: true, tone: "xyz".includes(c) ? "light" : "fn" });
/** Spoken names, where the face alone reads badly. */
const SAY: Record<string, string> = {
  "=": "equals",
  "*": "times",
  "/": "divide",
  "+": "plus",
  "-": "minus",
  "(": "open bracket",
  ")": "close bracket",
  "^": "power",
  "x²": "squared",
  "eˣ": "e to the power",
  "10ˣ": "10 to the power",
  ".": "decimal point",
  ",": "comma",
  EE: "times 10 to the power",
  π: "pi and constants",
  del: "delete",
  doc: "document menu",
  var: "variables",
  Home: "home, not available",
  Scratchpad: "scratchpad, not available",
  Flag: "flag, not available",
};

/** What ctrl makes a key do, spoken. */
const CTRL_SAY: Record<string, string> = {
  "=": "relations",
  trig: "hints, not available",
  Templates: "colon equals",
  Catalog: "symbols",
  "^": "nth root",
  "x²": "square root",
  "*": "quotes",
  "/": "fraction",
  "eˣ": "ln",
  "10ˣ": "log",
  "(": "square brackets",
  ")": "braces",
  ".": "capture, not available",
  negative: "ans",
  enter: "approximate",
  shift: "caps lock",
  var: "store",
  del: "clear",
  doc: "insert page",
};

/** What shift makes a key do, spoken (letters' capitals aren't listed). */
const SHIFT_SAY: Record<string, string> = { "+": "integral", "-": "derivative" };

const spoken = (s: Spec) => {
  const name = SAY[s.label] ?? s.label;
  const ctrl = CTRL_SAY[s.label];
  const shift = SHIFT_SAY[s.label];
  return [name, ctrl && `ctrl: ${ctrl}`, shift && `shift: ${shift}`].filter(Boolean).join("; ");
};

const typed = (s: string): Key[] => [...s].map((c) => ({ k: "char", c }));
const NAV_LEFT: Spec[] = [
  key("esc", "esc", { k: "esc" }, { kbd: "Esc" }),
  key(<ScratchpadIcon />, "Scratchpad", null),
  key("tab", "tab", { k: "tab" }, { kbd: "Tab" }),
];

const NAV_RIGHT: Spec[] = [
  key(
    <>
      <HomeIcon /> on
    </>,
    "Home",
    null,
  ),
  key("doc", "doc", { k: "doc" }, { ctrl: { k: "insertPage" }, alt: "+ page", kbd: "Ctrl K. Add a page: Ctrl I" }),
  key("menu", "menu", { k: "menu" }, { ctrl: { k: "menu" }, kbd: "Ctrl M" }),
];

/** The ctrl, shift, var and del row, in the main grid's columns (null is a gap). */
const MODS: (Spec | null)[] = [
  key("ctrl", "ctrl", "ctrl", { tone: "ctrl" }),
  key("shift", "shift", "shift", { alt: "CAPS" }),
  null,
  key("var", "var", null, { ctrl: { k: "text", text: "→" }, alt: "sto →", kbd: "store is typed ->" }),
  key("del", "del", { k: "backspace" }, { ctrl: { k: "clear" }, alt: "clear", kbd: "Backspace" }),
];

/** Main grid rows: a pair of function keys, three keys, then a pair (or enter). */
type Row = {
  left: [Spec, Spec];
  mid: [Spec, Spec, Spec];
  right: [Spec, Spec] | Spec;
};

const MAIN: Row[] = [
  {
    left: [
      ch("=", "=", { ctrl: { panel: relationsPanel }, alt: "≠ ≥", kbd: "≥ and ≤ are typed >= and <=" }),
      key("trig", "trig", { panel: trigPanel }),
    ],
    mid: [num("7"), num("8"), num("9")],
    right: [
      key(<TemplatesIcon />, "Templates", { open: "templates" }, { ctrl: typed(":="), alt: ":=", kbd: "define is typed :=" }),
      key(<CatalogIcon />, "Catalog", { open: "catalog" }, { ctrl: { open: "catalog", tab: 4 }, alt: "∞β°" }),
    ],
  },
  {
    left: [
      ch("^", "^", { ctrl: { k: "template", id: "nroot" }, alt: "ⁿ√x", kbd: "^" }),
      key(
        <>
          x<sup>2</sup>
        </>,
        "x²",
        { k: "char", c: "²" },
        { ctrl: { k: "template", id: "sqrt" }, alt: "√", kbd: "^2. Square root: Ctrl R" },
      ),
    ],
    mid: [num("4"), num("5"), num("6")],
    right: [
      ch("*", "×", { ctrl: [...typed('""'), { k: "left" }], alt: "“ ”", kbd: "*" }),
      ch("/", "÷", {
        ctrl: { k: "template", id: "frac" },
        alt: <FractionGlyph />,
        kbd: "/. Fraction template: Ctrl /",
      }),
    ],
  },
  {
    left: [
      key(
        <>
          e<sup>x</sup>
        </>,
        "eˣ",
        { k: "template", id: "exp" },
        { ctrl: { k: "text", text: "ln(" }, alt: "ln", kbd: "ln is typed ln(" },
      ),
      key(
        <>
          10<sup>x</sup>
        </>,
        "10ˣ",
        typed("10^"),
        // The handheld's log key gives the template with a box for the base.
        { ctrl: { k: "template", id: "logbase" }, alt: "log", kbd: "10^. log is typed log(" },
      ),
    ],
    mid: [num("1"), num("2"), num("3")],
    // Shift then + or − : the integral and derivative templates, the handheld's shortcuts.
    right: [ch("+", "+", { shift: { k: "template", id: "defintegral" } }), ch("-", "−", { shift: { k: "template", id: "deriv" } })],
  },
  {
    left: [
      ch("(", "(", { ctrl: { k: "char", c: "[" }, alt: "[ ]" }),
      ch(")", ")", { ctrl: { k: "char", c: "{" }, alt: "{ }" }),
    ],
    mid: [
      num("0"),
      num(".", { ctrl: null }),
      key("(−)", "negative", { k: "char", c: "-" }, { tone: "num", ctrl: { k: "text", text: "ans" }, alt: "ans", kbd: "-. The last answer is typed ans" }),
    ],
    right: key("enter", "enter", { k: "enter" }, { ctrl: { k: "approx" }, alt: "≈", kbd: "Enter. Decimal answer: Ctrl Enter", tone: "light" }),
  },
];

/** The letter block: a function key, seven letters, a function key; space ends the last row. */
const ALPHA: (Spec | null)[][] = [
  [
    key("EE", "EE", { k: "char", c: "E" }),
    ..."abcdefg".split("").map(letter),
    key("?!", "Punctuation", { panel: punctuationPanel }),
  ],
  [key("π", "π", { panel: constantsPanel }, { kbd: "π is typed pi" }), ..."hijklmn".split("").map(letter), key(<FlagIcon />, "Flag", null)],
  [ch(",", ","), ..."opqrstu".split("").map(letter), key("↵", "Return", { k: "enter" })],
  [null, ..."vwxyz".split("").map(letter)],
];
const SPACE = key(<SpaceIcon />, "Space", { k: "char", c: " " });

/**
 * One size system for every key. Height, radius, outline and lip are the same
 * on every key in a block; only the colour and the face size change. Each key
 * sits under a label slot of fixed height, empty or not, so rows line up.
 * Widths follow the keypad (cqw); heights and type are px with a cqw cap so a
 * narrow phone still fits.
 */
const GRID = "grid grid-cols-[1.55fr_1fr_1fr_1fr_1.55fr] gap-x-[min(10px,2.8cqw)] gap-y-[4px]";
const KEY =
  "flex h-[40px] w-full min-w-0 items-center justify-center whitespace-nowrap rounded-[9px] font-sans font-medium leading-none shadow-[0_2px_0_theme(colors.casKeyLip)] active:translate-y-px active:shadow-[0_1px_0_theme(colors.casKeyLip)]";
const FACE = "text-[min(15px,4.4cqw)]";
const NUM_FACE = "text-[min(19px,5.4cqw)]";
const LETTER = "h-[34px] text-[min(14px,4cqw)]";

export function Keypad({
  onKey,
  onKeys,
  onPanel,
  onOpen,
}: {
  onKey: (k: Key) => void;
  /** Several keys from one press (":=", "10^"), applied in order. */
  onKeys: (ks: Key[]) => void;
  onPanel: (p: Panel) => void;
  onOpen: (o: Opener) => void;
}) {
  const [ctrl, setCtrl] = useState(false);
  const [shift, setShift] = useState(false);
  const [caps, setCaps] = useState(false);

  const press = (s: Spec) => {
    if (s.act === "ctrl") {
      setCtrl((v) => !v);
      return;
    }
    if (s.act === "shift") {
      if (ctrl) {
        setCaps((v) => !v);
        setCtrl(false);
      } else setShift((v) => !v);
      return;
    }
    // Shift, not caps lock: with caps on, + still types +.
    const act = ctrl && s.ctrl !== undefined ? s.ctrl : shift && s.shift !== undefined ? s.shift : s.act;
    setCtrl(false);
    setShift(false);
    if (act === null || act === "ctrl" || act === "shift") return;
    if ("panel" in act) onPanel(act.panel);
    else if ("open" in act) onOpen(act);
    else if (Array.isArray(act)) onKeys(act);
    else if (s.letter && act.k === "char" && shift !== caps) onKey({ k: "char", c: act.c.toUpperCase() });
    else onKey(act);
  };

  const isOn = (s: Spec) => (s.act === "ctrl" && ctrl) || (s.act === "shift" && (shift || caps));
  const k = (s: Spec, className?: string) => <KeyButton spec={s} onPress={press} on={isOn(s)} className={className} />;
  const cell = (s: Spec) => (
    <Cell key={s.label} alt={s.alt}>
      {k(s)}
    </Cell>
  );

  return (
    <div
      role="group"
      aria-label="Keypad"
      className="mt-[16px] select-none rounded-[18px] bg-casBody p-[min(16px,4cqw)] text-casKeyFnText lg:mt-0"
    >
      {/* Touchpad, with esc, scratchpad and tab on the left and on, doc and menu on the right. */}
      <div className="grid grid-cols-[1fr_1.35fr_1fr] gap-x-[min(12px,3cqw)]">
        <div className="flex flex-col gap-y-[4px]">{NAV_LEFT.map(cell)}</div>
        <Touchpad onKey={onKey} ctrl={ctrl} clearCtrl={() => setCtrl(false)} />
        <div className="flex flex-col gap-y-[4px]">{NAV_RIGHT.map(cell)}</div>
      </div>

      <div className={cn(GRID, "mt-[14px]")}>
        {MODS.map((s, i) => (s ? cell(s) : <span key={i} />))}
        {MAIN.map((row, r) => (
          <Fragment key={r}>
            <Pair specs={row.left} cell={cell} />
            {row.mid.map(cell)}
            {Array.isArray(row.right) ? <Pair specs={row.right} cell={cell} /> : cell(row.right)}
          </Fragment>
        ))}
      </div>

      <div className="mt-[18px] grid grid-cols-9 gap-x-[min(6px,1.6cqw)] gap-y-[6px]">
        {ALPHA.flatMap((row, r) => row.map((s, c) => <div key={`${r}-${c}`}>{s && k(s, LETTER)}</div>))}
        <div className="col-span-2">{k(SPACE, LETTER)}</div>
      </div>
    </div>
  );
}

/** A key under its label slot (the ctrl function, printed in ctrl's colour). */
function Cell({ alt, children }: { alt?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col">
      <span
        aria-hidden
        className="flex h-[16px] items-end justify-center whitespace-nowrap pb-[3px] font-sans text-[min(11.5px,3.3cqw)] font-medium leading-none text-casKeyAlt"
      >
        {alt}
      </span>
      {children}
    </div>
  );
}

/** Two keys sharing one column, as the handheld's function-key pairs do. */
function Pair({ specs, cell }: { specs: [Spec, Spec]; cell: (s: Spec) => ReactNode }) {
  return <div className="grid grid-cols-2 gap-x-[min(5px,1.4cqw)]">{specs.map(cell)}</div>;
}

function KeyButton({
  spec,
  onPress,
  on,
  className,
}: {
  spec: Spec;
  onPress: (s: Spec) => void;
  on?: boolean;
  className?: string;
}) {
  const tone = spec.tone ?? "fn";
  // A key with nothing behind it yet (scratchpad, on, flag) is drawn, but faded.
  const dead = spec.act === null && spec.ctrl === undefined;
  // One-character symbols (× ÷ + − ^ = π) print at the numbers' size, or they read thin.
  const glyph = typeof spec.face === "string" && spec.face.length === 1 && !spec.letter;
  return (
    <button
      type="button"
      tabIndex={-1}
      aria-label={spoken(spec)}
      aria-disabled={dead || undefined}
      title={spec.kbd ? `Keyboard: ${spec.kbd}` : undefined}
      aria-pressed={spec.act === "ctrl" || spec.act === "shift" ? Boolean(on) : undefined}
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => onPress(spec)}
      className={cn(
        KEY,
        tone === "fn" && cn("bg-casKeyFn text-casKeyFnText", glyph ? NUM_FACE : FACE),
        tone === "num" && cn("bg-casKeyNum text-casKeyNumText", NUM_FACE),
        tone === "light" && cn("bg-casKeyNum text-casKeyNumText", FACE),
        tone === "ctrl" && cn("bg-casCtrl text-casCtrlText", FACE),
        on && "ring-2 ring-inset ring-casKeyFnText",
        dead && "opacity-40 active:translate-y-0",
        className,
      )}
    >
      {spec.face}
    </button>
  );
}

/**
 * The touchpad: the edges are the arrows and the centre selects. With ctrl,
 * left and right change page. It spans the keys beside it, from the first
 * key's top to the last key's bottom.
 */
function Touchpad({ onKey, ctrl, clearCtrl }: { onKey: (k: Key) => void; ctrl: boolean; clearCtrl: () => void }) {
  const edge = (k: Key, ctrlKey: Key | null, d: string, cls: string, label: string) => (
    <button
      type="button"
      tabIndex={-1}
      aria-label={label}
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => {
        const use = ctrl ? ctrlKey : k;
        clearCtrl();
        if (use) onKey(use);
      }}
      className={cn("absolute flex items-center justify-center text-casPadText active:bg-casPadRim", cls)}
    >
      <svg viewBox="0 0 10 10" className="h-[9px] w-[9px]" aria-hidden>
        <path d={d} fill="currentColor" />
      </svg>
    </button>
  );
  return (
    <div className="relative mt-[16px] overflow-hidden rounded-[14px] border border-casPadRim bg-casPad">
      {edge({ k: "up" }, null, "M5 2 L9 8 L1 8 Z", "inset-x-[25%] top-0 h-[30%]", "Up")}
      {edge({ k: "down" }, null, "M5 8 L9 2 L1 2 Z", "inset-x-[25%] bottom-0 h-[30%]", "Down")}
      {edge({ k: "left" }, { k: "prevPage" }, "M2 5 L8 1 L8 9 Z", "inset-y-[25%] left-0 w-[25%]", "Left; ctrl: previous page")}
      {edge({ k: "right" }, { k: "nextPage" }, "M8 5 L2 1 L2 9 Z", "inset-y-[25%] right-0 w-[25%]", "Right; ctrl: next page")}
      <button
        type="button"
        tabIndex={-1}
        aria-label="Select"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => {
          clearCtrl();
          onKey({ k: "enter" });
        }}
        className="absolute left-1/2 top-1/2 flex h-[36%] w-[34%] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-[9px] border border-casPadRim bg-casBody text-casPadText active:bg-casPadRim"
      >
        <svg viewBox="0 0 12 12" className="h-[13px] w-[13px]" aria-hidden>
          <path d="M3 2 L3 10 L5.4 7.8 L7 11 L8.4 10.3 L6.8 7.2 L9.8 7 Z" fill="currentColor" />
        </svg>
      </button>
    </div>
  );
}

/* Key icons: one 18px box, a 1.5 stroke, round ends. */
const ICON = "h-[18px] w-[18px] shrink-0";
const STROKE = { fill: "none", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round", strokeLinejoin: "round" } as const;

function ScratchpadIcon() {
  return (
    <svg viewBox="0 0 18 18" className={ICON} aria-hidden>
      <rect x="4" y="1.75" width="10" height="14.5" rx="2" {...STROKE} />
      <path d="M6.5 5h5" {...STROKE} />
      <path d="M6.75 9h.01M9 9h.01M11.25 9h.01M6.75 12h.01M9 12h.01M11.25 12h.01" {...STROKE} strokeWidth={2} />
    </svg>
  );
}

function HomeIcon() {
  return (
    <svg viewBox="0 0 18 18" className="mr-[5px] h-[15px] w-[15px]" aria-hidden>
      <path d="M2.5 8.5 9 3l6.5 5.5M4.5 7v8h9V7" {...STROKE} />
    </svg>
  );
}

function TemplatesIcon() {
  return (
    <svg viewBox="0 0 18 18" className={ICON} aria-hidden>
      <rect x="1.75" y="5" width="6" height="8" rx="1" {...STROKE} />
      <rect x="10.25" y="2.75" width="6" height="5" rx="1" {...STROKE} />
      <rect x="10.25" y="10.25" width="6" height="5" rx="1" {...STROKE} />
    </svg>
  );
}

function CatalogIcon() {
  return (
    <svg viewBox="0 0 18 18" className={ICON} aria-hidden>
      <path d="M9 4.5C7.3 3.3 4.8 3 2 3.25v10.5c2.8-.25 5.3.05 7 1.25 1.7-1.2 4.2-1.5 7-1.25V3.25C13.2 3 10.7 3.3 9 4.5Zm0 0V15" {...STROKE} />
    </svg>
  );
}

function FlagIcon() {
  return (
    <svg viewBox="0 0 18 18" className={ICON} aria-hidden>
      <path d="M4.5 16V2.5h9l-2 3.25 2 3.25h-9" {...STROKE} />
    </svg>
  );
}

function SpaceIcon() {
  return (
    <svg viewBox="0 0 22 8" className="h-[8px] w-[22px]" aria-hidden>
      <path d="M1.5 1.5v5h19v-5" {...STROKE} />
    </svg>
  );
}

function FractionGlyph() {
  return (
    <svg viewBox="0 0 10 14" className="h-[13px] w-[9px]" aria-hidden>
      <rect x="2.5" y="0.75" width="5" height="4.25" rx="0.5" fill="none" stroke="currentColor" strokeWidth="1.2" />
      <path d="M0.75 7 L9.25 7" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
      <rect x="2.5" y="9" width="5" height="4.25" rx="0.5" fill="none" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  );
}
