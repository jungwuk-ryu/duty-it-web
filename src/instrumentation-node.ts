import { setDefaultAutoSelectFamilyAttemptTimeout } from "node:net";
import { getEventMarketSoon } from "./lib/api/event-market";
import { getJobMarketSoon } from "./lib/api/job-market";
import { getVolunteerMarketSoon } from "./lib/api/volunteer-market";

export function start() {
  // Node gives each address of a host 250 ms to connect before it gives up on all of
  // them, which is too short for a busy machine.
  setDefaultAutoSelectFamilyAttemptTimeout(2_000);

  // Read every event, posting and program now, for the first visitors to find them read. The
  // server does not wait for it, and the pages try again if it fails.
  void getEventMarketSoon();
  void getJobMarketSoon();
  void getVolunteerMarketSoon();
}
