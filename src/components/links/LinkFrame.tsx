import Image from "next/image";
import type { ReactNode } from "react";
import { PRIVACY_POLICY_PATH, TERMS_PATH } from "@/src/lib/legal";
import { CONTACT_EMAIL } from "@/src/lib/site-info";
import styles from "./links.module.css";

/**
 * Around a link somebody was sent. Its own links load the next page anew: the site's analytics
 * start there, and would see this address when somebody goes back within the same page.
 */
export function LinkFrame({ children }: { children: ReactNode }) {
  return (
    <div className={styles.frame}>
      <header className={styles.header}>
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- see above */}
        <a href="/" aria-label="듀잇 홈"><Image src="/app-icon-transparent.png" alt="" width={32} height={32} priority />듀잇</a>
      </header>
      {children}
      <footer className={styles.footer}>
        <a href={TERMS_PATH}>이용약관</a>
        <a href={PRIVACY_POLICY_PATH}><strong>개인정보 처리방침</strong></a>
        <a href={`mailto:${CONTACT_EMAIL}`}>문의하기</a>
      </footer>
    </div>
  );
}
