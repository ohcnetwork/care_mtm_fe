import { useQueryClient } from "@tanstack/react-query";
import { CreditCard, FolderOpen, MapPin, Search, X } from "lucide-react";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";

import { AppLink } from "@/components/AppLink";
import { ErrorNotice } from "@/components/ErrorNotice";
import { Screen } from "@/components/Screen";
import { StatusIcon } from "@/components/StatusIcon";
import { Badge, Spinner } from "@/components/ui/basics";
import { Button, buttonClass } from "@/components/ui/button";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/care/input-group";
import { Card } from "@/components/ui/care/card";
import { Frame, FrameFooter, FrameHeader } from "@/components/ui/care/frame";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/care/tabs";
import { PLUGIN_SLUG } from "@/config";
import {
  useFacilityHouseholdStats,
  useFacilityHouseholds,
} from "@/hooks/queries";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { mapsLink } from "@/lib/geo";
import { usePaths } from "@/lib/paths";
import { displayCase } from "@/lib/person";
import { statusFromTags } from "@/lib/status";
import type { Household, VisitStatus } from "@/types";

type Filter = "all" | VisitStatus;
interface ListFilters {
  visitStatus: Filter;
  address: string;
}

const DEFAULT_FILTERS: ListFilters = { visitStatus: "all", address: "" };
const FILTERS: Filter[] = ["all", "not_visited", "not_verified", "verified"];

/** A full 12-digit number is a smart card; anything else searches addresses. */
function searchParams(text: string) {
  const query = text.trim();
  const digits = query.replace(/[\s-]/g, "");
  if (/^[0-9]{12}$/.test(digits)) return { smart_card_number: digits };
  return query ? { address: query } : {};
}

function HouseholdCard({ household }: { household: Household }) {
  const { t } = useTranslation();
  const paths = usePaths();
  const card = [
    household.smart_card_number,
    household.ration_shop_code &&
      t("mtm__shop_code", { code: household.ration_shop_code }),
  ].filter(Boolean);
  const hasLocation =
    household.latitude !== null && household.longitude !== null;

  return (
    <li>
      <article className="flex h-full flex-col rounded-xl border border-border bg-card shadow-xs">
        <div className="flex flex-1 flex-col gap-2 px-3 py-3 sm:px-4 sm:py-3.5">
          <div className="flex items-start justify-between gap-3">
            <p className="line-clamp-2 text-base font-semibold break-words text-foreground">
              {displayCase(household.family_head || household.address)}
            </p>
            <StatusIcon status={statusFromTags(household.tags)} />
          </div>
          {household.family_head && (
            <p className="line-clamp-2 text-sm text-muted-foreground">
              {displayCase(household.address)}
            </p>
          )}
          {card.length > 0 && (
            <p className="flex items-center gap-1.5 text-sm text-soft-foreground tabular-nums">
              <CreditCard className="size-3.5 shrink-0" aria-hidden="true" />
              {card.join(" · ")}
            </p>
          )}
          {hasLocation && (
            <span className="inline-flex items-center gap-1 text-xs text-soft-foreground">
              <MapPin className="size-3.5" aria-hidden="true" />
              {t("mtm__location_saved_short")}
            </span>
          )}
        </div>
        {/* As in Care FE's encounter cards: a link-style action on the left,
            the main outline action on the right. */}
        <div className="flex items-center justify-between gap-2 rounded-b-xl border-t border-soft-border bg-soft-background px-3 py-2 sm:px-4">
          {hasLocation && (
            <a
              href={mapsLink(household.latitude!, household.longitude!)}
              target="_blank"
              rel="noreferrer"
              className={buttonClass(
                "tertiary",
                "md",
                "underline underline-offset-4",
              )}
            >
              {t("mtm__directions")}
            </a>
          )}
          <AppLink
            to={paths.household(household.organization, household.id)}
            className={buttonClass("outline", "md", "ml-auto")}
          >
            {t("mtm__view_household")}
          </AppLink>
        </div>
      </article>
    </li>
  );
}

