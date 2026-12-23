"use client";

import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/src/components/ui/button";
import { SelectDropdown, type SelectDropdownOption } from "@/src/components/ui/select-dropdown";
import { getEventPageRequestFromUrlSearchParams, getEventsHref, SORT_OPTIONS } from "@/src/lib/event-query";

/** The way from the overview into the list. */
export function EventsSearchForm({ types }: { types: readonly SelectDropdownOption[] }) {
  const [type, setType] = useState("");
  const [field, setField] = useState<string>("CREATED_AT");
  const router = useRouter();
  // What each select is about shows in its first option.
  const quiet = "[&>span]:sr-only";

  /** To an address that says only what was asked, where the form itself would spell out every field. */
  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const entries = [...new FormData(event.currentTarget)].map(([name, value]) => [name, String(value)]);
    router.push(getEventsHref(getEventPageRequestFromUrlSearchParams(new URLSearchParams(entries)), null));
  }

  return (
    <form action="/events" onSubmit={search} role="search" aria-label="대외활동·행사 검색" className="grid grid-cols-2 gap-2 lg:grid-cols-[minmax(0,1fr)_190px_160px_auto]">
      <label className="col-span-2 flex h-12 items-center gap-2 rounded-xl border border-input bg-background px-4 text-muted-foreground transition-colors focus-within:border-foreground focus-within:ring-1 focus-within:ring-foreground lg:col-span-1">
        <Search aria-hidden="true" className="size-5 shrink-0" strokeWidth={2} />
        <span className="sr-only">행사명 또는 주최</span>
        <input className="min-w-0 flex-1 bg-transparent text-base text-foreground outline-none placeholder:text-muted-foreground" type="search" name="q" maxLength={80} placeholder="행사명 또는 주최로 검색" autoComplete="off" enterKeyHint="search" />
      </label>
      <SelectDropdown className={quiet} label="행사 유형" name="types" options={[{ value: "", label: "전체 유형" }, ...types]} value={type} onValueChange={setType} />
      <SelectDropdown className={quiet} label="정렬" name="field" options={SORT_OPTIONS} value={field} onValueChange={setField} />
      <Button type="submit" className="col-span-2 h-12 rounded-xl bg-primary px-6 text-base font-bold text-white hover:bg-primary/90 lg:col-span-1">검색</Button>
    </form>
  );
}
