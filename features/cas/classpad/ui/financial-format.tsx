"use client";
import { useState, type CSSProperties } from "react";
import { classpadColors as C } from "@/shared/lib/tokens";
import { DEFAULT_FIN_SETTINGS, type FinSettings } from "../engine/fin-calc";
import { SkinText } from "../skin/SkinText";
import { FORMAT_LABEL, FORMAT_OPTIONS } from "../skin/financial-text";
import { selStyle } from "./menu";

const border = `1px solid ${C.classpadFrame}`;
const raised: CSSProperties = {
  boxShadow: `inset 1px 1px 0 ${C.classpadKeyHi2}, inset -1px -1px 0 ${C.classpadKeyLo2}, 2px 2px 0 ${C.classpadShadow}`,
  border: `2px solid ${C.classpadDialogEdge}`,
};

const TABS: { name: string; keys: (keyof FinSettings)[] }[] = [
  { name: "Basic", keys: ["daysInYear", "paymentDate", "dateFormat"] },
  { name: "Special", keys: ["oddPeriod", "bondCompounding", "bondInterval", "profitMode", "breakEvenValue"] },
];
const PITCH = 50;

/** A setting's drop-down: the label above, a framed box with its current words and an arrow. */
export function FormatSelect({ k, value, top, left, width, open, onOpen, onPick, rowH = 22, gap = 25 }: {
  k: keyof FinSettings;
  value: string;
  top: number;
  left: number;
  width: number;
  open: boolean;
  onOpen: () => void;
  onPick: (v: string) => void;
  rowH?: number;
  /** Label top to box top. */
  gap?: number;
}) {
  const opts = FORMAT_OPTIONS[k] ?? [];
  return (
    <>
      <span className="absolute" style={{ left, top }}>
        <SkinText role="menu">{FORMAT_LABEL[k]}</SkinText>
      </span>
      <button type="button" aria-label={FORMAT_LABEL[k]} onClick={onOpen} className="absolute flex items-center justify-between bg-classpadScreen" style={{ left, top: top + gap, width, height: 25, border, borderRadius: 4, paddingLeft: 10 }}>
        <SkinText role="menu">{opts.find((o) => o.v === value)?.label ?? value}</SkinText>
        <span className="flex h-full items-center justify-center" style={{ width: 25, borderLeft: border }}>
          <svg width="9" height="8" viewBox="0 0 9 8" aria-hidden className="fill-classpadInk">
            <path d="M0 0 H9 L4.5 8Z" />
          </svg>
        </span>
      </button>
      {open && (
        <div className="absolute z-10 bg-classpadScreen" style={{ left, top: top + gap + 25, width, border }}>
          {opts.map((o) => (
            <button key={o.v} type="button" className="block w-full text-left" style={{ height: rowH, paddingLeft: 8, ...(o.v === value ? selStyle : {}) }} onClick={() => onPick(o.v)}>
              <SkinText role="menu">{o.label}</SkinText>
            </button>
          ))}
        </div>
      )}
    </>
  );
}

/** The Financial Format dialog: Basic and Special tabs, Set / Cancel / Default. */
export function FinancialFormatDialog({ initial, bottom, onSet, onCancel }: { initial: FinSettings; bottom: number; onSet: (s: FinSettings) => void; onCancel: () => void }) {
  const [vals, setVals] = useState<FinSettings>(initial);
  const [tab, setTab] = useState(0);
  const [open, setOpen] = useState<string | null>(null);
  const pick = (k: keyof FinSettings, v: string) => {
    const cur = vals[k];
    const next = typeof cur === "number" ? Number(v) : v;
    setVals({ ...vals, [k]: next });
    setOpen(null);
  };
  const t = TABS[tab]!;
  const btn = (label: string, x: number, fn: () => void) => (
    <span key={label} className="absolute" style={{ left: x, bottom: 7 }}>
      <button type="button" onClick={fn} className="flex items-center justify-center bg-classpadScreen" style={{ width: 94, height: 30, ...raised }}>
        <SkinText role="menu">{label}</SkinText>
      </button>
    </span>
  );
  return (
    <div data-financial-format className="absolute z-30 overflow-hidden bg-classpadScreen" style={{ left: 3, top: 0, width: 314, height: bottom, borderLeft: border, borderRight: border, borderBottom: `2px solid ${C.classpadDialogEdge}` }}>
      <div className="absolute left-0 top-0 w-full" style={{ height: 30, background: `linear-gradient(to bottom, ${C.classpadTitle} 0, ${C.classpadTitleHi} 45%, ${C.classpadTitle} 100%)`, borderTop: `3px solid ${C.classpadInk}` }}>
        <span className="absolute" style={{ left: 11, top: 0 }}>
          <SkinText role="menu" colour="text-classpadScreen">Financial Format</SkinText>
        </span>
        <button type="button" aria-label="Close dialog" onClick={onCancel} className="absolute flex items-center justify-center bg-classpadKeyHi2" style={{ right: 4, top: 1, width: 22, height: 22, border }}>
          <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden className="stroke-classpadInk" strokeWidth="2">
            <path d="M1 1 L11 11 M11 1 L1 11" />
          </svg>
        </button>
      </div>
      {/* the page frame, then the tabs standing on it */}
      <div className="absolute" style={{ left: 6, top: 61, width: 300, height: bottom - 61 - 37, border }} />
      {TABS.map((x, i) => (
        <button
          key={x.name}
          type="button"
          onClick={() => {
            setTab(i);
            setOpen(null);
          }}
          className="absolute flex items-center justify-center bg-classpadScreen"
          style={{ left: 6 + i * 59, top: 38, width: 58, height: i === tab ? 24 : 22, border, borderRadius: "6px 6px 0 0", borderBottom: i === tab ? "none" : border, background: i === tab ? C.classpadScreen : C.classpadKey, zIndex: i === tab ? 2 : 1, marginTop: i === tab ? 0 : 2 }}
        >
          <SkinText role="tab">{x.name}</SkinText>
        </button>
      ))}
      {t.keys.map((k, i) => (
        <FormatSelect key={k} k={k} value={String(vals[k])} left={11} width={290} top={62 + i * PITCH} open={open === k} onOpen={() => setOpen(open === k ? null : k)} onPick={(v) => pick(k, v)} />
      ))}
      {tab === 0 && (
        <button type="button" onClick={() => setVals({ ...vals, copyCommonFields: !vals.copyCommonFields })} className="absolute flex items-start text-left" style={{ left: 14, top: 62 + 3 * PITCH + 26 }}>
          <span className="mr-[7px] inline-flex items-center justify-center" style={{ width: 18, height: 18, border: `1px solid ${C.classpadFrame}`, background: vals.copyCommonFields ? C.classpadSel : C.classpadScreen }}>
            {vals.copyCommonFields && (
              <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden className="stroke-classpadInk" fill="none" strokeWidth="2">
                <path d="M1 6 L5 10 L11 1" />
              </svg>
            )}
          </span>
          <span style={{ width: 262 }}>
            <SkinText role="menu" className="!whitespace-normal">Automatically copy common fields to new calculation</SkinText>
          </span>
        </button>
      )}
      {btn("Set", 6, () => onSet(vals))}
      {btn("Cancel", 109, onCancel)}
      {btn("Default", 212, () => {
        setVals(DEFAULT_FIN_SETTINGS);
        setOpen(null);
      })}
    </div>
  );
}
