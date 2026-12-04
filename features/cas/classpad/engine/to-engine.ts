// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
import { bin, call, mapAst, num, sym, type Ast } from "../../math/ast";
import { isUnmapped, lookup } from "./commands";

export class NotAvailable extends Error {}

/** Rewrite a ClassPad Ast into the Ast the shared engine understands. */
export function toEngine(a: Ast, complex = false, angle: "Rad" | "Deg" | "Gra" = "Rad"): Ast {
  const out = mapAst(a, (x) => {
    if (x.k !== "call") return x;
    // sin(25°42'0"): the value is degrees, so it is turned into the unit in use before the trig function sees it
    if (["sin", "cos", "tan"].includes(x.f) && x.args.length === 1 && x.args[0]!.k === "call" && x.args[0]!.f === "degv" && angle !== "Deg") {
      const v = x.args[0]!.args[0]!;
      return { ...x, args: [angle === "Rad" ? bin("/", bin("*", v, sym("π")), num(180)) : bin("/", bin("*", v, num(10)), num(9))] };
    }
    // Gradian mode runs the engine in degrees: arguments of the trig functions go in as 9/10 of a gradian, inverse results come out as 10/9
    if (angle === "Gra" && x.args.length === 1) {
      if (["sin", "cos", "tan"].includes(x.f)) return { ...x, args: [bin("/", bin("*", x.args[0]!, num(9)), num(10))] };
      if (["sin⁻¹", "cos⁻¹", "tan⁻¹"].includes(x.f)) return bin("/", bin("*", x, num(10)), num(9));
    }
    // d°m'' s" inside a larger entry: degrees, minutes and seconds added up
    if (x.f === "dms" && x.args.length >= 1) {
      const [d, m, sec] = [x.args[0]!, x.args[1] ?? num(0), x.args[2] ?? num(0)];
      return call("degv", bin("+", bin("+", d, bin("/", m, num(60))), bin("/", sec, num(3600))));
    }
    // x ʳ: a value in radians, shown in the angle unit in use
    if (x.f === "radu" && x.args.length === 1) return angle === "Rad" ? x.args[0]! : bin("/", bin("*", x.args[0]!, num(angle === "Deg" ? 180 : 200)), sym("π"));
    // ∠(r,θ): r e^(iθ), θ in the angle unit in use
    if (x.f === "angp" && x.args.length === 2) {
      // an angle typed with the degree mark (45°) is already in degrees when the unit is Deg: the mark adds no conversion
      const a1 = x.args[1]!;
      const th0 = angle === "Deg" && a1.k === "post" && a1.op === "°" ? a1.a : a1;
      const th = angle === "Rad" ? a1 : bin("/", bin("*", th0, sym("π")), num(angle === "Deg" ? 180 : 200));
      return bin("*", x.args[0]!, bin("^", sym("ℯ"), bin("*", sym("i"), th)));
    }
    // In Cplx mode solve finds the non-real roots too.
    if (complex && x.f.toLowerCase() === "solve" && x.args.length >= 1) {
      const r = lookup("solve");
      if (r?.kind === "custom") {
        const y = r.fn(x.args);
        return y && y.k === "call" ? { ...y, f: "cSolve" } : (y ?? x);
      }
    }
    const row = lookup(x.f);
    if (!row) {
      if (isUnmapped(x.f)) throw new NotAvailable(x.f);
      return x;
    }
    if (row.kind === "rename") return { ...x, f: row.to };
    if (row.kind === "custom") {
      let r: Ast | null = null;
      try {
        r = row.fn(x.args);
      } catch {
        r = null; // an empty box (diff(□)) or a missing argument
      }
      if (!r) throw new NotAvailable(x.f);
      return r;
    }
    throw new NotAvailable(x.f);
  });
  // a degrees-minutes-seconds value that no trig function claimed is just the number
  return mapAst(out, (x) => (x.k === "call" && x.f === "degv" ? x.args[0]! : x));
}

const ARITH_CALLS = new Set(["nCr", "√", "sqrt", "sin", "cos", "tan", "sin⁻¹", "cos⁻¹", "tan⁻¹", "ln", "abs", "exp", "d", "exact", "propFrac", "gamma", "Γ", "solve", "∫", "limit", "expand", "factor", "Σ"]);

/** Whether a plain calculation: numbers, symbols, arithmetic and a few functions, nothing like a command. */
function isArithmetic(a: Ast): boolean {
  let ok = true;
  // a sum over a binomial's probabilities is symbolic work: its decimals are exact too
  const inSum = a.k === "call" && a.f === "Σ";
  mapAst(a, (x) => {
    if (x.k === "call" && !ARITH_CALLS.has(x.f) && !(inSum && x.f === "binomPdf")) ok = false;
    else if (!["num", "sym", "neg", "bin", "call", "list", "post"].includes(x.k)) ok = false;
    else if (x.k === "bin" && !["+", "-", "*", "/", "^", "|", "=", "<", ">", "≤", "≥", "≠", "and", "or"].includes(x.op)) ok = false;
    return x;
  });
  return ok;
}

const gcd = (a: bigint, b: bigint): bigint => (b === 0n ? (a < 0n ? -a : a) : gcd(b, a % b));

/**
 * In Standard mode a decimal typed anywhere in a calculation is the exact
 * fraction it names (0.5 is 1/2), plain arithmetic included (10×0.4×0.6 is
 * 12/5). Commands that are numeric by nature (the distribution functions and
 * their inverses) are not "arithmetic" here, so their decimals stay decimals
 * and they answer in decimals.
 */
export function exactDecimals(a: Ast): Ast {
  if (!isArithmetic(a)) return a;
  return mapAst(a, (x) => {
    if (x.k !== "num" || !/^\d*\.\d+$/.test(x.v)) return x;
    const [i, f] = x.v.split(".");
    let n = BigInt((i || "0") + f!);
    let d = 10n ** BigInt(f!.length);
    const g = gcd(n, d);
    n /= g;
    d /= g;
    return d === 1n ? { k: "num", v: String(n) } : { k: "bin", op: "/", a: { k: "num", v: String(n) }, b: { k: "num", v: String(d) } };
  });
}
