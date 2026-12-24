import assert from "node:assert/strict";
import { test } from "node:test";
import { getEventPageRequest, type EventSearchParams } from "../event-query";

process.env.API_BASE = "https://api.example.test/api";

const event = (id: number, title: string, value: Record<string, unknown> = {}) => ({
  id, title, startAt: null, endAt: null, recruitmentStartAt: null, recruitmentEndAt: null, uri: "https://example.com", thumbnail: null,
  eventType: "EDUCATION", eventTypeCode: "EDUCATION", eventTypeName: "교육", eventStatus: "RECRUITING", eventStatusGroup: "ACTIVE",
  host: { id: 1, name: "듀잇협회", thumbnail: null }, viewCount: 0, isBookmarked: false, ...value,
});
const open = [
  event(1, "2027년 1차 교육 (온라인)", { eventTypeCode: "CONTINUING_EDUCATION", eventTypeName: "보수교육", viewCount: 9 }),
  event(2, "욕창 간호 최신 지견", { eventTypeCode: "CONFERENCE", eventTypeName: "컨퍼런스/학술대회", host: { id: 2, name: "듀잇대학교병원", thumbnail: null } }),
  event(3, "제2기 온라인 서포터즈", { eventTypeCode: "SUPPORTERS", eventTypeName: "서포터즈", recruitmentEndAt: "2099-01-01T18:00:00" }),
  ...Array.from({ length: 14 }, (_, index) => event(10 + index, `심폐소생술 ${index + 1}회`)),
];

test("a search looks for each word among the events that are not over, and turns pages by number", async (t) => {
  const asked: string[] = [];
  t.mock.method(globalThis, "fetch", async (input: string) => {
    const { pathname, searchParams } = new URL(String(input));
    if (pathname.endsWith("/v1/event-types")) return Response.json([]);
    asked.push(searchParams.get("searchKeyword") ?? "");
    return Response.json({ content: open, pageInfo: { hasNext: false, nextCursor: null, pageSize: open.length } });
  });
  const { fetchEventList } = await import("./event-list.ts");
  const find = async (params: EventSearchParams) => {
    const { content, pageInfo } = await fetchEventList(getEventPageRequest(params));
    return { ids: content.map(({ id }) => id), next: pageInfo.nextCursor };
  };

  assert.deepEqual((await find({ q: "온라인 보수교육" })).ids, [1]);
  assert.deepEqual((await find({ q: "간호대학생 서포터즈" })).ids, [3]);
  assert.deepEqual((await find({ q: "학회" })).ids, [2]);
  assert.deepEqual((await find({ q: "듀잇대병원" })).ids, [2]);
  assert.deepEqual((await find({ q: "온라인" })).ids, [3, 1]);
  assert.deepEqual((await find({ q: "온라인", field: "VIEW_COUNT" })).ids, [1, 3]);
  assert.deepEqual((await find({ q: "온라인", types: "SUPPORTERS" })).ids, [3]);
  assert.deepEqual((await find({ q: "간호", hostId: "2" })).ids, [2]);
  // What says 간호 comes first, but every event here is for nurses.
  assert.equal((await find({ q: "간호" })).ids[0], 2);

  const first = await find({ q: "심폐소생술" });
  assert.deepEqual([first.ids.length, first.ids[0], first.next], [12, 23, "12"]);
  assert.deepEqual(await find({ q: "심폐소생술", cursor: "12" }), { ids: [11, 10], next: null });
  // A cursor of the API's own is no number: the search starts over.
  assert.equal((await find({ q: "심폐소생술", cursor: "eyJpZCI6MX0=" })).ids.length, 12);

  // Only what is over is left to the API.
  assert.deepEqual(asked, [""]);
  await find({ q: "학술대회 2026", statusGroup: "FINISHED" });
  assert.deepEqual(asked, ["", "학술대회 2026"]);
});
