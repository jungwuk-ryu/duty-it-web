import assert from "node:assert/strict";
import { test } from "node:test";
import { readJobBrief } from "./job-brief/brief";
import { EventSchema } from "./schemas/event";
import { JobPostingSchema } from "./schemas/job";
import { VolunteerProgramSchema } from "./schemas/volunteer";
import { getEventShareCard, getJobShareCard, getListShareCard, getShareImage, getShareImagePath, getVolunteerShareCard } from "./share-card";

const now = new Date("2026-12-24T03:00:00Z");

const jobCard = (fields: Record<string, unknown> = {}, at = now) => {
  const job = JobPostingSchema.parse({
    id: 9005, isActive: true, sourceType: "WORK24", company: { id: 1, corpNm: "듀잇병원" }, jobsNm: "간호사", wantedTitle: "병동 간호사 모집",
    receiptCloseDt: "20261231", workRegion: "(52709) 경상남도 진주시 듀잇로 1", enterTpNm: "경력 1년 이상", salTpNm: "월급 280만원 이상",
    workdayWorkhrCont: "3교대", postedAt: "2026-12-20T00:00:00", ...fields,
  });
  return getJobShareCard(job, readJobBrief(job, at), at);
};
const eventCard = (fields: Record<string, unknown> = {}) => getEventShareCard(EventSchema.parse({
  id: 1208, title: "방문간호 원데이 마스터 클래스", startAt: "2027-01-15T13:00:00", endAt: "2027-01-15T17:00:00",
  recruitmentStartAt: null, recruitmentEndAt: "2027-01-13T23:59:00", uri: "https://example.com/events/1208", thumbnail: null,
  eventType: "EDUCATION", eventTypeCode: "EDUCATION", eventTypeName: "교육", eventStatus: "RECRUITING", eventStatusGroup: "ACTIVE",
  host: { id: 42, name: "픽시프트", thumbnail: null }, viewCount: 31, isBookmarked: false, ...fields,
}), now);
const factsOf = ({ facts }: { facts: { label: string; value: string }[] }) => facts.map(({ label, value }) => `${label} ${value}`);

test("a job's card says who hires where, for what pay and until when", () => {
  const card = jobCard();
  assert.deepEqual([card.kind, card.by, card.title], ["간호사 채용 · 경남 진주시", "듀잇병원", "병동 간호사 모집"]);
  assert.deepEqual(factsOf(card), ["급여 월 280만원 이상", "근무 3교대", "경력 1년 이상", "접수 12월 31일까지"]);
  assert.deepEqual(factsOf(jobCard({ receiptCloseDt: "채용시까지", salTpNm: null, workdayWorkhrCont: null, enterTpNm: "신입" })), ["경력 신입", "접수 채용 시 마감"]);
  assert.equal(factsOf(jobCard({ enterTpNm: "경력" }))[2], "경력 필요");
  assert.equal(factsOf(jobCard({ isActive: false })).at(-1), "접수 마감");
});

test("its address changes with what it shows, and not from day to day", () => {
  const at = (days: number) => getShareImagePath("/jobs/9005", jobCard({}, new Date(now.getTime() + days * 86_400_000)));
  assert.match(at(0), /^\/og\/jobs\/9005\.jpg\?v=[\w-]{10}$/);
  assert.equal(at(0), at(5));
  assert.notEqual(at(0), at(9));
  assert.notEqual(at(0), getShareImagePath("/jobs/9005", jobCard({ salTpNm: "월급 290만원 이상" })));
  assert.match(getShareImagePath("/", getListShareCard("듀잇", "제목", "설명")), /^\/og\/home\.jpg\?v=/);
});

test("the picture is told in words as well", () => {
  const { url, width, height, alt } = getShareImage("/jobs/9005", jobCard());
  assert.ok(url.startsWith("https://www.dutyit.net/og/jobs/9005.jpg?v="));
  assert.deepEqual([width, height], [1200, 630]);
  assert.equal(alt, "듀잇병원 병동 간호사 모집. 급여 월 280만원 이상, 근무 3교대, 경력 1년 이상, 접수 12월 31일까지");
  assert.equal(getShareImage("/jobs", getListShareCard("간호사 채용", "간호사 채용 공고", "급여를 비교하세요")).alt, "간호사 채용 공고. 급여를 비교하세요");
});

test("an event stands beside its poster or its day", () => {
  const card = eventCard();
  assert.deepEqual([card.kind, card.by], ["교육", "픽시프트"]);
  assert.deepEqual(factsOf(card), ["일정 1월 15일 (금) 13:00", "신청 1월 13일까지"]);
  assert.deepEqual([card.side!.poster, card.side!.date!.month, card.side!.date!.day], [null, "1월", "15"]);
  assert.equal(eventCard({ thumbnail: "https://api.dutyit.net/uploads/events/포스터.webp" }).side!.poster, "https://api.dutyit.net/uploads/events/%ED%8F%AC%EC%8A%A4%ED%84%B0.webp");
  // Pictures are read from DuIt's own uploads only.
  assert.equal(eventCard({ thumbnail: "https://elsewhere.example/poster.webp" }).side!.poster, null);
});

test("a volunteer program says when, until when and where to apply", () => {
  const program = VolunteerProgramSchema.parse({
    id: 199, title: "외래 안내 봉사자 모집", organization: { id: 7, name: "듀잇병원" }, category: "MEDICAL_SITE", status: "OPEN", region: "SEOUL", sigungu: "종로구",
    place: "1층 안내 데스크", recruitStartDate: "2026-12-01", recruitEndDate: "2027-01-31", weekdays: ["WEDNESDAY", "MONDAY"], timeSlots: ["MORNING"], openSessionCount: 1,
    tags: [], eligibleFor: ["ALL"], sources: ["V1365"], summary: "외래 환자에게 진료실 위치를 안내해요", lastPostedAt: "2026-12-01T09:00:00",
  });
  const card = getVolunteerShareCard(program, now);
  assert.deepEqual([card.kind, card.by], ["봉사활동 · 서울 종로구", "듀잇병원"]);
  assert.deepEqual(factsOf(card), ["활동 월·수 오전", "모집 1월 31일까지", "신청 1365"]);
  assert.equal(factsOf(getVolunteerShareCard({ ...program, openSessionCount: 4 }, now))[1], "모집 회차 4개");
});

test("only what the font has shapes for is drawn", () => {
  const titleOf = (title: string) => getListShareCard("", title, "").title;
  assert.equal(titleOf("▣ ㈜듀잇（재） 계양효(孝)요양원 추가교육Ⅱ"), "(주)듀잇(재) 계양효 요양원 추가교육II");
  assert.equal(titleOf("봉사자 모집 (★이메일 신청★) 💉"), "봉사자 모집 (이메일 신청)");
  assert.equal(titleOf("① 신규 ② 경력 「채용」 〈공고〉"), "① 신규 ② 경력 「채용」 〈공고〉");
});
