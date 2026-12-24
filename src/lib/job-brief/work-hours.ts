import { readHours, saysMore, stretchesIn, WARD_SHIFTS, type ReadLine } from "./hours-reading";
import { byParticle, isA } from "./particle";
import { DAY_MINUTES, isWeekdayShift, isWeekendShift, shiftRange, shiftTime, spokenTime, type JobShift } from "./shift";
import { cleanText, quoteText } from "./text";

/** How a job's shifts are arranged. */
export type JobShiftPattern =
  | "three" | "two" | "dayEvening" | "eveningNight" | "dayNight"
  /** Day, evening and night shifts, not said to rotate through all three. */
  | "allShifts"
  | "day" | "evening" | "night" | "rotating" | "daytime" | "regular";

const PATTERN_LABELS: Record<JobShiftPattern, string> = {
  three: "3교대",
  two: "2교대",
  dayEvening: "데이·이브닝",
  eveningNight: "이브닝·나이트",
  dayNight: "주간·야간",
  allShifts: "데이·이브닝·나이트",
  day: "데이",
  evening: "이브닝",
  night: "나이트",
  rotating: "교대",
  daytime: "주간",
  regular: "상근",
};

/**
 * A posting's working hours, read out of what the employer typed.
 *
 * Employers write them every which way, so `shifts` is filled in only when every
 * time in the text was understood. Otherwise it stays empty and the page shows
 * `text` as it is.
 */
export type JobWorkHours = {
  shifts: JobShift[];
  /** How the work rotates, in the posting's order. More than one when it is hiring for more than one. */
  patterns: JobShiftPattern[];
  /** Whether the job keeps to one shift ("나이트 전담", "N keep"). */
  isDedicated: boolean;
  daysPerWeek: number | null;
  /** Average hours a week, as written: `40`. */
  hoursPerWeek: string | null;
  /** Days off and night shifts a month, as written: `9`, `8~10`. */
  monthlyOffs: string | null;
  monthlyNights: string | null;
  /**
   * Whether the posting says how many there are at all, if not in one number:
   * "OFF 토·일·공휴일 개수", "1~3년차 N6개, 4~6년차 N5개".
   */
  tellsOffs: boolean;
  tellsNights: boolean;
  /** The employer's own words, or null when `shifts` already says it all. */
  text: string | null;
  /**
   * Whether `text` is one stretch of hours that cannot be all of the job's, such
   * as nine to six for a job that is said to rotate.
   */
  isUnclear: boolean;
  /**
   * The posting's own words, where they tell of other hours than were registered,
   * or of nights for a job that was registered for the day.
   */
  otherwise: string | null;
};

/** Whether the work takes more than one set of hours. */
function takesTurns(pattern: JobShiftPattern): boolean {
  return ["three", "two", "dayEvening", "eveningNight", "dayNight", "allShifts"].includes(pattern);
}

/** Whether the hours themselves tell more, as with "상근". */
function saysLess(pattern: JobShiftPattern): boolean {
  return pattern === "regular" || pattern === "daytime";
}

/** Whether nights are part of the work, however it rotates. */
export function worksNights({ shifts, patterns }: JobWorkHours): boolean {
  return patterns.some((pattern) => ["three", "two", "eveningNight", "dayNight", "allShifts", "night"].includes(pattern))
    || shifts.some((shift) => shiftTime(shift) === "night");
}

/** Whether `otherwise` goes against what the rest of this says, and does not only fill it in. */
export function isHoursInDoubt({ otherwise, isUnclear, shifts, patterns, text }: JobWorkHours): boolean {
  return otherwise != null && !isUnclear && (shifts.length > 0 || (patterns.length > 0 && text == null));
}

/** Whether it says when the work starts and ends, drawn or in `text`. */
export function tellsTimes({ shifts, isUnclear, text }: JobWorkHours): boolean {
  return shifts.length > 0 || (!isUnclear && /\d\s*(?:시(?!간)|[:;]\s*\d)/.test(text ?? ""));
}

