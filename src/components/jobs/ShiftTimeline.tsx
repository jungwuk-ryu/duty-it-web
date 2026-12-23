import { Moon, Sun } from "lucide-react";
import type { CSSProperties } from "react";
import { shiftRange, shiftTime, spokenTime, type JobShift, type ShiftTime } from "@/src/lib/job-brief/shift";
import styles from "./shift-timeline.module.css";

const HOUR = 60;
const QUARTER = 6 * HOUR;

const COLORS: Record<ShiftTime, string> = {
  day: "var(--duit-shift-day)", evening: "var(--duit-shift-evening)", night: "var(--duit-shift-night)",
};

/**
 * The stretch of the clock to draw on: a whole day from six in the morning, and more
 * where a shift starts earlier or ends later.
 */
function spanOf(shifts: readonly JobShift[]): [from: number, to: number] {
  return [
    Math.min(QUARTER, ...shifts.map(({ start }) => Math.floor(start / HOUR) * HOUR)),
    Math.max(QUARTER + 24 * HOUR, ...shifts.map(({ end }) => Math.ceil(end / HOUR) * HOUR)),
  ];
}

function quartersBetween(from: number, to: number): number[] {
  const quarters = [];
  for (let at = (Math.floor(from / QUARTER) + 1) * QUARTER; at < to; at += QUARTER) quarters.push(at);
  return quarters;
}

/** `8시간 30분`, from coming in to going home. */
function lengthOf({ start, end }: JobShift): string {
  const minutes = end - start;
  return [
    ...(minutes >= HOUR ? [`${Math.trunc(minutes / HOUR)}시간`] : []),
    ...(minutes % HOUR ? [`${minutes % HOUR}분`] : []),
  ].join(" ");
}

function barStyle({ start, end, ...shift }: JobShift, [from, to]: [number, number]): CSSProperties {
  return {
    "--start": `${((start - from) / (to - from)) * 100}%`,
    "--length": `${((end - start) / (to - from)) * 100}%`,
    "--shift": COLORS[shiftTime({ start, end, ...shift })],
  } as CSSProperties;
}

/**
 * The job's shifts on one clock. Where a shift falls in the day, how long it is and how
 * it hands over to the next one is seen before any time is read.
 */
export function ShiftTimeline({ shifts }: { shifts: readonly JobShift[] }) {
  const span = spanOf(shifts);
  const [from, to] = span;
  const quarters = quartersBetween(from, to);
  const percent = (minute: number) => `${((minute - from) / (to - from)) * 100}%`;
  return (
    <div className={styles.timeline}>
      <ul className={styles.shifts}>
        {shifts.map((shift, index) => (
          <li key={`${shift.name}-${shift.start}-${shift.end}`} style={{ ...barStyle(shift, span), "--order": Math.min(index, 4) } as CSSProperties}>
            <p className={styles.row}>
              <span className={styles.name}><i aria-hidden />{shift.name || "출퇴근"}</span>
              <span className={styles.time}>
                <span aria-hidden>{shiftRange(shift)}</span>
                <span className="sr-only">{spokenTime(shift.start)}부터 {spokenTime(shift.end)}까지, </span>
                <span className={styles.length}>{lengthOf(shift)}</span>
              </span>
            </p>
            <span className={styles.track} aria-hidden>
              {quarters.map((at) => <span key={at} className={styles.cut} style={{ left: percent(at) }} />)}
              <span className={styles.bar} />
            </span>
          </li>
        ))}
      </ul>
      <div className={styles.clock} aria-hidden>
        {[...(from % QUARTER === 0 ? [from] : []), ...quarters, ...(to % QUARTER === 0 ? [to] : [])].map((at) => (
          <span key={at} data-edge={at === from ? "start" : at === to ? "end" : undefined} style={{ left: percent(at) }}>
            {at % (24 * HOUR) === 0 ? <><Moon size={11} />밤 12시</> : at % (12 * HOUR) === 0 ? <><Sun size={11} />낮 12시</> : at % (24 * HOUR) < 12 * HOUR ? "오전 6시" : "오후 6시"}
          </span>
        ))}
      </div>
    </div>
  );
}

/** All of a job's shifts on one thin line, for where there is no room for the clock. */
export function ShiftStrip({ shifts }: { shifts: readonly JobShift[] }) {
  const span = spanOf(shifts);
  return (
    <span className={styles.strip} aria-hidden>
      {shifts.map((shift) => <span key={`${shift.name}-${shift.start}-${shift.end}`} style={barStyle(shift, span)} />)}
    </span>
  );
}
