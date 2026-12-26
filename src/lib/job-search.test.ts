import assert from "node:assert/strict";
import { test } from "node:test";
import { readJobBrief } from "./job-brief/brief";
import { toMarketJob, type MarketJob } from "./job-market";
import { getJobFilters, getJobsHref, type JobsSearchParams } from "./job-query";
import { findJobs } from "./job-search";
import { JobPostingSchema } from "./schemas/job";

const now = new Date("2026-12-24T03:00:00Z");

function posting(id: number, fields: Record<string, unknown> = {}, corpNm = "듀잇병원"): MarketJob {
  const job = JobPostingSchema.parse({
    id, isActive: true, sourceType: "WORK24", company: { id: 1_000 + id, corpNm }, jobsNm: "일반 간호사", wantedTitle: "간호사 모집",
    receiptCloseDt: "채용시까지", workRegion: "(52709) 경상남도 진주시 듀잇로 1", enterTpNm: "관계없음", postedAt: `2026-12-${String(10 + id)}T00:00:00`, ...fields,
  });
  return toMarketJob(job, readJobBrief(job, now));
}
const find = (jobs: readonly MarketJob[], params: JobsSearchParams | string) =>
  findJobs(jobs, getJobFilters(typeof params === "string" ? { q: params } : params)).map(({ job }) => job.id);

test("a posting is found by its place, however people call it", () => {
  const jobs = [
    posting(1, { workRegion: "(16499) 경기도 수원시 팔달구 중부대로 93 (지동)" }),
    posting(2, { workRegion: "(28526) 충청북도 청주시 흥덕구 풍산로 5" }),
    posting(3, { workRegion: "(61935) 전남광주통합특별시 서구 내방로 1" }),
    posting(4, { workRegion: "(58701) 전남광주통합특별시 목포시 이로로 18" }),
  ];
  for (const words of ["수원", "수원시", "경기 수원", "경기도 팔달구"]) assert.deepEqual(find(jobs, words), [1], words);
  for (const words of ["충북", "충청북도", "청주"]) assert.deepEqual(find(jobs, words), [2], words);
  // Across two words of an address there is no place.
  assert.deepEqual(find(jobs, "시흥"), []);
  assert.deepEqual([find(jobs, "광주"), find(jobs, "전남"), find(jobs, "전라남도 목포")], [[3], [4], [4]]);
});

test("every word has to fit, but those that say nothing about a job", () => {
  const jobs = [
    posting(1, { workRegion: "서울특별시 강남구 듀잇로 1", workdayWorkhrCont: "평일 : 09:00 ~ 18:00, 주 5일 근무" }),
    posting(2, { workRegion: "서울특별시 강남구 듀잇로 1", workdayWorkhrCont: "3교대" }),
    posting(3, { wantedTitle: "병동 나이트 전담 모집" }, "듀잇대학교병원"),
  ];
  assert.deepEqual(find(jobs, "강남 상근"), [1]);
  assert.deepEqual(find(jobs, "강남 간호사 채용"), [2, 1]);
  assert.deepEqual(find(jobs, "강남간호사"), [2, 1]);
  assert.deepEqual(find(jobs, "간호사 채용"), [3, 2, 1]);
  assert.deepEqual([find(jobs, "나이트킵"), find(jobs, "야간 전담"), find(jobs, "듀잇대병원"), find(jobs, "대학병원")], [[3], [3], [3], [3]]);
  // Typed without a space it means the same, but first come those that write it so.
  const wards = [posting(4, { wantedTitle: "병동간호사 모집" }), posting(5, { wantedTitle: "병동 3교대 간호사" }), posting(6)];
  assert.deepEqual([find(wards, "병동간호사"), find(wards, "병동 간호사")], [[4, 5], [5, 4]]);
  assert.deepEqual(find([posting(7, { wantedTitle: "간호과장 모집" }), posting(8)], "간호과"), [7]);
});

test("a job that goes by the words comes before one that only mentions them", () => {
  const jobs = [
    posting(1, { wantedTitle: "인공신장실 간호사 모집" }),
    posting(2, { jobCont: "병동 간호 업무, 필요하면 투석 환자 간호" }),
    posting(3, { jobCont: "접수원서를 보내 주세요" }),
  ];
  assert.deepEqual(find(jobs, "투석"), [1, 2]);
  assert.deepEqual(find(jobs, { q: "투석", sort: "newest" }), [2, 1]);
  assert.deepEqual(find(jobs, "수원"), []);
});

