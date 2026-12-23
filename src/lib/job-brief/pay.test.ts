import assert from "node:assert/strict";
import { test } from "node:test";
import { isPayNamedIn, parsePay, payAmount, payConverted, payExact, payOtherwise } from "./pay";

// Ported from the DuIt app's job_pay_test.dart, so both read a posting alike.
test("pay is shown short, with what it comes to by the year or month", () => {
  const monthly = parsePay("월급2,800,000원 이상 ~ 3,200,000원 이하,")!;
  assert.equal(monthly.period, "month");
  assert.equal(payAmount(monthly), "280~320만원");
  assert.equal(payConverted(monthly), "1년이면 3,360~3,840만원");
  assert.equal(payExact(monthly), null);
  assert.equal(monthly.text, null);

  const yearly = parsePay("연봉37,000,000원 이상,")!;
  assert.equal(payAmount(yearly), "3,700만원 이상");
  assert.equal(payConverted(yearly), "한 달이면 약 308만원 이상");
});

test("one amount is named once, and a rounded one keeps the exact won", () => {
  assert.equal(payAmount(parsePay("월급2,500,000원 이상 ~ 2,500,000원 이하,")!), "250만원");
  const pay = parsePay("월급2,356,880원 이상 ~ 2,356,880원 이하,")!;
  assert.equal(payAmount(pay), "약 235만원");
  assert.equal(payExact(pay), "2,356,880원");
});

test("hourly or daily pay is not turned into months", () => {
  const hourly = parsePay("시급35,000원 이상,")!;
  assert.equal(payAmount(hourly), "35,000원 이상");
  assert.equal(payConverted(hourly), null);
  assert.equal(payExact(hourly), null);
  const daily = parsePay("일급90,000원 이상 ~ 120,000원 이하,")!;
  assert.equal(payAmount(daily), "9~12만원");
  assert.equal(payConverted(daily), null);
});

test("a bonus, a later change and tax are noted", () => {
  const pay = parsePay("연봉38,000,000원 이상 ~ 40,000,000원 이하, 상여금 : 110(미 포함) , 면접 후 재조정 가능")!;
  assert.equal(payAmount(pay), "3,800~4,000만원");
  assert.equal(pay.bonus, "110%");
  assert.equal(pay.isNegotiable, true);
  assert.equal(pay.text, null);
  assert.equal(parsePay("월 3,480,000원(세전)")!.isBeforeTax, true);
});

test("pay is read out of free text, which is then kept", () => {
  const text = "4,700만원~ (경력에 따른 추가, 월 N 6개 기준)";
  const pay = parsePay(text)!;
  assert.equal(pay.period, "year");
  assert.equal(payAmount(pay), "4,700만원 이상");
  assert.equal(pay.text, text);
  assert.equal(payAmount(parsePay("230만원/월")!), "230만원");
  assert.equal(parsePay("연봉 1억 2,000만원"), null);
});

test("pay is in doubt where the text names another amount", () => {
  for (const [field, duties] of [
    ["월급2,250,000원 이상,", "급여: 월300만원 이상"],
    ["월급3,100,000원 이상,", "D/E 간호사 :260만원 (E3 포함)"],
    ["시급10,320원 이상,", "급여 :270만원 이상"],
    ["월급2,150,000원 이상,", "간호사: 2,356,880원(월급)"],
    ["연봉40,000,000원 이상,", "3교대 - 연봉 4,200만원"],
    ["월급3,300,000원 이상 ~ 3,500,000원 이하,", "급여 조건: 월 320~350만원"],
  ]) {
    assert.equal(payOtherwise(parsePay(field), duties), duties, field);
  }
});

test("pay is not in doubt over the same amount or over extras", () => {
  for (const [field, duties] of [
    ["월급3,000,000원 이상,", "급여 : 월 300만원"],
    ["월급3,000,000원 이상,", "연봉 3,600만원"],
    ["연봉36,000,000원 이상,", "월급 300만원"],
    ["월급2,356,880원 이상,", "급여 : 월 236만원"],
    ["월급2,800,000원 이상 ~ 3,200,000원 이하,", "급여 : 월 300만원"],
    ["월급3,000,000원 이상,", "수습기간 급여 270만원"],
    ["월급3,000,000원 이상,", "상여금 연 200만원, 퇴직급여 별도"],
    ["월급3,000,000원 이상,", "간호조무사 : 250만원"],
    ["월급3,000,000원 이상,", "급여일 : 매월 10일"],
    ["월급3,000,000원 이상,", "급여수당 : 야간 1회 5만원"],
  ]) {
    assert.equal(payOtherwise(parsePay(field), duties), null, `${field} / ${duties}`);
  }
});

test("named pay is told from pay that is not", () => {
  assert.equal(isPayNamedIn("신규간호사 연 4,000~5,000만원"), true);
  assert.equal(isPayNamedIn("신입 예상 연봉 45,000,000"), true);
  for (const text of ["나이트 수당 1개당 9만원", "일반직 6급", "회사 내규에 따름"]) assert.equal(isPayNamedIn(text), false, text);
});

test("pay is not guessed at", () => {
  for (const text of [
    "", "회사 내규에 따름", "면접 후 결정", "나이트 수당 1개당 9만원", "신규간호사 연 4,000~5,000만원",
    "간호직 연 3,275만원 + α수준, 보건직 연 3,051만원 + α수준",
    // Too little or too much for its period.
    "연봉 380,000원", "월급 35,000,000원 이상 ~ 40,000,000원 이하",
  ]) {
    assert.equal(parsePay(text), null, text);
  }
});
