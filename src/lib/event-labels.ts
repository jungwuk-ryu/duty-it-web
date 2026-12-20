import type { EventStatus, EventStatusGroup } from "@/src/lib/schemas/event-status";

export const EventStatusLabel: Record<EventStatus, string> = {
    FINISHED: "종료",
    ACTIVE: "진행 중",
    EVENT_WAITING: "시작 대기",
    RECRUITING: "모집 중",
    RECRUITMENT_WAITING: "모집 대기",
    PENDING: "승인 대기",
};

export const EventStatusGroupLabel: Record<EventStatusGroup, string> = {
    PENDING: "승인 대기",
    ACTIVE: "예정/진행",
    FINISHED: "종료",
};
