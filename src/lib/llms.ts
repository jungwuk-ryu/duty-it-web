import "server-only";

import type { EventMarket } from "./api/event-market";
import { describeEvents, openEvents, summarizeEvents } from "./event-landing";
import { eventTypeHref, type EventTypeInfo } from "./event-types";
import { FEEDS } from "./feed";
import { describeJobs } from "./job-landing";
import { openJobs, summarizeJobs, type JobMarket } from "./job-market";
import { JOB_REGIONS, jobRegionHref } from "./job-regions";
import { JOB_STATS_HEADING, JOB_STATS_PATH } from "./job-stats";
import { JOB_TYPES, jobTypeHref } from "./job-types";
import { listJobPages, listVolunteerPages } from "./list-pages";
import { SITE_ORIGIN } from "./seo";
import { CONTACT_EMAIL, INFORMATION_POLICIES, OFFICIAL_APP_LINKS, SERVICE_FAQS, SERVICE_OVERVIEW, SITE_INTRO } from "./site-info";
import { describeVolunteers } from "./volunteer-landing";
import { openPrograms, summarizeVolunteers, type VolunteerMarket } from "./volunteer-market";
import { VOLUNTEER_TYPES, volunteerTypeHref } from "./volunteer-types";
import { volunteerRegionHref } from "./volunteers";

type LlmsSource = {
  /** DuIt's current types with a page of their own. */
  eventTypes: readonly EventTypeInfo[];
  /** Null while they cannot be read. The text then goes without figures. */
  events: EventMarket | null;
  jobs: JobMarket | null;
  volunteers: VolunteerMarket | null;
};
type Link = { name: string; path: string; about?: string | null };

const link = ({ name, path, about }: Link) => `- [${name}](${SITE_ORIGIN}${path})${about ? `: ${about}` : ""}`;

function section(title: string, text: string, links: readonly Link[]): string | null {
  return links.length > 0 ? [`## ${title}`, text, ...links.map(link)].join("\n") : null;
}

