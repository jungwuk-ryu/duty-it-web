// By what the server knows a browser again that opened somebody's days off. It says nothing of
// who it is, and a link for one person opens only where it was opened first.

const VIEWER_KEY = "duit-viewer";
const OPENED_KEY = "duit-opened-days-off";
const KEPT = 50;

/** While nothing can be stored, this page alone is the viewer. */
let unkept: string | undefined;

const newViewer = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, "0")).join("");

/** Stored before it is used: whoever got no answer can ask again as the same one. */
export function getViewer(): string {
  try {
    const kept = localStorage.getItem(VIEWER_KEY);
    if (kept && /^[a-f0-9]{32}$/.test(kept)) return kept;
    const viewer = unkept ?? newViewer();
    localStorage.setItem(VIEWER_KEY, viewer);
    return viewer;
  } catch {
    return unkept ??= newViewer();
  }
}

export function canKeepViewer(): boolean {
  try {
    getViewer();
    return localStorage.getItem(VIEWER_KEY) != null;
  } catch {
    return false;
  }
}

function readOpened(): string[] {
  try {
    const opened: unknown = JSON.parse(localStorage.getItem(OPENED_KEY) ?? "[]");
    return Array.isArray(opened) ? opened.filter((token) => typeof token === "string") : [];
  } catch {
    return [];
  }
}

export function hasOpened(token: string): boolean {
  return readOpened().includes(token);
}

export function rememberOpened(token: string): void {
  try {
    localStorage.setItem(OPENED_KEY, JSON.stringify([token, ...readOpened().filter((other) => other !== token)].slice(0, KEPT)));
  } catch { /* It asks once more next time. */ }
}
