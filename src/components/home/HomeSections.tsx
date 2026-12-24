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
import { binPay, closingFirst, eventsForNurses, eventsForStudents, fullDay, isWithoutNights, latestTold, onePerSource, programsForStudents } from "@/src/lib/home";
import { JOB_STATS_PATH } from "@/src/lib/job-stats";
import { inManwon, isPartTime, SHIFT_KIND_LABELS, summarizeJobs, type MarketJob, type ShiftKind, type Spread } from "@/src/lib/job-market";
import { findJobType, JOB_TYPES, jobTypeHref } from "@/src/lib/job-types";
import { dayText } from "@/src/lib/korean-day";
import type { Event } from "@/src/lib/schemas/event";
import type { VolunteerProgram } from "@/src/lib/schemas/volunteer";
import { getKoreanDate } from "@/src/lib/seo-date";
import { summarizeVolunteers } from "@/src/lib/volunteer-market";
import { VOLUNTEER_TYPES, volunteerTypeHref } from "@/src/lib/volunteer-types";
import styles from "./home.module.css";

function HomeSection({ id, who, title, children, answer }: { id: string; who: string; title: string; answer: ReactNode; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className={styles.section}>
      <header className={styles.heading}>
        <h2 id={`${id}-title`}><span>{who}</span><span className="sr-only">: </span>{title}</h2>
        <p>{answer}</p>
      </header>
      {children}
    </section>
  );
}

