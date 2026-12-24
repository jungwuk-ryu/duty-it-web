import { ArrowUpRight, ChevronDown } from "lucide-react";
import { periodText } from "@/src/lib/korean-day";
import type { VolunteerSession } from "@/src/lib/schemas/volunteer";
import { isHttpUrl } from "@/src/lib/url";
import { sessionSchedule } from "@/src/lib/volunteer-detail";
import { headcountText, recruitment, VOLUNTEER_PORTALS } from "@/src/lib/volunteers";
import styles from "./volunteer-detail.module.css";

const SHOWN = 5;
// Some programs recruit every week and have for years.
const MOST_PAST = 20;

/** The times a program recruits: those to apply for, and the ones before to see how it goes. */
export function VolunteerSessions({ sessions, title, now }: { sessions: readonly VolunteerSession[]; title: string; now: Date }) {
  const open = sessions.filter((session) => recruitment(session, now).status !== "CLOSED");
  const past = sessions.filter((session) => recruitment(session, now).status === "CLOSED");
  const list = (items: readonly VolunteerSession[]) => (
    <ul className={styles.sessions}>{items.map((session) => <Session key={`${session.source}-${session.sourceId}`} session={session} program={title} now={now} />)}</ul>
  );
  return (
    <div className={styles.sessionGroups}>
      {open.length > 0 && list(open.slice(0, SHOWN))}
      {open.length > SHOWN && (
        <details>
          <summary>모집 중인 회차 {open.length - SHOWN}개 더 보기<ChevronDown size={16} aria-hidden /></summary>
          {list(open.slice(SHOWN))}
        </details>
      )}
      {past.length > 0 && (
        <details>
          <summary>지난 모집 {past.length}개{past.length > MOST_PAST && ` 가운데 최근 ${MOST_PAST}개`}<ChevronDown size={16} aria-hidden /></summary>
          {list(past.slice(0, MOST_PAST))}
        </details>
      )}
    </div>
  );
}

function Session({ session, program, now }: { session: VolunteerSession; program: string; now: Date }) {
  const { status, label, isCounting } = recruitment(session, now);
  const period = periodText(session.activityStartDate, session.activityEndDate, now);
  const recruits = periodText(session.recruitStartDate, session.recruitEndDate, now);
  const portal = VOLUNTEER_PORTALS[session.source]?.short;
  return (
    <li data-closed={status === "CLOSED"}>
      <div>
        <p className={styles.sessionWhen}><strong>{sessionSchedule(session) ?? period ?? "일정은 공고에서 확인"}</strong>{sessionSchedule(session) && period && <span>{period}</span>}</p>
        {session.title !== program && <p className={styles.sessionTitle}>{session.title}</p>}
        <p className={styles.sessionMeta}>
          <span data-counting={isCounting}>{label}</span>
          {recruits && <span>모집 {recruits}</span>}
          {status !== "CLOSED" && headcountText(session.recruitCount, session.appliedCount) && <span>{headcountText(session.recruitCount, session.appliedCount)}</span>}
        </p>
      </div>
      {isHttpUrl(session.applyUrl) && (
        <a href={session.applyUrl} target="_blank" rel="noopener noreferrer">
          {status === "OPEN" ? portal ? `${portal}에서 신청` : "신청하기" : "공고 보기"}<ArrowUpRight size={15} aria-hidden /><span className="sr-only"> (새 탭)</span>
        </a>
      )}
    </li>
  );
}
