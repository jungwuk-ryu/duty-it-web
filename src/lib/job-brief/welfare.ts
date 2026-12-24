import { cleanText, splitOther, textBlock, textItems } from "./text";

/** What comes with the job besides pay. */
export type JobWelfare = {
  /** `기숙사`, `통근버스`, `직원 식당` */
  perks: string[];
  /** `4대 보험`, or `고용보험·산재보험` when it is not all four. */
  insurance: string | null;
  /** `퇴직연금` or `퇴직금` */
  retirement: string | null;
  /** Facilities for people with disabilities. */
  accessibility: string[];
  /** The employer's own words, where they are too long for `perks`. */
  text: string | null;
};

const INSURANCES = [
  ["국민연금", "국민연금"],
  ["의료보험", "건강보험"],
  ["고용보험", "고용보험"],
  ["산재보험", "산재보험"],
] as const;

export function hasWelfare({ perks, insurance, retirement, accessibility, text }: JobWelfare): boolean {
  return perks.length > 0 || insurance != null || retirement != null || accessibility.length > 0 || text != null;
}

/** What people ask about first, in a sentence. */
export function welfareHeadline({ perks, insurance, retirement, text }: JobWelfare): string {
  const has = (word: string) => perks.some((perk) => perk.includes(word));
  const studies = has("교육비");
  if (has("기숙사") && has("통근버스")) return "기숙사와 통근버스가 있어요";
  if (has("기숙사")) return studies ? "기숙사가 있고 교육비도 지원해요" : "기숙사가 있어요";
  if (has("통근버스")) return studies ? "통근버스가 있고 교육비도 지원해요" : "통근버스가 있어요";
  if (studies) return "교육비를 지원해요";
  if (has("학자금")) return "자녀 학자금을 지원해요";
  if (perks.length > 0 || text != null) return "이런 복지가 있어요";
  if (insurance != null && retirement != null) return `${insurance}과 ${retirement}이 있어요`;
  if (insurance != null || retirement != null) return `${insurance ?? retirement}이 있어요`;
  return "장애인 편의시설이 있어요";
}

type WelfareFields = {
  insurance?: string;
  retirement?: string;
  others?: string;
  accessibility?: string;
  /** Benefits an employer put in another field. */
  alsoTyped?: string | null;
};

export function parseWelfare({ insurance = "", retirement = "", others = "", accessibility = "", alsoTyped = null }: WelfareFields): JobWelfare {
  const [ticked, typed] = splitOther(others);
  const perks = new Set(textItems(ticked));
  const own = [typed, alsoTyped].filter(Boolean).join("\n");
  const ownItems = textItems(own, ",;/\n").filter((item) => !isKnown(item, perks));
  const isList = ownItems.every((item) => item.length <= 18);
  const covers = INSURANCES.filter(([word]) => insurance.includes(word)).map(([, name]) => name);
  return {
    perks: isList ? [...new Set([...perks, ...ownItems])] : [...perks],
    insurance: covers.length === 0 ? null : covers.length === 4 ? "4대 보험" : covers.join("·"),
    retirement: cleanText(retirement) || null,
    accessibility: textItems(accessibility),
    text: isList ? null : textBlock(own),
  };
}

/** Whether `item` only repeats a ticked box, a heading or what the law already gives everyone. */
function isKnown(item: string, perks: Set<string>): boolean {
  return /(?:4대|고용)\s*보험/.test(item)
    || /^\**\s*복지\s*사항\s*\**$/.test(item)
    || perks.has(item.replace(/\s*(?:제공|운영|있음)$/, ""));
}
