import assert from "node:assert/strict";
import { test } from "node:test";
import { JobPostingSchema } from "../schemas/job";
import { takesGraduating } from "./graduates";

const december = new Date("2026-12-24T03:00:00Z");
const takes = (fields: Record<string, unknown>, now = december) =>
  takesGraduating(JobPostingSchema.parse({ id: 1, isActive: true, sourceType: "HOSPITAL", company: { id: 1 }, wantedTitle: "간호사 채용", ...fields }), now);

test("those about to graduate are taken where a posting says so", () => {
  for (const fields of [
    { certificate: "간호학과 2027년 2월 졸업예정자, 임용 결격사유가 없는 자" },
    { certificate: "간호사 면허 소지자 또는 취득 예정자; 남자는 군필 또는 면제인 자" },
    { submitDoc: "졸업예정증명서(또는 재학증명서), 성적증명서" },
    { wantedTitle: "[간호국]27년 신규 간호사 채용", certificate: "간호학과 졸업예정자" },
    { sourceType: "ALIO", wantedTitle: "2027-01(2027년 졸업예정간호사) 채용 공고" },
    { certificate: "간호사 면허 취득 예정자 또는 경력 10년 이상" },
  ]) assert.ok(takes(fields), JSON.stringify(fields));
});

test("a refusal, another occupation and a class of a past year are not", () => {
  for (const fields of [
    { certificate: "간호사 면허 소지자" },
    { certificate: "수술실 전담간호사: 경력무관(신규간호사 지원 가능, 졸업예정자 제외)" },
    { certificate: "내시경실 경력자 (2027년 졸업예정자 지원 불가)" },
    { sourceType: "ALIO", certificate: "보건학, 간호학, 통계학 석사학위 이상 취득자(졸업예정자 포함)" },
    { wantedTitle: "2025년 신규간호사(졸업예정자) 모집" },
    { wantedTitle: "2026년 신규간호사(졸업예정자) 모집" },
    { certificate: "2024년도 간호(학)과 졸업예정자 및 간호사 면허 소지자" },
  ]) assert.ok(!takes(fields), JSON.stringify(fields));
});

test("a class graduates in February", () => {
  const fields = { certificate: "2027년 2월 졸업예정자" };
  assert.ok(takes(fields, new Date("2027-02-20T03:00:00Z")));
  assert.ok(!takes(fields, new Date("2027-03-02T03:00:00Z")));
});

test("a generic document checklist cannot establish graduate eligibility for qualified staff", () => {
  const submitDoc = "최종학력증명서 또는 졸업예정증명서, 경력증명서(해당자)";
  assert.equal(takes({ submitDoc, enterTpNm: "경력" }), false);
  assert.equal(takes({ submitDoc, certificate: "간호사 면허증 소지자, 의료기관 체외순환 업무 경력자" }), false);
  assert.equal(takes({ submitDoc: "졸업 예정 증명서", certificate: "간호사 면허 소지자" }), false);
  assert.equal(takes({ submitDoc, certificate: "간호사 면허 소지자 또는 취득 예정자" }), true);
  assert.equal(takes({ submitDoc, certificate: "2027년 졸업예정자 및 간호사 면허 소지자" }), true);
});
