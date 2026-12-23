import { getWorkplaces, REGION_LABELS } from "./job-brief/places";
import type { JobWorkRegion } from "./job-query";

/** The API's regions by the names people use. */
export const WORK_REGION_LABELS: Record<JobWorkRegion, string> = {
  SEOUL: "서울", BUSAN: "부산", DAEGU: "대구", INCHEON: "인천", GWANGJU: "광주", DAEJEON: "대전", ULSAN: "울산", SEJONG: "세종", GYEONGGI: "경기", GANGWON: "강원", CHUNGBUK: "충북", CHUNGNAM: "충남", JEONBUK: "전북", JEONNAM: "전남", GYEONGBUK: "경북", GYEONGNAM: "경남", JEJU: "제주", ETC: "기타",
};

/** A region with a page of its own. */
export type JobRegion = {
  /** Its page's address: /jobs/regions/seoul. */
  slug: string;
  /** What people call it. */
  label: string;
  /** Its official name, or names. */
  name: string;
  /** The jobs API's filters for it. */
  codes: readonly JobWorkRegion[];
};

export const JOB_REGIONS: readonly JobRegion[] = [
  { slug: "seoul", label: "서울", name: "서울특별시", codes: ["SEOUL"] },
  { slug: "gyeonggi", label: "경기", name: "경기도", codes: ["GYEONGGI"] },
  { slug: "incheon", label: "인천", name: "인천광역시", codes: ["INCHEON"] },
  { slug: "gangwon", label: "강원", name: "강원특별자치도", codes: ["GANGWON"] },
  { slug: "daejeon", label: "대전", name: "대전광역시", codes: ["DAEJEON"] },
  { slug: "sejong", label: "세종", name: "세종특별자치시", codes: ["SEJONG"] },
  { slug: "chungbuk", label: "충북", name: "충청북도", codes: ["CHUNGBUK"] },
  { slug: "chungnam", label: "충남", name: "충청남도", codes: ["CHUNGNAM"] },
  { slug: "busan", label: "부산", name: "부산광역시", codes: ["BUSAN"] },
  { slug: "daegu", label: "대구", name: "대구광역시", codes: ["DAEGU"] },
  { slug: "ulsan", label: "울산", name: "울산광역시", codes: ["ULSAN"] },
  { slug: "gyeongbuk", label: "경북", name: "경상북도", codes: ["GYEONGBUK"] },
  { slug: "gyeongnam", label: "경남", name: "경상남도", codes: ["GYEONGNAM"] },
  { slug: "jeonbuk", label: "전북", name: "전북특별자치도", codes: ["JEONBUK"] },
  // One region since the two merged; postings name it with either's old name too.
  { slug: "gwangju-jeonnam", label: "광주·전남", name: "전남광주통합특별시", codes: ["GWANGJU", "JEONNAM"] },
  { slug: "jeju", label: "제주", name: "제주특별자치도", codes: ["JEJU"] },
];

const BY_LABEL = new Map<string, JobRegion>([
  ...JOB_REGIONS.map((region) => [region.label, region] as const),
  ...["광주", "전남", "전남광주"].map((label) => [label, JOB_REGIONS.find(({ slug }) => slug === "gwangju-jeonnam")!] as const),
]);

export function findJobRegion(slug: string): JobRegion | null {
  return JOB_REGIONS.find((region) => region.slug === slug) ?? null;
}

export function jobRegionHref(region: JobRegion): string {
  return `/jobs/regions/${region.slug}`;
}

/**
 * The regions a posting is open in, in its own order: one for an address, more for
 * "서울, 부산, 경기도", none for a place that names no region.
 */
export function getJobRegions(workRegion: string): JobRegion[] {
  const places = getWorkplaces(workRegion);
  const first = workRegion.replace(/^\s*\(?\s*\d{5}\s*\)?(?!\d)\s*/, "").trim().split(/\s+/)[0] ?? "";
  const labels = places.length > 0 ? places : [REGION_LABELS[first] ?? first];
  const regions = labels.map((label) => BY_LABEL.get(label)).filter((region) => region != null);
  return [...new Set(regions)];
}
