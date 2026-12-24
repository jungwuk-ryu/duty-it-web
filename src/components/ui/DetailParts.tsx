import { Info, MapPinned, Phone, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { dialable, lacksAreaCode } from "@/src/lib/phone";
import { CopyButton } from "./copy-button";
import { Fold } from "./fold";
import styles from "./detail.module.css";

/** One answer at the top of a page, leading to the part that tells the rest. */
export function Tile({ icon: Icon, label, value, isCounting, note, caution, blank, href, className = "", children }: {
  icon: LucideIcon; label: string; value: ReactNode;
  /** While a deadline draws near. */
  isCounting?: boolean;
  note?: string | null; caution?: string | null;
  /** What stands in for a missing value. */
  blank: string; href?: string; className?: string; children?: ReactNode;
}) {
  return (
    <div className={`${styles.tile} ${className}`}>
      <dt><Icon size={16} aria-hidden />{label}</dt>
      <dd>
        {value ? <strong className={styles.value} data-counting={isCounting}>{href ? <a href={href}>{value}</a> : value}</strong> : <Blank text={blank} />}
        {note && <span className={styles.note}>{note}</span>}
        {children}
        {caution && <Caution>{caution}</Caution>}
      </dd>
    </div>
  );
}

export function Blank({ text }: { text: string }) {
  return <span className={styles.blank}>{text}</span>;
}

/** That the posting's text says something else, or what an answer leaves open. */
export function Caution({ children }: { children: ReactNode }) {
  return <span className={styles.caution}><Info size={15} aria-hidden /><span>{children}</span></span>;
}

/** A part of the page: what it is about in small print, the answer in a sentence, and then the rest. */
export function Section({ id, label, headline, level = 2, children }: {
  id: string; label: string; headline: string;
  /** 3 where the page is told in a panel over another one. */
  level?: 2 | 3;
  children?: ReactNode;
}) {
  const Heading = `h${level}` as const;
  return (
    <section id={id} className={styles.section} aria-labelledby={`${id}-title`}>
      <Heading id={`${id}-title`} className={styles.sectionHeading}><span className={styles.kicker}>{label}</span><span className="sr-only">: </span><span className={styles.headline}>{headline}</span></Heading>
      {children}
    </section>
  );
}

export function LongText({ text, lines = 6 }: { text: string; lines?: number }) {
  return <Fold lines={lines} mayFold={rowsOf(text) > lines + 1}><p className={styles.text}>{text}</p></Fold>;
}

/** About how many rows `text` takes on a phone. */
export function rowsOf(text: string): number {
  return text.split("\n").reduce((rows, line) => rows + Math.max(1, Math.ceil(line.length / 26)), 0);
}

export type Row = [label: string, value: ReactNode, caution?: string | null];

export function Rows({ rows }: { rows: Row[] }) {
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

/** A number to ask at, with a button where a mobile phone can call it. */
export function PhoneLine({ label, phone }: { label: string; phone: string }) {
  const number = lacksAreaCode(phone) ? null : dialable(phone);
  return (
    <p>
      <Phone size={20} aria-hidden />
      <span><span className={styles.contactLabel}>{label}{lacksAreaCode(phone) && " · 지역번호가 없어요"}</span><strong>{phone}</strong></span>
      {number && <a href={`tel:${number}`}>전화하기</a>}
    </p>
  );
}

/** Ways to find an address. `street` is the part of it that maps know. */
export function MapActions({ address, street }: { address: string; street: string }) {
  return (
    <div className={styles.placeActions}>
      <a href={`https://map.naver.com/p/search/${encodeURIComponent(street)}`} target="_blank" rel="noopener noreferrer"><MapPinned size={17} aria-hidden />네이버 지도<span className="sr-only"> (새 탭)</span></a>
      <a href={`https://map.kakao.com/?q=${encodeURIComponent(street)}`} target="_blank" rel="noopener noreferrer"><MapPinned size={17} aria-hidden />카카오맵<span className="sr-only"> (새 탭)</span></a>
      <CopyButton text={address} label="주소 복사" copiedLabel="주소를 복사했어요" variant="outline" className="h-11 gap-2 rounded-xl px-4 font-bold shadow-none" />
    </div>
  );
}
