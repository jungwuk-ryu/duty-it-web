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