/** `주 5일`, `주 40시간` */
export function weekFacts({ daysPerWeek, hoursPerWeek }: JobWorkHours): string[] {
  return [
    ...(daysPerWeek == null ? [] : [`주 ${daysPerWeek}일`]),
    ...(hoursPerWeek == null ? [] : [`주 ${hoursPerWeek}시간`]),
  ];
}

/** The hours of an ordinary weekday, when the job has just one set of them. */
export function weekdayShift({ shifts }: JobWorkHours): JobShift | null {
  if (shifts.length <= 1) return shifts[0] ?? null;
  const weekdays = shifts.filter((shift) => !isWeekendShift(shift));
  return weekdays.length === 1 ? weekdays[0] : null;
}

/** Whether Saturdays have hours of their own. */
export function worksSaturdays({ shifts }: JobWorkHours): boolean {
  return shifts.length > 1 && shifts.some(({ name }) => name === "토요일");
}

function isOnlyWeek(hours: JobWorkHours): boolean {
  return hours.shifts.length === 0 && hours.patterns.length === 0 && hours.text == null && weekFacts(hours).length > 0;
}

/**
 * The answer in a few words: `3교대`, `나이트 전담`, `09:00 – 18:00`, `주 40시간`.
 * Null when only `text` can tell.
 */
export function hoursSummary(hours: JobWorkHours): string | null {
  const { shifts, patterns } = hours;
  if (patterns.every(saysLess)) {
    const shift = weekdayShift(hours);
    if (shift) return shiftRange(shift);
    if (shifts.length > 0) return shifts.every(isWeekdayShift) ? "요일마다 달라요" : `시간대 ${shifts.length}가지`;
  }
  return isOnlyWeek(hours) ? weekFacts(hours).join(" · ") : patternText(hours);
}

/**
 * The same answer in a sentence: `데이·이브닝·나이트 3교대예요`, `나이트
 * 전담이에요`, `오전 9시부터 오후 6시까지 일해요`.
 */
export function hoursHeadline(hours: JobWorkHours): string {
  const { shifts, patterns, isDedicated } = hours;
  if (isHoursInDoubt(hours)) return "근무 시간은 확인이 필요해요";
  if (patterns.every(saysLess)) {
    const shift = weekdayShift(hours);
    if (shift) {
      const range = `${spokenTime(shift.start)}부터 ${spokenTime(shift.end)}까지`;
      return worksSaturdays(hours) ? `${range}, 토요일에도 일해요` : `${range} 일해요`;
    }
    if (shifts.length > 0) {
      return shifts.every(isWeekdayShift) ? "요일마다 근무 시간이 달라요" : `근무 시간대가 ${shifts.length}가지예요`;
    }
  }
  if (isOnlyWeek(hours)) return `${weekFacts(hours).join(", ")} 일해요`;
  const pattern = patternText(hours);
  if (pattern == null) return "공고에 이렇게 적혀 있어요";
  if (patterns.length > 2) return `${pattern}가 있어요`;
  if (patterns.length === 2 || isDedicated) return `${pattern}${isA(pattern)}`;
  if (patterns[0] === "three" && shifts.length === 3) return "데이·이브닝·나이트 3교대예요";
  const label = PATTERN_LABELS[patterns[0]];
  return `${label}${byParticle(label)} 일해요`;
}

/** `3교대`, `나이트 전담`, `데이·이브닝 근무`, `3교대 또는 나이트 전담`, `3교대 등 4가지 근무` */
function patternText({ patterns, isDedicated }: JobWorkHours): string | null {
  const text = (pattern: JobShiftPattern) => {
    const label = PATTERN_LABELS[pattern];
    if (["three", "two", "regular"].includes(pattern)) return label;
    return isDedicated && ["day", "evening", "night"].includes(pattern) ? `${label} 전담` : `${label} 근무`;
  };
  const [first, second] = patterns;
  if (first == null) return null;
  if (patterns.length === 1) return text(first);
  if (patterns.length === 2) return `${PATTERN_LABELS[first]} 또는 ${text(second)}`;
  return `${PATTERN_LABELS[first]} 등 ${patterns.length}가지 근무`;
}

