import "server-only";

import { findJobRegion, type JobRegion } from "./job-regions";
import { LEAST_LISTED, readPage, readParam, type LandingSearchParams } from "./landing";
import type { VolunteerProgram } from "./schemas/volunteer";
import { getKoreanDate, koreanDate } from "./seo-date";
import { byLastPosted, byRecruitmentEnd, type VolunteersSummary } from "./volunteer-market";
import { VOLUNTEER_SORTS, type VolunteerSort } from "./volunteer-query";
import { findVolunteerType, type VolunteerType } from "./volunteer-types";
import { getVolunteerRegion } from "./volunteers";

/** What is asked of a page that gathers the open programs of a region or a type. */
export type VolunteerLandingQuery = {
  page: number;
  sort: VolunteerSort;
  type: VolunteerType | null;
  region: JobRegion | null;
  district: string | null;
};

export function readVolunteerLandingQuery(params: LandingSearchParams): VolunteerLandingQuery {
  const sort = readParam(params, "sort");
  return {
    page: readPage(params),
    sort: Object.hasOwn(VOLUNTEER_SORTS, sort) ? sort as VolunteerSort : "deadline",
    type: findVolunteerType(readParam(params, "type")),
    region: findJobRegion(readParam(params, "region")),
    district: readParam(params, "district").slice(0, 20) || null,
  };
}

export function volunteerLandingHref(path: string, { page = 1, sort = "deadline", type = null, region = null, district = null }: Partial<VolunteerLandingQuery>): string {
  const params = new URLSearchParams();
  if (type) params.set("type", type.slug);
  if (region) params.set("region", region.slug);
  if (district) params.set("district", district);
  if (sort !== "deadline") params.set("sort", sort);
  if (page > 1) params.set("page", String(page));
  return params.size > 0 ? `${path}?${params}` : path;
}

export function filterPrograms(programs: readonly VolunteerProgram[], { type, region, district }: Pick<VolunteerLandingQuery, "type" | "region" | "district">): VolunteerProgram[] {
  return programs.filter((program) => (!type || type.matches(program))
    && (!region || getVolunteerRegion(program) === region)
    && (!district || program.sigungu === district));
}

export function sortPrograms(programs: readonly VolunteerProgram[], sort: VolunteerSort): VolunteerProgram[] {
  return sort === "latest" ? byLastPosted(programs) : byRecruitmentEnd(programs);
}

const many = (count: number) => `${count.toLocaleString("ko-KR")}개`;

/** What the open programs of `subject` have in common, in sentences that hold on their own when quoted. */
export function describeVolunteers(subject: string, { total, weekdaysKnown, weekends, recorded, soon }: VolunteersSummary, readAt: Date): string[] {
  if (total === 0) return [`${koreanDate(readAt)} 기준으로 모집 중인 ${subject} 봉사가 없어요.`];
  const sentences = [`${koreanDate(readAt)} 기준으로 모집 중인 ${subject} 봉사는 ${many(total)}예요.`];
  if (weekdaysKnown >= LEAST_LISTED && weekends > 0) sentences.push(`활동 요일을 적은 ${many(weekdaysKnown)} 가운데 토요일이나 일요일에 할 수 있는 봉사가 ${many(weekends)} 있어요.`);
  if (recorded > 0) sentences.push(recorded === total ? "모두 1365나 VMS에 올라온 봉사예요." : `1365나 VMS에 올라온 봉사는 ${many(recorded)}예요.`);
  if (soon > 0 && soon < total) sentences.push(`일주일 안에 신청 마감이 있는 봉사는 ${many(soon)}예요.`);
  return sentences;
}

/** The same in the length of a search result. */
export function getVolunteersDescription(subject: string, { total, weekdaysKnown, weekends }: VolunteersSummary, readAt: Date): string {
  const [, month, day] = getKoreanDate(readAt)!.split("-").map(Number);
  return [
    `${month}월 ${day}일 기준 모집 중인 ${subject} 봉사 ${many(total)}.`,
    weekdaysKnown >= LEAST_LISTED && weekends > 0 ? `주말에 할 수 있는 봉사 ${many(weekends)}.` : null,
    "하는 일과 활동 요일, 시간, 모집 마감일을 비교하고 1365·VMS에서 신청하세요.",
  ].filter(Boolean).join(" ");
}
