import { describe, expect, it } from "vitest";

import { CAN_LOOKUP_PDS, CAN_MANAGE, CAN_VIEW } from "@/config";

import { canAddHousehold, householdAccess } from "./area";

const staff = { username: "staff" };
const perms = (...permissions: string[]) => ({ permissions });

describe("householdAccess", () => {
  it("gives nothing without a role", () => {
    expect(householdAccess(perms(), staff)).toEqual({
      canManage: false,
      canView: false,
      canLookupPds: false,
    });
  });

  it("lets a superuser do everything", () => {
    expect(
      householdAccess(undefined, { username: "admin", is_superuser: true }),
    ).toEqual({ canManage: true, canView: true, canLookupPds: true });
  });

  it("grants through a role on the area", () => {
    expect(householdAccess(perms(CAN_VIEW), staff)).toMatchObject({
      canManage: false,
      canView: true,
    });
    expect(householdAccess(perms(CAN_MANAGE, CAN_LOOKUP_PDS), staff)).toEqual(
      { canManage: true, canView: true, canLookupPds: true },
    );
  });

  it("grants through a role on the household's facility", () => {
    expect(householdAccess(perms(), staff, perms(CAN_VIEW))).toMatchObject({
      canManage: false,
      canView: true,
    });
    expect(householdAccess(undefined, staff, perms(CAN_MANAGE))).toMatchObject({
      canManage: true,
      canView: true,
    });
  });

  it("allows PDS lookups only through the area", () => {
    expect(
      householdAccess(perms(), staff, perms(CAN_MANAGE, CAN_LOOKUP_PDS))
        .canLookupPds,
    ).toBe(false);
    expect(householdAccess(perms(CAN_LOOKUP_PDS), staff).canLookupPds).toBe(
      false,
    );
  });
});

describe("canAddHousehold", () => {
  it("needs a manage role in the facility, or a superuser", () => {
    expect(canAddHousehold(perms(CAN_MANAGE), staff)).toBe(true);
    expect(canAddHousehold(perms(CAN_VIEW), staff)).toBe(false);
    expect(canAddHousehold(undefined, staff)).toBe(false);
    expect(
      canAddHousehold(undefined, { username: "admin", is_superuser: true }),
    ).toBe(true);
  });
});
