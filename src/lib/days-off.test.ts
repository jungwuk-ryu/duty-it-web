import assert from "node:assert/strict";
import { test } from "node:test";
import { askToMeet, freeText } from "./days-off";

const day = (date: string, freeFromMinute: number | null = null, partial = false) => ({ date, freeFromMinute, partial });

test("says how much of a day is free", () => {
  assert.equal(freeText(day("2027-01-08")), "하루 종일");
  assert.equal(freeText(day("2027-01-08", 840)), "14:00부터");
  assert.equal(freeText(day("2027-01-08", null, true)), "하루 중 일부");
  assert.equal(freeText(day("2027-01-08", 1440)), "자는 날");
});

test("asks about the days that were picked", () => {
  assert.equal(askToMeet([]), "");
  assert.equal(askToMeet([day("2027-01-08")]), "1월 8일(금)에 볼래?");
  assert.equal(askToMeet([day("2027-01-08", 840)]), "1월 8일(금) 14:00부터 볼래?");
  assert.equal(askToMeet([day("2027-01-08"), day("2027-01-16")]), "1월 8일(금), 1월 16일(토) 중에 언제 볼래?");
  assert.equal(askToMeet([day("2027-01-08"), day("2027-01-12", 840)]), "1월 8일(금), 1월 12일(화, 14:00부터) 중에 언제 볼래?");
});
