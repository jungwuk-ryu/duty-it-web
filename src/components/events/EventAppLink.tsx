"use client";

import { Smartphone } from "lucide-react";
import { useEffect } from "react";
import { ANDROID_APP_STORE_URL, getEventAppLinks, IOS_APP_STORE_URL, type AppPlatform } from "@/src/lib/event-app-links";
import { launchEventApp } from "@/src/lib/event-app-launch";
import { useAppPlatform } from "@/src/lib/use-app-platform";
import { Button } from "@/src/components/ui/button";
import styles from "./event-detail.module.css";

/** Opens the app on a phone. */
export default function EventAppLink({ eventId, platform: expected }: { eventId: number; platform: AppPlatform }) {
  const platform = useAppPlatform(expected);
  useEffect(() => {
    if (platform) launchEventApp(eventId, true);
  }, [eventId, platform]);
  if (!platform) return null;
  const links = getEventAppLinks(eventId);
  const appUrl = platform === "android" ? links.androidUrl : links.iosUrl;
  const storeUrl = platform === "android" ? ANDROID_APP_STORE_URL : IOS_APP_STORE_URL;

  return <section className={styles.appLink} aria-label="듀잇 앱으로 열기">
    <div className={styles.appLinkCopy}>
      <Smartphone size={20} aria-hidden />
      <p>듀잇 앱에서 보기</p>
    </div>
    <div className={styles.appLinkActions}>
      <Button asChild size="sm" className="rounded-lg font-bold"><a href={appUrl}>앱으로 열기</a></Button>
      <a href={`/events/${eventId}?openIn=web`} className={styles.appInstall}>웹에서 보기</a>
      <a href={storeUrl} target="_blank" rel="noopener noreferrer" className={styles.appInstall}>앱 설치<span className="sr-only"> (새 탭)</span></a>
    </div>
  </section>;
}
