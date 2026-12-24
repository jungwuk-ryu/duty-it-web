import { ChevronDown } from "lucide-react";
import type { AgendaGroup, AgendaRow } from "@/src/lib/event-landing";
import { getEventBadge } from "@/src/lib/event-schedule";
import { compactEventTypeName } from "@/src/lib/event-types";
import { rosterTimes } from "@/src/lib/roster";
import { getKoreanDate } from "@/src/lib/seo-date";
import EventLink from "./EventLink";
import { OwnFit } from "./OwnFit";
import styles from "./event-agenda.module.css";

const SHOWN = 6;

/** Every open event by month. What does not fit is folded, so that it can still be found in the page. */
export function EventAgenda({ groups, now }: { groups: readonly AgendaGroup[]; now: Date }) {
  return (
    <div className={styles.agenda}>
      {groups.map(({ key, label, rows }) => (
        <section key={key} aria-labelledby={`agenda-${key}`}>
          <h3 id={`agenda-${key}`}>{label} <span>{rows.length}개</span></h3>
          <div>
            <Rows rows={rows.slice(0, SHOWN)} now={now} />
            {rows.length > SHOWN && (
              <details>
                <summary><span>{label} {rows.length - SHOWN}개 더 보기</span><ChevronDown size={16} aria-hidden /></summary>
                <Rows rows={rows.slice(SHOWN)} now={now} />
              </details>
            )}
          </div>
        </section>
      ))}
    </div>
  );
}

function Rows({ rows, now }: { rows: readonly AgendaRow[]; now: Date }) {
  const today = getKoreanDate(now)!;
  return (
    <ul>
      {rows.map(({ event, when }) => {
        const badge = getEventBadge(event, now);
        return (
          <li key={event.id}>
            <EventLink eventId={event.id}>
              <span className={styles.when}>{when}</span>
              <span className={styles.what}>
                <strong>{event.title}</strong>
                <span>{compactEventTypeName(event.eventTypeName)} · {event.host.name}</span>
                <OwnFit times={rosterTimes(event)} today={today} className={styles.fit} />
              </span>
              <span className={styles.badge} data-tone={badge.tone}>{badge.text}</span>
            </EventLink>
          </li>
        );
      })}
    </ul>
  );
}
