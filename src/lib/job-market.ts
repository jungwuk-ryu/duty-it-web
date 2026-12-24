import "server-only";

import type { JobBrief } from "./job-brief/brief";
import { FACILITY_LABELS, type FacilityType } from "./job-brief/facility";
import { takesNewcomers } from "./job-brief/requirements";
import { isWeekdayShift, isWeekendShift, shiftTime, type JobShift } from "./job-brief/shift";
import { worksNights, type JobShiftPattern } from "./job-brief/work-hours";
import { getJobLocationSummary } from "./job-list-summary";
import { findJobRegion, getJobRegions } from "./job-regions";
import { isJobOpen } from "./jobs";
import { daysUntil } from "./korean-day";
import type { JobPosting } from "./schemas/job";

/**
 * A posting with what was read out of it. Plain data only: pages are bundled apart, so
 * the snapshot they share holds no objects of theirs to compare by identity.
 */
export type MarketJob = {
  job: JobPosting;
  brief: JobBrief;
  /** The slugs of its regions, more than one when it hires in several. */
  regions: string[];
  /** `노원구`, `수원시`, where it names one. */
  district: string | null;
};

/** Every open posting, read at one time. */
export type JobMarket = { jobs: MarketJob[]; readAt: Date };

export function toMarketJob(job: JobPosting, brief: JobBrief): MarketJob {
  const regions = getJobRegions(job.workRegion).map(({ slug }) => slug);
  const [, district = null] = regions.length === 1 ? /^\S+ (\S+[시군구])$/.exec(getJobLocationSummary(job.workRegion)) ?? [] : [];
  return { job, brief, regions, district };
}

/** `부산 해운대구`, `부산`, as far as all of them are in one place. */
export function getSharedArea(jobs: readonly MarketJob[]): string | null {
  const same = <Value>(read: (job: MarketJob) => Value) => jobs.every((job) => read(job) === read(jobs[0])) ? read(jobs[0]) : null;
  if (jobs.length === 0) return null;
  const region = findJobRegion(same(({ regions }) => regions.join()) ?? "");
  return region && [region.label, same(({ district }) => district)].filter(Boolean).join(" ");
}

/** Those still open: a posting can close while the snapshot is in use. */
export function openJobs({ jobs }: JobMarket, now = new Date()): MarketJob[] {
  return jobs.filter(({ job }) => isJobOpen(job, now));
}

/** Whether its last day to apply is within a week, today included. */
export function closesSoon({ brief: { closing: { date } } }: Pick<MarketJob, "brief">, now = new Date()): boolean {
  const days = date == null ? -1 : daysUntil(date, now);
  return days >= 0 && days <= 7;
}

/** How the shifts of a job are told apart in counts and filters. */
export type ShiftKind = "three" | "dayEvening" | "night" | "daytime" | "other";

export const SHIFT_KIND_LABELS: Record<ShiftKind, string> = {
  three: "3교대", dayEvening: "데이·이브닝", night: "나이트 전담", daytime: "상근·주간", other: "그 밖의 근무",
};

const KIND_OF_PATTERN: Record<JobShiftPattern, ShiftKind> = {
  three: "three", allShifts: "three", dayEvening: "dayEvening", night: "night", day: "daytime", daytime: "daytime", regular: "daytime",
  two: "other", eveningNight: "other", dayNight: "other", evening: "other", rotating: "other",
};

/** Every kind of shift a posting has a job on: "D/E전담 1명, N전담 1명" has two. None when it does not say. */
export function getShiftKinds({ hours }: Pick<JobBrief, "hours">): ShiftKind[] {
  if (hours == null) return [];
  return hours.patterns.length > 0 ? [...new Set(hours.patterns.map((pattern) => KIND_OF_PATTERN[pattern]))] : kindByClock(hours.shifts);
}

/** The same by the hours, where nothing says how the work rotates. */
function kindByClock(shifts: readonly JobShift[]): ShiftKind[] {
  const weekdays = shifts.filter((shift) => !isWeekendShift(shift));
  const own = weekdays.length > 0 ? weekdays : shifts;
  if (own.length === 0) return [];
  const times = new Set(own.map(shiftTime));
  if (times.has("night")) return [times.size === 1 ? "night" : "other"];
  if (!times.has("day")) return ["other"];
  // A clinic that is open late on one day of the week does not take turns.
  return [times.size === 1 || own.every(isWeekdayShift) ? "daytime" : "dayEvening"];
}

