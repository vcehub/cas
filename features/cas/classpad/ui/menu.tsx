// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
"use client";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { classpadColors as C } from "@/shared/lib/tokens";
import { MENU_H, SCREEN_H, SCREEN_W } from "../skin/metrics";
import { SkinText } from "../skin/SkinText";
import type { MenuNode } from "./menu-tree";

/** Row height, border and rule, in screen units. */
export const ROW_H = 24;
const RULE_H = 1;

/** A highlighted row: a bevelled pale-blue button, light rings on the top and left, darker on the bottom and right. */
export const selStyle: CSSProperties = {
  background: C.classpadSel,
  boxShadow: [
    `inset 1px 1px 0 0 ${C.classpadSelEdge}`,
    `inset -1px -1px 0 0 ${C.classpadSelDark}`,
    `inset 0 2px 0 0 ${C.classpadSelShine}`,
    `inset 2px 3px 0 0 ${C.classpadSelL1}`,
    `inset -2px -2px 0 0 ${C.classpadSelR1}`,
    `inset 3px 4px 0 0 ${C.classpadSelGlow}`,
    `inset -3px -3px 0 0 ${C.classpadSelR2}`,
    `inset 4px 5px 0 0 ${C.classpadSelL3}`,
    `inset -4px -4px 0 0 ${C.classpadSelR3}`,
  ].join(","),
};

/** The flyout arrow: a small triangle, with a pale shadow under it, centred on its row. */
const ARROW_ROWS = [1, 2, 3, 4, 5, 4, 3, 2, 1];
const Arrow = ({ colour }: { colour: string }) => (
  <svg width="5" height="11" viewBox="0 0 5 11" className="absolute" style={{ right: 4, top: "50%", marginTop: -5.5 }} shapeRendering="crispEdges" aria-hidden>
    {[2, 1].map((d) => ARROW_ROWS.map((w, i) => <rect key={`s${d}-${i}`} x="0" y={i + d} width={w} height="1" fill={C.classpadField} />))}
    {ARROW_ROWS.map((w, i) => <rect key={i} x="0" y={i} width={w} height="1" fill={colour} />)}
  </svg>
);

/** The pale pair of bands along the top of every menu, with their rounded corners. */
const TOP_BANDS = [
  `linear-gradient(${C.classpadField},${C.classpadField}) 0 1px / 3px 1px no-repeat`,
  `linear-gradient(${C.classpadField},${C.classpadField}) 100% 1px / 3px 1px no-repeat`,
  `linear-gradient(${C.classpadField},${C.classpadField}) 0 2px / 2px 1px no-repeat`,
  `linear-gradient(${C.classpadField},${C.classpadField}) 100% 2px / 2px 1px no-repeat`,
  `linear-gradient(to bottom, ${C.classpadField} 0 1px, ${C.classpadScreen} 1px 2px, ${C.classpadKeyHalf} 2px 3px, ${C.classpadKeyLo} 3px 4px, ${C.classpadKeyHalf} 4px 5px, ${C.classpadScreen} 5px)`,
].join(",");

/** The soft shadow under and beside a menu: a row each below (shorter at the left by its depth) and a column each to the right. */
const SHADOW_BOTTOM = [C.classpadShadow, C.classpadShadowMid, C.classpadKeyHi] as const;
const SHADOW_RIGHT = [C.classpadKeyHi, C.classpadKeyLo] as const;

type Anchor = { left: number; right: number; rowTop: number };
type Disabled = (path: string[]) => boolean;

