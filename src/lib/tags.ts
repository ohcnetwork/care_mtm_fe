import type { PersonTags, TagConfig, TagParent } from "@/types";

/** A person's tags: instance tags, then the facility's. */
export function personTags(person: PersonTags): TagConfig[] {
  return [...(person.instance_tags ?? []), ...(person.facility_tags ?? [])];
}

/** The tag's name inside its groups, "Parent: Child", as Care FE shows it. */
export function tagLabel(tag: TagConfig): string {
  const names: string[] = [];
  let parent: TagParent | null | undefined = tag.parent;
  while (parent) {
    if (parent.display) names.unshift(parent.display);
    parent = parent.parent;
  }
  return [...names, tag.display].join(": ");
}

/** The colour an admin set for the tag in Care, if any. */
export function configuredTagColor(
  tag: Pick<TagConfig, "metadata">,
): string | undefined {
  const color = tag.metadata?.color;
  return typeof color === "string" && color ? color : undefined;
}

/** When a tag set on a person stops applying; null without a readable date. */
export function tagExpiry(tag: Pick<TagConfig, "expiry">): Date | null {
  if (!tag.expiry) return null;
  const date = new Date(tag.expiry);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Care marks a tag expired when it renders it; past its expiry it is too. */
export function isTagExpired(
  tag: Pick<TagConfig, "expiry" | "expired">,
  now = Date.now(),
): boolean {
  if (tag.expired) return true;
  const expiry = tagExpiry(tag);
  return expiry !== null && expiry.getTime() <= now;
}
