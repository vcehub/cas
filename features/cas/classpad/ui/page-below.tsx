"use client";

import { Copy, Download, Trash2 } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";

import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";

import { download } from "../../screen/capture";
import { classpadScreenPng } from "./page-capture";

const CAS_SOURCE = "https://github.com/vcehub/cas";
const GIAC_SOURCE = "https://github.com/vcehub/cas/releases/tag/giac-1.9.0";

/**
 * Under the calculator (beside the screen, under the keys, on a wide window), as on /cas: copy or download a picture of the screen (3 times its size, so it stays sharp in
 * print), Clear all (two clicks, since the document is saved), and the quiet lines about this build. The Feedback
 * button comes first.
 */
export function PageBelow({
  screen,
  onClear,
  onDone,
  width,
  side,
  feedback,
}: {
  screen: () => HTMLElement | null;
  onClear: () => void;
  /** Called after Copy, Download or Clear, so the keyboard goes back to the calculator and the next key typed is its. */
  onDone: () => void;
  width: number;
  /** On a wide window this sits in the column under the key panel: how far down that column it starts. */
  side?: { top: number };
  /** The Feedback button, shown first: full width, so it is not missed on a phone or lost in the heading row. */
  feedback: ReactNode;
}) {
  const [status, setStatus] = useState("");
  const [confirming, setConfirming] = useState(false);
  useEffect(() => {
    if (!confirming) return;
    const t = setTimeout(() => {
      setConfirming(false);
      setStatus("");
    }, 6000);
    return () => clearTimeout(t);
  }, [confirming]);
  useEffect(() => {
    if (status !== "Copied.") return;
    const t = setTimeout(() => setStatus(""), 2500);
    return () => clearTimeout(t);
  }, [status]);
  const take = async () => {
    const el = screen();
    if (!el) throw new Error("No screen");
    return classpadScreenPng(el, 3);
  };
  const copy = async () => {
    try {
      const blob = await take();
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      setStatus("Copied.");
    } catch {
      setStatus("Couldn't copy here. Download instead.");
    }
    onDone();
  };
  const save = async () => {
    try {
      const stamp = new Date().toISOString().slice(0, 19).replace(/[-:]/g, "").replace("T", "-");
      download(await take(), `classpad-${stamp}.png`);
      setStatus("");
    } catch {
      setStatus("Couldn't make the image.");
    }
    onDone();
  };
  const clear = () => {
    if (!confirming) {
      setConfirming(true);
      setStatus("Every line, graph, list and variable will go.");
      return;
    }
    setConfirming(false);
    setStatus("");
    onClear();
    onDone();
  };
  return (
    <div className={cn("max-w-full", side ? "relative z-10 self-start justify-self-start lg:[grid-area:1/1]" : "mx-auto mt-[16px]")} style={side ? { width, marginTop: side.top } : { width }}>
      {feedback}
      <div className="mt-[12px] flex flex-wrap items-center gap-x-[8px] gap-y-[12px]">
        <Button variant="secondary" data-page-copy onClick={() => void copy()}>
          <Copy aria-hidden="true" className="size-[16px]" />
          Copy image
        </Button>
        {/* Icon only on phones, so the row still fits Clear all. */}
        <Button variant="outline" data-page-download onClick={() => void save()} className={side ? "px-[14px]" : "max-sm:px-[14px]"}>
          <Download aria-hidden="true" className="size-[16px]" />
          <span className={side ? "sr-only" : "max-sm:sr-only"}>Download PNG</span>
        </Button>
        <p role="status" data-page-status className={cn("m-0 text-sm text-inkMuted empty:hidden", side ? "order-last basis-full" : "ml-[8px] max-sm:order-last max-sm:ml-0 max-sm:basis-full")}>
          {status}
        </p>
        <button
          type="button"
          data-page-clear
          onClick={clear}
          className={cn(
            "ml-auto inline-flex min-h-[44px] items-center justify-center gap-[8px] rounded-card border text-[15px] tracking-[0.01em] transition-colors duration-fast",
            side ? "px-[4px]" : "px-[12px]",
            confirming ? "border-signalRed text-signalRed" : "border-transparent text-inkMuted hover:text-ink",
          )}
        >
          <Trash2 aria-hidden="true" className="size-[16px]" />
          {/* Both labels share one cell, so the button is the same size and in the same place while it asks. */}
          <span className="grid">
            <span className={cn("[grid-area:1/1]", confirming && "invisible")}>Clear all</span>
            <span className={cn("[grid-area:1/1] font-medium", !confirming && "invisible")}>Confirm</span>
          </span>
        </button>
      </div>
      <div className="mt-[20px] space-y-[6px] text-sm text-inkMuted">
        <p className="m-0">
          An early build, for students whose school uses this handheld. Some commands and applications aren&apos;t here yet,
          and some answers come out in a different form to the real one.
        </p>
        <p className="m-0">Free for educational use. Not allowed in SACs or VCAA exams. Not affiliated with or endorsed by Casio.</p>
        <p className="m-0">
          This calculator is free software under the GNU GPL v3 or later, with no warranty (
          <a href="/cas/giac/COPYING" className="underline underline-offset-2 hover:text-ink">
            licence
          </a>
          ,{" "}
          <a href={CAS_SOURCE} className="underline underline-offset-2 hover:text-ink">
            source
          </a>
          ). The maths runs on Giac, by Bernard Parisse and Renée De Graeve (
          <a href={GIAC_SOURCE} className="underline underline-offset-2 hover:text-ink">
            source
          </a>
          ).
        </p>
      </div>
    </div>
  );
}
