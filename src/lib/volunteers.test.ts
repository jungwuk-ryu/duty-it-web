import assert from "node:assert/strict";
import { test } from "node:test";
import { periodText } from "./korean-day";
import { getLandingMetadata, LANDING_PAGE_SIZE, paginate } from "./landing";
import { getVolunteersListMetadata } from "./list-seo";
import { VolunteerDetailSchema, VolunteerProgramSchema, type VolunteerDetail, type VolunteerProgram } from "./schemas/volunteer";
import {
  getEligibilityQuote, getProgramRecruitment, getVolunteerApply, getVolunteerDeadlineEntries, getVolunteerQuestions, getWeek, getWhen, getWho, readAiDetails, tidyRhythm,
} from "./volunteer-detail";
import { describeVolunteers, filterPrograms, getVolunteersDescription, readVolunteerLandingQuery, sortPrograms, volunteerLandingHref } from "./volunteer-landing";
import { byLastPosted, byRecruitmentEnd, listOrganizers, openPrograms, similarPrograms, summarizeVolunteers } from "./volunteer-market";
import {
  getVolunteerConditions, getVolunteerFilters, getVolunteersHref, getVolunteersPosition, toVolunteerApiParams, type VolunteerSearchParams,
} from "./volunteer-query";
import { findPrograms } from "./volunteer-search";
import {
  getVolunteerBreadcrumbs, getVolunteerDescription, getVolunteerListStructuredData, getVolunteerPageTitle, getVolunteerStructuredData, isVolunteerListed,
} from "./volunteer-seo";
import { findVolunteerType, suitsNurses, VOLUNTEER_TYPES } from "./volunteer-types";
import {
  ageText, areaText, getProgramHref, getVolunteerRegion, headcountText, isOnline, recruitment, recruitmentLabel, scheduleText, timeText, weekdaysText,
} from "./volunteers";

const now = new Date("2026-12-24T03:00:00Z");
let nextId = 1;

const program = (value: Record<string, unknown> = {}): VolunteerProgram => VolunteerProgramSchema.parse({
  id: nextId++, title: "외래 안내 봉사자 모집", organization: { id: 7, name: "듀잇병원" }, category: "MEDICAL_SITE", status: "OPEN",
  region: "SEOUL", sigungu: "종로구", place: "1층 안내 데스크", recruitStartDate: "2026-12-01", recruitEndDate: "2026-12-31",
  weekdays: ["WEDNESDAY", "MONDAY"], timeSlots: ["MORNING"], openSessionCount: 1, tags: [], eligibleFor: ["ALL", "NURSING_STUDENT", "NURSE"],
  sources: ["V1365"], summary: "외래 환자에게 진료실 위치를 안내해요", lastPostedAt: "2026-12-01T09:00:00", ...value,
});
const session = (value: Record<string, unknown> = {}) => ({
  source: "V1365", sourceId: "3400001", title: "외래 안내", status: "OPEN", recruitStartDate: "2026-12-01", recruitEndDate: "2026-12-31",
  activityStartDate: "2026-12-10", activityEndDate: "2027-01-31", activityStartTime: "09:00", activityEndTime: "12:00", weekdays: ["MONDAY", "WEDNESDAY"],
  scheduleText: null, place: null, recruitCount: 5, appliedCount: 2, applyUrl: "https://www.1365.go.kr/vols/view.do?no=3400001", ...value,
});
const POSTING = "외래를 찾은 환자와 보호자에게 접수 방법과 진료실 위치를 안내하고, 거동이 불편한 분의 이동을 돕는 봉사입니다. 처음 오시는 분께는 하는 일을 자세히 알려 드립니다.";
const detail = (value: Record<string, unknown> = {}, summary: Record<string, unknown> = {}): VolunteerDetail => VolunteerDetailSchema.parse({
  summary: { ...program(), ...summary }, address: "서울특별시 종로구 듀잇로 1", phone: "02-000-0000", content: POSTING, contentTruncated: false,
  requirements: null, targetGroup: null, preTraining: null, minAge: null, maxAge: null, gender: null, ai: null, sessions: [session()], ...value,
});

