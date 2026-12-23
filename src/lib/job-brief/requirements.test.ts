import assert from "node:assert/strict";
import { test } from "node:test";
import { careerLabel, hasRequirements, parseCareer, parseRequirements, requirementsHeadline, takesNewcomers, type RequirementFields } from "./requirements";

// Ported from the DuIt app's job_requirements_test.dart, so both read a posting alike.
const label = (raw: string) => {
  const career = parseCareer(raw);
  return career && careerLabel(career);
};
const careerOf = (fields: RequirementFields) => {
  const { career } = parseRequirements(fields);
  return career && careerLabel(career);
};
const certificate = (text: string, more: RequirementFields = {}) => parseRequirements({ certificate: text, ...more });

test("a career is said in the words of the list", () => {
  for (const [raw, expected] of [
    ["관계없음", "경력무관"], ["신입, 경력", "신입·경력"], ["경력, 무관", "신입·경력"],
    ["경력 (최소2년) 필수", "경력 2년 이상"], ["경력 (최소1년6개월 이상) 우대", "경력 1년 6개월 이상 우대"],
    ["경력 (12개월 이상) 필수", "경력 1년 이상"], ["경력", "경력"], ["", null],
  ] as const) {
    assert.equal(label(raw), expected, raw);
  }
  assert.equal(takesNewcomers(parseCareer("경력 (최소2년) 우대")!), true);
  assert.equal(takesNewcomers(parseCareer("경력 (최소2년) 필수")!), false);
});

test("a career is taken from the requirements when they say more", () => {
  for (const [career, terms, expected] of [
    ["경력", "간호사 면허증 소지자, 임상경력 3년 이상", "경력 3년 이상"],
    // The field says newcomers, the requirement does not.
    ["신입", "간호사 면허증, 투석 경력 2년 이상", "경력 2년 이상"],
    // Either will do, so the least is what it takes.
    ["경력", "임상경력 3년 이상 또는 전담간호사 경력 1년 6개월 이상", "경력 1년 6개월 이상"],
    // "3년제" is schooling.
    ["경력", "전문학사(3년제) 이상, 병동 경력자", "경력"],
    // What is asked of nurses, among others.
    ["신입", "관련 경력 2년 이상(간호사는 병원급 이상 경력 1년 이상 필요)", "경력 1년 이상"],
  ]) {
    assert.equal(careerOf({ career, certificate: terms }), expected, terms);
  }
});

test("a career is taken from long terms that ask for one length", () => {
  const career = (terms: string[], field = "경력") => careerOf({
    career: field,
    certificate: [
      "<공통자격>",
      "- 병역의무자로서 병역기피를 하지 않은 자",
      "- 인사규정에 따른 정년(만 60세)에 도달하지 않은 자",
      "- 인사규정에 따른 임용 결격사유에 해당하지 않는 자",
      "- 최종합격자 발표 이후 임용예정일부터 근무 가능한 자",
      "<필수 자격>",
      "- 간호사 면허증 소지자",
      ...terms,
      "※ 상기 요건을 모두 충족한 자에 한하여 지원 가능",
    ].join("\r\n"),
  });
  assert.equal(career(["- 공고일 기준 임상 간호 경력 3년 이상(병원급 이상)"]), "경력 3년 이상");
  assert.equal(career(["- 임상경력 18개월 이상"], "신입"), "경력 1년 6개월 이상");
  // The years to look back on, or how old a paper may be, are no career.
  assert.equal(career(["- 최근 5년 이내 임상경력 2년 이상인 자"]), "경력 2년 이상");
  assert.equal(career(["- 경력증명서는 3개월 이내 발급분"]), "경력");
  // Which of them everyone needs is not certain.
  assert.equal(career(["- 임상경력 3년 이상", "- 투석실 경력 1년 이상"]), "경력");
  assert.equal(career(["- 임상경력 3년 이상", "- 병동 1년 이상 근무한 자"]), "경력");
  assert.equal(career(["- 임상경력 3년 이상", "- 위 사항 중 하나"]), "경력");
  assert.equal(career(["- 전산직은 관련 경력 3년 이상"]), "경력");
  assert.equal(career(["- 임상경력 3년 이상 우대"]), "경력");
  assert.equal(career(["- 임상경력 3년 이상"], "신입, 경력"), "신입·경력");
});

test("newcomers who are helped by experience are both", () => {
  assert.equal(careerOf({ career: "신입", preference: "요양병원 경력자 우대" }), "신입·경력");
});

