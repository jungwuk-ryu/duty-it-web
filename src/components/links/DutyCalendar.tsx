"use client";

import { useMemo, useState } from "react";
import { ANDROID_APP_STORE_URL, IOS_APP_STORE_URL, type AppPlatform } from "@/src/lib/event-app-links";
import { describeDuty, dutyByDay, getDutyMonths, getLegend, letterOf, sleepText, toneOf, whenText, type DutyLink, type DutyMonth, type SharedDuty } from "@/src/lib/duty-link";
import { isWeekend, monthDay, weekdayLetter } from "@/src/lib/korean-day";
import { getStoreUrl } from "@/src/lib/shared-links";
import { useAppPlatform } from "@/src/lib/use-app-platform";
import { askAboutLink } from "./ask";
import { ClosedLink } from "./LinkNotice";
import styles from "./links.module.css";
import { useReturn } from "./use-return";

/** Somebody's duties, for a family that has never read a roster: today in words first, and the letters explained. */
export default function DutyCalendar({ token, initial, platform }: { token: string; initial: DutyLink; platform: AppPlatform }) {
  const [link, setLink] = useState(initial);
  const [isClosed, setIsClosed] = useState(false);
  /** Null for today, whichever day that is by now. */
  const [picked, setPicked] = useState<string | null>(null);
  // The address is kept and opened again and again. What was there stays if it cannot be read now.
  useReturn(async () => {
    const answer = await askAboutLink<DutyLink>("duty", { token });
    if (answer.status === "open") setLink(answer.result);
    if (answer.status === "closed") setIsClosed(true);
  });
  const [duties, months, legend] = useMemo(() => [dutyByDay(link), getDutyMonths(link), getLegend(link)], [link]);
  if (isClosed) return <ClosedLink />;

  const { ownerName, today } = link;
  const day = picked != null && picked >= link.from && picked <= link.to ? picked : today;
  const duty = duties.get(day);
  const { name, hours } = describeDuty(duty);
  const sleep = sleepText(link, day);
  return (
    <main className={styles.calendar}>
      <div className={styles.owner}>
        <h1>{ownerName}님의 근무</h1>
        <p className={styles.lead}>근무가 바뀌면 이 링크에서도 바뀌어요.</p>
      </div>
      <section className={styles.day} aria-live="polite">
        {duty && <Mark duty={duty} />}
        <div>
          <p>{whenText(day, today)}</p>
          <p><strong>{name}</strong> {hours}</p>
          {sleep && <p>{sleep}</p>}
        </div>
      </section>
      {legend.length > 0 && <ul className={styles.legend} aria-label="근무 글자">
        {legend.map(({ duty: kind, letter, name: meaning, hours: when }) => <li key={`${letter}-${meaning}-${when}`}><Mark duty={kind} /><span><strong>{meaning}</strong> {when}</span></li>)}
      </ul>}
      {months.map((month) => <Month key={month.title} month={month} duties={duties} today={today} picked={day} onPick={setPicked} />)}
      <AppOffer platform={platform} />
    </main>
  );
}

function Mark({ duty }: { duty: SharedDuty }) {
  const letter = letterOf(duty);
  return <span className={styles.mark} data-duty={toneOf(duty)} data-long={letter.length > 1 || undefined} aria-hidden>{letter}</span>;
}

function Month({ month: { title, lead, days, isEmpty }, duties, today, picked, onPick }: {
  month: DutyMonth; duties: ReadonlyMap<string, SharedDuty>; today: string; picked: string; onPick: (day: string) => void;
}) {
  return (
    <section className={styles.month} aria-label={`${title} 근무`}>
      <h2>{title}</h2>
      {isEmpty ? <p>아직 근무가 없어요. 넣으면 여기에 보여요.</p> : <>
        <div className={styles.weekdays} aria-hidden>{[..."월화수목금토일"].map((weekday) => <span key={weekday}>{weekday}</span>)}</div>
        <div className={styles.days}>
          {days.map(({ day, isShown }, index) => {
            const style = index === 0 ? { gridColumnStart: lead + 1 } : undefined;
            const date = Number(day.slice(8));
            if (!isShown) return <span key={day} style={style} aria-hidden>{date}</span>;
            const duty = duties.get(day);
            return (
              <button
                key={day} type="button" style={style} onClick={() => onPick(day)}
                aria-label={`${monthDay(day)} ${weekdayLetter(day)}요일 ${duty ? describeDuty(duty).name : "근무 없음"}`}
                aria-pressed={day === picked} aria-current={day === today ? "date" : undefined} data-weekend={isWeekend(day) || undefined}
              >
                <span>{date}</span>{duty && <Mark duty={duty} />}
              </button>
            );
          })}
        </div>
      </>}
    </section>
  );
}

function AppOffer({ platform: expected }: { platform: AppPlatform }) {
  const platform = useAppPlatform(expected);
  return (
    <section className={styles.offer}>
      <div><h2>나도 근무 달력 보내기</h2><p>근무표를 넣으면 링크가 생겨요.</p></div>
      {platform ? <a href={getStoreUrl("d", platform)}>앱 받기</a> : <div className={styles.stores}><a href={IOS_APP_STORE_URL}>App Store</a><a href={ANDROID_APP_STORE_URL}>Google Play</a></div>}
    </section>
  );
}
