import Image from "next/image";
import Link from "next/link";
import { JOB_INFO_REGISTRATION, PRIVACY_POLICY_PATH, REPORT_PATH, TERMS_PATH } from "@/src/lib/legal";
import styles from "./footer.module.css";

const LISTS: { title: string; href: string; links: [label: string, href: string][] }[] = [
  { title: "간호 채용", href: "/jobs", links: [
    ["신규 간호사", "/jobs/types/newcomers"], ["상근 간호사", "/jobs/types/daytime"], ["이번 주 마감", "/jobs/types/closing-soon"], ["간호사 급여 통계", "/jobs/stats"],
  ] },
  { title: "대외활동·행사", href: "/events", links: [
    ["서포터즈", "/events/types/supporters"], ["공모전", "/events/types/contest"], ["보수교육", "/events/types/continuing-education"], ["학술대회", "/events/types/conference"],
  ] },
  { title: "봉사활동", href: "/volunteers", links: [
    ["병원 봉사", "/volunteers/types/hospital"], ["치매안심센터 봉사", "/volunteers/types/dementia"], ["주말 봉사", "/volunteers/types/weekend"], ["비대면 봉사", "/volunteers/types/online"],
  ] },
];

export default function Footer() {
  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <nav aria-label="둘러보기" className={styles.lists}>
          {LISTS.map(({ title, href, links }) => (
            <div key={href}>
              <p><Link href={href} prefetch={false}>{title}</Link></p>
              <ul>{links.map(([label, to]) => <li key={to}><Link href={to} prefetch={false}>{label}</Link></li>)}</ul>
            </div>
          ))}
        </nav>
        <div className={styles.service}>
          <div className={styles.about}>
            <Link href="/" aria-label="듀잇 홈" className={styles.brand}><Image src="/app-icon-transparent.png" alt="" width={30} height={30} />듀잇</Link>
            <div>
              <p>성장을 포기하지 않는 당신을 응원합니다.</p>
              <p>듀잇은 주최자가 아니며 참가·환불은 주최 측 정책을 따릅니다.</p>
              <p>직업정보제공사업 신고번호: {JOB_INFO_REGISTRATION}</p>
            </div>
          </div>
          <nav aria-label="서비스 안내" className={styles.links}>
            <Link href="/about">듀잇 소개</Link>
            <Link href="https://status.dutyit.net/">서비스 상태</Link>
            <Link href="/submit-event" prefetch={false}>행사 제보하기</Link>
            <a href="mailto:contact@dutyit.net">문의하기</a>
            <Link href={TERMS_PATH}>이용약관</Link>
            <Link href={PRIVACY_POLICY_PATH}><strong>개인정보 처리방침</strong></Link>
            <Link href={REPORT_PATH} prefetch={false}>권리침해 신고</Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}
