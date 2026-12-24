import assert from "node:assert/strict";
import { test } from "node:test";
import { readJobBrief } from "./job-brief/brief";
import { getApplyLink, getDeadlineEntry, getEmployerAbout, getHeadcount, getJobContact, getJobDeadline, getJobRecord, getQuestionMessage, koreanDay, mixesOccupations } from "./job-detail";
import { JobPostingSchema } from "./schemas/job";

const now = new Date("2026-12-24T03:00:00Z");

function read(fields: Record<string, unknown> = {}) {
  const job = JobPostingSchema.parse({
    id: 7, isActive: true, sourceType: "WORK24", wantedAuthNo: "K100", company: { id: 1, corpNm: "의료법인 듀잇병원", totPsncnt: 1520 },
    jobsNm: "일반 간호사(304002)", wantedTitle: "병동 간호사 모집", receiptCloseDt: "20261231",
    dtlRecrContUrl: "https://www.work24.go.kr/a", rcptMthd: "고용24", postedAt: "2026-12-20T00:00:00", createdAt: "2026-12-21T00:00:00", ...fields,
  });
  return { job, brief: readJobBrief(job, now) };
}

test("a deadline counts down in Korean days and says so in words", () => {
  const deadline = (fields: Record<string, unknown>) => getJobDeadline(read(fields).brief, now);
  assert.deepEqual(deadline({}), { lead: "D-7", date: "12월 31일(목)까지", isCounting: true });
  assert.equal(deadline({ receiptCloseDt: "20261224" }).lead, "오늘 마감");
  assert.equal(deadline({ receiptCloseDt: "20261225" }).lead, "내일 마감");
  assert.deepEqual(deadline({ receiptCloseDt: "채용시까지" }), { lead: "채용되면 바로 마감돼요", date: null, isCounting: false });
  assert.equal(deadline({ receiptCloseDt: "상시채용" }).lead, "상시 채용이에요");
  assert.equal(deadline({ receiptCloseDt: "" }).lead, null);
  assert.deepEqual(deadline({ receiptCloseDt: "20261220" }), { lead: "마감됐어요", date: "12월 20일(일)까지", isCounting: false });
  // A posting is read once and shown for some time, past midnight too.
  assert.equal(getJobDeadline(read({ receiptCloseDt: "20261225" }).brief, new Date("2026-12-24T15:10:00Z")).lead, "오늘 마감");
  // A day of next December would read as this one's.
  assert.equal(koreanDay("2027-12-31", "2026-12-24"), "2027년 12월 31일(금)");
});

test("the way to apply follows what the source allows, and closes with the posting", () => {
  const label = (fields: Record<string, unknown>) => { const { job, brief } = read(fields); return getApplyLink(job, brief)?.label ?? null; };
  assert.equal(label({}), "고용24에서 지원하기");
  assert.equal(label({ rcptMthd: "이메일" }), "고용24에서 공고 보기");
  assert.equal(label({ sourceType: "ALIO" }), "잡알리오에서 공고 보기");
  assert.equal(label({ sourceType: "HOSPITAL" }), "병원 채용 페이지에서 공고 보기");
  assert.equal(label({ isActive: false }), null);
  assert.equal(label({ dtlRecrContUrl: "javascript:alert(1)" }), null);
});

test("a number that belongs to a job centre says whose it is", () => {
  const { job, brief } = read({ contactTelno: "0000-1544-0000", empChargerDpt: "(새일)목포여성경력온센터", chargerFaxNo: "--", rcptMthd: "팩스,고용24" });
  assert.deepEqual(getJobContact(job, brief), { phone: "1544-0000", owner: "목포여성경력온센터", fax: null });
  const own = read({ contactTelno: "02-200-0000", chargerFaxNo: "02-200-0001" });
  assert.deepEqual(getJobContact(own.job, own.brief), { phone: "02-200-0000", owner: null, fax: null });
});

test("a public institution's headcount is everyone's", () => {
  assert.equal(getHeadcount(read({ collectPsncnt: "3" }).job), "3명 모집");
  assert.equal(getHeadcount(read({ collectPsncnt: "29", sourceType: "ALIO" }).job), "모두 29명 모집");
  assert.equal(getHeadcount(read({ collectPsncnt: "1", sourceType: "ALIO" }).job), "1명 모집");
  assert.equal(getHeadcount(read({ collectPsncnt: "0명" }).job), null);
  assert.ok(mixesOccupations(read({ sourceType: "ALIO", wantedTitle: "계약직 모집 공고 (간호직,보건직)" }).job));
  assert.ok(mixesOccupations(read({ sourceType: "ALIO", wantedTitle: "제5차 공개채용", certificate: "- 전산직(정규6급)\n○ 정보처리기사" }).job));
  assert.ok(!mixesOccupations(read({ sourceType: "ALIO", wantedTitle: "간호직 정규직 채용 공고", certificate: "간호사 면허" }).job));
  assert.ok(!mixesOccupations(read({ wantedTitle: "간호사, 간호조무사 모집" }).job));
  assert.ok(!mixesOccupations(read({ sourceType: "ALIO", wantedTitle: "간호사 채용 공고", certificate: "사회복지사업법에 따른 사회복지시설 경력" }).job));
  const { job, brief } = read();
  assert.equal(getEmployerAbout(job, brief), "병원·의원 · 직원 1,520명");
});

test("a hospital's date is called the first seen day when it may be only that", () => {
  const labels = (fields: Record<string, unknown>) => getJobRecord(read(fields).job).map(({ label }) => label);
  assert.deepEqual(labels({}), ["직종", "고용24 게시일", "구인인증번호"]);
  assert.ok(labels({ sourceType: "HOSPITAL" }).includes("처음 확인한 날"));
  assert.ok(labels({ sourceType: "HOSPITAL", postedAt: "2026-12-01T00:00:00" }).includes("병원 게시일"));
  assert.ok(!labels({ sourceType: "ALIO" }).includes("구인인증번호"));
  assert.equal(getJobRecord(read().job)[0].value, "일반 간호사");
  assert.equal(getJobRecord(read().job)[1].value, "2026. 12. 20.");
});

test("only a dated deadline goes to a calendar, and questions make a message", () => {
  const { job, brief } = read();
  assert.equal(getDeadlineEntry(job, brief)?.start, "2026-12-31");
  assert.equal(getDeadlineEntry(job, brief)?.title, "[지원 마감] 듀잇병원 · 병동 간호사 모집");
  const open = read({ receiptCloseDt: "채용시까지" });
  assert.equal(getDeadlineEntry(open.job, open.brief), null);
  assert.equal(
    getQuestionMessage(job, ["급여는 얼마인가요?", "기숙사가 있나요?"]),
    "안녕하세요. 듀잇병원 ‘병동 간호사 모집’ 공고를 보고 문의드립니다.\n\n1. 급여는 얼마인가요?\n2. 기숙사가 있나요?\n\n답변 주시면 감사하겠습니다.",
  );
});
