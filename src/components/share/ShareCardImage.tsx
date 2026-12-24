import type { CSSProperties } from "react";
import { DAY_MINUTES, shiftTime, type JobShift, type ShiftTime } from "@/src/lib/job-brief/shift";
import type { ShareCard } from "@/src/lib/share-card";
import { fitText } from "@/src/lib/share-text";

// Drawn by next/og, which knows flex boxes and inline styles: no classes, no variables, no fragments.

const INK = "#14181f";
const MUTED = "#5b6472";
const BRAND = "#c63c33";
const LINE = "#e6eaef";
const SHIFT_COLORS: Record<ShiftTime, string> = { day: "#e79a1f", evening: "#d65c82", night: "#4a5cc5" };
/** Ink and tint by type of event, as on the site's own covers. */
const EVENT_COLORS: Readonly<Record<string, [ink: string, tint: string]>> = {
  CONFERENCE: ["#9a3412", "#f8e9e2"], SEMINAR: ["#854d0e", "#f7eedd"], WORKSHOP: ["#166534", "#e2f1e8"], WEBINAR: ["#3730a3", "#e7e7f7"],
  CONTEST: ["#9f1239", "#f8e4ea"], CONTINUING_EDUCATION: ["#1e40af", "#e3e9f8"], EDUCATION: ["#065f46", "#e0efea"], VOLUNTEER: ["#115e59", "#e0eeed"],
  TRAINING: ["#075985", "#e0edf4"], SUPPORTERS: ["#6b21a8", "#efe5f7"],
};
const OTHER_EVENT: [ink: string, tint: string] = [INK, "#eef1f5"];

const EDGE = 26;
/** Beside an event: a poster of any shape fits in, and what a wide one leaves goes to the day. */
export const SIDE = { width: 380, height: 512 };
const GAP = 14;

const row: CSSProperties = { display: "flex", alignItems: "center" };
const column: CSSProperties = { display: "flex", flexDirection: "column" };
const oneLine: CSSProperties = { display: "block", lineClamp: 1, wordBreak: "keep-all" };

export type SharePoster = { src: string; width: number; height: number };

/** The picture of a shared link: 1200 by 630, and read at a quarter of that in a chat. */
export function ShareCardImage({ card, logo, poster }: { card: ShareCard; logo: string; poster: SharePoster | null }) {
  const { kind, by, title, text, facts, side, shifts } = card;
  const [what, ...where] = kind.split(" · ");
  return (
    <div style={{ ...column, width: "100%", height: "100%", background: "#fff", color: INK, fontFamily: "Pretendard", fontWeight: 500, letterSpacing: "-0.02em" }}>
      <div style={{ display: "flex", flexGrow: 1, padding: side ? "46px 46px 46px 64px" : "46px 64px" }}>
        <div style={{ ...column, flexGrow: 1, flexShrink: 1, flexBasis: 0 }}>
          <div style={{ ...row, fontSize: 34 }}>
            {/* eslint-disable-next-line @next/next/no-img-element -- a picture inside a picture */}
            <img src={logo} width={52} height={52} alt="" style={{ margin: "0 10px 0 -8px" }} />
            <span style={{ fontWeight: 700 }}>듀잇</span>
            <span style={{ width: 2, height: 28, margin: "0 18px", background: LINE }} />
            <span style={{ color: BRAND, fontWeight: 700 }}>{what}</span>
            {where.length > 0 ? <span style={{ marginLeft: 14, color: MUTED }}>{where.join(" · ")}</span> : null}
          </div>
          {text != null ? <Gathered title={title} text={text} /> : null}
          {text == null && by != null ? <div style={{ ...oneLine, marginTop: 36, fontSize: 40, color: MUTED }}>{by}</div> : null}
          {text == null ? <Lines text={title} sizes={side ? [56, 50, 44] : [68, 60, 54]} width={side ? 660 : 1072} most={side ? 3 : 2} spacing={-0.035} style={{ marginTop: by == null ? 36 : 10, fontWeight: 700, lineHeight: 1.26 }} /> : null}
          {text == null ? <Facts facts={facts} isNarrow={side != null} /> : null}
        </div>
        {side ? <Side side={side} poster={poster} /> : null}
      </div>
      <Edge shifts={shifts} isPlain={text == null} />
    </div>
  );
}

function Lines({ text, style, ...room }: { text: string; sizes: readonly number[]; width: number; most: number; spacing: number; style: CSSProperties }) {
  const { size, lines } = fitText(text, room);
  return (
    <div style={{ ...column, ...style, fontSize: size, letterSpacing: `${room.spacing}em`, whiteSpace: "nowrap" }}>
      {lines.map((line, index) => <span key={index}>{line}</span>)}
    </div>
  );
}

