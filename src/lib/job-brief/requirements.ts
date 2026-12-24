import type { JobPositions } from "./positions";
import { cleanText, isProse, quoteText, splitOther, textBlock, textItems, withFootnotes } from "./text";

export type JobCareerKind = "anyone" | "newcomers" | "experienced" | "both";

/** Whom a posting takes by experience. */
export type JobCareer = {
  kind: JobCareerKind;
  /** The least it asks for: `3년`, `1년 6개월`. */
  length: string | null;
  /** Experience helps but is not needed ("우대"). */
  isPreferred: boolean;
};

/** What an applicant must have, and what helps. */
export type JobRequirements = {
  career: JobCareer | null;
  /**
   * The posting's own words, where they ask for experience that `career` does
   * not, or take newcomers that it turns away.
   */
  careerOtherwise: string | null;
  /** `학력무관`, `전문대졸 이상`, `4년제 대졸 이상` */
  education: string | null;
  required: string[];
  preferred: string[];
  /** The employer's own words, where they are too long to be a list. */
  requiredText: string | null;
  preferredText: string | null;
  /**
   * What each job asks for where the posting tells several apart. The rest here is
   * then for all of them.
   */
  positions: PositionNeeds[];
  /** What it asks of other occupations. */
  others: string | null;
  /** Benefits that were typed among the preferences. */
  perksText: string | null;
};

/** What one job asks for, or several that ask for the same. */
export type PositionNeeds = Pick<JobRequirements, "required" | "requiredText" | "preferred" | "preferredText"> & { names: string[] };

export type RequirementFields = {
  career?: string;
  education?: string;
  certificate?: string;
  /** The jobs that `certificate` tells apart, to be read in its place. */
  positions?: JobPositions | null;
  major?: string;
  language?: string;
  computer?: string;
  preference?: string;
  otherPreference?: string;
  duties?: string;
};

export function takesNewcomers(career: JobCareer): boolean {
  return career.kind !== "experienced" || career.isPreferred;
}

/** `경력무관`, `신입·경력`, `경력 3년 이상`, `경력 1년 이상 우대`, in the words of the list's cards. */
export function careerLabel(career: JobCareer): string {
  switch (career.kind) {
    case "anyone": return "경력무관";
    case "newcomers": return "신입";
    case "both": return "신입·경력";
    case "experienced": return [
      "경력",
      ...(career.length == null ? [] : [career.length, "이상"]),
      ...(career.isPreferred ? ["우대"] : []),
    ].join(" ");
  }
}

function career(kind: JobCareerKind, length: string | null = null, isPreferred = false): JobCareer {
  return { kind, length, isPreferred };
}

export function parseCareer(raw: string): JobCareer | null {
  const rest = raw.replace(/(?:경력\s*)?무관|관계\s*없음/g, "");
  // "경력, 무관" has a job for either.
  if (rest !== raw) return career(rest.includes("경력") ? "both" : "anyone");

  const isNew = raw.includes("신입");
  if (!raw.includes("경력")) return isNew ? career("newcomers") : null;
  if (isNew) return career("both");
  return career("experienced", careerLength(raw), raw.includes("우대"));
}

/**
 * The first length of time in `text`, or the least of several to choose from:
 * "분만실 경력 2년 이상 또는 NICU 경력 1년 이상".
 */
function careerLength(text: string): string | null {
  const lengths = Array.from(text.matchAll(/(?<!\d)(?:(\d{1,2})\s*년(?!제))?\s*(?:(\d{1,2})\s*개월)?/g))
    .filter((match) => match[0].trim() !== "")
    .map((match) => Number(match[1] ?? 0) * 12 + Number(match[2] ?? 0));
  if (lengths.length === 0) return null;
  const months = text.includes("또는") ? Math.min(...lengths) : lengths[0];
  return [
    ...(months >= 12 ? [`${Math.trunc(months / 12)}년`] : []),
    ...(months % 12 !== 0 ? [`${months % 12}개월`] : []),
  ].join(" ") || null;
}

