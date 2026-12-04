// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
import { cn } from "@/shared/lib/utils";

/**
 * The two calculators, as two tabs beside the page heading: one laid out like each of the CAS handhelds
 * Victorian schools use. They are plain links, not a client-side switch, because each calculator is its own
 * page and bundle. The site's middleware remembers the last one opened (the cas-handheld cookie) so /cas
 * leads back to it: /cas?handheld=ti chooses the first, a visit to /cas/classpad chooses the second.
 *
 * Plain anchors on purpose: a prefetch of the other page would pass through the middleware and flip the
 * remembered choice before anyone pressed anything.
 */
export type Handheld = "ti" | "classpad";

const CHOICES: { id: Handheld; label: string; href: string }[] = [
  { id: "ti", label: "TI-Nspire", href: "/cas?handheld=ti" },
  { id: "classpad", label: "ClassPad", href: "/cas/classpad" },
];

export function HandheldSwitch({ current, className = "" }: { current: Handheld; className?: string }) {
  return (
    <nav aria-label="Calculator layout" data-handheld className={cn("flex items-center gap-[20px]", className)}>
      {CHOICES.map((c) => {
        const active = c.id === current;
        return (
          <a
            key={c.id}
            href={c.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              // Tabs, not buttons: this is wayfinding between two pages, and it stays quieter than the page's actions.
              "relative inline-flex h-[44px] shrink-0 items-center whitespace-nowrap text-ui no-underline transition-colors duration-fast lg:h-[36px]",
              active ? "font-medium text-ink after:absolute after:inset-x-0 after:bottom-[6px] after:h-[2px] after:bg-ink lg:after:bottom-[3px]" : "text-inkMuted hover:text-ink",
            )}
          >
            {c.label}
          </a>
        );
      })}
    </nav>
  );
}
