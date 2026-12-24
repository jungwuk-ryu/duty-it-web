import assert from "node:assert/strict";
import { test } from "node:test";
import { readJobBrief } from "./job-brief/brief";
import { comparesShifts, describeJobs, filterLanding, getLandingDescription, getLandingStructuredData, landingHref, readLandingQuery, sortLanding } from "./job-landing";
import { summarizeJobs, toMarketJob, type MarketJob } from "./job-market";
import { getLandingMetadata, LANDING_PAGE_SIZE, paginate, type LandingSearchParams } from "./landing";
import { describeStats, getPayScale, getStatsStructuredData, getStatsTables } from "./job-stats";
import { JobPostingSchema } from "./schemas/job";

const now = new Date("2026-12-24T03:00:00Z");
let nextId = 1;

function posting(fields: Record<string, unknown> = {}, corpNm = "듀잇병원"): MarketJob {
  const id = nextId++;
  const job = JobPostingSchema.parse({
    id, isActive: true, sourceType: "WORK24", company: { id: 1_000 + id, corpNm }, jobsNm: "간호사",
    wantedTitle: "간호사 모집", receiptCloseDt: "채용시까지", workRegion: "(52709) 경상남도 진주시 듀잇로 1", enterTpNm: "관계없음",
    postedAt: "2026-12-20T00:00:00", ...fields,
  });
  return toMarketJob(job, readJobBrief(job, now));
}
const many = (count: number, fields?: (index: number) => Record<string, unknown>) => Array.from({ length: count }, (_, index) => posting(fields?.(index)));
const PATH = "/jobs/regions/gyeongnam";

test("an address keeps only the conditions that change something", () => {
  const query = readLandingQuery({ page: "2", sort: "deadline", type: "night", region: ["seoul", "busan"], district: " 진주시 " });
  assert.deepEqual([query.page, query.sort, query.type?.label, query.region?.label, query.district], [2, "deadline", "나이트 전담", "서울", "진주시"]);
  assert.equal(landingHref(PATH, query), `${PATH}?type=night&region=seoul&district=${encodeURIComponent("진주시")}&sort=deadline&page=2`);
  for (const params of [{}, { page: "0", sort: "newest", type: "nothing", region: "", district: "" }, { page: "1e3" }, { page: "-1" }]) {
    assert.equal(landingHref(PATH, readLandingQuery(params)), PATH);
  }
});

test("a page may start out with another order", () => {
  const path = "/jobs/types/closing-soon";
  const first = readLandingQuery({}, "deadline");
  assert.deepEqual([first.sort, landingHref(path, first)], ["deadline", path]);
  assert.equal(landingHref(path, { ...first, sort: "newest" }), `${path}?sort=newest`);
  assert.equal(readLandingQuery({ sort: "newest" }, "deadline").sort, "newest");
});

test("lists are filtered, sorted and cut into pages", () => {
  const jobs = many(LANDING_PAGE_SIZE + 1, (index) => index === 3 ? { workRegion: "경상남도 창원시 듀잇로 1", receiptCloseDt: "20261225" } : {});
  const query = readLandingQuery({});
  assert.deepEqual([paginate(jobs, 1)!.items.length, paginate(jobs, 1)!.pages], [LANDING_PAGE_SIZE, 2]);
  assert.equal(paginate(jobs, 2)!.items.length, 1);
  assert.equal(paginate(jobs, 3), null);
  assert.deepEqual(paginate([], 1), { items: [], pages: 1 });
  assert.equal(sortLanding(jobs, "deadline")[0], jobs[3]);
  assert.deepEqual(filterLanding(jobs, { ...query, district: "창원시" }), [jobs[3]]);
});

test("sentences carry their date and count, and leave out what few postings say", () => {
  const jobs = many(12, (index) => ({ salTpNm: `월급${2_500_000 + index * 100_000}원 이상`, ...(index < 2 ? { enterTpNm: "경력 (최소3년) 필수", receiptCloseDt: "20261228" } : {}) }));
  assert.deepEqual(describeJobs("경남 간호사", summarizeJobs(jobs, now), now), [
    "2026년 12월 24일 기준으로 모집 중인 경남 간호사 공고는 12건이에요.",
    "신규 간호사도 지원할 수 있는 공고가 10건 있어요.",
    "월급이나 연봉을 적은 12건의 시작 금액은 한 달 기준 가운데 값이 305만원이에요.",
    "일주일 안에 접수를 마감하는 공고는 2건이에요.",
  ]);
  // That all of them do is what the page is about.
  assert.equal(describeJobs("마감 임박 간호사", summarizeJobs(many(2, () => ({ receiptCloseDt: "20261228" })), now), now).length, 1);
  assert.deepEqual(describeJobs("경남 간호사", summarizeJobs(many(2)), now), ["2026년 12월 24일 기준으로 모집 중인 경남 간호사 공고는 2건이에요."]);
  assert.deepEqual(describeJobs("세종 간호사", summarizeJobs([]), now), ["2026년 12월 24일 기준으로 모집 중인 세종 간호사 공고가 없어요."]);
  assert.equal(getLandingDescription("경남 간호사 채용", summarizeJobs(jobs, now), now), "12월 24일 기준 경남 간호사 채용 공고 12건. 신규 지원 가능 10건, 월급 시작 금액 가운데 값 305만원. 급여와 근무 시간, 경력 조건, 마감일을 한눈에 비교해 보세요.");
  assert.equal(getLandingDescription("세종 간호사 채용", summarizeJobs(many(1)), now), "12월 24일 기준 세종 간호사 채용 공고 1건. 급여와 근무 시간, 경력 조건, 마감일을 한눈에 비교해 보세요.");
});

