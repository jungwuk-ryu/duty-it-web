import "server-only";

import { notFound } from "next/navigation";
import { cache } from "react";
import type { z } from "zod";
import { VolunteerDetailSchema, VolunteerOrganizationSchema, VolunteerPageSchema, type VolunteerPage } from "../schemas/volunteer";
import { createSnapshot, type Snapshot } from "../snapshot";
import type { VolunteerMarket } from "../volunteer-market";
import { toVolunteerApiParams, type VolunteerFilters } from "../volunteer-query";
import { normalizeViewEventId } from "./viewGuard";

export class VolunteersFetchError extends Error {
  constructor(readonly status: number) {
    super(`Failed to fetch volunteers: ${status}`);
    this.name = "VolunteersFetchError";
  }
}

type Request = { cache: "no-store"; signal: AbortSignal };

async function get<Schema extends z.ZodType>(path: string, schema: Schema, request?: Request): Promise<z.output<Schema>> {
  const response = await fetch(`${process.env.API_BASE}/v1/volunteers${path}`, {
    ...(request ? { cache: request.cache } : { next: { revalidate: 300 } }),
    signal: request?.signal ?? AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new VolunteersFetchError(response.status);
  return schema.parse(await response.json());
}

export function fetchVolunteers(filters: VolunteerFilters, { cursor, size }: { cursor: string | null; size: number }): Promise<VolunteerPage> {
  const query = toVolunteerApiParams(filters);
  query.set("size", String(size));
  if (cursor) query.set("cursor", cursor);
  return get(`?${query}`, VolunteerPageSchema);
}

const orNotFound = async <Value>(result: Promise<Value>) => {
  try {
    return await result;
  } catch (error) {
    if (error instanceof VolunteersFetchError && error.status === 404) notFound();
    throw error;
  }
};

/** A program with its sessions. Shared by a page and its metadata. */
export const fetchVolunteer = cache((value: string) => {
  const id = normalizeViewEventId(value);
  if (!id) notFound();
  return orNotFound(get(`/${id}`, VolunteerDetailSchema));
});

export const fetchVolunteerOrganization = cache((value: string) => {
  const id = normalizeViewEventId(value);
  if (!id) notFound();
  return orNotFound(get(`/organizations/${id}`, VolunteerOrganizationSchema));
});

const MINUTE = 60_000;
const PAGE_SIZE = 50;
const MOST_PAGES = 200;

/** Every program of the default feed: nursing, hospitals and health campaigns. */
async function loadMarket(): Promise<VolunteerMarket> {
  const request: Request = { cache: "no-store", signal: AbortSignal.timeout(MINUTE) };
  const programs = new Map<number, VolunteerPage["content"][number]>();
  let cursor: string | null = null;
  for (let page = 0; page < MOST_PAGES; page++) {
    const query: URLSearchParams = new URLSearchParams({ size: String(PAGE_SIZE), sort: "DEADLINE", ...(cursor ? { cursor } : {}) });
    const { content, pageInfo }: VolunteerPage = await get(`?${query}`, VolunteerPageSchema, request);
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

/** The same for a page that can do without, so that it never waits long for it. */
export function getVolunteerMarketSoon(): Promise<VolunteerMarket | null> {
  return market.within(1_200);
}
