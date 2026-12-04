// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { parse } from "../../math/ast";
import { MathView } from "../../math/render";
import { astToRow, chars, type Row } from "../../math/tree";
import { parseClassPad } from "../engine/parse";
import { SCREEN_W } from "../skin/metrics";
import { roleStyle, SkinText } from "../skin/SkinText";
import { Lab } from "../ui/stat-dialog";
import { statWindow } from "./stat-example";
import type { Example, StatExample } from "./types";

const math = roleStyle("math");

const rowOf = (text: string): Row => {
  for (const read of [parseClassPad, parse]) {
    try {
      return astToRow(read(text));
    } catch {
      // try the next reader
    }
  }
  return chars(text);
};

/**
 * An entry's example as the ClassPad shows it: the same renderer and face as the work area, on a white strip as
 * wide as the screen, scaled to the card. Input at the left, the answer at the right. A line with no answer
 * (a graph's function) shows on its own.
 */
export function ExampleScreen({ example }: { example: Example[] }) {
  const box = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState({ k: 1, h: 0 });
  useLayoutEffect(() => {
    const el = box.current;
    const body = inner.current;
    if (!el || !body) return;
    const measure = () => setFit({ k: el.clientWidth / SCREEN_W, h: body.offsetHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    ro.observe(body);
    return () => ro.disconnect();
  }, []);
  return (
    <div
      ref={box}
      role="img"
      aria-label={example.map((e) => (e.output ? `${e.input} gives ${e.output}` : e.input)).join(". ")}
      className="overflow-hidden rounded-card border border-classpadFrame bg-classpadScreen"
      style={{ height: fit.h * fit.k }}
    >
      <div ref={inner} aria-hidden style={{ width: SCREEN_W, transform: `scale(${fit.k})`, transformOrigin: "top left", ...math, paddingBottom: 2 }}>
        {example.map((e, i) => (
          <div key={i}>
            <div className="flex items-center" style={{ minHeight: 24, paddingLeft: 4 }}>
              <MathView row={rowOf(e.input)} />
            </div>
            {e.output && (
              <div className="flex justify-end" style={{ padding: "0 2px 0 0", marginTop: -2 }}>
                <span data-result>
                  <MathView row={rowOf(e.output)} />
                </span>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

const ROW = 16;

/**
 * What the Statistics application's result window lists, drawn as its lines are: the label at the left, "=value" after it,
 * on the same white strip and scaled the same as the work-area example.
 */
export function StatWindowView({ example }: { example: StatExample }) {
  const win = statWindow(example);
  const box = useRef<HTMLDivElement>(null);
  const [k, setK] = useState(1);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => setK(el.clientWidth / SCREEN_W);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  if ("error" in win) return null;
  const head = win.subtitle ? 2 : 1;
  const h = 8 + head * 20 + win.lines.length * ROW + 8;
  return (
    <div
      ref={box}
      role="img"
      aria-label={`${win.heading}: ${win.lines.map((l) => `${l.label} equals ${l.text}`).join(", ")}`}
      className="overflow-hidden rounded-card border border-classpadFrame bg-classpadScreen"
      style={{ height: h * k }}
    >
      <div aria-hidden className="relative" style={{ width: SCREEN_W, height: h, transform: `scale(${k})`, transformOrigin: "top left" }}>
        <span className="absolute" style={{ left: 15, top: 8 }}>
          <SkinText role="menu">{win.heading}</SkinText>
        </span>
        {win.subtitle && (
          <span className="absolute" style={{ left: 15, top: 28 }}>
            <SkinText role="menu">{win.subtitle}</SkinText>
          </span>
        )}
        {win.lines.map((l, i) => (
          <div key={`${l.label}${i}`} className="absolute whitespace-nowrap" style={{ left: 14, top: 8 + head * 20 + i * ROW, height: ROW }}>
            <span className="absolute" style={{ left: 0, top: 0 }}>
              <Lab text={l.label} />
            </span>
            <span className="absolute" style={{ left: 85, top: 0 }}>
              <SkinText role="key">{`=${l.text}`}</SkinText>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
