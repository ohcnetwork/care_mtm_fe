import { MapPin } from "lucide-react";
import { type FormEvent, useState } from "react";
import { useTranslation } from "react-i18next";

import {
  AadhaarHouseholdLookup,
  AadhaarImportError,
} from "@/components/AadhaarHouseholdLookup";
import { ErrorNotice } from "@/components/ErrorNotice";
import { Screen } from "@/components/Screen";
import { Card, Field, Notice, textareaClass } from "@/components/ui/basics";
import { Button } from "@/components/ui/button";
import {
  useArea,
  useCreateHousehold,
  useImportAadhaarHousehold,
} from "@/hooks/queries";
import { useAadhaarLookup } from "@/hooks/useAadhaarLookup";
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
  const importHousehold = useImportAadhaarHousehold(areaId);
  const lookup = useAadhaarLookup(areaId);
  const location = useLocationReader();
  const [manualAddress, setManualAddress] = useState("");
  const [importAddress, setImportAddress] = useState<string | null>(null);
  const [point, setPoint] = useState<Point | null>(null);
  const [showErrors, setShowErrors] = useState(false);
  const { canManage, canLookupAadhaar } = householdAccess(area.data, user);
  const preview = canLookupAadhaar ? lookup.preview : null;
  const address = preview ? (importAddress ?? preview.address) : manualAddress;
  const isEmpty = !address.trim();
  const isSaving = create.isPending || importHousehold.isPending;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (isSaving || lookup.isPending) return;
    setShowErrors(true);
    const confirmation = preview ? lookup.buildConfirmation() : null;
    if (isEmpty) return;
    const body = { address: address.trim(), ...(point ?? {}) };
    const openHousehold = (household: { id: string }) =>
      go(paths.household(areaId, household.id), { replace: true });
    if (preview) {
      if (confirmation) {
        importHousehold.mutate(
          { ...confirmation, ...body },
          { onSuccess: openHousehold },
        );
      }
      return;
    }
    create.mutate(body, { onSuccess: openHousehold });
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
        <>
          {canLookupAadhaar && (
            <AadhaarHouseholdLookup
              lookup={lookup}
              disabled={isSaving}
              onClear={() => {
                lookup.clear();
                importHousehold.reset();
                setImportAddress(null);
                setShowErrors(false);
              }}
            />
          )}
          <form onSubmit={submit} noValidate className="flex flex-col gap-4">
            <Card className="flex flex-col gap-4">
              <Field
                id="mtm-new-address"
                label={t("mtm__address")}
                hint={t("mtm__address_hint")}
                error={
                  showErrors && isEmpty ? t("mtm__address_required") : null
                }
              >
                <textarea
                  id="mtm-new-address"
                  className={textareaClass}
                  value={address}
                  required
                  aria-invalid={showErrors && isEmpty}
                  disabled={isSaving}
                  onChange={(event) => {
                    if (preview) {
                      setImportAddress(event.target.value);
                    } else {
                      setManualAddress(event.target.value);
                    }
                  }}
                />
              </Field>
              <div className="flex flex-col gap-2">
                <span className="text-sm font-medium text-foreground">
                  {t("mtm__location_optional")}
                </span>
                <Button
                  variant="outline"
                  disabled={location.isReading || isSaving}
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
            {preview
              ? importHousehold.error && (
                  <AadhaarImportError error={importHousehold.error} />
                )
              : create.error && <ErrorNotice error={create.error} />}
            <Button type="submit" disabled={isSaving || lookup.isPending}>
              {isSaving
                ? t("mtm__saving")
                : preview
                  ? t("mtm__aadhaar_create")
                  : t("mtm__add_household")}
            </Button>
          </form>
        </>
      )}
    </Screen>
  );
}
