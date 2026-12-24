import assert from "node:assert/strict";
import { test } from "node:test";
import { streetAddress, tidyAddress } from "./address";
import { endsWithinYear, parseContract } from "./contract";
import { parseDuties, type JobLine } from "./duties";
import { byParticle, isA, objectParticle } from "./particle";
import { getWorkplaces } from "./places";
import { parseStation } from "./station";
import { cleanText, quoteText, textBlock, textItems } from "./text";
import { hasWelfare, parseWelfare, welfareHeadline } from "./welfare";

// Ported from the DuIt app's tests of the same rules, so both read a posting alike.
test("a contract is said in everyday words", () => {
  const open = parseContract("기간의 정함이 없는 근로계약/ 파견근로 비희망/ 대체인력채용 비희망")!;
  assert.equal(open.label, "정규직");
  assert.deepEqual(open.notes, []);
  const fixed = parseContract("기간의 정함이 있는 근로계약(시간(선택)제)12 개월/ 계약기간 만료 후 상용직전환검토/ 파견근로 비희망/ 대체인력채용 희망")!;
  assert.equal(fixed.label, "계약직");
  assert.deepEqual(fixed.notes, ["12개월", "정규직 전환 검토", "시간제", "대체인력"]);
  assert.equal(parseContract("정규직, 계약직")!.label, "정규직·계약직");
  assert.equal(parseContract(" "), null);
  // Without an end but by the hour is not called full-time.
  const part = parseContract("기간의 정함이 없는 근로계약(시간(선택)제)")!;
  assert.equal(part.label, "시간제");
  assert.deepEqual(part.notes, ["기간 제한 없음"]);
});

test("a contract is the nurses' own where a title has several", () => {
  for (const [field, title, label] of [
    ["계약직, 정규직", "듀잇병원 직원(계약직 야간전담간호사, 정규직 간호조무사) 모집", "계약직"],
    ["계약직, 정규직", "직원(계약직 약사, 정규직 간호사) 모집", "정규직"],
    ["정규직, 계약직", "정규직 조리사, 계약직(사무보조원, 간호사, 보조원(고령)) 채용", "계약직"],
    ["기타", "돌봄의료센터 간호사(비정규직) 신규채용", "비정규직"],
    ["정규직, 기타", "정규직 및 비정규직 간호사 채용", "정규직·비정규직"],
    ["", "비정규직 육아대체 간호사 채용", "비정규직"],
    // A title that does not tell leaves what was registered.
    ["정규직, 계약직", "간호사 채용", "정규직·계약직"],
    ["정규직", "계약직 간호사 채용", "정규직"],
  ]) {
    assert.equal(parseContract(field, { title })?.label, label, title);
  }
});

test("a contract for a while says how long, and what may follow", () => {
  const contract = parseContract("임시직, 정규직", { title: "[임시직3개월 / 정규직전환] 외래 전담간호사 채용" })!;
  assert.equal(contract.label, "임시직");
  assert.deepEqual(contract.notes, ["3개월", "정규직 전환"]);
  assert.equal(endsWithinYear(contract), false);
  for (const [field, ends] of [
    ["기간의 정함이 있는 근로계약 3 개월/ 파견근로 비희망", true],
    ["기간의 정함이 있는 근로계약 12 개월/ 파견근로 비희망", false],
    ["기간의 정함이 있는 근로계약 3 개월/ 계약기간 만료 후 상용직전환검토", false],
    ["기간의 정함이 없는 근로계약", false],
  ] as const) {
    assert.equal(endsWithinYear(parseContract(field)!), ends, field);
  }
});

test("a contract is in doubt where the text says otherwise", () => {
  const otherwise = (field: string, duties: string) => parseContract(field, { duties })?.otherwise;
  const open = "기간의 정함이 없는 근로계약";
  const fixed = "기간의 정함이 있는 근로계약 24 개월";
  assert.equal(otherwise(fixed, "근무형태 : 정규직"), "근무형태 : 정규직");
  assert.notEqual(otherwise(open, "- 계약직 (채용일~2027.03.31) : 1명"), null);
  assert.notEqual(otherwise(open, "수습 3개월 후 정규직 전환 고려"), null);
  assert.equal(otherwise(fixed, "고용형태\n정규직(수습 3개월)"), "정규직(수습 3개월)");
  assert.equal(otherwise(fixed, "고용형태 : 계약직 12개월"), "고용형태 : 계약직 12개월");
  for (const [field, duties] of [
    [open, "고용형태 : 정규직(수습 3개월)"],
    [fixed, "고용형태 : 계약직 24개월"],
    [fixed, "근무 평가에 따라 정규직으로 전환될 수 있습니다"],
    [fixed, "병동 간호사와 함께 일합니다"],
    ["정규직, 계약직", "고용형태 : 계약직"],
  ]) {
    assert.equal(otherwise(field, duties), null, `${field} / ${duties}`);
  }
});

