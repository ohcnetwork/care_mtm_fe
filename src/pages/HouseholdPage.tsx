import {
  ClipboardCheck,
  ExternalLink,
  House,
  MapPin,
  Pencil,
  Plus,
  ScanLine,
  UserRound,
  UsersRound,
  X,
} from "lucide-react";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import {
  PdsHouseholdLookup,
  PdsImportError,
} from "@/components/PdsHouseholdLookup";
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
  useImportPdsHousehold,
  useMembers,
  useRemoveMember,
  useUpdateHousehold,
} from "@/hooks/queries";
import { type PdsLookupMethod, usePdsLookup } from "@/hooks/usePdsLookup";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { useLocationReader } from "@/hooks/useLocationReader";
import { householdAccess } from "@/lib/area";
import { formatPoint, mapsLink } from "@/lib/geo";
import { paths } from "@/lib/paths";
import { ageFromYear } from "@/lib/person";
import { otherTags, statusFromTags, tagsForStatus } from "@/lib/status";
import type { Household, HouseholdMember } from "@/types";

type Mark = "verified" | "not_verified";

interface SurveyCardProps {
  household: Household;
  canManage: boolean;
  update: ReturnType<typeof useUpdateHousehold>;
  busy: boolean;
}

function SurveyChecklist({
  household,
  members,
}: {
  household: Household;
  members: ReturnType<typeof useMembers>;
}) {
  const { t } = useTranslation();
  const status = statusFromTags(household.tags);
  const hasLocation = !!formatPoint(household.latitude, household.longitude);
  const sections = [
    {
      id: "mtm-survey-visit",
      icon: ClipboardCheck,
      label: t("mtm__visit_status"),
      value: t(`mtm__status_${status}`),
    },
    {
      id: "mtm-survey-location",
      icon: MapPin,
      label: t("mtm__location"),
      value: t(hasLocation ? "mtm__location_saved_short" : "mtm__no_location"),
    },
    {
      id: "mtm-survey-people",
      icon: UsersRound,
      label: t("mtm__people"),
      value: members.data
        ? t("mtm__survey_people_recorded", { count: members.data.count })
        : t(members.error ? "mtm__survey_count_unavailable" : "mtm__loading"),
    },
  ];

  return (
    <nav
      aria-label={t("mtm__survey_checklist")}
      className="grid grid-cols-3 gap-2"
    >
      {sections.map(({ id, icon: Icon, label, value }) => (
        <button
          key={id}
          type="button"
          className="flex min-h-22 min-w-0 flex-col items-start gap-1 rounded-lg border border-border bg-card px-2.5 py-2.5 text-left hover:bg-soft-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:px-3"
          onClick={() => {
            const section = document.getElementById(id);
            section?.focus({ preventScroll: true });
            section?.scrollIntoView({ block: "start" });
          }}
        >
          <Icon className="size-4 text-primary" aria-hidden="true" />
          <span className="text-sm leading-tight font-medium text-foreground">
            {label}
          </span>
          <span className="text-xs leading-snug text-muted-foreground">
            {value}
          </span>
        </button>
      ))}
    </nav>
  );
}

function StatusCard({ household, canManage, update, busy }: SurveyCardProps) {
  const { t } = useTranslation();
  const status = statusFromTags(household.tags);
  const updatingStatus = update.variables?.tags !== undefined;
  const saving = updatingStatus && update.isPending;
  const setStatus = (value: Mark | null) => {
    const next = value ?? "not_visited";
    if (busy || status === next) return;
    update.mutate({ tags: tagsForStatus(household.tags, next) });
  };

  return (
    <Card
      id="mtm-survey-visit"
      tabIndex={-1}
      aria-labelledby="mtm-visit-heading"
      aria-busy={saving}
      className="flex scroll-mt-12 flex-col gap-3 focus-visible:outline-2 focus-visible:outline-ring"
    >
      <h2
        id="mtm-visit-heading"
        className="text-base font-semibold text-foreground"
      >
        {t("mtm__visit_status")}
      </h2>
      <Segmented<Mark>
        label={t("mtm__visit_status")}
        value={status === "not_visited" ? null : status}
        disabled={!canManage || busy}
        onChange={setStatus}
        options={[
          { value: "verified", label: t("mtm__status_verified"), tone: "ok" },
          {
            value: "not_verified",
            label: t("mtm__status_not_verified"),
            tone: "bad",
          },
        ]}
      />
      {saving ? (
        <p role="status" className="text-sm text-muted-foreground">
          {t("mtm__saving")}
        </p>
      ) : updatingStatus && update.isSuccess ? (
        <Notice tone="ok">{t("mtm__survey_visit_saved")}</Notice>
      ) : status === "not_visited" ? (
        <p className="text-sm text-muted-foreground">
          {t("mtm__status_hint_none")}
        </p>
      ) : null}
      {canManage && status !== "not_visited" && (
        <Button
          variant="ghost"
          className="self-start"
          disabled={busy}
          onClick={() => setStatus(null)}
        >
          {t("mtm__survey_reset_visit")}
        </Button>
      )}
      {otherTags(household.tags).length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {otherTags(household.tags).map((tag) => (
            <Badge key={tag}>{tag}</Badge>
          ))}
        </div>
      )}
      {updatingStatus && update.error && <ErrorNotice error={update.error} />}
    </Card>
  );
}

