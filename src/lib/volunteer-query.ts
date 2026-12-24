import { findJobRegion, type JobRegion } from "./job-regions";
import { readPage } from "./landing";
import type { VolunteerCategory, VolunteerEligibility } from "./schemas/volunteer";
import { TIME_SLOT_LABELS, VOLUNTEER_CATEGORY_LABELS, WEEKDAY_LABELS, weekdaysText } from "./volunteers";
import { WEEKDAYS, type TimeSlot, type Weekday } from "./weekdays";

type Option<Value> = { value: Value; label: string };
/** A filter as it stands in an address, with what it means to the API. */
type Choices<Value> = Record<string, Option<Value>>;

export const VOLUNTEER_CATEGORY_CHOICES: Choices<VolunteerCategory> = {
  nursing: { value: "NURSING", label: VOLUNTEER_CATEGORY_LABELS.NURSING },
  hospital: { value: "MEDICAL_SITE", label: VOLUNTEER_CATEGORY_LABELS.MEDICAL_SITE },
  campaign: { value: "HEALTH_CAMPAIGN", label: VOLUNTEER_CATEGORY_LABELS.HEALTH_CAMPAIGN },
  care: { value: "CARE", label: VOLUNTEER_CATEGORY_LABELS.CARE },
  other: { value: "OTHER", label: VOLUNTEER_CATEGORY_LABELS.OTHER },
};
export const VOLUNTEER_DAY_CHOICES: Choices<Weekday> = Object.fromEntries(
  WEEKDAYS.map((value) => [value.slice(0, 3).toLowerCase(), { value, label: WEEKDAY_LABELS[value] }]),
);
export const VOLUNTEER_TIME_CHOICES: Choices<TimeSlot> = {
  morning: { value: "MORNING", label: TIME_SLOT_LABELS.MORNING },
  afternoon: { value: "AFTERNOON", label: TIME_SLOT_LABELS.AFTERNOON },
  evening: { value: "EVENING", label: TIME_SLOT_LABELS.EVENING },
};
export const VOLUNTEER_WHO_CHOICES: Choices<VolunteerEligibility> = {
  student: { value: "NURSING_STUDENT", label: "간호학생" },
  nurse: { value: "NURSE", label: "간호사" },
};
export const VOLUNTEER_SORTS = { deadline: "마감 임박순", latest: "최신 등록순" } as const;
export type VolunteerSort = keyof typeof VOLUNTEER_SORTS;

export type VolunteerFilters = {
  keyword: string;
  region: JobRegion | null;
  /** Keys of the choices above. A program with any of the days, or times, is shown. */
  category: string | null;
  days: string[];
  times: string[];
  who: string | null;
  online: boolean;
  /** The slug of a kind of volunteering, as in /volunteers/types/hospital. */
  type: string | null;
  sort: VolunteerSort;
};
/** How far into the list one is: by number in what the site keeps, by the API's cursor in the rest. */
export type VolunteersPosition = { page?: number; cursor?: string | null };
export type VolunteerSearchParams = Record<string, string | string[] | undefined>;

const read = (params: VolunteerSearchParams, name: string) => {
  const value = params[name];
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
};
const choice = (choices: Choices<unknown>, value: string) => Object.hasOwn(choices, value) ? value : null;
/** The chosen ones in their own order. All of them are as good as none. */
const chosen = (choices: Choices<unknown>, value: string | string[] | undefined) => {
  const keys = Object.keys(choices).filter((key) => [value].flat().includes(key));
  return keys.length < Object.keys(choices).length ? keys : [];
};

export function getVolunteerFilters(params: VolunteerSearchParams): VolunteerFilters {
  const keyword = read(params, "q").replace(/\s+/g, " ").slice(0, 50).trim();
  const category = choice(VOLUNTEER_CATEGORY_CHOICES, read(params, "category"));
  return {
    // The API takes none of a single letter.
    keyword: keyword.length > 1 || isKeptCategory({ category }) ? keyword : "",
    region: findJobRegion(read(params, "region")),
    category,
    days: chosen(VOLUNTEER_DAY_CHOICES, params.day),
    times: chosen(VOLUNTEER_TIME_CHOICES, params.time),
    who: choice(VOLUNTEER_WHO_CHOICES, read(params, "who")),
    online: read(params, "online") === "true",
    type: /^[a-z-]{2,30}$/.exec(read(params, "type"))?.[0] ?? null,
    sort: read(params, "sort") === "latest" ? "latest" : "deadline",
  };
}

/** Whether it asks for what the site keeps. Care work and the rest are thousands, and few of them near nursing. */
export function isKeptCategory({ category }: Pick<VolunteerFilters, "category">): boolean {
  return category !== "care" && category !== "other";
}

export function getVolunteersPosition(params: VolunteerSearchParams): VolunteersPosition {
  return isKeptCategory(getVolunteerFilters(params)) ? { page: readPage(params) } : { cursor: read(params, "cursor") || null };
}

export function getVolunteersHref(filters: Partial<VolunteerFilters>, { page = 1, cursor }: VolunteersPosition = {}): string {
  const query = new URLSearchParams();
  if (filters.keyword) query.set("q", filters.keyword);
  if (filters.region) query.set("region", filters.region.slug);
  if (filters.category) query.set("category", filters.category);
  if (filters.who) query.set("who", filters.who);
  for (const day of filters.days ?? []) query.append("day", day);
  for (const time of filters.times ?? []) query.append("time", time);
  if (filters.online) query.set("online", "true");
  if (filters.type) query.set("type", filters.type);
  if (filters.sort === "latest") query.set("sort", "latest");
  if (cursor) query.set("cursor", cursor);
  if (page > 1) query.set("page", String(page));
  return query.size > 0 ? `/volunteers?${query}` : "/volunteers";
}

/** What was asked for, in words: `“치매” 검색`, `서울`, `주말 오전`. */
export function getVolunteerConditions({ keyword, region, category, days, times, who, online }: VolunteerFilters): string[] {
  return [
    keyword && `“${keyword}” 검색`, region?.label,
    who && `${VOLUNTEER_WHO_CHOICES[who].label} 가능`,
    category && VOLUNTEER_CATEGORY_CHOICES[category].label,
    [weekdaysText(days.map((day) => VOLUNTEER_DAY_CHOICES[day].value)), times.map((time) => VOLUNTEER_TIME_CHOICES[time].label).join("·")].filter(Boolean).join(" "),
    online && "비대면",
  ].filter((condition): condition is string => Boolean(condition));
}

/** The API's own names for them. */
export function toVolunteerApiParams({ keyword, region, category, days, times, who, online, sort }: VolunteerFilters): URLSearchParams {
  const query = new URLSearchParams({ sort: sort === "latest" ? "LATEST" : "DEADLINE" });
  if (keyword) query.set("keyword", keyword);
  for (const code of region?.codes ?? []) query.append("regions", code);
  if (category) query.set("categories", VOLUNTEER_CATEGORY_CHOICES[category].value);
  for (const day of days) query.append("weekdays", VOLUNTEER_DAY_CHOICES[day].value);
  for (const time of times) query.append("timeSlots", VOLUNTEER_TIME_CHOICES[time].value);
  if (who) query.set("eligibility", VOLUNTEER_WHO_CHOICES[who].value);
  if (online) query.set("online", "true");
  return query;
}
