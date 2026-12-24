import { DAY_MINUTES, isWeekdayShift, isWeekendShift, shiftTime, type JobShift } from "./shift";

// Reads the ranges of time in a posting's hours, telling work from breaks.

/** What the shifts of a ward are called. */
export const WARD_SHIFTS = ["데이", "이브닝", "나이트"];

/** A line, and what is left of it once its hours are taken out. */
export type ReadLine = { line: string; rest: string };

export type HoursReading = {
  /** Whether every time in the text was understood. */
  isUnderstood: boolean;
  /** Empty unless the text `isUnderstood`. */
  shifts: JobShift[];
  /**
   * Whether some of the hours are those of weekdays, as in "월~금 09:00~18:00",
   * even where the rest was not understood.
   */
  hasWeekdayHours: boolean;
  /**
   * The lines that hold more than the hours in `shifts`. All of them unless the
   * text `isUnderstood`.
   */
  others: ReadLine[];
};

type ReadOptions = {
  /** The days a week that the page tells already. */
  days: number | null;
  /**
   * Whether two sets of hours can both be a day, evening or night shift: "D
   * 07:00~16:00, D 09:00~18:00".
   */
  mayShareNames?: boolean;
};

const MAX_SHIFTS = 5;

// Bounded, or a long run of brackets takes seconds to read.
const PART = String.raw`(?:[(\s]{0,4}(?:익일|명일|다음\s?날|오전|오후|정오|자정|새벽|아침|저녁|밤|낮|AM|PM)[)\s]{0,4}:?\s*)*`;
const CLOCK = String.raw`(\d{1,2})(?!\d)(?:\s*[:;]\s*(\d{2})(?!\d)(?:\s*분)?|\s*시(?!간)\s*:?(?:\s*(\d{1,2})\s*분?(?!\d))?)?(?:\s*(AM|PM)\b)?`;
// Groups: 1 part, 2 hour, 3 or 4 minutes and 5 AM/PM of the start; 6 to 10 of the end.
const RANGES = new RegExp(
  String.raw`(${PART})(?<![\d.]|\d[,:;])${CLOCK}\s*(?:부터|~|-+>?)\s*(${PART})${CLOCK}`,
  "gi",
);

// What the page tells apart from the hours: the pattern, the days and hours a
// week, and that it is about nurses.
const SAID_ELSEWHERE = /[23]?\s*교대(?:제|\s*근무)?|상근(?:직|제)?|상시|통상\s*근무|주간(?=\s*(?:근무|상근))|주\s*\d{2}\s*시간|간호[사부직]|병동/g;
const DAYS_A_WEEK = /주\s*(\d)\s*일(?:제|\s*근무)?/g;

// How long a shift is: "07:00 ~ 15:00 08hr", "(8시간)"
const LENGTH = /(?<!\d)\d{1,2}\s*(?:hrs?(?![a-z])|시간)/g;

// Any time left over once the ranges are taken out.
const STRAY = /\d{1,2}\s*[:;]\s*\d{2}|\d{1,2}\s*시(?![간작설험행])/;

const NEXT_DAY = /익일|다음|명일/;

// "휴게시간 12:00", "(휴게) 12:00", but not "(휴게 1시간), E 14:00", whose break is
// of the shift before.
const BREAK = /(?:휴게|휴계|휴식|점심|중식|석식|식사|\(\s*휴(?![가-힣])|휴\s*(?=\d|$))(?:[^)]*|[^)\d]*\)[\s:]*)$/;
const BREAK_LENGTH = /(?:휴게|휴계|휴식|휴)\s*(?:시간)?\s*:?\s*(?:총|각)?\s*[\d.]+\s*(?:시간|분|h)/gi;

// A line that is all breaks: "휴게시간 : D 12:00~13:00, E 17:00~18:00".
const BREAK_LINE = /^[^가-힣A-Za-z0-9]*(?:휴게|휴계|휴식|점심)/;

