import assert from "node:assert/strict";
import { test } from "node:test";
import { decode } from "html-entities";
import { buildFeed, FEEDS } from "./feed";
import type { ShareCard } from "./share-card";

const card: ShareCard = {
  kind: "간호사 채용 · 경남 진주시", by: "듀잇 & 병원", title: "병동 간호사 모집", text: null, shifts: [], side: null,
  facts: [{ label: "급여", value: "월 280만원 이상" }, { label: "접수", value: "12월 31일까지" }],
};
const readAt = new Date("2026-12-24T03:00:00Z");
const only = (xml: string, tag: string) => new RegExp(`<item>.*<${tag}[^>]*>(.*?)</${tag}>`).exec(xml)?.[1];

test("an item says who, for what and until when, and links to its page", () => {
  const xml = buildFeed("jobs", [{ url: "https://www.dutyit.net/jobs/9005", title: "병동 <간호사> 모집 | 경남 진주시", card, publishedAt: "2026-12-23T18:00:55.000Z" }], readAt);
  assert.equal(only(xml, "title"), "병동 &lt;간호사&gt; 모집 | 경남 진주시");
  assert.equal(only(xml, "link"), "https://www.dutyit.net/jobs/9005");
  assert.equal(only(xml, "guid"), "https://www.dutyit.net/jobs/9005");
  assert.equal(only(xml, "category"), "간호사 채용");
  assert.equal(only(xml, "pubDate"), "Wed, 23 Dec 2026 18:00:55 GMT");
  // HTML within XML: its own markup is escaped once, and the posting's words twice.
  const html = decode(only(xml, "description")!, { level: "xml" });
  assert.equal(html, "<p>듀잇 &amp; 병원</p><p>급여: 월 280만원 이상</p><p>접수: 12월 31일까지</p>");
});

test("a feed names itself and goes without days it does not know", () => {
  const xml = buildFeed("events", [{ url: "https://www.dutyit.net/events/1209", title: "통계특강", card, about: "통계를 배워요" }], readAt);
  assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"'));
  assert.ok(xml.includes(`<atom:link href="https://www.dutyit.net${FEEDS.events.path}" rel="self" type="application/rss+xml"/>`));
  assert.ok(xml.includes("<lastBuildDate>Thu, 24 Dec 2026 03:00:00 GMT</lastBuildDate>"));
  assert.equal(only(xml, "pubDate"), undefined);
  assert.match(decode(only(xml, "description")!, { level: "xml" }), /<p>통계를 배워요<\/p>$/);
  assert.equal(buildFeed("volunteers", [], readAt).includes("<item>"), false);
});