test("a program the portals filled in loosely still reads cleanly", () => {
  const parsed = program({ title: " 병원  안내 &amp; 접수 ", place: "본관 로비 지도보기", weekdays: ["SUNDAY", "FUNDAY", "MONDAY"], tags: ["ONLINE", "NEW"], category: "UNHEARD", status: "PAUSED" });
  assert.deepEqual(
    [parsed.title, parsed.place, parsed.weekdays, parsed.tags, parsed.category, parsed.status],
    ["병원 안내 & 접수", "본관 로비", ["MONDAY", "SUNDAY"], ["ONLINE"], "OTHER", "CLOSED"],
  );
  assert.equal(program({ place: "수요처 지도" }).place, null);
  const { address, phone, content, sessions } = detail({ address: "수요처 지도", phone: "010-1234-5678", content: "문의는 010-1234-5678로 주세요", sessions: [session(), { source: "ELSEWHERE" }] });
  assert.deepEqual([address, phone, content, sessions.length], [null, null, "문의는 [휴대전화]로 주세요", 1]);
});

test("a person's number is hidden wherever staff typed it", () => {
  const typed = "담당 010 - 1234 - 5678";
  const { summary, address, sessions, ai } = detail(
    { address: typed, sessions: [session({ title: typed, place: typed, scheduleText: typed })], ai: { summary: typed, details: typed, eligibilityEvidence: typed } },
    { title: typed, place: typed, summary: typed },
  );
  const [{ title, place, scheduleText: schedule }] = sessions;
  for (const shown of [summary.title, summary.place, summary.summary, address, title, place, schedule, ai!.summary, ai!.details, ai!.eligibilityEvidence]) assert.equal(shown, "담당 [휴대전화]");
});

test("dates, days and numbers read the way people say them", () => {
  assert.deepEqual([
    periodText("2026-12-11", "2026-12-20", now), periodText("2026-12-11", "2027-01-06", now), periodText("2027-01-06", "2027-02-01", now),
    periodText("2026-12-11", "2026-12-11", now), periodText(null, "2026-12-20", now), periodText(null, null, now),
  ], ["12월 11일 ~ 12월 20일", "12월 11일 ~ 2027년 1월 6일", "2027년 1월 6일 ~ 2월 1일", "12월 11일", "12월 20일까지", null]);
  assert.deepEqual([
    weekdaysText(["SATURDAY"]), weekdaysText(["SATURDAY", "SUNDAY"]), weekdaysText(["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY"]), weekdaysText(["FRIDAY", "MONDAY"]), weekdaysText([]),
  ], ["토요일", "주말", "평일", "월·금", null]);
  assert.deepEqual([scheduleText(["MONDAY"], ["MORNING"]), scheduleText(["MONDAY"], ["MORNING", "AFTERNOON", "EVENING"]), scheduleText([], [])], ["월요일 오전", "월요일", null]);
  assert.deepEqual([timeText("09:00", "12:00"), timeText("09:00", null), timeText(null, "12:00")], ["09:00 ~ 12:00", "09:00부터", "12:00까지"]);
  assert.deepEqual([headcountText(10, 3), headcountText(10, 0), headcountText(0, 0)], ["10명 모집에 3명 신청", "10명 모집", null]);
  assert.deepEqual([ageText(18, 65), ageText(18, 100), ageText(0, 100), ageText(null, 65)], ["18~65세", "18세 이상", null, "65세 이하"]);
});

test("recruiting ends with its last day in Korea", () => {
  const label = (value: Record<string, unknown>, at = now) => recruitment(program(value), at).label;
  assert.deepEqual([
    label({}), label({ recruitEndDate: "2026-12-24" }), label({ recruitEndDate: "2026-12-23" }), label({ recruitEndDate: null }),
    label({ status: "UPCOMING", recruitStartDate: "2027-01-06" }), label({ status: "CLOSED" }),
  ], ["D-7", "오늘 마감", "마감", "모집 중", "2027년 1월 6일 모집 시작", "마감"]);
  // 23:30 in Korea is still the 24th.
  assert.equal(label({ recruitEndDate: "2026-12-24" }, new Date("2026-12-24T14:30:00Z")), "오늘 마감");
  assert.equal(label({ recruitEndDate: "2026-12-24" }, new Date("2026-12-24T15:30:00Z")), "마감");
});

