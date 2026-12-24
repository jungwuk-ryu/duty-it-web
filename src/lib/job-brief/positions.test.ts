import assert from "node:assert/strict";
import { test } from "node:test";
import { JobPostingSchema } from "../schemas/job";
import { readJobBrief } from "./brief";
import { checkPosting } from "./checks";
import { forNurses, readPositions } from "./positions";
import { careerLabel, requirementsHeadline } from "./requirements";

const now = new Date("2026-12-24T03:00:00Z");
const posting = (fields: Record<string, unknown>) => JobPostingSchema.parse({
  id: 1, isActive: true, sourceType: "ALIO", company: { id: 1, corpNm: "듀잇의료원" }, wantedTitle: "계약직 공개채용", receiptCloseDt: "20270131", ...fields,
});
const read = (fields: Record<string, unknown>) => readJobBrief(posting(fields), now).requirements;

// As university hospitals and institutions wrote them on JOB-ALIO in December 2026.
const DEPARTMENTS = [
  "1. 모집분야, 인원 및 응시요건", "- 부서 : 간호본부", "- 모집인원 : 1명",
  "- 응시자격 및 자격요건 : [필수] 간호사 면허증 소지자로서 임상 경력 3년 이상 및 전담간호 경력 1년 6개월 이상인 자", "※ 수술경력 필수", "",
  "2. 모집분야, 인원 및 응시요건", "- 부서 : 건강증진센터", "- 모집인원 : 1명",
  "- 응시자격 및 자격요건 : [필수] 간호사 면허증 소지자로서 종합병원 근무 경력 1년 이상인 자", "",
  "3. 모집분야, 인원 및 응시요건", "- 부서 : 시설팀", "- 모집인원 : 1명", "- 응시자격 및 자격요건 : [필수] 아래의 요건을 모두 충족하는 자",
  "1. 승강기기능사 자격증 소지자", "2. 승강기 관련 근무경력 1년 이상인 자", "",
  "4. 모집분야, 인원 및 응시요건", "- 부서 : 연구행정팀", "- 모집인원 : 1명", "- 응시자격 및 자격요건 : [필수] 사무 업무 경험 6개월 이상인 자", "",
  "※ 시차출퇴근 및 주말 근무 가능자에 한함", "※ 근무형태 및 시간은 병원사정에 따라 변경될 수 있음",
].join("\r\n");

test("the nurses' jobs are found under each kind of heading", () => {
  for (const [text, nurses, others] of [
    ["[행정직_사회복지사(공공의료팀)]사회복지사 1급 자격증 소지자, [간호직_외래간호(간호부)] 간호사 면허증 소지자, [보건직_물리치료사\n(재활의학과)]물리치료사 면허증 소지자",
      { "외래간호(간호부)": "간호사 면허증 소지자" }, "[행정직_사회복지사(공공의료팀)]사회복지사 1급 자격증 소지자\n[보건직_물리치료사\n(재활의학과)]물리치료사 면허증 소지자"],
    ["1) 간호사: 간호사 면허 소지자\n\n2) 간호조무사: 간호조무사 자격증 소지자\n\n3) 운영지원(청소) 자격무관",
      { "간호사": "간호사 면허 소지자" }, "2) 간호조무사: 간호조무사 자격증 소지자\n3) 운영지원(청소) 자격무관"],
    ["- 전산직(정규6급)\n○ 정보처리기사 자격증 소지자\n- 간호사(정규6급)\n○ 간호사 면허증 소지자",
      { "간호사(정규6급)": "○ 간호사 면허증 소지자" }, "- 전산직(정규6급)\n○ 정보처리기사 자격증 소지자"],
    ["가. 간호사(병동) : 면허 소지자\n나. 방사선사 : 면허 소지자", { "간호사(병동)": "면허 소지자" }, "나. 방사선사 : 면허 소지자"],
    ["○ (간호직) 간호사 면허 소지자\n○ (보건직) 물리치료사 면허 소지자", { "간호직": "간호사 면허 소지자" }, "○ (보건직) 물리치료사 면허 소지자"],
    // The department says nothing of who works there.
    ["[원무직_간호부] 원무 경력자, [간호직_병동(간호부)] 간호사 면허증 소지자", { "병동(간호부)": "간호사 면허증 소지자" }, "[원무직_간호부] 원무 경력자"],
    // Nurses can take a job that is not named after them.
    ["1. 보건관리자\n- 간호사 또는 산업위생관리기사\n2. 사무원\n- 학력 무관", { "보건관리자": "- 간호사 또는 산업위생관리기사" }, "2. 사무원\n- 학력 무관"],
  ] as [string, Record<string, string>, string][]) {
    const positions = readPositions(text);
    assert.deepEqual(Object.fromEntries(positions?.nurses.map(({ name, needs }) => [name, needs]) ?? []), nurses, text);
    assert.equal(positions?.others, others, text);
  }
});

