// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
"use client";
import type { ReactNode } from "react";

import { cn } from "@/shared/lib/utils";
import { KeyGlyph, PanelGlyph, type KeyGlyphId, type PanelIcon } from "../skin/body-glyphs";
import { KEYPAD, keyHint, type Act, type KeyDef } from "./key-data";

/**
 * Everything outside the touch screen that can be pressed: the seven panel buttons under the screen, and the key
 * panel (the two key pairs, the cursor pad and the keypad). Drawn in the same graphite family as the /cas keypad,
 * in page pixels; the keys keep the handheld's order and grouping.
 */
const ICONS: readonly PanelIcon[] = ["Settings", "Menu", "Main", "Resize", "Swap", "Rotate", "Esc"];

export function IconPanel({ onIcon }: { onIcon: (name: string) => void }) {
  return (
    <div className="grid grid-cols-7 pt-[6px]">
      {ICONS.map((n) => (
        <button
          key={n}
          type="button"
          aria-label={n}
          title={n === "Esc" ? "Keyboard: Esc" : undefined}
          onClick={() => onIcon(n)}
          className="flex min-w-0 flex-col items-center gap-[4px] rounded-[8px] pb-[3px] pt-[5px] text-casKeyFnText active:bg-casPad"
        >
          <span className="font-sans text-[10px] font-medium leading-none text-casKeyAlt">{n}</span>
          <PanelGlyph name={n} />
        </button>
      ))}
    </div>
  );
}

const KEY =
  "flex w-full min-w-0 items-center justify-center whitespace-nowrap rounded-[9px] font-sans font-medium leading-none shadow-[0_2px_0_theme(colors.casKeyLip)] active:translate-y-px active:shadow-[0_1px_0_theme(colors.casKeyLip)]";
const TONE = {
  fn: "bg-casKeyFn text-casKeyFnText text-[15px]",
  num: "bg-casKeyNum text-casKeyNumText text-[19px]",
  exe: "bg-casCtrl text-casCtrlText text-[15px]",
} as const;

function Key({ tone, label, hint, onPress, className, children }: { tone: keyof typeof TONE; label: string; hint?: string; onPress: () => void; className?: string; children: ReactNode }) {
  return (
    <button type="button" aria-label={label} title={hint} onClick={onPress} className={cn(KEY, TONE[tone], className)}>
      {children}
    </button>
  );
}

const GLYPHS = new Set<string>(["=", "^", "÷", "×", "−", "+"]);

function keyFace(def: KeyDef): ReactNode {
  const l = def.label;
  if (GLYPHS.has(l)) return <KeyGlyph id={l as KeyGlyphId} />;
  if (def.italic) return <span className="font-casmath text-[21px] italic leading-none">{l}</span>;
  if (l === "•") return ".";
  if (l === "(−)") return "(–)";
  return l;
}

function CursorPad({ onCursor }: { onCursor: (d: "left" | "right" | "up" | "down") => void }) {
  const arrow = (d: "left" | "right" | "up" | "down", cls: string, rot: number) => (
    <button
      type="button"
      aria-label={d}
      title={`Keyboard: ${{ up: "↑", down: "↓", left: "←", right: "→" }[d]}`}
      onClick={() => onCursor(d)}
      className={cn("absolute flex items-center justify-center text-casPadText active:bg-casPadRim", cls)}
    >
      <svg viewBox="0 0 10 10" className="h-[9px] w-[9px]" aria-hidden style={{ transform: `rotate(${rot}deg)` }}>
        <path d="M5 1.5 L9 8 H1 Z" fill="currentColor" />
      </svg>
    </button>
  );
  return (
    <div className="relative overflow-hidden rounded-[14px] border border-casPadRim bg-casPad">
      {arrow("up", "inset-x-[30%] top-0 h-1/2", 0)}
      {arrow("down", "inset-x-[30%] bottom-0 h-1/2", 180)}
      {arrow("left", "inset-y-0 left-0 w-[30%]", -90)}
      {arrow("right", "inset-y-0 right-0 w-[30%]", 90)}
    </div>
  );
}

export function Keypad({
  onKey,
  onKeyboard,
  onCursor,
  onClear,
  className,
}: {
  onKey: (a: Act) => void;
  onKeyboard: () => void;
  onCursor: (d: "left" | "right" | "up" | "down") => void;
  onClear: () => void;
  className?: string;
}) {
  const [top, ...rows] = KEYPAD;
  return (
    <div className={cn("select-none rounded-[18px] bg-casBody p-[14px]", className)}>
      <div className="grid grid-cols-[1fr_1.35fr_1fr] gap-x-[12px]">
        <div className="flex flex-col gap-y-[8px]">
          <Key tone="fn" label="Keyboard" onPress={onKeyboard} className="h-[40px] text-[13px]">
            Keyboard
          </Key>
          <Key tone="fn" label="Shift" hint="Shift isn't available yet" onPress={() => {}} className="h-[40px] text-[13px] text-casKeyAlt">
            Shift
          </Key>
        </div>
        <CursorPad onCursor={onCursor} />
        <div className="flex flex-col gap-y-[8px]">
          <Key tone="fn" label="←" hint={keyHint({ k: "back" })} onPress={() => onKey({ k: "back" })} className="h-[40px]">
            <KeyGlyph id="back" />
          </Key>
          <Key tone="fn" label="Clear" onPress={onClear} className="h-[40px] text-[13px]">
            Clear
          </Key>
        </div>
      </div>
      <div className="mt-[16px] grid grid-cols-6 gap-x-[8px]">
        {top!.map((k) => (
          <Key key={k.label} tone="fn" label={k.label} hint={keyHint(k.act)} onPress={() => onKey(k.act)} className="h-[36px]">
            {keyFace(k)}
          </Key>
        ))}
      </div>
      <div className="mt-[8px] grid grid-cols-[1fr_1.45fr_1.45fr_1.45fr_1fr] gap-x-[8px] gap-y-[6px]">
        {rows.flatMap((row, r) =>
          row.map((k, c) => {
            const side = c === 0 || c === row.length - 1;
            const tone = k.act.k === "exe" ? "exe" : side && k.label !== "EXE" ? "fn" : "num";
            return (
              <Key key={`${r}-${c}`} tone={tone} label={k.label} hint={keyHint(k.act)} onPress={() => onKey(k.act)} className={cn("h-[40px]", k.label === "EXP" && "text-[15px]")}>
                {keyFace(k)}
              </Key>
            );
          }),
        )}
      </div>
    </div>
  );
}
