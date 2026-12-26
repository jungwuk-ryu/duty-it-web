import type { Metadata } from "next";
import { getPageMetadata, SITE_ORIGIN, type PageImage } from "./seo";

/**
 * What the pages that gather open postings by region, type and organization share. Each
 * stands on its own list and its own numbers; one with too few for that is kept out of
 * search until it has them again.
 */
export const LEAST_LISTED = 5;
export const LANDING_PAGE_SIZE = 24;

export type LandingSearchParams = Record<string, string | string[] | undefined>;

export function readParam(params: LandingSearchParams, name: string): string {
  const value = params[name];
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
}

export function readPage(params: LandingSearchParams): number {
  const value = readParam(params, "page");
  return /^[1-9]\d{0,3}$/.test(value) ? Number(value) : 1;
}

/** The items of one page, or null past the last. */
export function paginate<Item>(items: readonly Item[], page: number): { items: Item[]; pages: number } | null {
  const pages = Math.max(1, Math.ceil(items.length / LANDING_PAGE_SIZE));
  return page > pages ? null : { items: items.slice((page - 1) * LANDING_PAGE_SIZE, page * LANDING_PAGE_SIZE), pages };
}

/** The first sentence of what a page says it gathers, where the rest are finer points. */
export function firstSentence(text: string): string {
  return /^.*?[.!?。](?=\s|$)/u.exec(text.trim())?.[0] ?? text.trim();
}

/** A later page's title, so that no two are the same. */
export function numberedTitle(title: string, page: number): string {
  return page > 1 ? title.replace(/ \| 듀잇$/, ` (${page}쪽) | 듀잇`) : title;
}

export function getLandingMetadata({ title, description, path, href, page, isListed, image }: {
  title: string; description: string;
  /** The page itself, and the same with what was asked of it. */
  path: string; href: string; page: number;
  /** Whether it has enough to be found by. */
  isListed: boolean;
  image?: PageImage;
}): Metadata {
  return getPageMetadata({
    title: numberedTitle(title, page), description, url: `${SITE_ORIGIN}${href}`, image,
    // Filtered, sorted and later pages only rearrange the same postings.
    index: isListed && href === path,
  });
}
