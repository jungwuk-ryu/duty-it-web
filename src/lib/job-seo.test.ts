import assert from "node:assert/strict";
import { test } from "node:test";
import { getJobBreadcrumbStructuredData, getJobMetadataDescription, getJobPageTitle, getJobStructuredData as structuredData } from "./job-seo";
import { getJobValidThrough, isJobOpen } from "./jobs";
import { getJobSource } from "./job-source";
import { JobPostingSchema, type JobPosting } from "./schemas/job";
import { serializeJsonLd } from "./seo";

type Place = { address: Record<string, string> };
// One place is an object and several are an array; most of these postings have one.
const getJobStructuredData = (posting: JobPosting, at: Date) => {
  const data = structuredData(posting, at);
  return data && { ...data, jobLocation: data.jobLocation as Place };
};

const now = new Date("2026-09-11T03:00:00Z");
const job = JobPostingSchema.parse({
  id: 6522, isActive: true, wantedAuthNo: "K123456", sourceType: "WORK24",
  company: { id: 1, corpNm: "테스트병원", corpAddr: "다른 본사 주소", homePg: "https://example.com" },
  jobsNm: "간호사(304000)", wantedTitle: "병동 간호사 채용", jobCont: "간호 업무\n환자 돌봄",
  workRegion: "(44698) 울산광역시 남구 삼산중로 132", empTpNm: "기간의 정함이 있는 근로계약", empTpCd: "20",
  enterTpNm: "경력 1년 이상", eduNm: "학사", certificate: "간호사", rcptMthd: "온라인", submitDoc: "이력서",
  salTpNm: "월급 300만원 이상", workdayWorkhrCont: "주 5일 근무", fourIns: "국민연금",
  dtlRecrContUrl: "https://www.work24.go.kr/wk/a/b/1570/empDetailView.do?wantedAuthNo=K123456",
  postedAt: "2026-09-08T00:00:00", createdAt: "2026-09-10T12:00:00", updatedAt: "2026-09-11T10:00:00",
  receiptCloseDt: "20260914", expiresAt: "2026-09-14T00:00:00",
});

test("JobPosting uses original date, employer, actual worksite, full visible content and source identifier", () => {
  const data = getJobStructuredData(job, now)!;
  assert.equal(data["@type"], "JobPosting");
  assert.equal(data.title, "간호사");
  assert.equal(data.datePosted, "2026-09-07T15:00:00.000Z");
  assert.equal(data.hiringOrganization.name, "테스트병원");
  assert.deepEqual(data.jobLocation.address, {
    "@type": "PostalAddress", addressCountry: "KR", addressRegion: "울산광역시", addressLocality: "남구",
    streetAddress: "삼산중로 132", postalCode: "44698",
  });
  assert.deepEqual(data.employmentType, ["TEMPORARY"]);
  assert.match(data.description, /환자 돌봄/);
  for (const text of ["주 5일", "간호사", "학사", "이력서", "국민연금", "월급 300만원"]) assert.ok(data.description.includes(text));
  assert.equal(data.validThrough, "2026-09-14T23:59:59+09:00");
  assert.equal(data.directApply, false);
  assert.deepEqual(data.identifier, { "@type": "PropertyValue", name: "고용24", value: "K123456" });
});

test("structured facts repeat what the posting says, in its own units", () => {
  const data = getJobStructuredData({ ...job, collectPsncnt: "3", etcWelfare: "기숙사, 통근버스" }, now)!;
  assert.deepEqual(data.baseSalary, {
    "@type": "MonetaryAmount", currency: "KRW",
    value: { "@type": "QuantitativeValue", minValue: 3_000_000, unitText: "MONTH" },
  });
  assert.deepEqual(data.experienceRequirements, { "@type": "OccupationalExperienceRequirements", monthsOfExperience: 12 });
  assert.deepEqual(data.educationRequirements, { "@type": "EducationalOccupationalCredential", credentialCategory: "bachelor degree" });
  assert.equal(data.totalJobOpenings, 3);
  assert.match(data.jobBenefits!, /기숙사/);
  assert.match(data.workHours!, /주 5일/);

  const range = getJobStructuredData({ ...job, salTpNm: "연봉36,000,000원 이상 ~ 42,000,000원 이하", enterTpNm: "관계없음", eduNm: "학력무관" }, now)!;
  assert.deepEqual(range.baseSalary!.value, { "@type": "QuantitativeValue", minValue: 36_000_000, maxValue: 42_000_000, unitText: "YEAR" });
  assert.equal(range.experienceRequirements, "no requirements");
  assert.equal(range.educationRequirements, "no requirements");
});

