import { useTranslation } from "react-i18next";

import { AreaView } from "@/components/AreaView";
import { ErrorNotice } from "@/components/ErrorNotice";
import { Screen } from "@/components/Screen";
import { Spinner } from "@/components/ui/basics";
import { useArea } from "@/hooks/queries";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { areaKind, assignedAreas, parentNames } from "@/lib/area";
import { paths } from "@/lib/paths";

export default function AreaPage({ areaId }: { areaId: string }) {
  const { t } = useTranslation();
  const user = useCurrentUser();
  const area = useArea(areaId);

  // Go up to the parent area, unless this is where the user's own role starts.
  const isAssigned = assignedAreas(user).some((own) => own.id === areaId);
  const parent = area.data?.parent;
  const back =
    !isAssigned && parent?.id
      ? { to: paths.area(parent.id), label: parent.name }
      : { to: paths.home(), label: t("mtm__home_title") };

  const subtitle = area.data
    ? [areaKind(area.data), ...parentNames(parent).slice(0, 2)]
        .filter(Boolean)
        .join(" · ")
    : undefined;

  return (
    <Screen
      title={area.data?.name ?? t("mtm__area_title")}
      subtitle={subtitle}
      back={back}
    >
      {area.isLoading && <Spinner label={t("mtm__loading")} />}
      {area.error && (
        <ErrorNotice error={area.error} onRetry={() => area.refetch()} />
      )}
      {area.data && <AreaView area={area.data} />}
    </Screen>
  );
}
