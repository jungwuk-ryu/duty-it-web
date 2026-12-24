import Link from "next/link";
import type { MarketJob } from "@/src/lib/job-market";
import { JOB_REGIONS, jobRegionHref, type JobRegion } from "@/src/lib/job-regions";
import type { VolunteerProgram } from "@/src/lib/schemas/volunteer";
import { getVolunteerRegion, volunteerRegionHref } from "@/src/lib/volunteers";
import styles from "./home.module.css";

/** Where each region stands among the others, a square for each: row, column and width. */
const PLACES: Record<string, [row: number, column: number, width?: number]> = {
  incheon: [1, 1], seoul: [1, 2], gyeonggi: [1, 3], gangwon: [1, 4],
  chungnam: [2, 1], sejong: [2, 2], chungbuk: [2, 3], gyeongbuk: [2, 4],
  jeonbuk: [3, 1], daejeon: [3, 2], daegu: [3, 3], ulsan: [3, 4],
  "gwangju-jeonnam": [4, 1], gyeongnam: [4, 2, 2], busan: [4, 4],
  jeju: [5, 1],
};

type Counted = { region: JobRegion; count: number };

/** Open jobs and volunteering by region. Both maps are in the document, one of them shown. */
export function RegionMap({ jobs, programs }: { jobs: readonly MarketJob[]; programs: readonly VolunteerProgram[] }) {
  const jobCounts = JOB_REGIONS.map((region): Counted => ({ region, count: jobs.filter(({ regions }) => regions.includes(region.slug)).length }));
  const programCounts = JOB_REGIONS.map((region): Counted => ({ region, count: programs.filter((program) => getVolunteerRegion(program)?.slug === region.slug).length }));
  const [first, second] = [...jobCounts].sort((a, b) => b.count - a.count);
  const [most] = [...programCounts].sort((a, b) => b.count - a.count);
  if (first.count === 0 && most.count === 0) return null;
  return (
    <section id="regions" aria-labelledby="regions-title" className={`${styles.section} ${styles.map}`}>
      <div>
        <header className={styles.heading}>
          <h2 id="regions-title"><span>지역</span><span className="sr-only">: </span>우리 동네에서 찾기</h2>
          <p>
            {first.count > 0 && `채용 공고는 ${first.region.label}(${first.count}건)와 ${second.region.label}(${second.count}건)에 가장 많아요. `}
            {most.count > 0 && `봉사활동은 ${most.region.label}에 ${most.count}개로 가장 많아요.`}
          </p>
        </header>
        <fieldset className={styles.toggle}>
          <legend className="sr-only">지도에서 볼 정보</legend>
          <label><input type="radio" name="region-map" value="jobs" defaultChecked /><span>채용 공고</span></label>
          <label><input type="radio" name="region-map" value="volunteers" /><span>봉사활동</span></label>
        </fieldset>
      </div>
      <Tiles of="jobs" name="지역별 간호 채용 공고" counts={jobCounts} href={jobRegionHref} />
      <Tiles of="volunteers" name="지역별 봉사활동" counts={programCounts} href={volunteerRegionHref} />
    </section>
  );
}

function Tiles({ of, name, counts, href }: { of: "jobs" | "volunteers"; name: string; counts: Counted[]; href: (region: JobRegion) => string }) {
  const most = Math.max(1, ...counts.map(({ count }) => count));
  return (
    <ul className={styles.tiles} data-of={of} aria-label={name}>
      {counts.map(({ region, count }) => {
        const [row, column, width = 1] = PLACES[region.slug];
        const style = { gridArea: `${row} / ${column} / auto / span ${width}`, "--tint": `${Math.round(4 + 34 * Math.sqrt(count / most))}%` } as React.CSSProperties;
        return (
          <li key={region.slug} style={style}>
            {count > 0 ? <Link href={href(region)} prefetch={false}><span>{region.label}</span><strong>{count}</strong></Link> : <span><span>{region.label}</span><strong>0</strong></span>}
          </li>
        );
      })}
    </ul>
  );
}