test("welfare leads with a dormitory and a bus", () => {
  const welfare = parseWelfare({
    insurance: "국민연금 고용보험 산재보험 의료보험",
    retirement: "퇴직연금",
    others: "통근버스,기숙사,기타(직원 식당 및 카페(무상), 4대보험 가입, 기숙사 제공)",
  });
  assert.equal(welfareHeadline(welfare), "기숙사와 통근버스가 있어요");
  assert.deepEqual(welfare.perks, ["통근버스", "기숙사", "직원 식당 및 카페(무상)"]);
  assert.equal(welfare.insurance, "4대 보험");
  assert.equal(welfare.retirement, "퇴직연금");
  assert.equal(welfare.text, null);
});

test("welfare names partial insurance, keeps long text and is empty for nothing", () => {
  const partial = parseWelfare({ insurance: "고용보험 산재보험", retirement: "해당없음" });
  assert.equal(partial.insurance, "고용보험·산재보험");
  assert.equal(partial.retirement, null);
  assert.equal(welfareHeadline(partial), "고용보험·산재보험이 있어요");

  const alsoTyped = "명절수당은 1년 이상 근무하면 기본급의 25%, 그 전에는 10%";
  const long = parseWelfare({ others: "교육비 지원", alsoTyped });
  assert.deepEqual(long.perks, ["교육비 지원"]);
  assert.equal(long.text, alsoTyped);
  assert.equal(hasWelfare(parseWelfare({ retirement: "해당없음", others: "기타(.)" })), false);
});

test("a station is split into its line, name, exit and distance", () => {
  const near = (text: string, address = "경기도 고양시 일산동구 중앙로 1") => parseStation(text, address);
  assert.deepEqual(near("3호선 정발산 2번출구 500M"), { line: "3호선", name: "정발산역", exit: "2번 출구", distance: "500m" });
  assert.deepEqual(near("2호선 동백  "), { line: "2호선", name: "동백역", exit: null, distance: null });
  assert.equal(near("8호선 다산역 4번출구 1KM")!.name, "다산역");
  assert.equal(near("김포골드라인 사우(김포시청) 3번출구 500M")!.name, "사우(김포시청)역");
  assert.equal(near(""), null);
  assert.equal(near("버스 10분"), null);
  // Not near a hospital in a city without a subway.
  const far = "1호선 동대구역 1번출구 10M";
  assert.equal(near(far, "경상북도 포항시 북구 장량로 1"), null);
  assert.notEqual(near(far, "경상북도 경산시 중앙로 1"), null);
  assert.equal(near(far, "경상북도 포항시 북구 서울대로 1"), null);
});

test("typed text is split outside brackets only, and is empty when it says nothing", () => {
  assert.deepEqual(textItems("면허증 사본(원본, 1부), 자격증; 등본\r\n- 이력서"), ["면허증 사본(원본, 1부)", "자격증", "등본", "이력서"]);
  for (const text of [".", " - ", "없음", "해당 사항 없음", "..,"]) {
    assert.equal(cleanText(text), "", text);
    assert.equal(textBlock(text), null, text);
  }
});

test("a quote is the line, without its bullet, or the clause of a long one", () => {
  const quote = (text: string, words: string, from = 0) => quoteText(text, { 0: words, index: text.indexOf(words, from) });
  assert.equal(quote("주요업무\n- 급여 : 월 300만원 이상\n- 4대보험", "300만원"), "급여 : 월 300만원 이상");
  assert.equal(quote("가. 접수기간 : ~12.16까지", "12.16"), "접수기간 : ~12.16까지");
  assert.equal(quote("급여 : 월 300만원 이상", "급여"), "급여 : 월 300만원 이상");
  // The bracket it closes is on the line before.
  assert.equal(quote("(채용 일정은 변경될 수 있으며\n임용예정일은 별도 안내 예정임)", "임용"), "임용예정일은 별도 안내 예정임");
  assert.equal(quote("졸업예정자 제외 (면허 소지자만)", "졸업"), "졸업예정자 제외 (면허 소지자만)");
  assert.equal(quote(`저희 병원은 가족 같은 분위기의 병원입니다. 경력 1년 이상. ${"주차 가능하며 식사를 제공합니다. ".repeat(4)}`, "경력"), "경력 1년 이상…");

  const words = quote("가나다라마바사".repeat(40), "사", 140);
  assert.ok(words.startsWith("…") && words.endsWith("…") && words.length <= 62);
  // Never cuts an emoji in two.
  const emoji = quote("🏥".repeat(100), "🏥", 100).replaceAll("…", "");
  assert.ok(Array.from(emoji).every((char) => char === "🏥"));
});

