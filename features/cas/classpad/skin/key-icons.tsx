// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
import type { ReactNode } from "react";

/**
 * Key icons for the two-dimensional template keys, drawn on a 49x33 cell.
 * One family: every line is the same weight, an outlined box is an empty slot
 * and a tinted box is the slot the cursor lands in.
 */
export type IconId =
  | "frac" | "sqrt" | "pow" | "exp" | "logbase" | "nroot" | "abs" | "log10" | "dms" | "sys"
  | "diff" | "nderiv" | "integral" | "limit" | "mat12" | "mat21" | "mat22" | "sum" | "prod"
  | "piece" | "fourier" | "ifourier" | "laplace" | "ilaplace" | "gamma" | "delta" | "delta2"
  | "heaviside" | "copy" | "paste" | "back" | "undo" | "shift" | "gearcap";

const SW = 1.3;
/** The stroke of the keys that act (back, copy, paste, shift), as against the template keys. */
const ACTION = { fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinejoin: "round", strokeLinecap: "round" } as const;
const Fill = ({ x, y, w, h }: { x: number; y: number; w: number; h: number }) => <rect x={x} y={y} width={w} height={h} rx={1.5} fill="currentColor" fillOpacity={0.38} />;
const Box = ({ x, y, w, h }: { x: number; y: number; w: number; h: number }) => (
  <rect x={x + 0.5} y={y + 0.5} width={w - 1} height={h - 1} rx={1.5} fill="none" stroke="currentColor" strokeOpacity={0.55} strokeWidth={1.1} />
);
const Line = ({ d }: { d: string; w?: number }) => <path d={d} fill="none" stroke="currentColor" strokeWidth={SW} strokeLinejoin="round" strokeLinecap="round" />;
const T = ({ x, y, s = 14, children, i = false, b = false, a = "start" }: { x: number; y: number; s?: number; children: ReactNode; i?: boolean; b?: boolean; a?: "start" | "middle" | "end" }) => (
  <text x={x} y={y} fontSize={s} textAnchor={a} fontStyle={i ? "italic" : "normal"} fontWeight={b ? 700 : 400} fill="currentColor" className="font-casmath">
    {children}
  </text>
);

