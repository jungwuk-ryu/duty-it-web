import Link from "next/link";
import { inManwon, LEAST_SAMPLE } from "@/src/lib/job-market";
import type { StatsTable } from "@/src/lib/job-stats";
import styles from "./job-stats.module.css";

/** One table per question, all on the same pay scale. */
export function JobStatsTables({ tables, scale }: { tables: readonly StatsTable[]; scale: { from: number; to: number } | null }) {
  const at = (won: number) => scale ? `${((won - scale.from) / (scale.to - scale.from)) * 100}%` : "0%";
  return (
    <>
      {tables.map(({ id, title, by, rows }) => (
        <section key={id} id={id} aria-labelledby={`${id}-title`} className={styles.section}>
          <h2 id={`${id}-title`}>{title}</h2>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col"><span className="sr-only">{by}</span></th>
                <th scope="col">공고</th>
                {rows[0].newcomers != null && <th scope="col">신규 가능</th>}
                <th scope="col">월급 가운데 값</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ label, href, total, newcomers, pay }) => (
                <tr key={label}>
                  <th scope="row">{href ? <Link href={href} prefetch={false}>{label}</Link> : label}</th>
                  <td>{total.toLocaleString("ko-KR")}</td>
                  {newcomers != null && <td>{newcomers.toLocaleString("ko-KR")}</td>}
                  <td>
                    {pay ? (
                      <div className={styles.pay}>
                        <strong>{inManwon(pay.middle)}</strong>
                        <span className={styles.range}>{inManwon(pay.low).replace("만원", "")}~{inManwon(pay.high)} · {pay.values.length}건</span>
                        {scale && (
                          <span className={styles.track} aria-hidden>
                            <i style={{ left: at(pay.low), right: `calc(100% - ${at(pay.high)})` }} />
                            <b style={{ left: at(pay.middle) }} />
                          </span>
                        )}
                      </div>
                    ) : <span className={styles.few}>표본 {LEAST_SAMPLE}건 미만</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
    </>
  );
}
