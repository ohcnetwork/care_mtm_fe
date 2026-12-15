import { CAN_LOOKUP_PDS, CAN_MANAGE, CAN_VIEW } from "@/config";
import type { Area, CurrentUser, FacilityAccess } from "@/types";

/**
 * What the user may do with a household. care_tn grants it through a role on
 * the household's area, or on the household's facility. PDS lookups need the
 * area role.
 */
export function householdAccess(
  area: Pick<Area, "permissions"> | undefined,
  user: CurrentUser | undefined,
  /** The household's facility, when the page is inside it. */
  facility?: Pick<FacilityAccess, "permissions">,
) {
  const inArea = area?.permissions ?? [];
  const inFacility = facility?.permissions ?? [];
  const superuser = !!user?.is_superuser;
  const canManageInArea = superuser || inArea.includes(CAN_MANAGE);
  const canManage = canManageInArea || inFacility.includes(CAN_MANAGE);
  return {
    canManage,
    canView:
      canManage || inArea.includes(CAN_VIEW) || inFacility.includes(CAN_VIEW),
    canLookupPds:
      canManageInArea && (superuser || inArea.includes(CAN_LOOKUP_PDS)),
  };
}

/**
 * Whether the user can add households to a facility. care_tn takes a manage
 * role in any of the facility's organizations, which Care's facility detail
 * sums up in its permissions.
 */
export function canAddHousehold(
  facility: Pick<FacilityAccess, "permissions"> | undefined,
  user: CurrentUser | undefined,
) {
  return !!user?.is_superuser || !!facility?.permissions?.includes(CAN_MANAGE);
}
