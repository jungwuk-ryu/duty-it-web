import Link from "next/link";
import { BookmarkIconButton } from "@/src/components/ui/bookmark-icon-button";
import styles from "@/src/components/ui/posting-card.module.css";
import type { VolunteerProgram } from "@/src/lib/schemas/volunteer";
import { areaText, getProgramHref, recordingPortals, recruitment, recruitmentLabel, timeSlotsText } from "@/src/lib/volunteers";
import { WeekStrip } from "./Week";

/** A program in a list: what one does there, and on which days, before anything else. */
export function VolunteerCard({ program, now, heading: Heading = "h3" }: { program: VolunteerProgram; now?: Date; heading?: "h2" | "h3" | "h4" }) {
  const { title, organization, summary, weekdays, timeSlots, eventId } = program;
  const slots = timeSlotsText(timeSlots);
  const portals = recordingPortals(program).map(({ short }) => short).join("·");
  return (
    <article className={styles.card}>
      <Link href={getProgramHref(program)} prefetch={false} className={styles.link}>
        <p className={styles.deadline} data-counting={recruitment(program, now).isCounting}><span className="sr-only">모집 마감: </span>{recruitmentLabel(program, now)}</p>
        <p className={styles.employer}>{organization.name}</p>
        <Heading className={styles.title}>{title}</Heading>
        {summary && <p className={styles.summary}>{summary}</p>}
        <dl className={styles.facts}>
          {(weekdays.length > 0 || slots) && (
            <div className={styles.week}>
              <dt className="sr-only">활동 요일과 시간</dt>
              <dd>{weekdays.length > 0 && <WeekStrip days={weekdays} />}{slots}</dd>
            </div>
          )}
          <div className={styles.rest}>
            <dt className="sr-only">지역·봉사 시간 기록</dt>
            <dd>{[areaText(program), portals && `${portals} 봉사`].filter(Boolean).map((fact) => <span key={fact}>{fact}</span>)}</dd>
          </div>
        </dl>
      </Link>
      {/* One made from an event is saved as that event. */}
      <BookmarkIconButton kind={eventId != null ? "events" : "volunteers"} itemId={eventId ?? program.id} title={title} initialSaved={eventId == null && program.isBookmarked} className={styles.bookmark} />
    </article>
  );
}

export function VolunteerGrid({ programs, now, heading }: { programs: readonly VolunteerProgram[]; now?: Date; heading?: "h2" | "h3" | "h4" }) {
  return <ul className={styles.grid}>{programs.map((program) => <li key={program.id}><VolunteerCard program={program} now={now} heading={heading} /></li>)}</ul>;
}