test("a posting for many occupations tells what it takes to be a nurse there", () => {
  const data = getJobStructuredData({
    ...job, sourceType: "ALIO", enterTpNm: "신입+경력", eduNm: "학력무관",
    certificate: "1. 간호사(외래)\n- 간호사 면허증 소지자\n- 임상 경력 1년 이상\n2. 방사선사\n- 방사선사 면허증 소지자\n\n※ 주말 근무 가능자에 한함",
  }, now)!;
  assert.equal(data.qualifications, "간호사(외래): 간호사 면허, 임상 경력 1년 이상\n※ 주말 근무 가능자에 한함");
  assert.deepEqual(data.experienceRequirements, { "@type": "OccupationalExperienceRequirements", monthsOfExperience: 12 });
  // All of the posting is still in its description.
  assert.ok(data.description.includes("방사선사 면허증 소지자"));
});

test("a fact the posting leaves out, or tells in two ways, is not structured", () => {
  const silent = getJobStructuredData({ ...job, salTpNm: "회사 내규에 따름", enterTpNm: "", eduNm: "", workdayWorkhrCont: "", collectPsncnt: "" }, now)!;
  for (const key of ["baseSalary", "experienceRequirements", "educationRequirements", "workHours", "totalJobOpenings"]) assert.ok(!(key in silent), key);
  const twoAmounts = getJobStructuredData({ ...job, salTpNm: "월급2,400,000원 이상", jobCont: "급여 : 월 320만원" }, now)!;
  assert.ok(!("baseSalary" in twoAmounts));
  // A public institution counts everyone it hires in one posting.
  assert.ok(!("totalJobOpenings" in getJobStructuredData({ ...job, sourceType: "ALIO", collectPsncnt: "29" }, now)!));
});

test("a region is a work location, and a posting open in several lists each", () => {
  const merged = getJobStructuredData({ ...job, workRegion: "(58701)  전남광주통합특별시 목포시 이로로 18 (용해동)" }, now)!;
  assert.deepEqual(merged.jobLocation.address, {
    "@type": "PostalAddress", addressCountry: "KR", addressRegion: "전남광주통합특별시", addressLocality: "목포시",
    streetAddress: "이로로 18 (용해동)", postalCode: "58701",
  });
  assert.deepEqual(getJobStructuredData({ ...job, workRegion: "경남" }, now)!.jobLocation.address, { "@type": "PostalAddress", addressCountry: "KR", addressRegion: "경남" });
  const several = structuredData({ ...job, workRegion: "서울, 부산" }, now)!;
  assert.deepEqual((several.jobLocation as Place[]).map((place) => place.address.addressRegion), ["서울", "부산"]);
  assert.equal(getJobStructuredData({ ...job, workRegion: "전국 재택" }, now), null);
});

test("a posting without a duty text needs enough of its own words to be described", () => {
  const titleOnly = { ...job, jobCont: "", certificate: "", etcPfCond: "", selMthd: "", rcptMthd: "", submitDoc: "", workdayWorkhrCont: "" };
  assert.equal(getJobStructuredData(titleOnly, now), null);
  const certificate = "간호사 면허증 소지자로서 종합병원에서 3년 이상 근무한 경력자. ".repeat(3);
  assert.match(getJobStructuredData({ ...titleOnly, certificate }, now)!.description, /종합병원에서 3년/);
});

