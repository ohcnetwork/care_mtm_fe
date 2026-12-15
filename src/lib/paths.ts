import { useParams } from "@tanstack/react-router";
import { useMemo } from "react";

/**
 * Every page lives under a facility, so Care FE keeps its sidebar on screen.
 * A household's API routes need the area it is registered in, so its pages
 * carry that id in the URL; the page does not show it.
 */
export function makePaths(facilityId: string) {
  const base = `/facility/${facilityId}/mtm/households`;
  const patients = `/facility/${facilityId}/patient`;
  return {
    households: () => base,
    newHousehold: () => `${base}/new`,
    people: () => `/facility/${facilityId}/mtm/people`,
    household: (areaId: string, householdId: string) =>
      `${base}/${areaId}/${householdId}`,
    addPerson: (areaId: string, householdId: string) =>
      `${base}/${areaId}/${householdId}/add-person`,
    /** Care FE's own patient pages, where tags and forms are managed. */
    patient: (patientId: string) => `${patients}/${patientId}`,
    /** Close and Submit on Care's form page come back to `returnTo`. */
    patientForm: (
      patientId: string,
      questionnaireId: string,
      returnTo: string,
    ) =>
      `${patients}/${patientId}/questionnaire/${questionnaireId}?${new URLSearchParams({ return_to: returnTo })}`,
  };
}

export type Paths = ReturnType<typeof makePaths>;

/** Paths under the facility in the current URL. */
export function usePaths(): Paths {
  const { facilityId = "" } = useParams({ strict: false }) as {
    facilityId?: string;
  };
  return useMemo(() => makePaths(facilityId), [facilityId]);
}
