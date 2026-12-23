import "server-only";

import { readJobBrief } from "../job-brief/brief";
import { toMarketJob, type JobMarket, type MarketJob } from "../job-market";
import type { JobPosting } from "../schemas/job";
import { getKoreanDate } from "../seo-date";
import { createSnapshot, type Snapshot } from "../snapshot";
import { fetchJobPostings } from "./jobs";

const MINUTE = 60_000;
const PAGE_SIZE = 100;
// Far above what is open at any time; a cursor that never ends must not hold the server.
const MOST_PAGES = 200;
// Reading a posting takes under a millisecond, but a thousand in a row would hold up
// every other request.
const READ_AT_ONCE = 25;

async function fetchOpenPostings(): Promise<JobPosting[]> {
  const request = { cache: "no-store" as const, signal: AbortSignal.timeout(MINUTE) };
  const jobs = new Map<number, JobPosting>();
  let cursor: string | null = null;
  for (let page = 0; page < MOST_PAGES; page++) {
    const { content, pageInfo } = await fetchJobPostings({ cursor, size: PAGE_SIZE }, request);
    for (const job of content) jobs.set(job.id, job);
    if (!pageInfo.hasNext) return [...jobs.values()];
    if (!pageInfo.nextCursor || pageInfo.nextCursor === cursor) break;
    cursor = pageInfo.nextCursor;
  }
  throw new Error("Job postings pagination did not end.");
}

// What was read out of a posting holds until it changes or the day does, which moves deadlines.
let known = new Map<string, MarketJob>();

async function loadMarket(): Promise<JobMarket> {
  const postings = await fetchOpenPostings();
  const readAt = new Date();
  const today = getKoreanDate(readAt);
  const next = new Map<string, MarketJob>();
  for (const [index, job] of postings.entries()) {
    const key = `${job.id} ${job.updatedAt} ${today}`;
    let read = known.get(key);
    if (!read) {
      read = toMarketJob(job, readJobBrief(job, readAt));
      if (index % READ_AT_ONCE === READ_AT_ONCE - 1) await new Promise((resolve) => setImmediate(resolve));
    }
    next.set(key, read);
  }
  known = next;
  return { jobs: [...next.values()], readAt };
}

// Pages and routes are bundled apart, each with its own copy of this module.
const shared = globalThis as typeof globalThis & { __duitJobMarket?: Snapshot<JobMarket> };
const market = shared.__duitJobMarket ??= createSnapshot(loadMarket, { ttl: 10 * MINUTE, maxAge: 6 * 60 * MINUTE });

/** Every open posting, at most some minutes old. */
export const getJobMarket = market.get;

/** For the sitemap, which tells of no posting that may have closed long ago. */
export const getFreshJobMarket = market.fresh;

/** The same for a page that can do without, so that it never waits long for it. */
export function getJobMarketSoon(): Promise<JobMarket | null> {
  return market.within(1_200);
}
