import { Search } from "lucide-react";
import { type FormEvent, type ReactNode, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { ErrorNotice } from "@/components/ErrorNotice";
import { Card, Field, Notice, inputClass } from "@/components/ui/basics";
import { Button } from "@/components/ui/button";
import type { useAadhaarLookup } from "@/hooks/useAadhaarLookup";
import type { Gender } from "@/types";
import { ApiError, readHouseholdProviderError } from "@/utils/api";

const GENDERS: Gender[] = ["female", "male", "transgender", "non_binary"];

export function AadhaarImportError({ error }: { error: unknown }) {
  const { t } = useTranslation();
  if (error instanceof ApiError && error.status === 410) {
    return <Notice tone="warn">{t("mtm__aadhaar_expired")}</Notice>;
  }
  return (
    <ErrorNotice
      error={error}
      serverDetail={readHouseholdProviderError(error, "pds")}
    />
  );
}

export function AadhaarHouseholdLookup({
  lookup,
  disabled,
  showAddress,
  onClear,
  children,
}: {
  lookup: ReturnType<typeof useAadhaarLookup>;
  disabled?: boolean;
  showAddress?: boolean;
  onClear: () => void;
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [invalid, setInvalid] = useState(false);
  const { preview, error, isPending } = lookup;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!input.current || disabled || isPending) return;
    const aadhaar = input.current.value.replace(/[\s-]/g, "");
    if (!/^[2-9][0-9]{11}$/.test(aadhaar)) {
      setInvalid(true);
      input.current.focus();
      return;
    }
    input.current.value = "";
    setInvalid(false);
    void lookup.find(aadhaar);
  };

  return (
    <Card className="flex flex-col gap-3">
      <h2 className="text-base font-medium text-foreground">
        {t("mtm__aadhaar_lookup_title")}
      </h2>
      {!preview ? (
        <>
          <form onSubmit={submit} noValidate className="flex flex-col gap-3">
            <Field
              id={id}
              label={t("mtm__aadhaar_number")}
              hint={t("mtm__aadhaar_hint")}
              error={invalid ? t("mtm__aadhaar_invalid") : null}
            >
              <input
                ref={input}
                id={id}
                className={inputClass}
                type="password"
                inputMode="numeric"
                autoComplete="off"
                aria-invalid={invalid}
                aria-describedby={`${id}-${invalid ? "error" : "hint"}`}
                maxLength={20}
                disabled={disabled || isPending}
                onChange={() => setInvalid(false)}
              />
            </Field>
            <Button
              type="submit"
              variant="outline"
              disabled={disabled || isPending}
            >
              <Search aria-hidden="true" />
              {isPending
                ? t("mtm__aadhaar_searching")
                : t("mtm__aadhaar_search")}
            </Button>
          </form>
          {error instanceof ApiError && error.status === 404 ? (
            <Notice tone="warn">{t("mtm__aadhaar_no_match")}</Notice>
          ) : error instanceof ApiError && [502, 503].includes(error.status) ? (
            <Notice tone="warn">
              {readHouseholdProviderError(error, "pds") ??
                t("mtm__aadhaar_unavailable")}
            </Notice>
          ) : (
            !!error && <ErrorNotice error={error} />
          )}
        </>
      ) : (
        <>
          {showAddress && (
            <div>
              <p className="text-sm font-medium text-foreground">
                {t("mtm__aadhaar_pds_address")}
              </p>
              <p className="text-sm break-words text-muted-foreground">
                {preview.address}
              </p>
            </div>
          )}
          <p className="text-sm font-medium text-foreground" role="status">
            {t("mtm__aadhaar_members", { count: preview.members.length })}
          </p>
          <ul>
            {preview.members.map((member, index) => {
              const genderId = `${id}-gender-${index}`;
              const birthDateId = `${id}-birth-date-${index}`;
              const missingGender =
                lookup.showErrors && lookup.missingGender(index);
              const invalidBirthDate =
                lookup.showErrors && lookup.invalidBirthDate(index);
              return (
                <li
                  key={index}
                  className="flex flex-col gap-1.5 border-t border-soft-border py-2.5"
                >
                  <p className="text-sm font-medium break-words text-foreground">
                    {member.name}
                  </p>
                  {(member.relationship ||
                    member.gender ||
                    member.date_of_birth) && (
                    <p className="text-xs text-muted-foreground">
                      {[
                        member.relationship,
                        member.gender
                          ? t(`mtm__gender_${member.gender}`, {
                              defaultValue: member.gender,
                            })
                          : null,
                        member.date_of_birth,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  )}
                  {member.phone_number && (
                    <p className="text-xs text-muted-foreground">
                      {member.phone_number}
                    </p>
                  )}
                  {!member.gender && (
                    <Field
                      id={genderId}
                      label={t("mtm__aadhaar_member_gender", {
                        name: member.name,
                      })}
                      error={missingGender ? t("mtm__gender_required") : null}
                    >
                      <select
                        id={genderId}
                        className={inputClass}
                        value={lookup.details[index]?.gender ?? ""}
                        aria-invalid={missingGender}
                        aria-describedby={
                          missingGender ? `${genderId}-error` : undefined
                        }
                        disabled={disabled}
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
                      id={birthDateId}
                      label={t("mtm__aadhaar_member_birth_date", {
                        name: member.name,
                      })}
                      error={
                        invalidBirthDate
                          ? t("mtm__aadhaar_birth_date_invalid")
                          : null
                      }
                    >
                      <input
                        id={birthDateId}
                        className={inputClass}
                        type="date"
                        min={lookup.minBirthDate}
                        max={lookup.maxBirthDate}
                        value={lookup.details[index]?.date_of_birth ?? ""}
                        aria-invalid={invalidBirthDate}
                        aria-describedby={
                          invalidBirthDate ? `${birthDateId}-error` : undefined
                        }
                        disabled={disabled}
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
              label={t("mtm__aadhaar_family_phone")}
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
                aria-describedby={
                  lookup.showErrors && lookup.invalidPhone
                    ? `${id}-phone-error`
                    : undefined
                }
                disabled={disabled}
                onChange={(event) => lookup.setPhone(event.target.value)}
              />
            </Field>
          )}
          {children}
          <Button variant="ghost" disabled={disabled} onClick={onClear}>
            {t("mtm__aadhaar_clear")}
          </Button>
        </>
      )}
    </Card>
  );
}
