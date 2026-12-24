import "server-only";

import { openEvents } from "../event-landing";
import { getEventCanonicalUrl, getEventPageTitle } from "../event-seo";
import { buildFeed, type FeedItem, type FeedName } from "../feed";
import { openJobs } from "../job-market";
import { getJobCanonicalUrl, getJobPageTitle } from "../job-seo";
import { getIsoDateTime } from "../seo-date";
import { getEventShareCard, getJobShareCard, getVolunteerShareCard } from "../share-card";
import { byLastPosted, openPrograms } from "../volunteer-market";
import { getVolunteerPageTitle, getVolunteerUrl, isVolunteerListed } from "../volunteer-seo";
import { getEventMarket } from "./event-market";
import { getJobMarket } from "./job-market";
import { getVolunteerMarket } from "./volunteer-market";

/** Readers ask again and again, so a feed holds what is new and not all there is. */
const FEED_SIZE = 50;
const titleOf = (pageTitle: string) => pageTitle.replace(/ \| 듀잇$/, "");

const LOAD: Record<FeedName, (now: Date) => Promise<{ items: FeedItem[]; readAt: Date }>> = {
  async jobs(now) {
    const market = await getJobMarket();
    const newest = openJobs(market, now).filter(({ brief }) => !brief.mayBeOver)
      .map((entry) => ({ ...entry, publishedAt: getIsoDateTime(entry.job.createdAt) }))
      .sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? "") || b.job.id - a.job.id);
    return {
      readAt: market.readAt,
      items: newest.slice(0, FEED_SIZE).map(({ job, brief, publishedAt }) => ({ url: getJobCanonicalUrl(job.id), title: titleOf(getJobPageTitle(job)), card: getJobShareCard(job, brief, now), publishedAt })),
    };
  },
  async events(now) {
    const market = await getEventMarket();
    return {
      readAt: market.readAt,
      // Numbered in the order they came in; the day itself is not told.
      items: openEvents(market.events, now).sort((a, b) => b.id - a.id).slice(0, FEED_SIZE)
        .map((event) => ({ url: getEventCanonicalUrl(event.id), title: titleOf(getEventPageTitle(event)), card: getEventShareCard(event, now) })),
    };
  },
  async volunteers(now) {
    const market = await getVolunteerMarket();
    return {
      readAt: market.readAt,
      items: byLastPosted(openPrograms(market, now)).filter((program) => isVolunteerListed(program, now)).slice(0, FEED_SIZE).map((program) => ({
        url: getVolunteerUrl(program.id), title: titleOf(getVolunteerPageTitle(program)), card: getVolunteerShareCard(program, now),
        about: program.summary, publishedAt: getIsoDateTime(program.lastPostedAt),
      })),
    };
  },
};

export async function getFeedResponse(name: FeedName): Promise<Response> {
  try {
    const { items, readAt } = await LOAD[name](new Date());
    return new Response(buildFeed(name, items, readAt), {
      headers: { "Content-Type": "application/rss+xml; charset=utf-8", "X-Content-Type-Options": "nosniff", "Cache-Control": "public, max-age=300, s-maxage=300" },
    });
  } catch (error) {
    console.error("A feed could not be built; returning 503 instead of an empty one.", { name, error });
    return new Response("Feed temporarily unavailable", { status: 503, headers: { "Cache-Control": "no-store", "Retry-After": "60" } });
  }
}
