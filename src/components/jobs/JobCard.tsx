import Link from "next/link";
import { BookmarkIconButton } from "@/src/components/ui/bookmark-icon-button";
import type { JobBrief } from "@/src/lib/job-brief/brief";
import { getJobCardFacts } from "@/src/lib/job-card";
import { getJobTitle } from "@/src/lib/jobs";
import type { JobPosting } from "@/src/lib/schemas/job";
import { ShiftStrip } from "./ShiftTimeline";
import styles from "./job-card.module.css";

/** A posting in a list: what it pays and when one works stand where the eye compares them. */
export function JobCard({ job, brief, now, heading: Heading = "h3" }: { job: JobPosting; brief: JobBrief; now?: Date; heading?: "h2" | "h3" }) {
  const title = getJobTitle(job);
  const { deadline, pay, hours, shifts, career, contract, place } = getJobCardFacts(job, brief, now);
  return (
    <article className={styles.card}>
      <Link href={`/jobs/${job.id}`} prefetch={false} className={styles.link}>
        <p className={styles.deadline} data-counting={deadline.isCounting}><span className="sr-only">접수 마감: </span>{deadline.label}</p>
        <p className={styles.employer}>{job.company.corpNm || "기관 이름 미등록"}</p>
        <Heading className={styles.title}>{title}</Heading>
        <dl className={styles.facts}>
          {pay || hours ? <>
            <div className={styles.pay}><dt className="sr-only">급여</dt><dd>{pay ?? <span>급여는 원문에서 확인</span>}</dd></div>
            <div className={styles.hours}><dt className="sr-only">근무</dt><dd>{hours ?? <span>근무 시간은 원문에서 확인</span>}{shifts.length > 0 && <ShiftStrip shifts={shifts} />}</dd></div>
          </> : <div className={styles.hours}><dt className="sr-only">급여·근무</dt><dd><span>급여와 근무 시간은 원문에서 확인</span></dd></div>}
          <div className={styles.rest}>
            <dt className="sr-only">경력·고용 형태·근무지</dt>
            <dd>{[career, contract, place].filter(Boolean).map((fact) => <span key={fact}>{fact}</span>)}</dd>
          </div>
        </dl>
      </Link>
      <BookmarkIconButton kind="jobs" itemId={job.id} title={title} initialSaved={job.isBookmarked} className={styles.bookmark} />
    </article>
  );
}

export function JobGrid({ jobs, now, heading }: { jobs: readonly { job: JobPosting; brief: JobBrief }[]; now?: Date; heading?: "h2" | "h3" }) {
  return <ul className={styles.grid}>{jobs.map(({ job, brief }) => <li key={job.id}><JobCard job={job} brief={brief} now={now} heading={heading} /></li>)}</ul>;
}
