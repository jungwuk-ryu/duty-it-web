import "server-only";

import { byDeadline, byNewest, inManwon, SHIFT_KIND_LABELS, type JobSort, type JobsSummary, type MarketJob } from "./job-market";
import { JOB_REGIONS, type JobRegion } from "./job-regions";
import { getJobCanonicalUrl } from "./job-seo";
import { JOB_TYPES, type JobType } from "./job-types";
import { getJobTitle } from "./jobs";
import { LEAST_LISTED, readPage, readParam, type LandingSearchParams } from "./landing";
import { getBreadcrumbList, SITE_ORIGIN, type Breadcrumb } from "./seo";
import { getKoreanDate, koreanDate } from "./seo-date";
import { WEBSITE_ID } from "./site-info";

export const JOB_SORTS: Record<JobSort, string> = { newest: "최신순", deadline: "마감 임박순" };

export type LandingQuery = {
  page: number;
  sort: JobSort;
  /** The order the page starts out with. */
  firstSort?: JobSort;
  type: JobType | null;
  region: JobRegion | null;
  district: string | null;
};

export function readLandingQuery(params: LandingSearchParams, firstSort: JobSort = "newest"): LandingQuery {
  const value = (name: string) => readParam(params, name);
  const sort = value("sort");
  return {
    page: readPage(params), firstSort,
    sort: Object.hasOwn(JOB_SORTS, sort) ? sort as JobSort : firstSort,
    type: JOB_TYPES.find(({ slug }) => slug === value("type")) ?? null,
    region: JOB_REGIONS.find(({ slug }) => slug === value("region")) ?? null,
    district: value("district").slice(0, 20) || null,
  };
}

/** The address of a landing page with `query`, without what it starts out with. */
export function landingHref(path: string, { page = 1, firstSort = "newest", sort = firstSort, type = null, region = null, district = null }: Partial<LandingQuery>): string {
  const params = new URLSearchParams();
  if (type) params.set("type", type.slug);
  if (region) params.set("region", region.slug);
  if (district) params.set("district", district);
  if (sort !== firstSort) params.set("sort", sort);
  if (page > 1) params.set("page", String(page));
  return params.size > 0 ? `${path}?${params}` : path;
}

export function filterLanding(jobs: readonly MarketJob[], { type, region, district }: Pick<LandingQuery, "type" | "region" | "district">): MarketJob[] {
  return jobs.filter((job) => (!type || type.matches(job)) && (!region || job.regions.includes(region.slug)) && (!district || job.district === district));
}

export function sortLanding(jobs: readonly MarketJob[], sort: JobSort): MarketJob[] {
  return sort === "deadline" ? byDeadline(jobs) : byNewest(jobs);
}

/** Whether the shifts of postings can be compared: enough of them say, and they do not all have one kind in common. */
export function comparesShifts({ shiftKnown, shifts }: Pick<JobsSummary, "shiftKnown" | "shifts">): boolean {
  return shiftKnown >= LEAST_LISTED && shifts.length > 1 && shifts[0].count < shiftKnown;
}

/** `월급이나 연봉을 적은 120건`, and of which postings where some were left out. */
export function paySample({ pay, payOf }: Pick<JobsSummary, "pay" | "payOf">): string | null {
  return pay && `${payOf ? `${payOf} 가운데 ` : ""}월급이나 연봉을 적은 ${pay.values.length}건`;
}

/**
 * What the open postings of `subject` have in common, in sentences that hold on their
 * own when quoted. Counts are of the postings that say, and what few say is left out.
 */
export function describeJobs(subject: string, summary: JobsSummary, readAt: Date): string[] {
  const { total, careerKnown, newcomers, pay, soon } = summary;
  if (total === 0) return [`${koreanDate(readAt)} 기준으로 모집 중인 ${subject} 공고가 없어요.`];
  const sentences = [`${koreanDate(readAt)} 기준으로 모집 중인 ${subject} 공고는 ${total.toLocaleString("ko-KR")}건이에요.`];
  if (careerKnown >= LEAST_LISTED && newcomers < careerKnown && newcomers > 0) sentences.push(`신규 간호사도 지원할 수 있는 공고가 ${newcomers}건 있어요.`);
  if (pay) sentences.push(`${paySample(summary)}의 시작 금액은 한 달 기준 가운데 값이 ${inManwon(pay.middle)}이에요.`);
  if (soon > 0 && soon < total) sentences.push(`일주일 안에 접수를 마감하는 공고는 ${soon}건이에요.`);
  return sentences;
}

/** The same in the length of a search result. */
export function getLandingDescription(subject: string, summary: JobsSummary, readAt: Date): string {
  const [, month, day] = getKoreanDate(readAt)!.split("-").map(Number);
  const { total, careerKnown, newcomers, shifts, pay } = summary;
  const facts = [
    careerKnown >= LEAST_LISTED && newcomers > 0 && newcomers < careerKnown ? `신규 지원 가능 ${newcomers}건` : null,
    ...(comparesShifts(summary) ? shifts.filter(({ key }) => key !== "other").slice(0, 2).map(({ key, count }) => `${SHIFT_KIND_LABELS[key]} ${count}건`) : []),
    pay ? `월급 시작 금액 가운데 값 ${inManwon(pay.middle)}` : null,
  ].filter(Boolean).join(", ");
  return [
    `${month}월 ${day}일 기준 ${subject} 공고 ${total.toLocaleString("ko-KR")}건.`,
    facts && `${facts}.`,
    "급여와 근무 시간, 경력 조건, 마감일을 한눈에 비교해 보세요.",
  ].filter(Boolean).join(" ");
}

export function getLandingStructuredData({ path, name, description, jobs, total, breadcrumbs, readAt, about }: {
  path: string; name: string; description: string; jobs: readonly Pick<MarketJob, "job">[]; breadcrumbs: readonly Breadcrumb[];
  /** Unknown until every posting has been read. */
  total?: number; readAt?: Date;
  about?: Record<string, unknown>;
}) {
  const url = `${SITE_ORIGIN}${path}`;
  const { "@context": context, ...breadcrumb } = getBreadcrumbList(breadcrumbs);
  return {
    "@context": context,
    "@graph": [
      {
        "@type": "CollectionPage", "@id": `${url}#page`, url, inLanguage: "ko-KR", name, description,
        ...(readAt ? { dateModified: readAt.toISOString() } : {}), isPartOf: { "@id": WEBSITE_ID },
        breadcrumb: { "@id": `${url}#breadcrumb` }, mainEntity: { "@id": `${url}#jobs` },
        ...(about ? { about } : {}),
      },
      {
        "@type": "ItemList", "@id": `${url}#jobs`, name, ...(total != null ? { numberOfItems: total } : {}),
        itemListElement: jobs.map(({ job }, index) => ({
          "@type": "ListItem", position: index + 1, url: getJobCanonicalUrl(job.id),
          name: job.company.corpNm ? `${job.company.corpNm} ${getJobTitle(job)}` : getJobTitle(job),
        })),
      },
      { ...breadcrumb, "@id": `${url}#breadcrumb` },
    ],
  };
}
