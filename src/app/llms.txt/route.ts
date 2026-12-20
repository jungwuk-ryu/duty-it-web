import { getEventTypeCatalog } from "@/src/lib/api/event-types";
import { fetchTypesWithPublicEvents } from "@/src/lib/api/events";
import { getLlmsText } from "@/src/lib/site-info";

// Follows DuIt's event types, so it is built per request and cached by the CDN.
export const dynamic = "force-dynamic";

export async function GET() {
  const catalog = await getEventTypeCatalog();
  // Types are listed as the sitemap lists their pages: once a public event has the type.
  const withEvents = await fetchTypesWithPublicEvents(catalog.types.map((type) => type.code)).catch(() => null);
  const types = withEvents ? catalog.types.filter((type) => withEvents.has(type.code)) : catalog.types;
  return new Response(getLlmsText(types), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
      // A text built while DuIt could not be read is kept only briefly.
      "Cache-Control": catalog.live && withEvents
        ? "public, max-age=300, s-maxage=300, stale-while-revalidate=3600"
        : "public, max-age=60, s-maxage=60",
    },
  });
}