function PartHeading({ title, href, more }: { title: string; href: string; more: string }) {
  return (
    <div className={styles.part}>
      <h3>{title}</h3>
      <Link href={href} prefetch={false}>{more}<ArrowRight size={16} aria-hidden /></Link>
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
  const nearest = suited.find(({ recruitmentEndAt }) => recruitmentEndAt != null)?.recruitmentEndAt;
  const { total, weekends } = summarizeVolunteers(programs, now);
  const activities = onePerSource(suited, ({ host }) => host.id, 4);
  const volunteering = programsForStudents(programs, 3);
  if (activities.length === 0 && volunteering.length === 0) return null;
  return (
    <HomeSection id="student" who="간호대학생" title="지금 신청할 수 있는 대외활동과 봉사" answer={[
      suited.length > 0 && `학생이 신청할 수 있는 서포터즈, 공모전, 봉사, 교육이 ${suited.length}개 있어요.`,
      nearest && `가장 가까운 마감은 ${dayText(getKoreanDate(nearest)!, now)}이에요.`,
      total > 0 && `병원과 보건소, 복지시설에서 하는 봉사는 ${total.toLocaleString("ko-KR")}개이고, 그중 ${weekends}개는 주말에 할 수 있어요.`,
    ].filter(Boolean).join(" ")}>
      {activities.length > 0 && <>
        <PartHeading title="마감이 가까운 대외활동" href="/events" more="대외활동 전체 보기" />
        <EventGrid events={activities} now={now} />
        <ChipNav label="유형" name="유형별 대외활동" options={eventTypeChips(suited)} />
      </>}
      {volunteering.length > 0 && <>
        <PartHeading title="간호를 배우며 할 수 있는 봉사" href="/volunteers" more="봉사 전체 보기" />
        <div className={styles.few}><VolunteerGrid programs={volunteering} now={now} heading="h4" /></div>
        <ChipNav label="봉사" name="종류별 봉사활동" options={VOLUNTEER_TYPES.map((type) => ({ label: type.label, href: volunteerTypeHref(type), count: programs.filter(type.matches).length })).filter(({ count }) => count > 0)} />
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
  const [exam, result] = examDaysAhead(getKoreanDate(now)!);
  const { pay } = summarizeJobs(newcomers);
  const told = latestTold(newcomers.filter(({ brief }) => brief.facility === "HOSPITAL" && !brief.takesGraduating && !isPartTime(brief)), 3);
  if (newcomers.length === 0) return null;
  return (
    <HomeSection id="newcomer" who="예비간호사" title="첫 병원을 고를 때 볼 공고" answer={<>
      {exam && <>{exam.name}{exam.name.endsWith("시험") ? "은" : "는"} {fullDay(exam.day)}{result && <>, 합격자 발표는 {fullDay(result.day)}</>}이에요. </>}
      {graduating.length > 0 && `졸업예정자도 지원할 수 있다고 적은 공고는 ${graduating.length}건, `}신규 간호사가 지원할 수 있는 공고는 {newcomers.length.toLocaleString("ko-KR")}건이에요.
      {exam && <small>시험 일정 출처: <a href={EXAM_SOURCE.url} target="_blank" rel="noopener noreferrer">{EXAM_SOURCE.name}<span className="sr-only"> (새 탭)</span></a></small>}
    </>}>
      {graduating.length > 0 && <>
        <PartHeading title="졸업예정자를 뽑는 병원" href={jobTypeHref({ slug: "graduating" })} more="졸업예정자 공고 전체 보기" />
        <div className={styles.few}><JobGrid jobs={closingFirst(graduating, 3)} now={now} heading="h4" /></div>
      </>}
      {told.length > 0 && <>
        <PartHeading title="급여와 근무 시간을 적은 신규 공고" href={jobTypeHref({ slug: "newcomers" })} more="신규 공고 전체 보기" />
        <div className={styles.few}><JobGrid jobs={told} now={now} heading="h4" /></div>
      </>}
      {pay && <PayHistogram pay={pay} />}
      <ChipNav label="조건" name="조건별 신규 간호사 채용" options={typeChips(jobs, ["newcomers", "graduating", "closing-soon", "three-shifts", "dormitory", "public", "care-hospitals"])} />
    </HomeSection>
  );
}

function PayHistogram({ pay }: { pay: Spread }) {
  const bins = binPay(pay);
  const most = Math.max(...bins.map(({ count }) => count));
  return (
    <figure className={styles.pay}>
      <figcaption>
        <h3>신규 간호사 공고의 월급은 {inManwon(pay.low).replace("만원", "")}~{inManwon(pay.high)}에 절반이 모여 있어요</h3>
        <p>한가운데 값은 {inManwon(pay.middle)}이에요. 월급이나 연봉을 적은 {pay.values.length}건의 시작 금액으로 셌고, 수당과 상여금은 공고마다 넣는 방식이 달라요. <Link href={JOB_STATS_PATH} prefetch={false}>지역과 근무 형태별로 비교하기</Link></p>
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
      <p className={styles.axis} aria-hidden>월급 시작 금액(만원)별 공고 수</p>
    </figure>
  );
}

const SHIFT_PAGES: Partial<Record<ShiftKind, string>> = { daytime: "daytime", dayEvening: "day-evening", three: "three-shifts", night: "night" };

export function NurseSection({ events, jobs, now }: { events: readonly Event[]; jobs: readonly MarketJob[]; now: Date }) {
  const { shifts, shiftKnown } = summarizeJobs(jobs);
  const calm = jobs.filter(isWithoutNights);
  const kinds = (Object.keys(SHIFT_PAGES) as ShiftKind[]).map((kind) => ({ kind, count: shifts.find(({ key }) => key === kind)?.count ?? 0 }));
  const most = Math.max(...kinds.map(({ count }) => count));
  const learning = eventsForNurses(events, now);
  const units = JOB_TYPES.filter(({ group }) => group === "unit").map(({ slug }) => slug);
  if (jobs.length === 0 && learning.length === 0) return null;
  return (
    <HomeSection id="nurse" who="간호사" title="나이트 없는 자리부터 보수교육까지" answer={[
      calm.length > 0 && `근무 형태를 적은 공고 ${shiftKnown.toLocaleString("ko-KR")}건 가운데 ${calm.length.toLocaleString("ko-KR")}건은 밤 근무가 없어요.`,
      learning.length > 0 && `앞으로 열리는 보수교육과 학술대회, 교육은 ${learning.length}개예요.`,
    ].filter(Boolean).join(" ")}>
      {jobs.length > 0 && <>
        <div className={styles.work}>
          <div>
            <h3>근무 형태로 찾기</h3>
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
            <h3>부서로 찾기</h3>
            <ul className={styles.units}>
              {typeChips(jobs, units).sort((a, b) => b.count - a.count).map(({ label, href, count }) => <li key={href}><Link href={href} prefetch={false}>{label} <span>{count}</span></Link></li>)}
            </ul>
          </div>
        </div>
        <PartHeading title="나이트 없이 일하는 새 공고" href={jobTypeHref({ slug: "daytime" })} more="상근 공고 전체 보기" />
        <div className={styles.few}><JobGrid jobs={latestTold(calm, 3)} now={now} heading="h4" /></div>
      </>}
      {learning.length > 0 && <>
        <PartHeading title="근무표를 짤 때 챙길 교육과 학술대회" href="/events" more="행사 전체 보기" />
        <EventGrid events={onePerSource(learning, ({ host }) => host.id, 4)} now={now} />
        <ChipNav label="유형" name="유형별 교육과 학술대회" options={eventTypeChips(learning)} />
      </>}
    </HomeSection>
  );
}