test("a program is placed by its region, and one done from home is not placed", () => {
  assert.deepEqual([areaText(program()), getVolunteerRegion(program())?.slug], ["서울 종로구", "seoul"]);
  assert.deepEqual([areaText(program({ region: null, sigungu: null })), getVolunteerRegion(program({ region: "ETC" }))], ["1층 안내 데스크", null]);
  for (const value of [{ tags: ["ONLINE"] }, { title: "[비대면] 색칠공부책 만들기" }, { place: "재택 봉사" }]) {
    assert.equal(isOnline(program(value)), true);
    assert.equal(areaText(program(value)), "비대면");
  }
  assert.equal(getProgramHref(program({ eventId: 1209 })), "/events/1209");
});

test("filters are read from an address and written back to it", () => {
  const params = { q: "  치매  센터 ", region: "seoul", category: "nursing", who: "student", day: ["sun", "sat", "someday"], time: "evening", online: "true", type: "hospital", sort: "latest", page: "3", cursor: "abc" };
  const filters = getVolunteerFilters(params);
  assert.equal(getVolunteersHref(filters, getVolunteersPosition(params)), `/volunteers?q=${encodeURIComponent("치매")}+${encodeURIComponent("센터")}&region=seoul&category=nursing&who=student&day=sat&day=sun&time=evening&online=true&type=hospital&sort=latest&page=3`);
  assert.deepEqual(getVolunteerConditions(filters), ["“치매 센터” 검색", "서울", "간호학생 가능", "간호 역량", "주말 저녁", "비대면"]);
  assert.equal(toVolunteerApiParams(filters).toString(), new URLSearchParams([
    ["sort", "LATEST"], ["keyword", "치매 센터"], ["regions", "SEOUL"], ["categories", "NURSING"], ["weekdays", "SATURDAY"], ["weekdays", "SUNDAY"],
    ["timeSlots", "EVENING"], ["eligibility", "NURSING_STUDENT"], ["online", "true"],
  ]).toString());
  // The thousands that the site does not keep are read page by page.
  assert.equal(getVolunteersHref({ category: "care" }, getVolunteersPosition({ category: "care", page: "3", cursor: "abc" })), "/volunteers?category=care&cursor=abc");
  // Every day of the week is no limit.
  assert.equal(getVolunteersHref(getVolunteerFilters({ q: " ", region: "atlantis", category: "constructor", day: ["mon", "tue", "wed", "thu", "fri", "sat", "sun"], sort: "distance" })), "/volunteers");
  // One letter is no keyword to the API, which has the care work.
  assert.deepEqual([undefined, "hospital", "care"].map((category) => getVolunteerFilters({ q: "암", category }).keyword), ["암", "암", ""]);
});

test("only the plain list is for search", () => {
  const robots = (params: VolunteerSearchParams) => (getVolunteersListMetadata(params).robots as { index: boolean }).index;
  for (const params of [{}, { page: "2" }]) assert.equal(robots(params), true);
  for (const params of [{ q: "헌혈" }, { region: "seoul" }, { day: "sat" }, { type: "hospital" }, { sort: "latest" }, { category: "care", cursor: "abc" }]) assert.equal(robots(params), false);
  assert.equal(getVolunteersListMetadata({ region: "seoul" }).alternates.canonical, "https://www.dutyit.net/volunteers?region=seoul");
});

test("a program is found by its place, its kind and its days, not only by its name", () => {
  const programs = [
    program({ id: 1, region: "BUSAN", sigungu: "해운대구", place: null, weekdays: ["SATURDAY"], recruitEndDate: "2026-12-30" }),
    program({ id: 2, organization: { id: 8, name: "듀잇요양병원" }, category: "NURSING", timeSlots: ["EVENING"], tags: ["LICENSE_REQUIRED"], eligibleFor: ["ALL", "NURSE"], recruitEndDate: "2026-12-28" }),
    program({ id: 3, title: "헌혈 캠페인", organization: { id: 9, name: "듀잇대학교병원" }, place: "재택", region: null, sigungu: null, recruitEndDate: "2026-12-26" }),
  ];
  const find = (params: VolunteerSearchParams) => findPrograms(programs, getVolunteerFilters(params)).map(({ id }) => id);
  for (const [q, found] of [
    ["부산", [1]], ["해운대 병원", [1]], ["주말 병원 봉사", [1]], ["토요일", [1]], ["요양병원", [2]], ["서울 저녁", [2]], ["듀잇대병원", [3]], ["비대면", [3]],
    ["진료실", [3, 2, 1]], ["간호대학생 봉사", [3, 2, 1]], ["병원봉사", [3, 2, 1]], ["의료봉사", []], ["제주", []],
  ] as const) assert.deepEqual(find({ q }), found, q);
  assert.deepEqual([find({ who: "student" }), find({ category: "nursing" }), find({ region: "busan" }), find({ online: "true" })], [[3, 1], [2], [1], [3]]);
  assert.deepEqual([find({ day: ["sat", "sun"] }), find({ time: "evening" }), find({ day: "mon", time: "evening" })], [[1], [2], [2]]);
});

