import { eventTypeHref, type EventTypeInfo } from "./event-types";
import { SITE_ORIGIN } from "./seo";

// Service facts shared by the visible about page, JSON-LD, and llms.txt.
// Do not add inferred operator identities, refresh schedules, or third-party statistics.
export const SITE_INTRO = "듀잇(DuIt)은 간호사와 간호대학생을 위한 채용 공고, 대외활동·행사, 봉사활동 정보를 모아보는 서비스입니다.";
export const CONTACT_EMAIL = "contact@dutyit.net";
export const ORGANIZATION_ID = `${SITE_ORIGIN}/#organization`;
export const WEBSITE_ID = `${SITE_ORIGIN}/#website`;
export const SERVICE_OVERVIEW = [
  { label: "이용 대상", text: "간호사와 간호대학생" },
  { label: "제공 정보", text: "행사·대외활동 안내와 주최 페이지 링크, 고용24·잡알리오와 병원 채용 페이지의 채용 공고, 1365 자원봉사포털과 VMS의 병원·보건·돌봄 봉사활동" },
  { label: "웹에서 이용", text: "로그인 없이 채용·행사·봉사 탐색, 내 근무표에 맞는 행사 찾기, 캘린더에 일정 저장, 로그인 후 북마크와 새 행사 구독 관리" },
];
export const OFFICIAL_APP_LINKS = [
  { label: "App Store에서 듀잇 다운로드", url: "https://apps.apple.com/kr/app/id6751395152" },
  { label: "Google Play에서 듀잇 다운로드", url: "https://play.google.com/store/apps/details?id=com.dutyit.app" },
];
export const INFORMATION_POLICIES = [
  { label: "행사·대외활동", text: "듀잇은 행사 일정, 신청 기간, 주최자와 주최 페이지 링크를 제공합니다. 참가 자격, 비용, 장소와 일정 변경은 주최 측의 원문에서 확인해 주세요." },
  { label: "채용 공고", text: "듀잇은 고용24와 잡알리오(공공기관 채용정보)에서 제공하는 채용 정보와, 병원이 자체 채용 페이지에 공개한 간호 채용 공고를 안내합니다. 실제 지원 방법과 최신 모집 조건은 공고에 연결된 원문에서 확인해 주세요." },
  { label: "봉사활동", text: "듀잇은 1365 자원봉사포털과 VMS에 올라온 모집 글 가운데 병원·보건·돌봄과 가까운 봉사활동을 안내합니다. 신청 방법과 봉사 시간 인정 기준은 각 포털과 모집 기관의 안내에서 확인해 주세요." },
  { label: "AI 요약", text: "일부 행사와 봉사활동에는 AI가 모집 자료를 바탕으로 정리한 내용이 표시됩니다. 요약에는 오류나 누락이 있을 수 있으므로 신청 전 원문에서 확인해 주세요." },
];
export const SERVICE_FAQS = [
  {
    id: "faq-browse-without-login",
    question: "로그인 없이 듀잇 웹을 이용할 수 있나요?",
    answer: "채용 공고와 행사·대외활동, 봉사활동의 목록, 검색·필터, 상세 정보는 로그인 없이 볼 수 있습니다. 관심 정보를 계정에 북마크하거나 새 행사 구독과 내 알림을 이용하려면 로그인이 필요합니다.",
    href: "/events", linkLabel: "로그인 없이 행사 둘러보기",
  },
  {
    id: "faq-find-events",
    question: "간호대학생 대외활동은 어디에서 찾나요?",
    answer: "듀잇의 대외활동·행사 목록에서 봉사, 서포터즈, 공모전과 학술대회·교육 정보를 찾아볼 수 있습니다. 행사 유형별 페이지에서 모집 중인 활동을 모아 보거나 검색어, 행사 종류와 모집 상태로 활동을 좁히고, 주최 측의 참가 자격을 확인해 주세요.",
    href: "/events", linkLabel: "간호대학생 대외활동 찾기",
  },
  {
    id: "faq-apply-jobs",
    question: "듀잇에서 채용 공고에 바로 지원할 수 있나요?",
    answer: "듀잇에서 채용기관, 근무 조건, 접수 마감과 지원 정보를 확인한 뒤, 공고에 연결된 고용24·잡알리오 또는 병원 채용 페이지 원문으로 이동해 안내된 방법에 따라 지원할 수 있습니다.",
    href: "/jobs", linkLabel: "간호 채용 공고 찾기",
  },
  {
    id: "faq-compare-jobs",
    question: "간호사 채용 공고의 급여와 근무 형태는 어떻게 비교하나요?",
    answer: "채용 공고 목록에서 급여, 근무 시간과 교대 형태, 경력 조건을 카드로 비교할 수 있습니다. 상세 페이지에서는 같은 유형의 공고와 비교한 급여 위치를 볼 수 있고, 채용 공고 통계에서는 지역·근무 형태·기관 유형별 월급 시작 금액의 가운데 값을 표본 수와 함께 확인할 수 있습니다.",
    href: "/jobs/stats", linkLabel: "간호사 채용 공고 통계 보기",
  },
  {
    id: "faq-find-volunteering",
    question: "간호대학생이 할 수 있는 병원 봉사는 어디에서 찾나요?",
    answer: "듀잇의 봉사활동 목록에서 병원, 요양병원·요양원, 보건소, 치매안심센터, 헌혈의집처럼 간호와 가까운 봉사를 지역, 요일, 시간대로 좁혀 찾을 수 있습니다. 학생이 참여할 수 있는지와 활동 기간, 필요한 서류는 모집 글에서 확인해 주세요.",
    href: "/volunteers", linkLabel: "병원·보건 봉사활동 찾기",
  },
  {
    id: "faq-volunteer-hours",
    question: "봉사 시간은 어디에 기록되나요?",
    answer: "듀잇은 봉사활동마다 1365 자원봉사포털과 VMS 가운데 어디에 올라온 모집인지 표시합니다. 표시된 포털에서 신청해 주세요. 1365에서는 봉사 실적을 관리하고 자원봉사 실적확인서를 발급받을 수 있습니다. 인정되는 시간과 학교에 내는 서류의 기준은 모집 기관과 학교에 확인해 주세요.",
    href: "/volunteers", linkLabel: "봉사 시간이 기록되는 활동 찾기",
  },
  {
    id: "faq-own-roster",
    question: "내 근무표에 맞는 행사를 찾을 수 있나요?",
    answer: "홈의 달력에서 ‘내 근무 넣기’를 누르고 날짜마다 데이·이브닝·나이트·상근·오프를 고르면 근무와 겹치지 않는 행사를 골라 보여줍니다. 데이는 7~15시, 이브닝은 14~22시, 나이트는 22시부터 다음 날 8시, 상근은 9~18시로 계산하므로 병원의 실제 교대 시간과 다를 수 있습니다. 근무표는 사용 중인 브라우저에만 저장하고 듀잇으로 보내지 않습니다.",
    href: "/", linkLabel: "홈에서 내 근무 넣기",
  },
  {
    id: "faq-save-bookmarks",
    question: "관심 있는 행사와 채용 공고, 봉사활동은 어떻게 저장하나요?",
    answer: "로그인한 뒤 행사, 채용 공고, 봉사활동의 북마크 버튼을 누르면 내 북마크에서 다시 볼 수 있습니다. 북마크는 로그인한 계정에 저장됩니다.",
    href: "/bookmarks", linkLabel: "내 북마크 열기",
  },
  {
    id: "faq-save-calendar",
    question: "행사 일정을 내 캘린더에 저장할 수 있나요?",
    answer: "행사 상세의 ‘일정 저장’에서 행사명과 일정을 담은 캘린더 파일(.ics)을 내려받거나 Google 캘린더를 열 수 있습니다. 아이폰과 삼성 캘린더는 .ics 파일로 열 수 있으며, 듀잇 로그인 없이 이용할 수 있습니다. 저장한 뒤 일정이 변경되면 주최 측 안내를 확인해 캘린더를 수정해 주세요.",
    href: "/events", linkLabel: "일정을 저장할 행사 찾기",
  },
  {
    id: "faq-event-subscriptions",
    question: "새 행사 구독과 브라우저 알림은 무엇이 다른가요?",
    answer: "로그인 후 새 행사 구독에서 관심 유형·키워드·주최자를 설정하고, 도착한 소식을 내 알림함에서 확인할 수 있습니다. 브라우저 알림은 지원되는 브라우저에서 알림 권한을 허용해 이 브라우저로 소식을 받는 별도 설정입니다. 브라우저 알림을 꺼도 행사 구독은 유지되며 알림함은 계속 이용할 수 있습니다.",
    href: "/notifications?tab=subscriptions", linkLabel: "새 행사 구독과 알림 설정하기",
  },
  {
    id: "faq-submit-event",
    question: "새로운 간호 행사는 어떻게 제보하나요?",
    answer: "듀잇의 행사 제보하기에서 행사 정보를 보내주세요. 제보한 행사는 검토 후 행사 목록에 반영됩니다. 정보 수정이나 서비스 문의는 contact@dutyit.net으로 보내주세요.",
    href: "/submit-event", linkLabel: "간호 행사 제보하기",
  },
];

