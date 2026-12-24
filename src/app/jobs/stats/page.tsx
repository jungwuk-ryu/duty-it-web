import type { Metadata } from "next";
import { cache } from "react";
import { JobStatsTables } from "@/src/components/jobs/JobStats";
import statsStyles from "@/src/components/jobs/job-stats.module.css";
import Breadcrumbs from "@/src/components/ui/Breadcrumbs";
import styles from "@/src/components/ui/landing.module.css";
import { getJobMarket } from "@/src/lib/api/job-market";
import { loadShareImage } from "@/src/lib/api/share-card";
import { LEAST_LISTED } from "@/src/lib/landing";
import { inManwon, LEAST_SAMPLE, openJobs, summarizeJobs } from "@/src/lib/job-market";
import { describeStats, getPayScale, getStatsStructuredData, getStatsTables, JOB_STATS_HEADING, JOB_STATS_PATH } from "@/src/lib/job-stats";
import { getBreadcrumbList, getPageMetadata, serializeJsonLd, SITE_ORIGIN, type Breadcrumb } from "@/src/lib/seo";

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
  const sentences = describeStats(jobs, summary, readAt);
  return (
    <div className={styles.page}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(getStatsStructuredData(summary, readAt, sentences.join(" "))) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(getBreadcrumbList(breadcrumbs)) }} />
      <Breadcrumbs items={breadcrumbs} />
      <header className={styles.header}>
        <h1>{JOB_STATS_HEADING}</h1>
        <p className={styles.answer}>{sentences.join(" ")}</p>
      </header>
      <JobStatsTables tables={tables} scale={getPayScale(tables)} />
      <section aria-labelledby="method-title" className={statsStyles.method}>
        <h2 id="method-title">이렇게 셌어요</h2>
        <ul>
          <li>고용24, 잡알리오, 병원 채용 페이지에서 듀잇이 모은 공고 가운데 지금 모집 중인 것만 셌어요. 우리나라 전체 간호사 채용을 대표하는 수치는 아니에요.</li>
          <li>월급 시작 금액은 공고에 적힌 월급의 가장 낮은 금액이에요. 연봉은 12로 나눴고, 시급·일급과 시간제 공고, 금액이 서로 다르게 적힌 공고는 뺐어요.</li>
          <li>가운데 값은 금액을 순서대로 늘어놓았을 때 한가운데 있는 값이고, 옆의 범위는 가운데 절반이 들어가는 구간이에요. 금액을 적은 공고가 {LEAST_SAMPLE}건보다 적으면 적지 않아요.</li>
          <li>수당과 상여금을 넣었는지는 공고마다 달라서 실제로 받는 금액과 차이가 날 수 있어요. 지원하기 전에 꼭 확인해 주세요.</li>
          <li>여러 지역이나 여러 근무 형태로 함께 뽑는 공고는 지역과 근무 형태마다 한 번씩 셌어요. 다만 근무 형태별 월급에서는 어느 자리의 금액인지 알 수 없어서 뺐어요.</li>
        </ul>
      </section>
    </div>
  );
}
