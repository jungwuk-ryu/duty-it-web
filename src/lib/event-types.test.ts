import assert from "node:assert/strict";
import { test } from "node:test";
import {
  compactEventTypeName, eventTypeHeading, eventTypeHref, eventTypeSlug, MAX_EVENT_TYPE_FILTERS,
  normalizeEventTypeCodes, parseEventTypeSlug,
} from "./event-types.ts";
import { getEventsPageStructuredData, getEventTypePageStructuredData, getEventTypePageTitle, getEventTypeMetadataDescription } from "./event-type-seo.ts";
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
  assert.equal(eventTypeHeading({ code: "CONFERENCE", name: "컨퍼런스/학술대회" }), "간호 학술대회");
  // Whom it is for, under whatever name DuIt gives it.
  assert.equal(eventTypeHeading({ code: "SUPPORTERS", name: "서포터즈·기자단" }), "간호대학생 서포터즈·기자단");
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
  const readAt = new Date("2026-12-24T09:00:00+09:00");
  const summary = { total: 12, dated: 9, soon: 3, next: { title: "의료봉사", day: "2026-12-27" }, ahead: null };
  assert.equal(getEventTypePageTitle(type), "간호 봉사 일정·모집 | 듀잇");
  const describe = (description: string) => getEventTypeMetadataDescription({ ...type, description }, summary, readAt);
  const invitation = " 일정과 주최기관, 신청 기간을 비교하고 주최 페이지에서 바로 신청하세요.";
  assert.equal(describe(type.description), `12월 24일 기준 신청할 수 있는 간호 봉사 12개. 가장 가까운 마감은 12월 27일. 자원봉사자를 모집하는 활동.${invitation}`);
  // Only its first sentence, which ends even where the period was left out.
  assert.match(describe("수련 프로그램. 해외 연수는 연수 유형이다."), /12월 27일\. 수련 프로그램\. 일정과/);
  assert.match(describe("수련 프로그램 (인턴십 등)"), /12월 27일\. 수련 프로그램 \(인턴십 등\)\. 일정과/);
  assert.equal(describe(" "), `12월 24일 기준 신청할 수 있는 간호 봉사 12개. 가장 가까운 마감은 12월 27일.${invitation}`);
  const data = getEventTypePageStructuredData({ type, page: [{ id: 3, title: "의료봉사" }], total: 12, description: "설명", readAt });
  const nodes = new Map(data["@graph"].map((node) => [node["@type"], node as Record<string, unknown>]));
  assert.deepEqual([...nodes.keys()], ["CollectionPage", "DefinedTerm", "ItemList", "BreadcrumbList"]);
  assert.equal(nodes.get("DefinedTerm")?.termCode, "VOLUNTEER");
  assert.deepEqual(nodes.get("ItemList")?.itemListElement, [
    { "@type": "ListItem", position: 1, url: "https://www.dutyit.net/events/3", name: "의료봉사" },
  ]);
  assert.equal(nodes.get("ItemList")?.numberOfItems, 12);
  assert.equal(nodes.get("CollectionPage")?.url, "https://www.dutyit.net/events/types/volunteer");
  assert.deepEqual((nodes.get("BreadcrumbList")?.itemListElement as { name: string }[]).map(({ name }) => name), ["듀잇", "대외활동·행사", "봉사"]);
});

test("the overview defines every type that the type pages refer to", () => {
  const types = [{ code: "VOLUNTEER", name: "봉사", description: "자원봉사자를 모집하는 활동.", displayOrder: 80 }, { code: "ETC", name: "기타", description: "", displayOrder: 90 }];
  const now = new Date("2026-08-20T09:00:00+09:00");
  const event = EventSchema.parse(eventJson);
  const graph = (market: { events: typeof event[]; readAt: Date } | null) => getEventsPageStructuredData({ types, market, newest: [event], now })["@graph"] as Record<string, unknown>[];
  const [page, list, terms] = graph({ events: [event], readAt: now });
  assert.match(String(page.description), /^2026년 8월 20일 기준으로 신청을 마감하지 않은 대외활동·행사는 1개예요\./);
  assert.equal(list.numberOfItems, 1);
  assert.equal(terms["@id"], "https://www.dutyit.net/events#event-types");
  assert.deepEqual((terms.hasDefinedTerm as { "@id": string }[]).map((term) => term["@id"]), ["https://www.dutyit.net/events/types/volunteer#type", "https://www.dutyit.net/events/types/etc#type"]);
  // Before every event has been read it tells of the newest, and of no number.
  const [early, newest] = graph(null);
  assert.ok(!("dateModified" in early) && !("numberOfItems" in newest));
  assert.equal((newest.itemListElement as unknown[]).length, 1);
});
