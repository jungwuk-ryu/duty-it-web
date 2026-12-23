import assert from "node:assert/strict";
import { test } from "node:test";
import { JobPostingSchema, type JobPosting } from "../schemas/job";
import { readJobBrief } from "./brief";
import { closingNote, readClosing } from "./closing";
import { getFacilityType } from "./facility";
import { hoursSummary } from "./work-hours";

// Ported from the DuIt app's job_brief_test.dart and job_closing_test.dart, so both
// read a posting alike.
const now = new Date("2026-12-22T04:00:00Z");
const job = (fields: Partial<Record<keyof JobPosting, unknown>> = {}) => JobPostingSchema.parse({
  id: 1, isActive: true, company: { id: 1 }, ...fields,
});
const whole = {
  wantedTitle: "병동 간호사 모집",
  salTpNm: "월급 300만원 이상 ~ 320만원 이하",
  workdayWorkhrCont: "09:00~18:00, 주 5일 근무, 평균근무시간 : 40",
  empTpNm: "기간의 정함이 없는 근로계약",
  receiptCloseDt: "채용시까지",
};
const read = (fields: Partial<Record<keyof JobPosting, unknown>> = {}) => readJobBrief(job({ ...whole, ...fields }), now);

test("a posting that answers everything leaves nothing to ask", () => {
  assert.deepEqual(read().toAsk, []);
  assert.deepEqual(read().inDoubt, []);
});

test("what the posting leaves out is what to ask", () => {
  assert.deepEqual(readJobBrief(job({ wantedTitle: "간호사 모집" }), now).toAsk, ["급여 금액", "근무 시간", "고용 형태", "마감일"]);
  for (const salTpNm of ["회사 내규에 따름", "일반직 6급", "나이트 수당 1개당 9만원"]) {
    assert.equal(read({ salTpNm }).payText, salTpNm);
    assert.deepEqual(read({ salTpNm }).toAsk, ["급여 금액"], salTpNm);
  }
});

test("a job on shifts has its days off and nights to ask about", () => {
  const shifts = "D 07:00~15:00, E 14:00~22:00, N 21:30~07:30";
  for (const [hours, asks] of [
    [shifts, ["한 달 오프와 나이트 개수"]],
    [`${shifts}, 월 9개 OFF`, ["한 달 나이트 개수"]],
    [`${shifts}, 나이트 6개`, ["한 달 오프 개수"]],
    [`${shifts}, 월 9개 OFF, 나이트 6개`, []],
    // Told, if in no one number.
    [`${shifts}, OFF 토·일·공휴일 개수`, ["한 달 나이트 개수"]],
    [`${shifts}, 1~3년차 N6개, 4년차 이상 N5개`, ["한 달 오프 개수"]],
  ] as const) {
    assert.deepEqual(read({ workdayWorkhrCont: hours }).toAsk, asks, hours);
  }
});

test("days off and nights are found wherever they are told", () => {
  const brief = read({
    workdayWorkhrCont: "D 07:00~15:00, E 14:00~22:00, N 21:30~07:30",
    salTpNm: "4,700만원~ (경력에 따른 추가, 월 N 6개 기준)",
    etcWelfare: "월 OFF 9개 보장",
  });
  assert.equal(brief.hours!.monthlyNights, "6");
  assert.equal(brief.hours!.monthlyOffs, "9");
  assert.deepEqual(brief.toAsk, []);
});

test("hours without a time of day, or that cannot be the whole job, are asked about", () => {
  for (const hours of ["3교대 근무 가능자", "상근, 주 40시간 및 토요일 격주 근무"]) {
    assert.ok(read({ workdayWorkhrCont: hours }).toAsk.includes("정확한 근무 시간"), hours);
  }
  const brief = read({ wantedTitle: "병동 3교대 간호사 채용", workdayWorkhrCont: "09:00~18:00" });
  assert.equal(brief.hours!.isUnclear, true);
  assert.ok(brief.toAsk.includes("정확한 근무 시간"));
});

test("a year's pay is not told of a job that is over before it", () => {
  assert.equal(read({ empTpNm: "기간의 정함이 있는 근로계약 3 개월" }).payConverted, null);
  assert.equal(read({ empTpNm: "기간의 정함이 있는 근로계약 12 개월" }).payConverted, "1년이면 3,600~3,840만원");
});

test("pay told only in the text is not called missing", () => {
  const brief = read({ salTpNm: "", jobCont: "급여 : 월 300만원 이상" });
  assert.equal(brief.payText, "급여 : 월 300만원 이상");
  assert.equal(brief.payOtherwise, null);
  assert.deepEqual(brief.toAsk, []);
});

test("what the posting tells in two ways is in doubt", () => {
  const brief = read({
    enterTpNm: "관계없음",
    receiptCloseDt: "20991231",
    jobCont: "급여 : 월 280만원\n경력 2년 이상\n고용형태 : 계약직\n근무시간 08:30~17:30\n접수기간 : ~ 12.20까지",
  });
  assert.deepEqual(brief.inDoubt, ["급여", "근무 시간", "경력 조건", "고용 형태", "마감일"]);
  assert.deepEqual(brief.toAsk, []);
  assert.equal(brief.closingNote, "본문에는 ‘접수기간 : ~ 12.20까지’");
});

