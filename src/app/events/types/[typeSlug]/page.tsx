import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { cache } from "react";
import { ArrowRight, ChevronRight } from "lucide-react";
import EventCard from "@/src/components/ui/EventCard";
import EventTypeSubscribeButton from "@/src/components/events/EventTypeSubscribeButton";
import eventStyles from "@/src/components/ui/event-item.module.css";
import { fetchEvents } from "@/src/lib/api/events";
import { getEventTypeCatalog } from "@/src/lib/api/event-types";
import { getEventsHref } from "@/src/lib/event-query";
import { eventTypeHeading, eventTypeHref, parseEventTypeSlug } from "@/src/lib/event-types";
import {
    getEventTypeCanonicalUrl,
    getEventTypeMetadataDescription,
    getEventTypePageStructuredData,
    getEventTypePageTitle,
} from "@/src/lib/event-type-seo";
import type { Event } from "@/src/lib/schemas/event";
import { getPageMetadata, serializeJsonLd } from "@/src/lib/seo";

type Props = { params: Promise<{ typeSlug: string }> };

const ACTIVE_LIMIT = 24;
const FINISHED_LIMIT = 8;
// Fewer open events than this, and the page also shows recently finished ones.
const FINISHED_SHOWN_BELOW = 4;

// Shared by the page and its metadata within one request.
const loadEventTypePage = cache(async (slug: string) => {
    const parsed = parseEventTypeSlug(slug);
    if (!parsed) notFound();
    if (!parsed.canonical) permanentRedirect(eventTypeHref(parsed.code));
    const catalog = await getEventTypeCatalog();
    const type = catalog.types.find((item) => item.code === parsed.code);
    if (!type) {
        if (catalog.live) notFound();
        // DuIt's list could not be read: a newer type is not a missing page.
        throw new Error("행사 유형 정보를 불러오지 못했어요.");
    }
    const [active, finished] = await Promise.all([
        fetchEvents({ statusGroup: "ACTIVE", types: [type.code], size: ACTIVE_LIMIT }),
        fetchEvents({ statusGroup: "FINISHED", types: [type.code], size: FINISHED_LIMIT }).catch(() => null),
    ]);
    return {
        type,
        others: catalog.types.filter((item) => item.code !== type.code),
        active: active.content,
        hasMoreActive: active.pageInfo.hasNext,
        finished: finished?.content ?? [],
    };
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
    const page = await loadEventTypePage((await params).typeSlug);
    return getPageMetadata({
        title: getEventTypePageTitle(page.type),
        description: getEventTypeMetadataDescription(page.type),
        url: getEventTypeCanonicalUrl(page.type.code),
        // A type without any event yet has nothing to find; keep it out of search until it does.
        index: page.active.length + page.finished.length > 0,
    });
}

export default async function EventTypePage({ params }: Props) {
    const { type, others, active, hasMoreActive, finished } = await loadEventTypePage((await params).typeSlug);
    const heading = eventTypeHeading(type);
    const subject = type.code === "ETC" ? `${type.name} 행사` : type.name;
    const referenceDate = new Date().toISOString();
    const listHref = getEventsHref({ field: "CREATED_AT", hostId: null, searchKeyword: "", statusGroup: "ACTIVE", types: [type.code] }, null);
    const finishedHref = getEventsHref({ field: "CREATED_AT", hostId: null, searchKeyword: "", statusGroup: "FINISHED", types: [type.code] }, null);
    const showFinished = active.length < FINISHED_SHOWN_BELOW && finished.length > 0;

    return (
        <div className={eventStyles.page}>
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(getEventTypePageStructuredData(type, active)) }} />
            <nav aria-label="현재 위치" className="mb-6 text-sm text-muted-foreground">
                <ol className="flex flex-wrap items-center gap-1">
                    <li><Link href="/" prefetch={false} className="rounded hover:text-foreground focus-visible:outline-2 focus-visible:outline-brand">듀잇</Link></li>
                    <li aria-hidden="true"><ChevronRight size={14} /></li>
                    <li><Link href="/events" prefetch={false} className="rounded hover:text-foreground focus-visible:outline-2 focus-visible:outline-brand">대외활동·행사</Link></li>
                    <li aria-hidden="true"><ChevronRight size={14} /></li>
                    <li aria-current="page" className="font-semibold text-foreground">{type.name}</li>
                </ol>
            </nav>

            <header className="flex flex-col gap-3 border-b border-border pb-8 sm:pb-10">
                <p className="text-sm font-semibold text-brand">행사 유형</p>
                <h1 className="text-balance text-[26px] font-bold leading-snug tracking-tight text-foreground sm:text-4xl sm:leading-snug">{heading}</h1>
                {type.description && <p className="max-w-3xl break-keep text-sm leading-7 text-muted-foreground sm:text-base">{type.description}</p>}
                <div className="mt-3 flex flex-wrap items-center gap-2">
                    <EventTypeSubscribeButton code={type.code} name={type.name} returnTo={eventTypeHref(type.code)} />
                    <Link href={listHref} prefetch={false}
                        className="inline-flex h-10 items-center gap-1 rounded-full px-3 text-sm font-semibold text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-brand">
                        조건을 더해 찾기<ArrowRight size={16} aria-hidden />
                    </Link>
                </div>
            </header>

            <section aria-labelledby="event-type-active-title" className="mt-10">
                <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
                    <h2 id="event-type-active-title" className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">모집 중인 {subject}</h2>
                    {hasMoreActive && (
                        <Link href={listHref} prefetch={false} className="inline-flex items-center gap-1 py-2 text-sm font-semibold text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-brand">
                            전체 보기<ArrowRight size={16} aria-hidden />
                        </Link>
                    )}
                </div>
                {active.length > 0
                    ? <EventGrid events={active} referenceDate={referenceDate} eager />
                    : <p className="rounded-2xl border border-dashed border-border px-5 py-10 text-center text-sm leading-6 text-muted-foreground">
                        지금은 모집 중인 행사가 없어요. 새 행사가 올라오면 알림으로 받아 보세요.
                    </p>}
            </section>

            {showFinished && (
                <section aria-labelledby="event-type-finished-title" className="mt-14">
                    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
                        <h2 id="event-type-finished-title" className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">최근 마친 {subject}</h2>
                        <Link href={finishedHref} prefetch={false} className="inline-flex items-center gap-1 py-2 text-sm font-semibold text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-brand">
                            지난 행사 보기<ArrowRight size={16} aria-hidden />
                        </Link>
                    </div>
                    <EventGrid events={finished} referenceDate={referenceDate} />
                </section>
            )}

            {others.length > 0 && (
                <nav aria-labelledby="event-type-others-title" className="mt-16 border-t border-border pt-8">
                    <h2 id="event-type-others-title" className="text-base font-bold text-foreground">다른 행사 유형</h2>
                    <ul className="mt-4 flex flex-wrap gap-2">
                        {others.map((other) => (
                            <li key={other.code}>
                                <Link href={eventTypeHref(other.code)} prefetch={false}
                                    className="inline-flex h-9 items-center rounded-full border border-border px-3.5 text-sm font-medium text-foreground transition hover:border-brand hover:text-brand focus-visible:outline-2 focus-visible:outline-brand focus-visible:outline-offset-2">
                                    {other.name}
                                </Link>
                            </li>
                        ))}
                    </ul>
                </nav>
            )}
        </div>
    );
}

function EventGrid({ events, referenceDate, eager = false }: { events: readonly Event[]; referenceDate: string; eager?: boolean }) {
    return (
        <ul className={eventStyles.grid}>
            {events.map((event, index) => (
                <li key={event.id} className="h-full">
                    <EventCard event={event} referenceDate={referenceDate} eager={eager && index < 4} priority={eager && index === 0} />
                </li>
            ))}
        </ul>
    );
}
