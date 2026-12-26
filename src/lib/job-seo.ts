import "server-only";

import { cache } from "react";
import { tidyAddress } from "./job-brief/address";
import { readJobBrief, type JobBrief } from "./job-brief/brief";
import { plainName } from "./job-brief/employer";
import { homepage } from "./job-brief/homepage";
import { payAmount, PAY_PERIOD_LABELS } from "./job-brief/pay";
import { getWorkplaces, REGION_LABELS } from "./job-brief/places";
import { careerLabel, takesNewcomers, type PositionNeeds } from "./job-brief/requirements";
import { shiftText } from "./job-brief/shift";
import { hoursSummary, isHoursInDoubt, weekFacts } from "./job-brief/work-hours";
import { getJobLocationSummary } from "./job-list-summary";
import { getJobRegions, jobRegionHref } from "./job-regions";
import { getJobSource } from "./job-source";
import { getJobDeadlineLabel, getJobTitle, getJobValidThrough, isJobOpen } from "./jobs";
import type { JobPosting } from "./schemas/job";
import { getIsoDateTime } from "./seo-date";
import { getBreadcrumbList, SITE_ORIGIN } from "./seo";
import { isHttpUrl } from "./url";

/** Of a title in the description: the wards come early, and what follows them is cut in results anyway. */
const LONGEST_SUBJECT = 45;

/** A posting's brief, read once for a page's metadata and its body. */
export const getJobBrief = cache((job: JobPosting) => readJobBrief(job));

export function getJobCanonicalUrl(id: number): string {
  return `${SITE_ORIGIN}/jobs/${id}`;
}

const squash = (text: string) => text.replace(/[^\p{L}\p{N}]/gu, "");

/** The occupation without Work24's code: "간호사(304000)". */
export function getJobOccupation(job: Pick<JobPosting, "jobsNm">): string {
  return job.jobsNm.replace(/\s*\(\d+\)\s*$/, "").trim();
}

/**
 * The page's title: who is hiring and for what, then where. Employers call many
 * postings just "간호사 모집", which names nothing in a list of search results.
 */
export function getJobPageTitle(job: JobPosting): string {
  const title = getJobTitle(job).replace(/\s+/g, " ").trim();
  const employer = plainName(job.company.corpNm);
  const isNamed = employer.split(/\s+/).some((word) => squash(word).length > 2 && squash(title).includes(squash(word)));
  const subject = !employer || isNamed ? title : `${employer} ${title}`;
  const place = job.workRegion ? getJobLocationSummary(job.workRegion) : "";
  // An address that names no region is no place to search by.
  const where = place && place.length <= 12 ? `${place} 간호사 채용` : "간호사 채용";
  return subject.length > 48 ? `${subject} | 듀잇` : `${subject} | ${where} | 듀잇`;
}

/** The title without the employer in front of it, however spaced or bracketed: "[목동병원] 간호사 모집" → "간호사 모집". */
function titleAfterEmployer(title: string, employer: string): string {
  const [, name = "", afterName = ""] = /^[[(<【]([^\])>】]*)[\])>】]\s*(.+)$/.exec(title) ?? [];
  if (name.split(" ").some((word) => squash(word).length > 2 && squash(employer).includes(squash(word)))) return afterName;
  const spelled = [...squash(employer)].join("[^\\p{L}\\p{N}]*");
  return spelled && title.replace(new RegExp(`^[^\\p{L}\\p{N}]*${spelled}(?![\\p{L}\\p{N}])[^\\p{L}\\p{N}[(<【]*`, "u"), "") || title;
}

/** The answers a search result has room for, in the order nurses ask them. */
export function getJobMetadataDescription(job: JobPosting, brief: JobBrief = getJobBrief(job)): string {
  const { pay, payText, hours, contract, requirements } = brief;
  const place = job.workRegion ? getJobLocationSummary(job.workRegion) : "";
  const employer = plainName(job.company.corpNm);
  const who = employer ? `${employer}${place ? `(${place})` : ""} ` : place ? `${place} ` : "";
  const career = requirements.careerOtherwise == null ? requirements.career : null;
  const facts = [
    pay ? `${PAY_PERIOD_LABELS[pay.period]} ${payAmount(pay)}` : payText && payText.length <= 30 && !payText.includes("\n") ? `급여 ${payText}` : null,
    hours && !isHoursInDoubt(hours) ? hoursSummary(hours) : null,
    career ? careerLabel(career) : null,
    contract?.label,
  ].filter(Boolean);
  const until = !isJobOpen(job) ? "접수가 마감된 공고입니다."
    : brief.closing.kind === "fixed" ? `접수 마감 ${getJobDeadlineLabel(brief.closing.date!.replaceAll("-", ""))}`
    : brief.closing.kind === "onHire" ? "채용되면 마감됩니다."
    : brief.closing.kind === "ongoing" ? "상시 채용입니다."
    : "마감일은 원문에서 확인하세요.";
  // A hospital hires for several wards at once, and only the title tells those postings apart.
  const title = titleAfterEmployer(getJobTitle(job).replace(/\s+/g, " ").trim(), employer);
  const subject = title.length > LONGEST_SUBJECT ? `${title.slice(0, LONGEST_SUBJECT - 1).trimEnd()}…` : title.replace(/[.!\s]+$/, "");
  return [
    `${who}${getJobOccupation(job) || "간호"} 채용.`,
    facts.length > 0 ? `${facts.join(" · ")}.` : null,
    until,
    `‘${subject}’${subject.endsWith("공고") ? "" : " 공고"}의 근무 시간, 지원 자격, 복지, 전형 순서와 준비할 서류를 정리했습니다.`,
  ].filter(Boolean).join(" ").replace(/\s+/g, " ");
}

