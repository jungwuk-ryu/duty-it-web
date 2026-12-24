import "server-only";

import { jobEmployerHref, listEmployers } from "./job-employers";
import type { MarketJob } from "./job-market";
import { JOB_REGIONS, jobRegionHref } from "./job-regions";
import { JOB_STATS_PATH } from "./job-stats";
import { JOB_TYPES, jobTypeHref } from "./job-types";
import { LEAST_LISTED } from "./landing";
import type { VolunteerProgram } from "./schemas/volunteer";
import { listOrganizers } from "./volunteer-market";
import { isVolunteerListed } from "./volunteer-seo";
import { VOLUNTEER_TYPES, volunteerTypeHref } from "./volunteer-types";
import { getVolunteerRegion, organizationHref, volunteerRegionHref } from "./volunteers";

/** A page that gathers open postings, with those on it. */
export type ListPage<Item> = { path: string; items: Item[] };

/** The job pages that have enough on them to be found by, as each of them tells search engines itself. */
export function listJobPages(jobs: readonly MarketJob[]): ListPage<MarketJob>[] {
  return [
    ...[
      { path: JOB_STATS_PATH, items: [...jobs] },
      ...JOB_TYPES.map((type) => ({ path: jobTypeHref(type), items: jobs.filter(type.matches) })),
      ...JOB_REGIONS.map((region) => ({ path: jobRegionHref(region), items: jobs.filter(({ regions }) => regions.includes(region.slug)) })),
    ].filter(({ items }) => items.length >= LEAST_LISTED),
    ...listEmployers(jobs).map(({ id, jobs: items }) => ({ path: jobEmployerHref(id), items })),
  ];
}

/** The same for volunteering. */
export function listVolunteerPages(programs: readonly VolunteerProgram[], now = new Date()): ListPage<VolunteerProgram>[] {
  return [
    ...[
      ...VOLUNTEER_TYPES.map((type) => ({ path: volunteerTypeHref(type), items: programs.filter(type.matches) })),
      ...JOB_REGIONS.map((region) => ({ path: volunteerRegionHref(region), items: programs.filter((program) => getVolunteerRegion(program) === region) })),
    ].filter(({ items }) => items.length >= LEAST_LISTED),
    ...listOrganizers(programs.filter((program) => isVolunteerListed(program, now)))
      .map(({ id }) => ({ path: organizationHref(id), items: programs.filter(({ organization }) => organization.id === id) })),
  ];
}
