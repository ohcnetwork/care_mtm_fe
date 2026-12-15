import {
  keepPreviousData,
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useParams } from "@tanstack/react-router";

import { PAGE_SIZE, PLUGIN_SLUG } from "@/config";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import type {
  Household,
  HouseholdCreate,
  HouseholdWrite,
  PdsHouseholdImport,
  PeopleFilters,
  PersonCreate,
  VisitStatus,
} from "@/types";
import { API, ApiError } from "@/utils/api";

/** Every key starts with the plugin slug: the query cache is the host's. */
const key = (...parts: unknown[]) => [PLUGIN_SLUG, ...parts];

/** Care FE's search delay: a request starts only after typing pauses. */
const SEARCH_DEBOUNCE_MS = 500;

/** Waits, or rejects as soon as the query is cancelled by the next keystroke. */
function wait(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener("abort", () => {
      clearTimeout(timer);
      reject(signal.reason);
    });
  });
}

/** Do not retry what will not change: no access, not found, bad input. */
const retry = (failures: number, error: Error) =>
  !(error instanceof ApiError && error.status >= 400 && error.status < 500) &&
  failures < 2;

export function useArea(areaId: string) {
  return useQuery({
    queryKey: key("area", areaId),
    queryFn: () => API.area(areaId),
    retry,
  });
}

/** A facility, with the user's permissions in it. */
export function useFacility(facilityId: string) {
  return useQuery({
    queryKey: key("facility", facilityId),
    queryFn: () => API.facility(facilityId),
    enabled: !!facilityId,
    staleTime: 60_000,
    retry,
  });
}

/**
 * The household's facility, with the user's permissions in it, when the page
 * is inside that facility: care_tn lets a role there act on the household.
 * Nothing for a household of another facility or of none.
 */
export function useHouseholdFacility(
  household: Pick<Household, "facility"> | undefined,
) {
  const { facilityId = "" } = useParams({ strict: false }) as {
    facilityId?: string;
  };
  // Fetched alongside the household rather than after it: every household
  // page in a facility reads the same facility, so it is usually cached.
  const facility = useFacility(facilityId);
  // Its roles count only for a household of this facility.
  const applies = !!facilityId && household?.facility === facilityId;
  return {
    data: applies ? facility.data : undefined,
    isLoading: applies && facility.isLoading,
  };
}

/** The households of a facility, a page at a time. */
export function useFacilityHouseholds(
  facilityId: string,
  filters: {
    address?: string;
    smart_card_number?: string;
    visit_status?: VisitStatus;
  },
  page: number,
) {
  const username = useCurrentUser()?.username;
  return useQuery({
    queryKey: key("facility-households", facilityId, username, filters, page),
    // As Care FE's query.debounced: each keystroke changes the key, which
    // cancels the waiting request, so only the last search is sent.
    queryFn: async ({ signal }) => {
      if (filters.address || filters.smart_card_number) {
        await wait(SEARCH_DEBOUNCE_MS, signal);
      }
      return API.facilityHouseholds(
        facilityId,
        { limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE, ...filters },
        signal,
      );
    },
    // Keep the current page on screen while the next one loads.
    placeholderData: keepPreviousData,
    retry,
  });
}

export function useFacilityHouseholdStats(facilityId: string) {
  const username = useCurrentUser()?.username;
  return useQuery({
    queryKey: key("facility-households", facilityId, username, "stats"),
    queryFn: ({ signal }) => API.facilityHouseholdStats(facilityId, signal),
    staleTime: 30_000,
    retry,
  });
}

export function useHousehold(areaId: string, householdId: string) {
  return useQuery({
    queryKey: key("household", areaId, householdId),
    queryFn: () => API.household(areaId, householdId),
    retry,
  });
}

export function useMembers(areaId: string, householdId: string) {
  return useQuery({
    queryKey: key("members", areaId, householdId),
    queryFn: () => API.members(areaId, householdId),
    retry,
  });
}

export function useFindPeople(
  areaId: string,
  query: { name?: string; phone_number?: string } | null,
) {
  return useQuery({
    queryKey: key("people", areaId, query),
    queryFn: () => API.findPeople(areaId, query ?? {}),
    enabled: query !== null,
    retry,
  });
}

/** A household edit can change how it shows in any facility list. */
function useRefreshLists() {
  const client = useQueryClient();
  return () =>
    client.invalidateQueries({ queryKey: key("facility-households") });
}

/** Adds a household to a facility, in one of the areas it can register in. */
export function useCreateHousehold(facilityId: string) {
  const client = useQueryClient();
  const refresh = useRefreshLists();
  return useMutation({
    mutationFn: (body: HouseholdCreate) =>
      API.createFacilityHousehold(facilityId, body),
    networkMode: "always",
    retry: false,
    onSuccess: (household) => {
      // The household page opens next; it need not fetch it again.
      client.setQueryData(
        key("household", household.organization, household.id),
        household,
      );
      return Promise.all([
        refresh(),
        // The area picker lists areas with their household counts.
        client.invalidateQueries({
          queryKey: key("facility-areas", facilityId),
        }),
      ]);
    },
  });
}

