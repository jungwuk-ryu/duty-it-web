import { ArrowRight, CalendarDays, Clock3 } from "lucide-react";
import Link from "next/link";
import { Fragment } from "react";
import detail from "@/src/components/ui/detail.module.css";
import { Tile } from "@/src/components/ui/DetailParts";
import { eventHours, eventLength, eventWhen, getEventStanding, getPlanWeeks, untilStart, type PlanWeek } from "@/src/lib/event-schedule";
import { eventTypeHref } from "@/src/lib/event-types";
import { isWeekend } from "@/src/lib/korean-day";
import type { Event } from "@/src/lib/schemas/event";
import styles from "./event-plan.module.css";

/** When it is and until when to apply, with today, the deadline and the event in one calendar. */
export function EventPlan({ event, now }: { event: Event; now: Date }) {
  const standing = getEventStanding(event, now);
  const when = eventWhen(event, now);
  const weeks = getPlanWeeks(event, now);
  const isClosed = standing.isOpen === false && event.eventStatus !== "RECRUITMENT_WAITING";
  return (
    <div className={styles.plan}><div>
      <dl>
        <Tile icon={CalendarDays} label="언제" value={when && <time dateTime={(event.startAt ?? event.endAt)!.toISOString()}>{when}</time>}
          note={[eventLength(event), untilStart(event, now)].filter(Boolean).join(" · ")} blank="행사 날짜가 따로 없어요" className={styles.fact}>
          {eventHours(event) && <span className={detail.note}>{eventHours(event)}</span>}
        </Tile>
        {event.eventStatus !== "FINISHED" && (
          <Tile icon={Clock3} label="신청" value={standing.label} isCounting={standing.isCounting} note={standing.detail} blank="" className={styles.fact}>
            {standing.isOpen === null && <span className={detail.note}>먼저 온 사람부터 받거나 이미 끝났을 수 있어요.</span>}
            {isClosed && (
              <Link href={eventTypeHref(event.eventTypeCode)} prefetch={false} className={detail.compare}>신청할 수 있는 {event.eventTypeName} 보기<ArrowRight size={15} aria-hidden /></Link>
            )}
          </Tile>
        )}
      </dl>
      {weeks.length > 0 && <Calendar weeks={weeks} />}
    </div></div>
  );
}

const WEEKDAYS = [..."월화수목금토일"];
const monthOf = (day: string) => Number(day.slice(5, 7));
const dateOf = (day: string) => Number(day.slice(8));

/** The weeks of the plan. The words beside it say the same, so it is left out for screen readers. */
function Calendar({ weeks }: { weeks: readonly PlanWeek[] }) {
  return (
    <div className={styles.calendar} aria-hidden>
      <span />
      {WEEKDAYS.map((letter) => <span key={letter} className={styles.weekday}>{letter}</span>)}
      {weeks.map(({ days, isLater }, index) => (
        <Fragment key={days[0].day}>
          {isLater && <span className={styles.later} />}
          <span className={styles.month}>{(index === 0 || monthOf(days[0].day) !== monthOf(weeks[index - 1].days[0].day)) && `${monthOf(days[0].day)}월`}</span>
          {days.map(({ day, isToday, isDeadline, isEvent, label }) => (
            <span key={day} className={styles.day} data-today={isToday} data-deadline={isDeadline} data-event={isEvent} data-weekend={isWeekend(day)}>
              {dateOf(day) === 1 && monthOf(day) !== monthOf(days[0].day) ? `${monthOf(day)}/1` : dateOf(day)}
              {label && <b>{label}</b>}
            </span>
          ))}
        </Fragment>
      ))}
    </div>
  );
}
