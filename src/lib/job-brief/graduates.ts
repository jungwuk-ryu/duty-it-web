import type { JobPosting } from "../schemas/job";
import { getKoreanDate } from "../seo-date";
import { quoteText } from "./text";

type Fields = Pick<JobPosting, "sourceType" | "enterTpNm" | "wantedTitle" | "jobCont" | "certificate" | "etcPfCond" | "selMthd" | "submitDoc" | "etcHopeCont">;

// "2027년 2월 졸업예정자", "간호사 면허 소지자 또는 취득 예정자", "졸업예정증명서"
const GRADUATING = /졸업\s*예정|(?:면허|자격)[^\n.]{0,20}취득\s*예정/g;
const TURNED_AWAY = /제외|불가|안\s*[되됨]|아님/;

/**
 * Whether a posting takes nurses who have yet to graduate. Not when it turns them away,
 * and not when it was written for the class of a year gone by.
 */
export function takesGraduating(job: Fields, now = new Date()): boolean {
  // A standard document checklist can offer a graduation certificate even
  // when a hospital requires an existing licence or professional experience.
  const qualifiedOnly = job.sourceType === "HOSPITAL" &&
    (job.enterTpNm === "경력" || /면허(?:증)?\s*(?:소지|보유)/.test(job.certificate));
  const documents = qualifiedOnly ? job.submitDoc.replace(/졸업\s*예정\s*증명서/g, "") : job.submitDoc;
  const text = [job.wantedTitle, job.certificate, job.jobCont, job.etcPfCond, job.selMthd, documents, job.etcHopeCont].join("\n").replaceAll("\r", "\n");
  const quotes = Array.from(text.matchAll(GRADUATING), (match) => quoteText(text, match))
    // A public institution's one posting hires for many occupations.
    .filter((quote) => job.sourceType !== "ALIO" || /간호(?:사|직|부|\s*\(?학\)?과)/.test(quote));
  if (quotes.length === 0 || quotes.some((quote) => TURNED_AWAY.test(quote))) return false;
  const years = quotes.flatMap(yearsIn);
  const named = years.length > 0 ? years : yearsIn(job.wantedTitle);
  return named.length === 0 || Math.max(...named) >= nextClass(now);
}

/** "2027년", "27학년도", but not "경력 10년 이상". */
function yearsIn(text: string): number[] {
  return Array.from(text.matchAll(/(?<!\d|경력\s?)(?:20)?(\d\d)\s*(?:년|학년)(?!\s*(?:이상|이하|미만|차|간))/g), (match) => 2000 + Number(match[1]));
}

/** The year of those about to graduate: schools do so in February. */
function nextClass(now: Date): number {
  const [year, month] = getKoreanDate(now)!.split("-").map(Number);
  return month > 2 ? year + 1 : year;
}
