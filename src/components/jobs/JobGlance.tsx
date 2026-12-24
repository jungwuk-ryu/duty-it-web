import { ArrowDown, BadgeCheck, Banknote, Clock3, FileText, MapPin } from "lucide-react";
import { Blank, Caution, Tile } from "@/src/components/ui/DetailParts";
import styles from "@/src/components/ui/detail.module.css";
import type { JobBrief } from "@/src/lib/job-brief/brief";
import { payAmount, payExact, PAY_PERIOD_LABELS } from "@/src/lib/job-brief/pay";
import { careerLabel } from "@/src/lib/job-brief/requirements";
import { saidInText } from "@/src/lib/job-brief/text";
import { hoursSummary, weekFacts } from "@/src/lib/job-brief/work-hours";
import { getJobLocationSummary } from "@/src/lib/job-list-summary";
import type { JobPosting } from "@/src/lib/schemas/job";
import { ShiftStrip } from "./ShiftTimeline";

/**
 * The first questions about a job, answered in the same places for every posting: what
 * it pays, when one works, whom it takes, on what contract, and where. Each leads to
 * the part of the page that tells the rest.
 */
export function JobGlance({ job, brief, sections, comparedWith }: { job: JobPosting; brief: JobBrief; sections: ReadonlySet<string>; comparedWith?: number }) {
  const { hours, contract, requirements, station, workplaces } = brief;
  const { career, careerOtherwise, education } = requirements;
  // Work24 has all of a posting; the others are summaries, so the original may tell more.
  const blank = job.sourceType === "WORK24" ? "공고에 없음" : "원문에서 확인";
  const link = (id: string) => (sections.has(id) ? `#${id}` : undefined);
  const summary = hours && (hoursSummary(hours) ?? hours.text);
  const place = job.workRegion ? getJobLocationSummary(job.workRegion) : null;
  const careerNote = brief.takesGraduating ? "졸업예정자도 지원할 수 있어요"
    : requirements.positions.length > 1 ? "자리마다 조건이 달라요"
    : education != null && !education.endsWith("무관") ? education
    : career == null || careerOtherwise != null ? education
    : career.isPreferred ? "필수는 아니에요"
    : career.kind === "anyone" ? "신입도 지원할 수 있어요" : education;

  const { pay, payText } = brief;
  const tiles = [
    { isBlank: pay == null && payText == null, node: <PayTile key="pay" brief={brief} blank={blank} comparedWith={comparedWith} /> },
    {
      isBlank: !summary,
      node: (
        <Tile key="hours" className={styles.hoursTile} icon={Clock3} label="근무" href={link("hours")} value={summary} blank={blank}
          note={hours && summary !== weekFacts(hours).join(" · ") ? weekFacts(hours).join(" · ") : null}
          caution={hours?.otherwise && saidInText(hours.otherwise)}>
          {hours != null && hours.shifts.length > 0 && <span className={styles.stripSlot}><ShiftStrip shifts={hours.shifts} /></span>}
        </Tile>
      ),
    },
  ];
  // Two large blanks would push the answers there are off the first screen.
  const isBare = tiles.every(({ isBlank }) => isBlank);
  const first = tiles.map(({ node }) => node);

  return (
    <dl className={styles.glance} aria-label="한눈에 보기" data-bare={isBare}>
      {!isBare && first}
      <Tile icon={BadgeCheck} label="경력" href={link("requirements")} value={career && careerLabel(career)} blank={blank} note={careerNote}
        caution={careerOtherwise && saidInText(careerOtherwise)} />
      <Tile icon={FileText} label="고용 형태" href={link("terms")} value={contract?.label} blank={blank} note={contract?.notes.join(" · ")}
        caution={contract?.otherwise && saidInText(contract.otherwise)} />
      <Tile className={styles.placeTile} icon={MapPin} label="근무지" href={link("place")} value={place} blank={blank}
        note={station ? [station.name, station.distance].filter(Boolean).join(" ") : workplaces.length > 1 ? "지역을 골라 지원해요" : null} />
      {isBare && first}
    </dl>
  );
}

function PayTile({ brief, blank, comparedWith }: { brief: JobBrief; blank: string; comparedWith?: number }) {
  const { pay, payText, payConverted, payOtherwise } = brief;
  // The employer's own words tell these too.
  const notes = pay != null && pay.text == null
    ? [pay.bonus && `상여금 ${pay.bonus} 별도`, pay.isNegotiable && "면접 후 달라질 수 있어요", pay.isBeforeTax && "세전"] : [];
  const lines = pay == null ? [] : [[payConverted, ...notes].filter(Boolean).join(" · "), pay.text ?? payExact(pay)].filter(Boolean);
  return (
    <div className={`${styles.tile} ${styles.payTile}`}>
      <dt><Banknote size={16} aria-hidden />{pay ? PAY_PERIOD_LABELS[pay.period] : "급여"}</dt>
      <dd>
        {pay != null ? <strong className={styles.payAmount}><Amount text={payAmount(pay)} /></strong>
          : payText != null ? <strong className={payText.length <= 24 ? styles.payWords : styles.payLongWords}>{payText}</strong>
          : <Blank text={blank} />}
        {lines.map((line) => <span key={line} className={styles.note}>{line}</span>)}
        {payOtherwise != null && <Caution>{saidInText(payOtherwise)}</Caution>}
        {comparedWith != null && <a href="#pay" className={styles.compare}>비슷한 공고 {comparedWith}건과 비교<ArrowDown size={14} aria-hidden /></a>}
      </dd>
    </div>
  );
}

/** `280~320만원` with the numbers standing out from their unit. */
function Amount({ text }: { text: string }) {
  return text.split(/([\d,.]+(?:~[\d,.]+)?)/).map((part, index) => (index % 2 === 1 ? <b key={index}>{part}</b> : part));
}
