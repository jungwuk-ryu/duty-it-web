import { connection } from "next/server";
import { TermsDocument } from "@/src/components/legal/TermsDocument";
import { TermsAmendmentNotice, TermsHistory } from "@/src/components/legal/TermsNotices";
import { getPageMetadata, SITE_ORIGIN } from "@/src/lib/seo";
import { getAnnouncedTermsAmendments, getPreviousTermsVersions, getTermsVersionInForce } from "@/src/lib/terms";

export const metadata = getPageMetadata({
  title: "이용약관 | 듀잇",
  description: "듀잇 서비스의 이용 조건, 행사·채용 정보의 성격, 행사 제보와 권리침해 게시물의 신고·삭제 절차를 안내합니다.",
  url: `${SITE_ORIGIN}/terms`,
});

export default async function TermsPage() {
  // Render per request so a new version applies from 00:00 KST on its effective date without a redeploy.
  await connection();
  const now = new Date();
  const current = getTermsVersionInForce(now);
  const amendments = getAnnouncedTermsAmendments(now);

  return (
    <TermsDocument
      version={current}
      notice={amendments.map((amendment) => (
        <TermsAmendmentNotice key={amendment.upcoming.id} current={current} amendment={amendment} />
      ))}
      footer={<TermsHistory versions={getPreviousTermsVersions(current)} />}
    />
  );
}
