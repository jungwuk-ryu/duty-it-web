"use client";

import { Search, X } from "lucide-react";

/** The search box of the list. What is typed is searched for at once. */
export default function EventSearch({ value, onChange }: { value: string; onChange: (value: string) => void }) {
    return (
        <form action="/events" className="w-full" role="search" onSubmit={(event) => event.preventDefault()}>
            <label className="sr-only" htmlFor="event-search">행사 검색</label>
            <div className="flex h-12 w-full items-center gap-2 rounded-xl border border-input bg-background px-3 transition-colors focus-within:border-foreground focus-within:ring-1 focus-within:ring-foreground">
                <Search aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
                <input
                    id="event-search"
                    className="min-w-0 flex-1 bg-transparent px-1 text-base text-accent-foreground outline-none placeholder:text-muted-foreground sm:px-2 [&::-webkit-search-cancel-button]:hidden"
                    name="q"
                    type="search"
                    autoComplete="off"
                    maxLength={80}
                    onChange={(event) => onChange(event.target.value)}
                    onKeyDown={(event) => {
                        if (event.key === "Enter" && (event.nativeEvent.isComposing || event.keyCode === 229)) {
                            event.preventDefault();
                        }
                    }}
                    placeholder="행사명 또는 주최로 검색"
                    value={value}
                />
                {value !== "" && (
                    <button
                        aria-label="검색어 지우기"
                        className="inline-flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"
                        onClick={() => onChange("")}
                        type="button"
                    >
                        <X aria-hidden="true" className="size-4" />
                    </button>
                )}
            </div>
        </form>
    );
}