test("a career is in doubt where the text says otherwise", () => {
  const otherwise = (career: string, duties: string) => parseRequirements({ career, duties }).careerOtherwise;
  assert.equal(otherwise("관계없음", "모집분야 : 3교대 간호사(경력 1년이상)"), "모집분야 : 3교대 간호사(경력 1년이상)");
  assert.equal(otherwise("관계없음", "- 임상경험이 풍부한 자"), "임상경험이 풍부한 자");
  assert.equal(otherwise("경력 (최소1년) 필수", "급여: 신규 - 연봉 3,800만원 ~"), "급여: 신규 - 연봉 3,800만원 ~");
  assert.equal(requirementsHeadline(parseRequirements({ career: "관계없음", duties: "경력 3년 이상" })), "경력 조건은 확인이 필요해요");
  for (const [field, duties] of [
    ["관계없음", "경력 1년 이상 우대"],
    ["관계없음", "신입 / 경력 1년이상"],
    ["관계없음", "경력 3년 이상 수당 별도"],
    ["경력 (최소1년) 필수", "신규 개원 병원"],
    ["경력 (최소2년) 필수", "센터장 경력 없어도 가능"],
    ["경력 (최소1년) 우대", "경력 1년 이상"],
    ["신입, 경력", "경력 1년 이상"],
    ["", "경력 1년 이상"],
  ]) {
    assert.equal(otherwise(field, duties), null, `${field} / ${duties}`);
  }
});

test("a career is not what only one of the teams asks for", () => {
  const needs = (text: string) => certificate(text, { career: "경력" });
  const one = needs("간호사 면허증 소지자. 수술팀은 임상경력 3년 이상, 전담 1년 이상");
  assert.equal(careerLabel(one.career!), "경력");
  assert.deepEqual(one.required, ["간호사 면허", "수술팀은 임상경력 3년 이상, 전담 1년 이상"]);
  assert.equal(careerLabel(needs("수간호사: 관리자 경력 3년 이상; 외래간호사: 임상경력 1년 이상").career!), "경력");
  assert.equal(careerLabel(needs("병동: 경력 1년 이상, 전문학사 이상. 인공신장실: 경력 1년 이상").career!), "경력 1년 이상");
});

test("requirements are kept apart from what only helps", () => {
  const needs = parseRequirements({
    career: "경력 (최소1년) 우대",
    education: "대졸(2~3년)-대졸(4년)",
    certificate: "간호사(기타: 운전면허증 소지자 우대)",
    major: "간호학(학과 : 간호학과) 간호학(학과 : 간호대학)",
    computer: "문서작성 (워드프로세스 활용),기타(EMR 사용 가능자)",
    preference: "차량소지자",
    otherPreference: "*요양병원 및 종합병원 근무자 우대",
  });
  assert.deepEqual(needs.required, ["간호사 면허", "전문대졸 이상"]);
  assert.deepEqual(needs.preferred, [
    "경력 1년 이상", "운전면허증 소지자", "간호학 전공", "워드 등 문서 작성", "EMR 사용 가능자", "차량 소지자",
    "요양병원 및 종합병원 근무자",
  ]);
});

test("licences are joined where either will do", () => {
  assert.deepEqual(certificate("간호사,간호조무사").required, ["간호사 또는 간호조무사"]);
});

test("what everyone has to meet comes last and what asks nothing is dropped", () => {
  assert.deepEqual(
    certificate("남자는 군필 또는 면제자, 간호사 면허증 소지자(필수); 성별·나이 무관, 3교대 근무 가능자").required,
    ["간호사 면허", "3교대 근무 가능자", "남자는 군필 또는 면제자"],
  );
  assert.deepEqual(certificate("간호사 면허 소지자(신입 가능)").required, ["간호사 면허"]);
});

test("requirements are told by team, even by one that asks nothing", () => {
  const needs = certificate("외래 전담간호사: 임상경력 3년 이상. 수술실 전담간호사: 경력무관(신규 지원 가능)", { career: "경력, 무관" });
  assert.equal(requirementsHeadline(needs), "신입도 경력도 지원할 수 있어요");
  assert.deepEqual(needs.required, ["외래 전담간호사: 임상경력 3년 이상", "수술실 전담간호사: 경력무관(신규 지원 가능)"]);
});

test("requirements are found among the preferences", () => {
  const needs = certificate("간호사 면허 소지자", {
    career: "경력",
    preference: "외래간호사: 병원 근무 경력자 우대. 전담간호사: 임상경력 3년 이상 필수",
  });
  assert.ok(needs.required.includes("전담간호사: 임상경력 3년 이상"));
  assert.deepEqual(needs.preferred, ["외래간호사: 병원 근무 경력자"]);
});

