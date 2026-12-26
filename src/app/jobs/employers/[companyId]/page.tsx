import { ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { cache } from "react";
import { JobsLanding } from "@/src/components/jobs/JobsLanding";
import { LinkCounts } from "@/src/components/ui/Landing";
import styles from "@/src/components/ui/landing.module.css";
import { fetchCompany } from "@/src/lib/api/company";
import { getJobMarket } from "@/src/lib/api/job-market";
import { loadShareImage } from "@/src/lib/api/share-card";
import { tidyAddress } from "@/src/lib/job-brief/address";
import { employeeCount } from "@/src/lib/job-brief/employer";
import { FACILITY_LABELS } from "@/src/lib/job-brief/facility";
import { homepage } from "@/src/lib/job-brief/homepage";
import { jobEmployerHref, LEAST_EMPLOYER_JOBS, listEmployers } from "@/src/lib/job-employers";
import { describeJobs, filterLanding, getLandingDescription, getLandingStructuredData, landingHref, readLandingQuery, sortLanding } from "@/src/lib/job-landing";
import { getSharedArea, openJobs, summarizeJobs } from "@/src/lib/job-market";
import { findJobRegion, jobRegionHref } from "@/src/lib/job-regions";
import { JOB_TYPES, jobTypeHref } from "@/src/lib/job-types";
import { getLandingMetadata, paginate, type LandingSearchParams } from "@/src/lib/landing";
import { serializeJsonLd, type Breadcrumb } from "@/src/lib/seo";

type Props = { params: Promise<{ companyId: string }>; searchParams: Promise<LandingSearchParams> };

const loadEmployer = cache(async (id: string) => {
  const [company, market] = await Promise.all([fetchCompany(id), getJobMarket()]);
  const now = new Date();
  const all = openJobs(market, now);
  const jobs = all.filter(({ job }) => job.company.id === company.id);
  const [name, area, summary] = [company.corpNm || "채용 기관", getSharedArea(jobs), summarizeJobs(jobs)];
  return {
    company, name, area, market, now, all, jobs, summary,
    // Many share a name with another elsewhere.
    description: getLandingDescription(`${area ? `${area} ` : ""}${name} 간호사 채용`, summary, market.readAt),
  };
});

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { company, name, area, summary, description } = await loadEmployer((await params).companyId);
  const [path, query] = [jobEmployerHref(company.id), readLandingQuery(await searchParams)];
  return getLandingMetadata({
    title: `${name} 간호사 채용 | ${area ?? "모집 중인"} 공고 모음 | 듀잇`, description,
    path, href: landingHref(path, query), page: query.page, isListed: summary.total >= LEAST_EMPLOYER_JOBS,
    image: await loadShareImage(path),
  });
}

export default async function JobEmployerPage({ params, searchParams }: Props) {
  const { company, name, market, now, all, jobs, summary, description } = await loadEmployer((await params).companyId);
  const query = { ...readLandingQuery(await searchParams), region: null, district: null };
  const path = jobEmployerHref(company.id);
  const found = filterLanding(jobs, query);
  const page = paginate(sortLanding(found, query.sort), query.page);
  if (!page) redirect(landingHref(path, { ...query, page: 1 }));

  const shown = query.type ? summarizeJobs(found, now, query.type.shift) : summary;
  const region = findJobRegion(jobs[0]?.regions[0] ?? "");
  const facility = jobs[0]?.brief.facility ?? "OTHER";
  const employees = employeeCount(company);
  const site = homepage(company.homePg);
  const address = tidyAddress(company.corpAddr);
  const breadcrumbs: Breadcrumb[] = [
    { name: "듀잇", path: "/" }, { name: "간호 채용", path: "/jobs" },
    ...(region ? [{ name: region.label, path: jobRegionHref(region) }] : []),
    { name: `${name} 간호사 채용`, path },
  ];
  const facts: [string, React.ReactNode][] = [
    ["기관 유형", facility === "OTHER" ? null : FACILITY_LABELS[facility]],
    ["업종", company.indTpCdNm],
    ["직원", employees == null ? null : `${employees.toLocaleString("ko-KR")}명`],
    ["주소", address],
    ["홈페이지", site && <a href={site.url} target="_blank" rel="noopener noreferrer nofollow">{site.label}<ExternalLink size={14} aria-hidden /><span className="sr-only"> (새 탭)</span></a>],
  ];
  const near = region ? listEmployers(all.filter(({ regions }) => regions.includes(region.slug))).filter(({ id }) => id !== company.id) : [];

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(getLandingStructuredData({
        path, name: `${name} 간호사 채용`, description,
        jobs: page.items, total: summary.total, breadcrumbs, readAt: market.readAt,
        about: { "@type": "Organization", name, ...(site ? { url: site.url } : {}), ...(address ? { address } : {}) },
      })) }} />
      <JobsLanding path={path} breadcrumbs={breadcrumbs} heading={`${name} 간호사 채용`} sentences={describeJobs(`${name} 간호사`, shown, market.readAt)}
        summary={shown} query={query} page={page} now={now}
        before={facts.some(([, value]) => value) && (
          <dl className={styles.facts}>{facts.filter(([, value]) => value).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
        )}
        filters={[{
          label: "조건",
          options: [
            { label: "전체", count: jobs.length, href: landingHref(path, { ...query, type: null, page: 1 }), isCurrent: query.type == null },
            ...JOB_TYPES.map((type) => ({ label: type.label, count: jobs.filter(type.matches).length, href: landingHref(path, { ...query, type, page: 1 }), isCurrent: query.type === type }))
              // A filter that keeps everything is none.
              .filter(({ count, isCurrent }) => (count > 0 && count < jobs.length) || isCurrent),
          ],
        }]}>
        <LinkCounts id="near-employers" title={`${region?.label ?? ""}에서 공고를 여러 건 올린 다른 곳`}
          links={near.slice(0, 16).map((employer) => ({ label: employer.name, href: jobEmployerHref(employer.id), count: employer.jobs.length }))} />
        <LinkCounts id="employer-types" title="조건으로 찾기"
          links={JOB_TYPES.filter((type) => jobs.some(type.matches)).map((type) => ({ label: type.label, href: jobTypeHref(type), count: all.filter(type.matches).length }))} />
      </JobsLanding>
    </>
  );
}
