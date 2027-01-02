/** What became of a question about a link. */
export type Answer<Result> = { status: "open"; result: Result } | { status: "closed" } | { status: "failed" };

/** Asks the web server, with the address in the body, where no log keeps it. */
export async function askAboutLink<Result>(path: "duty" | "days-off", body: Record<string, string>): Promise<Answer<Result>> {
  try {
    const response = await fetch(`/api/shared-links/${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (response.status === 404) return { status: "closed" };
    return response.ok ? { status: "open", result: await response.json() as Result } : { status: "failed" };
  } catch {
    return { status: "failed" };
  }
}
