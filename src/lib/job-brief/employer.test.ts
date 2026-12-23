import assert from "node:assert/strict";
import { test } from "node:test";
import { employeeCount, homepage, nameInitial, plainName } from "./employer";

test("a company's name drops the legal form before it", () => {
  assert.equal(plainName("(주)한빛"), "한빛");
  assert.equal(plainName("㈜ 한빛"), "한빛");
  assert.equal(plainName("주식회사 한빛메디컬"), "한빛메디컬");
  assert.equal(plainName("의료법인 (재)새빛의료재단"), "새빛의료재단");
  assert.equal(plainName(" 서울대학교병원 "), "서울대학교병원");
  // A name that is nothing but a legal form keeps it.
  assert.equal(plainName("주식회사"), "주식회사");
});

test("a company's mark is its first letter or digit", () => {
  assert.equal(nameInitial("(주)한빛"), "한");
  assert.equal(nameInitial("주식회사 icu케어"), "I");
  assert.equal(nameInitial('"365" 의원'), "3");
  assert.equal(nameInitial("(주)"), "주");
  assert.equal(nameInitial("---"), "?");
  assert.equal(nameInitial(""), "?");
});

test("an impossible number of employees is left out", () => {
  assert.equal(employeeCount({ totPsncnt: 1520 }), 1520);
  for (const totPsncnt of [null, 0, -3, 12_001]) assert.equal(employeeCount({ totPsncnt }), null);
});

test("a homepage opens over https when its scheme is missing, and reads without it", () => {
  assert.deepEqual(homepage("www.hanbit.co.kr"), { url: "https://www.hanbit.co.kr/", label: "hanbit.co.kr" });
  assert.deepEqual(homepage("http://hanbit.or.kr/"), { url: "http://hanbit.or.kr/", label: "hanbit.or.kr" });
  assert.deepEqual(homepage("https://hanbit.co.kr/recruit"), { url: "https://hanbit.co.kr/recruit", label: "hanbit.co.kr/recruit" });
  for (const nothing of ["", "없음", "홈페이지 준비 중", "localhost", "javascript:alert(1)", "https://user:pw@hanbit.co.kr"]) {
    assert.equal(homepage(nothing), null, nothing);
  }
});
