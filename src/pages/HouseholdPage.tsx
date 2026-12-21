import {
  ClipboardPen,
  Clock,
  Crosshair,
  ExternalLink,
  House,
  MapPin,
  Pencil,
  Plus,
} from "lucide-react";
import { Map, Marker } from "pigeon-maps";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { AppLink } from "@/components/AppLink";
import { ErrorNotice } from "@/components/ErrorNotice";
import { FormsDialog } from "@/components/FormsDialog";
import { ImportDrawer } from "@/components/ImportDrawer";
import {
  HouseholdPageSkeleton,
  MemberRowsSkeleton,
} from "@/components/Skeletons";
import { Screen } from "@/components/Screen";
import { StatusIcon } from "@/components/StatusIcon";
import { TagBadges } from "@/components/TagPicker";
import {
  Badge,
  Card,
  Field,
  Notice,
  textareaClass,
} from "@/components/ui/basics";
import { Button, buttonClass } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/care/empty";
import { Avatar } from "@/components/ui/care/person-avatar";
import { Switch } from "@/components/ui/care/switch";
import {
  useArea,
  useHousehold,
  useHouseholdFacility,
  useImportPdsHousehold,
  useMembers,
  useUpdateHousehold,
} from "@/hooks/queries";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { useLocationReader } from "@/hooks/useLocationReader";
import { householdAccess } from "@/lib/area";
import { formatPoint, mapsLink } from "@/lib/geo";
import { usePaths } from "@/lib/paths";
import { ageFromYear, displayCase } from "@/lib/person";
import { personTags } from "@/lib/tags";
import { statusFromTags, tagsForStatus } from "@/lib/status";
import { cn } from "@/lib/utils";
import type { Household, HouseholdMember, HouseholdWrite } from "@/types";

interface CardProps {
  household: Household;
  canManage: boolean;
  update: ReturnType<typeof useUpdateHousehold>;
  busy: boolean;
}

/** PDS names the head of the family with this relationship. */
function isFamilyHead(member: HouseholdMember) {
  return member.relationship?.trim().toLowerCase() === "family head";
}

