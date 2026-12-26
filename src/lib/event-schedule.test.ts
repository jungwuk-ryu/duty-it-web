import assert from "node:assert/strict";
import { test } from "node:test";
import {
  eventHours, eventLength, eventLengthByWeekday, eventWhen, eventWhenShort, fitAroundShifts, getEventBadge, getEventDate,
  getEventStanding, getPlanWeeks, rosterAdvice, untilStart,
} from "./event-schedule";
import { EventDateTimeSchema } from "./schemas/event";
import type { EventStatus } from "./schemas/event-status";

const now = new Date("2026-12-24T12:00:00+09:00");
const at = (time: string | null) => EventDateTimeSchema.parse(time);

/** Dates as the API writes them: Korean time, without an offset. */
function event(dates: { start?: string; end?: string; open?: string; close?: string }, eventStatus: EventStatus = "RECRUITING") {
  return {
    startAt: at(dates.start ?? null), endAt: at(dates.end ?? null),
    recruitmentStartAt: at(dates.open ?? null), recruitmentEndAt: at(dates.close ?? null), eventStatus,
  };
}

test("an event of one day gives its hours", () => {
  const one = event({ start: "2027-01-15T13:00:00", end: "2027-01-15T17:00:00" });
  assert.equal(eventWhen(one, now), "2027년 1월 15일 (금) 13:00 ~ 17:00");
  assert.equal(eventLength(one), "4시간");
  assert.equal(eventLengthByWeekday(one), "4시간");
  assert.equal(untilStart(one, now), "22일 뒤");
  assert.equal(eventWhenShort(one, now), "1월 15일 (금) 13:00");
});

test("midnight and 23:59 stand for no time given", () => {
  const day = event({ start: "2026-12-26T00:00:00", end: "2026-12-26T23:59:00" });
  assert.equal(eventWhen(day, now), "12월 26일 (토)");
  assert.equal(eventLength(day), null);
  assert.equal(fitAroundShifts(day), null);
});

test("an event of some days tells how many of them are work days", () => {
  const days = event({ start: "2027-01-29T09:00:00", end: "2027-02-01T17:00:00" });
  assert.equal(eventWhen(days, now), "2027년 1월 29일 (금) ~ 2월 1일 (월)");
  assert.equal(eventLength(days), "4일 동안");
  assert.equal(eventLengthByWeekday(days), "4일 동안 · 평일 2일, 주말 2일");
  // Said once where all of them are of one kind.
  assert.equal(eventLengthByWeekday(event({ start: "2027-01-18T09:00:00", end: "2027-01-19T17:00:00" })), "평일 2일 동안");
  assert.equal(eventLengthByWeekday(event({ start: "2027-01-16T09:00:00", end: "2027-01-17T17:00:00" })), "주말 2일 동안");
  assert.equal(eventHours(days), "첫날 09:00 시작, 마지막 날 17:00 끝");
  assert.equal(eventWhen(event({ start: "2027-03-31T09:00:00", end: "2027-04-02T17:00:00" }), now), "2027년 3월 31일 (수) ~ 4월 2일 (금)");
});

test("a long event is told roughly", () => {
  const year = event({ start: "2027-03-05T00:00:00", end: "2028-02-29T23:59:00" });
  assert.equal(eventWhen(year, now), "2027년 3월 5일 ~ 2028년 2월 29일");
  assert.equal(eventLength(year), "약 1년 동안");
  assert.equal(eventWhenShort(year, now), "3월 5일부터 약 1년");
});

test("an event without dates says nothing of them", () => {
  assert.equal(eventWhen(event({}), now), null);
  assert.equal(eventWhen(event({ end: "2027-01-31T23:59:00" }), now), "2027년 1월 31일 (일)까지");
});

test("a deadline counts down to its last minute", () => {
  const until = (close: string, time = now) => getEventStanding(event({ close }), time);
  assert.deepEqual(until("2027-01-13T23:59:00"), { label: "D-20", detail: "2027년 1월 13일 (수)까지", isOpen: true, isCounting: true });
  assert.equal(until("2026-12-24T17:30:00").label, "오늘 마감");
  assert.equal(until("2026-12-24T11:00:00").label, "신청 마감");
  // Midnight is a day without a time, and that day still counts.
  assert.equal(until("2026-12-24T00:00:00").label, "오늘 마감");
  assert.equal(until("2026-12-23T23:59:00").isOpen, false);
});

test("an event ahead that takes nobody anymore is not one whose deadline is unknown", () => {
  const start = "2027-01-06T13:00:00";
  const closed = event({ start, close: "2026-12-20T23:59:00" }, "EVENT_WAITING");
  const unknown = event({ start }, "EVENT_WAITING");
  assert.deepEqual([getEventStanding(closed, now).label, getEventStanding(closed, now).isOpen], ["신청 마감", false]);
  assert.deepEqual(getEventStanding(unknown, now), { label: "신청 기간 확인 필요", detail: null, isOpen: null, isCounting: false });
  assert.deepEqual(getEventBadge(closed, now), { text: "신청 마감", tone: "closed" });
  assert.deepEqual(getEventBadge(unknown, now), { text: "시작 D-13", tone: "open" });
});

