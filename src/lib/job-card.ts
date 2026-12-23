import "server-only";

import type { JobBrief } from "./job-brief/brief";
import { payAmount, type JobPayPeriod } from "./job-brief/pay";
import { careerLabel } from "./job-brief/requirements";
import type { JobShift } from "./job-brief/shift";
import { hoursSummary } from "./job-brief/work-hours";
import { getJobDeadline } from "./job-detail";
import { getJobLocationSummary } from "./job-list-summary";
import type { JobPosting } from "./schemas/job";

/** The answers a card has room for. Null where the posting does not say. */
export type JobCardFacts = {
  deadline: { label: string; isCounting: boolean };
  /** `월 280만원 이상` */
  pay: string | null;
  /** `3교대`, `09:00 – 18:00` */
  hours: string | null;
  shifts: JobShift[];
  career: string | null;
  contract: string | null;
  place: string;
};

const PER: Record<JobPayPeriod, string> = { year: "연", month: "월", day: "일", hour: "시" };

export function getJobCardFacts(job: JobPosting, brief: JobBrief, now = new Date()): JobCardFacts {
  const { closing, pay, payText, hours, requirements: { career }, contract } = brief;
  const counting = getJobDeadline(brief, now);
  return {
    deadline: {
      label: closing.isClosed ? "마감" : counting.isCounting ? counting.lead! : { onHire: "채용 시 마감", ongoing: "상시 채용", unknown: "마감일 미등록", fixed: "" }[closing.kind],
      isCounting: counting.isCounting,
    },
    pay: pay ? `${PER[pay.period]} ${payAmount(pay)}` : payText && payText.length <= 20 ? payText : null,
    hours: hours && hoursSummary(hours),
    shifts: hours?.shifts ?? [],
    career: career && careerLabel(career),
    contract: contract?.label ?? null,
    place: getJobLocationSummary(job.workRegion),
  };
}
