"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Bell, BellRing } from "lucide-react";
import { responseJson, sessionFetch, useAuth } from "@/src/lib/auth/client";
import { SubscriptionSchema, SubscriptionsSchema } from "@/src/lib/notifications";
import { cn } from "@/src/lib/utils";
import { buttonVariants } from "../ui/button";

type Props = { code: string; name: string; returnTo: string };

const pill = "h-10 gap-1.5 rounded-full px-4";

// Subscribes to new events of one type from its page. The button changes at
// once; DuIt's answer settles it, and a refused change returns it.
export default function EventTypeSubscribeButton({ code, name, returnTo }: Props) {
    const auth = useAuth();
    if (!auth.user) {
        return (
            <Link href={"/login?next=" + encodeURIComponent(returnTo)} prefetch={false} className={cn(buttonVariants({ variant: "outline" }), pill)}>
                <Bell size={16} aria-hidden />새 {name} 알림 받기
            </Link>
        );
    }
    return <SubscriptionToggle key={auth.user.id} code={code} name={name} />;
}

function SubscriptionToggle({ code, name }: Omit<Props, "returnTo">) {
    // The subscription's id, null when not subscribed, undefined until known.
    const [savedId, setSavedId] = useState<number | null | undefined>(undefined);
    const saved = useRef<number | null | undefined>(undefined);
    const [wanted, setWanted] = useState<boolean | null>(null);
    const [error, setError] = useState<string | null>(null);
    const queue = useRef<Promise<unknown>>(Promise.resolve());
    const version = useRef(0);

    const remember = useCallback((id: number | null) => { saved.current = id; setSavedId(id); }, []);
    const load = useCallback(async (signal?: AbortSignal) => {
        const list = SubscriptionsSchema.parse(await responseJson(await sessionFetch("/api/subscriptions", { signal })));
        if (signal?.aborted) return;
        const match = list.find((item) => item.type === "EVENT_TYPE" && item.eventTypeCode === code);
        remember(match?.id ?? null);
    }, [code, remember]);

    useEffect(() => {
        const controller = new AbortController();
        // The state changes only after the request settles.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        void load(controller.signal).catch(() => { if (!controller.signal.aborted) setError("알림 설정을 불러오지 못했어요."); });
        return () => controller.abort();
    }, [load]);

    const on = wanted ?? Boolean(savedId);
    function toggle() {
        const next = !on;
        const mine = ++version.current;
        setWanted(next);
        setError(null);
        const task = async () => {
            try {
                // A quick second tap acts on the result of the first.
                if (next && saved.current == null) {
                    const created = SubscriptionSchema.parse(await responseJson(await sessionFetch("/api/subscriptions", {
                        method: "POST", headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ type: "EVENT_TYPE", eventTypeCode: code }),
                    })));
                    remember(created.id);
                } else if (!next && saved.current != null) {
                    await responseJson(await sessionFetch("/api/subscriptions/" + saved.current, { method: "DELETE" }));
                    remember(null);
                }
            } catch (caught) {
                setError(caught instanceof Error ? caught.message : "알림 설정을 바꾸지 못했어요. 다시 시도해 주세요.");
                await load().catch(() => undefined);
            } finally {
                if (version.current === mine) setWanted(null);
            }
        };
        queue.current = queue.current.then(task, task);
    }

    return (
        <span className="inline-flex flex-col gap-1">
            {/* A toggle keeps one name; aria-pressed and the filled style say whether it is on. */}
            <button type="button" aria-pressed={on} disabled={savedId === undefined && error === null} onClick={toggle}
                className={cn(buttonVariants({ variant: on ? "default" : "outline" }), pill)}>
                {on ? <BellRing size={16} aria-hidden /> : <Bell size={16} aria-hidden />}
                새 {name} 알림
            </button>
            {error && <span role="alert" className="px-1 text-xs text-destructive">{error}</span>}
        </span>
    );
}