/** Who can apply, in a sentence. */
export function requirementsHeadline({ career, careerOtherwise, positions }: JobRequirements): string {
  if (careerOtherwise != null) return "경력 조건은 확인이 필요해요";
  if (positions.length > 1) return "자리마다 조건이 달라요";
  switch (career?.kind) {
    case "anyone": return "경력이 없어도 지원할 수 있어요";
    case "newcomers": return "신입을 찾고 있어요";
    case "both": return "신입도 경력도 지원할 수 있어요";
    case "experienced":
      if (career.isPreferred) return "경력이 있으면 더 좋아요";
      return career.length == null ? "경력자를 찾고 있어요" : `경력 ${career.length} 이상이 필요해요`;
    default: return "이런 분을 찾고 있어요";
  }
}

export function hasRequirements(needs: JobRequirements): boolean {
  return needs.required.length > 0
    || needs.positions.length > 0
    || needs.preferred.length > 0
    || needs.requiredText != null
    || needs.preferredText != null
    || needs.careerOtherwise != null;
}

export function parseRequirements({
  career: careerField = "",
  education = "",
  certificate = "",
  positions = null,
  major = "",
  language = "",
  computer = "",
  preference = "",
  otherPreference = "",
  duties = "",
}: RequirementFields): JobRequirements {
  const jobs = positions?.nurses.map(({ name, needs }) => ({ name, ...parseRequirements({ certificate: needs }) })) ?? [];
  const [needs, helpsToo] = splitHelps(positions ? "" : withFootnotes(certificate));
  // A list with a tick for each would ask for all of what is any one of.
  const isText = isProse(needs) || ANY_OF.test(needs);
  const [sorted, preferred] = isText
    ? [[], []] as [string[], string[]]
    : sortCertificate(needs, `${otherPreference}\n${duties}`);
  const elsewhere = sorted.filter((item) => ELSEWHERE.test(item));
  const required = sorted.filter((item) => !elsewhere.includes(item));
  const requiredText = positions ? positions.forAll : isText ? textBlock(needs) : elsewhere.length === 0 ? null : elsewhere.join("\n");

  // The words tell more than the field: "신입" may come with "임상경력 3년 이상".
  let asksFor = parseCareer(careerField);
  const askingAll = careerOfJobs(jobs);
  const asking = askingAll ?? (isText ? careerIn(needs) : careerForAll(required));
  if (askingAll != null || (asking != null && asksFor?.length == null && asksFor?.kind !== "both")) {
    asksFor = career("experienced", asking);
  } else if (asksFor?.kind === "experienced" && asking == null) {
    if (asksFor.isPreferred) preferred.unshift(asksFor.length == null ? "경력" : `경력 ${asksFor.length} 이상`);
    else if (asksFor.length != null) required.push(careerLabel(asksFor));
    else if (!positions && requiredText == null && !required.some((item) => item.includes("경력"))) required.push("관련 경력");
  }

  const schooling = readEducation(education);
  if (schooling != null && !schooling.endsWith("무관")) required.push(schooling);

  for (const match of major.matchAll(/([^\s()]+)\s*(?=\(학과|$)/g)) preferred.push(`${match[1]} 전공`);
  for (const item of textItems(language)) {
    preferred.push(item.replace("(상)", " 고급").replace("(중)", " 중급").replace("(하)", " 초급"));
  }
  const [programs, otherPrograms] = splitOther(computer);
  for (const item of textItems(programs)) preferred.push(COMPUTER.get(item.split(/[\s(]/)[0]) ?? item);
  preferred.push(...textItems(otherPrograms));

  // In the employer's own words: what is too long for a list, and where to look
  // for more.
  const preferredText = new Set<string>();
  const prefer = (item: string, isLine: boolean) => {
    const plain = item.replace(MORE_ELSEWHERE, "");
    if (ELSEWHERE.test(plain)) {
      // "하단 우대 내용 참조" is right below.
      if (!/하단|아래|상기/.test(plain)) preferredText.add(plain);
      return;
    }
    const parts = isLine ? textItems(plain).map(withoutPraise) : [];
    // "취업지원대상자, 장애인", but not "복지시설, 요양시설 등 근무자".
    const isList = parts.every((part) => part.length <= 20 && /[자증험력인민]$/.test(part));
    const said = withoutPraise(plain);
    if (IS_SENTENCE.test(said)) preferredText.add(plain);
    else preferred.push(...(isLine && isList ? parts : [said]));
  };

  const alsoHelps = textItems(helpsToo, ";\n");
  if (alsoHelps.length > 1) preferredText.add(textBlock(helpsToo)!);
  else alsoHelps.forEach((item) => prefer(item, false));
  splitItems(preference).forEach((item) => prefer(item, false));
  let perksText: string | null = null;
  if (isAboutPerks(otherPreference)) perksText = textBlock(otherPreference);
  else if (isProse(otherPreference)) preferredText.add(textBlock(otherPreference)!);
  else textItems(bySentence(otherPreference), ";\n").forEach((line) => prefer(line, true));

  // "수술팀: 임상경력 3년 이상 필수" can stand among the preferences, and so can
  // the age limit or the licence itself.
  const helpful = preferred.filter((item) => !NO_PREFERENCE.test(item));
  const needed = helpful.filter((item) => item.endsWith("필수")
    || AGE_LIMIT.test(item)
    || (NURSE_LICENCE.test(item) && !positions && requiredText == null && !required.some((need) => need.includes("간호사"))));
  for (const item of needed) {
    if (NURSE_LICENCE.test(item)) required.unshift(plainName(item));
    else required.push(plainName(item));
  }
  const onlyHelpful = helpful.filter((item) => !needed.includes(item));

  // "신입" is what the job is called; who has worked before is welcome too.
  if (asksFor?.kind === "newcomers" && onlyHelpful.some((item) => /경력|근무.*경험/.test(item))) {
    asksFor = career("both");
  }

  const must = [...new Set(required)].filter((item) => item !== "");
  let helps = [...new Set(onlyHelpful)]
    .filter((item) => item !== "" && !must.some((need) => repeats(item, need)));
  if ([...must, ...helps].some((item) => /^경력 \d/.test(item))) {
    helps = helps.filter((item) => !["경력", "경력자", "관련 경력"].includes(item));
  }
  if (helps.some((item) => item.includes("운전") && coreOf(item) !== "운전")) {
    helps = helps.filter((item) => coreOf(item) !== "운전");
  }
  if (saysAgain([...preferredText].join("\n"), helps)) helps = [];
  return {
    career: asksFor,
    careerOtherwise: readOtherwise(asksFor, duties.replaceAll("\r", "\n")),
    education: schooling,
    required: [
      ...must.filter((item) => !FORMALITY.test(item)),
      ...must.filter((item) => FORMALITY.test(item)),
    ],
    preferred: helps,
    requiredText,
    preferredText: preferredText.size === 0 ? null : [...preferredText].join("\n"),
    positions: groupJobs(jobs),
    others: positions?.others ?? null,
    perksText,
  };
}

/** The least career that any of `jobs` can be had with, or null when one of them names none. */
function careerOfJobs(jobs: JobRequirements[]): string | null {
  const lengths = jobs.map(({ career: asked }) => asked?.length);
  return lengths.length > 0 && lengths.every((length) => length != null) ? careerLength(lengths.join(" 또는 ")) : null;
}

/** `jobs` with those that ask for the same told together. */
function groupJobs(jobs: ({ name: string } & JobRequirements)[]): PositionNeeds[] {
  const groups = new Map<string, PositionNeeds>();
  for (const { name, required, requiredText, preferred, preferredText } of jobs) {
    const needs = { required, requiredText, preferred, preferredText };
    const key = JSON.stringify(needs);
    if (groups.has(key)) groups.get(key)!.names.push(name);
    else groups.set(key, { names: [name], ...needs });
  }
  return [...groups.values()];
}

// "호스피스전문간호사, …, 3년 이상 경력 간호사 중 최소 1가지 기준"
const ANY_OF = /중\s*(?:최소\s*|어느\s*)?(?:하나|한\s*가지|1\s*(?:가지|개|항목)|택\s*1)/;

function readOtherwise(asksFor: JobCareer | null, duties: string): string | null {
  if (asksFor == null) return null;
  const words = asksFor.kind === "anyone" || asksFor.kind === "newcomers" ? NEEDS_CAREER
    : takesNewcomers(asksFor) ? null : TAKES_NEWCOMERS;
  const match = words?.exec(duties);
  return match ? quoteText(duties, match) : null;
}

// "경력 1년이상", "임상경험이 풍부한 자", but not "경력 1년 이상 우대" or "신입 /
// 경력 1년 이상"
const NEEDS_CAREER = new RegExp(
  String.raw`(?<!(?:신입|신규|무관)[^\n]*)(?:`
  + String.raw`(?:경력|경험)\s*\(?\s*(?:최소\s*)?\d{1,2}\s*(?:년|개월)\s*이상`
  + String.raw`(?![^\n]*(?:우대|선호|환영|협의|수당|경우))|`
  + String.raw`(?:경력|경험)이?\s*풍부(?![^\n]*(?:우대|선호|환영))|`
  + String.raw`경력(?:자|직)?\s*(?:필수|만\s*(?:지원|가능)))`,
);

// "신규 & 경력직", "신규 - 연봉 3,800만원", but not "신규 개원" or "센터장 경력
// 없어도 가능"
const TAKES_NEWCOMERS = new RegExp(
  String.raw`신규\s*(?:간호사)?\s*(?:&|및|또는|[,/·-])\s*(?:경력|연봉|초봉)|`
  + String.raw`(?:신입|신졸|신규(?:\s*간호사)?|초보자?)\s*도?\s*(?:지원\s*)?(?:가능|환영)|`
  + String.raw`(?<!장\s?)경력\s*(?:무관|(?:이\s*)?없어도\s*(?:지원|가능|괜찮))`,
);

/** `certificate` up to its own "[우대]" or "- 우대사항 :", and what follows. */
function splitHelps(certificate: string): [needs: string, helps: string] {
  const headings = Array.from(certificate.matchAll(HELPS_HEADING));
  if (headings.length !== 1) return [certificate, ""];
  const [heading] = headings;
  const helps = certificate.slice(heading.index + heading[0].length);
  // What another of the jobs needs can come after it.
  if (/필수|자격|^\s*\d+[.)]/m.test(helps)) return [certificate, ""];
  return [certificate.slice(0, heading.index), helps];
}

const HELPS_HEADING = /^[\s\-–•·∙ㆍ○◦●□ㅁ■▪※★☆◆◇▶▷>\[<(【『「]*우대\s*(?:사항|조건|요건)?\s*(?:[\])>】』」:：]+|$)/gm;

// "채용공고문 참조" and "근무지는 합격자 발표 이후 결정" say where or when to look, not
// what one needs.
const ELSEWHERE = /(?:참조|참고|확인)\s*(?:(?:하시기|하여\s*주시기|해\s*주시기)?\s*(?:바람|바랍니다)|요망|필요|하세요|해\s*주세요)?$|(?:이후|추후)\s*(?:결정|안내)$/;

// "장애인(보다 자세한 내용은 첨부파일의 공고문을 참조)"
const MORE_ELSEWHERE = /\s*[(*※]\s*(?:보다\s*)?(?:자세한|상세한?)[^()]*(?:참조|참고|확인)[^()]*\)?$/;

const IS_SENTENCE = /(?:니다|[아어해예세]요|같아요|되요)$/;

// "신규 가능", "지원문의: 02-000-0000", "공통"
const NO_PREFERENCE = /^(?:신[규입]\S*\s*(?:지원\s*)?가능|공통|기타)$|문의\s*[:：]/;
const AGE_LIMIT = /만\s?\d{2}세\s*미만/;
const NURSE_LICENCE = new RegExp(
  String.raw`^(?:지정된\s*)?간호사\s*(?:국가\s*)?(?:(?:면허|자격)증?\s*)?`
  + String.raw`(?:(?:,|또는|및)\s*간호조무사\s*)?(?:면허|자격|등록)증?`
  + String.raw`\s*(?:소지자?|보유자?|취득자?)?$`,
);

/**
 * Whether `help` only says again what `need` asks for: "운전면허증" beside
 * "자동차운전면허 1종 보통", "간호사 자격증 소지" beside "간호사 면허".
 */
function repeats(help: string, need: string): boolean {
  const core = coreOf(help);
  const needed = coreOf(need);
  return core === needed
    || (["운전", "차량"].includes(core) && needed.includes(core))
    || (NURSE_LICENCE.test(help)
      && (need === "간호사 면허" || (need.includes("간호조무사") && help.includes("간호조무사"))));
}

/**
 * Whether `text` says all of `items` again, some of them too long to scan:
 * "국가유공자 등 예우 및 지원에 관한 법률 제29조에 의한 취업지원대상자".
 */
function saysAgain(text: string, items: string[]): boolean {
  const letters = (value: string) => value.replace(/[^가-힣A-Za-z0-9]/g, "");
  const said = letters(text);
  return items.some((item) => item.length > 30)
    && items.every((item) => said.includes(letters(item.replace(/^공통\s*:/, ""))));
}

function coreOf(item: string): string {
  return item
    .replace(/\s|자동차|면허|자격|증|소지자?|보유자?|이상|준수|필수/g, "")
    .replaceAll("자차", "차량");
}

// What only some of a posting's jobs ask for: "수술팀은 임상경력 3년 이상",
// "신경외과 전담간호사: …".
const FOR_SOME = /^[^:,;(\d]{0,24}(?:팀|실|직|파트|병동|센터|과|PA|SA|[가-힣]\s?간호사|구조사)\s*(?::|[은는]\s)/;

function bySentence(text: string): string {
  return text.replace(/(?<=[가-힣)])\.[^\S\n]+(?=\S)/g, "\n");
}

/** The items of `text`, with what it says of one of the jobs kept together. */
function splitItems(text: string): string[] {
  // "관련 부서, 진료협력센터 업무 경력자" is one item.
  const lines = bySentence(text)
    .replace(/(?<=부서|분야|시설|병원|기관)\s*,\s*(?=[^,\n]*(?:경력|경험|근무)자)/g, "·");
  const isByLine = Array.from(lines.matchAll(/^\s*[-–•·∙ㆍ○◦●□■▪※*]/gm)).length > 1
    || textItems(lines, ";\n").some((item) => FOR_SOME.test(item));
  return textItems(lines, isByLine ? ";\n" : ",;\n");
}

/**
 * The least career that `required` asks of every nurse, or null when it asks it
 * for some of the jobs.
 */
function careerForAll(required: string[]): string | null {
  const asking = required.filter((item) => /경력|경험/.test(item));
  // "관련 경력 2년 이상(간호사는 종합병원급 이상 경력 1년 이상 필요)"
  const forNurses = /(?<![가-힣])간호사는\s([^,)]*경력[^,)]*)/.exec(asking.join("\n"));
  if (forNurses) return careerLength(forNurses[1]);

  const lengths = asking.map(careerLength);
  if (!asking.some((item) => FOR_SOME.test(item))) return lengths.find((length) => length != null) ?? null;
  return required.filter((item) => FOR_SOME.test(item)).length > 1 && new Set(lengths).size === 1
    ? lengths[0]
    : null;
}