type HoursContext = {
  /** Often names the shift a job keeps to when the hours list them all or say nothing. */
  title?: string;
  /** May list the shifts where the hours were left at nine to six. */
  duties?: string;
  /**
   * The rest of the posting: how many days off and nights a month has can be
   * anywhere, as in "연봉 4,700만원(월 N 6개 기준)".
   */
  alsoTyped?: string;
};

/** Reads `raw`, the posting's hours. */
export function parseWorkHours(raw: string, { title = "", duties = "", alsoTyped = "" }: HoursContext = {}): JobWorkHours | null {
  let text = normalize(raw);

  // Work24 wraps what the employer typed in "평일 : …, 주 5일 근무, 평균근무시간 :
  // 40", for night shifts too.
  let hours: string | null = null;
  let days: number | null = null;
  text = text.replace(/\s*,\s*평균근무시간\s*:\s*([\d.]+)\s*$/, (_, average: string) => {
    hours = average.replace(/\.0*$/, "");
    return "";
  });
  text = text.replace(/\s*,\s*주\s*(\d)일\s*근무\s*$/, (_, count: string) => {
    days = Number(count);
    return "";
  });
  text = text
    .replace(/^\s*평일\s*:\s*(?=\S)/, "")
    .trim()
    .replace(/^평일\s*:?\s*$/, "")
    .replace(/\(근무\s*시간\)\s*:?\s*/g, "");
  if (cleanText(text) === "") text = "";
  let [patterns, isDedicated] = patternsIn(title);

  days ??= toNumber(/주\s*([1-7])\s*일(?!\s*(?:휴|off))/.exec(text)?.[1]);
  hours ??= /주\s*(\d{2})\s*시간/.exec(text)?.[1] ?? null;

  const reading = readHours(text, { days });
  let shifts = nameShifts(reading.shifts);
  const [written, isWrittenDedicated] = patternsIn(text);
  // What is left to tell once the shifts are drawn.
  let others = reading.others;
  const elsewhere = normalize(duties);
  // A posting for some jobs on shifts and some not cannot be told apart.
  if (reading.isUnderstood && shifts.length < 2 && !REGULAR.test(elsewhere)) {
    const listed = listedIn(elsewhere, shifts, days);
    if (listed) {
      shifts = listed.shifts;
      others = [...others, ...listed.others];
    } else if (written.length === 0 && patterns.every((pattern) => pattern === "rotating")) {
      const turns = turnsIn(elsewhere);
      if (turns.length > 0) patterns = turns;
    }
  }

  // "간호사 2명, E-keep 간호사 1명": the hours are the others' too.
  if (isDedicated && patterns.length === 1 && hiresOthers(title)) {
    patterns = [...new Set([...patternsOf(shifts, false), ...patterns])];
  }
  // The title is about this very job; its hours may be the whole ward's.
  const only = onlyTheirs(patterns, shifts);
  const isNarrowed = only != null && only.length < shifts.length;
  if (only == null) {
    patterns = [];
    isDedicated = false;
  } else {
    shifts = only;
  }
  if (patterns.every((pattern) => pattern === "rotating")) {
    const byHours = patternsOf(shifts, isDedicated || isWrittenDedicated);
    const byWeekday = shifts.some(isWeekdayShift);
    if (byHours.length > 0) {
      patterns = byHours;
      isDedicated = isWrittenDedicated && shifts.length === 1;
    } else if (byWeekday && !written.some(takesTurns)) {
      patterns = [];
    } else if (byWeekday || patterns.length === 0) {
      patterns = written;
      isDedicated = isWrittenDedicated;
    }
  }
  // A ward on shifts and a clinic on weekdays, in one posting.
  if (reading.hasWeekdayHours && !patterns.includes("regular") && patterns.some(takesTurns) && written.some(takesTurns)) {
    patterns = [...patterns, "regular"];
    if (shifts.every(isWeekdayShift)) shifts = [];
  }
  // One set of hours cannot be all of a job that takes turns, nor the default nine
  // to six the hours of a night nurse.
  const isPart = shifts.length === 1
    && (patterns.some(takesTurns)
      || (patterns.length === 1 && patterns[0] === "night" && shiftTime(shifts[0]) !== "night"));
  const range = shifts.length === 0 ? "" : shiftRange(shifts[0]);
  shifts = isPart ? [] : inOrder(shifts);

  const all = `${text}\n${elsewhere}\n${normalize(alsoTyped)}`
    .replace(NIGHTS_AND_OFFS, (_, nights: string, offs: string) => `나이트 ${nights}개, 오프 ${offs}개`);
  const [offs, countsOffs] = countIn(all, OFFS, 6, 16);
  const [counted, tellsNights] = countIn(all, NIGHTS, 3, 9);
  const nights = patterns.includes("night") ? null : counted;
  const counts = [...(offs == null ? [] : OFFS), ...(nights == null ? [] : NIGHTS)];
  const isDrawn = shifts.length > 0;
  const more = others
    .filter(({ rest }) => saysMore(counts.reduce((left, count) => left.replace(count, ""), rest), { days, isDrawn }))
    .map(({ line }) => line);
  const isUnclear = isPart && reading.others.length === 0;
  // Where the hours are not drawn, or not all of them, the posting's own words have
  // to tell.
  const isWhole = isNarrowed || (isDrawn
    ? written.some((pattern) => !saysLess(pattern) && !patterns.includes(pattern))
    : reading.shifts.length > 0
      || !written.every((pattern) => patterns.includes(pattern))
      || (!reading.isUnderstood && more.length > 0));
  const said = isUnclear ? range : isWhole ? text : more.join("\n");
  if (patterns.length === 0 && !isDrawn && said === "") patterns = patternsTyped(normalize(alsoTyped));
  if (said === "" && !isDrawn && patterns.length === 0 && days == null && hours == null) return null;

  return {
    shifts,
    patterns,
    isDedicated,
    daysPerWeek: days,
    hoursPerWeek: hours,
    monthlyOffs: offs,
    monthlyNights: nights,
    tellsOffs: countsOffs || OFFS_IN_WORDS.test(all),
    tellsNights,
    text: said === "" ? null : said,
    isUnclear,
    otherwise: readOtherwise(elsewhere, text, {
      known: [...shifts, ...reading.shifts, ...Array.from(stretchesIn(text), ({ shift }) => shift)],
      isByDay: patterns.every((pattern) => saysLess(pattern) || pattern === "day")
        && shifts.every((shift) => shiftTime(shift) === "day")
        && (shifts.length > 0 || patterns.length > 0),
    }),
  };
}

