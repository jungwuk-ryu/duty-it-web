import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { afterEach, beforeEach, mock, test } from "node:test";

type CatalogModule = typeof import("./event-types.ts");

// Tests run outside a Next request: nothing to mark as dynamic or keep alive.
const nextServer = createRequire(import.meta.url)("next/server") as typeof import("next/server");
const originalBase = process.env.API_BASE;
beforeEach(() => {
  process.env.API_BASE = "https://api.example.test/api";
  mock.method(nextServer, "connection", async () => {});
  mock.method(nextServer, "after", () => {});
});
afterEach(() => {
  mock.restoreAll();
  if (originalBase === undefined) delete process.env.API_BASE;
  else process.env.API_BASE = originalBase;
});

// A read started in the background settles on a later turn of the event loop.
const settle = () => new Promise((resolve) => setImmediate(resolve));
// A module instance of its own, for a scenario that starts with nothing read.
const freshCatalog = async (name: string) => await import(new URL(`./event-types.ts?${name}`, import.meta.url).href) as CatalogModule;

test("DuIt's list is read in display order, kept fresh with its ETag, and followed through outages and a rollback", async (t) => {
  let clock = Date.now();
  t.mock.method(Date, "now", () => clock);
  const warn = t.mock.method(console, "warn", () => {});
  let answer: () => Response = () => Response.json([
    { code: "VOLUNTEER", name: "봉사", description: "봉사 활동", displayOrder: 80 },
    { code: "INTERNSHIP", name: "인턴십·수련", description: "병원 인턴십", displayOrder: 95 },
    { code: "bad code", name: "잘못된 유형", displayOrder: 1 },
    { code: "CONFERENCE", name: "컨퍼런스/학술대회", displayOrder: 10, extra: true },
    { code: "VOLUNTEER", name: "중복", displayOrder: 1 },
  ], { headers: { ETag: "\"v1\"" } });
  const requests: { url: string; etag: string | null; cache: RequestCache | undefined }[] = [];
  t.mock.method(globalThis, "fetch", async (input: string, init?: RequestInit) => {
    requests.push({ url: String(input), etag: new Headers(init?.headers).get("If-None-Match"), cache: init?.cache });
    return answer();
  });
  const { getEventTypeCatalog, SEED_EVENT_TYPES } = await import("./event-types.ts");

  // The first answer is waited for. Next's data cache is bypassed: it would
  // keep a 200 list after DuIt stopped serving one.
  const live = await getEventTypeCatalog();
  assert.equal(live.live, true);
  assert.equal(live.source, "duit");
  assert.deepEqual(live.types.map((type) => [type.code, type.name]), [
    ["CONFERENCE", "컨퍼런스/학술대회"], ["VOLUNTEER", "봉사"], ["INTERNSHIP", "인턴십·수련"],
  ]);
  assert.equal(live.types[0].description, "");
  assert.deepEqual(requests, [{ url: "https://api.example.test/api/v1/event-types", etag: null, cache: "no-store" }]);

  // Fresh for five minutes, then shown while DuIt is asked with its ETag.
  clock += 299_000;
  await getEventTypeCatalog();
  assert.equal(requests.length, 1);
  clock += 2_000;
  answer = () => new Response(null, { status: 304 });
  assert.deepEqual(await getEventTypeCatalog(), live);
  await settle();
  assert.equal(requests[1].etag, "\"v1\"");
  // The 304 renews the five minutes.
  clock += 299_000;
  await getEventTypeCatalog();
  assert.equal(requests.length, 2);

  // An outage keeps the last list, marked as not live, and DuIt is asked
  // again only after 30 seconds.
  clock += 2_000;
  answer = () => new Response("unavailable", { status: 503 });
  await getEventTypeCatalog();
  await settle();
  assert.deepEqual(await getEventTypeCatalog(), { ...live, live: false });
  assert.equal(warn.mock.callCount(), 1);
  clock += 29_000;
  await getEventTypeCatalog();
  assert.equal(requests.length, 3);

  // An empty list is not an answer to show, and a 403 is a refused request
  // (a firewall), not a server without the list.
  for (const refused of [() => Response.json([]), () => new Response(null, { status: 403 })]) {
    clock += 31_000;
    answer = refused;
    await getEventTypeCatalog();
    await settle();
    assert.deepEqual(await getEventTypeCatalog(), { ...live, live: false });
  }
  assert.equal(requests.length, 5);

  // A server without the list (rolled back) has exactly the original types
  // and reads only the original filter. It is asked again after five minutes.
  clock += 31_000;
  answer = () => new Response(null, { status: 401 });
  await getEventTypeCatalog();
  await settle();
  assert.deepEqual(await getEventTypeCatalog(), { types: SEED_EVENT_TYPES, source: "builtIn", live: true });
  clock += 299_000;
  await getEventTypeCatalog();
  assert.equal(requests.length, 6);
  // A later outage does not bring back the types the rolled-back server lost.
  clock += 2_000;
  answer = () => new Response("unavailable", { status: 502 });
  await getEventTypeCatalog();
  await settle();
  assert.deepEqual(await getEventTypeCatalog(), { types: SEED_EVENT_TYPES, source: "builtIn", live: false });

  // Once DuIt serves its list again, the list is shown again.
  clock += 31_000;
  answer = () => Response.json([{ code: "TRAINING", name: "연수", displayOrder: 90 }]);
  await getEventTypeCatalog();
  await settle();
  const back = await getEventTypeCatalog();
  assert.deepEqual([back.source, back.live, back.types.map((type) => type.code)], ["duit", true, ["TRAINING"]]);
  assert.equal(requests[7].etag, null);

  // Without an API address nothing is requested.
  delete process.env.API_BASE;
  clock += 400_000;
  assert.equal((await getEventTypeCatalog()).live, false);
  assert.equal(requests.length, 8);
});