test("kinds of volunteering are told apart by where and what", () => {
  const kinds = (value: Record<string, unknown>) => VOLUNTEER_TYPES.filter((type) => type.matches(program({ weekdays: [], ...value }))).map(({ slug }) => slug);
  const at = (name: string) => ({ organization: { id: 9, name } });
  assert.deepEqual(kinds({}), ["hospital"]);
  assert.deepEqual(kinds({ ...at("의료법인 듀잇의료재단 듀잇요양병원"), title: "병원 장터놀이 도우미", summary: null }), ["care"]);
  assert.deepEqual(kinds({ ...at("듀잇군보건의료원"), title: "민원 안내", summary: null }), ["health-center"]);
  assert.deepEqual(kinds({ ...at("듀잇구보건소"), title: "치매안심센터 안내 보조", summary: null }), ["health-center", "dementia"]);
  assert.deepEqual(kinds({ ...at("듀잇혈액원"), title: "헌혈의집 안내", summary: null, weekdays: ["SUNDAY"] }), ["blood-donation", "weekend"]);
  // An association called "의료봉사회" also holds events that are no medical service.
  assert.deepEqual(kinds({ ...at("듀잇의료봉사회"), title: "듀잇의료봉사회 보육원 성탄 봉사자 모집", summary: null }), []);
  assert.deepEqual(kinds({ ...at("듀잇이주민센터"), title: "이주민 무료 진료소 봉사자 모집", summary: null, category: "NURSING" }), ["medical", "nursing"]);
  assert.equal(new Set(VOLUNTEER_TYPES.map(({ slug }) => slug)).size, VOLUNTEER_TYPES.length);
  assert.equal(findVolunteerType("nothing"), null);
  assert.deepEqual([suitsNurses(program()), suitsNurses(program({ title: "어르신 이미용 봉사" })), suitsNurses(program({ summary: "로비에서 악기를 연주해요" }))], [true, false, false]);
});

test("the open programs of a place are counted, sorted and told in sentences", () => {
  const programs = [
    program({ recruitEndDate: "2026-12-25", weekdays: ["SATURDAY"], lastPostedAt: "2026-12-02T00:00:00" }),
    program({ recruitEndDate: null, sigungu: "마포구", sources: ["DUIT"], weekdays: [], lastPostedAt: "2026-12-20T00:00:00" }),
    ...Array.from({ length: 4 }, () => program({ recruitEndDate: "2027-03-01", region: "BUSAN", sigungu: "해운대구" })),
  ];
  assert.equal(openPrograms({ programs: [...programs, program({ recruitEndDate: "2026-12-23" })], readAt: now }, now).length, 6);
  const summary = summarizeVolunteers(programs, now);
  assert.deepEqual(summary, {
    total: 6, weekdaysKnown: 5, weekends: 1, recorded: 5, soon: 1,
    districts: [{ key: "해운대구", count: 4 }, { key: "종로구", count: 1 }, { key: "마포구", count: 1 }],
  });
  assert.deepEqual(describeVolunteers("서울 병원·보건", summary, now), [
    "2026년 12월 24일 기준으로 모집 중인 서울 병원·보건 봉사는 6개예요.",
    "활동 요일을 적은 5개 가운데 토요일이나 일요일에 할 수 있는 봉사가 1개 있어요.",
    "1365나 VMS에 올라온 봉사는 5개예요.",
    "일주일 안에 신청 마감이 있는 봉사는 1개예요.",
  ]);
  assert.deepEqual(describeVolunteers("세종 병원·보건", summarizeVolunteers([], now), now), ["2026년 12월 24일 기준으로 모집 중인 세종 병원·보건 봉사가 없어요."]);
  assert.equal(getVolunteersDescription("서울 병원·보건", summary, now), "12월 24일 기준 모집 중인 서울 병원·보건 봉사 6개. 주말에 할 수 있는 봉사 1개. 하는 일과 활동 요일, 시간, 모집 마감일을 비교하고 1365·VMS에서 신청하세요.");
  assert.deepEqual([byRecruitmentEnd(programs)[0], byRecruitmentEnd(programs).at(-1), byLastPosted(programs)[0]], [programs[0], programs[1], programs[1]]);
  assert.deepEqual(listOrganizers([...programs, program({ organization: { id: 8, name: "하나뿐" } }), program({ eventId: 3 })]), [{ id: 7, name: "듀잇병원", count: 6 }]);
});

