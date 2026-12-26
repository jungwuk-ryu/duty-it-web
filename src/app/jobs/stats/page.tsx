import type { Metadata } from "next";
import { cache } from "react";
import { JobStatsTables } from "@/src/components/jobs/JobStats";
import statsStyles from "@/src/components/jobs/job-stats.module.css";
import Breadcrumbs from "@/src/components/ui/Breadcrumbs";
import { Disclosure } from "@/src/components/ui/Disclosure";
import styles from "@/src/components/ui/landing.module.css";
import { getJobMarket } from "@/src/lib/api/job-market";
import { loadShareImage } from "@/src/lib/api/share-card";
import { LEAST_LISTED } from "@/src/lib/landing";
import { inManwon, LEAST_SAMPLE, openJobs, summarizeJobs } from "@/src/lib/job-market";
import { describeStats, getPayScale, getStatsStructuredData, getStatsTables, JOB_STATS_HEADING, JOB_STATS_PATH } from "@/src/lib/job-stats";
import { getBreadcrumbList, getPageMetadata, serializeJsonLd, SITE_ORIGIN, type Breadcrumb } from "@/src/lib/seo";
import { koreanDate } from "@/src/lib/seo-date";

const breadcrumbs: Breadcrumb[] = [{ name: "듀잇", path: "/" }, { name: "간호 채용", path: "/jobs" }, { name: JOB_STATS_HEADING, path: JOB_STATS_PATH }];

const loadStats = cache(async () => {
  const market = await getJobMarket();
  const jobs = openJobs(market);
  return { jobs, readAt: market.readAt, summary: summarizeJobs(jobs) };
});

export async function generateMetadata(): Promise<Metadata> {
  const { summary } = await loadStats();
  const { pay, total } = summary;
  return getPageMetadata({
    title: "간호사 월급·근무 형태·지역별 채용 공고 통계 | 듀잇",
    description: `모집 중인 간호 채용 공고 ${total.toLocaleString("ko-KR")}건을 지역, 근무 형태, 기관 유형, 신규·경력별로 비교했어요.${pay ? ` 월급 시작 금액의 가운데 값은 ${inManwon(pay.middle)}이에요.` : ""} 집계 기준과 표본 수도 함께 적었어요.`,
    url: `${SITE_ORIGIN}${JOB_STATS_PATH}`, index: total >= LEAST_LISTED, image: await loadShareImage(JOB_STATS_PATH),
  });
}

export default async function JobStatsPage() {
  const { jobs, readAt, summary } = await loadStats();
  const tables = getStatsTables(jobs);
  const { total, pay, careerKnown, newcomers, shiftKnown, nights } = summary;
  const share = (part: number, whole: number) => whole > 0 ? `${Math.round((part / whole) * 100)}%` : null;
  const figures = [
    ["월급 가운데 값", pay && inManwon(pay.middle)],
    ["신규 지원 가능", share(newcomers, careerKnown)],
    ["밤 근무 있음", share(nights, shiftKnown)],
  ].filter(([, value]) => value != null);
  return (
    <div className={styles.page}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(getStatsStructuredData(summary, readAt, describeStats(jobs, summary, readAt).join(" "))) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(getBreadcrumbList(breadcrumbs)) }} />
      <Breadcrumbs items={breadcrumbs} />
      <header className={styles.header}>
        <h1>{JOB_STATS_HEADING}</h1>
        <p className={styles.intro}>{koreanDate(readAt)} 기준 모집 중인 공고 {total.toLocaleString("ko-KR")}건</p>
      </header>
      {figures.length > 0 && <dl className={statsStyles.figures}>{figures.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>}
      <JobStatsTables tables={tables} scale={getPayScale(tables)} />
      <div className={statsStyles.method}>
        <Disclosure title="집계 방법">
          <ul>
            <li>고용24·잡알리오·병원 채용 페이지에서 모집 중인 공고만 셌어요. 전체 간호사 채용을 대표하지는 않아요.</li>
            <li>비율은 그 조건을 적은 공고만 놓고 계산했어요.</li>
            <li>월급은 공고에 적힌 가장 낮은 금액이에요. 연봉은 12로 나눴고, 시급·일급·시간제 공고와 금액이 엇갈리는 공고는 뺐어요.</li>
            <li>범위는 가운데 절반이 들어가는 구간이에요. 금액을 적은 공고가 {LEAST_SAMPLE}건보다 적으면 표시하지 않아요.</li>
            <li>수당·상여금 포함 여부는 공고마다 달라요.</li>
            <li>여러 지역·근무 형태로 뽑는 공고는 각각 셌고, 근무 형태별 월급에서는 뺐어요.</li>
          </ul>
        </Disclosure>
      </div>
    </div>
  );
}
