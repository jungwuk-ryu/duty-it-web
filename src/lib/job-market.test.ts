import assert from "node:assert/strict";
import { test } from "node:test";
import { readJobBrief } from "./job-brief/brief";
import { listEmployers } from "./job-employers";
import { byDeadline, byNewest, comparePay, getSharedArea, getShiftKinds, inManwon, isPartTime, jobsOfEmployer, monthlyFloor, openJobs, similarJobs, spreadOf, summarizeJobs, toMarketJob, type MarketJob } from "./job-market";
import { findJobType, JOB_TYPES, offersDormitory } from "./job-types";
import { JobPostingSchema } from "./schemas/job";

const now = new Date("2026-12-24T03:00:00Z");
let nextId = 1;

function posting(fields: Record<string, unknown> = {}, company: Record<string, unknown> = {}): MarketJob {
  const id = nextId++;
  const job = JobPostingSchema.parse({
    id, isActive: true, sourceType: "WORK24", company: { id: 1_000 + id, corpNm: "듀잇병원", ...company }, jobsNm: "간호사",
    wantedTitle: "간호사 모집", receiptCloseDt: "채용시까지", workRegion: "(52709) 경상남도 진주시 듀잇로 1", enterTpNm: "관계없음",
    postedAt: "2026-12-20T00:00:00", ...fields,
  });
  return toMarketJob(job, readJobBrief(job, now));
}

const slugs = (job: MarketJob) => JOB_TYPES.filter((type) => type.matches(job)).map(({ slug }) => slug);

test("shifts are told apart by pattern, and by the clock where there is none", () => {
  const kinds = (workdayWorkhrCont: string, wantedTitle = "간호사 모집") => getShiftKinds(posting({ workdayWorkhrCont, wantedTitle }).brief);
  assert.deepEqual(kinds("3교대"), ["three"]);
  assert.deepEqual(kinds("", "병동 나이트 전담 간호사"), ["night"]);
  assert.deepEqual(kinds("데이 07:00~15:30, 이브닝 14:30~23:00"), ["dayEvening"]);
  assert.deepEqual(kinds("평일 : 09:00 ~ 18:00, 주 5일 근무"), ["daytime"]);
  // A clinic with hours of its own for some days, and one that is open late on Thursdays.
  assert.deepEqual(kinds("월,화,목,금 08:30~17:10 / 수,토 08:30~13:10"), ["daytime"]);
  assert.deepEqual(kinds("월,화,수,금 10:00~18:30 / 목 14:00~20:30 / 토 10:00~14:30"), ["daytime"]);
  assert.deepEqual(kinds("07:00~16:00, 13:00~22:00"), ["dayEvening"]);
  assert.deepEqual(kinds("18:00~20:00"), ["other"]);
  assert.deepEqual(kinds(""), []);
});

test("a posting is found under each kind of shift it hires for", () => {
  const both = posting({ wantedTitle: "병동 간호사 모집(D/E전담 1명, N전담 1명)" });
  const wards = posting({ wantedTitle: "요양병원 간호사 모집(3교대, N전담)" });
  assert.deepEqual([both, wards].map(({ brief }) => getShiftKinds(brief)), [["dayEvening", "night"], ["three", "night"]]);
  assert.deepEqual([both, wards].map((job) => slugs(job).filter((slug) => ["three-shifts", "day-evening", "night"].includes(slug))), [["night", "day-evening"], ["three-shifts", "night"]]);
  const { shiftKnown, shifts } = summarizeJobs([both, wards], now);
  assert.deepEqual([shiftKnown, shifts[0]], [2, { key: "night", count: 2 }]);
});

test("only full-time pay that says one thing is set side by side", () => {
  const floor = (salTpNm: string, more: Record<string, unknown> = {}) => monthlyFloor(posting({ salTpNm, ...more }).brief);
  assert.equal(floor("월급2,800,000원 이상"), 2_800_000);
  assert.equal(floor("연봉36,000,000원 이상"), 3_000_000);
  assert.equal(floor("시급15,000원 이상"), null);
  assert.equal(floor("월급2,400,000원 이상", { jobCont: "급여 : 월 320만원" }), null);
  assert.equal(floor("월급1,700,000원 이상", { empTpNm: "기간의 정함이 없는 근로계약/ 시간(선택)제" }), null);
  assert.ok(isPartTime(posting({ empTpNm: "기간의 정함이 없는 근로계약/ 시간(선택)제" }).brief));
  assert.equal(inManwon(2_834_000), "283.4만원");
  assert.equal(inManwon(3_000_000), "300만원");
});

