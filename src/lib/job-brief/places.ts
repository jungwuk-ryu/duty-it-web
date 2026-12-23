/** The regions postings name, by the short names people use. */
export const REGION_LABELS: Record<string, string> = {
  서울특별시: "서울",
  부산광역시: "부산",
  대구광역시: "대구",
  인천광역시: "인천",
  광주광역시: "광주",
  대전광역시: "대전",
  울산광역시: "울산",
  세종특별자치시: "세종",
  경기도: "경기",
  강원도: "강원",
  강원특별자치도: "강원",
  충청북도: "충북",
  충청남도: "충남",
  전라북도: "전북",
  전북특별자치도: "전북",
  전라남도: "전남",
  // The region that 광주광역시 and 전라남도 merged into.
  전남광주통합특별시: "전남광주",
  경상북도: "경북",
  경상남도: "경남",
  제주특별자치도: "제주",
};

/**
 * The regions of a posting that is open in several: "서울, 부산, 경기도". An address
 * can hold commas too, but its parts are longer.
 */
export function getWorkplaces(value: string): string[] {
  const places = value.split(",").map((place) => place.replace(/\s+/g, " ").trim());
  return places.length > 1 && places.every((place) => place !== "" && place.length <= 8 && !place.includes(" "))
    ? places.map((place) => REGION_LABELS[place] ?? place)
    : [];
}
