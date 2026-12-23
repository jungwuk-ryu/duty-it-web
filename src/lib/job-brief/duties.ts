import { textBlock, textItems } from "./text";

/** A line of what the employer typed about the job, by how it was marked. */
export type JobLine = {
  kind: "heading" | "item" | "plain";
  /** What stands before the colon: `근무형태` of `1. 근무형태 : 3교대`. */
  label: string | null;
  text: string;
  /** The number of an item in a numbered list. */
  number: string | null;
};

/** What the job is, and where in the hospital. */
export type JobDuties = {
  /** `소화기내과`, `분만실, NICU`, `병동` */
  department: string | null;
  lines: JobLine[];
};

const BRACKETS = /\s*\([^)]*\)/g;

// "인천광역시 서해구 심곡로 100번길 25", "부산시 해운대구"
const ADDRESS = /[로길]\s?\d|^(?:[가-힣]+[시도]\s)?[가-힣]+(?:[구군]|(?<!병)동)(?:\s|$)/;
const ADDRESS_IN_BRACKETS = /\s*\([^)]*[로길]\s?\d[^)]*\)/g;

// Where in a hospital nurses work, as titles name it: `내과계병동`, but not the ward
// of `3교대병동` or `병동도우미`.
const UNITS = new RegExp(
  String.raw`간호·?간병\s통합\s?병동|[가-힣·]+(?<!교대|전담|간호사|병원|[·및])병동(?!도우미)|`
  + String.raw`(?:일반|통합|호스피스|정신건강의학과)\s병동|병동(?!도우미)|산후조리원|`
  + String.raw`신생아\s?중환자실|중환자실|응급실|응급의료센터|수술실|분만실|신생아실|회복실|`
  + "주사실|내시경실|내시경센터|인공신장실|인공신장센터|투석실|검진센터|외래",
  "g",
);

// The division every nurse of a hospital belongs to says nothing of the job.
const WHOLE_DIVISION = /^간호(?:국|부|본부|과)(?:\s간호부)?$/;

type DutiesContext = {
  title?: string;
  /** Postings gathered from hospitals' own pages start with it: `근무지: 분만실, NICU`. */
  startsWithDepartment?: boolean;
};

/** Reads `raw`. Where it does not name the department, the title may: `병동 간호사 모집`. */
export function parseDuties(raw: string, { title = "", startsWithDepartment = false }: DutiesContext = {}): JobDuties | null {
  let text = textBlock(raw) ?? "";
  let department: string | null = null;
  if (startsWithDepartment) {
    text = text.replace(/^근무지\s*:\s*(.*)\n?/, (written, workplace: string) => {
      const [named, isWhole] = readWorkplace(workplace);
      department = named;
      return isWhole ? "" : written;
    });
  }
  department ??= departmentIn(title);
  const lines = text.split("\n").filter(Boolean).map(readLine).filter((line) => line != null);
  return department == null && lines.length === 0 ? null : { department, lines };
}

function departmentIn(title: string): string | null {
  const units = [...new Set(title.match(UNITS) ?? [])];
  // "병동 간호사(간호간병통합병동)" names one ward twice.
  const named = units.filter((unit) => !units.some((other) => other !== unit && other.endsWith(unit)));
  return named.length > 0 && named.length <= 3 ? named.join("·") : null;
}

/**
 * The department in `raw`, what a hospital put as the place of work, and whether
 * there is nothing more to it. Where the hospital is has a section of its own.
 */
function readWorkplace(raw: string): [department: string | null, isWhole: boolean] {
  const all = textItems(raw.replace(ADDRESS_IN_BRACKETS, ""))
    .filter((part) => !ADDRESS.test(part) && !part.endsWith("병원"))
    .join(", ");
  if (WHOLE_DIVISION.test(all)) return [null, true];
  // Few enough to read at a glance: "외래(주사실, …), 특수부서(…), 병동(…)" can do
  // without the brackets.
  const short = all.length > 40 ? all.replace(BRACKETS, "") : all;
  // "인력 운영에 따라 다른 부서에서도 근무 가능" is no department.
  const isPlace = short !== ""
    && short.length <= 40
    && !short.includes(":")
    && !/가능|따라|예정|협의/.test(short.replace(BRACKETS, ""));
  return isPlace ? [short, short === all] : [null, false];
}

const TITLED = new RegExp(
  String.raw`^[■□▣◆◇◈●★☆▶▷◎*-]*\s*`
  + String.raw`(?:\[([^\[\]]{1,24})\]|<([^<>]{1,24})>|【([^【】]{1,24})】|`
  + String.raw`〈([^〈〉]{1,24})〉|《([^《》]{1,24})》|\(([가-힣][가-힣\s]{1,9})\))\s*:?\s*$`,
);
const NUMBERED = /^\(?(\d{1,2})\s*[.)](?!\d)\s*(\S.*)$/;
const MARKED = /^[■□▣◆◇◈●★☆▶▷▪▸◎⊙◉ㅁ※✅📌📢]+\s*(.*?)\s*[■□▣◆◇◈●★☆◀◁]*$/u;
const BULLETED = /^(?:[-–—•·∙ㆍ‧・*＊○◦ㅇ❍>→➤☞☐✔✓]+\s*|[Oo]\s+)(.*)$/;

function readLine(line: string): JobLine | null {
  const titled = TITLED.exec(line);
  if (titled) {
    const title = titled.slice(1).find((group) => group != null)!.trim();
    return title === "" ? null : { kind: "heading", text: title, label: null, number: null };
  }

  const number = NUMBERED.exec(line);
  const mark = MARKED.exec(line);
  const bullet = BULLETED.exec(line);
  const rest = (number?.[2] ?? mark?.[1] ?? bullet?.[1] ?? line).trim();
  // A row of dashes or stars.
  if (!/[가-힣a-zA-Z0-9]/.test(rest)) return null;

  const [label, text] = splitLabel(rest);
  if (bullet) return { kind: "item", text, label, number: null };
  if (label != null || (!number && !mark)) return { kind: "plain", text, label, number: null };

  // "■ 근무 조건", but not "■ 성실히 근무할 분을 찾습니다".
  const isTitle = text.length <= 20 && !/[.!~,]$|[다요]$/.test(text);
  return isTitle
    ? { kind: "heading", text: text.replace(/\s*[:：]$/, ""), label: null, number: null }
    : { kind: "item", text, label: null, number: number?.[1] ?? null };
}

/** Splits `근무시간 : 09:00~18:00` at its first colon. */
function splitLabel(line: string): [label: string | null, text: string] {
  const match = /^([가-힣][가-힣\s·/()]{0,12}?)\s*[:：]\s*(\S.*)$/.exec(line);
  return match ? [match[1].trim(), match[2]] : [null, line];
}
