import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import Invite from "@/src/components/links/Invite";
import LinkQr from "@/src/components/links/LinkQr";
import WardSteps from "@/src/components/links/WardSteps";
import { fetchWard } from "@/src/lib/api/shared-links";
import { getAppPlatform } from "@/src/lib/event-app-links";
import { getSharedLinkMetadata } from "@/src/lib/shared-link-metadata";

type Props = { params: Promise<{ token: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const ward = await fetchWard((await params).token);
  return ward ? getSharedLinkMetadata("w", `${ward.name}에 초대받았어요`, `${ward.hospital} · 근무표 한 장으로 내 달력까지`) : {};
}

export default async function WardInvitePage({ params }: Props) {
  const { token } = await params;
  const [ward, request] = await Promise.all([fetchWard(token), headers()]);
  if (!ward) notFound();
  const { hospital, name, memberCount } = ward;
  return (
    <Invite
      kind="w" token={token} platform={getAppPlatform(request.get("user-agent") ?? "")}
      title={<>{name}에<br />초대받았어요</>}
      text={memberCount > 1 ? `${hospital} · ${memberCount}명이 함께 보고 있어요` : hospital}
      action="듀잇에서 들어가기"
      hint={<>앱을 받은 뒤 이 링크를 한 번 더 누르면<br />이 병동으로 이어져요.</>}
      qr={<LinkQr kind="w" token={token} />}
    >
      <WardSteps />
    </Invite>
  );
}