test("the department is read where each source has it", () => {
  assert.equal(read().duties!.department, "병동");
  assert.equal(read({ sourceType: "HOSPITAL", jobCont: "근무지: 소화기내과" }).duties!.department, "소화기내과");
});

test("a posting open in several regions has no address to look up", () => {
  const several = read({ workRegion: "서울, 전남광주" });
  assert.deepEqual(several.workplaces, ["서울", "전남광주"]);
  assert.equal(several.address, "");
  assert.equal(read({ workRegion: "(41771) 대구광역시 서구 국채보상로 170" }).address, "대구광역시 서구 국채보상로 170");
  assert.equal(hoursSummary(read().hours!), "09:00 – 18:00");
});

const note = (jobCont: string, { receiptCloseDt = "20261231", wantedTitle = "병동 간호사 모집" } = {}) => {
  const posting = job({ jobCont, receiptCloseDt, wantedTitle });
  return closingNote(posting, readClosing(posting, now), now);
};

test("a deadline is counted in Korean days", () => {
  const closing = (receiptCloseDt: string) => readClosing(job({ receiptCloseDt }), now);
  assert.deepEqual(closing("20261225"), { kind: "fixed", isClosed: false, date: "2026-12-25", daysLeft: 3 });
  assert.equal(closing("20261222").daysLeft, 0);
  assert.equal(closing("20261221").isClosed, true);
  assert.equal(closing("채용시까지").kind, "onHire");
  assert.equal(closing("상시채용").kind, "ongoing");
  assert.equal(closing("").kind, "unknown");
  // Past midnight in Korea, still the day before in UTC.
  assert.equal(readClosing(job({ receiptCloseDt: "20261223" }), new Date("2026-12-22T15:30:00Z")).daysLeft, 0);
});

test("a dated posting that closes once it hires says so", () => {
  for (const words of ["■ 모집기간 : 채용시까지", "- 접수기간: 2026.12.01 ~ 채용 시까지", "적합자 채용 시 조기 마감될 수 있습니다.", "※ 충원 시 마감"]) {
    assert.equal(note(words), "채용되면 더 일찍 마감될 수 있어요", words);
  }
  assert.notEqual(note("", { wantedTitle: "진료지원전담 간호사 (경력직) 수시 채용" }), null);
  assert.equal(note("근무시간 09:00~18:00\n면접 시 개별 연락"), null);
});

test("another last day in the text is quoted, and other days are not", () => {
  assert.equal(note("7. 접수 : '26.11.23(월)~12.26(토)까지", { receiptCloseDt: "20270103" }), "본문에는 ‘접수 : '26.11.23(월)~12.26(토)까지’");
  assert.equal(note("ㆍ 모집기간 : 2026-12-14 ~ 2027-01-10", { receiptCloseDt: "20270213" }), "본문에는 ‘모집기간 : 2026-12-14 ~ 2027-01-10’");
  for (const words of [
    "접수기간 : 2026.12.01 ~ 12.31(목)까지", "- 계약직 (채용일~2027.03.31까지) : 1명", "접수 후 면접 : 12.28 ~ 12.29",
    "1차 접수 ~12.20까지, 2차 접수 ~12.31까지",
  ]) {
    assert.equal(note(words), null, words);
  }
  // A posting that is over has nothing to add.
  assert.equal(note("접수기간 : 채용시까지", { receiptCloseDt: "20261201" }), null);
  assert.equal(note("접수 ~12.26까지", { receiptCloseDt: "20261201" }), null);
});

test("a posting without a deadline may be long over", () => {
  const old = (wantedTitle: string, postedAt: string, at = now) => {
    const posting = job({ wantedTitle, postedAt });
    return closingNote(posting, readClosing(posting, at), at);
  };
  assert.match(old("2013년 신규간호사 모집공고", "2026-12-21")!, /오래된 공고/);
  assert.notEqual(old("2025년 신규간호사(졸업예정자) 모집", "2026-12-21"), null);
  assert.notEqual(old("신규, 경력직 간호사 상시모집", "2025-11-25"), null);
  for (const title of ["2026년 병동 간호사 모집", "2026~2027년 신규간호사 모집", "병동 간호사 모집"]) assert.equal(old(title, "2026-12-21"), null, title);
  // A year's hiring runs into the next.
  assert.equal(old("2026년 하반기 간호사 추가 모집", "2027-01-05", new Date("2027-01-10T00:00:00Z")), null);
});

test("what kind of employer it is follows the app's rules", () => {
  const facility = (corpNm: string, wantedTitle = "간호사 모집", indTpCdNm = "") => getFacilityType(job({ wantedTitle, company: { id: 1, corpNm, indTpCdNm } }));
  assert.equal(facility("듀잇병원"), "HOSPITAL");
  assert.equal(facility("듀잇요양병원"), "CARE_HOSPITAL");
  assert.equal(facility("듀잇메디컬", "간호사 모집", "요양 병원"), "CARE_HOSPITAL");
  assert.equal(facility("듀잇재가복지센터"), "CARE_FACILITY");
  assert.equal(facility("듀잇응급환자이송단"), "OTHER");
  assert.equal(facility("듀잇"), "OTHER");
});