/**
 * The career that the long `terms` of an institution ask for, or null when they
 * do so more than once or are about other trades too.
 */
function careerIn(terms: string): string | null {
  if (ANY_OF.test(terms) || OTHER_TRADE.test(terms)) return null;
  const asked = terms.replaceAll("\r", "\n").split("\n")
    .filter((line) => /경력|경험|근무|재직|종사/.test(line))
    .flatMap((line) => Array.from(line.matchAll(AT_LEAST), (match) => ({ line, length: match[0] })));
  if (asked.length !== 1) return null;
  const [{ line, length }] = asked;
  return /경력|경험/.test(line) && !/우대|선호|가[산점]/.test(line) ? careerLength(length) : null;
}

const AT_LEAST = /(?<!\d)\d{1,2}\s*(?:년(?!제)(?:\s*\d{1,2}\s*개월)?|개월)\s*이상/g;
const OTHER_TRADE = /조무사|보호사|치료사|병리사|방사선|영양사|약사|구조사|복지사|의사(?!소통)|전산|행정|사무|기술직|기능직/;

/**
 * What `certificate` asks for, and what it, or the rest of the posting in
 * `words`, only prefers.
 */
function sortCertificate(certificate: string, words: string): [required: string[], preferred: string[]] {
  const [ticked, typed] = splitOther(certificate);
  const required: string[] = [];
  const preferred: string[] = [];
  const licences = new Set<string>();
  const others = splitItems(typed);
  // "영양사, 물리치료사, 작업치료사 우대" prefers all three.
  const prefersAll = others.length > 1
    && others.at(-1)!.endsWith("우대")
    && others.every((item) => /^[가-힣]+사$/.test(withoutPraise(item)));
  for (const item of [...splitItems(ticked), ...others]) {
    const plain = item
      .replace(/\s*\(\s*(?:신입[^)]*가능|필수)\s*\)/g, "")
      .replace(/^(?:[\[(<]필수[\])>]\s*|(?:면허|자격)증?\s*(?:필수)?\s*:\s*)/, "")
      .replace(/(?<=^간호조무사)\s*가능$/, "")
      .trim();
    if (prefersAll && others.includes(item)) preferred.push(withoutPraise(plain));
    else if (LICENCES.has(plain)) licences.add(plain);
    else if (!FOR_SOME.test(plain) && ASKS_NOTHING.test(plain)) continue;
    else if (plain.includes("우대")) preferred.push(withoutPraise(plain));
    else if (!typed.includes("필수") && isOnlyPreferred(plain, words, others.includes(item))) preferred.push(plainName(plain));
    else required.push(plainName(plain));
  }
  // A posting that takes nurses and nursing assistants takes either.
  if (licences.size > 0) {
    const either = [...licences];
    required.unshift(either.length === 1 ? plainName(either[0]) : either.join(" 또는 "));
  }
  return [required, preferred];
}

