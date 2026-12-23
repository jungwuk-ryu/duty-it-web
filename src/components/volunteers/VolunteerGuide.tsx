import { ExternalLink } from "lucide-react";
import { VOLUNTEER_GUIDE } from "@/src/lib/volunteer-guide";
import styles from "./volunteer-guide.module.css";

/** What people ask before their first program, with the page that says so. */
export function VolunteerGuide() {
  return (
    <section aria-labelledby="guide-title" className={styles.guide}>
      <h2 id="guide-title">봉사를 처음 시작한다면</h2>
      <dl>
        {VOLUNTEER_GUIDE.map(({ question, answer, source }) => (
          <div key={question}>
            <dt>{question}</dt>
            <dd>
              {answer}
              {source && <a href={source.url} target="_blank" rel="noopener noreferrer">{source.label}<ExternalLink size={14} aria-hidden /><span className="sr-only"> (새 탭)</span></a>}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
