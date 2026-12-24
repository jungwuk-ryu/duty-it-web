import assert from "node:assert/strict";
import { test } from "node:test";
import { clockTime, isWeekdayShift, shiftText, shiftTime, spokenTime } from "./shift";
import { hoursHeadline, hoursSummary, isHoursInDoubt, parseWorkHours, weekFacts, worksNights, worksSaturdays, type JobWorkHours } from "./work-hours";

// Ported from the DuIt app's job_work_hours_test.dart, so both read a posting alike.
const parse = (text: string, { title = "", duties = "" } = {}) => parseWorkHours(text, { title, duties })!;
const shifts = (hours: JobWorkHours) => hours.shifts.map(shiftText);

const WARD = ["데이 07:00 – 15:00", "이브닝 14:30 – 22:00", "나이트 21:30 – 07:00"];
const NINE_TO_SIX = "평일 : (근무시간) (오전) 9시 00분 ~ (오후) 6시 00분, 주 5일 근무, 평균근무시간 : 40";

test("a day's hours are read from Work24's form", () => {
  const hours = parse(NINE_TO_SIX);
  assert.deepEqual(shifts(hours), ["09:00 – 18:00"]);
  assert.equal(hoursSummary(hours), "09:00 – 18:00");
  assert.deepEqual(weekFacts(hours), ["주 5일", "주 40시간"]);
  assert.equal(hours.text, null);
  assert.equal(worksNights(hours), false);
});

test("the employer's words stay when they say more", () => {
  const hours = parse("평일 08:30~17:30(부서 사정에 따라 변동 가능)");
  assert.deepEqual(shifts(hours), ["평일 08:30 – 17:30"]);
  assert.equal(hours.text, "평일 08:30~17:30(부서 사정에 따라 변동 가능)");
});

test("hours are told apart by weekday", () => {
  const saturday = parse("평일 : 월~금 08:30~17:30 (휴게 1시간 포함)\r\n토 : 08:30~13:00, 주 6일 근무");
  assert.deepEqual(shifts(saturday), ["월–금 08:30 – 17:30", "토요일 08:30 – 13:00"]);
  assert.equal(hoursSummary(saturday), "08:30 – 17:30");
  assert.equal(worksSaturdays(saturday), true);
  assert.ok(saturday.shifts.every(isWeekdayShift));
  assert.equal(hoursSummary(parse("평일 : 월/화/목/금 08:30 ~ 17:10\r\n수/토 08:30 ~ 13:10, 주 6일 근무")), "요일마다 달라요");
});

test("hours say more than what they are called, and leave breaks out", () => {
  const hours = parse("주간 상근직. 평일 08:30~17:30, 토요일 08:30~12:30");
  assert.equal(hoursHeadline(hours), "오전 8시 30분부터 오후 5시 30분까지, 토요일에도 일해요");
  assert.equal(hours.text, null);
  assert.deepEqual(shifts(parse("08:40~17:40, 휴게시간 12:00 ~ 13:00")), ["08:40 – 17:40"]);
});

test("shifts are read whichever way they are written", () => {
  for (const text of [
    "평일 : 데이 07:00 ~ 15:00\r\n이브닝  14:30~22:00\r\n나이트 21:30~07:00",
    "3교대 근무(D 07:00~15:00, E 14:30~22:00, N 21:30~07:00)",
    "N) 21:30 ~ 익일 07:00 D) 7:00 ~ 15:00 E) 14:30 ~ 22:00",
  ]) {
    const hours = parse(text);
    assert.deepEqual(shifts(hours), WARD, text);
    assert.equal(hoursSummary(hours), "3교대", text);
    assert.deepEqual(hours.shifts.map(shiftTime), ["day", "evening", "night"]);
    assert.equal(worksNights(hours), true);
  }
});

test("shifts shrink to the ones the title hires for", () => {
  const hours = parse("평일 : D : 07:30~15:30\r\nE : 14:00~22:00\r\nN : 22:00~08:00", { title: "병동 간호사 모집 (N keep근무)" });
  assert.deepEqual(shifts(hours), ["나이트 22:00 – 08:00"]);
  assert.equal(hoursSummary(hours), "나이트 전담");
  assert.equal(hours.isDedicated, true);
  // What is not drawn can still be read.
  assert.equal(hours.text, "D : 07:30~15:30\nE : 14:00~22:00\nN : 22:00~08:00");
});

test("shifts stay all there when the title hires other nurses too", () => {
  const ward = "데이 06:30~15:30 이브닝 14:30~23:30 나이트 22:30~07:30";
  const beside = parse(ward, { title: "간호사 채용 2명, E-keep 간호사 1명" });
  assert.equal(beside.shifts.length, 3);
  assert.equal(hoursHeadline(beside), "3교대 또는 이브닝 전담이에요");
  const only = parse(ward, { title: "E-keep 간호사 1명" });
  assert.deepEqual(shifts(only), ["이브닝 14:30 – 23:30"]);
  assert.equal(hoursHeadline(only), "이브닝 전담이에요");
});

