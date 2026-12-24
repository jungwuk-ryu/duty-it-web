import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import Breadcrumbs from "@/src/components/ui/Breadcrumbs";
import { ChipNav, Pagination } from "@/src/components/ui/Landing";
import styles from "@/src/components/ui/landing.module.css";
import { SearchScopes, SingleWords } from "@/src/components/ui/SearchScopes";
import { VolunteerFiltersForm } from "@/src/components/volunteers/VolunteerFiltersForm";
import { VolunteerGrid } from "@/src/components/volunteers/VolunteerCard";
import { VolunteerGuide } from "@/src/components/volunteers/VolunteerGuide";
import { countFound } from "@/src/lib/api/search-counts";
import { loadShareImage } from "@/src/lib/api/share-card";
import { getVolunteerMarket, getVolunteerMarketSoon } from "@/src/lib/api/volunteer-market";
import { fetchVolunteers, VolunteersFetchError } from "@/src/lib/api/volunteers";
import { JOB_REGIONS } from "@/src/lib/job-regions";
import { LANDING_PAGE_SIZE, paginate } from "@/src/lib/landing";
import { getVolunteersListMetadata, VOLUNTEERS_PAGE_DESCRIPTION, VOLUNTEERS_PAGE_HEADING } from "@/src/lib/list-seo";
import type { VolunteerProgram } from "@/src/lib/schemas/volunteer";
import { serializeJsonLd, type Breadcrumb } from "@/src/lib/seo";
import { describeVolunteers } from "@/src/lib/volunteer-landing";
import { openPrograms, summarizeVolunteers } from "@/src/lib/volunteer-market";
import {
  getVolunteerConditions, getVolunteerFilters, getVolunteersHref, getVolunteersPosition, isKeptCategory, VOLUNTEER_SORTS,
  type VolunteerFilters, type VolunteerSearchParams, type VolunteersPosition, type VolunteerSort,
} from "@/src/lib/volunteer-query";
import { findPrograms } from "@/src/lib/volunteer-search";
import { getVolunteerListStructuredData } from "@/src/lib/volunteer-seo";
import { findVolunteerType, VOLUNTEER_TYPES, volunteerTypeHref } from "@/src/lib/volunteer-types";
import { getVolunteerRegion, volunteerRegionHref } from "@/src/lib/volunteers";

const breadcrumbs: Breadcrumb[] = [{ name: "듀잇", path: "/" }, { name: "봉사활동", path: "/volunteers" }];

type Props = { searchParams: Promise<VolunteerSearchParams> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  return getVolunteersListMetadata(await searchParams, await loadShareImage("/volunteers"));
}

export default async function VolunteersPage({ searchParams }: Props) {
  const params = await searchParams;
  const [filters, position] = [getVolunteerFilters(params), getVolunteersPosition(params)];
  const isKept = isKeptCategory(filters);
  // Of the others the API has the list, and what the site keeps only points the way.
  const market = isKept ? await getVolunteerMarket() : await getVolunteerMarketSoon();
  const now = new Date();
  const open = market ? openPrograms(market, now) : [];
  const list = isKept ? findKept(open, filters, position) : await fetchOthers(filters, position);
  if (!list) redirect(getVolunteersHref(filters));

  const { programs, total } = list;
  const conditions = [...getVolunteerConditions(filters), ...list.kind ? [list.kind] : []];
  const isFiltered = conditions.length > 0;
  const isFront = !isFiltered && position.page === 1;

  return (
    <div className={styles.page}>
      {market && !isFiltered && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(getVolunteerListStructuredData({
          path: getVolunteersHref(filters, position), name: VOLUNTEERS_PAGE_HEADING, description: VOLUNTEERS_PAGE_DESCRIPTION, programs, breadcrumbs,
          total, readAt: market.readAt,
        })) }} />
      )}
      <Breadcrumbs items={breadcrumbs} />
      <header className={styles.header}>
        <h1>{VOLUNTEERS_PAGE_HEADING}</h1>
        {market && isFront && <p className={styles.answer}>{describeVolunteers("병원·보건", summarizeVolunteers(open, now), market.readAt).join(" ")}</p>}
      </header>

      <VolunteerFiltersForm key={getVolunteersHref(filters)} filters={{ ...filters, region: filters.region?.slug ?? "" }} />
      {filters.keyword && <div className={styles.browse}><SearchScopes keyword={filters.keyword} current="volunteers" counts={await countFound(filters.keyword)} /></div>}
      {isFront && <Browse open={open} />}

      <section aria-labelledby="volunteers-title" className={styles.list}>
        <div className={styles.toolbar}>
          <h2 id="volunteers-title">{isFiltered ? conditions.join(" · ") : "모집 중인 봉사"}{total != null && <> <span>{total.toLocaleString("ko-KR")}개</span></>}</h2>
          <ul className={styles.sorts} aria-label="정렬">
            {programs.length > 1 && (Object.entries(VOLUNTEER_SORTS) as [VolunteerSort, string][]).map(([sort, label]) => (
              <li key={sort}><Link href={getVolunteersHref({ ...filters, sort })} prefetch={false} rel="nofollow" scroll={false} aria-current={filters.sort === sort || undefined}>{label}</Link></li>
            ))}
            {isFiltered && <li><Link href="/volunteers">조건 지우기</Link></li>}
          </ul>
        </div>
        {isFiltered && list.narrow}
        {programs.length > 0 ? <VolunteerGrid programs={programs} now={now} /> : (
          <>
            {isKept && (
              <SingleWords keyword={filters.keyword} search={(keyword) => ({
                href: getVolunteersHref({ ...filters, keyword }), count: findPrograms(open, { ...filters, keyword }).length,
              })} />
            )}
            <div className={styles.empty}>
              <p>
                조건에 맞는 봉사가 없어요. {filters.days.length + filters.times.length > 0
                  ? "요일이나 시간대를 적지 않은 봉사도 많으니 조건을 하나씩 빼 보세요."
                  : "검색어를 줄이거나 조건을 하나씩 빼 보세요."}
              </p>
              {filters.keyword.length > 1 && !filters.category
                ? <Link href={getVolunteersHref({ ...filters, type: null, category: "care" })} rel="nofollow">돌봄 봉사에서 찾기<ArrowRight size={16} aria-hidden /></Link>
                : <Link href="/volunteers">전체 봉사 보기<ArrowRight size={16} aria-hidden /></Link>}
            </div>
            <Browse open={open} />
          </>
        )}
        {list.onwards}
      </section>
      {isFront && <VolunteerGuide />}
    </div>
  );
}

