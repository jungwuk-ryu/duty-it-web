import { ExternalLink } from "lucide-react";
import { Disclosure } from "@/src/components/ui/Disclosure";
import { VOLUNTEER_GUIDE } from "@/src/lib/volunteer-guide";
import styles from "./volunteer-guide.module.css";

/** What people ask before their first program, with the page that says so. */
export function VolunteerGuide() {
  return (
    <section aria-labelledby="guide-title" className={styles.guide}>
      <h2 id="guide-title">봉사가 처음이라면</h2>
      {VOLUNTEER_GUIDE.map(({ question, answer, source }) => (
        <Disclosure key={question} title={question}>
          {answer}
          {source && <a href={source.url} target="_blank" rel="noopener noreferrer">{source.label}<ExternalLink size={14} aria-hidden /><span className="sr-only"> (새 탭)</span></a>}
        </Disclosure>
      ))}
    </section>
  );
}
