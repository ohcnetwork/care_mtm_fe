import { Search, UserRound } from "lucide-react";
import { type FormEvent, useState } from "react";
import { useTranslation } from "react-i18next";

import { ErrorNotice } from "@/components/ErrorNotice";
import { Screen } from "@/components/Screen";
import {
  Badge,
  Card,
  Field,
  Notice,
  Spinner,
  inputClass,
} from "@/components/ui/basics";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import {
  LinkFailedError,
  useAddMember,
  useArea,
  useCreateMember,
  useFindPeople,
  useHousehold,
  useMembers,
} from "@/hooks/queries";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { useGo } from "@/hooks/useGo";
import { householdAccess } from "@/lib/area";
import { paths } from "@/lib/paths";
import { ageFromYear, parseAge, toIndianMobile } from "@/lib/person";
import type { Gender } from "@/types";

type Mode = "find" | "new";

const GENDERS: Gender[] = ["female", "male", "transgender", "non_binary"];

function FindPerson({
  areaId,
  householdId,
  onDone,
  onSwitch,
}: {
  areaId: string;
  householdId: string;
  onDone: () => void;
  onSwitch: () => void;
}) {
  const { t } = useTranslation();
  const [text, setText] = useState("");
  const [query, setQuery] = useState<{
    name?: string;
    phone_number?: string;
  } | null>(null);
  const [tooShort, setTooShort] = useState(false);
  const people = useFindPeople(areaId, query);
  const members = useMembers(areaId, householdId);
  const add = useAddMember(areaId, householdId);
  const linked = new Set(
    (members.data?.results ?? []).map((member) => member.id),
  );

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const value = text.trim();
    if (value.length < 2) {
      setTooShort(true);
      return;
    }
    setTooShort(false);
    const mobile = toIndianMobile(value);
    setQuery(mobile ? { phone_number: mobile } : { name: value });
  };

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <form onSubmit={submit} noValidate className="flex flex-col gap-3">
          <Field
            id="mtm-find"
            label={t("mtm__find_label")}
            hint={t("mtm__find_hint")}
            error={tooShort ? t("mtm__find_too_short") : null}
          >
            <input
              id="mtm-find"
              className={inputClass}
              value={text}
              autoComplete="off"
              aria-invalid={tooShort}
              onChange={(event) => setText(event.target.value)}
            />
          </Field>
          <Button type="submit" disabled={people.isFetching}>
            <Search aria-hidden="true" />
            {t("mtm__search")}
          </Button>
        </form>
      </Card>

      {people.isFetching && <Spinner label={t("mtm__loading")} />}
      {people.error && (
        <ErrorNotice error={people.error} onRetry={() => people.refetch()} />
      )}
      {add.error && <ErrorNotice error={add.error} />}

      {people.data &&
        !people.isFetching &&
        people.data.results.length === 0 && (
          <Notice>
            <p>{t("mtm__find_none")}</p>
            <Button
              variant="outline"
              size="sm"
              className="mt-2"
              onClick={onSwitch}
            >
              {t("mtm__new_person")}
            </Button>
          </Notice>
        )}

      {people.data && people.data.results.length > 0 && (
        <ul className="flex flex-col gap-2">
          {people.data.results.map((person) => {
            const age = ageFromYear(person.year_of_birth);
            const isAdding = add.isPending && add.variables === person.id;
            return (
              <li
                key={person.id}
                className="flex items-center gap-3 rounded-xl border border-border bg-card p-3 shadow-xs"
              >
                <span
                  aria-hidden="true"
                  className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted-background text-soft-foreground"
                >
                  <UserRound className="size-4" />
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-sm font-medium text-foreground">
                    {person.name}
                  </span>
                  <span className="text-xs text-soft-foreground">
                    {[
                      t(`mtm__gender_${person.gender}`, {
                        defaultValue: person.gender,
                      }),
                      age === null ? null : t("mtm__age_years", { count: age }),
                      person.address,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </span>
                {linked.has(person.id) ? (
                  <Badge tone="ok" className="shrink-0">
                    {t("mtm__already_added")}
                  </Badge>
                ) : (
                  <Button
                    size="sm"
                    className="shrink-0"
                    disabled={add.isPending}
                    aria-label={t("mtm__add_named", { name: person.name })}
                    onClick={() => add.mutate(person.id, { onSuccess: onDone })}
                  >
                    {isAdding ? t("mtm__saving") : t("mtm__add")}
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {people.data && people.data.count > people.data.results.length && (
        <Notice>
          {t("mtm__find_more", { count: people.data.results.length })}
        </Notice>
      )}
    </div>
  );
}

function NewPerson({
  areaId,
  householdId,
  address,
  onDone,
}: {
  areaId: string;
  householdId: string;
  address: string;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const create = useCreateMember(areaId, householdId);
  const [name, setName] = useState("");
  const [gender, setGender] = useState<Gender | "">("");
  const [age, setAge] = useState("");
  const [phone, setPhone] = useState("");
  const [showErrors, setShowErrors] = useState(false);

  const parsedAge = parseAge(age);
  const mobile = toIndianMobile(phone);
  const errors = {
    name: name.trim() ? null : t("mtm__name_required"),
    gender: gender ? null : t("mtm__gender_required"),
    age: parsedAge === null ? t("mtm__age_invalid") : null,
    phone: mobile ? null : t("mtm__phone_invalid"),
  };
  const shown = (key: keyof typeof errors) => (showErrors ? errors[key] : null);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setShowErrors(true);
    if (
      Object.values(errors).some(Boolean) ||
      !gender ||
      parsedAge === null ||
      !mobile
    ) {
      return;
    }
    create.mutate(
      {
        name: name.trim(),
        gender,
        age: parsedAge,
        phone_number: mobile,
        address,
        geo_organization: areaId,
      },
      { onSuccess: onDone },
    );
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <Card className="flex flex-col gap-4">
        <Field id="mtm-name" label={t("mtm__name")} error={shown("name")}>
          <input
            id="mtm-name"
            className={inputClass}
            value={name}
            autoComplete="off"
            aria-invalid={!!shown("name")}
            onChange={(event) => setName(event.target.value)}
          />
        </Field>
        <Field id="mtm-gender" label={t("mtm__gender")} error={shown("gender")}>
          <select
            id="mtm-gender"
            className={inputClass}
            value={gender}
            aria-invalid={!!shown("gender")}
            onChange={(event) => setGender(event.target.value as Gender | "")}
          >
            <option value="">{t("mtm__choose")}</option>
            {GENDERS.map((value) => (
              <option key={value} value={value}>
                {t(`mtm__gender_${value}`)}
              </option>
            ))}
          </select>
        </Field>
        <Field id="mtm-age" label={t("mtm__age")} error={shown("age")}>
          <input
            id="mtm-age"
            className={inputClass}
            value={age}
            inputMode="numeric"
            autoComplete="off"
            aria-invalid={!!shown("age")}
            onChange={(event) => setAge(event.target.value)}
          />
        </Field>
        <Field
          id="mtm-phone"
          label={t("mtm__phone")}
          hint={t("mtm__phone_hint")}
          error={shown("phone")}
        >
          <input
            id="mtm-phone"
            className={inputClass}
            value={phone}
            type="tel"
            inputMode="tel"
            autoComplete="off"
            aria-invalid={!!shown("phone")}
            onChange={(event) => setPhone(event.target.value)}
          />
        </Field>
      </Card>
      {create.error instanceof LinkFailedError ? (
        <Notice tone="warn" title={t("mtm__link_failed_title")}>
          {t("mtm__link_failed_body", { name: create.error.personName })}
        </Notice>
      ) : (
        create.error && <ErrorNotice error={create.error} />
      )}
      <Button
        type="submit"
        disabled={create.isPending || create.error instanceof LinkFailedError}
      >
        {create.isPending ? t("mtm__saving") : t("mtm__register_and_add")}
      </Button>
    </form>
  );
}

export default function AddPersonPage({
  areaId,
  householdId,
}: {
  areaId: string;
  householdId: string;
}) {
  const { t } = useTranslation();
  const go = useGo();
  const user = useCurrentUser();
  const area = useArea(areaId);
  const household = useHousehold(areaId, householdId);
  const [mode, setMode] = useState<Mode>("find");
  const { canManage } = householdAccess(area.data, user);
  const back = paths.household(areaId, householdId);
  const done = () => go(back, { replace: true });

  return (
    <Screen
      title={t("mtm__add_person")}
      subtitle={household.data?.address}
      back={{ to: back, label: t("mtm__household_title") }}
    >
      {(area.isLoading || household.isLoading) && (
        <Spinner label={t("mtm__loading")} />
      )}
      {household.error && (
        <ErrorNotice
          error={household.error}
          onRetry={() => household.refetch()}
          forbidden={t("mtm__no_access_area")}
        />
      )}
      {area.data && household.data && !canManage && (
        <Notice tone="warn" title={t("mtm__no_access_title")}>
          {t("mtm__no_manage_area")}
        </Notice>
      )}
      {area.data && household.data && canManage && (
        <>
          <Segmented<Mode>
            label={t("mtm__add_person")}
            value={mode}
            onChange={(value) => setMode(value ?? mode)}
            options={[
              { value: "find", label: t("mtm__find_person"), tone: "neutral" },
              { value: "new", label: t("mtm__new_person"), tone: "neutral" },
            ]}
          />
          {mode === "find" ? (
            <FindPerson
              areaId={areaId}
              householdId={householdId}
              onDone={done}
              onSwitch={() => setMode("new")}
            />
          ) : (
            <NewPerson
              areaId={areaId}
              householdId={householdId}
              address={household.data.address}
              onDone={done}
            />
          )}
        </>
      )}
    </Screen>
  );
}
