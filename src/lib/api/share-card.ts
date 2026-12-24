import "server-only";

import { eventTypeHeading, parseEventTypeSlug } from "../event-types";
import { getSharedArea, openJobs } from "../job-market";
import { findJobRegion } from "../job-regions";
import { getJobBrief } from "../job-seo";
import { JOB_STATS_HEADING } from "../job-stats";
import { findJobType } from "../job-types";
import { EVENTS_PAGE_HEADING, JOBS_PAGE_HEADING, VOLUNTEERS_PAGE_HEADING } from "../list-seo";
import type { PageImage } from "../seo";
import { getEventShareCard, getJobShareCard, getListShareCard, getShareImage, getVolunteerShareCard, type ShareCard } from "../share-card";
import { findVolunteerType } from "../volunteer-types";
import { areaText } from "../volunteers";
import { fetchCompany } from "./company";
import { fetchEventDetail } from "./event-detail";
import { getEventTypeCatalog } from "./event-types";
import { fetchJobDetail } from "./job-detail";
import { getJobMarketSoon } from "./job-market";
import { fetchVolunteer, fetchVolunteerOrganization } from "./volunteer-detail";

const [JOBS, EVENTS, VOLUNTEERS] = ["간호사 채용", "대외활동·행사", "봉사활동"];

/** The first sentence, which has no full stop on a card. */
const firstOf = (text: string) => text.split(/\.(?:\s|$)/)[0];

type Load = (id: string) => Promise<ShareCard | null> | ShareCard | null;

/** The card of a page by its address, the last part given. Every page that has one is here. */
const CARDS: Record<string, Load> = {
  "/": () => getListShareCard("간호사·간호대학생", "채용·대외활동·봉사를 한곳에서", "급여와 근무 시간, 모집 마감을 비교하고 내 근무표에 맞는 행사도 찾아보세요"),
  "/about": () => getListShareCard("서비스 소개", "간호사와 간호대학생을 위한 듀잇", "어떤 정보를 어디서 모아 어떻게 보여 주는지 알려드려요"),
  "/jobs": () => getListShareCard(JOBS, JOBS_PAGE_HEADING, "급여와 근무 시간, 경력 조건, 마감일을 한눈에 비교하세요"),
  "/jobs/stats": () => getListShareCard(JOBS, JOB_STATS_HEADING, "지역·근무 형태·기관 유형별 공고 수와 월급 시작 금액"),
  "/events": () => getListShareCard(EVENTS, EVENTS_PAGE_HEADING, "서포터즈·공모전·봉사와 보수교육·학술대회를 신청 마감과 월별 일정으로"),
  "/volunteers": () => getListShareCard(VOLUNTEERS, VOLUNTEERS_PAGE_HEADING, "하는 일과 활동 요일, 시간을 보고 1365·VMS에서 신청하세요"),
  "/jobs/:id": async (id) => {
    const job = await fetchJobDetail(id);
    return getJobShareCard(job, getJobBrief(job));
  },
  "/events/:id": async (id) => getEventShareCard(await fetchEventDetail(id)),
  "/volunteers/:id": async (id) => getVolunteerShareCard((await fetchVolunteer(id)).summary),
  "/jobs/types/:slug": (slug) => {
    const type = findJobType(slug);
    return type && getListShareCard(JOBS, type.heading, firstOf(type.rule));
  },
  "/jobs/regions/:slug": (slug) => {
    const region = findJobRegion(slug);
    return region && getListShareCard(JOBS, `${region.label} 간호사 채용`, "신규·3교대·상근 공고를 급여와 마감일로 비교하세요");
  },
  "/jobs/employers/:id": async (id) => {
    const [company, market] = await Promise.all([fetchCompany(id), getJobMarketSoon()]);
    const area = market && getSharedArea(openJobs(market).filter(({ job }) => job.company.id === company.id));
    return getListShareCard([JOBS, area].filter(Boolean).join(" · "), `${company.corpNm || "채용 기관"} 간호사 채용`, "모집 중인 공고를 급여와 근무 시간, 마감일로 비교하세요");
  },
  "/events/types/:slug": async (slug) => {
    const parsed = parseEventTypeSlug(slug);
    const type = parsed?.canonical && (await getEventTypeCatalog()).types.find(({ code }) => code === parsed.code);
    return type ? getListShareCard(EVENTS, eventTypeHeading(type), "신청 마감과 시작일을 비교하고 주최 페이지에서 바로 신청하세요") : null;
  },
  "/volunteers/types/:slug": (slug) => {
    const type = findVolunteerType(slug);
    return type && getListShareCard(VOLUNTEERS, type.heading, firstOf(type.rule));
  },
  "/volunteers/regions/:slug": (slug) => {
    const region = findJobRegion(slug);
    return region && getListShareCard(VOLUNTEERS, `${region.label} 병원·보건 봉사활동`, "하는 일과 활동 요일, 모집 마감일을 비교하세요");
  },
  "/volunteers/organizations/:id": async (id) => {
    const { organization } = await fetchVolunteerOrganization(id);
    const area = areaText({ ...organization, title: "", place: null, tags: [] });
    return getListShareCard([VOLUNTEERS, area].filter(Boolean).join(" · "), `${organization.name} 봉사활동`, "하는 일과 활동 요일, 모집 마감일을 확인하세요");
  },
};

/** The card of the page at `path`, or null where there is none. */
export async function loadShareCard(path: string): Promise<ShareCard | null> {
  if (Object.hasOwn(CARDS, path) && !path.includes(":")) return CARDS[path]("");
  const [, parent, last] = /^(\/.+)\/([^/]+)$/.exec(path) ?? [];
  if (!parent) return null;
  const pattern = `${parent}/:${/^[1-9]\d*$/.test(last) ? "id" : "slug"}`;
  return Object.hasOwn(CARDS, pattern) ? CARDS[pattern](last) : null;
}

/** The same as a page's metadata names it. */
export async function loadShareImage(path: string): Promise<PageImage | undefined> {
  const card = await loadShareCard(path);
  return card ? getShareImage(path, card) : undefined;
}
