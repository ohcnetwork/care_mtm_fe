import { ExternalLink, MapPin, Pencil, Plus, UserRound, X } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import {
  AadhaarHouseholdLookup,
  AadhaarImportError,
} from "@/components/AadhaarHouseholdLookup";
import { AppLink } from "@/components/AppLink";
import { ErrorNotice } from "@/components/ErrorNotice";
import { Screen } from "@/components/Screen";
import {
  Badge,
  Card,
  Field,
  Notice,
  Spinner,
  textareaClass,
} from "@/components/ui/basics";
import { Button, buttonClass } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import {
  useArea,
  useHousehold,
  useImportAadhaarHousehold,
  useMembers,
  useRemoveMember,
  useUpdateHousehold,
} from "@/hooks/queries";
import { useAadhaarLookup } from "@/hooks/useAadhaarLookup";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { useLocationReader } from "@/hooks/useLocationReader";
import { householdAccess } from "@/lib/area";
import { formatPoint, mapsLink } from "@/lib/geo";
import { paths } from "@/lib/paths";
import { ageFromYear } from "@/lib/person";
import { otherTags, statusFromTags, tagsForStatus } from "@/lib/status";
import type { Household, HouseholdMember } from "@/types";

type Mark = "verified" | "not_verified";

function StatusCard({
  areaId,
  household,
  canManage,
}: {
  areaId: string;
  household: Household;
  canManage: boolean;
}) {
  const { t } = useTranslation();
  const update = useUpdateHousehold(areaId, household.id);
  const status = statusFromTags(household.tags);

  return (
    <Card className="flex flex-col gap-3">
      <h2 className="text-base font-medium text-foreground">
        {t("mtm__visit_status")}
      </h2>
      <Segmented<Mark>
        label={t("mtm__visit_status")}
        value={status === "not_visited" ? null : status}
        allowClear
        disabled={!canManage || update.isPending}
        onChange={(value) =>
          update.mutate({
            tags: tagsForStatus(household.tags, value ?? "not_visited"),
          })
        }
        options={[
          { value: "verified", label: t("mtm__status_verified"), tone: "ok" },
          {
            value: "not_verified",
            label: t("mtm__status_not_verified"),
            tone: "bad",
          },
        ]}
      />
      <p className="text-xs text-soft-foreground">
        {status === "not_visited"
          ? t("mtm__status_hint_none")
          : canManage
            ? t("mtm__status_hint_clear")
            : null}
      </p>
      {otherTags(household.tags).length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {otherTags(household.tags).map((tag) => (
            <Badge key={tag}>{tag}</Badge>
          ))}
        </div>
      )}
      {update.error && <ErrorNotice error={update.error} />}
    </Card>
  );
}

function AddressCard({
  areaId,
  household,
  canManage,
}: {
  areaId: string;
  household: Household;
  canManage: boolean;
}) {
  const { t } = useTranslation();
  const update = useUpdateHousehold(areaId, household.id);
  const [draft, setDraft] = useState<string | null>(null);
  const isEditing = draft !== null;
  const isEmpty = isEditing && !draft.trim();

  const save = () => {
    if (draft === null || isEmpty) return;
    update.mutate(
      { address: draft.trim() },
      { onSuccess: () => setDraft(null) },
    );
  };

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-medium text-foreground">
          {t("mtm__address")}
        </h2>
        {canManage && !isEditing && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              update.reset();
              setDraft(household.address);
            }}
          >
            <Pencil aria-hidden="true" />
            {t("mtm__edit")}
          </Button>
        )}
      </div>
      {isEditing ? (
        <>
          <Field
            id="mtm-address"
            label={t("mtm__address")}
            error={isEmpty ? t("mtm__address_required") : null}
          >
            <textarea
              id="mtm-address"
              className={textareaClass}
              value={draft}
              aria-invalid={isEmpty}
              onChange={(event) => setDraft(event.target.value)}
            />
          </Field>
          <div className="flex gap-2">
            <Button
              className="flex-1"
              disabled={isEmpty || update.isPending}
              onClick={save}
            >
              {update.isPending ? t("mtm__saving") : t("mtm__save")}
            </Button>
            <Button
              variant="outline"
              className="flex-1"
              disabled={update.isPending}
              onClick={() => setDraft(null)}
            >
              {t("mtm__cancel")}
            </Button>
          </div>
          {update.error && <ErrorNotice error={update.error} />}
        </>
      ) : (
        <p className="text-sm break-words text-muted-foreground">
          {household.address}
        </p>
      )}
    </Card>
  );
}

