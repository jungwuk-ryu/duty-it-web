import type { Metadata } from "next";

export const SITE_ORIGIN = "https://www.dutyit.net";
export const DEFAULT_SOCIAL_IMAGE = `${SITE_ORIGIN}/og/default-1200x630.png`;
export const SITE_TITLE = "간호사 채용·간호대학생 대외활동·봉사 | 듀잇";
export const SITE_DESCRIPTION = "간호사와 간호대학생을 위한 채용 공고, 대외활동, 보수교육과 학술대회, 병원 봉사를 한곳에서 찾아보세요. 급여와 근무 시간, 모집 마감을 비교하고 내 근무표에 맞는 행사도 고를 수 있어요.";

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

/** The picture that goes with a shared link. */
export type PageImage = { url: string; width: number; height: number; alt: string };

export function getPageMetadata({
  title, description, url, image = DEFAULT_SOCIAL_IMAGE, index = true, feeds = [],
}: { title: string; description: string; url: string; image?: string | PageImage; index?: boolean; feeds?: readonly { path: string; title: string }[] }) {
  return {
    title,
    description,
    alternates: {
      canonical: url,
      ...(feeds.length > 0 ? { types: { "application/rss+xml": feeds.map((feed) => ({ url: `${SITE_ORIGIN}${feed.path}`, title: feed.title })) } } : {}),
    },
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
