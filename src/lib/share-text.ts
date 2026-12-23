// next/og breaks Korean between any two syllables, or else before a closing bracket, and
// cannot be told otherwise. So the lines of a share card are broken here.

/** Advance widths of Pretendard Bold in em, at most. */
function widthOf(character: string): number {
  if (/[\u3131-\u318E\uAC00-\uD7A3]/.test(character)) return 0.864;
  if (character === " ") return 0.23;
  if (/[.,·:;!|'‘’iljI]/.test(character)) return 0.31;
  if (/[()[\]「」〈〉/frt]/.test(character)) return 0.41;
  if (/[a-ln-vx-z\-–]/.test(character)) return 0.6;
  if (/[0-9~&+?"“”『』《》]/.test(character)) return 0.66;
  if (/[A-LN-VX-Z]/.test(character)) return 0.76;
  return character === "℃" ? 1.15 : 1;
}

const measure = (text: string, spacing: number) => Array.from(text).reduce((width, character) => width + widthOf(character) + spacing, 0);

/** The words in lines of up to `width` em. A word breaks only where it is longer than a line. */
function fill(text: string, width: number, spacing: number): string[] {
  const lines = [""];
  for (const word of text.split(" ").filter(Boolean)) {
    const line = lines.at(-1)!;
    if (measure(line ? `${line} ${word}` : word, spacing) <= width) {
      lines[lines.length - 1] = line ? `${line} ${word}` : word;
    } else if (measure(word, spacing) <= width) {
      lines.push(word);
    } else {
      if (line) lines.push("");
      for (const character of word) {
        if (lines.at(-1) && measure(lines.at(-1)! + character, spacing) > width) lines.push("");
        lines[lines.length - 1] += character;
      }
    }
  }
  return lines;
}

/** At most `most` lines of up to `width` em, about as long as each other, and `…` where the text goes on. */
export function wrapText(text: string, { width, most, spacing = 0 }: { width: number; most: number; spacing?: number }): string[] {
  const lines = fill(text, width, spacing);
  if (lines.length > most) {
    let last = lines.slice(most - 1).join(" ");
    while (measure(`${last}…`, spacing) > width) last = Array.from(last).slice(0, -1).join("");
    return [...lines.slice(0, most - 1), `${last.trimEnd()}…`];
  }
  // As narrow as it goes without another line or a word cut, so that none is left alone at the end.
  const longest = Math.max(...text.split(" ").map((word) => measure(word, spacing)));
  let balanced = lines;
  for (let narrower = width - 0.5; narrower >= Math.min(longest, width); narrower -= 0.5) {
    const next = fill(text, narrower, spacing);
    if (next.length > lines.length) break;
    balanced = next;
  }
  return balanced;
}

/** The text at the largest of the sizes at which all of it fits in, or else cut at the smallest. */
export function fitText(text: string, { width, most, sizes, spacing }: { width: number; most: number; sizes: readonly number[]; spacing: number }): { size: number; lines: string[] } {
  const tries = sizes.map((size) => ({ size, lines: wrapText(text, { width: width / size, most, spacing }) }));
  return tries.find(({ lines }) => !lines.at(-1)!.endsWith("…")) ?? tries.at(-1)!;
}
