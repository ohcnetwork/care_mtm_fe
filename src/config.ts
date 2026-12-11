/** Federation slug: the repository name, as Care FE resolves it. */
export const PLUGIN_SLUG = "care_mtm_fe";

/** Household API of the care_tn backend plug (ohcnetwork/tn_mtm). */
export const HOUSEHOLD_API = "/api/care_tn";

/** Core Care API. */
export const CORE_API = "/api/v1";

/** Permission slugs registered by care_tn. */
export const CAN_VIEW = "can_view_tn_households";
export const CAN_MANAGE = "can_manage_tn_households";
export const CAN_LOOKUP_AADHAAR = "can_lookup_tn_households_by_aadhaar";

/**
 * Visit status is stored as a household tag, because care_tn has no status
 * field. These two labels are owned by this app: a household carries at most
 * one of them. Other tags on a household are left alone.
 */
export const STATUS_TAGS = {
  verified: "Address verified",
  not_verified: "Visited, not verified",
} as const;

/** Most child areas rendered on one screen. Stats include all descendants. */
export const MAX_CHILD_AREAS = 100;

/** Maximum organization IDs accepted by the household stats endpoint. */
export const HOUSEHOLD_STATS_BATCH_SIZE = 200;

export const PAGE_SIZE = 20;

/**
 * Sidebar links this deployment does not need for MTM field work. Care FE
 * hides a link when any enabled plugin lists its id; the page still opens by
 * URL and the backend still checks permissions.
 *
 * This applies to every user of the deployment, not only field workers.
 * Change the list here, or set VITE_MTM_HIDDEN_NAV_ITEMS at build time to a
 * comma-separated list of ids (an empty value hides nothing). The ids are
 * listed in care_fe/docs/care-apps-architecture-note.md.
 */
const DEFAULT_HIDDEN_NAV_ITEMS = [
  "facility.queues",
  "facility.resources",
  "facility.billing",
  "facility.billing.accounts",
  "facility.billing.invoices",
  "facility.billing.payments",
  "location.beds",
  "location.queues",
  "service.queues",
];

export function parseHiddenNavItems(value: string | undefined): string[] {
  if (value === undefined) return DEFAULT_HIDDEN_NAV_ITEMS;
  return value
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
}

export const HIDDEN_NAV_ITEMS = parseHiddenNavItems(
  import.meta.env.VITE_MTM_HIDDEN_NAV_ITEMS as string | undefined,
);
