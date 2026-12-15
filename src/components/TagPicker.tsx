import { useParams } from "@tanstack/react-router";
import { Check, ChevronRight, Clock, Component, Search } from "lucide-react";
import { type ReactElement, useState } from "react";
import { useTranslation } from "react-i18next";

import {
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/care/drawer";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/care/input-group";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/care/popover";
import { Skeleton } from "@/components/ui/care/skeleton";
import { useIsMobile } from "@/components/ui/care/use-mobile";
import { usePatientTags } from "@/hooks/queries";
import {
  configuredTagColor,
  isTagExpired,
  tagExpiry,
  tagLabel,
} from "@/lib/tags";
import { cn } from "@/lib/utils";
import type { TagConfig, TagOption } from "@/types";

import { ErrorNotice } from "./ErrorNotice";

/** The hues of Care FE's filter option colours, as solid dots (as in the design). */
const COLOR_PALETTE = [
  "bg-blue-500",
  "bg-green-500",
  "bg-yellow-500",
  "bg-orange-500",
  "bg-red-500",
  "bg-purple-500",
  "bg-pink-500",
  "bg-indigo-500",
  "bg-teal-500",
  "bg-cyan-500",
  "bg-emerald-500",
  "bg-violet-500",
] as const;

/** A palette hue for a tag with no colour set in Care, the same everywhere. */
function paletteColor(name: string) {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) | 0;
  return COLOR_PALETTE[Math.abs(hash) % COLOR_PALETTE.length];
}

/**
 * A tag's colour dot: the colour an admin set in Care, or else a palette hue
 * from its name, so a tag keeps its colour in the picker, chip and lists.
 */
export function TagDot({
  tag,
  className,
}: {
  tag: Pick<TagConfig, "display" | "metadata">;
  className?: string;
}) {
  const color = configuredTagColor(tag);
  return (
    <span
      aria-hidden="true"
      className={cn(
        "size-2.5 shrink-0 rounded-full",
        !color && paletteColor(tag.display),
        className,
      )}
      style={color ? { backgroundColor: color } : undefined}
    />
  );
}

/**
 * A tag on a person: a white badge with the tag's colour dot and its name
 * inside its groups. A tag set with an expiry shows the date; once it has
 * expired it is struck through, as in Care FE.
 */
export function TagBadge({ tag }: { tag: TagConfig }) {
  const { t, i18n } = useTranslation();
  const expired = isTagExpired(tag);
  const expiry = tagExpiry(tag);
  const expiryText =
    expiry &&
    t(expired ? "mtm__tag_expired_at" : "mtm__tag_expires_at", {
      date: expiry.toLocaleString(i18n.language, {
        dateStyle: "medium",
        timeStyle: "short",
      }),
    });
  const title = [tag.description, expiryText].filter(Boolean).join("\n");

  return (
    <span
      title={title || undefined}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-2 py-0.5 text-xs font-medium text-foreground",
        expired && "opacity-60",
      )}
    >
      <TagDot tag={tag} className="size-2" />
      <span className={cn(expired && "line-through")}>{tagLabel(tag)}</span>
      {expiry && (
        <>
          <span
            aria-hidden="true"
            className="inline-flex items-center gap-0.5 font-normal text-muted-foreground"
          >
            <Clock className="size-3" />
            {expired
              ? t("mtm__tag_expired")
              : expiry.toLocaleDateString(i18n.language, {
                  day: "numeric",
                  month: "short",
                })}
          </span>
          <span className="sr-only">{expiryText}</span>
        </>
      )}
    </span>
  );
}

/**
 * A person's tags as badges, or nothing when they have none. A span, as it
 * sits inside the inline text of a person's row.
 */
export function TagBadges({
  tags,
  className,
}: {
  tags: TagConfig[];
  className?: string;
}) {
  if (tags.length === 0) return null;
  return (
    <span className={className}>
      {tags.map((tag) => (
        <TagBadge key={tag.id} tag={tag} />
      ))}
    </span>
  );
}

