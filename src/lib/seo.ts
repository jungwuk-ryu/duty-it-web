import type { Metadata } from "next";

export const SITE_ORIGIN = "https://www.dutyit.net";
export const DEFAULT_SOCIAL_IMAGE = `${SITE_ORIGIN}/og/default-1200x630.png`;
export const SITE_TITLE = "간호사·간호대학생 대외활동과 채용 | 듀잇";
export const SITE_DESCRIPTION = "간호대학생 대외활동부터 간호사 행사·채용까지. 봉사, 서포터즈, 공모전, 학술대회와 교육 정보를 찾아보고 모집 일정과 주최기관을 확인하세요.";

/**
 * What search engines may show. Without these, Google keeps image previews small and
 * leaves out of Discover what has no large one.
 */
export function getRobots(index: boolean) {
  return index
    ? { index, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 } as const
    : { index, follow: true };
}

/** The same rules as a meta tag's content, for lists that change the page in place. */
export function getRobotsContent(robots: ReturnType<typeof getRobots>): string {
  const { index, follow, ...previews } = robots;
  return [index ? "index" : "noindex", follow ? "follow" : "nofollow", ...Object.entries(previews).map(([rule, value]) => `${rule}:${value}`)].join(", ");
}

export function getPageMetadata({
  title, description, url, image = DEFAULT_SOCIAL_IMAGE, index = true,
}: { title: string; description: string; url: string; image?: string; index?: boolean }) {
  return {
    title,
    description,
    alternates: { canonical: url },
    robots: getRobots(index),
    openGraph: { type: "website", siteName: "듀잇", locale: "ko_KR", title, description, url, images: [image] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  } satisfies Metadata;
}

/** A page's place in the site, from the home page down to itself. */
export type Breadcrumb = { name: string; path: string };

export function getBreadcrumbList(items: readonly Breadcrumb[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map(({ name, path }, index) => ({
      "@type": "ListItem", position: index + 1, name, item: `${SITE_ORIGIN}${path}`,
    })),
  };
}

export function serializeJsonLd(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}
