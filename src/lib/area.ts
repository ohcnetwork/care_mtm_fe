import { CAN_LOOKUP_PDS, CAN_MANAGE, CAN_VIEW } from "@/config";
import type { Area, CurrentUser } from "@/types";

/**
 * What the user may do with households. care_tn grants it through a role on
 * the household's area, so it is read from that area's permissions.
 */
export function householdAccess(
  area: Pick<Area, "permissions"> | undefined,
  user: CurrentUser | undefined,
) {
  const permissions = area?.permissions ?? [];
  const canManage = !!user?.is_superuser || permissions.includes(CAN_MANAGE);
  return {
    canManage,
    canView: canManage || permissions.includes(CAN_VIEW),
    canLookupPds:
      canManage &&
      (!!user?.is_superuser || permissions.includes(CAN_LOOKUP_PDS)),
  };
}
