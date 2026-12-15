import { CORE_API, HOUSEHOLD_API } from "@/config";
import type {
  Area,
  AreaOption,
  FacilityAccess,
  FacilityHouseholdStats,
  Household,
  HouseholdCreate,
  HouseholdMember,
  HouseholdWrite,
  IdentifierConfig,
  Paginated,
  PdsHouseholdImport,
  PdsHouseholdPreview,
  Person,
  PeopleFilters,
  PersonCreate,
  PersonLink,
  QuestionnaireSummary,
  TagOption,
  VisitStatus,
} from "@/types";

const STAFF_TOKEN_KEY = "care_access_token";

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
type QueryValue = string | number | boolean | undefined | null;
/** An array repeats the key, as Django REST framework reads list filters. */
type Query = Record<string, QueryValue | string[]>;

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

/** The first message of one DRF field error, to show next to that field. */
export function readFieldError(
  error: unknown,
  field: string,
): string | undefined {
  if (!(error instanceof ApiError) || error.status !== 400) return;
  const { data } = error;
  if (!data || typeof data !== "object") return;
  const value = (data as Record<string, unknown>)[field];
  const first = Array.isArray(value) ? value[0] : value;
  if (typeof first === "string") return first;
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
      for (const item of Array.isArray(value) ? value : [value]) {
        if (item !== undefined && item !== null && item !== "") {
          search.append(key, String(item));
        }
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

  facility: (facilityId: string) =>
    request<FacilityAccess>(`${CORE_API}/facility/${facilityId}/`),

  /** The households linked to a facility, across every area. */
  facilityHouseholds: (
    facilityId: string,
    query: {
      limit: number;
      offset?: number;
      tag?: string;
      address?: string;
      smart_card_number?: string;
      visit_status?: VisitStatus;
    },
    signal?: AbortSignal,
  ) =>
    request<Paginated<Household>>(
      `${HOUSEHOLD_API}/facilities/${facilityId}/households/`,
      "GET",
      undefined,
      query,
      { signal },
    ),

  createFacilityHousehold: (facilityId: string, body: HouseholdCreate) =>
    request<Household>(
      `${HOUSEHOLD_API}/facilities/${facilityId}/households/`,
      "POST",
      body,
    ),

  /**
   * The areas a facility can register households in. Without a search, the
   * areas that already hold its households.
   */
  facilityAreas: (
    facilityId: string,
    search: string,
    options?: Pick<RequestInit, "signal">,
  ) =>
    request<Paginated<AreaOption>>(
      `${HOUSEHOLD_API}/facilities/${facilityId}/areas/`,
      "GET",
      undefined,
      { search, limit: 20 },
      options,
    ),

  facilityHouseholdStats: (facilityId: string, signal?: AbortSignal) =>
    request<FacilityHouseholdStats>(
      `${HOUSEHOLD_API}/facilities/${facilityId}/households/stats/`,
      "GET",
      undefined,
      undefined,
      { signal },
    ),

  household: (areaId: string, householdId: string) =>
    request<Household>(`${households(areaId)}/${householdId}/`),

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

  /** Registers a person in Care and adds them to the household, in one go. */
  createMember: (areaId: string, householdId: string, body: PersonCreate) =>
    request<HouseholdMember>(
      `${households(areaId)}/${householdId}/patients/`,
      "POST",
      body,
    ),

  /** People whose primary facility is this one. */
  people: (
    facilityId: string,
    filters: PeopleFilters & { limit: number; offset: number },
    signal?: AbortSignal,
  ) =>
    request<Paginated<PersonLink>>(
      `${HOUSEHOLD_API}/people/`,
      "GET",
      undefined,
      {
        facility: facilityId,
        limit: filters.limit,
        offset: filters.offset,
        ordering: filters.ordering,
        name: filters.name,
        identifier_config: filters.identifierConfig,
        identifier: filters.identifier,
        tags: filters.tags,
        tags_behavior: filters.tags.length > 1 ? filters.tagsBehavior : "any",
      },
      { signal },
    ),

  /** Care's active instance-level patient identifier configs. */
  identifierConfigs: () =>
    request<Paginated<IdentifierConfig>>(
      `${CORE_API}/patient_identifier_config/`,
      "GET",
      undefined,
      { status: "active", limit: 50 },
    ),

  /** One tag, to name a tag id read from the URL. */
  tag: (id: string) => request<TagOption>(`${CORE_API}/tag_config/${id}/`),

  /** Active patient tags of this facility and the instance, as Care FE's tag filter lists them. */
  patientTags: (
    facilityId: string,
    { display, parent }: { display?: string; parent?: string },
    options?: Pick<RequestInit, "signal">,
  ) =>
    request<Paginated<TagOption>>(
      `${CORE_API}/tag_config/`,
      "GET",
      undefined,
      {
        resource: "patient",
        status: "active",
        facility: facilityId,
        display: display || undefined,
        // As Care FE: a group's children, the matches at any level, or the
        // top level.
        parent,
        parent_is_null: parent || display ? undefined : true,
        limit: 50,
      },
      options,
    ),

  /** Active patient forms available in this facility, as Care FE lists them. */
  patientForms: (
    facilityId: string,
    title: string,
    options?: Pick<RequestInit, "signal">,
  ) =>
    request<Paginated<QuestionnaireSummary>>(
      `${CORE_API}/questionnaire/`,
      "GET",
      undefined,
      {
        limit: 15,
        title,
        status: "active",
        subject_type: "patient",
        facility_or_instance: facilityId,
      },
      options,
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
};
