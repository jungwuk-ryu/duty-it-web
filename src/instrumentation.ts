/** Runs once when the server starts, before the first request. */
export async function register() {
  // In a file of its own, as the same code is built for the edge runtime, which has no node:net.
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.NEXT_PHASE !== "phase-production-build") {
    const { start } = await import("./instrumentation-node");
    start();
  }
}
