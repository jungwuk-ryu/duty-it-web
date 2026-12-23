import { cleanText, quoteText, textItems } from "./text";

/** How a job is held: `정규직`, or `계약직` for 12 months. */
export type JobContract = {
  label: string;
  /** `12개월`, `정규직 전환 검토`, `시간제`, `대체인력` */
  notes: string[];
  /** How long it runs, where it has an end. */
  months: number | null;
  /** The posting's own words, where they say it is held otherwise. */
  otherwise: string | null;
};

const KIND = String.raw`(?:비?정규직(?!\s*(?:으로\s*)?전환)|무기계약직?|공무직|공무원|계약직|기간제|임시직|촉탁직)`;
const KINDS = new RegExp(KIND, "g");
const KIND_MONTHS = new RegExp(String.raw`${KIND}\s*\(?\s*(\d{1,2})\s*개월`);
const LEADING_KIND = new RegExp(String.raw`^\W*${KIND}`);

// "정규직 및 비정규직 간호사", "계약직(사무보조원, 간호사, …)", but not
// "정규직 기술원, 신규간호사"
const FOR_NURSES = new RegExp(
  String.raw`(${KIND}(?:\s*(?:및|또는|[·/,&])\s*${KIND})*)`
  + String.raw`(?:\s*\([^()]*\))?`
  + String.raw`(?:\s*\([^()]*|(?:(?!${KIND})[^,()/])*)간호사`
  + String.raw`|간호사\s*\(\s*(${KIND})`,
  "g",
);

const TURNS_REGULAR = /(?:정규직|상용직)\s*(?:으로\s*)?(?:의\s*)?전환/;

// "고용형태 : 정규직", "[고용형태]", "채용형태"
const HEADING = /(?:고용|채용|근로|근무|계약)\s*형태/;

/** Whether it is over before a year is, with no word of going on. */
export function endsWithinYear(contract: JobContract): boolean {
  return (contract.months ?? 12) < 12 && !contract.notes.some((note) => note.includes("전환"));
}

/**
 * Reads `raw`, the posting's kind of contract. Where that is left out or covers
 * several jobs, `title` may tell the nurses' own: "계약직 약사, 정규직 간호사".
 * `duties` can say something else than was registered.
 */
export function parseContract(raw: string, { title = "", duties = "" } = {}): JobContract | null {
  const registered = readRegistered(cleanText(raw), title);
  return registered && { ...registered, otherwise: readOtherwise(registered, duties.replaceAll("\r", "\n")) };
}

type RegisteredContract = Omit<JobContract, "otherwise">;

function readRegistered(text: string, title: string): RegisteredContract | null {
  if (!text.includes("기간의 정함이")) {
    const kinds = new Set(textItems(text, ",;/"));
    const isOpen = kinds.size === 0 || kinds.has("기타") || (kinds.size > 1 && kinds.has("정규직"));
    const titled = isOpen ? kindsForNurses(title) : new Set<string>();
    const label = [...(titled.size === 0 ? kinds : titled)].join("·");
    if (!label) return null;

    const months = toMonths(KIND_MONTHS.exec(title)?.[1]);
    return {
      label,
      months,
      notes: [
        ...(months == null ? [] : [`${months}개월`]),
        ...(!label.includes("정규직") && TURNS_REGULAR.test(title) ? ["정규직 전환"] : []),
      ],
    };
  }
  // Work24: "기간의 정함이 있는 근로계약12 개월/ 계약기간 만료 후
  // 상용직전환검토/ 파견근로 비희망/ 대체인력채용 희망"
  const months = toMonths(/(\d+)\s*개월/.exec(text)?.[1]);
  const isOpenEnded = text.includes("정함이 없는");
  const isPartTime = text.includes("시간(선택)제");
  return {
    label: !isOpenEnded ? "계약직" : isPartTime ? "시간제" : "정규직",
    months,
    notes: [
      ...(months == null ? [] : [`${months}개월`]),
      ...(text.includes("상용직전환검토") ? ["정규직 전환 검토"] : []),
      ...(isPartTime ? [isOpenEnded ? "기간 제한 없음" : "시간제"] : []),
      ...(/대체인력채용\s*희망/.test(text) ? ["대체인력"] : []),
      ...(/파견근로\s*희망/.test(text) ? ["파견 근무"] : []),
    ],
  };
}

function toMonths(digits: string | undefined): number | null {
  return digits == null ? null : Number.parseInt(digits, 10);
}

function kindsIn(text: string): string[] {
  return Array.from(text.matchAll(KINDS), (match) => match[0]);
}

function kindsForNurses(title: string): Set<string> {
  const named = new Set(Array.from(title.matchAll(FOR_NURSES), (match) => kindsIn(match[1] ?? match[2])).flat());
  if (named.size > 0) return named;
  const all = new Set(kindsIn(title));
  return all.size === 1 ? all : new Set();
}

function readOtherwise(registered: RegisteredContract, duties: string): string | null {
  const isRegular = registered.label === "정규직";
  if (!isRegular && registered.label !== "계약직") return null;
  let isHeaded = false;
  for (const match of duties.matchAll(/[^\n]+/g)) {
    const line = match[0];
    const kinds = kindsIn(line);
    const isAbout = isHeaded || HEADING.test(line) || LEADING_KIND.test(line);
    isHeaded = HEADING.test(line) && kinds.length === 0;
    const months = toMonths(KIND_MONTHS.exec(line)?.[1]);
    const differs = (isAbout
      && (kinds.some((kind) => (kind === "정규직") !== isRegular)
        || (months != null && registered.months != null && months !== registered.months)))
      || (isRegular && TURNS_REGULAR.test(line));
    if (differs) return quoteText(duties, match);
  }
  return null;
}
