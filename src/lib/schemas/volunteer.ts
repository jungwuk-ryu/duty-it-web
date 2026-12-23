import { decode } from "html-entities";
import { z } from "zod";
import { JOB_WORK_REGIONS } from "../job-query";
import { hideMobileNumbers, phoneText } from "../phone";
import { PageInfoSchema } from "./page-info";

export const VOLUNTEER_CATEGORIES = ["NURSING", "MEDICAL_SITE", "HEALTH_CAMPAIGN", "CARE", "OTHER"] as const;
export const VOLUNTEER_STATUSES = ["UPCOMING", "OPEN", "CLOSED"] as const;
export const VOLUNTEER_SOURCES = ["DUIT", "V1365", "VMS"] as const;
export const VOLUNTEER_TAGS = ["LICENSE_REQUIRED", "STUDENT_ONLY", "NURSE_PREFERRED", "STUDENT_WELCOME", "PATIENT_CONTACT", "ONLINE"] as const;
export const VOLUNTEER_ELIGIBILITIES = ["ALL", "NURSING_STUDENT", "NURSE"] as const;
export const WEEKDAYS = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"] as const;
export const TIME_SLOTS = ["MORNING", "AFTERNOON", "EVENING"] as const;

export type VolunteerCategory = (typeof VOLUNTEER_CATEGORIES)[number];
export type VolunteerStatus = (typeof VOLUNTEER_STATUSES)[number];
export type VolunteerSource = (typeof VOLUNTEER_SOURCES)[number];
export type VolunteerTag = (typeof VOLUNTEER_TAGS)[number];
export type VolunteerEligibility = (typeof VOLUNTEER_ELIGIBILITIES)[number];
export type Weekday = (typeof WEEKDAYS)[number];
export type TimeSlot = (typeof TIME_SLOTS)[number];

// A value the page does not know yet, or a malformed one, must not break it: lists drop
// it, and the rest reads as missing.
const listOf = <Value extends string>(values: readonly Value[]) => z.array(z.string()).nullish().catch(null)
  .transform((items) => values.filter((value) => items?.includes(value)));
const TextSchema = z.string().nullish().transform((value) => decode(value?.trim() ?? "", { scope: "strict" }) || null);
// VMS runs the words on its map button into the place, and writes nothing else where it
// has no address.
const PlaceSchema = TextSchema.transform((value) => value?.replace(/\s*(?:(?:^수요처\s*지도|지도\s*보기)|\(\s*\))$/, "").replace(/\s+/g, " ").trim() || null);
// Staff put their own mobile numbers in postings. The API leaves out who they are and
// their mail addresses; the pages leave out the numbers too.
const PostingTextSchema = TextSchema.transform((value) => value && hideMobileNumbers(value));
const PhoneSchema = TextSchema.transform((value) => value && hideMobileNumbers(value) === value ? phoneText(value) : null);
const DaySchema = z.string().nullish().transform((value) => /^\d{4}-\d{2}-\d{2}/.exec(value ?? "")?.[0] ?? null);
const TimeSchema = z.string().nullish().transform((value) => /^\d{2}:\d{2}/.exec(value ?? "")?.[0] ?? null);
const NumberSchema = z.number().nullish().catch(null).transform((value) => value ?? null);

