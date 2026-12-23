import "server-only";

/** What a sentence about an event answers. */
export type EventTopic = "about" | "who" | "when" | "place" | "cost" | "credit" | "benefit" | "people" | "apply";

const LABELS: Record<EventTopic, string> = {
  about: "내용", who: "대상", when: "일정", place: "장소", cost: "비용", credit: "인정", benefit: "혜택", people: "인원", apply: "신청",
};

const PERSON = "(?:분|분들|사람|간호사|(?:대|재|휴|졸업|수련|대학원|유학)?학?생|대학\\(원\\)생|관계자|리더|전공자|교수|소지자|인력|회원|의료인|의료진|종사자|연구자|실무자|졸업자|(?:졸업\\s?)?예정자|성인|누구)";
const FEE = "(?:(?:참가|등록|수강|교육|강의|연수|수련|전형|참여|재료|연회|봉사활동|입회|응시)[비료]|수강료|회비|비용|요금|금액)";
const GIVEN = "(?:제공|지급|발급|수여|증정|증여|지원(?!서|자|하|은|을)|드려|드리|받을 수|주어|줘요)";

// How a part of a sentence names its topic. The first rule that fits decides, so what
// a part is about in so many words ("등록비는") comes before what it merely mentions.
const RULES: readonly [EventTopic, RegExp][] = [
  // A grade point average is a 평점 as well.
  ["who", /평점[^,]{0,20}만점/],
  ["credit", /평점|(?:1365|VMS)[^,.]{0,20}(?:인정|입력|기록|발급)|(?:보수교육|봉사|이수)\s*시간(?!대)|보수교육(?:\s*(?:으로|이수))?\s*(?:\d|[가-힣]*\s*인정)|시간(?:이|을|은|으로|도)?\s*인정|(?:이수|교육)(?:로|으로|가|이)?\s*인정|의무교육/],
  ["benefit", new RegExp(`(?:수료증|이수증|확인서|증명서|기념품|상금|상장|표창|기프티콘|쿠폰|상품권|금액권|경품|활동비|생활비|교통비|식사|중식|점심|교재|숙소|키트|장학금|혜택|선물|굿즈)[^,.]{0,24}${GIVEN}|원(?:까지)?\\s*(?:을\\s*)?지원|채용\\s*시[^,.]{0,14}우대|가산점|(?:장학금|상금)[은이]`)],
  ["cost", new RegExp(`${FEE}|(?:무료|유료)|\\d\\s*(?:만|천)?\\s*원(?!칙|장|서)|달러|환불|본인 부담|자부담`)],
  ["people", /정원|(?:모집|선발|참여|교육|참가|신청)\s*인원|\d+\s*(?:명|팀)(?:을|의|이|으로|까지|만)?\s*(?:내외|이내|안팎|규모)?[^,.]{0,12}(?:모집|선발|뽑|제한|신청)|선착순/],
  ["who", new RegExp([
    "대상(?:으로|은|이|자는|이며|이에요|이고|으로는)",
    "(?:신청|지원|참여|참가|응시|수강|등록|모집)\\s*(?:자격|조건|요건|대상)|자격\\s*(?:사항|기준)|결격사유|학위",
    `${PERSON}(?:을|를)?\\s*위(?:한|해)`,
    `${PERSON}(?:\\([^)]*\\))?(?:[은는이가도만]|이라면|이면|라면|면)\\s*[^,.]{0,24}(?:참여|지원|신청|참가|수강|응시|참석|등록)할 수 (?:있|없)`,
    `${PERSON}(?:을|를)\\s*(?:모집|선발|찾)`,
    "누구나|우대|(?:참여|지원|신청|참가|응시|등록)할 수 없|해당되지 않|제외되",
  ].join("|"))],
  ["apply", new RegExp([
    "(?:신청|접수|제출|등록|문의|예약)(?:은|는|을 원하|하려면|하고|하면|해|할 수 있|할 때|받고|받아|이 취소| 후| 시)",
    // Joining in and supporting are not applying.
    "(?:지원|참여)(?:하려면|를 원하|을 원하|할 때|은| 방법| 신청)|지원해 주|참가를 원하",
    "(?:에서|으로|통해)\\s*(?:신청|접수|등록|제출)|(?:사전|현장)\\s*등록|중복 (?:신청|지원|참여)|명단 변경",
    "구글폼|QR|서류|신청서|지원서|원서|자기소개서|제출하|면접|신청 방법|신청·|이메일|입금|결제",
  ].join("|"))],
  ["when", /(?:활동|교육|봉사|수련|연수|행사|모집|접수|운영|과정|강의|프로그램)\s*(?:기간|일정|시간)|기간(?:은|에|이)|일정(?:은|이|으로)|매주|매월|월 \d회|\d+박|\d{1,2}월(?:\s*\d{1,2}일)?\s*(?:부터|까지|중)|마감/],
  ["place", /장소|(?:활동|파견|개최|방문)\s*(?:지역|국가)|에서\s*(?:[^,.]{0,14}\s)?(?:열리|열려|진행|개최|운영|만나)|(?:온라인|오프라인|대면)(?:으로|에서|이며|이에요|\s*(?:Zoom|ZOOM|진행|참여|실시간))|Zoom|ZOOM|웨비나로|실시간으로/],
];