test("a landing page keeps what was asked of it in its address", () => {
  const PATH = "/volunteers/regions/seoul";
  const query = readVolunteerLandingQuery({ page: "2", sort: "latest", type: "hospital", region: "busan", district: " 종로구 " });
  assert.equal(volunteerLandingHref(PATH, query), `${PATH}?type=hospital&region=busan&district=${encodeURIComponent("종로구")}&sort=latest&page=2`);
  assert.equal(volunteerLandingHref(PATH, readVolunteerLandingQuery({ page: "0", sort: "toString", type: "x", region: "x", district: "" })), PATH);
  const programs = [program(), program({ region: "BUSAN", sigungu: "해운대구" }), program({ organization: { id: 8, name: "듀잇요양병원" } })];
  assert.deepEqual(filterPrograms(programs, { type: findVolunteerType("hospital"), region: null, district: "종로구" }), [programs[0]]);
  assert.deepEqual(filterPrograms(programs, { type: null, region: getVolunteerRegion(programs[1]), district: null }), [programs[1]]);
  assert.equal(sortPrograms(programs, "latest").length, 3);
  assert.equal(paginate(Array.from({ length: LANDING_PAGE_SIZE + 1 }, () => programs[0]), 2)!.items.length, 1);
  const { robots } = getLandingMetadata({ title: "서울 병원 봉사활동 | 듀잇", description: "설명", path: PATH, href: volunteerLandingHref(PATH, query), page: 2, isListed: true });
  assert.equal((robots as { index: boolean }).index, false);
});

test("similar programs are near, by others, and of use to a nurse", () => {
  const target = program({ organization: { id: 1, name: "듀잇병원" } });
  const hair = program({ organization: { id: 2, name: "가병원" }, title: "이미용 봉사자 모집" });
  const near = program({ organization: { id: 3, name: "나병원" } });
  const far = program({ organization: { id: 4, name: "다병원" }, region: "BUSAN", sigungu: null });
  assert.deepEqual(similarPrograms([target, hair, near, far, program({ organization: target.organization })], target, 6), [near, hair]);
});

test("what VMS files about a rhythm is said once", () => {
  assert.deepEqual(
    ["정기 [ 매주 주1회 ]", "정기 [ 매주 월,수 ]", "정기 [ 격주 주1회 ]", "비정기 [ 협의가능 ]", "정기 [ ]", "정기 [ 매주 매일 ]", "월~금"].map(tidyRhythm),
    ["주 1회", "매주 월·수", "격주 1회", "비정기 · 협의 가능", "정기", "매일", "평일"],
  );
});

test("a week shows the parts of the days that open sessions take", () => {
  const free = getWeek(detail({ sessions: [
    session({ activityStartTime: "10:00", activityEndTime: "14:00", weekdays: ["TUESDAY"] }),
    session({ activityStartTime: "18:00", activityEndTime: "20:00", weekdays: ["SATURDAY"] }),
    session({ status: "CLOSED", weekdays: ["SUNDAY"] }),
  ] }), now);
  assert.deepEqual(free, [{ slot: "MORNING", days: ["TUESDAY"] }, { slot: "AFTERNOON", days: ["TUESDAY"] }, { slot: "EVENING", days: ["SATURDAY"] }]);
  assert.equal(getWeek(detail({ sessions: [session({ activityStartTime: null })] }), now), null);
  assert.equal(getWhen(detail(), now), "월·수 09:00 ~ 12:00");
});

