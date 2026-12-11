import { ChevronRight, MapPin, Plus } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { MAX_CHILD_AREAS, STATUS_TAGS } from "@/config";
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
import type { Area, Household } from "@/types";
import { isForbidden } from "@/utils/api";

import { AppLink } from "./AppLink";
import { AreaCounts } from "./AreaCounts";
import { ErrorNotice } from "./ErrorNotice";
import { RationShopImport } from "./RationShopImport";
import { StatusBadge } from "./StatusBadge";
import { Badge, Card, Notice, Spinner } from "./ui/basics";
import { Button, buttonClass } from "./ui/button";
import { Segmented } from "./ui/segmented";

type Filter = "all" | "verified" | "not_verified";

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

function Households({ area, canManage }: { area: Area; canManage: boolean }) {
  const { t } = useTranslation();
  const [filter, setFilter] = useState<Filter>("all");
  const tag = filter === "all" ? undefined : STATUS_TAGS[filter];
  const households = useHouseholds(area.id, tag);
  const rows = households.data?.pages.flatMap((page) => page.results) ?? [];
  const total = households.data?.pages[0]?.count ?? 0;
  const canImport =
    canManage &&
    area.org_type === "govt" &&
    VILLAGE_LEVELS.has(area.metadata?.govt_org_type ?? "");
  // A parent area usually holds no households itself: skip the filter there.
  const isEmptyParent =
    area.has_children && filter === "all" && !!households.data && total === 0;

  return (
    <section className="flex flex-col gap-3" aria-labelledby="mtm-households">
      <div className="flex items-center justify-between gap-2">
        <h2
          id="mtm-households"
          className="text-base font-medium text-foreground"
        >
          {t(area.has_children ? "mtm__households_direct" : "mtm__households_in", {
            name: area.name,
          })}
        </h2>
        {households.data && !isEmptyParent && <Badge>{total}</Badge>}
      </div>

      {canImport && (
        <RationShopImport key={area.id} areaId={area.id} areaName={area.name} />
      )}

      {!isEmptyParent && (
        <Segmented<Filter>
          label={t("mtm__filter_label")}
          value={filter}
          onChange={(value) => setFilter(value ?? "all")}
          options={[
            { value: "all", label: t("mtm__filter_all"), tone: "neutral" },
            { value: "verified", label: t("mtm__status_verified"), tone: "ok" },
            {
              value: "not_verified",
              label: t("mtm__status_not_verified"),
              tone: "bad",
            },
          ]}
        />
      )}

      {households.isLoading && <Spinner label={t("mtm__loading")} />}
      {households.error && (
        <ErrorNotice
          error={households.error}
          onRetry={() => households.refetch()}
          forbidden={t("mtm__no_access_area")}
        />
      )}

      {households.data && rows.length === 0 && (
        <Card className="text-center text-sm text-muted-foreground">
          {filter === "all"
            ? area.has_children
              ? t("mtm__no_households_parent")
              : t("mtm__no_households")
            : t("mtm__no_households_filter")}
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

      {households.hasNextPage && (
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

      {canManage && !isForbidden(households.error) && (
        <AppLink
          to={paths.newHousehold(area.id)}
          className={buttonClass("outline", "md", "border-dashed")}
        >
          <Plus aria-hidden="true" />
          {t("mtm__add_household")}
        </AppLink>
      )}
    </section>
  );
}

/** Child areas and households of one area. Used by the page and the org tab. */
export function AreaView({ area }: { area: Area }) {
  const { t } = useTranslation();
  const user = useCurrentUser();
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
        </Card>
      )}
      {area.has_children && (
        <ChildAreas area={area} childAreas={childAreas} stats={stats} />
      )}
      {canView ? (
        <Households area={area} canManage={canManage} />
      ) : (
        <Notice tone="warn" title={t("mtm__no_access_title")}>
          {t("mtm__no_access_area")}
        </Notice>
      )}
    </div>
  );
}
