import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { JobsLanding } from "@/src/components/jobs/JobsLanding";
import { LinkCounts } from "@/src/components/ui/Landing";
import { getJobMarket } from "@/src/lib/api/job-market";
import { loadShareImage } from "@/src/lib/api/share-card";
import { jobEmployerHref, listEmployers } from "@/src/lib/job-employers";
import { describeJobs, filterLanding, getLandingDescription, getLandingStructuredData, landingHref, readLandingQuery, sortLanding } from "@/src/lib/job-landing";
import { openJobs, summarizeJobs } from "@/src/lib/job-market";
import { findJobRegion, JOB_REGIONS, jobRegionHref } from "@/src/lib/job-regions";
import { JOB_TYPES } from "@/src/lib/job-types";
import { getLandingMetadata, LEAST_LISTED, paginate, type LandingSearchParams } from "@/src/lib/landing";
import { serializeJsonLd, type Breadcrumb } from "@/src/lib/seo";

type Props = { params: Promise<{ regionSlug: string }>; searchParams: Promise<LandingSearchParams> };

const loadRegion = cache(async (slug: string) => {
  const region = findJobRegion(slug);
  if (!region) notFound();
  const market = await getJobMarket();
  const now = new Date();
  const all = openJobs(market, now);
  const jobs = all.filter(({ regions }) => regions.includes(region.slug));
  return { region, market, now, all, jobs, summary: summarizeJobs(jobs) };
});

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { region, market, summary } = await loadRegion((await params).regionSlug);
  const [path, query] = [jobRegionHref(region), readLandingQuery(await searchParams)];
  return getLandingMetadata({
    title: `${region.label} 간호사 채용 | 신규·3교대·상근 공고 모음 | 듀잇`,
    description: getLandingDescription(`${region.label} 간호사 채용`, summary, market.readAt),
    path, href: landingHref(path, query), page: query.page, isListed: summary.total >= LEAST_LISTED,
    image: await loadShareImage(path),
  });
}

export default async function JobRegionPage({ params, searchParams }: Props) {
  const { region, market, now, all, jobs, summary } = await loadRegion((await params).regionSlug);
  const query = { ...readLandingQuery(await searchParams), region: null };
  const path = jobRegionHref(region);
  const found = filterLanding(jobs, query);
  const page = paginate(sortLanding(found, query.sort), query.page);
  if (!page) redirect(landingHref(path, { ...query, page: 1 }));

  const isFiltered = query.type != null || query.district != null;
  const subject = [region.label, query.district, query.type ? query.type.heading.replace(/ 채용$/, "") : "간호사"].filter(Boolean).join(" ");
  const shown = isFiltered ? summarizeJobs(found, now, query.type?.shift) : summary;
  const heading = `${subject} 채용`;
  const breadcrumbs: Breadcrumb[] = [{ name: "듀잇", path: "/" }, { name: "간호 채용", path: "/jobs" }, { name: `${region.label} 간호사 채용`, path }];
  const inType = filterLanding(jobs, { ...query, district: null });
  const inDistrict = filterLanding(jobs, { ...query, type: null });
  const employers = listEmployers(jobs);

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(getLandingStructuredData({
        path, name: `${region.label} 간호사 채용`, description: getLandingDescription(`${region.label} 간호사 채용`, summary, market.readAt),
        jobs: page.items, total: shown.total, breadcrumbs, readAt: market.readAt,
        about: { "@type": "AdministrativeArea", name: region.name, address: { "@type": "PostalAddress", addressCountry: "KR", addressRegion: region.name } },
      })) }} />
      <JobsLanding path={path} breadcrumbs={breadcrumbs} heading={heading} sentences={describeJobs(subject, shown, market.readAt)} summary={shown}
        query={query} page={page} now={now}
        filters={[
          {
            label: "조건",
            options: [
              { label: "전체", count: inDistrict.length, href: landingHref(path, { ...query, type: null, page: 1 }), isCurrent: query.type == null },
              ...JOB_TYPES.map((type) => ({ label: type.label, count: inDistrict.filter(type.matches).length, href: landingHref(path, { ...query, type, page: 1 }), isCurrent: query.type === type }))
                .filter(({ count, isCurrent }) => count > 0 || isCurrent),
            ],
          },
          {
            label: "시·군·구",
            options: [
              { label: "전체", count: inType.length, href: landingHref(path, { ...query, district: null, page: 1 }), isCurrent: query.district == null },
              ...summarizeJobs(inType).districts.map(({ key, count }) => ({ label: key, count, href: landingHref(path, { ...query, district: key, page: 1 }), isCurrent: query.district === key })),
            ],
          },
        ]}>
        <LinkCounts id="region-employers" title={`${region.label}에서 공고를 여러 건 올린 곳`}
          links={employers.slice(0, 20).map(({ id, name, jobs: { length } }) => ({ label: name, href: jobEmployerHref(id), count: length }))} />
        <LinkCounts id="other-regions" title="다른 지역 간호사 채용"
          links={JOB_REGIONS.filter((other) => other !== region).map((other) => ({ label: other.label, href: jobRegionHref(other), count: all.filter(({ regions }) => regions.includes(other.slug)).length })).filter(({ count }) => count > 0)} />
      </JobsLanding>
    </>
  );
}