test("applying goes to the open session, or to the choice between them", () => {
  const apply = (value: Record<string, unknown>) => getVolunteerApply(detail(value), now);
  assert.deepEqual(apply({}), { kind: "link", label: "1365에서 신청하기", url: "https://www.1365.go.kr/vols/view.do?no=3400001" });
  assert.equal(apply({ sessions: [session(), session({ sourceId: "2" })] }).kind, "sessions");
  assert.equal(apply({ sessions: [session({ status: "CLOSED" })] }).label, "모집 공고 보기");
  assert.deepEqual(apply({ sessions: [session({ applyUrl: "javascript:alert(1)" })] }), { kind: "phone", label: "기관에 전화로 문의하기", phone: "02-000-0000" });
  assert.equal(apply({ sessions: [], phone: null }).kind, "none");
});

test("a limit on who may join is told in the posting's own words", () => {
  const who = (value: Record<string, unknown>, summary = {}) => getWho(detail(value, summary));
  assert.deepEqual(who({}), { value: "간호학생·간호사", isQuote: false, notes: [] });
  assert.deepEqual(who({ ai: { summary: "", details: "", eligibilityEvidence: "이미용 자격증 소지자" }, minAge: 18, gender: "여자" }, { tags: ["LICENSE_REQUIRED"] }), { value: "이미용 자격증 소지자", isQuote: true, notes: ["18세 이상", "여성만"] });
  // The tag alone does not say which licence.
  assert.equal(who({}, { tags: ["LICENSE_REQUIRED"] }).value, "자격 조건이 있어요");
  assert.equal(who({}, { eligibleFor: [] }).value, "누구나");
  assert.equal(getEligibilityQuote(detail({ ai: { summary: "", details: "", eligibilityEvidence: "병원 안내를 돕습니다" } })), null);
});

test("questions are asked only about what the posting leaves out", () => {
  assert.deepEqual(getVolunteerQuestions(detail()), [
    "한 번만 참여해도 되나요, 정기적으로 와야 하나요?", "봉사 시간은 하루에 몇 시간 인정되나요?", "시작하기 전에 받아야 하는 교육이 있나요?",
    "결핵 검진이나 예방접종 확인 서류가 필요한가요?", "복장이나 챙겨 갈 준비물이 있나요?",
  ]);
  assert.deepEqual(getVolunteerQuestions(detail({ content: `${POSTING} 3개월 이상 정기 봉사, 하루 4시간 인정, 첫날 교육, 보건증 지참, 편한 복장` })), []);
  assert.equal(getVolunteerQuestions(detail({}, { title: "[비대면] 색칠공부책 만들기", category: "HEALTH_CAMPAIGN" })).some((question) => /결핵|복장/.test(question)), false);
});

test("AI's headings and lists are read without their marks", () => {
  assert.deepEqual(readAiDetails("## 하는 일\n- **외래** 안내\n* 접수 보조\n\n## 준비\n1. 편한 신발\n## 빈 곳"), [
    { heading: "하는 일", items: ["외래 안내", "접수 보조"] }, { heading: "준비", items: ["편한 신발"] },
  ]);
});

test("a calendar gets the last day to apply while it is ahead", () => {
  const starts = (value: Record<string, unknown>) => getVolunteerDeadlineEntries(detail(value), now).map(({ name, start }) => `${name} ${start}`);
  assert.deepEqual(starts({}), ["마감 2026-12-31"]);
  assert.deepEqual(starts({ sessions: [session({ recruitEndDate: null })] }), []);
  assert.deepEqual(getVolunteerDeadlineEntries(detail({ sessions: [session({ status: "CLOSED" })] }, { status: "CLOSED" }), now), []);
  assert.deepEqual(starts({ sessions: [session({ recruitEndDate: "2027-03-24" }), session()] }), ["첫 마감 2026-12-31", "마지막 마감 2027-03-24"]);
});