function toNumber(digits: string | undefined): number | null {
  return digits == null ? null : Number(digits);
}

/**
 * What `duties` tell of the hours that `registered` does not, whose shifts are
 * `known`, or of nights for a job that `isByDay`.
 */
function readOtherwise(duties: string, registered: string, { known, isByDay }: { known: JobShift[]; isByDay: boolean }): string | null {
  if (known.length > 0) {
    const halfDay = DAY_MINUTES / 2;
    // "D.06:40~16:10" is there, if not where a shift was looked for.
    const times = new Set(Array.from(
      registered.matchAll(/(\d{1,2})\s*[:;]\s*(\d{2})/g),
      (match) => (Number(match[1]) * 60 + Number(match[2])) % halfDay,
    ));
    const isThere = (minutes: number) => times.has(minutes % halfDay);
    for (const { line, match, shift } of stretchesIn(duties)) {
      if (NOT_OF_WORK.test(line)
        || known.some((one) => one.start === shift.start && one.end === shift.end)
        || (isThere(shift.start) && isThere(shift.end))) continue;
      return quoteText(line, match);
    }
  }
  const match = isByDay ? BY_NIGHT.exec(duties) : null;
  return match ? quoteText(duties, match) : null;
}

// Times that are not those of the work.
const NOT_OF_WORK = /면접|접수|문의|연락|통화|전화|상담|진료|외래\s*시간|운영|회진|셔틀|통근|행사|설명회|일시/;