test("titles name the employer and the region that a posting's own title leaves out", () => {
  assert.equal(getJobPageTitle(job), "테스트병원 병동 간호사 채용 | 울산 남구 간호사 채용 | 듀잇");
  assert.equal(getJobPageTitle({ ...job, wantedTitle: "2027년 테스트병원 신규간호사 모집" }), "2027년 테스트병원 신규간호사 모집 | 울산 남구 간호사 채용 | 듀잇");
  assert.equal(getJobPageTitle({ ...job, workRegion: "", company: { ...job.company, corpNm: "(주)한빛" } }), "한빛 병동 간호사 채용 | 간호사 채용 | 듀잇");
  assert.ok(getJobPageTitle({ ...job, wantedTitle: "가".repeat(60) }).endsWith("가 | 듀잇"));
});

test("descriptions answer pay, hours, career and contract first, and say when it is over", () => {
  const description = getJobMetadataDescription({ ...job, expiresAt: "2099-01-01T00:00:00", receiptCloseDt: "20990101", workdayWorkhrCont: "3교대 근무" });
  assert.match(description, /^테스트병원\(울산 남구\) 간호사 채용\. 월급 300만원 이상 · 3교대 · 경력 1년 이상 · .*접수 마감 2099\. 1\. 1\./);
  assert.match(getJobMetadataDescription({ ...job, isActive: false }), /접수가 마감된 공고입니다/);
});

test("descriptions tell the wards of one hospital apart", () => {
  const named = (wantedTitle: string, corpNm = "테스트병원") => /‘(.*)’(?: 공고)?의 근무/.exec(getJobMetadataDescription({ ...job, wantedTitle, company: { ...job.company, corpNm } }))?.[1];
  assert.equal(named("[테스트병원] 중환자실 간호사 모집"), "중환자실 간호사 모집");
  assert.equal(named("테스트병원 응급실 간호사"), "응급실 간호사");
  assert.equal(named("테스트병원 간호사 모집합니다!!"), "간호사 모집합니다");
  assert.equal(named("테스트병원 간호사 채용공고"), "간호사 채용공고");
  assert.doesNotMatch(getJobMetadataDescription({ ...job, wantedTitle: "간호사 채용공고" }), /공고’ 공고/);
  assert.equal(named("[목동병원] 외래 간호사 모집", "이화여자대학교 목동병원"), "외래 간호사 모집");
  assert.equal(named("한림대학교성심병원 간호부 [정규직]", "한림대학교 성심병원"), "간호부 [정규직]");
  // What only begins like the name, or is all there is, stays.
  assert.equal(named("효심원요양원 간호사 모집", "효심원"), "효심원요양원 간호사 모집");
  assert.equal(named("테스트병원에서 간호사를 모십니다"), "테스트병원에서 간호사를 모십니다");
  assert.equal(named("[본원] 간호사 모집"), "[본원] 간호사 모집");
  assert.equal(named("테스트병원"), "테스트병원");
  assert.equal(named("병동 간호사 모집", ""), "병동 간호사 모집");
  // The hospital's own list cuts long titles.
  assert.equal(named("[테스트병원]병동 경력 간호사 채..."), "병동 경력 간호사 채용");
  assert.equal(named("[테스트병원]병동 및 간호팀 3교..."), "병동 및 간호팀 3교…");
  assert.equal(named("간호사 모집 ".repeat(30))?.length, 45);
});

test("breadcrumbs lead through the region, unless there are several", () => {
  const names = (workRegion: string) => getJobBreadcrumbStructuredData({ ...job, workRegion }).itemListElement.map((item) => item.name);
  assert.deepEqual(names(job.workRegion), ["듀잇", "간호 채용", "울산", "병동 간호사 채용"]);
  assert.deepEqual(names("서울, 부산"), ["듀잇", "간호 채용", "병동 간호사 채용"]);
});

test("date-only deadline stays open through the Korean closing day even if the API flag is stale", () => {
  assert.equal(isJobOpen(job, new Date("2026-09-14T23:59:58+09:00")), true);
  assert.equal(isJobOpen(job, new Date("2026-09-15T00:00:00+09:00")), false);
  assert.equal(getJobStructuredData(job, new Date("2026-09-15T00:00:00+09:00")), null);
  assert.equal(getJobStructuredData({ ...job, isActive: false }, now), null);
  // Still up without a deadline, but written for another year.
  assert.equal(getJobStructuredData({ ...job, wantedTitle: "2013년 신규간호사 모집공고", receiptCloseDt: "상시채용", expiresAt: "" }, now), null);
});

