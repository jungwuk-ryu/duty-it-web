import type { Metadata } from "next";
import { ClosedLink } from "@/src/components/links/LinkNotice";

export const metadata: Metadata = { title: "닫혔거나 없는 링크예요 | 듀잇" };

export default function LinkNotFound() {
  return <ClosedLink />;
}