test("a card's number says what it counts to", () => {
  const start = "2027-01-18T09:00:00";
  assert.equal(getEventBadge(event({ start, close: "2027-01-13T23:59:00" }), now).text, "마감 D-20");
  assert.equal(getEventBadge(event({ close: "2026-12-24T23:59:00" }), now).text, "오늘 마감");
  assert.equal(getEventBadge(event({ start: "2026-12-24T08:30:00" }, "ACTIVE"), now).text, "오늘 시작");
  assert.equal(getEventBadge(event({ start: "2026-12-10T00:00:00" }, "ACTIVE"), now).text, "진행 중");
  assert.equal(getEventBadge(event({ open: "2027-01-05T00:00:00", start }, "RECRUITMENT_WAITING"), now).text, "2027년 1월 5일 신청 시작");
  assert.deepEqual(getEventBadge(event({ start }, "FINISHED"), now), { text: "끝난 행사", tone: "closed" });
});

test("a card without a poster sets the first day large, or else the deadline", () => {
  assert.deepEqual(getEventDate(event({ start: "2027-01-15T13:00:00" }), now), { month: "1월", day: "15", note: "금요일 13:00" });
  assert.deepEqual(getEventDate(event({ start: "2027-01-18T09:00:00", end: "2027-01-19T17:00:00" }), now), { month: "1월", day: "18", note: "2일 동안" });
  assert.deepEqual(getEventDate(event({ start: "2027-10-21T00:00:00" }), now), { month: "2027년 10월", day: "21", note: "목요일" });
  assert.deepEqual(getEventDate(event({ close: "2026-12-27T23:59:00" }), now), { month: "12월", day: "27", note: "신청 마감" });
  assert.equal(getEventDate(event({}), now), null);
});

test("the plan keeps the weeks of today, the deadline and the event, and leaves out the rest", () => {
  const weeks = getPlanWeeks(event({ start: "2027-01-15T13:00:00", close: "2027-01-13T23:59:00" }), now);
  assert.deepEqual(weeks.map(({ days, isLater }) => [days[0].day, isLater]), [["2026-12-21", false], ["2027-01-11", true]]);
  const labels = weeks.flatMap(({ days }) => days).filter(({ label }) => label).map(({ day, label }) => `${day} ${label}`);
  assert.deepEqual(labels, ["2026-12-24 오늘", "2027-01-13 마감", "2027-01-15 행사"]);
  // A year of training is marked where it begins.
  const year = getPlanWeeks(event({ start: "2027-03-05T00:00:00", end: "2028-02-29T00:00:00" }), now);
  assert.deepEqual(year.map(({ days }) => days.filter(({ isEvent }) => isEvent).length), [0, 1]);
  // Nothing is left to plan for.
  assert.deepEqual(getPlanWeeks(event({ start: "2026-12-01T09:00:00" }, "ACTIVE"), now), []);
  assert.deepEqual(getPlanWeeks(event({ start: "2026-12-26T09:00:00" }, "FINISHED"), now), []);
});

test("an event is held against the shifts of its day", () => {
  const { fits } = fitAroundShifts(event({ start: "2027-01-15T13:00:00", end: "2027-01-15T17:00:00" }))!;
  assert.deepEqual(fits.map(({ name, text }) => `${name}: ${text}`), [
    "전날 나이트: 퇴근 5시간 뒤 시작", "데이: 근무와 겹침", "상근: 근무와 겹침", "이브닝: 근무와 겹침", "나이트: 끝나고 5시간 뒤 출근",
  ]);
});

test("a weekend leaves regular working days out, and touching hours do not clash", () => {
  const { fits } = fitAroundShifts(event({ start: "2027-01-16T15:00:00", end: "2027-01-16T22:00:00" }))!;
  assert.deepEqual(fits.map(({ text }) => text), ["퇴근 7시간 뒤 시작", "퇴근하면 바로 시작", "주말이라 쉬는 날", "근무와 겹침", "끝나면 바로 출근"]);
});

test("without an end one cannot tell for the shifts that come after", () => {
  const { end, fits } = fitAroundShifts(event({ start: "2027-01-15T10:00:00" }))!;
  assert.equal(end, null);
  assert.deepEqual(fits.map(({ overlaps }) => overlaps), [false, true, true, null, null]);
});

test("a roster is made in the month before", () => {
  assert.equal(rosterAdvice(event({ start: "2027-01-15T13:00:00" }), now), "1월 근무표가 나오기 전에 오프를 신청해 두세요.");
  // This month's is out already.
  assert.equal(rosterAdvice(event({ start: "2026-12-29T13:00:00" }), now), null);
  assert.equal(rosterAdvice(event({ start: "2027-03-05T00:00:00", end: "2028-02-29T00:00:00" }), now), null);
});