test("the hospital of that name, or the jobs in that place, come before names that only contain it", () => {
  const jobs = [
    posting(1, {}, "한양병원"), posting(2, {}, "남양주한양병원"), posting(3, {}, "삼천포서울병원"), posting(4, { workRegion: "서울특별시 중구 듀잇로 1" }), posting(5, { wantedTitle: "[분당서울병원] 간호사" }),
  ];
  assert.deepEqual([find(jobs, "한양병원"), find(jobs, "서울")], [[1, 2], [4, 5, 3]]);
});

test("the choices of the form narrow the list down", () => {
  const jobs = [
    posting(1, { empTpNm: "정규직", receiptCloseDt: "20270110", workRegion: "(61935) 전남광주통합특별시 서구 내방로 1" }),
    posting(2, { empTpNm: "계약직", receiptCloseDt: "20261231", workRegion: "서울, 부산" }),
    posting(3, { empTpNm: "기간의 정함이 없는 근로계약/ 시간(선택)제", workRegion: "전국 순환" }),
  ];
  assert.deepEqual([find(jobs, { region: "GWANGJU" }), find(jobs, { region: "JEONNAM" }), find(jobs, { region: "BUSAN" }), find(jobs, { region: "ETC" })], [[1], [], [2], [3]]);
  assert.deepEqual([find(jobs, { employmentType: "FULL_TIME" }), find(jobs, { employmentType: "CONTRACT" }), find(jobs, { employmentType: "PART_TIME" })], [[1], [2], [3]]);
  assert.deepEqual([find(jobs, { closeType: "FIXED" }), find(jobs, { closeType: "ON_HIRE" }), find(jobs, { closeType: "ONGOING" })], [[2, 1], [3], []]);
  assert.deepEqual(find(jobs, { sort: "deadline" }), [2, 1, 3]);
});

test("an address keeps what was asked for", () => {
  const params = { q: " 수원 ", region: "GYEONGGI", employmentType: "FULL_TIME", closeType: "FIXED", type: "night", sort: "newest" };
  assert.equal(getJobsHref(getJobFilters(params), 2), `/jobs?q=${encodeURIComponent("수원")}&region=GYEONGGI&employmentType=FULL_TIME&closeType=FIXED&type=night&sort=newest&page=2`);
  // Without a keyword the newest come first anyway.
  for (const nothing of [{}, { q: " ", region: "ATLANTIS", type: "a b", sort: "newest" }]) assert.equal(getJobsHref(getJobFilters(nothing)), "/jobs");
  assert.equal(getJobFilters({ searchKeyword: "병원" }).searchKeyword, "병원");
});

test("named off-site hospital jobs use the stated city across search, cards and detail", () => {
  const office = "서울특별시 종로구 본원로 1";
  const hospital = { sourceType: "HOSPITAL", workRegion: office, nearLine: "서울역", regionCd: "11",
    company: { id: 1, corpNm: "강북삼성병원", corpAddr: office } };
  const site = (name: string) => ({ wantedTitle: name + " 간호사 모집", jobCont: "근무지: " + name + "\n간호 업무" });
  const jobs = [
    posting(1, { ...hospital, ...site("수원종합건진센터") }),
    posting(2, { ...hospital, ...site("평택지역 부속의원") }),
    posting(3, { ...hospital, ...site("건진전략팀 기업정신건강의학센터(평택지역)") }),
    posting(4, { ...hospital, ...site("예방건진센터") }),
    posting(5, { ...hospital, ...site("수원종합건진센터"), jobCont: "근무지: 출장건진(서울/경기/충청 등)" }),
    posting(6, { ...hospital, ...site("평택지역 부속의원"), sourceType: "WORK24" }),
    posting(7, { ...hospital, ...site("수원종합건진센터"), workRegion: "경기도 수원시 팔달구 근무로 2" }),
  ];
  assert.deepEqual(find(jobs, { region: "GYEONGGI" }), [7, 3, 2, 1]);
  assert.deepEqual(find(jobs, { region: "SEOUL" }), [6, 5, 4]);
  assert.equal(jobs[0].job.company.corpAddr, office);
  assert.equal(jobs[0].job.regionCd, "41");
  assert.equal(jobs[1].job.nearLine, "");
  assert.equal(jobs[2].brief.address, "경기도 평택시");
  assert.equal(jobs[0].brief.address, "경기도 수원시");
  assert.equal(jobs[6].brief.address, "경기도 수원시 팔달구 근무로 2");
});
