import { splitOther, textBlock, textItems } from "./text";

/** How to apply, and what happens after. */
export type JobApplication = {
  /** `고용24`, `채용 홈페이지`, `이메일`, `팩스`, `우편`, `방문` */
  channels: string[];
  /** What the employer adds on how to apply. */
  how: string | null;
  /** `서류`, `면접`, `신체검사` */
  steps: string[];
  /** What the employer adds on the steps, or all of it where it is no list. */
  stepsText: string | null;
  documents: string[];
  documentsText: string | null;
};

const WORK24 = "고용24";
const HOMEPAGE = "채용 홈페이지";

// From the least trouble to the most.
const CHANNELS = new Map([
  [WORK24, /^고용24$/],
  [HOMEPAGE, /홈페이지|채용\s?사이트|온라인|인터넷|채용정보|채용시스템|바로가기|recruit|link/i],
  ["이메일", /메일|e-?mail|전자우편|@/i],
  ["팩스", /팩\s?스|fax/i],
  ["우편", /(?<!전자)우편/],
  ["방문", /방문/],
]);

const FORM_AT_HOMEPAGE = /홈페이지[^.;\n]*?(?:다운|내려\s?받|양식|서식|첨부)/g;

export function hasApplication(apply: JobApplication): boolean {
  return apply.channels.length > 0
    || apply.how != null
    || apply.steps.length > 0
    || apply.stepsText != null
    || apply.documents.length > 0
    || apply.documentsText != null;
}

export function applicationHeadline(apply: JobApplication): string {
  const { channels } = apply;
  if (!hasApplication(apply)) return "지원 방법은 원문에서 확인해 보세요";
  if (channels.includes(WORK24)) return "고용24에서 바로 지원할 수 있어요";
  if (channels.length === 0) return "이렇게 지원해요";
  if (channels[0] === HOMEPAGE) return "채용 홈페이지에서 지원해요";
  if (channels.length === 1 && channels[0] === "방문") return "직접 방문해서 지원해요";
  const by = ["방문", "우편"].includes(channels.at(-1)!) ? "으로" : "로";
  return `${channels.join("·")}${by} 지원해요`;
}

export function parseApplication({ receipt = "", selection = "", documents = "" }): JobApplication {
  const [channels, how] = readReceipt(receipt);
  const [steps, stepsText] = readSelection(selection);
  const [papers, documentsText] = readDocuments(documents);
  return { channels, how, steps, stepsText, documents: papers, documentsText };
}

