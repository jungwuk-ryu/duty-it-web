import "server-only";

import { REGION_LABELS } from "./job-brief/places";

/** What an item is found by. */
export type Searchable = {
  /** What it goes by: its name, its place, its kind, each on its own. */
  names: readonly (string | null | undefined)[];
  /** Whatever else it says. */
  text: string;
};
type Folded = { names: string[]; text: string };
/** A word as it was typed, and what is left of it without the common ones, which are often typed together with it. */
type Word = { typed: string; bare: string; start: RegExp };

const MOST_WORDS = 8;

const fold = (text: string) => text.normalize("NFKC").toLowerCase()
  // "서울대병원" for 서울대학교병원, and "방문간호" for 방문간호사.
  .replace(/대학교/g, "대").replace(/간호사/g, "간호");
const squeeze = (text: string) => fold(text).replace(/[^\p{L}\p{N}]/gu, "");

function readWords(query: string, common: RegExp): Word[] {
  return query.split(/[^\p{L}\p{N}]+/u).map(squeeze).filter(Boolean).slice(0, MOST_WORDS).map((typed) => {
    const rest = typed.replace(common, "");
    // 간호과 is a word, and what is left of it is none.
    const bare = rest.length === 1 ? typed : rest;
    // In running text a word starts where one does: "접수원서" says nothing of 수원.
    return { typed, bare, start: new RegExp(`(?<![\\p{L}\\p{N}])(?:${typed}|${bare || typed})`, "u") };
  });
}

/** How well a word fits: it is a name, a part of one, that without the common words, in the text, or nowhere. */
function fitOf({ names, text }: Folded, { typed, bare, start }: Word): number {
  if (names.includes(typed)) return 4;
  if (names.some((name) => name.includes(typed))) return 3;
  if (bare && names.some((name) => name.includes(bare))) return 2;
  return start.test(text) ? 1 : 0;
}

/**
 * Finds the items that say every word of a query, first those it fits best. Beyond that
 * they keep their order. `common` are the words that say nothing about an item here:
 * "수원 간호사 채용" asks for 수원, and "간호사 채용" for everything.
 */
export function createWordSearch<Item extends object>(read: (item: Item) => Searchable, common: RegExp): (items: readonly Item[], query: string) => Item[] {
  // Read once for as long as the item is kept.
  const known = new WeakMap<Item, Folded>();
  const foldedOf = (item: Item): Folded => {
    let folded = known.get(item);
    if (!folded) {
      const { names, text } = read(item);
      folded = { names: names.flatMap((name) => name ? squeeze(name) || [] : []), text: fold(text) };
      known.set(item, folded);
    }
    return folded;
  };

  return (items, query) => {
    const words = readWords(query, common);
    if (words.length === 0) return [...items];
    const needed = words.filter(({ bare }) => bare !== "");
    const asked = needed.length > 0 ? needed : words;
    return items
      .map((item) => ({ item, fit: Math.min(...asked.map((word) => fitOf(foldedOf(item), word))) }))
      .filter(({ fit }) => fit > 0 || needed.length === 0)
      .sort((a, b) => b.fit - a.fit)
      .map(({ item }) => item);
  };
}

/** The words of an address, and what they are called for short: 수원시 and 수원. Regions have names enough of their own. */
export function placeNames(address: string): string[] {
  return address.split(/[\s,()]+/).filter((word) => word && !Object.hasOwn(REGION_LABELS, word))
    .flatMap((word) => [word, /^(.{2,})[시군구동읍면]$/.exec(word)?.[1] ?? word]);
}
