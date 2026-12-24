import assert from "node:assert/strict";
import { test } from "node:test";
import { examDaysAhead } from "./exam-days";
import {
  binPay, closingFirst, describeHome, eventsForNurses, eventsForStudents, fullDay, getHomeRoster, isWithoutNights, latestTold, onePerSource,
  programsForStudents, ROSTER_WEEKS, toRosterEvent,
} from "./home";
import { readJobBrief } from "./job-brief/brief";
import { spreadOf, toMarketJob } from "./job-market";
import { EventSchema, type Event } from "./schemas/event";
import { JobPostingSchema } from "./schemas/job";
import { VolunteerProgramSchema } from "./schemas/volunteer";

// A Thursday.
const now = new Date("2026-12-24T09:00:00+09:00");
let nextId = 1;

function event(value: Record<string, unknown> = {}, hostId = nextId): Event {
  return EventSchema.parse({
    id: nextId++, title: "간호 술기 교육", startAt: null, endAt: null, recruitmentStartAt: null, recruitmentEndAt: null, uri: "https://example.com",
    thumbnail: null, eventTypeCode: "EDUCATION", eventTypeName: "교육", eventStatus: "RECRUITING", eventStatusGroup: "ACTIVE",
    host: { id: hostId, name: "듀잇병원", thumbnail: null }, viewCount: 0, isBookmarked: false, ...value,
  });
}
const job = (value: Record<string, unknown> = {}, companyId = nextId) => {
  const posting = JobPostingSchema.parse({
    id: nextId++, isActive: true, sourceType: "WORK24", company: { id: companyId, corpNm: "듀잇병원" }, jobsNm: "간호사", wantedTitle: "간호사 모집",
    receiptCloseDt: "채용시까지", workRegion: "(52709) 경상남도 진주시 듀잇로 1", enterTpNm: "관계없음", postedAt: "2026-12-20T00:00:00", ...value,
  });
  return toMarketJob(posting, readJobBrief(posting, now));
};
const program = (value: Record<string, unknown> = {}, organizationId = nextId) => VolunteerProgramSchema.parse({
  id: nextId++, title: "외래 안내", organization: { id: organizationId, name: "듀잇병원" }, category: "MEDICAL_SITE", status: "OPEN", region: "SEOUL",
  recruitStartDate: "2026-12-01", recruitEndDate: "2026-12-31", weekdays: ["SATURDAY"], timeSlots: [], tags: [], eligibleFor: [], sources: ["V1365"],
  summary: "외래 환자에게 진료실 위치를 안내해요", ...value,
});

test("the roster gets each event's days and hours", () => {
  const one = toRosterEvent(event({ startAt: "2027-01-15T13:00:00", endAt: "2027-01-15T17:00:00", recruitmentEndAt: "2027-01-10T18:00:00" }), now);
  assert.deepEqual([one.days, one.start, one.end, one.time, one.deadline, one.isLong, one.isOpen], [["2027-01-15"], 780, 1020, "13:00 – 17:00", "2027-01-10", false, true]);
  // Midnight stands for no time given.
  const whole = toRosterEvent(event({ startAt: "2027-01-15T00:00:00", endAt: "2027-01-15T23:59:00" }), now);
  assert.deepEqual([whole.days, whole.start, whole.end, whole.time], [["2027-01-15"], null, null, null]);
  const several = toRosterEvent(event({ startAt: "2027-01-15T09:00:00", endAt: "2027-01-17T18:00:00" }), now);
  assert.deepEqual([several.days.length, several.start, several.time], [3, null, "3일 동안"]);
  const year = toRosterEvent(event({ startAt: "2027-01-01T00:00:00", endAt: "2027-12-31T23:59:00" }), now);
  assert.deepEqual([year.days, year.isLong, year.time], [["2027-01-01"], true, "약 1년 동안"]);
  const contest = toRosterEvent(event({ recruitmentEndAt: "2026-12-31T23:59:00" }), now);
  assert.deepEqual([contest.days, contest.isLong, contest.time, contest.deadline], [[], false, null, "2026-12-31"]);
});

