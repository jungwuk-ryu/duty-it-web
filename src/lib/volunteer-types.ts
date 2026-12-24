import type { VolunteerProgram } from "./schemas/volunteer";
import { isOnline } from "./volunteers";

/** A kind of volunteering people look for by name, with a page of its own. */
export type VolunteerType = {
  /** Its page's address: /volunteers/types/hospital. */
  slug: string;
  /** `병원`, on a chip. */
  label: string;
  /** `병원 봉사활동` */
  heading: string;
  /** What is counted as one, for the reader. */
  rule: string;
  /** What else people search for it by. */
  also?: readonly string[];
  matches: (program: VolunteerProgram) => boolean;
};

const nameOf = ({ title, organization }: VolunteerProgram) => `${title} ${organization.name}`;
const textOf = (program: VolunteerProgram) => `${nameOf(program)} ${program.summary ?? ""}`;
const named = (words: RegExp) => (program: VolunteerProgram) => words.test(nameOf(program));
const told = (words: RegExp) => (program: VolunteerProgram) => words.test(textOf(program));

const CARE_HOME = /요양병원|요양원|실버케어|케어센터|주간보호/;
const HOSPITAL = /병원|의료원|메디컬|암센터|의원(?!회)|재활원/;
// Named like a hospital, and looked for by other names.
const NOT_HOSPITAL = /요양병원|보건의료원|동물병원/g;

export const VOLUNTEER_TYPES: readonly VolunteerType[] = [
  {
    slug: "hospital", label: "병원", heading: "병원 봉사활동",
    rule: "병원과 의료원, 의원에서 하는 봉사예요. 요양병원은 따로 모았어요.",
    matches: (program) => !CARE_HOME.test(program.organization.name) && HOSPITAL.test(nameOf(program).replace(NOT_HOSPITAL, "")),
  },
  {
    slug: "care", label: "요양병원·요양원", heading: "요양병원·요양원 봉사활동",
    rule: "요양병원과 요양원, 주간보호센터에서 하는 봉사예요.", also: ["주간보호"],
    matches: named(CARE_HOME),
  },
  {
    slug: "health-center", label: "보건소", heading: "보건소 봉사활동",
    rule: "보건소와 보건지소, 건강생활지원센터에서 하는 봉사예요.",
    matches: named(/보건소|보건지소|보건진료소|보건의료원|건강생활지원센터/),
  },
  {
    slug: "dementia", label: "치매안심센터", heading: "치매안심센터·치매 예방 봉사활동",
    rule: "치매안심센터에서 하거나 치매 예방을 돕는 봉사예요.",
    matches: told(/치매/),
  },
  {
    slug: "blood-donation", label: "헌혈", heading: "헌혈의집·헌혈 캠페인 봉사활동",
    rule: "헌혈의집과 헌혈카페, 헌혈 캠페인 봉사예요.",
    matches: told(/헌혈|혈액원/),
  },
  {
    slug: "mental-health", label: "정신건강", heading: "정신건강 봉사활동",
    rule: "정신건강복지센터와 정신건강의학과 낮병원에서 하거나 자살 예방을 돕는 봉사예요.",
    matches: told(/정신건강|정신의료|정신재활|마음건강|중독관리|자살/),
  },
  {
    slug: "hospice", label: "호스피스", heading: "호스피스 봉사활동",
    rule: "호스피스·완화의료 병동에서 하는 봉사예요.",
    matches: told(/호스피스|완화의료/),
  },
  {
    slug: "medical", label: "의료봉사", heading: "의료봉사·무료 진료 봉사활동",
    rule: "의료봉사단과 무료 진료소에서 진료를 돕는 봉사예요.", also: ["무료 진료"],
    matches: ({ title, summary }) => /의료\s*봉사(?!회)|의료\s*부스|(?:무료|나눔)\s*진료|진료소/.test(`${title} ${summary ?? ""}`),
  },
  {
    slug: "nursing", label: "간호 역량", heading: "간호 역량을 쓰는 봉사활동",
    rule: "활력징후 측정과 진료 보조처럼 간호 역량을 쓰거나, 간호학생·간호사를 찾는 봉사예요.",
    matches: ({ category }) => category === "NURSING",
  },
  {
    slug: "weekend", label: "주말", heading: "주말 병원·보건 봉사활동",
    rule: "토요일이나 일요일에 할 수 있는 봉사예요.",
    matches: ({ weekdays }) => weekdays.includes("SATURDAY") || weekdays.includes("SUNDAY"),
  },
  {
    slug: "online", label: "비대면", heading: "비대면 보건 봉사활동",
    rule: "집에서 할 수 있는 봉사예요.", also: ["재택", "온라인"],
    matches: isOnline,
  },
];

export function findVolunteerType(slug: string): VolunteerType | null {
  return VOLUNTEER_TYPES.find((type) => type.slug === slug) ?? null;
}

export function volunteerTypeHref({ slug }: VolunteerType): string {
  return `/volunteers/types/${slug}`;
}

const OTHER_SKILLS = /미용|이발|커트|컷트|네일|공연|연주|악기|약사/;

/** Whether nursing is any help in it. Hospitals look for hairdressers and musicians, too: those are listed, but not picked. */
export function suitsNurses({ title, summary }: Pick<VolunteerProgram, "title" | "summary">): boolean {
  return !OTHER_SKILLS.test(`${title} ${summary ?? ""}`);
}
