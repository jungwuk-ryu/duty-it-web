import { ArrowRight } from "lucide-react";
import Link from "next/link";
import EventCard from "@/src/components/ui/EventCard";
import eventStyles from "@/src/components/ui/event-item.module.css";
import styles from "@/src/components/ui/related.module.css";
import { fetchEvents } from "@/src/lib/api/events";
import { getHostEventsHref } from "@/src/lib/event-query";
import { getEventStanding } from "@/src/lib/event-schedule";
import { compactEventTypeName, eventTypeHref } from "@/src/lib/event-types";
import type { Event } from "@/src/lib/schemas/event";

/** Where to go on from one event: others of its host, and others of its kind one can still apply for. */
export async function RelatedEvents({ target, now }: { target: Event; now: Date }) {
  const { hosts: [host], eventTypeCode } = target;
  const type = compactEventTypeName(target.eventTypeName);
  const load = (options: Parameters<typeof fetchEvents>[0]) => fetchEvents(options).then(({ content }) => content, () => []);
  const [ofHost, closing, starting] = await Promise.all([
    load({ hostId: host.id, size: 4 }),
    // Only those that still take applications have a place in the order of deadlines.
    load({ types: [eventTypeCode], field: "RECRUITMENT_DEADLINE", size: 12 }),
    load({ types: [eventTypeCode], field: "START_DATE", size: 12 }),
  ]);
  const seen = new Set([target.id]);
  const pick = (events: Event[], count: number) => events
    .filter(({ id }) => !seen.has(id) && seen.add(id))
    .slice(0, count);
  const same = pick(ofHost, 3);
  const similar = pick([...closing, ...starting].filter((event) => getEventStanding(event, now).isOpen !== false), 6);
  if (same.length === 0 && similar.length === 0) return null;

  return (
    <div className={styles.related}>
      {same.length > 0 && (
        <section aria-labelledby="same-host-title">
          <div className={styles.heading}>
            <h2 id="same-host-title">같은 주최의 다른 행사</h2>
            <Link href={getHostEventsHref(host.id)} prefetch={false}>모두 보기<span className="sr-only">: {host.name}의 행사</span><ArrowRight size={16} aria-hidden /></Link>
          </div>
          <Cards events={same} now={now} showsType />
        </section>
      )}
      {similar.length > 0 && (
        <section aria-labelledby="same-type-title">
          <div className={styles.heading}>
            <h2 id="same-type-title">지금 볼 만한 다른 {eventTypeCode === "ETC" ? "행사" : type}</h2>
            <Link href={eventTypeHref(eventTypeCode)} prefetch={false}>{type} 모두 보기<ArrowRight size={16} aria-hidden /></Link>
          </div>
          <Cards events={similar} now={now} />
        </section>
      )}
    </div>
  );
}

function Cards({ events, now, showsType = false }: { events: readonly Event[]; now: Date; showsType?: boolean }) {
  return (
    <ul className={`${eventStyles.grid} ${eventStyles.relatedGrid}`}>
      {events.map((event) => <li key={event.id}><EventCard event={event} referenceDate={now.toISOString()} showsType={showsType} /></li>)}
    </ul>
  );
}
