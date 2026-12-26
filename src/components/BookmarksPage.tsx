"use client";

import { Fragment, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { Bookmark, BriefcaseBusiness, CalendarDays, HandHeart, LoaderCircle, type LucideIcon } from "lucide-react";
import { z } from "zod";
import { checkSession, responseJson, sessionFetch, useAuth } from "@/src/lib/auth/client";
import { BookmarkKindSchema, type BookmarkKind } from "@/src/lib/bookmarks";
import { EventSchema } from "@/src/lib/schemas/event";
import { JobCardSchema } from "@/src/lib/schemas/job-card";
import { VolunteerProgramSchema } from "@/src/lib/schemas/volunteer";
import { JobCard } from "./jobs/JobCard";
import { Button, buttonVariants } from "./ui/button";
import EventCard from "./ui/EventCard";
import eventStyles from "./ui/event-item.module.css";
import postingStyles from "./ui/posting-card.module.css";
import { VolunteerCard } from "./volunteers/VolunteerCard";

const pageOf = <Item extends z.ZodType>(item: Item) => z.object({ content: z.array(item), next: z.string().nullable() });
const EventsPageSchema = pageOf(z.object({ id: z.number(), event: EventSchema.nullable() }));
const JobsPageSchema = pageOf(JobCardSchema);
const VolunteersPageSchema = pageOf(VolunteerProgramSchema);

type Item = { id: number; card: ReactNode };
type Kind = {
    label: string;
    icon: LucideIcon;
    /** Its tab here, and where to find more of it. */
    href: string;
    browse: string;
    /** What stands on top of the list, and in place of an empty one. */
    note?: string;
    none: string;
    grid: string;
    read: (body: unknown, now: Date) => { items: Item[]; next: string | null };
};
const KINDS: Record<BookmarkKind, Kind> = {
    events: {
        label: "행사", icon: CalendarDays, href: "/bookmarks", browse: "/events", none: "아직 저장한 행사가 없어요", grid: eventStyles.grid,
        read(body, now) {
            const { content, next } = EventsPageSchema.parse(body);
            return { next, items: content.map(({ id, event }) => ({ id, card: event ? <EventCard event={event} referenceDate={now.toISOString()} />
                : <div className="rounded-2xl border border-border bg-background p-6 text-sm text-muted-foreground">이 행사는 현재 공개되지 않아 내용을 볼 수 없어요.</div> })) };
        },
    },
    jobs: {
        label: "채용 공고", icon: BriefcaseBusiness, href: "/bookmarks?type=jobs", browse: "/jobs", none: "아직 저장한 채용 공고가 없어요", grid: postingStyles.grid,
        note: "공개가 끝난 공고는 보이지 않아요.",
        read(body) {
            const { content, next } = JobsPageSchema.parse(body);
            return { next, items: content.map((job) => ({ id: job.id, card: <JobCard job={job} heading="h2" /> })) };
        },
    },
    volunteers: {
        label: "봉사활동", icon: HandHeart, href: "/bookmarks?type=volunteers", browse: "/volunteers", none: "아직 저장한 봉사활동이 없어요", grid: postingStyles.grid,
        read(body, now) {
            const { content, next } = VolunteersPageSchema.parse(body);
            return { next, items: content.map((program) => ({ id: program.id, card: <VolunteerCard program={program} now={now} heading="h2" /> })) };
        },
    },
};

export default function BookmarksPage({ kind }: { kind: BookmarkKind }) {
    const auth = useAuth();
    return <div className="mx-auto min-h-[65vh] max-w-6xl break-keep px-5 py-10 sm:px-8 sm:py-14">
        <h1 className="mb-6 text-3xl font-bold tracking-tight text-foreground">내 북마크</h1>
        <nav className="mb-8 flex flex-wrap gap-2 border-b border-border pb-4" aria-label="북마크 분류">
            {BookmarkKindSchema.options.map((option) => {
                const { label, icon: Icon, href } = KINDS[option];
                return <Link key={option} href={href} aria-current={option === kind ? "page" : undefined} className={buttonVariants({ variant: option === kind ? "default" : "outline", className: "gap-2" })}><Icon size={16} aria-hidden />{label}</Link>;
            })}
        </nav>
        {auth.user ? <SavedList key={`${auth.user.id}:${kind}`} kind={kind} />
            : auth.status === "error" ? <div role="alert" className="flex flex-col items-center gap-4 py-16"><p>{auth.message}</p><Button variant="outline" onClick={() => void checkSession()}>다시 시도</Button></div>
                : <div className="flex flex-col items-center gap-4 rounded-2xl border border-border bg-background px-5 py-16 text-center">
                    <Bookmark size={36} className="text-muted-foreground" aria-hidden />
                    <h2 className="text-xl font-bold">로그인하면 북마크를 볼 수 있어요</h2>
                    <Button asChild><Link href={`/login?next=${encodeURIComponent(KINDS[kind].href)}`}>로그인하기</Link></Button>
                </div>}
    </div>;
}

function SavedList({ kind }: { kind: BookmarkKind }) {
    const { label, browse, note, none, grid, read } = KINDS[kind];
    const [now] = useState(() => new Date());
    const [items, setItems] = useState<Item[]>([]);
    const [next, setNext] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const controller = useRef<AbortController | null>(null);
    const retryCursor = useRef<string | null>(null);

    const load = useCallback(async (cursor: string | null = null) => {
        controller.current?.abort();
        const current = new AbortController();
        controller.current = current;
        retryCursor.current = cursor;
        try {
            const query = new URLSearchParams({ kind });
            if (cursor !== null) query.set("cursor", cursor);
            const body = await responseJson(await sessionFetch(`/api/bookmarks?${query}`, { signal: current.signal }));
            const added = read(body, now);
            if (current.signal.aborted) return;
            setItems((previous) => cursor === null ? added.items : Array.from(new Map([...previous, ...added.items].map((item) => [item.id, item])).values()));
            setNext(added.next);
        } catch {
            if (!current.signal.aborted) setError("북마크 목록을 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요.");
        } finally { if (!current.signal.aborted) setLoading(false); }
    }, [kind, now, read]);

    const reload = useCallback((cursor: string | null = null) => {
        setLoading(true); setError(null);
        void load(cursor);
    }, [load]);

    useEffect(() => {
        // This fetch only updates React state after its asynchronous response settles.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        void load();
        const changed = (event: globalThis.Event) => {
            if ((event as CustomEvent<{ kind: BookmarkKind }>).detail.kind === kind) reload();
        };
        const resume = () => { if (document.visibilityState === "visible") reload(); };
        const storage = (event: StorageEvent) => { if (event.key === "duit-bookmark-change") resume(); };
        window.addEventListener("duit-bookmark-change", changed);
        window.addEventListener("focus", resume); window.addEventListener("online", resume); window.addEventListener("storage", storage);
        return () => {
            controller.current?.abort(); window.removeEventListener("duit-bookmark-change", changed);
            window.removeEventListener("focus", resume); window.removeEventListener("online", resume); window.removeEventListener("storage", storage);
        };
    }, [kind, load, reload]);

    return <section aria-label={`저장한 ${label}`} aria-busy={loading}>
        {note && items.length > 0 && <p className="mb-5 text-sm text-muted-foreground">{note}</p>}
        {items.length > 0 && <div className={grid}>{items.map(({ id, card }) => <Fragment key={id}>{card}</Fragment>)}</div>}
        {error && <div className="mt-6 flex flex-col items-center gap-3" role="alert"><p className="text-sm text-destructive">{error}</p><Button variant="outline" onClick={() => reload(retryCursor.current)}>다시 시도</Button></div>}
        {loading && <Loading />}
        {!loading && !error && items.length === 0 && <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-border bg-background px-5 py-16 text-center">
            <Bookmark size={36} className="text-muted-foreground" aria-hidden />
            <h2 className="text-xl font-bold">{none}</h2>
            <Button asChild variant="outline"><Link href={browse}>{label} 둘러보기</Link></Button>
        </div>}
        {!error && next !== null && <div className="mt-8 flex justify-center"><Button variant="outline" disabled={loading} onClick={() => reload(next)}>더 보기</Button></div>}
    </section>;
}

function Loading() { return <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground" role="status"><LoaderCircle size={18} className="animate-spin motion-reduce:animate-none" aria-hidden />불러오는 중이에요</div>; }
