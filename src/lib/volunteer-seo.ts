import "server-only";

import { streetAddress } from "./job-brief/address";
import { textBlock } from "./job-brief/text";
import { dayText, periodText } from "./korean-day";
import type { VolunteerDetail, VolunteerProgram } from "./schemas/volunteer";
import { getBreadcrumbList, SITE_ORIGIN, type Breadcrumb } from "./seo";
import { getIsoDateTime, getKoreanDate } from "./seo-date";
import { WEBSITE_ID } from "./site-info";
import { isHttpUrl } from "./url";
import { getProgramRecruitment, readAiDetails } from "./volunteer-detail";
import {
  areaText, getProgramHref, getVolunteerRegion, isOnline, recordingPortals, recruitment, scheduleText, VOLUNTEER_PORTALS,
  volunteerHref, volunteerRegionHref,
} from "./volunteers";

export function getVolunteerUrl(id: number): string {
  return `${SITE_ORIGIN}${volunteerHref(id)}`;
}

/**
 * Whether a program's page has something of its own to find: near nursing work, open,
 * and told in more than a title. One made from a DuIt event is found by that event.
 */
export function isVolunteerListed(program: Pick<VolunteerProgram, "category" | "eventId" | "summary" | "status" | "recruitStartDate" | "recruitEndDate">, now = new Date()): boolean {
  return program.eventId == null && program.summary != null && ["NURSING", "MEDICAL_SITE", "HEALTH_CAMPAIGN"].includes(program.category)
    && recruitment(program, now).status !== "CLOSED";
}

export function getVolunteerPageTitle(program: VolunteerProgram): string {
  const { title, organization } = program;
  const squash = (text: string) => text.replace(/[^\p{L}\p{N}]/gu, "");
  const subject = squash(title).includes(squash(organization.name)) ? title : `${organization.name} ${title}`;
  const area = areaText(program);
  const where = area && area.length <= 12 ? `${area} 봉사활동` : "봉사활동";
  return subject.length > 48 ? `${subject} | 듀잇` : `${subject} | ${where} | 듀잇`;
}

export function getVolunteerDescription(detail: VolunteerDetail, now = new Date()): string {
  const { summary: program } = detail;
  const { organization, summary, weekdays, timeSlots } = program;
  const area = areaText(program);
  const portals = recordingPortals(program).map(({ short }) => short).join("·");
  const { status, first, last } = getProgramRecruitment(detail, now);
  return [
    `${organization.name}${area && area !== organization.name ? `(${area})` : ""} 봉사활동.`,
    summary && `${summary.replace(/[.\s]+$/, "")}.`,
    scheduleText(weekdays, timeSlots) && `활동은 ${scheduleText(weekdays, timeSlots)}.`,
    status === "CLOSED" ? "모집이 마감된 봉사입니다."
      : status !== "OPEN" || first == null || last == null ? null
      : first === last ? `모집 마감 ${dayText(last, now)}.` : `회차별 모집 마감 ${periodText(first, last, now)}.`,
    portals && status !== "CLOSED" ? `${portals}에서 신청할 수 있습니다.` : null,
  ].filter(Boolean).join(" ").replace(/\s+/g, " ");
}

export function getVolunteerBreadcrumbs(program: VolunteerProgram): Breadcrumb[] {
  const region = getVolunteerRegion(program);
  return [
    { name: "듀잇", path: "/" }, { name: "봉사활동", path: "/volunteers" },
    ...(region ? [{ name: region.label, path: volunteerRegionHref(region) }] : []),
    { name: program.title, path: volunteerHref(program.id) },
  ];
}

/**
 * Google takes volunteer positions as job postings of the type VOLUNTEER. Only what a
 * portal states goes in: the day recruiting began, the place, and the posting's text.
 */
export function getVolunteerStructuredData(detail: VolunteerDetail, now = new Date()) {
  const { summary: program, address } = detail;
  const { organization } = program;
  const { last } = getProgramRecruitment(detail, now);
  const session = detail.sessions.find((item) => recruitment(item, now).status === "OPEN" && isHttpUrl(item.applyUrl));
  const text = detail.content && textBlock(detail.content);
  const region = getVolunteerRegion(program);
  const posted = session?.recruitStartDate;
  if (!isVolunteerListed({ ...program, recruitEndDate: last }, now) || !session || !text || text.length < 60 || !posted || posted > getKoreanDate(now)! || !region || !address || isOnline(program)) return null;
  const sections = detail.ai ? readAiDetails(detail.ai.details) : [];
  const html = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return {
    "@context": "https://schema.org",
    "@type": "JobPosting", "@id": `${getVolunteerUrl(program.id)}#job`, url: getVolunteerUrl(program.id),
    title: program.title,
    description: [
      ...sections.map(({ heading, items }) => `<p><strong>${html(heading)}</strong></p><ul>${items.map((item) => `<li>${html(item)}</li>`).join("")}</ul>`),
      `<p><strong>모집 공고</strong></p>${text.split("\n").map((line) => `<p>${html(line)}</p>`).join("")}`,
    ].join(""),
    employmentType: "VOLUNTEER",
    identifier: { "@type": "PropertyValue", name: VOLUNTEER_PORTALS[session.source]?.name ?? "듀잇", value: session.sourceId },
    datePosted: posted,
    ...(last ? { validThrough: getIsoDateTime(`${last}T23:59:59`) } : {}),
    hiringOrganization: { "@type": "Organization", name: organization.name },
    jobLocation: { "@type": "Place", address: { "@type": "PostalAddress", addressCountry: "KR", addressRegion: region.name, ...(program.sigungu ? { addressLocality: program.sigungu } : {}), streetAddress: streetAddress(address) } },
    // One applies on the portal.
    directApply: false,
  };
}

/** A list of programs: what the page is, and each program in its order. */
export function getVolunteerListStructuredData({ path, name, description, programs, total, breadcrumbs, readAt, about }: {
  path: string; name: string; description: string; programs: readonly VolunteerProgram[]; breadcrumbs: readonly Breadcrumb[];
  /** Unknown until every program has been read. */
  total?: number; readAt?: Date; about?: Record<string, unknown>;
}) {
  const url = `${SITE_ORIGIN}${path}`;
  const { "@context": context, ...breadcrumb } = getBreadcrumbList(breadcrumbs);
  return {
    "@context": context,
    "@graph": [
      {
        "@type": "CollectionPage", "@id": `${url}#page`, url, inLanguage: "ko-KR", name, description,
        ...(readAt ? { dateModified: readAt.toISOString() } : {}), isPartOf: { "@id": WEBSITE_ID },
        breadcrumb: { "@id": `${url}#breadcrumb` }, mainEntity: { "@id": `${url}#programs` },
        ...(about ? { about } : {}),
      },
      {
        "@type": "ItemList", "@id": `${url}#programs`, name, ...(total != null ? { numberOfItems: total } : {}),
        itemListElement: programs.map((program, index) => ({ "@type": "ListItem", position: index + 1, url: `${SITE_ORIGIN}${getProgramHref(program)}`, name: program.title })),
      },
      { ...breadcrumb, "@id": `${url}#breadcrumb` },
    ],
  };
}
