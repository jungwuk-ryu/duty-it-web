import { ChipNav } from "./Landing";

/** The words of a search that found nothing, each on its own. */
export function SingleWords({ keyword, search }: { keyword: string; search: (word: string) => { href: string; count: number } }) {
  const words = keyword.split(/\s+/).filter((word) => word.length > 1);
  const options = words.map((label) => ({ label, ...search(label) })).filter(({ count }) => count > 0);
  return words.length > 1 && options.length > 0 && <ChipNav label="따로 찾기" name="한 단어씩 찾기" isFilter options={options} />;
}
