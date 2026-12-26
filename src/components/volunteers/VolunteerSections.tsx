import { Quote, Sparkles } from "lucide-react";
import type { ReactNode } from "react";
import styles from "@/src/components/ui/detail.module.css";
import { LongText, MapActions, PhoneLine, Rows, Section } from "@/src/components/ui/DetailParts";
import { QuestionList } from "@/src/components/ui/QuestionList";
import { streetAddress } from "@/src/lib/job-brief/address";
import { textBlock } from "@/src/lib/job-brief/text";
import { writeQuestions } from "@/src/lib/question-message";
import type { VolunteerDetail, VolunteerProgram } from "@/src/lib/schemas/volunteer";
import { getEligibilityQuote, getProgramRecruitment, getVolunteerQuestions, readAiDetails, type AiSection } from "@/src/lib/volunteer-detail";
import { ageText, eligibilityText, isOnline } from "@/src/lib/volunteers";
import { VolunteerSessions } from "./VolunteerSessions";
import own from "./volunteer-detail.module.css";

type VolunteerSection = { id: string; label: string; node: ReactNode };

/** The parts a program has something to say in, in reading order. */
export function getVolunteerSections(detail: VolunteerDetail, now: Date): VolunteerSection[] {
  const { summary: program, sessions, ai, address } = detail;
  const isClosed = getProgramRecruitment(detail, now).status === "CLOSED";
  // The sessions are the word on times and places; AI's is for when they say nothing.
  const tellsTimes = sessions.some(({ activityStartTime }) => activityStartTime);
  const work = ai ? readAiDetails(ai.details).filter(({ heading }) => !(tellsTimes && /일정|장소/.test(heading))) : [];
  const posting = detail.content && textBlock(detail.content);
  const conditions = getConditions(detail);
  const questions = isClosed ? [] : getVolunteerQuestions(detail);
  const askTitle = questions.length > 0 ? "신청 전에 물어볼 것" : "문의";
  const parts: (VolunteerSection | false)[] = [
    sessions.length > 1 && { id: "sessions", label: "모집 회차", node: <Section id="sessions" title="모집 회차"><VolunteerSessions sessions={sessions} title={program.title} now={now} /></Section> },
    work.length > 0 && { id: "work", label: "하는 일", node: <WorkSection parts={work} /> },
    posting != null && { id: "posting", label: "모집 공고", node: <PostingSection text={posting} isCut={detail.contentTruncated} /> },
    conditions.some(([, value]) => value) && { id: "who", label: "참여 조건", node: <Section id="who" title="참여 조건"><Rows rows={conditions} /></Section> },
    address != null && !isOnline(program) && { id: "place", label: "위치", node: <PlaceSection program={program} address={address} /> },
    (questions.length > 0 || detail.phone != null) && { id: "ask", label: askTitle, node: <AskSection title={askTitle} detail={detail} questions={questions} /> },
  ];
  return parts.filter((part) => part !== false);
}

function getConditions(detail: VolunteerDetail): [string, ReactNode][] {
  const { summary, requirements, targetGroup, preTraining, minAge, maxAge, gender } = detail;
  const quote = getEligibilityQuote(detail);
  const isOpenToAll = !summary.tags.includes("LICENSE_REQUIRED") && !summary.tags.includes("STUDENT_ONLY");
  return [
    ["참여 대상", isOpenToAll ? eligibilityText(summary.eligibleFor) : null],
    ["공고 내용", quote && <q className={own.evidence}><Quote size={13} aria-hidden /><span>{quote}</span></q>],
    ["자격 요건", requirements && <span className={own.lines}>{textBlock(requirements)}</span>],
    ["나이", ageText(minAge, maxAge)],
    ["성별", gender],
    ["사전 교육", preTraining && <span className={own.lines}>{textBlock(preTraining)}</span>],
    ["봉사 대상", targetGroup],
  ];
}

function WorkSection({ parts }: { parts: AiSection[] }) {
  return (
    <Section id="work" title="하는 일">
      <div className={`${styles.box} ${own.work}`}>
        {parts.map(({ heading, items }) => (
          <div key={heading}>
            {/* The section is called that already. */}
            {heading !== "하는 일" && <h3>{heading}</h3>}
            <ul>{items.map((item) => <li key={item}>{item}</li>)}</ul>
          </div>
        ))}
        <p className={own.disclaimer}><Sparkles size={15} aria-hidden />AI가 정리한 내용이라 틀릴 수 있어요. 모집 공고를 확인해 주세요.</p>
      </div>
    </Section>
  );
}

function PostingSection({ text, isCut }: { text: string; isCut: boolean }) {
  return (
    <Section id="posting" title="모집 공고">
      {/* The organization's text, which may name its staff, is not for search results to quote. */}
      <div data-nosnippet=""><LongText text={text} lines={8} /></div>
      {isCut && <p className={styles.hint}>앞부분만 보여요. 나머지는 공고 원문에서 확인해 주세요.</p>}
    </Section>
  );
}

function PlaceSection({ program, address }: { program: VolunteerProgram; address: string }) {
  const { place } = program;
  return (
    <Section id="place" title="위치">
      <address className={styles.address}>{place && place !== address && <strong className={own.placeName}>{place}</strong>}{address}</address>
      <MapActions address={address} street={streetAddress(address)} />
    </Section>
  );
}

function AskSection({ title: heading, detail: { summary: { title, organization }, phone }, questions }: { title: string; detail: VolunteerDetail; questions: string[] }) {
  return (
    <Section id="ask" title={heading}>
      {questions.length > 0 && (
        <div className={styles.block}>
          <QuestionList groups={[{ id: "volunteer", label: "신청 전", questions, message: writeQuestions(`${organization.name} ‘${title}’ 봉사 모집 글을`, questions) }]} />
        </div>
      )}
      {phone && <div className={styles.contact}><PhoneLine label="기관 대표 번호" phone={phone} /></div>}
    </Section>
  );
}
