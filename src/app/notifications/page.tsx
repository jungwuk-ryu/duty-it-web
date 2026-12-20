import type { Metadata } from "next";
import NotificationsPage from "@/src/components/NotificationsPage";
import { NotificationPathIdSchema } from "@/src/lib/notifications";
import { getEventTypeCatalog } from "@/src/lib/api/event-types";

export const metadata: Metadata = { title: "내 알림 | 듀잇", robots: { index: false, follow: false } };
export default async function Page({ searchParams }: { searchParams: Promise<{ tab?: string; unread?: string; hostId?: string }> }) {
    const params = await searchParams;
    const host = NotificationPathIdSchema.safeParse(params.hostId);
    const tab = params.tab === "subscriptions" ? "subscriptions" : "inbox";
    // Only the subscriptions tab lists types.
    const eventTypes = tab === "subscriptions"
        ? (await getEventTypeCatalog()).types.map(({ code, name }) => ({ code, name }))
        : [];
    return <NotificationsPage tab={tab} unread={params.unread === "true"} hostId={host.success ? host.data : undefined} eventTypes={eventTypes} />;
}
