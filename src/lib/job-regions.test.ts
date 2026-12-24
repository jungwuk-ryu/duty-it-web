import assert from "node:assert/strict";
import { test } from "node:test";
import { JOB_WORK_REGIONS } from "./job-query";
import { findJobRegion, getJobRegions, getWorkRegionCodes, JOB_REGIONS, jobRegionHref } from "./job-regions";

const slugs = (workRegion: string) => getJobRegions(workRegion).map((region) => region.slug);

test("a posting's region is read from its address, whichever name it uses", () => {
  assert.deepEqual(slugs("(44698)  울산광역시 남구 삼산중로 132"), ["ulsan"]);
  assert.deepEqual(slugs("06100 서울특별시 강남구 테헤란로 1"), ["seoul"]);
  assert.deepEqual(slugs("강원도 원주시 일산로 20"), ["gangwon"]);
  assert.deepEqual(slugs("전북 전주시"), ["jeonbuk"]);
  assert.deepEqual(slugs("경남"), ["gyeongnam"]);
});

test("광주 and 전남 are one region, whatever a posting calls it", () => {
  for (const address of ["(58701)  전남광주통합특별시 목포시 이로로 18", "광주광역시 동구 제봉로 42", "전라남도 순천시 1", "전남광주"]) {
    assert.deepEqual(slugs(address), ["gwangju-jeonnam"], address);
  }
});

test("the API's codes still tell 광주 from 전남", () => {
  for (const [address, codes] of [
    ["(61935) 전남광주통합특별시 서구 내방로 1", ["GWANGJU"]], ["전남광주통합특별시 화순군 도곡면 온천1길 5", ["JEONNAM"]], ["전남광주통합특별시", ["GWANGJU", "JEONNAM"]],
    ["광주광역시 동구 제봉로 42", ["GWANGJU"]], ["경기도 광주시 1", ["GYEONGGI"]], ["서울, 부산, 경기도", ["SEOUL", "BUSAN", "GYEONGGI"]], ["전국 재택", []],
  ] as const) assert.deepEqual(getWorkRegionCodes(address), codes, address);
});

test("a posting open in several regions belongs to each of them once", () => {
  assert.deepEqual(slugs("서울, 부산, 경기도"), ["seoul", "busan", "gyeonggi"]);
  assert.deepEqual(slugs("광주, 전남, 제주"), ["gwangju-jeonnam", "jeju"]);
});

test("a place that names no region belongs to none", () => {
  for (const place of ["", "전국 재택", "근무지 미정", "(12345)"]) assert.deepEqual(slugs(place), [], place);
});

test("every region the API filters by has a page, except 기타", () => {
  const codes = JOB_REGIONS.flatMap((region) => region.codes);
  assert.deepEqual([...codes].sort(), JOB_WORK_REGIONS.filter((code) => code !== "ETC").toSorted());
  assert.equal(new Set(JOB_REGIONS.map((region) => region.slug)).size, JOB_REGIONS.length);
  assert.equal(jobRegionHref(findJobRegion("seoul")!), "/jobs/regions/seoul");
  assert.equal(findJobRegion("SEOUL"), null);
});
