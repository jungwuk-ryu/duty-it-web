import "server-only";

import type { Metadata } from "next";
import { byDeadline, byNewest, inManwon, SHIFT_KIND_LABELS, type JobsSummary, type MarketJob } from "./job-market";
import { JOB_REGIONS, type JobRegion } from "./job-regions";
import { getJobCanonicalUrl } from "./job-seo";
import { JOB_TYPES, type JobType } from "./job-types";
import { getJobTitle } from "./jobs";
import { getBreadcrumbList, getPageMetadata, SITE_ORIGIN, type Breadcrumb } from "./seo";
import { getKoreanDate } from "./seo-date";
import { WEBSITE_ID } from "./site-info";

/**
 * Pages that gather open postings by region, by type and by employer. Each stands on
 * its own list and its own numbers; one with too few postings for that is kept out of
 * search until it has them again.
 */
export const LEAST_LISTED = 5;
export const LANDING_PAGE_SIZE = 24;

export const JOB_SORTS = { newest: "최신 등록순", deadline: "마감 임박순" } as const;
export type JobSort = keyof typeof JOB_SORTS;

export type LandingQuery = {
  page: number;
  sort: JobSort;
  type: JobType | null;
  region: JobRegion | null;
  district: string | null;
};
export type LandingSearchParams = Record<string, string | string[] | undefined>;

export function readLandingQuery(params: LandingSearchParams): LandingQuery {
  const value = (name: string) => { const raw = params[name]; return (Array.isArray(raw) ? raw[0] : raw)?.trim() ?? ""; };
  const page = /^[1-9]\d{0,3}$/.test(value("page")) ? Number(value("page")) : 1;
  return {
    page,
    sort: value("sort") === "deadline" ? "deadline" : "newest",
    type: JOB_TYPES.find(({ slug }) => slug === value("type")) ?? null,
    region: JOB_REGIONS.find(({ slug }) => slug === value("region")) ?? null,
    district: value("district").slice(0, 20) || null,
  };
}

/** The address of a landing page with `query`, without what it starts out with. */
export function landingHref(path: string, { page = 1, sort = "newest", type = null, region = null, district = null }: Partial<LandingQuery>): string {
  const params = new URLSearchParams();
  if (type) params.set("type", type.slug);
  if (region) params.set("region", region.slug);
  if (district) params.set("district", district);
  if (sort !== "newest") params.set("sort", sort);
  if (page > 1) params.set("page", String(page));
  return params.size > 0 ? `${path}?${params}` : path;
}

export function filterLanding(jobs: readonly MarketJob[], { type, region, district }: Pick<LandingQuery, "type" | "region" | "district">): MarketJob[] {
  return jobs.filter((job) => (!type || type.matches(job)) && (!region || job.regions.includes(region.slug)) && (!district || job.district === district));
}

/** The jobs of one page, or null past the last. */
export function pageOf(jobs: readonly MarketJob[], { page, sort }: Pick<LandingQuery, "page" | "sort">): { jobs: MarketJob[]; pages: number } | null {
  const pages = Math.max(1, Math.ceil(jobs.length / LANDING_PAGE_SIZE));
  if (page > pages) return null;
  const sorted = sort === "deadline" ? byDeadline(jobs) : byNewest(jobs);
  return { jobs: sorted.slice((page - 1) * LANDING_PAGE_SIZE, page * LANDING_PAGE_SIZE), pages };
}

export function koreanDate(date: Date): string {
  const [year, month, day] = getKoreanDate(date)!.split("-").map(Number);
  return `${year}년 ${month}월 ${day}일`;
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
  if (pay) sentences.push(`월급이나 연봉을 적은 ${pay.values.length}건의 시작 금액은 한 달 기준 가운데 값이 ${inManwon(pay.middle)}이에요.`);
  if (soon > 0) sentences.push(`일주일 안에 접수를 마감하는 공고는 ${soon}건이에요.`);
  return sentences;
}

/** The same in the length of a search result. */
export function getLandingDescription(subject: string, summary: JobsSummary, readAt: Date): string {
  const [, month, day] = getKoreanDate(readAt)!.split("-").map(Number);
  const { total, careerKnown, newcomers, shiftKnown, shifts, pay } = summary;
  const facts = [
    careerKnown >= LEAST_LISTED && newcomers > 0 && newcomers < careerKnown ? `신규 지원 가능 ${newcomers}건` : null,
    ...(shiftKnown >= LEAST_LISTED && shifts.length > 1 ? shifts.filter(({ key }) => key !== "other").slice(0, 2).map(({ key, count }) => `${SHIFT_KIND_LABELS[key]} ${count}건`) : []),
    pay ? `월급 시작 금액 가운데 값 ${inManwon(pay.middle)}` : null,
  ].filter(Boolean).join(", ");
  return [
    `${month}월 ${day}일 기준 ${subject} 공고 ${total.toLocaleString("ko-KR")}건.`,
    facts && `${facts}.`,
    "급여와 근무 시간, 경력 조건, 마감일을 한눈에 비교해 보세요.",
  ].filter(Boolean).join(" ");
}

export function getLandingMetadata({ title, description, path, query, isListed }: {
  title: string; description: string; path: string; query: LandingQuery;
  /** Whether it has enough postings to be found by. */
  isListed: boolean;
}): Metadata {
  const href = landingHref(path, query);
  return getPageMetadata({
    title: query.page > 1 ? title.replace(/ \| 듀잇$/, ` (${query.page}쪽) | 듀잇`) : title,
    description, url: `${SITE_ORIGIN}${href}`,
    // Filtered, sorted and later pages only rearrange the same postings.
    index: isListed && href === path,
  });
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
