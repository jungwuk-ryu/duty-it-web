import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import Breadcrumbs from "@/src/components/ui/Breadcrumbs";
import { FACILITY_LABELS } from "@/src/lib/job-brief/facility";
import { JOB_SORTS, landingHref, type JobSort, type LandingQuery } from "@/src/lib/job-landing";
import { inManwon, SHIFT_KIND_LABELS, type JobsSummary, type MarketJob, type ShiftKind } from "@/src/lib/job-market";
import type { Breadcrumb } from "@/src/lib/seo";
import { ChipRow } from "./ChipRow";
import { JobGrid } from "./JobCard";
import styles from "./jobs-landing.module.css";

type ChipOption = { label: string; href: string; count?: number; isCurrent?: boolean };
export type LandingFilter = { label: string; options: ChipOption[] };

/** A page that gathers open postings: what they have in common in numbers, then the postings. */
export function JobsLanding({ path, breadcrumbs, heading, intro, sentences, summary, filters, query, page, now, before, children }: {
  path: string;
  breadcrumbs: readonly Breadcrumb[];
  heading: string;
  /** What the page gathers, before the numbers. */
  intro?: string;
  sentences: string[];
  summary: JobsSummary;
  filters: LandingFilter[];
  query: LandingQuery;
  page: { jobs: MarketJob[]; pages: number };
  now: Date;
  before?: ReactNode;
  children?: ReactNode;
}) {
  const isFiltered = query.type != null || query.region != null || query.district != null;
  return (
    <div className={styles.page}>
      <Breadcrumbs items={breadcrumbs} />
      <header className={styles.header}>
        <h1>{heading}</h1>
        {intro && <p className={styles.intro}>{intro}</p>}
        <p className={styles.answer}>{sentences.join(" ")}</p>
      </header>
      {before}
      {summary.total > 0 && <SummaryPanel summary={summary} />}

      <section aria-labelledby="jobs-title" className={styles.list}>
        <div className={styles.toolbar}>
          <h2 id="jobs-title">{isFiltered ? "조건에 맞는 공고" : "모집 중인 공고"} <span>{summary.total.toLocaleString("ko-KR")}건</span></h2>
          {summary.total > 1 && (
            <ul className={styles.sorts} aria-label="정렬">
              {(Object.entries(JOB_SORTS) as [JobSort, string][]).map(([sort, label]) => (
                <li key={sort}><Link href={landingHref(path, { ...query, sort, page: 1 })} prefetch={false} rel="nofollow" scroll={false} aria-current={query.sort === sort || undefined}>{label}</Link></li>
              ))}
            </ul>
          )}
        </div>
        {filters.filter(({ options }) => options.length > 1).map(({ label, options }) => (
          <ChipNav key={label} label={label} name={`${label}으로 좁히기`} options={options} isFilter />
        ))}
        {page.jobs.length > 0
          ? <JobGrid jobs={page.jobs} now={now} />
          : (
            <div className={styles.empty}>
              <p>{isFiltered ? "조건에 맞는 공고가 지금은 없어요." : "지금은 모집 중인 공고가 없어요."}</p>
              <Link href={isFiltered ? path : "/jobs"}>{isFiltered ? "조건 지우기" : "전체 채용 공고 보기"}<ArrowRight size={16} aria-hidden /></Link>
            </div>
          )}
        {page.pages > 1 && <Pagination path={path} query={query} pages={page.pages} />}
      </section>
      {children}
    </div>
  );
}

/** Ways to narrow a list down, or in to the pages below it. */
export function ChipNav({ label, name, options, isFilter = false }: {
  label: string;
  /** What screen readers call it. */
  name: string;
  options: ChipOption[];
  /** The links only rearrange this page, so search engines need not follow them. */
  isFilter?: boolean;
}) {
  return (
    <nav className={styles.filters} aria-label={name}>
      <span aria-hidden>{label}</span>
      <ChipRow>
        {options.map(({ label: text, href, count, isCurrent }) => (
          <li key={href}><Link href={href} prefetch={false} rel={isFilter ? "nofollow" : undefined} scroll={!isFilter} aria-current={isCurrent || undefined}>{text}{count != null && <span>{count.toLocaleString("ko-KR")}</span>}</Link></li>
        ))}
      </ChipRow>
    </nav>
  );
}