// "병동 교대 간호사", "야간근무 가능자", "24시 8일", but not "3교대 근무는 아니며" or
// "야간 수당 별도"
const BY_NIGHT = new RegExp(
  String.raw`(?:[23]\s*교대|교대\s*(?:근무|제|간호)|(?:나이트|야간)\s*(?:근무|전담|당직|간호)|`
  + String.raw`(?<![a-z])n(?:ight)?\s*-?\s*keep|(?<!\d)24\s*시간?\s*(?:근무|교대|\d{1,2}\s*일))`
  + String.raw`(?![^\n]*(?:없|제외|안\s*함|않|아니|아님|아닌|지치|수당))`,
  "i",
);

/**
 * The shifts `duties` list and the lines of theirs that say more, when they are
 * this job's: they name day, evening and night, or have the one stretch that the
 * hours give, `given`, among them.
 */
function listedIn(duties: string, given: JobShift[], days: number | null): { shifts: JobShift[]; others: ReadLine[] } | null {
  const reading = readHours(duties, { days, mayShareNames: true });
  const listed = nameShifts(reading.shifts);
  if (listed.length < 2 || listed.some(({ name }) => name === "")) return null;
  const names = new Set(listed.map(({ name }) => name));
  const isThisJob = [...names].filter((name) => WARD_SHIFTS.includes(name)).length > 1
    || listed.some((shift) => given.some((one) => one.start === shift.start && one.end === shift.end));
  return isThisJob ? { shifts: listed, others: reading.others.filter(({ line, rest }) => line !== rest) } : null;
}

/** The turns `duties` say the work takes: "병동 간호(3교대 근무)", but not "3교대에 지치신 선생님". */
function turnsIn(duties: string): JobShiftPattern[] {
  return [...new Set(Array.from(duties.matchAll(TURNS), (match): JobShiftPattern => match[1] === "3" ? "three" : "two"))];
}

/**
 * The same for what stands with the pay or the licences, where a posting for
 * several jobs has a line for each: "병동 3교대 야간근무 6개 기준", "간호사(외래) -
 * 상근(1명)", but not "간호조무사(병동) - 3교대(1명)".
 */
function patternsTyped(text: string): JobShiftPattern[] {
  const found = new Set<JobShiftPattern>();
  for (const line of text.split("\n")) {
    if (OF_OTHERS.test(line)) continue;
    turnsIn(line).forEach((pattern) => found.add(pattern));
    if (line.includes("간호사") && REGULAR.test(line)) found.add("regular");
  }
  return [...found];
}

const OF_OTHERS = /조무사|보호사|기사|약사|사무|보안|위생사|치료사|선사|병리사/;

/** Shifts by when they start, then the days of the week. */
function inOrder(shifts: JobShift[]): JobShift[] {
  const day = (shift: JobShift) => !isWeekdayShift(shift) ? -1
    : shift.name === "평일" ? 0
    : shift.name === "주말" ? 5
    : "월화수목금토일".indexOf(shift.name[0]);
  return [...shifts].sort((a, b) => day(a) - day(b) || (day(a) < 0 ? a.start - b.start : 0));
}

const A_NIGHT = "(?:나이트|야간|(?<![a-z])n(?:ight)?(?![a-z]))";

// "night / off : 8개 / 10개"
const NIGHTS_AND_OFFS = new RegExp(
  String.raw`${A_NIGHT}\s*/\s*(?:off|오프)\s*:?\s*(\d{1,2})\s*[개일]?\s*/\s*(\d{1,2})\s*[개일]?`,
  "gi",
);

const OFFS = [
  // "월 OFF 9개", "한달 off 8개", "월 휴무일 수 10일 이상", "OFF-9회"
  /(?:월|한\s?달|기본|평균|(?<![a-z\d/]))\s*(?:off|오프|휴무)\s*(?:일?\s?수)?[\s:-]*(?:고정|기본|월)?\s*(\d{1,2})(?:\s*~\s*(\d{1,2}))?\s*(?:개|일|회)/gi,
  // "월 9개 OFF", "월 8일 off", "평균 9 off"
  /(?:월|한\s?달|기본|평균)\s*(\d{1,2})(?:\s*~\s*(\d{1,2}))?\s*(?:개|일|회)?\s*(?:off|오프|휴무)/gi,
  // "3교대(N3, OFF10)"
  /(?<![a-z\d/])(?:off|오프)\s*[:-]?\s*(\d{1,2})(?:\s*~\s*(\d{1,2}))?(?!\s*[\d:;시~.-])/gi,
];
const OFFS_IN_WORDS = /(?:off|오프|휴무)[^.\n]{0,14}공휴일|\d\s*[일개]\s*(?:off|오프)/i;