function Gathered({ title, text }: { title: string; text: string }) {
  return (
    <div style={{ ...column, flexGrow: 1, justifyContent: "center" }}>
      <Lines text={title} sizes={[100, 84, 70]} width={1072} most={2} spacing={-0.04} style={{ fontWeight: 700, lineHeight: 1.22 }} />
      <Lines text={text} sizes={[40, 36]} width={1072} most={2} spacing={-0.02} style={{ marginTop: 26, lineHeight: 1.45, color: MUTED }} />
    </div>
  );
}

function Facts({ facts, isNarrow }: { facts: ShareCard["facts"]; isNarrow: boolean }) {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", marginTop: "auto" }}>
      {facts.map(({ label, value }) => (
        <div key={label} style={{ display: "flex", alignItems: "baseline", width: isNarrow ? "100%" : "50%", marginTop: 8, paddingRight: 20 }}>
          <span style={{ flexShrink: 0, width: 84, fontSize: 34, color: MUTED }}>{label}</span>
          <span style={{ ...oneLine, flexGrow: 1, flexShrink: 1, flexBasis: 0, fontSize: isNarrow ? 44 : 48, fontWeight: 700 }}>{value}</span>
        </div>
      ))}
    </div>
  );
}

function Side({ side: { type, date }, poster }: { side: NonNullable<ShareCard["side"]>; poster: SharePoster | null }) {
  const left = SIDE.height - (poster ? poster.height + GAP : 0);
  return (
    <div style={{ ...column, flexShrink: 0, ...SIDE, marginLeft: 44, justifyContent: "center" }}>
      {poster ? (
        // eslint-disable-next-line @next/next/no-img-element -- a picture inside a picture
        <img src={poster.src} width={poster.width} height={poster.height} alt="" style={{ flexShrink: 0, borderRadius: 20, border: `2px solid ${LINE}` }} />
      ) : null}
      {date && left >= 200 ? <Day type={type} date={date} height={left} isUnder={poster != null} /> : null}
    </div>
  );
}

/** The day it takes place, like a leaf of a calendar. */
function Day({ type, date, height, isUnder }: { type: string; date: NonNullable<NonNullable<ShareCard["side"]>["date"]>; height: number; isUnder: boolean }) {
  const [ink, tint] = EVENT_COLORS[type] ?? OTHER_EVENT;
  const scale = Math.min(height / SIDE.height * 1.25, 1);
  return (
    <div style={{ ...column, height, marginTop: isUnder ? GAP : 0, padding: "0 40px", justifyContent: "center", borderRadius: 20, background: tint, color: ink, whiteSpace: "nowrap" }}>
      <span style={{ fontSize: 50 * scale, fontWeight: 700 }}>{date.month}</span>
      <span style={{ fontSize: 230 * scale, fontWeight: 700, lineHeight: 1.02, letterSpacing: "-0.06em", marginLeft: -10 * scale }}>{date.day}</span>
      {date.note ? <span style={{ marginTop: 8 * scale, fontSize: Math.max(38 * scale, 30) }}>{date.note}</span> : null}
    </div>
  );
}

/**
 * The lower edge. A job's shifts lie on it as on a day that runs from six to six. A page
 * that gathers many shows all three, and one that says nothing of shifts just DuIt's red.
 */
function Edge({ shifts, isPlain }: { shifts: readonly JobShift[]; isPlain: boolean }) {
  const START = 6 * 60;
  const inDay = ({ start, end, time }: { start: number; end: number; time: ShiftTime }) => [-DAY_MINUTES, 0, DAY_MINUTES].flatMap((days) => {
    const [from, to] = [Math.max(start + days, START), Math.min(end + days, START + DAY_MINUTES)];
    return to > from ? [{ from, to, time }] : [];
  });
  const bars = shifts.length > 0 ? shifts.map((shift) => ({ ...shift, time: shiftTime(shift) }))
    : isPlain ? [] : [{ start: 6 * 60, end: 14 * 60, time: "day" as const }, { start: 14 * 60, end: 22 * 60, time: "evening" as const }, { start: 22 * 60, end: 30 * 60, time: "night" as const }];
  const at = (minutes: number) => (minutes - START) / DAY_MINUTES * 1200;
  return (
    <div style={{ display: "flex", position: "relative", flexShrink: 0, width: "100%", height: EDGE, background: bars.length > 0 ? LINE : BRAND }}>
      {bars.flatMap(inDay).map(({ from, to, time }) => <div key={`${from}-${to}-${time}`} style={{ position: "absolute", top: 0, left: at(from), width: at(to) - at(from), height: EDGE, background: SHIFT_COLORS[time] }} />)}
    </div>
  );
}
