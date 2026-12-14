import {
  ChevronDown,
  ClipboardPen,
  ListFilter,
  Search,
  Tag,
  Users,
  X,
} from "lucide-react";
import { useId } from "react";
import { useTranslation } from "react-i18next";

import { AppLink } from "@/components/AppLink";
import { ErrorNotice } from "@/components/ErrorNotice";
import { FormsDialog } from "@/components/FormsDialog";
import { ListFooter } from "@/components/Pagination";
import { Screen } from "@/components/Screen";
import { TagBadge, TagDot, TagPicker } from "@/components/TagPicker";
import { PeopleRowsSkeleton } from "@/components/Skeletons";
import { Badge } from "@/components/ui/basics";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/care/card";
import { Avatar } from "@/components/ui/care/person-avatar";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/care/input-group";
import { Frame, FrameHeader } from "@/components/ui/care/frame";
import { PAGE_SIZE, PHONE_SYSTEM, SMART_CARD_SYSTEM } from "@/config";
import { useIdentifierConfigs, usePeople, useTagsByIds } from "@/hooks/queries";
import { readPage, useUrlParams } from "@/hooks/useUrlParams";
import { usePaths } from "@/lib/paths";
import { ageFromYear, displayCase, toIndianMobile } from "@/lib/person";
import type {
  IdentifierConfig,
  PeopleFilters,
  PersonLink,
  TagOption,
} from "@/types";

interface ListState {
  search: string;
  tags: TagOption[];
  tagsBehavior: "any" | "all";
  page: number;
}

/**
 * A smart card number (12 digits) or a mobile number searches that Care
 * identifier, when the instance has its config; anything else is a name.
 */
function searchFilters(
  text: string,
  configs: IdentifierConfig[] | undefined,
): Pick<PeopleFilters, "name" | "identifierConfig" | "identifier"> {
  const query = text.trim();
  if (!query) return {};
  const configId = (system: string) =>
    configs?.find((config) => config.config.system === system)?.id;
  const digits = query.replace(/[\s-]/g, "");
  const smartCard = configId(SMART_CARD_SYSTEM);
  if (smartCard && /^[0-9]{12}$/.test(digits)) {
    return { identifierConfig: smartCard, identifier: digits };
  }
  const mobile = toIndianMobile(query);
  const phone = configId(PHONE_SYSTEM);
  if (phone && mobile) return { identifierConfig: phone, identifier: mobile };
  return { name: query };
}

function TagBadges({
  tags,
  className,
}: {
  tags: string[];
  className?: string;
}) {
  if (tags.length === 0) return null;
  return (
    <div className={className}>
      {tags.map((tag) => (
        <TagBadge key={tag} name={tag} />
      ))}
    </div>
  );
}

function PersonRow({ person }: { person: PersonLink }) {
  const { t } = useTranslation();
  const paths = usePaths();
  const name = displayCase(person.patient.name);
  const age = ageFromYear(person.patient.year_of_birth);
  const details = [
    age === null ? null : t("mtm__age_short", { count: age }),
    t(`mtm__gender_${person.patient.gender}`, {
      defaultValue: person.patient.gender,
    }),
  ]
    .filter(Boolean)
    .join(", ");

  return (
    // One row: a list item on a phone, table-like columns on wide screens.
    <li className="flex items-center gap-3 border-t border-soft-border px-3.5 py-3 first:border-t-0 @3xl:grid @3xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,2fr)_auto] @3xl:gap-3 @3xl:py-2.5">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <div aria-hidden="true" className="size-10 shrink-0 @3xl:size-8">
          <Avatar name={name} className="rounded-lg" />
        </div>
        <span className="flex min-w-0 flex-col gap-0.5">
          <AppLink
            to={paths.patient(person.patient.id)}
            className="self-start text-base font-semibold break-words text-foreground underline underline-offset-3 hover:text-primary-900 focus-visible:outline-2 focus-visible:outline-ring @3xl:text-sm"
          >
            {name}
          </AppLink>
          <span className="text-sm text-muted-foreground @3xl:hidden">
            {details}
          </span>
          <TagBadges
            tags={person.tags}
            className="mt-0.5 flex flex-wrap gap-1 @3xl:hidden"
          />
        </span>
      </div>
      <span className="hidden text-sm text-muted-foreground @3xl:block">
        {details}
      </span>
      <div className="hidden @3xl:block">
        {person.tags.length > 0 ? (
          <TagBadges tags={person.tags} className="flex flex-wrap gap-1" />
        ) : (
          <span className="text-sm text-soft-foreground">—</span>
        )}
      </div>
      <FormsDialog
        patientId={person.patient.id}
        trigger={
          <Button variant="outline" aria-label={t("mtm__open_forms", { name })}>
            <ClipboardPen aria-hidden="true" />
            {t("mtm__forms")}
          </Button>
        }
      />
    </li>
  );
}

