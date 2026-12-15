import { CreditCard, FolderOpen, MapPin, Plus, Search, X } from "lucide-react";
import { useId } from "react";
import { useTranslation } from "react-i18next";

import { AppLink } from "@/components/AppLink";
import { ErrorNotice } from "@/components/ErrorNotice";
import { ListFooter } from "@/components/Pagination";
import { Screen } from "@/components/Screen";
import { StatusIcon } from "@/components/StatusIcon";
import { HouseholdCardsSkeleton } from "@/components/Skeletons";
import { Badge } from "@/components/ui/basics";
import { Button, buttonClass } from "@/components/ui/button";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/care/input-group";
import { Card } from "@/components/ui/care/card";
import { Frame, FrameHeader } from "@/components/ui/care/frame";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/care/tabs";
import { PAGE_SIZE } from "@/config";
import {
  useFacility,
  useFacilityHouseholdStats,
  useFacilityHouseholds,
} from "@/hooks/queries";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { readPage, useUrlParams } from "@/hooks/useUrlParams";
import { canAddHousehold } from "@/lib/area";
import { mapsLink } from "@/lib/geo";
import { usePaths } from "@/lib/paths";
import { displayCase } from "@/lib/person";
import { statusFromTags } from "@/lib/status";
import type { Household, VisitStatus } from "@/types";

type Filter = "all" | VisitStatus;
interface ListFilters {
  visitStatus: Filter;
  address: string;
  page: number;
}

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
  const paths = usePaths();
  const user = useCurrentUser();
  const facility = useFacility(facilityId);
  const searchId = useId();
  // In the URL, as Care FE's lists: ?status=verified&search=…&page=2.
  const { params, setParams } = useUrlParams();
  const filters: ListFilters = {
    visitStatus: FILTERS.includes(params.status as Filter)
      ? (params.status as Filter)
      : "all",
    address: params.search ?? "",
    page: readPage(params.page),
  };
  const applyFilters = (
    changes: Partial<ListFilters>,
    options?: { replace?: boolean },
  ) => {
    const next = { ...filters, page: 1, ...changes };
    // A new search or filter starts again from the first page.
    setParams(
      {
        status: next.visitStatus === "all" ? undefined : next.visitStatus,
        search: next.address,
        page: next.page > 1 ? next.page : undefined,
      },
      options,
    );
  };

  const households = useFacilityHouseholds(
    facilityId,
    {
      ...searchParams(filters.address),
      visit_status:
        filters.visitStatus === "all" ? undefined : filters.visitStatus,
    },
    filters.page,
  );
  const stats = useFacilityHouseholdStats(facilityId);
  const rows = households.data?.results ?? [];
  const total = households.data?.count;
  const isFiltered =
    filters.visitStatus !== "all" || filters.address.trim() !== "";
  // Hidden until the facility says the user may add; the backend still checks.
  const canAdd = canAddHousehold(facility.data, user);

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
      actions={
        canAdd && (
          <AppLink
            to={paths.newHousehold()}
            className={buttonClass("primary", "md")}
          >
            <Plus aria-hidden="true" />
            {t("mtm__new_household")}
          </AppLink>
        )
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
                  applyFilters(
                    { address: event.target.value },
                    // Typing does not add a history entry per keystroke.
                    { replace: true },
                  )
                }
              />
              {filters.address && (
                <InputGroupAddon align="inline-end">
                  <InputGroupButton
                    size="icon-xs"
                    aria-label={t("mtm__household_search_clear")}
                    onClick={() => {
                      applyFilters({ address: "" });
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
              applyFilters({ visitStatus: value as Filter })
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

        {households.isLoading && <HouseholdCardsSkeleton />}
        {households.error && (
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
                    applyFilters({ visitStatus: "all", address: "" });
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

        {total !== undefined && (
          <ListFooter
            page={filters.page}
            pageSize={PAGE_SIZE}
            total={total}
            shown={rows.length}
            onChange={(page) => applyFilters({ page })}
          />
        )}
      </Frame>
    </Screen>
  );
}
