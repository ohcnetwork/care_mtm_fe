import { describe, expect, it } from "vitest";

import { parseHiddenNavItems } from "./config";

describe("parseHiddenNavItems", () => {
  it("uses the default list when the variable is not set", () => {
    expect(parseHiddenNavItems(undefined)).toContain("facility.billing");
  });

  it("hides nothing for an empty value", () => {
    expect(parseHiddenNavItems("")).toEqual([]);
  });

  it("splits and trims a custom list", () => {
    expect(parseHiddenNavItems(" facility.queues , location.beds,")).toEqual([
      "facility.queues",
      "location.beds",
    ]);
  });
});
