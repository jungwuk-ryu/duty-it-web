import styles from "@/src/components/ui/posting-card.module.css";
import type { JobBrief } from "@/src/lib/job-brief/brief";
import { getJobCard } from "@/src/lib/job-card";
import type { JobPosting } from "@/src/lib/schemas/job";
import { JobCard } from "./JobCard";

export function JobGrid({ jobs, now, heading }: { jobs: readonly { job: JobPosting; brief: JobBrief }[]; now?: Date; heading?: "h2" | "h3" | "h4" }) {
  return <ul className={styles.grid}>{jobs.map(({ job, brief }) => <li key={job.id}><JobCard job={getJobCard(job, brief, now)} heading={heading} /></li>)}</ul>;
}
