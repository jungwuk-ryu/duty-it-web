import { quoteText } from "./text";

/** What a posting's pay is counted by. */
export type JobPayPeriod = "year" | "month" | "day" | "hour";

export const PAY_PERIOD_LABELS: Record<JobPayPeriod, string> = {
  year: "연봉", month: "월급", day: "일급", hour: "시급",
};

/** A posting's pay, read out of the employer's words. */
export type JobPay = {
  period: JobPayPeriod;
  /** In won. */
  from: number;
  /** The top of the range, or null when the posting gives one amount. */
  to: number | null;
  /** Whether `from` is only where the pay starts ("이상"). */
  isMinimum: boolean;
  /** The bonus that comes on top of this, as Work24 counts it: `120%`. */
  bonus: string | null;
  /** It may change after the interview. */
  isNegotiable: boolean;
  /** The posting says it is before tax. Most say nothing. */
  isBeforeTax: boolean;
  /** The employer's own words, or null when the rest already says it all. */
  text: string | null;
};

const MAN = 10_000;
const NUMBER = String.raw`\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?`;
const UNIT = String.raw`천\s?만\s?원?|천(?!\s?\d)|만\s?원?|원`;

// "월급 2,800,000원", "세전 연 4,606만원", "4,700만원"
const LEADING = new RegExp(
  String.raw`^(?:\(?세전\)?\s*)?(?:(?<period>연봉|연|월급여?|월|일급|일|시급|시)\s*(?::\s*)?)?`
  + String.raw`(?:\(?세전\)?\s*)?(?:약\s*)?(?<from>${NUMBER})\s*(?<unit>${UNIT})`,
);
// "230만원/월"
const PER_PERIOD = new RegExp(String.raw`^((?:${NUMBER})\s*(?:${UNIT}))\s*/\s*(월|연|년|일|시)`);
const UP_TO = new RegExp(String.raw`^\s*(?:이상)?\s*[~-]\s*(?:약\s*)?(?<to>${NUMBER})\s*(?<unit>${UNIT})\s*(?:이하)?`);
const AND_UP = /^\s*(?:이상|부터|~|\+)/;
const AN_AMOUNT = String.raw`(?:${NUMBER})\s*(?:천?\s?만\s?원|만|원|천)`;
const BONUS = /상여금\s*:\s*([\d,.]+)\s*\(미\s*포함\)/;
const NEGOTIABLE = /\(?\s*면접\s*후\s*(?:재?조정|협의)\s*(?:가능)?\s*\)?/;
const BEFORE_TAX = /세전|공제\s?전/;

// "급여: 월 300만원 이상", "월급 세후 230 - 270만원", "D/E 간호사 : 260만원", but
// not "수습기간 급여 …" or what nursing assistants get.
const IN_WORDS = new RegExp(
  String.raw`(?<!수습[^\n]{0,12}|퇴직\s?|상여[^\n]{0,6}|최저\s?|별도로\s?)`
  + String.raw`(?:(?:급여|월급|연봉|시급|일급|임금|보수|기본급|시간당)(?![가-힣]*(?:수당|상여|인상))`
  + String.raw`(?:\s*(?:조건|수준|안내))?|(?<![가-힣])[A-Z/·\s]{0,6}(?:[가-힣]+\s?)?간호사\s*(?=:))`
  + String.raw`[^\d\n수상장포별]{0,14}`
  + String.raw`(?<from>${NUMBER})\s*`
  + String.raw`(?:(?<unit>${UNIT})|[~-]\s*(?:${NUMBER})\s*(?<last>${UNIT}))`,
  "g",
);

/**
 * Reads `raw`, or gives null when it names no amount, or several, or one that
 * cannot be for its period.
 */
export function parsePay(raw: string): JobPay | null {
  const text = raw
    .replace(/\s+/g, " ")
    .replace(/[∼〜～]/g, "~")
    .trim()
    .replace(/[\s,]+$/, "");
  const leading = text.replace(PER_PERIOD, (_, amount: string, per: string) => `${per === "년" ? "연" : per} ${amount}`);
  const match = LEADING.exec(leading);
  if (!match) return null;

  const word = match.groups!.period as string | undefined;
  const period = periodOf(word);
  const from = toWon(match.groups!.from, match.groups!.unit);
  // "4,700만원~" can only be a year's pay; a smaller one could be anything.
  if (word == null && from < 2000 * MAN) return null;
  let rest = leading.slice(match.index + match[0].length);

  let to: number | null = null;
  const range = UP_TO.exec(rest);
  if (range) {
    to = toWon(range.groups!.to, range.groups!.unit);
    rest = rest.slice(range.index + range[0].length);
  }
  if (!isPlausible(from, period) || (to != null && (!isPlausible(to, period) || to < from))) return null;
  // "연봉 3,700만원, 4년차 4,200만원" is more than one amount can say.
  if (new RegExp(AN_AMOUNT).test(rest.replace(/상여금[^,)]*/g, ""))) return null;

  const leftover = rest
    .replace(new RegExp(BONUS, "g"), "")
    .replace(new RegExp(NEGOTIABLE, "g"), "")
    .replace(new RegExp(BEFORE_TAX, "g"), "")
    .replace(/이상|이하|부터/g, "")
    .replace(/[\s,()~.]/g, "");
  const bonus = BONUS.exec(rest)?.[1];
  return {
    period,
    from,
    to: to === from ? null : to,
    isMinimum: to == null && AND_UP.test(rest),
    bonus: bonus == null ? null : `${bonus}%`,
    isNegotiable: NEGOTIABLE.test(rest),
    isBeforeTax: BEFORE_TAX.test(text),
    text: leftover === "" ? null : text,
  };
}

