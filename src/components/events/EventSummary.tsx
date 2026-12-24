import { CircleAlert, ExternalLink } from "lucide-react";
import { Fragment } from "react";
import { Section } from "@/src/components/ui/DetailParts";
import { QuestionList } from "@/src/components/ui/QuestionList";
import type { EventContent } from "@/src/lib/api/event-content";
import { factLabels, getEventQuestions, markKeyWords, readEventFacts } from "@/src/lib/event-brief";
import { writeQuestions } from "@/src/lib/question-message";
import type { Event } from "@/src/lib/schemas/event";
import { getIsoDateTime, koreanDate } from "@/src/lib/seo-date";
import styles from "./event-detail.module.css";

/** The summary AI wrote of the host's page, each sentence under what it answers. */
export function EventSummary({ content, sourceUrl, level }: { content: EventContent | null; sourceUrl: string; level?: 2 | 3 }) {
  if (!content) return null;
  const writtenAt = getIsoDateTime(content.generatedAt);
  return (
    <Section id="about" label="행사 내용" headline="AI가 주최 측 안내를 정리했어요" level={level}>
      <dl className={styles.facts}>
        {readEventFacts(content.body).map((fact) => (
          <div key={fact.text}>
            <dt>{factLabels(fact).map((label, index) => <Fragment key={label}>{index > 0 && <>·<wbr /></>}{label}</Fragment>)}</dt>
            <dd>{markKeyWords(fact).map(({ text, isKey }, index) => isKey ? <strong key={index}>{text}</strong> : text)}</dd>
          </div>
        ))}
      </dl>
      <div className={styles.aiNote}>
        <CircleAlert size={15} aria-hidden />
        <p>
          AI가 쓴 글이라 틀리거나 빠진 내용이 있을 수 있어요. 신청하기 전에 주최 페이지에서 확인해 주세요.
          {writtenAt && <> 정리한 날은 <time dateTime={writtenAt}>{koreanDate(new Date(writtenAt))}</time>이고, 주최 측이 안내를 고친 날과는 달라요.</>}
          {" "}<a href={sourceUrl} target="_blank" rel="noopener noreferrer">주최 측 원문<ExternalLink size={13} aria-hidden /><span className="sr-only"> (새 탭)</span></a>
        </p>
      </div>
    </Section>
  );
}

/** What the summary leaves open, to look for on the host's page or to send as a message. */
export function EventQuestions({ event, content, isClosed, level }: { event: Event; content: EventContent | null; isClosed: boolean; level?: 2 | 3 }) {
  const groups = getEventQuestions(event, content?.body ?? null)
    .map((group) => ({ ...group, message: writeQuestions(`‘${event.title}’ 안내를`, group.questions) }));
  if (groups.length === 0) return null;
  return (
    <Section id="questions" label={isClosed ? "참가 전에 물어볼 것" : "신청 전에 물어볼 것"} headline={content ? "요약에 없는 내용이에요" : "주최 측에 확인해 보세요"} level={level}>
      <p className={styles.intro}>주최 페이지에도 없으면 그대로 복사해 문의해 보세요.</p>
      <QuestionList groups={groups} />
    </Section>
  );
}
