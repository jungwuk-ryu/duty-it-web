import type { Metadata } from "next";
import { JobDetail } from "@/src/components/jobs/JobDetail";
import { PayComparison } from "@/src/components/jobs/PayComparison";
import { RelatedJobs } from "@/src/components/jobs/RelatedJobs";
import { fetchJobDetail } from "@/src/lib/api/job-detail";
import { getJobMarketSoon } from "@/src/lib/api/job-market";
import { loadShareImage } from "@/src/lib/api/share-card";
import { comparePay, openJobs, toMarketJob } from "@/src/lib/job-market";
import { isJobOpen } from "@/src/lib/jobs";
import { getJobBrief, getJobBreadcrumbStructuredData, getJobCanonicalUrl, getJobMetadataDescription, getJobPageTitle, getJobStructuredData } from "@/src/lib/job-seo";
import { getPageMetadata, serializeJsonLd } from "@/src/lib/seo";

type Props = { params: Promise<{ jobPostingId: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const job = await fetchJobDetail((await params).jobPostingId);
  const brief = getJobBrief(job);
  return getPageMetadata({
    title: getJobPageTitle(job),
    description: getJobMetadataDescription(job, brief),
    url: getJobCanonicalUrl(job.id), image: await loadShareImage(`/jobs/${job.id}`),
    index: isJobOpen(job) && !brief.mayBeOver,
  });
}

export default async function JobPostingPage({ params }: Props) {
  const [job, market] = await Promise.all([fetchJobDetail((await params).jobPostingId), getJobMarketSoon()]);
  const now = new Date();
  const brief = getJobBrief(job);
  const target = toMarketJob(job, brief);
  const jobs = market ? openJobs(market, now) : [];
  const comparison = brief.closing.isClosed ? null : comparePay(jobs, target);
  const jobData = getJobStructuredData(job, now, brief);
  const breadcrumbs = getJobBreadcrumbStructuredData(job);

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jobData ? [breadcrumbs, jobData] : breadcrumbs) }} />
      <JobDetail job={job} brief={brief} now={now}
        pay={comparison && market && { count: comparison.values.length, node: <PayComparison comparison={comparison} readAt={market.readAt} /> }}>
        <RelatedJobs jobs={jobs} target={target} now={now} />
      </JobDetail>
    </>
  );
}
