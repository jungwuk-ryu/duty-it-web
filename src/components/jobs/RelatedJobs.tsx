import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import styles from "@/src/components/ui/related.module.css";
import { jobEmployerHref } from "@/src/lib/job-employers";
import { jobsOfEmployer, similarJobs, type MarketJob } from "@/src/lib/job-market";
import { findJobRegion, jobRegionHref } from "@/src/lib/job-regions";
import { JOB_TYPES, jobTypeHref } from "@/src/lib/job-types";
import { JobGrid } from "./JobGrid";

/** Where to go on from one posting: the same employer, the same kind of job, the same region. */
export function RelatedJobs({ jobs, target, now }: { jobs: readonly MarketJob[]; target: MarketJob; now: Date }) {
  const { job, district } = target;
  const same = jobsOfEmployer(jobs, target);
  const similar = similarJobs(jobs, target, 6);
  const region = findJobRegion(target.regions[0] ?? "");
  const types = JOB_TYPES.filter((type) => type.matches(target));
  if (same.length === 0 && similar.length === 0) return null;

  return (
    <div className={styles.related}>
      {same.length > 0 && (
        <Group id="same-employer" title={`${job.company.corpNm}의 다른 간호 공고`}
          href={same.length > 3 ? jobEmployerHref(job.company.id) : null} more={`${same.length + 1}건 모두 보기`}>
          <JobGrid jobs={same.slice(0, 3)} now={now} />
        </Group>
      )}
      {region && similar.length > 0 && (
        <Group id="similar" title={`${region.label}${district && similar.every((other) => other.district === district) ? ` ${district}` : ""}의 비슷한 공고`}
          href={jobRegionHref(region)} more={`${region.label} 공고 모두 보기`}>
          <JobGrid jobs={similar} now={now} />
        </Group>
      )}
      {types.length > 0 && (
        <nav aria-labelledby="related-types" className={styles.types}>
          <h2 id="related-types">이런 조건으로 더 찾기</h2>
          <ul>{types.map((type) => <li key={type.slug}><Link href={jobTypeHref(type)} prefetch={false}>{type.label}</Link></li>)}</ul>
        </nav>
      )}
    </div>
  );
}

function Group({ id, title, href, more, children }: { id: string; title: string; href: string | null; more: string; children: ReactNode }) {
  return (
    <section aria-labelledby={`${id}-title`}>
      <div className={styles.heading}>
        <h2 id={`${id}-title`}>{title}</h2>
        {href && <Link href={href} prefetch={false}>{more}<ArrowRight size={16} aria-hidden /></Link>}
      </div>
      {children}
    </section>
  );
}
