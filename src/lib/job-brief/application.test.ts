import assert from "node:assert/strict";
import { test } from "node:test";
import { applicationHeadline, parseApplication } from "./application";

// Ported from the DuIt app's job_application_test.dart, so both read a posting alike.
const receipt = (text: string) => parseApplication({ receipt: text });
const steps = (text: string) => parseApplication({ selection: text }).steps;

test("the channel with the least trouble comes first", () => {
  const apply = receipt("방문,우편,팩스,고용24,이메일");
  assert.deepEqual(apply.channels, ["고용24", "이메일", "팩스", "우편", "방문"]);
  assert.equal(applicationHeadline(apply), "고용24에서 바로 지원할 수 있어요");
  assert.equal(apply.how, null);
});

test("how to apply is read out of a sentence", () => {
  const online = receipt("본원 채용 홈페이지 온라인 접수");
  assert.equal(applicationHeadline(online), "채용 홈페이지에서 지원해요");
  assert.equal(online.how, null);
  const mail = receipt("이메일 접수: nurse@example.com");
  assert.deepEqual(mail.channels, ["이메일"]);
  assert.equal(mail.how, "이메일 접수: nurse@example.com");
  assert.equal(applicationHeadline(receipt("방문 및 우편 접수")), "우편·방문으로 지원해요");
});

test("what is not accepted is left out", () => {
  assert.deepEqual(receipt("온라인 접수(본원 채용 홈페이지); 이메일 및 우편접수 불가").channels, ["채용 홈페이지"]);
  // In brackets it says nothing against what stands before them.
  assert.deepEqual(receipt("온라인 지원만 가능(우편 및 방문접수 불가)").channels, ["채용 홈페이지"]);
});

test("it is by mail when the homepage only has the form", () => {
  assert.deepEqual(receipt("병원 홈페이지에서 지원서 양식을 내려받아 이메일(nurse@example.com) 접수").channels, ["이메일"]);
  assert.deepEqual(receipt("병원 홈페이지에서 지원서 다운로드 후 작성").channels, ["채용 홈페이지"]);
});

test("channels go by English names and may be typed where a box was not ticked", () => {
  const apply = receipt("방문, 우편, FAX 또는 E-Mail 접수");
  assert.deepEqual(apply.channels, ["이메일", "팩스", "우편", "방문"]);
  assert.equal(apply.how, null);
  assert.deepEqual(receipt("방문,기타(이메일(nurse@example.com) 접수)").channels, ["이메일", "방문"]);
  // That is how to title it, and no other way.
  assert.deepEqual(receipt("방문,고용24,기타(고용24 이메일 지원시 제목에 성함 기재)").channels, ["고용24", "방문"]);
});

test("an unknown way to apply is for the posting itself to tell", () => {
  assert.equal(applicationHeadline(parseApplication({})), "지원 방법은 원문에서 확인해 보세요");
});

test("what was typed beside the boxes is kept", () => {
  const apply = receipt("방문,고용24,기타(* 채용 문의: 02-000-0000\r\n* 방문 전 연락)");
  assert.deepEqual(apply.channels, ["고용24", "방문"]);
  assert.equal(apply.how, "* 채용 문의: 02-000-0000\n* 방문 전 연락");
});

test("the steps are read however they were typed", () => {
  const expected = ["서류", "면접", "채용검진", "최종 합격"];
  assert.deepEqual(steps("서류전형 > 면접전형 > 채용검진 > 최종합격"), expected);
  assert.deepEqual(steps("1차 서류 심사 → 2차 면접 전형 → 3차 채용검진 → 최종 합격통보"), expected);
  assert.deepEqual(steps("서류전형, 면접전형, 채용검진(최종합격자 대상), 최종합격"), expected);
  assert.deepEqual(steps("서류,면접"), ["서류", "면접"]);
  assert.deepEqual(steps("서류전형, 1차 면접전형, 2차 면접전형"), ["서류", "1차 면접", "2차 면접"]);
});

test("the steps have the exam that only the brackets tell of", () => {
  const expected = ["서류", "면접", "신체검사", "최종 합격"];
  assert.deepEqual(steps("서류전형, 면접전형(면접 후 신체검사 실시), 최종합격"), expected);
  assert.deepEqual(steps("서류전형 → 면접전형 → 최종합격(신체검사)"), expected);
  assert.deepEqual(steps("서류전형, 면접전형(합격자 신체검사), 신체검사, 최종합격"), expected);
  assert.deepEqual(steps("서류전형 - 면접전형(합격자 신체검사) - 신체검사 - 최종합격"), expected);
  assert.deepEqual(steps("서류전형, 면접전형, 최종합격자 신체검사"), ["서류", "면접", "신체검사"]);
});

test("the steps are told from what is said about them, and keep text that says more", () => {
  const apply = parseApplication({ selection: "서류전형 후 면접전형; 서류전형은 채용 시까지, 합격자 개별 발표" });
  assert.deepEqual(apply.steps, ["서류", "면접"]);
  assert.match(apply.stepsText!, /서류전형은 채용 시까지/);

  const planned = parseApplication({ selection: "면접전형(2026.12.28. 예정), 채용신체검사" });
  assert.deepEqual(planned.steps, ["면접", "채용신체검사"]);
  assert.equal(planned.stepsText, "면접전형(2026.12.28. 예정), 채용신체검사");

  const dated = parseApplication({ selection: "서류전형 → 면접 → 최종합격. 서류 합격자 발표 2027.01.15, 면접 2027년 1월 중" });
  assert.deepEqual(dated.steps, ["서류", "면접", "최종 합격"]);
  assert.match(dated.stepsText!, /면접 2027년 1월 중/);

  const prose = parseApplication({ selection: "1차(서류전형): 모집인원의 5배수\r\n2차(면접전형): 1배수" });
  assert.deepEqual(prose.steps, []);
  assert.equal(prose.stepsText, "1차(서류전형): 모집인원의 5배수\n2차(면접전형): 1배수");
});

test("the documents are a list, or stay a sentence when they are one", () => {
  const listed = parseApplication({ documents: "이력서,자사이력서양식,기타(간호사 면허증\r\n자격증 사본(해당자))" });
  assert.deepEqual(listed.documents, ["이력서", "회사 이력서 양식", "간호사 면허증", "자격증 사본(해당자)"]);
  assert.equal(listed.documentsText, null);
  const twice = parseApplication({ documents: "이력서,자기소개서,경력증명서,기타(경력증명서(해당자에 한함), 자기소개서 (자율양식))" });
  assert.deepEqual(twice.documents, ["이력서", "자기소개서 (자율양식)", "경력증명서(해당자에 한함)"]);
  const sentence = parseApplication({ documents: "증빙서류는 최종합격자에 한하여 추후 제출" });
  assert.deepEqual(sentence.documents, []);
  assert.equal(sentence.documentsText, "증빙서류는 최종합격자에 한하여 추후 제출");
});
