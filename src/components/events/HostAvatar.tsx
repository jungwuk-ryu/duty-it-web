"use client";

import { useState } from "react";
import { nameInitial } from "@/src/lib/job-brief/employer";
import type { Host } from "@/src/lib/schemas/host";
import { uploadUrl } from "@/src/lib/upload";
import styles from "./event-detail.module.css";

/** The host's logo, or the first letter of its name. */
export function HostAvatar({ host: { name, thumbnail } }: { host: Host }) {
  const [failed, setFailed] = useState(false);
  const logo = uploadUrl(thumbnail);
  return (
    <span className={styles.avatar} data-logo={Boolean(logo) && !failed}>
      {logo && !failed
        // Host logos can be any aspect ratio; preserve the complete mark.
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={logo} alt="" onError={() => setFailed(true)} />
        : <span aria-hidden>{nameInitial(name)}</span>}
    </span>
  );
}