test("what is for every job stays with the nurses'", () => {
  assert.deepEqual(readPositions("[공통]\n- 병역필 또는 면제자\n[간호직]\n- 간호사 면허 소지자\n[행정직]\n- 학력 무관"), {
    nurses: [{ name: "간호직", needs: "- 간호사 면허 소지자" }], forAll: "- 병역필 또는 면제자", others: "[행정직]\n- 학력 무관",
  });
  const { forAll, nurses, others } = readPositions(DEPARTMENTS)!;
  assert.equal(forAll, "※ 시차출퇴근 및 주말 근무 가능자에 한함\n※ 근무형태 및 시간은 병원사정에 따라 변경될 수 있음");
  assert.deepEqual(nurses.map(({ name }) => name), ["간호본부 (1명)", "건강증진센터 (1명)"]);
  // The list inside the third job starts over at 1.
  assert.ok(others!.startsWith("3. ") && others!.includes("2. 승강기 관련") && others!.includes("4. "));
});

test("a text that is not clearly divided by job is left as it is", () => {
  for (const text of [
    "", "간호사 면허 소지자",
    "1. 간호사 면허증 소지자\n2. 전산 활용 가능자\n3. 운전면허 소지자",
    "1. 간호사 면허증 소지자\n- 병원급 경력 2년 이상\n2. 전산 활용 능력\n- 엑셀 가능자",
    "- 간호사 면허증 소지자\n- 행정 업무 가능자\n- 운전 가능자",
    // Who the second is for is anyone's guess.
    "1. 간호사\n- 면허 소지자\n2. 기타\n- 문의 바람",
  ]) assert.equal(readPositions(text), null, text);
});

test("each job tells what it takes, and those that ask for the same are told together", () => {
  const needs = read({
    enterTpNm: "신입+경력",
    certificate: "1. 간호사(외래지원부) - 상근(1명)\nㅁ 간호사 면허증 소지자\n\n2. 간호사(건강증진부) - 상근(1명)\nㅁ 간호사 면허증 소지자\n\n"
      + "3. 간호사(병동) - 교대(1명)\n[필수]\n·간호사 면허증 소지자\n·종합병원 이상의 의료기관*에서 3년 이상 근무 경력자\n* 의료기관: 건강보험심사평가원 등재 기준 \n[우대]\n·전담간호사 근무 경력자\n\n"
      + "4. 치과위생사(외래지원부) - 상근(1명)\nㅁ 치과위생사 면허증 소지자",
  });
  assert.deepEqual(needs.positions, [
    { names: ["간호사(외래지원부) - 상근(1명)", "간호사(건강증진부) - 상근(1명)"], required: ["간호사 면허"], requiredText: null, preferred: [], preferredText: null },
    {
      names: ["간호사(병동) - 교대(1명)"], required: ["간호사 면허", "종합병원 이상의 의료기관(건강보험심사평가원 등재 기준)에서 3년 이상 근무 경력자"],
      requiredText: null, preferred: ["전담간호사 근무 경력자"], preferredText: null,
    },
  ]);
  assert.equal(needs.others, "4. 치과위생사(외래지원부) - 상근(1명)\nㅁ 치과위생사 면허증 소지자");
  assert.equal(requirementsHeadline(needs), "자리마다 조건이 달라요");
  assert.equal(careerLabel(needs.career!), "신입·경력");
});

test("newcomers are not called for when every job for nurses asks for a career", () => {
  const needs = read({ enterTpNm: "신입+경력", certificate: DEPARTMENTS });
  assert.equal(careerLabel(needs.career!), "경력 1년 이상");
  assert.deepEqual(needs.positions.map(({ required }) => required.length), [2, 1]);
});

test("nothing is said of nurses that is asked of others", () => {
  const job = posting({
    certificate: "1. 연구원(본원)\n·보건학 학사학위 소지자(졸업예정자 포함)\n2. 간호사(본원)\n·간호사 면허 소지자\n3. 방사선사(영상의학과) - 3교대\n·방사선사 면허 소지자",
    etcPfCond: "- 전산직\n○ 정보보안기사 자격증 소지자\n- 간호사\n○ 공공기관 근무 경험자",
  });
  const brief = readJobBrief(job, now);
  assert.deepEqual(checkPosting(forNurses(job), brief).mentions, []);
  assert.equal(brief.hours, null);
  assert.equal(brief.takesGraduating, false);
  assert.ok(!JSON.stringify(brief.requirements.preferredText ?? brief.requirements.preferred).includes("정보보안기사"));
  // Other sources post one job at a time.
  assert.equal(forNurses({ ...job, sourceType: "WORK24" }).certificate, job.certificate);
});
