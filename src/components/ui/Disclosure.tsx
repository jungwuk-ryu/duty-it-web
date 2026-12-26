import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";
import styles from "./disclosure.module.css";

/** A question or a longer note, folded until asked for. Its text stays in the page, and a link to `id` unfolds it. */
export function Disclosure({ id, title, children }: { id?: string; title: ReactNode; children: ReactNode }) {
  return (
    <details className={styles.disclosure}>
      <summary>{title}<ChevronDown size={18} aria-hidden /></summary>
      <div id={id} className={styles.content}>{children}</div>
    </details>
  );
}
