import type { Metadata } from "next";
import { GoneNotice } from "@/src/components/ui/Notice";

export const metadata: Metadata = { title: "행사를 찾을 수 없어요 | 듀잇" };

export default function EventNotFound() {
  return <GoneNotice list="events" heading="행사를 찾을 수 없어요" text="삭제됐거나 주소가 잘못됐을 수 있어요. 행사 이름이나 주최로 다시 찾아보세요." />;
}
