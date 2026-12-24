import { ArrowRight, ArrowUpRight, Bell, CalendarX2, Flag } from "lucide-react";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { BookmarkIconButton } from "@/src/components/ui/bookmark-icon-button";
import Breadcrumbs from "@/src/components/ui/Breadcrumbs";
import { CalendarButton } from "@/src/components/ui/calendar-button";
import detail from "@/src/components/ui/detail.module.css";
import { Section } from "@/src/components/ui/DetailParts";
import { ShareButton } from "@/src/components/ui/share-button";
import type { EventContent, EventContentSoon } from "@/src/lib/api/event-content";
import { getEventAppLinks, type AppPlatform } from "@/src/lib/event-app-links";
import { getEventCalendarEntries } from "@/src/lib/event-calendar";
import { getHostEventsHref } from "@/src/lib/event-query";
import { getEventStanding } from "@/src/lib/event-schedule";
import { getEventBreadcrumbs } from "@/src/lib/event-seo";
import { eventTypeHref } from "@/src/lib/event-types";
import { REPORT_PATH } from "@/src/lib/legal";
import type { Event } from "@/src/lib/schemas/event";
import { uploadUrl } from "@/src/lib/upload";
import { withUtmSource } from "@/src/lib/url";
import EventAppLink from "./EventAppLink";
import { EventPlan } from "./EventPlan";
import EventPoster from "./EventPoster";
import { EventShifts } from "./EventShifts";
import { EventQuestions, EventSummary } from "./EventSummary";
import { EventViews } from "./EventViews";
import { HostAvatar } from "./HostAvatar";
import styles from "./event-detail.module.css";

type Props = {
  event: Event;
  content: EventContentSoon;
  now: Date;
  platform: AppPlatform;
  /** A page of its own, or a panel over the list it was opened from. */
  variant?: "page" | "panel";
  children?: ReactNode;
};

