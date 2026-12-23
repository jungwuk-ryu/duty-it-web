"use client";

import { ChevronDown } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { cn } from "@/src/lib/utils";
import styles from "./fold.module.css";

/**
 * Long text cut after a few lines, with a button for the rest. All of it stays in
 * the document for search engines and for finding in the page, and shows in full
 * where scripts do not run.
 */
export function Fold({ lines, mayFold, more = "더 보기", className, children }: {
  lines: number;
  /** Whether the text is long enough to expect the button, so that it does not pop in. */
  mayFold: boolean;
  more?: string;
  className?: string;
  children: ReactNode;
}) {
  const id = useId();
  const content = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isCut, setIsCut] = useState(mayFold);

  useEffect(() => {
    const element = content.current;
    if (!element || isOpen) return;
    // A line or two more is not worth a button.
    const measure = () => setIsCut(element.scrollHeight > element.clientHeight + 8);
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [isOpen]);

  return (
    <div className={className}>
      <div ref={content} id={id} className={styles.content} data-cut={isCut && !isOpen} data-open={isOpen} style={{ "--lines": lines } as React.CSSProperties}>
        {children}
      </div>
      {isCut && (
        <button type="button" className={styles.button} aria-expanded={isOpen} aria-controls={id} onClick={() => setIsOpen((open) => !open)}>
          {isOpen ? "접기" : more}
          <ChevronDown size={16} className={cn(styles.icon, isOpen && styles.iconOpen)} aria-hidden />
        </button>
      )}
    </div>
  );
}
