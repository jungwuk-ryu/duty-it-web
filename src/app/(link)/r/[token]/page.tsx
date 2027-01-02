import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import LinkQr from "@/src/components/links/LinkQr";
import RoomInvite from "@/src/components/links/RoomInvite";
import { fetchRoom } from "@/src/lib/api/shared-links";
import { getAppPlatform } from "@/src/lib/event-app-links";
import { spokenTime } from "@/src/lib/job-brief/shift";
import { getSharedLinkMetadata } from "@/src/lib/shared-link-metadata";

type Props = { params: Promise<{ token: string }> };

/** A room may be called `7층 방` already. */
const roomTitle = (name: string) => `${name}${/방$/.test(name) ? "" : " 방"}에`;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const room = await fetchRoom((await params).token);
  return room ? getSharedLinkMetadata("r", `${roomTitle(room.name)} 초대받았어요`, `${room.hostName}님이 연 방 · 10분 동안 열려요`) : {};
}

export default async function RoomInvitePage({ params }: Props) {
  const { token } = await params;
  const [room, request] = await Promise.all([fetchRoom(token), headers()]);
  if (!room) notFound();
  const { name, hostName, memberNames, memberCount, expiresAt, msLeft } = room;
  const closesAt = spokenTime(Number(expiresAt.slice(11, 13)) * 60 + Number(expiresAt.slice(14, 16)));
  return (
    <RoomInvite
      token={token} platform={getAppPlatform(request.get("user-agent") ?? "")}
      title={roomTitle(name)} hostName={hostName} memberNames={memberNames} memberCount={memberCount} closesAt={closesAt} msLeft={msLeft}
      qr={<LinkQr kind="r" token={token} />}
    />
  );
}
