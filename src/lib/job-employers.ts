import "server-only";

import type { MarketJob } from "./job-market";

/** With one posting, an employer's page would only repeat it. */
export const LEAST_EMPLOYER_JOBS = 2;

export function jobEmployerHref(companyId: number): string {
  return `/jobs/employers/${companyId}`;
}

export type JobEmployer = { id: number; name: string; jobs: MarketJob[] };

/** The employers with several open postings, the most first. */
export function listEmployers(jobs: readonly MarketJob[], least = LEAST_EMPLOYER_JOBS): JobEmployer[] {
  const employers = new Map<number, JobEmployer>();
  for (const entry of jobs) {
    const { id, corpNm } = entry.job.company;
    if (!corpNm) continue;
    const employer = employers.get(id);
    if (employer) employer.jobs.push(entry);
    else employers.set(id, { id, name: corpNm, jobs: [entry] });
  }
  return [...employers.values()]
    .filter((employer) => employer.jobs.length >= least)
    .sort((a, b) => b.jobs.length - a.jobs.length || a.name.localeCompare(b.name, "ko"));
}
