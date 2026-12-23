"use client";

import { Check, ChevronLeft, ChevronRight, PencilLine } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import EventLink from "@/src/components/events/EventLink";
import { USUAL_SHIFTS } from "@/src/lib/event-schedule";
import type { HomeRoster } from "@/src/lib/home";
import { clockTime } from "@/src/lib/job-brief/shift";
import { addDays, dayWithWeekday, daysBetween, isWeekend, nearDayText, weekdayLetter } from "@/src/lib/korean-day";
import { DUTIES, DUTY_LABELS, eventsThatFit, fillOfficeWeeks, fitRoster, groupByDay, type Duty, type Roster, type RosterDay, type RosterEvent } from "@/src/lib/roster";
import { WEEKDAYS } from "@/src/lib/schemas/volunteer";
import { useRoster } from "@/src/lib/use-roster";
import styles from "./roster-card.module.css";

const WEEKS_SHOWN = 5;
const ROWS_SHOWN = 3;
/** By the key's place, as a Korean keyboard gives another letter for it. */
const DUTY_KEYS: Record<string, Duty | null> = { KeyD: "day", KeyE: "evening", KeyN: "night", KeyS: "office", KeyO: "off", Backspace: null, Delete: null };

const hoursOf = (duty: Duty) => {
  const shift = USUAL_SHIFTS.find(({ name, isLastNight }) => name === DUTY_LABELS[duty].name && !isLastNight);
  return shift ? `${clockTime(shift.start).slice(0, 2)}–${clockTime(shift.end).slice(0, 2)}시` : "쉬는 날";
};

type Row = { event: RosterEvent; lead: string; note: string; tone?: "fits" | "due" };

/**
 * The coming weeks as a duty roster: what is on, and until when one can apply. With one's own
 * shifts in it, it picks out what one can go to.
 */
