import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { JobGrid } from "@/src/components/jobs/JobGrid";
import { SHIFT_COLORS } from "@/src/components/jobs/JobsLanding";
import EventCard from "@/src/components/ui/EventCard";
import eventStyles from "@/src/components/ui/event-item.module.css";
import { ChipNav } from "@/src/components/ui/Landing";
import { VolunteerGrid } from "@/src/components/volunteers/VolunteerCard";
import { compactEventTypeName, eventTypeHref } from "@/src/lib/event-types";
import { EXAM_SOURCE, examDaysAhead } from "@/src/lib/exam-days";
import { binPay, closingFirst, eventsForNurses, eventsForStudents, isWithoutNights, latestTold, onePerSource, programsForStudents } from "@/src/lib/home";
import { JOB_STATS_PATH } from "@/src/lib/job-stats";
import { inManwon, isPartTime, SHIFT_KIND_LABELS, summarizeJobs, type MarketJob, type ShiftKind, type Spread } from "@/src/lib/job-market";
import { findJobType, JOB_TYPES, jobTypeHref } from "@/src/lib/job-types";
import { daysUntil, dayWithWeekday, nearDayText } from "@/src/lib/korean-day";
import type { Event } from "@/src/lib/schemas/event";
import type { VolunteerProgram } from "@/src/lib/schemas/volunteer";
import { getKoreanDate } from "@/src/lib/seo-date";
import { VOLUNTEER_TYPES, volunteerTypeHref } from "@/src/lib/volunteer-types";
import styles from "./home.module.css";

function HomeSection({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className={styles.section}>
      <header className={styles.heading}><h2 id={`${id}-title`}>{title}</h2></header>
      {children}
    </section>
  );
}

function PartHeading({ title, href, more }: { title: string; href: string; /** Where the link has other things than the part. */ more?: string }) {
  return (
    <div className={styles.part}>
      <h3>{title}</h3>
      <Link href={href} prefetch={false}>{more ?? <>모두 보기<span className="sr-only">: {title}</span></>}<ArrowRight size={16} aria-hidden /></Link>
    </div>
  );
}

function EventGrid({ events, now }: { events: readonly Event[]; now: Date }) {
  return (
    <ul className={`${eventStyles.grid} ${styles.events}`}>
      {events.map((event) => <li key={event.id}><EventCard event={event} referenceDate={now.toISOString()} /></li>)}
    </ul>
  );
}

/** Links to the event types that `events` have, with how many each has. */
function eventTypeChips(events: readonly Event[]) {
  const types = new Map<string, { label: string; href: string; count: number }>();
  for (const { eventTypeCode: code, eventTypeName } of events) {
    const known = types.get(code) ?? { label: compactEventTypeName(eventTypeName), href: eventTypeHref(code), count: 0 };
    types.set(code, { ...known, count: known.count + 1 });
  }
  return [...types.values()].sort((a, b) => b.count - a.count);
}

export function StudentSection({ events, programs, now }: { events: readonly Event[]; programs: readonly VolunteerProgram[]; now: Date }) {
  const suited = eventsForStudents(events, now);
  const activities = onePerSource(suited, ({ host }) => host.id, 4);
  const volunteering = programsForStudents(programs, 3);
  if (activities.length === 0 && volunteering.length === 0) return null;
  return (
    <HomeSection id="student" title="간호대학생 대외활동·봉사">
      {activities.length > 0 && <>
        <PartHeading title="마감이 가까운 대외활동" href="/events" />
        <EventGrid events={activities} now={now} />
        <ChipNav name="유형별 대외활동" options={eventTypeChips(suited)} />
      </>}
      {volunteering.length > 0 && <>
        <PartHeading title="병원·보건 봉사" href="/volunteers" />
        <div className={styles.few}><VolunteerGrid programs={volunteering} now={now} heading="h4" /></div>
        <ChipNav name="종류별 봉사활동" options={VOLUNTEER_TYPES.map((type) => ({ label: type.label, href: volunteerTypeHref(type), count: programs.filter(type.matches).length })).filter(({ count }) => count > 0)} />
      </>}
    </HomeSection>
  );
}

const typeChips = (jobs: readonly MarketJob[], slugs: readonly string[]) => slugs.flatMap((slug) => {
  const type = findJobType(slug)!;
  const count = jobs.filter(type.matches).length;
  return count > 0 ? [{ label: type.label, href: jobTypeHref(type), count }] : [];
});

export function NewcomerSection({ jobs, now }: { jobs: readonly MarketJob[]; now: Date }) {
  const graduating = jobs.filter(findJobType("graduating")!.matches);
  const newcomers = jobs.filter(findJobType("newcomers")!.matches);
  const { pay } = summarizeJobs(newcomers);
  const told = latestTold(newcomers.filter(({ brief }) => brief.facility === "HOSPITAL" && !brief.takesGraduating && !isPartTime(brief)), 3);
  if (newcomers.length === 0) return null;
  return (
    <HomeSection id="newcomer" title="예비간호사 채용">
      <ExamDays now={now} />
      {graduating.length > 0 && <>
        <PartHeading title="졸업예정자 지원 가능" href={jobTypeHref({ slug: "graduating" })} />
        <div className={styles.few}><JobGrid jobs={closingFirst(graduating, 3)} now={now} heading="h4" /></div>
      </>}
      {told.length > 0 && <>
        <PartHeading title="신규 간호사 새 공고" href={jobTypeHref({ slug: "newcomers" })} />
        <div className={styles.few}><JobGrid jobs={told} now={now} heading="h4" /></div>
      </>}
      {pay && <PayHistogram pay={pay} />}
      <ChipNav name="조건별 신규 간호사 채용" options={typeChips(jobs, ["newcomers", "graduating", "closing-soon", "three-shifts", "dormitory", "public", "care-hospitals"])} />
    </HomeSection>
  );
}