const WEEKDAY = "[월화수목금토일]";
const NAME = new RegExp(
  String.raw`(?<weekdays>${WEEKDAY}요일\s?부터\s?${WEEKDAY}요일|`
  + String.raw`(?<![가-힣\d])${WEEKDAY}(?:요일)?(?:\s?[~,/·-]\s?${WEEKDAY}(?:요일)?)+|`
  + String.raw`월수금|화목토|월화목금|수토|${WEEKDAY}요일|평일|주말|`
  + String.raw`(?<![가-힣\d])${WEEKDAY}(?=[\s:()]*$))|`
  + String.raw`(?<midday>미드\s?데이|(?<![a-z])mid\s?-?day)|`
  + String.raw`(?<day>데\s*이(?!케어)|(?<![a-z])day(?![a-z])|낮번|낮)|`
  + String.raw`(?<evening>이\s?브\s?닝?|(?<![a-z])eve(?:n?ing)?(?![a-z])|(?<![a-z])enening|초번|저녁|오후\s?근무)|`
  + String.raw`(?<night>나이트|(?<![a-z])(?:night|ngt)(?![a-z])|밤번|밤|심야)|`
  + String.raw`(?<plain>주간|야간|상근|상주|종일|반일|오전조|오후조|[ab1-4]조)|`
  + String.raw`(?<![a-z0-9])(?<code>9a|en|md|ss|d\d|[densmfjpba])(?![a-z])`,
  "i",
);
const NAMES = new RegExp(NAME.source, "gi");

type NameGroups = Partial<Record<"weekdays" | "midday" | "day" | "evening" | "night" | "plain" | "code", string>>;

function rangesIn(line: string): RegExpExecArray[] {
  return Array.from(line.matchAll(RANGES)).filter(isTime);
}

/**
 * The stretches of work in `text` with the lines they stand in, however little of
 * the rest can be read.
 */
export function* stretchesIn(text: string): Generator<{ line: string; match: RegExpExecArray; shift: JobShift }> {
  for (const line of text.split("\n")) {
    if (BREAK_LINE.test(line)) continue;
    let from = 0;
    for (const match of rangesIn(line)) {
      const before = line.slice(from, match.index);
      from = match.index + match[0].length;
      if (BREAK.test(before.replace(BREAK_LENGTH, ""))) continue;
      const shift = shiftOf(match, before, "", "");
      // "08:30 ~ 17:.30" is a slip of the finger, not 17:00.
      const isCut = /^\s*[:;]/.test(line.slice(from));
      if (shift != null && shift.end - shift.start >= 3 * 60 && !isCut) yield { line, match, shift };
    }
  }
}

export function readHours(text: string, { days, mayShareNames = false }: ReadOptions): HoursReading {
  const found: JobShift[] = [];
  const lines: ReadLine[] = [];
  let hasWeekdayHours = false;
  let inBreaks = false;
  let heading = "";
  const unread = (): HoursReading => ({
    isUnderstood: false,
    shifts: [],
    hasWeekdayHours,
    others: text.split("\n").map((line) => ({ line, rest: line })),
  });

  for (const line of text.split("\n")) {
    const matches = rangesIn(line);
    if (matches.length === 0) {
      // "휴게시간" alone on a line heads the breaks below it.
      if (BREAK_LINE.test(line)) inBreaks ||= !/\d/.test(line);
      else if (line.includes("근무")) inBreaks = false;
      heading = line;
      lines.push({ line, rest: line });
      continue;
    }
    let rest = "";
    let from = 0;
    const allBreaks = inBreaks || BREAK_LINE.test(line);
    let afterBreak = false;
    for (const [index, match] of matches.entries()) {
      const end = match.index + match[0].length;
      const before = line.slice(from, match.index);
      const after = line.slice(end, matches[index + 1]?.index ?? line.length);
      // Breaks run on ("휴게 01:00~02:00, 04:30~05:00") until their brackets close
      // or the next shift is named.
      const isBreak: boolean = allBreaks
        || BREAK.test(before.replace(BREAK_LENGTH, ""))
        || (afterBreak && !before.includes(")") && nameIn(before) == null);
      rest += `${before} `;
      if (isBreak) {
        // Breaks are not drawn, so their line is worth reading.
        rest += "휴게 ";
      } else {
        const shift = shiftOf(match, before, after, heading);
        if (shift == null) return unread();
        found.push(shift);
        hasWeekdayHours ||= isWeekdayShift(shift) && !isWeekendShift(shift);
      }
      afterBreak = isBreak;
      from = end;
    }
    lines.push({ line, rest: rest + line.slice(from) });
    heading = "";
  }

  if (lines.some(({ rest }) => STRAY.test(rest))) return unread();
  const shifts = distinctShifts(found, mayShareNames);
  if (shifts == null) return unread();
  return {
    isUnderstood: true,
    shifts,
    hasWeekdayHours,
    others: lines.filter(({ rest }) => saysMore(rest, { days, isDrawn: found.length > 0 })),
  };
}

