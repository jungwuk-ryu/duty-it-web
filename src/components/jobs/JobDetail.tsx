import { ArrowUpRight, CalendarX2, ExternalLink, ShieldAlert } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { BookmarkIconButton } from "@/src/components/ui/bookmark-icon-button";
import Breadcrumbs from "@/src/components/ui/Breadcrumbs";
import { CalendarButton } from "@/src/components/ui/calendar-button";
import styles from "@/src/components/ui/detail.module.css";
import { SectionNav } from "@/src/components/ui/SectionNav";
import { ShareButton } from "@/src/components/ui/share-button";
import type { JobBrief } from "@/src/lib/job-brief/brief";
import { checkPosting } from "@/src/lib/job-brief/checks";
import { nameInitial } from "@/src/lib/job-brief/employer";
import { forNurses } from "@/src/lib/job-brief/positions";
import { getApplyLink, getDeadlineEntry, getEmployerAbout, getHeadcount, getJobDeadline, getJobRecord } from "@/src/lib/job-detail";
import { findJobRegion, getJobRegions, jobRegionHref } from "@/src/lib/job-regions";
import { getJobBreadcrumbs, getJobCanonicalUrl } from "@/src/lib/job-seo";
import { getJobSource } from "@/src/lib/job-source";
import { getJobTitle } from "@/src/lib/jobs";
import type { JobPosting } from "@/src/lib/schemas/job";
import { isHttpUrl } from "@/src/lib/url";
import { JobGlance } from "./JobGlance";
import { getJobSections } from "./JobSections";

/** Everything about one posting: the answers first, then the employer's words by topic. */
export function JobDetail({ job, brief, now, pay, children }: {
  job: JobPosting; brief: JobBrief; now: Date;
  /** How the pay compares, with how many postings, when enough of them can be compared. */
  pay?: { node: ReactNode; count: number } | null;
  children?: ReactNode;
}) {
  const title = getJobTitle(job);
  const url = getJobCanonicalUrl(job.id);
  const { isClosed } = brief.closing;
  const deadline = getJobDeadline(brief, now);
  const headcount = getHeadcount(job);
  const about = getEmployerAbout(job, brief);
  const apply = getApplyLink(job, brief);
  const entry = getDeadlineEntry(job, brief);
  const sections = getJobSections(job, brief, checkPosting(forNurses(job), brief));
  const employer = job.company.corpNm || "기관 이름 미등록";

  const bookmark = <BookmarkIconButton kind="jobs" itemId={job.id} title={title} initialSaved={job.isBookmarked} className={styles.bookmark} />;
  const tools = (
    <div className={styles.tools}>
      {entry && <CalendarButton entries={[entry]} label="마감일 저장" filename={entry.title} className={styles.tool} />}
      <ShareButton title={`${employer} ${title}`} url={url} className={styles.tool} />
    </div>
  );
  const cta = apply
    ? <a href={apply.url} target="_blank" rel="noopener noreferrer" className={styles.apply}>{apply.label}<ArrowUpRight size={18} aria-hidden /><span className="sr-only"> (새 탭)</span></a>
    : <span className={styles.applyClosed}>{isClosed ? "접수가 마감됐어요" : "공고 링크가 없어요"}</span>;

  return (
    <div className={styles.page}>
      <Breadcrumbs items={getJobBreadcrumbs(job)} />
      <div className={styles.layout}>
        <article className={styles.main}>
          <header className={styles.hero}>
            <div className={styles.employer}>
              <span className={styles.initial} aria-hidden>{nameInitial(job.company.corpNm)}</span>
              <p><strong>{employer}</strong>{about && <span>{about}</span>}</p>
            </div>
            <h1>{title}</h1>
            <p className={styles.deadline}>
              {deadline.lead ? <strong data-counting={deadline.isCounting}>{deadline.lead}</strong> : <span>마감일이 적혀 있지 않아요</span>}
              {deadline.date && <span>{deadline.date}</span>}
              {headcount && <span>{headcount}</span>}
            </p>
            {brief.closingNote && <p className={styles.closingNote}>{brief.closingNote}</p>}
            {isClosed ? <ClosedNotice job={job} /> : tools}
          </header>

          <JobGlance job={job} brief={brief} sections={new Set(sections.map(({ id }) => id))} comparedWith={pay?.count} />
          {sections.length > 0 && <div className={styles.sheet}>{sections.map(({ id, node }) => <Fragment key={id}>{node}</Fragment>)}</div>}
          {pay?.node}
          <Credits job={job} />
        </article>

        <aside className={styles.side} aria-label="지원과 저장">
          <div className={styles.card}>
            <p className={styles.cardDeadline}>
              <strong data-counting={deadline.isCounting}>{deadline.lead ?? "마감일이 적혀 있지 않아요"}</strong>
              {(deadline.date || headcount) && <span>{[deadline.date, headcount].filter(Boolean).join(" · ")}</span>}
            </p>
            {cta}
            <div className={styles.cardTools}>{bookmark}{tools}</div>
          </div>
          <SectionNav sections={[...sections.map(({ id, label }) => ({ id, label })), ...(pay ? [{ id: "pay", label: "급여 비교" }] : [])]} />
        </aside>
      </div>
      {children}
      <div className={styles.bar}>{bookmark}{cta}</div>
    </div>
  );
}

