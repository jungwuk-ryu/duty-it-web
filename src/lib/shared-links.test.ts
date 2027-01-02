import assert from "node:assert/strict";
import { test } from "node:test";
import { getSharedLinkMetadata } from "./shared-link-metadata";
import { getInviteAppUrl, getStoreUrl, LINK_TOKEN_PATTERN } from "./shared-links";

const TOKEN = "Zk3_9aQm-PxT0vYb7LcWdE";

test("an iPhone opens an invitation by the app's own scheme", () => {
  for (const kind of ["f", "r", "w"] as const) assert.equal(getInviteAppUrl(kind, TOKEN, "ios"), `dutyit://${kind}/${TOKEN}`);
});

test("Android opens an invitation in the app, or Google Play without it", () => {
  const url = getInviteAppUrl("w", TOKEN, "android");
  assert.ok(url.startsWith(`intent://www.dutyit.net/w/${TOKEN}#Intent;scheme=https;package=com.dutyit.app;S.browser_fallback_url=`));
  assert.ok(url.endsWith(";end"));
  const fallback = decodeURIComponent(url.match(/browser_fallback_url=([^;]+);/)![1]);
  assert.equal(fallback, getStoreUrl("w", "android", TOKEN));
});

test("Google Play gets an invitation for the app to go on with, apart from what it reports on", () => {
  const referrer = new URLSearchParams(new URL(getStoreUrl("f", "android", TOKEN)).searchParams.get("referrer")!);
  assert.equal(referrer.get("link"), `f/${TOKEN}`);
  assert.equal(referrer.get("utm_campaign"), "friend");
  assert.ok([...referrer].every(([key, value]) => !key.startsWith("utm_") || !value.includes(TOKEN)));
  // A roster is read on the web: the app has no use for its address.
  assert.equal(new URL(getStoreUrl("d", "android")).searchParams.get("referrer")!.includes("link="), false);
  assert.equal(getStoreUrl("f", "ios", TOKEN).includes(TOKEN), false);
});

test("takes tokens as the server writes them and nothing that leads elsewhere", () => {
  assert.match(TOKEN, LINK_TOKEN_PATTERN);
  for (const token of ["", "short", "../../v1/users", "a".repeat(65), `${TOKEN}\n`, `${TOKEN}?x=1`, `${TOKEN}%2F`]) assert.doesNotMatch(token, LINK_TOKEN_PATTERN);
});

test("a preview stays out of search and leaves Safari's banner out", () => {
  const metadata = getSharedLinkMetadata("d", "강채린님의 근무", "앱 없이 바로 볼 수 있어요");
  assert.deepEqual(metadata.robots, { index: false, follow: false, nocache: true });
  assert.equal(metadata.referrer, "no-referrer");
  assert.equal(metadata.itunes, null);
  assert.equal(metadata.alternates, undefined);
  assert.equal(JSON.stringify(metadata).includes("/d/"), false);
});
