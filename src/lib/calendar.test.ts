import assert from "node:assert/strict";
import { test } from "node:test";
import { createCalendarIcs, getGoogleCalendarUrl, type CalendarEntry } from "./calendar";

const deadline: CalendarEntry = {
  uid: "job-9005", title: "[지원 마감] 듀잇병원 간호사", details: ["듀잇병원"], url: "https://www.dutyit.net/jobs/9005",
  start: "2026-12-31", remindMinutesBefore: 15 * 60,
};

test("a deadline takes its whole day in any time zone and reminds the morning before", () => {
  const ics = createCalendarIcs([deadline], new Date("2026-12-24T00:00:00Z")).replace(/\r\n /g, "");
  assert.match(ics, /UID:job-9005@dutyit\.net\r\n/);
  assert.match(ics, /DTSTART;VALUE=DATE:20261231\r\nDTEND;VALUE=DATE:20270101\r\n/);
  assert.match(ics, /BEGIN:VALARM\r\nACTION:DISPLAY\r\n[^\r]+\r\nTRIGGER:-PT900M\r\nEND:VALARM\r\nEND:VEVENT/);
  assert.equal(new URL(getGoogleCalendarUrl(deadline)).searchParams.get("dates"), "20261231/20270101");
});

test("several days run through the last one, and an end before the start is ignored", () => {
  assert.match(createCalendarIcs([{ ...deadline, end: "2027-01-02" }]), /DTEND;VALUE=DATE:20270103\r\n/);
  assert.match(createCalendarIcs([{ ...deadline, end: "2026-12-01" }]), /DTEND;VALUE=DATE:20270101\r\n/);
  const moment = { ...deadline, start: new Date("2026-12-31T01:00:00Z"), end: new Date("2026-12-31T00:00:00Z") };
  assert.match(createCalendarIcs([moment]), /DTSTART:20261231T010000Z\r\nDTEND:20261231T020000Z\r\n/);
});

test("one file holds every entry", () => {
  const ics = createCalendarIcs([deadline, { ...deadline, uid: "job-1", remindMinutesBefore: undefined }]);
  assert.equal(ics.match(/BEGIN:VEVENT/g)?.length, 2);
  assert.equal(ics.match(/BEGIN:VALARM/g)?.length, 1);
  assert.equal(ics.match(/BEGIN:VCALENDAR/g)?.length, 1);
});
