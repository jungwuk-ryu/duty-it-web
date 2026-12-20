import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { compactEventTypeName, eventTypeHref, type EventTypeOption } from "@/src/lib/event-types";

// Featured types with their own short invitation; every other type DuIt lists
// follows as a plain link, so a type DuIt adds appears here without a release.
const FEATURED = [
    { code: "VOLUNTEER", description: "현장에서 함께하는 간호 활동" },
    { code: "SUPPORTERS", description: "간호의 가치를 알리는 경험" },
    { code: "CONFERENCE", description: "새로운 지식을 나누는 자리" },
    { code: "CONTINUING_EDUCATION", description: "실무 역량을 채우는 시간" },
] as const;

export default function EventCategoryExplore({ types }: { types: readonly EventTypeOption[] }) {
    const byCode = new Map(types.map((type) => [type.code, type]));
    const featured = FEATURED.flatMap((item) => {
        const type = byCode.get(item.code);
        return type ? [{ ...type, description: item.description }] : [];
    });
    const featuredCodes = new Set(featured.map((type) => type.code));
    const others = types.filter((type) => !featuredCodes.has(type.code));

    return (
        <section id="category-explore" aria-labelledby="event-category-explore-title">
            <header>
                <h2 id="event-category-explore-title" className="text-2xl font-bold tracking-tight text-foreground sm:text-[28px]">관심 분야별로 둘러보기</h2>
                <p className="mt-2 text-sm leading-7 text-muted-foreground">내게 맞는 간호 활동과 다음 기회를 찾아보세요.</p>
            </header>
            {featured.length > 0 && (
                <ul className="mt-5 grid grid-cols-2 gap-x-5 border-t border-border lg:grid-cols-4 lg:gap-x-8">
                    {featured.map((type) => (
                        <li key={type.code} className="min-w-0 border-b border-border">
                            <Link href={eventTypeHref(type.code)} prefetch={false}
                                className="group block py-5 focus-visible:outline-2 focus-visible:outline-brand focus-visible:outline-offset-4">
                                <span className="flex items-center justify-between gap-2 text-base font-bold text-foreground group-hover:text-brand">
                                    {compactEventTypeName(type.name)}<ArrowUpRight size={17} aria-hidden />
                                </span>
                                <span className="mt-2 block text-xs leading-6 text-muted-foreground sm:text-sm">{type.description}</span>
                            </Link>
                        </li>
                    ))}
                </ul>
            )}
            {others.length > 0 && (
                <nav aria-label="다른 행사 유형" className="mt-5">
                    <ul className="flex flex-wrap gap-2">
                        {others.map((type) => (
                            <li key={type.code}>
                                <Link href={eventTypeHref(type.code)} prefetch={false}
                                    className="inline-flex h-9 items-center rounded-full border border-border px-3.5 text-sm font-medium text-foreground transition hover:border-brand hover:text-brand focus-visible:outline-2 focus-visible:outline-brand focus-visible:outline-offset-2">
                                    {type.name}
                                </Link>
                            </li>
                        ))}
                    </ul>
                </nav>
            )}
        </section>
    );
}
