"use client";

import { Check, Share2 } from "lucide-react";
import { useEffect, useState } from "react";
import { copyText } from "@/src/lib/copy-text";
import { cn } from "@/src/lib/utils";
import { Button } from "./button";

/** The device's own share sheet, or a copied link where it has none. */
export function ShareButton({ title, url, sheetUrl = url, className, label = "공유" }: {
  title: string; url: string;
  /** What the share sheet sends, where that is a link that opens the app. */
  sheetUrl?: string;
  className?: string; label?: string;
}) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");

  useEffect(() => {
    if (state === "idle") return;
    const timer = window.setTimeout(() => setState("idle"), 2_400);
    return () => window.clearTimeout(timer);
  }, [state]);

  async function share() {
    // On a computer the share sheet has little to offer over a link.
    if (typeof navigator.share === "function" && window.matchMedia("(pointer: coarse)").matches) {
      try {
        await navigator.share({ title, url: sheetUrl });
        return;
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;
      }
    }
    setState(await copyText(url) ? "copied" : "failed");
  }

  return (
    <Button type="button" variant="outline" className={cn("gap-2", className)} onClick={() => void share()}>
      {state === "copied" ? <Check size={17} aria-hidden /> : <Share2 size={17} aria-hidden />}
      <span aria-live="polite">{state === "copied" ? "링크 복사됨" : state === "failed" ? "복사 실패" : label}</span>
    </Button>
  );
}