const NIGHTS = [
  // "나이트 월 7개", "N 6개 기준", "월 나이트 3~6회", "N근무5개", "Night 4일"
  new RegExp(
    String.raw`${A_NIGHT}\s*(?:근무)?[\s:-]*(?:기본|월)?\s*(\d{1,2})(?:\s*~\s*(\d{1,2}))?\s*(?:개|회|번|일)`
    + String.raw`(?!\s*(?:부터|당|~|이상|근무|연속|후|휴))`,
    "gi",
  ),
  // "N-7, E-7 기준", "3교대(N : 7)", "나이트6 포함"
  new RegExp(
    String.raw`${A_NIGHT}\s?[:-]?\s?(\d)(?:\s*~\s*(\d))?`
    + String.raw`(?!\s*(?:[\d:;시~.h-]|교대|조|명|인|개월|년|분|주|월|[만천원]|병동|층|차))`,
    "gi",
  ),
];

/**
 * The count `text` gives, or null when it gives none or more than one, and whether
 * it gives any at all.
 */
function countIn(text: string, patterns: RegExp[], min: number, max: number): [count: string | null, tells: boolean] {
  const counts = new Set<string>();
  let tells = false;
  for (const match of patterns.flatMap((pattern) => Array.from(text.matchAll(pattern)))) {
    const from = Number(match[1]);
    const to = match[2] == null ? from : Number(match[2]);
    // "나이트 1개당 9만원" counts nothing.
    tells ||= from > 1;
    if (from < min || to > max || to < from) continue;
    counts.add(from === to ? `${from}` : `${from}~${to}`);
  }
  return [counts.size === 1 ? [...counts][0] : null, tells];
}

const KEEP = String.raw`(?:keep|킵|전담(?!\s*인력|제))`;
const AND = String.raw`\s*(?:[/,&·-]|및)?\s*`;
const D = String.raw`(?:(?<![a-z])(?<!mid[\s-]?)d(?:ay)?|(?<!미드\s?)데이)`;
const E = "(?:(?<![a-z])e(?:ve(?:ning)?)?|이브닝?)";
const N = "(?:(?<![a-z])n(?:ight)?|나이트|야간)";
// "나이트 전담", "N-keep", and "나이트 간호사", who works nights too.
const OWN = String.raw`(?:\s*-?\s*${KEEP}|\s*(?:근무\s*)?간호)`;

const KEEPS = new RegExp(`${KEEP}|nk`, "i");
const THREE_IN_ROW = new RegExp(`${D}${AND}${E}${AND}${N}(?!${OWN})(?![a-z])`, "i");
// "교대 없음", "3교대 근무는 아니며", "교대X"
const NOT_DENIED = String.raw`(?!\s*(?:제|근무)?\s*(?:[은는이가]\s*)?(?:없|아[니님닌]|안\s?[하함]|[x×✕]))`;
const THREE = new RegExp(String.raw`3\s*교대${NOT_DENIED}|${THREE_IN_ROW.source}`, "i");
const TWO = new RegExp(String.raw`(?<![\d조])2\s*교대${NOT_DENIED}`, "i");
const DAY_EVENING = new RegExp(`(?:(?<![a-z])d${AND}e(?![a-z])|데이${AND}이브닝?|${D}${AND}${E}(?![a-z]))`, "i");
const EVENING_NIGHT = new RegExp(String.raw`${E}\s*(?:[/,&·]|및)\s*${N}(?!${OWN})(?!\s*수당)(?![a-z])`, "i");
const DAY_NIGHT = /주간?\s*(?:[,·/]|또는|및)\s*야간/i;
const NIGHT_ONLY = new RegExp(`${N}${OWN}|(?<![a-z])nk(?![a-z가-힣])`, "i");
const DAY_ONLY = new RegExp(`${D}${OWN}`, "i");
// The 이브닝 of "데이/이브닝 전담" belongs to the pair.
const EVENING_ONLY = new RegExp(String.raw`(?<!(?:(?<![a-z])d|데이)\s?[/,&·-]?\s?)${E}${OWN}`, "i");
const ROTATING = new RegExp(String.raw`교대(?!\s*가능)${NOT_DENIED}`, "i");
const DAYTIME = /주간\s*(?:근무|전담)/i;
const AT_NIGHT = /(?:야간|나이트)(?!\s*(?:근무)?\s*(?:없|x))/i;
const REGULAR = /상근|통상\s*근무|(?<!반)일근|주근제|상주(?=\s*(?:근무|직|:))/i;
const PART_TIME = /단시간|(?<!로)시간제(?!공)|파트\s?타임/i;
const TURNS = /([23])\s*교대(?:제|\s*근무)?(?=\s*(?:\n|$|[,.()/:·-]|가능|야간|기준))/gi;

