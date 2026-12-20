import "server-only";

import { after, connection } from "next/server";
import { cache } from "react";
import { z } from "zod";
import { isEventTypeCode, type EventTypeInfo } from "../event-types";

export type EventTypeCatalog = {
    types: readonly EventTypeInfo[];
    // "duit": DuIt's own list. "builtIn": DuIt's original types, because the
    // DuIt server has no list (one older than the type catalog) or none has
    // been read yet. Only DuIt's own list means DuIt reads exact type filters.
    source: "duit" | "builtIn";
    // false while DuIt cannot be read and the last known list is shown.
    live: boolean;
};

// An anonymous request to a DuIt server without the type list (before its
// release, or after a rollback) gets one of these, and that server's types are
// exactly the original eleven. A 403 is a refused request (a firewall), read
// as an outage.
const NO_TYPE_LIST_STATUSES = new Set([401, 404, 405, 410]);

// DuIt's seed types (duit_server V18): the types of a DuIt server without the
// list, and the fallback until DuIt's list is read.
export const SEED_EVENT_TYPES: readonly EventTypeInfo[] = [
    { code: "CONFERENCE", name: "컨퍼런스/학술대회", displayOrder: 10, description: "학회·협회·대학이 여는 학술대회, 심포지엄, 컨퍼런스, 포럼. 여러 연자의 발표와 학술 교류가 중심이다. 학술대회의 초록·포스터 접수와 우수 발표 시상도 이 유형이다." },
    { code: "SEMINAR", name: "세미나", displayOrder: 20, description: "한 주제를 정해 연자의 강연을 듣고 질의응답하는 짧은 대면 행사. 세미나, 집담회, 특강, 설명회 등이다." },
    { code: "WEBINAR", name: "웨비나", displayOrder: 30, description: "온라인으로만 진행하는 실시간 강연·세미나. 대면과 온라인을 함께 하는 행사는 대면 행사의 유형을 따른다." },
    { code: "WORKSHOP", name: "워크숍", displayOrder: 40, description: "참가자가 직접 실습하거나 토의하며 함께 결과물을 만드는 소규모 참여형 행사." },
    { code: "CONTEST", name: "공모전", displayOrder: 50, description: "작품·논문·아이디어·사례를 공모해 심사하고 시상하는 대회. 학술대회의 초록 접수나 추첨으로 상품을 주는 퀴즈·댓글 이벤트는 공모전이 아니다." },
    { code: "CONTINUING_EDUCATION", name: "보수교육", displayOrder: 60, description: "간호사 면허 신고에 필요한 보수교육 시간(평점)을 인정하는 교육. 공지에 간호사 보수교육 인정이 적혀 있어야 한다. 의사 연수평점처럼 다른 직종의 평점만 주는 교육은 교육 유형이다." },
    { code: "EDUCATION", name: "교육", displayOrder: 70, description: "강의나 실습으로 지식과 술기를 배우는 교육과정·강좌. 주사·술기 교육, 자격 취득 과정, 전문교육과정, 연수강좌처럼 간호사 보수교육 인정이 없는 교육이다." },
    { code: "VOLUNTEER", name: "봉사", displayOrder: 80, description: "의료봉사, 건강 캠페인·행사 지원처럼 자원봉사자를 모집하는 활동." },
    { code: "TRAINING", name: "연수", displayOrder: 90, description: "기관을 방문하거나 머물며 일정 기간 배우는 연수 프로그램. 해외 연수, 기관 방문·교류 프로그램 등이다. 하루이틀 듣는 술기 교육은 교육 유형이다." },
    { code: "SUPPORTERS", name: "서포터즈", displayOrder: 100, description: "기관·기업의 서포터즈, 기자단, 홍보대사 같은 대외활동 참가자 모집." },
    { code: "ETC", name: "기타", displayOrder: 110, description: "다른 유형에 맞지 않는 행사. 퀴즈·댓글 이벤트, 챌린지, 장학생 모집 등이다." },
];

const EventTypeItemSchema = z.object({
    code: z.string().refine(isEventTypeCode),
    name: z.string().trim().min(1).max(30),
    description: z.string().trim().max(300).catch(""),
    displayOrder: z.number().int().catch(Number.MAX_SAFE_INTEGER),
});
// An entry this version cannot read is skipped instead of failing the list.
const EventTypesResponseSchema = z.array(z.unknown()).transform((items) => items.flatMap((item) => {
    const parsed = EventTypeItemSchema.safeParse(item);
    return parsed.success ? [parsed.data] : [];
}));