function periodOf(word: string | undefined): JobPayPeriod {
  switch (word?.[0]) {
    case "월": return "month";
    case "일": return "day";
    case "시": return "hour";
    default: return "year";
  }
}

/**
 * What `duties` say it pays, where that is not `registered`: "급여 : 월 280만원
 * 이상" under a pay of 290만원.
 */
export function payOtherwise(registered: JobPay | null, duties: string): string | null {
  const text = duties.replaceAll("\r", "\n").replace(/[∼〜～]/g, "~");
  for (const match of text.matchAll(IN_WORDS)) {
    const won = toWon(match.groups!.from, match.groups!.unit ?? match.groups!.last);
    const label = match[0];
    const period: JobPayPeriod | null = /시급|시간당/.test(label) ? "hour"
      : label.includes("일급") ? "day"
      : won >= 1200 * MAN ? "year"
      : won >= 80 * MAN ? "month"
      : null;
    if (period == null || !isPlausible(won, period)) continue;
    if (registered != null && covers(registered, won, period)) continue;
    return quoteText(text, match);
  }
  return null;
}

/**
 * Whether `pay` takes in `won` a `period`, give or take what rounding and a
 * month's twelfth of a year leave.
 */
function covers(pay: JobPay, won: number, period: JobPayPeriod): boolean {
  const isByMonth = (by: JobPayPeriod) => by === "year" || by === "month";
  if (period !== pay.period && !(isByMonth(period) && isByMonth(pay.period))) return false;
  const monthly = (amount: number, by: JobPayPeriod) => by === "year" ? Math.trunc(amount / 12) : amount;
  const said = monthly(won, period);
  const low = monthly(pay.from, pay.period);
  const high = pay.to == null ? low : monthly(pay.to, pay.period);
  return said >= low * 0.98 && said <= high * 1.02;
}

/**
 * Whether `text` names what the job pays, if in no way to sum up. "나이트 수당
 * 1개당 9만원" does not.
 */
export function isPayNamedIn(text: string): boolean {
  return /\d{2},?\d{3},?\d{3}/.test(text)
    || Array.from(text.matchAll(new RegExp(AN_AMOUNT, "g")))
      .some((match) => !/수당[^,.;/\n]*$/.test(text.slice(0, match.index)));
}

/** `280만원`, `280~320만원`, `약 235만원`, `3,700만원 이상`, `12,000원` */
export function payAmount(pay: JobPay): string {
  return amountOf(pay.from, pay.to, pay.isMinimum);
}

/** `2,356,880원`, for an amount that `payAmount` rounds; null when nothing is left out. */
export function payExact(pay: JobPay): string | null {
  if (!isRounded(pay.from) && !(pay.to != null && isRounded(pay.to))) return null;
  return pay.to == null ? `${commas(pay.from)}원` : `${commas(pay.from)}~${commas(pay.to)}원`;
}

/**
 * The same pay by the year or the month: `1년이면 3,360만원`, `한 달이면 약
 * 308만원`. Plain arithmetic, and nothing for hourly or daily pay, which depends
 * on hours the posting may not give.
 */
export function payConverted(pay: JobPay): string | null {
  if (pay.period === "month") {
    return `1년이면 ${amountOf(pay.from * 12, pay.to == null ? null : pay.to * 12, pay.isMinimum)}`;
  }
  if (pay.period === "year") {
    return `한 달이면 ${amountOf(Math.trunc(pay.from / 12), pay.to == null ? null : Math.trunc(pay.to / 12), pay.isMinimum)}`;
  }
  return null;
}

function amountOf(from: number, to: number | null, isMinimum: boolean): string {
  const about = isRounded(from) || (to != null && isRounded(to)) ? "약 " : "";
  const [start, startUnit] = splitWon(from);
  if (to == null) return `${about}${start}${startUnit}${isMinimum ? " 이상" : ""}`;

  const [end, unit] = splitWon(to);
  if (startUnit === unit) return `${about}${start}~${end}${unit}`;
  // "9~12만원" rather than "90,000원~12만원".
  return from % MAN === 0 && unit === "만원"
    ? `${about}${from / MAN}~${end}${unit}`
    : `${about}${start}${startUnit}~${end}${unit}`;
}

function toWon(digits: string, unit: string): number {
  const name = unit.replaceAll(" ", "");
  const scale = name === "원" ? 1 : ["천", "천만", "천만원"].includes(name) ? 1000 * MAN : MAN;
  return Math.round(Number.parseFloat(digits.replaceAll(",", "")) * scale);
}

function isPlausible(won: number, period: JobPayPeriod): boolean {
  switch (period) {
    case "year": return won >= 1000 * MAN && won <= 30_000 * MAN;
    case "month": return won >= 30 * MAN && won <= 3000 * MAN;
    case "day": return won >= 3 * MAN && won <= 200 * MAN;
    case "hour": return won >= 5000 && won <= 30 * MAN;
  }
}

function isRounded(won: number): boolean {
  return won >= 10 * MAN && won % MAN !== 0;
}

/** `280` and `만원`, `12,000` and `원`, `1억 2,000` and `만원` */
function splitWon(won: number): [amount: string, unit: string] {
  if (won < 10 * MAN) return [commas(won), "원"];
  const man = Math.trunc(won / MAN);
  if (man < MAN) return [commas(man), "만원"];
  const rest = man % MAN;
  return rest === 0
    ? [`${Math.trunc(man / MAN)}`, "억원"]
    : [`${Math.trunc(man / MAN)}억 ${commas(rest)}`, "만원"];
}

function commas(value: number): string {
  return value.toLocaleString("en-US");
}
