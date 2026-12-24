export type Snapshot<T> = {
  /** The last result, or the first one once it is there. */
  get(): Promise<T>;
  /** The same, or null when the first result takes longer than `ms` or fails. */
  within(ms: number): Promise<T | null>;
  /** One no older than `ms`. Waits for a new one where the last is, and fails with it. */
  fresh(ms: number): Promise<T>;
};

/**
 * Keeps the last result of `load` for everyone to share. Once it is older than `ttl`
 * the next reader starts a refresh, and is served the old one meanwhile: only the very
 * first result is waited for. After failures the old one stays until `maxAge`, and is
 * tried again every `retryAfter`: ten times as often once there is nothing to show.
 */
export function createSnapshot<T>(
  load: () => Promise<T>,
  { ttl, maxAge, retryAfter = 30_000, now = Date.now }: { ttl: number; maxAge: number; retryAfter?: number; now?: () => number },
): Snapshot<T> {
  let last: { value: T; at: number } | null = null;
  let pending: Promise<T> | null = null;
  let failedAt = -Infinity;
  let failure: unknown;

  function refresh(): Promise<T> {
    pending ??= load().then(
      (value) => { last = { value, at: now() }; return value; },
      (error: unknown) => { failure = error; failedAt = now(); throw error; },
    ).finally(() => { pending = null; });
    return pending;
  }

  async function get(): Promise<T> {
    const age = last ? now() - last.at : Infinity;
    if (last && age < maxAge) {
      // A failed refresh is told by the next reader who has nothing to fall back on.
      if (age >= ttl && now() - failedAt >= retryAfter) void refresh().catch(() => {});
      return last.value;
    }
    if (pending) return pending;
    if (now() - failedAt < retryAfter / 10) throw failure;
    return refresh();
  }

  return {
    get,
    async fresh(ms) {
      return last && now() - last.at < ms ? last.value : refresh();
    },
    async within(ms) {
      let timer: ReturnType<typeof setTimeout> | undefined;
      const late = new Promise<null>((resolve) => { timer = setTimeout(() => resolve(null), ms); });
      try {
        return await Promise.race([get().catch(() => null), late]);
      } finally {
        clearTimeout(timer);
      }
    },
  };
}
