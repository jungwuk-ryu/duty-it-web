import "server-only";

import { VolunteerPageSchema, type VolunteerPage } from "../schemas/volunteer";
import { createSnapshot, type Snapshot } from "../snapshot";
import type { VolunteerMarket } from "../volunteer-market";
import { getVolunteerData, type VolunteersRequest } from "./volunteers";

const MINUTE = 60_000;
const PAGE_SIZE = 50;
const MOST_PAGES = 200;

/** Every program of the default feed: nursing, hospitals and health campaigns. */
async function loadMarket(): Promise<VolunteerMarket> {
  const request: VolunteersRequest = { cache: "no-store", signal: AbortSignal.timeout(MINUTE) };
  const programs = new Map<number, VolunteerPage["content"][number]>();
  let cursor: string | null = null;
  for (let page = 0; page < MOST_PAGES; page++) {
    const query: URLSearchParams = new URLSearchParams({ size: String(PAGE_SIZE), sort: "DEADLINE", ...(cursor ? { cursor } : {}) });
    const { content, pageInfo }: VolunteerPage = await getVolunteerData(`?${query}`, VolunteerPageSchema, request);
    for (const program of content) programs.set(program.id, program);
    if (!pageInfo.hasNext) return { programs: [...programs.values()], readAt: new Date() };
    if (!pageInfo.nextCursor || pageInfo.nextCursor === cursor) break;
    cursor = pageInfo.nextCursor;
  }
  throw new Error("Volunteer pagination did not end.");
}

// Pages and routes are bundled apart, each with its own copy of this module.
const shared = globalThis as typeof globalThis & { __duitVolunteerMarket?: Snapshot<VolunteerMarket> };
const market = shared.__duitVolunteerMarket ??= createSnapshot(loadMarket, { ttl: 10 * MINUTE, maxAge: 6 * 60 * MINUTE });

export const getVolunteerMarket = market.get;

/** For the sitemap, which tells of no program that may have closed long ago. */
export const getFreshVolunteerMarket = market.fresh;

/** The same for a page that can do without, so that it never waits long for it. */
export function getVolunteerMarketSoon(): Promise<VolunteerMarket | null> {
  return market.within(1_200);
}
