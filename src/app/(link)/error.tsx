"use client";

import { useTransition } from "react";
import { FailedLink } from "@/src/components/links/LinkNotice";

export default function LinkError({ retry }: { retry: () => void }) {
  const [isPending, startTransition] = useTransition();
  return <>
    <title>잠시 불러오지 못했어요 | 듀잇</title>
    <FailedLink isPending={isPending} onRetry={() => startTransition(retry)} />
  </>;
}
