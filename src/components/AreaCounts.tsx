import { useTranslation } from "react-i18next";

import type { AreaStatsState } from "@/hooks/queries";

import { Badge, ProgressBar } from "./ui/basics";

export function AreaCounts({ stats }: { stats: AreaStatsState | undefined }) {
  const { t } = useTranslation();
  if (!stats || stats.state === "loading") {
    return <p className="text-sm text-soft-foreground">{t("mtm__counting")}</p>;
  }
  if (stats.state !== "ready") {
    return (
      <p className="text-sm text-soft-foreground">
        {t(
          stats.state === "denied" ? "mtm__no_access_short" : "mtm__count_failed",
        )}
      </p>
    );
  }
  const { verified, total, not_verified, not_visited } = stats.counts;
  const label = t("mtm__verified_of", { verified, total });
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-medium text-foreground tabular-nums">{label}</p>
      {total > 0 && <ProgressBar value={verified} total={total} label={label} />}
      <div className="flex flex-wrap gap-1.5 tabular-nums">
        <Badge tone={not_verified > 0 ? "warn" : "neutral"}>
          {t("mtm__not_verified_count", { count: not_verified })}
        </Badge>
        <Badge>{t("mtm__not_visited_count", { count: not_visited })}</Badge>
      </div>
    </div>
  );
}
