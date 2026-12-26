/** Answers for whoever volunteers for the first time. Facts about the portals carry their source, read on 2026-12-24. */
export const VOLUNTEER_GUIDE: { question: string; answer: string; source?: { label: string; url: string } }[] = [
  {
    question: "간호대학생은 어떤 봉사를 할 수 있나요?",
    answer: "병원 외래 안내와 병동 보조, 보건소와 치매안심센터의 검진 보조, 헌혈 캠페인 등이 있어요.",
  },
  {
    question: "1365와 VMS는 무엇이 다른가요?",
    answer: "1365는 행정안전부, VMS는 보건복지부의 자원봉사 포털이에요. 1365에서 정보 제공에 동의하면 두 포털의 봉사 실적이 연계돼요.",
    source: { label: "1365 실적 연계 안내", url: "https://www.1365.go.kr/vols/1472176655606/wpge/volsinforesultcntc.do" },
  },
  {
    question: "봉사 확인서는 어디에서 받나요?",
    answer: "1365에서 자원봉사 실적확인서를 발급받을 수 있어요. 학교에서 정한 양식이 따로 있는지도 확인해 보세요.",
    source: { label: "1365 자원봉사포털 소개", url: "https://www.1365.go.kr/vols/1472176598342/wpge/volsinfo1365.do" },
  },
  {
    question: "신청하기 전에 무엇을 확인해야 하나요?",
    answer: "정해진 활동 기간이 있는지, 사전 교육이나 건강 관련 서류가 필요한지 확인하세요.",
  },
];
