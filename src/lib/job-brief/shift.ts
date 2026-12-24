// One stretch of work in a day, as a posting gives it. Pages draw these, so this
// file stays free of the parser and of anything only a server can run.

/** The part of the day a shift covers. */
export type ShiftTime = "day" | "evening" | "night";

export type JobShift = {
  /**
   * What the posting calls it, such as `데이` or `월–금`, or empty when it gives
   * only the times.
   */
  name: string;
  /** Minutes from midnight. An `end` on the next day counts on past 1440. */
  start: number;
  end: number;
};

export const DAY_MINUTES = 24 * 60;

const WEEKEND_NAMES = ["토요일", "일요일", "주말", "토·일", "토–일"];

export function shiftTime({ name, start, end }: JobShift): ShiftTime {
  if (name === "데이") return "day";
  if (name === "이브닝") return "evening";
  if (name === "나이트" || name === "야간") return "night";
  const middle = Math.trunc((start + end) / 2) % DAY_MINUTES;
  if (middle >= 5 * 60 && middle < 16 * 60) return "day";
  if (middle >= 16 * 60 && middle < 21 * 60 + 30) return "evening";
  return "night";
}

export function isWeekendShift({ name }: JobShift): boolean {
  return WEEKEND_NAMES.includes(name);
}

/** Whether its name says which days have these hours, as in `월–금`. */
export function isWeekdayShift(shift: JobShift): boolean {
  return isWeekendShift(shift)
    || shift.name === "평일"
    || shift.name.endsWith("요일")
    || /^[월화수목금토일]([–·][월화수목금토일])+$/.test(shift.name);
}

/** `07:00`, and `24:00` for the midnight a shift ends at. */
export function clockTime(minutes: number): string {
  const inDay = minutes === DAY_MINUTES ? minutes : minutes % DAY_MINUTES;
  const pad = (value: number) => `${value}`.padStart(2, "0");
  return `${pad(Math.trunc(inDay / 60))}:${pad(inDay % 60)}`;
}

/** `07:00 – 15:00` */
export function shiftRange({ start, end }: JobShift): string {
  return `${clockTime(start)} – ${clockTime(end)}`;
}

/** `데이 07:00 – 15:00` */
export function shiftText(shift: JobShift): string {
  return shift.name === "" ? shiftRange(shift) : `${shift.name} ${shiftRange(shift)}`;
}

/** `8시간 30분` */
export function durationText(minutes: number): string {
  return [
    ...(minutes >= 60 ? [`${Math.trunc(minutes / 60)}시간`] : []),
    ...(minutes % 60 ? [`${minutes % 60}분`] : []),
  ].join(" ");
}

/** `오전 7시`, `오후 10시 30분`, `낮 12시`, `밤 12시` */
export function spokenTime(minutes: number): string {
  const inDay = minutes % DAY_MINUTES;
  const hour = Math.trunc(inDay / 60);
  const minute = inDay % 60;
  const part = hour === 0 ? "밤" : hour === 12 ? "낮" : hour < 12 ? "오전" : "오후";
  return `${part} ${hour % 12 === 0 ? 12 : hour % 12}시${minute === 0 ? "" : ` ${minute}분`}`;
}
