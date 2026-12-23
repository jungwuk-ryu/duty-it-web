import "server-only";

import type { CalendarEntry } from "./calendar";
import type { JobBrief } from "./job-brief/brief";
import { daysBetween } from "./job-brief/closing";
import { employeeCount, plainName } from "./job-brief/employer";
import { FACILITY_LABELS } from "./job-brief/facility";
import { getJobCanonicalUrl, getJobOccupation } from "./job-seo";
import { getJobSource } from "./job-source";
import { getJobTitle } from "./jobs";
import { phoneText } from "./phone";
import type { JobPosting } from "./schemas/job";
import { getKoreanDate } from "./seo-date";
import { isHttpUrl } from "./url";

const WEEKDAYS = "일월화수목금토";

/** `12월 31일(목)`, with the year when it is over half a year away. */
export function koreanDay(date: string, today: string): string {
  const [year, month, day] = date.split("-").map(Number);
  const weekday = WEEKDAYS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()];
  return `${Math.abs(daysBetween(today, date)) > 180 ? `${year}년 ` : ""}${month}월 ${day}일(${weekday})`;
}

export type JobDeadline = {
  /** What stands out: `D-7`, `오늘 마감`, `채용되면 바로 마감돼요`. */
  lead: string | null;
  /** The date after it: `12월 31일(목)까지`. */
  date: string | null;
  /** Whether there is a day to count down to, which alone gets the accent colour. */
  isCounting: boolean;
};

export function getJobDeadline({ closing }: Pick<JobBrief, "closing">, now = new Date()): JobDeadline {
  const today = getKoreanDate(now)!;
  const date = closing.date ? `${koreanDay(closing.date, today)}까지` : null;
  if (closing.isClosed) return { lead: "마감됐어요", date, isCounting: false };
  switch (closing.kind) {
    case "onHire": return { lead: "채용되면 바로 마감돼요", date: null, isCounting: false };
    case "ongoing": return { lead: "상시 채용이에요", date: null, isCounting: false };
    case "unknown": return { lead: null, date: null, isCounting: false };
    case "fixed": {
      const left = closing.daysLeft!;
      return { lead: left === 0 ? "오늘 마감" : left === 1 ? "내일 마감" : `D-${left}`, date, isCounting: true };
    }
  }
}

/** `3명 모집`, and `모두 29명 모집` where a public institution counts everyone it hires. */
export function getHeadcount(job: Pick<JobPosting, "collectPsncnt" | "sourceType">): string | null {
  const count = /^[1-9]\d*$/.test(job.collectPsncnt) ? Number(job.collectPsncnt) : 0;
  if (count === 0) return null;
  return `${job.sourceType === "ALIO" && count > 1 ? "모두 " : ""}${count.toLocaleString("ko-KR")}명 모집`;
}

/** `병원·의원 · 직원 1,520명` */
export function getEmployerAbout(job: JobPosting, brief: JobBrief): string {
  const employees = employeeCount(job.company);
  return [
    brief.facility === "OTHER" ? null : FACILITY_LABELS[brief.facility],
    employees == null ? null : `직원 ${employees.toLocaleString("ko-KR")}명`,
  ].filter(Boolean).join(" · ");
}

/**
 * Whether the day a hospital's posting went up is only the day its page was first
 * read. Many of those pages do not say when a posting went up.
 */
export function isFirstSeenDate(job: Pick<JobPosting, "sourceType" | "postedAt" | "createdAt">): boolean {
  const posted = getKoreanDate(job.postedAt);
  const created = getKoreanDate(job.createdAt);
  return job.sourceType === "HOSPITAL" && posted != null && created != null && daysBetween(posted, created) <= 1;
}

// Beside nurses, a public institution's one posting often hires many others.
const OTHER_OCCUPATIONS = /(?:행정|사무|보건|기술|운영|연구|전산|업무|원무|약무|시설|기능|영양|의무|의사)직|전문의|약사|사회복지사|치료사|방사선사|임상병리사|응급구조사|간호조무|요양보호사|조리|미화/;

/** Whether what the posting requires may be of another occupation it hires for. */
export function mixesOccupations(job: Pick<JobPosting, "sourceType" | "wantedTitle" | "certificate">): boolean {
  return job.sourceType === "ALIO" && OTHER_OCCUPATIONS.test(`${job.wantedTitle}\n${job.certificate}`);
}

/** The way to the posting itself, which is where one applies; null once it is closed. */
export function getApplyLink(job: JobPosting, brief: JobBrief): { url: string; label: string } | null {
  if (brief.closing.isClosed || !isHttpUrl(job.dtlRecrContUrl)) return null;
  const source = getJobSource(job);
  const isRead = job.sourceType === "WORK24" && !brief.application.channels.includes("고용24");
  return { url: job.dtlRecrContUrl, label: isRead ? "고용24에서 공고 보기" : source.applyLabel };
}

/** Whom to call. The number is often the job centre's that registered the posting. */
export function getJobContact(job: JobPosting, brief: JobBrief): { phone: string | null; owner: string | null; fax: string | null } {
  return {
    phone: phoneText(job.contactTelno),
    owner: job.empChargerDpt.replace(/^\(새일\)\s*/, "") || null,
    fax: brief.application.channels.includes("팩스") ? phoneText(job.chargerFaxNo) : null,
  };
}

/** The posting's own particulars. */
export function getJobRecord(job: JobPosting): { label: string; value: string }[] {
  const occupation = getJobOccupation(job);
  const related = job.relJobsNm.replace(/\s+/g, " ");
  const posted = getKoreanDate(job.postedAt)?.replaceAll("-", ". ");
  return [
    { label: "직종", value: occupation },
    { label: "관련 직종", value: related === occupation ? "" : related },
    { label: isFirstSeenDate(job) ? "처음 확인한 날" : getJobSource(job).postedDateLabel, value: posted ? `${posted}.` : "" },
    // Other sources only carry an internal id such as ALIO-307980.
    { label: "구인인증번호", value: job.sourceType === "WORK24" ? job.wantedAuthNo : "" },
  ].filter(({ value }) => value !== "");
}

/** The deadline for a calendar, which reminds at nine the morning before. */
export function getDeadlineEntry(job: JobPosting, brief: JobBrief): CalendarEntry | null {
  const { closing } = brief;
  if (closing.isClosed || closing.kind !== "fixed") return null;
  const employer = plainName(job.company.corpNm);
  return {
    uid: `job-${job.id}`,
    title: `[지원 마감] ${employer ? `${employer} · ` : ""}${getJobTitle(job)}`,
    details: ["접수 마감일이에요. 마감 시각은 공고 원문에서 확인하세요."],
    url: getJobCanonicalUrl(job.id),
    start: closing.date!,
    remindMinutesBefore: 15 * 60,
  };
}

/** A polite message with the questions, for an email, a text or a call. */
export function getQuestionMessage(job: JobPosting, questions: readonly string[]): string {
  const employer = plainName(job.company.corpNm);
  return [
    `안녕하세요. ${employer ? `${employer} ` : ""}‘${getJobTitle(job)}’ 공고를 보고 문의드립니다.`,
    "",
    ...questions.map((question, index) => `${index + 1}. ${question}`),
    "",
    "답변 주시면 감사하겠습니다.",
  ].join("\n");
}
