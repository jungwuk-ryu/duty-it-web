"use client";

import { useState } from "react";
import { CopyButton } from "@/src/components/ui/copy-button";
import styles from "@/src/components/ui/detail.module.css";

type Group = { id: string; label: string; questions: string[]; message: string };

/** What the posting leaves out, as questions to copy into a message. */
export function JobQuestions({ groups }: { groups: Group[] }) {
  const [chosen, setChosen] = useState(groups[0].id);
  const group = groups.find(({ id }) => id === chosen) ?? groups[0];

  return (
    <div className={styles.questions}>
      {groups.length > 1 && (
        <div role="group" aria-label="누가 지원하나요" className={styles.segments}>
          {groups.map(({ id, label }) => (
            <button key={id} type="button" aria-pressed={id === group.id} onClick={() => setChosen(id)}>{label}</button>
          ))}
        </div>
      )}
      {groups.map(({ id, questions }) => (
        // Every list stays in the document, so that it can be found and read without scripts.
        <ol key={id} hidden={id !== group.id}>
          {questions.map((question) => <li key={question}>{question}</li>)}
        </ol>
      ))}
      <CopyButton text={group.message} label="질문 복사하기" copiedLabel="문의 글로 복사했어요" variant="outline" className="h-11 gap-2 rounded-xl px-4 font-bold shadow-none" />
    </div>
  );
}
