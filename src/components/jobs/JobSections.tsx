import { Baby, BedDouble, BusFront, CarFront, Check, ExternalLink, Footprints, GraduationCap, HeartPulse, Mail, MapPinned, Monitor, Phone, Printer, Quote, TrainFront, Utensils, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { CopyButton } from "@/src/components/ui/copy-button";
import { Fold } from "@/src/components/ui/fold";
import { streetAddress } from "@/src/lib/job-brief/address";
import { applicationHeadline, hasApplication } from "@/src/lib/job-brief/application";
import type { JobBrief } from "@/src/lib/job-brief/brief";
import type { JobChecks } from "@/src/lib/job-brief/checks";
import type { JobDuties, JobLine } from "@/src/lib/job-brief/duties";
import { homepage, employeeCount } from "@/src/lib/job-brief/employer";
import { FACILITY_LABELS } from "@/src/lib/job-brief/facility";
import { byParticle } from "@/src/lib/job-brief/particle";
import { hasRequirements, requirementsHeadline } from "@/src/lib/job-brief/requirements";
import { saidInText, textBlock } from "@/src/lib/job-brief/text";
import { hasWelfare, welfareHeadline } from "@/src/lib/job-brief/welfare";
import { hoursHeadline, type JobWorkHours } from "@/src/lib/job-brief/work-hours";
import { getJobContact, getQuestionMessage, mixesOccupations } from "@/src/lib/job-detail";
import { getJobLocationSummary } from "@/src/lib/job-list-summary";
import { dialable, lacksAreaCode } from "@/src/lib/phone";
import type { JobPosting } from "@/src/lib/schemas/job";
import { DocumentChecklist } from "./DocumentChecklist";
import { Caution } from "./JobGlance";
import { JobQuestions } from "./JobQuestions";
import { ShiftTimeline } from "./ShiftTimeline";
import styles from "./job-detail.module.css";

export type JobSection = { id: string; label: string; node: ReactNode };

/** The parts a posting has something to say in, in reading order. */
export function getJobSections(job: JobPosting, brief: JobBrief, checks: JobChecks): JobSection[] {
  const { hours, duties, requirements, welfare, address, workplaces, closing } = brief;
  const contact = getJobContact(job, brief);
  const asks = !closing.isClosed && (checks.questions.newcomers.length > 0 || checks.questions.experienced.length > 0);
  const sections: (JobSection | false)[] = [
    hours != null && { id: "hours", label: "근무 시간", node: <HoursSection hours={hours} /> },
    duties != null && { id: "duties", label: "하는 일", node: <DutiesSection duties={duties} /> },
    hasRequirements(requirements) && { id: "requirements", label: "지원 자격", node: <RequirementsSection job={job} brief={brief} /> },
    hasWelfare(welfare) && { id: "terms", label: "복지·처우", node: <TermsSection brief={brief} /> },
    workplaces.length > 0 ? { id: "place", label: "위치", node: <PlacesSection places={workplaces} /> }
      // A province alone is told in full by its tile.
      : address.includes(" ") && { id: "place", label: "위치", node: <PlaceSection brief={brief} /> },
    (hasApplication(brief.application) || brief.note != null) && { id: "apply", label: "지원 방법", node: <ApplicationSection job={job} brief={brief} /> },
    (checks.mentions.length > 0 || asks || contact.phone != null) && { id: "ask", label: "지원 전 확인", node: <AskSection job={job} brief={brief} checks={checks} asks={asks} /> },
    hasCompany(job) && { id: "company", label: "기관 정보", node: <CompanySection job={job} brief={brief} /> },
  ];
  return sections.filter((section) => section !== false);
}

/** A part of the page: what it is about in small print, the answer in a sentence, and then the rest. */
function Section({ id, label, headline, children }: { id: string; label: string; headline: string; children?: ReactNode }) {
  return (
    <section id={id} className={styles.section} aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}><span className={styles.kicker}>{label}</span><span className="sr-only">: </span><span className={styles.headline}>{headline}</span></h2>
      {children}
    </section>
  );
}

function LongText({ text, lines = 6 }: { text: string; lines?: number }) {
  return <Fold lines={lines} mayFold={rowsOf(text) > lines + 1}><p className={styles.text}>{text}</p></Fold>;
}

/** About how many rows `text` takes on a phone. */
function rowsOf(text: string): number {
  return text.split("\n").reduce((rows, line) => rows + Math.max(1, Math.ceil(line.length / 26)), 0);
}

