import { SITE_ORIGIN } from "./seo";

/**
 * Shows search engines that whoever sends them addresses also runs the site: they look for
 * it in /<key>.txt. It opens nothing else, so it may be known.
 */
export const INDEXNOW_KEY = "b96bfe0f1390491b56ce1023a2d22fad";
/** Passes on to every engine that takes part, among them Bing and Naver. */
const ENDPOINT = "https://api.indexnow.org/indexnow";
const MOST_AT_ONCE = 10_000;
const DAY = 86_400_000;

/** Addresses by the day they last changed, or null where the sitemap does not say. */
export type KnownPages = Record<string, string | null>;

const plain = (xml: string) => xml.replace(/&(amp|lt|gt|quot|apos);/g, (_, name: string) => ({ amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" })[name]!);

/** The sitemap files that an index names, or the pages that such a file does. */
export function readSitemap(xml: string): KnownPages {
  return Object.fromEntries([...xml.matchAll(/<(url|sitemap)>(.*?)<\/\1>/gs)].flatMap(([, , entry]) => {
    const url = /<loc>([^<]+)<\/loc>/.exec(entry)?.[1];
    return url ? [[plain(url), /<lastmod>([^<]+)<\/lastmod>/.exec(entry)?.[1] ?? null]] : [];
  }));
}

/**
 * What is new, what changed and what is gone since the last time: a posting that has
 * closed leaves the sitemap, and its page then asks to be forgotten. The first time there
 * is nothing to compare with, so only what changed within a day is told.
 */
export function planNotifications(pages: KnownPages, known: KnownPages | null, now = new Date()): string[] {
  const entries = Object.entries(pages);
  if (!known) return entries.filter(([, changed]) => changed && now.getTime() - Date.parse(changed) < DAY).map(([url]) => url);
  return [
    ...entries.filter(([url, changed]) => !Object.hasOwn(known, url) || known[url] !== changed).map(([url]) => url),
    ...Object.keys(known).filter((url) => !Object.hasOwn(pages, url)),
  ];
}

export function assertOwnPages(urls: readonly string[]): void {
  const other = urls.find((url) => !URL.canParse(url) || new URL(url).origin !== SITE_ORIGIN);
  if (other) throw new Error(`듀잇 주소만 알릴 수 있습니다: ${other}`);
}

export async function publishToIndexNow(urls: readonly string[], fetcher: typeof fetch = fetch): Promise<void> {
  assertOwnPages(urls);
  if (urls.length === 0) return;
  // Without the key on the deployed site, every address would be turned down.
  const file = await fetcher(`${SITE_ORIGIN}/${INDEXNOW_KEY}.txt`, { redirect: "manual", signal: AbortSignal.timeout(15_000) });
  if (file.status !== 200 || (await file.text()).trim() !== INDEXNOW_KEY) throw new Error(`배포된 사이트에서 IndexNow 키 파일을 확인할 수 없습니다 (${file.status}). 먼저 배포하세요.`);
  for (let start = 0; start < urls.length; start += MOST_AT_ONCE) {
    const urlList = urls.slice(start, start + MOST_AT_ONCE);
    const response = await fetcher(ENDPOINT, {
      method: "POST", headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({ host: new URL(SITE_ORIGIN).host, key: INDEXNOW_KEY, urlList }), signal: AbortSignal.timeout(30_000),
    });
    // 202 says that the key is still being looked up.
    if (response.status !== 200 && response.status !== 202) throw new Error(`IndexNow 오류 ${response.status}: ${start}개까지 보냈습니다.`);
  }
}
