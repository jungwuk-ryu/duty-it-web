"use client";

import * as Popover from "@radix-ui/react-popover";
import { CalendarPlus, Download, ExternalLink } from "lucide-react";
import { useState } from "react";
import { createCalendarIcs, getCalendarFilename, getGoogleCalendarUrl, type CalendarEntry } from "@/src/lib/calendar";
import { cn } from "@/src/lib/utils";
import { Button } from "./button";

const itemClass = "flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-brand";

/** Saves `entries` to a calendar: a file any calendar opens, or Google's own page for each. */
export function CalendarButton({ entries, label, className, filename }: {
  entries: (CalendarEntry & { name?: string })[]; label: string; className?: string; filename: string;
}) {
  const [isOpen, setIsOpen] = useState(false);

  function download() {
    const objectUrl = URL.createObjectURL(new Blob([createCalendarIcs(entries)], { type: "text/calendar;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = getCalendarFilename(filename);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1_000);
    setIsOpen(false);
  }

  return (
    <Popover.Root open={isOpen} onOpenChange={setIsOpen}>
      <Popover.Trigger asChild>
        <Button type="button" variant="outline" className={cn("gap-2", className)}>
          <CalendarPlus size={17} aria-hidden />{label}
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="center" sideOffset={8} collisionPadding={12} aria-label="캘린더에 저장"
          className="z-[100] w-64 rounded-2xl border border-border bg-background p-2 shadow-lg outline-none">
          <button type="button" className={itemClass} onClick={download}>
            <Download size={17} className="shrink-0 text-muted-foreground" aria-hidden />
            <span>캘린더 파일 저장<span className="mt-0.5 block text-xs font-normal text-muted-foreground">아이폰·삼성 캘린더에서 열 수 있어요</span></span>
          </button>
          {entries.map((entry) => (
            <a key={entry.uid} className={itemClass} href={getGoogleCalendarUrl(entry)} target="_blank" rel="noopener noreferrer" onClick={() => setIsOpen(false)}>
              <ExternalLink size={17} className="shrink-0 text-muted-foreground" aria-hidden />
              <span>Google 캘린더{entries.length > 1 && entry.name ? ` · ${entry.name}` : ""}<span className="sr-only"> (새 탭)</span></span>
            </a>
          ))}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
