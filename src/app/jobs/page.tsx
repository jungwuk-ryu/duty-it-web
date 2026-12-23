import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import JobFiltersForm from "@/src/components/JobFiltersForm";
import { JobGrid } from "@/src/components/jobs/JobCard";
import { ChipNav } from "@/src/components/jobs/JobsLanding";
import styles from "@/src/components/jobs/jobs-landing.module.css";
import Breadcrumbs from "@/src/components/ui/Breadcrumbs";
import { getJobMarketSoon } from "@/src/lib/api/job-market";
import {
  fetchJobPostings, JOB_CLOSE_TYPES, JOB_EMPLOYMENT_TYPES, JOB_WORK_REGIONS, JobPostingsFetchError,
  type JobCloseType, type JobEmploymentType, type JobWorkRegion,
} from "@/src/lib/api/jobs";
import { readJobBrief } from "@/src/lib/job-brief/brief";
import { describeJobs, getLandingStructuredData, LANDING_PAGE_SIZE } from "@/src/lib/job-landing";
import { openJobs, summarizeJobs, type MarketJob } from "@/src/lib/job-market";
import { getJobCursor, getJobFilters, getJobsHref, type JobFilters, type JobsSearchParams } from "@/src/lib/job-query";
import { JOB_REGIONS, jobRegionHref } from "@/src/lib/job-regions";
import { JOB_STATS_PATH } from "@/src/lib/job-stats";
import { JOB_TYPES, jobTypeHref } from "@/src/lib/job-types";
import { getJobsListMetadata, JOBS_PAGE_DESCRIPTION, JOBS_PAGE_HEADING } from "@/src/lib/list-seo";
import { serializeJsonLd, type Breadcrumb } from "@/src/lib/seo";

const WORK_REGION_LABELS: Record<JobWorkRegion, string> = {
  SEOUL: "서울", BUSAN: "부산", DAEGU: "대구", INCHEON: "인천", GWANGJU: "광주", DAEJEON: "대전", ULSAN: "울산", SEJONG: "세종", GYEONGGI: "경기", GANGWON: "강원", CHUNGBUK: "충북", CHUNGNAM: "충남", JEONBUK: "전북", JEONNAM: "전남", GYEONGBUK: "경북", GYEONGNAM: "경남", JEJU: "제주", ETC: "기타",
};
const EMPLOYMENT_TYPE_LABELS: Record<JobEmploymentType, string> = {
  FULL_TIME: "정규직", CONTRACT: "계약직", PART_TIME: "파트타임", DISPATCH: "파견직", INTERN: "인턴", ETC: "기타",
};
const CLOSE_TYPE_LABELS: Record<JobCloseType, string> = {
  FIXED: "마감일 있음", ON_HIRE: "채용 시 마감", ONGOING: "상시 모집",
};
const breadcrumbs: Breadcrumb[] = [{ name: "듀잇", path: "/" }, { name: "간호 채용", path: "/jobs" }];

type Props = { searchParams: Promise<JobsSearchParams> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  return getJobsListMetadata(await searchParams);
}