export const VolunteerProgramSchema = z.object({
  id: z.number().int().positive(),
  title: z.string().transform((value) => decode(value, { scope: "strict" }).replace(/\s+/g, " ").trim()),
  organization: z.object({ id: z.number().int().positive(), name: z.string().transform((value) => decode(value.trim(), { scope: "strict" })) }),
  category: z.enum(VOLUNTEER_CATEGORIES).catch("OTHER"),
  // Without a status there is nothing to apply for.
  status: z.enum(VOLUNTEER_STATUSES).catch("CLOSED"),
  region: z.enum(JOB_WORK_REGIONS).nullish().catch(null).transform((value) => value ?? null),
  sigungu: TextSchema,
  place: PlaceSchema,
  recruitStartDate: DaySchema,
  recruitEndDate: DaySchema,
  activityStartDate: DaySchema,
  activityEndDate: DaySchema,
  weekdays: listOf(WEEKDAYS),
  timeSlots: listOf(TIME_SLOTS),
  recruitCount: NumberSchema,
  appliedCount: NumberSchema,
  openSessionCount: z.number().catch(0),
  tags: listOf(VOLUNTEER_TAGS),
  eligibleFor: listOf(VOLUNTEER_ELIGIBILITIES),
  sources: listOf(VOLUNTEER_SOURCES),
  /** What one does there, in a sentence that AI wrote from the posting. */
  summary: TextSchema,
  thumbnail: TextSchema,
  /** The DuIt event it was made from. That page tells more. */
  eventId: z.number().int().positive().nullish().catch(null).transform((value) => value ?? null),
  latitude: NumberSchema,
  longitude: NumberSchema,
  /** `DISTRICT` stands for the middle of a district, not for the place. */
  locationPrecision: z.enum(["EXACT", "DISTRICT"]).nullish().catch(null),
  lastPostedAt: TextSchema,
  isBookmarked: z.boolean().default(false),
});

/** One posting on a portal. A program recruits again and again. */
export const VolunteerSessionSchema = z.object({
  source: z.enum(VOLUNTEER_SOURCES),
  sourceId: z.string(),
  title: z.string().transform((value) => decode(value, { scope: "strict" }).replace(/\s+/g, " ").trim()),
  status: z.enum(VOLUNTEER_STATUSES).catch("CLOSED"),
  recruitStartDate: DaySchema,
  recruitEndDate: DaySchema,
  activityStartDate: DaySchema,
  activityEndDate: DaySchema,
  activityStartTime: TimeSchema,
  activityEndTime: TimeSchema,
  weekdays: listOf(WEEKDAYS),
  scheduleText: TextSchema,
  place: PlaceSchema,
  recruitCount: NumberSchema,
  appliedCount: NumberSchema,
  applyUrl: z.string(),
});

export const VolunteerDetailSchema = z.object({
  summary: VolunteerProgramSchema,
  address: PlaceSchema,
  /** The organization's own number. */
  phone: PhoneSchema,
  content: PostingTextSchema,
  contentTruncated: z.boolean().catch(false),
  requirements: PostingTextSchema,
  /** Whom the volunteers help. */
  targetGroup: PostingTextSchema,
  preTraining: PostingTextSchema,
  minAge: NumberSchema,
  maxAge: NumberSchema,
  gender: TextSchema,
  ai: z.object({ summary: z.string(), details: z.string().transform(hideMobileNumbers), eligibilityEvidence: PostingTextSchema }).nullish().catch(null),
  // A session of a portal the page does not know is left out, not the others with it.
  sessions: z.array(z.unknown()).transform((sessions) => sessions.flatMap((session) => VolunteerSessionSchema.safeParse(session).data ?? [])),
});

export const VolunteerOrganizationSchema = z.object({
  organization: z.object({
    id: z.number().int().positive(),
    name: z.string().transform((value) => decode(value.trim(), { scope: "strict" })),
    region: z.enum(JOB_WORK_REGIONS).nullish().catch(null).transform((value) => value ?? null),
    sigungu: TextSchema,
    openProgramCount: z.number().catch(0),
    programCount: z.number().catch(0),
  }),
  programs: z.array(VolunteerProgramSchema),
});

export const VolunteerPageSchema = z.object({ content: z.array(VolunteerProgramSchema), pageInfo: PageInfoSchema });

export type VolunteerProgram = z.infer<typeof VolunteerProgramSchema>;
export type VolunteerSession = z.infer<typeof VolunteerSessionSchema>;
export type VolunteerDetail = z.infer<typeof VolunteerDetailSchema>;
export type VolunteerOrganization = z.infer<typeof VolunteerOrganizationSchema>;
export type VolunteerPage = z.infer<typeof VolunteerPageSchema>;
