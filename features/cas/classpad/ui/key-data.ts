import type { TemplateId } from "../../menus/types";
import type { IconId } from "../skin/key-icons";

/** What a key does. Soft keyboard sets and the physical keypad are both lists of these. */
export type Act =
  | { k: "text"; t: string }
  | { k: "fn"; t: string } // "sin(": the name, then a bracket pair with the cursor inside
  | { k: "tpl"; id: TemplateId }
  | { k: "dms" }
  | { k: "exe" }
  | { k: "back" }
  | { k: "ans" }
  | { k: "copy" }
  | { k: "paste" }
  | { k: "line" }
  | { k: "caps" }
  /** Tab or Shift+Tab from the computer keyboard: the next or the previous field of a dialog. */
  | { k: "tab"; back?: boolean }
  /** Ctrl+A from the computer keyboard: the focused field's text is selected, so the next key replaces it. */
  | { k: "selall" }
  /** Left, Right, Home, End or Delete in a text field (a dialog, list entry or Financial box): move the caret or delete after it. */
  | { k: "caret"; m: "left" | "right" | "home" | "end" | "delete" }
  | { k: "none" };

/**
 * What a key's face does on the computer keyboard, for its hover text. Only keys that have an equivalent get one;
 * the equivalents themselves live in `keys-hook.ts`.
 */
export function keyHint(act: Act): string | undefined {
  const k = (t: string) => `Keyboard: ${t}`;
  switch (act.k) {
    case "exe": return k("Enter");
    case "back": return k("Backspace");
    case "copy": return k("Ctrl+C");
    case "paste": return k("Ctrl+V");
    case "text": {
      const t = act.t;
      if (t === "×") return k("*");
      if (t === "÷") return k("/");
      if (t === "ᴇ") return undefined;
      if (t === " ") return k("Space");
      return t.length === 1 ? k(t) : undefined;
    }
    case "tpl": return act.id === "pow" ? k("^") : undefined;
    default: return undefined;
  }
}

export type KeyDef = {
  label: string;
  act: Act;
  role?: "key" | "keysmall";
  italic?: boolean;
  blank?: boolean;
  icon?: IconId;
  /** Drawn small and raised, as the degree and radian marks are. */
  raise?: boolean;
  /** A letter, which CAPS turns to a capital. */
  letter?: boolean;
  /** Lit while CAPS is on. */
  capsKey?: boolean;
};

const t = (label: string, text = label, o: Partial<KeyDef> = {}): KeyDef => ({ label, act: { k: "text", t: text }, ...o });
const f = (label: string, text = `${label}(`): KeyDef => ({ label, act: { k: "fn", t: text }, role: "key" });
const tpl = (label: string, id: TemplateId, icon: IconId): KeyDef => ({ label, act: { k: "tpl", id }, icon, role: "key" });
const ic = (label: string, icon: IconId, act: Act): KeyDef => ({ label, icon, act, role: "key" });
const blank: KeyDef = { label: "", act: { k: "none" }, blank: true };
const italic = (c: string): KeyDef => t(c, c, { role: "key", italic: true });
const line: KeyDef = { label: "Line", act: { k: "line" }, role: "key" };
const plain = (c: string, text = c): KeyDef => t(c, text, { role: "key" });
const sm = (label: string, text: string): KeyDef => t(label, text, { role: "key", raise: true });
const pair = (open: string, label: string): KeyDef => ({ label, act: { k: "text", t: open }, role: "key" });

/** The bottom row every set shares. */
export const BOTTOM_ROW: KeyDef[] = [
  { label: "←", icon: "back", act: { k: "back" } },
  { label: "copy", icon: "copy", act: { k: "copy" }, role: "keysmall" },
  { label: "paste", icon: "paste", act: { k: "paste" }, role: "keysmall" },
  { label: "ans", act: { k: "ans" }, role: "keysmall" },
  { label: "EXE", act: { k: "exe" }, role: "keysmall" },
];

export type KeySet = { rows: KeyDef[][]; bottom?: KeyDef[] };

/** The tab column's two pages. */
export const KB_TABS_1 = ["Math1", "Math2", "Math3", "Trig", "Var", "abc"] as const;
export const KB_TABS_2 = ["Catalog", "Advance", "Number"] as const;
export const KB_TABS = [...KB_TABS_1, ...KB_TABS_2] as const;

