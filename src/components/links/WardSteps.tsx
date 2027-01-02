import styles from "./links.module.css";

const STEPS = [
  ["근무표에서 내 이름 찾기", "누가 있는지는 들어간 뒤에 보여요."],
  ["확인 기다리기", "병동을 맡은 사람이 확인할 수 있어요."],
  ["내 달력에 근무 채우기", "병동에는 이름과 근무만 보여요."],
];

export default function WardSteps() {
  return (
    <section className={styles.steps}>
      <h2>근무표 한 장으로 내 달력까지</h2>
      <ol>{STEPS.map(([title, text]) => <li key={title}><strong>{title}</strong><span>{text}</span></li>)}</ol>
    </section>
  );
}