test("requirements do not include what the posting only prefers", () => {
  const driver = certificate("간호사,자동차운전면허1종보통", { duties: "방문간호\n- 운전면허 소지자 우대" });
  assert.deepEqual(driver.required, ["간호사 면허"]);
  assert.deepEqual(driver.preferred, ["자동차운전면허 1종 보통"]);
  // The body prefers a car; it asks for the licence.
  assert.deepEqual(certificate("간호사,자동차운전면허2종보통", { duties: "운전면허 소지 (차량 소지자 우대)" }).required, ["간호사 면허", "자동차운전면허 2종 보통"]);
  // What was typed as a must stays one.
  assert.deepEqual(certificate("간호사(기타: 운전가능자, 자차필수)", { duties: "운전 가능자 우대" }).required, ["간호사 면허", "운전가능자", "자차"]);

  const all = certificate("간호사(기타: 영양사, 물리치료사, 작업치료사 우대)");
  assert.deepEqual(all.required, ["간호사 면허"]);
  assert.deepEqual(all.preferred, ["영양사", "물리치료사", "작업치료사"]);
});

test("requirements that are told elsewhere are not ticked", () => {
  const needs = certificate("간호사 면허, 채용공고문 참조");
  assert.deepEqual(needs.required, ["간호사 면허"]);
  assert.equal(needs.requiredText, "채용공고문 참조");
});

test("requirements are not said again as preferences", () => {
  const needs = certificate("간호사,자동차운전면허1종보통", { otherPreference: "운전면허증 소지자, 자차 소지자" });
  assert.deepEqual(needs.required, ["간호사 면허", "자동차운전면허 1종 보통"]);
  assert.deepEqual(needs.preferred, ["자차 소지자"]);

  const car = certificate("간호사(기타: 운전가능자, 자차필수)", { preference: "운전면허증, 차량소지자" });
  assert.deepEqual(car.required, ["간호사 면허", "운전가능자", "자차"]);
  assert.deepEqual(car.preferred, []);

  const licence = certificate("간호사", {
    career: "경력 (최소2년) 필수",
    otherPreference: "- 간호사 자격증 소지\r\n- 간호사 자격증 및 경력\r\n- 투석 경험",
  });
  assert.deepEqual(licence.required, ["간호사 면허", "경력 2년 이상"]);
  assert.deepEqual(licence.preferred, ["투석 경험"]);
  // Where either will do, the nurse's helps.
  assert.deepEqual(certificate("간호사,간호조무사", { otherPreference: "간호사 자격증 소지" }).preferred, ["간호사 자격증 소지"]);
});

test("preferences that long terms say again are left to them", () => {
  const terms = "ㅇ「국가유공자 등 예우 및 지원에 관한 법률」에 의한 취업지원대상자: 전형 단계별 5~10% 가산\r\n"
    + "→ 가점을 받아 합격한 사람이 선발예정인원의 30%를 넘지 않는 경우에 적용\r\n"
    + "ㅇ 장애인: 전형 단계별 5% 가산\r\n"
    + "※ 두 가지에 모두 해당하면 그중 유리한 한 가지만 부여\r\n"
    + "※ 증빙 서류를 서류전형 때 함께 내지 않으면 가점을 받을 수 없음";
  const law = "국가유공자 등 예우 및 지원에 관한 법률에 의한 취업지원대상자";
  const of = (preference: string) => parseRequirements({ preference, otherPreference: terms });
  assert.deepEqual(of(`${law}, 공통 : 장애인`).preferred, []);
  assert.equal(of(`${law}, 장애인`).preferredText, terms.replaceAll("\r", ""));
  // Short ones are quicker to read, and what the terms leave out stays.
  assert.deepEqual(of("취업지원대상자, 장애인").preferred, ["취업지원대상자", "장애인"]);
  assert.deepEqual(of(`${law}, 의료급여 수급자`).preferred, [law, "의료급여 수급자"]);
});

test("requirements typed among the preferences are no preferences", () => {
  const needs = parseRequirements({ otherPreference: "- 간호사 국가 자격증\r\n- 감염관리 경력\r\n- 만 60세 미만인 자(정년규정)" });
  assert.deepEqual(needs.required, ["간호사 면허", "만 60세 미만인 자(정년규정)"]);
  assert.deepEqual(needs.preferred, ["감염관리 경력"]);
});

test("requirements end where the same field turns to preferences", () => {
  const needs = certificate(
    "[필수] 아래의 필수사항을 모두 충족하는 자\r\n· 간호사 면허 소지자\r\n"
    + "·전 지역 근무 가능자(16개 시·도), 최초 근무지: 광주\r\n\r\n"
    + "[우대]\r\n· 응급실 1년 이상 근무 경력자\r\n· 병원선정, 전원 조정 경험자",
  );
  assert.deepEqual(needs.required, ["간호사 면허", "전 지역 근무 가능자(16개 시·도), 최초 근무지: 광주"]);
  assert.equal(needs.preferredText, "· 응급실 1년 이상 근무 경력자\n· 병원선정, 전원 조정 경험자");
  assert.equal(needs.requiredText, null);
  assert.deepEqual(certificate("- 간호사 면허 소지자\n- 우대사항 : 요양기관 경력자").preferred, ["요양기관 경력자"]);
  // What the next job needs is not what the first prefers.
  assert.equal(certificate("1. 병동\n간호사 면허\n[우대]\n병동 경력자\n2. 행정\n[필수]\n운전면허").preferredText, null);
});

