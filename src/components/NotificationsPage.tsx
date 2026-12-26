"use client";

import Link from "next/link";
import { Bell } from "lucide-react";
import { checkSession, useAuth } from "@/src/lib/auth/client";
import { useNotifications } from "./NotificationProvider";
import { Button, buttonVariants } from "./ui/button";
import BrowserPushSettings from "./notifications/BrowserPushSettings";
import NotificationInbox from "./notifications/NotificationInbox";
import EventSubscriptionsSettings from "./notifications/EventSubscriptionsSettings";
import type { EventTypeOption } from "@/src/lib/event-types";

export default function NotificationsPage({ tab, unread, hostId, eventTypes }: {
    tab: "inbox" | "subscriptions"; unread: boolean; hostId?: number; eventTypes: readonly EventTypeOption[];
}) {
    const auth = useAuth();
    const { unreadCount } = useNotifications();
    const returnTo = tab === "subscriptions" ? "/notifications?tab=subscriptions" + (hostId ? "&hostId=" + hostId : "") : "/notifications";
    return <div className="mx-auto min-h-[65vh] max-w-4xl break-keep px-5 py-10 sm:px-8 sm:py-14">
        <h1 className="mb-6 text-3xl font-bold tracking-tight text-foreground">내 알림</h1>
        <nav aria-label="알림 메뉴" className="mb-6 flex flex-wrap gap-2 border-b border-border pb-4">
            <Link href="/notifications" aria-current={tab === "inbox" ? "page" : undefined} className={buttonVariants({ variant: tab === "inbox" ? "default" : "outline" })}>
                알림함{unreadCount > 0 && <span className="ml-1 text-xs">({unreadCount})</span>}
            </Link>
            <Link href="/notifications?tab=subscriptions" aria-current={tab === "subscriptions" ? "page" : undefined} className={buttonVariants({ variant: tab === "subscriptions" ? "default" : "outline" })}>새 행사 구독</Link>
        </nav>
        {auth.user ? <div key={auth.user.id}>
                <BrowserPushSettings userId={auth.user.id} />
                {tab === "subscriptions" ? <EventSubscriptionsSettings initialHostId={hostId} eventTypes={eventTypes} /> : <>
                    <nav aria-label="알림 읽음 상태" className="mb-5 flex gap-2">
                        <Link href="/notifications" aria-current={!unread ? "page" : undefined} className={buttonVariants({ variant: !unread ? "secondary" : "ghost", size: "sm" })}>전체</Link>
                        <Link href="/notifications?unread=true" aria-current={unread ? "page" : undefined} className={buttonVariants({ variant: unread ? "secondary" : "ghost", size: "sm" })}>안 읽은 알림</Link>
                    </nav>
                    <NotificationInbox key={String(unread)} unread={unread} />
                </>}
            </div> : auth.status === "error" ? <div role="alert" className="flex flex-col items-center gap-4 py-16">
                <p className="text-sm">{auth.message}</p><Button variant="outline" onClick={() => void checkSession()}>로그인 다시 확인</Button>
            </div> : <div className="flex flex-col items-center gap-4 rounded-2xl border border-border bg-background px-5 py-16 text-center">
                <Bell size={36} className="text-muted-foreground" aria-hidden />
                <h2 className="text-xl font-bold">로그인하면 알림을 받을 수 있어요</h2>
                <Button asChild><Link href={"/login?next=" + encodeURIComponent(returnTo)}>로그인하기</Link></Button>
            </div>}
    </div>;
}
