import {
  useInfiniteQuery,
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { MAX_CHILD_AREAS, PAGE_SIZE, PLUGIN_SLUG, STATUS_TAGS } from "@/config";
import type {
  AadhaarHouseholdImport,
  HouseholdWrite,
  PersonCreate,
} from "@/types";
import { API, ApiError } from "@/utils/api";

/** Every key starts with the plugin slug: the query cache is the host's. */
const key = (...parts: unknown[]) => [PLUGIN_SLUG, ...parts];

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

export function useChildAreas(areaId: string, enabled = true) {
  return useQuery({
    queryKey: key("child-areas", areaId),
    queryFn: () => API.childAreas(areaId, MAX_CHILD_AREAS),
    enabled,
    retry,
  });
}

export interface AreaCount {
  total: number | null;
  verified: number | null;
  /** True when this user has no household access in the area. */
  denied: boolean;
  isLoading: boolean;
}

/**
 * Household counts for several areas at once. care_tn has no count endpoint,
 * so this asks each area for one row and reads `count`: two small requests
 * per area.
 */
export function useAreaCounts(areaIds: string[]): Record<string, AreaCount> {
  const results = useQueries({
    queries: areaIds.flatMap((areaId) => [
      {
        queryKey: key("count", areaId, "all"),
        queryFn: () => API.households(areaId, { limit: 1 }),
        retry,
      },
      {
        queryKey: key("count", areaId, "verified"),
        queryFn: () =>
          API.households(areaId, { limit: 1, tag: STATUS_TAGS.verified }),
        retry,
      },
    ]),
  });

  const counts: Record<string, AreaCount> = {};
  areaIds.forEach((areaId, index) => {
    const all = results[index * 2];
    const verified = results[index * 2 + 1];
    counts[areaId] = {
      total: all?.data?.count ?? null,
      verified: verified?.data?.count ?? null,
      denied: all?.error instanceof ApiError && all.error.status === 403,
      isLoading: !!all?.isLoading || !!verified?.isLoading,
    };
  });
  return counts;
}

export function useHouseholds(areaId: string, tag: string | undefined) {
  return useInfiniteQuery({
    queryKey: key("households", areaId, tag ?? "all"),
    queryFn: ({ pageParam }) =>
      API.households(areaId, { limit: PAGE_SIZE, offset: pageParam, tag }),
    initialPageParam: 0,
    getNextPageParam: (lastPage, pages) => {
      const loaded = pages.reduce((sum, page) => sum + page.results.length, 0);
      return loaded < lastPage.count ? loaded : undefined;
    },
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

/** Lists and counts for an area change whenever one of its households does. */
function useRefreshArea(areaId: string) {
  const client = useQueryClient();
  return () =>
    Promise.all([
      client.invalidateQueries({ queryKey: key("households", areaId) }),
      client.invalidateQueries({ queryKey: key("count", areaId) }),
    ]);
}

export function useCreateHousehold(areaId: string) {
  const refresh = useRefreshArea(areaId);
  return useMutation({
    mutationFn: (body: HouseholdWrite) => API.createHousehold(areaId, body),
    onSuccess: refresh,
  });
}

export function useImportRationShop(areaId: string, dryRun: boolean) {
  const refresh = useRefreshArea(areaId);
  return useMutation({
    mutationFn: (shopCode: string) =>
      API.importRationShop(areaId, shopCode, dryRun),
    networkMode: "always",
    retry: false,
    onSuccess: (result) => {
      if (!result.dry_run) return refresh();
    },
  });
}

export function useImportAadhaarHousehold(areaId: string) {
  const client = useQueryClient();
  const refresh = useRefreshArea(areaId);
  return useMutation({
    mutationFn: (body: AadhaarHouseholdImport) =>
      API.importAadhaarHousehold(areaId, body),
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
  const refresh = useRefreshArea(areaId);
  return useMutation({
    mutationFn: (body: HouseholdWrite) =>
      API.updateHousehold(areaId, householdId, body),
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
    onSuccess: () =>
      client.invalidateQueries({
        queryKey: key("members", areaId, householdId),
      }),
  });
}

export function useRemoveMember(areaId: string, householdId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (personId: string) =>
      API.removeMember(areaId, householdId, personId),
    onSuccess: () =>
      client.invalidateQueries({
        queryKey: key("members", areaId, householdId),
      }),
  });
}

/** The person was registered but could not be linked to the household. */
export class LinkFailedError extends Error {
  personName: string;

  constructor(personName: string) {
    super("Registered, but not linked to the household");
    this.name = "LinkFailedError";
    this.personName = personName;
  }
}

/** Registers a person in Care, then links them to the household. */
export function useCreateMember(areaId: string, householdId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (body: PersonCreate) => {
      const person = await API.createPerson(body);
      try {
        await API.addMember(areaId, householdId, person.id);
      } catch {
        // The person now exists in Care. Say so, or a retry makes a duplicate.
        throw new LinkFailedError(person.name);
      }
      return person;
    },
    onSuccess: () =>
      client.invalidateQueries({
        queryKey: key("members", areaId, householdId),
      }),
  });
}
