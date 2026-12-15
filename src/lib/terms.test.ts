import assert from "node:assert/strict";
import { test } from "node:test";
import {
  getAnnouncedTermsAmendments, getPreviousTermsVersions, getTermsVersion, getTermsVersionInForce,
  TERMS_AMENDMENT_NOTICES, TERMS_JOB_CLAUSES, TERMS_VERSIONS,
} from "./terms";

const upcomingIds = (now: Date) => getAnnouncedTermsAmendments(now).map(({ upcoming }) => upcoming.id);

test("the 2026-12-19 terms take effect at 00:00 KST, not UTC", () => {
  const lastMoment = new Date("2026-12-18T23:59:59+09:00");
  const firstMoment = new Date("2026-12-19T00:00:00+09:00");

  assert.equal(getTermsVersionInForce(lastMoment).id, "2026-10-29");
  assert.deepEqual(upcomingIds(lastMoment), ["2026-12-19", "2026-12-23"]);
  assert.equal(getTermsVersionInForce(firstMoment).id, "2026-12-19");
  assert.deepEqual(upcomingIds(firstMoment), ["2026-12-23"]);
  // 2026-12-18T15:00Z is already the 19th in Korea.
  assert.equal(getTermsVersionInForce(new Date("2026-12-18T15:00:00Z")).id, "2026-12-19");
});

test("each amendment is announced at least 7 days before it takes effect (제3조 제2항)", () => {
  for (const notice of TERMS_AMENDMENT_NOTICES) {
    const announced = Date.parse(`${notice.announcedOn}T00:00:00+09:00`);
    const effective = Date.parse(`${notice.versionId}T00:00:00+09:00`);
    assert.ok(effective - announced >= 7 * 86_400_000, notice.versionId);
  }
  assert.deepEqual(
    getAnnouncedTermsAmendments(new Date("2026-12-12T00:00:00+09:00")).map(({ announcedOn }) => announcedOn),
    ["2026년 12월 12일"],
  );
});

test("a notice shows from 00:00 KST on its announcement day until its version takes effect", () => {
  assert.deepEqual(upcomingIds(new Date("2026-12-11T23:59:59+09:00")), []);
  assert.deepEqual(upcomingIds(new Date("2026-12-15T23:59:59+09:00")), ["2026-12-19"]);
  assert.deepEqual(upcomingIds(new Date("2026-12-16T00:00:00+09:00")), ["2026-12-19", "2026-12-23"]);
  assert.deepEqual(upcomingIds(new Date("2026-12-23T00:00:00+09:00")), []);
});

test("an amendment announced before the previous one takes effect is compared with that previous version", () => {
  const [alio, hospital] = getAnnouncedTermsAmendments(new Date("2026-12-17T12:00:00+09:00"));
  assert.equal(alio.previous.id, "2026-10-29");
  assert.equal(hospital.previous.id, "2026-12-19");
  assert.equal(hospital.announcedOn, "2026년 12월 16일");
});

test("version labels, periods and history read as Korean dates", () => {
  const [previous, amended, latest] = TERMS_VERSIONS;
  assert.deepEqual(previous, { id: "2026-10-29", effectiveDate: "2026년 10월 29일", lastDate: "2026년 12월 18일", path: "/terms/2026-10-29" });
  assert.deepEqual(amended, { id: "2026-12-19", effectiveDate: "2026년 12월 19일", lastDate: "2026년 12월 22일", path: "/terms/2026-12-19" });
  assert.deepEqual(latest, { id: "2026-12-23", effectiveDate: "2026년 12월 23일", lastDate: null, path: "/terms/2026-12-23" });
  assert.deepEqual(getPreviousTermsVersions(latest).map(({ id }) => id), ["2026-12-19", "2026-10-29"]);
  assert.deepEqual(getPreviousTermsVersions(amended).map(({ id }) => id), ["2026-10-29"]);
  assert.deepEqual(getPreviousTermsVersions(previous), []);
  assert.equal(getTermsVersion("2026-01-01"), undefined);
});

test("each amendment changes only the clauses its notice lists, and each new source joins the earlier ones", () => {
  const [alio, hospital] = TERMS_AMENDMENT_NOTICES;
  for (const text of Object.values(TERMS_JOB_CLAUSES["2026-10-29"])) assert.ok(!text.includes("잡알리오"));
  for (const text of Object.values(TERMS_JOB_CLAUSES["2026-12-19"])) assert.ok(!text.includes("병원"));
  for (const { key } of alio.changes) {
    const after = TERMS_JOB_CLAUSES["2026-12-19"][key];
    assert.ok(after.includes("잡알리오") && after.includes("고용24"), key);
    assert.notEqual(after, TERMS_JOB_CLAUSES["2026-10-29"][key]);
  }
  for (const { key } of hospital.changes) {
    const after = TERMS_JOB_CLAUSES["2026-12-23"][key];
    assert.ok(/병원.*채용 페이지/.test(after) && after.includes("잡알리오") && after.includes("고용24"), key);
    assert.notEqual(after, TERMS_JOB_CLAUSES["2026-12-19"][key]);
  }
});