test("the pay of a kind of shift is of postings that hire for nothing else", () => {
  const nights = many(10, () => ({ wantedTitle: "나이트 전담 간호사", salTpNm: "월급3,000,000원 이상" }));
  const mixed = many(4, () => ({ wantedTitle: "간호사 모집(3교대, N전담)", salTpNm: "월급2,400,000원 이상" }));
  const summary = summarizeJobs([...nights, ...mixed], now, "night");
  assert.deepEqual([summary.total, summary.pay!.values.length, summary.pay!.middle], [14, 10, 3_000_000]);
  assert.ok(describeJobs("나이트 전담 간호사", summary, now).includes("나이트 전담만 뽑는 공고 가운데 월급이나 연봉을 적은 10건의 시작 금액은 한 달 기준 가운데 값이 300만원이에요."));
  assert.equal(summarizeJobs(nights, now, "night").payOf, null);
  // All of them have nights, which leaves nothing to compare.
  assert.equal(comparesShifts(summary), false);
  assert.equal(comparesShifts(summarizeJobs([...nights, ...many(1, () => ({ workdayWorkhrCont: "3교대" }))], now)), true);
  const [three, night] = getStatsTables([...nights, ...mixed]).find(({ id }) => id === "shifts")!.rows;
  assert.deepEqual([three.total, three.pay, night.total, night.pay!.values.length], [4, null, 14, 10]);
});

test("only the page itself is for search, and only with enough to list", () => {
  const meta = (params: LandingSearchParams, isListed = true) => {
    const query = readLandingQuery(params);
    return getLandingMetadata({ title: "경남 간호사 채용 | 듀잇", description: "설명", path: PATH, href: landingHref(PATH, query), page: query.page, isListed });
  };
  const robots = (metadata: ReturnType<typeof meta>) => (metadata.robots as { index: boolean }).index;
  assert.equal(robots(meta({})), true);
  assert.equal(robots(meta({}, false)), false);
  for (const params of [{ page: "2" }, { sort: "deadline" }, { type: "night" }, { district: "진주시" }]) assert.equal(robots(meta(params)), false);
  assert.equal(meta({ page: "2" }).title, "경남 간호사 채용 (2쪽) | 듀잇");
  assert.equal(meta({ page: "2" }).alternates?.canonical, `https://www.dutyit.net${PATH}?page=2`);
});

test("structured data lists what the page lists", () => {
  const jobs = many(2);
  const { "@graph": [page, list, breadcrumb] } = getLandingStructuredData({
    path: PATH, name: "경남 간호사 채용", description: "설명", jobs, total: 30, readAt: now, breadcrumbs: [{ name: "듀잇", path: "/" }, { name: "경남 간호사 채용", path: PATH }],
  }) as { "@graph": Record<string, unknown>[] };
  assert.deepEqual([page["@type"], page.dateModified, page.mainEntity], ["CollectionPage", now.toISOString(), { "@id": list["@id"] }]);
  assert.deepEqual([list.numberOfItems, (list.itemListElement as { url: string; name: string }[]).map(({ url }) => url)], [30, jobs.map(({ job }) => `https://www.dutyit.net/jobs/${job.id}`)]);
  assert.equal((list.itemListElement as { name: string }[])[0].name, "듀잇병원 간호사 모집");
  assert.equal((breadcrumb.itemListElement as unknown[]).length, 2);
});

test("statistics compare kinds of jobs on one scale", () => {
  const jobs = [
    ...many(12, (index) => ({ salTpNm: `월급${2_600_000 + index * 10_000}원 이상`, workdayWorkhrCont: "3교대" })),
    ...many(4, () => ({ enterTpNm: "경력 (최소3년) 필수", workRegion: "서울특별시 중구 듀잇로 1", workdayWorkhrCont: "평일 : 09:00 ~ 18:00, 주 5일 근무" })),
  ];
  const tables = getStatsTables(jobs);
  // One kind of employer is nothing to compare.
  assert.deepEqual(tables.map(({ id }) => id), ["careers", "shifts", "regions"]);
  const [careers, shifts, regions] = tables;
  assert.deepEqual(careers.rows.map(({ label, total, newcomers }) => [label, total, newcomers]), [["신규 지원 가능", 12, null], ["경력 필요", 4, null]]);
  assert.deepEqual(shifts.rows.map(({ label, href, total, pay }) => [label, href, total, pay?.middle ?? null]), [["3교대", "/jobs/types/three-shifts", 12, 2_655_000], ["상근·주간", "/jobs/types/daytime", 4, null]]);
  assert.deepEqual(regions.rows.map(({ label, href, total, newcomers }) => [label, href, total, newcomers]), [["경남", PATH, 12, 12], ["서울", "/jobs/regions/seoul", 4, 0]]);
  assert.deepEqual(getPayScale(tables), { from: 2_500_000, to: 3_000_000 });
  assert.equal(getPayScale([]), null);

  const summary = summarizeJobs(jobs, now);
  const sentences = describeStats(jobs, summary, now);
  assert.ok(sentences.includes("경력 조건을 적은 16건 가운데 12건(75%)은 신규 간호사도 지원할 수 있어요."));
  assert.ok(sentences.includes("근무 형태를 적은 16건 가운데 3교대는 12건(75%), 밤 근무가 있는 공고는 12건(75%)이에요."));
  const dataset = getStatsStructuredData(summary, now, sentences.join(" "));
  assert.deepEqual([dataset["@type"], dataset.temporalCoverage, dataset.variableMeasured.length], ["Dataset", "2026-12-24", 4]);
  assert.ok(dataset.description.length >= 50);
});
