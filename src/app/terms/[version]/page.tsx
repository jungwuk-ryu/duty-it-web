import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { TermsDocument, termsLinkClassName } from "@/src/components/legal/TermsDocument";
import { TermsHistory } from "@/src/components/legal/TermsNotices";
import { getPageMetadata, SITE_ORIGIN } from "@/src/lib/seo";
import { getPreviousTermsVersions, getTermsVersion, TERMS_VERSIONS } from "@/src/lib/terms";

type Props = { params: Promise<{ version: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return TERMS_VERSIONS.map(({ id }) => ({ version: id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const version = getTermsVersion((await params).version);
  if (!version) notFound();
  return getPageMetadata({
    title: `이용약관 (${version.effectiveDate} 시행) | 듀잇`,
    description: `${version.effectiveDate}부터 시행되는 듀잇 이용약관 전문입니다.`,
    url: `${SITE_ORIGIN}${version.path}`,
    // /terms is the canonical, indexable page; dated copies are for reference only.
    index: false,
  });
}

// Static page: the wording below must stay true before and after the version takes effect.
export default async function TermsVersionPage({ params }: Props) {
  const version = getTermsVersion((await params).version);
  if (!version) notFound();
  const period = version.lastDate
    ? `${version.effectiveDate}부터 ${version.lastDate}까지 적용되는 이용약관입니다.`
    : `${version.effectiveDate}부터 적용되는 이용약관입니다.`;

  return (
    <TermsDocument
      version={version}
      breadcrumb={`${version.effectiveDate} 시행`}
      notice={
        <p className="mt-6 rounded-xl border border-border bg-muted/50 p-4 text-sm leading-6">
          {period} <Link className={termsLinkClassName} href="/terms">현재 적용 중인 이용약관 보기</Link>
        </p>
      }
      footer={<TermsHistory versions={getPreviousTermsVersions(version)} />}
    />
  );
}
