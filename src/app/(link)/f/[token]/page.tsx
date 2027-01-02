import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import ExampleWeek from "@/src/components/links/ExampleWeek";
import Invite from "@/src/components/links/Invite";
import LinkQr from "@/src/components/links/LinkQr";
import { fetchFriendLink } from "@/src/lib/api/shared-links";
import { getAppPlatform } from "@/src/lib/event-app-links";
import { getSharedLinkMetadata } from "@/src/lib/shared-link-metadata";

type Props = { params: Promise<{ token: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const link = await fetchFriendLink((await params).token);
  return link ? getSharedLinkMetadata("f", `${link.ownerName}님이 친구로 초대했어요`, "듀잇에서 같이 쉬는 날을 봐요") : {};
}

export default async function FriendInvitePage({ params }: Props) {
  const { token } = await params;
  const [link, request] = await Promise.all([fetchFriendLink(token), headers()]);
  if (!link) notFound();
  // Both are links of a friend to the server, and only one of them makes friends.
  if (link.isDaysOff) redirect(`/o/${token}`);
  const { ownerName, instant } = link;
  return (
    <Invite
      kind="f" token={token} platform={getAppPlatform(request.get("user-agent") ?? "")}
      title={<>{ownerName}님이<br />친구로 초대했어요</>}
      text="친구가 되면 같이 쉬는 날을 볼 수 있어요."
      action="듀잇에서 친구 하기"
      hint={instant
        ? <>앱을 받은 뒤 이 링크를 한 번 더 누르면<br />{ownerName}님과 이어져요.</>
        : <>앱을 받은 뒤 이 링크를 한 번 더 눌러 주세요.<br />{ownerName}님이 확인하면 친구가 돼요.</>}
      qr={<LinkQr kind="f" token={token} />}
    >
      <ExampleWeek />
    </Invite>
  );
}
