import { CORE_API, HOUSEHOLD_API } from "@/config";
import type {
  Area,
  Household,
  HouseholdMember,
  HouseholdStats,
  HouseholdWrite,
  Paginated,
  PdsHouseholdImport,
  PdsHouseholdPreview,
  Person,
  PersonCreate,
  RationShopImportResult,
  VisitStatus,
} from "@/types";

const STAFF_TOKEN_KEY = "care_access_token";

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
type Query = Record<string, string | number | boolean | undefined | null>;

export class ApiError extends Error {
  status: number;
  data: unknown;

  constructor(status: number, data: unknown, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
  }
}

/** Status 0: the request never reached the server. */
export const isOffline = (error: unknown) =>
  error instanceof ApiError && error.status === 0;

export const isForbidden = (error: unknown) =>
  error instanceof ApiError && error.status === 403;

export const isNotFound = (error: unknown) =>
  error instanceof ApiError && error.status === 404;

/** Read a diagnostic explicitly classified by the Care household API. */
export function readHouseholdProviderError(
  error: unknown,
  provider: "nhm" | "pds",
): string | undefined {
  if (!(error instanceof ApiError) || ![502, 503].includes(error.status))
    return;
  const { data } = error;
  if (
    data &&
    typeof data === "object" &&
    "code" in data &&
    typeof data.code === "string" &&
    data.code.startsWith(`${provider}_`) &&
    "detail" in data &&
    typeof data.detail === "string" &&
    data.detail.trim()
  ) {
    return data.detail;
  }
}

/**
 * Pulls a readable message out of the error shapes Care returns: DRF's
 * `detail`, DRF field errors, and the `errors` list of pydantic resources.
 */
export function readErrorMessage(status: number, data: unknown): string {
  if (data && typeof data === "object") {
    const record = data as Record<string, unknown>;
    if (typeof record.detail === "string") return record.detail;
    if (Array.isArray(record.errors)) {
      const messages = record.errors
        .map((entry) => {
          if (!entry || typeof entry !== "object") return null;
          const { msg, loc } = entry as { msg?: unknown; loc?: unknown };
          if (typeof msg !== "string") return null;
          const field = Array.isArray(loc) ? loc.join(".") : "";
          return field ? `${field}: ${msg}` : msg;
        })
        .filter(Boolean);
      if (messages.length) return messages.join("; ");
    }
    for (const [field, value] of Object.entries(record)) {
      const first = Array.isArray(value) ? value[0] : value;
      if (typeof first === "string") {
        return field === "non_field_errors" ? first : `${field}: ${first}`;
      }
    }
  }
  return `Request failed with status ${status}`;
}

async function request<T>(
  path: string,
  method: Method = "GET",
  body?: unknown,
  query?: Query,
  options?: Pick<RequestInit, "cache" | "signal">,
): Promise<T> {
  let url = `${window.CARE_API_URL ?? ""}${path}`;
  if (query) {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        search.append(key, String(value));
      }
    }
    const qs = search.toString();
    if (qs) url += `?${qs}`;
  }

  const token = localStorage.getItem(STAFF_TOKEN_KEY);

  let response: Response;
  try {
    response = await fetch(url, {
      ...options,
      method,
      headers: {
        Accept: "application/json",
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, null, "Could not reach the server");
  }

  // Read text first so empty 204 bodies and HTML error pages do not throw.
  const text = await response.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    throw new ApiError(
      response.status,
      data,
      readErrorMessage(response.status, data),
    );
  }
  return data as T;
}

const households = (areaId: string) =>
  `${HOUSEHOLD_API}/organizations/${areaId}/households`;

export const API = {
  area: (areaId: string) =>
    request<Area>(`${CORE_API}/organization/${areaId}/`),

  childAreas: (areaId: string, limit: number) =>
    request<Paginated<Area>>(`${CORE_API}/organization/`, "GET", undefined, {
      parent: areaId,
      org_type: "govt",
      limit,
    }),

  households: (
    areaId: string,
    query: {
      limit: number;
      offset?: number;
      tag?: string;
      address?: string;
      visit_status?: VisitStatus;
    },
    signal?: AbortSignal,
  ) =>
    request<Paginated<Household>>(
      `${households(areaId)}/`,
      "GET",
      undefined,
      query,
      { signal },
    ),

  householdStats: (organizationIds: string[], signal?: AbortSignal) =>
    request<{ results: HouseholdStats[] }>(
      `${HOUSEHOLD_API}/households/stats/`,
      "POST",
      { organization_ids: organizationIds },
      undefined,
      { signal },
    ),

  household: (areaId: string, householdId: string) =>
    request<Household>(`${households(areaId)}/${householdId}/`),

  createHousehold: (areaId: string, body: HouseholdWrite) =>
    request<Household>(`${households(areaId)}/`, "POST", body),

  importRationShop: (areaId: string, shopCode: string, dryRun: boolean) =>
    request<RationShopImportResult>(
      `${households(areaId)}/import-nhm/`,
      "POST",
      {
        ration_shop_code: shopCode,
        dry_run: dryRun,
      },
    ),

  lookupAadhaarHousehold: (
    areaId: string,
    aadhaar: string,
    householdId?: string,
    signal?: AbortSignal,
  ) =>
    request<PdsHouseholdPreview>(
      `${households(areaId)}/lookup-aadhaar/`,
      "POST",
      { aadhaar, ...(householdId ? { household_id: householdId } : {}) },
      undefined,
      { cache: "no-store", signal },
    ),

  lookupRationCardHousehold: (
    areaId: string,
    rationCardNumber: string,
    householdId?: string,
    signal?: AbortSignal,
  ) =>
    request<PdsHouseholdPreview>(
      `${households(areaId)}/lookup-ration-card/`,
      "POST",
      {
        ration_card_number: rationCardNumber,
        ...(householdId ? { household_id: householdId } : {}),
      },
      undefined,
      { cache: "no-store", signal },
    ),

  importPdsHousehold: (areaId: string, body: PdsHouseholdImport) =>
    request<Household>(
      `${households(areaId)}/import-pds/`,
      "POST",
      body,
      undefined,
      { cache: "no-store" },
    ),

  updateHousehold: (
    areaId: string,
    householdId: string,
    body: HouseholdWrite,
  ) =>
    request<Household>(`${households(areaId)}/${householdId}/`, "PATCH", body),

  members: (areaId: string, householdId: string) =>
    request<Paginated<HouseholdMember>>(
      `${households(areaId)}/${householdId}/patients/`,
      "GET",
      undefined,
      { limit: 100 },
    ),

  addMember: (areaId: string, householdId: string, personId: string) =>
    request<null>(
      `${households(areaId)}/${householdId}/patients/${personId}/`,
      "PUT",
    ),

  removeMember: (areaId: string, householdId: string, personId: string) =>
    request<null>(
      `${households(areaId)}/${householdId}/patients/${personId}/`,
      "DELETE",
    ),

  /** People already registered in Care within this area. */
  findPeople: (
    areaId: string,
    query: { name?: string; phone_number?: string },
  ) =>
    request<Paginated<Person>>(`${CORE_API}/patient/`, "GET", undefined, {
      organization: areaId,
      limit: 10,
      ...query,
    }),

  createPerson: (body: PersonCreate) =>
    request<Person>(`${CORE_API}/patient/`, "POST", body),
};
