"use client";

import { Check, X } from "lucide-react";
import Link from "next/link";
import { DutyKeys } from "@/src/components/ui/Duty";
import { fitRoster, type RosterTimes } from "@/src/lib/roster";
import { useRoster } from "@/src/lib/use-roster";
import styles from "./event-shifts.module.css";

/** The same question for one's own shifts. What is picked here is in the roster on the home page too. */
export function EventRoster({ times, today }: { times: RosterTimes; today: string }) {
  const [roster, save] = useRoster(today);
  const fit = fitRoster(times, roster);
  const [day] = times.days;
  const verdict = fit && (
    <p className={styles.own} data-fits={fit.fits ?? "unknown"}>
      {fit.fits === true ? <Check size={18} strokeWidth={2.5} aria-hidden /> : fit.fits === false && <X size={18} strokeWidth={2.5} aria-hidden />}
      <span>{fit.text}</span>
    </p>
  );
  const link = <Link href="/#roster">{Object.keys(roster).length > 0 ? "내 근무표 보기" : "내 근무표 넣기"}</Link>;

  if (times.days.length > 1) {
    return <div className={styles.roster} aria-live="polite">{verdict}<p>{fit ? link : <Link href="/#roster">내 근무표로 겹치는 날 확인하기</Link>}</p></div>;
  }
  return (
    <div className={styles.roster}>
      <p className={styles.ask}>이날 내 근무</p>
      <DutyKeys value={roster[day]} label="이날 내 근무" onPick={(duty) => {
        const { [day]: picked, ...others } = roster;
        save(picked === duty ? others : { ...others, [day]: duty });
      }} />
      <div aria-live="polite">{verdict}</div>
      {roster[day] && <p>이 브라우저에만 저장돼요. {link}</p>}
    </div>
  );
}