function TagRow({
  tag,
  checked,
  onToggle,
  showParent = true,
}: {
  tag: TagOption;
  checked: boolean;
  onToggle: () => void;
  /** Off inside an open group, which already names the parent. */
  showParent?: boolean;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      onClick={onToggle}
      className="flex min-h-11 w-full items-center gap-2.5 rounded-md px-2 text-left text-sm text-foreground hover:bg-muted-background focus-visible:outline-2 focus-visible:outline-ring md:min-h-9"
    >
      <span
        aria-hidden="true"
        className={cn(
          "flex size-4 shrink-0 items-center justify-center rounded-[4px] border shadow-xs",
          checked
            ? "border-primary bg-primary text-primary-foreground"
            : "border-input bg-background",
        )}
      >
        {checked && <Check className="size-3" />}
      </span>
      <TagDot tag={tag} />
      <span className="flex-1 truncate">
        {showParent && tag.parent && (
          <span className="text-muted-foreground">{tag.parent.display}: </span>
        )}
        {tag.display}
      </span>
    </button>
  );
}

/** A tag group: opens in place to list the tags in it, as Care FE's tree. */
function TagGroup({
  group,
  selectedIds,
  onToggle,
}: {
  group: TagOption;
  selectedIds: Set<string>;
  onToggle: (tag: TagOption) => void;
}) {
  const { t } = useTranslation();
  const { facilityId = "" } = useParams({ strict: false }) as {
    facilityId?: string;
  };
  const [expanded, setExpanded] = useState(false);
  const children = usePatientTags(facilityId, { parent: group.id }, expanded);
  const unselected = (children.data?.results ?? []).filter(
    (tag) => !selectedIds.has(tag.id),
  );

  return (
    <div>
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
        className="flex min-h-11 w-full items-center gap-2.5 rounded-md px-2 text-left text-sm text-foreground hover:bg-muted-background focus-visible:outline-2 focus-visible:outline-ring md:min-h-9"
      >
        <Component
          className="size-4 text-muted-foreground"
          aria-hidden="true"
        />
        <TagDot tag={group} />
        <span className="flex-1 truncate">{group.display}</span>
        <span className="rounded-md bg-muted-background px-1.5 py-0.5 text-xs font-medium text-muted-foreground">
          {t("mtm__tag_group")}
        </span>
        <ChevronRight
          aria-hidden="true"
          className={cn(
            "size-4 text-muted-foreground transition-transform",
            expanded && "rotate-90",
          )}
        />
      </button>
      {expanded && (
        <div className="ps-4">
          {children.isLoading && <Skeleton className="m-2 h-8" />}
          {children.data && unselected.length === 0 && (
            <p className="px-2 py-2 text-sm text-muted-foreground">
              {t("mtm__no_tags")}
            </p>
          )}
          {unselected.map((tag) => (
            <TagRow
              key={tag.id}
              tag={tag}
              checked={false}
              showParent={false}
              onToggle={() => onToggle(tag)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function SectionLabel({ children }: { children: string }) {
  return (
    <p className="px-2 pt-2 pb-1 text-xs font-semibold text-muted-foreground">
      {children}
    </p>
  );
}

/** Care FE's tag filter menu: search, the selected tags, then the others. */
function TagPickerBody({
  selected,
  onChange,
}: {
  selected: TagOption[];
  onChange: (tags: TagOption[]) => void;
}) {
  const { t } = useTranslation();
  const { facilityId = "" } = useParams({ strict: false }) as {
    facilityId?: string;
  };
  const [search, setSearch] = useState("");
  const tags = usePatientTags(facilityId, { search }, true);
  const selectedIds = new Set(selected.map((tag) => tag.id));
  const results = tags.data?.results ?? [];
  // Groups are browsed, not picked; a search lists matching tags at any level.
  const groups = search ? [] : results.filter((tag) => tag.has_children);
  const others = results.filter(
    (tag) => !tag.has_children && !selectedIds.has(tag.id),
  );
  const toggle = (tag: TagOption) =>
    onChange(
      selectedIds.has(tag.id)
        ? selected.filter((item) => item.id !== tag.id)
        : [...selected, tag],
    );

  return (
    <div className="flex min-h-0 flex-col">
      <div className="border-b border-soft-border p-3">
        <InputGroup>
          <InputGroupAddon>
            <Search aria-hidden="true" />
          </InputGroupAddon>
          <InputGroupInput
            type="search"
            autoFocus
            aria-label={t("mtm__search_tags")}
            placeholder={t("mtm__search_tags")}
            className="[&::-webkit-search-cancel-button]:appearance-none"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </InputGroup>
      </div>
      <div className="max-h-[30vh] overflow-y-auto p-2 max-md:max-h-none">
        {selected.length > 0 && (
          <div role="group" aria-label={t("mtm__selected_tags")}>
            <SectionLabel>{t("mtm__selected_tags")}</SectionLabel>
            {selected.map((tag) => (
              <TagRow
                key={tag.id}
                tag={tag}
                checked
                onToggle={() => toggle(tag)}
              />
            ))}
          </div>
        )}
        {tags.error && (
          <ErrorNotice error={tags.error} onRetry={() => tags.refetch()} />
        )}
        {tags.isLoading ? (
          <div className="flex flex-col gap-2 p-2">
            {Array.from({ length: 4 }, (_, index) => (
              <Skeleton key={index} className="h-8 w-full" />
            ))}
          </div>
        ) : (
          !tags.error && (
            <>
              {groups.length > 0 && (
                <div role="group" aria-label={t("mtm__tag_groups")}>
                  <SectionLabel>{t("mtm__tag_groups")}</SectionLabel>
                  {groups.map((group) => (
                    <TagGroup
                      key={group.id}
                      group={group}
                      selectedIds={selectedIds}
                      onToggle={toggle}
                    />
                  ))}
                </div>
              )}
              {others.length > 0 ? (
                <div role="group" aria-label={t("mtm__other_tags")}>
                  <SectionLabel>{t("mtm__other_tags")}</SectionLabel>
                  {others.map((tag) => (
                    <TagRow
                      key={tag.id}
                      tag={tag}
                      checked={false}
                      onToggle={() => toggle(tag)}
                    />
                  ))}
                </div>
              ) : (
                selected.length === 0 &&
                groups.length === 0 && (
                  <p className="px-2 py-4 text-center text-sm text-muted-foreground">
                    {t("mtm__no_tags")}
                  </p>
                )
              )}
            </>
          )
        )}
      </div>
    </div>
  );
}

/**
 * Care FE's tag filter: a menu under its button on wide screens, a drawer
 * from the bottom on a phone.
 */
export function TagPicker({
  selected,
  onChange,
  trigger,
}: {
  selected: TagOption[];
  onChange: (tags: TagOption[]) => void;
  trigger: ReactElement;
}) {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const [open, setOpen] = useState(false);
  // Portals render outside the page, so the plugin's styles are wrapped in again.
  const body = (
    <div className="care-mtm-container" style={{ display: "contents" }}>
      {open && <TagPickerBody selected={selected} onChange={onChange} />}
    </div>
  );

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={setOpen}>
        <DrawerTrigger asChild>{trigger}</DrawerTrigger>
        <DrawerContent size="md">
          <DrawerHeader showCloseButton className="px-4 py-3">
            <DrawerTitle>{t("mtm__tags")}</DrawerTitle>
          </DrawerHeader>
          <DrawerBody className="p-0">{body}</DrawerBody>
        </DrawerContent>
      </Drawer>
    );
  }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent align="start" className="w-72 p-0">
        {body}
      </PopoverContent>
    </Popover>
  );
}