export function isPartTime({ contract }: Pick<JobBrief, "contract">): boolean {
  return contract != null && [contract.label, ...contract.notes].some((text) => /시간(?:선택)?제|파트/.test(text));
}

const LEAST_MONTHLY = 1_500_000;
const MOST_MONTHLY = 10_000_000;

/**
 * Where the pay of a full-time job starts, by the month, to set side by side. A year's
 * pay is split in twelve. Null where the posting names no such amount, or two.
 */
export function monthlyFloor(brief: Pick<JobBrief, "pay" | "payOtherwise" | "contract">): number | null {
  const { pay } = brief;
  if (pay == null || brief.payOtherwise != null || isPartTime(brief)) return null;
  const amount = pay.period === "month" ? pay.from : pay.period === "year" ? pay.from / 12 : null;
  return amount != null && amount >= LEAST_MONTHLY && amount <= MOST_MONTHLY ? amount : null;
}

/** Numbers in order, and the ones a quarter, half and three quarters of the way. */
export type Spread = { values: number[]; low: number; middle: number; high: number };

/** With fewer than this, a middle says more about chance than about jobs. */
export const LEAST_SAMPLE = 10;

export function spreadOf(amounts: readonly (number | null)[]): Spread | null {
  const values = amounts.filter((amount) => amount != null).sort((a, b) => a - b);
  if (values.length < LEAST_SAMPLE) return null;
  const at = (part: number) => {
    const position = (values.length - 1) * part;
    const below = Math.floor(position);
    return values[below] + (values[Math.min(below + 1, values.length - 1)] - values[below]) * (position - below);
  };
  return { values, low: at(0.25), middle: at(0.5), high: at(0.75) };
}

export type PayComparison = Spread & {
  /** This posting's own amount. */
  own: number;
  /** What it is compared with: `경남 병원·의원`, `전국 요양병원`. */
  scope: string;
};

/** Where a posting's pay stands among open ones of the same kind, in its region if there are enough. */
export function comparePay(jobs: readonly MarketJob[], { job, brief, regions }: MarketJob): PayComparison | null {
  const own = monthlyFloor(brief);
  if (own == null || brief.facility === "OTHER") return null;
  const alike = jobs.filter((other) => other.job.id !== job.id && other.brief.facility === brief.facility);
  const facility = FACILITY_LABELS[brief.facility];
  const region = regions.length === 1 ? findJobRegion(regions[0]) : null;
  const near = region && spreadOf(alike.filter((other) => other.regions.length === 1 && other.regions[0] === region.slug).map((other) => monthlyFloor(other.brief)));
  if (near) return { ...near, own, scope: `${region.label} ${facility}` };
  const all = spreadOf(alike.map((other) => monthlyFloor(other.brief)));
  return all && { ...all, own, scope: `전국 ${facility}` };
}

/** Other open postings of the same employer. */
export function jobsOfEmployer(jobs: readonly MarketJob[], { job }: Pick<MarketJob, "job">): MarketJob[] {
  return byNewest(jobs.filter((other) => other.job.id !== job.id && other.job.company.id === job.company.id));
}

/** Open postings of others that a reader of this one may also apply to, the closest first. */
export function similarJobs(jobs: readonly MarketJob[], target: MarketJob, limit: number): MarketJob[] {
  const kinds = getShiftKinds(target.brief);
  const { career } = target.brief.requirements;
  const scored = jobs.flatMap((other) => {
    if (other.job.id === target.job.id || other.job.company.id === target.job.company.id || other.brief.mayBeOver) return [];
    if (!other.regions.some((region) => target.regions.includes(region))) return [];
    const otherCareer = other.brief.requirements.career;
    let score = 0;
    if (target.district != null && other.district === target.district) score += 3;
    if (other.brief.facility === target.brief.facility) score += 3;
    if (getShiftKinds(other.brief).some((kind) => kinds.includes(kind))) score += 2;
    if (career && otherCareer && takesNewcomers(career) === takesNewcomers(otherCareer)) score += 1;
    if (isPartTime(other.brief) === isPartTime(target.brief)) score += 1;
    // Between equals, the one that answers more.
    if (other.brief.pay != null) score += 0.5;
    if (other.brief.hours != null) score += 0.5;
    return [{ other, score }];
  });
  return scored.sort((a, b) => b.score - a.score || b.other.job.id - a.other.job.id).slice(0, limit).map(({ other }) => other);
}

