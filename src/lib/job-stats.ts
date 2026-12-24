import "server-only";

import { FACILITY_LABELS, type FacilityType } from "./job-brief/facility";
import { takesNewcomers } from "./job-brief/requirements";
import { getShiftKinds, inManwon, SHIFT_KIND_LABELS, summarizeJobs, type JobsSummary, type MarketJob, type ShiftKind, type Spread } from "./job-market";
import { JOB_REGIONS, jobRegionHref } from "./job-regions";
import { findJobType, jobTypeHref } from "./job-types";
import { getKoreanDate, koreanDate } from "./seo-date";
import { SITE_ORIGIN } from "./seo";
import { ORGANIZATION_ID, WEBSITE_ID } from "./site-info";

export const JOB_STATS_PATH = "/jobs/stats";
export const JOB_STATS_HEADING = "간호사 채용 공고 통계";

/** One line of a table: a kind of job, and what its postings say. */
export type StatsRow = {
  label: string;
  /** The page that lists them. */
  href: string | null;
  total: number;
  /** Null where the rows already tell new nurses apart. */
  newcomers: number | null;
  pay: Spread | null;
};
export type StatsTable = { id: string; title: string; by: string; rows: StatsRow[] };

const row = (label: string, href: string | null, jobs: readonly MarketJob[], shift?: ShiftKind): StatsRow => {
  const { total, newcomers, pay } = summarizeJobs(jobs, undefined, shift);
  return { label, href, total, newcomers, pay };
};
const withoutNewcomers = (line: StatsRow): StatsRow => ({ ...line, newcomers: null });

const typeHref = (slug: string) => { const type = findJobType(slug); return type && jobTypeHref(type); };
const FACILITY_TYPES: Partial<Record<FacilityType, string>> = { CARE_HOSPITAL: "care-hospitals", CARE_FACILITY: "care-homes" };
const SHIFT_TYPES: Partial<Record<ShiftKind, string>> = { three: "three-shifts", night: "night", dayEvening: "day-evening", daytime: "daytime" };

export function getStatsTables(jobs: readonly MarketJob[]): StatsTable[] {
  const facilities = summarizeJobs(jobs).facilities.map(({ key }) => key).filter((key) => key !== "OTHER");
  const kinds: ShiftKind[] = ["three", "daytime", "dayEvening", "night", "other"];
  const experienced = ({ brief: { requirements: { career } } }: MarketJob) => career != null && !takesNewcomers(career);
  const tables: StatsTable[] = [
    {
      id: "careers", title: "신규와 경력", by: "지원 자격",
      rows: [
        row("신규 지원 가능", typeHref("newcomers"), jobs.filter(({ brief: { requirements: { career } } }) => career != null && takesNewcomers(career))),
        row("경력 필요", null, jobs.filter(experienced)),
      ].map(withoutNewcomers),
    },
    {
      id: "shifts", title: "근무 형태", by: "근무 형태",
      rows: kinds.map((kind) => row(SHIFT_KIND_LABELS[kind], SHIFT_TYPES[kind] ? typeHref(SHIFT_TYPES[kind]) : null, jobs.filter(({ brief }) => getShiftKinds(brief).includes(kind)), kind)),
    },
    {
      id: "facilities", title: "일하는 곳", by: "기관 유형",
      rows: facilities.map((key) => row(FACILITY_LABELS[key], FACILITY_TYPES[key] ? typeHref(FACILITY_TYPES[key]) : null, jobs.filter(({ brief }) => brief.facility === key))),
    },
    {
      id: "regions", title: "지역", by: "지역",
      rows: JOB_REGIONS.map((region) => row(region.label, jobRegionHref(region), jobs.filter(({ regions }) => regions.includes(region.slug)))).sort((a, b) => b.total - a.total),
    },
  ];
  return tables.map((table) => ({ ...table, rows: table.rows.filter(({ total }) => total > 0) })).filter(({ rows }) => rows.length > 1);
}

