import { eventTypeColors } from "@/src/components/ui/EventTypeTag";
import { getEventDate } from "@/src/lib/event-schedule";
import { compactEventTypeName } from "@/src/lib/event-types";
import type { Event } from "@/src/lib/schemas/event";
import { cn } from "@/src/lib/utils";
import styles from "./event-cover.module.css";

/** Stands in for a missing poster: the date, like a leaf of a calendar, in the color of the event's type. */
export function EventCover({ event, now }: { event: Event; now: Date }) {
  const date = getEventDate(event, now);
  return (
    <span className={cn(styles.cover, eventTypeColors(event.eventType))} aria-hidden>
      {date ? <>
        <span className={styles.month}>{date.month}</span>
        <span className={styles.day}>{date.day}</span>
        <span className={styles.note}>{date.note}</span>
      </> : <span className={styles.type}>{compactEventTypeName(event.eventTypeName)}</span>}
    </span>
  );
}