test("shifts are for others than those on regular hours", () => {
  const hours = parse("상근근무 09:00~18:00, 주간근무 07:00~16:00, 오후근무 13:00~22:00, 심야근무 22:00~익일 07:00");
  assert.equal(hoursHeadline(hours), "3교대 또는 상근이에요");
  assert.equal(hours.shifts.length, 4);
  assert.equal(hours.text, null);
});

test("shifts are not all of a posting that has weekday work too", () => {
  const hours = parse("병동 3교대. 수술실 평일 08:00~17:00 및 격주 콜대기, 내시경실 평일 08:30~17:30");
  assert.equal(hoursHeadline(hours), "3교대 또는 상근이에요");
  assert.ok(hours.text!.startsWith("병동 3교대."));
  assert.equal(hoursHeadline(parse("3교대 또는 주근제(부서에 따라 변경 가능)")), "3교대 또는 상근이에요");
  assert.equal(hoursHeadline(parse("", { title: "간호사(병동 3교대/병동 주간근무/나이트 전담) 구인" })), "3교대 등 3가지 근무가 있어요");
});

test("a code that does not fit the time of day is kept", () => {
  const hours = parse("D1 06:00~13:00\nD2 06:00~15:30\nE 09:00~16:00");
  assert.equal(shifts(hours).at(-1), "E 09:00 – 16:00");
  assert.equal(shiftTime(hours.shifts.at(-1)!), "day");
});

test("shifts do not come from hours that contradict the title", () => {
  const hours = parse("평일 : (근무시간) (오전) 9시 00분 ~ (오후) 6시 00분, 주 5일 근무", { title: "병동 3교대 간호사 채용" });
  assert.deepEqual(hours.shifts, []);
  assert.equal(hoursSummary(hours), "3교대");
  assert.equal(hours.text, "09:00 – 18:00");
  assert.equal(hours.isUnclear, true);
});

test("shifts that a posting says it does not have are not its own", () => {
  for (const title of ["교대 없음", "3교대 없는 간호사", "2교대 아님", "교대근무X"]) assert.deepEqual(parseWorkHours("", { title })?.patterns ?? [], [], title);
  assert.equal(hoursSummary(parse("", { title: "3교대 없는 상근 간호사" })), "상근");
  assert.equal(hoursSummary(parse("", { title: "3교대 경력 유무 상관없이 지원" })), "3교대");
});

test("shifts stay words when the posting gives no hours", () => {
  assert.equal(hoursSummary(parse("", { title: "병동 간호사(3교대) 모집" })), "3교대");
  const hours = parse("3교대 근무 가능자");
  assert.deepEqual(hours.shifts, []);
  assert.equal(hoursSummary(hours), "3교대");
  assert.equal(hoursSummary(parse("시간제, 4시간")), null);
});

test("the duties tell the shifts the hours leave out", () => {
  const hours = parse("평일 : (근무시간) (오전) 7시 00분 ~ (오후) 3시 00분, 주 5일 근무", {
    duties: "병동 간호 업무\r\nD - 07:00 ~ 15:00\r\nE - 14:00 ~ 22:00\r\nN - 21:30 ~ 07:30 (휴게시간 1시간)\r\n4대보험",
  });
  assert.deepEqual(shifts(hours), ["데이 07:00 – 15:00", "이브닝 14:00 – 22:00", "나이트 21:30 – 07:30"]);
  assert.equal(hoursSummary(hours), "3교대");
  // Of the duties, only what is about the hours.
  assert.equal(hours.text, "N - 21:30 ~ 07:30 (휴게시간 1시간)");
});

test("the duties tell the Saturdays and the turns the hours leave out", () => {
  const saturdays = parse(NINE_TO_SIX, { duties: "[근무시간]\r\n평일: 09:00~18:00\r\n토요일: 09:00~13:00" });
  assert.deepEqual(shifts(saturdays), ["평일 09:00 – 18:00", "토요일 09:00 – 13:00"]);
  assert.equal(worksSaturdays(saturdays), true);
  const turns = parse(NINE_TO_SIX, { duties: "병동 간호에 관한 사항(3교대 근무)" });
  assert.deepEqual(turns.shifts, []);
  assert.equal(hoursSummary(turns), "3교대");
  assert.equal(turns.isUnclear, true);
});

