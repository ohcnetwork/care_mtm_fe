import { describe, expect, it } from "vitest";

import { ageFromYear, parseAge, toIndianMobile } from "./person";

describe("ageFromYear", () => {
  const today = new Date(2026, 11, 10);

  it("gives whole years", () => {
    expect(ageFromYear(1982, today)).toBe(44);
    expect(ageFromYear(2026, today)).toBe(0);
  });

  it("is null for missing or impossible years", () => {
    expect(ageFromYear(null, today)).toBeNull();
    expect(ageFromYear(1850, today)).toBeNull();
    expect(ageFromYear(2030, today)).toBeNull();
  });
});

describe("toIndianMobile", () => {
  it("accepts the forms a person is likely to type", () => {
    expect(toIndianMobile("94430 11872")).toBe("+919443011872");
    expect(toIndianMobile("+91 94430 11872")).toBe("+919443011872");
    expect(toIndianMobile("09443011872")).toBe("+919443011872");
  });

  it("rejects short, long and non-mobile numbers", () => {
    expect(toIndianMobile("12345")).toBeNull();
    expect(toIndianMobile("1234567890")).toBeNull();
    expect(toIndianMobile("944301187299")).toBeNull();
    expect(toIndianMobile("Murugan")).toBeNull();
  });
});

describe("parseAge", () => {
  it("accepts whole numbers from 0 to 120", () => {
    expect(parseAge("0")).toBe(0);
    expect(parseAge(" 48 ")).toBe(48);
    expect(parseAge("120")).toBe(120);
  });

  it("rejects everything else", () => {
    expect(parseAge("")).toBeNull();
    expect(parseAge("121")).toBeNull();
    expect(parseAge("4.5")).toBeNull();
    expect(parseAge("-1")).toBeNull();
  });
});
