import "server-only";

import { fetchEvents } from "./events";
import { getFreshJobMarket } from "./job-market";
import { getFreshVolunteerMarket } from "./volunteer-market";
import { eventTypeHref } from "../event-types";
import { openJobs, type MarketJob } from "../job-market";
import { getJobCanonicalUrl } from "../job-seo";
import { listJobPages, listVolunteerPages } from "../list-pages";
import type { VolunteerProgram } from "../schemas/volunteer";
import { getLastModified } from "../seo-date";
import { SITE_ORIGIN } from "../seo";
import { buildSitemapDocuments, collectSitemapEntries, createSitemapCache, type SitemapEntry } from "../sitemap";
import { isHttpUrl } from "../url";
import { openPrograms } from "../volunteer-market";
import { getVolunteerUrl, isVolunteerListed } from "../volunteer-seo";

const SITEMAP_GROUPS = ["static", "types", "job-lists", "volunteer-lists", "events", "jobs", "volunteers"] as const;
const SITEMAP_NAME = new RegExp(`^(?:${SITEMAP_GROUPS.join("|")})-(?:0|[1-9]\\d*)$`);
const MARKET_AGE = 5 * 60_000;

const getSnapshot = createSitemapCache(async () => {
  const now = new Date();
  // Bound the generation time, not the number of pages. Timeouts must fail the
  // entire snapshot rather than silently truncating URLs after an arbitrary cap.
  const request = { cache: "no-store" as const, signal: AbortSignal.timeout(120_000) };
  // A type page is listed once a public event has the type, as the page is
  // indexed from then on. DuIt refuses to delete a type that events use, so
  // every such type has a page.
  const usedTypes = new Set<string>();
  const collectEvents = (statusGroup: "ACTIVE" | "FINISHED") => collectSitemapEntries(
    (cursor) => fetchEvents({ cursor, size: 100, statusGroup }, request),
    (event) => {
      if (event.eventStatusGroup === "PENDING" || event.eventStatus === "PENDING") return null;
      usedTypes.add(event.eventTypeCode);
      return {
        url: `${SITE_ORIGIN}/events/${event.id}`,
        lastModified: getLastModified([event.updatedAt, event.createdAt], now),
        ...(event.thumbnail && isHttpUrl(event.thumbnail) ? { images: [event.thumbnail] } : {}),
      };
    },
  );
  const [active, finished, jobMarket, volunteerMarket] = await allOrNone([
    collectEvents("ACTIVE"), collectEvents("FINISHED"), getFreshJobMarket(MARKET_AGE), getFreshVolunteerMarket(MARKET_AGE),
  ]);
  // An event can move from ACTIVE to FINISHED while the two groups are read.
  const events = [...new Map([...active, ...finished].map((entry) => [entry.url, entry])).values()]
    .sort((a, b) => Number(a.url.split("/").at(-1)) - Number(b.url.split("/").at(-1)));

  const jobs = openJobs(jobMarket, now);
  const programs = openPrograms(volunteerMarket, now);
  const jobChanged = ({ job }: MarketJob) => getLastModified([job.updatedAt, job.createdAt, job.company.updatedAt], now);
  const programChanged = (program: VolunteerProgram) => getLastModified([program.lastPostedAt], now);
  // A list changes with the newest posting on it.
  const newestOf = (days: (string | undefined)[]) => getLastModified(days, now);
  const [jobsChanged, programsChanged] = [newestOf(jobs.map(jobChanged)), newestOf(programs.map(programChanged))];

  return buildSitemapDocuments({
    static: [
      { path: "/", lastModified: newestOf([jobsChanged, programsChanged]) }, { path: "/events" },
      { path: "/jobs", lastModified: jobsChanged }, { path: "/volunteers", lastModified: programsChanged },
      { path: "/about" }, { path: "/terms" }, { path: "/privacy" },
    ].map(({ path, lastModified }) => ({ url: `${SITE_ORIGIN}${path}`, lastModified })),
    types: [...usedTypes].sort().map((code) => ({ url: `${SITE_ORIGIN}${eventTypeHref(code)}` })),
    "job-lists": listJobPages(jobs).map(({ path, items }) => ({ url: `${SITE_ORIGIN}${path}`, lastModified: newestOf(items.map(jobChanged)) })),
    "volunteer-lists": listVolunteerPages(programs, now).map(({ path, items }) => ({ url: `${SITE_ORIGIN}${path}`, lastModified: newestOf(items.map(programChanged)) })),
    events,
    jobs: jobs.filter(({ brief }) => !brief.mayBeOver).sort((a, b) => a.job.id - b.job.id)
      .map((entry) => ({ url: getJobCanonicalUrl(entry.job.id), lastModified: jobChanged(entry) })),
    volunteers: programs.filter((program) => isVolunteerListed(program, now)).sort((a, b) => a.id - b.id)
      .map((program) => ({ url: getVolunteerUrl(program.id), lastModified: programChanged(program) })),
  } satisfies Record<(typeof SITEMAP_GROUPS)[number], SitemapEntry[]>);
});

/** Every result, or the first failure once all requests have ended. */
async function allOrNone<Values extends readonly unknown[]>(promises: { [Index in keyof Values]: Promise<Values[Index]> }): Promise<Values> {
  await Promise.allSettled(promises);
  return Promise.all(promises) as Promise<Values>;
}

export async function getSitemapResponse(name: string): Promise<Response> {
  if (name !== "index" && !SITEMAP_NAME.test(name)) {
    return new Response("Not found", { status: 404 });
  }
  try {
    const snapshot = await getSnapshot();
    if (snapshot.stale) console.warn("Serving last complete sitemap after upstream failure.", { createdAt: new Date(snapshot.createdAt).toISOString() });
    const xml = snapshot.value.get(name);
    if (!xml) return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
    return new Response(xml, {
      headers: {
        "Content-Type": "application/xml; charset=utf-8",
        "X-Content-Type-Options": "nosniff",
        // Never let an old in-process fallback become a new CDN cache entry.
        "Cache-Control": snapshot.stale ? "no-store" : "public, max-age=0, s-maxage=300",
      },
    });
  } catch (error) {
    console.error("Sitemap generation failed; returning 503 instead of partial XML.", error);
    return new Response("Sitemap temporarily unavailable", {
      status: 503,
      headers: { "Cache-Control": "no-store", "Retry-After": "60" },
    });
  }
}
