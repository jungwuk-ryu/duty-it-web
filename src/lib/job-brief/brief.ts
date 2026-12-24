import "server-only";

import type { JobPosting } from "../schemas/job";
import { tidyAddress } from "./address";
import { parseApplication, type JobApplication } from "./application";
import { closingNote, mayBeOver, otherEnd, readClosing, type JobClosing } from "./closing";
import { endsWithinYear, parseContract, type JobContract } from "./contract";
import { parseDuties, type JobDuties } from "./duties";
import { getFacilityType, type FacilityType } from "./facility";
import { takesGraduating } from "./graduates";
import { isPayNamedIn, parsePay, payConverted, payOtherwise, type JobPay } from "./pay";
import { getWorkplaces } from "./places";
import { forNurses, readPositions } from "./positions";
import { parseRequirements, type JobRequirements } from "./requirements";
import { parseStation, type JobStation } from "./station";
import { textBlock } from "./text";
import { parseWelfare, type JobWelfare } from "./welfare";
import { isHoursInDoubt, parseWorkHours, tellsTimes, type JobShiftPattern, type JobWorkHours } from "./work-hours";

/**
 * A posting read for the answers a job seeker looks for. Employers write them
 * freely, so what cannot be told for sure stays in their own words.
 *
 * Reading stays on the server: the rules use lookbehind, which Safari before 16.4
 * cannot even parse. Pages hand client components the results.
 */
export type JobBrief = {
  facility: FacilityType;
  closing: JobClosing;
  /** What the posting's words add to its deadline. */
  closingNote: string | null;
  /** Still up, but likely not hiring any more. */
  mayBeOver: boolean;
  pay: JobPay | null;
  /** The pay by the year or the month, unless the job is over before a year is. */
  payConverted: string | null;
  /** The pay in the employer's words, when they name no amount. */
  payText: string | null;
  /** The posting's own words, where they name another amount. */
  payOtherwise: string | null;
  hours: JobWorkHours | null;
  contract: JobContract | null;
  requirements: JobRequirements;
  /** Whether nurses who have yet to graduate may apply. */
  takesGraduating: boolean;
  duties: JobDuties | null;
  welfare: JobWelfare;
  application: JobApplication;
  /** The address to read and to search a map for, or empty for several regions. */
  address: string;
  /** The regions of a posting that is open in several, and has no address. */
  workplaces: string[];
  station: JobStation | null;
  /** What the employer adds at the end. */
  note: string | null;
  /** What the posting leaves out and an applicant has to ask about. */
  toAsk: string[];
  /** What the posting tells in two ways, so that only the employer knows. */
  inDoubt: string[];
};

const ROTATES_THROUGH_NIGHTS: JobShiftPattern[] = ["three", "two", "eveningNight", "allShifts"];

export function readJobBrief(posting: JobPosting, now = new Date()): JobBrief {
  const job = forNurses(posting);
  const closing = readClosing(job, now);
  const pay = parsePay(job.salTpNm);
  const payInWords = payOtherwise(pay, `${job.jobCont}\n${job.workdayWorkhrCont}`);
  const payText = pay ? null : textBlock(job.salTpNm) ?? payInWords;
  const otherPay = payInWords === payText ? null : payInWords;
  const hours = parseWorkHours(job.workdayWorkhrCont, {
    title: job.wantedTitle,
    duties: job.jobCont,
    alsoTyped: [job.salTpNm, job.certificate, job.etcPfCond, job.etcWelfare, job.etcHopeCont].join("\n"),
  });
  const contract = parseContract(job.empTpNm, { title: job.wantedTitle, duties: job.jobCont });
  const requirements = parseRequirements({
    career: job.enterTpNm,
    education: job.eduNm,
    certificate: job.certificate,
    positions: posting.sourceType === "ALIO" ? readPositions(posting.certificate) : null,
    major: job.major,
    language: job.forLang,
    computer: job.compAbl,
    preference: job.pfCond,
    otherPreference: job.etcPfCond,
    duties: job.jobCont,
  });
  const rotates = hours?.patterns.some((pattern) => ROTATES_THROUGH_NIGHTS.includes(pattern)) ?? false;
  const asksOffs = rotates && !hours!.tellsOffs;
  const asksNights = rotates && !hours!.tellsNights;
  const workplaces = getWorkplaces(job.workRegion);
  const address = workplaces.length > 0 ? "" : tidyAddress(job.workRegion);

  return {
    facility: getFacilityType(job),
    closing,
    closingNote: closingNote(job, closing, now),
    mayBeOver: mayBeOver(job, closing, now),
    pay,
    payConverted: pay == null || (pay.period === "month" && contract != null && endsWithinYear(contract)) ? null : payConverted(pay),
    payText,
    payOtherwise: otherPay,
    hours,
    contract,
    requirements,
    takesGraduating: takesGraduating(job, now),
    duties: parseDuties(job.jobCont, { title: job.wantedTitle, startsWithDepartment: job.sourceType === "HOSPITAL" }),
    welfare: parseWelfare({
      insurance: job.fourIns,
      retirement: job.retirepay,
      others: job.etcWelfare,
      accessibility: job.disableCvntl,
      alsoTyped: requirements.perksText,
    }),
    application: parseApplication({ receipt: job.rcptMthd, selection: job.selMthd, documents: job.submitDoc }),
    address,
    workplaces,
    station: parseStation(job.nearLine, address),
    note: textBlock(job.etcHopeCont),
    toAsk: [
      ...(pay == null && !isPayNamedIn(payText ?? "") ? ["급여 금액"] : []),
      ...(hours == null ? ["근무 시간"] : !tellsTimes(hours) && !isHoursInDoubt(hours) ? ["정확한 근무 시간"] : []),
      ...(asksOffs && asksNights ? ["한 달 오프와 나이트 개수"]
        : asksOffs ? ["한 달 오프 개수"]
        : asksNights ? ["한 달 나이트 개수"]
        : []),
      ...(contract == null ? ["고용 형태"] : []),
      ...(closing.kind === "unknown" ? ["마감일"] : []),
    ],
    inDoubt: [
      ...(otherPay != null ? ["급여"] : []),
      ...(hours != null && isHoursInDoubt(hours) ? ["근무 시간"] : []),
      ...(requirements.careerOtherwise != null ? ["경력 조건"] : []),
      ...(contract?.otherwise != null ? ["고용 형태"] : []),
      ...(otherEnd(job, closing) != null ? ["마감일"] : []),
    ],
  };
}
