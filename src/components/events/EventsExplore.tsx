import { ArrowRight } from "lucide-react";
import Link from "next/link";
import Breadcrumbs from "@/src/components/ui/Breadcrumbs";
import { ChipNav } from "@/src/components/ui/Landing";
import styles from "@/src/components/ui/landing.module.css";
import type { EventMarket } from "@/src/lib/api/event-market";
import { describeEvents, getEventAgenda, openEvents, sortEvents, summarizeEvents } from "@/src/lib/event-landing";
import { compactEventTypeName, eventTypeHref, type EventTypeInfo } from "@/src/lib/event-types";
import { onePerSource } from "@/src/lib/home";
import { EVENTS_BREADCRUMBS, EVENTS_PAGE_DESCRIPTION, EVENTS_PAGE_HEADING } from "@/src/lib/list-seo";
import type { Event } from "@/src/lib/schemas/event";
import { EventAgenda } from "./EventAgenda";
import { EventGrid } from "./EventGrid";
import { EventsSearchForm } from "./EventsSearchForm";
import explore from "./events-explore.module.css";

const CLOSING = 8;
const NEWEST = 4;

/** What there is to take part in: what closes first, what is new, every date by month, and what each kind is. */
export function EventsExplore({ market, newest, types, now }: {
  /** Null while the events are still being read. */
  market: EventMarket | null;
  newest: readonly Event[];
  types: readonly EventTypeInfo[];
  now: Date;
}) {
  const open = market && openEvents(market.events, now);
  const closing = open && onePerSource(sortEvents(open, "deadline", now).slice(0, summarizeEvents(open, now).dated), ({ host }) => host.id, CLOSING);
  const kinds = types
    .map((type) => ({ ...type, count: open?.filter(({ eventTypeCode }) => eventTypeCode === type.code).length }))
    .sort((a, b) => (b.count ?? 0) - (a.count ?? 0) || a.displayOrder - b.displayOrder);

  return (
    <div className={styles.page}>
      <Breadcrumbs items={EVENTS_BREADCRUMBS} />
      <header className={styles.header}>
        <h1 id="events-heading">{EVENTS_PAGE_HEADING}</h1>
        <p className={styles.answer}>
          {open && market ? describeEvents("대외활동·행사", summarizeEvents(open, now), market.readAt).join(" ") : EVENTS_PAGE_DESCRIPTION}{" "}
          <Link href="/#roster" className={styles.more}>내 근무표에 맞는 행사 찾기</Link>
        </p>
      </header>
      <EventsSearchForm types={types.map(({ code, name }) => ({ value: code, label: name }))} />
      <div className={styles.browse}>
        <ChipNav label="유형" name="유형별 대외활동·행사" options={kinds.filter(({ count }) => count !== 0).map(({ code, name, count }) => ({ label: compactEventTypeName(name), href: eventTypeHref(code), count }))} />
      </div>

      {closing && closing.length > 0 && (
        <Part id="closing" title="신청 마감이 가까운 활동" more={{ label: "마감순으로 모두 보기", href: "/events?field=RECRUITMENT_DEADLINE" }}>
          <EventGrid events={closing} now={now} isFirst />
        </Part>
      )}
      <Part id="newest" title="새로 올라온 대외활동·행사" more={{ label: "최신순으로 모두 보기", href: "/events?view=list" }}>
        {newest.length > 0
          ? <EventGrid events={newest.slice(0, NEWEST)} now={now} />
          : <p className={styles.intro}>새로운 행사를 준비하고 있어요. 관심 유형에서 더 많은 행사를 찾아보세요.</p>}
      </Part>
      {open && open.length > 0 && (
        <Part id="agenda" title="월별 대외활동·행사 일정"><EventAgenda groups={getEventAgenda(open, now)} now={now} /></Part>
      )}
      <Part id="kinds" title="간호대학생과 간호사는 어떤 활동에 참여할 수 있나요?">
        <dl className={explore.kinds}>
          {kinds.map(({ code, name, description, count }) => (
            <div key={code}>
              <dt><Link href={eventTypeHref(code)} prefetch={false}>{name}</Link>{count != null && <span>{count > 0 ? `신청 가능 ${count}개` : "지금은 없음"}</span>}</dt>
              {description && <dd>{description}</dd>}
            </div>
          ))}
        </dl>
      </Part>
    </div>
  );
}

function Part({ id, title, more, children }: { id: string; title: string; more?: { label: string; href: string }; children: React.ReactNode }) {
  return (
    <section aria-labelledby={`${id}-title`} className={explore.part}>
      <div className={styles.toolbar}>
        <h2 id={`${id}-title`}>{title}</h2>
        {more && <Link href={more.href} prefetch={false} className={explore.all}>{more.label}<ArrowRight size={16} aria-hidden /></Link>}
      </div>
      {children}
    </section>
  );
}
