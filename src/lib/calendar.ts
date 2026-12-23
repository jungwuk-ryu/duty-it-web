const ONE_HOUR_MS = 60 * 60 * 1000;
const ONE_DAY_MS = 24 * ONE_HOUR_MS;

/** Something to put in a calendar: a moment, or a whole day such as a deadline. */
export type CalendarEntry = {
  /** Stays the same for one thing, so that saving it again replaces the entry. */
  uid: string;
  title: string;
  /** Lines under the title. */
  details: string[];
  url: string;
  /** A moment, or a day in Korea as `2026-12-31`. */
  start: Date | string;
  /** When it ends; the last day of several. An hour, or the same day, when missing. */
  end?: Date | string | null;
  /** How long before `start` to remind. */
  remindMinutesBefore?: number;
};

export function createCalendarIcs(entries: readonly CalendarEntry[], now = new Date()): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Dutyit//Event Calendar//KO",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    ...entries.flatMap((entry) => {
      const [start, end] = getSpan(entry);
      const kind = typeof entry.start === "string" ? ";VALUE=DATE" : "";
      return [
        "BEGIN:VEVENT",
        `UID:${entry.uid}@dutyit.net`,
        `DTSTAMP:${formatUtc(now)}`,
        `DTSTART${kind}:${start}`,
        `DTEND${kind}:${end}`,
        `SUMMARY:${escapeText(entry.title)}`,
        `DESCRIPTION:${escapeText([...entry.details, entry.url].join("\n"))}`,
        `URL:${entry.url}`,
        "STATUS:CONFIRMED",
        ...(entry.remindMinutesBefore == null ? [] : [
          "BEGIN:VALARM",
          "ACTION:DISPLAY",
          `DESCRIPTION:${escapeText(entry.title)}`,
          `TRIGGER:-PT${entry.remindMinutesBefore}M`,
          "END:VALARM",
        ]),
        "END:VEVENT",
      ];
    }),
    "END:VCALENDAR",
  ];
  return `${lines.map(foldLine).join("\r\n")}\r\n`;
}

export function getGoogleCalendarUrl(entry: CalendarEntry): string {
  const url = new URL("https://calendar.google.com/calendar/render");
  url.search = new URLSearchParams({
    action: "TEMPLATE",
    text: entry.title,
    dates: getSpan(entry).join("/"),
    details: [...entry.details, entry.url].join("\n"),
    ctz: "Asia/Seoul",
  }).toString();
  return url.toString();
}

export function getCalendarFilename(title: string, fallback = "듀잇 일정"): string {
  const safeTitle = title
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
  return `${safeTitle || fallback}.ics`;
}

// Calendars count the end of whole days out: one day ends on the next.
function getSpan({ start, end }: CalendarEntry): [start: string, end: string] {
  if (typeof start === "string") {
    const last = typeof end === "string" && end > start ? end : start;
    const next = new Date(Date.parse(`${last}T00:00:00Z`) + ONE_DAY_MS).toISOString().slice(0, 10);
    return [start.replaceAll("-", ""), next.replaceAll("-", "")];
  }
  const finish = end instanceof Date && end.getTime() > start.getTime() ? end : new Date(start.getTime() + ONE_HOUR_MS);
  return [formatUtc(start), formatUtc(finish)];
}

function formatUtc(value: Date): string {
  return value.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function escapeText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

function foldLine(line: string): string {
  const encoder = new TextEncoder();
  const segments: string[] = [];
  let segment = "";
  let byteLength = 0;

  for (const character of line) {
    const characterBytes = encoder.encode(character).length;
    const byteLimit = segments.length === 0 ? 75 : 74;
    if (segment && byteLength + characterBytes > byteLimit) {
      segments.push(segment);
      segment = character;
      byteLength = characterBytes;
      continue;
    }
    segment += character;
    byteLength += characterBytes;
  }
  segments.push(segment);

  return segments.map((value, index) => index === 0 ? value : ` ${value}`).join("\r\n");
}
