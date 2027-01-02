import type { Metadata } from "next";
import { notFound } from "next/navigation";
import DaysOffPicker from "@/src/components/links/DaysOffPicker";
import { fetchFriendLink } from "@/src/lib/api/shared-links";
import { getSharedLinkMetadata } from "@/src/lib/shared-link-metadata";

type Props = { params: Promise<{ token: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const link = await fetchFriendLink((await params).token);
  return link?.isDaysOff ? getSharedLinkMetadata("o", `${link.ownerName}님이 쉬는 날`, "만날 날을 골라 보세요") : {};
}

/** The name alone is read here. The days are asked for by the browser, as chats read pages ahead and would use up a link for one person. */
export default async function DaysOffPage({ params }: Props) {
  const { token } = await params;
  const link = await fetchFriendLink(token);
  if (!link?.isDaysOff) notFound();
  return <DaysOffPicker token={token} ownerName={link.ownerName} isForOne={link.isForOne} />;
}
