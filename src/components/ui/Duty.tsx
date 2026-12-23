import { USUAL_SHIFTS } from "@/src/lib/event-schedule";
import { clockTime } from "@/src/lib/job-brief/shift";
import { DUTIES, DUTY_LABELS, type Duty } from "@/src/lib/roster";
import styles from "./duty.module.css";

const hoursOf = (duty: Duty) => {
  const shift = USUAL_SHIFTS.find(({ name, isLastNight }) => name === DUTY_LABELS[duty].name && !isLastNight);
  return shift ? `${clockTime(shift.start).slice(0, 2)}–${clockTime(shift.end).slice(0, 2)}시` : "쉬는 날";
};

/** `D`, `E`, `N`, `상근`, `OFF`, as a roster on the wall has them. */
export function DutyMark({ duty, className = "" }: { duty: Duty; className?: string }) {
  return <span className={`${styles.mark} ${className}`} data-duty={duty}>{DUTY_LABELS[duty].code}</span>;
}

/** One button for each kind of work, with the hours it is taken to have. */
export function DutyKeys({ value, label, onPick }: { value?: Duty; label: string; onPick: (duty: Duty) => void }) {
  return (
    <div className={styles.keys} role="group" aria-label={label}>
      {DUTIES.map((duty) => (
        <button key={duty} type="button" data-duty={duty} aria-pressed={value === duty} onClick={() => onPick(duty)}>
          <span aria-hidden><DutyMark duty={duty} /></span>
          <span>{DUTY_LABELS[duty].name}</span><small>{hoursOf(duty)}</small>
        </button>
      ))}
    </div>
  );
}
