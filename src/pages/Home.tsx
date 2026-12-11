import { ChevronRight } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { AppLink } from "@/components/AppLink";
import { AreaCounts } from "@/components/AreaCounts";
import { Screen } from "@/components/Screen";
import { Badge, Field, Notice, inputClass } from "@/components/ui/basics";
import { type AreaStatsState, useAreaStats } from "@/hooks/queries";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { areaKind, assignedAreas, parentNames } from "@/lib/area";
import { paths } from "@/lib/paths";
import type { Area } from "@/types";

function AssignedArea({ area, stats }: { area: Area; stats?: AreaStatsState }) {
  const above = parentNames(area.parent).slice(0, 2).join(", ");

  return (
    <li>
      <AppLink
        to={paths.area(area.id)}
        className="flex items-center gap-3 rounded-xl border border-border bg-card p-4 shadow-xs hover:bg-soft-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-lg leading-7 font-medium text-foreground">
              {area.name}
            </span>
            {areaKind(area) && <Badge>{areaKind(area)}</Badge>}
          </span>
          {above && (
            <span className="text-sm text-soft-foreground">{above}</span>
          )}
          <AreaCounts stats={stats} />
        </div>
        <ChevronRight
          className="size-5 shrink-0 text-soft-foreground"
          aria-hidden="true"
        />
      </AppLink>
    </li>
  );
}

export default function Home() {
  const { t } = useTranslation();
  const user = useCurrentUser();
  const areas = assignedAreas(user);
  const stats = useAreaStats(areas.map((area) => area.id));
  const name = [user?.first_name, user?.last_name].filter(Boolean).join(" ");
  const [search, setSearch] = useState("");
  const query = search.trim().toLowerCase();
  const visibleAreas = areas.filter((area) =>
    [area.name, ...parentNames(area.parent)].some((label) =>
      label.toLowerCase().includes(query),
    ),
  );

  return (
    <Screen
      title={t("mtm__home_title")}
      subtitle={name ? t("mtm__home_hello", { name }) : undefined}
    >
      <section className="flex flex-col gap-2" aria-labelledby="mtm-my-areas">
        <h2 id="mtm-my-areas" className="text-base font-medium text-foreground">
          {t("mtm__my_areas")}
        </h2>
        {areas.length > 3 && (
          <Field
            id="mtm-assigned-area-search"
            label={t("mtm__survey_area_search")}
          >
            <input
              id="mtm-assigned-area-search"
              className={inputClass}
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </Field>
        )}
        {areas.length === 0 ? (
          <Notice tone="warn" title={t("mtm__no_areas_title")}>
            {t("mtm__no_areas_body")}
          </Notice>
        ) : visibleAreas.length === 0 ? (
          <Notice>{t("mtm__survey_area_search_empty")}</Notice>
        ) : (
          <ul className="flex flex-col gap-2">
            {visibleAreas.map((area) => (
              <AssignedArea key={area.id} area={area} stats={stats[area.id]} />
            ))}
          </ul>
        )}
      </section>
    </Screen>
  );
}
