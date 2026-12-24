import type { JobPosting } from "@/src/lib/schemas/job";
import { getKoreanDate, parseJobDeadlineDate } from "./seo-date";

export function getJobValidThrough(job: Pick<JobPosting, "receiptCloseDt" | "expiresAt">): string | null {
    if (/채용\s*시|상시/.test(job.receiptCloseDt)) return null;
    // expiresAt is a sorting date at midnight, not an exact application deadline.
    const day = parseJobDeadlineDate(job.receiptCloseDt) ?? getKoreanDate(job.expiresAt);
    return day ? `${day}T23:59:59+09:00` : null;
}

export function isJobOpen(job: Pick<JobPosting, "isActive" | "receiptCloseDt" | "expiresAt">, now = new Date()): boolean {
    const deadline = getJobValidThrough(job);
    return job.isActive && (deadline == null || Date.parse(deadline) >= now.getTime());
}

export function getJobDeadlineLabel(receiptCloseDt: string): string {
    const value = receiptCloseDt.trim();
    const match = parseJobDeadlineDate(value)?.match(/^(\d{4})-(\d{2})-(\d{2})$/);

    if (!match) return value || "마감일 미정";

    const [, year, month, day] = match;
    return `${year}. ${Number(month)}. ${Number(day)}.`;
}

export function getJobTitle(job: JobPosting): string {
    // Some hospitals cut long titles in their own lists: "경력 간호사 채...", "3교...".
    const title = job.wantedTitle?.trim().replace(/채용?\s*(?:\.{2,}|…)$/, "채용").replace(/\s*(?:\.{3,}|…)$/, "…");
    return title || job.jobsNm || "제목 미정 채용 공고";
}