export function useImportPdsHousehold(areaId: string) {
  const client = useQueryClient();
  const refresh = useRefreshLists();
  return useMutation({
    mutationFn: (body: PdsHouseholdImport) =>
      API.importPdsHousehold(areaId, body),
    gcTime: 0,
    networkMode: "always",
    retry: false,
    onSuccess: (household) => {
      client.setQueryData(key("household", areaId, household.id), household);
      return Promise.all([
        refresh(),
        client.invalidateQueries({
          queryKey: key("members", areaId, household.id),
        }),
      ]);
    },
  });
}

export function useUpdateHousehold(areaId: string, householdId: string) {
  const client = useQueryClient();
  const refresh = useRefreshLists();
  return useMutation({
    mutationFn: (body: HouseholdWrite) =>
      API.updateHousehold(areaId, householdId, body),
    networkMode: "always",
    retry: false,
    onSuccess: (household) => {
      client.setQueryData(key("household", areaId, householdId), household);
      return refresh();
    },
  });
}

export function useAddMember(areaId: string, householdId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (personId: string) =>
      API.addMember(areaId, householdId, personId),
    networkMode: "always",
    retry: false,
    onSuccess: () =>
      client.invalidateQueries({
        queryKey: key("members", areaId, householdId),
      }),
  });
}

/**
 * Registers a person in Care and adds them to the household. care_tn does
 * both in one transaction, so a failure leaves no one half registered.
 */
export function useCreateMember(areaId: string, householdId: string) {
  const client = useQueryClient();
  const refresh = useRefreshLists();
  return useMutation({
    mutationFn: (body: PersonCreate) =>
      API.createMember(areaId, householdId, body),
    networkMode: "always",
    retry: false,
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({
          queryKey: key("members", areaId, householdId),
        }),
        // The new member can become the family head, which lists show.
        client.invalidateQueries({
          queryKey: key("household", areaId, householdId),
        }),
        refresh(),
      ]),
  });
}

/**
 * The areas a facility can register households in: debounced, cancelled by
 * the next keystroke. Without a search, the areas it already has households in.
 */
export function useFacilityAreas(facilityId: string, search: string) {
  const text = search.trim();
  return useQuery({
    queryKey: key("facility-areas", facilityId, text),
    queryFn: async ({ signal }) => {
      if (text) await wait(SEARCH_DEBOUNCE_MS, signal);
      return API.facilityAreas(facilityId, text, { signal });
    },
    enabled: !!facilityId,
    placeholderData: keepPreviousData,
    retry,
  });
}

/** Care FE's form search: debounced, cancelled by the next keystroke. */
export function usePatientForms(
  facilityId: string,
  title: string,
  enabled: boolean,
) {
  return useQuery({
    queryKey: key("patient-forms", facilityId, title),
    queryFn: async ({ signal }) => {
      if (title) await wait(SEARCH_DEBOUNCE_MS, signal);
      return API.patientForms(facilityId, title, { signal });
    },
    enabled: enabled && !!facilityId,
    placeholderData: keepPreviousData,
  });
}

/** One page of a facility's people. */
export function usePeople(
  facilityId: string,
  filters: PeopleFilters,
  page: number,
) {
  return useQuery({
    queryKey: key("people", facilityId, filters, page),
    // As Care FE's query.debounced: each keystroke changes the key, which
    // cancels the waiting request, so only the last search is sent.
    queryFn: async ({ signal }) => {
      if (filters.name || filters.identifier) {
        await wait(SEARCH_DEBOUNCE_MS, signal);
      }
      return API.people(
        facilityId,
        {
          ...filters,
          limit: PAGE_SIZE,
          offset: (page - 1) * PAGE_SIZE,
        },
        signal,
      );
    },
    // Keep the current page on screen while the next one loads.
    placeholderData: keepPreviousData,
    retry,
  });
}

/** Care FE's tag search: debounced, cancelled by the next keystroke. */
export function usePatientTags(
  facilityId: string,
  { search, parent }: { search?: string; parent?: string },
  enabled: boolean,
) {
  return useQuery({
    queryKey: key("patient-tags", facilityId, search, parent),
    queryFn: async ({ signal }) => {
      if (search) await wait(SEARCH_DEBOUNCE_MS, signal);
      return API.patientTags(
        facilityId,
        { display: search, parent },
        { signal },
      );
    },
    enabled: enabled && !!facilityId,
    placeholderData: keepPreviousData,
  });
}

/** Care's identifier configs, which rarely change: fetched once a session. */
export function useIdentifierConfigs() {
  return useQuery({
    queryKey: key("identifier-configs"),
    queryFn: () => API.identifierConfigs(),
    staleTime: Infinity,
    retry,
  });
}

/** Tags by id, as Care FE names the tags in a list filter's URL. */
export function useTagsByIds(ids: string[]) {
  return useQueries({
    queries: ids.map((id) => ({
      queryKey: key("tag", id),
      queryFn: () => API.tag(id),
      staleTime: Infinity,
      retry,
    })),
  });
}
