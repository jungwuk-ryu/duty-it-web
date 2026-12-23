import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { Breadcrumb } from "@/src/lib/seo";
import styles from "./breadcrumbs.module.css";

/** Where the page is in the site. Its own name, the last item, is left to the title. */
export default function Breadcrumbs({ items }: { items: readonly Breadcrumb[] }) {
  return (
    <nav aria-label="현재 위치" className={styles.breadcrumbs}>
      <ol>
        {items.slice(0, -1).map(({ name, path }, index) => (
          <li key={path}>
            {index > 0 && <ChevronRight size={14} aria-hidden />}
            <Link href={path} prefetch={false}>{path === "/" ? "홈" : name}</Link>
          </li>
        ))}
      </ol>
    </nav>
  );
}
