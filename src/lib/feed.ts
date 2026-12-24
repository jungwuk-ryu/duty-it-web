import { SITE_ORIGIN } from "./seo";
import type { ShareCard } from "./share-card";
import { escapeXml } from "./xml";

/** What is new, for feed readers and for the search engines that take feeds. */
export const FEEDS = {
  jobs: { path: "/jobs/feed.xml", page: "/jobs", title: "듀잇 새 간호사 채용 공고", description: "듀잇에 새로 올라온 간호사 채용 공고입니다. 급여와 근무, 경력 조건, 접수 마감을 함께 적었습니다." },
  events: { path: "/events/feed.xml", page: "/events", title: "듀잇 새 대외활동·행사", description: "듀잇에 새로 올라온 간호대학생 대외활동과 간호사 보수교육·학술대회입니다. 일정과 신청 마감을 함께 적었습니다." },
  volunteers: { path: "/volunteers/feed.xml", page: "/volunteers", title: "듀잇 새 봉사활동", description: "듀잇에 새로 올라온 병원·보건 봉사활동입니다. 활동 요일과 모집 마감, 신청할 곳을 함께 적었습니다." },
} as const;
export type FeedName = keyof typeof FEEDS;
export type FeedItem = {
  url: string; title: string;
  /** Says the same as the picture that goes with a link to it. */
  card: ShareCard;
  about?: string | null;
  /** When DuIt began to show it, where that is known. */
  publishedAt?: string | null;
};

export function buildFeed(name: FeedName, items: readonly FeedItem[], readAt: Date): string {
  const { path, page, title, description } = FEEDS[name];
  const element = (tag: string, text: string) => `<${tag}>${escapeXml(text)}</${tag}>`;
  const itemXml = ({ url, title: heading, card, about, publishedAt }: FeedItem) => {
    const lines = [card.by, ...card.facts.map(({ label, value }) => `${label}: ${value}`), about].filter((line): line is string => Boolean(line));
    return `<item>${[
      element("title", heading), element("link", url), `<guid isPermaLink="true">${escapeXml(url)}</guid>`,
      element("category", card.kind.split(" · ")[0]),
      // Readers take this for HTML, which is why it is escaped twice.
      element("description", lines.map((line) => `<p>${escapeXml(line)}</p>`).join("")),
      ...(publishedAt ? [element("pubDate", new Date(publishedAt).toUTCString())] : []),
    ].join("")}</item>`;
  };
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>
${[element("title", title), element("link", `${SITE_ORIGIN}${page}`), element("description", description), element("language", "ko-KR"),
    element("lastBuildDate", readAt.toUTCString()), `<atom:link href="${SITE_ORIGIN}${path}" rel="self" type="application/rss+xml"/>`].join("")}
${items.map(itemXml).join("\n")}
</channel></rss>
`;
}