/** The households of the facility in the URL: the app's only list. */
export default function HouseholdsPage({ facilityId }: { facilityId: string }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const username = useCurrentUser()?.username;
  const searchId = useId();
  const filtersKey = [
    PLUGIN_SLUG,
    "household-list-filters",
    username,
    facilityId,
  ];
  const [filters, setFilters] = useState<ListFilters>(
    () => queryClient.getQueryData<ListFilters>(filtersKey) ?? DEFAULT_FILTERS,
  );
  const applyFilters = (next: ListFilters) => {
    setFilters(next);
    // Keep the filters when staff open a household and come back.
    if (username) queryClient.setQueryData(filtersKey, next);
  };

  const households = useFacilityHouseholds(facilityId, {
    ...searchParams(filters.address),
    visit_status:
      filters.visitStatus === "all" ? undefined : filters.visitStatus,
  });
  const stats = useFacilityHouseholdStats(facilityId);
  const rows = households.data?.pages.flatMap((page) => page.results) ?? [];
  const total = households.data?.pages.at(-1)?.count;
  const isFiltered =
    filters.visitStatus !== "all" || filters.address.trim() !== "";

  return (
    <Screen
      wide
      title={
        <span className="flex items-center gap-2">
          {t("mtm__households_title")}
          {stats.data && (
            <Badge className="tabular-nums">
              {t("mtm__households_count", { count: stats.data.total })}
            </Badge>
          )}
        </span>
      }
    >
      <Frame>
        <FrameHeader className="flex-col gap-2 sm:flex-row sm:items-center">
          <div role="search" className="flex-1">
            <InputGroup>
              <InputGroupAddon>
                <Search aria-hidden="true" />
              </InputGroupAddon>
              <InputGroupInput
                id={searchId}
                type="search"
                enterKeyHint="search"
                maxLength={120}
                aria-label={t("mtm__household_search_label")}
                placeholder={t("mtm__household_search_placeholder")}
                className="[&::-webkit-search-cancel-button]:appearance-none"
                value={filters.address}
                onChange={(event) =>
                  applyFilters({ ...filters, address: event.target.value })
                }
              />
              {filters.address && (
                <InputGroupAddon align="inline-end">
                  <InputGroupButton
                    size="icon-xs"
                    aria-label={t("mtm__household_search_clear")}
                    onClick={() => {
                      applyFilters({ ...filters, address: "" });
                    }}
                  >
                    <X aria-hidden="true" />
                  </InputGroupButton>
                </InputGroupAddon>
              )}
            </InputGroup>
          </div>
          <Tabs
            value={filters.visitStatus}
            onValueChange={(value) =>
              applyFilters({ ...filters, visitStatus: value as Filter })
            }
          >
            <TabsList
              aria-label={t("mtm__filter_label")}
              className="w-full justify-start overflow-x-auto [scrollbar-width:none] sm:w-fit [&::-webkit-scrollbar]:hidden"
            >
              {FILTERS.map((filter) => (
                <TabsTrigger
                  key={filter}
                  value={filter}
                  className="flex-none font-semibold data-active:text-foreground sm:flex-1"
                >
                  {t(`mtm__filter_${filter}`)}
                  {stats.data && (
                    <span className="text-xs font-medium text-soft-foreground tabular-nums">
                      {filter === "all" ? stats.data.total : stats.data[filter]}
                    </span>
                  )}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        </FrameHeader>

        {households.isLoading && <Spinner label={t("mtm__loading")} />}
        {households.error && !households.isFetchNextPageError && (
          <ErrorNotice
            error={households.error}
            onRetry={() => households.refetch()}
          />
        )}

        {households.data && rows.length === 0 && (
          // Care FE's list empty state: a dashed card, a round icon, a
          // heading, what is applied, and one way out.
          <Card className="flex flex-col items-center justify-center border-dashed p-8 text-center">
            <div className="mb-4 rounded-full bg-primary/10 p-3">
              <FolderOpen className="size-6 text-primary" aria-hidden="true" />
            </div>
            <h3 role="status" className="text-lg font-semibold">
              {t(
                isFiltered
                  ? "mtm__no_households_title"
                  : "mtm__no_households_facility",
              )}
            </h3>
            {isFiltered && (
              <p className="mt-1 max-w-prose text-sm text-muted-foreground">
                {filters.address
                  ? t("mtm__household_search_none")
                  : t("mtm__no_households_filter")}
              </p>
            )}
            {isFiltered && (
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    applyFilters(DEFAULT_FILTERS);
                  }}
                >
                  {t("mtm__household_filters_reset")}
                </Button>
              </div>
            )}
          </Card>
        )}

        {rows.length > 0 && (
          // The grid counts columns from the frame's width, which the
          // sidebar changes, as in Care FE's encounter cards.
          <div className="@container">
            <ul
              aria-label={t("mtm__households_title")}
              className="grid grid-cols-1 gap-2 @2xl:grid-cols-2 @5xl:grid-cols-3 @7xl:grid-cols-4"
            >
              {rows.map((household) => (
                <HouseholdCard key={household.id} household={household} />
              ))}
            </ul>
          </div>
        )}

        {households.isFetchNextPageError && (
          <ErrorNotice
            error={households.error}
            onRetry={() => households.fetchNextPage()}
          />
        )}
        {rows.length > 0 && total !== undefined && (
          <FrameFooter className="flex-row flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-muted-foreground">
              {t("mtm__showing_range", { shown: rows.length, total })}
            </span>
            {households.hasNextPage && !households.isFetchNextPageError && (
              <Button
                variant="outline"
                size="sm"
                disabled={households.isFetchingNextPage}
                onClick={() => households.fetchNextPage()}
              >
                {households.isFetchingNextPage
                  ? t("mtm__loading")
                  : t("mtm__load_more_short")}
              </Button>
            )}
          </FrameFooter>
        )}
      </Frame>
    </Screen>
  );
}
