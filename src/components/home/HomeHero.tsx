import { ArrowDown } from "lucide-react";
import Form from "next/form";
import Link from "next/link";
import type { HomeRoster } from "@/src/lib/home";
import styles from "./home.module.css";
import { RosterCard } from "./RosterCard";

export type HomeRole = { href: string; who: string; fact: string };

/** The lists people come for by name. */
const SHORTCUTS = [
  { label: "졸업예정자 채용", href: "/jobs/types/graduating" },
  { label: "상근 채용", href: "/jobs/types/daytime" },
  { label: "간호사 급여", href: "/jobs/stats" },
  { label: "서포터즈", href: "/events/types/supporters" },
  { label: "보수교육", href: "/events/types/continuing-education" },
  { label: "병원 봉사", href: "/volunteers/types/hospital" },
  { label: "주말 봉사", href: "/volunteers/types/weekend" },
];

/** What the site has, three ways in, and the coming weeks. */
export function HomeHero({ sentence, roles, roster }: { sentence: string; roles: HomeRole[]; roster: HomeRoster | null }) {
  return (
    <div className={styles.hero}>
      <div className={styles.intro}>
        <h1>간호사와 간호대학생을 위한 <br />채용, 대외활동, 봉사</h1>
        <p>{sentence}</p>
        {/* Every list searches by `q`. The first button is the one Enter presses. */}
        <Form action="/jobs" prefetch={false} role="search" className={styles.search}>
          <label htmlFor="home-search">무엇을 찾고 있나요?</label>
          <input id="home-search" name="q" type="search" maxLength={50} placeholder="병원, 지역, 활동 이름" autoComplete="off" enterKeyHint="search" />
          <div>
            <button type="submit">채용 찾기</button>
            <button type="submit" formAction="/events">대외활동·행사 찾기</button>
            <button type="submit" formAction="/volunteers">봉사 찾기</button>
          </div>
        </Form>
        <nav aria-label="바로 보기" className={styles.shortcuts}>
          <ul>{SHORTCUTS.map(({ label, href }) => <li key={href}><Link href={href} prefetch={false}>{label}</Link></li>)}</ul>
        </nav>
        <nav aria-label="나에게 맞는 정보" className={styles.roles}>
          {roles.map(({ href, who, fact }) => (
            <a key={href} href={href}><span>{who}</span><strong>{fact}</strong><ArrowDown size={18} aria-hidden /></a>
          ))}
        </nav>
      </div>
      {roster ? <RosterCard roster={roster} /> : (
        <div className={styles.noRoster}>
          <p>행사 일정을 잠시 불러오지 못했어요.</p>
          <Link href="/events" prefetch={false}>대외활동·행사 목록 보기</Link>
        </div>
      )}
    </div>
  );
}
