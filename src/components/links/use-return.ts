"use client";

import { useEffect, useEffectEvent } from "react";

const PAUSE = 15_000;

/** Calls `onReturn` when somebody comes back to a page they left open. */
export function useReturn(onReturn: () => void) {
  const handle = useEffectEvent(onReturn);
  useEffect(() => {
    let last = Date.now();
    const check = () => {
      if (document.visibilityState !== "visible" || Date.now() - last < PAUSE) return;
      last = Date.now();
      handle();
    };
    document.addEventListener("visibilitychange", check);
    window.addEventListener("pageshow", check);
    return () => {
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("pageshow", check);
    };
  }, []);
}
