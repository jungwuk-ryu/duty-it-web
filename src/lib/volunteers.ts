import { JOB_REGIONS, WORK_REGION_LABELS, type JobRegion } from "./job-regions";
import { dayText, daysUntil } from "./korean-day";
import type { VolunteerCategory, VolunteerProgram, VolunteerSource, VolunteerStatus, VolunteerTag } from "./schemas/volunteer";
import { TIME_SLOTS, WEEKDAYS, type TimeSlot, type Weekday } from "./weekdays";

// How a volunteer program reads. The rules follow the DuIt app
// (lib/app/core/utils/volunteer_text.dart), so that it reads the same in both.

export const VOLUNTEER_CATEGORY_LABELS: Record<VolunteerCategory, string> = {
  NURSING: "간호 역량", MEDICAL_SITE: "병원·보건 현장", HEALTH_CAMPAIGN: "건강 캠페인", CARE: "돌봄", OTHER: "기타",
};
export const VOLUNTEER_TAG_LABELS: Record<VolunteerTag, string> = {
  // Any licence, a hairdresser's as well as a nurse's.
  LICENSE_REQUIRED: "자격 조건 있음", STUDENT_ONLY: "학생만", NURSE_PREFERRED: "간호사 우대", STUDENT_WELCOME: "학생 가능", PATIENT_CONTACT: "환자 접촉", ONLINE: "비대면",
};
/** The portals that keep a public record of the hours one volunteers. */
export const VOLUNTEER_PORTALS: Partial<Record<VolunteerSource, { name: string; short: string }>> = {
  V1365: { name: "1365 자원봉사포털", short: "1365" },
  VMS: { name: "VMS 사회복지자원봉사", short: "VMS" },
};
export const WEEKDAY_LABELS: Record<Weekday, string> = {
  MONDAY: "월", TUESDAY: "화", WEDNESDAY: "수", THURSDAY: "목", FRIDAY: "금", SATURDAY: "토", SUNDAY: "일",
};
export const TIME_SLOT_LABELS: Record<TimeSlot, string> = { MORNING: "오전", AFTERNOON: "오후", EVENING: "저녁" };

export function volunteerHref(id: number): string {
  return `/volunteers/${id}`;
}

/** Where a program is told in full: one made from a DuIt event is that event. */
export function getProgramHref({ id, eventId }: Pick<VolunteerProgram, "id" | "eventId">): string {
  return eventId != null ? `/events/${eventId}` : volunteerHref(id);
}

export function organizationHref(id: number): string {
  return `/volunteers/organizations/${id}`;
}

export function volunteerRegionHref(region: JobRegion): string {
  return `/volunteers/regions/${region.slug}`;
}

/** The region with a page of its own that it is in. */
export function getVolunteerRegion({ region }: Pick<VolunteerProgram, "region">): JobRegion | null {
  return region ? JOB_REGIONS.find(({ codes }) => codes.includes(region)) ?? null : null;
}

