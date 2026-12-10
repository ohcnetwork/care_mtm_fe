import { describe, expect, it } from "vitest";

import { otherTags, statusFromTags, tagsForStatus } from "./status";

describe("statusFromTags", () => {
  it("is not visited when no status tag is set", () => {
    expect(statusFromTags([])).toBe("not_visited");
    expect(statusFromTags(["Follow-up"])).toBe("not_visited");
  });

  it("reads the status whatever the case or spacing", () => {
    expect(statusFromTags(["Address verified"])).toBe("verified");
    expect(statusFromTags(["  address VERIFIED "])).toBe("verified");
    expect(statusFromTags(["Visited, not verified"])).toBe("not_verified");
  });

  it("prefers verified if both were saved", () => {
    expect(statusFromTags(["Visited, not verified", "Address verified"])).toBe(
      "verified",
    );
  });
});

describe("tagsForStatus", () => {
  it("replaces the status tag and keeps other tags in order", () => {
    expect(
      tagsForStatus(
        ["Follow-up", "Visited, not verified", "Elderly"],
        "verified",
      ),
    ).toEqual(["Follow-up", "Elderly", "Address verified"]);
  });

  it("clears the status and leaves other tags", () => {
    expect(
      tagsForStatus(["Address verified", "Follow-up"], "not_visited"),
    ).toEqual(["Follow-up"]);
  });

  it("never stores both status tags", () => {
    const tags = tagsForStatus(["address verified"], "not_verified");
    expect(tags).toEqual(["Visited, not verified"]);
  });
});

describe("otherTags", () => {
  it("hides the tags this app owns", () => {
    expect(otherTags(["Address verified", "Follow-up"])).toEqual(["Follow-up"]);
  });
});
