import { TERMS_PATH } from "./legal";

// Terms versions, oldest first. A version applies from 00:00 KST on its id date until the next one starts.
// Keep the version ids in sync with the Flutter app and the API server if they record a terms version.
export const TERMS_VERSION_IDS = ["2026-10-29", "2026-12-19", "2026-12-23"] as const;
export type TermsVersionId = (typeof TERMS_VERSION_IDS)[number];

export type TermsVersion = {
  id: TermsVersionId;
  /** Korean date label, e.g. 2026년 12월 19일 */
  effectiveDate: string;
  /** Korean date label of the last day before the next version starts; null for the latest version. */
  lastDate: string | null;
  path: string;
};

type JobClauses = {
  /** 제2조 제4호 */
  definition: string;
  /** 제6조 제1항 service list item */
  service: string;
  /** 제8조 제2항 */
  source: string;
  /** 제8조 제4항 */
  rights: string;
};

export const TERMS_JOB_CLAUSES: Record<TermsVersionId, JobClauses> = {
  "2026-10-29": {
    definition: "‘채용 정보’란 서비스가 고용노동부 고용24로부터 제공받아 안내하는 구인 정보를 말합니다.",
    service: "고용24 채용 정보의 검색과 안내",
    source: "채용 정보는 고용노동부 고용24에서 제공받은 정보이며, 지원은 고용24 또는 구인기관이 안내하는 방법으로 이용자가 직접 합니다. 운영자는 직업소개, 취업 추천, 이력서 전달을 하지 않습니다.",
    rights: "고용24에서 제공받은 채용 정보의 권리는 원 게시자와 고용24에 있으며, 이용자는 이를 무단으로 복제하거나 배포할 수 없습니다.",
  },
  "2026-12-19": {
    definition: "‘채용 정보’란 서비스가 고용노동부 고용24와 재정경제부 잡알리오(공공기관 채용정보)로부터 제공받아 안내하는 구인 정보를 말합니다.",
    service: "고용24·잡알리오 채용 정보의 검색과 안내",
    source: "채용 정보는 고용노동부 고용24와 재정경제부 잡알리오에서 제공받은 정보이며, 지원은 각 공고의 원문 또는 구인기관이 안내하는 방법으로 이용자가 직접 합니다. 운영자는 직업소개, 취업 추천, 이력서 전달을 하지 않습니다.",
    rights: "고용24와 잡알리오에서 제공받은 채용 정보의 권리는 원 게시자와 각 제공처에 있으며, 이용자는 이를 무단으로 복제하거나 배포할 수 없습니다.",
  },
  "2026-12-23": {
    definition: "‘채용 정보’란 서비스가 고용노동부 고용24와 재정경제부 잡알리오(공공기관 채용정보)로부터 제공받거나 병원이 자체 채용 페이지에 공개한 공고를 모아 안내하는 구인 정보를 말합니다.",
    service: "고용24·잡알리오와 병원 채용 페이지 채용 정보의 검색과 안내",
    source: "채용 정보는 고용노동부 고용24와 재정경제부 잡알리오에서 제공받은 정보와 병원이 자체 채용 페이지에 공개한 공고이며, 지원은 각 공고의 원문 또는 구인기관이 안내하는 방법으로 이용자가 직접 합니다. 운영자는 직업소개, 취업 추천, 이력서 전달을 하지 않습니다.",
    rights: "고용24와 잡알리오에서 제공받은 채용 정보의 권리는 원 게시자와 각 제공처에, 병원 채용 페이지에 공개된 공고의 권리는 해당 병원에 있으며, 이용자는 이를 무단으로 복제하거나 배포할 수 없습니다.",
  },
};

export type TermsAmendmentNotice = {
  versionId: TermsVersionId;
  /** Day the notice goes up (YYYY-MM-DD, KST); /terms shows it from 00:00 KST that day until the version takes effect. */
  announcedOn: string;
  reason: string;
  changes: readonly { clause: string; key: keyof JobClauses }[];
};

