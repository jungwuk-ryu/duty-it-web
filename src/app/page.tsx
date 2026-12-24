import { HomeApp } from "@/src/components/home/HomeApp";
import { HomeHero, type HomeRole } from "@/src/components/home/HomeHero";
import { HomeQuestions } from "@/src/components/home/HomeQuestions";
import { NewcomerSection, NurseSection, StudentSection } from "@/src/components/home/HomeSections";
import { RegionMap } from "@/src/components/home/RegionMap";
import styles from "@/src/components/home/home.module.css";
import { getEventMarketSoon } from "@/src/lib/api/event-market";
import { getJobMarketSoon } from "@/src/lib/api/job-market";
import { loadShareImage } from "@/src/lib/api/share-card";
import { getVolunteerMarketSoon } from "@/src/lib/api/volunteer-market";
import { getEventStanding } from "@/src/lib/event-schedule";
import { examDaysAhead } from "@/src/lib/exam-days";
import { FEEDS } from "@/src/lib/feed";
import { describeHome, eventsForStudents, getHomeRoster, isWithoutNights } from "@/src/lib/home";
import { openJobs } from "@/src/lib/job-market";
import { findJobType } from "@/src/lib/job-types";
import { daysUntil } from "@/src/lib/korean-day";
import { getPageMetadata, serializeJsonLd, SITE_DESCRIPTION, SITE_ORIGIN, SITE_TITLE } from "@/src/lib/seo";
import { getKoreanDate } from "@/src/lib/seo-date";
import { getWebsiteStructuredData } from "@/src/lib/site-info";
import { openPrograms } from "@/src/lib/volunteer-market";

export async function generateMetadata() {
  return getPageMetadata({ title: SITE_TITLE, description: SITE_DESCRIPTION, url: `${SITE_ORIGIN}/`, image: await loadShareImage("/"), feeds: Object.values(FEEDS) });
}

export default async function Home() {
  const [eventMarket, jobMarket, volunteerMarket] = await Promise.all([getEventMarketSoon(), getJobMarketSoon(), getVolunteerMarketSoon()]);
  const now = new Date();
  const events = (eventMarket?.events ?? []).filter(({ endAt, startAt }) => { const over = endAt ?? startAt; return over == null || over > now; });
  const jobs = jobMarket ? openJobs(jobMarket, now) : [];
  const programs = volunteerMarket ? openPrograms(volunteerMarket, now) : [];

  const applicable = events.filter((event) => getEventStanding(event, now).isOpen !== false);
  const forStudents = eventsForStudents(events, now);
  const graduating = jobs.filter(findJobType("graduating")!.matches).length;
  const calm = jobs.filter(isWithoutNights).length;
  const [exam] = examDaysAhead(getKoreanDate(now)!);
  const daysToExam = exam?.name.endsWith("시험") ? daysUntil(exam.day, now) : null;
  const roles: HomeRole[] = [
    { href: "#student", who: "간호대학생이라면", fact: forStudents.length > 0 ? `신청할 수 있는 대외활동 ${forStudents.length}개` : "대외활동과 봉사" },
    { href: "#newcomer", who: "예비간호사라면", fact: [daysToExam != null && `국가시험까지 ${daysToExam}일`, graduating > 0 && `졸업예정자 공고 ${graduating}건`].filter(Boolean).join(", ") || "신규 간호사 채용" },
    { href: "#nurse", who: "간호사라면", fact: calm > 0 ? `나이트 없는 공고 ${calm.toLocaleString("ko-KR")}건` : "이직과 보수교육" },
  ];

  return (
    <div className={styles.page}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(getWebsiteStructuredData()) }} />
      <HomeHero roles={roles} roster={eventMarket && getHomeRoster({ events, jobs, programs }, now)}
        sentence={describeHome({ jobs: jobs.length, events: applicable.length, programs: programs.length }, now)} />
      <StudentSection events={events} programs={programs} now={now} />
      <NewcomerSection jobs={jobs} now={now} />
      <NurseSection events={events} jobs={jobs} now={now} />
      <RegionMap jobs={jobs} programs={programs} />
      <HomeApp event={forStudents.find(({ recruitmentEndAt }) => recruitmentEndAt != null) ?? null} />
      <HomeQuestions />
    </div>
  );
}
