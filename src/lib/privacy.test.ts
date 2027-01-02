import assert from "node:assert/strict";
import { test } from "node:test";
import { getPrivacyPolicy, PRIVACY_POLICY_CHANGE } from "./privacy";

test("the change is announced for 7 whole days before it applies (처리방침 13번)", () => {
  const { announcedOn, effectiveOn } = PRIVACY_POLICY_CHANGE;
  assert.ok(Date.parse(effectiveOn) - Date.parse(announcedOn) >= 7 * 86_400_000);
});

test("the change applies from 00:00 KST on its day", () => {
  const before = getPrivacyPolicy(new Date("2027-01-09T23:59:59+09:00"));
  assert.deepEqual([before.isChanged, before.effectiveDate], [false, "2026년 10월 29일"]);
  assert.doesNotMatch(before.browserStorage, /쉬는 날/);
  const after = getPrivacyPolicy(new Date("2027-01-10T00:00:00+09:00"));
  assert.deepEqual([after.isChanged, after.effectiveDate], [true, "2027년 1월 10일"]);
  assert.match(after.browserStorage, /쉬는 날 링크를 처음 연 브라우저 확인/);
  assert.deepEqual([after.change.announcedDate, after.change.lastDate], ["2027년 1월 2일", "2027년 1월 9일"]);
});

test("the change only adds to what the policy said", () => {
  const { before, after } = PRIVACY_POLICY_CHANGE;
  for (const use of before.replace("에 사용합니다.", "").split(", ")) assert.ok(after.includes(use), use);
});
