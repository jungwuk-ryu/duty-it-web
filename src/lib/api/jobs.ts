import "server-only";

import { JobPosting, JobPostingPage, JobPostingPageSchema, JobPostingSchema } from "@/src/lib/schemas/job";

const API_BASE = process.env.API_BASE!;

export class JobPostingsFetchError extends Error {
    constructor(
        message: string,
        readonly status: number,
        readonly statusText: string,
        readonly responseBody: unknown,
    ) {
        super(message);
        this.name = "JobPostingsFetchError";
    }
}

export async function fetchJobPostings({ cursor, size }: { cursor: string | null; size: number }, request: { cache: "no-store"; signal: AbortSignal }): Promise<JobPostingPage> {
    const params = new URLSearchParams({ size: `${size}`, bookmarked: "false" });
    if (cursor) params.set("cursor", cursor);

    const response = await fetch(`${API_BASE}/v1/job-postings?${params}`, request);
    const json = await getResponseJson(response);

    if (!response.ok) {
        throw new JobPostingsFetchError("Failed to fetch job postings", response.status, response.statusText, json);
    }

    const parsed = JobPostingPageSchema.safeParse(json);
    if (!parsed.success) {
        console.error(parsed.error.issues);
        throw new Error("Failed to parse job postings response.");
    }

    return parsed.data;
}

export async function fetchJobPosting(jobPostingId: number): Promise<JobPosting> {
    const response = await fetch(`${API_BASE}/v1/job-postings/${jobPostingId}`, {
        next: { revalidate: 60 },
        signal: AbortSignal.timeout(15_000),
    });
    const json = await getResponseJson(response);

    if (!response.ok) {
        throw new JobPostingsFetchError("Failed to fetch job posting", response.status, response.statusText, json);
    }

    const parsed = JobPostingSchema.safeParse(json);
    if (!parsed.success) {
        console.error(parsed.error.issues);
        throw new Error("Failed to parse job posting response.");
    }

    return parsed.data;
}

async function getResponseJson(response: Response): Promise<unknown> {
    try {
        return await response.json();
    } catch {
        return null;
    }
}
