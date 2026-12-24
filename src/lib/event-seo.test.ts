import assert from "node:assert/strict";
import { test } from "node:test";
import { getEventBreadcrumbs, getEventMetadataDescription, getEventPageTitle } from "./event-seo";
import { EventSchema, type Event } from "./schemas/event";
import { getBreadcrumbList, serializeJsonLd } from "./seo";

const now = new Date("2026-12-24T12:00:00+09:00");
const raw = {
  id: 1208, title: "방문간호 원데이 마스터 클래스", startAt: "2027-01-15T13:00:00", endAt: "2027-01-15T17:00:00",
  recruitmentStartAt: null, recruitmentEndAt: "2027-01-13T23:59:00", uri: "https://example.com/events/1208",
  thumbnail: null, eventType: "EDUCATION", eventTypeCode: "EDUCATION", eventTypeName: "교육",
  eventStatus: "RECRUITING", eventStatusGroup: "ACTIVE", host: { id: 42, name: "픽시프트", thumbnail: null }, viewCount: 31, isBookmarked: false,
};
const event = (changes: Record<string, unknown> = {}): Event => EventSchema.parse({ ...raw, ...changes });

test("a title names the host and the type where it leaves them out", () => {
  const title = (changes: Record<string, unknown>) => getEventPageTitle(event({ startAt: null, endAt: null, ...changes }));
  assert.equal(title({}), "방문간호 원데이 마스터 클래스 | 픽시프트 교육 | 듀잇");
  assert.equal(title({ title: "[픽시프트] 방문간호 교육" }), "[픽시프트] 방문간호 교육 | 듀잇");
  // Either word of 인턴십·수련 will do.
  assert.equal(title({ title: "픽시프트 수련생 모집", eventTypeCode: "INTERNSHIP", eventTypeName: "인턴십·수련" }), "픽시프트 수련생 모집 | 듀잇");
  assert.equal(title({ title: "픽시프트 댓글 이벤트", eventTypeCode: "ETC", eventTypeName: "기타" }), "픽시프트 댓글 이벤트 | 듀잇");
});

test("a title says the day, which tells an event from the last time it was held", () => {
  assert.equal(getEventPageTitle(event()), "방문간호 원데이 마스터 클래스 | 2027년 1월 15일 픽시프트 교육 | 듀잇");
  // Two sessions in one year.
  assert.notEqual(getEventPageTitle(event()), getEventPageTitle(event({ startAt: "2027-03-19T13:00:00", endAt: "2027-03-19T17:00:00" })));
  assert.equal(getEventPageTitle(event({ title: "[픽시프트] 방문간호 교육 (1월 15일)" })), "[픽시프트] 방문간호 교육 (1월 15일) | 듀잇");
  // A longer title has room for the day only, and a very long one is cut in results anyway.
  const long = "2027년 상반기 신규간호사를 위한 근거기반 임상실무 역량강화 온라인 심화 프로그램";
  assert.equal(getEventPageTitle(event({ title: long })), `${long} | 2027년 1월 15일 | 듀잇`);
  assert.equal(getEventPageTitle(event({ title: `${long} 참가자 모집 안내와 신청 방법` })), `${long} 참가자 모집 안내와 신청 방법 | 듀잇`);
});

test("a description leads with the dates and says what the event is", () => {
  assert.equal(
    getEventMetadataDescription(event(), "방문간호를 시작하려는 간호사를 위한 교육이에요.", now),
    "신청 2027년 1월 13일 (수)까지, 일정 2027년 1월 15일 (금) 13:00 ~ 17:00, 주최 픽시프트. 방문간호를 시작하려는 간호사를 위한 교육이에요.",
  );
  assert.equal(
    getEventMetadataDescription(event({ eventTypeCode: "CONTEST", startAt: null, endAt: null }), null, now),
    "신청 2027년 1월 13일 (수)까지, 주최 픽시프트. 방문간호 원데이 마스터 클래스. 신청 방법과 자세한 내용은 주최 페이지에서 확인하세요.",
  );
});

test("a description does not invite to what is closed or over", () => {
  assert.equal(getEventMetadataDescription(event({ recruitmentEndAt: "2026-12-20T23:59:00" }), null, now), "신청 마감, 일정 2027년 1월 15일 (금) 13:00 ~ 17:00, 주최 픽시프트. 방문간호 원데이 마스터 클래스.");
  assert.match(getEventMetadataDescription(event({ eventStatus: "FINISHED", eventStatusGroup: "FINISHED" }), null, now), /^끝난 행사, 일정 /);
});

test("a description ends at a word when it has to be cut", () => {
  const text = getEventMetadataDescription(event(), "간호사를 위한 교육이에요. ".repeat(20), now);
  assert.ok(text.length <= 155);
  assert.match(text, /[가-힣.]…$/);
});

test("every host is named", () => {
  const hosts = [{ id: 1, name: "한국간호과학회", thumbnail: null }, { id: 2, name: "NECA", thumbnail: null }];
  const joint = event({ hosts, host: hosts[0] });
  assert.deepEqual(joint.hosts, hosts);
  assert.match(getEventMetadataDescription(joint, null, now), /주최 한국간호과학회·NECA\./);
  // An older answer has only the first.
  assert.deepEqual(event().hosts, [raw.host]);
  assert.equal(EventSchema.safeParse({ ...raw, host: undefined }).success, false);
});

test("event JSON-LD stays valid without fabricating a required physical location", () => {
  const data = getBreadcrumbList(getEventBreadcrumbs(event()));
  // The type level leads to the page that collects the type's events.
  assert.deepEqual(data.itemListElement.slice(2), [
    { "@type": "ListItem", position: 3, name: "교육", item: "https://www.dutyit.net/events/types/education" },
    { "@type": "ListItem", position: 4, name: raw.title, item: "https://www.dutyit.net/events/1208" },
  ]);
  assert.equal(serializeJsonLd(data).includes('"@type":"Event"'), false);
});

test("JSON-LD serialization prevents event text from closing the script element", () => {
  const serialized = serializeJsonLd({ name: "</script><script>alert(1)</script>" });
  assert.doesNotMatch(serialized, /</);
  assert.match(serialized, /\\u003c\/script>/);
});
