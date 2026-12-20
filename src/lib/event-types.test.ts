import assert from "node:assert/strict";
import { test } from "node:test";
import {
  compactEventTypeName, eventTypeHeading, eventTypeHref, eventTypeSlug, MAX_EVENT_TYPE_FILTERS,
  normalizeEventTypeCodes, parseEventTypeSlug,
} from "./event-types.ts";
import { getEventTypePageStructuredData, getEventTypePageTitle, getEventTypeMetadataDescription } from "./event-type-seo.ts";
import { EventSchema } from "./schemas/event.ts";

const eventJson = {
  id: 7, title: "행사", startAt: "2026-09-01T09:00:00", endAt: null, recruitmentStartAt: null, recruitmentEndAt: null,
  uri: "https://example.com", thumbnail: null, eventStatus: "RECRUITING", eventStatusGroup: "ACTIVE",
  host: { id: 1, name: "주최", thumbnail: null }, viewCount: 0, isBookmarked: false,
};

test("type addresses are one-to-one with codes and stable across renames", () => {
  assert.equal(eventTypeSlug("CONTINUING_EDUCATION"), "continuing-education");
  assert.equal(eventTypeHref("ETC"), "/events/types/etc");
  assert.deepEqual(parseEventTypeSlug("continuing-education"), { code: "CONTINUING_EDUCATION", canonical: true });
  // Other spellings name the same type and redirect to its own address.
  assert.deepEqual(parseEventTypeSlug("CONTINUING_EDUCATION"), { code: "CONTINUING_EDUCATION", canonical: false });
  assert.deepEqual(parseEventTypeSlug("Volunteer"), { code: "VOLUNTEER", canonical: false });
  for (const slug of ["", "x", "1abc", "a".repeat(31), "봉사", "a.b", "%2e%2e"]) assert.equal(parseEventTypeSlug(slug), null, slug);
});

test("type filters keep well-formed codes once, in one order, and only listed ones when the list is known", () => {
  assert.deepEqual(normalizeEventTypeCodes(["VOLUNTEER", " CONFERENCE ", "VOLUNTEER", "bad", "INTERNSHIP"]), ["CONFERENCE", "INTERNSHIP", "VOLUNTEER"]);
  assert.deepEqual(normalizeEventTypeCodes(["VOLUNTEER", "REMOVED"], new Set(["VOLUNTEER"])), ["VOLUNTEER"]);
  const many = Array.from({ length: 40 }, (_, index) => `TYPE_${String(index).padStart(2, "0")}`);
  assert.equal(normalizeEventTypeCodes(many).length, MAX_EVENT_TYPE_FILTERS);
});

test("headings read naturally for the catch-all type, and cards shorten only the seed conference name", () => {
  assert.equal(eventTypeHeading({ code: "VOLUNTEER", name: "봉사" }), "간호 봉사");
  assert.equal(eventTypeHeading({ code: "ETC", name: "기타" }), "기타 간호 행사");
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

test("a type page describes its type with DuIt's definition and lists exactly the events it shows", () => {
  const type = { code: "VOLUNTEER", name: "봉사", description: "자원봉사자를 모집하는 활동.", displayOrder: 80 };
  assert.equal(getEventTypePageTitle(type), "간호 봉사 일정·모집 | 듀잇");
  assert.match(getEventTypeMetadataDescription(type), /^자원봉사자를 모집하는 활동\. 간호사·간호대학생을 위한 봉사 일정/);
  // A definition without a final period still ends before the invitation.
  assert.match(getEventTypeMetadataDescription({ ...type, description: "수련 프로그램 (인턴십 등)" }), /^수련 프로그램 \(인턴십 등\)\. 간호사·간호대학생을/);
  assert.match(getEventTypeMetadataDescription({ ...type, description: " " }), /^간호사·간호대학생을 위한 봉사 일정/);
  const data = getEventTypePageStructuredData(type, [{ id: 3, title: "의료봉사" }]);
  const nodes = new Map(data["@graph"].map((node) => [node["@type"], node as Record<string, unknown>]));
  assert.deepEqual([...nodes.keys()], ["CollectionPage", "DefinedTerm", "ItemList", "BreadcrumbList"]);
  assert.equal(nodes.get("DefinedTerm")?.termCode, "VOLUNTEER");
  assert.deepEqual(nodes.get("ItemList")?.itemListElement, [
    { "@type": "ListItem", position: 1, url: "https://www.dutyit.net/events/3", name: "의료봉사" },
  ]);
  assert.equal(nodes.get("CollectionPage")?.url, "https://www.dutyit.net/events/types/volunteer");
});
