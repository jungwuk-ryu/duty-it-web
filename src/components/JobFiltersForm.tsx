"use client";

import { Search } from "lucide-react";
import { useState } from "react";
import { Button } from "@/src/components/ui/button";
import { SelectDropdown, type SelectDropdownOption } from "@/src/components/ui/select-dropdown";

type Props = {
  searchKeyword: string;
  workRegion: string;
  employmentType: string;
  closeType: string;
  workRegionOptions: readonly SelectDropdownOption[];
  employmentTypeOptions: readonly SelectDropdownOption[];
  closeTypeOptions: readonly SelectDropdownOption[];
};

export default function JobFiltersForm({
  searchKeyword, workRegion, employmentType, closeType, workRegionOptions, employmentTypeOptions, closeTypeOptions,
}: Props) {
  const [selectedWorkRegion, setSelectedWorkRegion] = useState(workRegion);
  const [selectedEmploymentType, setSelectedEmploymentType] = useState(employmentType);
  const [selectedCloseType, setSelectedCloseType] = useState(closeType);
  // What each select is about shows in its first option.
  const quiet = "min-w-0 [&>span]:sr-only max-[359px]:[&_button]:px-2.5 max-[359px]:[&_button]:text-sm";

  return (
    <form action="/jobs" role="search" aria-label="채용 공고 검색" className="grid grid-cols-2 gap-2 lg:grid-cols-[minmax(0,1fr)_150px_160px_160px_auto]">
      <label className="col-span-2 flex h-12 items-center gap-2 rounded-xl border border-input bg-background px-4 text-muted-foreground transition-colors focus-within:border-foreground focus-within:ring-1 focus-within:ring-foreground lg:col-span-1">
        <Search aria-hidden="true" className="size-5 shrink-0" strokeWidth={2} />
        <span className="sr-only">병원, 지역, 부서, 근무 형태</span>
        <input className="min-w-0 flex-1 bg-transparent text-base text-foreground outline-none placeholder:text-muted-foreground" type="search" name="q" defaultValue={searchKeyword} placeholder="병원, 지역, 부서, 근무 형태" enterKeyHint="search" />
      </label>
      <SelectDropdown className={quiet} label="근무 지역" name="region" options={workRegionOptions} value={selectedWorkRegion} onValueChange={setSelectedWorkRegion} />
      <SelectDropdown className={quiet} label="고용 형태" name="employmentType" options={employmentTypeOptions} value={selectedEmploymentType} onValueChange={setSelectedEmploymentType} />
      <SelectDropdown className={quiet} label="마감 방식" name="closeType" options={closeTypeOptions} value={selectedCloseType} onValueChange={setSelectedCloseType} />
      <Button type="submit" className="h-12 rounded-xl bg-primary px-6 text-base font-bold text-white hover:bg-primary/90">검색</Button>
    </form>
  );
}
