import { useQueryClient } from "@tanstack/react-query";
import { ChevronRight, MapPin, Plus, Search, X } from "lucide-react";
import { type Ref, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { MAX_CHILD_AREAS, PLUGIN_SLUG } from "@/config";
import {
  type AreaStatsState,
  useAreaStats,
  useChildAreas,
  useHouseholds,
} from "@/hooks/queries";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { areaKind, householdAccess } from "@/lib/area";
import { paths } from "@/lib/paths";
import { otherTags, statusFromTags } from "@/lib/status";
import type { Area, Household, VisitStatus } from "@/types";
import { isForbidden } from "@/utils/api";

import { AppLink } from "./AppLink";
import { AreaCounts } from "./AreaCounts";
import { ErrorNotice } from "./ErrorNotice";
import { RationShopImport } from "./RationShopImport";
import { StatusBadge } from "./StatusBadge";
import { Badge, Card, Field, Notice, Spinner, inputClass } from "./ui/basics";
import { Button, buttonClass } from "./ui/button";
import { Segmented } from "./ui/segmented";

type Filter = "all" | VisitStatus;
type ListFilters = { visitStatus: Filter; address: string };

const DEFAULT_FILTERS: ListFilters = { visitStatus: "all", address: "" };

const VILLAGE_LEVELS = new Set(["village", "grama_panchayat", "habitation"]);
const ROW_LINK =
  "flex min-h-14 items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 shadow-xs hover:bg-soft-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

function ChildAreas({
  area,
  childAreas,
  stats,
}: {
  area: Area;
  childAreas: ReturnType<typeof useChildAreas>;
  stats: Record<string, AreaStatsState>;
}) {
  const { t } = useTranslation();
  const list = childAreas.data?.results ?? [];

  if (childAreas.isLoading) return <Spinner label={t("mtm__loading")} />;
  if (childAreas.error) {
    return (
      <ErrorNotice error={childAreas.error} onRetry={() => childAreas.refetch()} />
    );
  }
  if (!list.length) return null;

  return (
    <section className="flex flex-col gap-2" aria-labelledby="mtm-child-areas">
      <h2
        id="mtm-child-areas"
        className="text-base font-medium text-foreground"
      >
        {t("mtm__areas_inside", { name: area.name })}
      </h2>
      <ul className="flex flex-col gap-2">
        {list.map((child) => (
          <li key={child.id}>
            <AppLink to={paths.area(child.id)} className={ROW_LINK}>
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <span className="flex items-center gap-2">
                  <span className="truncate font-medium text-foreground">
                    {child.name}
                  </span>
                  {areaKind(child) && <Badge>{areaKind(child)}</Badge>}
                </span>
                <AreaCounts stats={stats[child.id]} />
              </div>
              <ChevronRight
                className="size-4 shrink-0 text-soft-foreground"
                aria-hidden="true"
              />
            </AppLink>
          </li>
        ))}
      </ul>
      {(childAreas.data?.count ?? 0) > MAX_CHILD_AREAS && (
        <Notice>{t("mtm__areas_capped", { count: MAX_CHILD_AREAS })}</Notice>
      )}
    </section>
  );
}

function HouseholdRow({
  areaId,
  household,
}: {
  areaId: string;
  household: Household;
}) {
  const { t } = useTranslation();
  const extra = otherTags(household.tags);
  return (
    <li>
      <AppLink to={paths.household(areaId, household.id)} className={ROW_LINK}>
        <span className="flex min-w-0 flex-1 flex-col gap-1.5">
          <span className="text-sm font-medium break-words text-foreground">
            {household.address}
          </span>
          <span className="flex flex-wrap items-center gap-1.5">
            <StatusBadge status={statusFromTags(household.tags)} />
            {household.latitude !== null && (
              <Badge>
                <MapPin className="size-3" aria-hidden="true" />
                {t("mtm__location_saved_short")}
              </Badge>
            )}
            {extra.map((tag) => (
              <Badge key={tag}>{tag}</Badge>
            ))}
          </span>
        </span>
        <ChevronRight
          className="size-4 shrink-0 text-soft-foreground"
          aria-hidden="true"
        />
      </AppLink>
    </li>
  );
}

function Households({
  area,
  canManage,
  username,
  sectionRef,
}: {
  area: Area;
  canManage: boolean;
  username?: string;
  sectionRef: Ref<HTMLElement>;
}) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const searchId = useId();
  const searchInput = useRef<HTMLInputElement>(null);
  const filtersKey = [PLUGIN_SLUG, "household-list-filters", username, area.id];
  const [filters, setFilters] = useState<ListFilters>(
    () => queryClient.getQueryData<ListFilters>(filtersKey) ?? DEFAULT_FILTERS,
  );
  const [addressDraft, setAddressDraft] = useState(filters.address);

  const applyFilters = (next: ListFilters) => {
    setFilters(next);
    // Keep the filters when staff open a household and return to this area.
    if (username) queryClient.setQueryData(filtersKey, next);
  };
  const clearFilters = () => {
    setAddressDraft("");
    applyFilters(DEFAULT_FILTERS);
  };
  const isFiltered = filters.visitStatus !== "all" || filters.address !== "";
  const households = useHouseholds(area.id, {
    address: filters.address || undefined,
    visit_status:
      filters.visitStatus === "all" ? undefined : filters.visitStatus,
  });
  const rows = households.data?.pages.flatMap((page) => page.results) ?? [];
  const total = households.data?.pages.at(-1)?.count ?? 0;
  const canImport =
    canManage &&
    area.org_type === "govt" &&
    VILLAGE_LEVELS.has(area.metadata?.govt_org_type ?? "");
  // A parent area usually holds no households itself: skip the filter there.
  const isEmptyParent =
    area.has_children && !isFiltered && !!households.data && total === 0;

  return (
    <section
      ref={sectionRef}
      tabIndex={-1}
      className="flex scroll-mt-20 flex-col gap-3"
      aria-labelledby="mtm-households"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <h2
            id="mtm-households"
            className="text-base font-medium text-foreground"
          >
            {t(
              area.has_children
                ? "mtm__households_direct"
                : "mtm__households_in",
              {
                name: area.name,
              },
            )}
          </h2>
          {households.data && !isEmptyParent && (
            <Badge aria-live="polite">{total}</Badge>
          )}
        </div>
        {canManage && !isForbidden(households.error) && (
          <AppLink
            to={paths.newHousehold(area.id)}
            className={buttonClass("outline")}
          >
            <Plus aria-hidden="true" />
            {t("mtm__add_household")}
          </AppLink>
        )}
      </div>

      {!isEmptyParent && (
        <div className="flex flex-col gap-3">
          <form
            role="search"
            aria-label={t("mtm__household_search_label")}
            onSubmit={(event) => {
              event.preventDefault();
              const address = addressDraft.trim();
              setAddressDraft(address);
              applyFilters({ ...filters, address });
            }}
          >
            <Field id={searchId} label={t("mtm__household_search_label")}>
              <div className="flex gap-2">
                <div className="relative min-w-0 flex-1">
                  <input
                    ref={searchInput}
                    id={searchId}
                    type="search"
                    enterKeyHint="search"
                    autoComplete="off"
                    maxLength={120}
                    placeholder={t("mtm__household_search_placeholder")}
                    className={`${inputClass} pr-11 [&::-webkit-search-cancel-button]:appearance-none`}
                    value={addressDraft}
                    onChange={(event) => setAddressDraft(event.target.value)}
                  />
                  {(addressDraft || filters.address) && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="absolute right-0 top-0"
                      aria-label={t("mtm__household_search_clear")}
                      onClick={() => {
                        setAddressDraft("");
                        applyFilters({ ...filters, address: "" });
                        searchInput.current?.focus();
                      }}
                    >
                      <X aria-hidden="true" />
                    </Button>
                  )}
                </div>
                <Button type="submit" variant="outline">
                  <Search aria-hidden="true" />
                  {t("mtm__search")}
                </Button>
              </div>
            </Field>
          </form>
          <Segmented<Filter>
            label={t("mtm__filter_label")}
            value={filters.visitStatus}
            onChange={(value) =>
              applyFilters({ ...filters, visitStatus: value ?? "all" })
            }
            options={[
              { value: "all", label: t("mtm__filter_all"), tone: "neutral" },
              {
                value: "not_visited",
                label: t("mtm__filter_to_visit"),
                tone: "neutral",
              },
              {
                value: "not_verified",
                label: t("mtm__filter_follow_up"),
                tone: "warn",
              },
              {
                value: "verified",
                label: t("mtm__filter_verified"),
                tone: "ok",
              },
            ]}
          />
        </div>
      )}

      {households.isLoading && <Spinner label={t("mtm__loading")} />}
      {households.error && !households.isFetchNextPageError && (
        <ErrorNotice
          error={households.error}
          onRetry={() => households.refetch()}
          forbidden={t("mtm__no_access_area")}
        />
      )}

      {households.data && rows.length === 0 && (
        <Card className="flex flex-col items-center gap-2 text-center text-sm text-muted-foreground">
          <p role="status">
            {filters.address && filters.visitStatus === "all"
              ? t("mtm__household_search_none")
              : isFiltered
                ? t("mtm__no_households_filter")
                : area.has_children
                  ? t("mtm__no_households_parent")
                  : t("mtm__no_households")}
          </p>
          {isFiltered && (
            <Button variant="ghost" onClick={clearFilters}>
              {t("mtm__household_filters_reset")}
            </Button>
          )}
        </Card>
      )}

      {rows.length > 0 && (
        <ul className="flex flex-col gap-2">
          {rows.map((household) => (
            <HouseholdRow
              key={household.id}
              areaId={area.id}
              household={household}
            />
          ))}
        </ul>
      )}

      {households.isFetchNextPageError && (
        <ErrorNotice
          error={households.error}
          onRetry={() => households.fetchNextPage()}
          forbidden={t("mtm__no_access_area")}
        />
      )}

      {households.hasNextPage && !households.isFetchNextPageError && (
        <Button
          variant="outline"
          disabled={households.isFetchingNextPage}
          onClick={() => households.fetchNextPage()}
        >
          {households.isFetchingNextPage
            ? t("mtm__loading")
            : t("mtm__load_more", { shown: rows.length, total })}
        </Button>
      )}

      {canImport && (
        <RationShopImport key={area.id} areaId={area.id} areaName={area.name} />
      )}
    </section>
  );
}

