/**
 * The address of a picture on DuIt's own server, or null for any other. File names may be
 * Korean: the address is encoded, as a preload header takes no other letters.
 */
export function uploadUrl(src: string | null | undefined): string | null {
  try {
    const url = new URL(src?.trim() ?? "");
    return url.protocol === "https:" && url.hostname === "api.dutyit.net" && url.pathname.startsWith("/uploads/") ? url.href : null;
  } catch {
    return null;
  }
}
