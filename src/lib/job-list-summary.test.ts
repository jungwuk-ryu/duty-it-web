import assert from "node:assert/strict";
import test from "node:test";
import { getJobLocationSummary } from "./job-list-summary";

test("job location summaries remove postal codes and streets without guessing unknown locations", () => {
    assert.equal(getJobLocationSummary("(16914)  경기도 용인시 기흥구 구성1로 20"), "경기 용인시");
    assert.equal(getJobLocationSummary("(06100) 서울특별시 강남구 테헤란로 1"), "서울 강남구");
    assert.equal(getJobLocationSummary("(30000) 세종특별자치시 한누리대로 1"), "세종");
    assert.equal(getJobLocationSummary("전국 재택"), "전국 재택");
    assert.equal(getJobLocationSummary("경기 용인시 기흥구 구성1로 20"), "경기 용인시");
    assert.equal(getJobLocationSummary("새지역특별시 가나구 도로명 12"), "새지역특별시 가나구");
    assert.equal(getJobLocationSummary("(58642)  전남광주통합특별시 목포시 영산로 519"), "전남광주 목포시");
    // The posting leaves it out; it is not the employer that has not decided.
    assert.equal(getJobLocationSummary(""), "근무지 미등록");
});

test("a posting open in several regions counts them, and an address keeps its commas", () => {
    assert.equal(getJobLocationSummary("서울, 부산, 경기도"), "서울 외 2곳");
    assert.equal(getJobLocationSummary("서울특별시 중구 듀잇로 1, 2층 (듀잇동, 듀잇빌딩)"), "서울 중구");
});