function AddressCard({ household, canManage, update, busy }: SurveyCardProps) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState<string | null>(null);
  const isEditing = draft !== null;
  const isEmpty = isEditing && !draft.trim();
  const updatingAddress = update.variables?.address !== undefined;
  const saving = updatingAddress && update.isPending;
  const addressInput = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (isEditing) addressInput.current?.focus();
  }, [isEditing]);

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (draft === null || isEmpty || busy) return;
    update.mutate(
      { address: draft.trim() },
      { onSuccess: () => setDraft(null) },
    );
  };

  return (
    <Card className="flex flex-col gap-2" aria-busy={saving}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <House className="size-4 shrink-0 text-primary" aria-hidden="true" />
          {t("mtm__address")}
        </h2>
        {canManage && !isEditing && (
          <Button
            variant="outline"
            disabled={busy}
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
        <form onSubmit={save} className="flex flex-col gap-3" noValidate>
          <Field
            id="mtm-address"
            label={t("mtm__address")}
            error={isEmpty ? t("mtm__address_required") : null}
          >
            <textarea
              ref={addressInput}
              id="mtm-address"
              className={`${textareaClass} text-base`}
              value={draft}
              disabled={saving}
              aria-invalid={isEmpty}
              aria-describedby={isEmpty ? "mtm-address-error" : undefined}
              onChange={(event) => setDraft(event.target.value)}
            />
          </Field>
          <div className="flex gap-2">
            <Button className="flex-1" disabled={isEmpty || busy} type="submit">
              {saving ? t("mtm__saving") : t("mtm__save")}
            </Button>
            <Button
              variant="outline"
              className="flex-1"
              disabled={saving}
              onClick={() => setDraft(null)}
            >
              {t("mtm__cancel")}
            </Button>
          </div>
          {updatingAddress && update.error && (
            <ErrorNotice error={update.error} />
          )}
        </form>
      ) : (
        <>
          <p className="text-lg leading-7 font-semibold break-words whitespace-pre-line text-foreground">
            {household.address}
          </p>
          {updatingAddress && update.isSuccess && (
            <Notice tone="ok">{t("mtm__survey_address_saved")}</Notice>
          )}
        </>
      )}
    </Card>
  );
}

function LocationCard({
  household,
  canManage,
  update,
  busy,
  location,
}: SurveyCardProps & { location: ReturnType<typeof useLocationReader> }) {
  const { t } = useTranslation();
  const point = formatPoint(household.latitude, household.longitude);
  const changes = update.variables;
  const updatingLocation = changes?.latitude !== undefined;
  const saving = updatingLocation && update.isPending;
  const mounted = useRef(true);
  const reading = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const capture = async () => {
    if (busy || reading.current) return;
    reading.current = true;
    update.reset();
    try {
      const next = await location.read();
      if (next && mounted.current) update.mutate(next);
    } finally {
      reading.current = false;
    }
  };

  return (
    <Card
      id="mtm-survey-location"
      tabIndex={-1}
      aria-labelledby="mtm-location-heading"
      aria-busy={location.isReading || saving}
      className="flex scroll-mt-12 flex-col gap-3 focus-visible:outline-2 focus-visible:outline-ring"
    >
      <h2
        id="mtm-location-heading"
        className="text-base font-semibold text-foreground"
      >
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
            className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-primary underline underline-offset-4"
          >
            {t("mtm__open_map")}
            <ExternalLink className="size-3.5" aria-hidden="true" />
          </a>
        </div>
      ) : (
        <p className="text-sm text-soft-foreground">{t("mtm__no_location")}</p>
      )}
      {canManage && (
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            className="flex-1"
            disabled={busy}
            onClick={capture}
          >
            <MapPin aria-hidden="true" />
            {location.isReading
              ? t("mtm__location_reading")
              : saving && changes?.latitude !== null
                ? t("mtm__saving")
                : point
                  ? t("mtm__location_update")
                  : t("mtm__location_get")}
          </Button>
          {point && (
            <Button
              variant="ghost"
              disabled={busy}
              onClick={() => update.mutate({ latitude: null, longitude: null })}
            >
              {saving && changes?.latitude === null
                ? t("mtm__saving")
                : t("mtm__survey_remove_location")}
            </Button>
          )}
        </div>
      )}
      {location.failure && (
        <Notice tone="warn">{t(`mtm__location_${location.failure}`)}</Notice>
      )}
      {updatingLocation && update.isSuccess && (
        <Notice tone="ok">
          {t(
            changes.latitude === null
              ? "mtm__survey_location_removed"
              : "mtm__location_saved_short",
          )}
        </Notice>
      )}
      {updatingLocation && update.error && (
        <ErrorNotice
          error={update.error}
          onRetry={busy ? undefined : () => update.mutate(changes)}
        />
      )}
    </Card>
  );
}