function Panel({
  nodes,
  fixed,
  anchor,
  path,
  trail,
  disabled,
  current,
  hot,
  onTrail,
  onPick,
}: {
  nodes: MenuNode[];
  current?: string;
  /** The row the computer keyboard has highlighted in this panel, when it is the deepest one open. */
  hot?: number[] | null;
  fixed?: { left: number; top: number };
  anchor?: Anchor;
  path: string[];
  trail: number[];
  disabled: Disabled;
  onTrail: (t: number[]) => void;
  onPick: (path: string[]) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [rect, setRect] = useState<{ left: number; top: number; w: number; h: number } | null>(null);
  const hasArrow = nodes.some((n) => n.s);
  // a long list (Financial has 26 rows) is cut to the screen and scrolls
  const maxH = SCREEN_H - MENU_H - 8;
  const height = Math.min(nodes.length * ROW_H + nodes.filter((n) => n.sep).length * RULE_H + 2, maxH);
  const fl = fixed?.left;
  const ft = fixed?.top;
  const al = anchor?.left;
  const ar = anchor?.right;
  const at = anchor?.rowTop;

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const w = el.offsetWidth;
    let left: number;
    let top: number;
    if (fl !== undefined && ft !== undefined) {
      left = fl;
      top = ft;
    } else {
      top = Math.min(at ?? 0, SCREEN_H - 3 - height);
      // Open to the right if it fits; else to the left; else flush with the screen's right edge.
      if ((ar ?? 0) - 2 + w <= SCREEN_W - 2) left = (ar ?? 0) - 2;
      else if ((al ?? 0) - 5 - w >= 2) left = (al ?? 0) - 5 - w;
      else left = SCREEN_W - 5 - w;
    }
    setRect({ left, top, w, h: height });
  }, [fl, ft, al, ar, at, height, nodes]);

  const open = trail[0];
  const hotIdx = hot && hot.length === path.length + 1 ? hot[hot.length - 1] : undefined;
  // keep the highlighted row inside a long list's window
  useLayoutEffect(() => {
    const sc = box.current?.firstElementChild as HTMLElement | null;
    const row = hotIdx !== undefined ? (sc?.children[hotIdx] as HTMLElement | undefined) : undefined;
    if (!sc || !row) return;
    if (row.offsetTop < sc.scrollTop) sc.scrollTop = row.offsetTop;
    else if (row.offsetTop + row.offsetHeight > sc.scrollTop + sc.clientHeight) sc.scrollTop = row.offsetTop + row.offsetHeight - sc.clientHeight;
  }, [hotIdx]);
  const rows = nodes.map((n, i) => {
    const off = disabled([...path, n.l]);
    const hl = open === i || hotIdx === i || (open === undefined && hotIdx === undefined && current !== undefined && path.length === 0 && n.l === current);
    return (
      <div key={i}>
        <button
          type="button"
          disabled={off}
          onClick={() => {
            if (n.s) onTrail([i]);
            else onPick([...path, n.l]);
          }}
          className="relative flex w-full items-center text-left"
          style={{ height: ROW_H, paddingLeft: n.check !== undefined ? 25 : 5, paddingRight: hasArrow ? 37 : 26, ...(hl ? selStyle : {}) }}
        >
          {n.check !== undefined && (
            <span className="absolute inline-flex items-center justify-center bg-classpadScreen" style={{ left: 5, top: "50%", marginTop: -7, width: 14, height: 14, border: `1px solid ${C.classpadFrame}` }}>
              {n.check && (
                <svg width="10" height="10" viewBox="0 0 12 12" aria-hidden className="stroke-classpadInk" fill="none" strokeWidth="2">
                  <path d="M1 6 L5 10 L11 1" />
                </svg>
              )}
            </span>
          )}
          <SkinText role="menu" colour={off ? "text-classpadField" : hl ? "text-classpadInk" : "text-classpadUiInk"} shadow={!off && !hl}>{n.l}</SkinText>
          {n.s && <Arrow colour={hl ? C.classpadInk : C.classpadUiInk} />}
        </button>
        {n.sep && <div style={{ height: RULE_H, background: C.classpadSep }} />}
      </div>
    );
  });

  // The flyout of the open row.
  const openNode = open !== undefined ? nodes[open] : undefined;
  let flyTop = 0;
  if (open !== undefined && rect) {
    flyTop = rect.top + 1;
    for (let i = 0; i < open; i++) flyTop += ROW_H + (nodes[i]!.sep ? RULE_H : 0);
  }

  return (
    <>
      <div
        ref={box}
        data-menu-panel=""
        className="absolute z-20"
        style={{
          left: rect?.left ?? fixed?.left ?? 0,
          top: rect?.top ?? fixed?.top ?? 0,
          width: "max-content",
          visibility: rect ? "visible" : "hidden",
        }}
      >
        <div style={{ border: `1px solid ${C.classpadFrame}`, background: `${TOP_BANDS}, ${C.classpadScreen}`, maxHeight: maxH, overflowY: "auto", scrollbarWidth: "none" }}>{rows}</div>
        {SHADOW_BOTTOM.map((c, i) => (
          <div key={`b${i}`} className="absolute" style={{ left: i + 1, right: -1, top: "100%", height: 1, marginTop: i, background: c }} />
        ))}
        {SHADOW_RIGHT.map((c, i) => (
          <div key={`r${i}`} className="absolute" style={{ left: "100%", marginLeft: i, top: 1, bottom: -3, width: 1, background: c }} />
        ))}
      </div>
      {openNode?.s && rect && (
        <Panel
          nodes={openNode.s}
          anchor={{ left: rect.left, right: rect.left + rect.w, rowTop: flyTop - 1 }}
          path={[...path, openNode.l]}
          trail={trail.slice(1)}
          hot={hot}
          disabled={disabled}
          onTrail={(t) => onTrail([open!, ...t])}
          onPick={onPick}
        />
      )}
    </>
  );
}