test("the duties are left alone where they may be about something else", () => {
  for (const duties of [
    "3교대에 지치신 선생님들께 추천해요",
    "3교대 근무는 아니며 콜 발생합니다.",
    "병동 간호사: 3교대, 외래 간호사: 상근",
    "접수 방법: 09:00-17:00 전화, 이메일 접수",
  ]) {
    const hours = parse(NINE_TO_SIX, { duties });
    assert.deepEqual(shifts(hours), ["09:00 – 18:00"], duties);
    assert.equal(hoursSummary(hours), "09:00 – 18:00", duties);
  }
});

test("the duties can have two sets of hours for one shift", () => {
  const hours = parse(NINE_TO_SIX, { duties: "- 근무시간: D : 07:00~16:00\nD: 09:00~18:00\nE : 13:00~22:00\nN: 21:30~익일08:00" });
  assert.deepEqual(shifts(hours), ["데이 07:00 – 16:00", "데이 09:00 – 18:00", "이브닝 13:00 – 22:00", "나이트 21:30 – 08:00"]);
  assert.equal(hoursHeadline(hours), "3교대로 일해요");
  assert.equal(hours.otherwise, null);
});

test("the duties put hours in doubt that are not the same", () => {
  for (const duties of [
    "근무시간 08:30 ~ 17:30 , 주 5일 근무",
    "주5일 근무, 8시40분 - 18시",
    "근무시간은 오전7:00~오후7:00 또는 오전9:00~오후9:00",
    "야간근무 가능자(야간 전담 우대)",
    "직종: 병동 교대 간호사",
    "24시 8일 (한달 8일 근무)",
  ]) {
    const hours = parse(NINE_TO_SIX, { duties: `병동 간호\n${duties}\n4대보험` });
    assert.equal(hours.otherwise, duties, duties);
    assert.equal(isHoursInDoubt(hours), true, duties);
    assert.equal(hoursHeadline(hours), "근무 시간은 확인이 필요해요", duties);
    assert.equal(hoursSummary(hours), "09:00 – 18:00", duties);
  }
});

test("the duties do not put hours in doubt over anything else", () => {
  for (const duties of [
    "근무시간 : 오전 9시 ~ 오후 6시 (휴게시간 12:00~13:00)",
    "접수 시간 08:30~17:30",
    "병원 설명회 : 14:00~17:00",
    "점심시간 13:00~14:00",
    "- 08:30 ~ 17:.30 근무",
    "3교대 근무는 아니며 콜 발생합니다.",
    "야간 수당 별도 지급",
  ]) {
    assert.equal(parse(NINE_TO_SIX, { duties }).otherwise, null, duties);
  }
});

test("the duties fill in what the hours leave open without a doubt", () => {
  const hours = parse("평일 : (근무시간) (오전) 7시 00분 ~ (오후) 3시 00분, 주 5일 근무", {
    title: "3교대 간호사, 나이트 전담 간호사 채용",
    duties: "나이트 전담 간호사(1명: 오후10시~익일 07:30)",
  });
  assert.equal(hours.isUnclear, true);
  assert.equal(hours.otherwise, "나이트 전담 간호사(1명: 오후10시~익일 07:30)");
  assert.equal(isHoursInDoubt(hours), false);
  assert.equal(hoursHeadline(hours), "3교대 또는 나이트 전담이에요");
});

test("the duties neither repeat nor replace hours that could not be drawn", () => {
  const repeated = parse("N간호사: 21:00-익일 08:30\nD/E간호사: D.06:40~16:10, E.13:00~22:00", {
    duties: "D 06:40 ~16:10 E 13:00-22:00(OFF8일)",
  });
  assert.equal(repeated.otherwise, null);
  const text = "N 21:30~07:30\nN keep 21:00~08:00";
  const unread = parse(text, { duties: "D 07:00~16:00\nE 13:00~22:00\nN 21:30~07:30" });
  assert.deepEqual(unread.shifts, []);
  assert.equal(unread.text, text);
});

test("turns can be told with the pay or the licences", () => {
  const typed = (alsoTyped: string) => parseWorkHours("", { alsoTyped });
  assert.equal(hoursSummary(typed("병동 3교대 야간근무 6개 기준으로 표시")!), "3교대");
  assert.equal(hoursSummary(typed("· 3교대 근무 가능자")!), "3교대");
  assert.equal(hoursSummary(typed("2. 간호사(외래) - 상근(1명)\n3. 간호조무사(병동) - 3교대(1명)")!), "상근");
  assert.equal(typed("간호조무사(병동) - 3교대(1명)"), null);
  assert.equal(typed("회사 내규에 따름"), null);
});

