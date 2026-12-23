"use client";

import { Check, Copy } from "lucide-react";
import { useEffect, useState } from "react";
import { copyText } from "@/src/lib/copy-text";
import { Button, type ButtonProps } from "./button";

/** Copies `text` and says so on the button itself. */
export function CopyButton({ text, label, copiedLabel = "복사했어요", icon = true, ...props }: {
  text: string; label: string; copiedLabel?: string; icon?: boolean;
} & Omit<ButtonProps, "children" | "onClick">) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");

  useEffect(() => {
    if (state === "idle") return;
    const timer = window.setTimeout(() => setState("idle"), 2_400);
    return () => window.clearTimeout(timer);
  }, [state]);

  return (
    <Button type="button" {...props} onClick={() => void copyText(text).then((copied) => setState(copied ? "copied" : "failed"))}>
      {icon && (state === "copied" ? <Check size={17} aria-hidden /> : <Copy size={17} aria-hidden />)}
      <span aria-live="polite">{state === "copied" ? copiedLabel : state === "failed" ? "복사하지 못했어요" : label}</span>
    </Button>
  );
}
