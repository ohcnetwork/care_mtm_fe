import { describe, expect, it } from "vitest";

import { failureFromCode, formatPoint, mapsLink, toPoint } from "./geo";

describe("toPoint", () => {
  it("rounds to six decimal places as strings", () => {
    expect(toPoint(11.74820049, 79.7716)).toEqual({
      latitude: "11.748200",
      longitude: "79.771600",
    });
  });

  it("rejects values outside the globe", () => {
    expect(() => toPoint(91, 0)).toThrow(RangeError);
    expect(() => toPoint(0, -181)).toThrow(RangeError);
    expect(() => toPoint(Number.NaN, 0)).toThrow(RangeError);
  });
});

describe("formatPoint", () => {
  it("shortens the API's long decimals", () => {
    expect(formatPoint("11.7482000000000000", "79.7716000000000000")).toBe(
      "11.748200, 79.771600",
    );
  });

  it("is null when either value is missing or not a number", () => {
    expect(formatPoint(null, "79.7")).toBeNull();
    expect(formatPoint("x", "79.7")).toBeNull();
  });
});

describe("mapsLink", () => {
  it("builds a maps query from the pair", () => {
    expect(mapsLink("11.7482000000000000", "79.7716000000000000")).toBe(
      "https://www.google.com/maps?q=11.7482,79.7716",
    );
  });
});

describe("failureFromCode", () => {
  it("maps browser error codes", () => {
    expect(failureFromCode(1)).toBe("denied");
    expect(failureFromCode(2)).toBe("unavailable");
    expect(failureFromCode(3)).toBe("timeout");
  });
});