test("a middle is given only for enough postings", () => {
  assert.equal(spreadOf([1, 2, 3, null]), null);
  const spread = spreadOf([10, 1, 2, 3, 4, 5, 6, 7, 8, 9, null, 11])!;
  assert.deepEqual([spread.low, spread.middle, spread.high, spread.values.length], [3.5, 6, 8.5, 11]);
});

test("pay is compared with the same kind of employer, near by if there are enough", () => {
  const pay = (won: number) => ({ salTpNm: `월급${won.toLocaleString("ko-KR")}원 이상` });
  const near = Array.from({ length: 10 }, (_, index) => posting(pay(2_500_000 + index * 100_000)));
  const far = Array.from({ length: 10 }, () => posting({ ...pay(4_000_000), workRegion: "서울특별시 중구 듀잇로 1" }));
  const care = posting(pay(9_000_000), { corpNm: "듀잇요양병원" });
  const target = posting(pay(3_000_000));
  const comparison = comparePay([...near, ...far, care, target], target)!;
  assert.equal(comparison.scope, "경남 병원·의원");
  assert.deepEqual([comparison.own, comparison.middle, comparison.values.length], [3_000_000, 2_950_000, 10]);
  assert.equal(comparePay([...near.slice(0, 5), ...far, target], target)!.scope, "전국 병원·의원");
  assert.equal(comparePay([...near.slice(0, 5), target], target), null);
  assert.equal(comparePay(near, posting()), null);
});

test("similar postings are of other employers in the region, the closest first", () => {
  const target = posting({ workdayWorkhrCont: "3교대" }, { id: 7 });
  const twin = posting({ workdayWorkhrCont: "3교대" });
  const elsewhere = posting({ workdayWorkhrCont: "3교대", workRegion: "경상남도 창원시 듀잇로 1" });
  const other = posting({ workRegion: "경상남도 창원시 듀잇로 1" }, { corpNm: "듀잇요양원" });
  const own = posting({}, { id: 7 });
  const jobs = [other, elsewhere, own, posting({ workRegion: "서울특별시 중구 듀잇로 1" }), target, twin];
  assert.deepEqual(similarJobs(jobs, target, 5).map(({ job }) => job.id), [twin.job.id, elsewhere.job.id, other.job.id]);
  assert.equal(similarJobs(jobs, target, 1).length, 1);
  assert.deepEqual(jobsOfEmployer(jobs, target), [own]);
  assert.deepEqual(listEmployers(jobs).map(({ id, jobs: { length } }) => [id, length]), [[7, 2]]);
});

test("lists sort by posting day or by the nearest deadline", () => {
  const old = posting({ postedAt: "2026-11-01T00:00:00", receiptCloseDt: "20261225" });
  const fresh = posting({ postedAt: "2026-12-23T00:00:00", receiptCloseDt: "20270131" });
  const open = posting({ postedAt: "2026-12-24T00:00:00" });
  assert.deepEqual(byNewest([old, fresh, open]), [open, fresh, old]);
  assert.deepEqual(byDeadline([open, fresh, old]), [old, fresh, open]);
  assert.deepEqual(openJobs({ jobs: [old, fresh, open], readAt: now }, new Date("2026-12-26T03:00:00Z")), [fresh, open]);
});

test("a summary counts out of those that say", () => {
  const summary = summarizeJobs([
    posting({ workdayWorkhrCont: "3교대", receiptCloseDt: "20261231", empTpNm: "기간의 정함이 없는 근로계약" }),
    posting({ enterTpNm: "경력 (최소3년) 필수", workRegion: "경상남도 창원시 듀잇로 1" }),
    posting({ enterTpNm: "", workRegion: "서울, 부산" }),
  ], now);
  assert.deepEqual([summary.total, summary.careerKnown, summary.newcomers], [3, 2, 1]);
  assert.deepEqual([summary.shiftKnown, summary.shifts, summary.nights], [1, [{ key: "three", count: 1 }], 1]);
  assert.deepEqual([summary.contractKnown, summary.regular, summary.soon, summary.pay], [1, 1, 1, null]);
  assert.deepEqual(summary.regions.map(({ key, count }) => [key, count]), [["gyeongnam", 2], ["seoul", 1], ["busan", 1]]);
  assert.deepEqual(summary.districts.map(({ key }) => key).sort(), ["진주시", "창원시"]);
});

