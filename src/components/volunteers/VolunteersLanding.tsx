import type { ReactNode } from "react";
import { Landing, type LandingFilter } from "@/src/components/ui/Landing";
import type { Breadcrumb } from "@/src/lib/seo";
import { VOLUNTEER_SORTS, type VolunteerSort } from "@/src/lib/volunteer-query";
import type { VolunteerProgram } from "@/src/lib/schemas/volunteer";
import { volunteerLandingHref, type VolunteerLandingQuery } from "@/src/lib/volunteer-landing";
import { VolunteerGrid } from "./VolunteerCard";

/** Open programs with something in common. */
export function VolunteersLanding({ path, breadcrumbs, heading, intro, sentences, filters, query, total, page, now, children }: {
  path: string;
  breadcrumbs: readonly Breadcrumb[];
  heading: string;
  intro?: string;
  sentences: string[];
  filters: LandingFilter[];
  query: VolunteerLandingQuery;
  total: number;
  page: { items: VolunteerProgram[]; pages: number };
  now: Date;
  children?: ReactNode;
}) {
  const isFiltered = query.type != null || query.region != null || query.district != null;
  return (
    <Landing breadcrumbs={breadcrumbs} heading={heading} intro={intro} sentences={sentences}
      list={{
        title: isFiltered ? "조건에 맞는 봉사" : "모집 중인 봉사", total, unit: "개", filters,
        sorts: (Object.entries(VOLUNTEER_SORTS) as [VolunteerSort, string][]).map(([sort, label]) => ({ label, href: volunteerLandingHref(path, { ...query, sort, page: 1 }), isCurrent: query.sort === sort })),
        grid: <VolunteerGrid programs={page.items} now={now} />,
        empty: isFiltered
          ? { message: "조건에 맞는 봉사가 지금은 없어요.", label: "조건 지우기", href: path }
          : { message: "지금은 모집 중인 봉사가 없어요.", label: "전체 봉사 보기", href: "/volunteers" },
        page: query.page, pages: page.pages, pageHref: (number) => volunteerLandingHref(path, { ...query, page: number }),
      }}>
      {children}
    </Landing>
  );
}
