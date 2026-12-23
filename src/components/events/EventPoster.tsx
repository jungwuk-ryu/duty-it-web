"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { Expand, X } from "lucide-react";
import { useState } from "react";
import EventThumbnail from "@/src/components/ui/EventThumbnail";
import { Button } from "@/src/components/ui/button";
import styles from "./event-detail.module.css";

/** The top of the poster, which opens the whole of it. `src` is a picture on DuIt's server. */
export default function EventPoster({ src, title, className = "", sizes, heroTarget }: {
  src: string; title: string; className?: string; sizes: string;
  /** The event a list's picture turns into this one for (src/lib/event-hero.ts). */
  heroTarget?: number;
}) {
  const [failed, setFailed] = useState(false);
  return (
    <Dialog.Root>
      <Dialog.Trigger asChild>
        <button type="button" className={`${styles.poster} ${className}`} data-event-hero-target={heroTarget} aria-label="포스터 크게 보기">
          <EventThumbnail src={src} alt="" className="object-cover object-top" sizes={sizes} priority />
          <span className={styles.expand} aria-hidden><Expand size={14} /><span>포스터 크게 보기</span></span>
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className={`${styles.overlay} !z-[110]`} />
        <Dialog.Content className={styles.posterViewer} aria-describedby={undefined}>
          <div className={styles.viewerToolbar}>
            <Dialog.Title className="text-sm font-bold">행사 포스터</Dialog.Title>
            <Dialog.Close asChild><Button variant="ghost" size="icon" className="rounded-full" aria-label="포스터 닫기"><X size={20} aria-hidden /></Button></Dialog.Close>
          </div>
          <div className={styles.viewerScroll}>
            {failed ? <p role="status" className="p-8 text-center text-muted-foreground">포스터를 불러오지 못했어요. 주최 페이지에서 확인해 주세요.</p> :
              // Preserve the original poster's complete content and natural height.
              // eslint-disable-next-line @next/next/no-img-element
              <img src={src} alt={`${title} 포스터`} onError={() => setFailed(true)} />}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
