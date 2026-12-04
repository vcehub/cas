// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
/**
 * A small evaluator for what a Statistics cell, a Cal line or a wizard field holds: numbers, fractions,
 * + - × ÷ ^, brackets, a few functions, list literals {a,b,c}, list names, seq() and randList().
 * Pure TypeScript. Anything it cannot read throws ExprError, and the caller may hand the text to the engine instead.
 */

export class ExprError extends Error {}
export type Val = number | number[];

export type Scope = { list: (name: string) => number[] | null };

const FN1: Record<string, (x: number) => number> = {
  sqrt: Math.sqrt, abs: Math.abs, ln: Math.log, exp: Math.exp, sin: Math.sin, cos: Math.cos, tan: Math.tan,
  asin: Math.asin, acos: Math.acos, atan: Math.atan, floor: Math.floor, ceil: Math.ceil, round: Math.round,
  log10: Math.log10, "√": Math.sqrt,
};

const map = (a: Val, f: (x: number) => number): Val => (Array.isArray(a) ? a.map(f) : f(a));
const zip = (a: Val, b: Val, f: (x: number, y: number) => number): Val => {
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) throw new ExprError("Dimension ERROR");
    return a.map((v, i) => f(v, b[i]!));
  }
  if (Array.isArray(a)) return a.map((v) => f(v, b as number));
  if (Array.isArray(b)) return b.map((v) => f(a, v));
  return f(a, b);
};

