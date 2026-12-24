import assert from "node:assert/strict";
import { test } from "node:test";

test("XML responses reject partial API success, recover, exclude closed/pending pages, and bound stale fallback", async (t) => {
  let clock = Date.now();
  let fail = true;
  t.mock.method(Date, "now", () => clock);
  t.mock.method(console, "error", () => {});
  t.mock.method(console, "warn", () => {});
  const event = { id: 11, title: "행사", startAt: "2026-09-01T09:00:00", endAt: null, recruitmentStartAt: null, recruitmentEndAt: null, uri: "https://example.com", thumbnail: null, eventType: "CONFERENCE", eventStatus: "RECRUITING", eventStatusGroup: "ACTIVE", host: { id: 1, name: "주최", thumbnail: null }, viewCount: 0, isBookmarked: false };
  const job = { id: 1, isActive: true, company: { id: 1, corpNm: "듀잇병원" }, receiptCloseDt: "20991231", createdAt: "2020-01-01T00:00:00", updatedAt: "2020-02-01T00:00:00" };
  const program = {
    title: "병원 안내 봉사", organization: { id: 4, name: "듀잇병원" }, category: "MEDICAL_SITE", status: "OPEN", region: "SEOUL", sigungu: "종로구", place: "듀잇병원",
    recruitStartDate: "2026-01-01", recruitEndDate: "2099-12-31", activityStartDate: null, activityEndDate: null, weekdays: ["SATURDAY"], timeSlots: [], recruitCount: null,
    appliedCount: null, openSessionCount: 1, tags: [], eligibleFor: [], sources: ["V1365"], summary: "외래 환자를 안내해요", thumbnail: null, eventId: null,
    latitude: null, longitude: null, locationPrecision: null, lastPostedAt: "2020-03-01T00:00:00",
  };
  const page = (content: unknown[], nextCursor: string | null = null) => ({ content, pageInfo: { hasNext: nextCursor != null, nextCursor, pageSize: content.length } });
  t.mock.method(globalThis, "fetch", async (input: string | URL | Request) => {
    const url = new URL(String(input), "https://api.example.test");
    if (url.pathname.includes("/v2/events")) {
      return Response.json(page(url.searchParams.get("statusGroup") === "FINISHED"
        ? [{ ...event, id: 12, eventStatus: "FINISHED", eventStatusGroup: "FINISHED", eventType: "TRAINING", eventTypeCode: "INTERNSHIP", eventTypeName: "인턴십·수련" }]
        : [event, { ...event, id: 13, eventStatus: "PENDING", eventStatusGroup: "PENDING", eventType: "VOLUNTEER" }]));
    }
    if (url.pathname.includes("/v1/volunteers")) {
      // Six in one hospital: one is told by a DuIt event, one says too little, one has closed.
      return Response.json(page([
        { ...program, id: 31 }, { ...program, id: 32 }, { ...program, id: 33 }, { ...program, id: 34, eventId: 11 }, { ...program, id: 35, summary: null }, { ...program, id: 36, status: "CLOSED" },
      ]));
    }
    assert.ok(url.pathname.includes("/v1/job-postings"));
    if (url.searchParams.has("cursor")) {
      return fail ? Response.json({}, { status: 503 }) : Response.json(page([
        { ...job, id: 2, receiptCloseDt: "20200101" }, { ...job, id: 3, isActive: false },
        // Open to the server, but for a year long gone.
        { ...job, id: 4, wantedTitle: "2013년 신규 간호사 모집", receiptCloseDt: "채용시까지", createdAt: "2020-03-01T00:00:00", updatedAt: "2020-03-01T00:00:00" },
      ]));
    }
    return Response.json(page([job], "next"));
  });
  const { getSitemapResponse } = await import("./sitemap");
  const failed = await getSitemapResponse("index");
  assert.equal(failed.status, 503);
  assert.equal(failed.headers.get("Cache-Control"), "no-store");
  assert.equal(failed.headers.get("Retry-After"), "60");
  assert.doesNotMatch(await failed.text(), /<urlset|<sitemapindex/);

  clock += 31_000;
  fail = false;
  const index = await getSitemapResponse("index");
  assert.equal(index.status, 200);
  assert.match(await index.text(), /sitemap-jobs-0.xml/);
  const jobs = await (await getSitemapResponse("jobs-0")).text();
  assert.match(jobs, /\/jobs\/1<\/loc>/);
  assert.doesNotMatch(jobs, /\/jobs\/[234]<\/loc>/);
  assert.match(jobs, /<lastmod>2020-01-31T15:00:00.000Z<\/lastmod>/);
  const events = await (await getSitemapResponse("events-0")).text();
  assert.match(events, /\/events\/12<\/loc>/);
  // Types of public events get their page listed, a type DuIt added included;
  // a type only a pending event has does not.
  const types = await (await getSitemapResponse("types-0")).text();
  assert.deepEqual([...types.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]), [
    "https://www.dutyit.net/events/types/conference",
    "https://www.dutyit.net/events/types/internship",
  ]);
  assert.doesNotMatch(events, /\/events\/13<\/loc>|lastmod/);
  const locations = async (name: string) => [...(await (await getSitemapResponse(name)).text()).matchAll(/<loc>https:\/\/www\.dutyit\.net(.*?)<\/loc>(?:<lastmod>(.*?)<\/lastmod>)?/g)].map((match) => [match[1], match[2]?.slice(0, 10)]);
  assert.deepEqual(await locations("volunteers-0"), [["/volunteers/31", "2020-02-29"], ["/volunteers/32", "2020-02-29"], ["/volunteers/33", "2020-02-29"]]);
  // A list is as new as the newest on it, and missing while there is too little to list.
  assert.deepEqual(await locations("volunteer-lists-0"), ["types/hospital", "types/weekend", "regions/seoul", "organizations/4"].map((path) => [`/volunteers/${path}`, "2020-02-29"]));
  assert.deepEqual(await locations("job-lists-0"), [["/jobs/employers/1", "2020-02-29"]]);
  assert.deepEqual((await locations("static-0")).slice(0, 5), [["/", "2020-02-29"], ["/events", undefined], ["/jobs", "2020-02-29"], ["/volunteers", "2020-02-29"], ["/about", undefined]]);
  assert.equal((await getSitemapResponse("jobs-999")).status, 404);
  assert.equal((await getSitemapResponse("invalid")).status, 404);

  clock += 301_000;
  fail = true;
  const stale = await getSitemapResponse("jobs-0");
  assert.equal(stale.status, 200);
  assert.equal(stale.headers.get("Cache-Control"), "no-store");
  assert.equal(await stale.text(), jobs);
  clock += 3_600_000;
  assert.equal((await getSitemapResponse("index")).status, 503);
});
