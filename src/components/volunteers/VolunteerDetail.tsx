import { ArrowDown, ArrowUpRight, BadgeCheck, CalendarX2, ClipboardCheck, Clock3, ExternalLink, MapPin, Phone } from "lucide-react";
import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { BookmarkIconButton } from "@/src/components/ui/bookmark-icon-button";
import Breadcrumbs from "@/src/components/ui/Breadcrumbs";
import { CalendarButton } from "@/src/components/ui/calendar-button";
import styles from "@/src/components/ui/detail.module.css";
import { Tile } from "@/src/components/ui/DetailParts";
import { SectionNav } from "@/src/components/ui/SectionNav";
import { ShareButton } from "@/src/components/ui/share-button";
import { nameInitial } from "@/src/lib/job-brief/employer";
import { dayWithWeekday, periodText } from "@/src/lib/korean-day";
import { dialable } from "@/src/lib/phone";
import type { VolunteerDetail as Detail } from "@/src/lib/schemas/volunteer";
import { isHttpUrl } from "@/src/lib/url";
import { getProgramRecruitment, getVolunteerApply, getVolunteerDeadlineEntries, getWeek, getWhen, getWho } from "@/src/lib/volunteer-detail";
import { getVolunteerBreadcrumbs, getVolunteerUrl } from "@/src/lib/volunteer-seo";
import {
  areaText, getVolunteerRegion, headcountText, isOnline, organizationHref, recordingPortals,
  VOLUNTEER_CATEGORY_LABELS, VOLUNTEER_PORTALS, VOLUNTEER_TAG_LABELS, volunteerRegionHref,
} from "@/src/lib/volunteers";
import { WeekTable } from "./Week";
import { getVolunteerSections } from "./VolunteerSections";

/** Everything about one program: whether it fits one's week first, then what one does there. */
export function VolunteerDetail({ detail, now, children }: { detail: Detail; now: Date; children?: ReactNode }) {
  const { summary: program } = detail;
  const { id, title, organization, category } = program;
  const { status, label, isCounting, first, last, openCount } = getProgramRecruitment(detail, now);
  const isClosed = status === "CLOSED";
  const area = areaText(program);
  // The program counts the people of one session.
  const headcount = openCount > 1 ? first === last && `회차 ${openCount}개` : headcountText(program.recruitCount, program.appliedCount);
  const entries = getVolunteerDeadlineEntries(detail, now);
  const sections = getVolunteerSections(detail, now);
  // What the tiles below do not tell.
  const marks = program.tags.filter((tag) => tag !== "LICENSE_REQUIRED" && tag !== "STUDENT_ONLY" && tag !== "ONLINE").map((tag) => VOLUNTEER_TAG_LABELS[tag]);
  const date = isClosed || first == null ? null
    : first === last ? `${dayWithWeekday(first, now)}까지`
    : last ? `회차별 마감 ${periodText(first, last, now)}` : `첫 마감 ${dayWithWeekday(first, now)}`;

  const bookmark = <BookmarkIconButton kind="volunteers" itemId={id} title={title} initialSaved={program.isBookmarked} className={styles.bookmark} />;
  const tools = (
    <div className={styles.tools}>
      {entries.length > 0 && <CalendarButton entries={entries} label="마감일 저장" filename={title} className={styles.tool} />}
      <ShareButton title={`${organization.name} ${title}`} url={getVolunteerUrl(id)} className={styles.tool} />
    </div>
  );
  const cta = <Apply detail={detail} now={now} />;

  return (
    <div className={styles.page}>
      <Breadcrumbs items={getVolunteerBreadcrumbs(program)} />
      <div className={styles.layout}>
        <article className={styles.main}>
          <header className={styles.hero}>
            <div className={styles.employer}>
              <span className={styles.initial} aria-hidden>{nameInitial(organization.name)}</span>
              <p>
                <strong><Link href={organizationHref(organization.id)} prefetch={false}>{organization.name}</Link></strong>
                <span>{[category === "OTHER" ? null : VOLUNTEER_CATEGORY_LABELS[category], area].filter(Boolean).join(" · ")}</span>
              </p>
            </div>
            <h1>{title}</h1>
            {program.summary && <p className={styles.lead}>{program.summary}</p>}
            {marks.length > 0 && <ul className={styles.marks} aria-label="봉사의 특징">{marks.map((mark) => <li key={mark}>{mark}</li>)}</ul>}
            <p className={styles.deadline}>
              <strong data-counting={isCounting}>{isClosed ? "모집이 끝났어요" : label}</strong>
              {date && <span>{date}</span>}
              {!isClosed && headcount && <span>{headcount}</span>}
            </p>
            {isClosed ? <ClosedNotice detail={detail} /> : tools}
          </header>

          <Glance detail={detail} now={now} sections={new Set(sections.map((section) => section.id))} />
          {sections.length > 0 && <div className={styles.sheet}>{sections.map((section) => <Fragment key={section.id}>{section.node}</Fragment>)}</div>}
          <Credits detail={detail} />
        </article>

        <aside className={styles.side} aria-label="신청과 저장">
          <div className={styles.card}>
            <p className={styles.cardDeadline}>
              <strong data-counting={isCounting}>{isClosed ? "모집이 끝났어요" : label}</strong>
              {!isClosed && (date || headcount) && <span>{[date, headcount].filter(Boolean).join(" · ")}</span>}
            </p>
            {cta}
            <div className={styles.cardTools}>{bookmark}{tools}</div>
          </div>
          <SectionNav sections={sections.map((section) => ({ id: section.id, label: section.label }))} />
        </aside>
      </div>
      {children}
      <div className={styles.bar}>{bookmark}{cta}</div>
    </div>
  );
}

