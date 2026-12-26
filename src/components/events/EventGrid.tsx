import EventCard from "@/src/components/ui/EventCard";
import styles from "@/src/components/ui/event-item.module.css";
import type { Event } from "@/src/lib/schemas/event";

/** Event cards, the first row of them loaded at once where they start the page. */
export function EventGrid({ events, now, isFirst = false, showsType }: { events: readonly Event[]; now: Date; isFirst?: boolean; showsType?: boolean }) {
  const referenceDate = now.toISOString();
  return (
    <ul className={styles.grid}>
      {events.map((event, index) => (
        <li key={event.id}><EventCard event={event} referenceDate={referenceDate} eager={isFirst && index < 4} priority={isFirst && index === 0} showsType={showsType} /></li>
      ))}
    </ul>
  );
}
