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
      <span>{fit.text}{fit.fits === false && ". 신청하기 전에 근무를 바꿀 수 있는지 확인해 보세요."}</span>
    </p>
  );
  const link = <Link href="/#roster">{Object.keys(roster).length > 0 ? "내 근무표 보기" : "내 근무표 넣기"}</Link>;

  if (times.days.length > 1) {
    return <div className={styles.roster} aria-live="polite">{verdict}<p>{fit ? link : <>한 달 근무를 넣어 두면 겹치는 날을 알려 드려요. {link}</>}</p></div>;
  }
  return (
    <div className={styles.roster}>
      <p className={styles.ask}>이날 내 근무는 무엇인가요?</p>
      <DutyKeys value={roster[day]} label="이날 내 근무" onPick={(duty) => {
        const { [day]: picked, ...others } = roster;
        save(picked === duty ? others : { ...others, [day]: duty });
      }} />
      <div aria-live="polite">{verdict}</div>
      {roster[day] && <p>고른 근무는 이 브라우저에만 저장했어요. {link}</p>}
    </div>
  );
}
