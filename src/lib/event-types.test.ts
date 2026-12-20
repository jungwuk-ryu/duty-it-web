import assert from "node:assert/strict";
import { test } from "node:test";
import { compactEventTypeName, MAX_EVENT_TYPE_FILTERS, normalizeEventTypeCodes } from "./event-types.ts";
import { EventSchema } from "./schemas/event.ts";

const eventJson = {
  id: 7, title: "행사", startAt: "2026-09-01T09:00:00", endAt: null, recruitmentStartAt: null, recruitmentEndAt: null,
  uri: "https://example.com", thumbnail: null, eventStatus: "RECRUITING", eventStatusGroup: "ACTIVE",
  host: { id: 1, name: "주최", thumbnail: null }, viewCount: 0, isBookmarked: false,
};

test("type filters keep well-formed codes once, in one order, and only listed ones when the list is known", () => {
  assert.deepEqual(normalizeEventTypeCodes(["VOLUNTEER", " CONFERENCE ", "VOLUNTEER", "bad", "INTERNSHIP"]), ["CONFERENCE", "INTERNSHIP", "VOLUNTEER"]);
  assert.deepEqual(normalizeEventTypeCodes(["VOLUNTEER", "REMOVED"], new Set(["VOLUNTEER"])), ["VOLUNTEER"]);
  const many = Array.from({ length: 40 }, (_, index) => `TYPE_${String(index).padStart(2, "0")}`);
  assert.equal(normalizeEventTypeCodes(many).length, MAX_EVENT_TYPE_FILTERS);
});

test("cards shorten only the seed conference name", () => {
  assert.equal(compactEventTypeName("컨퍼런스/학술대회"), "학술대회");
  assert.equal(compactEventTypeName("인턴십·수련"), "인턴십·수련");
});

test("events name their actual type, with the original value as a fallback for an older server", () => {
  const current = EventSchema.parse({ ...eventJson, eventType: "TRAINING", eventTypeCode: "INTERNSHIP", eventTypeName: "인턴십·수련" });
  assert.equal(current.eventType, "TRAINING");
  assert.equal(current.eventTypeCode, "INTERNSHIP");
  assert.equal(current.eventTypeName, "인턴십·수련");
  const older = EventSchema.parse({ ...eventJson, eventType: "VOLUNTEER" });
  assert.equal(older.eventTypeCode, "VOLUNTEER");
  assert.equal(older.eventTypeName, "봉사");
  const unknown = EventSchema.parse({ ...eventJson, eventType: 42 });
  assert.equal(unknown.eventTypeCode, "ETC");
  assert.equal(unknown.eventTypeName, "기타");
});