export default async function JobsPage({ searchParams }: Props) {
  const params = await searchParams;
  const filters = getJobFilters(params);
  const cursor = getJobCursor(params);
  const [postings, market] = await Promise.all([fetchJobsSafely(filters, cursor), getJobMarketSoon()]);
  if (postings == null) redirect(getJobsHref(filters, null));

  const now = new Date();
  const jobs = postings.content.map((job) => ({ job, brief: readJobBrief(job, now) }));
  const { hasNext, nextCursor } = postings.pageInfo;
  const conditions = getConditions(filters);
  const isFiltered = conditions.length > 0;
  const open = market && openJobs(market, now);
  const summary = open && summarizeJobs(open);

  return (
    <div className={styles.page}>
      {!isFiltered && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(getLandingStructuredData({
          path: getJobsHref(filters, cursor), name: JOBS_PAGE_HEADING, description: JOBS_PAGE_DESCRIPTION, jobs, breadcrumbs,
          total: summary?.total, readAt: market?.readAt,
        })) }} />
      )}
      <Breadcrumbs items={breadcrumbs} />
      <header className={styles.header}>
        <h1>{JOBS_PAGE_HEADING}</h1>
        {!isFiltered && !cursor && (
          <p className={styles.answer}>
            {summary && market ? describeJobs("간호사", summary, market.readAt).join(" ") : "병원, 요양병원, 복지시설과 공공기관의 간호사 공고를 급여와 근무 시간까지 비교해 보세요."}
            {" "}<Link href={JOB_STATS_PATH} prefetch={false} className={styles.more}>통계 자세히 보기</Link>
          </p>
        )}
      </header>

      <JobFiltersForm
        searchKeyword={filters.searchKeyword}
        workRegion={filters.workRegion ?? ""}
        employmentType={filters.employmentType ?? ""}
        closeType={filters.closeType ?? ""}
        workRegionOptions={[{ value: "", label: "전체 지역" }, ...JOB_WORK_REGIONS.map((value) => ({ value, label: WORK_REGION_LABELS[value] }))]}
        employmentTypeOptions={[{ value: "", label: "전체 고용 형태" }, ...JOB_EMPLOYMENT_TYPES.map((value) => ({ value, label: EMPLOYMENT_TYPE_LABELS[value] }))]}
        closeTypeOptions={[{ value: "", label: "전체 마감 방식" }, ...JOB_CLOSE_TYPES.map((value) => ({ value, label: CLOSE_TYPE_LABELS[value] }))]}
      />
      {!isFiltered && !cursor && <Browse open={open} />}

      <section aria-labelledby="jobs-title" className={styles.list}>
        <div className={styles.toolbar}>
          <h2 id="jobs-title">{isFiltered ? conditions.join(" · ") : cursor ? "이어지는 채용 공고" : "새로 올라온 공고"}</h2>
          {(isFiltered || cursor) && <Link href="/jobs" className={styles.reset}>{isFiltered ? "조건 지우기" : "첫 페이지로"}</Link>}
        </div>
        {jobs.length > 0 ? <JobGrid jobs={jobs} now={now} /> : (
          <div className={styles.empty}>
            <p>조건에 맞는 채용 공고가 없어요. 검색어를 줄이거나 조건을 하나씩 빼 보세요.</p>
            <Link href="/jobs">전체 채용 공고 보기<ArrowRight size={16} aria-hidden /></Link>
          </div>
        )}
        {hasNext && nextCursor && (
          <nav aria-label="채용 공고 페이지 이동" className={styles.next}>
            <Link href={getJobsHref(filters, nextCursor)}>다음 채용 공고 보기<ArrowRight size={16} aria-hidden /></Link>
          </nav>
        )}
      </section>
    </div>
  );
}

/** Ways in by what a nurse looks for first. Without counts while the postings are still being read. */
function Browse({ open }: { open: readonly MarketJob[] | null }) {
  const counted = <Item,>(items: readonly Item[], label: (item: Item) => string, href: (item: Item) => string, matches: (item: Item, job: MarketJob) => boolean) =>
    items.map((item) => ({ label: label(item), href: href(item), count: open?.filter((job) => matches(item, job)).length })).filter(({ count }) => count !== 0);
  return (
    <div className={styles.browse}>
      <ChipNav label="조건" name="근무 조건과 부서로 보기" options={counted(JOB_TYPES, (type) => type.label, jobTypeHref, (type, job) => type.matches(job))} />
      <ChipNav label="지역" name="지역으로 보기" options={counted(JOB_REGIONS, (region) => region.label, jobRegionHref, (region, job) => job.regions.includes(region.slug))} />
    </div>
  );
}

async function fetchJobsSafely(filters: JobFilters, cursor: string | null) {
  try {
    return await fetchJobPostings({
      cursor,
      searchKeyword: filters.searchKeyword,
      workRegions: filters.workRegion ? [filters.workRegion] : [],
      employmentTypes: filters.employmentType ? [filters.employmentType] : [],
      closeTypes: filters.closeType ? [filters.closeType] : [],
      size: LANDING_PAGE_SIZE,
    });
  } catch (error) {
    if (cursor != null && error instanceof JobPostingsFetchError && error.status === 400) return null;
    throw error;
  }
}

function getConditions(filters: JobFilters): string[] {
  return [
    filters.searchKeyword && `“${filters.searchKeyword}” 검색`,
    filters.workRegion && WORK_REGION_LABELS[filters.workRegion],
    filters.employmentType && EMPLOYMENT_TYPE_LABELS[filters.employmentType],
    filters.closeType && CLOSE_TYPE_LABELS[filters.closeType],
  ].filter((condition): condition is string => Boolean(condition));
}