export function RosterCard({ roster }: { roster: HomeRoster }) {
  const { today, from, weeks, events, exams, jobsClosing, volunteersOn } = roster;
  const last = addDays(from, weeks * 7 - 1);
  const now = useMemo(() => new Date(`${today}T12:00:00+09:00`), [today]);
  const days = useMemo(() => groupByDay(events), [events]);
  const [own, save] = useRoster(today);
  const fits = useMemo(() => eventsThatFit(events, own), [events, own]);
  const hasOwn = Object.keys(own).length > 0;

  const [day, setDay] = useState(() => [...days].filter(([key, { on, closing }]) => key >= today && key <= last && on.length + closing.length > 0).map(([key]) => key).sort()[0] ?? today);
  const [page, setPage] = useState(() => Math.trunc(daysBetween(from, day) / 7 / WEEKS_SHOWN));
  const [panel, setPanel] = useState<"day" | "fits" | "edit">("day");
  const table = useRef<HTMLTableElement>(null);
  const followsKeys = useRef(false);

  useEffect(() => {
    if (!followsKeys.current) return;
    followsKeys.current = false;
    table.current?.querySelector<HTMLButtonElement>(`[data-day="${day}"]`)?.focus();
  }, [day]);

  const start = addDays(from, page * WEEKS_SHOWN * 7);
  const pages = Math.ceil(weeks / WEEKS_SHOWN);
  const say = (value: string) => dayWithWeekday(value, now, nearDayText);
  // Without shifts there is nothing to pick by.
  const shown = panel === "fits" && !hasOwn ? "day" : panel;

  function goTo(next: string) {
    const bounded = next < today ? today : next > last ? last : next;
    setDay(bounded);
    setPage(Math.trunc(daysBetween(from, bounded) / 7 / WEEKS_SHOWN));
  }

  function turnTo(next: number) {
    setPage(next);
    const first = addDays(from, next * WEEKS_SHOWN * 7);
    setDay(first < today ? today : first);
  }

  /** Sets the day's shift and moves on, so that a month goes in without a second tap for each day. */
  function put(duty: Duty | null) {
    const next: Record<string, Duty> = { ...own };
    if (duty) next[day] = duty;
    else delete next[day];
    save(next);
    if (duty) goTo(addDays(day, 1));
  }

  function handleKeys(event: KeyboardEvent) {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[event.key];
    const isDuty = shown === "edit" && Object.hasOwn(DUTY_KEYS, event.code);
    if (step == null && !isDuty) return;
    event.preventDefault();
    followsKeys.current = true;
    if (step != null) goTo(addDays(day, step));
    else put(DUTY_KEYS[event.code]);
  }

  return (
    <section aria-labelledby="roster-title" className={styles.card}>
      <header className={styles.header}>
        <h2 id="roster-title">쉬는 날에 맞춰 찾아보세요</h2>
        <div className={styles.pager}>
          <span aria-live="polite">{nearDayText(start, now)} – {nearDayText(addDays(start, WEEKS_SHOWN * 7 - 1), now)}</span>
          <button type="button" onClick={() => turnTo(page - 1)} disabled={page === 0} aria-label={`이전 ${WEEKS_SHOWN}주`}><ChevronLeft size={18} aria-hidden /></button>
          <button type="button" onClick={() => turnTo(page + 1)} disabled={page === pages - 1} aria-label={`다음 ${WEEKS_SHOWN}주`}><ChevronRight size={18} aria-hidden /></button>
        </div>
      </header>

      <table ref={table} role="grid" aria-labelledby="roster-title" className={styles.table} onKeyDown={handleKeys}>
        <thead><tr>{Array.from({ length: 7 }, (_, index) => <th key={index} scope="col">{weekdayLetter(addDays(from, index))}</th>)}</tr></thead>
        <tbody>
          {Array.from({ length: WEEKS_SHOWN }, (_, week) => (
            <tr key={week}>
              {Array.from({ length: 7 }, (_, index) => {
                const value = addDays(start, week * 7 + index);
                return (
                  <td key={value} role="gridcell" aria-selected={value === day} data-weekend={isWeekend(value)}>
                    <DayButton day={value} isPast={value < today} isToday={value === today} isFirst={week + index === 0} isChosen={value === day} label={say(value)}
                      duty={own[value]} own={own} on={value < today ? [] : days.get(value)?.on ?? []} closing={value < today ? 0 : days.get(value)?.closing.length ?? 0}
                      exam={exams.find((exam) => exam.day === value)?.short} onChoose={() => { setDay(value); if (shown === "fits") setPanel("day"); }} />
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p className={styles.legend} aria-hidden><span data-kind="on">행사</span><span data-kind="due">신청 마감</span></p>

      <div role="group" aria-label="달력 아래에 보기" className={styles.tabs}>
        <button type="button" aria-pressed={shown === "day"} onClick={() => setPanel("day")}>{say(day)}</button>
        {hasOwn && <button type="button" aria-pressed={shown === "fits"} onClick={() => setPanel("fits")}>갈 수 있는 행사 <b>{fits.length}</b></button>}
        <button type="button" aria-pressed={shown === "edit"} data-invites={!hasOwn} onClick={() => setPanel("edit")}><PencilLine size={15} aria-hidden />{hasOwn ? "내 근무" : "내 근무 넣기"}</button>
      </div>

      <div className={styles.panel}>
        {shown === "edit" ? (
          <div className={styles.edit}>
            <p aria-live="polite"><strong>{say(day)}</strong> 근무를 골라 주세요. 고르면 다음 날로 넘어가요.</p>
            <div className={styles.keys} role="group" aria-label={`${say(day)} 근무`}>
              {DUTIES.map((duty) => (
                <button key={duty} type="button" data-duty={duty} aria-pressed={own[day] === duty} onClick={() => put(duty)}>
                  <span className={styles.duty} data-duty={duty} aria-hidden>{DUTY_LABELS[duty].code}</span>
                  <span>{DUTY_LABELS[duty].name}</span><small>{hoursOf(duty)}</small>
                </button>
              ))}
            </div>
            <div className={styles.shortcuts}>
              <button type="button" onClick={() => save({ ...fillOfficeWeeks(today, daysBetween(today, last) + 1), ...own })}>평일 근무·수업으로 채우기</button>
              {own[day] && <button type="button" onClick={() => put(null)}>이날 지우기</button>}
              {hasOwn && <button type="button" onClick={() => save({})}>모두 지우기</button>}
            </div>
            <p className={styles.small}>근무표는 이 브라우저에만 저장하고, 듀잇으로 보내지 않아요.</p>
          </div>
        ) : shown === "fits" ? (
          fits.length > 0
            ? <Rows key="fits" rows={fits.map(({ event, fit }) => ({ event, lead: nearDayText(event.days[0], now), note: [event.time, fit.text].filter(Boolean).join(" · "), tone: "fits" }))} />
            : <p className={styles.nothing}>넣은 근무에 맞는 행사가 아직 없어요. 다음 주 근무도 넣어 보세요.</p>
        ) : (
          <DayPanel key={day} rows={getDayRows(day, days.get(day), own)} exam={exams.find((exam) => exam.day === day)?.name}
            jobs={jobsClosing[day] ?? 0} volunteering={{ day, count: volunteersOn[WEEKDAYS[(new Date(day).getUTCDay() + 6) % 7]] }} />
        )}
      </div>
    </section>
  );
}

function getDayRows(day: string, { on, ongoing, closing }: RosterDay = { on: [], ongoing: [], closing: [] }, own: Roster): Row[] {
  return [
    ...on.map((event): Row => {
      const fit = event.isOpen === false ? null : fitRoster(event, own);
      return {
        event, lead: event.start != null ? clockTime(event.start) : event.time?.replace(" 동안", "") ?? "하루",
        note: [event.type, event.badge.text, fit?.text].filter(Boolean).join(" · "), tone: fit?.fits ? "fits" : undefined,
      };
    }),
    ...closing.map((event): Row => ({ event, lead: "신청 마감", note: [event.type, event.host].join(" · "), tone: "due" })),
    ...ongoing.map((event): Row => ({ event, lead: `${event.days.indexOf(day) + 1}일째`, note: [event.type, event.badge.text].join(" · ") })),
  ];
}

function DayButton({ day, isPast, isToday, isFirst, isChosen, label, duty, own, on, closing, exam, onChoose }: {
  day: string; isPast: boolean; isToday: boolean; isFirst: boolean; isChosen: boolean;
  label: string; duty?: Duty; own: Roster; on: readonly RosterEvent[]; closing: number; exam?: string; onChoose: () => void;
}) {
  const [month, date] = [Number(day.slice(5, 7)), Number(day.slice(8))];
  const canGo = duty != null && on.some((event) => event.isOpen !== false && fitRoster(event, own)?.fits);
  const spoken = [
    label, isToday && "오늘", exam && `간호사 ${exam === "국시" ? "국가시험" : "국가시험 합격자 발표"}`, duty && `내 근무 ${DUTY_LABELS[duty].name}`,
    on.length > 0 && `행사 ${on.length}개`, canGo && "갈 수 있는 행사 있음", closing > 0 && `신청 마감 ${closing}개`,
  ].filter(Boolean).join(", ");
  return (
    <button type="button" className={styles.day} data-day={day} data-today={isToday} data-chosen={isChosen} disabled={isPast} tabIndex={isChosen ? 0 : -1} aria-label={spoken} onClick={onChoose}>
      <span className={styles.date}>{(isFirst || date === 1) && `${month}/`}{date}</span>
      {exam && <span className={styles.examMark}>{exam}</span>}
      {duty && <span className={styles.duty} data-duty={duty}>{DUTY_LABELS[duty].code}</span>}
      <span className={styles.counts}>
        {on.length > 0 && <span data-kind="on" data-fits={canGo}><i>행사 </i>{on.length}</span>}
        {closing > 0 && <span data-kind="due"><i>마감 </i>{closing}</span>}
      </span>
    </button>
  );
}

function DayPanel({ rows, exam, jobs, volunteering }: { rows: Row[]; exam?: string; jobs: number; volunteering: { day: string; count: number } }) {
  const letter = weekdayLetter(volunteering.day);
  return (
    <>
      {exam && <p className={styles.exam}>{exam}{exam.endsWith("시험") ? "을 보는 날이에요." : "가 있는 날이에요."}</p>}
      {rows.length > 0 ? <Rows rows={rows} /> : <p className={styles.nothing}>이날 열리거나 신청이 끝나는 행사는 없어요.</p>}
      {(jobs > 0 || volunteering.count > 0) && (
        <p className={styles.also}>
          {volunteering.count > 0 && <Link href={`/volunteers?day=${WEEKDAYS[(new Date(volunteering.day).getUTCDay() + 6) % 7].slice(0, 3).toLowerCase()}`} prefetch={false}>{letter}요일에 할 수 있는 봉사 <b>{volunteering.count}</b></Link>}
          {jobs > 0 && <Link href="/jobs/types/closing-soon" prefetch={false}>접수가 끝나는 채용 <b>{jobs}</b></Link>}
        </p>
      )}
    </>
  );
}

function Rows({ rows }: { rows: Row[] }) {
  const [isOpen, setIsOpen] = useState(false);
  const cut = rows.length > ROWS_SHOWN + 1 && !isOpen;
  return (
    <>
      <ul className={styles.rows}>
        {(cut ? rows.slice(0, ROWS_SHOWN) : rows).map(({ event, lead, note, tone }, index) => (
          <li key={`${event.id}-${index}`}>
            <EventLink eventId={event.id} data-tone={tone}>
              <span className={styles.lead}>{lead}</span>
              <span className={styles.what}><strong>{event.title}</strong><span>{tone === "fits" && <Check size={14} strokeWidth={3} aria-hidden />}{note}</span></span>
            </EventLink>
          </li>
        ))}
      </ul>
      {cut && <button type="button" className={styles.more} onClick={() => setIsOpen(true)}>{rows.length - ROWS_SHOWN}개 더 보기</button>}
    </>
  );
}
