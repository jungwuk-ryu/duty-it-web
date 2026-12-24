import "server-only";

import { getWorkRegionNames } from "./job-regions";
import type { VolunteerProgram } from "./schemas/volunteer";
import { sortPrograms } from "./volunteer-landing";
import { VOLUNTEER_CATEGORY_CHOICES, VOLUNTEER_DAY_CHOICES, VOLUNTEER_TIME_CHOICES, VOLUNTEER_WHO_CHOICES, type VolunteerFilters } from "./volunteer-query";
import { VOLUNTEER_TYPES } from "./volunteer-types";
import { getVolunteerRegion, isOnline, recordingPortals, TIME_SLOT_LABELS, VOLUNTEER_CATEGORY_LABELS, WEEKDAY_LABELS } from "./volunteers";
import { createWordSearch, placeNames } from "./word-search";

const searchByWords = createWordSearch<VolunteerProgram>((program) => ({
  names: [
    program.title, program.organization.name, VOLUNTEER_CATEGORY_LABELS[program.category],
    ...program.region && program.region !== "ETC" ? getWorkRegionNames(program.region) : [],
    ...placeNames(`${program.sigungu ?? ""} ${program.place ?? ""}`),
    ...VOLUNTEER_TYPES.filter(({ matches }) => matches(program)).flatMap(({ label, also = [] }) => [...label.split("·"), ...also]),
    ...program.weekdays.map((day) => `${WEEKDAY_LABELS[day]}요일`), ...program.timeSlots.map((slot) => TIME_SLOT_LABELS[slot]),
    ...recordingPortals(program).map(({ short }) => short),
  ],
  text: program.summary ?? "",
// 의료봉사 is a kind of its own, unlike 병원봉사.
}), /간호(?:대학생|학생|대생)|대학생|자원봉사자?|(?<!의료)봉사자?|활동|모집|신청/g);

/**
 * The programs that fit what was asked for, of whatever kind. The API looks for a keyword
 * in the title and the organization's name only.
 */
export function findPrograms(programs: readonly VolunteerProgram[], { keyword, region, category, days, times, who, online, sort }: Omit<VolunteerFilters, "type">): VolunteerProgram[] {
  const fitting = programs.filter((program) => (!region || getVolunteerRegion(program) === region)
    && (!category || program.category === VOLUNTEER_CATEGORY_CHOICES[category].value)
    && (days.length === 0 || days.some((day) => program.weekdays.includes(VOLUNTEER_DAY_CHOICES[day].value)))
    && (times.length === 0 || times.some((time) => program.timeSlots.includes(VOLUNTEER_TIME_CHOICES[time].value)))
    && (!who || program.eligibleFor.includes(VOLUNTEER_WHO_CHOICES[who].value))
    && (!online || isOnline(program)));
  return sortPrograms(searchByWords(fitting, keyword), sort);
}
