import type { ReactNode } from "react";

/**
 * What stands in place of a page that cannot be shown. Every page carries its notices
 * along, so they load nothing of their own.
 */
export function Notice({ heading, text, children }: { heading: string; text: string; children?: ReactNode }) {
  return (
    <div className="mx-auto flex min-h-[62vh] max-w-lg flex-col justify-center break-keep px-5 py-16">
      <h1 className="text-[26px] font-bold leading-snug tracking-tight sm:text-3xl">{heading}</h1>
      <p className="mt-3 leading-7 text-muted-foreground">{text}</p>
      {children}
    </div>
  );
}

const LISTS = {
  jobs: { path: "/jobs", button: "채용 찾기", hint: "병원, 지역, 근무 형태" },
  events: { path: "/events", button: "대외활동·행사 찾기", hint: "행사 이름, 주최" },
  volunteers: { path: "/volunteers", button: "봉사 찾기", hint: "기관, 지역, 하는 일" },
} as const;

/** For a page that is gone: a search by name, first of all in the list it was on. */
export function GoneNotice({ list, heading, text }: { list?: keyof typeof LISTS; heading: string; text: string }) {
  const { path, hint } = list ? LISTS[list] : { path: LISTS.jobs.path, hint: "병원, 지역, 활동 이름" };
  const lists = Object.values(LISTS).sort((a, b) => Number(b.path === path) - Number(a.path === path));
  return (
    <Notice heading={heading} text={text}>
      {/* Every list searches by `q`. The first button is the one Enter presses. */}
      <form action={path} role="search" className="mt-7">
        <label htmlFor="notice-search" className="sr-only">다시 찾아보기</label>
        <input id="notice-search" name="q" type="search" maxLength={50} placeholder={hint} autoComplete="off" enterKeyHint="search"
          className="h-13 w-full rounded-xl border border-input bg-background px-4 text-base placeholder:text-subtle-foreground focus-visible:border-brand focus-visible:outline-2 focus-visible:outline-brand" />
        <div className="mt-2 flex gap-1.5">
          {lists.map(({ path: action, button }, index) => (
            <button key={action} type="submit" formAction={action}
              className={`min-h-11 flex-auto whitespace-nowrap rounded-xl border px-2 text-[13px] font-bold tracking-tight focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand min-[360px]:text-sm ${index === 0 ? "border-primary bg-primary text-primary-foreground hover:bg-primary/90" : "border-input bg-background hover:border-foreground"}`}>
              {button}
            </button>
          ))}
        </div>
      </form>
    </Notice>
  );
}
