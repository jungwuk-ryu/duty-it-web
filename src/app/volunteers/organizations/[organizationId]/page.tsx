import type { Metadata } from "next";
import { Landing } from "@/src/components/ui/Landing";
import styles from "@/src/components/ui/landing.module.css";
import { VolunteerGrid } from "@/src/components/volunteers/VolunteerCard";
import { loadShareImage } from "@/src/lib/api/share-card";
import { fetchVolunteerOrganization } from "@/src/lib/api/volunteer-detail";
import { getPageMetadata, serializeJsonLd, SITE_ORIGIN, type Breadcrumb } from "@/src/lib/seo";
import { byRecruitmentEnd } from "@/src/lib/volunteer-market";
import { getVolunteerListStructuredData, isVolunteerListed } from "@/src/lib/volunteer-seo";
import { areaText, getVolunteerRegion, organizationHref, recruitment, volunteerRegionHref } from "@/src/lib/volunteers";

type Props = { params: Promise<{ organizationId: string }> };

/** One program is found by its own page. */
const LEAST_PROGRAMS = 2;
const MOST_PAST = 12;

async function loadOrganization(id: string) {
  const { organization, programs } = await fetchVolunteerOrganization(id);
  const now = new Date();
  const isOpen = (program: (typeof programs)[number]) => recruitment(program, now).status !== "CLOSED";
  const open = byRecruitmentEnd(programs.filter(isOpen));
  const area = areaText({ ...organization, title: "", place: null, tags: [] });
  return {
    organization, now, open, area,
    past: programs.filter((program) => !isOpen(program)),
    description: [
      `${organization.name}${area ? `(${area})` : ""} 봉사활동.`,
      open.length > 0 ? `지금 모집 중인 봉사 ${open.length}개: ${open.slice(0, 2).map(({ title }) => title).join(", ")}${open.length > 2 ? " 등" : ""}.` : "지금 모집 중인 봉사는 없습니다.",
      "하는 일과 활동 요일, 모집 마감일을 확인하세요.",
    ].join(" "),
  };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { organization, now, open, description } = await loadOrganization((await params).organizationId);
  return getPageMetadata({
    title: `${organization.name} 봉사활동 | 모집 중인 봉사 모음 | 듀잇`, description,
    url: `${SITE_ORIGIN}${organizationHref(organization.id)}`, image: await loadShareImage(organizationHref(organization.id)),
    index: open.filter((program) => isVolunteerListed(program, now)).length >= LEAST_PROGRAMS,
  });
}

export default async function VolunteerOrganizationPage({ params }: Props) {
  const { organization, now, open, past, area, description } = await loadOrganization((await params).organizationId);
  const region = getVolunteerRegion(organization);
  const path = organizationHref(organization.id);
  const name = `${organization.name} 봉사활동`;
  const breadcrumbs: Breadcrumb[] = [
    { name: "듀잇", path: "/" }, { name: "봉사활동", path: "/volunteers" },
    ...(region ? [{ name: region.label, path: volunteerRegionHref(region) }] : []),
    { name, path },
  ];
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(getVolunteerListStructuredData({
        path, name, description, programs: open, total: open.length, breadcrumbs, about: { "@type": "Organization", name: organization.name },
      })) }} />
      <Landing breadcrumbs={breadcrumbs} heading={name}
        sentences={[
          area ? `${area}에 있는 기관이에요.` : "",
          open.length > 0 ? `지금 ${open.length}개의 봉사를 모집하고 있어요.` : "지금 모집하는 봉사가 없어요.",
        ].filter(Boolean)}
        list={{
          title: "모집 중인 봉사", total: open.length, unit: "개", sorts: [], filters: [], grid: <VolunteerGrid programs={open} now={now} />,
          empty: region
            ? { message: "지금 모집하는 봉사가 없어요.", label: `${region.label}의 다른 봉사 보기`, href: volunteerRegionHref(region) }
            : { message: "지금 모집하는 봉사가 없어요.", label: "전체 봉사 보기", href: "/volunteers" },
          page: 1, pages: 1, pageHref: () => path,
        }}>
        {past.length > 0 && (
          <section aria-labelledby="past-title" className={styles.list}>
            <div className={styles.toolbar}><h2 id="past-title">지난 모집 <span>{past.length}개</span></h2></div>
            <VolunteerGrid programs={past.slice(0, MOST_PAST)} now={now} />
          </section>
        )}
      </Landing>
    </>
  );
}
