import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { fetchDutyLink, fetchFriendLink, fetchRoom, fetchWard, openDaysOff } from "./shared-links";

const TOKEN = "Zk3_9aQm-PxT0vYb7LcWdE";
const originalApiBase = process.env.API_BASE;
const originalFetch = globalThis.fetch;
let asked: { url: string; method: string; body: unknown }[] = [];

beforeEach(() => {
  process.env.API_BASE = "https://api.example.test/api";
  asked = [];
});
afterEach(() => {
  if (originalApiBase === undefined) delete process.env.API_BASE;
  else process.env.API_BASE = originalApiBase;
  globalThis.fetch = originalFetch;
});

function answer(body: unknown, status = 200) {
  globalThis.fetch = async (input, init) => {
    const headers = new Headers(init?.headers);
    // Who is signed in on the web must not change what a link shows.
    assert.equal(headers.has("Authorization"), false);
    assert.equal(headers.has("Cookie"), false);
    assert.equal(init?.cache, "no-store");
    asked.push({ url: String(input), method: init?.method ?? "GET", body: init?.body ? JSON.parse(String(init.body)) : undefined });
    return Response.json(body, { status });
  };
}

test("tells links of a friend from days off", async () => {
  answer({ ownerName: "강채린", kind: "ONE", instant: true, mine: false });
  assert.deepEqual(await fetchFriendLink(TOKEN), { ownerName: "강채린", kind: "ONE", instant: true, isDaysOff: false, isForOne: false });
  answer({ ownerName: "강채린", kind: "DAYS_OFF_ONE", instant: false, mine: false });
  const daysOff = await fetchFriendLink(TOKEN);
  assert.deepEqual([daysOff?.isDaysOff, daysOff?.isForOne], [true, true]);
  // The page reads the name only, and does not use a link for one person up.
  assert.deepEqual(asked.map(({ url, method }) => [method, url]), Array(2).fill(["GET", `https://api.example.test/api/v1/friend-links/open/${TOKEN}`]));
});

test("a link that is closed is none, and a server in trouble is not a closed link", async () => {
  answer({ code: "NOT_FOUND" }, 404);
  for (const read of [fetchFriendLink, fetchRoom, fetchWard, fetchDutyLink]) assert.equal(await read(TOKEN), null);
  assert.equal(await openDaysOff(TOKEN, "a".repeat(32)), null);
  for (const status of [401, 403, 429, 500, 503]) {
    answer({}, status);
    await assert.rejects(fetchDutyLink(TOKEN), (error: Error) => error.message.includes(String(status)) && !error.message.includes(TOKEN));
  }
});

test("does not ask about what cannot be a token", async () => {
  answer({});
  for (const token of ["short", "..%2F..%2Fusers", "../../v1/users/me"]) assert.equal(await fetchFriendLink(token), null);
  assert.equal(asked.length, 0);
});

test("reads when a room closes as Korean time", async () => {
  const korean = (ms: number) => new Date(Date.now() + 9 * 3_600_000 + ms).toISOString().slice(0, 23);
  const room = { token: TOKEN, name: "입사 동기", hostName: "강채린", memberNames: ["강채린"], memberCount: 1, joined: false };
  answer({ ...room, expiresAt: korean(300_000) });
  const { msLeft } = (await fetchRoom(TOKEN))!;
  assert.ok(msLeft > 295_000 && msLeft <= 300_000, String(msLeft));
  answer({ ...room, expiresAt: korean(-1_000) });
  assert.equal(await fetchRoom(TOKEN), null);
});

test("reads a roster with what the server leaves out", async () => {
  answer({
    ownerName: "강채린", from: "2027-01-06", to: "2027-02-28",
    duties: [{ kind: "OFF", partial: false, freeFromMinute: 840, dates: ["2027-01-09"] }, { kind: "ONE_DAY_MAYBE", letter: "Z", partial: false, dates: [] }],
    sleeps: [],
  });
  const link = await fetchDutyLink(TOKEN);
  assert.deepEqual(link?.duties[0], { kind: "OFF", letter: null, name: null, startMinute: null, endMinute: null, partial: false, freeFromMinute: 840, dates: ["2027-01-09"] });
  assert.equal(link?.duties[1].kind, "ONE_DAY_MAYBE");
  assert.match(link!.today, /^\d{4}-\d{2}-\d{2}$/);
});

test("opens days off as the browser that asks", async () => {
  answer({ ownerName: "강채린", daysOff: [{ date: "2027-01-08", partial: false }] });
  const opened = await openDaysOff(TOKEN, "0123456789abcdef0123456789abcdef");
  assert.deepEqual(opened?.daysOff, [{ date: "2027-01-08", freeFromMinute: null, partial: false }]);
  assert.deepEqual(asked, [{ url: `https://api.example.test/api/v1/friend-links/open/${TOKEN}/days-off`, method: "POST", body: { viewer: "0123456789abcdef0123456789abcdef" } }]);
});
