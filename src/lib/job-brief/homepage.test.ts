import assert from "node:assert/strict";
import { test } from "node:test";
import { homepage } from "./homepage";

test("a homepage opens over https when its scheme is missing, and reads without it", () => {
  assert.deepEqual(homepage("www.hanbit.co.kr"), { url: "https://www.hanbit.co.kr/", label: "hanbit.co.kr" });
  assert.deepEqual(homepage("http://hanbit.or.kr/"), { url: "http://hanbit.or.kr/", label: "hanbit.or.kr" });
  assert.deepEqual(homepage("https://hanbit.co.kr/recruit"), { url: "https://hanbit.co.kr/recruit", label: "hanbit.co.kr/recruit" });
  for (const nothing of ["", "없음", "홈페이지 준비 중", "localhost", "javascript:alert(1)", "https://user:pw@hanbit.co.kr"]) {
    assert.equal(homepage(nothing), null, nothing);
  }
});

test("a Hangul address reads as Hangul, and one that could pass for another stays encoded", () => {
  const hangul = { url: "https://www.xn--bj0bj06e.kr/", label: "한글.kr" };
  assert.deepEqual(homepage("www.한글.kr"), hangul);
  assert.deepEqual(homepage("https://www.xn--bj0bj06e.kr"), hangul);
  // The second letter is a Cyrillic one.
  const lookalike = new URL("https://h\u0430nbit.co.kr");
  assert.equal(homepage(lookalike.href)?.label, lookalike.hostname);
});