test("before any answer, requests share one read, and an outage shows the original types without waiting each time", async (t) => {
  let clock = Date.now();
  t.mock.method(Date, "now", () => clock);
  t.mock.method(console, "warn", () => {});
  let release: (response: Response) => void = () => {};
  let calls = 0;
  t.mock.method(globalThis, "fetch", () => {
    calls += 1;
    return new Promise<Response>((resolve) => { release = resolve; });
  });
  const { getEventTypeCatalog, SEED_EVENT_TYPES } = await freshCatalog("first-read");

  const first = getEventTypeCatalog();
  const second = getEventTypeCatalog();
  await settle();
  assert.equal(calls, 1);
  release(new Response("unavailable", { status: 503 }));
  const fallback = { types: SEED_EVENT_TYPES, source: "builtIn", live: false };
  assert.deepEqual(await Promise.all([first, second]), [fallback, fallback]);

  clock += 10_000;
  assert.deepEqual(await getEventTypeCatalog(), fallback);
  assert.equal(calls, 1);
});

test("a submitted code missing from the list reads DuIt again, at most once per retry interval", async (t) => {
  let clock = Date.now();
  t.mock.method(Date, "now", () => clock);
  let types = [{ code: "TRAINING", name: "연수", displayOrder: 90 }];
  let calls = 0;
  t.mock.method(globalThis, "fetch", async () => {
    calls += 1;
    return Response.json(types);
  });
  const { getEventTypeCatalogIncluding } = await freshCatalog("submitted-code");

  // A listed code, or one that is not a code, needs nothing more.
  assert.deepEqual((await getEventTypeCatalogIncluding("TRAINING")).types.map((type) => type.code), ["TRAINING"]);
  assert.equal((await getEventTypeCatalogIncluding("not a code")).live, true);
  assert.equal(calls, 1);

  // A type added in DuIt since: right after a read, the list stands.
  types = [...types, { code: "INTERNSHIP", name: "인턴십·수련", displayOrder: 95 }];
  clock += 10_000;
  assert.deepEqual((await getEventTypeCatalogIncluding("INTERNSHIP")).types.map((type) => type.code), ["TRAINING"]);
  assert.equal(calls, 1);
  // Later, DuIt is asked once and the new type is accepted.
  clock += 21_000;
  assert.deepEqual((await getEventTypeCatalogIncluding("INTERNSHIP")).types.map((type) => type.code), ["TRAINING", "INTERNSHIP"]);
  assert.equal(calls, 2);
  // A removed or unknown type is refused without asking DuIt again at once.
  assert.equal((await getEventTypeCatalogIncluding("REMOVED")).types.length, 2);
  assert.equal(calls, 2);
});
