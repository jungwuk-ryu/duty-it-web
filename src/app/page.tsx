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
import { FEEDS } from "@/src/lib/feed";
import { eventsForStudents, getHomeRoster, isWithoutNights } from "@/src/lib/home";
import { openJobs } from "@/src/lib/job-market";
import { findJobType } from "@/src/lib/job-types";
import { getPageMetadata, serializeJsonLd, SITE_DESCRIPTION, SITE_ORIGIN, SITE_TITLE } from "@/src/lib/seo";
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

  const applicable = events.filter((event) => getEventStanding(event, now).isOpen !== false).length;
  const forStudents = eventsForStudents(events, now);
  const graduating = jobs.filter(findJobType("graduating")!.matches).length;
  const calm = jobs.filter(isWithoutNights).length;
  const roles: HomeRole[] = [
    { href: "#student", who: "간호대학생", fact: forStudents.length > 0 ? `대외활동 ${forStudents.length}개` : "대외활동·봉사" },
    { href: "#newcomer", who: "예비간호사", fact: graduating > 0 ? `졸업예정자 공고 ${graduating}건` : "신규 채용" },
    { href: "#nurse", who: "간호사", fact: calm > 0 ? `나이트 없는 공고 ${calm.toLocaleString("ko-KR")}건` : "채용·교육" },
  ];

  return (
    <div className={styles.page}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(getWebsiteStructuredData()) }} />
      <HomeHero roles={roles} roster={eventMarket && getHomeRoster({ events, jobs, programs }, now)}
        counts={{ jobs: jobs.length, events: applicable, volunteers: programs.length }} />
      <StudentSection events={events} programs={programs} now={now} />
      <NewcomerSection jobs={jobs} now={now} />
      <NurseSection events={events} jobs={jobs} now={now} />
      <RegionMap jobs={jobs} programs={programs} />
      <HomeApp event={forStudents.find(({ recruitmentEndAt }) => recruitmentEndAt != null) ?? null} />
      <HomeQuestions />
    </div>
  );
}
