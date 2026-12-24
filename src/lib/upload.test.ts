import assert from "node:assert/strict";
import { test } from "node:test";
import { uploadUrl } from "./upload";

test("a Korean file name is encoded, as a preload header takes no other letters", () => {
  const url = uploadUrl(" https://api.dutyit.net/uploads/events/통계특강 (1).webp ");
  assert.equal(url, "https://api.dutyit.net/uploads/events/%ED%86%B5%EA%B3%84%ED%8A%B9%EA%B0%95%20(1).webp");
  assert.doesNotThrow(() => new Headers({ Link: `<${url}>; rel=preload; as=image` }));
  // One that is encoded already stays as it is.
  assert.equal(uploadUrl(url), url);
});

test("only pictures on DuIt's own server are taken", () => {
  for (const src of [null, "", "poster.webp", "http://api.dutyit.net/uploads/a.webp", "https://api.dutyit.net/admin/a.webp", "https://elsewhere.example/uploads/a.webp"]) {
    assert.equal(uploadUrl(src), null, String(src));
  }
});