test("endings follow the last sound of the word", () => {
  assert.equal(objectParticle("행사"), "를");
  assert.equal(objectParticle("일정"), "을");
  assert.equal(isA("3교대"), "예요");
  assert.equal(isA("나이트 전담"), "이에요");
  assert.equal(byParticle("3교대"), "로");
  assert.equal(byParticle("이브닝"), "으로");
  // ㄹ is the one final consonant that takes 로.
  assert.equal(byParticle("지하철"), "로");
});

test("an address leaves out what a form left in it", () => {
  for (const [registered, read] of [
    ["(12345)  서울특별시 중구 듀잇로 33 (듀잇동)", "서울특별시 중구 듀잇로 33 (듀잇동)"],
    ["12345 서울특별시 중구 듀잇로 33", "서울특별시 중구 듀잇로 33"],
    ["서울특별시 중구 듀잇로 33, . (듀잇동)", "서울특별시 중구 듀잇로 33 (듀잇동)"],
    ["서울특별시 중구 듀잇로 33, (듀잇동, 듀잇병원)", "서울특별시 중구 듀잇로 33 (듀잇동, 듀잇병원)"],
    ["서울특별시 중구 듀잇2길 22 - (듀잇동)", "서울특별시 중구 듀잇2길 22 (듀잇동)"],
    ["서울특별시 중구 듀잇로 20-0,  (듀잇동)", "서울특별시 중구 듀잇로 20 (듀잇동)"],
    ["서울특별시 중구 듀잇로 25, , 202호", "서울특별시 중구 듀잇로 25, 202호"],
    ["서울특별시 중구 듀잇로 97, ,6~8층", "서울특별시 중구 듀잇로 97, 6~8층"],
    ["서울특별시 중구 듀잇로 100, .", "서울특별시 중구 듀잇로 100"],
    ["서울특별시 중구 듀잇로 1493 -", "서울특별시 중구 듀잇로 1493"],
    ["(12345)", ""],
    ["  ", ""],
  ]) {
    assert.equal(tidyAddress(registered), read, registered);
  }
  for (const address of [
    "서울특별시 중구 듀잇로 158-10, 3,4,5층 (듀잇동)", "서울특별시 중구 듀잇로 22, (주)듀잇 2층",
    "서울특별시 중구 듀잇로 22, 603호(듀잇동, 듀잇빌딩)", "서울특별시 중구 3·15대로 850, 듀잇병원",
    "서울특별시 중구 듀잇동 산 10-3", "서울 중구",
  ]) {
    assert.equal(tidyAddress(address), address);
  }
});

test("a street address ends at the building number", () => {
  for (const [address, street] of [
    ["대구광역시 서구 국채보상로 170, 3층 듀잇병원 (평리동)", "대구광역시 서구 국채보상로 170"],
    ["경기도 의정부시 송산로939번길 79 (산곡동)", "경기도 의정부시 송산로939번길 79"],
    ["강원특별자치도 평창군 진부면 오대산3길 58, 요양원", "강원특별자치도 평창군 진부면 오대산3길 58"],
    ["부산광역시 금정구 금단로 140-2, 요양병원", "부산광역시 금정구 금단로 140-2"],
    ["인천광역시 제물포구 인항로 27-0, 대학병원", "인천광역시 제물포구 인항로 27"],
    ["경상남도 양산시 대운1길 111 7-155, 요양원", "경상남도 양산시 대운1길 111"],
    ["세종특별자치시  연서면 효교로 135-16", "세종특별자치시 연서면 효교로 135-16"],
    // No street in these, so they stay whole.
    ["경기도 용인시 처인구 양지면 양지리 123-4", "경기도 용인시 처인구 양지면 양지리 123-4"],
    ["서울 종로구", "서울 종로구"],
    ["", ""],
  ]) {
    assert.equal(streetAddress(address), street, address);
  }
});

