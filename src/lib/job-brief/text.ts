// Text that employers type into a posting's free fields. These rules follow the
// DuIt app (lib/app/core/utils/job_text.dart), so a posting reads the same in both.

/** Where a quoted match sits in its text. RegExpMatchArray fits. */
export type TextMatch = { 0: string; index?: number };

const BULLET = /^(?:[-–•·∙ㆍ‧・*○◦●□ㅁ■▪※★☆◆◇▶▷>ㅇ❍]+\s*|[Oo]\s+|\(?\d{1,2}[.)](?!\d)\s*)+/;
const NOTHING = /^(?:[\s.,()/~*–-]*|등|없음|무관|해당\s*(?:사항\s*)?없음|그\s*외\s*없음)$/;
const CLAUSE = /[*※■▶★●○□◆;]|[.,]\s|\s[-/]\s|\s{2,}|[-=_~]{2,}/;
const QUOTED_LENGTH = 60;

/**
 * The items of a list such as `간호사 면허증, 자격증 사본(해당자, 1부)`, split only
 * where brackets do not hold them together.
 */
export function textItems(text: string, separators = ",;\n"): string[] {
  const items: string[] = [];
  let item = "";
  let depth = 0;
  const end = () => {
    const cleaned = cleanText(item);
    // "요양보호사 자격증⏎(채용 시 제출)" is one item on two lines.
    if (items.length > 0 && /^\([^)]*\)$/.test(cleaned)) items[items.length - 1] += cleaned;
    else if (cleaned) items.push(cleaned);
    item = "";
  };

  const joined = text.replaceAll("\r", "\n").replace(/출\s*,\s*퇴근/g, "출퇴근");
  for (const char of joined.split("")) {
    if (char === "(" || char === "[") depth++;
    if (char === ")" || char === "]") depth = depth === 0 ? 0 : depth - 1;
    // A bracket nobody closed ends with its line.
    if (char === "\n") depth = 0;
    if (depth === 0 && separators.includes(char)) end();
    else item += char;
  }
  end();
  return items;
}

/**
 * Splits Work24's `이력서,기타(자격증 사본)` into the boxes that were ticked and
 * what was typed for anything else.
 */
export function splitOther(text: string): [ticked: string, typed: string] {
  const match = /^(.*?)[,\s]*\(?기타\s*[:(](.*?)\)?\s*$/s.exec(text);
  return match ? [match[1], match[2]] : [text, ""];
}

/** `text` on one line and without its bullet, or empty when it says nothing. */
export function cleanText(text: string): string {
  const line = text
    .replace(/\s+/g, " ")
    .trim()
    .replace(BULLET, "")
    .replace(/[\s,.;*★]+$/, "")
    .trim();
  return NOTHING.test(line) ? "" : line;
}

/** `text` with its lines but no blank ones, or null when it says nothing. */
export function textBlock(text: string): string | null {
  const joined = text
    .replaceAll("\r", "\n")
    .split("\n")
    .filter((line) => line.trim() !== "")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .join("\n");
  return cleanText(joined) === "" ? null : joined;
}

/**
 * What `text` says where `match` is, short enough to quote: its line, or the
 * clause of a long one. "…" stands for what is left out of the line.
 */
export function quoteText(text: string, match: TextMatch): string {
  const matchStart = match.index ?? 0;
  const matchEnd = matchStart + match[0].length;
  const start = matchStart === 0 ? 0 : text.lastIndexOf("\n", matchStart - 1) + 1;
  const end = text.indexOf("\n", matchEnd);
  const line = text.slice(start, end < 0 ? text.length : end);
  if (line.length <= QUOTED_LENGTH) return plainLine(line);

  const at = matchStart - start;
  // In whole characters, so that no emoji is cut in two.
  const before = Array.from(line.slice(0, at).split(CLAUSE).at(-1)!);
  const after = Array.from(line.slice(at).split(CLAUSE)[0]);
  const lead = before.slice(Math.max(0, before.length - QUOTED_LENGTH / 2));
  const said = plainLine([...lead, ...after.slice(0, QUOTED_LENGTH - lead.length)].join(""));
  return [
    lead.length < before.length ? "…" : "",
    said,
    cleanText(line).endsWith(said) ? "" : "…",
  ].join("");
}

/** `line` without its bullet or its "가.", or the end of brackets opened on a line before. */
function plainLine(line: string): string {
  return cleanText(line).replace(/^[가-하][.)]\s+/, "").replace(/^([^(]*[^()\s])\s*\)$/, "$1");
}

/** `의료기관*에서 3년 이상` with what `* 의료기관: …` below says of it in its place. */
export function withFootnotes(text: string): string {
  return text.replace(/([가-힣]{2,12})\*([^\r\n]*)\r?\n\s*\*\s*\1\s*:\s*([^\r\n]*[^\s])/g, "$1($3)$2");
}

/** How a page tells `words`, a quote, from its own. */
export function saidInText(words: string): string {
  return `본문에는 ‘${words}’`;
}

/** Whether `text` is long numbered prose, as public institutions write, and no list. */
export function isProse(text: string): boolean {
  const lines = text.replaceAll("\r", "\n").split("\n").filter((line) => line.trim() !== "");
  return (lines.length > 1 && text.length > 160) || lines.length > 8;
}
