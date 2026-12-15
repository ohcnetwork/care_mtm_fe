import { describe, expect, it } from "vitest";

import type { TagConfig } from "@/types";

import {
  configuredTagColor,
  isTagExpired,
  personTags,
  tagExpiry,
  tagLabel,
} from "./tags";

const tag = (id: string, extra: Partial<TagConfig> = {}): TagConfig => ({
  id,
  display: id,
  ...extra,
});

describe("personTags", () => {
  it("lists instance tags before facility tags", () => {
    expect(
      personTags({
        instance_tags: [tag("diabetes")],
        facility_tags: [tag("ncd-due")],
      }).map((item) => item.id),
    ).toEqual(["diabetes", "ncd-due"]);
  });

  it("is empty when Care sent neither", () => {
    expect(personTags({})).toEqual([]);
  });
});

describe("tagLabel", () => {
  it("names the tag inside its groups", () => {
    expect(
      tagLabel(
        tag("High risk", {
          parent: { display: "Pregnancy risk", parent: { display: "ANC" } },
        }),
      ),
    ).toBe("ANC: Pregnancy risk: High risk");
  });

  it("skips groups without a name", () => {
    expect(tagLabel(tag("High risk", { parent: { id: "x" } }))).toBe(
      "High risk",
    );
  });
});

describe("configuredTagColor", () => {
  it("is the colour set in Care, or nothing", () => {
    expect(configuredTagColor({ metadata: { color: "#7c3aed" } })).toBe(
      "#7c3aed",
    );
    expect(configuredTagColor({ metadata: { color: "" } })).toBeUndefined();
    expect(configuredTagColor({ metadata: null })).toBeUndefined();
  });
});

describe("tag expiry", () => {
  const now = Date.parse("2026-12-15T10:00:00Z");

  it("reads the expiry date, ignoring one it cannot read", () => {
    expect(tagExpiry({ expiry: "2026-12-20T00:00:00Z" })?.toISOString()).toBe(
      "2026-12-20T00:00:00.000Z",
    );
    expect(tagExpiry({ expiry: "soon" })).toBeNull();
    expect(tagExpiry({})).toBeNull();
  });

  it("is expired when Care says so or the date has passed", () => {
    expect(isTagExpired({ expired: true }, now)).toBe(true);
    expect(isTagExpired({ expiry: "2026-12-14T00:00:00Z" }, now)).toBe(true);
    expect(isTagExpired({ expiry: "2026-12-20T00:00:00Z" }, now)).toBe(false);
    expect(isTagExpired({ expiry: "soon" }, now)).toBe(false);
    expect(isTagExpired({}, now)).toBe(false);
  });
});
