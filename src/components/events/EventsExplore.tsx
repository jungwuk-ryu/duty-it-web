import { ArrowRight } from "lucide-react";
import Link from "next/link";
import Breadcrumbs from "@/src/components/ui/Breadcrumbs";
import { Disclosure } from "@/src/components/ui/Disclosure";
import { ChipNav, ListTitle } from "@/src/components/ui/Landing";
import styles from "@/src/components/ui/landing.module.css";
import type { EventMarket } from "@/src/lib/api/event-market";
import { getEventAgenda, openEvents, sortEvents, summarizeEvents } from "@/src/lib/event-landing";
import { compactEventTypeName, eventTypeHref, type EventTypeInfo } from "@/src/lib/event-types";
import { onePerSource } from "@/src/lib/home";
import { firstSentence } from "@/src/lib/landing";
import { EVENTS_BREADCRUMBS, EVENTS_PAGE_HEADING } from "@/src/lib/list-seo";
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
        <p className={styles.status}>
          {open && <span>신청 가능 <strong>{open.length.toLocaleString("ko-KR")}개</strong></span>}
          <Link href="/#roster">내 근무표로 찾기<ArrowRight size={16} aria-hidden /></Link>
        </p>
      </header>
      <EventsSearchForm types={types.map(({ code, name }) => ({ value: code, label: name }))} />
      <div className={styles.browse}>
        <ChipNav name="유형별 대외활동·행사" options={kinds.filter(({ count }) => count !== 0).map(({ code, name, count }) => ({ label: compactEventTypeName(name), href: eventTypeHref(code), count }))} />
      </div>

      {closing && closing.length > 0 && (
        <Part id="closing" title="마감 임박" more="/events?field=RECRUITMENT_DEADLINE">
          <EventGrid events={closing} now={now} isFirst />
        </Part>
      )}
      <Part id="newest" title="새로 올라온 행사" more="/events?view=list">
        {newest.length > 0
          ? <EventGrid events={newest.slice(0, NEWEST)} now={now} />
          : <p className={styles.intro}>새로 올라온 행사가 없어요.</p>}
      </Part>
      {open && open.length > 0 && (
        <Part id="agenda" title="월별 일정" count={`${open.length.toLocaleString("ko-KR")}개`} readAt={market?.readAt}><EventAgenda groups={getEventAgenda(open, now)} now={now} /></Part>
      )}
      <div className={explore.part}>
        <Disclosure title="유형별 설명">
          <dl className={explore.kinds}>
            {kinds.map(({ code, name, description, count }) => (
              <div key={code}>
                <dt><Link href={eventTypeHref(code)} prefetch={false}>{name}</Link>{count != null && <span>{count}개</span>}</dt>
                {description && <dd>{firstSentence(description)}</dd>}
              </div>
            ))}
          </dl>
        </Disclosure>
      </div>
    </div>
  );
}

function Part({ id, title, count, readAt, more, children }: { id: string; title: string; count?: string; readAt?: Date; more?: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={`${id}-title`} className={explore.part}>
      <div className={styles.toolbar}>
        <ListTitle id={`${id}-title`} title={title} count={count} readAt={readAt} />
        {more && <Link href={more} prefetch={false} className={explore.all}>모두 보기<span className="sr-only">: {title}</span><ArrowRight size={16} aria-hidden /></Link>}
      </div>
      {children}
    </section>
  );
}