/** Where to look next once a posting has closed. */
function ClosedNotice({ job }: { job: JobPosting }) {
  const region = findJobRegion(getJobRegions(job.workRegion)[0]?.slug ?? "");
  return (
    <div className={styles.closed}>
      <CalendarX2 size={20} aria-hidden />
      <p>접수가 끝난 공고예요. 내용은 참고용으로 남겨 두었어요.</p>
      <Link href={region ? jobRegionHref(region) : "/jobs"}>{region ? `${region.label} 간호사 채용 보기` : "모집 중인 공고 보기"}</Link>
    </div>
  );
}

/** The posting's particulars, where it comes from, and the notice the law asks for. */
function Credits({ job }: { job: JobPosting }) {
  const source = getJobSource(job);
  const sourceUrl = isHttpUrl(job.dtlRecrContUrl) ? job.dtlRecrContUrl : null;
  return (
    <footer className={styles.credits}>
      <dl className={styles.record}>
        {getJobRecord(job).map(({ label, value }) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>
      <section aria-label="채용 정보 출처">
        <p>{source.attribution}</p>
        {sourceUrl && <a href={sourceUrl} target="_blank" rel="noopener noreferrer">{source.originalLinkLabel}<ExternalLink size={14} aria-hidden /><span className="sr-only"> (새 탭)</span></a>}
        {source.showWork24Mark && <>
          <Image src="/job-information-source-work24.svg" alt="고용24 제공 채용 정보 출처" width={300} height={64} className="mt-5 h-auto w-full max-w-[300px] dark:hidden" />
          <Image src="/job-information-source-work24-dark.svg" alt="" width={300} height={64} aria-hidden className="mt-5 hidden h-auto w-full max-w-[300px] dark:block" />
        </>}
      </section>
      <aside className={styles.defaulters} aria-labelledby="defaulter-notice">
        <ShieldAlert size={20} aria-hidden />
        <div>
          <h2 id="defaulter-notice">지원 전, 체불사업주 명단을 확인해 주세요</h2>
          <p>이 공고의 사업주가 체불사업주 명단에 포함되어 있는지 확인해 주세요. 직업안정법 제25조(직업정보제공사업자의 준수 사항) 제1호에 따라 고용노동부의 공개 명단을 안내합니다.</p>
          <a href="https://www.moel.go.kr/info/defaulter/defaulterList.do" target="_blank" rel="noopener noreferrer">체불사업주 명단 확인하기<ExternalLink size={14} aria-hidden /><span className="sr-only"> (새 탭)</span></a>
        </div>
      </aside>
    </footer>
  );
}
