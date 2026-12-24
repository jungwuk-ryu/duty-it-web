import type { Metadata } from "next";
import { GoneNotice } from "@/src/components/ui/Notice";

export const metadata: Metadata = { title: "행사 유형을 찾을 수 없어요 | 듀잇" };

export default function EventTypeNotFound() {
  return <GoneNotice list="events" heading="행사 유형을 찾을 수 없어요" text="없어졌거나 주소가 바뀐 유형이에요. 행사 이름이나 주최로 찾아보세요." />;
}
