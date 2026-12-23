import { z } from "zod";

/** A posting as a card tells it. Null where the posting does not say. */
export const JobCardSchema = z.object({
  id: z.number().int().positive(),
  title: z.string(),
  employer: z.string(),
  isBookmarked: z.boolean(),
  deadline: z.object({ label: z.string(), isCounting: z.boolean() }),
  /** `월 280만원 이상` */
  pay: z.string().nullable(),
  /** `3교대`, `09:00 – 18:00` */
  hours: z.string().nullable(),
  shifts: z.array(z.object({ name: z.string(), start: z.number(), end: z.number() })),
  /** `경력무관`, `신입 · 졸업예정자 가능` */
  career: z.string().nullable(),
  contract: z.string().nullable(),
  place: z.string(),
});

export type JobCardData = z.infer<typeof JobCardSchema>;
