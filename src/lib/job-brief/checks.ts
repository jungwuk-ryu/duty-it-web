import type { JobPosting } from "../schemas/job";
import type { JobBrief } from "./brief";
import { takesNewcomers } from "./requirements";
import { cleanText, quoteText } from "./text";
import { worksNights } from "./work-hours";

/**
 * What nurses look for in a posting that has no field of its own, in the posting's
 * words. The words can also say no ("졸업예정자 제외"), so a page quotes them and
 * draws no conclusion.
 */
export type JobMention = { label: string; quote: string };

/** Questions to ask before applying, by who asks. */
export type JobQuestions = { newcomers: string[]; experienced: string[] };

export type JobChecks = { mentions: JobMention[]; questions: JobQuestions };

type CheckedFields = Pick<JobPosting,
  "wantedTitle" | "jobCont" | "certificate" | "pfCond" | "etcPfCond" | "selMthd" | "rcptMthd" | "submitDoc"
  | "etcHopeCont" | "workdayWorkhrCont" | "etcWelfare" | "salTpNm">;

const MENTIONS = {
  graduates: ["졸업예정자", /졸업\s*예정|면허(?:증)?\s*취득\s*예정|취득\s*예정자|국가고시(?!\s*센터)|국시(?![가-힣])/],
  waiting: ["웨이팅 간호사", /웨이팅|(?:발령|입사)\s*대기\s*(?:중인?\s*)?(?:신규\s*)?간호사/],
  training: ["신규 교육", /프리셉터|프리셉티|신규\s*간호사\s*(?:대상\s*)?교육(?!\s*전담)|교육\s*전담\s*간호사\s*(?:운영|배치|상주)/],
  dormitory: ["기숙사·숙소", /기숙사|숙소|사택|관사|원룸/],
  nightPay: ["야간·교대 수당", /(?:나이트|야간(?:\s*근무)?|이브닝|교대(?:\s*근무)?|(?<![A-Za-z])E\s*[,./&·]?\s*N|(?<![A-Za-z])N)\s*(?:근무)?\s*수당/],
  probation: ["수습 기간", /수습(?!\s*기자)|시용\s*기간/],
  start: ["입사 시기", /(?:순차\s*(?:적\s*)?(?:발령|입사|채용|임용)|즉시\s*(?:입사|근무|출근))|(?:발령|입사|임용|근무\s*시작|출근)\s*(?:시기|예정(?!\s*자)|가능\s*일|일(?:자|정)?(?![가-힣]))/],
  careerPay: ["경력 인정", /경력\s*(?:인정|산정|환산|호봉)|호봉\s*(?:인정|산정|반영|제)|이전\s*경력/],
  ward: ["통합병동", /간호\s*[·.,ㆍ・]?\s*간병\s*통합|통합\s*병동|통합\s*서비스\s*병동/],
  grade: ["간호등급", /간호\s*(?:관리료\s*)?(?:등급|[1-7]\s*등급)/],
  staffing: ["담당 환자 수", /(?:환자|입소자|어르신)\s*(?:수\s*)?[:：]?\s*\d{1,3}\s*(?:명|인)|간호사\s*(?:1인|한\s*명)당|1\s*:\s*\d{1,2}\s*(?:비율|배치)/],
} as const satisfies Record<string, readonly [string, RegExp]>;

type Topic = keyof typeof MENTIONS;

// "위에 제시된 채용조건(수습기간/급여 등)은 회사 사정에 따라 변경될 수 있으므로" ends
// many postings and says nothing of this job, nor does "임용예정일 기준 정년에 도달하지
// 않은 자" of when it starts.
const BOILERPLATE = /제시된\s*채용\s*조건|(?:임용|입사)\s*(?:예정)?일\s*(?:기준|이전)/;
const HEADING = /^\[[^\]]*\]$/;

