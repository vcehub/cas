// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
/** Number bases for the Main screen's base-N mode: Bin, Oct, Dec, Hex. */

export type Base = "Bin" | "Oct" | "Dec" | "Hex";
const RADIX: Record<Base, number> = { Bin: 2, Oct: 8, Dec: 10, Hex: 16 };
const TAG: Record<string, number> = { b: 2, o: 8, d: 10, h: 16 };
const MOD = 1n << 32n;
const DIGITS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";

function parseDigits(d: string, radix: number): bigint | null {
  let n = 0n;
  for (const ch of d.toUpperCase()) {
    const v = DIGITS.indexOf(ch);
    if (v < 0 || v >= radix) return null;
    n = n * BigInt(radix) + BigInt(v);
  }
  return d ? n : null;
}

function toDigits(n: bigint, radix: number): string {
  if (n === 0n) return "0";
  let s = "";
  for (let m = n; m > 0n; m /= BigInt(radix)) s = DIGITS[Number(m % BigInt(radix))] + s;
  return s;
}

/** Digits of a whole number written in base `from`, rewritten in base `to`; null if a digit is not valid in `from`. */
export function convertBase(text: string, from: number, to: number): string | null {
  if (from < 2 || from > 36 || to < 2 || to > 36) return null;
  const n = parseDigits(text, from);
  return n === null ? null : toDigits(n, to);
}

/** A result in the mode's base with its letter: 110001b, 400o, 85h. Negatives are 32-bit two's complement. */
export function showBase(n: bigint, base: Base): string {
  if (base === "Dec") return String(n);
  const wrapped = ((n % MOD) + MOD) % MOD;
  return toDigits(wrapped, RADIX[base]) + { Bin: "b", Oct: "o", Hex: "h" }[base];
}

/**
 * Evaluate a base-N calculation: whole numbers written in the mode's base (or
 * tagged b, o, d, h), + - × ÷ ^ and, or, xor, not, with brackets. Null when
 * the text is anything else.
 */
export function evalBase(text: string, base: Base): bigint | null {
  const src = text.replace(/·|×/g, "*").replace(/÷/g, "/").trim();
  let i = 0;
  const wrap = (n: bigint) => ((n % MOD) + MOD) % MOD;
  const ws = () => {
    while (src[i] === " ") i++;
  };
  const word = (w: string) => {
    ws();
    if (src.slice(i, i + w.length).toLowerCase() === w && !/[0-9a-z]/i.test(src[i + w.length] ?? "")) {
      i += w.length;
      return true;
    }
    return false;
  };
  const number = (): bigint | null => {
    const m = /^[0-9a-zA-Z]+/.exec(src.slice(i));
    if (!m) return null;
    const tok = m[0];
    i += tok.length;
    // a final b, o, d or h tags the number's own base, when the rest is valid there
    const tag = TAG[tok[tok.length - 1]!.toLowerCase()];
    if (tag && tok.length > 1) {
      const tagged = parseDigits(tok.slice(0, -1), tag);
      if (tagged !== null) return tagged;
    }
    return parseDigits(tok, RADIX[base]);
  };
  const atom = (): bigint | null => {
    ws();
    if (src[i] === "(") {
      i++;
      const v = logic();
      ws();
      if (src[i++] !== ")") return null;
      return v;
    }
    if (src[i] === "-") {
      i++;
      const v = atom();
      return v === null ? null : -v;
    }
    if (word("not")) {
      const v = atom();
      return v === null ? null : wrap(~wrap(v));
    }
    return number();
  };
  const power = (): bigint | null => {
    const b = atom();
    ws();
    if (b !== null && src[i] === "^") {
      i++;
      const e = power();
      return e === null || e < 0n ? null : b ** e;
    }
    return b;
  };
  const term = (): bigint | null => {
    let v = power();
    for (;;) {
      ws();
      if (v === null || (src[i] !== "*" && src[i] !== "/")) return v;
      const op = src[i++];
      const w = power();
      if (w === null || (op === "/" && w === 0n)) return null;
      v = op === "*" ? v * w : v / w;
    }
  };
  const sum = (): bigint | null => {
    let v = term();
    for (;;) {
      ws();
      if (v === null || (src[i] !== "+" && src[i] !== "-")) return v;
      const op = src[i++];
      const w = term();
      if (w === null) return null;
      v = op === "+" ? v + w : v - w;
    }
  };
  const conj = (): bigint | null => {
    let v = sum();
    while (v !== null && word("and")) {
      const w = sum();
      v = w === null ? null : wrap(v) & wrap(w);
    }
    return v;
  };
  const logic = (): bigint | null => {
    let v = conj();
    for (;;) {
      if (v === null) return null;
      const isOr = word("or");
      const isXor = !isOr && word("xor");
      if (!isOr && !isXor) return v;
      const w = conj();
      v = w === null ? null : isOr ? wrap(v) | wrap(w) : wrap(v) ^ wrap(w);
    }
  };
  const r = logic();
  ws();
  return i === src.length ? r : null;
}
