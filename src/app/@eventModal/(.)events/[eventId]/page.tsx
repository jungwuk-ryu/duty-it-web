import { headers } from "next/headers";
import EventDetail from "@/src/components/events/EventDetail";
import EventDetailPanel from "@/src/components/events/EventDetailPanel";
import { fetchEventContentSoon } from "@/src/lib/api/event-content";
import { fetchEventDetail } from "@/src/lib/api/event-detail";
import { getAppPlatform } from "@/src/lib/event-app-links";

/** How long an opening panel waits for the summary before it shows without it. */
const SUMMARY_WAIT_MS = 300;

export default async function EventPanelPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const [event, content, request] = await Promise.all([fetchEventDetail(eventId), fetchEventContentSoon(eventId, SUMMARY_WAIT_MS), headers()]);
  return (
    <EventDetailPanel event={event}>
      <EventDetail key={event.id} event={event} content={content} now={new Date()} platform={getAppPlatform(request.get("user-agent") ?? "")} variant="panel" />
    </EventDetailPanel>
  );
}