/** A sentence, or neighboring ones on the same topics, in the words of the summary. */
export type EventFact = { topics: EventTopic[]; text: string };

/** The sentences of a paragraph. The point in `2027. 1. 5.` or `3.5점` ends none. */
export function splitSentences(paragraph: string): string[] {
  return paragraph.split(/(?<=[가-힣)”’"'\]][.!?])\s+/).map((sentence) => sentence.trim()).filter(Boolean);
}

function topicsOf(sentence: string): EventTopic[] {
  const topics = sentence
    .split(/(?<=[며고],?|(?:[면데서니로]|지만),)\s+/)
    .flatMap((part) => RULES.find(([, words]) => words.test(part))?.[0] ?? []);
  return [...new Set(topics)];
}

/**
 * The summary of an event, sentence by sentence in its own order, each with what it is
 * about. Nothing is reworded or worked out: a reader finds the answer, not a value.
 */
export function readEventFacts(body: string): EventFact[] {
  const facts: EventFact[] = [];
  for (const text of body.split("\n").flatMap(splitSentences)) {
    const last = facts.at(-1);
    const found = topicsOf(text);
    // It opens with what the event is, even where that is 접수 or 서류 발급.
    const topics = !last && found.every((topic) => topic === "apply") ? [] : found;
    // "참여 가능 여부를 확인해 주세요" has no topic of its own, but the sentence before it does.
    const goesOn = last && (topics.length === 0
      ? last.topics.length === 0 || /확인해|참고해/.test(text)
      : last.topics.length > 0 && topics.every((topic) => last.topics.includes(topic)));
    // What it says on the same later on belongs with it, unless it leans on the sentence before.
    const same = topics.length > 0 && !/^(?:이|그|단|다만|또|또한|이때|이후|해당|위|반면|하지만|그리고|또는)[\s,]/.test(text)
      ? facts.find((fact) => fact.topics.length === topics.length && fact.topics.every((topic) => topics.includes(topic))) : null;
    if (goesOn) last.text += ` ${text}`;
    else if (same) same.text += ` ${text}`;
    else facts.push({ topics, text });
  }
  return facts.map(({ topics, text }) => ({ topics: topics.length > 0 ? topics : ["about"], text }));
}

/** What the event is, for places too short for the whole summary. Null when it opens with something else. */
export function getEventOpening(body: string): string | null {
  const [first] = readEventFacts(body);
  return first && first.topics.every((topic) => topic === "about" || topic === "who") ? splitSentences(first.text)[0] : null;
}

/** What a fact answers, for its label. What is recognized goes by its own name, as one looks for `보수교육`. */
export function factLabels({ topics, text }: EventFact): string[] {
  const credit = /보수교육/.test(text) ? "보수교육" : /봉사|1365|VMS/.test(text) ? "봉사 시간" : /평점/.test(text) ? "평점" : LABELS.credit;
  return topics.map((topic) => topic === "credit" ? credit : LABELS[topic]);
}

const REFUSAL = "[가-힣]*(?:환불|반환|인정|지원|신청|참여|참석|등록|취득|변경|수강|접수|이용)\\S{0,3}\\s?(?:\\S{1,4}\\s)?(?:불가|(?:되지|하지|받지) 않|할 수 없|(?:이|가) 어렵|제한)[가-힣]*";
const AMOUNT = "(?:미화 )?\\d[\\d,.]*(?:만\\s?\\d+천|만)?(?:~\\d[\\d,.]*만?)?\\s?(?:원(?!칙|장|서)|달러)|무료|면제";
const KEY_WORDS: Record<EventTopic, string> = {
  about: "온라인|Zoom",
  who: "(?<![가-힣])(?:간호대학생|간호학생|간호학과|간호사|휴학생|졸업\\s?예정자|누구나)",
  when: "필수",
  place: "온라인|오프라인|대면|Zoom|ZOOM",
  cost: AMOUNT,
  credit: "\\d+(?:\\.\\d+)?\\s?(?:시간|평점|점)",
  benefit: "수료증|이수증|확인서|활동비|상금|장학금",
  people: "선착순|\\d[\\d,]*명(?:\\s?이내)?",
  apply: "선착순|필수",
};

export type TextPart = { text: string; isKey: boolean };

/** The text of a fact with the words marked that one scans it for: amounts, credit hours, and what is ruled out. */
export function markKeyWords({ topics, text }: EventFact): TextPart[] {
  const words = new RegExp(`(${[REFUSAL, ...topics.map((topic) => KEY_WORDS[topic])].join("|")})`);
  return text.split(words).map((part, index) => ({ text: part, isKey: index % 2 === 1 })).filter((part) => part.text !== "");
}

const LESSONS = ["CONFERENCE", "SEMINAR", "WEBINAR", "WORKSHOP", "CONTINUING_EDUCATION", "EDUCATION"];
const COMMITMENTS = ["VOLUNTEER", "SUPPORTERS", "INTERNSHIP", "TRAINING"];

/** A region as a word of its own, not as part of a name such as 서울대학교. */
const REGION = /(?:서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|충청|전북|전남|전라|경북|경남|경상|제주)(?![가-힣])/;

export type EventAsker = { id: "students" | "nurses"; label: string; questions: string[] };

/** What the title and the summary leave open, as a nursing student and as a nurse would ask it. Whom the event is for comes first. */
export function getEventQuestions({ title, eventTypeCode: typeCode }: { title: string; eventTypeCode: string }, summary: string | null): EventAsker[] {
  const text = summary ?? "";
  const says = (words: RegExp) => words.test(text);
  const facts = readEventFacts(text);
  const topics = new Set(facts.flatMap((fact) => fact.topics));
  // Whom it takes is told where it tells that, not where it says whom one meets there.
  const audience = `${title} ${facts.filter((fact) => fact.topics.includes("who")).map((fact) => fact.text).join(" ") || text}`;
  const takesStudents = /학생|일반\s?(?:인|봉사자|참가자)|학\(원\)생|간호학과|전공자|누구나|재학|졸업\s?예정/.test(audience);
  const takesNurses = /간호사|간호\s?인력|면허|의료인|의료진|누구나|회원/.test(audience);

  const isLesson = LESSONS.includes(typeCode);
  const isCommitment = COMMITMENTS.includes(typeCode);
  const isContest = typeCode === "CONTEST";
  const isPlacement = typeCode === "INTERNSHIP";
  // A comment to leave or a draw to enter costs nothing and takes one nowhere.
  const isCasual = says(/댓글|추첨/) && !isLesson && !isCommitment;
  const isPaid = topics.has("cost") && !says(/무료/);
  const isRemote = /온라인|Zoom|웨비나/i.test(`${title} ${text}`);
  const hasPlace = isRemote || REGION.test(title) || topics.has("place") || says(/(?:병원|센터|대학교?|캠퍼스|회관|홀|호텔|강당|복지관|보육원|시설)에서/);

  const cost = !topics.has("cost") && !isCasual && "참가비나 따로 드는 비용이 있나요?";
  const place = !hasPlace && !isContest && !isCasual
    && (typeCode === "VOLUNTEER" || typeCode === "SUPPORTERS" ? "어디에서 활동하나요?" : isCommitment ? "어디에서 진행하나요?" : "어디에서 열리나요?");
  const noCertificate = !says(/수료증|이수증|확인서|증명서|인증서/);
  const noRefund = isPaid && !says(/환불|반환|취소/);
  const isFixed = isCommitment && !says(/조정|조율|협의/);
  const both = [
    cost, place,
    typeCode === "SUPPORTERS" && !topics.has("benefit") && "활동비나 교통비가 나오나요?",
    isContest && !says(/팀|개인|공동|단체/) && "여럿이 함께 참여할 수 있나요?",
    isContest && !says(/저작권/) && "낸 작품의 저작권은 누구에게 있나요?",
  ];

  const students = [
    !takesStudents && !isCasual && "간호대학생도 신청할 수 있나요?",
    ...both,
    isPaid && isLesson && !says(/학생[^.]*(?:원|할인)|(?:원|할인)[^.]*학생/) && "학생 할인이 있나요?",
    isPlacement && !says(/학점|실습\s?시간/) && "학교 실습 시간이나 학점으로 인정되나요?",
    isFixed && "병원 실습이나 시험과 겹치는 날은 조정할 수 있나요?",
    typeCode === "VOLUNTEER" && !says(/1365|VMS|봉사\s?시간/) && "봉사 시간이 1365나 VMS에 기록되나요?",
    (isLesson || isCommitment) && typeCode !== "VOLUNTEER" && noCertificate && "수료증이나 참여 확인서를 받을 수 있나요?",
    noRefund && "신청을 취소하면 낸 돈을 돌려받을 수 있나요?",
  ];
  const nurses = [
    !takesNurses && !isCasual && "간호사도 신청할 수 있나요?",
    isLesson && !says(/보수교육|평점/) && "간호사 보수교육 시간으로 인정되나요?",
    ...both,
    isPlacement && !says(/병행|재직 중/) && "지금 하는 일을 계속하면서 할 수 있나요?",
    isLesson && !isRemote && !says(/녹화|동영상|다시 보/) && "근무 때문에 못 가면 온라인이나 녹화본으로 들을 수 있나요?",
    isFixed && !isPlacement && "교대근무라 날짜가 바뀔 수 있는데, 일정을 조정할 수 있나요?",
    isLesson && noCertificate && "이수증을 받을 수 있나요?",
    noRefund && "근무가 바뀌어 못 가면 환불받을 수 있나요?",
  ];
  const asked = (questions: (string | false)[]) => questions.filter((question) => question !== false).slice(0, 5);
  // Something for students alone, or for nurses alone, leaves the other nothing to ask.
  const isForOne = isCommitment || isContest;
  const askers: EventAsker[] = [
    { id: "students", label: "간호학생이라면", questions: isForOne && takesNurses && !takesStudents ? [] : asked(students) },
    { id: "nurses", label: "간호사라면", questions: isForOne && takesStudents && !takesNurses ? [] : asked(nurses) },
  ];
  if (takesNurses && !takesStudents) askers.reverse();
  return askers.filter(({ questions }) => questions.length > 0);
}