// "성별·나이 무관", "신규 및 경력 간호사", "아래를 모두 충족하는 자"
const ASKS_NOTHING = new RegExp(
  String.raw`무관$|무관[(\s]|제한\s*없음|해당\s*없음|신입.*가능|^(?:아래|다음).*충족|`
  + String.raw`^신[규입]\s*(?:및|또는|[,/·&])\s*경력(?:직|자)?\s*(?:간호사)?$`,
);

/**
 * Whether `words` prefer the licence `item` and nowhere ask for it. What was
 * ticked from a list takes the licence's own name to undo.
 */
function isOnlyPreferred(item: string, words: string, isTyped: boolean): boolean {
  if (item.includes("간호")) return false;
  const name = item.includes("운전")
    ? (isTyped ? /운전/ : /운전\s*면허/)
    : /^[가-힣]{3,}?(?=\s*(?:자격|면허)증?)/.exec(item)?.[0];
  if (name == null) return false;
  // "운전면허 소지 (차량 소지자 우대)" prefers a car.
  const lines = words.replaceAll("\r", "\n").split("\n")
    .filter((line) => typeof name === "string" ? line.includes(name) : name.test(line))
    .map((line) => line.includes("필수") ? line : line.replace(/(?<=\s)\([^)]*\)/g, ""));
  return lines.some((line) => line.includes("우대")) && !lines.some((line) => line.includes("필수"));
}

