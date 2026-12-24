import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { INDEXNOW_KEY, planNotifications, publishToIndexNow, readSitemap } from "./indexnow";
import { buildSitemapDocuments } from "./sitemap";

const page = (id: number) => `https://www.dutyit.net/jobs/${id}`;
const now = new Date("2026-12-24T03:00:00Z");

test("the site serves the key it sends", () => {
  assert.match(INDEXNOW_KEY, /^[\w-]{8,128}$/);
  assert.equal(readFileSync(join(process.cwd(), "public", `${INDEXNOW_KEY}.txt`), "utf8"), INDEXNOW_KEY);
});

test("pages are read from the sitemap as the site writes it", () => {
  const documents = buildSitemapDocuments({ static: [{ url: "https://www.dutyit.net/?a=1&b=2" }], jobs: [{ url: page(1), lastModified: "2026-12-23T03:00:00.000Z", images: ["https://api.dutyit.net/uploads/a.webp"] }] });
  assert.deepEqual(readSitemap(documents.get("index")!), { "https://www.dutyit.net/sitemap-static-0.xml": null, "https://www.dutyit.net/sitemap-jobs-0.xml": null });
  assert.deepEqual(readSitemap(documents.get("static-0")!), { "https://www.dutyit.net/?a=1&b=2": null });
  assert.deepEqual(readSitemap(documents.get("jobs-0")!), { [page(1)]: "2026-12-23T03:00:00.000Z" });
});

test("only what is new, changed or gone is told", () => {
  const pages = { [page(1)]: "2026-12-01T00:00:00.000Z", [page(2)]: "2026-12-24T00:00:00.000Z", [page(3)]: null, [page(4)]: "2026-12-24T01:00:00.000Z" };
  const known = { [page(1)]: "2026-12-01T00:00:00.000Z", [page(2)]: "2026-12-02T00:00:00.000Z", [page(3)]: null, [page(9)]: "2026-12-02T00:00:00.000Z" };
  assert.deepEqual(planNotifications(pages, known, now), [page(2), page(4), page(9)]);
  assert.deepEqual(planNotifications(pages, pages, now), []);
  // Nothing to compare with yet.
  assert.deepEqual(planNotifications(pages, null, now), [page(2), page(4)]);
});

test("addresses go out once the deployed site shows the key, and only its own", async () => {
  const calls: { url: string; body?: unknown }[] = [];
  const site = (keyFile: Response, answer = 200): typeof fetch => async (input, init) => {
    calls.push({ url: String(input), ...(init?.body ? { body: JSON.parse(String(init.body)) } : {}) });
    return init?.method === "POST" ? new Response(null, { status: answer }) : keyFile;
  };
  await publishToIndexNow([page(1)], site(new Response(INDEXNOW_KEY), 202));
  assert.deepEqual(calls, [
    { url: `https://www.dutyit.net/${INDEXNOW_KEY}.txt` },
    { url: "https://api.indexnow.org/indexnow", body: { host: "www.dutyit.net", key: INDEXNOW_KEY, urlList: [page(1)] } },
  ]);
  await assert.rejects(publishToIndexNow([page(1)], site(new Response("<html>", { status: 404 }))), /키 파일/);
  await assert.rejects(publishToIndexNow([page(1)], site(new Response(INDEXNOW_KEY), 429)), /429/);
  calls.length = 0;
  await assert.rejects(publishToIndexNow([page(1), "https://elsewhere.example/jobs/1"], site(new Response(INDEXNOW_KEY))), /듀잇 주소/);
  await publishToIndexNow([], site(new Response(INDEXNOW_KEY)));
  assert.deepEqual(calls, []);
});
