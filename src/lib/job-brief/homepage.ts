import { domainToUnicode } from "node:url";

/** The homepage as a link and as people read it, if it is one: "www.x.com" comes too. */
export function homepage(raw: string): { url: string; label: string } | null {
  const value = raw.trim();
  if (!value || /\s/.test(value)) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
    if (!url.hostname.includes(".") || url.username || url.password) return null;
    return { url: url.toString(), label: `${readableHost(url.hostname).replace(/^www\./, "")}${url.pathname === "/" ? "" : safeDecode(url.pathname)}` };
  } catch {
    return null;
  }
}

/** `xn--bj0bj06e.kr` as `한글.kr`. Letters of other scripts stay encoded, as they can pass for Latin ones. */
function readableHost(host: string): string {
  const name = domainToUnicode(host);
  return /^[\p{Script=Hangul}a-z\d.-]+$/u.test(name) ? name : host;
}

function safeDecode(path: string): string {
  try {
    return decodeURI(path);
  } catch {
    return path;
  }
}