/** Care FE's active filter chip: Tags, its operator, the tags, remove. */
function TagChip({
  state,
  onChange,
}: {
  state: ListState;
  onChange: (next: Partial<ListState>) => void;
}) {
  const { t } = useTranslation();
  const { tags, tagsBehavior } = state;
  const segment = "flex items-center gap-1.5 border-r border-border px-2.5";
  return (
    <div className="flex h-12 items-stretch overflow-hidden rounded-md border border-border bg-background text-sm shadow-xs md:h-10">
      <span className={`${segment} text-muted-foreground`}>
        <Tag className="size-3.5" aria-hidden="true" />
        {t("mtm__tags")}
      </span>
      {tags.length > 1 ? (
        <button
          type="button"
          className={`${segment} text-muted-foreground hover:bg-muted-background`}
          onClick={() =>
            onChange({ tagsBehavior: tagsBehavior === "any" ? "all" : "any" })
          }
        >
          {t(tagsBehavior === "any" ? "mtm__tags_any" : "mtm__tags_all")}
          <ChevronDown className="size-3.5" aria-hidden="true" />
        </button>
      ) : (
        <span className={`${segment} text-muted-foreground`}>
          {t("mtm__tags_includes")}
        </span>
      )}
      <TagPicker
        selected={tags}
        onChange={(next) => onChange({ tags: next })}
        trigger={
          <button
            type="button"
            className={`${segment} max-w-56 font-semibold hover:bg-muted-background`}
          >
            <span className="flex shrink-0">
              {tags.slice(0, 3).map((tag, index) => (
                <TagDot
                  key={tag.id}
                  name={tag.display}
                  className={
                    index > 0
                      ? "-ml-1 ring-1 ring-background"
                      : "ring-1 ring-background"
                  }
                />
              ))}
            </span>
            <span className="truncate">
              {tags.length === 1
                ? tags[0].display
                : t("mtm__tags_count", { count: tags.length })}
            </span>
          </button>
        }
      />
      <button
        type="button"
        aria-label={t("mtm__remove_tag_filter")}
        className="flex w-12 items-center justify-center hover:bg-muted-background md:w-10"
        onClick={() => onChange({ tags: [] })}
      >
        <X className="size-4" aria-hidden="true" />
      </button>
    </div>
  );
}

