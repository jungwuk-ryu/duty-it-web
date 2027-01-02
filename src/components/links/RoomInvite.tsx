"use client";

import { useEffect, useState, type ReactNode } from "react";
import type { AppPlatform } from "@/src/lib/event-app-links";
import Invite from "./Invite";
import { ClosedLink } from "./LinkNotice";
import styles from "./links.module.css";

const MINUTE = 60_000;

/** A room stays open for ten minutes, and this page closes with it. */
export default function RoomInvite({ token, platform, title, hostName, memberNames, memberCount, closesAt, msLeft, qr }: {
  token: string; platform: AppPlatform; title: string; hostName: string;
  /** The first to come, its host among them. */
  memberNames: string[]; memberCount: number; closesAt: string; msLeft: number; qr: ReactNode;
}) {
  const [minutesLeft, setMinutesLeft] = useState(Math.ceil(msLeft / MINUTE));
  useEffect(() => {
    // Counted from here on, as the clock of a phone may be wrong.
    const end = Date.now() + msLeft;
    const timer = window.setInterval(() => setMinutesLeft(Math.max(0, Math.ceil((end - Date.now()) / MINUTE))), 1_000);
    return () => window.clearInterval(timer);
  }, [msLeft]);
  if (minutesLeft === 0) return <ClosedLink />;

  const others = memberCount - memberNames.length;
  return (
    <Invite
      kind="r" token={token} platform={platform}
      title={<>{title}<br />초대받았어요</>}
      text={memberCount > 1 ? `${hostName}님이 연 방에 ${memberCount}명이 모였어요.` : `${hostName}님이 방금 연 방이에요.`}
      action="듀잇에서 들어가기"
      hint={<>앱을 받는 사이 방이 닫히면<br />{hostName}님에게 다시 열어 달라고 해 주세요.</>}
      qr={qr}
    >
      <section className={styles.room} aria-label="방에 모인 사람">
        <ul>
          {memberNames.map((name, index) => <li key={index}><span aria-hidden>{[...name][0]}</span>{name}</li>)}
          {others > 0 && <li><span aria-hidden>+{others}</span>그리고 {others}명</li>}
        </ul>
        <p>{closesAt}에 닫혀요<strong>{minutesLeft > 1 ? `${minutesLeft}분 남았어요` : "곧 닫혀요"}</strong></p>
      </section>
      <p className={styles.note}>방에 있는 사람들과 근무와 쉬는 날이 서로 보여요.</p>
    </Invite>
  );
}
