import styles from "./links.module.css";

/** One notice for every reason: that somebody closed it, or blocked this person, is not for them to learn. */
export function ClosedLink() {
  return (
    <main className={styles.notice}>
      <h1>닫혔거나<br />없는 링크예요</h1>
      <p>링크를 보낸 사람에게 새로 보내 달라고 해 주세요.</p>
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- loads the page anew, as in LinkFrame */}
      <a href="/" className={styles.secondary}>듀잇 홈으로</a>
    </main>
  );
}

export function FailedLink({ isPending, onRetry }: { isPending: boolean; onRetry: () => void }) {
  return (
    <main className={styles.notice}>
      <h1>잠시 불러오지<br />못했어요</h1>
      <p>연결이 잠깐 끊겼어요. 다시 불러와 주세요.</p>
      <button type="button" aria-disabled={isPending} onClick={() => { if (!isPending) onRetry(); }} className={styles.primary}>{isPending ? "불러오는 중…" : "다시 불러오기"}</button>
    </main>
  );
}
