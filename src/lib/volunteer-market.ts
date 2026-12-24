import "server-only";

import type { VolunteerProgram } from "./schemas/volunteer";
import { suitsNurses } from "./volunteer-types";
import { isOnline, recordingPortals, recruitment } from "./volunteers";
import { WEEKDAYS } from "./weekdays";

/** Every program near nursing work that is open or about to be, read at one time. */
export type VolunteerMarket = { programs: VolunteerProgram[]; readAt: Date };

/** Those that still take applications: one can close while the snapshot is in use. */
export function openPrograms({ programs }: VolunteerMarket, now = new Date()): VolunteerProgram[] {
  return programs.filter((program) => recruitment(program, now).status !== "CLOSED");
}

export type VolunteersSummary = {
  total: number;
  /** Programs that name their days, and those among them with a Saturday or Sunday. */
  weekdaysKnown: number;
  weekends: number;
  /** Programs whose hours 1365 or VMS record. */
  recorded: number;
  /** Closing within a week, today included. */
  soon: number;
  /** District to how many it has, the most first. */
  districts: { key: string; count: number }[];
};

export function summarizeVolunteers(programs: readonly VolunteerProgram[], now = new Date()): VolunteersSummary {
  const districts = new Map<string, number>();
  for (const { sigungu } of programs) if (sigungu) districts.set(sigungu, (districts.get(sigungu) ?? 0) + 1);
  return {
    total: programs.length,
    weekdaysKnown: programs.filter(({ weekdays }) => weekdays.length > 0).length,
    weekends: programs.filter(({ weekdays }) => weekdays.includes("SATURDAY") || weekdays.includes("SUNDAY")).length,
    recorded: programs.filter((program) => recordingPortals(program).length > 0).length,
    soon: programs.filter((program) => /^(?:오늘 마감|D-[1-7])$/.test(recruitment(program, now).label)).length,
    districts: [...districts].map(([key, count]) => ({ key, count })).sort((a, b) => b.count - a.count),
  };
}

export function byRecruitmentEnd(programs: readonly VolunteerProgram[]): VolunteerProgram[] {
  return [...programs].sort((a, b) => (a.recruitEndDate ?? "9999").localeCompare(b.recruitEndDate ?? "9999") || b.id - a.id);
}

export function byLastPosted(programs: readonly VolunteerProgram[]): VolunteerProgram[] {
  return [...programs].sort((a, b) => (b.lastPostedAt ?? "").localeCompare(a.lastPostedAt ?? "") || b.id - a.id);
}

export type VolunteerOrganizer = { id: number; name: string; count: number };

/** Organizations with several programs open, the most first. */
export function listOrganizers(programs: readonly VolunteerProgram[]): VolunteerOrganizer[] {
  const organizers = new Map<number, VolunteerOrganizer>();
  for (const { organization: { id, name }, eventId } of programs) {
    if (eventId != null) continue;
    const known = organizers.get(id);
    if (known) known.count++;
    else organizers.set(id, { id, name, count: 1 });
  }
  return [...organizers.values()].filter(({ count }) => count > 1).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "ko"));
}

/** Open programs of others that a reader of this one may also join, the closest first. */
export function similarPrograms(programs: readonly VolunteerProgram[], target: VolunteerProgram, limit: number): VolunteerProgram[] {
  const scored = programs.flatMap((other) => {
    if (other.id === target.id || other.organization.id === target.organization.id) return [];
    const isNear = target.region != null && other.region === target.region;
    if (!isNear && !(isOnline(other) && isOnline(target))) return [];
    const days = WEEKDAYS.filter((day) => target.weekdays.includes(day) && other.weekdays.includes(day)).length;
    return [{
      other,
      score: (target.sigungu != null && other.sigungu === target.sigungu ? 3 : 0) + (other.category === target.category ? 2 : 0)
        + (suitsNurses(other) || !suitsNurses(target) ? 2 : 0) + (days > 0 ? 1 : 0) + (other.summary != null ? 0.5 : 0),
    }];
  });
  return scored.sort((a, b) => b.score - a.score || b.other.id - a.other.id).slice(0, limit).map(({ other }) => other);
}