/** Evaluate `text`. `vars` binds a name (a seq() index) to a number. */
export function evalExpr(text: string, scope: Scope, rand: () => number = Math.random): Val {
  const src = text.replace(/\s+/g, "").replace(/−/g, "-").replace(/[×·]/g, "*").replace(/÷/g, "/").replace(/π/g, "(pi)");
  let i = 0;
  const vars: Record<string, number> = {};
  const peek = () => src[i];
  const eat = (c: string) => {
    if (src[i] !== c) throw new ExprError(`Syntax ERROR`);
    i++;
  };
  const args = (): Val[] => {
    const out: Val[] = [];
    eat("(");
    if (peek() !== ")") {
      do out.push(sum());
      while (peek() === "," && (i++, true));
    }
    eat(")");
    return out;
  };
  const rawArgs = (): string[] => {
    // the source text of each argument, for seq() whose first argument is evaluated per index
    const out: string[] = [];
    eat("(");
    let depth = 0;
    let cur = "";
    while (i < src.length) {
      const c = src[i]!;
      if (c === "(" || c === "{" || c === "[") depth++;
      if (c === ")" || c === "}" || c === "]") {
        if (depth === 0) break;
        depth--;
      }
      if (c === "," && depth === 0) {
        out.push(cur);
        cur = "";
      } else cur += c;
      i++;
    }
    out.push(cur);
    eat(")");
    return out;
  };
  function atom(): Val {
    const c = peek();
    if (c === undefined) throw new ExprError("Syntax ERROR");
    if (c === "(") {
      i++;
      const v = sum();
      eat(")");
      return v;
    }
    if (c === "{") {
      i++;
      const out: number[] = [];
      if (peek() !== "}") {
        do {
          const v = sum();
          if (Array.isArray(v)) throw new ExprError("Syntax ERROR");
          out.push(v);
        } while (peek() === "," && (i++, true));
      }
      eat("}");
      return out;
    }
    const m = /^(\d+\.?\d*|\.\d+)(E[+-]?\d+)?/i.exec(src.slice(i));
    if (m) {
      i += m[0].length;
      return Number(m[0]);
    }
    const w = /^[A-Za-zα-ωΑ-Ω√][A-Za-z0-9α-ωΑ-Ω_]*/.exec(src.slice(i));
    if (!w) throw new ExprError("Syntax ERROR");
    const name = w[0];
    i += name.length;
    if (name === "pi") return Math.PI;
    if (name === "e" && peek() !== "(") return Math.E;
    if (name in vars) return vars[name]!;
    if (name === "seq" && peek() === "(") {
      const a = rawArgs();
      if (a.length < 4) throw new ExprError("Argument ERROR");
      const v = a[1]!;
      const lo = Number(evalExpr(a[2]!, scope, rand));
      const hi = Number(evalExpr(a[3]!, scope, rand));
      const st = a[4] ? Number(evalExpr(a[4]!, scope, rand)) : 1;
      if (!(st !== 0) || Math.abs((hi - lo) / st) > 9999) throw new ExprError("Argument ERROR");
      const out: number[] = [];
      for (let t = lo; st > 0 ? t <= hi + 1e-9 : t >= hi - 1e-9; t += st) {
        const sub = evalExpr(a[0]!.replace(new RegExp(`\\b${v}\\b`, "g"), `(${t})`), scope, rand);
        if (Array.isArray(sub)) throw new ExprError("Argument ERROR");
        out.push(sub);
      }
      return out;
    }
    if (peek() === "(") {
      if (name === "randList") {
        const [n, lo, hi] = args() as number[];
        if (n === undefined || lo === undefined || hi === undefined) throw new ExprError("Argument ERROR");
        return Array.from({ length: n }, () => Math.floor(lo + rand() * (hi - lo + 1)));
      }
      const a = args();
      const f = FN1[name];
      if (f && a.length === 1) return map(a[0]!, f);
      if (name === "log") {
        if (a.length === 1) return map(a[0]!, Math.log10);
        return zip(a[0]!, a[1]!, (b, x) => Math.log(x) / Math.log(b));
      }
      if (name === "sum" && a.length === 1 && Array.isArray(a[0])) return a[0].reduce((s, v) => s + v, 0);
      if (name === "dim" && Array.isArray(a[0])) return a[0].length;
      throw new ExprError(`Undefined function ${name}`);
    }
    const l = scope.list(name);
    if (l) return l;
    throw new ExprError(`Undefined variable ${name}`);
  }
  function pow(): Val {
    let v = atom();
    // a ^ b, right-associative; a postfix ² or ³ too
    while (peek() === "²" || peek() === "³") {
      const p = src[i++] === "²" ? 2 : 3;
      v = map(v, (x) => x ** p);
    }
    if (peek() === "^") {
      i++;
      const neg = peek() === "-" ? (i++, true) : false;
      const e = unaryless();
      return zip(v, neg ? map(e, (x) => -x) : e, (a, b) => a ** b);
    }
    return v;
  }
  function unaryless(): Val {
    return pow();
  }
  function unary(): Val {
    if (peek() === "-") {
      i++;
      return map(unary(), (x) => -x);
    }
    if (peek() === "+") {
      i++;
      return unary();
    }
    return pow();
  }
  function prod(): Val {
    let v = unary();
    for (;;) {
      const c = peek();
      if (c === "*") {
        i++;
        v = zip(v, unary(), (a, b) => a * b);
      } else if (c === "/") {
        i++;
        v = zip(v, unary(), (a, b) => a / b);
      } else if (c !== undefined && /^(pi|\(|sqrt|ln|sin|cos|tan|abs|exp|log|√)/.test(src.slice(i))) {
        // implicit product: 2(3), 2pi, 3sqrt(2)
        v = zip(v, pow(), (a, b) => a * b);
      } else break;
    }
    return v;
  }
  function sum(): Val {
    let v = prod();
    for (;;) {
      const c = peek();
      if (c === "+") {
        i++;
        v = zip(v, prod(), (a, b) => a + b);
      } else if (c === "-") {
        i++;
        v = zip(v, prod(), (a, b) => a - b);
      } else break;
    }
    return v;
  }
  const out = sum();
  if (i < src.length) throw new ExprError("Syntax ERROR");
  return out;
}

/** A number written the way a cell shows it: up to 10 significant digits, E notation for the very large and small. */
export function cellText(v: number): string {
  if (!Number.isFinite(v)) return "undef";
  if (Number.isInteger(v) && Math.abs(v) < 1e10) return String(v);
  const a = Math.abs(v);
  if (a >= 1e10 || a < 1e-9) return Number(v.toPrecision(10)).toExponential().replace("e", "E").replace("E+", "E+");
  return String(Number(v.toPrecision(10)));
}
