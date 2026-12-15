import { Crosshair } from "lucide-react";
import { type FormEvent, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { AreaPicker, areaParents } from "@/components/AreaPicker";
import { ErrorNotice } from "@/components/ErrorNotice";
import { Screen } from "@/components/Screen";
import {
  Card,
  Field,
  Notice,
  Spinner,
  textareaClass,
} from "@/components/ui/basics";
import { Button } from "@/components/ui/button";
import { useCreateHousehold, useFacility } from "@/hooks/queries";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { useGo } from "@/hooks/useGo";
import { useLocationReader } from "@/hooks/useLocationReader";
import { canAddHousehold } from "@/lib/area";
import { type Point, formatPoint } from "@/lib/geo";
import { usePaths } from "@/lib/paths";
import type { AreaOption } from "@/types";
import { readFieldError } from "@/utils/api";

/** Adds a household to the facility, in an area it can register in. */
export default function NewHouseholdPage({
  facilityId,
}: {
  facilityId: string;
}) {
  const { t } = useTranslation();
  const paths = usePaths();
  const go = useGo();
  const user = useCurrentUser();
  const facility = useFacility(facilityId);
  const create = useCreateHousehold(facilityId);
  const location = useLocationReader();
  const [area, setArea] = useState<AreaOption | null>(null);
  const [address, setAddress] = useState("");
  const [point, setPoint] = useState<Point | null>(null);
  const [showErrors, setShowErrors] = useState(false);
  const canAdd = canAddHousehold(facility.data, user);
  const busy = create.isPending || location.isReading;

  // The backend refuses an area outside the facility's own; say so there.
  const areaServerError = readFieldError(create.error, "organization");
  const areaError =
    showErrors && !area ? t("mtm__area_required") : (areaServerError ?? null);
  const addressError =
    showErrors && !address.trim() ? t("mtm__address_required") : null;
  // Once an area is picked, its parents line replaces the hint.
  const areaHint = area ? undefined : t("mtm__area_hint");
  const areaDescribedBy =
    [
      area?.parents.length ? "mtm-new-area-parents" : "",
      areaError ? "mtm-new-area-error" : areaHint ? "mtm-new-area-hint" : "",
    ]
      .filter(Boolean)
      .join(" ") || undefined;

  const capture = async () => {
    if (busy) return;
    const next = await location.read();
    if (next) setPoint(next);
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    setShowErrors(true);
    if (!area || !address.trim()) return;
    create.mutate(
      {
        organization: area.id,
        address: address.trim(),
        ...(point && {
          latitude: Number(point.latitude),
          longitude: Number(point.longitude),
        }),
      },
      {
        onSuccess: (household) => {
          toast.success(t("mtm__household_added"));
          go(paths.household(household.organization, household.id), {
            replace: true,
          });
        },
      },
    );
  };

  return (
    <Screen
      title={t("mtm__new_household")}
      subtitle={facility.data?.name}
      back={{ to: paths.households(), label: t("mtm__households_title") }}
    >
      {facility.isLoading && <Spinner label={t("mtm__loading")} />}
      {facility.error && (
        <ErrorNotice
          error={facility.error}
          onRetry={() => facility.refetch()}
          forbidden={t("mtm__no_add_household")}
        />
      )}
      {facility.data && !canAdd && (
        <Notice tone="warn" title={t("mtm__no_access_title")}>
          {t("mtm__no_add_household")}
        </Notice>
      )}
      {facility.data && canAdd && (
        <form onSubmit={submit} noValidate className="flex flex-col gap-4">
          <Card className="flex flex-col gap-4">
            <Field
              id="mtm-new-area"
              label={t("mtm__area")}
              hint={areaHint}
              error={areaError}
            >
              <AreaPicker
                id="mtm-new-area"
                facilityId={facilityId}
                value={area}
                onChange={(next) => {
                  setArea(next);
                  // A refused area's error is stale once another is picked.
                  create.reset();
                }}
                invalid={!!areaError}
                describedBy={areaDescribedBy}
                disabled={create.isPending}
              />
              {!!area?.parents.length && (
                <p
                  id="mtm-new-area-parents"
                  className="text-xs break-words text-muted-foreground"
                >
                  {areaParents(area)}
                </p>
              )}
            </Field>
            <Field
              id="mtm-new-address"
              label={t("mtm__address")}
              hint={t("mtm__address_hint")}
              error={addressError}
            >
              <textarea
                id="mtm-new-address"
                className={textareaClass}
                value={address}
                disabled={create.isPending}
                aria-invalid={!!addressError}
                aria-describedby={
                  addressError
                    ? "mtm-new-address-error"
                    : "mtm-new-address-hint"
                }
                onChange={(event) => setAddress(event.target.value)}
              />
            </Field>
            <div
              role="group"
              aria-labelledby="mtm-new-location"
              className="flex flex-col gap-2"
            >
              <span
                id="mtm-new-location"
                className="text-sm font-medium text-foreground"
              >
                {t("mtm__location_optional")}
              </span>
              {point ? (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-foreground tabular-nums">
                    {formatPoint(point.latitude, point.longitude)}
                  </p>
                  <div className="flex gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={busy}
                      onClick={capture}
                    >
                      <Crosshair aria-hidden="true" />
                      {location.isReading
                        ? t("mtm__location_reading")
                        : t("mtm__location_recapture")}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={busy}
                      onClick={() => setPoint(null)}
                    >
                      {t("mtm__location_clear")}
                    </Button>
                  </div>
                </div>
              ) : (
                <>
                  <Button variant="outline" disabled={busy} onClick={capture}>
                    <Crosshair aria-hidden="true" />
                    {location.isReading
                      ? t("mtm__location_reading")
                      : t("mtm__location_capture")}
                  </Button>
                  <p className="text-xs text-soft-foreground">
                    {t("mtm__location_new_hint")}
                  </p>
                </>
              )}
              {location.failure && (
                <Notice tone="warn">
                  {t(`mtm__location_${location.failure}`)}
                </Notice>
              )}
            </div>
          </Card>
          {create.error && !areaServerError && (
            <ErrorNotice
              error={create.error}
              forbidden={t("mtm__no_add_household")}
            />
          )}
          <Button type="submit" disabled={busy}>
            {create.isPending ? t("mtm__saving") : t("mtm__add_household")}
          </Button>
        </form>
      )}
    </Screen>
  );
}