/**
 * A drop-down menu under its title, with flyout submenus. Tapping a row with
 * an arrow opens its flyout; a plain row picks it; a tap anywhere else closes.
 */
export function DropMenu({
  nodes,
  left,
  top = MENU_H,
  disabled = () => false,
  current,
  onPick,
  onClose,
}: {
  nodes: MenuNode[];
  /** A row drawn highlighted when the menu opens (the one last chosen). */
  current?: string;
  left: number;
  top?: number;
  disabled?: Disabled;
  onPick: (path: string[]) => void;
  onClose: () => void;
}) {
  const [clicked, setClicked] = useState<number[]>([]);
  // The computer keyboard's highlight: a row index per open level, the last being the lit row.
  const [kb, setKb] = useState<number[] | null>(null);
  const trail = kb ? kb.slice(0, -1) : clicked;
  const latest = useRef({ nodes, kb, clicked, current, disabled, onPick, onClose });
  latest.current = { nodes, kb, clicked, current, disabled, onPick, onClose };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (!["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Enter", "Escape"].includes(e.key)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      const { nodes: root, kb: k, clicked: c, current: cur, disabled: off, onPick: pick, onClose: close } = latest.current;
      // the nodes and labels along the highlighted path
      const walk = (path: number[]) => {
        const labels: string[] = [];
        let level: MenuNode[] = root;
        let node: MenuNode | undefined;
        for (const i of path) {
          node = level[i];
          if (!node) return null;
          labels.push(node.l);
          level = node.s ?? [];
        }
        return { node, labels, level };
      };
      const enabled = (level: MenuNode[], labels: string[], i: number) => !off([...labels, level[i]!.l]);
      const first = (level: MenuNode[], labels: string[]) => level.findIndex((_, i) => enabled(level, labels, i));
      if (e.key === "Escape") {
        if (k && k.length > 1) setKb(k.slice(0, -1));
        else close();
        return;
      }
      if (e.key === "ArrowUp" || e.key === "ArrowDown") {
        const parent = k ? k.slice(0, -1) : [];
        const w = walk(parent) ?? { labels: [] as string[], level: root };
        const level = parent.length ? w.level : root;
        const labels = w.labels;
        const at = k ? k[k.length - 1]! : (c[0] ?? root.findIndex((n) => n.l === cur));
        const step = e.key === "ArrowDown" ? 1 : -1;
        let i = at;
        for (let n = 0; n < level.length; n++) {
          i += step;
          if (i < 0 || i >= level.length) {
            i = at;
            break;
          }
          if (enabled(level, labels, i)) break;
        }
        if (i < 0) i = first(level, labels);
        if (i >= 0 && i < level.length && enabled(level, labels, i)) setKb([...parent, i]);
        return;
      }
      if (!k) {
        // nothing lit yet: any of these lights the first row
        const f = first(root, []);
        if (f >= 0) setKb([f]);
        return;
      }
      const here = walk(k);
      if (!here?.node) return;
      if (e.key === "ArrowLeft") {
        if (k.length > 1) setKb(k.slice(0, -1));
        return;
      }
      // Right and Enter: open a flyout, or (Enter) pick the row
      if (here.node.s?.length) {
        const f = first(here.node.s, here.labels);
        if (f >= 0) setKb([...k, f]);
      } else if (e.key === "Enter" && !off(here.labels)) pick(here.labels);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);
  return (
    <>
      <div className="absolute inset-0 z-10" onPointerDown={onClose} data-menu-backdrop />
      <Panel
        nodes={nodes}
        current={current}
        fixed={{ left, top }}
        path={[]}
        trail={trail}
        hot={kb}
        disabled={disabled}
        onTrail={(t) => {
          setKb(null);
          setClicked(t);
        }}
        onPick={onPick}
      />
    </>
  );
}
