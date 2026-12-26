import { ChipNav } from "./Landing";

const SCOPES = {
  jobs: { label: "채용", path: "/jobs" },
  events: { label: "대외활동·행사", path: "/events" },
  volunteers: { label: "봉사활동", path: "/volunteers" },
};
export type SearchScope = keyof typeof SCOPES;

/** The same words in each of the lists, with how much they find where that is known. */
export function SearchScopes({ keyword, current, counts = {} }: { keyword: string; current: SearchScope; counts?: Partial<Record<SearchScope, number>> }) {
  return (
    <ChipNav name="찾는 곳 바꾸기" isFilter
      options={(Object.keys(SCOPES) as SearchScope[]).map((scope) => ({
        label: SCOPES[scope].label, href: `${SCOPES[scope].path}?${new URLSearchParams({ q: keyword })}`, count: counts[scope], isCurrent: scope === current,
      }))} />
  );
}

/** The words of a search that found nothing, each on its own. */
export function SingleWords({ keyword, search }: { keyword: string; search: (word: string) => { href: string; count: number } }) {
  const words = keyword.split(/\s+/).filter((word) => word.length > 1);
  const options = words.map((word) => ({ label: `‘${word}’만 찾기`, ...search(word) })).filter(({ count }) => count > 0);
  return words.length > 1 && options.length > 0 && <ChipNav name="한 단어씩 찾기" isFilter options={options} />;
}
