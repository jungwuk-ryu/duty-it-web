import assert from "node:assert/strict";
import { test } from "node:test";
import { fitText, wrapText } from "./share-text";

test("lines break between words and come out about as long as each other", () => {
  assert.deepEqual(wrapText("간호사 채용", { width: 17, most: 2 }), ["간호사 채용"]);
  assert.deepEqual(wrapText("[상계백병원] 2027학년도 간호국 정규직(신입) 간호사 채용 공고", { width: 17, most: 2, spacing: -0.035 }), ["[상계백병원] 2027학년도 간호국", "정규직(신입) 간호사 채용 공고"]);
  assert.deepEqual(wrapText("간호사 채용·대외활동·봉사를 한곳에서", { width: 12.5, most: 2 }), ["간호사 채용·대외활동·봉사를", "한곳에서"]);
  assert.deepEqual(wrapText("한 해의 끝, 나에게 쓰는 편지 참여 모집", { width: 13, most: 3 }), ["한 해의 끝, 나에게", "쓰는 편지 참여 모집"]);
  // Evening them out does not cut a word.
  assert.deepEqual(
    wrapText("한국호스피스·완화의료학회 2026년 정기총회 및 동계학술대회", { width: 11.7, most: 3, spacing: -0.035 }),
    ["한국호스피스·완화의료학회", "2026년 정기총회 및", "동계학술대회"],
  );
});

test("what does not fit ends in an ellipsis, and only a word longer than a line is cut", () => {
  const lines = wrapText("2027년 상반기 신규 간호사 공개채용 및 경력 간호사 수시 채용 통합 안내 공고", { width: 12, most: 2 });
  assert.equal(lines.length, 2);
  assert.match(lines[1], /[^ ]…$/);
  assert.deepEqual(wrapText("가나다라마바사아자차카타파하", { width: 8.7, most: 2 }), ["가나다라마바사아자차", "카타파하"]);
});

test("a long text gets smaller before it is cut", () => {
  const fit = (text: string) => fitText(text, { width: 1072, most: 2, sizes: [68, 60, 54], spacing: -0.035 });
  assert.equal(fit("간호사 채용").size, 68);
  assert.deepEqual(fit("[간호드림재가복지센터] 예천군 의료·요양 통합돌봄 방문간호 사업 방문간호사 채용 공고"), {
    size: 60, lines: ["[간호드림재가복지센터] 예천군 의료·요양", "통합돌봄 방문간호 사업 방문간호사 채용 공고"],
  });
  const long = fit("간호사 채용 공고 ".repeat(12));
  assert.equal(long.size, 54);
  assert.match(long.lines[1], /…$/);
});
