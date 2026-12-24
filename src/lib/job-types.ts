import "server-only";

import { takesNewcomers } from "./job-brief/requirements";
import { quoteText } from "./job-brief/text";
import { getShiftKinds, isPartTime, type JobSort, type MarketJob, type ShiftKind } from "./job-market";
import { daysUntil } from "./korean-day";

/** A kind of job nurses look for by name, with a page of its own. */
export type JobType = {
  /** Its page's address: /jobs/types/night. */
  slug: string;
  /** `나이트 전담`, on a chip. */
  label: string;
  /** `나이트 전담 간호사 채용` */
  heading: string;
  group: "terms" | "unit" | "place";
  /** What is counted as one, for the reader. */
  rule: string;
  /** What else people search for it by. */
  also?: readonly string[];
  matches: (job: MarketJob) => boolean;
  /** How its page starts out, if not with the latest. */
  sort?: JobSort;
};

export const JOB_TYPE_GROUPS: Record<JobType["group"], string> = {
  terms: "근무 조건", unit: "부서·업무", place: "일하는 곳",
};

// A unit counts when the title or the department names it. Duties mention many others.
const unitText = ({ job, brief }: MarketJob) => `${job.wantedTitle} ${brief.duties?.department ?? ""}`;
const inUnit = (words: RegExp) => (job: MarketJob) => words.test(unitText(job));
const onShift = (kind: ShiftKind) => ({ brief }: MarketJob) => getShiftKinds(brief).includes(kind);

const DORMITORY = /기숙사|숙소|사택|관사/g;
const SAYS_NO = /[xX×✕]|없|불가|미\s?제공|미\s?운영|제외|아님/;

/** Whether a posting offers a place to live. Several say that they do not. */
export function offersDormitory({ job, brief }: Pick<MarketJob, "job" | "brief">): boolean {
  if (brief.welfare.perks.some((perk) => /기숙사|숙소|사택|관사/.test(perk) && !SAYS_NO.test(perk))) return true;
  const text = [job.wantedTitle, job.jobCont, job.etcWelfare, job.etcHopeCont, job.etcPfCond].join("\n");
  return Array.from(text.matchAll(DORMITORY)).some((match) => {
    const quote = quoteText(text, match);
    return quote != null && !SAYS_NO.test(quote);
  });
}

