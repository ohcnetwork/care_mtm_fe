import { ChevronsUpDown } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/care/command";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/care/drawer";
import {
  fieldTriggerLayout,
  fieldTriggerSurface,
  invalidTriggerRing,
  triggerFocus,
} from "@/components/ui/care/field-trigger-styles";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/care/popover";
import { Skeleton } from "@/components/ui/care/skeleton";
import { useIsMobile } from "@/components/ui/care/use-mobile";
import { useFacilityAreas } from "@/hooks/queries";
import { cn } from "@/lib/utils";
import type { AreaOption } from "@/types";

import { ErrorNotice } from "./ErrorNotice";

/** Ward names repeat across panchayats, so an area is named with its parents. */
export const areaParents = (area: AreaOption) => area.parents.join(" · ");

function AreaList({
  facilityId,
  selected,
  onSelect,
}: {
  facilityId: string;
  selected: AreaOption | null;
  onSelect: (area: AreaOption) => void;
}) {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const areas = useFacilityAreas(facilityId, search);
  const list = areas.data?.results ?? [];
  const searching = !!search.trim();

  return (
    // Filtered by the backend, which also matches the parents' names.
    <Command shouldFilter={false} className="rounded-md">
      <div className="border-b border-soft-border">
        <CommandInput
          autoFocus
          aria-label={t("mtm__area_search")}
          placeholder={t("mtm__area_search")}
          className="border-none focus:ring-0"
          value={search}
          onValueChange={setSearch}
        />
      </div>
      <CommandList>
        {areas.error && (
          <div className="p-2">
            <ErrorNotice error={areas.error} onRetry={() => areas.refetch()} />
          </div>
        )}
        {areas.isLoading ? (
          <div className="flex flex-col gap-2 p-2">
            {Array.from({ length: 4 }, (_, index) => (
              <Skeleton key={index} className="h-10 w-full" />
            ))}
          </div>
        ) : (
          !areas.error &&
          (list.length === 0 ? (
            <CommandEmpty className="px-4 text-muted-foreground">
              {/* With no search, the list holds only areas that already have
                  households, so a new facility starts empty. */}
              {t(searching ? "mtm__no_areas_found" : "mtm__area_search_hint")}
            </CommandEmpty>
          ) : (
            <CommandGroup
              heading={searching ? undefined : t("mtm__areas_with_households")}
            >
              {list.map((area) => (
                <CommandItem
                  key={area.id}
                  value={area.id}
                  data-checked={area.id === selected?.id}
                  className="cursor-pointer items-start rounded-md hover:bg-muted-background aria-selected:bg-muted-background"
                  onSelect={() => onSelect(area)}
                >
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="font-medium break-words text-foreground">
                      {area.name}
                    </span>
                    {area.parents.length > 0 && (
                      <span className="text-xs break-words text-muted-foreground">
                        {areaParents(area)}
                      </span>
                    )}
                  </span>
                  {area.households > 0 && (
                    <span className="shrink-0 pt-0.5 text-xs text-muted-foreground tabular-nums">
                      {t("mtm__area_households", { count: area.households })}
                    </span>
                  )}
                </CommandItem>
              ))}
            </CommandGroup>
          ))
        )}
        {areas.data && areas.data.count > list.length && (
          <p className="px-3 py-2 text-xs text-muted-foreground">
            {t("mtm__find_more", { count: list.length })}
          </p>
        )}
      </CommandList>
    </Command>
  );
}

/**
 * Picks the area a new household is registered in: a menu under the field
 * on wide screens, a drawer from the bottom on a phone, as the tag picker.
 */
export function AreaPicker({
  id,
  facilityId,
  value,
  onChange,
  invalid,
  describedBy,
  disabled,
}: {
  id: string;
  facilityId: string;
  value: AreaOption | null;
  onChange: (area: AreaOption) => void;
  invalid?: boolean;
  describedBy?: string;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const [open, setOpen] = useState(false);
  const select = (area: AreaOption) => {
    setOpen(false);
    onChange(area);
  };
  const trigger = (
    <button
      type="button"
      disabled={disabled}
      aria-invalid={invalid}
      aria-describedby={describedBy}
      className={cn(
        fieldTriggerLayout,
        fieldTriggerSurface,
        triggerFocus,
        invalidTriggerRing,
        "w-full justify-between text-left transition-colors",
      )}
    >
      <span className={cn("truncate", !value && "text-placeholder-foreground")}>
        {value ? value.name : t("mtm__area_choose")}
      </span>
      <ChevronsUpDown
        className="size-4 shrink-0 text-muted-foreground"
        aria-hidden="true"
      />
    </button>
  );
  // Portals render outside the page, so the plugin's styles are wrapped in again.
  const body = (
    <div className="care-mtm-container" style={{ display: "contents" }}>
      {open && (
        <AreaList facilityId={facilityId} selected={value} onSelect={select} />
      )}
    </div>
  );

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={setOpen}>
        {/* The trigger's id, which the field's label points at, is Base
            UI's own key for it, so it is set here. */}
        <DrawerTrigger asChild id={id}>
          {trigger}
        </DrawerTrigger>
        <DrawerContent height="fixed" className="p-1.5">
          <DrawerHeader showCloseButton className="pl-1 md:pb-2">
            <DrawerTitle>{t("mtm__area")}</DrawerTitle>
          </DrawerHeader>
          {body}
        </DrawerContent>
      </Drawer>
    );
  }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild id={id}>
        {trigger}
      </PopoverTrigger>
      <PopoverContent align="start" className="w-(--anchor-width) p-0">
        {body}
      </PopoverContent>
    </Popover>
  );
}