function HoursSection({ hours }: { hours: JobWorkHours }) {
  const { shifts, text, otherwise, isUnclear } = hours;
  const headline = hoursHeadline(hours);
  const isOnlyWeek = shifts.length === 0 && hours.patterns.length === 0 && text == null;
  const counts = [
    // The headline says these when there is no more to tell.
    !isOnlyWeek && hours.daysPerWeek != null && ["근무일", `주 ${hours.daysPerWeek}일`],
    !isOnlyWeek && hours.hoursPerWeek != null && ["평균 근무", `주 ${hours.hoursPerWeek}시간`],
    hours.monthlyOffs != null && ["한 달 오프", `${hours.monthlyOffs}개`],
    hours.monthlyNights != null && ["한 달 나이트", `${hours.monthlyNights}개`],
  ].filter((count): count is string[] => count !== false);
  return (
    <Section id="hours" label="근무 시간" headline={headline}>
      {otherwise != null && <Caution>{saidInText(otherwise)}</Caution>}
      {(shifts.length > 0 || counts.length > 0) && (
        <div className={styles.box}>
          {shifts.length > 0 && <ShiftTimeline shifts={shifts} />}
          {counts.length > 0 && (
            <dl className={styles.counts}>
              {counts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
            </dl>
          )}
        </div>
      )}
      {text != null && (isUnclear
        ? <p className={styles.text}>{otherwise == null ? "공고에는" : "등록된 근무 시간에는"} {text}만 적혀 있어요. 실제 근무 시간은 지원하기 전에 확인해 보세요.</p>
        : <LongText text={text} lines={6} />)}
    </Section>
  );
}

function DutiesSection({ duties: { department, lines } }: { duties: JobDuties }) {
  const headline = department == null ? "이런 일을 해요"
    // "내과전담", "외과 PA"
    : /(?:전담|PA)$/.test(department) ? `${department}${department.endsWith("PA") ? "로" : byParticle(department)} 일해요`
    : `${department}에서 일해요`;
  const rows = lines.reduce((sum, line) => sum + rowsOf(line.text), 0);
  return (
    <Section id="duties" label="하는 일" headline={headline}>
      {lines.length > 0 && <Fold lines={12} mayFold={rows > 13} className={styles.duties}>{groupLines(lines)}</Fold>}
    </Section>
  );
}

/** The employer's own headings and lists, as lists. */
function groupLines(lines: readonly JobLine[]): ReactNode[] {
  const groups: ReactNode[] = [];
  for (let index = 0; index < lines.length;) {
    const line = lines[index];
    if (line.kind !== "item") {
      groups.push(<p key={index} className={line.kind === "heading" ? styles.lineHeading : undefined}><LineText line={line} /></p>);
      index++;
      continue;
    }
    const isNumbered = line.number != null;
    const items = [];
    const first = index;
    for (; index < lines.length && lines[index].kind === "item" && (lines[index].number != null) === isNumbered; index++) {
      items.push(<li key={index} value={lines[index].number ?? undefined}><LineText line={lines[index]} /></li>);
    }
    groups.push(isNumbered ? <ol key={first}>{items}</ol> : <ul key={first}>{items}</ul>);
  }
  return groups;
}

function LineText({ line }: { line: JobLine }) {
  return <>{line.label != null && <strong>{line.label} </strong>}{line.text}</>;
}

function RequirementsSection({ job, brief: { requirements } }: { job: JobPosting; brief: JobBrief }) {
  const { required, requiredText, preferred, preferredText, careerOtherwise } = requirements;
  return (
    <Section id="requirements" label="지원 자격" headline={requirementsHeadline(requirements)}>
      {careerOtherwise != null && <Caution>{saidInText(careerOtherwise)}</Caution>}
      {mixesOccupations(job) && <Caution>여러 직종을 함께 뽑는 공고예요. 간호직에 해당하는 조건인지 원문에서 확인해 보세요.</Caution>}
      {(required.length > 0 || requiredText != null) && (
        <div className={styles.block}>
          <h3>꼭 필요해요</h3>
          {required.length > 0 && <ul className={styles.needs}>{required.map((need) => <li key={need}><Check size={19} strokeWidth={2.6} aria-hidden />{need}</li>)}</ul>}
          {requiredText != null && <LongText text={requiredText} lines={8} />}
        </div>
      )}
      {(preferred.length > 0 || preferredText != null) && (
        <div className={styles.block}>
          <h3>있으면 좋아요</h3>
          {preferred.length > 0 && <Chips items={preferred} />}
          {preferredText != null && <LongText text={preferredText} />}
        </div>
      )}
    </Section>
  );
}

function Chips({ items, iconOf }: { items: readonly string[]; iconOf?: (item: string) => LucideIcon | null }) {
  return (
    <ul className={styles.chips}>
      {items.map((item) => {
        const Icon = iconOf?.(item);
        return <li key={item}>{Icon && <Icon size={16} aria-hidden />}{item}</li>;
      })}
    </ul>
  );
}

function perkIcon(perk: string): LucideIcon | null {
  if (/기숙사|숙소|사택/.test(perk)) return BedDouble;
  if (/통근|셔틀/.test(perk)) return BusFront;
  if (/교육|연수/.test(perk)) return GraduationCap;
  if (/식당|식사|중식|석식|야식|식대|카페/.test(perk)) return Utensils;
  if (/자녀|학자금|어린이집|육아|출산/.test(perk)) return Baby;
  if (/주차|차량/.test(perk)) return CarFront;
  if (/검진|의료비|진료비/.test(perk)) return HeartPulse;
  return null;
}

function TermsSection({ brief: { welfare, contract } }: { brief: JobBrief }) {
  const { perks, insurance, retirement, accessibility, text } = welfare;
  return (
    <Section id="terms" label="복지·처우" headline={welfareHeadline(welfare)}>
      {perks.length > 0 && <Chips items={perks} iconOf={perkIcon} />}
      {text != null && <LongText text={text} />}
      <Rows rows={[
        ["고용 형태", contract && [contract.label, ...contract.notes].join(" · "), contract?.otherwise && saidInText(contract.otherwise)],
        ["보험", insurance],
        ["퇴직", retirement],
        ["편의시설", accessibility.join(" · ")],
      ]} />
    </Section>
  );
}

type Row = [label: string, value: ReactNode, caution?: string | null];

function Rows({ rows }: { rows: Row[] }) {
  const told = rows.filter(([, value]) => value);
  if (told.length === 0) return null;
  return (
    <dl className={styles.rows}>
      {told.map(([label, value, caution]) => (
        <div key={label}><dt>{label}</dt><dd>{value}{caution && <Caution>{caution}</Caution>}</dd></div>
      ))}
    </dl>
  );
}

function PlaceSection({ brief: { address, station } }: { brief: JobBrief }) {
  const region = getJobLocationSummary(address);
  const street = streetAddress(address);
  return (
    <Section id="place" label="위치" headline={station?.distance ? `${station.name}에서 ${station.distance} 거리예요` : `${region}에 있어요`}>
      <address className={styles.address}>{address}</address>
      {station != null && (
        <p className={styles.station}><TrainFront size={18} aria-hidden />{station.line} {[station.name, station.exit].filter(Boolean).join(" ")}{station.distance && `에서 ${station.distance}`}</p>
      )}
      <div className={styles.placeActions}>
        <a href={`https://map.naver.com/p/search/${encodeURIComponent(street)}`} target="_blank" rel="noopener noreferrer"><MapPinned size={17} aria-hidden />네이버 지도<span className="sr-only"> (새 탭)</span></a>
        <a href={`https://map.kakao.com/?q=${encodeURIComponent(street)}`} target="_blank" rel="noopener noreferrer"><MapPinned size={17} aria-hidden />카카오맵<span className="sr-only"> (새 탭)</span></a>
        <CopyButton text={address} label="주소 복사" copiedLabel="주소를 복사했어요" variant="outline" className="h-11 gap-2 rounded-xl px-4 font-bold shadow-none" />
      </div>
    </Section>
  );
}

function PlacesSection({ places }: { places: string[] }) {
  return <Section id="place" label="위치" headline="근무 지역이 여러 곳이에요"><Chips items={places} /></Section>;
}

const CHANNEL_ICONS: Record<string, LucideIcon> = {
  "고용24": Monitor, "채용 홈페이지": Monitor, "이메일": Mail, "팩스": Printer, "우편": Mail, "방문": Footprints,
};

function ApplicationSection({ job, brief: { application, note, closing } }: { job: JobPosting; brief: JobBrief }) {
  const { channels, how, steps, stepsText, documents, documentsText } = application;
  return (
    <Section id="apply" label="지원 방법" headline={closing.isClosed ? "모집이 끝난 공고예요" : applicationHeadline(application)}>
      {channels.length > 1 && <Chips items={channels} iconOf={(channel) => CHANNEL_ICONS[channel] ?? null} />}
      {how != null && <LongText text={how} />}
      {(steps.length > 0 || stepsText != null) && (
        <div className={styles.block}>
          <h3>{steps.length === 1 ? "전형 방법" : "전형 순서"}</h3>
          {steps.length > 1 ? (
            <ol className={styles.steps}>{steps.map((step, index) => <li key={`${index}-${step}`}><span aria-hidden>{index + 1}</span>{step}</li>)}</ol>
          ) : steps.length === 1 && <p className={styles.oneStep}>{steps[0]}</p>}
          {stepsText != null && <LongText text={stepsText} />}
        </div>
      )}
      {(documents.length > 0 || documentsText != null) && (
        <div className={styles.block}>
          <h3>준비할 서류</h3>
          {documents.length > 0 && (closing.isClosed ? <Chips items={documents} /> : <DocumentChecklist jobId={job.id} documents={documents} />)}
          {documentsText != null && <LongText text={documentsText} />}
        </div>
      )}
      {note != null && <div className={styles.block}><h3>기관이 덧붙인 말</h3><LongText text={note} /></div>}
    </Section>
  );
}

function AskSection({ job, brief, checks: { mentions, questions }, asks }: { job: JobPosting; brief: JobBrief; checks: JobChecks; asks: boolean }) {
  const { phone, owner, fax } = getJobContact(job, brief);
  const number = phone && !lacksAreaCode(phone) ? dialable(phone) : null;
  const groups = [
    { id: "newcomers", label: "신규·예비 간호사", questions: questions.newcomers },
    { id: "experienced", label: "경력 간호사", questions: questions.experienced },
  ].filter((group) => group.questions.length > 0).map((group) => ({ ...group, message: getQuestionMessage(job, group.questions) }));
  return (
    <Section id="ask" label="지원 전 확인" headline={!asks ? "이런 내용이 적혀 있어요" : mentions.length > 0 ? "읽어 두고, 빠진 건 물어보세요" : "공고에 없는 내용은 물어보세요"}>
      {mentions.length > 0 && (
        <div className={styles.block}>
          <h3>공고에 이렇게 적혀 있어요</h3>
          <dl className={styles.mentions}>
            {mentions.map(({ label, quote }) => <div key={label}><dt>{label}</dt><dd><Quote size={13} aria-hidden /><q>{quote}</q></dd></div>)}
          </dl>
        </div>
      )}
      {asks && (
        <div className={styles.block}>
          <h3>공고에서 찾지 못한 내용이에요</h3>
          <JobQuestions groups={groups} />
        </div>
      )}
      {(phone != null || fax != null) && (
        <div className={styles.contact}>
          {phone != null && (
            <p>
              <Phone size={20} aria-hidden />
              <span><span className={styles.contactLabel}>{owner ?? "문의 전화"}{lacksAreaCode(phone) && " · 지역번호가 없어요"}</span><strong>{phone}</strong></span>
              {number != null && <a href={`tel:${number}`}>전화하기</a>}
            </p>
          )}
          {fax != null && <p><Printer size={20} aria-hidden /><span><span className={styles.contactLabel}>팩스</span><strong>{fax}</strong></span></p>}
        </div>
      )}
    </Section>
  );
}

function hasCompany({ company }: JobPosting): boolean {
  return [company.indTpCdNm, company.busiCont, homepage(company.homePg)?.url].some(Boolean) || employeeCount(company) != null;
}

function CompanySection({ job, brief }: { job: JobPosting; brief: JobBrief }) {
  const { company } = job;
  const site = homepage(company.homePg);
  const employees = employeeCount(company);
  const about = textBlock(company.busiCont);
  return (
    <Section id="company" label="기관 정보" headline={company.corpNm || "채용 기관"}>
      <Rows rows={[
        ["기관 유형", brief.facility === "OTHER" ? null : FACILITY_LABELS[brief.facility]],
        ["업종", company.indTpCdNm],
        ["직원", employees == null ? null : `${employees.toLocaleString("ko-KR")}명`],
        ["하는 일", about && about.length <= 120 ? about : null],
        ["홈페이지", site && <a href={site.url} target="_blank" rel="noopener noreferrer nofollow">{site.label}<ExternalLink size={14} aria-hidden /><span className="sr-only"> (새 탭)</span></a>],
      ]} />
      {about && about.length > 120 && <LongText text={about} />}
    </Section>
  );
}

