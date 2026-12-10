import { STATUS_TAGS } from "@/config";
import type { VisitStatus } from "@/types";

const normalise = (tag: string) => tag.trim().toLowerCase();

const STATUS_BY_TAG = new Map<string, VisitStatus>([
  [normalise(STATUS_TAGS.verified), "verified"],
  [normalise(STATUS_TAGS.not_verified), "not_verified"],
]);

/** The visit status a household's tags stand for. Verified wins if both are set. */
export function statusFromTags(tags: readonly string[]): VisitStatus {
  const found = new Set(tags.map((tag) => STATUS_BY_TAG.get(normalise(tag))));
  if (found.has("verified")) return "verified";
  if (found.has("not_verified")) return "not_verified";
  return "not_visited";
}

/**
 * The tag list to save for a new status. Tags this app does not own are kept
 * in their original order; the status tag, if any, goes last.
 */
export function tagsForStatus(
  tags: readonly string[],
  status: VisitStatus,
): string[] {
  const others = tags.filter((tag) => !STATUS_BY_TAG.has(normalise(tag)));
  if (status === "not_visited") return others;
  return [...others, STATUS_TAGS[status]];
}

/** Tags to show next to the status badge: everything this app does not own. */
export function otherTags(tags: readonly string[]): string[] {
  return tags.filter((tag) => !STATUS_BY_TAG.has(normalise(tag)));
}
