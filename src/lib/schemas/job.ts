import { decode } from "html-entities";
import { z } from "zod";
import { JOB_SOURCE_TYPES } from "../job-source";
import { listOfReadable } from "./list";

// Work24 text can arrive HTML-escaped; decode once before it reaches cards, details, or SEO.
const OptionalTextSchema = z.string().nullable().optional().transform((value) => decode(value?.trim() ?? "", { scope: "strict" }));
// A figure that is missing or malformed must not break the page.
const OptionalNumberSchema = z.number().nullable().catch(null);

export const JobCompanySchema = z.object({
    id: z.number(),
    corpNm: OptionalTextSchema,
    corpAddr: OptionalTextSchema,
    homePg: OptionalTextSchema,
    busiCont: OptionalTextSchema,
    indTpCdNm: OptionalTextSchema,
    busiSize: OptionalTextSchema,
    totPsncnt: OptionalNumberSchema,
    updatedAt: OptionalTextSchema,
});

export const JobPostingSchema = z.object({
    id: z.number(),
    wantedAuthNo: OptionalTextSchema,
    // A missing or new source must not break the page; it falls back to neutral wording.
    sourceType: z.enum(JOB_SOURCE_TYPES).nullable().catch(null),
    isActive: z.boolean(),
    isBookmarked: z.boolean().default(false),
    company: JobCompanySchema,
    jobsNm: OptionalTextSchema,
    wantedTitle: OptionalTextSchema,
    relJobsNm: OptionalTextSchema,
    jobCont: OptionalTextSchema,
    receiptCloseDt: OptionalTextSchema,
    empTpNm: OptionalTextSchema,
    collectPsncnt: OptionalTextSchema,
    salTpNm: OptionalTextSchema,
    enterTpNm: OptionalTextSchema,
    eduNm: OptionalTextSchema,
    forLang: OptionalTextSchema,
    major: OptionalTextSchema,
    certificate: OptionalTextSchema,
    mltsvcExcHope: OptionalTextSchema,
    compAbl: OptionalTextSchema,
    pfCond: OptionalTextSchema,
    etcPfCond: OptionalTextSchema,
    selMthd: OptionalTextSchema,
    rcptMthd: OptionalTextSchema,
    submitDoc: OptionalTextSchema,
    etcHopeCont: OptionalTextSchema,
    workRegion: OptionalTextSchema,
    nearLine: OptionalTextSchema,
    workdayWorkhrCont: OptionalTextSchema,
    fourIns: OptionalTextSchema,
    retirepay: OptionalTextSchema,
    etcWelfare: OptionalTextSchema,
    disableCvntl: OptionalTextSchema,
    attachFileUrl: OptionalTextSchema,
    corpAttachList: z.array(z.string()).default([]),
    keywordList: z.array(z.string()).default([]),
    dtlRecrContUrl: OptionalTextSchema,
    jobsCd: OptionalTextSchema,
    minEdubgIcd: OptionalTextSchema,
    maxEdubgIcd: OptionalTextSchema,
    regionCd: OptionalTextSchema,
    empTpCd: OptionalTextSchema,
    enterTpCd: OptionalTextSchema,
    salTpCd: OptionalTextSchema,
    empChargerDpt: OptionalTextSchema,
    contactTelno: OptionalTextSchema,
    chargerFaxNo: OptionalTextSchema,
    // Original Work24 posting date; createdAt is only the DuIt import date.
    postedAt: OptionalTextSchema,
    expiresAt: OptionalTextSchema,
    createdAt: OptionalTextSchema,
    updatedAt: OptionalTextSchema,
});

export const JobPostingPageSchema = z.object({
    content: listOfReadable(JobPostingSchema),
    pageInfo: z.object({
        hasNext: z.boolean(),
        nextCursor: z.string().nullable().optional(),
        pageSize: z.number(),
    }),
});

export type JobPosting = z.infer<typeof JobPostingSchema>;
export type JobPostingPage = z.infer<typeof JobPostingPageSchema>;