function LocationCard({
  areaId,
  household,
  canManage,
}: {
  areaId: string;
  household: Household;
  canManage: boolean;
}) {
  const { t } = useTranslation();
  const update = useUpdateHousehold(areaId, household.id);
  const location = useLocationReader();
  const point = formatPoint(household.latitude, household.longitude);
  const isBusy = location.isReading || update.isPending;

  const capture = async () => {
    update.reset();
    const next = await location.read();
    if (next) update.mutate(next);
  };

  return (
    <Card className="flex flex-col gap-3">
      <h2 className="text-base font-medium text-foreground">
        {t("mtm__location")}
      </h2>
      {point ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <MapPin className="size-4 text-primary" aria-hidden="true" />
            <span className="tabular-nums">{point}</span>
          </p>
          <a
            href={mapsLink(household.latitude!, household.longitude!)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-9 items-center gap-1 text-sm font-medium text-primary underline underline-offset-4"
          >
            {t("mtm__open_map")}
            <ExternalLink className="size-3.5" aria-hidden="true" />
          </a>
        </div>
      ) : (
        <p className="text-sm text-soft-foreground">{t("mtm__no_location")}</p>
      )}
      {canManage && (
        <div className="flex gap-2">
          <Button
            variant="outline"
            className="flex-1"
            disabled={isBusy}
            onClick={capture}
          >
            <MapPin aria-hidden="true" />
            {location.isReading
              ? t("mtm__location_reading")
              : update.isPending
                ? t("mtm__saving")
                : point
                  ? t("mtm__location_update")
                  : t("mtm__location_get")}
          </Button>
          {point && (
            <Button
              variant="ghost"
              disabled={isBusy}
              onClick={() => update.mutate({ latitude: null, longitude: null })}
            >
              {t("mtm__location_clear")}
            </Button>
          )}
        </div>
      )}
      {location.failure && (
        <Notice tone="warn">{t(`mtm__location_${location.failure}`)}</Notice>
      )}
      {update.isSuccess && !location.failure && !isBusy && (
        <Notice tone="ok">{t("mtm__saved")}</Notice>
      )}
      {update.error && <ErrorNotice error={update.error} />}
    </Card>
  );
}

function MemberRow({
  member,
  canManage,
  onRemove,
  isRemoving,
}: {
  member: HouseholdMember;
  canManage: boolean;
  onRemove: () => void;
  isRemoving: boolean;
}) {
  const { t } = useTranslation();
  const [confirming, setConfirming] = useState(false);
  const age = ageFromYear(member.year_of_birth);
  const details = [
    member.relationship,
    t(`mtm__gender_${member.gender}`, { defaultValue: member.gender }),
    age === null ? null : t("mtm__age_years", { count: age }),
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <li className="flex flex-col gap-2 border-t border-soft-border py-3 first:border-t-0 first:pt-0 last:pb-0">
      <div className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted-background text-soft-foreground"
        >
          <UserRound className="size-4" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-sm font-medium text-foreground">
            {member.name}
          </span>
          <span className="text-xs text-soft-foreground">{details}</span>
        </span>
        {canManage && !confirming && (
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("mtm__remove_person", { name: member.name })}
            onClick={() => setConfirming(true)}
          >
            <X aria-hidden="true" />
          </Button>
        )}
      </div>
      {confirming && (
        <div className="flex flex-col gap-2 rounded-lg border border-warn-edge bg-warn-surface p-3">
          <p className="text-sm text-warn-text">
            {t("mtm__remove_confirm", { name: member.name })}
          </p>
          <div className="flex gap-2">
            <Button
              variant="danger"
              size="sm"
              disabled={isRemoving}
              onClick={onRemove}
            >
              {isRemoving ? t("mtm__removing") : t("mtm__remove")}
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={isRemoving}
              onClick={() => setConfirming(false)}
            >
              {t("mtm__cancel")}
            </Button>
          </div>
        </div>
      )}
    </li>
  );
}

