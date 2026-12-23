import type { ReactNode } from "react";
import { Bars, Landing, type LandingFilter } from "@/src/components/ui/Landing";
import styles from "@/src/components/ui/landing.module.css";
import { FACILITY_LABELS } from "@/src/lib/job-brief/facility";
import { JOB_SORTS, landingHref, type LandingQuery } from "@/src/lib/job-landing";
import { inManwon, SHIFT_KIND_LABELS, type JobSort, type JobsSummary, type MarketJob, type ShiftKind } from "@/src/lib/job-market";
import { LEAST_LISTED } from "@/src/lib/landing";
import type { Breadcrumb } from "@/src/lib/seo";
import { JobGrid } from "./JobGrid";

/** Open postings with something in common: their pay, shifts and employers in numbers, then each of them. */
export function JobsLanding({ path, breadcrumbs, heading, intro, sentences, summary, filters, query, page, now, before, children }: {
  path: string;
  breadcrumbs: readonly Breadcrumb[];
  heading: string;
  intro?: string;
  sentences: string[];
  summary: JobsSummary;
  filters: LandingFilter[];
  query: LandingQuery;
  page: { items: MarketJob[]; pages: number };
  now: Date;
  before?: ReactNode;
  children?: ReactNode;
}) {
  const isFiltered = query.type != null || query.region != null || query.district != null;
  return (
    <Landing breadcrumbs={breadcrumbs} heading={heading} intro={intro} sentences={sentences}
      before={<>{before}{summary.total > 0 && <SummaryPanel summary={summary} />}</>}
      list={{
        title: isFiltered ? "조건에 맞는 공고" : "모집 중인 공고", total: summary.total, filters,
        sorts: (Object.entries(JOB_SORTS) as [JobSort, string][]).map(([sort, label]) => ({ label, href: landingHref(path, { ...query, sort, page: 1 }), isCurrent: query.sort === sort })),
        grid: <JobGrid jobs={page.items} now={now} />,
        empty: isFiltered
          ? { message: "조건에 맞는 공고가 지금은 없어요.", label: "조건 지우기", href: path }
          : { message: "지금은 모집 중인 공고가 없어요.", label: "전체 채용 공고 보기", href: "/jobs" },
        page: query.page, pages: page.pages, pageHref: (number) => landingHref(path, { ...query, page: number }),
      }}>
      {children}
    </Landing>
  );
}

/** The numbers behind the page's sentences. */
function SummaryPanel({ summary }: { summary: JobsSummary }) {
  const { pay, shifts, shiftKnown, facilities, total } = summary;
  const tellsShifts = shiftKnown >= LEAST_LISTED && shifts.length > 1;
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
          <Bars rows={shifts.map(({ key, count }) => ({ label: SHIFT_KIND_LABELS[key], count, color: SHIFT_COLORS[key] }))} />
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

export const SHIFT_COLORS: Partial<Record<ShiftKind, string>> = {
  daytime: "var(--duit-shift-day)",
  dayEvening: "linear-gradient(90deg, var(--duit-shift-day) 50%, var(--duit-shift-evening) 50%)",
  night: "var(--duit-shift-night)",
  three: "linear-gradient(90deg, var(--duit-shift-day) 33.3%, var(--duit-shift-evening) 33.3% 66.6%, var(--duit-shift-night) 66.6%)",
};
