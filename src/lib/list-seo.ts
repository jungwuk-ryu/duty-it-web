import { getCursor, getEventFilters, getEventsSearchParams, type EventSearchParams } from "./event-query";
import { FEEDS } from "./feed";
import { getJobFilters, getJobsHref, type JobsSearchParams } from "./job-query";
import { numberedTitle, readPage } from "./landing";
import { getPageMetadata, SITE_ORIGIN, type Breadcrumb, type PageImage } from "./seo";
import { getVolunteerFilters, getVolunteersHref, getVolunteersPosition, type VolunteerSearchParams } from "./volunteer-query";

export const EVENTS_BREADCRUMBS: readonly Breadcrumb[] = [{ name: "듀잇", path: "/" }, { name: "대외활동·행사", path: "/events" }];
export const EVENTS_PAGE_HEADING = "간호대학생·간호사 대외활동";
export const EVENTS_PAGE_DESCRIPTION = "간호대학생 대외활동과 간호사 보수교육·학술대회 일정을 한곳에서 찾아보세요. 서포터즈·공모전·봉사·교육·인턴십을 신청 마감일과 시작일로 비교하고 주최 페이지에서 바로 신청할 수 있어요.";

export const JOBS_PAGE_HEADING = "간호사 채용 공고";
export const JOBS_PAGE_DESCRIPTION = "신규 간호사부터 경력 간호사까지, 병원·요양병원·복지시설·공공기관의 채용 공고를 급여, 근무 시간, 경력 조건, 마감일로 비교해 보세요. 고용24·잡알리오·병원 채용 페이지 원문으로 바로 이동해 지원할 수 있어요.";

export function getEventsListMetadata(params: EventSearchParams, knownTypes?: ReadonlySet<string>, image?: PageImage) {
  const filters = getEventFilters(params, knownTypes);
  const query = getEventsSearchParams(filters, getCursor(params));
  const url = `${SITE_ORIGIN}/events${query.size ? `?${query}` : ""}`;
  const index = !filters.searchKeyword && filters.hostId == null && filters.types.length === 0
    && filters.statusGroup === "ACTIVE" && filters.field === "CREATED_AT";
  return getPageMetadata({
    title: filters.searchKeyword ? `${filters.searchKeyword} 대외활동·행사 검색 | 듀잇` : `${EVENTS_PAGE_HEADING} | 봉사·서포터즈·공모전 | 듀잇`,
    description: EVENTS_PAGE_DESCRIPTION,
    url, index, image, feeds: [FEEDS.events],
  });
}

export function getJobsListMetadata(params: JobsSearchParams, image?: PageImage) {
  const filters = getJobFilters(params);
  const page = readPage(params);
  return getPageMetadata({
    title: numberedTitle(filters.searchKeyword ? `${filters.searchKeyword} 채용 공고 | 듀잇` : `${JOBS_PAGE_HEADING} | 신규·3교대·상근·지역별 | 듀잇`, page),
    description: JOBS_PAGE_DESCRIPTION,
    url: `${SITE_ORIGIN}${getJobsHref(filters, page)}`,
    // Every page of the whole list, and none of what someone looked for in it.
    index: getJobsHref(filters) === "/jobs",
    image, feeds: [FEEDS.jobs],
  });
}

export const VOLUNTEERS_PAGE_HEADING = "간호대학생·간호사 봉사활동";
export const VOLUNTEERS_PAGE_DESCRIPTION = "병원·보건소·치매안심센터·헌혈 캠페인처럼 간호와 가까운 봉사를 모았어요. 하는 일과 활동 요일, 시간, 장소, 모집 마감일을 비교하고 1365·VMS에서 바로 신청해 보세요.";

export function getVolunteersListMetadata(params: VolunteerSearchParams, image?: PageImage) {
  const filters = getVolunteerFilters(params);
  const position = getVolunteersPosition(params);
  return getPageMetadata({
    title: numberedTitle(filters.keyword ? `${filters.keyword} 봉사활동 | 듀잇` : `${VOLUNTEERS_PAGE_HEADING} | 병원·보건소·헌혈 봉사 | 듀잇`, position.page ?? 1),
    description: VOLUNTEERS_PAGE_DESCRIPTION,
    url: `${SITE_ORIGIN}${getVolunteersHref(filters, position)}`,
    index: getVolunteersHref(filters) === "/volunteers",
    image, feeds: [FEEDS.volunteers],
  });
}
