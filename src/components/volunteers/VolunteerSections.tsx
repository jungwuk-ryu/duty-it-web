import { ArrowRight, Quote, Sparkles } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import styles from "@/src/components/ui/detail.module.css";
import { LongText, MapActions, PhoneLine, Rows, Section } from "@/src/components/ui/DetailParts";
import { QuestionList } from "@/src/components/ui/QuestionList";
import { streetAddress } from "@/src/lib/job-brief/address";
import { textBlock } from "@/src/lib/job-brief/text";
import { writeQuestions } from "@/src/lib/question-message";
import type { VolunteerDetail, VolunteerProgram } from "@/src/lib/schemas/volunteer";
import { getEligibilityQuote, getProgramRecruitment, getVolunteerQuestions, openSessions, readAiDetails, type AiSection } from "@/src/lib/volunteer-detail";
import { ageText, areaText, eligibilityText, isOnline, organizationHref } from "@/src/lib/volunteers";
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
  const parts: (VolunteerSection | false)[] = [
    sessions.length > 1 && { id: "sessions", label: "모집 회차", node: <SessionsSection detail={detail} now={now} /> },
    work.length > 0 && { id: "work", label: "하는 일", node: <WorkSection parts={work} /> },
    posting != null && { id: "posting", label: "모집 공고", node: <PostingSection text={posting} isCut={detail.contentTruncated} /> },
    conditions.some(([, value]) => value) && { id: "who", label: "참여 조건", node: <Section id="who" label="참여 조건" headline="신청하기 전에 확인하세요"><Rows rows={conditions} /></Section> },
    address != null && !isOnline(program) && { id: "place", label: "위치", node: <PlaceSection program={program} address={address} /> },
    (questions.length > 0 || detail.phone != null) && { id: "ask", label: "신청 전 확인", node: <AskSection detail={detail} questions={questions} /> },
    { id: "organization", label: "기관 안내", node: <OrganizationSection detail={detail} /> },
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

function SessionsSection({ detail, now }: { detail: VolunteerDetail; now: Date }) {
  const open = openSessions(detail, now).length;
  return (
    <Section id="sessions" label="모집 회차" headline={open > 1 ? `신청할 수 있는 회차가 ${open}개예요` : open === 1 ? "지금 한 회차를 모집해요" : "지금 모집하는 회차가 없어요"}>
      <VolunteerSessions sessions={detail.sessions} title={detail.summary.title} now={now} />
    </Section>
  );
}

function WorkSection({ parts }: { parts: AiSection[] }) {
  return (
    <Section id="work" label="하는 일" headline="이런 일을 해요">
      <div className={`${styles.box} ${own.work}`}>
        {parts.map(({ heading, items }) => (
          <div key={heading}>
            {/* The section is called that already. */}
            {heading !== "하는 일" && <h3>{heading}</h3>}
            <ul>{items.map((item) => <li key={item}>{item}</li>)}</ul>
          </div>
        ))}
        <p className={own.disclaimer}><Sparkles size={15} aria-hidden />AI가 모집 공고를 바탕으로 정리한 내용으로, 일부 정보가 정확하지 않을 수 있어요. 신청 전 모집 공고에서 확인해 주세요.</p>
      </div>
    </Section>
  );
}

function PostingSection({ text, isCut }: { text: string; isCut: boolean }) {
  return (
    <Section id="posting" label="모집 공고" headline="기관이 올린 글이에요">
      {/* The organization's text, which may name its staff, is not for search results to quote. */}
      <div data-nosnippet=""><LongText text={text} lines={8} /></div>
      {isCut && <p className={styles.hint}>글이 길어 앞부분만 보여요. 나머지는 공고 원문에서 확인해 주세요.</p>}
    </Section>
  );
}

function PlaceSection({ program, address }: { program: VolunteerProgram; address: string }) {
  const area = areaText(program);
  const { place } = program;
  return (
    <Section id="place" label="위치" headline={area ? `${area}에 있어요` : "활동하는 곳이에요"}>
      <address className={styles.address}>{place && place !== address && <strong className={own.placeName}>{place}</strong>}{address}</address>
      <MapActions address={address} street={streetAddress(address)} />
    </Section>
  );
}

function AskSection({ detail: { summary: { title, organization }, phone }, questions }: { detail: VolunteerDetail; questions: string[] }) {
  return (
    <Section id="ask" label="신청 전 확인" headline={questions.length > 0 ? "공고에 없는 내용은 물어보세요" : "궁금한 점은 기관에 물어보세요"}>
      {questions.length > 0 && (
        <div className={styles.block}>
          <QuestionList groups={[{ id: "volunteer", label: "신청 전", questions, message: writeQuestions(`${organization.name} ‘${title}’ 봉사 모집 글을`, questions) }]} />
        </div>
      )}
      {phone && <div className={styles.contact}><PhoneLine label="기관 대표 번호" phone={phone} /></div>}
    </Section>
  );
}

function OrganizationSection({ detail: { summary: { organization } } }: { detail: VolunteerDetail }) {
  return (
    <Section id="organization" label="기관 안내" headline={organization.name}>
      <Link href={organizationHref(organization.id)} prefetch={false} className={own.organizationLink}>이 기관의 봉사 모두 보기<ArrowRight size={16} aria-hidden /></Link>
    </Section>
  );
}