/** Everything about one event: when it is and until when to apply, what it is, and whether it fits around work. */
export default function EventDetail({ event, content, now, platform, variant = "page", children }: Props) {
  const isPanel = variant === "panel";
  const level = isPanel ? 3 : 2;
  const { id, title, hosts, uri } = event;
  const poster = uploadUrl(event.thumbnail);
  const standing = getEventStanding(event, now);
  // Nobody can apply any more, unlike an event that does not take anyone yet.
  const isClosed = standing.isOpen === false && event.eventStatus !== "RECRUITMENT_WAITING";
  const isOver = event.eventStatus === "FINISHED";
  const entries = isOver ? [] : getEventCalendarEntries(event, now);
  const reminders = entries.map(({ name }) => name === "행사" ? "행사 시작" : "모집 마감").join("과 ");
  const { webUrl, universalUrl } = getEventAppLinks(id);

  const bookmark = <BookmarkIconButton kind="events" itemId={id} title={title} initialSaved={event.isBookmarked} className={detail.bookmark} />;
  const tools = (
    <div className={`${detail.tools} ${isPanel ? styles.panelTools : ""}`}>
      {entries.length > 0 && <CalendarButton entries={entries} label="일정 저장" filename={title} className={detail.tool} />}
      <ShareButton title={title} url={webUrl} sheetUrl={universalUrl} className={detail.tool} />
    </div>
  );
  const cta = (
    <a href={withUtmSource(uri)} target="_blank" rel="noopener noreferrer" className={`${detail.apply} ${standing.isOpen === false ? styles.quiet : ""}`}>
      {standing.isOpen ? "주최 페이지에서 신청하기" : "주최 페이지에서 확인하기"}<ArrowUpRight size={18} aria-hidden /><span className="sr-only"> (새 탭)</span>
    </a>
  );
  const Title = isPanel ? "h2" : "h1";

  const main = (
    <>
      <header className={detail.hero}>
        <div className={styles.heroTop}>
          <div className={detail.employer}>
            <HostAvatar host={hosts[0]} />
            <p>
              <strong><Link href={getHostEventsHref(hosts[0].id)} prefetch={false}>{hosts.map(({ name }) => name).join(" · ")}</Link></strong>
              <span><Link href={eventTypeHref(event.eventTypeCode)} prefetch={false}>{event.eventTypeName}</Link></span>
            </p>
          </div>
          {poster && !isPanel && <EventPoster src={poster} title={title} className={styles.thumb} sizes="88px" />}
        </div>
        <Title id={`event-title-${id}`} className={styles.title}>{title}</Title>
        {isOver ? <Finished event={event} /> : tools}
      </header>

      <EventPlan event={event} isClosed={isClosed} now={now} />
      <EventAppLink eventId={id} platform={platform} />

      <div className={`${detail.sheet} ${isPanel ? styles.panelSheet : ""}`}>
        <WithContent content={content}>{(summary) => <EventSummary content={summary} sourceUrl={uri} level={level} />}</WithContent>
        {!isOver && <EventShifts event={event} now={now} level={level} />}
        {!isOver && <WithContent content={content}>{(summary) => <EventQuestions event={event} content={summary} isClosed={isClosed} level={level} />}</WithContent>}
        <Section id="host" label="주최" headline={hosts.map(({ name }) => name).join(" · ")} level={level}>
          <ul className={styles.hosts}>
            {hosts.map((host) => (
              <li key={host.id}>
                {hosts.length > 1 && <strong>{host.name}</strong>}
                <Link href={getHostEventsHref(host.id)} prefetch={false}>올린 행사 모두 보기<ArrowRight size={16} aria-hidden /></Link>
                <Link href={`/notifications?tab=subscriptions&hostId=${host.id}`} prefetch={false}><Bell size={16} aria-hidden />새 행사 알림 받기</Link>
              </li>
            ))}
          </ul>
        </Section>
      </div>

      <footer className={detail.credits}>
        <p>행사 정보는 주최 측 안내를 바탕으로 해요. 일정이나 조건이 바뀔 수 있으니 신청하기 전에 주최 페이지에서 확인해 주세요.</p>
        <p className={styles.views}><EventViews eventId={id} count={event.viewCount} /><Link href={`${REPORT_PATH}?eventId=${id}`} prefetch={false}><Flag size={13} aria-hidden />권리침해 신고</Link></p>
      </footer>
    </>
  );

  if (isPanel) {
    return (
      <article className={styles.panelDetail} aria-labelledby={`event-title-${id}`}>
        <div className={styles.panelScroll}>
          {poster && <EventPoster src={poster} title={title} className={styles.cover} sizes="(min-width: 641px) 544px, 100vw" heroTarget={id} />}
          {main}
        </div>
        <div className={styles.panelActions}>{bookmark}{cta}</div>
      </article>
    );
  }
  return (
    <div className={detail.page}>
      <Breadcrumbs items={getEventBreadcrumbs(event)} />
      <div className={detail.layout}>
        <article className={detail.main}>{main}</article>
        <aside className={detail.side} aria-label="신청과 저장">
          <div className={detail.card}>
            <p className={detail.cardDeadline}>
              <strong data-counting={standing.isCounting}>{standing.label}</strong>
              {standing.detail && <span>{standing.detail}</span>}
            </p>
            {cta}
            <div className={detail.cardTools}>{bookmark}{tools}</div>
            {reminders && <p className={styles.reminder}>저장해 두면 {reminders}을 듀잇 앱에서 알려드려요.</p>}
          </div>
          {poster && <EventPoster src={poster} title={title} className={styles.beside} sizes="320px" />}
        </aside>
      </div>
      {children}
      <div className={detail.bar}>{bookmark}{cta}</div>
    </div>
  );
}

/** Renders with the summary, once it is there: in place when it came in time. */
function WithContent({ content, children }: { content: EventContentSoon; children: (summary: EventContent | null) => ReactNode }) {
  if (!content.isLate) return children(content.value);
  return <Suspense fallback={null}><Late content={content.value}>{children}</Late></Suspense>;
}

async function Late({ content, children }: { content: Promise<EventContent | null>; children: (summary: EventContent | null) => ReactNode }) {
  return children(await content);
}

/** Where to look next once it is over. */
function Finished({ event }: { event: Event }) {
  return (
    <div className={detail.closed}>
      <CalendarX2 size={20} aria-hidden />
      <p>끝난 행사예요. 다시 열릴 때가 있어 내용을 남겨 두었어요.</p>
      <Link href={eventTypeHref(event.eventTypeCode)} prefetch={false}>신청할 수 있는 {event.eventTypeName} 보기</Link>
    </div>
  );
}
