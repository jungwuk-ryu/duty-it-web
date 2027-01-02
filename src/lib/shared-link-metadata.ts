import type { Metadata } from "next";
import { SITE_ORIGIN } from "./seo";
import type { SharedLinkKind } from "./shared-links";

const PICTURES: Record<SharedLinkKind, string> = { f: "친구 초대", r: "방 초대", w: "병동 초대", d: "근무 달력", o: "쉬는 날" };

/**
 * What a chat shows of a link. It stays there after the link is closed, so it says a name
 * and never a duty or a day, and the picture is the same for everyone.
 */
export function getSharedLinkMetadata(kind: SharedLinkKind, title: string, description: string): Metadata {
  const image = { url: `${SITE_ORIGIN}/og/links/${kind}.png`, width: 1200, height: 630, alt: `듀잇 ${PICTURES[kind]}` };
  return {
    title: `${title} | 듀잇`,
    description,
    robots: { index: false, follow: false, nocache: true },
    referrer: "no-referrer",
    // Safari's own banner would open the app without the link.
    itunes: null,
    openGraph: { type: "website", siteName: "듀잇", locale: "ko_KR", title, description, images: [image] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}
