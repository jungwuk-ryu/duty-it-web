import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import JobFiltersForm from "@/src/components/JobFiltersForm";
import { JobGrid } from "@/src/components/jobs/JobGrid";
import Breadcrumbs from "@/src/components/ui/Breadcrumbs";
import { ChipNav, ListTitle, Pagination } from "@/src/components/ui/Landing";
import styles from "@/src/components/ui/landing.module.css";
import { SearchScopes, SingleWords } from "@/src/components/ui/SearchScopes";
import { getJobMarket } from "@/src/lib/api/job-market";
import { countFound } from "@/src/lib/api/search-counts";
import { loadShareImage } from "@/src/lib/api/share-card";
import { getLandingStructuredData, JOB_SORTS } from "@/src/lib/job-landing";
import { inManwon, openJobs, summarizeJobs, type MarketJob } from "@/src/lib/job-market";
import {
  getJobFilters, getJobsHref, JOB_CLOSE_TYPES, JOB_EMPLOYMENT_TYPES, JOB_WORK_REGIONS,
  type JobCloseType, type JobEmploymentType, type JobFilters, type JobsSearchParams,
} from "@/src/lib/job-query";
import { JOB_REGIONS, jobRegionHref, WORK_REGION_LABELS } from "@/src/lib/job-regions";
import { findJobs } from "@/src/lib/job-search";
import { JOB_STATS_PATH } from "@/src/lib/job-stats";
import { findJobType, JOB_TYPES, jobTypeHref } from "@/src/lib/job-types";
import { paginate, readPage } from "@/src/lib/landing";
import { getJobsListMetadata, JOBS_PAGE_DESCRIPTION, JOBS_PAGE_HEADING } from "@/src/lib/list-seo";
import { serializeJsonLd, type Breadcrumb } from "@/src/lib/seo";

const EMPLOYMENT_TYPE_LABELS: Record<JobEmploymentType, string> = {
  FULL_TIME: "정규직", CONTRACT: "계약직", PART_TIME: "파트타임", DISPATCH: "파견직", INTERN: "인턴", ETC: "기타",
};
const CLOSE_TYPE_LABELS: Record<JobCloseType, string> = {
  FIXED: "마감일 있음", ON_HIRE: "채용 시 마감", ONGOING: "상시 모집",
};
type SortLabels = readonly (readonly [JobFilters["sort"], string])[];
const SORTS: SortLabels = [[null, JOB_SORTS.newest], ["deadline", JOB_SORTS.deadline]];
const SEARCH_SORTS: SortLabels = [[null, "관련도순"], ["newest", JOB_SORTS.newest], ["deadline", JOB_SORTS.deadline]];
const breadcrumbs: Breadcrumb[] = [{ name: "듀잇", path: "/" }, { name: "간호 채용", path: "/jobs" }];

type Props = { searchParams: Promise<JobsSearchParams> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  return getJobsListMetadata(await searchParams, await loadShareImage("/jobs"));
}

