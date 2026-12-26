import assert from "node:assert/strict";
import { test } from "node:test";
import { addDays, daysBetween, daysUntil, dayWithWeekday, isWeekend, mondayOf, nearDayText, nearMonthText, periodText } from "./korean-day";

const now = new Date("2026-12-24T09:00:00+09:00");

test("days are counted at midnight in Korea, not after 24 hours", () => {
  assert.equal(daysUntil("2026-12-25", new Date("2026-12-24T14:59:59Z")), 1);
  assert.equal(daysUntil("2026-12-25", new Date("2026-12-24T15:00:00Z")), 0);
  assert.equal(daysUntil("2027-01-01", new Date("2026-11-17T10:00:00+09:00")), 45);
  assert.equal(daysUntil("2026-12-23", now), -1);
});

test("days add up across months, years and leap days", () => {
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(addDays("2028-02-28", 1), "2028-02-29");
  assert.equal(daysBetween("2027-03-05", "2028-02-29"), 361);
});

test("weeks begin on Monday", () => {
  assert.equal(mondayOf("2026-12-24"), "2026-12-21");
  assert.equal(mondayOf("2026-12-27"), "2026-12-21");
  assert.equal(mondayOf("2026-12-28"), "2026-12-28");
  assert.deepEqual(["2027-01-15", "2027-01-16", "2027-01-17", "2027-01-18"].map(isWeekend), [false, true, true, false]);
});

test("another year is named, and only once in a period", () => {
  assert.equal(dayWithWeekday("2026-12-31", now), "12월 31일 (목)");
  assert.equal(dayWithWeekday("2027-01-15", now), "2027년 1월 15일 (금)");
  assert.equal(periodText("2027-03-02", "2027-11-30", now), "2027년 3월 2일 ~ 11월 30일");
  assert.equal(periodText("2027-03-05", "2028-02-29", now), "2027년 3월 5일 ~ 2028년 2월 29일");
  assert.equal(periodText(null, "2026-12-31", now), "12월 31일까지");
});

test("a list leaves out the year of a day soon to come, but not of one long past or far ahead", () => {
  assert.equal(nearDayText("2027-01-15", now), "1월 15일");
  assert.equal(nearDayText("2027-10-21", now), "2027년 10월 21일");
  assert.equal(nearDayText("2025-12-30", now), "2025년 12월 30일");
  assert.deepEqual(["2026-12", "2027-04", "2028-04"].map((month) => nearMonthText(month, now)), ["12월", "4월", "2028년 4월"]);
});
