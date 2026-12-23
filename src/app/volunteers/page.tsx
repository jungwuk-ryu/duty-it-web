import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import Breadcrumbs from "@/src/components/ui/Breadcrumbs";
import { ChipNav } from "@/src/components/ui/Landing";
import styles from "@/src/components/ui/landing.module.css";
import { VolunteerFiltersForm } from "@/src/components/volunteers/VolunteerFiltersForm";
import { VolunteerGrid } from "@/src/components/volunteers/VolunteerCard";
import { VolunteerGuide } from "@/src/components/volunteers/VolunteerGuide";
import { loadShareImage } from "@/src/lib/api/share-card";
import { getVolunteerMarketSoon } from "@/src/lib/api/volunteer-market";
import { fetchVolunteers, VolunteersFetchError } from "@/src/lib/api/volunteers";
import { JOB_REGIONS } from "@/src/lib/job-regions";
import { LANDING_PAGE_SIZE } from "@/src/lib/landing";
import { getVolunteersListMetadata, VOLUNTEERS_PAGE_DESCRIPTION, VOLUNTEERS_PAGE_HEADING } from "@/src/lib/list-seo";
import type { VolunteerProgram } from "@/src/lib/schemas/volunteer";
import { serializeJsonLd, type Breadcrumb } from "@/src/lib/seo";
import { describeVolunteers } from "@/src/lib/volunteer-landing";
import { openPrograms, summarizeVolunteers } from "@/src/lib/volunteer-market";
import {
  getVolunteerConditions, getVolunteerCursor, getVolunteerFilters, getVolunteersHref, VOLUNTEER_SORTS,
  type VolunteerFilters, type VolunteerSearchParams, type VolunteerSort,
} from "@/src/lib/volunteer-query";
import { getVolunteerListStructuredData } from "@/src/lib/volunteer-seo";
import { VOLUNTEER_TYPES, volunteerTypeHref } from "@/src/lib/volunteer-types";
import { getVolunteerRegion, volunteerRegionHref } from "@/src/lib/volunteers";

const breadcrumbs: Breadcrumb[] = [{ name: "듀잇", path: "/" }, { name: "봉사활동", path: "/volunteers" }];

type Props = { searchParams: Promise<VolunteerSearchParams> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  return getVolunteersListMetadata(await searchParams, await loadShareImage("/volunteers"));
}

export default async function VolunteersPage({ searchParams }: Props) {
  const params = await searchParams;
  const filters = getVolunteerFilters(params);
  const cursor = getVolunteerCursor(params);
  const [found, market] = await Promise.all([fetchVolunteersSafely(filters, cursor), getVolunteerMarketSoon()]);
  if (found == null) redirect(getVolunteersHref(filters));

  const now = new Date();
  const programs = found.content;
  const { hasNext, nextCursor } = found.pageInfo;
  const conditions = getVolunteerConditions(filters);
  const isFiltered = conditions.length > 0;
  const isFront = !isFiltered && !cursor;
  const open = market && openPrograms(market, now);
  const summary = open && summarizeVolunteers(open, now);

  return (
    <div className={styles.page}>
      {!isFiltered && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(getVolunteerListStructuredData({
          path: getVolunteersHref(filters, cursor), name: VOLUNTEERS_PAGE_HEADING, description: VOLUNTEERS_PAGE_DESCRIPTION, programs, breadcrumbs,
          total: summary?.total, readAt: market?.readAt,
        })) }} />
      )}
      <Breadcrumbs items={breadcrumbs} />
      <header className={styles.header}>
        <h1>{VOLUNTEERS_PAGE_HEADING}</h1>
        {isFront && (
          <p className={styles.answer}>
            {summary && market ? describeVolunteers("병원·보건", summary, market.readAt).join(" ") : VOLUNTEERS_PAGE_DESCRIPTION}
          </p>
        )}
      </header>

      <VolunteerFiltersForm key={getVolunteersHref(filters)} filters={{ ...filters, region: filters.region?.slug ?? "" }} />
      {isFront && <Browse open={open} />}

      <section aria-labelledby="volunteers-title" className={styles.list}>
        <div className={styles.toolbar}>
          <h2 id="volunteers-title">{isFiltered ? conditions.join(" · ") : cursor ? "이어지는 봉사" : "모집 중인 봉사"}</h2>
          <ul className={styles.sorts} aria-label="정렬">
            {(Object.entries(VOLUNTEER_SORTS) as [VolunteerSort, string][]).map(([sort, label]) => (
              <li key={sort}><Link href={getVolunteersHref({ ...filters, sort })} prefetch={false} rel="nofollow" scroll={false} aria-current={filters.sort === sort || undefined}>{label}</Link></li>
            ))}
            {(isFiltered || cursor) && <li><Link href="/volunteers">{isFiltered ? "조건 지우기" : "첫 페이지로"}</Link></li>}
          </ul>
        </div>
        {programs.length > 0 ? <VolunteerGrid programs={programs} now={now} /> : (
          <div className={styles.empty}>
            <p>조건에 맞는 봉사가 없어요. 요일이나 시간대를 적지 않은 봉사도 많으니 조건을 하나씩 빼 보세요.</p>
            <Link href="/volunteers">전체 봉사 보기<ArrowRight size={16} aria-hidden /></Link>
          </div>
        )}
        {hasNext && nextCursor && (
          <nav aria-label="봉사 목록 이동" className={styles.next}>
            <Link href={getVolunteersHref(filters, nextCursor)} rel="nofollow">다음 봉사 보기<ArrowRight size={16} aria-hidden /></Link>
          </nav>
        )}
      </section>
      {isFront && <VolunteerGuide />}
    </div>
  );
}

/** Ways in by kind and by region. Without counts while the programs are still being read. */
function Browse({ open }: { open: readonly VolunteerProgram[] | null }) {
  const regions = JOB_REGIONS.map((region) => ({ label: region.label, href: volunteerRegionHref(region), count: open?.filter((program) => getVolunteerRegion(program) === region).length }));
  const types = VOLUNTEER_TYPES.map((type) => ({ label: type.label, href: volunteerTypeHref(type), count: open?.filter(type.matches).length }));
  return (
    <div className={styles.browse}>
      <ChipNav label="종류" name="종류별 봉사활동" options={types.filter(({ count }) => count !== 0)} />
      <ChipNav label="지역" name="지역별 봉사활동" options={regions.filter(({ count }) => count !== 0)} />
    </div>
  );
}

async function fetchVolunteersSafely(filters: VolunteerFilters, cursor: string | null) {
  try {
    return await fetchVolunteers(filters, { cursor, size: LANDING_PAGE_SIZE });
  } catch (error) {
    if (cursor != null && error instanceof VolunteersFetchError && error.status === 400) return null;
    throw error;
  }
}