test("requirements of which any one will do, and long prose, stay as they were written", () => {
  const text = "호스피스전문간호사, 호스피스 2년 이상 경력 간호사, 방문간호 3년 이상 경력 간호사 중 최소 1가지";
  const anyOf = certificate(text);
  assert.deepEqual(anyOf.required, []);
  assert.equal(anyOf.requiredText, text);
  assert.equal(anyOf.career, null);

  const prose = Array.from({ length: 6 }, (_, index) => `${index + 1}. 임용예정일부터 근무할 수 있고 결격사유가 없는 사람`).join("\r\n");
  const long = certificate(prose);
  assert.deepEqual(long.required, []);
  assert.equal(long.requiredText, prose.replaceAll("\r\n", "\n"));
});

test("benefits are not mistaken for preferences", () => {
  const needs = parseRequirements({ otherPreference: "1. 교육비 지원\r\n2. 명절 수당\r\n3. 장기근속자 포상" });
  assert.deepEqual(needs.preferred, []);
  assert.match(needs.perksText!, /명절 수당/);
});

test("what is no preference stays off the list of them", () => {
  const helps = (preference: string, otherPreference = "") => parseRequirements({ preference, otherPreference });
  const elsewhere = helps("우대조건은 공고문을 확인하여 주시기 바랍니다.", "장애인, 보훈대상자는 관계 법령에 따라 우대합니다.");
  assert.deepEqual(elsewhere.preferred, ["장애인", "보훈대상자"]);
  assert.equal(elsewhere.preferredText, "우대조건은 공고문을 확인하여 주시기 바랍니다");

  const below = helps("하단 우대 내용 참조", "취업지원대상자, 장애인 우대\r\n(보다 자세한 내용은 첨부파일의 공고문을 참조)");
  assert.deepEqual(below.preferred, ["취업지원대상자", "장애인"]);
  assert.equal(below.preferredText, null);

  assert.equal(hasRequirements(helps("", "* 지원문의: (02-000-0000)")), false);
  assert.deepEqual(helps("", "요양병원 경험자 우대,\r\n신규가능").preferred, ["요양병원 경험자"]);
  assert.deepEqual(helps("장애인 및 보훈대상자는 관계법에 의거하여 우대").preferred, ["장애인 및 보훈대상자"]);
  assert.deepEqual(helps("관련 부서, 진료협력센터 업무 경력자 우대").preferred, ["관련 부서·진료협력센터 업무 경력자"]);
  // A sentence is no label.
  const sentence = helps("", "성실하신 분이면 충분합니다.");
  assert.deepEqual(sentence.preferred, []);
  assert.equal(sentence.preferredText, "성실하신 분이면 충분합니다");
});

test("a list of preferences is taken apart, praise and all", () => {
  assert.deepEqual(parseRequirements({ otherPreference: "요양원 근무 경력자 우대, 요양병원 근무경력자 우대" }).preferred, ["요양원 근무 경력자", "요양병원 근무경력자"]);
  // Public institutions fill in both fields with the same list.
  assert.deepEqual(parseRequirements({ preference: "취업지원대상자, 장애인", otherPreference: "취업지원대상자, 장애인" }).preferred, ["취업지원대상자", "장애인"]);
  assert.deepEqual(parseRequirements({ otherPreference: "복지시설, 요양시설 등 근무자 우대" }).preferred, ["복지시설, 요양시설 등 근무자"]);
});

test("who can apply is said in a sentence", () => {
  for (const [career, headline] of [
    ["관계없음", "경력이 없어도 지원할 수 있어요"],
    ["신입, 경력", "신입도 경력도 지원할 수 있어요"],
    ["경력 (최소1년) 필수", "경력 1년 이상이 필요해요"],
    ["경력 (최소1년) 우대", "경력이 있으면 더 좋아요"],
    ["", "이런 분을 찾고 있어요"],
  ]) {
    assert.equal(requirementsHeadline(parseRequirements({ career })), headline, career);
  }
});

test("requirements are empty when the posting says nothing", () => {
  assert.equal(hasRequirements(parseRequirements({ career: "관계없음", education: "학력무관", preference: "해당없음", otherPreference: "." })), false);
});