export const JOB_TYPES: readonly JobType[] = [
  {
    slug: "newcomers", label: "신규 가능", heading: "신규 간호사 채용", group: "terms",
    rule: "신입을 뽑거나 경력을 따지지 않는 공고예요.", also: ["신규", "신입", "신졸"],
    matches: ({ brief: { requirements: { career } } }) => career != null && takesNewcomers(career),
  },
  {
    slug: "graduating", label: "졸업예정자", heading: "졸업예정 간호사 채용", group: "terms",
    rule: "졸업예정자도 지원할 수 있다고 적은 공고예요. 지난 졸업 연도를 적은 공고는 뺐어요.", also: ["예비", "간호대학생", "간호학생", "간호대생"],
    matches: ({ brief }) => brief.takesGraduating && !brief.mayBeOver,
  },
  {
    slug: "closing-soon", label: "이번 주 마감", heading: "마감 임박 간호사 채용", group: "terms", sort: "deadline",
    rule: "오늘부터 7일 안에 접수가 끝나는 공고예요.", also: ["마감 임박"],
    matches: ({ brief: { closing: { date } } }) => date != null && daysUntil(date) >= 0 && daysUntil(date) <= 7,
  },
  {
    slug: "three-shifts", label: "3교대", heading: "3교대 간호사 채용", group: "terms",
    rule: "데이·이브닝·나이트를 돌아가며 일하는 자리가 있는 공고예요.",
    matches: onShift("three"),
  },
  {
    slug: "night", label: "나이트 전담", heading: "나이트 전담 간호사 채용", group: "terms",
    rule: "밤 근무만 맡는 자리가 있는 공고예요. 나이트 킵이라고도 적어요.", also: ["나이트 킵", "야간 전담"],
    matches: onShift("night"),
  },
  {
    slug: "day-evening", label: "데이·이브닝", heading: "데이·이브닝 간호사 채용", group: "terms",
    rule: "밤 근무 없이 데이와 이브닝만 일하는 자리가 있는 공고예요.",
    matches: onShift("dayEvening"),
  },
  {
    slug: "daytime", label: "상근·주간", heading: "상근 간호사 채용", group: "terms",
    rule: "낮에 일하는 자리가 있는 공고예요. 요일마다 시간이 다른 곳도 있어요.", also: ["주간 근무", "통상 근무"],
    matches: onShift("daytime"),
  },
  {
    slug: "part-time", label: "시간제", heading: "시간제 간호사 채용", group: "terms",
    rule: "하루나 한 주에 일하는 시간이 짧은 시간제 공고예요.", also: ["파트타임", "아르바이트", "알바"],
    matches: ({ brief }) => isPartTime(brief),
  },
  {
    slug: "dormitory", label: "기숙사", heading: "기숙사 있는 간호사 채용", group: "terms",
    rule: "기숙사나 숙소를 적은 공고예요. 들어갈 수 있는 조건은 공고마다 달라요.", also: ["숙소", "사택"],
    matches: offersDormitory,
  },
  {
    slug: "operating-room", label: "수술실·회복실", heading: "수술실 간호사 채용", group: "unit",
    rule: "수술실이나 회복실에서 일하는 공고예요.",
    matches: inUnit(/수술실|수술\s*간호|수술\s*전담|마취\s*(?:과|회복)|회복실|스크럽/),
  },
  {
    slug: "icu", label: "중환자실", heading: "중환자실 간호사 채용", group: "unit",
    rule: "중환자실이나 집중치료실에서 일하는 공고예요.", also: ["집중치료실", "ICU"],
    matches: inUnit(/중환자|집중\s*치료|ICU/i),
  },
  {
    slug: "emergency", label: "응급실", heading: "응급실 간호사 채용", group: "unit",
    rule: "응급실이나 응급의료센터에서 일하는 공고예요.",
    matches: inUnit(/응급(?!\s*(?:구조|환자\s*이송|처치))/),
  },
  {
    slug: "outpatient", label: "외래·주사실", heading: "외래 간호사 채용", group: "unit",
    rule: "외래 진료실이나 주사실에서 일하는 공고예요.",
    matches: inUnit(/외래|주사실/),
  },
  {
    slug: "dialysis", label: "인공신장실", heading: "인공신장실 간호사 채용", group: "unit",
    rule: "인공신장실(투석실)에서 일하는 공고예요.", also: ["투석실", "혈액 투석"],
    matches: inUnit(/인공\s*신장|투석/),
  },
  {
    slug: "endoscopy-checkup", label: "내시경·검진", heading: "내시경실·검진센터 간호사 채용", group: "unit",
    rule: "내시경실이나 건강검진센터에서 일하는 공고예요.", also: ["건강검진"],
    matches: inUnit(/내시경|검진|건진/),
  },
  {
    slug: "maternity", label: "분만·신생아", heading: "분만실·신생아실 간호사 채용", group: "unit",
    rule: "분만실, 신생아실, 산후조리원에서 일하는 공고예요.",
    matches: inUnit(/분만|신생아|산후|조리원|NICU/i),
  },
  {
    slug: "infection-control", label: "감염관리", heading: "감염관리 간호사 채용", group: "unit",
    rule: "감염관리를 맡는 공고예요.",
    matches: inUnit(/감염/),
  },
  {
    slug: "home-visit", label: "방문간호", heading: "방문간호사 채용", group: "unit",
    rule: "집을 찾아가 돌보는 방문간호 공고예요.",
    matches: inUnit(/방문\s*간호|방문\s*요양|가정\s*간호/),
  },
  {
    slug: "review", label: "보험심사", heading: "보험심사 간호사 채용", group: "unit",
    rule: "보험심사나 청구를 맡는 공고예요.",
    matches: inUnit(/보험\s*심사|심사\s*(?:간호|평가|청구|팀)|심사과/),
  },
  {
    slug: "care-hospitals", label: "요양병원", heading: "요양병원 간호사 채용", group: "place",
    rule: "요양병원에서 일하는 공고예요.",
    matches: ({ brief }) => brief.facility === "CARE_HOSPITAL",
  },
  {
    slug: "care-homes", label: "요양원·복지시설", heading: "요양원·복지시설 간호사 채용", group: "place",
    rule: "요양원, 주간보호센터, 재가센터 같은 복지시설에서 일하는 공고예요.",
    matches: ({ brief }) => brief.facility === "CARE_FACILITY",
  },
  {
    slug: "public", label: "공공기관", heading: "공공기관 간호사 채용", group: "place",
    rule: "공공기관 채용정보 잡알리오에 올라온 공고예요. 다른 직종을 함께 뽑는 공고가 많아요.",
    matches: ({ job }) => job.sourceType === "ALIO",
  },
];

export function findJobType(slug: string): JobType | null {
  return JOB_TYPES.find((type) => type.slug === slug) ?? null;
}

export function jobTypeHref(type: Pick<JobType, "slug">): string {
  return `/jobs/types/${type.slug}`;
}
