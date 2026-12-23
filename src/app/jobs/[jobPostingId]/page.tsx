import type { Metadata } from "next";
import { JobDetail } from "@/src/components/jobs/JobDetail";
import { fetchJobDetail } from "@/src/lib/api/job-detail";
import { isJobOpen } from "@/src/lib/jobs";
import { getJobBrief, getJobBreadcrumbStructuredData, getJobCanonicalUrl, getJobMetadataDescription, getJobPageTitle, getJobStructuredData } from "@/src/lib/job-seo";
import { getPageMetadata, serializeJsonLd } from "@/src/lib/seo";

type Props = { params: Promise<{ jobPostingId: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const job = await fetchJobDetail((await params).jobPostingId);
  return getPageMetadata({
    title: getJobPageTitle(job),
    description: getJobMetadataDescription(job, getJobBrief(job)),
    url: getJobCanonicalUrl(job.id),
    index: isJobOpen(job),
  });
}

export default async function JobPostingPage({ params }: Props) {
  const job = await fetchJobDetail((await params).jobPostingId);
  const now = new Date();
  const brief = getJobBrief(job);
  const jobData = getJobStructuredData(job, now, brief);
  const breadcrumbs = getJobBreadcrumbStructuredData(job);

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jobData ? [breadcrumbs, jobData] : breadcrumbs) }} />
      <JobDetail job={job} brief={brief} now={now} />
    </>
  );
}