/** Whether one does it from home. Not every program that says so carries the tag. */
export function isOnline({ tags, title, place }: Pick<VolunteerProgram, "tags" | "title" | "place">): boolean {
  return tags.includes("ONLINE") || /^\[?\s*비대면/.test(title) || /재택|비대면|^온라인/.test(place ?? "");
}

/** Where applications stand. `isCounting` while a deadline draws near. */
export function recruitment({ status, recruitStartDate, recruitEndDate }: Pick<VolunteerProgram, "status" | "recruitStartDate" | "recruitEndDate">, now = new Date()): {
  status: VolunteerStatus;
  /** `D-3`, `오늘 마감`, `모집 중`, `1월 6일 모집 시작`, `마감` */
  label: string;
  isCounting: boolean;
} {
  if (status === "UPCOMING") return { status, label: recruitStartDate ? `${dayText(recruitStartDate, now)} 모집 시작` : "모집 예정", isCounting: false };
  if (status === "OPEN") {
    if (recruitEndDate == null) return { status, label: "모집 중", isCounting: false };
    const days = daysUntil(recruitEndDate, now);
    if (days >= 0) return { status, label: days === 0 ? "오늘 마감" : `D-${days}`, isCounting: true };
  }
  return { status: "CLOSED", label: "마감", isCounting: false };
}

/**
 * The same for a list. Of a program with several sessions only the day the first of them
 * closes is known there: `첫 마감 D-3 · 회차 4개`.
 */
export function recruitmentLabel(program: VolunteerProgram, now = new Date()): string {
  const { label, isCounting } = recruitment(program, now);
  if (program.openSessionCount < 2) return label;
  return `${isCounting ? `첫 마감 ${label.replace(" 마감", "")}` : label} · 회차 ${program.openSessionCount}개`;
}

/** `서울 종로구`, or the place itself when no region is known. */
export function areaText(program: Pick<VolunteerProgram, "region" | "sigungu" | "place" | "tags" | "title">): string | null {
  if (isOnline(program)) return VOLUNTEER_TAG_LABELS.ONLINE;
  const { region, sigungu, place } = program;
  return [region && region !== "ETC" && WORK_REGION_LABELS[region], sigungu].filter(Boolean).join(" ") || place;
}

const WEEKEND: readonly Weekday[] = ["SATURDAY", "SUNDAY"];
const isWeekend = (day: Weekday) => WEEKEND.includes(day);

/** `월·수`, `토요일`, `평일`, `주말`, `매일` */
export function weekdaysText(days: readonly Weekday[]): string | null {
  if (days.length === 0) return null;
  if (days.length === 1) return `${WEEKDAY_LABELS[days[0]]}요일`;
  if (days.length === 7) return "매일";
  if (days.length === 5 && !days.some(isWeekend)) return "평일";
  if (days.length === 2 && days.every(isWeekend)) return "주말";
  return WEEKDAYS.filter((day) => days.includes(day)).map((day) => WEEKDAY_LABELS[day]).join("·");
}

/** `오전·오후`. All parts of the day are as good as none. */
export function timeSlotsText(slots: readonly TimeSlot[]): string | null {
  return slots.length === TIME_SLOTS.length ? null : slots.map((slot) => TIME_SLOT_LABELS[slot]).join("·") || null;
}

/** `월·수 오전`, `평일 저녁`, `주말` */
export function scheduleText(days: readonly Weekday[], slots: readonly TimeSlot[]): string | null {
  return [weekdaysText(days), timeSlotsText(slots)].filter(Boolean).join(" ") || null;
}

/** `09:00 ~ 12:00`, or the one end that is known. */
export function timeText(start: string | null, end: string | null): string | null {
  if (start == null) return end && `${end}까지`;
  return end == null || end === start ? `${start}부터` : `${start} ~ ${end}`;
}

/** `10명 모집`, `10명 모집에 3명 신청` */
export function headcountText(recruitCount: number | null, appliedCount: number | null): string | null {
  if (recruitCount == null || recruitCount <= 0) return null;
  return appliedCount != null && appliedCount > 0 ? `${recruitCount}명 모집에 ${appliedCount}명 신청` : `${recruitCount}명 모집`;
}

/** `18세 이상`, `65세 이하`, `18~65세`. Portals write 0 and 100 for no limit. */
export function ageText(minAge: number | null, maxAge: number | null): string | null {
  const min = minAge != null && minAge > 0 ? minAge : null;
  const max = maxAge != null && maxAge > 0 && maxAge < 100 ? maxAge : null;
  if (min != null && max != null) return min === max ? `${min}세` : `${min}~${max}세`;
  return min != null ? `${min}세 이상` : max != null ? `${max}세 이하` : null;
}

/** `간호학생·간호사`, or null when neither is named. */
export function eligibilityText(eligibleFor: VolunteerProgram["eligibleFor"]): string | null {
  return [eligibleFor.includes("NURSING_STUDENT") && "간호학생", eligibleFor.includes("NURSE") && "간호사"].filter(Boolean).join("·") || null;
}

/** The portals that record the hours of this one: `1365`, `VMS`. */
export function recordingPortals({ sources }: Pick<VolunteerProgram, "sources">): { name: string; short: string }[] {
  return sources.flatMap((source) => VOLUNTEER_PORTALS[source] ?? []);
}
