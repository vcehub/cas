// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
import { isCommand, mapAst, parse, ParseError, type Ast } from "../../math/ast";
import { CLASSPAD_COMMAND_NAMES } from "./catalog";
import { SPELLINGS } from "./commands";
import { FIN_FUNCTION_NAMES } from "./fin-functions";

export { ParseError };

/** Prefix on a user name that has capitals: the shared parser folds case, the ClassPad does not. */
const CAPS = "zq";
/** Names the device spells with capitals that must not be taken for a user's variable. */
const KEEP = new Set(["Define", "Q1", "Q3", "DelVar", "ClearAll", "Done", "E", "Gra", "Rad", "Deg", ...FIN_FUNCTION_NAMES]);
/** Where the device's spelling and a user's lower-case name would clash. */
const ALIAS: Record<string, string> = { H: "heaviside" };

export function mangle(name: string): string {
  return CAPS + name.replace(/[A-Z]/g, (c) => c.toLowerCase() + "7q");
}
export function unmangle(name: string): string {
  if (!name.startsWith(CAPS) || !name.includes("7q")) return name;
  return name.slice(CAPS.length).replace(/([a-z])7q/g, (_, c: string) => c.toUpperCase());
}

/** Fold the one-sided limit a+ / a- into a direction argument. */
function limitSides(s: string): string {
  return s.replace(/\blim\(([^()]*(?:\([^()]*\)[^()]*)*),\s*([^,()]+?)([+-])\)/g, (_m, body: string, point: string, side: string) =>
    `lim(${body},${point},${side === "+" ? 1 : -1})`,
  );
}

const WORDS = new Set([...CLASSPAD_COMMAND_NAMES, ...SPELLINGS, "ans", "and", "or", "xor", "not", "Done", "Define", "DelVar", "ClearAll", "list", "mat", "eq", "Ans", "radu", "angp", "dms", "Q1", "Q3", ...FIN_FUNCTION_NAMES].map((w) => w.toLowerCase()));
const isWord = (t: string) => WORDS.has(t.toLowerCase()) || isCommand(t) || isCommand(t.toLowerCase());

/** Multi-letter names the session has stored into or defined: they are one name, not a product. */
const known = new Set<string>();
export const resetNames = (): void => known.clear();
/** A multi-letter name the adapter itself produces (Lp in a Laplace answer) is one name, not a product. */
export const rememberName = (n: string): void => void known.add(n);

const TOKEN = /"[^"]*"|\d+(?:\.\d*)?(?:E[+-]?\d+)?|\.\d+|[\p{L}][\p{L}\p{N}_]*/gu;

/**
 * ClassPad text to an Ast. The shared parser reads most of it as typed (the
 * dot and cross for multiplication, ⇒ for store, | for with, √, ∞, braces and
 * double brackets); the differences are normalised first.
 */
export function parseClassPad(text: string): Ast {
  let s = text.trim().replace(/⇒/g, "→").replace(/ⅇ/g, "ℯ").replace(/−/g, "-");
  s = limitSides(s);
  // a constant followed by a bracket is a product on the device: π(x+1/2) is π·(x+1/2), not a call
  s = s.replace(/([π∞ℯⅈ])\s*\(/g, "$1*(");
  // ⊿list is the list-difference command
  s = s.replace(/⊿\s*list/g, "deltaList");
  s = multiplyParameters(s);
  // a row vector typed with spaces: [-2 2] is [-2,2]
  s = s.replace(/\[([^[\],]*)\]/g, (all, inner: string) => {
    const parts = inner.trim().split(/\s+/);
    return parts.length > 1 && parts.every((q) => /[\p{L}\p{N}]/u.test(q) && !/^[+\-*/^×·÷=<>]+$/.test(q)) ? `[${parts.join(",")}]` : all;
  });
  s = s.replace(/Q₁/g, "Q1").replace(/Q₃/g, "Q3");
  // 3°5'6" is dms(3,5,6); a number or bracket followed by ʳ is a radian value
  s = s.replace(/(\d+(?:\.\d+)?)°\s*(\d+(?:\.\d+)?)'\s*(\d+(?:\.\d+)?)"/g, "dms($1,$2,$3)");
  s = s.replace(/(\d+(?:\.\d+)?|\((?:[^()]|\([^()]*\))*\))ʳ/g, "radu($1)");
  // ∠(r,θ) typed as a polar number
  s = s.replace(/∠\(/g, "angp(");
  s = s.replace(TOKEN, (tok, offset: number) => {
    if (!/^\p{L}/u.test(tok)) return tok;
    if (tok === "e" && s[offset + 1] !== "(") return "ℯ";
    const afterStore = /(?:→|:=)\s*$/.test(s.slice(0, offset)) || /^Define\s+$/.test(s.slice(0, offset));
    if (afterStore && tok.length > 1 && /^\p{L}+$/u.test(tok) && !isWord(tok)) known.add(tok);
    // The device reads letters side by side as a product: ab is a·b.
    if (tok.length > 1 && /^\p{L}+$/u.test(tok) && s[offset + tok.length] !== "(" && !isWord(tok) && !known.has(tok))
      return [...tok].map((c) => (/[A-Z]/.test(c) && !ALIAS[c] ? mangle(c) : c)).join("*");
    if (!/[A-Z]/.test(tok)) return tok;
    if (ALIAS[tok]) return ALIAS[tok]!;
    if (KEEP.has(tok) || SPELLINGS.has(tok) || CLASSPAD_COMMAND_NAMES.includes(tok) || isCommand(tok)) return tok;
    return mangle(tok);
  });
  return parse(s);
}

/**
 * In Define f(x)=…, a letter run ending in a parameter and followed by a
 * bracket is a product, not a call: x(14-x) is x·(14-x) and kx(14-x) is k·x·(14-x).
 */
function multiplyParameters(s: string): string {
  const m = /^(\s*Define\s+[\p{L}][\p{L}\p{N}_]*\(([^)]*)\)\s*=)(.*)$/su.exec(s);
  if (!m) return s;
  const params = new Set(m[2]!.split(",").map((p) => p.trim()).filter((p) => /^\p{L}$/u.test(p)));
  if (!params.size) return s;
  const body = m[3]!.replace(/(^|[^\p{L}\p{N}_])(\p{L}+)\(/gu, (all, pre: string, run: string) => {
    const last = [...run].pop()!;
    if (!params.has(last) || isWord(run)) return all;
    return pre + [...run].join("*") + "*(";
  });
  return m[1] + body;
}

/**
 * A previous answer going back into the engine: user names that hold capitals
 * (Lp, A) are put back into the encoded form the parser gives typed names, so
 * a typed Lp and the Lp inside ans are the same symbol.
 */
export function encodeUserNames(a: Ast): Ast {
  return mapAst(a, (x) =>
    x.k === "sym" && /^[A-Za-z][A-Za-z0-9_]*$/.test(x.name) && /[A-Z]/.test(x.name) && !KEEP.has(x.name) && !SPELLINGS.has(x.name) && !CLASSPAD_COMMAND_NAMES.includes(x.name) && !isCommand(x.name) && x.name !== "Undefined"
      ? { k: "sym", name: mangle(x.name) }
      : x,
  );
}
