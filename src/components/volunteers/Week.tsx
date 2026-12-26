import { Check } from "lucide-react";
import { WEEKDAYS, type Weekday } from "@/src/lib/weekdays";
import type { VolunteerWeek } from "@/src/lib/volunteer-detail";
import { TIME_SLOT_LABELS, WEEKDAY_LABELS, weekdaysText } from "@/src/lib/volunteers";
import styles from "./week.module.css";

/** The week as a timetable, to hold against one's own classes, clinical practice and shifts. */
export function WeekTable({ week }: { week: VolunteerWeek }) {
  return (
    <table className={styles.table}>
      <caption className="sr-only">활동할 수 있는 요일과 시간대</caption>
      <thead><tr><td />{WEEKDAYS.map((day) => <th key={day} scope="col">{WEEKDAY_LABELS[day]}</th>)}</tr></thead>
      <tbody>
        {week.map(({ slot, days }) => (
          <tr key={slot} data-slot={slot}>
            <th scope="row">{TIME_SLOT_LABELS[slot]}</th>
            {WEEKDAYS.map((day) => (
              <td key={day} data-on={days.includes(day)}>
                {days.includes(day) ? <span><Check size={14} strokeWidth={3} aria-hidden /><span className="sr-only">가능</span></span> : <span />}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** The days alone, for where there is no room for the timetable. */
export function WeekStrip({ days }: { days: readonly Weekday[] }) {
  return (
    <>
      <span className={styles.strip} aria-hidden>
        {WEEKDAYS.map((day) => <span key={day} data-on={days.includes(day)}>{WEEKDAY_LABELS[day]}</span>)}
      </span>
      <span className="sr-only">{weekdaysText(days)}</span>
    </>
  );
}
