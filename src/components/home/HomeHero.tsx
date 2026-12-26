import { ArrowDown, Search } from "lucide-react";
import Form from "next/form";
import Link from "next/link";
import type { HomeRoster } from "@/src/lib/home";
import styles from "./home.module.css";
import { RosterCard } from "./RosterCard";

export type HomeRole = { href: string; who: string; fact: string };
export type HomeCounts = { jobs: number; events: number; volunteers: number };

/** Every list searches by `q`. The first is where Enter goes. */
const LISTS = [
  { of: "jobs", label: "채용", unit: "건" },
  { of: "events", label: "대외활동", unit: "개", path: "/events" },
  { of: "volunteers", label: "봉사", unit: "개", path: "/volunteers" },
] as const;

/** What the site has, three ways in, and the coming weeks. */
export function HomeHero({ counts, roles, roster }: { counts: HomeCounts; roles: HomeRole[]; roster: HomeRoster | null }) {
  return (
    <div className={styles.hero}>
      <div className={styles.intro}>
        <h1>간호사와 간호대학생을 위한 <br />채용, 대외활동, 봉사</h1>
        <Form action="/jobs" prefetch={false} role="search" className={styles.search}>
          <label>
            <Search size={20} aria-hidden />
            <span className="sr-only">병원, 지역, 활동 이름</span>
            <input name="q" type="search" maxLength={50} placeholder="병원, 지역, 활동 이름" autoComplete="off" enterKeyHint="search" />
          </label>
          <div>
            {LISTS.map((list) => (
              <button key={list.of} type="submit" formAction={"path" in list ? list.path : undefined}>
                {list.label}{counts[list.of] > 0 && <> <span>{counts[list.of].toLocaleString("ko-KR")}</span><span className="sr-only">{list.unit}</span></>}<span className="sr-only">에서 찾기</span>
              </button>
            ))}
          </div>
        </Form>
        <nav aria-label="나에게 맞는 정보" className={styles.roles}>
          {roles.map(({ href, who, fact }) => (
            <a key={href} href={href}><strong>{who}</strong><span>{fact}</span><ArrowDown size={18} aria-hidden /></a>
          ))}
        </nav>
      </div>
      {roster ? <RosterCard roster={roster} /> : (
        <div className={styles.noRoster}>
          <p>행사 일정을 불러오지 못했어요.</p>
          <Link href="/events" prefetch={false}>대외활동·행사 목록 보기</Link>
        </div>
      )}
    </div>
  );
}