/** /llms.txt: what DuIt is and where each kind of list is, for tools that read text. */
export function getLlmsText({ eventTypes, events, jobs, volunteers }: LlmsSource, now = new Date()): string {
  const open = { events: events && openEvents(events.events, now), jobs: jobs && openJobs(jobs, now), programs: volunteers && openPrograms(volunteers, now) };
  const paths = new Set([...open.jobs ? listJobPages(open.jobs) : [], ...open.programs ? listVolunteerPages(open.programs, now) : []].map(({ path }) => path));
  // As the sitemap: a page with too little on it is not told of.
  const jobPages = (links: Link[]) => open.jobs ? links.filter(({ path }) => paths.has(path)) : links;
  const volunteerPages = (links: Link[]) => open.programs ? links.filter(({ path }) => paths.has(path)) : links;
  const facts = [
    jobs && open.jobs && `- 채용: ${describeJobs("간호사", summarizeJobs(open.jobs), jobs.readAt).join(" ")}`,
    events && open.events && `- 대외활동·행사: ${describeEvents("간호 대외활동·행사", summarizeEvents(open.events, now), events.readAt).join(" ")}`,
    volunteers && open.programs && `- 봉사활동: ${describeVolunteers("병원·보건", summarizeVolunteers(open.programs, now), volunteers.readAt).join(" ")}`,
  ].filter(Boolean);

  return `${[
    "# 듀잇 (DuIt)",
    `> ${SITE_INTRO}`,
    `## 서비스 이용 범위\n${SERVICE_OVERVIEW.map(({ label, text }) => `- ${label}: ${text}`).join("\n")}`,
    facts.length > 0 ? `## 모집 현황\n듀잇에 올라온 공고와 모집 글을 문장에 적힌 날짜에 센 값입니다. 전체 간호사 채용 시장이나 봉사활동의 통계가 아닙니다.\n${facts.join("\n")}` : null,
    section("주요 페이지", "로그인 없이 볼 수 있는 페이지입니다.", [
      { name: "듀잇 홈", path: "/", about: "내 근무표에 맞는 행사 찾기, 새 채용 공고와 대외활동, 봉사활동" },
      { name: "간호사 채용 공고", path: "/jobs", about: "급여, 근무 시간과 교대 형태, 경력 조건, 접수 마감, 고용24·잡알리오·병원 채용 페이지 원문 링크" },
      { name: JOB_STATS_HEADING, path: JOB_STATS_PATH, about: "지역·근무 형태·기관 유형별 공고 수와 월급 시작 금액의 가운데 값, 집계 방법" },
      { name: "간호대학생·간호사 대외활동", path: "/events", about: "서포터즈·공모전·봉사와 학술대회·보수교육, 신청 마감과 월별 일정, 주최자 원문 링크" },
      { name: "병원·보건 봉사활동", path: "/volunteers", about: "하는 일, 활동 요일과 시간, 모집 마감, 1365·VMS 신청 링크" },
      { name: "듀잇 소개와 이용 안내", path: "/about", about: "서비스 범위, 정보 출처, 이용 FAQ, 문의 방법" },
      { name: "사이트맵", path: "/sitemap.xml", about: "공개 페이지와 채용·행사·봉사 상세 주소" },
      { name: "이용약관", path: "/terms", about: "서비스 이용 조건, 행사·채용 정보의 성격, 권리침해 게시물의 신고·삭제 절차" },
      { name: "개인정보 처리방침", path: "/privacy", about: "처리하는 개인정보, 처리위탁과 국외 이전, 정보주체의 권리와 개인정보 보호책임자" },
    ]),
    section("새 글 피드", "새로 올라온 글을 최근 50개까지 담은 RSS 2.0 피드입니다.", Object.values(FEEDS).map(({ title, path, description }) => ({ name: title, path, about: description }))),
    section("채용 조건별 페이지", "공고 원문에서 읽은 근무 조건, 부서, 일하는 곳으로 나눈 목록입니다. 설명은 무엇을 그 조건으로 세는지 적은 것입니다.",
      jobPages(JOB_TYPES.map((type) => ({ name: type.heading, path: jobTypeHref(type), about: type.rule })))),
    section("채용 지역별 페이지", "근무지가 그 지역인 공고입니다.", jobPages(JOB_REGIONS.map((region) => ({ name: `${region.label} 간호사 채용`, path: jobRegionHref(region) })))),
    section("행사 유형", "듀잇은 행사를 아래 유형으로 나눕니다. 유형별 페이지에서 모집 중인 행사를 모아 볼 수 있습니다.",
      eventTypes.map((type) => ({ name: type.name, path: eventTypeHref(type.code), about: type.description }))),
    section("봉사활동 종류별 페이지", "간호와 가까운 봉사를 하는 곳과 하는 일로 나눈 목록입니다.",
      volunteerPages(VOLUNTEER_TYPES.map((type) => ({ name: type.heading, path: volunteerTypeHref(type), about: type.rule })))),
    section("봉사활동 지역별 페이지", "봉사하는 곳이 그 지역인 모집입니다.", volunteerPages(JOB_REGIONS.map((region) => ({ name: `${region.label} 병원·보건 봉사활동`, path: volunteerRegionHref(region) })))),
    `## 정보 출처와 확인 방법
${INFORMATION_POLICIES.map(({ label, text }) => `- ${label}: ${text}`).join("\n")}
- 듀잇은 서비스 기능과 이용 안내, 듀잇에 올라온 공고 집계의 원출처입니다. 개별 행사와 채용, 봉사 조건의 원출처는 해당 주최자와 채용기관, 모집 기관입니다.
- 행사·채용·봉사 정보는 변경될 수 있습니다. 상세 페이지와 연결된 원문에서 최신 내용을 확인해 주세요.
- 듀잇은 행사 주최자가 아니며 참가·환불은 주최 측 정책을 따릅니다.
- 로그인, 내 북마크, 행사 제보와 내부 API는 공개 검색 콘텐츠에 포함하지 않습니다.`,
    `## 이용 FAQ\n${SERVICE_FAQS.map(({ id, question, answer }) => `### [${question}](${SITE_ORIGIN}/about#${id})\n${answer}`).join("\n\n")}`,
    `## 공식 앱과 문의\n${OFFICIAL_APP_LINKS.map(({ label, url }) => `- [${label}](${url})`).join("\n")}\n- 문의: ${CONTACT_EMAIL}`,
  ].filter(Boolean).join("\n\n")}\n`;
}
