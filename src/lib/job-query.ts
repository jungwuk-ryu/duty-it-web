export const JOB_WORK_REGIONS = ["SEOUL", "BUSAN", "DAEGU", "INCHEON", "GWANGJU", "DAEJEON", "ULSAN", "SEJONG", "GYEONGGI", "GANGWON", "CHUNGBUK", "CHUNGNAM", "JEONBUK", "JEONNAM", "GYEONGBUK", "GYEONGNAM", "JEJU", "ETC"] as const;
export const JOB_EMPLOYMENT_TYPES = ["FULL_TIME", "CONTRACT", "PART_TIME", "DISPATCH", "INTERN", "ETC"] as const;
export const JOB_CLOSE_TYPES = ["FIXED", "ON_HIRE", "ONGOING"] as const;
export type JobWorkRegion = typeof JOB_WORK_REGIONS[number];
export type JobEmploymentType = typeof JOB_EMPLOYMENT_TYPES[number];
export type JobCloseType = typeof JOB_CLOSE_TYPES[number];

type QueryValue = string | string[] | undefined;
export type JobsSearchParams = {
  q?: QueryValue; searchKeyword?: QueryValue;
  region?: QueryValue; employmentType?: QueryValue; closeType?: QueryValue;
  type?: QueryValue; sort?: QueryValue; page?: QueryValue;
};
export type JobFilters = {
  searchKeyword: string;
  workRegion: JobWorkRegion | null;
  employmentType: JobEmploymentType | null;
  closeType: JobCloseType | null;
  /** The slug of a kind of job, as in /jobs/types/night. */
  type: string | null;
  /** Null for what fits best, which without a keyword is the newest. */
  sort: "newest" | "deadline" | null;
};

function first(value: QueryValue): string {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
}

function option<T extends string>(value: QueryValue, options: readonly T[]): T | null {
  const selected = first(value);
  return options.find((item) => item === selected) ?? null;
}

export function getJobFilters(params: JobsSearchParams): JobFilters {
  const searchKeyword = (first(params.q) || first(params.searchKeyword)).slice(0, 80).trim();
  const sort = option(params.sort, ["newest", "deadline"]);
  return {
    searchKeyword,
    workRegion: option(params.region, JOB_WORK_REGIONS),
    employmentType: option(params.employmentType, JOB_EMPLOYMENT_TYPES),
    closeType: option(params.closeType, JOB_CLOSE_TYPES),
    type: /^[a-z-]{2,30}$/.exec(first(params.type))?.[0] ?? null,
    sort: sort === "newest" && !searchKeyword ? null : sort,
  };
}

export function getJobsHref(filters: Partial<JobFilters>, page = 1): string {
  const params = new URLSearchParams();
  if (filters.searchKeyword) params.set("q", filters.searchKeyword);
  if (filters.workRegion) params.set("region", filters.workRegion);
  if (filters.employmentType) params.set("employmentType", filters.employmentType);
  if (filters.closeType) params.set("closeType", filters.closeType);
  if (filters.type) params.set("type", filters.type);
  if (filters.sort) params.set("sort", filters.sort);
  if (page > 1) params.set("page", String(page));
  return params.size > 0 ? `/jobs?${params}` : "/jobs";
}
