import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { JobsLanding } from "@/src/components/jobs/JobsLanding";
import { LinkCounts } from "@/src/components/ui/Landing";
import { getJobMarket } from "@/src/lib/api/job-market";
import { loadShareImage } from "@/src/lib/api/share-card";
import { describeJobs, filterLanding, getLandingDescription, getLandingStructuredData, landingHref, readLandingQuery, sortLanding } from "@/src/lib/job-landing";
import { openJobs, summarizeJobs } from "@/src/lib/job-market";
import { JOB_REGIONS } from "@/src/lib/job-regions";
import { findJobType, JOB_TYPE_GROUPS, JOB_TYPES, jobTypeHref, type JobType } from "@/src/lib/job-types";
import { getLandingMetadata, LEAST_LISTED, paginate, type LandingSearchParams } from "@/src/lib/landing";
import { serializeJsonLd, type Breadcrumb } from "@/src/lib/seo";

type Props = { params: Promise<{ typeSlug: string }>; searchParams: Promise<LandingSearchParams> };

const loadType = cache(async (slug: string) => {
  const type = findJobType(slug);
  if (!type) notFound();
  const market = await getJobMarket();
  const now = new Date();
  const all = openJobs(market, now);
  const jobs = all.filter(type.matches);
  return { type, market, now, all, jobs, summary: summarizeJobs(jobs, now, type.shift) };
});

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { type, market, summary } = await loadType((await params).typeSlug);
  const [path, query] = [jobTypeHref(type), readLandingQuery(await searchParams, type.sort)];
  return getLandingMetadata({
    title: `${type.heading} | 지역별 공고와 급여 비교 | 듀잇`,
    description: getLandingDescription(type.heading, summary, market.readAt),
    path, href: landingHref(path, query), page: query.page, isListed: summary.total >= LEAST_LISTED,
    image: await loadShareImage(path),
  });
}

export default async function JobTypePage({ params, searchParams }: Props) {
  const { type, market, now, all, jobs, summary } = await loadType((await params).typeSlug);
  const query = { ...readLandingQuery(await searchParams, type.sort), type: null, district: null };
  const path = jobTypeHref(type);
  const found = filterLanding(jobs, query);
  const page = paginate(sortLanding(found, query.sort), query.page);
  if (!page) redirect(landingHref(path, { ...query, page: 1 }));

  const subject = type.heading.replace(/ 채용$/, "");
  const shown = query.region ? summarizeJobs(found, now, type.shift) : summary;
  const breadcrumbs: Breadcrumb[] = [{ name: "듀잇", path: "/" }, { name: "간호 채용", path: "/jobs" }, { name: type.heading, path }];
  const linksTo = (group: JobType["group"]) => JOB_TYPES.filter((other) => other !== type && other.group === group)
    .map((other) => ({ label: other.label, href: jobTypeHref(other), count: all.filter(other.matches).length })).filter(({ count }) => count > 0);

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(getLandingStructuredData({
        path, name: type.heading, description: getLandingDescription(type.heading, summary, market.readAt),
        jobs: page.items, total: shown.total, breadcrumbs, readAt: market.readAt,
      })) }} />
      <JobsLanding path={path} breadcrumbs={breadcrumbs} heading={query.region ? `${query.region.label} ${type.heading}` : type.heading} intro={type.rule}
        sentences={describeJobs(query.region ? `${query.region.label} ${subject}` : subject, shown, market.readAt)} summary={shown}
        query={query} page={page} now={now}
        filters={[{
          label: "지역",
          options: [
            { label: "전체", count: jobs.length, href: landingHref(path, { ...query, region: null, page: 1 }), isCurrent: query.region == null },
            ...JOB_REGIONS.map((region) => ({ label: region.label, count: jobs.filter(({ regions }) => regions.includes(region.slug)).length, href: landingHref(path, { ...query, region, page: 1 }), isCurrent: query.region === region }))
              .filter(({ count, isCurrent }) => count > 0 || isCurrent),
          ],
        }]}>
        {(Object.keys(JOB_TYPE_GROUPS) as JobType["group"][]).map((group) => (
          <LinkCounts key={group} id={`types-${group}`} title={`${JOB_TYPE_GROUPS[group]}${group === "unit" ? "로" : "으로"} 찾기`} links={linksTo(group)} />
        ))}
      </JobsLanding>
    </>
  );
}