test("a posting open in several regions is told from an address with commas", () => {
  assert.deepEqual(getWorkplaces("서울, 부산, 경기도"), ["서울", "부산", "경기"]);
  for (const value of ["서울특별시 중구 듀잇로 1, 2층 (듀잇동, 듀잇빌딩)", "경기도", "서울, , 부산"]) assert.deepEqual(getWorkplaces(value), [], value);
});

const department = (title: string) => parseDuties("", { title })?.department ?? null;
const workplace = (text: string) => parseDuties(`근무지: ${text}\n업무`, { startsWithDepartment: true })!.department;
const lineText = ({ kind, label, text, number }: JobLine) => `${kind}(${[number, label, text].filter((part) => part != null).join(" | ")})`;

test("the department comes first in postings from hospitals' own pages", () => {
  const duties = parseDuties("근무지: 분만실; NICU\n산모와 신생아 간호", { title: "간호사 모집", startsWithDepartment: true })!;
  assert.equal(duties.department, "분만실, NICU");
  assert.deepEqual(duties.lines.map(lineText), ["plain(산모와 신생아 간호)"]);
  // Where the hospital is has a place of its own.
  assert.equal(workplace("듀잇도 듀잇시 듀잇로110 듀잇병원; 간호본부 외래간호팀"), "간호본부 외래간호팀");
  // The division every nurse belongs to is no answer.
  for (const division of ["간호부", "간호국", "간호국 간호부"]) assert.equal(workplace(division), null);
  assert.equal(workplace("듀잇병원 진료협력팀 (듀잇시 듀잇구 듀잇로 1)"), "듀잇병원 진료협력팀");
  assert.equal(workplace("듀잇시 듀잇구, 병동"), "병동");
  assert.equal(workplace("듀잇시 듀잇구"), null);
  assert.equal(workplace("듀잇병원"), null);
});

test("a long workplace is cut short, with the rest left to read", () => {
  const long = parseDuties("근무지: 외래(주사실, 심혈관촬영실, 내시경실), 특수부서(인공신장실, 수술실, 응급실, 중환자실)", { startsWithDepartment: true })!;
  assert.equal(long.department, "외래, 특수부서");
  assert.equal(long.lines[0].label, "근무지");
  const none = parseDuties("근무지: 인력 운영에 따라 다른 부서에서도 근무 가능", { title: "신규간호사 채용", startsWithDepartment: true })!;
  assert.equal(none.department, null);
  assert.equal(none.lines[0].text, "인력 운영에 따라 다른 부서에서도 근무 가능");
});

test("the department is what the title names elsewhere", () => {
  assert.equal(department("병동 간호사 모집"), "병동");
  assert.equal(department("외래 및 주사실 간호사 채용"), "외래·주사실");
  // One ward, named twice.
  assert.equal(department("병동 간호사(간호간병통합병동)"), "간호간병통합병동");
  assert.equal(department("일반병동, 재활병동 3교대 간호사"), "일반병동·재활병동");
  assert.equal(department("산후조리원 간호사 모집"), "산후조리원");
  assert.equal(department("3교대병동 간호사 모집"), "병동");
  assert.equal(department("간호사, 조리사, 병동도우미 채용"), null);
  assert.equal(department("병동/수술실/외래/응급실 간호사"), null);
  assert.equal(department("간호사 모집"), null);
});

test("the description keeps the headings and lists the employer typed", () => {
  const lines = (text: string) => parseDuties(text)!.lines.map(lineText);
  assert.deepEqual(
    lines("[업무 내용]\r\n- 투약 및 처치\r\nㆍ환자 상태 관찰\r\n■ 근무 조건\r\n1. 근무형태 : 3교대\r\n성실히 근무할 분을 찾습니다."),
    ["heading(업무 내용)", "item(투약 및 처치)", "item(환자 상태 관찰)", "heading(근무 조건)", "plain(근무형태 | 3교대)", "plain(성실히 근무할 분을 찾습니다.)"],
  );
  assert.deepEqual(lines("병동 간호\n----------\n★★★"), ["plain(병동 간호)"]);
  assert.deepEqual(lines("1. 함께 일할 간호사 선생님을 찾습니다."), ["item(1 | 함께 일할 간호사 선생님을 찾습니다.)"]);
  assert.equal(parseDuties(" \r\n- "), null);
});