/** The numbers behind the page's sentences. */
function SummaryPanel({ summary }: { summary: JobsSummary }) {
  const { pay, shifts, shiftKnown, facilities, total } = summary;
  const shiftCounts = shifts.filter(({ count }) => count > 0);
  const tellsShifts = shiftKnown >= 5 && shiftCounts.length > 1;
  if (!pay && !tellsShifts && facilities.length < 2) return null;
  return (
    <div className={styles.panel}>
      {pay && (
        <section aria-label="월급 시작 금액">
          <h2>월급 시작 금액</h2>
          <p className={styles.figure}><strong>{inManwon(pay.middle)}</strong><span>가운데 값</span></p>
          <p className={styles.small}>가운데 절반이 {inManwon(pay.low).replace("만원", "")}~{inManwon(pay.high)}이에요. 월급이나 연봉을 적은 {pay.values.length}건으로 셌어요.</p>
        </section>
      )}
      {tellsShifts && (
        <section aria-label="근무 형태">
          <h2>근무 형태</h2>
          <Bars rows={shiftCounts.map(({ key, count }) => ({ label: SHIFT_KIND_LABELS[key], count, color: SHIFT_COLORS[key] }))} />
          {shiftKnown < total && <p className={styles.small}>근무 형태를 적은 {shiftKnown}건으로 셌어요.</p>}
        </section>
      )}
      {facilities.length > 1 && (
        <section aria-label="일하는 곳">
          <h2>일하는 곳</h2>
          <Bars rows={facilities.map(({ key, count }) => ({ label: FACILITY_LABELS[key], count }))} />
        </section>
      )}
    </div>
  );
}

const SHIFT_COLORS: Partial<Record<ShiftKind, string>> = {
  daytime: "var(--duit-shift-day)",
  dayEvening: "linear-gradient(90deg, var(--duit-shift-day) 50%, var(--duit-shift-evening) 50%)",
  night: "var(--duit-shift-night)",
  three: "linear-gradient(90deg, var(--duit-shift-day) 33.3%, var(--duit-shift-evening) 33.3% 66.6%, var(--duit-shift-night) 66.6%)",
};

function Bars({ rows }: { rows: { label: string; count: number; color?: string }[] }) {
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

function Pagination({ path, query, pages }: { path: string; query: LandingQuery; pages: number }) {
  const { page } = query;
  const shown = [...new Set([1, page - 1, page, page + 1, pages])].filter((number) => number >= 1 && number <= pages);
  return (
    <nav aria-label="공고 목록 쪽 이동" className={styles.pagination}>
      {page > 1 && <Link href={landingHref(path, { ...query, page: page - 1 })} prefetch={false} aria-label="이전 쪽"><ChevronLeft size={18} aria-hidden /></Link>}
      {shown.map((number, index) => (
        <span key={number}>
          {index > 0 && number - shown[index - 1] > 1 && <i aria-hidden>…</i>}
          <Link href={landingHref(path, { ...query, page: number })} prefetch={false} aria-current={number === page ? "page" : undefined}>{number}<span className="sr-only">쪽</span></Link>
        </span>
      ))}
      {page < pages && <Link href={landingHref(path, { ...query, page: page + 1 })} prefetch={false} aria-label="다음 쪽"><ChevronRight size={18} aria-hidden /></Link>}
    </nav>
  );
}

export type LinkCount = { label: string; href: string; count: number };

/** Links to neighbouring pages, with how much each has. */
export function LinkCounts({ id, title, note, links }: { id: string; title: string; note?: string; links: LinkCount[] }) {
  if (links.length === 0) return null;
  return (
    <nav aria-labelledby={id} className={styles.links}>
      <h2 id={id}>{title}</h2>
      {note && <p>{note}</p>}
      <ul>{links.map(({ label, href, count }) => <li key={href}><Link href={href} prefetch={false}>{label} <span>{count.toLocaleString("ko-KR")}</span></Link></li>)}</ul>
    </nav>
  );
}