/**
 * The work `raw` says the job is, such as "3교대, N전담", and whether it keeps to
 * one shift.
 */
function patternsIn(raw: string): [patterns: JobShiftPattern[], isDedicated: boolean] {
  // "간호사 및 야간전담 방사선사 채용" is about another job's nights.
  const text = raw.replace(/(?:야간|나이트)\s*전담\s*(?=방사선사|임상병리사|물리치료사|약사)/g, "");
  const found = new Map<JobShiftPattern, number>();
  let isDedicated = false;
  const look = (words: RegExp, pattern: JobShiftPattern) => {
    const match = words.exec(text);
    if (match == null || found.has(pattern)) return;
    found.set(pattern, match.index);
    isDedicated ||= KEEPS.test(match[0]);
  };

  look(THREE, "three");
  look(TWO, "two");
  if (!THREE_IN_ROW.test(text)) {
    look(DAY_EVENING, "dayEvening");
    look(EVENING_NIGHT, "eveningNight");
  }
  look(DAY_NIGHT, "dayNight");
  if (!found.has("dayNight") && !found.has("eveningNight")) look(NIGHT_ONLY, "night");
  if (!found.has("dayEvening")) look(DAY_ONLY, "day");
  look(EVENING_ONLY, "evening");
  if (found.size === 0 || (found.size === 1 && found.has("night") && !isDedicated)) look(ROTATING, "rotating");
  // "단시간(6H), 상근 08:30~17:30" is part of those hours.
  if (!PART_TIME.test(text)) look(REGULAR, "regular");
  // "병동 3교대/병동 주간근무/나이트 전담" are three jobs, "주간 상근직" is one, and days
  // beside nights are not all of the work.
  const isOneOfSeveral = found.has("three") || found.has("two") || (found.has("night") && isDedicated);
  const hasDays = (["regular", "day", "dayEvening", "dayNight"] as const).some((pattern) => found.has(pattern));
  if (isOneOfSeveral ? !hasDays : found.size === 0 && !AT_NIGHT.test(text)) look(DAYTIME, "daytime");

  const patterns = [...found].sort(([, a], [, b]) => a - b).map(([pattern]) => pattern);
  return [patterns, isDedicated];
}

/**
 * Whether `title`, which has a job that keeps to one shift, has one for other
 * nurses as well.
 */
function hiresOthers(title: string): boolean {
  return title.split(/[,+/]|및|(?<=사)[와과]\s/).some((job) => job.includes("간호사") && !KEEPS.test(job));
}

/**
 * What the hours themselves say, when they are named after shifts. `keepsApart`
 * when some of them are for people who keep to one.
 */
function patternsOf(shifts: JobShift[], keepsApart: boolean): JobShiftPattern[] {
  const names = new Set(shifts.map(({ name }) => name));
  const pattern = patternNamed(names, keepsApart);
  if (pattern == null) return [];
  // "3교대: D …, E …, N … 상근직: 월~금 …"
  return shifts.some((shift) => isWeekdayShift(shift) || shift.name === "상근") ? [pattern, "regular"] : [pattern];
}

