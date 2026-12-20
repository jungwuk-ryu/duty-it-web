import assert from "node:assert/strict";
import { test } from "node:test";
import { getEventSubmissionIssues } from "./event-submission.ts";

const input = { title: "간호 학술대회", startAt: "2026-09-01T09:00", uri: "https://example.com/event", eventType: "INTERNSHIP", hostName: "대한간호학회" };

test("a type DuIt no longer lists asks for a reload instead of a choice the reporter already made", () => {
  assert.equal(getEventSubmissionIssues(input, new Set(["INTERNSHIP"])).eventType, undefined);
  assert.equal(getEventSubmissionIssues(input, new Set(["CONFERENCE"])).eventType, "선택한 행사 유형이 지금은 없어요. 새로고침한 뒤 다시 선택해 주세요.");
  // Without DuIt's list any well-formed code goes on, and DuIt decides.
  assert.equal(getEventSubmissionIssues(input).eventType, undefined);
  assert.equal(getEventSubmissionIssues({ ...input, eventType: "" }).eventType, "행사 유형을 선택해 주세요.");
});
