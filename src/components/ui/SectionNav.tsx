"use client";

import { useEffect, useState } from "react";
import styles from "./detail.module.css";

/** Links to the page's parts, marking the one being read. */
export function SectionNav({ sections }: { sections: { id: string; label: string }[] }) {
  const [current, setCurrent] = useState<string | null>(null);

  useEffect(() => {
    const elements = sections.map(({ id }) => document.getElementById(id)).filter((element) => element != null);
    const update = () => {
      // The part whose top has passed a third of the screen is the one being read.
      const line = window.innerHeight / 3;
      setCurrent(elements.filter((element) => element.getBoundingClientRect().top <= line).at(-1)?.id ?? null);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => { window.removeEventListener("scroll", update); window.removeEventListener("resize", update); };
  }, [sections]);

  return (
    <nav aria-label="이 페이지의 내용" className={styles.sectionNav}>
      <ul>
        {sections.map(({ id, label }) => <li key={id}><a href={`#${id}`} aria-current={current === id ? "location" : undefined}>{label}</a></li>)}
      </ul>
    </nav>
  );
}