function HouseholdHeader({
  household,
  members,
}: {
  household: Household;
  members: ReturnType<typeof useMembers>;
}) {
  const { t } = useTranslation();
  const head = household.family_head && displayCase(household.family_head);
  const smartCard = household.smart_card_number;
  const rows = [
    smartCard && { label: t("mtm__smart_card"), value: smartCard },
    household.ration_shop_code && {
      label: t("mtm__fair_price_shop"),
      value: [household.ration_shop_code, displayCase(household.village_name)]
        .filter(Boolean)
        .join(" · "),
    },
    {
      label: t("mtm__members"),
      value: members.data ? String(members.data.count) : "–",
    },
  ].filter((row): row is { label: string; value: string } => !!row);

  return (
    <Card className="overflow-hidden p-0">
      <div className="flex items-center gap-3 p-3 @4xl:p-4">
        {head ? (
          <div aria-hidden="true" className="size-12 shrink-0 @4xl:size-14">
            <Avatar name={head} className="rounded-lg" />
          </div>
        ) : (
          <span
            aria-hidden="true"
            className="flex size-12 shrink-0 items-center justify-center rounded-lg border border-border bg-muted-background text-soft-foreground @4xl:size-14"
          >
            <House className="size-6" />
          </span>
        )}
        <div className="flex min-w-0 flex-col gap-0.5">
          <h1 className="text-lg leading-6 font-semibold break-words text-foreground @4xl:text-xl">
            {head
              ? t("mtm__household_of", { name: head })
              : t("mtm__household_title")}
          </h1>
          {head && (
            <p className="text-sm text-muted-foreground">
              {t("mtm__head_of_family")}
            </p>
          )}
        </div>
        <LastUpdated
          household={household}
          className="ml-auto hidden text-right @4xl:flex"
        />
      </div>
      <dl className="border-t border-soft-border bg-soft-background px-3.5 @3xl:grid @3xl:auto-cols-fr @3xl:grid-flow-col @3xl:px-0">
        {rows.map((row) => (
          <div
            key={row.label}
            className="flex min-h-11 items-center justify-between gap-3 border-b border-soft-border last:border-b-0 @3xl:flex-col @3xl:items-start @3xl:justify-center @3xl:gap-1 @3xl:border-r @3xl:border-b-0 @3xl:px-4 @3xl:py-3 @3xl:last:border-r-0"
          >
            <dt className="text-sm text-soft-foreground">{row.label}</dt>
            <dd className="text-sm font-semibold text-foreground tabular-nums">
              {row.value}
            </dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

function AddressCard({ household, canManage, update, busy }: CardProps) {
  const { t } = useTranslation();
  const status = statusFromTags(household.tags);
  const [draft, setDraft] = useState<string | null>(null);
  const isEditing = draft !== null;
  const isEmpty = isEditing && !draft.trim();
  const changes = update.variables;
  const savingAddress = changes?.address !== undefined && update.isPending;
  const savingStatus = changes?.tags !== undefined && update.isPending;
  const addressInput = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (isEditing) addressInput.current?.focus();
  }, [isEditing]);

  const saveAddress = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (draft === null || isEmpty || busy) return;
    update.mutate(
      { address: draft.trim() },
      {
        onSuccess: () => {
          setDraft(null);
          toast.success(t("mtm__survey_address_saved"));
        },
      },
    );
  };
  const verified = status === "verified";
  const setVerified = (checked: boolean) => {
    if (busy || checked === verified) return;
    const next = checked ? "verified" : "not_visited";
    update.mutate(
      { tags: tagsForStatus(household.tags, next) },
      { onSuccess: () => toast.success(t(`mtm__status_saved_${next}`)) },
    );
  };

  return (
    <Card
      className="flex flex-col gap-3"
      aria-labelledby="mtm-address-heading"
      aria-busy={savingAddress || savingStatus}
    >
      <div className="flex items-center gap-2">
        <h2
          id="mtm-address-heading"
          className="text-base font-semibold text-foreground"
        >
          {t("mtm__address")}
        </h2>
        <StatusIcon status={status} />
        {canManage && !isEditing && (
          <Button
            variant="ghost"
            size="sm"
            className="ml-auto"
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
        <form onSubmit={saveAddress} className="flex flex-col gap-3" noValidate>
          <Field
            id="mtm-address"
            label={t("mtm__address")}
            error={isEmpty ? t("mtm__address_required") : null}
          >
            <textarea
              ref={addressInput}
              id="mtm-address"
              className={textareaClass}
              value={draft}
              disabled={savingAddress}
              aria-invalid={isEmpty}
              onChange={(event) => setDraft(event.target.value)}
            />
          </Field>
          <div className="flex gap-2">
            <Button className="flex-1" disabled={isEmpty || busy} type="submit">
              {savingAddress ? t("mtm__saving") : t("mtm__save")}
            </Button>
            <Button
              variant="outline"
              className="flex-1"
              disabled={savingAddress}
              onClick={() => setDraft(null)}
            >
              {t("mtm__cancel")}
            </Button>
          </div>
        </form>
      ) : (
        <p className="text-sm leading-6 break-words whitespace-pre-line text-foreground">
          {displayCase(household.address)}
        </p>
      )}

      <label
        htmlFor="mtm-address-verified"
        className={cn(
          "flex items-center gap-3 rounded-lg border border-soft-border bg-soft-background px-3 py-2.5",
          canManage && !busy && "cursor-pointer",
        )}
      >
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-sm font-medium text-foreground">
            {t("mtm__status_verified")}
          </span>
          {canManage && (
            <span
              id="mtm-address-verified-hint"
              aria-hidden="true"
              className="text-sm text-soft-foreground"
            >
              {savingStatus
                ? t("mtm__saving")
                : t(
                    verified
                      ? "mtm__confirmed_on_visit"
                      : "mtm__confirm_at_house",
                  )}
            </span>
          )}
        </span>
        <Switch
          id="mtm-address-verified"
          checked={verified}
          aria-describedby={canManage ? "mtm-address-verified-hint" : undefined}
          disabled={!canManage || busy}
          onCheckedChange={setVerified}
        />
      </label>
      <span className="sr-only" role="status">
        {savingStatus ? t("mtm__saving") : ""}
      </span>

      {(changes?.address !== undefined || changes?.tags !== undefined) &&
        update.error && <ErrorNotice error={update.error} />}
    </Card>
  );
}

const osmTiles = (x: number, y: number, z: number) =>
  `https://tile.openstreetmap.org/${z}/${x}/${y}.png`;

const MAP_ATTRIBUTION = (
  <span>
    ©{" "}
    <a
      href="https://www.openstreetmap.org/copyright"
      target="_blank"
      rel="noreferrer"
    >
      OpenStreetMap
    </a>
  </span>
);

function LocationCard({
  household,
  canManage,
  update,
  busy,
  location,
}: CardProps & { location: ReturnType<typeof useLocationReader> }) {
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

  const saveLocation = (point: HouseholdWrite) =>
    update.mutate(point, {
      onSuccess: () =>
        toast.success(
          t(
            point.latitude === null
              ? "mtm__survey_location_removed"
              : "mtm__location_saved_short",
          ),
        ),
    });

  const capture = async () => {
    if (busy || reading.current) return;
    reading.current = true;
    update.reset();
    try {
      const next = await location.read();
      if (next && mounted.current) saveLocation(next);
    } finally {
      reading.current = false;
    }
  };

  const captureLabel = (idle: string) =>
    location.isReading
      ? t("mtm__location_reading")
      : saving && changes?.latitude !== null
        ? t("mtm__saving")
        : idle;

  return (
    <Card
      aria-labelledby="mtm-location-heading"
      aria-busy={location.isReading || saving}
      className="flex flex-col gap-3"
    >
      <div className="flex items-center justify-between gap-2">
        <h2
          id="mtm-location-heading"
          className="text-base font-semibold text-foreground"
        >
          {t("mtm__location")}
        </h2>
        <Badge tone={point ? "ok" : "neutral"} dot>
          {t(point ? "mtm__location_badge_saved" : "mtm__no_location_short")}
        </Badge>
      </div>

      {point ? (
        <>
          {/* OpenStreetMap through pigeon-maps, as in Care FE's location
              picker. A preview only: no panning, so a phone still scrolls. */}
          <div className="overflow-hidden rounded-lg border border-border">
            <Map
              provider={osmTiles}
              attribution={MAP_ATTRIBUTION}
              attributionPrefix={false}
              height={130}
              center={[Number(household.latitude), Number(household.longitude)]}
              zoom={16}
              mouseEvents={false}
              touchEvents={false}
            >
              <Marker
                width={36}
                color="#047857"
                anchor={[
                  Number(household.latitude),
                  Number(household.longitude),
                ]}
              />
            </Map>
          </div>
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-semibold text-foreground tabular-nums">
              {point}
            </p>
            {canManage && (
              <Button
                variant="ghost"
                size="sm"
                disabled={busy}
                onClick={capture}
              >
                <Crosshair aria-hidden="true" />
                {captureLabel(t("mtm__location_recapture"))}
              </Button>
            )}
          </div>
        </>
      ) : (
        <Empty className="rounded-lg border border-dashed border-border p-6">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <MapPin aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle>{t("mtm__no_location_title")}</EmptyTitle>
            <EmptyDescription>{t("mtm__no_location")}</EmptyDescription>
          </EmptyHeader>
          {canManage && (
            <EmptyContent>
              <Button variant="secondary" disabled={busy} onClick={capture}>
                <Crosshair aria-hidden="true" />
                {captureLabel(t("mtm__location_capture"))}
              </Button>
            </EmptyContent>
          )}
        </Empty>
      )}

      {point && (
        <div className="grid grid-cols-2 gap-2">
          {point && (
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
              {t("mtm__open_map")}
              <ExternalLink aria-hidden="true" />
            </a>
          )}
          {canManage && point && (
            <Button
              variant="danger"
              disabled={busy}
              onClick={() => saveLocation({ latitude: null, longitude: null })}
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
      {updatingLocation && update.error && (
        <ErrorNotice
          error={update.error}
          onRetry={busy ? undefined : () => saveLocation(changes)}
        />
      )}
    </Card>
  );
}

function MemberRow({
  member,
  isHead,
}: {
  member: HouseholdMember;
  isHead: boolean;
}) {
  const paths = usePaths();
  const { t } = useTranslation();
  const age = ageFromYear(member.year_of_birth);
  const ageAndGender = [
    age === null ? null : t("mtm__age_short", { count: age }),
    t(`mtm__gender_${member.gender}`, { defaultValue: member.gender }),
  ]
    .filter(Boolean)
    .join(", ");
  const details = [
    ageAndGender,
    isHead ? t("mtm__family_head") : member.relationship,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <li className="flex items-center gap-3 border-t border-soft-border px-3.5 py-3">
      <div aria-hidden="true" className="size-10 shrink-0">
        <Avatar name={displayCase(member.name)} className="rounded-lg" />
      </div>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <AppLink
            to={paths.patient(member.id)}
            className="text-base font-semibold break-words text-foreground underline underline-offset-3 hover:text-primary-900 focus-visible:outline-2 focus-visible:outline-ring"
          >
            {displayCase(member.name)}
          </AppLink>
          {member.name_tamil && (
            <span lang="ta" className="text-sm text-muted-foreground">
              {member.name_tamil}
            </span>
          )}
        </span>
        <span className="text-sm text-muted-foreground">{details}</span>
        <TagBadges
          tags={personTags(member)}
          className="mt-0.5 flex flex-wrap gap-1"
        />
      </span>
      <FormsDialog
        patientId={member.id}
        trigger={
          <Button
            variant="outline"
            aria-label={t("mtm__open_forms", {
              name: displayCase(member.name),
            })}
          >
            <ClipboardPen aria-hidden="true" />
            {t("mtm__forms")}
          </Button>
        }
      />
    </li>
  );
}

function MembersCard({
  areaId,
  household,
  canManage,
  canLookupPds,
  members,
  busy,
}: {
  areaId: string;
  household: Household;
  canManage: boolean;
  canLookupPds: boolean;
  members: ReturnType<typeof useMembers>;
  busy: boolean;
}) {
  const { t } = useTranslation();
  const paths = usePaths();
  const importHousehold = useImportPdsHousehold(areaId);
  const [importing, setImporting] = useState(false);
  const smartCard = household.smart_card_number || undefined;
  const list = members.data?.results ?? [];
  const pending = busy || importHousehold.isPending;

  return (
    <Card
      className="flex flex-col overflow-hidden p-0"
      aria-labelledby="mtm-members-heading"
    >
      <div className="flex items-center justify-between gap-2 px-3.5 pt-3.5 pb-2">
        <h2
          id="mtm-members-heading"
          className="flex items-center gap-2 text-base font-semibold text-foreground"
        >
          {t("mtm__members")}
          {members.data && (
            <Badge className="tabular-nums">{members.data.count}</Badge>
          )}
        </h2>
        {canLookupPds && (
          <Button
            variant="ghost"
            size="sm"
            className="underline underline-offset-4"
            disabled={pending}
            onClick={() => setImporting(true)}
          >
            {t("mtm__import_open")}
          </Button>
        )}
      </div>

      {members.isLoading && <MemberRowsSkeleton />}
      {members.error && (
        <div className="px-3.5 pb-3">
          <ErrorNotice
            error={members.error}
            onRetry={() => members.refetch()}
          />
        </div>
      )}
      {members.data && list.length === 0 && (
        <p className="border-t border-soft-border px-3.5 py-4 text-sm text-soft-foreground">
          {t("mtm__no_people")}
        </p>
      )}
      {list.length > 0 && (
        <ul className="flex flex-col">
          {list.map((member) => (
            <MemberRow
              key={member.id}
              member={member}
              isHead={isFamilyHead(member)}
            />
          ))}
        </ul>
      )}

      {canManage && (
        <div className="border-t border-soft-border bg-soft-background px-3.5 py-3">
          <AppLink
            to={paths.addPerson(areaId, household.id)}
            className={buttonClass("outline", "md", "w-full")}
            aria-disabled={pending}
            onClick={(event) => {
              if (pending) event.preventDefault();
            }}
          >
            <Plus aria-hidden="true" />
            {t("mtm__add_person")}
          </AppLink>
        </div>
      )}

      {canLookupPds && (
        <ImportDrawer
          open={importing}
          onClose={() => setImporting(false)}
          onImported={() => {
            setImporting(false);
            toast.success(t("mtm__pds_imported"));
          }}
          areaId={areaId}
          household={household}
          smartCard={smartCard}
          importHousehold={importHousehold}
        />
      )}
    </Card>
  );
}

/** A footer line on a phone; a two-line block in the header on wide screens. */
function LastUpdated({
  household,
  className,
}: {
  household: Household;
  className?: string;
}) {
  const { t, i18n } = useTranslation();
  if (!household.modified_date) return null;
  const when = new Date(household.modified_date);
  if (Number.isNaN(when.getTime())) return null;
  const formatted = new Intl.DateTimeFormat(i18n.language, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(when);
  const by = household.updated_by;
  const name = by
    ? [by.first_name, by.last_name].filter(Boolean).join(" ") || by.username
    : null;
  const detail = name
    ? t("mtm__updated_when_by", { when: formatted, name })
    : formatted;
  if (className) {
    return (
      <div className={cn("items-start gap-2", className)}>
        <p className="flex flex-col gap-0.5">
          <span className="text-xs text-soft-foreground">
            {t("mtm__last_updated_label")}
          </span>
          <span className="text-sm font-medium text-foreground">{detail}</span>
        </p>
        <Clock
          className="mt-0.5 size-4 shrink-0 text-soft-foreground"
          aria-hidden="true"
        />
      </div>
    );
  }
  return (
    <p className="text-center text-xs text-soft-foreground @4xl:hidden">
      {name
        ? t("mtm__last_updated_by", { when: formatted, name })
        : t("mtm__last_updated", { when: formatted })}
    </p>
  );
}

export default function HouseholdPage({
  areaId,
  householdId,
}: {
  areaId: string;
  householdId: string;
}) {
  const paths = usePaths();
  const { t } = useTranslation();
  const user = useCurrentUser();
  // Access is granted on the household's area or its facility, so read the
  // user's permissions in both.
  const area = useArea(areaId);
  const household = useHousehold(areaId, householdId);
  const facility = useHouseholdFacility(household.data);
  const members = useMembers(areaId, householdId);
  const update = useUpdateHousehold(areaId, householdId);
  const location = useLocationReader();
  const { canManage, canLookupPds } = householdAccess(
    area.data,
    user,
    facility.data,
  );
  const busy = update.isPending || location.isReading;

  return (
    <Screen
      className="max-w-[70rem]"
      back={{
        to: paths.households(),
        label: t("mtm__households_title"),
      }}
    >
      {household.isLoading && <HouseholdPageSkeleton />}
      {household.error && (
        <ErrorNotice
          error={household.error}
          onRetry={() => household.refetch()}
          forbidden={t("mtm__no_access_household")}
        />
      )}
      {household.data && (
        // Wide: members on the left, address and location on the right.
        // A phone keeps one column: address, location, then members.
        <div className="flex flex-col gap-4 @container">
          <HouseholdHeader household={household.data} members={members} />
          {area.data && !facility.isLoading && !canManage && (
            <Notice>{t("mtm__view_only")}</Notice>
          )}
          <div className="flex flex-col gap-4 @4xl:flex-row @4xl:items-start">
            <div className="flex min-w-0 flex-col gap-4 @4xl:flex-1">
              <AddressCard
                household={household.data}
                canManage={canManage}
                update={update}
                busy={busy}
              />
              <LocationCard
                household={household.data}
                canManage={canManage}
                update={update}
                busy={busy}
                location={location}
              />
            </div>
            <div className="min-w-0 @4xl:order-first @4xl:flex-[1.4]">
              <MembersCard
                areaId={areaId}
                household={household.data}
                canManage={canManage}
                canLookupPds={canLookupPds}
                members={members}
                busy={busy}
              />
            </div>
          </div>
          <LastUpdated household={household.data} />
        </div>
      )}
    </Screen>
  );
}