function MemberRow({
  member,
  canManage,
  onRemove,
  isRemoving,
  removalPending,
}: {
  member: HouseholdMember;
  canManage: boolean;
  onRemove: () => void;
  isRemoving: boolean;
  removalPending: boolean;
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
          <span className="break-words text-sm font-medium text-foreground">
            {member.name}
          </span>
          <span className="text-xs text-soft-foreground">{details}</span>
        </span>
        {canManage && !confirming && (
          <Button
            variant="ghost"
            size="icon"
            disabled={removalPending}
            aria-label={t("mtm__remove_person", { name: member.name })}
            onClick={() => setConfirming(true)}
          >
            <X aria-hidden="true" />
          </Button>
        )}
      </div>
      {canManage && confirming && (
        <div className="flex flex-col gap-2 rounded-lg border border-warn-edge bg-warn-surface p-3">
          <p className="text-sm text-warn-text">
            {t("mtm__remove_confirm", { name: member.name })}
          </p>
          <div className="flex gap-2">
            <Button
              variant="danger"
              disabled={removalPending}
              onClick={onRemove}
            >
              {isRemoving ? t("mtm__removing") : t("mtm__remove")}
            </Button>
            <Button
              variant="outline"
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
  household,
  canManage,
  canLookupPds,
  members,
  importHousehold,
  busy,
}: {
  areaId: string;
  household: Household;
  canManage: boolean;
  canLookupPds: boolean;
  members: ReturnType<typeof useMembers>;
  importHousehold: ReturnType<typeof useImportPdsHousehold>;
  busy: boolean;
}) {
  const { t } = useTranslation();
  const remove = useRemoveMember(areaId, household.id);
  const [showPds, setShowPds] = useState(false);
  const list = members.data?.results ?? [];
  const membershipBusy = remove.isPending || importHousehold.isPending;

  return (
    <Card
      id="mtm-survey-people"
      tabIndex={-1}
      aria-labelledby="mtm-people-heading"
      className="flex scroll-mt-12 flex-col gap-3 focus-visible:outline-2 focus-visible:outline-ring"
    >
      <div className="flex items-center justify-between gap-2">
        <h2
          id="mtm-people-heading"
          className="text-base font-semibold text-foreground"
        >
          {t("mtm__people")}
        </h2>
        {members.data && <Badge>{members.data.count}</Badge>}
      </div>
      {canManage && (
        <div className="grid gap-2 sm:flex sm:flex-wrap">
          <AppLink
            to={paths.addPerson(areaId, household.id)}
            className={buttonClass("primary", "md", "aria-disabled:opacity-50")}
            aria-disabled={membershipBusy}
            onClick={(event) => {
              if (membershipBusy) event.preventDefault();
            }}
          >
            <Plus aria-hidden="true" />
            {t("mtm__add_person")}
          </AppLink>
          {canLookupPds && (
            <Button
              variant="outline"
              aria-expanded={showPds}
              aria-controls="mtm-survey-pds"
              disabled={membershipBusy}
              onClick={() => {
                importHousehold.reset();
                setShowPds((open) => !open);
              }}
            >
              <ScanLine aria-hidden="true" />
              {t(showPds ? "mtm__survey_pds_close" : "mtm__survey_pds_open")}
            </Button>
          )}
        </div>
      )}
      {canLookupPds && (
        <div id="mtm-survey-pds" hidden={!showPds}>
          {showPds && (
            <PdsImportCard
              areaId={areaId}
              household={household}
              importHousehold={importHousehold}
              busy={busy || membershipBusy}
            />
          )}
        </div>
      )}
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
              removalPending={membershipBusy}
              onRemove={() => remove.mutate(member.id)}
            />
          ))}
        </ul>
      )}
      {remove.error && <ErrorNotice error={remove.error} />}
    </Card>
  );
}

