import type { Metadata } from "next";
import { GoneNotice } from "@/src/components/ui/Notice";

export const metadata: Metadata = { title: "페이지를 찾을 수 없어요 | 듀잇" };

export default function NotFound() {
  return <GoneNotice heading="찾는 페이지가 없어요" text="주소가 잘못됐거나 글이 내려갔을 수 있어요. 이름이나 지역으로 다시 찾아보세요." />;
}
