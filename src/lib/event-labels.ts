import type { EventStatusGroup } from "@/src/lib/schemas/event-status";

export const EventStatusGroupLabel: Record<EventStatusGroup, string> = {
    PENDING: "승인 대기",
    ACTIVE: "예정/진행",
    FINISHED: "종료",
};
