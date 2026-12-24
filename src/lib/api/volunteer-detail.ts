import "server-only";

import { notFound } from "next/navigation";
import { cache } from "react";
import { VolunteerDetailSchema, VolunteerOrganizationSchema } from "../schemas/volunteer";
import { normalizeViewEventId } from "./viewGuard";
import { getVolunteerData, VolunteersFetchError } from "./volunteers";

const orNotFound = async <Value>(result: Promise<Value>) => {
  try {
    return await result;
  } catch (error) {
    if (error instanceof VolunteersFetchError && error.status === 404) notFound();
    throw error;
  }
};

/** A program with its sessions. Shared by a page and its metadata. */
export const fetchVolunteer = cache((value: string) => {
  const id = normalizeViewEventId(value);
  if (!id) notFound();
  return orNotFound(getVolunteerData(`/${id}`, VolunteerDetailSchema));
});

export const fetchVolunteerOrganization = cache((value: string) => {
  const id = normalizeViewEventId(value);
  if (!id) notFound();
  return orNotFound(getVolunteerData(`/organizations/${id}`, VolunteerOrganizationSchema));
});