/**
 * Whether `rest`, a line without its hours, still tells something, when the page
 * has the `days` a week. How long a shift is and which days have it show only
 * where the shifts are drawn.
 */
export function saysMore(rest: string, { days, isDrawn }: { days: number | null; isDrawn: boolean }): boolean {
  let left = rest
    .replace(SAID_ELSEWHERE, "")
    .replace(DAYS_A_WEEK, (written, digit: string) => digit === `${days}` ? "" : written);
  if (isDrawn) left = left.replace(LENGTH, "");
  left = left
    .replace(NAMES, (...args) => isDrawn ? "" : (args.at(-1) as NameGroups).weekdays ?? "")
    .replace(/\(?근[무로]\s*시간\)?(?:은|는)?|근무자?|형태|상세|평일|기준|기본|고정|및/g, "");
  return /[가-힣A-Za-z0-9]/.test(left);
}

/** "1-2회" and "8~9일" look like ranges; times have minutes or 시 on at least one side. */
function isTime(match: RegExpExecArray): boolean {
  return /[:;시]|AM|PM/i.test(match[0]) && Number(match[2]) <= 24 && Number(match[7]) <= 24;
}

function shiftOf(match: RegExpExecArray, before: string, after: string, heading: string): JobShift | null {
  const start = minutesOf(match[1], match[2], match[3] ?? match[4], match[5]);
  let end = minutesOf(match[6], match[7], match[8] ?? match[9], match[10]);
  if (start == null || end == null) return null;
  while (end <= start) end += DAY_MINUTES;

  // "오후 2:30 - 10:30" means 10:30 at night, and "9시~1시" one o'clock.
  const endHasPart = partOf(match[6], match[10]) != null;
  const startHasPart = partOf(match[1], match[5]) != null;
  const isMorning = start >= 5 * 60 && start < 12 * 60;
  const isNextDay = NEXT_DAY.test(match[6]);
  if (!endHasPart && !isNextDay && end - start > (startHasPart ? 14 : isMorning ? 12 : 16) * 60) {
    const sooner = end - 12 * 60;
    if (sooner - start >= 3 * 60) end = sooner;
  }
  // A stretch longer than a night on call is a typo, unless it says 익일.
  if (end - start > 17 * 60 && !isNextDay) return null;

  const name = nameIn(before) ?? nameAtStart(after) ?? nameIn(heading);
  // The E of "D 06:00~13:00, E 09:00~16:00" is no evening.
  if (name === "이브닝" && /(?<![a-z])e[\s:(-]*$/i.test(before) && end <= 16 * 60) return { name: "E", start, end };
  // "(N근무 5개)" above the hours of a day shift is not that shift's name.
  const time = shiftTime({ name: "", start, end });
  const fits = name === "데이" ? time !== "night"
    : name === "이브닝" ? time !== "day" || start >= 9 * 60
    : name === "나이트" ? time === "night"
    : true;
  return { name: name == null || !fits ? "" : name, start, end };
}

function partOf(prefix: string, suffix: string | undefined): string | null {
  return /오전|오후|정오|자정|새벽|아침|저녁|밤|낮|AM|PM/i.exec(`${prefix}${suffix ?? ""}`)?.[0].toUpperCase() ?? null;
}

function minutesOf(prefix: string, hourText: string, minuteText: string | undefined, suffix: string | undefined): number | null {
  let hour = Number(hourText);
  const minute = Number(minuteText ?? 0);
  if (minute > 59) return null;
  switch (partOf(prefix, suffix)) {
    case "오후":
    case "저녁":
    case "PM":
    case "낮":
      if (hour < 12) hour += 12;
      break;
    case "밤":
      if (hour === 12) hour = 0;
      else if (hour >= 6 && hour < 12) hour += 12;
      break;
    case "오전":
    case "새벽":
    case "아침":
    case "AM":
      if (hour === 12) hour = 0;
      break;
    case "자정":
      hour = 0;
      break;
  }
  return (hour % 24) * 60 + minute;
}

/**
 * The shifts without repeats, or null when the same name has different hours in
 * different wards, or there are too many to draw.
 */
function distinctShifts(found: JobShift[], mayShareNames: boolean): JobShift[] | null {
  const kept: JobShift[] = [];
  for (const shift of found) {
    const minutes = shift.end - shift.start;
    // An hour or two inside a shift is a break nobody named.
    const isInside = minutes <= 150
      && found.some((other) => other.end - other.start >= 240 && covers(other, shift.start));
    const isRepeat = kept.some((other) => other.name === shift.name && other.start === shift.start && other.end === shift.end);
    if (isInside || isRepeat) continue;
    const mayShare = mayShareNames && WARD_SHIFTS.includes(shift.name);
    if (minutes < 60 || (!mayShare && shift.name !== "" && kept.some((other) => other.name === shift.name))) return null;
    kept.push(shift);
  }
  return kept.length > MAX_SHIFTS ? null : kept;
}

function covers({ start, end }: JobShift, minute: number): boolean {
  return (minute >= start && minute < end) || (minute + DAY_MINUTES >= start && minute + DAY_MINUTES < end);
}

function nameIn(text: string): string | null {
  const matches = Array.from(text.matchAll(NAMES));
  const last = matches.at(-1);
  if (!last) return null;
  // "D/E 근무" names two shifts at once, so neither.
  const before = matches.at(-2);
  if (before && /^\s*[/,&·]\s*$/.test(text.slice(before.index + before[0].length, last.index))) return null;
  return nameOf(last.groups as NameGroups);
}

/** A name after the hours: "07:00~16:00 (데이)", "7시 ~ 4시 / 데이". */
function nameAtStart(text: string): string | null {
  const match = NAME.exec(text);
  return match && /^[\s()/·:-]*$/.test(text.slice(0, match.index)) ? nameOf(match.groups as NameGroups) : null;
}

function nameOf(groups: NameGroups): string {
  if (groups.weekdays != null) return weekdayName(groups.weekdays);
  if (groups.midday != null) return "미드데이";
  if (groups.day != null) return "데이";
  if (groups.evening != null) return "이브닝";
  if (groups.night != null) return "나이트";
  if (groups.plain != null) return groups.plain.toUpperCase();
  const code = groups.code!.toUpperCase();
  return code === "D" ? "데이" : code === "E" ? "이브닝" : code === "N" ? "나이트" : code;
}

function weekdayName(written: string): string {
  if (written.length === 1) return `${written}요일`;
  if (written.length === 3 && written.endsWith("요일")) return written;
  if (written === "평일" || written === "주말") return written;
  const days = written.replaceAll("요일", "").match(new RegExp(WEEKDAY, "g")) ?? [];
  const spans = /[~-]|부터/.test(written) && days.length === 2;
  return days.join(spans ? "–" : "·");
}
