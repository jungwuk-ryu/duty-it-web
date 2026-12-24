import "server-only";

import { cache } from "react";
import { z } from "zod";
import { normalizeViewEventId } from "./viewGuard";

const EventContentResponseSchema = z.discriminatedUnion("availability", [
  z.object({
    schemaVersion: z.literal("duit-event-content-api.v1"),
    eventId: z.string(),
    availability: z.literal("available"),
    content: z.object({
      format: z.literal("text/plain"),
      language: z.literal("ko"),
      body: z.string().trim().min(1),
      generatedAt: z.string().datetime(),
    }),
  }),
  z.object({
    schemaVersion: z.literal("duit-event-content-api.v1"),
    eventId: z.string(),
    availability: z.literal("unavailable"),
    content: z.null(),
  }),
]);

export type EventContent = Extract<
  z.infer<typeof EventContentResponseSchema>,
  { availability: "available" }
>["content"];

/** The content when it came in time, or else the promise of it. */
export type EventContentSoon = { isLate: false; value: EventContent | null } | { isLate: true; value: Promise<EventContent | null> };

const SURFER_API_BASE = "https://surfer.dutyit.net";

/**
 * Reads AI-generated content for public events through Surfer's read-only API.
 * Missing content and upstream failures are intentionally non-fatal because
 * only a subset of DuIt events has generated content.
 */
export const fetchEventContent = cache(async (id: string): Promise<EventContent | null> => {
  const eventId = normalizeViewEventId(id);
  if (!eventId) return null;

  const apiBase = (process.env.SURFER_API_BASE?.trim() || SURFER_API_BASE).replace(/\/$/, "");

  try {
    const response = await fetch(`${apiBase}/api/v1/public/duit-events/${eventId}/content`, {
      headers: {
        Accept: "application/json",
      },
      next: { revalidate: 60 },
      signal: AbortSignal.timeout(8_000),
    });

    if (!response.ok) return null;

    const result = EventContentResponseSchema.safeParse(await response.json());
    if (!result.success || result.data.eventId !== String(eventId)) return null;
    return result.data.availability === "available" ? result.data.content : null;
  } catch {
    return null;
  }
});

/**
 * Waits for the content, but not for long: what comes within `ms` is part of the page
 * from the start, for readers and for crawlers that run no scripts.
 */
export async function fetchEventContentSoon(id: string, ms = 700): Promise<EventContentSoon> {
  const pending = fetchEventContent(id);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<EventContentSoon>((resolve) => { timer = setTimeout(() => resolve({ isLate: true, value: pending }), ms); });
  try {
    return await Promise.race([pending.then((value): EventContentSoon => ({ isLate: false, value })), late]);
  } finally {
    clearTimeout(timer);
  }
}
