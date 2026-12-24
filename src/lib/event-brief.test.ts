import assert from "node:assert/strict";
import { test } from "node:test";
import { factLabels, getEventOpening, getEventQuestions, markKeyWords, readEventFacts, splitSentences } from "./event-brief";

const rows = (body: string) => readEventFacts(body).map((fact) => [factLabels(fact).join("·"), fact.text]);
const marked = (body: string) => readEventFacts(body).flatMap(markKeyWords).filter(({ isKey }) => isKey).map(({ text }) => text);

const VISIT = `방문간호를 시작하려는 간호사와 지역사회 방문재택간호가 궁금한 분들을 위한 교육이에요. 방문간호 제도와 병원 업무와의 차이를 살펴봐요. 실습은 포함되지 않아요. 간호학생도 방문간호를 미리 알아보기 위해 참석할 수 있다고 안내돼 있어요.

수료증이 제공돼요. 참가비는 2026년 12월 31일까지 신청 시 35,000원, 2027년 1월 1일부터 마감까지는 40,000원이에요.`;

test("each sentence goes under what it answers, and those on the same matter go together", () => {
  assert.deepEqual(rows(VISIT), [
    ["대상", "방문간호를 시작하려는 간호사와 지역사회 방문재택간호가 궁금한 분들을 위한 교육이에요. 간호학생도 방문간호를 미리 알아보기 위해 참석할 수 있다고 안내돼 있어요."],
    ["내용", "방문간호 제도와 병원 업무와의 차이를 살펴봐요. 실습은 포함되지 않아요."],
    ["혜택", "수료증이 제공돼요."],
    ["비용", "참가비는 2026년 12월 31일까지 신청 시 35,000원, 2027년 1월 1일부터 마감까지는 40,000원이에요."],
  ]);
});

test("a sentence on two matters is labeled with both, and nothing is reworded", () => {
  const body = "등록비는 일반 기준 1일 15만 원이며, 점심식사가 제공돼요.";
  assert.deepEqual(rows(body), [["비용·혜택", body]]);
});

test("a sentence that leans on the one before stays with it", () => {
  const body = "구글폼으로 신청할 수 있어요. 정원은 30명이에요. 이 신청은 취소할 수 없어요.";
  assert.deepEqual(rows(body).map(([, text]) => text), ["구글폼으로 신청할 수 있어요.", "정원은 30명이에요.", "이 신청은 취소할 수 없어요."]);
});

test("what is recognized goes by its own name", () => {
  assert.deepEqual(rows("프리셉터를 위한 교육이에요. 보수교육 8시간이 인정돼요.").at(-1)?.[0], "보수교육");
  assert.deepEqual(rows("병원 안내를 맡아요. 봉사 시간은 1365로 인정돼요.").at(-1)?.[0], "봉사 시간");
  // A grade point average is no credit.
  assert.equal(rows("장학 프로그램이에요. 평점 3.5 이상(4.5 만점)이어야 신청할 수 있어요.").at(-1)?.[0], "대상");
});

test("amounts, credit hours and what is ruled out stand out", () => {
  assert.deepEqual(marked("전형료는 4만 원으로 환불되지 않고, 수련비는 280만 원이에요."), ["4만 원", "환불되지 않고", "280만 원"]);
  assert.deepEqual(marked("간호사를 위한 교육이에요. 이 교육은 간호사 보수교육으로 인정되지 않아요."), ["간호사", "인정되지 않아요"]);
  // From where the word begins
  assert.deepEqual(marked("교육비는 계좌이체만 가능하고, 미등록 간호사는 당일 현장등록을 할 수 없어요."), ["현장등록을 할 수 없어요"]);
  // Only as a word of its own
  assert.deepEqual(marked("정신건강간호사를 대상으로 해요."), []);
});

test("points in dates and numbers end no sentence", () => {
  assert.deepEqual(splitSentences("접수는 2027. 1. 5. 부터예요. 평점은 3.5점이에요."), ["접수는 2027. 1. 5. 부터예요.", "평점은 3.5점이에요."]);
});

test("the opening is the sentence that says what the event is", () => {
  assert.equal(getEventOpening("골다공증 치료 전략을 다루는 연수강좌예요. 등록비는 5만 원이에요."), "골다공증 치료 전략을 다루는 연수강좌예요.");
  assert.equal(getEventOpening("등록비는 5만 원이에요."), null);
});

test("the questions are the ones the summary leaves open", () => {
  const [students, nurses] = getEventQuestions({ title: "방문간호 원데이 마스터 클래스", eventTypeCode: "EDUCATION" }, VISIT);
  assert.deepEqual([students.id, nurses.id], ["students", "nurses"]);
  assert.deepEqual(students.questions, ["어디에서 열리나요?", "학생 할인이 있나요?", "신청을 취소하면 낸 돈을 돌려받을 수 있나요?"]);
  assert.ok(nurses.questions.includes("간호사 보수교육 시간으로 인정되나요?"));
  assert.ok(!nurses.questions.some((question) => /참가비|이수증/.test(question)));
});

test("a place in the title needs no question, but a hospital named after a city is none", () => {
  const places = (title: string) => getEventQuestions({ title, eventTypeCode: "EDUCATION" }, null)[0].questions.includes("어디에서 열리나요?");
  assert.equal(places("간호 주사술기 교육 - 부산 2027년 1월"), false);
  assert.equal(places("서울아산병원 국제 심포지엄"), true);
});

test("something for nurses alone asks nothing for students, and the other way round", () => {
  const ask = (title: string, eventTypeCode: string, summary: string) => getEventQuestions({ title, eventTypeCode }, summary).map(({ id }) => id);
  assert.deepEqual(ask("정신건강간호사 수련생 모집", "INTERNSHIP", "간호사 면허 소지자를 대상으로 수련생을 모집해요."), ["nurses"]);
  assert.deepEqual(ask("학생 서포터즈 2기", "SUPPORTERS", "대학생을 위한 서포터즈예요."), ["students"]);
  // A lesson for nurses may well take students, but comes first for those it names.
  assert.deepEqual(ask("요양보호사 자격증 과정", "EDUCATION", "간호사 면허소지자를 위한 과정이에요."), ["nurses", "students"]);
  // A comment to leave has nothing to ask about.
  assert.deepEqual(ask("간호의 갈림길 댓글 이벤트", "ETC", "자신의 선택을 댓글로 남겨 참여할 수 있어요."), []);
});
