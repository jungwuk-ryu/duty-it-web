import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { LinkCounts } from "@/src/components/ui/Landing";
import { VolunteersLanding } from "@/src/components/volunteers/VolunteersLanding";
import { loadShareImage } from "@/src/lib/api/share-card";
import { getVolunteerMarket } from "@/src/lib/api/volunteer-market";
import { JOB_REGIONS } from "@/src/lib/job-regions";
import { getLandingMetadata, LEAST_LISTED, paginate, type LandingSearchParams } from "@/src/lib/landing";
import { serializeJsonLd, type Breadcrumb } from "@/src/lib/seo";
import {
  describeVolunteers, filterPrograms, getVolunteersDescription, readVolunteerLandingQuery, sortPrograms, volunteerLandingHref,
} from "@/src/lib/volunteer-landing";
import { listOrganizers, openPrograms, summarizeVolunteers } from "@/src/lib/volunteer-market";
import { getVolunteerListStructuredData } from "@/src/lib/volunteer-seo";
import { findVolunteerType, VOLUNTEER_TYPES, volunteerTypeHref } from "@/src/lib/volunteer-types";
import { getVolunteerRegion, organizationHref } from "@/src/lib/volunteers";

type Props = { params: Promise<{ typeSlug: string }>; searchParams: Promise<LandingSearchParams> };

const loadType = cache(async (slug: string) => {
  const type = findVolunteerType(slug);
  if (!type) notFound();
  const market = await getVolunteerMarket();
  const now = new Date();
  const all = openPrograms(market, now);
  const programs = all.filter(type.matches);
  const summary = summarizeVolunteers(programs, now);
  const subject = type.heading.replace(/ 봉사활동$/, "");
  return { type, market, now, all, programs, summary, subject, description: getVolunteersDescription(subject, summary, market.readAt) };
});

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { type, summary, description } = await loadType((await params).typeSlug);
  const [path, query] = [volunteerTypeHref(type), readVolunteerLandingQuery(await searchParams)];
  return getLandingMetadata({
    title: `${type.heading} | 지역별 모집과 활동 요일 | 듀잇`, description,
    path, href: volunteerLandingHref(path, query), page: query.page, isListed: summary.total >= LEAST_LISTED,
    image: await loadShareImage(path),
  });
}

export default async function VolunteerTypePage({ params, searchParams }: Props) {
  const { type, market, now, all, programs, summary, subject, description } = await loadType((await params).typeSlug);
  const query = { ...readVolunteerLandingQuery(await searchParams), type: null, district: null };
  const path = volunteerTypeHref(type);
  const found = filterPrograms(programs, query);
  const page = paginate(sortPrograms(found, query.sort), query.page);
  if (!page) redirect(volunteerLandingHref(path, { ...query, page: 1 }));

  const breadcrumbs: Breadcrumb[] = [{ name: "듀잇", path: "/" }, { name: "봉사활동", path: "/volunteers" }, { name: type.heading, path }];
  const at = query.region ? `${query.region.label} ` : "";
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(getVolunteerListStructuredData({
        path, name: type.heading, description, programs: page.items, total: found.length, breadcrumbs, readAt: market.readAt,
      })) }} />
      <VolunteersLanding path={path} breadcrumbs={breadcrumbs} query={query} total={found.length} page={page} now={now}
        heading={`${at}${type.heading}`} intro={type.rule}
        sentences={describeVolunteers(`${at}${subject}`, query.region ? summarizeVolunteers(found, now) : summary, market.readAt)}
        filters={[{
          label: "지역",
          options: [
            { label: "전체", count: programs.length, href: volunteerLandingHref(path, { ...query, region: null, page: 1 }), isCurrent: query.region == null },
            ...JOB_REGIONS.map((region) => ({ label: region.label, count: programs.filter((program) => getVolunteerRegion(program) === region).length, href: volunteerLandingHref(path, { ...query, region, page: 1 }), isCurrent: query.region === region }))
              .filter(({ count, isCurrent }) => count > 0 || isCurrent),
          ],
        }]}>
        <LinkCounts id="type-organizers" title="봉사를 여러 개 모집하는 곳"
          links={listOrganizers(programs).slice(0, 20).map(({ id, name: label, count }) => ({ label, count, href: organizationHref(id) }))} />
        <LinkCounts id="other-types" title="다른 봉사활동"
          links={VOLUNTEER_TYPES.filter((other) => other !== type).map((other) => ({ label: other.label, href: volunteerTypeHref(other), count: all.filter(other.matches).length })).filter(({ count }) => count > 0)} />
      </VolunteersLanding>
    </>
  );
}
