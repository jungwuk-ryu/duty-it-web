import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Disclosure } from "@/src/components/ui/Disclosure";
import { SERVICE_FAQS } from "@/src/lib/site-info";
import styles from "./home.module.css";

const SHOWN = ["faq-apply-jobs", "faq-volunteer-hours", "faq-own-roster", "faq-browse-without-login"];

export function HomeQuestions() {
  return (
    <section aria-labelledby="questions-title" className={styles.section}>
      <header className={`${styles.heading} ${styles.questions}`}>
        <h2 id="questions-title">자주 묻는 질문</h2>
        <Link href="/about">모두 보기<span className="sr-only">: 자주 묻는 질문</span><ArrowRight size={16} aria-hidden /></Link>
      </header>
      {SHOWN.map((id) => SERVICE_FAQS.find((faq) => faq.id === id)!).map(({ id, question, answer }) => (
        <Disclosure key={id} title={question}>{answer}</Disclosure>
      ))}
    </section>
  );
}