const LICENCES = new Set([
  "간호사", "간호조무사", "조산사", "요양보호사", "요양보호사1급", "사회복지사", "응급구조사",
  "물리치료사", "작업치료사", "영양사", "미용사(피부)", "정신건강간호사", "산업위생관리기사",
]);

const COMPUTER = new Map([
  ["문서작성", "워드 등 문서 작성"],
  ["표계산", "엑셀 등 표 계산"],
  ["프레젠테이션", "프레젠테이션 프로그램"],
  ["회계프로그램", "회계 프로그램"],
]);

const SPACED = new Map([
  ["차량소지자", "차량 소지자"],
  ["고용촉진장려금대상자", "고용촉진장려금 대상자"],
  ["보훈취업지원대상자", "보훈 취업지원 대상자"],
]);

// What every hospital has to ask, and nearly everyone has.
const FORMALITY = /결격|병역|군필|정년|만\s?60세/;

function isAboutPerks(text: string): boolean {
  const lines = textItems(text, ";\n");
  const perks = lines.filter((line) => PERK.test(line) && !QUALITY.test(line));
  return perks.length > 0 && perks.length * 2 >= lines.length;
}

const PERK = /지원|수당|포상|휴가|상여|기숙사|통근|출퇴근|유류비|복지|감면|식사|제공|지급|경조|휴양|상조회|생일|동호회/;
const QUALITY = new RegExp(
  "경력|경험|자격|면허|우대|가능|대상|소지|능력|업무|문의|증명|확인|인정|"
  + "가산|신입|전형|응시|졸업|정년|국가유공자|사회복지사",
);

