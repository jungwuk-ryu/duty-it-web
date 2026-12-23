import { getWorkplaces, REGION_LABELS } from "./job-brief/places";

function cleanText(value: string) {
    return value.replace(/\s+/g, " ").trim();
}

export function getJobLocationSummary(value: string): string {
    const places = getWorkplaces(value);
    if (places.length > 0) return `${places[0]} 외 ${places.length - 1}곳`;
    const address = cleanText(value).replace(/^(?:\(\d{5}\)|\d{5})\s*/, "");
    if (!address) return "근무지 미등록";
    const [region, district] = address.split(" ");
    const shortRegion = REGION_LABELS[region]
        ?? (Object.values(REGION_LABELS).includes(region) || /(?:특별시|광역시|자치시|자치도|[시도])$/.test(region) ? region : null);
    // Keep unrecognized formats intact instead of guessing a worksite.
    if (!shortRegion) return address;
    if (district && /^[가-힣]+[시군구]$/.test(district)) return `${shortRegion} ${district}`;
    return shortRegion === "세종" ? shortRegion : address;
}
