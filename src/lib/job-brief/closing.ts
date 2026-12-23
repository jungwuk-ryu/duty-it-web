import { isJobOpen } from "../jobs";
import type { JobPosting } from "../schemas/job";
import { getKoreanDate, parseJobDeadlineDate } from "../seo-date";
import { quoteText, saidInText } from "./text";

/** How applications end. Unknown when the posting does not say. */
export type JobClosingKind = "fixed" | "onHire" | "ongoing" | "unknown";

export type JobClosing = {
  kind: JobClosingKind;
  isClosed: boolean;
  /** The last day to apply (YYYY-MM-DD in Korea), for a posting that has one. */
  date: string | null;
  /** Days until `date`: 0 on the day itself, below zero after it. */
  daysLeft: number | null;
};

type ClosingFields = Pick<JobPosting, "isActive" | "receiptCloseDt" | "expiresAt">;
type ClosingText = ClosingFields & Pick<JobPosting, "wantedTitle" | "jobCont" | "selMthd" | "rcptMthd" | "etcHopeCont" | "postedAt">;

const DAY_MS = 86_400_000;

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS);
}

export function readClosing(job: ClosingFields, now = new Date()): JobClosing {
  const isClosed = !isJobOpen(job, now);
  if (/상시/.test(job.receiptCloseDt)) return { kind: "ongoing", isClosed, date: null, daysLeft: null };
  if (/채용\s*시/.test(job.receiptCloseDt)) return { kind: "onHire", isClosed, date: null, daysLeft: null };
  const date = parseJobDeadlineDate(job.receiptCloseDt) ?? getKoreanDate(job.expiresAt);
  return date == null
    ? { kind: "unknown", isClosed, date: null, daysLeft: null }
    : { kind: "fixed", isClosed, date, daysLeft: daysBetween(getKoreanDate(now)!, date) };
}

/**
 * What a posting's own words add to the deadline it was registered with: `본문에는
 * ‘접수 : 12.6까지’`, `채용되면 더 일찍 마감될 수 있어요`, or null for nothing.
 */
export function closingNote(job: ClosingText, closing: JobClosing, now = new Date()): string | null {
  if (closing.isClosed) return null;
  if (closing.date == null) {
    return mayBeOver(job, closing, now) ? "올라온 지 오래된 공고일 수 있어요. 아직 뽑는지 확인해 보세요." : null;
  }
  const words = otherEnd(job, closing);
  if (words != null) return saidInText(words);
  return UNTIL_HIRED.test(textOf(job)) ? "채용되면 더 일찍 마감될 수 있어요" : null;
}

/** The posting's own words, where they end on another day than its deadline. */
export function otherEnd(job: ClosingText, closing: JobClosing): string | null {
  if (closing.date == null || closing.isClosed) return null;
  const [, deadlineMonth, deadlineDay] = closing.date.split("-").map(Number);
  let other: string | null = null;
  for (const line of textOf(job).split("\n")) {
    if (OTHER_DATE.test(line)) continue;
    for (const match of line.matchAll(UNTIL)) {
      const month = Number(match[1] ?? match[3]);
      const day = Number(match[2] ?? match[4]);
      if (month < 1 || month > 12 || day < 1 || day > 31) continue;
      // One that is the same settles it.
      if (month === deadlineMonth && day === deadlineDay) return null;
      other ??= quoteText(line, match);
    }
  }
  return other;
}

function textOf(job: ClosingText): string {
  return [job.wantedTitle, job.jobCont, job.selMthd, job.rcptMthd, job.etcHopeCont].join("\n").replaceAll("\r", "\n");
}

/**
 * Whether a posting without a deadline may be long over: "2022년 간호사 상시채용공고",
 * still up on a hospital's page.
 */
export function mayBeOver(job: Pick<JobPosting, "wantedTitle" | "postedAt">, closing: JobClosing, now = new Date()): boolean {
  if (closing.isClosed || closing.date != null) return false;
  const posted = getKoreanDate(job.postedAt);
  const today = getKoreanDate(now)!;
  if (posted != null && daysBetween(posted, today) > 180) return true;
  const years = Array.from(job.wantedTitle.matchAll(/(?<!\d)20[12]\d(?!\d)/g), (match) => Number(match[0]));
  // A year's hiring can run into the next spring.
  return years.length > 0 && years.every((year) => (posted ?? today) > `${year + 1}-03-01`);
}

// "접수기간 : 채용시까지", "적합자 채용 시 조기 마감될 수 있습니다", "수시채용"
const UNTIL_HIRED = /(?:채용|충원)\s*(?:시|될\s*때|되면)\s*(?:까지|(?:조기\s*)?마감)|조기\s*(?:에\s*)?(?:마감|종료)|(?:상시|수시)\s*(?:채용|모집)/;

const DATE = String.raw`(?:['’‘]?(?:20)?\d\d\s*[.년/-]\s*)?(\d{1,2})\s*[.월/-]\s*(\d{1,2})(?!\d)`;
// "접수 : '26.11.23(월)~12.6(일)까지", but not "계약직 (채용일~2027.3.31)"
const UNTIL = new RegExp(
  String.raw`(?:접수|모집|공고|지원|원서|응시|제출|마감)[^\n]{0,40}?`
  + String.raw`(?:[~∼〜～]\s*${DATE}|${DATE}\s*일?\s*(?:\([^)]*\))?\s*(?:까지|마감))`,
  "g",
);
const OTHER_DATE = /면접|발표|임용|합격|계약\s*기간|채용일|근무\s*기간/;