test("days are counted from when a page is drawn, not from when a posting was read", () => {
  const job = posting({ receiptCloseDt: "20270101" });
  const later = (day: string) => summarizeJobs([job], new Date(`${day}T03:00:00Z`)).soon;
  assert.deepEqual([later("2026-12-24"), later("2026-12-25"), later("2027-01-01"), later("2027-01-02")], [0, 1, 1, 0]);
});

test("an employer is placed as closely as all its postings agree", () => {
  const at = (...regions: string[]) => getSharedArea(regions.map((workRegion) => posting({ workRegion })));
  assert.equal(at("(48094) 부산광역시 해운대구 듀잇로 1", "(48100) 부산광역시 해운대구 듀잇로 2"), "부산 해운대구");
  assert.equal(at("(48094) 부산광역시 해운대구 듀잇로 1", "(46500) 부산광역시 북구 듀잇로 3"), "부산");
  assert.equal(at("(48094) 부산광역시 해운대구 듀잇로 1", "(07640) 서울특별시 강서구 듀잇로 4"), null);
  assert.equal(at(), null);
});

test("job types go by the title and the department, not by every ward a text mentions", () => {
  assert.deepEqual(slugs(posting({ wantedTitle: "수술실 전담 간호사", jobCont: "응급실과 협력" })), ["newcomers", "operating-room"]);
  assert.deepEqual(slugs(posting({ wantedTitle: "나이트 전담 간호사", enterTpNm: "경력 (최소1년) 필수" }, { corpNm: "듀잇요양병원" })), ["night", "care-hospitals"]);
  assert.deepEqual(slugs(posting({ wantedTitle: "1급 응급구조사·간호사", enterTpNm: "", sourceType: "ALIO" })), ["public"]);
  assert.ok(slugs(posting({ wantedTitle: "방문간호사 모집" }, { corpNm: "듀잇재가센터" })).includes("home-visit"));
  assert.equal(findJobType("icu")?.label, "중환자실");
  assert.equal(findJobType("nothing"), null);
  assert.equal(new Set(JOB_TYPES.map(({ slug }) => slug)).size, JOB_TYPES.length);
});

test("a posting that may be long over comes last and is not suggested", () => {
  const old = posting({ wantedTitle: "2013년 신규간호사 모집공고", postedAt: "2026-12-23T00:00:00" });
  const fresh = posting({ postedAt: "2026-12-01T00:00:00" });
  assert.deepEqual([old.brief.mayBeOver, fresh.brief.mayBeOver], [true, false]);
  assert.deepEqual(byNewest([old, fresh]), [fresh, old]);
  assert.deepEqual(byDeadline([old, fresh]), [fresh, old]);
  assert.deepEqual(similarJobs([old, fresh], posting(), 5), [fresh]);
  assert.ok(!slugs(posting({ certificate: "2024년 졸업예정자" })).includes("graduating"));
  assert.ok(slugs(posting({ certificate: "2027년 2월 졸업예정자" })).includes("graduating"));
});

test("a posting that says it has no dormitory is not counted", () => {
  assert.ok(offersDormitory(posting({ jobCont: "기숙사 제공" })));
  assert.ok(offersDormitory(posting({ etcWelfare: "기숙사" })));
  // What is denied beside it is another thing.
  for (const jobCont of ["기숙사 제공, 나이 제한 없음", "기숙사(1인 1실, 인근 거주자 제외)"]) assert.ok(offersDormitory(posting({ jobCont })), jobCont);
  for (const jobCont of ["기숙사X", "기숙사 없음", "기숙사 : 미제공", "기숙사는 제공하지 않아요", "관사 무상 이용 (기숙사X)", "월급 300만원"]) assert.ok(!offersDormitory(posting({ jobCont })), jobCont);
});
