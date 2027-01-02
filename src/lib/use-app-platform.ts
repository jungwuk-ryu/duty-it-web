"use client";

import { useSyncExternalStore } from "react";
import { getAppPlatform, type AppPlatform } from "./event-app-links";

const subscribe = () => () => {};
const getSnapshot = () => getAppPlatform(navigator.userAgent, navigator.maxTouchPoints);

/** `expected` is what the request told, so that the page does not move once scripts run. */
export function useAppPlatform(expected: AppPlatform): AppPlatform {
  return useSyncExternalStore(subscribe, getSnapshot, () => expected);
}
