import { CAN_LOOKUP_AADHAAR, CAN_MANAGE, CAN_VIEW } from "@/config";
import type { Area, AreaParent, CurrentUser } from "@/types";

/** "block_panchayat" -> "Block panchayat". Empty when the type is unknown. */
export function areaKind(area: Pick<Area, "metadata">): string {
  const kind = area.metadata?.govt_org_type;
  if (!kind) return "";
  const words = kind.replace(/_/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Names of the areas above this one, nearest first. */
export function parentNames(parent: AreaParent | null | undefined): string[] {
  const names: string[] = [];
  for (let node = parent; node && node.id; node = node.parent) {
    names.push(node.name);
  }
  return names;
}

export function householdAccess(
  area: Pick<Area, "permissions"> | undefined,
  user: CurrentUser | undefined,
) {
  const permissions = area?.permissions ?? [];
  const canManage = !!user?.is_superuser || permissions.includes(CAN_MANAGE);
  return {
    canManage,
    canView: canManage || permissions.includes(CAN_VIEW),
    canLookupAadhaar:
      canManage &&
      (!!user?.is_superuser || permissions.includes(CAN_LOOKUP_AADHAAR)),
  };
}

/** Government areas the user holds a role in, as listed on their profile. */
export function assignedAreas(user: CurrentUser | undefined): Area[] {
  return (user?.organizations ?? []).filter((area) => area.org_type === "govt");
}
