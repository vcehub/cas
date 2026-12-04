"use client";

import { MessageSquare } from "lucide-react";
import { useState } from "react";

import { BACKEND_URL, postWithAuth } from "@/shared/lib/backend-fetch";
import { Button } from "@/shared/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/popover";

import { FeedbackDialog, KINDS, type FeedbackKind, type ReportSource } from "../../report";
import type { HistoryEntry } from "../../state/document";
import type { ClassPadDoc } from "../state/doc";

/** The applications a report can come from. */
export type ReportApp = "main" | "graph" | "statistics" | "financial" | "sequence";

type Open = { kind: FeedbackKind | null; source: ReportSource } | null;

/**
 * What the form is fed. The Main screen's lines are offered to pick a wrong answer from; the other applications
 * have no such lines, so the form asks for the entry typed. Everything is marked as from the ClassPad (settings
 * are short values, at most 20 keys), and Graph & Table is the one that reports as the graphs page.
 */
export function classpadSource(doc: ClassPadDoc, app: ReportApp): ReportSource {
  const entries: HistoryEntry[] =
    app === "main"
      ? doc.history.map((e, i) => ({
          id: i,
          input: e.input,
          inputText: e.inputText,
          output: e.output ?? e.input,
          outputText: e.outputText ?? "",
          error: e.error ? `${e.error.title}: ${e.error.text}` : undefined,
        }))
      : [];
  const s = doc.settings;
  return {
    page: app === "graph" ? "graphs" : "calculator",
    entries,
    selected: null,
    settings: { device: "classpad", app, algebra: s.algebra, number: s.number, complex: s.complex, angle: s.angle },
  };
}

const clip = (t: string, n: number) => (t.length > n ? `${t.slice(0, n - 1)}…` : t);

/**
 * "Tell us" on a message box: one tap, no form. Sends what the box said, the line being typed and, for an error,
 * the last few lines (their stored values are what make it repeatable). A notice that something is not available
 * yet goes as an idea, so the list of them is the list of what students reach for; anything else goes as a bug.
 * `via` marks it apart from the forms.
 */
export async function tellAboutNotice(doc: ClassPadDoc, app: ReportApp, title: string, message: string, line: string): Promise<boolean> {
  const src = classpadSource(doc, app);
  const missing = /not available yet/i.test(message);
  try {
    const res = await postWithAuth(`${BACKEND_URL}/api/cas/reports`, {
      kind: missing ? "idea" : "bug",
      message: clip(missing ? `Asked for: ${title}. ${message}` : `Error box: ${title}. ${message}`, 2000),
      input: clip(line, 2000),
      context: missing ? [] : src.entries.slice(-10).map((e) => ({ input: clip(e.inputText, 2000), output: clip(e.error ?? e.outputText, 4000) })),
      settings: { ...src.settings, via: "notice" },
      page: src.page,
    });
    return res.ok;
  } catch {
    return false;
  }
}

/** Feedback state for the page: `open` shows the form for a kind (null asks first), `dialog` is the modal. */
export function useClassPadFeedback(doc: ClassPadDoc, app: ReportApp) {
  const [report, setReport] = useState<Open>(null);
  const open = (kind: FeedbackKind | null = "wrong_answer") => setReport({ kind, source: classpadSource(doc, app) });
  const dialog = report ? <FeedbackDialog source={report.source} kind={report.kind} onClose={() => setReport(null)} /> : null;
  return { open, dialog };
}

/** The Feedback button: a short menu naming the three kinds, as on /cas. */
export function FeedbackMenu({ onPick, className = "w-full" }: { onPick: (kind: FeedbackKind) => void; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" data-feedback className={className}>
          <MessageSquare aria-hidden="true" className="size-[16px]" />
          Feedback
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[320px] p-[6px]">
        {KINDS.map((k) => (
          <button
            key={k.id}
            type="button"
            onClick={() => {
              setOpen(false);
              onPick(k.id);
            }}
            className="block w-full rounded-[6px] px-[12px] py-[10px] text-left hover:bg-surfaceHover focus-visible:bg-surfaceHover"
          >
            <span className="block text-ui font-semibold text-ink">{k.label}</span>
            <span className="block text-uiSm text-inkBody">{k.says}</span>
          </button>
        ))}
      </PopoverContent>
    </Popover>
  );
}
