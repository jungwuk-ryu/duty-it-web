import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect, redirect } from "next/navigation";
import { cache } from "react";
import { EventGrid } from "@/src/components/events/EventGrid";
import EventTypeSubscribeButton from "@/src/components/events/EventTypeSubscribeButton";
import explore from "@/src/components/events/events-explore.module.css";
import { Landing, LinkCounts } from "@/src/components/ui/Landing";
import styles from "@/src/components/ui/landing.module.css";
import { getEventMarketSoon } from "@/src/lib/api/event-market";
import { getEventTypeCatalog } from "@/src/lib/api/event-types";
import { fetchEvents } from "@/src/lib/api/events";
import { loadShareImage } from "@/src/lib/api/share-card";
import {
  describeEvents, EVENT_SORTS, eventLandingHref, openEvents, readEventLandingQuery, sortEvents, startMonth, summarizeEvents, type EventSort,
} from "@/src/lib/event-landing";
import { getEventsHref } from "@/src/lib/event-query";
import { getEventTypeBreadcrumbs, getEventTypeMetadataDescription, getEventTypePageStructuredData, getEventTypePageTitle } from "@/src/lib/event-type-seo";
import { compactEventTypeName, eventTypeHeading, eventTypeHref, parseEventTypeSlug } from "@/src/lib/event-types";
import { nearMonthText } from "@/src/lib/korean-day";
import { getLandingMetadata, paginate, type LandingSearchParams } from "@/src/lib/landing";
import type { Event } from "@/src/lib/schemas/event";
import { serializeJsonLd } from "@/src/lib/seo";

type Props = { params: Promise<{ typeSlug: string }>; searchParams: Promise<LandingSearchParams> };

/** How many of those that are over a page tells of. */
const PAST_LIMIT = 8;

/** One type with its events, shared by the page and its metadata within one request. */
const load = cache(async (slug: string) => {
  const parsed = parseEventTypeSlug(slug);
  if (!parsed) notFound();
  if (!parsed.canonical) permanentRedirect(eventTypeHref(parsed.code));
  const catalog = await getEventTypeCatalog();
  const type = catalog.types.find(({ code }) => code === parsed.code);
  if (!type) {
    if (catalog.live) notFound();
    // DuIt's list could not be read: a newer type is not a missing page.
    throw new Error("행사 유형 정보를 불러오지 못했어요.");
  }
  const [market, finished] = await Promise.all([
    getEventMarketSoon(),
    fetchEvents({ statusGroup: "FINISHED", types: [type.code], size: PAST_LIMIT }).then(({ content }) => content, () => []),
  ]);
  const now = new Date();
  const events = market?.events.filter(({ eventTypeCode }) => eventTypeCode === type.code)
    ?? (await fetchEvents({ statusGroup: "ACTIVE", types: [type.code], size: 100 })).content;
  const open = openEvents(events, now);
  return {
    type, open, now, readAt: market?.readAt ?? now, summary: summarizeEvents(open, now),
    // Still to come, but no longer taking applications.
    closed: sortEvents(events.filter((event) => !open.includes(event)), "start", now), finished,
    others: catalog.types.filter(({ code }) => code !== type.code)
      .map((other) => ({ ...other, count: market ? openEvents(market.events.filter(({ eventTypeCode }) => eventTypeCode === other.code), now).length : null })),
  };
});

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const [{ type, open, closed, finished, summary, readAt }, asked] = await Promise.all([load((await params).typeSlug), searchParams]);
  const path = eventTypeHref(type.code);
  const query = readEventLandingQuery(asked);
  return getLandingMetadata({
    title: getEventTypePageTitle(type), description: getEventTypeMetadataDescription(type, summary, readAt),
    path, href: eventLandingHref(path, query), page: query.page, image: await loadShareImage(path),
    // A type without any event yet has nothing to find.
    isListed: open.length + closed.length + finished.length > 0,
  });
}