function readReceipt(raw: string): [channels: string[], how: string | null] {
  const [ticked, typed] = splitOther(raw);
  const found = new Set<string>();
  const words: string[] = [];
  const named = (text: string) => [...CHANNELS].filter(([, pattern]) => pattern.test(text)).map(([name]) => name);
  const look = (text: string) => {
    // "온라인 지원만 가능(이메일 및 우편접수 불가)"
    const offered = text.replace(/[^,;\n()]*불가/g, "");
    // An address is no way to apply by itself: jobs@recruit.com is a mail.
    const plain = offered.replace(/(?<!\S)\S+@\S+/g, "@");
    // "홈페이지에서 지원서 양식을 내려받아 이메일 접수" goes by mail.
    const sent = named(plain.replace(FORM_AT_HOMEPAGE, ""));
    (sent.length === 0 ? named(plain) : sent).forEach((name) => found.add(name));
  };

  for (const item of textItems(ticked)) {
    if (CHANNELS.has(item)) {
      found.add(item);
    } else {
      words.push(item);
      look(item);
    }
  }
  const own = textBlock(typed);
  if (own != null) {
    words.push(own);
    if (found.size === 0) look(own);
    // A box nobody ticked: "방문,기타(이메일(…) 접수)".
    else if (/@|(?<!고용24 )이메일\s*(?:접수|제출)/.test(own)) found.add("이메일");
  }
  // "본원 채용 홈페이지 온라인 접수" tells nothing the channel has not.
  const how = words
    .filter((text) => text.includes("\n") || text.length > 40 || /[\d@:(]|만\s/.test(text) || !found.has(HOMEPAGE))
    .filter((text) => !/^(?:방문|우편|이메일|e-?mail|팩스|fax|및|또는|접수|[\s·,/])+$/i.test(text));
  return [
    [...CHANNELS.keys()].filter((name) => found.has(name)),
    how.length === 0 ? null : how.join("\n"),
  ];
}

const BETWEEN_STEPS = /\s*(?:→|->|>|➜|▶|\s[-–]\s|(?<=[가-힣])-(?=[가-힣])|(?<=전형)\s*후\s(?=[가-힣]+전형))\s*/g;

function readSelection(raw: string): [steps: string[], text: string | null] {
  const [ticked, typed] = splitOther(raw);
  const own = textBlock(typed);
  const text = textBlock(ticked);
  if (text == null) return [[], own];
  if (text.includes("\n")) return [[], textBlock(raw)];

  // "서류 → 면접 → 최종합격. 면접 2027년 1월 중"
  const [flow, ...dates] = text.split(/(?<=[가-힣)])\.\s+(?=\S)/);
  const items = textItems(flow.replace(BETWEEN_STEPS, ","));
  const hasExamStep = items.some((item) => /^(?:\d\s*차\s*)?(?:채용\s*)?신체검사/.test(item));
  let hasDetails = dates.length > 0;
  const names: string[] = [];
  for (const item of items) {
    const plain = item.replace(/\s*\([^)]*\)/g, "").trim();
    // "서류전형은 채용 시까지, 합격자 개별 발표" tells of steps and is none.
    if (/[은는]\s|^합격자\s*개별/.test(plain)) {
      hasDetails = true;
      continue;
    }
    const note = /\(([^)]*)\)/.exec(item)?.[1] ?? "";
    if (note !== "" && !/합격자|신체검사/.test(note)) hasDetails = true;
    // "면접전형(면접 후 신체검사 실시)" is two steps, and so is "최종합격
    // (신체검사)", the other way around.
    const hasExam = !hasExamStep && note.includes("신체검사");
    const isLast = plain.includes("합격");
    if (hasExam && isLast) names.push("신체검사");
    names.push(plain === "" ? item : plain);
    if (hasExam && !isLast) names.push("신체검사");
  }
  const short = names.map((name) => stepName(name));
  // "1차 면접, 2차 면접" are two steps, and so need their numbers.
  const steps = short.map((step, index) => short.filter((other) => other === step).length > 1 ? stepName(names[index], true) : step);
  if (steps.length > 7 || steps.some((step) => step.length > 13)) return [[], textBlock(raw)];
  return [steps, own ?? (hasDetails ? text : null)];
}

/** "1차 서류전형" → "서류" */
function stepName(name: string, isNumbered = false): string {
  // "최종합격자 채용신체검사"
  if (/^최종\s*합격/.test(name)) return name.includes("신체검사") ? "신체검사" : "최종 합격";
  return (isNumbered ? name : name.replace(/^\d\s*차\s*[:)]?\s*/, ""))
    .replace(/(?<=\S)\s*(?:전형|심사|시험)(?=\s|$|·)/g, "")
    .replace(/\s*(?:및|\/)\s*/g, "·")
    .trim();
}

function readDocuments(raw: string): [documents: string[], text: string | null] {
  const [ticked, typed] = splitOther(raw);
  const papers = new Set(textItems(ticked).map((item) => item === "자사이력서양식" ? "회사 이력서 양식" : item));
  let text = textBlock(typed);
  if (text != null && isPaperList(textItems(typed))) {
    textItems(typed).forEach((item) => papers.add(item));
    text = null;
  }
  // "증빙서류는 최종 합격 후 제출" is a sentence, not a paper.
  return isPaperList([...papers]) ? [mergePapers([...papers]), text] : [[], textBlock(raw)];
}

/** One paper named twice, of which the name with a note tells more: `경력증명서` and `경력증명서(해당자)`. */
function mergePapers(papers: string[]): string[] {
  const noted = new Map(papers.map((paper) => [paper.replace(/\s*\([^()]+\)$/, ""), paper]));
  return [...new Set(papers.map((paper) => noted.get(paper) ?? paper))];
}

function isPaperList(items: string[]): boolean {
  return items.length <= 12 && items.every((item) => item.length <= 60
    && !/참조|참고|한하여|한해|경우만|문의|바랍|주세요|요청|https?:|www\.|@|\d{2,4}-\d{3,4}|제출(?:$|서류$)/.test(item));
}
