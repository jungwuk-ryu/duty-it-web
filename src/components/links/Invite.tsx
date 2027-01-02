"use client";

import type { ReactNode } from "react";
import { ANDROID_APP_STORE_URL, IOS_APP_STORE_URL, type AppPlatform } from "@/src/lib/event-app-links";
import { getInviteAppUrl, getStoreUrl, type InviteKind } from "@/src/lib/shared-links";
import { useAppPlatform } from "@/src/lib/use-app-platform";
import styles from "./links.module.css";

/**
 * Who invites to what, and the way on into the app. A page cannot tell whether the app is
 * there, so a phone always gets both buttons. A computer gets a code for the phone.
 */
export default function Invite({ kind, token, platform: expected, title, text, action, hint, qr, children }: {
  kind: InviteKind; token: string; platform: AppPlatform;
  title: ReactNode; text: string; action: string; hint: ReactNode; qr: ReactNode; children: ReactNode;
}) {
  const platform = useAppPlatform(expected);
  const invitation = <><h1>{title}</h1><p className={styles.lead}>{text}</p>{children}</>;
  if (!platform) {
    return (
      <main className={styles.wide}>
        <div>{invitation}</div>
        <section className={styles.scan}>
          <h2>휴대폰으로 찍어 주세요</h2>
          <p>듀잇에서 이어져요.</p>
          {qr}
          <div><a href={IOS_APP_STORE_URL}>App Store</a><a href={ANDROID_APP_STORE_URL}>Google Play</a></div>
        </section>
      </main>
    );
  }
  const store = getStoreUrl(kind, platform, token);
  return (
    <main className={styles.page}>
      {invitation}
      <div className={styles.actions}>
        <a href={getInviteAppUrl(kind, token, platform)} className={styles.primary}>{action}</a>
        <a href={store} className={styles.secondary}>앱 받기</a>
        <p className={styles.hint}>{hint}</p>
        <a href={store} className={styles.update}>초대가 안 보이면 듀잇을 업데이트해 주세요</a>
      </div>
    </main>
  );
}