const head = (): KeyDef[] => [line, tpl("a/b", "frac", "frac"), tpl("√", "sqrt", "sqrt"), t("π", "π", { role: "key", italic: true }), plain("⇒")];
const trio = (): KeyDef[] => [f("sin"), f("cos"), f("tan")];

export const KEY_SETS: Record<string, KeySet> = {
  Math1: {
    rows: [
      head(),
      [tpl("□ⁿ", "pow", "pow"), tpl("eⁿ", "exp", "exp"), f("ln", "ln("), tpl("logₙ", "logbase", "logbase"), tpl("ⁿ√", "nroot", "nroot")],
      [tpl("|■|", "abs", "abs"), plain("x²", "^2"), plain("x⁻¹", "^-1"), { label: "log₁₀", icon: "log10", act: { k: "fn", t: "log(" }, role: "key" }, f("solve(", "solve(")],
      [ic("■□□", "dms", { k: "dms" }), f("toDMS", "toDMS("), tpl("{■", "system2", "sys"), pair("(", "( )"), pair("{", "{ }")],
      [...trio(), sm("°", "°"), sm("r", "ʳ")],
    ],
  },
  Math2: {
    rows: [
      head(),
      [tpl("□ⁿ", "pow", "pow"), tpl("eⁿ", "exp", "exp"), f("ln", "ln("), italic("i"), plain("∞")],
      [tpl("|■|", "abs", "abs"), tpl("d/dx", "deriv", "diff"), tpl("dⁿ/dxⁿ", "nderiv", "nderiv"), tpl("∫", "defintegral", "integral"), tpl("lim", "limit", "limit")],
      [tpl("[■□]", "rowmatrix", "mat12"), tpl("[■/□]", "colmatrix", "mat21"), tpl("[■□/□□]", "matrix", "mat22"), tpl("Σ", "sum", "sum"), tpl("Π", "product", "prod")],
      [...trio(), t("θ", "θ", { role: "key", italic: true }), italic("t")],
    ],
  },
  Math3: {
    rows: [
      head(),
      [plain("Define", "Define "), italic("f"), italic("g"), italic("i"), plain("∞")],
      [f("solve(", "solve("), f("dSlv", "dSolve("), plain("′"), tpl("{□;□", "piecewise2", "piece"), plain("|")],
      [plain("<"), plain(">"), pair("(", "( )"), pair("{", "{ }"), pair("[", "[ ]")],
      [plain("≤"), plain("≥"), plain("="), plain("≠"), plain("∠")],
    ],
  },
  Trig: {
    rows: [
      head(),
      [...trio(), italic("i"), plain("∞")],
      [f("sin⁻¹", "sin⁻¹("), f("cos⁻¹", "cos⁻¹("), f("tan⁻¹", "tan⁻¹("), t("θ", "θ", { role: "key", italic: true }), italic("t")],
      [f("sinh"), f("cosh"), f("tanh"), sm("°", "°"), sm("r", "ʳ")],
      [f("sinh⁻¹", "sinh⁻¹("), f("cosh⁻¹", "cosh⁻¹("), f("tanh⁻¹", "tanh⁻¹("), tpl("□ⁿ", "pow", "pow"), blank],
    ],
  },
  Advance: {
    rows: [
      [line, f("int", "int("), plain("!"), plain("nPr"), plain("nCr")],
      [plain("aₙ"), plain("bₙ"), plain("cₙ"), f("rSlv", "rSolve("), blank],
      [t("+1", "+1", { role: "key", raise: true }), t("+2", "+2", { role: "key", raise: true }), italic("n"), blank, blank],
      [ic("F", "fourier", { k: "fn", t: "fourier(" }), ic("F⁻¹", "ifourier", { k: "fn", t: "invFourier(" }), ic("ℒ", "laplace", { k: "fn", t: "laplace(" }), ic("ℒ⁻¹", "ilaplace", { k: "fn", t: "invLaplace(" }), ic("Γ", "gamma", { k: "fn", t: "Γ(" })],
      [ic("δ", "delta", { k: "fn", t: "δ(" }), ic("δ2", "delta2", { k: "fn", t: "δ(" }), ic("H", "heaviside", { k: "fn", t: "H(" }), blank, blank],
    ],
  },
  Number: {
    rows: [
      [plain("="), italic("x"), italic("y"), italic("z"), plain("^")],
      [plain("("), plain("7"), plain("8"), plain("9"), plain("÷")],
      [plain(")"), plain("4"), plain("5"), plain("6"), plain("×")],
      [plain(","), plain("1"), plain("2"), plain("3"), plain("−", "-")],
      [{ label: "(−)", act: { k: "text", t: "-" }, role: "keysmall" }, plain("0"), plain("•", "."), { label: "E", act: { k: "text", t: "ᴇ" }, role: "keysmall" }, plain("+")],
    ],
  },
};

