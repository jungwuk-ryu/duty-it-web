"use client";

import { useEffect, useRef, useState } from "react";

/** How often the event was opened, counting this time. */
export function EventViews({ eventId, count }: { eventId: number; count: number }) {
  const recorded = useRef(false);
  const [views, setViews] = useState(count);

  useEffect(() => {
    if (recorded.current) return;
    recorded.current = true;
    // Only an opened detail counts; route prefetch and metadata requests do not.
    void fetch("/api/view", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ eventId }) })
      .then(async (response) => { if (response.ok && (await response.json()).counted) setViews((current) => current + 1); })
      .catch(() => { /* View telemetry must not block event details. */ });
  }, [eventId]);

  return <span>조회 {views.toLocaleString("ko-KR")}</span>;
}