function PeopleCard({
  areaId,
  householdId,
  canManage,
}: {
  areaId: string;
  householdId: string;
  canManage: boolean;
}) {
  const { t } = useTranslation();
  const members = useMembers(areaId, householdId);
  const remove = useRemoveMember(areaId, householdId);
  const list = members.data?.results ?? [];

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-medium text-foreground">
          {t("mtm__people")}
        </h2>
        {members.data && <Badge>{members.data.count}</Badge>}
      </div>
      {members.isLoading && <Spinner label={t("mtm__loading")} />}
      {members.error && (
        <ErrorNotice error={members.error} onRetry={() => members.refetch()} />
      )}
      {members.data && list.length === 0 && (
        <p className="text-sm text-soft-foreground">{t("mtm__no_people")}</p>
      )}
      {list.length > 0 && (
        <ul className="flex flex-col">
          {list.map((member) => (
            <MemberRow
              key={member.id}
              member={member}
              canManage={canManage}
              isRemoving={remove.isPending && remove.variables === member.id}
              onRemove={() => remove.mutate(member.id)}
            />
          ))}
        </ul>
      )}
      {remove.error && <ErrorNotice error={remove.error} />}
      {canManage && (
        <AppLink
          to={paths.addPerson(areaId, householdId)}
          className={buttonClass("outline", "md", "border-dashed")}
        >
          <Plus aria-hidden="true" />
          {t("mtm__add_person")}
        </AppLink>
      )}
    </Card>
  );
}

function AadhaarImportCard({
  areaId,
  household,
}: {
  areaId: string;
  household: Household;
}) {
  const { t } = useTranslation();
  const lookup = useAadhaarLookup(areaId, household.id);
  const importHousehold = useImportAadhaarHousehold(areaId);
  const [replaceAddress, setReplaceAddress] = useState(false);
  const [saved, setSaved] = useState(false);
  const { preview } = lookup;

  const save = () => {
    if (!preview || importHousehold.isPending) return;
    const confirmation = lookup.buildConfirmation();
    if (!confirmation) return;
    importHousehold.mutate(
      {
        ...confirmation,
        ...(replaceAddress ? { address: preview.address } : {}),
      },
      {
        onSuccess: () => {
          lookup.clear();
          importHousehold.reset();
          setReplaceAddress(false);
          setSaved(true);
        },
      },
    );
  };

  return (
    <>
      <AadhaarHouseholdLookup
        lookup={lookup}
        disabled={importHousehold.isPending}
        showAddress
        onClear={() => {
          lookup.clear();
          importHousehold.reset();
          setReplaceAddress(false);
          setSaved(false);
        }}
      >
        {preview && (
          <>
            {preview.address !== household.address && (
              <label className="flex min-h-11 items-center gap-2 text-sm text-foreground">
                <input
                  className="size-4"
                  type="checkbox"
                  checked={replaceAddress}
                  disabled={importHousehold.isPending}
                  onChange={(event) => setReplaceAddress(event.target.checked)}
                />
                {t("mtm__aadhaar_replace_address")}
              </label>
            )}
            {importHousehold.error && (
              <AadhaarImportError error={importHousehold.error} />
            )}
            <Button disabled={importHousehold.isPending} onClick={save}>
              {importHousehold.isPending
                ? t("mtm__saving")
                : t("mtm__aadhaar_import")}
            </Button>
          </>
        )}
      </AadhaarHouseholdLookup>
      {saved && !lookup.isPending && !lookup.error && !preview && (
        <Notice tone="ok">{t("mtm__aadhaar_imported")}</Notice>
      )}
    </>
  );
}

export default function HouseholdPage({
  areaId,
  householdId,
}: {
  areaId: string;
  householdId: string;
}) {
  const { t } = useTranslation();
  const user = useCurrentUser();
  const area = useArea(areaId);
  const household = useHousehold(areaId, householdId);
  const { canManage, canLookupAadhaar } = householdAccess(area.data, user);

  return (
    <Screen
      title={t("mtm__household_title")}
      subtitle={area.data?.name}
      back={{
        to: paths.area(areaId),
        label: area.data?.name ?? t("mtm__back"),
      }}
    >
      {household.isLoading && <Spinner label={t("mtm__loading")} />}
      {household.error && (
        <ErrorNotice
          error={household.error}
          onRetry={() => household.refetch()}
          forbidden={t("mtm__no_access_area")}
        />
      )}
      {household.data && (
        <>
          {area.data && !canManage && <Notice>{t("mtm__view_only")}</Notice>}
          <StatusCard
            areaId={areaId}
            household={household.data}
            canManage={canManage}
          />
          <AddressCard
            areaId={areaId}
            household={household.data}
            canManage={canManage}
          />
          <LocationCard
            areaId={areaId}
            household={household.data}
            canManage={canManage}
          />
          <PeopleCard
            areaId={areaId}
            householdId={householdId}
            canManage={canManage}
          />
          {canLookupAadhaar && (
            <AadhaarImportCard areaId={areaId} household={household.data} />
          )}
        </>
      )}
    </Screen>
  );
}
