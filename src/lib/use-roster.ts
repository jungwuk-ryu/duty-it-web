"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import { parseRoster, type Roster } from "./roster";

const KEY = "duit:roster";
const listeners = new Set<() => void>();
// Private windows may refuse to keep it. It then lasts as long as the page.
let unkept = "";

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => { listeners.delete(listener); window.removeEventListener("storage", listener); };
}

// Every card of a list asks for it.
let parsed: { text: string; today: string; roster: Roster } | null = null;

function parse(text: string, today: string): Roster {
  if (parsed?.text !== text || parsed.today !== today) parsed = { text, today, roster: parseRoster(text, today) };
  return parsed.roster;
}

function read(): string {
  try { return window.localStorage.getItem(KEY) ?? unkept; } catch { return unkept; }
}

/** One's own shifts. They stay in this browser and are sent nowhere. */
export function useRoster(today: string): [Roster, (roster: Roster) => void] {
  const text = useSyncExternalStore(subscribe, read, () => "");
  const roster = useMemo(() => parse(text, today), [text, today]);
  const save = useCallback((next: Roster) => {
    const isEmpty = Object.keys(next).length === 0;
    unkept = "";
    try {
      if (isEmpty) window.localStorage.removeItem(KEY);
      else window.localStorage.setItem(KEY, JSON.stringify(next));
    } catch { unkept = isEmpty ? "" : JSON.stringify(next); }
    listeners.forEach((listener) => listener());
  }, []);
  return [roster, save];
}