function Apply({ detail, now }: { detail: Detail; now: Date }) {
  const apply = getVolunteerApply(detail, now);
  if (apply.kind === "none") return <span className={styles.applyClosed}>{apply.label}</span>;
  if (apply.kind === "sessions") return <a href="#sessions" className={styles.apply}>{apply.label}<ArrowDown size={18} aria-hidden /></a>;
  if (apply.kind === "phone") {
    const number = dialable(apply.phone);
    return number ? <a href={`tel:${number}`} className={styles.apply}><Phone size={17} aria-hidden />{apply.label}</a> : <span className={styles.applyClosed}>{apply.phone}</span>;
  }
  return <a href={apply.url} target="_blank" rel="noopener noreferrer" className={styles.apply}>{apply.label}<ArrowUpRight size={18} aria-hidden /><span className="sr-only"> (새 탭)</span></a>;
}

/** What decides whether one can go: the week, the way there, the hours on record, and who may join. */
function Glance({ detail, now, sections }: { detail: Detail; now: Date; sections: ReadonlySet<string> }) {
  const { summary: program } = detail;
  const week = getWeek(detail, now);
  const address = isOnline(program) ? null : detail.address;
  const place = program.place ?? address;
  const area = areaText(program);
  const portals = recordingPortals(program);
  const who = getWho(detail);
  return (
    <dl className={styles.glance}>
      <Tile icon={Clock3} label="언제" value={getWhen(detail, now)} note={periodText(program.activityStartDate, program.activityEndDate, now)} blank="공고에서 확인"
        href={sections.has("sessions") ? "#sessions" : undefined} className={styles.wideTile}>
        {week && <WeekTable week={week} />}
      </Tile>
      <Tile icon={MapPin} label="어디서" value={area ?? place} note={area && place !== area ? place : null} blank="공고에서 확인" href={sections.has("place") ? "#place" : undefined} className={styles.wideTile}>
        {address && address !== place && <span className={styles.note}>{address}</span>}
      </Tile>
      <Tile icon={ClipboardCheck} label="봉사 시간 기록" value={portals.map(({ short }) => short).join("·")} note={portals.length > 0 ? "인정 시간은 포털 안내를 따라요" : null} blank="기관에 확인" className={styles.halfTile} />
      <Tile icon={BadgeCheck} label="누가" value={who.value} note={[who.isQuote ? "공고에 적힌 조건이에요" : null, ...who.notes].filter(Boolean).join(" · ")} blank="공고에서 확인"
        href={sections.has("who") ? "#who" : undefined} className={styles.halfTile} />
    </dl>
  );
}

/** Where to look next once recruiting has ended. */
function ClosedNotice({ detail: { summary: program } }: { detail: Detail }) {
  const region = getVolunteerRegion(program);
  return (
    <div className={styles.closed}>
      <CalendarX2 size={20} aria-hidden />
      <p>모집이 끝난 봉사예요. 다시 모집할 때가 있어 내용을 남겨 두었어요.</p>
      <Link href={region ? volunteerRegionHref(region) : "/volunteers"}>{region ? `${region.label} 봉사 보기` : "모집 중인 봉사 보기"}</Link>
    </div>
  );
}

/** Where the posting comes from, and whose word counts. */
function Credits({ detail: { summary: program, sessions } }: { detail: Detail }) {
  const portals = recordingPortals(program);
  const posting = sessions.find(({ applyUrl }) => isHttpUrl(applyUrl));
  return (
    <footer className={styles.credits}>
      <section aria-label="봉사 정보 출처">
        <p>
          {portals.length > 0 ? `${portals.map(({ name }) => name).join("과 ")}에 올라온 봉사예요.` : "주최 기관이 알린 봉사예요."}
          {" "}신청 방법과 봉사 시간 인정은 {portals.length > 0 ? "포털" : "기관"}의 안내를 따라 주세요.
        </p>
        {posting && <a href={posting.applyUrl} target="_blank" rel="noopener noreferrer">{VOLUNTEER_PORTALS[posting.source]?.short ?? "주최 기관"} 공고 원문<ExternalLink size={14} aria-hidden /><span className="sr-only"> (새 탭)</span></a>}
      </section>
    </footer>
  );
}
