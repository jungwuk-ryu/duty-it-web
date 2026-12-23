/** Runs once when the server starts, before the first request. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NEXT_PHASE === "phase-production-build") return;

  // Node gives each address of a host 250 ms to connect before it gives up on all of
  // them, which is too short for a busy machine.
  const { setDefaultAutoSelectFamilyAttemptTimeout } = await import("node:net");
  setDefaultAutoSelectFamilyAttemptTimeout(2_000);

  // Read every event, posting and program now, for the first visitors to find them read. The
  // server does not wait for it, and the pages try again if it fails.
  const [{ getEventMarketSoon }, { getJobMarketSoon }, { getVolunteerMarketSoon }] = await Promise.all([
    import("./lib/api/event-market"), import("./lib/api/job-market"), import("./lib/api/volunteers"),
  ]);
  void getEventMarketSoon();
  void getJobMarketSoon();
  void getVolunteerMarketSoon();
}
