import { PRIVACY_POLICY_EFFECTIVE_DATE } from "./legal";
import { koreanDate } from "./seo-date";

/** What item 8 of the policy says of a browser's storage. */
const BROWSER_STORAGE = {
  before: "북마크·알림 설정의 임시 저장, 화면 테마, 이용 통계 거부 설정, 브라우저 푸시 알림 연결에 사용합니다.",
  after: "북마크·알림 설정의 임시 저장, 화면 테마, 이용 통계 거부 설정, 브라우저 푸시 알림 연결, 쉬는 날 링크를 처음 연 브라우저 확인에 사용합니다. 쉬는 날 링크를 열 때는 저장해 둔 무작위 번호를 서버로 보냅니다.",
};

// Item 13: a change is announced at least 7 days before it applies (30 days if it matters to users' rights).
export const PRIVACY_POLICY_CHANGE = {
  announcedOn: "2027-01-02",
  effectiveOn: "2027-01-10",
  clause: "8번 ‘브라우저 저장소’ 항목",
  reason: "앱에서 보낸 쉬는 날 링크를 웹사이트에서 볼 수 있게 되어, 브라우저 저장소를 쓰는 용도를 추가합니다. 한 사람만 볼 수 있는 링크를 처음 연 브라우저에서만 다시 열기 위한 것이며, 번호에는 이름이나 연락처 같은 정보가 들어 있지 않습니다.",
  ...BROWSER_STORAGE,
} as const;

const startOf = (day: string) => new Date(`${day}T00:00:00+09:00`);

/** The policy as it applies at `now`, from 00:00 KST on the day without a deployment. */
export function getPrivacyPolicy(now: Date) {
  const { announcedOn, effectiveOn, before, after } = PRIVACY_POLICY_CHANGE;
  const start = startOf(effectiveOn);
  const isChanged = now >= start;
  return {
    isChanged,
    effectiveDate: isChanged ? koreanDate(start) : PRIVACY_POLICY_EFFECTIVE_DATE,
    browserStorage: isChanged ? after : before,
    change: { ...PRIVACY_POLICY_CHANGE, announcedDate: koreanDate(startOf(announcedOn)), effectiveDate: koreanDate(start), lastDate: koreanDate(new Date(start.getTime() - 1)) },
  };
}
