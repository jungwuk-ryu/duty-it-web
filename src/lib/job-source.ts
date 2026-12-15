import type { JobPosting } from "./schemas/job";

export const JOB_SOURCE_TYPES = ["WORK24", "ALIO", "HOSPITAL"] as const;
export type JobSourceType = (typeof JOB_SOURCE_TYPES)[number];

export type JobSource = {
    /** Provider name, or null when the API did not name a source this site knows. */
    name: string | null;
    applyLabel: string;
    originalLinkLabel: string;
    attribution: string;
    postedDateLabel: string;
    /** Work24 requires its own source mark; other sources are credited in text. */
    showWork24Mark: boolean;
};

const JOB_SOURCES: Record<JobSourceType, JobSource> = {
    WORK24: {
        name: "고용24",
        applyLabel: "고용24에서 지원하기",
        originalLinkLabel: "고용24 원문 확인",
        attribution: "이 채용 정보는 고용24에서 제공한 자료입니다. 실제 지원 방법과 최신 모집 조건은 고용24 원문에서 확인해 주세요.",
        postedDateLabel: "고용24 게시일",
        showWork24Mark: true,
    },
    ALIO: {
        name: "잡알리오",
        // JOB-ALIO publishes public-institution notices; applications are taken by each institution.
        applyLabel: "잡알리오에서 공고 보기",
        originalLinkLabel: "잡알리오 원문 확인",
        attribution: "이 채용 정보는 잡알리오(공공기관 채용정보)에서 제공한 자료입니다. 실제 지원 방법과 최신 모집 조건은 잡알리오 원문에서 확인해 주세요.",
        // The API stores the notice start date as postedAt for JOB-ALIO.
        postedDateLabel: "공고 시작일",
        showWork24Mark: false,
    },
    HOSPITAL: {
        name: "병원 채용 페이지",
        // DuIt reads the notice on the hospital's own recruitment page; applications go to the hospital.
        applyLabel: "병원 채용 페이지에서 공고 보기",
        originalLinkLabel: "병원 채용 페이지 원문 확인",
        attribution: "이 채용 정보는 병원이 자체 채용 페이지에 공개한 공고를 듀잇이 정리한 것입니다. 실제 지원 방법과 최신 모집 조건은 병원 채용 페이지 원문에서 확인해 주세요.",
        postedDateLabel: "병원 게시일",
        showWork24Mark: false,
    },
};

// Do not guess a provider from the URL; name only what the API reports.
const UNKNOWN_SOURCE: JobSource = {
    name: null,
    applyLabel: "공고 원문에서 지원하기",
    originalLinkLabel: "공고 원문 확인",
    attribution: "실제 지원 방법과 최신 모집 조건은 공고 원문에서 확인해 주세요.",
    postedDateLabel: "게시일",
    showWork24Mark: false,
};

export function getJobSource(job: Pick<JobPosting, "sourceType">): JobSource {
    return job.sourceType ? JOB_SOURCES[job.sourceType] : UNKNOWN_SOURCE;
}
