// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
"use client";
import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { classpadColors as C } from "@/shared/lib/tokens";
import { CopyPastePair } from "../skin/icons/chrome";
import { SkinText } from "../skin/SkinText";
import { DEFAULT_FORMAT } from "../state/graph-doc";
import { RTYPES, type SeqDoc, type SeqName, type SeqTable } from "../state/sequence-doc";
import { CANVAS_W, fmtCoord, fmtTick } from "./graph-core";
import { axisPos, CURVE_COLOURS, drawGraph, type CurveData, type Overlay } from "./graph-draw";
import { linkPoint, mapperFor, seriesOf, toVWin, tracePoint, webOf } from "./sequence-graph";

const frame = `1px solid ${C.classpadFrame}`;
const SUB: CSSProperties = { position: "relative", top: 5, display: "inline-block" };

/** What the pointer shows, if anything: the trace or link point, or the cobweb's current end. */
export type Pointer = { x: number; y: number; seq?: SeqName; n?: number };

export function graphPointer(d: SeqDoc, table: SeqTable | null): Pointer | null {
  if (d.graph === "cobweb") {
    const w = webOf(d, d.web);
    const p = w?.pts[w.pts.length - 1];
    return p ? { x: p[0], y: p[1] } : null;
  }
  if (d.tr && d.focus === "graph") {
    const p = tracePoint(d, d.tr.seq, d.tr.n);
    if (p) return { x: p[0], y: p[1], seq: d.tr.seq, n: d.tr.n };
  }
  if (d.link) {
    const l = linkPoint(table, d.sel);
    if (l) return { x: l.n, y: l.y, seq: l.seq, n: l.n };
  }
  return null;
}

/** a with its subscript n: the readout's label for a term. */
function TermName({ name }: { name: string }) {
  return (
    <span className="inline-flex">
      <SkinText role="menu" colour="text-classpadInk">{name}</SkinText>
      <span style={SUB}><SkinText role="mathsmall" colour="text-classpadInk">n</SkinText></span>
    </span>
  );
}

