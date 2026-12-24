import type { JobPosting } from "../schemas/job";
import { cleanText, textBlock } from "./text";

/** One of the jobs that a posting fills at once, with what it asks for in the posting's own words. */
export type JobPosition = { name: string; needs: string };

/** The jobs of a posting that nurses can take, and what it says of all its jobs and of the others. */
export type JobPositions = { nurses: JobPosition[]; forAll: string | null; others: string | null };

/** The name of a job, and where it starts and ends in the text. */
type Heading = { name: string; start: number; end: number };

// Neither the nursing assistant nor the department of "원무직_간호부".
const NURSE = /간호(?!조무|보조|부|국|본부|과|팀|\s?[·ㆍ.]?\s?간병)/;
const TAKES_NURSES = /간호사(?!\s*(?:업무|보조))|간호학/;
const OTHER = new RegExp(
  "조무|보호사|치료사|병리사|방사선|영양|약사|약무|구조사|복지사(?!업)|위생사|관리사|전문의|의사(?!소통)|전산|행정|사무|원무|기술|기능|"
  + "시설|보안|경비|운전|조리|미화|청소|운영|연구|보건직|의무직|기사|병동지원|간병",
);
const COMMON = /공통|전\s*직종|모든\s*(?:직종|분야)/;
// "간호사 면허증 소지자" is what a job asks for and not its name.
const REQUIREMENT = /면허|자격|소지|보유|취득|경력(?!직|\s?간호)|경험|가능|이상|충족|우대|해당|필수|무관/;

// "※ 시차출퇴근 및 주말 근무 가능자에 한함", set apart below the last job.
const NOTES = /(?<=\n[^\S\n]*\n)(?:\s*[※*<].*(?:\n|$))+\s*$/;

/**
 * Tells the jobs of `text` apart by the headings that public institutions set them
 * under. Null where there are none, and where a part could be for anyone: then the
 * text is best read as it is.
 */
export function readPositions(text: string): JobPositions | null {
  const plain = text.replaceAll("\r", "");
  const [notes = ""] = NOTES.exec(plain) ?? [];
  const told = plain.slice(0, plain.length - notes.length);
  for (const headings of [inBrackets(told), inOrder(told), ...bulleted(told)]) {
    const positions = headings.length > 0 ? tellApart(told, headings) : null;
    if (positions) return { ...positions, forAll: textBlock(`${positions.forAll ?? ""}\n${notes}`) };
  }
  return null;
}

/**
 * `job` without what it asks of other occupations. A public institution hires for
 * many with one posting, and nurses need not read what a technician must have.
 */
export function forNurses(job: JobPosting): JobPosting {
  if (job.sourceType !== "ALIO") return job;
  const [certificate, etcPfCond] = [job.certificate, job.etcPfCond].map((text) => {
    const positions = readPositions(text);
    if (!positions?.others) return text;
    return [positions.forAll, ...positions.nurses.map(({ name, needs }) => `[${name}]\n${needs}`)].filter(Boolean).join("\n");
  });
  return { ...job, certificate, etcPfCond };
}

function tellApart(text: string, headings: Heading[]): JobPositions | null {
  const blocks = headings.map(({ name, start, end }, index) => {
    const next = headings[index + 1]?.start;
    return { name, body: text.slice(end, next), whole: text.slice(start, next) };
  });
  const namesNurses = ({ name }: { name: string }) => NURSE.test(withoutBrackets(name));
  const common = blocks.filter(({ name }) => COMMON.test(withoutBrackets(name)));
  const nurses = blocks.filter((block) => !common.includes(block) && (namesNurses(block) || TAKES_NURSES.test(block.whole)));
  const others = blocks.filter((block) => !common.includes(block) && !nurses.includes(block));
  const positions = nurses.map(readPosition);
  const isTold = positions.length > 0
    && positions.every(({ needs }) => needs !== "")
    && !nurses.some((block) => namesNurses(block) && REQUIREMENT.test(withoutBrackets(block.name)))
    && (others.length > 0 ? others.every(({ whole }) => OTHER.test(whole))
      : nurses.every(namesNurses) && (blocks.length > 1 || headings[0].start === 0));
  return isTold ? {
    nurses: positions,
    // "[공통]" says no more than where it is shown.
    forAll: textBlock([text.slice(0, headings[0].start), ...common.map(({ name, body, whole }) => name.length > 10 ? whole : body)].join("\n")),
    others: textBlock(others.map(({ whole }) => whole.replace(/^[\s,]+|[\s,]+$/g, "")).join("\n")),
  } : null;
}