test("one session closing does not read as the end of the others", () => {
  const today = { recruitEndDate: "2026-12-24" };
  const several = detail({ sessions: [session(today), session({ recruitEndDate: "2027-03-24" }), session({ status: "CLOSED", recruitEndDate: "2026-11-30" })] }, { ...today, openSessionCount: 2, id: 199 });
  assert.deepEqual(getProgramRecruitment(several, now), { status: "OPEN", label: "모집 중", isCounting: false, first: "2026-12-24", last: "2027-03-24", openCount: 2 });
  assert.match(getVolunteerDescription(several, now), /회차별 모집 마감 12월 24일 ~ 2027년 3월 24일\./);
  assert.equal(getVolunteerStructuredData(several, now)!.validThrough, "2027-03-24T14:59:59.000Z");
  // On the next day, before the API has filed it under the session that is left.
  const tomorrow = new Date("2026-12-25T01:00:00+09:00");
  assert.deepEqual([getProgramRecruitment(several, tomorrow).label, getProgramRecruitment(several, tomorrow).openCount], ["D-89", 1]);
  assert.notEqual(getVolunteerStructuredData(several, tomorrow), null);
  // One closing day for all of them counts down, and one without an end leaves the last open.
  assert.equal(getProgramRecruitment(detail({ sessions: [session(), session()] }), now).label, "D-7");
  assert.equal(getProgramRecruitment(detail({ sessions: [session(), session({ recruitEndDate: null })] }), now).last, null);
  assert.equal(getProgramRecruitment(detail({ sessions: [] }, { status: "UPCOMING", recruitStartDate: "2027-01-06" }), now).label, "2027년 1월 6일 모집 시작");
  // A list knows the first day only.
  assert.deepEqual([{ openSessionCount: 4, ...today }, { openSessionCount: 2 }, {}].map((value) => recruitmentLabel(program(value), now)), ["첫 마감 오늘 · 회차 4개", "첫 마감 D-7 · 회차 2개", "D-7"]);
});

test("a program is told to search engines while it is open and has something to say", () => {
  assert.equal(isVolunteerListed(program(), now), true);
  for (const value of [{ eventId: 3 }, { summary: null }, { category: "CARE" }, { recruitEndDate: "2026-12-23" }]) assert.equal(isVolunteerListed(program(value), now), false);
  assert.equal(getVolunteerPageTitle(program()), "듀잇병원 외래 안내 봉사자 모집 | 서울 종로구 봉사활동 | 듀잇");
  assert.equal(getVolunteerPageTitle(program({ title: "[듀잇 병원] 안내 봉사" })), "[듀잇 병원] 안내 봉사 | 서울 종로구 봉사활동 | 듀잇");
  assert.equal(getVolunteerDescription(detail(), now), "듀잇병원(서울 종로구) 봉사활동. 외래 환자에게 진료실 위치를 안내해요. 활동은 월·수 오전. 모집 마감 12월 31일. 1365에서 신청할 수 있습니다.");
  assert.deepEqual(getVolunteerBreadcrumbs(program({ id: 55 })).map(({ path }) => path), ["/", "/volunteers", "/volunteers/regions/seoul", "/volunteers/55"]);
});

test("volunteer positions are marked up with what the portal states, or not at all", () => {
  const marked = getVolunteerStructuredData(detail({}, { id: 55 }), now)!;
  assert.deepEqual([marked.employmentType, marked.datePosted, marked.validThrough, marked.directApply, marked.identifier.value], ["VOLUNTEER", "2026-12-01", "2026-12-31T14:59:59.000Z", false, "3400001"]);
  assert.deepEqual(marked.jobLocation.address, { "@type": "PostalAddress", addressCountry: "KR", addressRegion: "서울특별시", addressLocality: "종로구", streetAddress: "서울특별시 종로구 듀잇로 1" });
  for (const [value, summary] of [
    [{ address: null }, {}], [{ content: "안내 봉사" }, {}], [{ sessions: [session({ recruitStartDate: null })] }, {}], [{ sessions: [session({ status: "CLOSED" })] }, {}],
    [{}, { tags: ["ONLINE"] }], [{}, { status: "CLOSED" }], [{}, { region: null }],
  ] as const) assert.equal(getVolunteerStructuredData(detail(value, summary), now), null);
});

test("a list's markup names the programs on the page, and events by their own address", () => {
  const { "@graph": graph } = getVolunteerListStructuredData({
    path: "/volunteers", name: "봉사활동", description: "설명", programs: [program({ id: 55 }), program({ eventId: 3 })], total: 40, readAt: now,
    breadcrumbs: [{ name: "듀잇", path: "/" }, { name: "봉사활동", path: "/volunteers" }],
  });
  const [page, list] = graph as unknown as [{ dateModified: string }, { numberOfItems: number; itemListElement: { url: string }[] }];
  assert.equal(page.dateModified, now.toISOString());
  assert.deepEqual([list.numberOfItems, ...list.itemListElement.map(({ url }) => url)], [40, "https://www.dutyit.net/volunteers/55", "https://www.dutyit.net/events/3"]);
});
