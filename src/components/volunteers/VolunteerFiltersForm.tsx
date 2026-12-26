"use client";

import { Search } from "lucide-react";
import { useState } from "react";
import { Button } from "@/src/components/ui/button";
import { SelectDropdown } from "@/src/components/ui/select-dropdown";
import { JOB_REGIONS } from "@/src/lib/job-regions";
import {
  VOLUNTEER_CATEGORY_CHOICES, VOLUNTEER_DAY_CHOICES, VOLUNTEER_TIME_CHOICES, VOLUNTEER_WHO_CHOICES, type VolunteerFilters,
} from "@/src/lib/volunteer-query";
import styles from "./volunteer-filters.module.css";

const optionsOf = (all: string, choices: Record<string, { label: string }>) => [
  { value: "", label: all }, ...Object.entries(choices).map(([value, { label }]) => ({ value, label })),
];
const REGIONS = [{ value: "", label: "전체 지역" }, ...JOB_REGIONS.map(({ slug, label }) => ({ value: slug, label }))];
const CATEGORIES = optionsOf("전체 분야", VOLUNTEER_CATEGORY_CHOICES);
const WHO = optionsOf("전체 대상", VOLUNTEER_WHO_CHOICES);
// What each select is about shows in its first option.
const quiet = "min-w-0 [&>span]:sr-only max-sm:[&_button]:px-3 max-sm:[&_button]:text-sm";

/** Finds programs by where, what and who, and by the days and times one is free. */
export function VolunteerFiltersForm({ filters }: { filters: Pick<VolunteerFilters, "keyword" | "category" | "days" | "times" | "who" | "online" | "sort"> & { region: string } }) {
  const [region, setRegion] = useState(filters.region);
  const [category, setCategory] = useState(filters.category ?? "");
  const [who, setWho] = useState(filters.who ?? "");

  return (
    <form action="/volunteers" role="search" aria-label="봉사활동 검색" className={styles.form}>
      <div className="grid grid-cols-2 gap-2 min-[360px]:grid-cols-3 lg:grid-cols-[minmax(0,1fr)_150px_170px_150px]">
        <label className="col-span-full flex h-12 items-center gap-2 rounded-xl border border-input bg-background px-4 text-muted-foreground transition-colors focus-within:border-foreground focus-within:ring-1 focus-within:ring-foreground lg:col-span-1">
          <Search aria-hidden="true" className="size-5 shrink-0" strokeWidth={2} />
          <span className="sr-only">기관, 지역, 하는 일</span>
          <input className="min-w-0 flex-1 bg-transparent text-base text-foreground outline-none placeholder:text-muted-foreground" type="search" name="q" defaultValue={filters.keyword} maxLength={50} placeholder="기관, 지역, 하는 일" enterKeyHint="search" />
        </label>
        <SelectDropdown className={quiet} label="지역" name="region" options={REGIONS} value={region} onValueChange={setRegion} />
        <SelectDropdown className={quiet} label="분야" name="category" options={CATEGORIES} value={category} onValueChange={setCategory} />
        <SelectDropdown className={`${quiet} max-[359px]:col-span-2`} label="참여 대상" name="who" options={WHO} value={who} onValueChange={setWho} />
      </div>
      <div className={styles.free}>
        <Toggles legend="요일" name="day" choices={VOLUNTEER_DAY_CHOICES} chosen={filters.days} />
        <Toggles legend="시간대" name="time" choices={VOLUNTEER_TIME_CHOICES} chosen={filters.times} />
        <Toggles legend="방식" name="online" choices={{ true: { label: "비대면만" } }} chosen={filters.online ? ["true"] : []} />
        {filters.sort !== "deadline" && <input type="hidden" name="sort" value={filters.sort} />}
        <Button type="submit" className={styles.submit}>검색</Button>
      </div>
    </form>
  );
}

/** Choices that can be on together. Plain checkboxes, so they work before scripts do. */
function Toggles({ legend, name, choices, chosen }: { legend: string; name: string; choices: Record<string, { label: string }>; chosen: readonly string[] }) {
  return (
    <fieldset className={styles.toggles}>
      <legend className="sr-only">{legend}</legend>
      <div>
        {Object.entries(choices).map(([value, { label }]) => (
          <label key={value}><input type="checkbox" name={name} value={value} defaultChecked={chosen.includes(value)} /><span>{label}</span></label>
        ))}
      </div>
    </fieldset>
  );
}
