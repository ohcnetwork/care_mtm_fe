import { useTranslation } from "react-i18next";

import type { AreaCount } from "@/hooks/queries";

import { ProgressBar } from "./ui/basics";

/** "4 of 13 verified" with a bar. Shows a dash while loading or with no access. */
export function AreaCounts({ count }: { count: AreaCount | undefined }) {
  const { t } = useTranslation();
  if (!count || count.isLoading) {
    return <p className="text-sm text-soft-foreground">{t("mtm__counting")}</p>;
  }
  if (count.denied) {
    return (
      <p className="text-sm text-soft-foreground">
        {t("mtm__no_access_short")}
      </p>
    );
  }
  if (count.total === null || count.verified === null) {
    return (
      <p className="text-sm text-soft-foreground">{t("mtm__count_failed")}</p>
    );
  }
  const label = t("mtm__verified_of", {
    verified: count.verified,
    total: count.total,
  });
  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-sm text-muted-foreground">{label}</p>
      <ProgressBar value={count.verified} total={count.total} label={label} />
    </div>
  );
}

/** Adds up the areas the user can see. */
export function sumCounts(counts: (AreaCount | undefined)[]): AreaCount {
  const seen = counts.filter(
    (count): count is AreaCount => !!count && !count.denied,
  );
  const isLoading = counts.some((count) => !count || count.isLoading);
  const failed = seen.some(
    (count) =>
      !count.isLoading && (count.total === null || count.verified === null),
  );
  return {
    total: failed
      ? null
      : seen.reduce((sum, count) => sum + (count.total ?? 0), 0),
    verified: failed
      ? null
      : seen.reduce((sum, count) => sum + (count.verified ?? 0), 0),
    denied: counts.length > 0 && seen.length === 0 && !isLoading,
    isLoading,
  };
}
