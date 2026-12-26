import { inManwon, type PayComparison as Comparison } from "@/src/lib/job-market";
import styles from "./pay-comparison.module.css";

/**
 * Where this posting's pay stands among open ones of its kind: a dot for each, the
 * middle one, and this one. The words claim no more than the postings do.
 */
export function PayComparison({ comparison }: { comparison: Comparison }) {
  const { own, middle, low, high, values, scope } = comparison;
  // One outlier must not squeeze the rest into a corner.
  const from = Math.min(own, values[Math.floor(values.length * 0.03)]);
  const to = Math.max(own, values[Math.ceil(values.length * 0.97) - 1]);
  const percent = (amount: number) => `${(to === from ? 0.5 : Math.min(1, Math.max(0, (amount - from) / (to - from)))) * 100}%`;

  return (
    <section id="pay" className={styles.section} aria-labelledby="pay-title">
      <h2 id="pay-title">급여 비교</h2>
      <div className={styles.plot} aria-hidden>
        <span className={styles.band} style={{ left: percent(low), right: `calc(100% - ${percent(high)})` }} />
        {values.map((amount, index) => <i key={index} style={{ left: percent(amount) }} />)}
        <span className={styles.middle} style={{ left: percent(middle) }} />
        <span className={styles.own} style={{ left: percent(own) }} />
      </div>
      <dl className={styles.legend}>
        <div data-own><dt>이 공고</dt><dd>월 {inManwon(own)}</dd></div>
        <div data-middle><dt>가운데 값</dt><dd>월 {inManwon(middle)}</dd></div>
        <div data-band><dt>가운데 절반</dt><dd>월 {inManwon(low).replace("만원", "")}~{inManwon(high)}</dd></div>
      </dl>
      <p className={styles.method}>{scope} 공고 {values.length}건의 시작 금액과 비교했어요. 연봉은 12로 나눴고, 수당·상여금은 공고마다 달라요.</p>
    </section>
  );
}
