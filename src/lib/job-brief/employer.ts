import type { JobPosting } from "../schemas/job";

type Company = JobPosting["company"];

// Legal forms that lead many names and say nothing about the company.
const LEGAL_FORM = /^(?:\((?:주|유|재|사|의|학|사복)\)|㈜|주식회사|유한회사|유한책임회사|합자회사|합명회사|재단법인|사단법인|의료법인|학교법인|사회복지법인|협동조합)\s*/;

/** The name without the legal form before it: "(주)한빛" → "한빛". */
export function plainName(name: string): string {
  let plain = name.trim();
  for (;;) {
    const next = plain.replace(LEGAL_FORM, "");
    if (next === plain) break;
    plain = next;
  }
  return plain || name.trim();
}

/** The letter a company's mark shows. */
export function nameInitial(name: string): string {
  const letters = plainName(name).replace(/[^\p{L}\p{N}]/gu, "");
  return letters ? Array.from(letters)[0].toUpperCase() : "?";
}

/** Employers type this figure too, and some of them their capital into it. */
export function employeeCount({ totPsncnt }: Pick<Company, "totPsncnt">): number | null {
  return totPsncnt != null && totPsncnt >= 1 && totPsncnt <= 12_000 ? totPsncnt : null;
}

/** The homepage as a link and as people read it, if it is one: "www.x.com" comes too. */
export function homepage(raw: string): { url: string; label: string } | null {
  const value = raw.trim();
  if (!value || /\s/.test(value)) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
    if (!url.hostname.includes(".") || url.username || url.password) return null;
    return { url: url.toString(), label: `${url.hostname.replace(/^www\./, "")}${url.pathname === "/" ? "" : safeDecode(url.pathname)}` };
  } catch {
    return null;
  }
}

function safeDecode(path: string): string {
  try {
    return decodeURI(path);
  } catch {
    return path;
  }
}
