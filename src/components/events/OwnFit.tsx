"use client";

import { Check } from "lucide-react";
import { fitRoster, type RosterTimes } from "@/src/lib/roster";
import { useRoster } from "@/src/lib/use-roster";

/** Whether an event fits one's own shifts, for lists. Nothing without a roster. */
export function OwnFit({ times, today, className }: { times: RosterTimes; today: string; className?: string }) {
  const [roster] = useRoster(today);
  const fit = fitRoster(times, roster);
  return fit && (
    <span className={className} data-fits={fit.fits ?? "unknown"}>
      <span className="sr-only">내 근무표: </span>{fit.fits && <Check size={14} strokeWidth={3} aria-hidden />}{fit.text}
    </span>
  );
}
