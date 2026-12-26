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
    <Section id="about" title="행사 내용" level={level}>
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
          AI가 {writtenAt && <><time dateTime={writtenAt}>{koreanDate(new Date(writtenAt))}</time>에 </>}정리한 내용이라 틀릴 수 있어요.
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
    <Section id="questions" title={isClosed ? "참가 전에 물어볼 것" : "신청 전에 물어볼 것"} level={level}>
      <QuestionList groups={groups} />
    </Section>
  );
}
