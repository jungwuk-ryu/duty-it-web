import assert from "node:assert/strict";
import { test } from "node:test";
import {
  describeEvents, eventLandingHref, getEventAgenda, getEventsDescription, openEvents, readEventLandingQuery, sortEvents, summarizeEvents,
} from "./event-landing";
import { EventSchema, type Event } from "./schemas/event";

const now = new Date("2026-12-24T09:00:00+09:00");

/** Dates as the API writes them: Korean time, without an offset. */
function event(id: number, dates: { start?: string; end?: string; close?: string } = {}, value: Record<string, unknown> = {}): Event {
  return EventSchema.parse({
    id, title: `행사 ${id}`, startAt: dates.start ?? null, endAt: dates.end ?? null, recruitmentStartAt: null, recruitmentEndAt: dates.close ?? null,
    uri: "https://example.com", thumbnail: null, eventTypeCode: "EDUCATION", eventTypeName: "교육", eventStatus: "RECRUITING", eventStatusGroup: "ACTIVE",
    host: { id: 1, name: "듀잇병원", thumbnail: null }, viewCount: 0, isBookmarked: false, ...value,
  });
}
const ids = (events: readonly Event[]) => events.map(({ id }) => id);

const contest = event(1, { close: "2026-12-27T18:00:00" });
const january = event(2, { start: "2027-01-15T13:00:00", close: "2027-01-10T18:00:00" });
const morning = event(3, { start: "2027-01-15T09:00:00" });
const camp = event(4, { start: "2027-01-30T00:00:00", end: "2027-02-02T23:59:00" });
const ongoing = event(5, { start: "2026-12-01T09:00:00", end: "2026-12-31T18:00:00" });
const closed = event(6, { start: "2027-01-20T09:00:00", close: "2026-12-20T18:00:00" });
const all = [contest, january, morning, camp, ongoing, closed];

test("an address says only what differs from the page itself", () => {
  const path = "/events/types/education";
  assert.deepEqual(readEventLandingQuery({}), { page: 1, sort: "deadline", month: null });
  assert.deepEqual(readEventLandingQuery({ page: "2", sort: "start", month: "2027-01" }), { page: 2, sort: "start", month: "2027-01" });
  assert.deepEqual(readEventLandingQuery({ page: "0", sort: "constructor", month: "2027-13" }), { page: 1, sort: "deadline", month: null });
  assert.equal(eventLandingHref(path, readEventLandingQuery({})), path);
  assert.equal(eventLandingHref(path, { page: 2, sort: "newest", month: "2027-01" }), `${path}?month=2027-01&sort=newest&page=2`);
});

test("the nearest deadline comes first, and events that tell none follow by their start", () => {
  const open = openEvents(all, now);
  assert.deepEqual(ids(open), [1, 2, 3, 4, 5]);
  assert.deepEqual(ids(sortEvents(open, "deadline", now)), [1, 2, 3, 4, 5]);
  // To come, then under way, then without a day.
  assert.deepEqual(ids(sortEvents(open, "start", now)), [3, 2, 4, 5, 1]);
  assert.deepEqual(ids(sortEvents(open, "newest", now)), [5, 4, 3, 2, 1]);
});

test("the open events are told in sentences", () => {
  const summary = summarizeEvents(openEvents(all, now), now);
  assert.deepEqual(summary, { total: 5, dated: 2, soon: 1, next: { title: "행사 1", day: "2026-12-27" }, ahead: { title: "행사 3", day: "2027-01-15" } });
  assert.deepEqual(describeEvents("간호사 교육", summary, now), [
    "2026년 12월 24일 기준으로 신청을 마감하지 않은 간호사 교육은 5개예요.", "신청 마감이 가장 가까운 활동은 ‘행사 1’(12월 27일 마감)이에요.",
  ]);
  assert.equal(describeEvents("간호 학술대회", { ...summary, dated: 12, soon: 3, total: 20 }, now)[2], "마감일을 밝힌 12개 가운데 3개가 일주일 안에 신청을 마감해요.");
  assert.equal(describeEvents("간호 학술대회", { ...summary, dated: 0, soon: 0, next: null }, now)[1], "가장 먼저 열리는 행사는 ‘행사 3’(1월 15일 시작)이에요.");
  assert.deepEqual(describeEvents("간호 공모전", summarizeEvents([], now), now), ["2026년 12월 24일 기준으로 신청할 수 있는 간호 공모전이 없어요."]);
  assert.match(getEventsDescription("간호 교육", summary, now), /^12월 24일 기준 신청할 수 있는 간호 교육 5개\. 가장 가까운 마감은 12월 27일\. /);
  assert.match(getEventsDescription("간호 공모전", summarizeEvents([], now), now), /^간호 공모전 일정과 모집 소식을 모았어요\. 일정과/);
});

test("the agenda goes by month, with what has no day or has begun at the end", () => {
  const groups = getEventAgenda(openEvents(all, now), now);
  assert.deepEqual(groups.map(({ key, label, rows }) => [key, label, rows.map(({ event: { id }, when }) => [id, when])]), [
    ["2027-01", "2027년 1월", [[3, "15일 (금) 09:00"], [2, "15일 (금) 13:00"], [4, "30일 (토) ~ 2월 2일 (화)"]]],
    ["open", "모집 중인 활동", [[1, "12월 27일 마감"]]],
    ["ongoing", "이미 시작한 행사", [[5, "12월 31일까지"]]],
  ]);
});

test("months far ahead share one list that names each month", () => {
  const months = ["2026-12-26", "2027-01-05", "2027-02-05", "2027-03-05", "2027-05-02", "2027-07-16"].map((day, index) => event(index + 1, { start: `${day}T09:00:00` }));
  const groups = getEventAgenda(months, now);
  assert.deepEqual(groups.map(({ label }) => label), ["12월", "2027년 1월", "2027년 2월", "2027년 3월", "2027년 5월 이후"]);
  assert.deepEqual(groups[4].rows.map(({ when }) => when), ["5월 2일 (일) 09:00", "7월 16일 (금) 09:00"]);
  assert.deepEqual(getEventAgenda(months.slice(0, 5), now).map(({ label }) => label).at(-1), "2027년 5월");
});
