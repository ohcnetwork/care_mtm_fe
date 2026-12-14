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

export function isTagExpired(tag: TagConfig, now = Date.now()): boolean {
  if (tag.expired) return true;
  return tag.expiry !== undefined && Date.parse(tag.expiry) <= now;
}
