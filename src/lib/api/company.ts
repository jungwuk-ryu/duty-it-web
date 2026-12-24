import "server-only";

import { cache } from "react";
import { notFound } from "next/navigation";
import { JobCompanySchema } from "../schemas/job";
import { normalizeViewEventId } from "./viewGuard";

/** An employer by its id, also when it has nothing open. */
export const fetchCompany = cache(async (value: string) => {
  const id = normalizeViewEventId(value);
  if (!id) notFound();
  const response = await fetch(`${process.env.API_BASE}/v1/companies/${id}`, {
    next: { revalidate: 300 }, signal: AbortSignal.timeout(15_000),
  });
  if (response.status === 404) notFound();
  if (!response.ok) throw new Error(`Failed to fetch company: ${response.status}`);
  return JobCompanySchema.parse(await response.json());
});