export default async function EventTypePage({ params, searchParams }: Props) {
  const [{ type, open, closed, finished, others, summary, now, readAt }, asked] = await Promise.all([load((await params).typeSlug), searchParams]);
  const path = eventTypeHref(type.code);
  const query = readEventLandingQuery(asked);
  const heading = eventTypeHeading(type);
  const subject = type.code === "ETC" ? "행사" : compactEventTypeName(type.name);
  const matching = query.month ? open.filter((event) => startMonth(event, now) === query.month) : open;
  const page = paginate(sortEvents(matching, query.sort, now), query.page);
  if (!page) redirect(eventLandingHref(path, { ...query, page: 1 }));

  const months = [...Map.groupBy(open.flatMap((event) => startMonth(event, now) ?? []), (month) => month)].sort(([a], [b]) => a.localeCompare(b));
  const listHref = getEventsHref({ field: "CREATED_AT", hostId: null, searchKeyword: "", statusGroup: "ACTIVE", types: [type.code] }, null);
  const finishedHref = getEventsHref({ field: "CREATED_AT", hostId: null, searchKeyword: "", statusGroup: "FINISHED", types: [type.code] }, null);
  const past: Event[] = [...closed, ...finished].slice(0, PAST_LIMIT);

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(getEventTypePageStructuredData({
        type, page: page.items, total: open.length, description: getEventTypeMetadataDescription(type, summary, readAt), readAt,
      })) }} />
      <Landing breadcrumbs={getEventTypeBreadcrumbs(type)} heading={heading} intro={type.description || undefined} sentences={describeEvents(heading, summary, readAt)}
        before={
          <div className={explore.actions}>
            <EventTypeSubscribeButton code={type.code} name={compactEventTypeName(type.name)} returnTo={path} />
            <Link href={listHref} prefetch={false} className={explore.all}>검색어나 주최로 찾기<ArrowRight size={16} aria-hidden /></Link>
          </div>
        }
        list={{
          title: query.month ? `${nearMonthText(query.month, now)}에 시작하는 ${subject}` : `신청할 수 있는 ${subject}`, total: matching.length, unit: "개",
          sorts: (Object.entries(EVENT_SORTS) as [EventSort, string][]).map(([sort, label]) => ({ label, href: eventLandingHref(path, { ...query, sort, page: 1 }), isCurrent: query.sort === sort })),
          filters: [{
            label: "시기",
            options: months.map(([month, { length }]) => ({
              label: nearMonthText(month, now), count: length, isCurrent: month === query.month,
              href: eventLandingHref(path, { ...query, page: 1, month: month === query.month ? null : month }),
            })),
          }],
          grid: <EventGrid events={page.items} now={now} isFirst />,
          empty: query.month
            ? { message: "이 달에 시작하는 행사는 없어요.", label: "모든 시기 보기", href: path }
            : { message: "지금은 신청할 수 있는 행사가 없어요. 새로 올라오면 알림으로 받아 보세요.", label: "다른 대외활동·행사 보기", href: "/events" },
          page: query.page, pages: page.pages, pageHref: (number) => eventLandingHref(path, { ...query, page: number }),
        }}>
        {past.length > 0 && (
          <section aria-labelledby="past-title" className={explore.part}>
            <div className={styles.toolbar}>
              <h2 id="past-title">신청이 끝난 {subject}</h2>
              {finished.length > 0 && <Link href={finishedHref} prefetch={false} className={explore.all}>지난 행사 모두 보기<ArrowRight size={16} aria-hidden /></Link>}
            </div>
            <p className={explore.note}>다음 모집 시기를 짐작해 볼 때 참고하세요.</p>
            <EventGrid events={past} now={now} />
          </section>
        )}
        <LinkCounts id="others-title" title="다른 유형" links={others.filter(({ count }) => count !== 0).map(({ code, name, count }) => ({ label: compactEventTypeName(name), href: eventTypeHref(code), count }))} />
      </Landing>
    </>
  );
}
