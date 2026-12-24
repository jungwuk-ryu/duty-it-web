import "server-only";

import type { Event } from "../schemas/event";
import { createSnapshot, type Snapshot } from "../snapshot";
import { fetchEvents } from "./events";

/** Every event that is not over, read at one time. */
export type EventMarket = { events: Event[]; readAt: Date };

const MINUTE = 60_000;
const PAGE_SIZE = 100;
const MOST_PAGES = 50;

async function loadMarket(): Promise<EventMarket> {
  const request = { cache: "no-store" as const, signal: AbortSignal.timeout(MINUTE) };
  const events = new Map<number, Event>();
  let cursor: string | null = null;
  for (let page = 0; page < MOST_PAGES; page++) {
    const { content, pageInfo } = await fetchEvents({ cursor, size: PAGE_SIZE, statusGroup: "ACTIVE" }, request);
    for (const event of content) events.set(event.id, event);
    if (!pageInfo.hasNext) return { events: [...events.values()], readAt: new Date() };
    if (!pageInfo.nextCursor || pageInfo.nextCursor === cursor) break;
    cursor = pageInfo.nextCursor;
  }
  throw new Error("Event pagination did not end.");
}

// Pages and routes are bundled apart, each with its own copy of this module.
const shared = globalThis as typeof globalThis & { __duitEventMarket?: Snapshot<EventMarket> };
const market = shared.__duitEventMarket ??= createSnapshot(loadMarket, { ttl: 5 * MINUTE, maxAge: 6 * 60 * MINUTE });

export const getEventMarket = market.get;

/** The same for a page that can do without, so that it never waits long for it. */
export function getEventMarketSoon(): Promise<EventMarket | null> {
  return market.within(1_200);
}
