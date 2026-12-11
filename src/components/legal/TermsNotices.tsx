import Link from "next/link";
import { TERMS_AMENDMENT_NOTICE, TERMS_JOB_CLAUSES, type TermsVersion } from "@/src/lib/terms";
import { termsLinkClassName } from "./TermsDocument";

/** Announces an upcoming version on /terms until it takes effect (이용약관 제3조 제2항). */
export function TermsAmendmentNotice({ current, upcoming }: { current: TermsVersion; upcoming: TermsVersion }) {
  if (upcoming.id !== TERMS_AMENDMENT_NOTICE.versionId) return null;
  const before = TERMS_JOB_CLAUSES[current.id];
  const after = TERMS_JOB_CLAUSES[upcoming.id];

  return (
    <aside aria-labelledby="terms-amendment-title" className="mt-8 rounded-2xl border border-border bg-muted/50 p-5 sm:p-6">
      <h2 id="terms-amendment-title" className="text-lg font-bold">이용약관 개정 안내</h2>
      <p className="mt-1 text-sm text-muted-foreground">공지일: {TERMS_AMENDMENT_NOTICE.announcedOn} · 시행일: {upcoming.effectiveDate}</p>
      <p className="mt-4 leading-7">듀잇 이용약관이 {upcoming.effectiveDate}부터 다음과 같이 바뀝니다. {TERMS_AMENDMENT_NOTICE.reason}</p>
      <p className="mt-2 leading-7">시행일 전까지는 아래의 현행 약관이 적용됩니다. 회원은 개정 약관에 동의하지 않으면 회원 탈퇴를 할 수 있습니다(제3조 제3항).</p>
      <ol className="mt-5 space-y-4">
        {TERMS_AMENDMENT_NOTICE.changes.map(({ clause, key }) => (
          <li key={key} className="rounded-xl border border-border bg-background p-4">
            <p className="font-semibold">{clause}</p>
            <dl className="mt-2 grid gap-x-4 gap-y-1 text-sm leading-6 sm:grid-cols-[3rem_1fr]">
              <dt className="font-semibold text-muted-foreground">현행</dt><dd className="text-muted-foreground">{before[key]}</dd>
              <dt className="font-semibold">개정</dt><dd>{after[key]}</dd>
            </dl>
          </li>
        ))}
      </ol>
      <p className="mt-5"><Link className={termsLinkClassName} href={upcoming.path}>{upcoming.effectiveDate} 시행 개정 약관 전문 보기</Link></p>
    </aside>
  );
}

/** Links to versions that applied before the one shown. */
export function TermsHistory({ versions }: { versions: TermsVersion[] }) {
  if (versions.length === 0) return null;

  return (
    <section aria-labelledby="terms-history-title" className="mt-10 border-t border-border pt-8">
      <h2 id="terms-history-title" className="text-lg font-bold">이전 이용약관</h2>
      <ul className="mt-3 list-disc space-y-2 pl-5 leading-7">
        {versions.map((version) => (
          <li key={version.id}>
            <Link className={termsLinkClassName} href={version.path}>{version.effectiveDate} 시행 약관</Link>
            {version.lastDate && <span className="text-muted-foreground"> ({version.effectiveDate} ~ {version.lastDate})</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}
