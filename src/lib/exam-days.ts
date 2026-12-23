/**
 * The days of the nurses' licence exam, as the board that holds it announced them (read on
 * 2026-12-24). Add the next ones once they are out: pages leave out those that have passed.
 */
export const EXAM_SOURCE = { name: "한국보건의료인국가시험원", url: "https://www.kuksiwon.or.kr/subcnt/c_2005/1/view.do?seq=7&itm_seq=05" };

export type ExamDay = {
  day: string;
  name: string;
  /** What students call it, for a calendar's small squares. */
  short: string;
};

export const EXAM_DAYS: readonly ExamDay[] = [
  { day: "2027-01-22", name: "제67회 간호사 국가시험", short: "국시" },
  { day: "2027-02-16", name: "제67회 간호사 국가시험 합격자 발표", short: "발표" },
];

export function examDaysAhead(today: string): ExamDay[] {
  return EXAM_DAYS.filter(({ day }) => day >= today);
}
