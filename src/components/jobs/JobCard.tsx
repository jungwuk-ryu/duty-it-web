import Link from "next/link";
import { BookmarkIconButton } from "@/src/components/ui/bookmark-icon-button";
import styles from "@/src/components/ui/posting-card.module.css";
import type { JobCardData } from "@/src/lib/schemas/job-card";
import { ShiftStrip } from "./ShiftTimeline";

/** A posting in a list: what it pays and when one works stand where the eye compares them. */
export function JobCard({ job, heading: Heading = "h3" }: { job: JobCardData; heading?: "h2" | "h3" | "h4" }) {
  const { id, title, employer, isBookmarked, deadline, pay, hours, shifts, career, contract, place } = job;
  return (
    <article className={styles.card}>
      <Link href={`/jobs/${id}`} prefetch={false} className={styles.link}>
        <p className={styles.deadline} data-counting={deadline.isCounting}><span className="sr-only">접수 마감: </span>{deadline.label}</p>
        <p className={styles.employer}>{employer}</p>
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
      <BookmarkIconButton kind="jobs" itemId={id} title={title} initialSaved={isBookmarked} className={styles.bookmark} />
    </article>
  );
}
