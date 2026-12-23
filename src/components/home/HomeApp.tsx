import Image from "next/image";
import { AppStoreButton } from "@/src/components/ui/app-store-button";
import { PlayStoreButton } from "@/src/components/ui/play-store-button";
import type { Event } from "@/src/lib/schemas/event";
import { momentOf } from "@/src/lib/event-schedule";
import { OFFICIAL_APP_LINKS } from "@/src/lib/site-info";
import styles from "./home.module.css";

/** What the app does that the web cannot, with the notice it sends the day before a deadline. */
export function HomeApp({ event }: { event: Event | null }) {
  const [appStore, playStore] = OFFICIAL_APP_LINKS;
  const deadline = event && momentOf(event.recruitmentEndAt);
  // Without a time it ends with the day.
  const hour = deadline && Math.trunc((deadline.minute ?? 24 * 60 - 1) / 60);
  return (
    <section id="download" aria-labelledby="download-title" className={`${styles.section} ${styles.app}`}>
      <div>
        <h2 id="download-title">저장해 둔 행사는 <br />앱이 하루 전에 알려 드려요</h2>
        <p>북마크한 행사의 신청 마감과 시작을 하루 전에 알림으로 보내요. 관심 있는 유형과 키워드, 주최를 정해 두면 새 행사도 알려 드려요.</p>
        <div className={styles.stores}>
          <AppStoreButton href={appStore.url} target="_blank" rel="noopener noreferrer" aria-label={`${appStore.label} (새 탭)`} />
          <PlayStoreButton href={playStore.url} target="_blank" rel="noopener noreferrer" aria-label={`${playStore.label} (새 탭)`} />
        </div>
      </div>
      {event && deadline && (
        // The words are the app's own.
        <figure className={styles.notice}>
          <figcaption>마감 하루 전에 이렇게 알려 드려요</figcaption>
          <div>
            <Image src="/app-icon-transparent.png" alt="" width={40} height={40} />
            <p><strong>내일 북마크한 행사의 모집이 마감됩니다.</strong><span>⏰[{event.title}]의 모집이 내일 {hour}시에 마감됩니다. 잊진 않으셨죠?🫨</span></p>
          </div>
        </figure>
      )}
    </section>
  );
}