// DuIt's answer is fresh for as long as DuIt's own max-age. After that pages
// keep showing it while DuIt is asked again with its ETag.
const FRESH_MS = 300_000;
// After a failed read, DuIt is asked again only after this, so an outage does
// not slow pages down.
const RETRY_AFTER_MS = 30_000;
const TIMEOUT_MS = 5_000;

type Answer = { catalog: EventTypeCatalog; etag: string | null; readAt: number };
// This server instance's copy of DuIt's last answer, shared by its requests.
// Next's data cache is not used: it keeps only 200 answers, so after DuIt was
// rolled back to a server without the list it would go on showing the list
// and filtering with codes that server does not read.
let answer: Answer | null = null;
let failedAt: number | null = null;
let reading: Promise<void> | null = null;

export const getEventTypeCatalog = cache(async (): Promise<EventTypeCatalog> => {
    // DuIt's list is request-time data: a route showing it renders per request.
    await connection();
    const apiBase = process.env.API_BASE?.replace(/\/$/, "");
    if (!apiBase) return { ...current(), live: false };
    const now = Date.now();
    const due = (!answer || now - answer.readAt >= FRESH_MS) && (failedAt === null || now - failedAt >= RETRY_AFTER_MS);
    if (due && !reading) {
        const read = readEventTypes(apiBase).finally(() => { reading = null; });
        reading = read;
        // On a serverless instance the read finishes even after the response
        // that started it is sent.
        after(read);
    }
    // Only the first answer is waited for; later reads refresh in the background.
    if (!answer && reading) await reading;
    return current();
});

/**
 * The catalog to check a submitted type against. A code this instance's list
 * lacks may belong to a type DuIt added after the list was read, so DuIt is
 * read again first, at most once per retry interval.
 */
export async function getEventTypeCatalogIncluding(code: unknown): Promise<EventTypeCatalog> {
    const catalog = await getEventTypeCatalog();
    const apiBase = process.env.API_BASE?.replace(/\/$/, "");
    if (!catalog.live || !apiBase || typeof code !== "string" || !isEventTypeCode(code)) return catalog;
    if (catalog.types.some((type) => type.code === code)) return catalog;
    if (!reading && answer && Date.now() - answer.readAt >= RETRY_AFTER_MS) {
        reading = readEventTypes(apiBase).finally(() => { reading = null; });
    }
    if (reading) await reading;
    return current();
}

function current(): EventTypeCatalog {
    if (!answer) return { types: SEED_EVENT_TYPES, source: "builtIn", live: false };
    return failedAt === null ? answer.catalog : { ...answer.catalog, live: false };
}

async function readEventTypes(apiBase: string): Promise<void> {
    const previous = answer;
    try {
        const response = await fetch(`${apiBase}/v1/event-types`, {
            cache: "no-store",
            headers: previous?.etag ? { "If-None-Match": previous.etag } : {},
            signal: AbortSignal.timeout(TIMEOUT_MS),
        });
        const readAt = Date.now();
        if (response.status === 304 && previous?.etag) {
            answer = { ...previous, readAt };
        } else if (NO_TYPE_LIST_STATUSES.has(response.status)) {
            answer = { catalog: { types: SEED_EVENT_TYPES, source: "builtIn", live: true }, etag: null, readAt };
        } else if (response.ok) {
            const types = sortEventTypes(EventTypesResponseSchema.parse(await response.json()));
            if (types.length === 0) throw new Error("empty event type list");
            answer = { catalog: { types, source: "duit", live: true }, etag: response.headers.get("etag"), readAt };
        } else {
            throw new Error(`HTTP ${response.status}`);
        }
        failedAt = null;
    } catch (error) {
        failedAt = Date.now();
        console.warn("Event type list unavailable; showing the last known list.", {
            message: error instanceof Error ? error.message : "unknown",
        });
    }
}

function sortEventTypes(types: EventTypeInfo[]): EventTypeInfo[] {
    const unique = new Map<string, EventTypeInfo>();
    for (const type of types) if (!unique.has(type.code)) unique.set(type.code, type);
    return [...unique.values()].sort((a, b) => a.displayOrder - b.displayOrder || a.code.localeCompare(b.code));
}