export type JobSort = "newest" | "deadline";

/** The latest first, and those that may be over after all others. */
export function byNewest(jobs: readonly MarketJob[]): MarketJob[] {
  return [...jobs].sort((a, b) => Number(a.brief.mayBeOver) - Number(b.brief.mayBeOver)
    || (Date.parse(b.job.postedAt) || 0) - (Date.parse(a.job.postedAt) || 0) || b.job.id - a.job.id);
}

/** The nearest deadline first, and those without a date after them. */
export function byDeadline(jobs: readonly MarketJob[]): MarketJob[] {
  return byNewest(jobs).sort((a, b) => (a.brief.closing.date ?? "9999").localeCompare(b.brief.closing.date ?? "9999"));
}

export type Tally<Key> = { key: Key; count: number }[];

function tally<Key>(keys: readonly (Key | null)[]): Tally<Key> {
  const counts = new Map<Key, number>();
  for (const key of keys) if (key != null) counts.set(key, (counts.get(key) ?? 0) + 1);
  return [...counts].map(([key, count]) => ({ key, count })).sort((a, b) => b.count - a.count);
}

/** What a set of postings has in common, in numbers. */
export type JobsSummary = {
  total: number;
  /** Postings that say whom they take, and those of them a new nurse can apply to. */
  careerKnown: number;
  newcomers: number;
  shiftKnown: number;
  /** One that hires for two kinds counts in both. */
  shifts: Tally<ShiftKind>;
  nights: number;
  facilities: Tally<FacilityType>;
  contractKnown: number;
  regular: number;
  /** Closing within a week. */
  soon: number;
  pay: Spread | null;
  /** Which postings the pay is from, where some were left out: `3교대만 뽑는 공고`. */
  payOf: string | null;
  /** By slug. */
  regions: Tally<string>;
  districts: Tally<string>;
};

/**
 * `shift` is what the postings were picked for. "3교대, N전담" at 280만원 does not say
 * which of its jobs pays that, so the pay is then from those that hire for nothing else.
 */
export function summarizeJobs(jobs: readonly MarketJob[], now = new Date(), shift?: ShiftKind): JobsSummary {
  const paid = shift ? jobs.filter(({ brief }) => getShiftKinds(brief).every((kind) => kind === shift)) : jobs;
  const careers = jobs.flatMap(({ brief }) => brief.requirements.career ?? []);
  const kinds = jobs.map(({ brief }) => getShiftKinds(brief));
  const contracts = jobs.flatMap(({ brief }) => brief.contract ?? []);
  return {
    total: jobs.length,
    careerKnown: careers.length,
    newcomers: careers.filter(takesNewcomers).length,
    shiftKnown: kinds.filter(({ length }) => length > 0).length,
    shifts: tally(kinds.flat()),
    nights: jobs.filter(({ brief }) => brief.hours != null && worksNights(brief.hours)).length,
    facilities: tally(jobs.map(({ brief }) => brief.facility)),
    contractKnown: contracts.length,
    regular: contracts.filter(({ label }) => label.split("·").includes("정규직")).length,
    soon: jobs.filter((job) => closesSoon(job, now)).length,
    pay: spreadOf(paid.map(({ brief }) => monthlyFloor(brief))),
    payOf: shift && paid.length < jobs.length ? `${SHIFT_KIND_LABELS[shift]}만 뽑는 공고` : null,
    regions: tally(jobs.flatMap(({ regions }) => regions)),
    districts: tally(jobs.map(({ district }) => district)),
  };
}

/** `280만원`, `272.5만원` */
export function inManwon(won: number): string {
  return `${(Math.round(won / 1_000) / 10).toLocaleString("ko-KR", { maximumFractionDigits: 1 })}만원`;
}