test("the roster holds the coming weeks, with what closes and who takes volunteers", () => {
  const events = [
    event({ startAt: "2026-12-26T10:00:00", endAt: "2026-12-26T12:00:00" }), event({ recruitmentEndAt: "2026-12-30T18:00:00" }),
    // Over the horizon, and closed already.
    event({ startAt: "2027-05-01T10:00:00" }), event({ recruitmentEndAt: "2026-12-20T18:00:00" }),
  ];
  const jobs = [job({ receiptCloseDt: "20261231" }), job({ receiptCloseDt: "20261231" }), job({ receiptCloseDt: "20270115" }), job()];
  const roster = getHomeRoster({ events, jobs, programs: [program(), program({ weekdays: ["SATURDAY", "MONDAY"] })] }, now);
  assert.deepEqual([roster.today, roster.from, roster.weeks], ["2026-12-24", "2026-12-21", ROSTER_WEEKS]);
  assert.deepEqual(roster.events.map(({ id }) => id), [events[1].id, events[0].id]);
  assert.deepEqual(roster.jobsClosing, { "2026-12-31": 2 });
  assert.deepEqual([roster.volunteersOn.SATURDAY, roster.volunteersOn.MONDAY, roster.volunteersOn.SUNDAY], [2, 1, 0]);
  assert.deepEqual(roster.exams.map(({ day }) => day), ["2027-01-22", "2027-02-16"]);
});

test("exam days that have passed are left out", () => {
  assert.equal(examDaysAhead("2027-01-22").length, 2);
  assert.deepEqual(examDaysAhead("2027-01-23").map(({ name }) => name), ["제67회 간호사 국가시험 합격자 발표"]);
  assert.deepEqual(examDaysAhead("2027-03-01"), []);
});

test("students get what they can still apply for, the nearest deadline first", () => {
  const supporters = event({ eventTypeCode: "SUPPORTERS", eventTypeName: "서포터즈", recruitmentEndAt: "2027-01-10T18:00:00" });
  const contest = event({ eventTypeCode: "CONTEST", eventTypeName: "공모전", recruitmentEndAt: "2026-12-27T18:00:00" });
  const named = event({ title: "간호대학생 역량강화 프로그램", recruitmentEndAt: "2026-12-31T18:00:00" });
  const others = [event({ recruitmentEndAt: "2026-12-26T18:00:00" }), event({ eventTypeCode: "SUPPORTERS", eventTypeName: "서포터즈", recruitmentEndAt: "2026-12-20T18:00:00" })];
  assert.deepEqual(eventsForStudents([supporters, ...others, contest, named], now).map(({ id }) => id), [contest.id, named.id, supporters.id]);
});

test("nurses get what they can still plan a day off for", () => {
  const course = event({ startAt: "2027-01-15T13:00:00" });
  const conference = event({ eventTypeCode: "CONFERENCE", eventTypeName: "컨퍼런스/학술대회", startAt: "2026-12-29T14:00:00" });
  const others = [
    event({ startAt: "2026-12-26T10:00:00" }), event({ startAt: "2027-01-12T13:00:00", title: "간호학생 캠프" }), event(),
    event({ startAt: "2027-01-13T13:00:00", recruitmentEndAt: "2026-12-20T18:00:00" }), event({ eventTypeCode: "VOLUNTEER", eventTypeName: "봉사", startAt: "2027-01-10T13:00:00" }),
  ];
  assert.deepEqual(eventsForNurses([course, ...others, conference], now).map(({ id }) => id), [conference.id, course.id]);
});

