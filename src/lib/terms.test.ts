import assert from "node:assert/strict";
import { test } from "node:test";
import {
  getPreviousTermsVersions, getTermsVersion, getTermsVersionInForce, getUpcomingTermsVersion,
  TERMS_AMENDMENT_NOTICE, TERMS_JOB_CLAUSES, TERMS_VERSIONS,
} from "./terms";

test("the 2026-12-19 terms take effect at 00:00 KST, not UTC", () => {
  const lastMoment = new Date("2026-12-18T23:59:59+09:00");
  const firstMoment = new Date("2026-12-19T00:00:00+09:00");

  assert.equal(getTermsVersionInForce(lastMoment).id, "2026-10-29");
  assert.equal(getUpcomingTermsVersion(lastMoment)?.id, "2026-12-19");
  assert.equal(getTermsVersionInForce(firstMoment).id, "2026-12-19");
  assert.equal(getUpcomingTermsVersion(firstMoment), null);
  // 2026-12-18T15:00Z is already the 19th in Korea.
  assert.equal(getTermsVersionInForce(new Date("2026-12-18T15:00:00Z")).id, "2026-12-19");
});

test("the amendment is announced at least 7 days before it takes effect (제3조 제2항)", () => {
  const announced = Date.parse("2026-12-12T00:00:00+09:00");
  const effective = Date.parse(`${TERMS_AMENDMENT_NOTICE.versionId}T00:00:00+09:00`);
  assert.equal(TERMS_AMENDMENT_NOTICE.announcedOn, "2026년 12월 12일");
  assert.ok(effective - announced >= 7 * 86_400_000);
});

test("version labels, periods and history read as Korean dates", () => {
  const [previous, amended] = TERMS_VERSIONS;
  assert.deepEqual(previous, { id: "2026-10-29", effectiveDate: "2026년 10월 29일", lastDate: "2026년 12월 18일", path: "/terms/2026-10-29" });
  assert.deepEqual(amended, { id: "2026-12-19", effectiveDate: "2026년 12월 19일", lastDate: null, path: "/terms/2026-12-19" });
  assert.deepEqual(getPreviousTermsVersions(amended).map(({ id }) => id), ["2026-10-29"]);
  assert.deepEqual(getPreviousTermsVersions(previous), []);
  assert.equal(getTermsVersion("2026-01-01"), undefined);
});

test("the amended job clauses name both JOB-ALIO and Work24; the current ones stay unchanged", () => {
  for (const text of Object.values(TERMS_JOB_CLAUSES["2026-10-29"])) assert.ok(!text.includes("잡알리오"));
  for (const { key } of TERMS_AMENDMENT_NOTICE.changes) {
    const after = TERMS_JOB_CLAUSES["2026-12-19"][key];
    assert.ok(after.includes("잡알리오") && after.includes("고용24"), key);
    assert.notEqual(after, TERMS_JOB_CLAUSES["2026-10-29"][key]);
  }
});