const count = (value: number) => value.toLocaleString("ko-KR");
const share = (part: number, whole: number) => `${Math.round((part / whole) * 100)}%`;

/** What the figures say, each in a sentence that names its date or its sample. */
export function describeStats(jobs: readonly MarketJob[], summary: JobsSummary, readAt: Date): string[] {
  const { total, careerKnown, newcomers, shiftKnown, shifts, nights, pay } = summary;
  if (total === 0) return [`${koreanDate(readAt)} 기준으로 모집 중인 공고가 없어요.`];
  const three = shifts.find(({ key }) => key === "three")?.count ?? 0;
  const sayPay = jobs.filter(({ brief }) => brief.pay != null).length;
  return [
    `${koreanDate(readAt)} 기준으로 듀잇이 모은 간호 채용 공고 가운데 ${count(total)}건이 모집 중이에요.`,
    careerKnown > 0 ? `경력 조건을 적은 ${count(careerKnown)}건 가운데 ${count(newcomers)}건(${share(newcomers, careerKnown)})은 신규 간호사도 지원할 수 있어요.` : null,
    shiftKnown > 0 ? `근무 형태를 적은 ${count(shiftKnown)}건 가운데 3교대는 ${count(three)}건(${share(three, shiftKnown)}), 밤 근무가 있는 공고는 ${count(nights)}건(${share(nights, shiftKnown)})이에요.` : null,
    pay ? `월급이나 연봉을 적은 ${count(pay.values.length)}건의 시작 금액은 한 달 기준 가운데 값이 ${inManwon(pay.middle)}이에요.` : null,
    `급여를 금액으로 적은 공고는 ${share(sayPay, total)}예요.`,
  ].filter((sentence) => sentence != null);
}

export function getStatsStructuredData(summary: JobsSummary, readAt: Date, description: string) {
  const url = `${SITE_ORIGIN}${JOB_STATS_PATH}`;
  const { pay } = summary;
  return {
    "@context": "https://schema.org",
    "@type": "Dataset", "@id": `${url}#dataset`, url, inLanguage: "ko-KR",
    name: `듀잇 ${JOB_STATS_HEADING}`, description,
    creator: { "@id": ORGANIZATION_ID, "@type": "Organization", name: "듀잇", url: SITE_ORIGIN },
    isPartOf: { "@id": WEBSITE_ID },
    isAccessibleForFree: true,
    dateModified: readAt.toISOString(), temporalCoverage: getKoreanDate(readAt),
    spatialCoverage: { "@type": "Place", name: "대한민국" },
    measurementTechnique: "모집 중인 채용 공고의 급여, 근무 시간, 경력 조건 문구를 읽어 집계",
    variableMeasured: [
      { "@type": "PropertyValue", name: "모집 중인 간호 채용 공고 수", value: summary.total, unitText: "건" },
      { "@type": "PropertyValue", name: "신규 간호사가 지원할 수 있는 공고 수", value: summary.newcomers, unitText: "건" },
      { "@type": "PropertyValue", name: "밤 근무가 있는 공고 수", value: summary.nights, unitText: "건" },
      ...(pay ? [{ "@type": "PropertyValue", name: "월급 시작 금액의 가운데 값", value: Math.round(pay.middle), unitText: "KRW", measurementTechnique: `월급이나 연봉을 적은 전일제 공고 ${pay.values.length}건의 중앙값` }] : []),
    ],
  };
}

/** The bounds one scale needs to hold every row's middle half. */
export function getPayScale(tables: readonly StatsTable[]): { from: number; to: number } | null {
  const spreads = tables.flatMap(({ rows }) => rows.flatMap(({ pay }) => pay ?? []));
  if (spreads.length === 0) return null;
  const step = 500_000;
  return {
    from: Math.floor(Math.min(...spreads.map(({ low }) => low)) / step) * step,
    to: Math.ceil(Math.max(...spreads.map(({ high }) => high)) / step) * step,
  };
}
