import assert from "node:assert/strict";
import { test } from "node:test";
import { createCalendarIcs, getGoogleCalendarUrl } from "./calendar";
import { getEventCalendarEntries } from "./event-calendar";
import { EventDateTimeSchema } from "./schemas/event";

const now = new Date("2026-12-24T12:00:00+09:00");
const at = (time: string | null) => EventDateTimeSchema.parse(time);
const event = {
  id: 727, title: "간호, 세미나; 실무", hosts: [{ id: 1, name: "대한의료봉사회", thumbnail: null }, { id: 2, name: "간호협회", thumbnail: null }],
  startAt: at("2027-01-18T09:00:00"), endAt: at("2027-01-18T16:00:00"), recruitmentEndAt: at("2027-01-13T23:59:00"),
};

test("a calendar gets the last day to apply and the event itself", () => {
  const entries = getEventCalendarEntries(event, now);
  assert.deepEqual(entries.map(({ name, title }) => [name, title]), [["신청 마감", "[신청 마감] 간호, 세미나; 실무"], ["행사", "간호, 세미나; 실무"]]);

  const ics = createCalendarIcs(entries).replace(/\r\n /g, "");
  assert.match(ics, /DTSTART;VALUE=DATE:20270113\r\n/);
  assert.match(ics, /DTSTART:20270118T000000Z\r\n/);
  assert.match(ics, /DTEND:20270118T070000Z\r\n/);
  assert.match(ics, /SUMMARY:간호\\, 세미나\\; 실무\r\n/);
  assert.match(ics, /주최: 대한의료봉사회\\, 간호협회/);
  assert.match(ics, /https:\/\/www\.dutyit\.net\/events\/727/);
});

test("a deadline with a time keeps it", () => {
  const [deadline] = getEventCalendarEntries({ ...event, recruitmentEndAt: at("2027-01-22T16:00:00") }, now);
  assert.deepEqual(deadline.start, new Date("2027-01-22T07:00:00Z"));
});

test("days without hours are saved as whole days", () => {
  const [entry] = getEventCalendarEntries({ ...event, recruitmentEndAt: null, startAt: at("2027-01-18T00:00:00"), endAt: at("2027-01-19T23:59:00") }, now);
  assert.deepEqual([entry.start, entry.end], ["2027-01-18", "2027-01-19"]);
  const dates = new URL(getGoogleCalendarUrl(entry)).searchParams.get("dates");
  // The end of whole days is the day after the last.
  assert.equal(dates, "20270118/20270120");
});

test("what is past is not saved", () => {
  assert.deepEqual(getEventCalendarEntries(event, new Date("2027-01-14T00:00:00+09:00")).map(({ name }) => name), ["행사"]);
  assert.deepEqual(getEventCalendarEntries(event, new Date("2027-01-18T10:00:00+09:00")), []);
});
