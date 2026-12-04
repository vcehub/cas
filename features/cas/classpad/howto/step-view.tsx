// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
import { Fragment, type ReactNode } from "react";
import { cn } from "@/shared/lib/utils";
import { resolveStep, type Part, type Resolved } from "./paths";
import type { Step } from "./types";

/** The word that leads a step, by what kind of step it is. */
const LEAD: Record<Step["kind"], string> = {
  launch: "Open",
  menu: "Choose",
  tab: "Tap the tab",
  key: "Tap",
  status: "Tap",
  toolbar: "Tap",
  body: "Press",
  type: "Type",
  select: "Select the line",
  answer: "Tap the answer",
  dialog: "Fill in",
  catalog: "Tap",
};

/** The word that leads a step: most kinds have one, the Catalog taps differ by what they tap. */
const leadOf = (s: Step): string => {
  if (s.kind !== "catalog") return LEAD[s.kind];
  return s.pick === "form" ? "Set the Catalog form to" : s.pick === "letter" ? "Tap the letter" : s.pick === "command" ? "Pick" : "Tap";
};

const chip = "inline-flex min-h-[28px] items-center rounded-card border px-[8px] text-ui leading-none";

/** One thing to tap, drawn small in the way it looks on the device. */
function PartView({ part }: { part: Part }) {
  switch (part.as) {
    case "app":
      return <span className={cn(chip, "border-borderStrong bg-white font-semibold text-inkStrong")}>{part.text}</span>;
    case "title":
      return <span className={cn(chip, "border-classpadBarLine bg-classpadBar font-classpadui text-classpadUiInk")}>{part.text === "gear" ? "gear icon" : part.text}</span>;
    case "item":
      return <span className={cn(chip, "border-classpadFrame bg-classpadScreen font-classpadui text-classpadInk")}>{part.text}</span>;
    case "tab":
      return <span className={cn(chip, "border-classpadKeyEdge bg-classpadTab font-classpadui text-classpadUiInk")}>{part.text}</span>;
    case "key":
      return <kbd className={cn(chip, "min-w-[32px] justify-center border-classpadKeyEdge bg-classpadKey font-casmath text-classpadInk")}>{part.text}</kbd>;
    case "status":
      return <span className={cn(chip, "border-classpadBarLine bg-classpadScreen font-classpadui text-classpadUiInk")}>{part.text}</span>;
    case "button":
      return <span className={cn(chip, "border-borderStrong bg-white font-medium text-ink")}>{part.text}</span>;
    case "icon":
      return <kbd className={cn(chip, "border-classpadDialogEdge bg-classpadTitle font-classpadui text-white")}>{part.text}</kbd>;
    case "text":
      return <code className={cn(chip, "border-hairline bg-surface font-casmath text-inkStrong")}>{part.text}</code>;
    case "field":
      return <span className={cn(chip, "border-hairline bg-white font-casmath text-inkStrong")}>{part.text}</span>;
  }
}

const Sep = () => (
  <span aria-hidden className="text-inkMuted">
    ›
  </span>
);

/** The parts of a step, with what ties them: menus read as a trail, a status word as a change. */
function Parts({ step, resolved }: { step: Step; resolved: Resolved }) {
  const parts = resolved.parts;
  if (step.kind === "status") {
    return (
      <>
        <PartView part={parts[0]!} />
        <span className="text-ui text-inkBody">until it reads</span>
        <PartView part={parts[1]!} />
      </>
    );
  }
  const trail = step.kind === "menu" || step.kind === "key";
  return (
    <>
      {parts.map((p, i) => (
        <Fragment key={i}>
          {trail && i > 0 && <Sep />}
          <PartView part={p} />
        </Fragment>
      ))}
    </>
  );
}

/** A way as a numbered list of steps. Nothing is drawn for a step that no longer resolves; the check fails on it first. */
export function StepList({ steps }: { steps: Step[] }) {
  const rows: ReactNode[] = [];
  steps.forEach((s, i) => {
    const r = resolveStep(s);
    if (!r) return;
    rows.push(
      <li key={i} className="flex gap-[12px]">
        <span aria-hidden className="w-[1.5rem] shrink-0 pt-[4px] text-right text-ui text-inkMuted">
          {i + 1}
        </span>
        <div className="flex min-w-0 flex-col gap-[4px]">
          <div className="flex flex-wrap items-center gap-x-[8px] gap-y-[6px]">
            <span className="text-ui text-inkBody">{leadOf(s)}</span>
            <Parts step={s} resolved={r} />
          </div>
          {s.say && <p className="text-ui text-inkBody">{s.say}</p>}
        </div>
      </li>,
    );
  });
  return <ol className="flex flex-col gap-[12px]">{rows}</ol>;
}
