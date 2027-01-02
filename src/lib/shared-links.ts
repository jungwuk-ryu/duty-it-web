import { ANDROID_APP_PACKAGE, ANDROID_APP_STORE_URL, IOS_APP_STORE_URL, type AppPlatform } from "./event-app-links";
import { SITE_ORIGIN } from "./seo";

// Addresses people send each other from the app. Whoever has one sees what it shows, so it
// must not get to search engines, analytics or other sites (docs/shared-links.md).

/** `/f` a friend, `/r` a room, `/w` a ward: these go on in the app. */
export type InviteKind = "f" | "r" | "w";
/** `/d` somebody's roster, `/o` their days off: these are read here, with or without the app. */
export type SharedLinkKind = InviteKind | "d" | "o";

/** As the app and the server write them. Anything else is not worth a question to the server. */
export const LINK_TOKEN_PATTERN = /^[A-Za-z0-9_-]{8,64}$/;

/** What Google Play counts installs by. */
const CAMPAIGNS: Record<SharedLinkKind, string> = { f: "friend", r: "room", w: "ward", d: "duty", o: "days-off" };

/**
 * Google Play hands the `referrer` to the app it installs, which can go on with the invitation
 * from its `link`. That is no `utm_` value, as those are what the Play Console reports on.
 */
export function getStoreUrl(kind: SharedLinkKind, platform: Exclude<AppPlatform, null>, token?: string): string {
  if (platform === "ios") return IOS_APP_STORE_URL;
  const referrer = new URLSearchParams({ utm_source: "www.dutyit.net", utm_medium: "shared-link", utm_campaign: CAMPAIGNS[kind], ...(token && { link: `${kind}/${token}` }) });
  return `${ANDROID_APP_STORE_URL}&referrer=${encodeURIComponent(referrer.toString())}`;
}

/** Where an invitation goes on, from a tap. Chat apps open links in a browser of their own, which does not hand them to the app by itself. */
export function getInviteAppUrl(kind: InviteKind, token: string, platform: Exclude<AppPlatform, null>): string {
  if (platform === "ios") return `dutyit://${kind}/${token}`;
  // An app that does not know the address yet, or none at all, leads to the store.
  return `intent://www.dutyit.net/${kind}/${token}#Intent;scheme=https;package=${ANDROID_APP_PACKAGE};S.browser_fallback_url=${encodeURIComponent(getStoreUrl(kind, "android", token))};end`;
}

export function getSharedLinkUrl(kind: SharedLinkKind, token: string): string {
  return `${SITE_ORIGIN}/${kind}/${token}`;
}