function PdsImportCard({
  areaId,
  household,
  importHousehold,
  busy,
}: {
  areaId: string;
  household: Household;
  importHousehold: ReturnType<typeof useImportPdsHousehold>;
  busy: boolean;
}) {
  const { t } = useTranslation();
  const lookup = usePdsLookup(areaId, household.id);
  const [method, setMethod] = useState<PdsLookupMethod>("aadhaar");
  const [replaceAddress, setReplaceAddress] = useState(false);
  const [saved, setSaved] = useState(false);
  const { preview } = lookup;

  const clearLookup = () => {
    lookup.clear();
    importHousehold.reset();
    setReplaceAddress(false);
    setSaved(false);
  };

  const save = () => {
    if (!preview || busy) return;
    const confirmation = lookup.buildConfirmation();
    if (!confirmation) return;
    importHousehold.mutate(
      {
        ...confirmation,
        ...(replaceAddress ? { address: preview.address } : {}),
      },
      {
        onSuccess: () => {
          clearLookup();
          setSaved(true);
        },
      },
    );
  };

  return (
    <div className="flex flex-col gap-3">
      <Segmented<PdsLookupMethod>
        label={t("mtm__pds_lookup_method")}
        value={method}
        disabled={busy || lookup.isPending}
        onChange={(value) => {
          if (!value || value === method) return;
          clearLookup();
          setMethod(value);
        }}
        options={[
          { value: "aadhaar", label: t("mtm__survey_use_aadhaar") },
          { value: "ration-card", label: t("mtm__survey_use_ration_card") },
        ]}
      />
      <PdsHouseholdLookup
        key={method}
        lookup={lookup}
        method={method}
        disabled={busy}
        showAddress
        onClear={clearLookup}
      >
        {preview && (
          <>
            {preview.address !== household.address && (
              <label className="flex min-h-11 items-center gap-2 text-sm text-foreground">
                <input
                  className="size-4"
                  type="checkbox"
                  checked={replaceAddress}
                  disabled={busy}
                  onChange={(event) => setReplaceAddress(event.target.checked)}
                />
                {t("mtm__pds_replace_address")}
              </label>
            )}
            {importHousehold.error && (
              <PdsImportError error={importHousehold.error} />
            )}
            <Button disabled={busy} onClick={save}>
              {importHousehold.isPending
                ? t("mtm__saving")
                : t("mtm__pds_import")}
            </Button>
          </>
        )}
      </PdsHouseholdLookup>
      {saved && !lookup.isPending && !lookup.error && !preview && (
        <Notice tone="ok">{t("mtm__pds_imported")}</Notice>
      )}
    </div>
  );
}

function HouseholdSurvey({
  areaId,
  household,
  canManage,
  canLookupPds,
}: {
  areaId: string;
  household: Household;
  canManage: boolean;
  canLookupPds: boolean;
}) {
  const members = useMembers(areaId, household.id);
  const update = useUpdateHousehold(areaId, household.id);
  const location = useLocationReader();
  const importHousehold = useImportPdsHousehold(areaId);
  const busy =
    update.isPending || location.isReading || importHousehold.isPending;
  const cardProps = { household, canManage, update, busy };

  return (
    <>
      <AddressCard {...cardProps} />
      <SurveyChecklist household={household} members={members} />
      <StatusCard {...cardProps} />
      <LocationCard {...cardProps} location={location} />
      <PeopleCard
        areaId={areaId}
        household={household}
        canManage={canManage}
        canLookupPds={canLookupPds}
        members={members}
        importHousehold={importHousehold}
        busy={busy}
      />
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
  const { canManage, canLookupPds } = householdAccess(area.data, user);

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
          <HouseholdSurvey
            key={household.data.id}
            areaId={areaId}
            household={household.data}
            canManage={canManage}
            canLookupPds={canLookupPds}
          />
        </>
      )}
    </Screen>
  );
}
