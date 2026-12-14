import { useParams } from "@tanstack/react-router";
import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";

import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/care/command";
import { Skeleton } from "@/components/ui/care/skeleton";
import { usePatientForms } from "@/hooks/queries";
import { useGo } from "@/hooks/useGo";
import { usePaths } from "@/lib/paths";

import { ErrorNotice } from "./ErrorNotice";

/**
 * Care FE's encounter "Forms" picker for one person: a dialog on desktop and
 * a drawer on a phone. Picking a form opens it in Care.
 */
export function FormsDialog({
  patientId,
  trigger,
}: {
  patientId: string;
  trigger: ReactNode;
}) {
  const { t } = useTranslation();
  const { facilityId = "" } = useParams({ strict: false }) as {
    facilityId?: string;
  };
  const paths = usePaths();
  const go = useGo();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const forms = usePatientForms(facilityId, search, open);
  const list = forms.data?.results ?? [];

  return (
    <CommandDialog
      trigger={trigger}
      className="md:max-w-2xl"
      open={open}
      onOpenChange={(next) => {
        if (next) setSearch("");
        setOpen(next);
      }}
      title={t("mtm__forms")}
      shouldFilter={false}
    >
      <div className="care-mtm-container" style={{ display: "contents" }}>
        <div className="border-b border-soft-border shadow-xs">
          <CommandInput
            placeholder={t("mtm__search_forms")}
            className="border-none focus:ring-0"
            value={search}
            onValueChange={setSearch}
          />
        </div>
        <CommandList className="w-full md:max-h-[min(24rem,calc(75dvh-8rem))]">
          {forms.error && (
            <div className="p-2">
              <ErrorNotice
                error={forms.error}
                onRetry={() => forms.refetch()}
              />
            </div>
          )}
          {forms.isLoading ? (
            <div className="flex flex-col gap-2 p-2">
              {Array.from({ length: 6 }, (_, index) => (
                <Skeleton key={index} className="h-9 w-full" />
              ))}
            </div>
          ) : (
            !forms.error &&
            (list.length === 0 ? (
              <CommandEmpty>{t("mtm__no_forms")}</CommandEmpty>
            ) : (
              <CommandGroup className="px-2">
                {list.map((form) => (
                  <CommandItem
                    key={form.id}
                    value={`${form.slug} - ${form.title}`}
                    className="cursor-pointer rounded-md hover:bg-muted-background aria-selected:bg-muted-background [&>svg:last-child]:hidden"
                    onSelect={() => {
                      setOpen(false);
                      go(
                        paths.patientForm(
                          patientId,
                          form.id,
                          window.location.pathname,
                        ),
                      );
                    }}
                  >
                    {form.title}
                  </CommandItem>
                ))}
              </CommandGroup>
            ))
          )}
        </CommandList>
      </div>
    </CommandDialog>
  );
}
