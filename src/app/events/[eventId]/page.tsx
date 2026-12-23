import type { Metadata } from "next";
import { headers } from "next/headers";
import { Suspense } from "react";
import EventDetail from "@/src/components/events/EventDetail";
import { RelatedEvents } from "@/src/components/events/RelatedEvents";
import { fetchEventContentSoon } from "@/src/lib/api/event-content";
import { fetchEventDetail } from "@/src/lib/api/event-detail";
import { loadShareImage } from "@/src/lib/api/share-card";
import { getAppPlatform, getEventAppMetadata } from "@/src/lib/event-app-links";
import { getEventOpening } from "@/src/lib/event-brief";
import { getEventBreadcrumbs, getEventCanonicalUrl, getEventMetadataDescription, getEventPageTitle } from "@/src/lib/event-seo";
import { getBreadcrumbList, getPageMetadata, serializeJsonLd } from "@/src/lib/seo";

type Props = { params: Promise<{ eventId: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { eventId } = await params;
  const [event, content] = await Promise.all([fetchEventDetail(eventId), fetchEventContentSoon(eventId)]);
  const opening = content.isLate || !content.value ? null : getEventOpening(content.value.body);
  return {
    ...getPageMetadata({
      title: getEventPageTitle(event),
      description: getEventMetadataDescription(event, opening),
      url: getEventCanonicalUrl(event.id), image: await loadShareImage(`/events/${event.id}`),
    }),
    ...getEventAppMetadata(event.id),
  };
}

export default async function EventDetailPage({ params }: Props) {
  const { eventId } = await params;
  const [event, content, request] = await Promise.all([fetchEventDetail(eventId), fetchEventContentSoon(eventId), headers()]);
  const now = new Date();
  return (
    <>
      {/* No Event markup: it needs a verified place, which the API does not give. */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(getBreadcrumbList(getEventBreadcrumbs(event))) }} />
      <EventDetail key={event.id} event={event} content={content} now={now} platform={getAppPlatform(request.get("user-agent") ?? "")}>
        <Suspense fallback={null}><RelatedEvents target={event} now={now} /></Suspense>
      </EventDetail>
    </>
  );
}
