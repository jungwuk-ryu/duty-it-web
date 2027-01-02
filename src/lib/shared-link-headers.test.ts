import assert from "node:assert/strict";
import { test } from "node:test";
import nextConfig from "../../next.config";

test("links people send each other stay out of search, caches, referrers and Cloudflare's analytics", async () => {
  const rule = (await nextConfig.headers!()).find(({ source }) => source === "/:kind(f|r|w|d|o)/:token*");
  const headers = new Map(rule?.headers.map(({ key, value }) => [key, value]));
  assert.match(headers.get("X-Robots-Tag")!, /noindex/);
  assert.equal(headers.get("Referrer-Policy"), "no-referrer");
  for (const directive of ["private", "no-store", "no-transform"]) assert.ok(headers.get("Cache-Control")!.split(", ").includes(directive), directive);
});