type ProgramList = {
  programs: VolunteerProgram[];
  /** Unknown to the API. */
  total?: number;
  /** The label of the kind it was narrowed down to, and the ways to do so. */
  kind?: string;
  narrow?: ReactNode;
  /** The way to the other pages. */
  onwards: ReactNode;
};

/** Null past the last page. */
function findKept(open: readonly VolunteerProgram[], filters: VolunteerFilters, { page = 1 }: VolunteersPosition): ProgramList | null {
  const kind = filters.type ? findVolunteerType(filters.type) : null;
  const fitting = findPrograms(open, filters);
  const found = kind ? fitting.filter(kind.matches) : fitting;
  const shown = paginate(found, page);
  const kinds = VOLUNTEER_TYPES.map(({ slug, label, matches }) => ({
    label, href: getVolunteersHref({ ...filters, type: slug }), count: fitting.filter(matches).length, isCurrent: filters.type === slug,
  })).filter(({ count, isCurrent }) => isCurrent || (count > 0 && count < fitting.length));
  return shown && {
    programs: shown.items, total: found.length, kind: kind?.label,
    narrow: kinds.length > 0 && (
      <ChipNav label="종류" name="종류로 좁히기" isFilter
        options={[{ label: "전체", href: getVolunteersHref({ ...filters, type: null }), count: fitting.length, isCurrent: !filters.type }, ...kinds]} />
    ),
    onwards: shown.pages > 1 && <Pagination page={page} pages={shown.pages} href={(number) => getVolunteersHref(filters, { page: number })} />,
  };
}

/** Null where the cursor is too old to go on from. */
async function fetchOthers(filters: VolunteerFilters, { cursor = null }: VolunteersPosition): Promise<ProgramList | null> {
  try {
    const { content, pageInfo: { hasNext, nextCursor } } = await fetchVolunteers(filters, { cursor, size: LANDING_PAGE_SIZE });
    return {
      programs: content,
      onwards: hasNext && nextCursor && (
        <nav aria-label="봉사 목록 이동" className={styles.next}>
          <Link href={getVolunteersHref(filters, { cursor: nextCursor })} rel="nofollow">다음 봉사 보기<ArrowRight size={16} aria-hidden /></Link>
        </nav>
      ),
    };
  } catch (error) {
    if (cursor != null && error instanceof VolunteersFetchError && error.status === 400) return null;
    throw error;
  }
}

/** Ways in by kind and by region. */
function Browse({ open }: { open: readonly VolunteerProgram[] }) {
  const regions = JOB_REGIONS.map((region) => ({ label: region.label, href: volunteerRegionHref(region), count: open.filter((program) => getVolunteerRegion(program) === region).length }));
  const types = VOLUNTEER_TYPES.map((type) => ({ label: type.label, href: volunteerTypeHref(type), count: open.filter(type.matches).length }));
  return (
    <div className={styles.browse}>
      <ChipNav label="종류" name="종류별 봉사활동" options={types.filter(({ count }) => count > 0)} />
      <ChipNav label="지역" name="지역별 봉사활동" options={regions.filter(({ count }) => count > 0)} />
    </div>
  );
}
