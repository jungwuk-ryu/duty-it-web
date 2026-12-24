import type { Metadata } from "next";
import { GoneNotice } from "@/src/components/ui/Notice";

export const metadata: Metadata = { title: "공고를 찾을 수 없어요 | 듀잇" };

export default function JobNotFound() {
  return <GoneNotice list="jobs" heading="공고를 찾을 수 없어요" text="채용이 끝나 내려갔거나 주소가 잘못됐을 수 있어요. 병원 이름이나 지역으로 다시 찾아보세요." />;
}
