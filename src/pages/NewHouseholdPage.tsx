import { MapPin } from "lucide-react";
import { type FormEvent, useState } from "react";
import { useTranslation } from "react-i18next";

import { ErrorNotice } from "@/components/ErrorNotice";
import { Screen } from "@/components/Screen";
import { Card, Field, Notice, textareaClass } from "@/components/ui/basics";
import { Button } from "@/components/ui/button";
import { useArea, useCreateHousehold } from "@/hooks/queries";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { useGo } from "@/hooks/useGo";
import { useLocationReader } from "@/hooks/useLocationReader";
import { householdAccess } from "@/lib/area";
import { type Point, formatPoint } from "@/lib/geo";
import { paths } from "@/lib/paths";

export default function NewHouseholdPage({ areaId }: { areaId: string }) {
  const { t } = useTranslation();
  const go = useGo();
  const user = useCurrentUser();
  const area = useArea(areaId);
  const create = useCreateHousehold(areaId);
  const location = useLocationReader();
  const [address, setAddress] = useState("");
  const [point, setPoint] = useState<Point | null>(null);
  const [showErrors, setShowErrors] = useState(false);
  const { canManage } = householdAccess(area.data, user);
  const isEmpty = !address.trim();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setShowErrors(true);
    if (isEmpty) return;
    create.mutate(
      { address: address.trim(), ...(point ?? {}) },
      {
        onSuccess: (household) =>
          go(paths.household(areaId, household.id), { replace: true }),
      },
    );
  };

  return (
    <Screen
      title={t("mtm__add_household")}
      subtitle={area.data?.name}
      back={{
        to: paths.area(areaId),
        label: area.data?.name ?? t("mtm__back"),
      }}
    >
      {area.error && (
        <ErrorNotice error={area.error} onRetry={() => area.refetch()} />
      )}
      {area.data && !canManage ? (
        <Notice tone="warn" title={t("mtm__no_access_title")}>
          {t("mtm__no_manage_area")}
        </Notice>
      ) : (
        <form onSubmit={submit} noValidate className="flex flex-col gap-4">
          <Card className="flex flex-col gap-4">
            <Field
              id="mtm-new-address"
              label={t("mtm__address")}
              hint={t("mtm__address_hint")}
              error={showErrors && isEmpty ? t("mtm__address_required") : null}
            >
              <textarea
                id="mtm-new-address"
                className={textareaClass}
                value={address}
                required
                aria-invalid={showErrors && isEmpty}
                onChange={(event) => setAddress(event.target.value)}
              />
            </Field>
            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium text-foreground">
                {t("mtm__location_optional")}
              </span>
              <Button
                variant="outline"
                disabled={location.isReading}
                onClick={async () => {
                  const next = await location.read();
                  if (next) setPoint(next);
                }}
              >
                <MapPin aria-hidden="true" />
                {location.isReading
                  ? t("mtm__location_reading")
                  : point
                    ? t("mtm__location_update")
                    : t("mtm__location_get")}
              </Button>
              {point && (
                <p className="text-sm text-muted-foreground tabular-nums">
                  {formatPoint(point.latitude, point.longitude)}
                </p>
              )}
              {location.failure && (
                <Notice tone="warn">
                  {t(`mtm__location_${location.failure}`)}
                </Notice>
              )}
            </div>
          </Card>
          {create.error && <ErrorNotice error={create.error} />}
          <Button type="submit" disabled={create.isPending}>
            {create.isPending ? t("mtm__saving") : t("mtm__add_household")}
          </Button>
        </form>
      )}
    </Screen>
  );
}
