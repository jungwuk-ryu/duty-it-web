import assert from "node:assert/strict";
import { test } from "node:test";
import { JobPostingSchema } from "../schemas/job";
import { readJobBrief } from "./brief";
import { checkPosting } from "./checks";

const now = new Date("2026-12-24T03:00:00Z");

function check(fields: Record<string, unknown>) {
  const job = JobPostingSchema.parse({
    id: 1, isActive: true, sourceType: "WORK24", company: { id: 1, corpNm: "듀잇병원" }, jobsNm: "간호사",
    wantedTitle: "병동 간호사 모집", receiptCloseDt: "20270131", workRegion: "서울특별시 중구 듀잇로 1", ...fields,
  });
  const checks = checkPosting(job, readJobBrief(job, now));
  return { ...checks, said: Object.fromEntries(checks.mentions.map(({ label, quote }) => [label, quote])) };
}

test("what nurses look for is quoted, also where the posting says no", () => {
  assert.equal(check({ certificate: "경력무관(신규간호사 지원 가능, 졸업예정자 제외)" }).said["졸업예정자"], "경력무관(신규간호사 지원 가능, 졸업예정자 제외)");
  const { said } = check({
    jobCont: "■ 3교대 근무\n- 나이트 수당 1개당 9만원\n- 수습기간 3개월, 급여 100% 지급\n- 기숙사 제공(타지역)\n- 간호간병통합서비스 병동\n- 요양병원 경력 50% 호봉 인정",
  });
  assert.deepEqual(said, {
    "기숙사·숙소": "기숙사 제공(타지역)",
    "야간·교대 수당": "나이트 수당 1개당 9만원",
    "수습 기간": "수습기간 3개월, 급여 100% 지급",
    "경력 인정": "요양병원 경력 50% 호봉 인정",
    "통합병동": "간호간병통합서비스 병동",
  });
});

test("words that only look like an answer are passed over", () => {
  const { said } = check({
    jobCont: "위에 제시된 채용조건(수습기간/급여 등)은 회사 사정에 따라 변경될 수 있습니다.",
    selMthd: "서류전형 → 면접 → 임용 일산병원 채용 홈페이지 접수",
    etcHopeCont: "국가고시센터 어학 성적 인정, 출근일수 협의",
  });
  assert.deepEqual(said, {});
  // The boilerplate does not hide what follows it.
  assert.equal(check({ jobCont: "위에 제시된 채용조건(수습기간/급여 등)은 변경될 수 있음\n수습 3개월 후 정규직 전환" }).said["수습 기간"], "수습 3개월 후 정규직 전환");
});

test("a heading is quoted only where nothing under it says as much", () => {
  const graduates = "[간호직(2027년 졸업예정간호사)]";
  assert.equal(check({ certificate: `${graduates}\n- 2027년 2월 졸업 예정인 자` }).said["졸업예정자"], "2027년 2월 졸업 예정인 자");
  assert.equal(check({ certificate: `${graduates}\n- 공인어학성적 보유자` }).said["졸업예정자"], graduates);
  assert.equal(check({ certificate: "- 임용예정일 기준 정년(만 60세)에 도달하지 않은 자\n- 병역필 또는 면제자(임용일 이전 전역예정자 가능)" }).said["입사 시기"], undefined);
  assert.equal(check({ certificate: "- 임용예정일(27. 2. 1.)부터 근무 가능한 자" }).said["입사 시기"], "임용예정일(27. 2. 1.)부터 근무 가능한 자");
});

test("a start date and a waiting list are told apart", () => {
  const { said } = check({ jobCont: "임용일자: 2027. 3. 1.\n신규간호사 타병원 웨이팅 제외" });
  assert.equal(said["입사 시기"], "임용일자: 2027. 3. 1");
  assert.equal(said["웨이팅 간호사"], "신규간호사 타병원 웨이팅 제외");
});

test("only what the posting leaves out is asked, contradictions first", () => {
  const { questions } = check({
    enterTpNm: "관계없음", salTpNm: "월급2,400,000원 이상",
    jobCont: "급여 : 월 320만원\n3교대\n졸업예정자 가능\n기숙사 있음\n수습 3개월\n신규 간호사 교육 8주",
  });
  assert.equal(questions.newcomers[0], "공고에 급여가 다르게 적힌 곳이 있는데, 어느 쪽이 맞나요?");
  for (const answered of [/졸업예정자/, /기숙사/, /수습/, /신규 교육/]) assert.ok(!questions.newcomers.some((question) => answered.test(question)), String(answered));
  assert.ok(questions.newcomers.includes("한 달 오프와 나이트는 몇 개인가요?"));
  assert.ok(questions.experienced.includes("나이트 수당은 얼마인가요?"));
  assert.ok(questions.newcomers.length <= 7 && questions.experienced.length <= 7);
});

test("each posting gives questions only for those it takes", () => {
  assert.deepEqual(check({ enterTpNm: "경력 (최소3년) 필수" }).questions.newcomers, []);
  assert.deepEqual(check({ enterTpNm: "신입" }).questions.experienced, []);
  const either = check({ enterTpNm: "신입, 경력" }).questions;
  assert.ok(either.newcomers.length > 0 && either.experienced.length > 0);
});