/** 듀잇 › 간호 채용 › 서울 › the posting; a posting open in several regions skips them. */
export function getJobBreadcrumbs(job: JobPosting) {
  const regions = getJobRegions(job.workRegion);
  return [
    { name: "듀잇", path: "/" },
    { name: "간호 채용", path: "/jobs" },
    ...(regions.length === 1 ? [{ name: regions[0].label, path: jobRegionHref(regions[0]) }] : []),
    { name: getJobTitle(job), path: `/jobs/${job.id}` },
  ];
}

export function getJobBreadcrumbStructuredData(job: JobPosting) {
  return getBreadcrumbList(getJobBreadcrumbs(job));
}

function getJobLocations(workRegion: string) {
  const places = getWorkplaces(workRegion);
  const names = Object.values(REGION_LABELS);
  if (places.length > 0) {
    return places.every((place) => names.includes(place)) ? places.map((place) => toPlace({ addressRegion: place })) : [];
  }
  const postalCode = workRegion.match(/^\s*\(?\s*(\d{5})\s*\)?(?!\d)/)?.[1];
  const address = tidyAddress(workRegion);
  const [region, ...rest] = address.split(" ");
  if (!(region in REGION_LABELS) && !names.includes(region)) return [];
  const locality = rest[0] && /^[가-힣]+[시군구]$/.test(rest[0]) ? rest.shift() : undefined;
  return [toPlace({
    addressRegion: region,
    ...(locality ? { addressLocality: locality } : {}),
    ...(rest.length > 0 ? { streetAddress: rest.join(" ") } : {}),
    ...(postalCode ? { postalCode } : {}),
  })];
}

type PlaceAddress = { addressRegion: string; addressLocality?: string; streetAddress?: string; postalCode?: string };

