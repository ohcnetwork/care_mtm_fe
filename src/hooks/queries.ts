import {
  type QueryFunctionContext,
  useInfiniteQuery,
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  HOUSEHOLD_STATS_BATCH_SIZE,
  MAX_CHILD_AREAS,
  PAGE_SIZE,
  PLUGIN_SLUG,
} from "@/config";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import type {
  HouseholdStats,
  HouseholdWrite,
  PdsHouseholdImport,
  PersonCreate,
  VisitStatus,
} from "@/types";
import { API, ApiError, isForbidden } from "@/utils/api";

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

export type AreaStatsState =
  | { state: "ready"; counts: HouseholdStats }
  | { state: "loading" | "denied" | "failed" };

/** Requests the full subtree totals in one batch for a typical survey screen. */
export function useAreaStats(
  areaIds: string[],
  enabled = true,
): Record<string, AreaStatsState> {
  const username = useCurrentUser()?.username;
  const ids = Array.from(new Set(areaIds)).sort();
  const batches: string[][] = [];
  for (
    let offset = 0;
    offset < ids.length;
    offset += HOUSEHOLD_STATS_BATCH_SIZE
  ) {
    batches.push(ids.slice(offset, offset + HOUSEHOLD_STATS_BATCH_SIZE));
  }
  const results = useQueries({
    queries: batches.map((batch) => ({
      queryKey: key("household-stats", username, batch),
      queryFn: ({ signal }: QueryFunctionContext) =>
        API.householdStats(batch, signal),
      enabled,
      staleTime: 30_000,
      retry,
    })),
  });

  const stats: Record<string, AreaStatsState> = {};
  batches.forEach((batch, index) => {
    const result = results[index];
    const byId = new Map(
      result.data?.results.map((counts) => [counts.organization, counts]),
    );
    for (const areaId of batch) {
      const counts = byId.get(areaId);
      if (counts) {
        stats[areaId] = { state: "ready", counts };
      } else if (result.data || isForbidden(result.error)) {
        stats[areaId] = { state: "denied" };
      } else {
        stats[areaId] = { state: result.isError ? "failed" : "loading" };
      }
    }
  });
  return stats;
}

export function useHouseholds(
  areaId: string,
  filters: { address?: string; visit_status?: VisitStatus },
) {
  const username = useCurrentUser()?.username;
  return useInfiniteQuery({
    queryKey: key("households", areaId, username, filters),
    queryFn: ({ pageParam, signal }) =>
      API.households(
        areaId,
        { limit: PAGE_SIZE, offset: pageParam, ...filters },
        signal,
      ),
    initialPageParam: 0,
    getNextPageParam: (lastPage, pages) => {
      const loaded = pages.reduce((sum, page) => sum + page.results.length, 0);
      if (lastPage.results.length > 0 && loaded < lastPage.count) return loaded;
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

/** A local edit can affect stats for any ancestor shown in a cached batch. */
function useRefreshArea(areaId: string) {
  const client = useQueryClient();
  return (refreshStats: boolean) =>
    Promise.all([
      client.invalidateQueries({ queryKey: key("households", areaId) }),
      ...(refreshStats
        ? [client.invalidateQueries({ queryKey: key("household-stats") })]
        : []),
    ]);
}

export function useCreateHousehold(areaId: string) {
  const refresh = useRefreshArea(areaId);
  return useMutation({
    mutationFn: (body: HouseholdWrite) => API.createHousehold(areaId, body),
    networkMode: "always",
    retry: false,
    onSuccess: () => refresh(true),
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
      if (!result.dry_run) return refresh(true);
    },
  });
}

export function useImportPdsHousehold(areaId: string) {
  const client = useQueryClient();
  const refresh = useRefreshArea(areaId);
  return useMutation({
    mutationFn: (body: PdsHouseholdImport) =>
      API.importPdsHousehold(areaId, body),
    gcTime: 0,
    networkMode: "always",
    retry: false,
    onSuccess: (household) => {
      client.setQueryData(key("household", areaId, household.id), household);
      return Promise.all([
        refresh(true),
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
    networkMode: "always",
    retry: false,
    onSuccess: (household, changes) => {
      client.setQueryData(key("household", areaId, householdId), household);
      return refresh(changes.tags !== undefined);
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

export function useRemoveMember(areaId: string, householdId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (personId: string) =>
      API.removeMember(areaId, householdId, personId),
    networkMode: "always",
    retry: false,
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
    networkMode: "always",
    retry: false,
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
