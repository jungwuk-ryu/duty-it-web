import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { LinkCounts } from "@/src/components/ui/Landing";
import { VolunteersLanding } from "@/src/components/volunteers/VolunteersLanding";
import { loadShareImage } from "@/src/lib/api/share-card";
import { getVolunteerMarket } from "@/src/lib/api/volunteer-market";
import { findJobRegion, JOB_REGIONS } from "@/src/lib/job-regions";
import { getLandingMetadata, LEAST_LISTED, paginate, type LandingSearchParams } from "@/src/lib/landing";
import { serializeJsonLd, type Breadcrumb } from "@/src/lib/seo";
import {
  describeVolunteers, filterPrograms, getVolunteersDescription, readVolunteerLandingQuery, sortPrograms, volunteerLandingHref,
} from "@/src/lib/volunteer-landing";
import { listOrganizers, openPrograms, summarizeVolunteers } from "@/src/lib/volunteer-market";
import { getVolunteerListStructuredData } from "@/src/lib/volunteer-seo";
import { VOLUNTEER_TYPES } from "@/src/lib/volunteer-types";
import { getVolunteerRegion, organizationHref, volunteerRegionHref } from "@/src/lib/volunteers";

type Props = { params: Promise<{ regionSlug: string }>; searchParams: Promise<LandingSearchParams> };

const loadRegion = cache(async (slug: string) => {
  const region = findJobRegion(slug);
  if (!region) notFound();
  const market = await getVolunteerMarket();
  const now = new Date();
  const all = openPrograms(market, now);
  const programs = filterPrograms(all, { region, type: null, district: null });
  const summary = summarizeVolunteers(programs, now);
  return { region, market, now, all, programs, summary, description: getVolunteersDescription(`${region.label} 병원·보건`, summary, market.readAt) };
});

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { region, summary, description } = await loadRegion((await params).regionSlug);
  const [path, query] = [volunteerRegionHref(region), readVolunteerLandingQuery(await searchParams)];
  return getLandingMetadata({
    title: `${region.label} 병원 봉사활동 | 보건소·헌혈·요양병원 봉사 모집 | 듀잇`, description,
    path, href: volunteerLandingHref(path, query), page: query.page, isListed: summary.total >= LEAST_LISTED,
    image: await loadShareImage(path),
  });
}

export default async function VolunteerRegionPage({ params, searchParams }: Props) {
  const { region, market, now, all, programs, summary, description } = await loadRegion((await params).regionSlug);
  const query = { ...readVolunteerLandingQuery(await searchParams), region: null };
  const path = volunteerRegionHref(region);
  const found = filterPrograms(programs, query);
  const page = paginate(sortPrograms(found, query.sort), query.page);
  if (!page) redirect(volunteerLandingHref(path, { ...query, page: 1 }));

  const name = `${region.label} 병원·보건 봉사활동`;
  const place = [region.label, query.district].filter(Boolean).join(" ");
  const breadcrumbs: Breadcrumb[] = [{ name: "듀잇", path: "/" }, { name: "봉사활동", path: "/volunteers" }, { name, path }];
  const inDistrict = filterPrograms(programs, { ...query, type: null });
  const ofType = filterPrograms(programs, { ...query, district: null });
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(getVolunteerListStructuredData({
        path, name, description, programs: page.items, total: found.length, breadcrumbs, readAt: market.readAt,
        about: { "@type": "AdministrativeArea", name: region.name },
      })) }} />
      <VolunteersLanding path={path} breadcrumbs={breadcrumbs} query={query} total={found.length} page={page} now={now}
        heading={`${place} ${query.type?.heading ?? "병원·보건 봉사활동"}`}
        sentences={describeVolunteers(`${place} ${query.type?.label ?? "병원·보건"}`, found === programs ? summary : summarizeVolunteers(found, now), market.readAt)}
        filters={[{
          label: "종류",
          options: [
            { label: "전체", count: inDistrict.length, href: volunteerLandingHref(path, { ...query, type: null, page: 1 }), isCurrent: query.type == null },
            ...VOLUNTEER_TYPES.map((type) => ({ label: type.label, count: inDistrict.filter(type.matches).length, href: volunteerLandingHref(path, { ...query, type, page: 1 }), isCurrent: query.type === type }))
              .filter(({ count, isCurrent }) => count > 0 || isCurrent),
          ],
        }, {
          label: "시·군·구",
          options: [
            { label: "전체", count: ofType.length, href: volunteerLandingHref(path, { ...query, district: null, page: 1 }), isCurrent: query.district == null },
            ...summary.districts.map(({ key }) => ({ label: key, count: ofType.filter(({ sigungu }) => sigungu === key).length, href: volunteerLandingHref(path, { ...query, district: key, page: 1 }), isCurrent: query.district === key }))
              .filter(({ count, isCurrent }) => count > 0 || isCurrent),
          ],
        }]}>
        <LinkCounts id="region-organizers" title={`${region.label}에서 봉사를 여러 개 모집하는 곳`}
          links={listOrganizers(programs).slice(0, 20).map(({ id, name: label, count }) => ({ label, count, href: organizationHref(id) }))} />
        <LinkCounts id="other-regions" title="다른 지역 봉사활동"
          links={JOB_REGIONS.filter((other) => other !== region).map((other) => ({ label: other.label, href: volunteerRegionHref(other), count: all.filter((program) => getVolunteerRegion(program) === other).length })).filter(({ count }) => count > 0)} />
      </VolunteersLanding>
    </>
  );
}
