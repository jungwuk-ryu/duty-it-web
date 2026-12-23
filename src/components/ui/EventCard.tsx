"use client";

import { Check } from "lucide-react";
import Link from "next/link";
import EventLink from "@/src/components/events/EventLink";
import type { MouseEvent } from "react";
import { EventCover } from "@/src/components/events/EventCover";
import { eventWhenShort, getEventBadge } from "@/src/lib/event-schedule";
import { compactEventTypeName } from "@/src/lib/event-types";
import { fitRoster, rosterTimes } from "@/src/lib/roster";
import type { Event } from "@/src/lib/schemas/event";
import { getKoreanDate } from "@/src/lib/seo-date";
import { useRoster } from "@/src/lib/use-roster";
import EventThumbnail from "./EventThumbnail";
import { BookmarkIconButton } from "./bookmark-icon-button";
import styles from "./event-item.module.css";

type Props = {
    event: Event;
    referenceDate: string;
    eager?: boolean;
    onHostClick?: (hostId: number) => void;
    priority?: boolean;
};

export default function EventCard({ event, referenceDate, eager = false, onHostClick, priority = false }: Props) {
    const now = new Date(referenceDate);
    const badge = getEventBadge(event, now);
    const when = eventWhenShort(event, now);
    const [roster] = useRoster(getKoreanDate(now)!);
    const fit = event.eventStatus === "FINISHED" ? null : fitRoster(rosterTimes(event), roster);

    return (
        <article className={styles.item}>
            <div className={styles.image}>
                <EventLink eventId={event.id} tabIndex={-1} aria-hidden="true">
                    <EventThumbnail src={event.thumbnail} alt="" className={styles.thumbnail} fallback={<EventCover event={event} now={now} />}
                        sizes="(max-width: 799px) 50vw, 280px" eager={eager} priority={priority} />
                </EventLink>
                <BookmarkIconButton kind="events" itemId={event.id} title={event.title} initialSaved={event.isBookmarked} className={styles.bookmark} />
            </div>
            <div className={styles.meta}>
                <span className="min-w-0 truncate">{compactEventTypeName(event.eventTypeName)}</span>
                <span className={styles.badge} data-tone={badge.tone}>{badge.text}</span>
            </div>
            <h3><EventLink eventId={event.id}>{event.title}</EventLink></h3>
            {when && <p className={styles.when}><span className="sr-only">일정: </span>{when}</p>}
            {fit && <p className={styles.fit} data-fits={fit.fits ?? "unknown"}><span className="sr-only">내 근무표: </span>{fit.fits && <Check size={14} strokeWidth={3} aria-hidden />}{fit.text}</p>}
            <p className={styles.host}>
                <Link href={`/events?hostId=${event.host.id}`} prefetch={false}
                    title={`${event.host.name}의 행사 보기`}
                    onClick={(click) => handleHostClick(click, event.host.id, onHostClick)}>
                    {event.host.name}
                </Link>
            </p>
        </article>
    );
}

function handleHostClick(event: MouseEvent<HTMLAnchorElement>, hostId: number, onHostClick?: (hostId: number) => void) {
    if (!onHostClick || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    onHostClick(hostId);
}
