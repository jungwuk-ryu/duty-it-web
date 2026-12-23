import "server-only";

import type { z } from "zod";
import { VolunteerPageSchema, type VolunteerPage } from "../schemas/volunteer";
import { toVolunteerApiParams, type VolunteerFilters } from "../volunteer-query";

export class VolunteersFetchError extends Error {
  constructor(readonly status: number) {
    super(`Failed to fetch volunteers: ${status}`);
    this.name = "VolunteersFetchError";
  }
}

export type VolunteersRequest = { cache: "no-store"; signal: AbortSignal };

/** What the API says under /v1/volunteers. */
export async function getVolunteerData<Schema extends z.ZodType>(path: string, schema: Schema, request?: VolunteersRequest): Promise<z.output<Schema>> {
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
  return getVolunteerData(`?${query}`, VolunteerPageSchema);
}