export default function PeoplePage({ facilityId }: { facilityId: string }) {
  const { t } = useTranslation();
  // In the URL, as Care FE's lists: ?search=…&tags=id1,id2&tags_behavior=all&page=2.
  const { params, setParams } = useUrlParams();
  const tagIds = params.tags ? params.tags.split(",").filter(Boolean) : [];
  const tagQueries = useTagsByIds(tagIds);
  const state: ListState = {
    search: params.search ?? "",
    // The URL holds tag ids; their names load for the chip and the picker.
    tags: tagIds.map(
      (id, index) => tagQueries[index]?.data ?? { id, display: "" },
    ),
    tagsBehavior: params.tags_behavior === "all" ? "all" : "any",
    page: readPage(params.page),
  };
  const update = (
    changes: Partial<ListState>,
    options?: { replace?: boolean },
  ) => {
    const next = { ...state, page: 1, ...changes };
    // A new search or filter starts again from the first page.
    setParams(
      {
        search: next.search,
        tags: next.tags.map((tag) => tag.id).join(","),
        tags_behavior:
          next.tags.length > 1 && next.tagsBehavior === "all"
            ? "all"
            : undefined,
        page: next.page > 1 ? next.page : undefined,
      },
      options,
    );
  };

  const searchId = useId();
  const configs = useIdentifierConfigs();
  const people = usePeople(
    facilityId,
    {
      ...searchFilters(state.search, configs.data?.results),
      tags: state.tags.map((tag) => tag.id),
      tagsBehavior: state.tagsBehavior,
      ordering: "-modified_date",
    },
    state.page,
  );
  const rows = people.data?.results ?? [];
  const total = people.data?.count;
  const isFiltered = state.tags.length > 0 || state.search.trim() !== "";

  return (
    <Screen
      wide
      title={
        <span className="flex items-center gap-2">
          {t("mtm__people_title")}
          {total !== undefined && !isFiltered && (
            <Badge className="tabular-nums">
              {t("mtm__people_count", { count: total })}
            </Badge>
          )}
        </span>
      }
    >
      <Frame>
        <FrameHeader className="flex-row flex-wrap items-center gap-2">
          <div role="search" className="w-full sm:w-80">
            <InputGroup>
              <InputGroupAddon>
                <Search aria-hidden="true" />
              </InputGroupAddon>
              <InputGroupInput
                id={searchId}
                type="search"
                enterKeyHint="search"
                maxLength={200}
                aria-label={t("mtm__people_search_label")}
                placeholder={t("mtm__people_search_placeholder")}
                className="[&::-webkit-search-cancel-button]:appearance-none"
                value={state.search}
                onChange={(event) =>
                  // Typing does not add a history entry per keystroke.
                  update({ search: event.target.value }, { replace: true })
                }
              />
              {state.search && (
                <InputGroupAddon align="inline-end">
                  <InputGroupButton
                    size="icon-xs"
                    aria-label={t("mtm__people_search_clear")}
                    onClick={() => update({ search: "" })}
                  >
                    <X aria-hidden="true" />
                  </InputGroupButton>
                </InputGroupAddon>
              )}
            </InputGroup>
          </div>
          <TagPicker
            selected={state.tags}
            onChange={(tags) => update({ tags })}
            trigger={
              <Button variant="outline" className="shadow-sm">
                <ListFilter aria-hidden="true" />
                {t("mtm__filter")}
              </Button>
            }
          />
          {state.tags.length > 0 && <TagChip state={state} onChange={update} />}
        </FrameHeader>

        {people.isLoading && <PeopleRowsSkeleton />}
        {people.error && (
          <ErrorNotice error={people.error} onRetry={() => people.refetch()} />
        )}

        {people.data && rows.length === 0 && (
          <Card className="flex flex-col items-center justify-center border-dashed p-8 text-center">
            <div className="mb-4 rounded-full bg-primary/10 p-3">
              <Users className="size-6 text-primary" aria-hidden="true" />
            </div>
            <h3 role="status" className="text-lg font-semibold">
              {t(
                state.search.trim()
                  ? "mtm__no_people_title"
                  : isFiltered
                    ? "mtm__no_people_tags"
                    : "mtm__no_people_facility",
              )}
            </h3>
            <p className="mt-1 max-w-prose text-sm text-muted-foreground">
              {t(
                state.search.trim()
                  ? "mtm__no_people_search"
                  : isFiltered
                    ? "mtm__no_people_tags_hint"
                    : "mtm__no_people_facility_hint",
              )}
            </p>
            {isFiltered && (
              <Button
                variant="outline"
                size="sm"
                className="mt-4"
                onClick={() => update({ search: "", tags: [] })}
              >
                {t("mtm__household_filters_reset")}
              </Button>
            )}
          </Card>
        )}

        {rows.length > 0 && (
          // Columns follow the frame's width, which the sidebar changes.
          <div className="@container overflow-hidden rounded-xl border border-border bg-card">
            <div
              aria-hidden="true"
              className="hidden border-b border-soft-border bg-soft-background px-3.5 py-2 text-xs font-semibold text-muted-foreground @3xl:grid @3xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,2fr)_auto] @3xl:gap-3"
            >
              <span>{t("mtm__column_name")}</span>
              <span>{t("mtm__column_age_gender")}</span>
              <span>{t("mtm__tags")}</span>
              <span className="w-24" />
            </div>
            <ul aria-label={t("mtm__people_title")}>
              {rows.map((person) => (
                <PersonRow key={person.id} person={person} />
              ))}
            </ul>
          </div>
        )}

        {total !== undefined && (
          <ListFooter
            page={state.page}
            pageSize={PAGE_SIZE}
            total={total}
            shown={rows.length}
            onChange={(page) => update({ page })}
          />
        )}
      </Frame>
    </Screen>
  );
}
