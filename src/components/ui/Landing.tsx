import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import type { Breadcrumb } from "@/src/lib/seo";
import { getKoreanDate } from "@/src/lib/seo-date";
import Breadcrumbs from "./Breadcrumbs";
import { ChipRow } from "./ChipRow";
import styles from "./landing.module.css";

type ChipOption = { label: string; href: string; count?: number; isCurrent?: boolean };
export type LandingFilter = { label: string; options: ChipOption[] };

/** A page that gathers what is open: what it has in common in numbers, then the list. */
export function Landing({ breadcrumbs, heading, intro, before, list, children }: {
  breadcrumbs: readonly Breadcrumb[];
  heading: string;
  /** What the page gathers, in a line. */
  intro?: string | null;
  before?: ReactNode;
  list: {
    title: string;
    total: number;
    /** When it was counted. */
    readAt: Date;
    /** What one counts them with. */
    unit?: string;
    sorts: { label: string; href: string; isCurrent: boolean }[];
    filters: LandingFilter[];
    /** The cards of this page, or nothing. */
    grid: ReactNode;
    empty: { message: string; label: string; href: string };
    page: number;
    pages: number;
    pageHref: (page: number) => string;
  };
  children?: ReactNode;
}) {
  return (
    <div className={styles.page}>
      <Breadcrumbs items={breadcrumbs} />
      <header className={styles.header}>
        <h1>{heading}</h1>
        {intro && <p className={styles.intro}>{intro}</p>}
      </header>
      {before}
      <section aria-labelledby="list-title" className={styles.list}>
        <div className={styles.toolbar}>
          <ListTitle id="list-title" title={list.title} count={`${list.total.toLocaleString("ko-KR")}${list.unit ?? "건"}`} readAt={list.readAt} />
          {list.total > 1 && (
            <ul className={styles.sorts} aria-label="정렬">
              {list.sorts.map(({ label, href, isCurrent }) => (
                <li key={label}><Link href={href} prefetch={false} rel="nofollow" scroll={false} aria-current={isCurrent || undefined}>{label}</Link></li>
              ))}
            </ul>
          )}
        </div>
        {list.filters.filter(({ options }) => options.length > 1).map(({ label, options }) => (
          <ChipNav key={label} name={`${label}별로 좁히기`} options={options} isFilter />
        ))}
        {list.total > 0 ? list.grid : (
          <div className={styles.empty}>
            <p>{list.empty.message}</p>
            <Link href={list.empty.href}>{list.empty.label}<ArrowRight size={16} aria-hidden /></Link>
          </div>
        )}
        {list.pages > 1 && <Pagination page={list.page} pages={list.pages} href={list.pageHref} />}
      </section>
      {children}
    </div>
  );
}

/** What a list has, how much of it, and the day that was counted: a figure without its day goes stale. */
export function ListTitle({ id, title, count, readAt }: { id: string; title: string; count?: string; readAt?: Date }) {
  const day = readAt && getKoreanDate(readAt);
  return (
    <div className={styles.listTitle}>
      <h2 id={id}>{title}{count && <> <span>{count}</span></>}</h2>
      {day && <time dateTime={day}>{Number(day.slice(5, 7))}월 {Number(day.slice(8))}일 기준</time>}
    </div>
  );
}

/** Ways to narrow a list down, or in to the pages below it. */
export function ChipNav({ name, options, isFilter = false }: {
  /** What screen readers call it. The options speak for themselves on the screen. */
  name: string;
  options: ChipOption[];
  /** The links only rearrange this page, so search engines need not follow them. */
  isFilter?: boolean;
}) {
  return (
    <nav className={styles.filters} aria-label={name}>
      <ChipRow>
        {options.map(({ label: text, href, count, isCurrent }) => (
          <li key={href}><Link href={href} prefetch={false} rel={isFilter ? "nofollow" : undefined} scroll={!isFilter} aria-current={isCurrent || undefined}>{text}{count != null && <span>{count.toLocaleString("ko-KR")}</span>}</Link></li>
        ))}
      </ChipRow>
    </nav>
  );
}

/** How much of each there is, the longest bar for the most. */
export function Bars({ rows }: { rows: { label: string; count: number; color?: string }[] }) {
  const most = Math.max(...rows.map(({ count }) => count));
  return (
    <ul className={styles.bars}>
      {rows.map(({ label, count, color }) => (
        <li key={label}>
          <span>{label}</span>
          <span className={styles.track} aria-hidden><i style={{ width: `${Math.max(3, (count / most) * 100)}%`, background: color }} /></span>
          <strong>{count.toLocaleString("ko-KR")}<span className="sr-only">건</span></strong>
        </li>
      ))}
    </ul>
  );
}

export function Pagination({ page, pages, href }: { page: number; pages: number; href: (page: number) => string }) {
  const shown = [...new Set([1, page - 1, page, page + 1, pages])].filter((number) => number >= 1 && number <= pages);
  return (
    <nav aria-label="목록 쪽 이동" className={styles.pagination}>
      {page > 1 && <Link href={href(page - 1)} prefetch={false} aria-label="이전 쪽"><ChevronLeft size={18} aria-hidden /></Link>}
      {shown.map((number, index) => (
        <span key={number}>
          {index > 0 && number - shown[index - 1] > 1 && <i aria-hidden>…</i>}
          <Link href={href(number)} prefetch={false} aria-current={number === page ? "page" : undefined}>{number}<span className="sr-only">쪽</span></Link>
        </span>
      ))}
      {page < pages && <Link href={href(page + 1)} prefetch={false} aria-label="다음 쪽"><ChevronRight size={18} aria-hidden /></Link>}
    </nav>
  );
}

export type LinkCount = { label: string; href: string; /** Null while it is not known. */ count: number | null };

/** Links to neighbouring pages, with how much each has. */
export function LinkCounts({ id, title, links }: { id: string; title: string; links: LinkCount[] }) {
  if (links.length === 0) return null;
  return (
    <nav aria-labelledby={id} className={styles.links}>
      <h2 id={id}>{title}</h2>
      <ul>{links.map(({ label, href, count }) => <li key={href}><Link href={href} prefetch={false}>{label}{count != null && <> <span>{count.toLocaleString("ko-KR")}</span></>}</Link></li>)}</ul>
    </nav>
  );
}
