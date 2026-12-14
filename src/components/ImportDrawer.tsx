import { ArrowLeft, Info, Search } from "lucide-react";
import { type FormEvent, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import type { useImportPdsHousehold } from "@/hooks/queries";
import { type PdsLookupMethod, usePdsLookup } from "@/hooks/usePdsLookup";
import { displayCase } from "@/lib/person";
import type { Gender, Household } from "@/types";
import { ApiError, readHouseholdProviderError } from "@/utils/api";

import { ErrorNotice } from "./ErrorNotice";
import { Badge, Field, Notice, inputClass } from "./ui/basics";
import { Button } from "./ui/button";
import { Segmented } from "./ui/segmented";
import { Drawer } from "./ui/drawer";

const GENDERS: Gender[] = ["female", "male", "transgender", "non_binary"];

const FIELDS = {
  "ration-card": {
    pattern: /^[0-9]{12}$/,
    label: "mtm__ration_card_number",
    hint: "mtm__ration_card_hint",
    invalid: "mtm__ration_card_invalid",
    noMatch: "mtm__ration_card_no_match",
  },
  aadhaar: {
    pattern: /^[2-9][0-9]{11}$/,
    label: "mtm__aadhaar_number",
    hint: "mtm__aadhaar_hint",
    invalid: "mtm__aadhaar_invalid",
    noMatch: "mtm__aadhaar_no_match",
  },
} as const;

/** An import failure; an expired preview gets its own message. */
function PdsImportError({ error }: { error: unknown }) {
  const { t } = useTranslation();
  if (error instanceof ApiError && error.status === 410) {
    return <Notice tone="warn">{t("mtm__pds_expired")}</Notice>;
  }
  return (
    <ErrorNotice
      error={error}
      serverDetail={readHouseholdProviderError(error, "pds")}
    />
  );
}

/**
 * Finds the household in TNPDS by smart card or Aadhaar, then imports its
 * members into this household. Members already linked are matched, not added
 * twice; the backend decides that.
 */
export function ImportDrawer({
  open,
  onClose,
  onImported,
  areaId,
  household,
  smartCard,
  importHousehold,
}: {
  open: boolean;
  onClose: () => void;
  onImported: () => void;
  areaId: string;
  household: Household;
  /** The household's own card number, filled in to start with. */
  smartCard?: string;
  importHousehold: ReturnType<typeof useImportPdsHousehold>;
}) {
  const { t } = useTranslation();
  const id = useId();
  const formId = `${id}-find`;
  const input = useRef<HTMLInputElement>(null);
  const lookup = usePdsLookup(areaId, household.id);
  const [method, setMethod] = useState<PdsLookupMethod>("ration-card");
  const [invalid, setInvalid] = useState(false);
  const [replaceAddress, setReplaceAddress] = useState(false);
  const { preview, error, isPending } = lookup;
  const fields = FIELDS[method];
  const busy = isPending || importHousehold.isPending;

  const reset = () => {
    lookup.clear();
    importHousehold.reset();
    setReplaceAddress(false);
    setInvalid(false);
  };
  const close = () => {
    if (importHousehold.isPending) return;
    reset();
    onClose();
  };

  const find = (event: FormEvent) => {
    event.preventDefault();
    if (!input.current || busy) return;
    const number = input.current.value.replace(/[\s-]/g, "");
    if (!fields.pattern.test(number)) {
      setInvalid(true);
      input.current.focus();
      return;
    }
    setInvalid(false);
    void lookup.find(method, number);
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
          reset();
          onImported();
        },
      },
    );
  };

  return (
    <Drawer
      open={open}
      onClose={close}
      title={t(preview ? "mtm__import_review_title" : "mtm__import_title")}
      description={preview ? undefined : t("mtm__import_hint")}
      leading={
        preview ? (
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("mtm__import_search_again")}
            disabled={importHousehold.isPending}
            onClick={reset}
          >
            <ArrowLeft aria-hidden="true" />
          </Button>
        ) : null
      }
      footer={
        preview ? (
          <>
            <Button disabled={busy} onClick={save}>
              {importHousehold.isPending
                ? t("mtm__saving")
                : t("mtm__import_members", { count: preview.members.length })}
            </Button>
            <Button
              variant="tertiary"
              className="underline underline-offset-4"
              disabled={importHousehold.isPending}
              onClick={reset}
            >
              {t("mtm__import_search_again")}
            </Button>
          </>
        ) : (
          <Button type="submit" form={formId} disabled={busy}>
            <Search aria-hidden="true" />
            {isPending ? t("mtm__pds_searching") : t("mtm__pds_search")}
          </Button>
        )
      }
    >
      {!preview ? (
        <form
          id={formId}
          onSubmit={find}
          noValidate
          className="flex flex-col gap-4"
        >
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-foreground">
              {t("mtm__pds_lookup_method")}
            </span>
            <Segmented<PdsLookupMethod>
              label={t("mtm__pds_lookup_method")}
              value={method}
              disabled={busy}
              onChange={(value) => {
                if (!value || value === method) return;
                reset();
                setMethod(value);
              }}
              options={[
                { value: "ration-card", label: t("mtm__smart_card") },
                { value: "aadhaar", label: t("mtm__aadhaar") },
              ]}
            />
          </div>
          <Field
            id={`${id}-number`}
            label={t(fields.label)}
            hint={t(
              method === "ration-card" && smartCard
                ? "mtm__ration_card_prefilled"
                : fields.hint,
            )}
            error={invalid ? t(fields.invalid) : null}
          >
            <input
              key={method}
              ref={input}
              defaultValue={method === "ration-card" ? smartCard : undefined}
              id={`${id}-number`}
              className={`${inputClass} tracking-wider tabular-nums`}
              type="text"
              inputMode="numeric"
              autoComplete="off"
              maxLength={16}
              aria-invalid={invalid}
              aria-describedby={`${id}-number-${invalid ? "error" : "hint"}`}
              disabled={busy}
              onChange={() => setInvalid(false)}
            />
          </Field>
          <div className="flex gap-2.5 rounded-lg border border-border bg-muted-background px-3 py-2.5 text-sm text-muted-foreground">
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <p>{t("mtm__import_note")}</p>
          </div>
          {error instanceof ApiError && error.status === 404 ? (
            <Notice tone="warn">{t(fields.noMatch)}</Notice>
          ) : error instanceof ApiError && [502, 503].includes(error.status) ? (
            <Notice tone="warn">
              {readHouseholdProviderError(error, "pds") ??
                t("mtm__pds_unavailable")}
            </Notice>
          ) : (
            !!error && <ErrorNotice error={error} />
          )}
        </form>
      ) : (
        <>
          <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-card px-3.5 py-3">
            <p role="status" className="text-sm font-semibold text-foreground">
              {t("mtm__pds_members", { count: preview.members.length })}
            </p>
            <Badge tone="ok" dot>
              {t("mtm__import_found")}
            </Badge>
          </div>

          <section className="flex flex-col gap-2 rounded-xl border border-border bg-card p-3.5">
            <h3 className="text-sm font-semibold text-foreground">
              {t("mtm__pds_address")}
            </h3>
            <p className="text-sm break-words text-muted-foreground">
              {displayCase(preview.address)}
            </p>
            {preview.address !== household.address && (
              <label className="flex min-h-11 items-center gap-2.5 text-sm text-foreground">
                <input
                  className="size-5 accent-primary"
                  type="checkbox"
                  checked={replaceAddress}
                  disabled={busy}
                  onChange={(event) => setReplaceAddress(event.target.checked)}
                />
                {t("mtm__pds_replace_address")}
              </label>
            )}
          </section>

          <ul className="flex flex-col gap-2">
            {preview.members.map((member, index) => {
              const genderId = `${id}-gender-${index}`;
              const birthId = `${id}-birth-${index}`;
              const missingGender =
                lookup.showErrors && lookup.missingGender(index);
              const invalidBirth =
                lookup.showErrors && lookup.invalidBirthDate(index);
              const details = [
                member.relationship,
                member.gender
                  ? t(`mtm__gender_${member.gender}`, {
                      defaultValue: member.gender,
                    })
                  : null,
                member.date_of_birth,
              ].filter(Boolean);
              return (
                <li
                  key={index}
                  className="flex flex-col gap-3 rounded-xl border border-border bg-card p-3.5"
                >
                  <div className="flex flex-col gap-0.5">
                    <p className="text-base font-semibold break-words text-foreground">
                      {displayCase(member.name)}
                    </p>
                    {details.length > 0 && (
                      <p className="text-sm text-muted-foreground">
                        {details.join(" · ")}
                      </p>
                    )}
                  </div>
                  {!member.gender && (
                    <Field
                      id={genderId}
                      label={t("mtm__pds_member_gender", { name: member.name })}
                      error={missingGender ? t("mtm__gender_required") : null}
                    >
                      <select
                        id={genderId}
                        className={inputClass}
                        value={lookup.details[index]?.gender ?? ""}
                        aria-invalid={missingGender}
                        disabled={busy}
                        onChange={(event) =>
                          lookup.updateMember(index, {
                            gender: (event.target.value as Gender) || undefined,
                          })
                        }
                      >
                        <option value="">{t("mtm__choose")}</option>
                        {GENDERS.map((gender) => (
                          <option key={gender} value={gender}>
                            {t(`mtm__gender_${gender}`)}
                          </option>
                        ))}
                      </select>
                    </Field>
                  )}
                  {!member.date_of_birth && (
                    <Field
                      id={birthId}
                      label={t("mtm__pds_member_birth_date", {
                        name: member.name,
                      })}
                      error={
                        invalidBirth ? t("mtm__pds_birth_date_invalid") : null
                      }
                    >
                      <input
                        id={birthId}
                        className={inputClass}
                        type="date"
                        min={lookup.minBirthDate}
                        max={lookup.maxBirthDate}
                        value={lookup.details[index]?.date_of_birth ?? ""}
                        aria-invalid={invalidBirth}
                        disabled={busy}
                        onChange={(event) =>
                          lookup.updateMember(index, {
                            date_of_birth: event.target.value,
                          })
                        }
                      />
                    </Field>
                  )}
                </li>
              );
            })}
          </ul>

          {lookup.missingPhone && (
            <Field
              id={`${id}-phone`}
              label={t("mtm__pds_family_phone")}
              hint={t("mtm__import_phone_hint")}
              error={
                lookup.showErrors && lookup.invalidPhone
                  ? t("mtm__phone_invalid")
                  : null
              }
            >
              <input
                id={`${id}-phone`}
                className={inputClass}
                type="tel"
                inputMode="tel"
                autoComplete="off"
                value={lookup.phone}
                aria-invalid={lookup.showErrors && lookup.invalidPhone}
                disabled={busy}
                onChange={(event) => lookup.setPhone(event.target.value)}
              />
            </Field>
          )}
          {importHousehold.error && (
            <PdsImportError error={importHousehold.error} />
          )}
        </>
      )}
    </Drawer>
  );
}