const JOB_CLAUSE_CHANGES = [
  { clause: "제2조 제4호 (채용 정보의 정의)", key: "definition" },
  { clause: "제6조 제1항 (서비스의 내용)", key: "service" },
  { clause: "제8조 제2항 (채용 정보의 제공처와 지원 방법)", key: "source" },
  { clause: "제8조 제4항 (채용 정보의 권리)", key: "rights" },
] as const;

// 제3조 제2항: announce at least 7 days before the effective date (30 days if unfavourable to users).
export const TERMS_AMENDMENT_NOTICES: readonly TermsAmendmentNotice[] = [
  {
    versionId: "2026-12-19",
    announcedOn: "2026-12-12",
    reason: "공공기관 채용정보를 제공하는 잡알리오의 간호 채용 공고를 함께 안내하게 되어, 채용 정보의 제공처와 지원 방법을 실제에 맞게 고칩니다. 이용자의 권리나 의무를 줄이거나 새로 부담을 지우는 내용은 없습니다.",
    changes: JOB_CLAUSE_CHANGES,
  },
  {
    versionId: "2026-12-23",
    announcedOn: "2026-12-16",
    reason: "병원이 자체 채용 페이지에 공개한 간호 채용 공고를 함께 안내하게 되어, 채용 정보의 제공처와 권리 귀속을 실제에 맞게 고칩니다. 이용자의 권리나 의무를 줄이거나 새로 부담을 지우는 내용은 없습니다.",
    changes: JOB_CLAUSE_CHANGES,
  },
];

const DAY_MS = 86_400_000;

function getStartTime(id: TermsVersionId): number {
  return Date.parse(`${id}T00:00:00+09:00`);
}

function formatKoreanDate(time: number): string {
  // Shift to KST and read the UTC fields so the label does not depend on the server time zone.
  const date = new Date(time + 9 * 60 * 60 * 1_000);
  return `${date.getUTCFullYear()}년 ${date.getUTCMonth() + 1}월 ${date.getUTCDate()}일`;
}

export const TERMS_VERSIONS: readonly TermsVersion[] = TERMS_VERSION_IDS.map((id, index) => {
  const next = TERMS_VERSION_IDS[index + 1];
  return {
    id,
    effectiveDate: formatKoreanDate(getStartTime(id)),
    lastDate: next ? formatKoreanDate(getStartTime(next) - DAY_MS) : null,
    path: `${TERMS_PATH}/${id}`,
  };
});

export function getTermsVersion(id: string): TermsVersion | undefined {
  return TERMS_VERSIONS.find((version) => version.id === id);
}

/** The version that applies at `now`: the latest one that has started. */
export function getTermsVersionInForce(now = new Date()): TermsVersion {
  return TERMS_VERSIONS.findLast((version) => getStartTime(version.id) <= now.getTime()) ?? TERMS_VERSIONS[0];
}

export type AnnouncedTermsAmendment = {
  notice: TermsAmendmentNotice;
  /** The version this one replaces: the one in force now, or an earlier announced version that has not started yet. */
  previous: TermsVersion;
  upcoming: TermsVersion;
  announcedOn: string;
};

/** Amendments announced by `now` that have not taken effect yet, the soonest first. */
export function getAnnouncedTermsAmendments(now = new Date()): AnnouncedTermsAmendment[] {
  return TERMS_AMENDMENT_NOTICES.flatMap((notice) => {
    const index = TERMS_VERSION_IDS.indexOf(notice.versionId);
    const upcoming = TERMS_VERSIONS[index];
    const previous = TERMS_VERSIONS[index - 1];
    const announced = Date.parse(`${notice.announcedOn}T00:00:00+09:00`);
    if (!upcoming || !previous || announced > now.getTime() || getStartTime(upcoming.id) <= now.getTime()) return [];
    return [{ notice, previous, upcoming, announcedOn: formatKoreanDate(announced) }];
  });
}

/** Versions that applied before `version`, newest first. */
export function getPreviousTermsVersions(version: TermsVersion): TermsVersion[] {
  return TERMS_VERSIONS.filter((candidate) => getStartTime(candidate.id) < getStartTime(version.id)).reverse();
}
