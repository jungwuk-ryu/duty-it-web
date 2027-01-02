import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import DutyCalendar from "@/src/components/links/DutyCalendar";
import { fetchDutyLink } from "@/src/lib/api/shared-links";
import { getAppPlatform } from "@/src/lib/event-app-links";
import { getSharedLinkMetadata } from "@/src/lib/shared-link-metadata";

type Props = { params: Promise<{ token: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const link = await fetchDutyLink((await params).token);
  return link ? getSharedLinkMetadata("d", `${link.ownerName}님의 근무`, "앱 없이 바로 볼 수 있어요") : {};
}

export default async function DutyLinkPage({ params }: Props) {
  const { token } = await params;
  const [link, request] = await Promise.all([fetchDutyLink(token), headers()]);
  if (!link) notFound();
  return <DutyCalendar token={token} initial={link} platform={getAppPlatform(request.get("user-agent") ?? "")} />;
}