function toPlace(address: PlaceAddress) {
  return { "@type": "Place", address: { "@type": "PostalAddress", addressCountry: "KR", ...address } };
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function getJobDescriptionHtml(job: JobPosting): string {
  const sections = [
    ["직무 내용", job.jobCont], ["근무지", job.workRegion], ["고용 형태", job.empTpNm],
    ["급여", job.salTpNm], ["근무 조건", job.workdayWorkhrCont], ["경력", job.enterTpNm], ["학력", job.eduNm],
    ["자격", job.certificate], ["전공", job.major], ["외국어", job.forLang], ["컴퓨터 활용", job.compAbl],
    ["우대 조건", job.pfCond], ["기타 우대 조건", job.etcPfCond],
    ["4대 보험", job.fourIns], ["퇴직급여", job.retirepay], ["기타 복지", job.etcWelfare],
    ["접수 마감", job.receiptCloseDt], ["접수 방법", job.rcptMthd], ["제출 서류", job.submitDoc], ["전형 방법", job.selMthd],
    ["안내", job.etcHopeCont],
  ];
  return sections.filter(([, value]) => value).map(([label, value]) => `<p>${label}: ${escapeHtml(value).replace(/\r?\n/g, "<br>")}</p>`).join("");
}

/**
 * Whether the posting says enough to be described. Some hospital postings are only
 * a title and a link, and a description must not be the title again.
 */
function isDescribed(job: JobPosting): boolean {
  if (job.jobCont) return true;
  const typed = [job.certificate, job.pfCond, job.etcPfCond, job.selMthd, job.rcptMthd, job.submitDoc, job.etcHopeCont, job.workdayWorkhrCont, job.etcWelfare];
  return typed.join("").length >= 100;
}

// The pay as the employer gives it, by the period they give it for. Not an estimate,
// and nothing where the posting names two amounts.
function getBaseSalary({ pay, payOtherwise }: JobBrief) {
  if (!pay || payOtherwise != null) return null;
  const unitText = { year: "YEAR", month: "MONTH", day: "DAY", hour: "HOUR" }[pay.period];
  const amount = pay.to != null && pay.to !== pay.from ? { minValue: pay.from, maxValue: pay.to }
    : pay.isMinimum ? { minValue: pay.from } : { value: pay.from };
  return { "@type": "MonetaryAmount", currency: "KRW", value: { "@type": "QuantitativeValue", ...amount, unitText } };
}

function getExperience({ requirements: { career, careerOtherwise } }: JobBrief) {
  if (!career || careerOtherwise != null) return null;
  if (takesNewcomers(career)) return "no requirements";
  const months = Number(career.length?.match(/(\d+)년/)?.[1] ?? 0) * 12 + Number(career.length?.match(/(\d+)개월/)?.[1] ?? 0);
  return months > 0 ? { "@type": "OccupationalExperienceRequirements", monthsOfExperience: months } : null;
}

/** What it takes, by job where the posting hires for several. */
function getQualifications({ requirements }: JobBrief): string {
  const tell = ({ required, requiredText }: Pick<PositionNeeds, "required" | "requiredText">) => required.join(", ") || requiredText || "";
  const byJob = requirements.positions.map((position) => `${position.names.join(", ")}: ${tell(position)}`);
  return [...byJob, tell(requirements)].filter(Boolean).join("\n");
}

function getEducation({ requirements: { education } }: JobBrief) {
  if (!education) return null;
  if (education.endsWith("무관")) return "no requirements";
  const credentialCategory = /석사|박사|대학원/.test(education) ? "postgraduate degree"
    : /4년/.test(education) ? "bachelor degree"
    : /전문대|2~3년|초대졸/.test(education) ? "associate degree"
    : /고졸|고등학교/.test(education) ? "high school" : null;
  return credentialCategory ? { "@type": "EducationalOccupationalCredential", credentialCategory } : null;
}

const EMPLOYMENT_TYPES: Record<string, string[]> = {
  "10": ["FULL_TIME"], "11": ["PART_TIME"], "20": ["TEMPORARY"], "21": ["PART_TIME", "TEMPORARY"],
};

export function getJobStructuredData(job: JobPosting, now = new Date(), brief: JobBrief = readJobBrief(job, now)) {
  const datePosted = getIsoDateTime(job.postedAt);
  const locations = getJobLocations(job.workRegion);
  const title = getJobOccupation(job);
  // Do not substitute import dates, company addresses, or placeholder text for required facts.
  if (!isJobOpen(job, now) || brief.mayBeOver || !datePosted || Date.parse(datePosted) > now.getTime()
    || !job.company.corpNm || !title || !isDescribed(job) || locations.length === 0 || !isHttpUrl(job.dtlRecrContUrl)) return null;
  const url = getJobCanonicalUrl(job.id);
  const validThrough = getJobValidThrough(job);
  const sourceName = getJobSource(job).name;
  const site = homepage(job.company.homePg);
  const { hours, welfare } = brief;
  const workHours = hours && !isHoursInDoubt(hours) && !hours.isUnclear
    ? [...new Set([hoursSummary(hours), ...hours.shifts.map(shiftText), ...weekFacts(hours)])].filter(Boolean).join(", ") : "";
  // A public institution's posting counts everyone it hires, not only its nurses.
  const openings = job.sourceType !== "ALIO" && /^[1-9]\d{0,3}$/.test(job.collectPsncnt) ? Number(job.collectPsncnt) : null;
  const optional = {
    validThrough,
    employmentType: EMPLOYMENT_TYPES[job.empTpCd],
    baseSalary: getBaseSalary(brief),
    experienceRequirements: getExperience(brief),
    educationRequirements: getEducation(brief),
    qualifications: getQualifications(brief),
    workHours,
    jobBenefits: [...welfare.perks, welfare.insurance, welfare.retirement].filter(Boolean).join(", "),
    totalJobOpenings: openings,
    industry: job.company.indTpCdNm,
    identifier: job.wantedAuthNo && sourceName ? { "@type": "PropertyValue", name: sourceName, value: job.wantedAuthNo } : null,
  };
  return {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    "@id": `${url}#job`,
    url,
    mainEntityOfPage: url,
    title,
    description: getJobDescriptionHtml(job),
    datePosted,
    hiringOrganization: {
      "@type": "Organization",
      name: job.company.corpNm,
      ...(site ? { sameAs: site.url } : {}),
    },
    jobLocation: locations.length === 1 ? locations[0] : locations,
    ...Object.fromEntries(Object.entries(optional).filter(([, value]) => value)) as { [K in keyof typeof optional]?: NonNullable<(typeof optional)[K]> },
    // Applications continue on the source site or with the employer; this is not a direct-apply flow.
    directApply: false,
  };
}
