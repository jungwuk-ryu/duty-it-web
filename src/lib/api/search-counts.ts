import "server-only";

import type { SearchScope } from "@/src/components/ui/SearchScopes";
import { getEventFilters } from "../event-query";
import { findEvents } from "../event-search";
import { openJobs } from "../job-market";
import { getJobFilters } from "../job-query";
import { findJobs } from "../job-search";
import { openPrograms } from "../volunteer-market";
import { getVolunteerFilters } from "../volunteer-query";
import { findPrograms } from "../volunteer-search";
import { getEventMarketSoon } from "./event-market";
import { getJobMarketSoon } from "./job-market";
import { getVolunteerMarketSoon } from "./volunteer-market";

/** How much each of the lists has for a keyword, as far as they are at hand. */
export async function countFound(q: string): Promise<Partial<Record<SearchScope, number>>> {
  const [jobs, events, volunteers] = await Promise.all([getJobMarketSoon(), getEventMarketSoon(), getVolunteerMarketSoon()]);
  const now = new Date();
  return {
    ...jobs && { jobs: findJobs(openJobs(jobs, now), getJobFilters({ q })).length },
    ...events && { events: findEvents(events.events, getEventFilters({ q }), now).length },
    ...volunteers && { volunteers: findPrograms(openPrograms(volunteers, now), getVolunteerFilters({ q })).length },
  };
}
