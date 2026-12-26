import Link from "next/link";
import { Disclosure } from "@/src/components/ui/Disclosure";
import { loadShareImage } from "@/src/lib/api/share-card";
import { FEEDS } from "@/src/lib/feed";
import { getPageMetadata, serializeJsonLd, SITE_ORIGIN } from "@/src/lib/seo";
import { CONTACT_EMAIL, getAboutStructuredData, INFORMATION_POLICIES, OFFICIAL_APP_LINKS, SERVICE_FAQS, SITE_INTRO } from "@/src/lib/site-info";

export const generateMetadata = async () => getPageMetadata({
  title: "듀잇 소개 · 간호 채용·대외활동·봉사 이용 안내 | 듀잇",
  description: "간호사와 간호대학생을 위한 듀잇의 정보 출처와 웹 이용 안내입니다. 채용 공고와 대외활동, 봉사활동을 로그인 없이 찾는 방법, 내 근무표에 맞는 행사 찾기, 북마크와 캘린더 저장, 새 행사 구독을 알아보세요.",
  url: `${SITE_ORIGIN}/about`, image: await loadShareImage("/about"),
});

const linkClassName = "font-semibold text-brand underline decoration-brand/30 underline-offset-4 hover:decoration-brand";

export default function AboutPage() {
  return (
    <article className="mx-auto max-w-3xl break-keep px-5 py-12 sm:px-8 sm:py-16">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(getAboutStructuredData()) }} />
      <header>
        <h1 className="text-3xl font-bold leading-tight tracking-tight sm:text-4xl">듀잇은 어떤 서비스인가요?</h1>
        <p className="mt-5 text-lg leading-8 text-foreground">{SITE_INTRO}</p>
      </header>

      <section aria-labelledby="information-sources" className="mt-12">
        <h2 id="information-sources" className="text-xl font-bold">제공하는 정보</h2>
        <dl className="mt-5 divide-y divide-border">
          {INFORMATION_POLICIES.map(({ label, text }) => (
            <div key={label} className="grid gap-2 py-5 first:pt-0 sm:grid-cols-[8rem_1fr] sm:gap-6">
              <dt className="font-semibold">{label}</dt>
              <dd className="leading-7 text-muted-foreground">{text}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section id="faq" aria-labelledby="faq-title" className="mt-12">
        <h2 id="faq-title" className="mb-4 text-xl font-bold">자주 묻는 질문</h2>
        {SERVICE_FAQS.map(({ id, question, answer, href, linkLabel }) => (
          <Disclosure key={id} id={id} title={question}>
            <p id={`${id}-answer`} className="scroll-mt-40">{answer}</p>
            <Link href={href} className={`mt-2 inline-block text-sm ${linkClassName}`}>{linkLabel}</Link>
          </Disclosure>
        ))}
      </section>

      <section aria-labelledby="feeds-title" className="mt-12">
        <h2 id="feeds-title" className="text-xl font-bold">RSS로 새 글 받기</h2>
        <ul className="mt-4 space-y-3">
          {Object.values(FEEDS).map(({ path, title }) => <li key={path}><a href={path} type="application/rss+xml" className={linkClassName}>{title.replace("듀잇 ", "")} RSS</a></li>)}
        </ul>
      </section>

      <section aria-labelledby="contact-title" className="mt-12">
        <h2 id="contact-title" className="text-xl font-bold">앱 다운로드와 문의</h2>
        <ul className="mt-4 space-y-3">
          {OFFICIAL_APP_LINKS.map(({ label, url }) => <li key={url}><a href={url} className={linkClassName}>{label}</a></li>)}
        </ul>
        <p className="mt-6 leading-7 text-muted-foreground">문의와 정보 수정 요청: <a href={`mailto:${CONTACT_EMAIL}`} className={linkClassName}>{CONTACT_EMAIL}</a></p>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">직업정보제공사업 신고번호: J1205020260001 (서울북부 제2026-1호)</p>
      </section>
    </article>
  );
}
