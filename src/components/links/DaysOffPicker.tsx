"use client";

import { Check } from "lucide-react";
import { useEffect, useEffectEvent, useState, useSyncExternalStore } from "react";
import { copyText } from "@/src/lib/copy-text";
import { askToMeet, DAYS_OFF_AHEAD, freeText, type DayOff, type DaysOff } from "@/src/lib/days-off";
import { canKeepViewer, getViewer, hasOpened, rememberOpened } from "@/src/lib/days-off-viewer";
import { addDays, monthDay, weekdayLetter } from "@/src/lib/korean-day";
import { askAboutLink } from "./ask";
import { ClosedLink, FailedLink } from "./LinkNotice";
import styles from "./links.module.css";
import { useReturn } from "./use-return";

const subscribe = () => () => {};

/**
 * Somebody's days off, to pick from and answer in the chat. A link for one person belongs to
 * the browser that opens it first, so it says so and waits for a tap: opening the page is not
 * enough, as some previews run scripts as well.
 */
export default function DaysOffPicker({ token, ownerName, isForOne }: { token: string; ownerName: string; isForOne: boolean }) {
  const [state, setState] = useState<{ status: "waiting" | "loading" | "closed" | "failed" } | { status: "open"; result: DaysOff }>({ status: "waiting" });
  const isMine = useSyncExternalStore(subscribe, () => !isForOne || hasOpened(token), () => !isForOne);

  const load = () => askAboutLink<DaysOff>("days-off", { token, viewer: getViewer() }).then((answer) => {
    if (answer.status === "open") rememberOpened(token);
    // Days that are on the screen stay there while the connection is gone.
    setState((before) => answer.status === "failed" && before.status === "open" ? before : answer);
  });
  // Not once more after a tap, which makes the link this browser's own.
  const loadAtOnce = useEffectEvent(() => { if (state.status === "waiting") void load(); });
  useEffect(() => { if (isMine) loadAtOnce(); }, [isMine]);
  useReturn(() => { if (state.status === "open") void load(); });

  function open() {
    setState({ status: "loading" });
    void load();
  }

  if (state.status === "closed") return <ClosedLink />;
  if (state.status === "failed") return <FailedLink isPending={false} onRetry={open} />;
  if (state.status === "open") return <Days {...state.result} />;
  if (isMine) return <main className={styles.page}><h1>{ownerName}님이 쉬는 날</h1><p className={styles.lead} role="status">쉬는 날을 불러오고 있어요.</p></main>;
  return <Gate ownerName={ownerName} isPending={state.status === "loading"} onOpen={open} />;
}

function Gate({ ownerName, isPending, onOpen }: { ownerName: string; isPending: boolean; onOpen: () => void }) {
  const isKept = useSyncExternalStore(subscribe, canKeepViewer, () => true);
  return (
    <main className={styles.page}>
      <h1>{ownerName}님이<br />쉬는 날을 보냈어요</h1>
      <p className={styles.lead}>앞으로 2주 중에 언제 쉬는지 볼 수 있어요.</p>
      <section className={styles.card}>
        <h2>한 사람만 볼 수 있는 링크예요</h2>
        <p>{isKept ? "처음 연 브라우저에서만 다시 열려요. 다음에도 지금처럼 대화방에서 눌러 주세요." : "이 창을 닫으면 다시 볼 수 없어요. 계속 보려면 시크릿 모드가 아닌 창에서 열어 주세요."}</p>
      </section>
      <div className={styles.actions}>
        <button type="button" className={styles.primary} aria-disabled={isPending} onClick={() => { if (!isPending) onOpen(); }}>{isPending ? "불러오는 중…" : "쉬는 날 보기"}</button>
      </div>
    </main>
  );
}

function Days({ ownerName, daysOff, today }: DaysOff) {
  const [picked, setPicked] = useState<string[]>([]);
  /** What was written by hand, until other days are picked. */
  const [written, setWritten] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean | null>(null);
  const until = monthDay(addDays(today, DAYS_OFF_AHEAD));
  if (daysOff.length === 0) {
    return (
      <main className={styles.page}>
        <h1>{ownerName}님이 쉬는 날</h1>
        <section className={styles.card}>
          <h2>{until}까지 보이는 쉬는 날이 없어요</h2>
          <p>{ownerName}님의 근무가 바뀌면 여기에서도 바뀌어요.</p>
        </section>
      </main>
    );
  }

  const chosen = daysOff.filter(({ date }) => picked.includes(date));
  const text = written ?? askToMeet(chosen);
  function toggle({ date }: DayOff) {
    setPicked(picked.includes(date) ? picked.filter((other) => other !== date) : [...picked, date]);
    setWritten(null);
    setCopied(null);
  }
  return (
    <main className={styles.page}>
      <h1>{ownerName}님이 쉬는 날</h1>
      <p className={styles.lead}>{until}까지예요. 만나고 싶은 날을 눌러 보세요.</p>
      <fieldset className={styles.options}>
        <legend className="sr-only">만나고 싶은 날</legend>
        {daysOff.map((day) => (
          <label key={day.date}>
            <input type="checkbox" checked={picked.includes(day.date)} onChange={() => toggle(day)} />
            <span aria-hidden><Check size={16} strokeWidth={3} /></span>
            <strong>{monthDay(day.date)} <span>({weekdayLetter(day.date)})</span></strong>
            <small>{freeText(day)}</small>
          </label>
        ))}
      </fieldset>
      <div className={styles.actions}>
        {chosen.length === 0 ? <p className={styles.hint}>날을 고르면 보낼 글을 써 드려요.</p> : <>
          <label htmlFor="message" className={styles.label}>{ownerName}님에게 보낼 글</label>
          <textarea id="message" rows={3} value={text} onChange={(event) => { setWritten(event.target.value); setCopied(null); }} />
          <button type="button" className={styles.primary} onClick={() => void copyText(text).then(setCopied)}>{copied ? "복사했어요" : "글 복사하기"}</button>
          <p className={styles.hint} role="status">{copied ? "대화방에 붙여 넣어 주세요." : copied === false ? "복사하지 못했어요. 글을 길게 눌러 복사해 주세요." : "고른 날과 글은 듀잇에 남지 않아요."}</p>
        </>}
      </div>
    </main>
  );
}
