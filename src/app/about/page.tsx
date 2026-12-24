import Link from "next/link";
import { loadShareImage } from "@/src/lib/api/share-card";
import { FEEDS } from "@/src/lib/feed";
import { getPageMetadata, serializeJsonLd, SITE_ORIGIN } from "@/src/lib/seo";
import { CONTACT_EMAIL, getAboutStructuredData, INFORMATION_POLICIES, OFFICIAL_APP_LINKS, SERVICE_FAQS, SERVICE_OVERVIEW, SITE_INTRO } from "@/src/lib/site-info";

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
      <nav aria-label="현재 위치" className="mb-8 flex gap-2 text-sm text-muted-foreground">
        <Link href="/" className="hover:text-foreground">듀잇 홈</Link><span aria-hidden>/</span><span aria-current="page">듀잇 소개</span>
      </nav>
      <header>
        <p className="mb-3 text-sm font-semibold text-brand">듀잇 소개</p>
        <h1 className="text-3xl font-bold leading-tight tracking-tight sm:text-4xl">듀잇은 어떤 서비스인가요?</h1>
        <p className="mt-6 text-lg leading-8 text-foreground">{SITE_INTRO}</p>
        <p className="mt-3 leading-7 text-muted-foreground">여러 곳에 흩어진 기회를 찾고, 관심 있는 정보를 북마크로 모아보세요.</p>
        <dl className="mt-6 space-y-3 rounded-xl bg-muted/60 p-5 text-sm leading-6">
          {SERVICE_OVERVIEW.map(({ label, text }) => (
            <div key={label} className="grid gap-1 sm:grid-cols-[6rem_1fr] sm:gap-4">
              <dt className="font-semibold">{label}</dt>
              <dd className="text-muted-foreground">{text}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-6 flex flex-wrap gap-x-6 gap-y-3">
          <Link href="/jobs" className={linkClassName}>간호사 채용 공고 보기</Link>
          <Link href="/events" className={linkClassName}>간호 대외활동·행사 보기</Link>
          <Link href="/volunteers" className={linkClassName}>병원·보건 봉사활동 보기</Link>
          <Link href="/jobs/stats" className={linkClassName}>간호사 채용 공고 통계 보기</Link>
        </div>
      </header>

      <section aria-labelledby="information-sources" className="mt-12 border-t border-border pt-9">
        <h2 id="information-sources" className="text-xl font-bold">어떤 정보를 제공하나요?</h2>
        <dl className="mt-6 divide-y divide-border">
          {INFORMATION_POLICIES.map(({ label, text }) => (
            <div key={label} className="grid gap-2 py-5 first:pt-0 sm:grid-cols-[8rem_1fr] sm:gap-6">
              <dt className="font-semibold">{label}</dt>
              <dd className="leading-7 text-muted-foreground">{text}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 rounded-xl bg-muted/60 p-5 text-sm leading-6 text-muted-foreground">듀잇은 행사 주최자가 아니며 참가·환불은 주최 측 정책을 따릅니다. 행사와 채용, 봉사 정보는 변경될 수 있으니 신청·지원 전에 원문을 확인해 주세요.</p>
      </section>

      <section id="faq" aria-labelledby="faq-title" className="mt-12 border-t border-border pt-9">
        <h2 id="faq-title" className="text-xl font-bold">이용할 때 궁금한 점</h2>
        <div className="mt-6 space-y-8">
          {SERVICE_FAQS.map(({ id, question, answer, href, linkLabel }) => (
            <section key={id} id={id} aria-labelledby={`${id}-title`} className="scroll-mt-24">
              <h3 id={`${id}-title`} className="font-semibold leading-7">
                <a href={`#${id}`} className="rounded underline decoration-border underline-offset-4 hover:decoration-brand focus-visible:outline-2 focus-visible:outline-brand">{question}</a>
              </h3>
              <p id={`${id}-answer`} className="mt-2 scroll-mt-24 leading-7 text-muted-foreground">{answer}</p>
              <Link href={href} className={`mt-3 inline-block text-sm ${linkClassName}`}>{linkLabel}</Link>
            </section>
          ))}
        </div>
      </section>

      <section aria-labelledby="feeds-title" className="mt-12 border-t border-border pt-9">
        <h2 id="feeds-title" className="text-xl font-bold">새 글을 자동으로 받기</h2>
        <p className="mt-4 leading-7 text-muted-foreground">RSS를 읽는 앱이나 협업 도구에 아래 주소를 넣으면 듀잇에 새로 올라온 글을 받아볼 수 있습니다. 급여와 근무, 일정, 마감일을 함께 담아 최근 50개까지 제공합니다.</p>
        <ul className="mt-5 space-y-3">
          {Object.values(FEEDS).map(({ path, title }) => <li key={path}><a href={path} type="application/rss+xml" className={linkClassName}>{title.replace("듀잇 ", "")} RSS</a></li>)}
        </ul>
      </section>

      <section aria-labelledby="contact-title" className="mt-12 border-t border-border pt-9">
        <h2 id="contact-title" className="text-xl font-bold">앱 다운로드와 문의</h2>
        <ul className="mt-5 space-y-3">
          {OFFICIAL_APP_LINKS.map(({ label, url }) => <li key={url}><a href={url} className={linkClassName}>{label}</a></li>)}
        </ul>
        <p className="mt-6 leading-7 text-muted-foreground">서비스 문의와 정보 수정 요청: <a href={`mailto:${CONTACT_EMAIL}`} className={linkClassName}>{CONTACT_EMAIL}</a></p>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">직업정보제공사업 신고번호: J1205020260001 (서울북부 제2026-1호)</p>
      </section>
    </article>
  );
}