const letters = (s: string): KeyDef[] => Array.from(s).map((c) => ({ ...t(c, c, { role: "key", italic: true }), letter: true }));
const caps: KeyDef = { label: "CAPS", act: { k: "caps" }, role: "keysmall", capsKey: true };
KEY_SETS.Var = {
  rows: [letters("abcdef"), letters("ghijkl"), letters("mnopqr"), letters("stuvwx"), [...letters("yz"), pair("(", "( )"), plain(","), plain("⇒"), caps]],
};

/** The abc keyboard and its sub-sets (11 columns, 4 rows). */
const ch = (c: string, text = c): KeyDef => ({ ...t(c, text, { role: "key" }), letter: /^[a-zà-é]$/.test(c) });
const row = (s: string): KeyDef[] => Array.from(s).map((c) => ch(c));
const shiftKey: KeyDef = { label: "⇧", icon: "shift", act: { k: "caps" }, role: "keysmall" };
const blanks = (n: number): KeyDef[] => Array.from({ length: n }, () => blank);

export const ABC_TABS = ["abc", "αβγ", "Math", "Symbol"] as const;
export type AbcTab = (typeof ABC_TABS)[number];

export const ABC_SETS: Record<AbcTab, KeyDef[][]> = {
  abc: [
    [...row("1234567890"), ch("−", "-")],
    [...row("qwertyuiop"), ch("@")],
    [...row("asdfghjkl"), ch(";"), ch(":")],
    [shiftKey, ...row("zxcvbnm,."), caps],
  ],
  αβγ: [row("αβγδεζηθικ"), row("λμνξοπρστυ"), [...row("φχψω"), ...blanks(6)], [...row("àáâãäåæçèé"), caps]],
  Math: [
    [ch("+"), ch("−", "-"), ch("×"), ch("/"), ch("^"), ch("÷"), ch("="), ch("≠"), ch("<"), ch(">")],
    [...row("≤≥±∓≒≈≪≫"), italic("i"), italic("e")],
    [ch("E", "ᴇ"), ...row("π∞Γ√ΣΠ∫∬∮")],
    [...row("∂⁽⁾"), ch("⁻¹"), ...row("ˣʸ⁺⁻"), ch("₊", "+"), ch("₋", "-")],
  ],
  // The Symbol tab: a plain punctuation set for now.
  Symbol: [row("!\"#$%&'()*"), row("[]{}\\|_~`?"), [...row("°′″"), ...blanks(8)], blanks(11)],
};
for (const r of ABC_SETS.Math) while (r.length < 10) r.push(blank);
for (const r of ABC_SETS.Symbol) while (r.length < 11) r.push(blank);

/** The hard keypad: 6 columns on the first row, 5 below (the last column is wider). */
export const KEYPAD: KeyDef[][] = [
  [t("=", "=", { role: "key" }), t("x", "x", { role: "key", italic: true }), t("y", "y", { role: "key", italic: true }), t("z", "z", { role: "key", italic: true }), tpl("^", "pow", "pow"), t("÷", "÷", { role: "key" })],
  [t("(", "(", { role: "key" }), t("7"), t("8"), t("9"), t("×", "×", { role: "key" })],
  [t(")", ")", { role: "key" }), t("4"), t("5"), t("6"), t("−", "-", { role: "key" })],
  [t(",", ",", { role: "key" }), t("1"), t("2"), t("3"), t("+", "+", { role: "key" })],
  [t("(−)", "-", { role: "keysmall" }), t("0"), t("•", ".", { role: "key" }), { label: "EXP", act: { k: "text", t: "ᴇ" }, role: "keysmall" }, { label: "EXE", act: { k: "exe" }, role: "keysmall" }],
];