/** "간호사 면허증 소지자" → "간호사 면허" */
function plainName(item: string): string {
  const plain = item
    .replace(/\s*필수$/, "")
    .replace(/자동차운전면허(?=[12]종)/, "자동차운전면허 ")
    .replace(/(?<=종)(?=보통)/, " ")
    .trim();
  const licence = /^(간호사|간호조무사|간호(?=\s?면허))\s*(?:국가\s*)?(?:면허|자격)?증?\s*(?:소지자?|보유자?|취득자)?(?:\s*필요)?$/
    .exec(plain)?.[1];
  if (licence == null) return plain;
  return licence === "간호조무사" ? "간호조무사 자격" : "간호사 면허";
}

/** "요양병원 근무자 우대" → "요양병원 근무자" */
function withoutPraise(item: string): string {
  const plain = item
    .replace(/^우대\s*(?:사항|조건)\s*(?::\s*|$)/, "")
    .replace(/\s*\(\s*우대\s*\)/g, "")
    .replace(
      /(?:은|는)?\s*(?:관[계련]\s*법(?:령|률)?에\s*(?:의거(?:하여)?|의해|의하여|따라)\s*)?(?:채용\s*시\s*)?(?:특별\s*)?우대\s*(?:함|합니다)?(?=$|\()/,
      "",
    )
    // "간호사 자격증 및 경력": the licence is no preference.
    .replace(/^간호사\s*(?:면허|자격)증?\s*(?:및|또는)\s*(?=(?:관련\s*)?경력$)/, "")
    .replace(/(?<!.).*해당\s*없음$/, "")
    .trim();
  return SPACED.get(plain) ?? plain;
}

const EDUCATION_LEVELS = [
  ["고졸", "고졸"],
  ["대졸(2~3년)", "전문대졸"],
  ["전문학사", "전문대졸"],
  ["대졸(4년)", "4년제 대졸"],
  ["학사", "4년제 대졸"],
  ["석사", "석사"],
  ["박사", "박사"],
] as const;

function readEducation(raw: string): string | null {
  const text = cleanText(raw);
  if (/학력\s*무관|^$/.test(text)) return raw.includes("무관") ? "학력무관" : null;
  const level = EDUCATION_LEVELS.find(([word]) => text.includes(word))?.[1];
  return level ? `${level} 이상` : text;
}
