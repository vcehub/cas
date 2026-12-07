// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 the Axiom contributors (https://github.com/notnooob/axiom), from which this file was taken.
// Changes Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { cn } from "@/shared/lib/utils";
import { MathView } from "../math/render";
import type { Row } from "../math/tree";
import type { ListsPage, ListsSel } from "../state/document";
import { blockCells, cellLine, COLS, displayRow, fillRange, heightOf, letter, rowsUsed, styleAt, textAt, widthOf } from "./sheet";

/** Maths two or more lines tall (a fraction, a matrix …) is drawn smaller in a cell so it fits the row; the cell line shows it full size. */
const tall = (row: Row) => /"t":"(frac|matrix|piecewise|system|integral|bigop|limit|deriv)"/.test(JSON.stringify(row));

/**
 * A cell's maths, shrunk to fit the cell's width and height so nothing is ever clipped
 * (a transform, so its own size, which offsetWidth reads, stays the natural one to measure).
 */
function Fit({ children, right, className }: { children: ReactNode; right: boolean; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [k, setK] = useState(1);
  useLayoutEffect(() => {
    const el = ref.current;
    const cell = el?.parentElement;
    if (!el || !cell) return;
    const fit = () => {
      const s = getComputedStyle(cell);
      const w = cell.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight);
      setK(Math.min(1, w / (el.offsetWidth || 1), cell.clientHeight / (el.offsetHeight || 1)));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    ro.observe(cell);
    return () => ro.disconnect();
  }, []);
  // The right padding is room for an italic last letter's slant, so it counts as width.
  return (
    <span ref={ref} style={{ transform: k < 1 ? `scale(${k})` : undefined }} className={cn("shrink-0 pr-[0.15em]", right ? "origin-right" : "origin-left", className)}>
      {children}
    </span>
  );
}

/**
 * The spreadsheet as the handheld draws it: column letters with the list
 * names under them, the ◆ formula row, then numbered rows, the selected cell
 * outlined (filled while it's being edited).
 */
export function ListsApp({
  page,
  onSelect,
}: {
  page: ListsPage;
  /** A cell clicked, or (with block) the far corner of cells dragged across from sel. */
  onSelect: (sel: ListsSel, block?: ListsSel) => void;
}) {
  // A drag across the values: the cell it started on, while the button is down.
  const dragFrom = useRef<ListsSel | null>(null);
  useEffect(() => {
    const up = () => (dragFrom.current = null);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, []);
  const box = useRef<HTMLDivElement>(null);
  const rows = Math.max(rowsUsed(page) + 12, page.sel.row + 6, 24);
  // How far the spreadsheet can still scroll each way, for the cell line's ◄ ► (greyed at either end).
  const [ends, setEnds] = useState({ left: true, right: false });
  // Where a ◄ ► scroll is heading, so presses in quick succession each move a further column.
  const heading = useRef<number | null>(null);
  const measure = () => {
    const el = box.current;
    if (!el) return;
    if (heading.current !== null && Math.abs(el.scrollLeft - heading.current) < 2) heading.current = null;
    setEnds({ left: el.scrollLeft <= 1, right: el.scrollLeft + el.clientWidth >= el.scrollWidth - 1 });
  };
  useLayoutEffect(measure, []);
  /** ◄ ►: the spreadsheet a column to the left or right, landing on a column's edge; the selection stays where it is. */
  const scrollColumns = (dir: -1 | 1) => {
    const el = box.current;
    const width = el?.querySelector<HTMLElement>("[data-colhead]")?.offsetWidth;
    if (!el || !width) return;
    const from = heading.current ?? el.scrollLeft;
    const to = Math.min(el.scrollWidth - el.clientWidth, Math.max(0, (Math.round(from / width) + dir) * width));
    heading.current = to;
    el.scrollTo({ left: to, behavior: "smooth" });
  };
  useLayoutEffect(() => {
    box.current?.querySelector("[data-sel]")?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [page.sel.row, page.sel.col]);

  const cell = (row: number, col: number) => {
    const on = page.sel.row === row && page.sel.col === col;
    // Move Column's line: the gap the column will go into, at this column's left edge.
    const gap = page.mode?.kind === "move" && page.mode.to === col;
    // Fill and Select Formula Range both mark the cells they cover with a dotted outline.
    const filling = (page.mode?.kind === "fill" || page.mode?.kind === "range") && fill.has(`${row}:${col}`);
    const style = styleAt(page, row, col);
    // A row or column picked with Actions ▸ Select is shaded, as the handheld marks it.
    // So is a block of cells dragged across or grown with shift and the arrows.
    const picked = (page.pick === "col" ? col === page.sel.col : page.pick === "row" && row === page.sel.row) || block.has(`${row}:${col}`);
    const editing = on && page.edit;
    // Text (a result's name, a category) reads as words on the left, as the handheld shows it.
    const text = editing ? null : textAt(page, row, col);
    const isFormula = row >= 2 && !text && (page.cols[col]?.cells[row - 2] ?? "").startsWith("=");
    return (
      <div
        key={col}
        {...(on ? { "data-sel": true } : {})}
        onMouseDown={(e) => e.preventDefault()}
        // A press picks the cell; dragging on across the values picks the block between, as on the handheld.
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          dragFrom.current = row >= 2 ? { row, col } : null;
          onSelect({ row, col });
        }}
        onPointerEnter={(e) => {
          const from = dragFrom.current;
          if (!from || !(e.buttons & 1)) return;
          const to = { row: Math.max(2, row), col };
          onSelect(from, to.row === from.row && to.col === from.col ? undefined : to);
        }}
        style={{ width: `${widthOf(page, col)}cqw`, height: `${heightOf(page, row)}cqw`, background: style?.fill, color: style?.text }}
        className={cn(
          "relative flex shrink-0 items-center overflow-hidden whitespace-nowrap border-b border-r border-casRule px-[1cqw]",
          gap && "border-l-[0.7cqw] border-l-casSelect",
          filling && !on && "outline-dotted outline-[length:0.4cqw] outline-offset-[-0.4cqw] outline-casSelect",
          row >= 2 && text === null ? "justify-end" : "justify-start",
          row === 1 && "bg-casTab",
          on && !editing && "outline outline-[length:0.5cqw] outline-offset-[-0.5cqw] outline-casInk",
          (editing || picked) && "bg-casSelectSoft",
          isFormula && !on && "text-casF1",
        )}
      >
        {/* Each cell's contents as maths, as the handheld draws them (log typed shows as log₁₀ once entered). */}
        {text !== null ? (
          <span className="truncate">{text}</span>
        ) : (
          <Fit right={row >= 2} className={cn(tall(editing ? page.edit!.row : displayRow(page, row, col)) && "text-[0.62em]")}>
            {editing ? <MathView row={page.edit!.row} cursor={page.edit!.cursor} className="font-casmath" /> : <MathView row={displayRow(page, row, col)} className="font-casmath" />}
          </Fit>
        )}
      </div>
    );
  };

  const fill = new Set(fillRange(page).map((c) => `${c.row}:${c.col}`));
  const block = new Set(blockCells(page).map((c) => `${c.row}:${c.col}`));
  const line = cellLine(page);
  return (
    <div className="absolute inset-0 flex flex-col bg-casScreen font-casui text-[4cqw] text-casInk">
    {/* Scroll padding the size of the sticky header row and row numbers, so bringing a cell into view
        never leaves it under them (going back to column A, or up to the formula row, left both hidden). */}
    <div ref={box} onScroll={measure} onWheel={() => (heading.current = null)} className="relative isolate min-h-0 flex-1 scroll-pt-[6.4cqw] scroll-pl-[8cqw] overflow-auto [scrollbar-width:thin]">
      <div className="w-max">
        <div className="sticky top-0 z-10 flex bg-casRowAlt">
          <div className="sticky left-0 z-10 h-[6.4cqw] w-[8cqw] shrink-0 border-b border-r border-casRule bg-casRowAlt" />
          {Array.from({ length: COLS }, (_, c) => {
            const name = page.cols[c]?.name;
            const on = page.sel.row === 0 && page.sel.col === c;
            return (
              <div
                key={c}
                data-colhead
                {...(on ? { "data-sel": true } : {})}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => onSelect({ row: 0, col: c })}
                style={{ width: `${widthOf(page, c)}cqw` }}
                className={cn(
                  "flex h-[6.4cqw] shrink-0 items-center gap-[1.4cqw] border-b border-r border-casRule px-[1cqw]",
                  page.mode?.kind === "move" && page.mode.to === c && "border-l-[0.7cqw] border-l-casSelect",
                  on && "outline outline-[length:0.5cqw] outline-offset-[-0.5cqw] outline-casInk",
                  ((on && page.edit) || (page.pick === "col" && page.sel.col === c)) && "bg-casSelectSoft",
                )}
              >
                <span className="text-casLabel">{letter(c)}</span>
                {on && page.edit ? (
                  <MathView row={page.edit.row} cursor={page.edit.cursor} />
                ) : (
                  <span className="truncate font-semibold">{name}</span>
                )}
              </div>
            );
          })}
        </div>
        {Array.from({ length: rows - 1 }, (_, i) => i + 1).map((row) => (
          <div key={row} className="flex">
            <div
              style={{ height: `${heightOf(page, row)}cqw` }}
              className={cn(
                "sticky left-0 z-[5] flex w-[8cqw] shrink-0 items-center justify-center border-b border-r border-casRule bg-casRowAlt text-[0.85em] text-casLabel",
                page.mode?.kind === "rowsize" && page.sel.row === row && "bg-casSelectSoft",
              )}
            >
              {row === 1 ? "◆" : row - 1}
            </div>
            {Array.from({ length: COLS }, (_, c) => cell(row, c))}
          </div>
        ))}
      </div>
    </div>
      {/*
        The cell line, as on the handheld: the selected cell's reference and what it holds in full (a formula
        as typed, not its value), in larger maths. It grows to fit whatever is in the cell, a template's
        subscripts included, and mirrors the cell while it's being edited.
      */}
      <div className="flex min-h-[8cqw] shrink-0 items-center border-t-[0.3cqw] border-casRule bg-casTab" aria-label={`Cell ${line.ref}`}>
        <div className="w-[8cqw] shrink-0 self-stretch border-r border-casRule bg-casRowAlt text-center font-casmath italic leading-[8cqw] text-casLabel">{line.ref}</div>
        <div className="min-w-0 flex-1 overflow-x-auto px-[1.4cqw] py-[0.8cqw] text-[1.15em] [scrollbar-width:none]">
          {/* The cursor shows only while the cell is being edited, wherever it is in the cell. */}
          {page.edit ? <MathView row={page.edit.row} cursor={page.edit.cursor} className="font-casmath" /> : <MathView row={line.row} className="font-casmath" />}
        </div>
        {/* ◄ ► at the right end, as on the handheld: they scroll the spreadsheet a column left or right, to reach more columns. */}
        {(["left", "right"] as const).map((dir) => (
          <button
            key={dir}
            type="button"
            tabIndex={-1}
            disabled={ends[dir]}
            aria-label={dir === "left" ? "Scroll the columns left" : "Scroll the columns right"}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => scrollColumns(dir === "left" ? -1 : 1)}
            className="flex w-[6cqw] shrink-0 items-center justify-center self-stretch border-l border-casRule text-[0.8em] text-casInk hover:bg-casRule disabled:text-casDim disabled:hover:bg-transparent focus-visible:outline-none"
          >
            {dir === "left" ? "◄" : "►"}
          </button>
        ))}
      </div>
    </div>
  );
}