test("open-ended jobs do not invent an expiry and missing facts do not produce invalid JobPosting", () => {
  const ongoing = { ...job, receiptCloseDt: "채용시까지", expiresAt: "" };
  assert.equal(getJobValidThrough(ongoing), null);
  assert.ok(!("validThrough" in getJobStructuredData(ongoing, now)!));
  // A year later it may be long over, whatever day the code runs on.
  assert.equal(getJobStructuredData(ongoing, new Date(now.getTime() + 365 * 86_400_000)), null);
  for (const patch of [{ postedAt: "" }, { postedAt: "bad-date" }, { postedAt: "2027-01-01" }, { workRegion: "" }, { jobCont: "" }, { dtlRecrContUrl: "javascript:alert(1)" }]) {
    assert.equal(getJobStructuredData({ ...job, ...patch }, now), null);
  }
  assert.equal(getJobStructuredData({ ...job, company: { ...job.company, corpNm: "" } }, now), null);
});

test("job text cannot inject HTML into structured descriptions or close JSON-LD script tags", () => {
  const data = getJobStructuredData({ ...job, jobCont: '</script><img src=x onerror="alert(1)"> & 업무' }, now)!;
  assert.match(data.description, /&lt;\/script&gt;/);
  assert.doesNotMatch(data.description, /<img/);
  assert.doesNotMatch(serializeJsonLd(data), /</);
});

test("JOB-ALIO postings name JOB-ALIO, not Work24, on the page and in JSON-LD", () => {
  const alioJob = JobPostingSchema.parse({
    ...job, id: 8236, wantedAuthNo: "ALIO-307980", sourceType: "ALIO",
    dtlRecrContUrl: "https://job.alio.go.kr/recruitview.do?idx=307980",
  });
  const source = getJobSource(alioJob);
  assert.equal(source.applyLabel, "잡알리오에서 공고 보기");
  assert.equal(source.originalLinkLabel, "잡알리오 원문 확인");
  assert.equal(source.postedDateLabel, "공고 시작일");
  assert.equal(source.showWork24Mark, false);
  assert.ok(!/고용24/.test(Object.values(source).join(" ")));
  assert.deepEqual(getJobStructuredData(alioJob, now)!.identifier, { "@type": "PropertyValue", name: "잡알리오", value: "ALIO-307980" });
  assert.equal(getJobSource(job).showWork24Mark, true);
});

test("hospital postings credit the hospital's recruitment page, not a job board", () => {
  const hospitalJob = JobPostingSchema.parse({
    ...job, id: 9100, wantedAuthNo: "HOSP-0123456789abcdef01234567", sourceType: "HOSPITAL",
    dtlRecrContUrl: "https://recruit.example-hospital.ac.kr/notice/view?id=77",
  });
  const source = getJobSource(hospitalJob);
  assert.equal(source.applyLabel, "병원 채용 페이지에서 공고 보기");
  assert.equal(source.originalLinkLabel, "병원 채용 페이지 원문 확인");
  assert.equal(source.postedDateLabel, "병원 게시일");
  assert.equal(source.showWork24Mark, false);
  assert.ok(!/고용24|잡알리오/.test(Object.values(source).join(" ")));
  assert.deepEqual(
    getJobStructuredData(hospitalJob, now)!.identifier,
    { "@type": "PropertyValue", name: "병원 채용 페이지", value: "HOSP-0123456789abcdef01234567" },
  );
});

test("missing or unknown job sources fall back to neutral wording without failing the parse", () => {
  for (const sourceType of [undefined, null, "SARAMIN"]) {
    const unknownJob = JobPostingSchema.parse({ ...job, sourceType });
    assert.equal(unknownJob.sourceType, null);
    const source = getJobSource(unknownJob);
    assert.equal(source.name, null);
    assert.equal(source.showWork24Mark, false);
    assert.ok(!/고용24|잡알리오/.test(Object.values(source).join(" ")));
    assert.ok(!("identifier" in getJobStructuredData(unknownJob, now)!));
  }
});
