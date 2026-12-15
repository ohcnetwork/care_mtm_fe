import { afterEach, describe, expect, it, vi } from "vitest";

import {
  API,
  ApiError,
  readErrorMessage,
  readFieldError,
  readHouseholdProviderError,
} from "./api";

describe("readErrorMessage", () => {
  it("reads DRF detail", () => {
    expect(
      readErrorMessage(403, {
        detail: "You do not have household access in this organization.",
      }),
    ).toBe("You do not have household access in this organization.");
  });

  it("reads Care's pydantic error list with the field name", () => {
    expect(
      readErrorMessage(400, {
        errors: [
          { loc: ["phone_number"], msg: "value is not a valid phone number" },
          { loc: ["gender"], msg: "Input should be 'male' or 'female'" },
        ],
      }),
    ).toBe(
      "phone_number: value is not a valid phone number; gender: Input should be 'male' or 'female'",
    );
  });

  it("reads DRF field and non-field errors", () => {
    expect(
      readErrorMessage(400, { address: ["This field is required."] }),
    ).toBe("address: This field is required.");
    expect(
      readErrorMessage(400, {
        non_field_errors: [
          "Supply latitude and longitude together, or clear both.",
        ],
      }),
    ).toBe("Supply latitude and longitude together, or clear both.");
  });

  it("falls back to the status", () => {
    expect(readErrorMessage(502, null)).toBe("Request failed with status 502");
  });
});

describe("readFieldError", () => {
  it("reads the first message of one field of a 400", () => {
    const data = { organization: ["Not an area of this facility."] };
    const error = new ApiError(400, data, readErrorMessage(400, data));
    expect(readFieldError(error, "organization")).toBe(
      "Not an area of this facility.",
    );
    expect(readFieldError(error, "address")).toBeUndefined();
  });

  it("leaves other statuses to the caller", () => {
    const data = { organization: ["No access."] };
    expect(
      readFieldError(new ApiError(403, data, "No access."), "organization"),
    ).toBeUndefined();
  });
});

describe("readHouseholdProviderError", () => {
  it("reads a diagnostic for the requested provider", () => {
    const detail = "Care could not connect to NHM.";
    const error = new ApiError(502, { code: "nhm_connection", detail }, detail);
    expect(readHouseholdProviderError(error, "nhm")).toBe(detail);
    expect(readHouseholdProviderError(error, "pds")).toBeUndefined();
  });

  it("leaves gateway, unclassified, and other HTTP errors to the caller", () => {
    const detail = "Gateway error";
    for (const error of [
      new ApiError(502, null, detail),
      new ApiError(502, { detail }, detail),
      new ApiError(403, { code: "pds_configuration", detail }, detail),
    ]) {
      expect(readHouseholdProviderError(error, "pds")).toBeUndefined();
    }
  });
});

describe("PDS household requests", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("sends the lookup identifier in the request body and only the token in confirmation", async () => {
    const aadhaar = "234500000000";
    const rationCardNumber = "001200000000";
    const fetch = vi.fn().mockImplementation(() => new Response("{}"));
    vi.stubGlobal("fetch", fetch);
    vi.stubGlobal("window", { CARE_API_URL: "https://care.example" });
    vi.stubGlobal("localStorage", { getItem: () => "staff-token" });

    await API.lookupAadhaarHousehold("area", aadhaar, "household");
    await API.lookupRationCardHousehold("area", rationCardNumber);
    await API.lookupRationCardHousehold("area", rationCardNumber, "household");
    await API.importPdsHousehold("area", { token: "preview-token" });

    const base =
      "https://care.example/api/care_tn/organizations/area/households";
    expect(fetch).toHaveBeenNthCalledWith(
      1,
      `${base}/lookup-aadhaar/`,
      expect.objectContaining({
        method: "POST",
        cache: "no-store",
        body: JSON.stringify({ aadhaar, household_id: "household" }),
      }),
    );
    expect(fetch).toHaveBeenNthCalledWith(
      2,
      `${base}/lookup-ration-card/`,
      expect.objectContaining({
        method: "POST",
        cache: "no-store",
        body: JSON.stringify({ ration_card_number: rationCardNumber }),
      }),
    );
    expect(fetch).toHaveBeenNthCalledWith(
      3,
      `${base}/lookup-ration-card/`,
      expect.objectContaining({
        method: "POST",
        cache: "no-store",
        body: JSON.stringify({
          ration_card_number: rationCardNumber,
          household_id: "household",
        }),
      }),
    );
    expect(fetch).toHaveBeenNthCalledWith(
      4,
      `${base}/import-pds/`,
      expect.objectContaining({
        method: "POST",
        cache: "no-store",
        body: JSON.stringify({ token: "preview-token" }),
      }),
    );
  });
});

describe("facility household stats", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("reads the totals of the facility", async () => {
    const stats = {
      total: 9,
      verified: 4,
      not_verified: 2,
      not_visited: 3,
      areas: [],
    };
    const fetch = vi
      .fn()
      .mockImplementation(() => new Response(JSON.stringify(stats)));
    vi.stubGlobal("fetch", fetch);
    vi.stubGlobal("window", { CARE_API_URL: "https://care.example" });
    vi.stubGlobal("localStorage", { getItem: () => "staff-token" });

    await expect(API.facilityHouseholdStats("hsc")).resolves.toEqual(stats);

    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledWith(
      "https://care.example/api/care_tn/facilities/hsc/households/stats/",
      expect.objectContaining({ method: "GET" }),
    );
  });
});

