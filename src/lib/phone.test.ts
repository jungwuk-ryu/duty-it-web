import assert from "node:assert/strict";
import { test } from "node:test";
import { dialable, hideMobileNumbers, lacksAreaCode, phoneText } from "./phone";

test("only a phone number is dialed", () => {
  assert.equal(dialable("02-000-0000"), "020000000");
  assert.equal(dialable("+82 2-000-0000"), "+8220000000");
  for (const text of ["문의: 담당자", "123", "02+1234567"]) assert.equal(dialable(text), null);
});

test("a local number is known by its missing area code", () => {
  // Calling the last would reach another line, 1372.
  for (const local of ["2000-0000", "200-0000", "1372-0000"]) assert.equal(lacksAreaCode(local), true, local);
  for (const whole of ["02-200-0000", "010-2000-0000", "070-2000-0000", "+82 2-200-0000", "1544-0000", "1666-0000", "1800-0000", "문의: 담당자"]) {
    assert.equal(lacksAreaCode(whole), false, whole);
  }
});

test("zeros that stand for no area code are left out", () => {
  assert.equal(phoneText("0000-1544-0000"), "1544-0000");
  assert.equal(phoneText(" 02-200-0000 "), "02-200-0000");
  for (const nothing of ["", "--", " - "]) assert.equal(phoneText(nothing), null);
});

test("mobile numbers are hidden from a text, the numbers of a place are not", () => {
  assert.equal(hideMobileNumbers("담당 010-0000-0000, 010.0000.0000 또는 01000000000 (대표 02-000-0000)"), "담당 [휴대전화], [휴대전화] 또는 [휴대전화] (대표 02-000-0000)");
  for (const number of ["010 - 0000 - 0000", "010 – 0000 – 0000", "010 - 0000 -0000", "+82 10-0000-0000", "82-010-0000-0000", "(010)0000-0000", "011-000-0000"]) {
    assert.match(hideMobileNumbers(`문의 ${number}/${number}`), /^문의 \(?\[휴대전화\]\/\(?\[휴대전화\]$/, number);
  }
  for (const kept of ["접수번호 20101234567890", "2010-1234", "1577-0000", "02-6010-1234-5678", "2027. 1. 10. 1000~1200"]) assert.equal(hideMobileNumbers(kept), kept);
});