/** The licence exam and its result, while they are to come, and who announced them. */
function ExamDays({ now }: { now: Date }) {
  const days = examDaysAhead(getKoreanDate(now)!);
  if (days.length === 0) return null;
  const left = daysUntil(days[0].day, now);
  return (
    <p className={styles.exam}>
      {days.map(({ day, name }, index) => (
        <span key={day}>{index === 0 ? name : name.replace(/^.*국가시험 /, "")} <strong>{dayWithWeekday(day, now, nearDayText)}</strong>{index === 0 && ` ${left > 0 ? `D-${left}` : "오늘"}`}</span>
      ))}
      <a href={EXAM_SOURCE.url} target="_blank" rel="noopener noreferrer">{EXAM_SOURCE.name}<span className="sr-only"> (새 탭)</span></a>
    </p>
  );
}

function PayHistogram({ pay }: { pay: Spread }) {
  const bins = binPay(pay);
  const most = Math.max(...bins.map(({ count }) => count));
  return (
    <figure className={styles.pay}>
      <figcaption>
        <h3>신규 간호사 월급</h3>
        <p><strong>{inManwon(pay.middle)}</strong> 가운데 값</p>
        <p>절반이 {inManwon(pay.low).replace("만원", "")}~{inManwon(pay.high)} · {pay.values.length}건 기준</p>
        <Link href={JOB_STATS_PATH} prefetch={false}>채용 통계<ArrowRight size={16} aria-hidden /></Link>
      </figcaption>
      <ul>
        {bins.map(({ from, count, isMiddle }, index) => (
          <li key={from} data-middle={isMiddle}>
            <span className="sr-only">{index === 0 ? `월 ${inManwon(bins[1].from)} 미만` : `월 ${inManwon(from)}부터`} {count}건</span>
            <span className={styles.column} aria-hidden><i style={{ height: `${(count / most) * 100}%` }}><b>{count}</b></i></span>
            {/* The ends take in what lies beyond them. */}
            <span aria-hidden>{index === 0 ? `~${bins[1].from / 10_000}` : `${from / 10_000}${index === bins.length - 1 ? "~" : ""}`}</span>
          </li>
        ))}
      </ul>
      <p className={styles.axis} aria-hidden>시작 금액(만원)별 공고 수</p>
    </figure>
  );
}

const SHIFT_PAGES: Partial<Record<ShiftKind, string>> = { daytime: "daytime", dayEvening: "day-evening", three: "three-shifts", night: "night" };

export function NurseSection({ events, jobs, now }: { events: readonly Event[]; jobs: readonly MarketJob[]; now: Date }) {
  const { shifts } = summarizeJobs(jobs);
  const calm = jobs.filter(isWithoutNights);
  const kinds = (Object.keys(SHIFT_PAGES) as ShiftKind[]).map((kind) => ({ kind, count: shifts.find(({ key }) => key === kind)?.count ?? 0 }));
  const most = Math.max(...kinds.map(({ count }) => count));
  const learning = eventsForNurses(events, now);
  const units = JOB_TYPES.filter(({ group }) => group === "unit").map(({ slug }) => slug);
  if (jobs.length === 0 && learning.length === 0) return null;
  return (
    <HomeSection id="nurse" title="간호사 채용·교육">
      {jobs.length > 0 && <>
        <div className={styles.work}>
          <div>
            <h3>근무 형태별 공고</h3>
            <ul className={styles.shifts}>
              {kinds.filter(({ count }) => count > 0).map(({ kind, count }) => (
                <li key={kind}>
                  <Link href={jobTypeHref({ slug: SHIFT_PAGES[kind]! })} prefetch={false}>
                    <span>{SHIFT_KIND_LABELS[kind]}</span>
                    <span className={styles.track} aria-hidden><i style={{ width: `${Math.max(3, (count / most) * 100)}%`, background: SHIFT_COLORS[kind] }} /></span>
                    <strong>{count.toLocaleString("ko-KR")}<span className="sr-only">건</span></strong>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3>부서별 공고</h3>
            <ul className={styles.units}>
              {typeChips(jobs, units).sort((a, b) => b.count - a.count).map(({ label, href, count }) => <li key={href}><Link href={href} prefetch={false}>{label} <span>{count}</span></Link></li>)}
            </ul>
          </div>
        </div>
        <PartHeading title="나이트 없는 새 공고" href={jobTypeHref({ slug: "daytime" })} more="상근 공고 보기" />
        <div className={styles.few}><JobGrid jobs={latestTold(calm, 3)} now={now} heading="h4" /></div>
      </>}
      {learning.length > 0 && <>
        <PartHeading title="교육·학술대회" href="/events" />
        <EventGrid events={onePerSource(learning, ({ host }) => host.id, 4)} now={now} />
        <ChipNav name="유형별 교육과 학술대회" options={eventTypeChips(learning)} />
      </>}
    </HomeSection>
  );
}
