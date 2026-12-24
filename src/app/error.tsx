"use client";

import { useTransition } from "react";
import { Notice } from "@/src/components/ui/Notice";

/** `retry` asks the server again; `reset` would only draw the same failure once more. */
export default function PageError({ retry }: { retry: () => void }) {
  const [isPending, startTransition] = useTransition();
  return (
    <Notice heading="지금은 이 페이지를 열 수 없어요" text="정보를 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요. 계속 열리지 않으면 서비스 상태를 확인해 보세요.">
      <title>페이지를 열 수 없어요 | 듀잇</title>
      <div className="mt-7 flex flex-wrap gap-2">
        <button type="button" aria-disabled={isPending} onClick={() => { if (!isPending) startTransition(retry); }} className="min-h-11 min-w-28 rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand aria-disabled:opacity-60">{isPending ? "불러오는 중…" : "다시 시도"}</button>
        <a href="https://status.dutyit.net/" className="inline-flex min-h-11 items-center rounded-xl border border-input bg-background px-5 text-sm font-bold hover:border-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">서비스 상태 보기</a>
      </div>
    </Notice>
  );
}
