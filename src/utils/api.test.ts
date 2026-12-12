import { afterEach, describe, expect, it, vi } from "vitest";

import {
  API,
  ApiError,
  readErrorMessage,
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

describe("household stats requests", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("sends a single batch for the requested organizations", async () => {
    const results = [
      {
        organization: "parent",
        total: 9,
        verified: 4,
        not_verified: 2,
        not_visited: 3,
      },
    ];
    const fetch = vi
      .fn()
      .mockImplementation(() => new Response(JSON.stringify({ results })));
    vi.stubGlobal("fetch", fetch);
    vi.stubGlobal("window", { CARE_API_URL: "https://care.example" });
    vi.stubGlobal("localStorage", { getItem: () => "staff-token" });

    await expect(API.householdStats(["parent", "child"])).resolves.toEqual({
      results,
    });

    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledWith(
      "https://care.example/api/care_tn/households/stats/",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ organization_ids: ["parent", "child"] }),
      }),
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

    await API.households("area", {
      limit: 20,
      offset: 20,
      address: "12A & Main",
      visit_status: "not_visited",
    });

    const url = new URL(fetch.mock.calls[0][0]);
    expect(url.pathname).toBe("/api/care_tn/organizations/area/households/");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      limit: "20",
      offset: "20",
      address: "12A & Main",
      visit_status: "not_visited",
    });
  });
});