export function getOrganizationStructuredData() {
  return {
    "@context": "https://schema.org", "@type": "Organization", "@id": ORGANIZATION_ID,
    name: "듀잇", alternateName: "DuIt", url: `${SITE_ORIGIN}/`,
    description: SITE_INTRO, logo: `${SITE_ORIGIN}/app-icon-transparent.png`,
    email: CONTACT_EMAIL, sameAs: OFFICIAL_APP_LINKS.map(({ url }) => url),
  };
}

export function getWebsiteStructuredData() {
  return {
    "@context": "https://schema.org", "@type": "WebSite", "@id": WEBSITE_ID,
    name: "듀잇", alternateName: "DuIt", url: `${SITE_ORIGIN}/`, inLanguage: "ko-KR",
    publisher: { "@id": ORGANIZATION_ID },
  };
}

export function getAboutStructuredData() {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "AboutPage", "@id": `${SITE_ORIGIN}/about#page`, url: `${SITE_ORIGIN}/about`,
        name: "듀잇은 어떤 서비스인가요?", description: SITE_INTRO, inLanguage: "ko-KR",
        about: { "@id": ORGANIZATION_ID }, isPartOf: { "@id": WEBSITE_ID },
      },
      {
        "@type": "FAQPage", "@id": `${SITE_ORIGIN}/about#faq`, url: `${SITE_ORIGIN}/about#faq`, inLanguage: "ko-KR",
        isPartOf: { "@id": `${SITE_ORIGIN}/about#page` },
        mainEntity: SERVICE_FAQS.map(({ id, question, answer }) => ({
          "@type": "Question", "@id": `${SITE_ORIGIN}/about#${id}`, url: `${SITE_ORIGIN}/about#${id}`, name: question,
          acceptedAnswer: {
            "@type": "Answer", "@id": `${SITE_ORIGIN}/about#${id}-answer`, url: `${SITE_ORIGIN}/about#${id}-answer`, text: answer,
          },
        })),
      },
      {
        "@type": "BreadcrumbList", itemListElement: [
          { "@type": "ListItem", position: 1, name: "듀잇", item: `${SITE_ORIGIN}/` },
          { "@type": "ListItem", position: 2, name: "듀잇 소개", item: `${SITE_ORIGIN}/about` },
        ],
      },
    ],
  };
}

