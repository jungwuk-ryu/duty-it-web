/** The nearest station, as Work24 writes it: `3호선 정발산 2번출구 500M`. */
export type JobStation = {
  /** `3호선`, `경의중앙선`. Cities share line numbers, so it has no color. */
  line: string;
  /** `정발산역` */
  name: string;
  /** `2번 출구` */
  exit: string | null;
  /** `500m`, `1km` */
  distance: string | null;
};

// Where there is a subway. Elsewhere employers name the station people change
// trains at, as if the hospital stood beside it.
const SUBWAY_REGION = /서울|경기|인천|부산|대구|대전|광주|울산|천안|아산|춘천|양산|김해|경산|구미|칠곡/;

/** Null where `address` has no subway to be near. */
export function parseStation(raw: string, address: string): JobStation | null {
  const region = address.split(" ").slice(0, 2).join(" ");
  if (!SUBWAY_REGION.test(region)) return null;
  const match = /^(\S+(?:호선|선|철도|라인))\s+(.+?)(?:\s*(\d+(?:-\d+)?)\s*번?\s*출구)?(?:\s*([\d.]+)\s*(k?m))?$/i
    .exec(raw.replace(/\s+/g, " ").trim());
  if (!match) return null;
  const name = match[2].trim();
  return {
    line: match[1],
    name: /역(?:\s*\(.*\))?$/.test(name) ? name : `${name}역`,
    exit: match[3] == null ? null : `${match[3]}번 출구`,
    distance: match[4] == null ? null : `${match[4]}${match[5].toLowerCase()}`,
  };
}
