import "server-only";

import type { JobBrief } from "./job-brief/brief";
import { payAmount, type JobPayPeriod } from "./job-brief/pay";
import { careerLabel } from "./job-brief/requirements";
import { hoursSummary } from "./job-brief/work-hours";
import { getJobDeadline } from "./job-detail";
import { getJobLocationSummary } from "./job-list-summary";
import { getJobTitle } from "./jobs";
import type { JobPosting } from "./schemas/job";
import type { JobCardData } from "./schemas/job-card";

const PER: Record<JobPayPeriod, string> = { year: "연", month: "월", day: "일급", hour: "시급" };

/** The answers a card has room for. */
export function getJobCard(job: JobPosting, brief: JobBrief, now = new Date()): JobCardData {
  const { closing, pay, payText, hours, requirements: { career }, contract } = brief;
  const counting = getJobDeadline(brief, now);
  return {
    id: job.id,
    title: getJobTitle(job),
    employer: job.company.corpNm || "기관 이름 미등록",
    isBookmarked: job.isBookmarked,
    deadline: {
      label: closing.isClosed ? "마감" : brief.mayBeOver ? "오래된 공고" : counting.isCounting ? counting.lead! : { onHire: "채용 시 마감", ongoing: "상시 채용", unknown: "마감일 미등록", fixed: "" }[closing.kind],
      isCounting: counting.isCounting,
    },
    pay: pay ? `${PER[pay.period]} ${payAmount(pay)}` : payText && payText.length <= 20 ? payText : null,
    hours: hours && hoursSummary(hours),
    shifts: hours?.shifts ?? [],
    career: brief.takesGraduating ? `${career ? `${careerLabel(career)} · ` : ""}졸업예정자 가능` : career && careerLabel(career),
    contract: contract?.label ?? null,
    place: getJobLocationSummary(job.workRegion),
  };
}
