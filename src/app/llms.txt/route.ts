import { getEventMarketSoon } from "@/src/lib/api/event-market";
import { getEventTypeCatalog } from "@/src/lib/api/event-types";
import { fetchTypesWithPublicEvents } from "@/src/lib/api/events";
import { getJobMarketSoon } from "@/src/lib/api/job-market";
import { getVolunteerMarketSoon } from "@/src/lib/api/volunteer-market";
import { getLlmsText } from "@/src/lib/llms";

// Follows what DuIt lists, so it is built per request and cached by the CDN.
export const dynamic = "force-dynamic";

export async function GET() {
  const [catalog, events, jobs, volunteers] = await Promise.all([getEventTypeCatalog(), getEventMarketSoon(), getJobMarketSoon(), getVolunteerMarketSoon()]);
  // Types are listed as the sitemap lists their pages: once a public event has the type.
  const withEvents = await fetchTypesWithPublicEvents(catalog.types.map((type) => type.code)).catch(() => null);
  const eventTypes = withEvents ? catalog.types.filter((type) => withEvents.has(type.code)) : catalog.types;
  return new Response(getLlmsText({ eventTypes, events, jobs, volunteers }), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
      // A text built while DuIt could not be read is kept only briefly.
      "Cache-Control": catalog.live && withEvents && events && jobs && volunteers
        ? "public, max-age=300, s-maxage=300, stale-while-revalidate=3600"
        : "public, max-age=60, s-maxage=60",
    },
  });
}