// The posting's words for what `toAsk` and `inDoubt` name, as one would ask it.
const TO_ASK: Record<string, string> = {
  "급여 금액": "급여는 얼마인가요?",
  "근무 시간": "근무 시간은 어떻게 되나요?",
  "정확한 근무 시간": "근무마다 출퇴근 시간은 몇 시인가요?",
  "한 달 오프와 나이트 개수": "한 달 오프와 나이트는 몇 개인가요?",
  "한 달 오프 개수": "한 달 오프는 몇 개인가요?",
  "한 달 나이트 개수": "한 달 나이트는 몇 개인가요?",
  "고용 형태": "정규직인가요, 계약직인가요?",
  "마감일": "접수는 언제까지인가요?",
};
const IN_DOUBT: Record<string, string> = {
  "급여": "공고에 급여가 다르게 적힌 곳이 있는데, 어느 쪽이 맞나요?",
  "근무 시간": "공고에 근무 시간이 다르게 적힌 곳이 있는데, 어느 쪽이 맞나요?",
  "경력 조건": "공고에 경력 조건이 다르게 적힌 곳이 있는데, 신입도 지원할 수 있나요?",
  "고용 형태": "공고에 고용 형태가 다르게 적힌 곳이 있는데, 어느 쪽이 맞나요?",
  "마감일": "공고에 마감일이 다르게 적힌 곳이 있는데, 언제까지 지원할 수 있나요?",
};

const MOST_QUESTIONS = 7;

export function checkPosting(job: CheckedFields, brief: JobBrief): JobChecks {
  const text = textOf(job);
  const quotes = new Map<Topic, string>();
  for (const topic of Object.keys(MENTIONS) as Topic[]) {
    const quote = findQuote(text, MENTIONS[topic][1]);
    if (quote) quotes.set(topic, quote);
  }

  const { requirements: { career, careerOtherwise }, hours, facility, duties } = brief;
  const isWard = facility === "HOSPITAL" || facility === "CARE_HOSPITAL";
  const lacks = (topic: Topic) => !quotes.has(topic);
  const first = [
    ...brief.inDoubt.map((item) => IN_DOUBT[item]),
    ...brief.toAsk.map((item) => TO_ASK[item]),
  ];
  const last = lacks("staffing") && isWard && (hours == null || worksNights(hours)) ? ["듀티마다 간호사 한 명이 환자 몇 명을 보나요?"] : [];
  const forNewcomers = [
    ...(lacks("graduates") ? ["졸업예정자도 지원할 수 있나요?"] : []),
    ...(lacks("training") ? ["신규 교육은 얼마 동안, 어떻게 하나요?"] : []),
    ...(lacks("probation") ? ["수습 기간이 있나요? 있다면 그동안 급여는 얼마인가요?"] : []),
    ...(lacks("start") ? ["합격하면 언제부터 일하나요?"] : []),
    ...(lacks("dormitory") ? ["기숙사가 있나요?"] : []),
  ];
  const forExperienced = [
    ...(lacks("careerPay") ? ["지금까지의 경력은 급여에 얼마나 인정되나요?"] : []),
    ...(lacks("nightPay") && hours != null && worksNights(hours) ? ["나이트 수당은 얼마인가요?"] : []),
    ...(duties?.department == null && isWard ? ["어느 부서에서 일하게 되나요?"] : []),
    ...(lacks("start") ? ["언제부터 일할 수 있어야 하나요?"] : []),
  ];
  const ask = (own: string[]) => [...new Set([...first, ...own, ...last])].filter(Boolean).slice(0, MOST_QUESTIONS);
  const takesNew = career == null || careerOtherwise != null || takesNewcomers(career);
  return {
    mentions: [...quotes].map(([topic, quote]) => ({ label: MENTIONS[topic][0], quote })),
    questions: {
      newcomers: takesNew ? ask(forNewcomers) : [],
      experienced: career?.kind === "newcomers" && careerOtherwise == null ? [] : ask(forExperienced),
    },
  };
}

function findQuote(text: string, words: RegExp): string | null {
  const quotes = Array.from(text.matchAll(new RegExp(words, "g")), (match) => quoteText(text, match))
    .filter((quote) => quote !== "" && !BOILERPLATE.test(quote));
  // What stands under "[간호직(2027년 졸업예정간호사)]" says more.
  return quotes.find((quote) => !HEADING.test(quote)) ?? quotes[0] ?? null;
}

// Where a posting says more comes first, and the lists that Work24 ticks come last.
function textOf(job: CheckedFields): string {
  return [
    job.jobCont, job.certificate, job.pfCond, job.etcPfCond, job.etcHopeCont, job.workdayWorkhrCont,
    job.selMthd, job.rcptMthd, job.submitDoc, job.salTpNm, job.wantedTitle, job.etcWelfare,
  ].map((value) => value.replaceAll("\r", "\n")).filter((value) => cleanText(value) !== "").join("\n");
}