// "[간호직_외래간호(간호부)] 간호사 면허증 소지자, [보건직_방사선사(영상의학과)] …", "<간호사>", "○ (간호직) …"
const BRACKETS = /(?<![가-힣\w)])\[([^\]]+)\]\s*:?|^[^\S\n]*(?:[-–•·∙○◦ㅇ●□■]\s*)?(?:<([^>\n]+)>|【([^】\n]+)】|\(([^()\n]+)\))\s*:?/gm;

function inBrackets(text: string): Heading[] {
  return Array.from(text.matchAll(BRACKETS), (match) => ({
    name: match.slice(1).find((name) => name != null)!, start: match.index, end: match.index + match[0].length,
  // "[필수]" and "[우대]" are parts of a job.
  })).filter(({ name }) => namesJob(name));
}

const LETTERS = "가나다라마바사아자차카타파하";
const ORDERED = new RegExp(String.raw`^[^\S\n]*(?:\(?(\d{1,2})[.)](?!\d)|([${LETTERS}])[.)])[^\S\n]*(?=\S)`, "gm");

/** "1. 간호사(외래지원부) - 상근(1명)", "가. 간호사 : …", from the first on. A list inside one of them starts over. */
function inOrder(text: string): Heading[] {
  const headings: Heading[] = [];
  let isLettered = false;
  for (const mark of text.matchAll(ORDERED)) {
    const [, number, letter] = mark;
    if (headings.length === 0) isLettered = letter != null;
    const place = letter == null ? Number(number) : LETTERS.indexOf(letter) + 1;
    if (isLettered === (letter != null) && place === headings.length + 1) headings.push(lineHeading(text, mark));
  }
  return headings;
}

/** "- 간호사(정규6급)" over "○ 간호사 면허증 소지자", for each kind of bullet. */
function bulleted(text: string): Heading[][] {
  const marks = Array.from(text.matchAll(/^[^\S\n]*([-–•·∙○◦ㅇ●□■◆▶])[^\S\n]*(?=\S)/gm));
  const isJob = ({ name }: Heading) => namesJob(name) && !REQUIREMENT.test(withoutBrackets(name));
  return [...new Set(marks.map(([, bullet]) => bullet))].map((bullet) => {
    const headings = marks.filter((mark) => mark[1] === bullet).map((mark) => lineHeading(text, mark));
    // What is for all jobs can come before the first of them.
    const jobs = headings.slice(Math.max(0, headings.findIndex(isJob)));
    return jobs.every(isJob) ? jobs : [];
  });
}

/** The line that `mark` starts, or what of it stands before a colon. */
function lineHeading(text: string, mark: RegExpExecArray): Heading {
  const start = mark.index + mark[0].length;
  const [line] = text.slice(start).split("\n", 1);
  const [label = line, name = line] = /^((?:[^:()]|\([^()]*\))+?)\s*:(?!\d)/.exec(line) ?? [];
  return { name, start: mark.index, end: start + label.length };
}

function namesJob(name: string): boolean {
  return NURSE.test(name) || OTHER.test(name) || COMMON.test(name);
}

function withoutBrackets(text: string): string {
  const shorter = text.replace(/\([^()]*\)/g, "");
  return shorter === text ? text : withoutBrackets(shorter);
}

function readPosition({ name, body }: { name: string; body: string }): JobPosition {
  const lines = body.split("\n").map((line) => line.trim().replace(/\s*,$/, "")).filter((line) => cleanText(line) !== "" && line !== "[필수]");
  // "1. 모집분야, 인원 및 응시요건" over "- 부서 : 간호본부" and "- 모집인원 : 1명"
  const take = (label: RegExp) => {
    const at = lines.findIndex((line) => label.test(cleanText(line)));
    return at < 0 ? null : lines.splice(at, 1)[0].replace(/^[^:]*:\s*/, "");
  };
  const unit = NURSE.test(name) ? null : take(/^(?:부서|분야|직종|직무)\s*:/);
  const count = take(/^(?:모집|채용)\s*인원\s*:/);
  const label = (unit ?? name.replace(/^[^\s_(]+직_/, "")).replace(/\s+/g, " ").trim();
  return {
    name: count ? `${label} (${count})` : label,
    needs: lines.map((line) => line.replace(/^(\W*)응시\s*자격[^:]{0,12}:\s*/, "$1")).join("\n"),
  };
}
