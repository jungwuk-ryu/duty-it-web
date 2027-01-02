import assert from "node:assert/strict";
import { test } from "node:test";
import { describeDuty, dutyByDay, getDutyMonths, getLegend, letterOf, sleepText, toneOf, whenText, type DutyLink, type SharedDuty } from "./duty-link";

const duty = (kind: string, values: Partial<SharedDuty> = {}): SharedDuty => ({ kind, letter: null, name: null, startMinute: null, endMinute: null, partial: false, freeFromMinute: null, dates: [], ...values });
const DAY = duty("DAY", { letter: "D", name: "데이", startMinute: 420, endMinute: 900, dates: ["2027-01-06", "2027-01-07"] });
const NIGHT = duty("NIGHT", { letter: "N1", name: "나이트", startMinute: 1380, endMinute: 420, dates: ["2027-01-08"] });
const AFTER_NIGHT = duty("OFF", { freeFromMinute: 840, dates: ["2027-01-09"] });
const link = (values: Partial<DutyLink> = {}): DutyLink => ({
  ownerName: "강채린", from: "2027-01-06", to: "2027-02-28", today: "2027-01-06",
  duties: [NIGHT, AFTER_NIGHT, DAY], sleeps: [{ startMinute: 420, endMinute: 840, dates: ["2027-01-09"] }], ...values,
});

test("draws whole months from Monday on and shows days from the first the link has", () => {
  const [january, february, ...others] = getDutyMonths(link());
  assert.equal(others.length, 0);
  // January 1, 2027 is a Friday and February 1 a Monday.
  assert.deepEqual([january.title, january.lead, january.days.length, january.isEmpty], ["1월", 4, 31, false]);
  assert.deepEqual([february.title, february.lead, february.days.length, february.isEmpty], ["2월", 0, 28, true]);
  assert.deepEqual(january.days.filter(({ isShown }) => !isShown).map(({ day }) => day.slice(8)), ["01", "02", "03", "04", "05"]);
});

test("goes on into the next year", () => {
  assert.deepEqual(getDutyMonths(link({ from: "2027-12-31", to: "2028-01-31" })).map(({ title, days }) => [title, days.length]), [["12월", 31], ["1월", 31]]);
});

test("uses the letters and hours of the ward", () => {
  const days = dutyByDay(link());
  assert.equal(days.get("2027-01-07"), DAY);
  assert.equal(letterOf(NIGHT), "N1");
  assert.deepEqual(describeDuty(DAY), { name: "데이", hours: "07:00 ~ 15:00" });
  assert.deepEqual(describeDuty(NIGHT), { name: "나이트", hours: "23:00 ~ 다음 날 07:00" });
});

test("says what of a day off is free, and never calls a day without a duty one", () => {
  assert.deepEqual(describeDuty(AFTER_NIGHT), { name: "쉬는 날", hours: "14:00부터 비어요" });
  assert.deepEqual(describeDuty(duty("OFF")), { name: "쉬는 날", hours: "종일 쉬어요" });
  assert.deepEqual(describeDuty(duty("LEAVE", { partial: true })), { name: "휴가", hours: "하루 중 일부만 쉬어요" });
  assert.deepEqual(describeDuty(undefined), { name: "아직 근무가 없어요", hours: null });
  assert.equal(sleepText(link(), "2027-01-09"), "07:00 ~ 14:00에는 자요");
  assert.equal(sleepText(link(), "2027-01-10"), null);
});

test("shows a kind it does not know in gray, by its own name", () => {
  const unknown = duty("SOMETHING_NEW", { name: "파견 근무" });
  assert.equal(toneOf(unknown), "office");
  assert.equal(letterOf(unknown), "파견");
  assert.deepEqual(describeDuty(unknown), { name: "파견 근무", hours: null });
  assert.equal(letterOf(duty("SOMETHING_NEW")), "?");
});

test("explains each letter once, in the order of a day, and leaves days off out", () => {
  const again = { ...DAY, dates: ["2027-02-01"] };
  const unknown = duty("SOMETHING_NEW", { letter: "X" });
  assert.deepEqual(getLegend(link({ duties: [unknown, NIGHT, AFTER_NIGHT, DAY, again] })).map(({ letter, hours }) => [letter, hours]), [["D", "07:00 ~ 15:00"], ["N1", "23:00 ~ 07:00"], ["X", null]]);
});

test("says which day it is", () => {
  assert.equal(whenText("2027-01-06", "2027-01-06"), "오늘, 1월 6일 (수)");
  assert.equal(whenText("2027-01-07", "2027-01-06"), "1월 7일 (목)");
});
