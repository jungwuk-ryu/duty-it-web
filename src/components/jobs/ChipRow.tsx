"use client";

import { ChevronDown } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import styles from "./jobs-landing.module.css";

/** Links that wrap to many rows, cut after two until asked for. On a phone they are one row to swipe. */
export function ChipRow({ children }: { children: ReactNode }) {
  const id = useId();
  const list = useRef<HTMLUListElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isCut, setIsCut] = useState(false);

  useEffect(() => {
    const element = list.current;
    if (!element || isOpen) return;
    const observer = new ResizeObserver(() => setIsCut(element.scrollHeight > element.clientHeight + 4));
    observer.observe(element);
    return () => observer.disconnect();
  }, [isOpen]);

  return (
    <div className={styles.chipRow}>
      <ul ref={list} id={id} data-open={isOpen}>{children}</ul>
      {isCut && (
        <button type="button" aria-expanded={isOpen} aria-controls={id} onClick={() => setIsOpen((open) => !open)}>
          {isOpen ? "접기" : "더 보기"}<ChevronDown size={15} data-open={isOpen} aria-hidden />
        </button>
      )}
    </div>
  );
}
