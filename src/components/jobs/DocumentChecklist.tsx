"use client";

import { Check } from "lucide-react";
import { useCallback, useSyncExternalStore } from "react";
import styles from "@/src/components/ui/detail.module.css";

const listeners = new Set<() => void>();
const keyOf = (jobId: number) => `duit:documents:${jobId}`;

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => { listeners.delete(listener); window.removeEventListener("storage", listener); };
}

/** The papers to send, ticked off as they get ready. Kept in this browser only. */
export function DocumentChecklist({ jobId, documents }: { jobId: number; documents: string[] }) {
  const read = useCallback(() => {
    try { return window.localStorage.getItem(keyOf(jobId)) ?? ""; } catch { return ""; }
  }, [jobId]);
  const ready = new Set(useSyncExternalStore(subscribe, read, () => "").split("\n").filter(Boolean));
  const done = documents.filter((name) => ready.has(name)).length;

  function toggle(name: string) {
    const next = documents.filter((item) => (item === name ? !ready.has(item) : ready.has(item)));
    try {
      if (next.length > 0) window.localStorage.setItem(keyOf(jobId), next.join("\n"));
      else window.localStorage.removeItem(keyOf(jobId));
    } catch { /* Private windows may refuse; the page works without it. */ }
    listeners.forEach((listener) => listener());
  }

  return (
    <div>
      <ul className={styles.documents}>
        {documents.map((name) => (
          <li key={name}>
            <button type="button" role="checkbox" aria-checked={ready.has(name)} onClick={() => toggle(name)}>
              <span className={styles.tick} aria-hidden>{ready.has(name) && <Check size={14} strokeWidth={3} />}</span>
              <span>{name}</span>
            </button>
          </li>
        ))}
      </ul>
      <p className={styles.hint} role="status">
        {done === 0 ? "준비한 서류를 누르면 이 브라우저에 표시해 둘게요."
          : done === documents.length ? "서류를 모두 준비했어요." : `${documents.length}개 중 ${done}개를 준비했어요.`}
      </p>
    </div>
  );
}
