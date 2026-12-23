import Link from "next/link";
import { eventTypeHref } from "@/src/lib/event-types";
import type { Event } from "@/src/lib/schemas/event";
import { cn } from "@/src/lib/utils";

type Props = {
    event: Pick<Event, "eventType" | "eventTypeCode" | "eventTypeName">;
    // Links the tag to the type's page.
    linked?: boolean;
};

// DuIt's name for the type. A type DuIt added later takes the color of the
// original type it stands in for (`eventType`).
export default function CategoryTag({ event, linked = false }: Props) {
    const className = cn(
        "inline-flex h-8 max-w-full shrink-0 items-center whitespace-nowrap rounded-full px-2.5 text-xs font-semibold",
        eventTypeColors(event.eventType),
    );
    if (!linked) return <span className={className}><span className="truncate">{event.eventTypeName}</span></span>;
    return (
        <Link href={eventTypeHref(event.eventTypeCode)} prefetch={false} title={`${event.eventTypeName} 행사 모아보기`}
            className={cn(className, "transition hover:brightness-95 focus-visible:outline-2 focus-visible:outline-brand focus-visible:outline-offset-2")}>
            <span className="truncate">{event.eventTypeName}</span>
        </Link>
    );
}

/** The tint and ink of a type, by the original type it is or stands in for. */
export function eventTypeColors(eventType: string): string {
    return CATEGORY_STYLE[eventType] ?? NEUTRAL_STYLE;
}

const NEUTRAL_STYLE = "bg-muted text-foreground";
const CATEGORY_STYLE: Readonly<Record<string, string>> = {
    CONFERENCE: "bg-category-conference/10 text-category-conference",
    SEMINAR: "bg-category-seminar/10 text-category-seminar",
    WORKSHOP: "bg-category-workshop/10 text-category-workshop",
    WEBINAR: "bg-category-webinar/10 text-category-webinar",
    CONTEST: "bg-category-contest/10 text-category-contest",
    CONTINUING_EDUCATION: "bg-category-continuing/10 text-category-continuing",
    EDUCATION: "bg-category-education/10 text-category-education",
    VOLUNTEER: "bg-category-volunteer/10 text-category-volunteer",
    TRAINING: "bg-category-training/10 text-category-training",
    SUPPORTERS: "bg-category-supporters/10 text-category-supporters",
    ETC: NEUTRAL_STYLE,
};
