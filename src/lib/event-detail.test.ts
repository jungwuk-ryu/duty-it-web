import assert from "node:assert/strict";
import { test } from "node:test";
import { formatEventDateTime, formatEventPeriod, getHostEventsHref } from "./event-detail";
import { EventSchema } from "./schemas/event";

test("event detail times use Korea time across UTC date boundaries", () => {
  assert.equal(formatEventDateTime(new Date("2026-10-21T15:00:00Z")), "2026년 10월 22일 (목) 00:00");
});
test("same-day schedules retain both times without repeating the date", () => {
  assert.equal(formatEventPeriod(new Date("2026-10-22T00:00:00Z"), new Date("2026-10-22T08:30:00Z")), "2026년 10월 22일 (목) 09:00 – 17:30");
});
test("multi-day schedules retain both dates and times", () => {
  assert.equal(formatEventPeriod(new Date("2026-10-22T00:00:00Z"), new Date("2026-10-23T08:30:00Z")), "2026년 10월 22일 (목) 09:00 – 2026년 10월 23일 (금) 17:30");
});
test("events without their own period say so instead of inventing a schedule", () => {
  assert.equal(formatEventPeriod(null, null), "별도 행사 일정 없음");
  assert.equal(formatEventPeriod(null, new Date("2026-10-18T14:59:00Z")), "2026년 10월 18일 (일) 23:59까지");
});
test("the API's offset-free timestamps retain their original Korean time", () => {
  const date = EventSchema.shape.startAt.parse("2026-10-22T09:00:00");
  assert.ok(date);
  assert.equal(formatEventDateTime(date), "2026년 10월 22일 (목) 09:00");
});
test("contests and supporters programs may come without an event start", () => {
  // z.coerce.date() would turn null into 1970-01-01, so null must stay null
  assert.equal(EventSchema.shape.startAt.parse(null), null);
});
test("host navigation opens the filtered event list", () => {
  assert.equal(getHostEventsHref(313), "/events?view=list&hostId=313");
});
