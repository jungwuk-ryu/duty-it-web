import type { CSSProperties } from "react";
import { Section } from "@/src/components/ui/DetailParts";
import { fitAroundShifts, rosterAdvice, untilStart } from "@/src/lib/event-schedule";
import { clockTime, DAY_MINUTES, shiftRange, shiftTime, type ShiftTime } from "@/src/lib/job-brief/shift";
import { rosterTimes } from "@/src/lib/roster";
import type { Event } from "@/src/lib/schemas/event";
import { getKoreanDate } from "@/src/lib/seo-date";
import { EventRoster } from "./EventRoster";
import styles from "./event-shifts.module.css";

const COLORS: Record<ShiftTime, string> = {
  day: "var(--duit-shift-day)", evening: "var(--duit-shift-evening)", night: "var(--duit-shift-night)",
};
const HOURS = ["0시", "오전 6시", "낮 12시", "오후 6시", "밤 12시"];

const partOfDay = (minutes: number) => `${(minutes / DAY_MINUTES) * 100}%`;

/** Whether it fits around work: the event held against the shifts of that day, or one's own for a longer one. */
export function EventShifts({ event, now, level }: { event: Event; now: Date; level?: 2 | 3 }) {
  const fit = fitAroundShifts(event);
  const times = rosterTimes(event);
  const advice = rosterAdvice(event, now);
  const own = <EventRoster times={times} today={getKoreanDate(now)!} />;
  if (!fit) {
    // The tile at the top tells how many of its days are work days.
    const until = untilStart(event, now);
    return times.days.length > 1 && until != null && until !== "오늘" ? <Section id="work" title="근무와 비교" level={level}>{advice && <p className={styles.advice}>{advice}</p>}{own}</Section> : null;
  }
  const { start, end, fits } = fit;
  return (
    <Section id="work" title="근무와 비교" level={level}>
      {advice && fits.some(({ overlaps }) => overlaps !== false) && <p className={styles.advice}>{advice}</p>}
      {/* An event without an end is drawn as the hour it starts in. */}
      <div className={styles.fit} data-open={end == null} style={{ "--from": partOfDay(start), "--span": partOfDay((end ?? start + 60) - start) } as CSSProperties}>
        <span className={styles.band} aria-hidden />
        <ul>
          <li className={styles.event}>
            <p><span className={styles.name}>이 행사</span><span>{clockTime(start)}{end == null ? "부터" : ` – ${clockTime(end)}`}</span></p>
            <span className={styles.track} aria-hidden><i /></span>
          </li>
          {fits.map(({ shift, name, overlaps, text }) => {
            // As much of it as falls on this day.
            const [from, to] = [Math.max(shift.start, 0), Math.min(shift.end, DAY_MINUTES)];
            return <li key={name} data-clash={overlaps ?? "unknown"}>
              <p><span className={styles.name}>{name}<span>{shiftRange(shift.start < 0 ? { ...shift, start: shift.start + DAY_MINUTES } : shift)}</span></span><span className={styles.verdict}>{text}</span></p>
              <span className={styles.track} style={{ "--start": partOfDay(from), "--length": partOfDay(to - from), "--shift": COLORS[shiftTime(shift)] } as CSSProperties} aria-hidden><i /></span>
            </li>;
          })}
        </ul>
        <div className={styles.clock} aria-hidden>{HOURS.map((hour) => <span key={hour}>{hour}</span>)}</div>
      </div>
      <p className={styles.basis}>채용 공고에 가장 많이 나온 근무 시간 기준이에요.</p>
      {own}
    </Section>
  );
}