/** Child areas and households of one area. Used by the page and the org tab. */
export function AreaView({ area }: { area: Area }) {
  const { t } = useTranslation();
  const user = useCurrentUser();
  const householdSection = useRef<HTMLElement>(null);
  const { canView, canManage } = householdAccess(area, user);
  const childAreas = useChildAreas(area.id, area.has_children);
  const stats = useAreaStats(
    [
      ...(canView ? [area.id] : []),
      ...(childAreas.data?.results.map((child) => child.id) ?? []),
    ],
    !area.has_children || !childAreas.isPending,
  );

  return (
    <div className="flex flex-col gap-6">
      {canView && (
        <Card className="flex flex-col gap-3">
          <h2 className="text-base font-medium text-foreground">
            {t(
              area.has_children
                ? "mtm__household_stats_rollup"
                : "mtm__household_stats",
            )}
          </h2>
          <AreaCounts stats={stats[area.id]} />
          {area.has_children && (
            <Button
              variant="outline"
              onClick={() => {
                householdSection.current?.scrollIntoView({ block: "start" });
                householdSection.current?.focus({ preventScroll: true });
              }}
            >
              <Search aria-hidden="true" />
              {t("mtm__household_list_jump")}
            </Button>
          )}
        </Card>
      )}
      {area.has_children && (
        <ChildAreas area={area} childAreas={childAreas} stats={stats} />
      )}
      {canView ? (
        <Households
          key={`${user?.username ?? ""}:${area.id}`}
          area={area}
          canManage={canManage}
          username={user?.username}
          sectionRef={householdSection}
        />
      ) : (
        <Notice tone="warn" title={t("mtm__no_access_title")}>
          {t("mtm__no_access_area")}
        </Notice>
      )}
    </div>
  );
}