test("one host or employer does not fill a row", () => {
  assert.deepEqual(onePerSource([[1, "a"], [1, "b"], [2, "c"], [3, "d"]] as const, ([source]) => source, 2), [[1, "a"], [2, "c"]]);
  const [late, soon, same] = [job({ receiptCloseDt: "20270110" }, 1), job({ receiptCloseDt: "20261228" }, 2), job({ receiptCloseDt: "20261229" }, 2)];
  assert.deepEqual(closingFirst([late, soon, same], 3).map(({ job: { id } }) => id), [soon.job.id, late.job.id]);
});

test("postings without nights say their shifts, and those told say pay and hours", () => {
  const daytime = job({ salTpNm: "월급3,000,000원 이상", workdayWorkhrCont: "평일 : 09:00 ~ 18:00, 주 5일 근무" });
  const nights = job({ salTpNm: "월급3,000,000원 이상", workdayWorkhrCont: "3교대" });
  const silent = job();
  assert.deepEqual([daytime, nights, silent].map(isWithoutNights), [true, false, false]);
  const [evenings, both, doubtful] = [
    job({ wantedTitle: "이브닝 전담 간호사" }), job({ wantedTitle: "간호사 모집(D/E전담, N전담)" }), job({ workdayWorkhrCont: "09:00 ~ 18:00", jobCont: "야간근무 가능자" }),
  ];
  assert.deepEqual([evenings, both, doubtful].map(isWithoutNights), [true, false, false]);
  assert.deepEqual(latestTold([silent, daytime, nights], 3).map(({ job: { id } }) => id), [nights.job.id, daytime.job.id]);
});

test("volunteering picked for students is near nursing and open to them", () => {
  const nursing = program({ category: "NURSING", title: "혈압 측정" });
  const [first, second] = [program({ recruitEndDate: "2026-12-30" }, 50), program({ recruitEndDate: "2026-12-28" }, 51)];
  const others = [
    program({ title: "이미용 봉사" }), program({ tags: ["LICENSE_REQUIRED"] }), program({ weekdays: ["MONDAY"] }), program({ summary: null }),
    program({ recruitEndDate: "2026-12-31" }, 50), program({ eventId: 7 }),
  ];
  assert.deepEqual(programsForStudents([...others, first, second, nursing], 5).map(({ id }) => id), [nursing.id, second.id, first.id]);
});

test("the first sentence counts what could be read", () => {
  assert.equal(describeHome({ jobs: 1916, events: 123, programs: 427 }, now), "12월 24일 기준으로 지금 지원하거나 신청할 수 있는 채용 공고 1,916건, 대외활동·행사 123개, 봉사활동 427개를 모았어요.");
  assert.equal(describeHome({ jobs: 916, events: 0, programs: null }, now), "12월 24일 기준으로 지금 지원하거나 신청할 수 있는 채용 공고 916건을 모았어요.");
  assert.equal(describeHome({ jobs: null, events: null, programs: null }, now), "간호 채용 공고와 대외활동, 봉사활동을 한곳에서 찾아보세요.");
  assert.equal(fullDay("2027-01-22"), "2027년 1월 22일 금요일");
});

test("pay is counted in steps, and no posting is lost at the ends", () => {
  const amounts = [...Array.from({ length: 98 }, (_, index) => 2_400_000 + (index % 5) * 200_000), 1_600_000, 6_000_000];
  const bins = binPay(spreadOf(amounts)!);
  assert.deepEqual(bins.map(({ from }) => from), [2_400_000, 2_600_000, 2_800_000, 3_000_000, 3_200_000]);
  assert.equal(bins.reduce((sum, { count }) => sum + count, 0), 100);
  assert.deepEqual([bins[0].count, bins[4].count], [21, 20]);
  assert.deepEqual(bins.map(({ isMiddle }) => isMiddle), [false, true, true, true, false]);
  assert.deepEqual(binPay(spreadOf(Array(12).fill(2_500_000))!), [{ from: 2_400_000, count: 12, isMiddle: true }]);
});