function patternNamed(names: Set<string>, keepsApart: boolean): JobShiftPattern | null {
  const day = names.has("데이") || names.has("주간");
  const evening = names.has("이브닝");
  const night = names.has("나이트") || names.has("야간");
  if (day && evening && night) return keepsApart ? "allShifts" : "three";
  if (day && evening) return "dayEvening";
  if (evening && night) return "eveningNight";
  if (day && night) return "dayNight";
  if (names.size > 1) return null;
  if (evening) return "evening";
  if (night) return "night";
  return names.has("데이") ? "day" : null;
}

/**
 * "07:00~15:00 / 14:00~22:00 / 21:30~08:00" needs no names to be read as day,
 * evening and night, and neither does the third when two have theirs.
 */
function nameShifts(shifts: JobShift[]): JobShift[] {
  if (shifts.length === 1) {
    // A lone set of hours needs no code to tell it from others.
    const [shift] = shifts;
    const says = isWeekdayShift(shift) || ["데이", "이브닝", "나이트", "주간", "야간"].includes(shift.name);
    return says ? shifts : [{ ...shift, name: "" }];
  }
  const named = shifts.filter(({ name }) => name !== "");
  if (named.length === shifts.length) {
    if (!shifts.some(({ name }) => name === "이브닝")) return shifts;
    return shifts.map((shift) => ({
      ...shift,
      name: shift.name === "주간" ? "데이" : shift.name === "야간" ? "나이트" : shift.name,
    }));
  }
  // "08:30~17:30, 토요일 08:30~12:30"
  if (shifts.length - named.length === 1 && named.length > 0 && named.every(isWeekendShift)) {
    return shifts.map((shift) => shift.name === "" ? { ...shift, name: "평일" } : shift);
  }
  const times = new Set(shifts.map(shiftTime));
  // Two sets of hours are day and evening; a day and a night may be two jobs, so
  // those keep what the posting says.
  if (times.size === shifts.length
    && named.every(({ name }) => WARD_SHIFTS.includes(name))
    && (named.length > 0 || shifts.length === 3 || !times.has("night"))) {
    const names = { day: "데이", evening: "이브닝", night: "나이트" };
    return shifts.map((shift) => ({ ...shift, name: names[shiftTime(shift)] }));
  }
  // Hours with names beside hours without them cannot be told apart.
  return named.length === 0 ? shifts : [];
}

const NAMES_OF_PATTERN: Partial<Record<JobShiftPattern, string[]>> = {
  night: ["나이트", "야간"],
  day: ["데이", "주간"],
  evening: ["이브닝"],
  dayEvening: ["데이", "이브닝"],
  eveningNight: ["이브닝", "나이트"],
};

/**
 * A night-only job may still list the hours of every shift; only its own are worth
 * drawing. Null when the hours are not what the title says.
 */
function onlyTheirs(patterns: JobShiftPattern[], shifts: JobShift[]): JobShift[] | null {
  const names = patterns.length === 1 ? NAMES_OF_PATTERN[patterns[0]] : undefined;
  if (!names || shifts.length < 2) return shifts;
  const kept = shifts.filter(({ name }) => names.includes(name));
  if (kept.length > 0) return kept;
  return shifts.some(({ name }) => WARD_SHIFTS.includes(name)) ? null : shifts;
}

const WIDE = "：～∼〜–—−；（）＊，";
const PLAIN = ":~~~---;()*,";

function normalize(raw: string): string {
  const plain = Array.from(raw.replaceAll("\r\n", "\n"), (char) => {
    const index = WIDE.indexOf(char);
    if (index >= 0) return PLAIN[index];
    if (char >= "０" && char <= "９") return String.fromCharCode(char.charCodeAt(0) - 0xff10 + 0x30);
    return char === "\r" ? "\n" : char;
  }).join("");
  return plain
    .split("\n")
    .map((line) => line.replace(/[^\S\n]+/g, " ").trim())
    .filter((line) => line !== "")
    .join("\n");
}
