import assert from "node:assert/strict";
import { test } from "node:test";
import { eventsThatFit, fillOfficeWeeks, fitRoster, groupByDay, parseRoster, type Roster, type RosterEvent } from "./roster";

const at = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
const on = (days: string | string[], start?: string, end?: string): RosterEvent => ({
  id: 1, title: "간호 술기 교육", type: "교육", host: "듀잇병원", days: [days].flat(), isLong: false,
  start: start ? at(start) : null, end: end ? at(end) : null, time: null, deadline: null, badge: { text: "모집 중", tone: "open" }, isOpen: true,
});
const fit = (event: RosterEvent, roster: Roster) => { const result = fitRoster(event, roster); return result && [result.fits, result.text]; };

test("an event is held against the shift of its day", () => {
  const afternoon = on("2027-01-15", "13:00", "17:00");
  assert.deepEqual(fit(afternoon, { "2027-01-15": "off" }), [true, "오프예요"]);
  assert.deepEqual(fit(afternoon, { "2027-01-15": "day" }), [false, "데이 근무와 겹쳐요"]);
  assert.deepEqual(fit(afternoon, { "2027-01-15": "office" }), [false, "상근 근무와 겹쳐요"]);
  assert.deepEqual(fit(afternoon, { "2027-01-15": "night" }), [true, "끝나고 5시간 뒤 나이트 출근이에요"]);
  assert.deepEqual(fit(on("2027-01-15", "18:00", "20:00"), { "2027-01-15": "day" }), [true, "데이 퇴근 3시간 뒤 시작해요"]);
  assert.deepEqual(fit(on("2027-01-15", "10:00", "14:00"), { "2027-01-15": "evening" }), [true, "끝나면 바로 이브닝 출근이에요"]);
  // Nothing is said of a day left blank.
  assert.equal(fit(afternoon, { "2027-01-14": "off" }), null);
});

test("the night before counts", () => {
  const roster: Roster = { "2027-01-14": "night", "2027-01-15": "off" };
  assert.deepEqual(fit(on("2027-01-15", "09:00", "12:00"), roster), [true, "나이트 퇴근 1시간 뒤 시작해요"]);
  assert.deepEqual(fit(on("2027-01-15", "07:30", "12:00"), roster), [false, "전날 나이트와 겹쳐요"]);
  // Between two nights the hours are free, but for sleeping.
  assert.deepEqual(fit(on("2027-01-15", "13:00", "17:00"), { ...roster, "2027-01-15": "night" }), [null, "나이트 사이라 쉴 시간을 따져 보세요"]);
});

test("what is not known is not called free", () => {
  assert.deepEqual(fit(on("2027-01-15"), { "2027-01-15": "off" }), [true, "오프예요"]);
  assert.deepEqual(fit(on("2027-01-15"), { "2027-01-15": "day" }), [null, "시간을 확인해 보세요"]);
  assert.deepEqual(fit(on("2027-01-15", "10:00"), { "2027-01-15": "evening" }), [null, "끝나는 시각을 확인해 보세요"]);
});

test("an event of several days takes all of them off", () => {
  const days = ["2027-01-15", "2027-01-16", "2027-01-17"];
  assert.deepEqual(fit(on(days), { "2027-01-15": "off", "2027-01-16": "off", "2027-01-17": "off" }), [true, "3일 모두 오프예요"]);
  assert.deepEqual(fit(on(days), { "2027-01-15": "off", "2027-01-16": "day" }), [false, "3일 중 1일이 근무예요"]);
  assert.deepEqual(fit(on(days), { "2027-01-15": "day", "2027-01-16": "night", "2027-01-17": "day" }), [false, "3일 모두 근무예요"]);
  assert.equal(fit(on(days), { "2027-01-15": "off" }), null);
  assert.equal(fit({ ...on("2027-03-02"), isLong: true }, { "2027-03-02": "off" }), null);
});

test("those that fit come in order, without the ones that no longer take anyone", () => {
  const events = [
    { ...on("2027-01-16", "13:00", "15:00"), id: 1 }, { ...on("2027-01-16", "09:00", "12:00"), id: 2 },
    { ...on("2027-01-15", "09:00", "12:00"), id: 3 }, { ...on("2027-01-16", "09:00", "12:00"), id: 4, isOpen: false },
    { ...on("2027-01-14", "19:00", "21:00"), id: 5, isOpen: null },
  ];
  const roster: Roster = { "2027-01-14": "day", "2027-01-15": "day", "2027-01-16": "off" };
  assert.deepEqual(eventsThatFit(events, roster).map(({ event }) => event.id), [5, 2, 1]);
});

test("a day has what starts on it, what goes on, and what closes", () => {
  const camp = { ...on(["2027-01-15", "2027-01-16"]), id: 1, deadline: "2027-01-10" };
  const closed = { ...on("2027-01-16", "09:00", "12:00"), id: 2, deadline: "2027-01-10", isOpen: false };
  const days = groupByDay([camp, closed]);
  const ids = (day: string) => Object.values(days.get(day) ?? {}).map((events) => events.map(({ id }) => id));
  assert.deepEqual(ids("2027-01-15"), [[1], [], []]);
  assert.deepEqual(ids("2027-01-16"), [[2], [1], []]);
  assert.deepEqual(ids("2027-01-10"), [[], [], [1]]);
});

test("a kept roster is read with care", () => {
  const kept = JSON.stringify({ "2026-12-20": "day", "2026-12-23": "night", "2026-12-24": "off", "2026-12-25": "party", nonsense: "day" });
  assert.deepEqual(parseRoster(kept, "2026-12-24"), { "2026-12-23": "night", "2026-12-24": "off" });
  for (const broken of ["", "null", "[1]", "{", "3"]) assert.deepEqual(parseRoster(broken, "2026-12-24"), {}, broken);
  assert.deepEqual(fillOfficeWeeks("2026-12-25", 3), { "2026-12-25": "office", "2026-12-26": "off", "2026-12-27": "off" });
});