const ICONS: Record<IconId, ReactNode> = {
  frac: (
    <>
      <Fill x={15} y={6} w={19} h={7} />
      <Line d="M11 16.5 H38" />
      <Box x={15} y={20} w={19} h={7} />
    </>
  ),
  sqrt: (
    <>
      <Line d="M9 17 L12 17 L17 26 L21 7 H40" />
      <Fill x={23} y={10} w={14} h={11} />
    </>
  ),
  pow: (
    <>
      <Box x={13} y={11} w={13} h={14} />
      <Fill x={28} y={6} w={7} h={7} />
    </>
  ),
  exp: (
    <>
      <T x={12} y={25} s={22} i b>e</T>
      <Fill x={30} y={7} w={8} h={8} />
    </>
  ),
  logbase: (
    <>
      <T x={4} y={22} s={17}>log</T>
      <Fill x={29} y={22} w={6} h={6} />
      <Box x={36} y={9} w={10} h={15} />
    </>
  ),
  nroot: (
    <>
      <Fill x={7} y={5} w={7} h={7} />
      <Line d="M12 18 L15 18 L19 26 L23 9 H41" />
      <Box x={26} y={12} w={14} h={11} />
    </>
  ),
  abs: (
    <>
      <Line d="M11 6 V27 M38 6 V27" />
      <Fill x={16} y={9} w={17} h={15} />
    </>
  ),
  log10: (
    <>
      <T x={1} y={21} s={14}>log</T>
      <T x={22} y={26} s={9}>10</T>
      <Line d="M34 7 Q30 16 34 26 M46 7 Q50 16 46 26" w={1} />
      <Fill x={36} y={10} w={8} h={14} />
    </>
  ),
  dms: (
    <>
      <Fill x={7} y={10} w={10} h={14} />
      <Box x={19} y={10} w={10} h={14} />
      <Box x={31} y={10} w={10} h={14} />
    </>
  ),
  sys: (
    <>
      <Line d="M18 5 Q12 5 12 10 V13 Q12 16.5 9 16.5 Q12 16.5 12 20 V23 Q12 28 18 28" />
      <Fill x={21} y={6} w={18} h={9} />
      <Box x={21} y={18} w={18} h={9} />
    </>
  ),
  piece: (
    <>
      <Line d="M14 5 Q8 5 8 10 V13 Q8 16.5 5 16.5 Q8 16.5 8 20 V23 Q8 28 14 28" />
      <Fill x={17} y={7} w={8} h={7} />
      <Box x={28} y={7} w={8} h={7} />
      <Box x={17} y={19} w={8} h={7} />
      <Box x={28} y={19} w={8} h={7} />
    </>
  ),
  diff: (
    <>
      <T x={8} y={14} s={14} i>d</T>
      <Line d="M7 17.5 H21" />
      <T x={6} y={28} s={14} i>d</T>
      <Fill x={14} y={21} w={7} h={7} />
      <Box x={27} y={9} w={11} h={15} />
    </>
  ),
  nderiv: (
    <>
      <T x={4} y={14} s={14} i>d</T>
      <Box x={13} y={5} w={6} h={7} />
      <Line d="M4 17.5 H21" />
      <T x={3} y={28} s={14} i>d</T>
      <Fill x={13} y={21} w={7} h={7} />
      <Box x={27} y={9} w={11} h={15} />
    </>
  ),
  integral: (
    <>
      <T x={7} y={25} s={24} i>∫</T>
      <Box x={20} y={4} w={8} h={7} />
      <Box x={16} y={23} w={8} h={7} />
      <Fill x={28} y={13} w={13} h={8} />
    </>
  ),
  limit: (
    <>
      <T x={25} y={16} s={15} a="middle">lim</T>
      <Fill x={7} y={21} w={9} h={8} />
      <Line d="M18 25 H28 M25 22 L29 25 L25 28" w={1.1} />
      <Box x={32} y={21} w={9} h={8} />
    </>
  ),
  mat12: (
    <>
      <Line d="M9 5 H6 V28 H9 M40 5 H43 V28 H40" w={1} />
      <Fill x={12} y={10} w={11} h={13} />
      <Box x={26} y={10} w={11} h={13} />
    </>
  ),
  mat21: (
    <>
      <Line d="M13 5 H10 V28 H13 M36 5 H39 V28 H36" w={1} />
      <Fill x={16} y={7} w={17} h={9} />
      <Box x={16} y={18} w={17} h={9} />
    </>
  ),
  mat22: (
    <>
      <Line d="M9 5 H6 V28 H9 M40 5 H43 V28 H40" w={1} />
      <Fill x={12} y={7} w={11} h={9} />
      <Box x={26} y={7} w={11} h={9} />
      <Box x={12} y={18} w={11} h={9} />
      <Box x={26} y={18} w={11} h={9} />
    </>
  ),
  sum: (
    <>
      <Box x={10} y={4} w={9} h={6} />
      <T x={8} y={24} s={22}>Σ</T>
      <Fill x={9} y={25} w={12} h={5} />
      <Box x={27} y={13} w={14} h={8} />
    </>
  ),
  prod: (
    <>
      <Box x={10} y={4} w={9} h={6} />
      <T x={8} y={24} s={22}>Π</T>
      <Fill x={9} y={25} w={12} h={5} />
      <Box x={27} y={13} w={14} h={8} />
    </>
  ),
  fourier: (
    <>
      <T x={8} y={22} s={20} i>F</T>
      <Fill x={26} y={10} w={7} h={8} />
      <Box x={35} y={14} w={7} h={9} />
    </>
  ),
  ifourier: (
    <>
      <T x={5} y={22} s={18} i>F</T>
      <T x={19} y={13} s={9}>−1</T>
      <Fill x={30} y={10} w={6} h={8} />
      <Box x={38} y={14} w={6} h={9} />
    </>
  ),
  laplace: (
    <>
      <T x={8} y={23} s={20} i>ℒ</T>
      <Fill x={26} y={10} w={7} h={8} />
      <Box x={35} y={14} w={7} h={9} />
    </>
  ),
  ilaplace: (
    <>
      <T x={5} y={23} s={18} i>ℒ</T>
      <T x={19} y={13} s={9}>−1</T>
      <Fill x={30} y={10} w={6} h={8} />
      <Box x={38} y={14} w={6} h={9} />
    </>
  ),
  gamma: (
    <>
      <T x={12} y={24} s={20}>Γ</T>
      <Fill x={28} y={11} w={9} h={11} />
    </>
  ),
  delta: (
    <>
      <T x={12} y={24} s={20} i>δ</T>
      <Fill x={28} y={11} w={9} h={11} />
    </>
  ),
  delta2: (
    <>
      <T x={7} y={24} s={19} i>δ</T>
      <Fill x={22} y={11} w={8} h={11} />
      <Box x={32} y={11} w={8} h={11} />
    </>
  ),
  heaviside: (
    <>
      <T x={12} y={24} s={20} i>H</T>
      <Fill x={30} y={11} w={8} h={11} />
    </>
  ),
  // Bottom-row glyphs
  // two sheets, one over the other
  copy: (
    <g {...ACTION}>
      <rect x="21" y="12" width="12" height="14" rx="2" />
      <path d="M17 21 V9 a2 2 0 0 1 2 -2 H27" />
    </g>
  ),
  // a clipboard
  paste: (
    <g {...ACTION}>
      <rect x="16.5" y="9" width="16" height="18" rx="2" />
      <rect x="21" y="6" width="7" height="5" rx="1.2" fill="currentColor" />
      <path d="M20.5 16.5 H28.5 M20.5 21 H28.5" />
    </g>
  ),
  back: <path d="M14 16.5 H35 M21 9.5 L14 16.5 L21 23.5" {...ACTION} strokeWidth="2.2" />,
  undo: <path d="M14 14 H34 V24 H20 M14 14 L20 9 M14 14 L20 19 M34 24 H38" {...ACTION} strokeWidth="2" />,
  shift: <path d="M24.5 7 L33 17.5 H28.5 V26 H20.5 V17.5 H16 Z" {...ACTION} />,
  gearcap: <></>,
};

/** One key icon, centred in a cell of the given size. */
export function KeyIcon({ id, w = 49, h = 33 }: { id: IconId; w?: number; h?: number }) {
  return (
    <svg width={w} height={h} viewBox="0 0 49 33" aria-hidden className="block text-classpadInk">
      {ICONS[id]}
    </svg>
  );
}