export function SequenceGraphPane({
  doc, table, top, height, ring, onFocus, label,
}: {
  doc: SeqDoc;
  table: SeqTable | null;
  top: number;
  height: number;
  ring: CSSProperties;
  onFocus: () => void;
  /** The cobweb's formula, drawn at the top left in the first line's colour. */
  label: ReactNode;
}) {
  const h = Math.max(60, height - 24);
  const canvas = useRef<HTMLCanvasElement>(null);
  const m = mapperFor(doc.win, h);
  const ptr = graphPointer(doc, table);
  const web = doc.graph === "cobweb" ? webOf(doc, doc.web) : null;
  const series = doc.graph === "cobweb" ? [] : seriesOf(doc);

  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    const win = toVWin(doc.win);
    const curves: CurveData[] = [];
    const dots: NonNullable<Overlay["tablePoints"]> = [];
    if (doc.graph === "cobweb") {
      const w = webOf(doc, doc.web);
      if (w) {
        const xs: number[] = [];
        const ys: number[] = [];
        for (let x = 0; x < CANVAS_W; x++) {
          const u = m.ux(x);
          xs.push(u);
          ys.push(w.f(u));
        }
        curves.push({ i: 0, colour: 0, style: 0, kind: "y", rel: "=", cols: { xs, ys } });
      }
    } else {
      for (const s of series) {
        if (doc.graph === "connect") curves.push({ i: s.colour, colour: s.colour, style: 0, kind: "param", rel: "=", pts: s.pts });
        for (const [x, y] of s.pts) dots.push({ x, y, colour: s.colour });
      }
    }
    drawGraph(ctx, win, h, { ...DEFAULT_FORMAT, grid: doc.graph === "cobweb" ? "Line" : "Off" }, curves, [], { tablePoints: dots, pointer: ptr ? { x: ptr.x, y: ptr.y } : undefined });
    if (web) {
      // the line y = x and the web itself, thin, over the curve
      ctx.lineWidth = 1;
      ctx.strokeStyle = C.classpadInk;
      ctx.beginPath();
      ctx.moveTo(m.px(doc.win.xmin) + 0.5, m.py(doc.win.xmin) + 0.5);
      ctx.lineTo(m.px(doc.win.xmax) + 0.5, m.py(doc.win.xmax) + 0.5);
      ctx.stroke();
      ctx.strokeStyle = CURVE_COLOURS[3]!;
      ctx.beginPath();
      web.pts.forEach(([x, y], k) => (k ? ctx.lineTo(m.px(x) + 0.5, m.py(y) + 0.5) : ctx.moveTo(m.px(x) + 0.5, m.py(y) + 0.5)));
      ctx.stroke();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc.win, doc.graph, doc.web, doc.tr, doc.link, doc.sel, doc.start, doc.end, doc.made, doc.rec, doc.exp, doc.rtype, doc.tab, doc.focus, h, ptr?.x, ptr?.y]);

  // tick labels beside the ticks
  const { ax, ay, onX, onY } = axisPos(m);
  const labels: ReactNode[] = [];
  const gx = doc.win.xscl > 0 ? doc.win.xscl : 1;
  const gy = doc.win.yscl > 0 ? doc.win.yscl : 1;
  const k0 = Math.ceil(m.ux(0) / gx);
  const k1 = Math.floor(m.ux(m.w - 1) / gx);
  for (let k = k0; k <= k1 && k - k0 < 60; k++) {
    if (k === 0 && onX && onY) continue;
    labels.push(<span key={`x${k}`} className="absolute flex items-center justify-center" style={{ left: Math.round(m.px(k * gx)) - 15, top: ay + 2, width: 30, height: 12 }}><SkinText role="keysmall" colour="text-classpadInk">{fmtTick(k * gx)}</SkinText></span>);
  }
  const j0 = Math.ceil(m.uy(h - 1) / gy);
  const j1 = Math.floor(m.uy(0) / gy);
  for (let j = j0; j <= j1 && j - j0 < 60; j++) {
    if (j === 0) continue;
    labels.push(<span key={`y${j}`} className={`absolute flex items-center ${ax < 36 ? "justify-start" : "justify-end"}`} style={{ left: ax < 36 ? ax + 4 : ax - 36, top: Math.round(m.py(j * gy)) - 6, width: 32, height: 12 }}><SkinText role="keysmall" colour="text-classpadInk">{fmtTick(j * gy)}</SkinText></span>);
  }

  const readout =
    doc.graph === "cobweb" ? (
      ptr ? (
        <>
          <span className="absolute flex items-center whitespace-nowrap" style={{ left: 4, top: h - 21, height: 21 }}><SkinText role="key" colour="text-classpadInk">{`xc=${fmtCoord(ptr.x)}`}</SkinText></span>
          <span className="absolute flex items-center whitespace-nowrap" style={{ left: 164, top: h - 21, height: 21 }}><SkinText role="key" colour="text-classpadInk">{`yc=${fmtCoord(ptr.y)}`}</SkinText></span>
        </>
      ) : null
    ) : ptr?.seq ? (
      <>
        <span className="absolute flex items-center whitespace-nowrap" style={{ left: 4, top: h - 21, height: 21 }}><SkinText role="key" colour="text-classpadInk">{`n=${ptr.n}`}</SkinText></span>
        <span className="absolute inline-flex items-center whitespace-nowrap" style={{ left: 164, top: h - 21, height: 21 }}>
          <TermName name={ptr.seq} />
          <SkinText role="key" colour="text-classpadInk">{`=${fmtCoord(ptr.y)}`}</SkinText>
        </span>
      </>
    ) : null;

  return (
    <div data-pane="graph" data-graph={doc.graph} className="absolute bg-classpadScreen" style={{ left: 3, top, width: 314, height, border: frame, ...ring }} onPointerDown={onFocus}>
      <div className="absolute overflow-hidden" style={{ left: 0, top: 0, width: CANVAS_W, height: h }}>
        <canvas ref={canvas} width={CANVAS_W} height={h} style={{ width: CANVAS_W, height: h, imageRendering: "pixelated" }} />
        {labels}
        {doc.graph === "cobweb" && (
          <span className="absolute whitespace-nowrap" style={{ left: 4, top: 2 }}>{label}</span>
        )}
        {readout}
      </div>
      <div className="absolute" style={{ left: 0, top: h, width: "100%", height: 1, background: C.classpadFrame }} />
      <div className="absolute" style={{ left: 0, top: h + 1, width: 312, height: 21 }}>
        <span className="absolute" style={{ right: 0, top: 0 }}>
          <CopyPastePair />
        </span>
      </div>
    </div>
  );
}

/** The recursion's formula for the cobweb label: a(n+1) = expression. */
export const webLabelText = (d: SeqDoc, nm: SeqName): string => `[${nm}:${RTYPES[d.rtype]!.order}]=${d.rec[["a", "b", "c"].indexOf(nm)]!.expr}`;
