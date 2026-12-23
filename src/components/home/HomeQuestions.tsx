import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { SERVICE_FAQS } from "@/src/lib/site-info";
import styles from "./home.module.css";

const SHOWN = ["faq-apply-jobs", "faq-volunteer-hours", "faq-own-roster", "faq-browse-without-login"];

export function HomeQuestions() {
  return (
    <section aria-labelledby="questions-title" className={styles.section}>
      <header className={styles.heading}><h2 id="questions-title">자주 묻는 질문</h2></header>
      <dl className={styles.questions}>
        {SHOWN.map((id) => SERVICE_FAQS.find((faq) => faq.id === id)!).map(({ id, question, answer }) => (
          <div key={id}><dt>{question}</dt><dd>{answer}</dd></div>
        ))}
      </dl>
      <p className={styles.all}><Link href="/about">듀잇 소개와 이용 안내 보기<ArrowRight size={16} aria-hidden /></Link></p>
    </section>
  );
}
