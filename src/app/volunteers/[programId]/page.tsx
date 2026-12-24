import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { RelatedVolunteers } from "@/src/components/volunteers/RelatedVolunteers";
import { VolunteerDetail } from "@/src/components/volunteers/VolunteerDetail";
import { loadShareImage } from "@/src/lib/api/share-card";
import { fetchVolunteer } from "@/src/lib/api/volunteer-detail";
import { getVolunteerMarketSoon } from "@/src/lib/api/volunteer-market";
import { getBreadcrumbList, getPageMetadata, serializeJsonLd } from "@/src/lib/seo";
import { getProgramRecruitment } from "@/src/lib/volunteer-detail";
import { openPrograms } from "@/src/lib/volunteer-market";
import { getVolunteerBreadcrumbs, getVolunteerDescription, getVolunteerPageTitle, getVolunteerStructuredData, getVolunteerUrl, isVolunteerListed } from "@/src/lib/volunteer-seo";
import { getProgramHref } from "@/src/lib/volunteers";

type Props = { params: Promise<{ programId: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const detail = await fetchVolunteer((await params).programId);
  return getPageMetadata({
    title: getVolunteerPageTitle(detail.summary),
    description: getVolunteerDescription(detail),
    url: getVolunteerUrl(detail.summary.id), image: await loadShareImage(`/volunteers/${detail.summary.id}`),
    index: isVolunteerListed({ ...detail.summary, recruitEndDate: getProgramRecruitment(detail).last }),
  });
}

export default async function VolunteerPage({ params }: Props) {
  const [detail, market] = await Promise.all([fetchVolunteer((await params).programId), getVolunteerMarketSoon()]);
  const { summary: program } = detail;
  if (program.eventId != null) redirect(getProgramHref(program));

  const now = new Date();
  const posting = getVolunteerStructuredData(detail, now);
  const breadcrumbs = getBreadcrumbList(getVolunteerBreadcrumbs(program));

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(posting ? [breadcrumbs, posting] : breadcrumbs) }} />
      <VolunteerDetail detail={detail} now={now}>
        <RelatedVolunteers programs={market ? openPrograms(market, now) : []} target={program} now={now} />
      </VolunteerDetail>
    </>
  );
}
