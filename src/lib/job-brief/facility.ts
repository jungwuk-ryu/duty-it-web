import type { JobPosting } from "../schemas/job";

/**
 * What kind of employer a posting is from. DuIt does not say, so it is read from the
 * company's name, the posting's title and the industry, by the rules the DuIt app and
 * its widgets follow.
 */
export type FacilityType = "HOSPITAL" | "CARE_HOSPITAL" | "CARE_FACILITY" | "OTHER";

export const FACILITY_LABELS: Record<FacilityType, string> = {
  HOSPITAL: "병원·의원",
  CARE_HOSPITAL: "요양병원",
  CARE_FACILITY: "요양원·복지시설",
  OTHER: "그 외",
};

const TRANSPORT = /이송단|구급차|응급환자이송/;
const ELDERLY_HOSPITAL = /요양병원|노인병원|노인전문병원/;
const HOSPITAL = /병원|의원|의료원|의학원|암센터|혈액원|보건소/;
const MEDICAL_INDUSTRY = /병원|의원|의료업|보건업/;
const CARE_FACILITY = /요양원|요양센터|복지|재가|주간보호|주야간|데이케어|방문|실버|양로|케어|노인/;
const CARE_INDUSTRY = /노인|복지|요양/;

export function getFacilityType(job: Pick<JobPosting, "wantedTitle"> & { company: Pick<JobPosting["company"], "corpNm" | "indTpCdNm"> }): FacilityType {
  const text = `${job.company.corpNm} ${job.wantedTitle}`;
  const industry = job.company.indTpCdNm;
  if (TRANSPORT.test(text)) return "OTHER";
  if (ELDERLY_HOSPITAL.test(text) || industry.includes("요양 병원")) return "CARE_HOSPITAL";
  if (HOSPITAL.test(text)) return "HOSPITAL";
  const looksLikeCare = CARE_FACILITY.test(text);
  if (MEDICAL_INDUSTRY.test(industry) && !looksLikeCare) return "HOSPITAL";
  return looksLikeCare || CARE_INDUSTRY.test(industry) ? "CARE_FACILITY" : "OTHER";
}