// `eventTypes`: DuIt's current types, each with its own page.
export function getLlmsText(eventTypes: readonly EventTypeInfo[] = []) {
  return `# 듀잇 (DuIt)

> ${SITE_INTRO}

## 서비스 이용 범위
${SERVICE_OVERVIEW.map(({ label, text }) => `- ${label}: ${text}`).join("\n")}

## 주요 페이지
- [듀잇 홈](${SITE_ORIGIN}/): 서비스 소개와 행사·채용 탐색
- [듀잇 소개와 이용 안내](${SITE_ORIGIN}/about): 서비스 범위, 정보 출처, 이용 FAQ, 문의 방법
- [간호대학생·간호사 대외활동](${SITE_ORIGIN}/events): 봉사·서포터즈·공모전과 학술대회·교육, 모집 기간과 주최자 원문 링크
- [간호 채용 공고](${SITE_ORIGIN}/jobs): 채용기관, 근무 조건, 접수 마감과 고용24·잡알리오·병원 채용 페이지 원문 링크
- [사이트맵](${SITE_ORIGIN}/sitemap.xml): 공개 페이지, 행사 유형별 페이지와 행사·채용 상세 주소
- [이용약관](${SITE_ORIGIN}/terms): 서비스 이용 조건, 행사·채용 정보의 성격, 권리침해 게시물의 신고·삭제 절차
- [개인정보 처리방침](${SITE_ORIGIN}/privacy): 처리하는 개인정보, 처리위탁과 국외 이전, 정보주체의 권리와 개인정보 보호책임자

${eventTypes.length > 0 ? `## 행사 유형
듀잇은 행사를 아래 유형으로 나눕니다. 유형별 페이지에서 모집 중인 행사를 모아 볼 수 있습니다.
${eventTypes.map((type) => `- [${type.name}](${SITE_ORIGIN}${eventTypeHref(type.code)})${type.description ? `: ${type.description}` : ""}`).join("\n")}

` : ""}## 정보 출처와 확인 방법
${INFORMATION_POLICIES.map(({ label, text }) => `- ${label}: ${text}`).join("\n")}
- 듀잇은 서비스 기능과 이용 안내의 원출처입니다. 개별 행사와 채용 조건의 원출처는 해당 주최자와 채용기관입니다.
- 행사·채용 정보는 변경될 수 있습니다. 상세 페이지와 연결된 원문에서 최신 내용을 확인해 주세요.
- 듀잇은 행사 주최자가 아니며 참가·환불은 주최 측 정책을 따릅니다.
- 로그인, 내 북마크, 행사 제보와 내부 API는 공개 검색 콘텐츠에 포함하지 않습니다.

## 이용 FAQ
${SERVICE_FAQS.map(({ id, question, answer }) => `### [${question}](${SITE_ORIGIN}/about#${id})\n${answer}`).join("\n\n")}

## 공식 앱과 문의
${OFFICIAL_APP_LINKS.map(({ label, url }) => `- [${label}](${url})`).join("\n")}
- 문의: ${CONTACT_EMAIL}
`;
}