test("days off and night shifts are counted when they are given", () => {
  for (const [text, offs, nights] of [
    ["월 9개 OFF, 나이트 5개", "9", "5"],
    ["3교대(N3, OFF10)", "10", "3"],
    ["신규 N-7, E-7 기준", null, "7"],
    ["OFF 8일 / Night 4일", "8", "4"],
    ["off : 8~9일", "8~9", null],
    // The first number is the nights'.
    ["night / off : 7개 / 10개", "10", "7"],
    // Times and extra pay count nothing.
    ["N 22:00~08:00, 나이트 1개당 9만원", null, null],
  ] as const) {
    const hours = parse(`D 08:00~16:00, ${text}`);
    assert.deepEqual([hours.monthlyOffs, hours.monthlyNights], [offs, nights], text);
  }
});

test("the employer's words are cut to the lines that say more than the shifts", () => {
  const hours = parse("3교대 근무\r\nD : 07:00~15:00\r\nE : 14:00~22:00\r\nN : 21:30~07:30\r\n월 9개 OFF\r\n공휴일 근무 시 휴일수당 지급");
  assert.equal(hours.shifts.length, 3);
  assert.equal(hours.monthlyOffs, "9");
  assert.equal(hours.text, "공휴일 근무 시 휴일수당 지급");

  // Breaks are not drawn.
  const breaks = parse("D 07:00~16:00\r\nE 14:00~23:00\r\n(휴게시간)\r\nD 12:00~13:00\r\nE 18:00~19:00");
  assert.deepEqual(shifts(breaks), ["데이 07:00 – 16:00", "이브닝 14:00 – 23:00"]);
  assert.equal(breaks.text, "(휴게시간)\nD 12:00~13:00\nE 18:00~19:00");
});

test("the employer's words are left out when the answer says the same", () => {
  assert.equal(parse("3교대 근무").text, null);
  assert.equal(parse("주 5일, 통상근무").text, null);
  assert.equal(parse("3교대 근무 가능자").text, "3교대 근무 가능자");
});

test("the employer's words answer for part-time work and for nights", () => {
  const partTime = parse("단시간(6H). 휴게시간 포함, 근무시간 4시간 30분. 상근 08:30~17:30");
  assert.equal(hoursSummary(partTime), null);
  assert.equal(hoursHeadline(partTime), "공고에 이렇게 적혀 있어요");
  assert.ok(partTime.text!.startsWith("단시간(6H)"));

  const text = "주간 근무 : 9:00~18:00\n야간 1 : 18:00~07:00\n야간 2 : 20:00~09:00";
  assert.equal(hoursHeadline(parse(text)), "공고에 이렇게 적혀 있어요");
  assert.equal(parse(text).text, text);
  assert.equal(hoursHeadline(parse("주간 근무(월~토), 야간 근무 없음")), "주간으로 일해요");
  assert.equal(hoursHeadline(parse("주간 상근직, CALL 근무")), "상근으로 일해요");
});

test("the employer's words tell the days that nothing else does", () => {
  assert.ok(parse("S 09:00~17:30\nEN (이브나이트) 17:30~익일 08:00 (주3일), 주 5일 근무").text!.includes("(주3일)"));
  assert.equal(parse("주 40시간, 월~금 통상근무").text, "주 40시간, 월~금 통상근무");
  const text = "08:30~17:30\nD 07:00~15:00";
  assert.deepEqual(parse(text).shifts, []);
  assert.equal(parse(text).text, text);
});

test("the answer is said in a sentence", () => {
  for (const [text, headline, title] of [
    ["D 07:00~15:00, E 14:30~22:00, N 21:30~07:00", "데이·이브닝·나이트 3교대예요", ""],
    ["3교대 근무", "3교대로 일해요", ""],
    ["22:00~08:00", "나이트 전담이에요", "간호사 모집(N keep)"],
    ["09:00~18:00", "오전 9시부터 오후 6시까지 일해요", ""],
    ["월~금 08:30~17:30, 토 08:30~13:00", "오전 8시 30분부터 오후 5시 30분까지, 토요일에도 일해요", ""],
    ["월/화/목/금 08:30~17:10, 수/토 08:30~13:10", "요일마다 근무 시간이 달라요", ""],
    ["시간제, 4시간", "공고에 이렇게 적혀 있어요", ""],
    ["주 5일, 주 40시간", "주 5일, 주 40시간 일해요", ""],
  ] as const) {
    assert.equal(hoursHeadline(parse(text, { title })), headline, text);
  }
});

test("nothing is read from nothing", () => {
  assert.equal(parseWorkHours(""), null);
  assert.equal(parseWorkHours(" - "), null);
});

test("times are said the way people say them", () => {
  assert.equal(spokenTime(7 * 60), "오전 7시");
  assert.equal(spokenTime(12 * 60), "낮 12시");
  assert.equal(spokenTime(22 * 60 + 30), "오후 10시 30분");
  assert.equal(spokenTime(24 * 60), "밤 12시");
  assert.equal(clockTime(24 * 60), "24:00");
  assert.equal(clockTime(32 * 60), "08:00");
});
