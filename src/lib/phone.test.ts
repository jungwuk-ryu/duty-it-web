import assert from "node:assert/strict";
import { test } from "node:test";
import { dialable, lacksAreaCode, phoneText } from "./phone";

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
