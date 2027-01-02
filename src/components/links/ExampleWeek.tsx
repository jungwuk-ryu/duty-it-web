import styles from "./links.module.css";

// Made up, and the same for everyone: an invitation shows no duties of whoever sent it.
const WEEK = [..."월화수목금토일"].map((weekday, index) => {
  const [mine, theirs] = ["DN", "DN", "--", "E-", "ED", "-D", "--"][index];
  return { weekday, mine, theirs, isShared: mine === "-" && theirs === "-" };
});
const TONES: Readonly<Record<string, string>> = { D: "day", E: "evening", N: "night", "-": "off" };

export default function ExampleWeek() {
  return (
    <section className={styles.example} aria-label="친구가 되면 보이는 화면의 예시">
      <div><h2>같이 쉬는 날</h2><span>예시</span></div>
      <table>
        <thead><tr><td />{WEEK.map(({ weekday, isShared }) => <th key={weekday} scope="col" data-shared={isShared || undefined}>{weekday}</th>)}</tr></thead>
        <tbody>
          {(["mine", "theirs"] as const).map((who) => (
            <tr key={who}>
              <th scope="row">{who === "mine" ? "나" : "친구"}</th>
              {WEEK.map(({ weekday, isShared, [who]: duty }) => <td key={weekday}><span className={styles.mark} data-duty={TONES[duty]} data-shared={isShared || undefined}>{duty === "-" ? "오프" : duty}</span></td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