describe("household survey searches", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("submits the address and visit status with the page offset", async () => {
    const fetch = vi.fn().mockImplementation(() => new Response("{}"));
    vi.stubGlobal("fetch", fetch);
    vi.stubGlobal("window", { CARE_API_URL: "https://care.example" });
    vi.stubGlobal("localStorage", { getItem: () => "staff-token" });

    await API.facilityHouseholds("hsc", {
      limit: 20,
      offset: 20,
      address: "12A & Main",
      visit_status: "not_visited",
    });

    const url = new URL(fetch.mock.calls[0][0]);
    expect(url.pathname).toBe("/api/care_tn/facilities/hsc/households/");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      limit: "20",
      offset: "20",
      address: "12A & Main",
      visit_status: "not_visited",
    });
  });
});

describe("people list request", () => {
  afterEach(() => vi.unstubAllGlobals());

  const stub = () => {
    const fetch = vi.fn().mockImplementation(() => new Response("{}"));
    vi.stubGlobal("fetch", fetch);
    vi.stubGlobal("window", { CARE_API_URL: "https://care.example" });
    vi.stubGlobal("localStorage", { getItem: () => "staff-token" });
    return fetch;
  };
  const query = (fetch: ReturnType<typeof vi.fn>, call: number) =>
    new URL(fetch.mock.calls[call][0] as string).searchParams;

  it("repeats tags and sends their behaviour only for two or more", async () => {
    const fetch = stub();
    const base = { ordering: "-modified_date", limit: 20, offset: 0 } as const;

    await API.people("facility", {
      ...base,
      tags: ["t1", "t2"],
      tagsBehavior: "all",
    });
    await API.people("facility", {
      ...base,
      tags: ["t1"],
      tagsBehavior: "all",
    });

    expect(query(fetch, 0).getAll("tags")).toEqual(["t1", "t2"]);
    expect(query(fetch, 0).get("tags_behavior")).toBe("all");
    expect(query(fetch, 1).get("tags_behavior")).toBe("any");
    expect(query(fetch, 0).get("facility")).toBe("facility");
  });

  it("sends a name or an identifier search, and leaves out empty ones", async () => {
    const fetch = stub();
    const base = {
      ordering: "-created_date" as const,
      tags: [],
      tagsBehavior: "any" as const,
      limit: 20,
      offset: 40,
    };

    await API.people("facility", { ...base, name: "sush" });
    await API.people("facility", {
      ...base,
      identifierConfig: "card-config",
      identifier: "333945892513",
    });

    expect(query(fetch, 0).get("name")).toBe("sush");
    expect(query(fetch, 0).has("identifier")).toBe(false);
    expect(query(fetch, 0).has("tags")).toBe(false);
    expect(query(fetch, 1).get("identifier_config")).toBe("card-config");
    expect(query(fetch, 1).get("identifier")).toBe("333945892513");
    expect(query(fetch, 1).get("offset")).toBe("40");
  });
});

describe("household and member create requests", () => {
  afterEach(() => vi.unstubAllGlobals());

  const stub = (response: unknown = {}) => {
    const fetch = vi
      .fn()
      .mockImplementation(() => new Response(JSON.stringify(response)));
    vi.stubGlobal("fetch", fetch);
    vi.stubGlobal("window", { CARE_API_URL: "https://care.example" });
    vi.stubGlobal("localStorage", { getItem: () => "staff-token" });
    return fetch;
  };

  it("searches a facility's areas a page of 20 at a time", async () => {
    const fetch = stub({ count: 0, results: [] });

    await API.facilityAreas("hsc", "poondi");
    await API.facilityAreas("hsc", "");

    const searched = new URL(fetch.mock.calls[0][0]);
    expect(searched.pathname).toBe("/api/care_tn/facilities/hsc/areas/");
    expect(Object.fromEntries(searched.searchParams)).toEqual({
      search: "poondi",
      limit: "20",
    });
    expect(fetch.mock.calls[0][1]).toMatchObject({ method: "GET" });
    // No search: the areas that already hold the facility's households.
    expect(
      Object.fromEntries(new URL(fetch.mock.calls[1][0]).searchParams),
    ).toEqual({ limit: "20" });
  });

  it("creates a household in the facility", async () => {
    const household = { id: "house", organization: "ward", facility: "hsc" };
    const fetch = stub(household);
    const body = {
      organization: "ward",
      address: "12 Temple Street",
      latitude: 11.7482,
      longitude: 79.7716,
    };

    await expect(API.createFacilityHousehold("hsc", body)).resolves.toEqual(
      household,
    );

    expect(fetch).toHaveBeenCalledWith(
      "https://care.example/api/care_tn/facilities/hsc/households/",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          "Content-Type": "application/json",
        }),
        body: JSON.stringify(body),
      }),
    );
  });

  it("registers a person straight into the household", async () => {
    const fetch = stub({ id: "person", name: "Kala" });
    const body = {
      name: "Kala",
      gender: "female",
      age: 34,
      phone_number: "+919876543210",
      address: "12 Temple Street",
    } as const;

    await API.createMember("ward", "house", body);

    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledWith(
      "https://care.example/api/care_tn/organizations/ward/households/house/patients/",
      expect.objectContaining({ method: "POST", body: JSON.stringify(body) }),
    );
  });
});