export default async function JobsPage({ searchParams }: Props) {
  const params = await searchParams;
  const [filters, page] = [getJobFilters(params), readPage(params)];
  const market = await getJobMarket();
  const now = new Date();
  const open = openJobs(market, now);
  const type = filters.type ? findJobType(filters.type) : null;
  const fitting = findJobs(open, filters);
  const found = type ? fitting.filter(type.matches) : fitting;
  const shown = paginate(found, page);
  if (!shown) redirect(getJobsHref(filters));

  const conditions = [
    filters.searchKeyword && `“${filters.searchKeyword}” 검색`,
    filters.workRegion && WORK_REGION_LABELS[filters.workRegion],
    filters.employmentType && EMPLOYMENT_TYPE_LABELS[filters.employmentType],
    filters.closeType && CLOSE_TYPE_LABELS[filters.closeType],
    type?.label,
  ].filter(Boolean);
  const isFiltered = conditions.length > 0;
  const isFront = !isFiltered && page === 1;
  const pay = isFront ? summarizeJobs(open).pay : null;

  return (
    <div className={styles.page}>
      {!isFiltered && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(getLandingStructuredData({
          path: getJobsHref(filters, page), name: JOBS_PAGE_HEADING, description: JOBS_PAGE_DESCRIPTION, jobs: shown.items, breadcrumbs,
          total: found.length, readAt: market.readAt,
        })) }} />
      )}
      <Breadcrumbs items={breadcrumbs} />
      <header className={styles.header}>
        <h1>{JOBS_PAGE_HEADING}</h1>
        {isFront && (
          <p className={styles.status}>
            {pay && <span>월급 가운데 값 <strong>{inManwon(pay.middle)}</strong></span>}
            <Link href={JOB_STATS_PATH} prefetch={false}>채용 통계<ArrowRight size={16} aria-hidden /></Link>
          </p>
        )}
      </header>

      <JobFiltersForm
        key={getJobsHref(filters)}
        searchKeyword={filters.searchKeyword}
        workRegion={filters.workRegion ?? ""}
        employmentType={filters.employmentType ?? ""}
        closeType={filters.closeType ?? ""}
        workRegionOptions={[{ value: "", label: "전체 지역" }, ...JOB_WORK_REGIONS.map((value) => ({ value, label: WORK_REGION_LABELS[value] }))]}
        employmentTypeOptions={[{ value: "", label: "전체 고용 형태" }, ...JOB_EMPLOYMENT_TYPES.map((value) => ({ value, label: EMPLOYMENT_TYPE_LABELS[value] }))]}
        closeTypeOptions={[{ value: "", label: "전체 마감 방식" }, ...JOB_CLOSE_TYPES.map((value) => ({ value, label: CLOSE_TYPE_LABELS[value] }))]}
      />
      {filters.searchKeyword && <div className={styles.browse}><SearchScopes keyword={filters.searchKeyword} current="jobs" counts={await countFound(filters.searchKeyword)} /></div>}
      {isFront && <Browse open={open} />}

      <section aria-labelledby="jobs-title" className={styles.list}>
        <div className={styles.toolbar}>
          <ListTitle id="jobs-title" title={isFiltered ? conditions.join(" · ") : "모집 중인 공고"} count={`${found.length.toLocaleString("ko-KR")}건`} readAt={market.readAt} />
          <ul className={styles.sorts} aria-label="정렬">
            {found.length > 1 && (filters.searchKeyword ? SEARCH_SORTS : SORTS).map(([sort, label]) => (
              <li key={label}><Link href={getJobsHref({ ...filters, sort })} prefetch={false} rel="nofollow" scroll={false} aria-current={filters.sort === sort || undefined}>{label}</Link></li>
            ))}
            {isFiltered && <li><Link href="/jobs">조건 지우기</Link></li>}
          </ul>
        </div>
        {isFiltered && <Kinds filters={filters} fitting={fitting} />}
        {found.length > 0 ? <JobGrid jobs={shown.items} now={now} /> : (
          <>
            <SingleWords keyword={filters.searchKeyword} search={(searchKeyword) => ({
              href: getJobsHref({ ...filters, searchKeyword }), count: findJobs(open, { ...filters, searchKeyword }).length,
            })} />
            <div className={styles.empty}>
              <p>조건에 맞는 공고가 없어요.</p>
              <Link href="/jobs">전체 채용 공고 보기<ArrowRight size={16} aria-hidden /></Link>
            </div>
            <Browse open={open} />
          </>
        )}
        {shown.pages > 1 && <Pagination page={page} pages={shown.pages} href={(number) => getJobsHref(filters, number)} />}
      </section>
    </div>
  );
}

/** Ways in by what a nurse looks for first. */
function Browse({ open }: { open: readonly MarketJob[] }) {
  const counted = <Item,>(items: readonly Item[], label: (item: Item) => string, href: (item: Item) => string, matches: (item: Item, job: MarketJob) => boolean) =>
    items.map((item) => ({ label: label(item), href: href(item), count: open.filter((job) => matches(item, job)).length })).filter(({ count }) => count > 0);
  return (
    <div className={styles.browse}>
      <ChipNav name="근무 조건과 부서로 보기" options={counted(JOB_TYPES, (type) => type.label, jobTypeHref, (type, job) => type.matches(job))} />
      <ChipNav name="지역으로 보기" options={counted(JOB_REGIONS, (region) => region.label, jobRegionHref, (region, job) => job.regions.includes(region.slug))} />
    </div>
  );
}

/** What was found, to narrow down by the kinds of jobs in it. */
function Kinds({ filters, fitting }: { filters: JobFilters; fitting: readonly MarketJob[] }) {
  const kinds = JOB_TYPES.map(({ slug, label, matches }) => ({
    label, href: getJobsHref({ ...filters, type: slug }), count: fitting.filter(matches).length, isCurrent: filters.type === slug,
  })).filter(({ count, isCurrent }) => isCurrent || (count > 0 && count < fitting.length));
  if (kinds.length === 0) return null;
  return <ChipNav name="조건으로 좁히기" isFilter options={[{ label: "조건 전체", href: getJobsHref({ ...filters, type: null }), count: fitting.length, isCurrent: filters.type == null }, ...kinds]} />;
}
