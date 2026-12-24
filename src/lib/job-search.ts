import "server-only";

import type { JobClosingKind } from "./job-brief/closing";
import { byDeadline, byNewest, isPartTime, type MarketJob } from "./job-market";
import type { JobCloseType, JobEmploymentType, JobFilters } from "./job-query";
import { getWorkRegionCodes, getWorkRegionNames } from "./job-regions";
import { JOB_TYPES } from "./job-types";
import { getJobTitle } from "./jobs";
import { createWordSearch, placeNames } from "./word-search";

const searchByWords = createWordSearch<MarketJob>((entry) => {
  const { job, brief } = entry;
  const employer = job.company.corpNm;
  return {
    names: [
      getJobTitle(job), employer, job.jobsNm, brief.duties?.department,
      /대학교|의과대학|대병원/.test(employer) ? "대학병원" : null,
      ...getWorkRegionCodes(job.workRegion).flatMap(getWorkRegionNames), ...placeNames(job.workRegion),
      ...JOB_TYPES.filter((type) => type.matches(entry)).flatMap(({ label, also = [] }) => [...label.split("·"), ...also]),
      ...brief.contract?.label.split("·") ?? [], brief.closing.kind === "ongoing" ? "상시 채용" : null,
    ],
    text: [job.jobCont, job.pfCond, job.etcPfCond, job.certificate, job.workdayWorkhrCont, job.etcWelfare, job.etcHopeCont, job.selMthd].join("\n"),
  };
}, /간호|채용|공고|모집|구인|구직|일자리/g);

const CLOSINGS: Record<JobCloseType, JobClosingKind> = { FIXED: "fixed", ON_HIRE: "onHire", ONGOING: "ongoing" };
const CONTRACTS: Record<Exclude<JobEmploymentType, "PART_TIME">, RegExp> = {
  FULL_TIME: /^(?:정규직|무기계약직?|공무직|공무원)$/, CONTRACT: /^(?:계약직|기간제|임시직|촉탁직|비정규직)/, DISPATCH: /파견/, INTERN: /인턴/, ETC: /기타/,
};

/**
 * The open postings that fit what was asked for, of whatever kind. The API looks for a
 * keyword in the title, the employer's name and the duties only, and its regions know no
 * address of 전남광주통합특별시.
 */
export function findJobs(jobs: readonly MarketJob[], { searchKeyword, workRegion, employmentType, closeType, sort }: Omit<JobFilters, "type">): MarketJob[] {
  const fitting = byNewest(jobs).filter(({ job, brief }) => {
    if (workRegion) {
      const codes = getWorkRegionCodes(job.workRegion);
      if (workRegion === "ETC" ? codes.length > 0 : !codes.includes(workRegion)) return false;
    }
    if (closeType && brief.closing.kind !== CLOSINGS[closeType]) return false;
    if (!employmentType) return true;
    return employmentType === "PART_TIME" ? isPartTime(brief) : brief.contract?.label.split("·").some((kind) => CONTRACTS[employmentType].test(kind)) ?? false;
  });
  const found = searchByWords(fitting, searchKeyword);
  if (sort) return sort === "deadline" ? byDeadline(found) : byNewest(found);
  // Those that may be over stay last, however well they fit.
  return found.sort((a, b) => Number(a.brief.mayBeOver) - Number(b.brief.mayBeOver));
}
