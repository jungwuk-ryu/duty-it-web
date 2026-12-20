import assert from "node:assert/strict";
import { test } from "node:test";
import { getEventMetadataDescription, getEventPageStructuredData, serializeJsonLd } from "./event-seo";
import type { Event } from "./schemas/event";

const event: Event = {
  id: 727,
  title: "의료 사각지대 의료봉사 9월 충남 성주",
  startAt: new Date("2026-09-18T00:00:00.000Z"),
  endAt: new Date("2026-09-18T07:00:00.000Z"),
  recruitmentStartAt: new Date("2026-08-31T15:00:00.000Z"),
  recruitmentEndAt: new Date("2026-09-14T14:59:00.000Z"),
  uri: "https://example.com/events/727",
  thumbnail: "https://api.dutyit.net/uploads/events/poster.webp",
  eventType: "VOLUNTEER",
  eventTypeCode: "VOLUNTEER",
  eventTypeName: "봉사",
  eventStatus: "RECRUITING",
  eventStatusGroup: "ACTIVE",
  host: { id: 42, name: "대한의료봉사회", thumbnail: null },
  viewCount: 31,
  isBookmarked: false,
};

test("event metadata describes its type, organizer, schedule, and application deadline", () => {
  const description = getEventMetadataDescription(event);

  assert.match(description, /봉사/);
  assert.match(description, /모집 중/);
  assert.match(description, /대한의료봉사회 주최/);
  assert.match(description, /2026년 9월 18일 \(금\) 09:00 – 16:00/);
  assert.match(description, /신청 마감 2026년 9월 14일 \(월\) 23:59/);
});

test("events without their own period describe only the application deadline", () => {
  const description = getEventMetadataDescription({ ...event, eventType: "CONTEST", eventTypeCode: "CONTEST", eventTypeName: "공모전", startAt: null, endAt: null });

  assert.doesNotMatch(description, /행사 일시/);
  assert.match(description, /주최\. 신청 마감 2026년 9월 14일 \(월\) 23:59\.$/);
});

test("event JSON-LD stays valid without fabricating a required physical location", () => {
  const data = getEventPageStructuredData(event);

  assert.equal(data["@type"], "BreadcrumbList");
  // The type level leads to the page that collects the type's events.
  assert.deepEqual(data.itemListElement.slice(2), [
    { "@type": "ListItem", position: 3, name: "봉사", item: "https://www.dutyit.net/events/types/volunteer" },
    { "@type": "ListItem", position: 4, name: event.title, item: "https://www.dutyit.net/events/727" },
  ]);
  assert.equal(serializeJsonLd(data).includes('"@type":"Event"'), false);
});

test("JSON-LD serialization prevents event text from closing the script element", () => {
  const serialized = serializeJsonLd({ name: "</script><script>alert(1)</script>" });

  assert.doesNotMatch(serialized, /</);
  assert.match(serialized, /\\u003c\/script>/);
});
