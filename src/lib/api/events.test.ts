import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { afterEach, beforeEach, mock, test } from "node:test";

process.env.API_BASE = "https://api.example.test/api";
// Tests run outside a Next request: nothing to mark as dynamic or keep alive.
const nextServer = createRequire(import.meta.url)("next/server") as typeof import("next/server");
beforeEach(() => {
  mock.method(nextServer, "connection", async () => {});
  mock.method(nextServer, "after", () => {});
});
afterEach(() => mock.restoreAll());

const event = { id: 11, title: "행사", startAt: "2026-09-01T09:00:00", endAt: null, recruitmentStartAt: null, recruitmentEndAt: null, uri: "https://example.com", thumbnail: null, eventType: "CONFERENCE", eventTypeCode: "CONFERENCE", eventTypeName: "컨퍼런스/학술대회", eventStatus: "RECRUITING", eventStatusGroup: "ACTIVE", host: { id: 1, name: "주최", thumbnail: null }, viewCount: 0, isBookmarked: false };
const page = (content: unknown[]) => ({ content, pageInfo: { hasNext: false, nextCursor: null, pageSize: content.length } });
const settle = () => new Promise((resolve) => setImmediate(resolve));

test("type filters use the parameter DuIt reads: exact codes with DuIt's list, the original filter without one", async (t) => {
  let clock = Date.now();
  t.mock.method(Date, "now", () => clock);
  let typeList = () => Response.json([{ code: "INTERNSHIP", name: "인턴십·수련", displayOrder: 95 }]);
  const filters: { typeCodes: string | null; types: string | null }[] = [];
  t.mock.method(globalThis, "fetch", async (input: string) => {
    const url = new URL(String(input));
    if (url.pathname.endsWith("/v1/event-types")) return typeList();
    filters.push({ typeCodes: url.searchParams.get("typeCodes"), types: url.searchParams.get("types") });
    return Response.json(page([]));
  });
  const { fetchEvents } = await import("./events.ts");

  await fetchEvents({ types: ["INTERNSHIP", "TRAINING"] });
  await fetchEvents({});
  // A DuIt server rolled back to one without the list ignores `typeCodes`.
  clock += 301_000;
  typeList = () => new Response(null, { status: 401 });
  await fetchEvents({ types: ["TRAINING"] });
  await settle();
  await fetchEvents({ types: ["TRAINING"] });
  assert.deepEqual(filters, [
    { typeCodes: "INTERNSHIP,TRAINING", types: null },
    { typeCodes: null, types: null },
    { typeCodes: "TRAINING", types: null },
    { typeCodes: null, types: "TRAINING" },
  ]);
});

test("types count as having public events when an open or a finished event has them", async (t) => {
  let fail = false;
  t.mock.method(globalThis, "fetch", async (input: string) => {
    const url = new URL(String(input));
    if (url.pathname.endsWith("/v1/event-types")) return Response.json([{ code: "CONFERENCE", name: "컨퍼런스/학술대회", displayOrder: 10 }]);
    if (fail) return Response.json({}, { status: 503 });
    // Either filter: the catalog state of the test above carries over.
    const code = url.searchParams.get("typeCodes") ?? url.searchParams.get("types");
    const finished = url.searchParams.get("statusGroup") === "FINISHED";
    assert.equal(url.searchParams.get("size"), "1");
    const has = code === "CONFERENCE" ? !finished : code === "INTERNSHIP" ? finished : false;
    return Response.json(page(has ? [{ ...event, eventTypeCode: code }] : []));
  });
  t.mock.method(console, "error", () => {});
  const { fetchTypesWithPublicEvents } = await import("./events.ts");

  assert.deepEqual([...await fetchTypesWithPublicEvents(["CONFERENCE", "INTERNSHIP", "WEBINAR"])].sort(), ["CONFERENCE", "INTERNSHIP"]);
  fail = true;
  await assert.rejects(fetchTypesWithPublicEvents(["CONFERENCE"]));
});
