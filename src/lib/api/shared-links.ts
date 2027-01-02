import "server-only";

import { cache } from "react";
import { z } from "zod";
import { getKoreanDate } from "../seo-date";
import { LINK_TOKEN_PATTERN } from "../shared-links";
import type { DaysOff } from "../days-off";
import type { DutyLink } from "../duty-link";

const minute = z.number().int().nonnegative().nullish().transform((value) => value ?? null);
const day = z.iso.date();

const FriendLinkSchema = z.object({ ownerName: z.string(), kind: z.string(), instant: z.boolean() });
const RoomSchema = z.object({
  name: z.string(), hostName: z.string(), memberNames: z.array(z.string()), memberCount: z.number().int(),
  // Korean time, without saying so.
  expiresAt: z.iso.datetime({ local: true }),
});
const WardSchema = z.object({ hospital: z.string(), name: z.string(), memberCount: z.number().int() });
const DutyLinkSchema = z.object({
  ownerName: z.string(), from: day, to: day,
  duties: z.array(z.object({
    kind: z.string(), letter: z.string().nullish().transform((value) => value ?? null), name: z.string().nullish().transform((value) => value ?? null),
    startMinute: minute, endMinute: minute, partial: z.boolean(), freeFromMinute: minute, dates: z.array(day),
  })),
  sleeps: z.array(z.object({ startMinute: z.number().int(), endMinute: z.number().int(), dates: z.array(day) })),
});
const DaysOffSchema = z.object({
  ownerName: z.string(),
  daysOff: z.array(z.object({ date: day, freeFromMinute: minute, partial: z.boolean() })),
});

/**
 * Null for a link that is closed or never was, which the server does not tell apart. Who is
 * signed in on the web is not passed on: somebody blocked would see it by a different answer.
 * Errors leave the address out, as they are logged.
 */
async function read<Schema extends z.ZodType>(schema: Schema, token: string, path: (token: string) => string, body?: unknown): Promise<z.output<Schema> | null> {
  if (!LINK_TOKEN_PATTERN.test(token)) return null;
  const response = await fetch(`${process.env.API_BASE}/v1${path(token)}`, {
    method: body ? "POST" : "GET",
    body: body ? JSON.stringify(body) : undefined,
    headers: { Accept: "application/json", ...(body ? { "Content-Type": "application/json" } : {}) },
    cache: "no-store",
    signal: AbortSignal.timeout(8_000),
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`A shared link could not be read: ${response.status}`);
  return schema.parse(await response.json());
}

export const fetchFriendLink = cache(async (token: string) => {
  const link = await read(FriendLinkSchema, token, (it) => `/friend-links/open/${it}`);
  return link && { ...link, isDaysOff: link.kind.startsWith("DAYS_OFF"), isForOne: link.kind === "DAYS_OFF_ONE" };
});

export const fetchRoom = cache(async (token: string) => {
  const room = await read(RoomSchema, token, (it) => `/friend-rooms/open/${it}`);
  if (!room) return null;
  const msLeft = Date.parse(`${room.expiresAt}+09:00`) - Date.now();
  return msLeft > 0 ? { ...room, msLeft } : null;
});

export const fetchWard = cache((token: string) => read(WardSchema, token, (it) => `/wards/open/${it}`));

export const fetchDutyLink = cache(async (token: string): Promise<DutyLink | null> => {
  const link = await read(DutyLinkSchema, token, (it) => `/duty-link/open/${it}`);
  return link && { ...link, today: getKoreanDate(new Date())! };
});

/**
 * Only for somebody who opened the page and asked: a link for one person is theirs from now
 * on, by the `viewer` their browser keeps. A chat that reads the page ahead must not get here.
 */
export async function openDaysOff(token: string, viewer: string): Promise<DaysOff | null> {
  const opened = await read(DaysOffSchema, token, (it) => `/friend-links/open/${it}/days-off`, { viewer });
  return opened && { ...opened, today: getKoreanDate(new Date())! };
}
