import { getCursor, getEventFilters, getEventsSearchParams, type EventSearchParams } from "./event-query";
import { getJobCursor, getJobFilters, getJobsHref, type JobsSearchParams } from "./job-query";
import { getPageMetadata, SITE_ORIGIN } from "./seo";

export const EVENTS_PAGE_HEADING = "간호대학생·간호사 대외활동";
export const EVENTS_PAGE_DESCRIPTION = "간호대학생 대외활동과 간호사 참여 행사를 찾아보세요. 봉사·서포터즈·공모전부터 학술대회·교육까지, 주최기관과 모집 기간을 확인하고 관심 활동을 북마크하세요.";

export const JOBS_PAGE_HEADING = "간호사 채용 공고";
export const JOBS_PAGE_DESCRIPTION = "신규 간호사부터 경력 간호사까지, 병원·요양병원·복지시설·공공기관의 채용 공고를 급여, 근무 시간, 경력 조건, 마감일로 비교해 보세요. 고용24·잡알리오·병원 채용 페이지 원문으로 바로 이동해 지원할 수 있어요.";

export function getEventsListMetadata(params: EventSearchParams, knownTypes?: ReadonlySet<string>) {
  const filters = getEventFilters(params, knownTypes);
  const query = getEventsSearchParams(filters, getCursor(params));
  const url = `${SITE_ORIGIN}/events${query.size ? `?${query}` : ""}`;
  const index = !filters.searchKeyword && filters.hostId == null && filters.types.length === 0
    && filters.statusGroup === "ACTIVE" && filters.field === "CREATED_AT";
  return getPageMetadata({
    title: filters.searchKeyword ? `${filters.searchKeyword} 대외활동·행사 검색 | 듀잇` : `${EVENTS_PAGE_HEADING} | 봉사·서포터즈·공모전 | 듀잇`,
    description: EVENTS_PAGE_DESCRIPTION,
    url, index,
  });
}

export function getJobsListMetadata(params: JobsSearchParams) {
  const filters = getJobFilters(params);
  return getPageMetadata({
    title: filters.searchKeyword ? `${filters.searchKeyword} 채용 공고 | 듀잇` : `${JOBS_PAGE_HEADING} | 신규·3교대·상근·지역별 | 듀잇`,
    description: JOBS_PAGE_DESCRIPTION,
    url: `${SITE_ORIGIN}${getJobsHref(filters, getJobCursor(params))}`,
    index: !filters.searchKeyword && !filters.workRegion && !filters.employmentType && !filters.closeType,
  });
}
