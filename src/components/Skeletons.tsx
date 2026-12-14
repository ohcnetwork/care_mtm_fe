import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { Card } from "./ui/care/card";
import { Skeleton } from "./ui/care/skeleton";

/** Announces loading once; the shapes inside are decoration. */
function Loading({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const { t } = useTranslation();
  return (
    <div role="status" aria-busy="true" className={className}>
      <span className="sr-only">{t("mtm__loading")}</span>
      <div aria-hidden="true" className="contents">
        {children}
      </div>
    </div>
  );
}

const repeat = (count: number, render: (index: number) => ReactNode) =>
  Array.from({ length: count }, (_, index) => render(index));

/** The households grid: a card per household with its footer. */
export function HouseholdCardsSkeleton({ count = 6 }: { count?: number }) {
  return (
    <Loading className="@container">
      <div className="grid grid-cols-1 gap-2 @2xl:grid-cols-2 @5xl:grid-cols-3 @7xl:grid-cols-4">
        {repeat(count, (index) => (
          <div
            key={index}
            className="flex flex-col rounded-xl border border-border bg-card shadow-xs"
          >
            <div className="flex flex-col gap-2.5 px-3 py-3 sm:px-4 sm:py-3.5">
              <div className="flex items-center justify-between gap-3">
                <Skeleton className="h-5 w-2/5" />
                <Skeleton className="size-5 rounded-full" />
              </div>
              <Skeleton className="h-4 w-4/5" />
              <Skeleton className="h-4 w-1/2" />
            </div>
            <div className="flex justify-end rounded-b-xl border-t border-soft-border bg-soft-background px-3 py-2 sm:px-4">
              <Skeleton className="h-12 w-32 rounded-md md:h-10" />
            </div>
          </div>
        ))}
      </div>
    </Loading>
  );
}

/** A person row: avatar, name, details, a tag and the Forms button. */
function PersonRowSkeleton() {
  return (
    <div className="flex items-center gap-3 border-t border-soft-border px-3.5 py-3 first:border-t-0">
      <Skeleton className="size-10 shrink-0 rounded-lg" />
      <div className="flex flex-1 flex-col gap-2">
        <Skeleton className="h-4 w-36 max-w-full" />
        <Skeleton className="h-3.5 w-24" />
      </div>
      <Skeleton className="h-12 w-24 shrink-0 rounded-md md:h-10" />
    </div>
  );
}

/** The People list. */
export function PeopleRowsSkeleton({ count = 8 }: { count?: number }) {
  return (
    <Loading className="overflow-hidden rounded-xl border border-border bg-card">
      {repeat(count, (index) => (
        <PersonRowSkeleton key={index} />
      ))}
    </Loading>
  );
}

/** Rows inside the household's members card. */
export function MemberRowsSkeleton({ count = 3 }: { count?: number }) {
  return (
    <Loading className="border-t border-soft-border">
      {repeat(count, (index) => (
        <PersonRowSkeleton key={index} />
      ))}
    </Loading>
  );
}

/** The household page: header card, then the address and location cards. */
export function HouseholdPageSkeleton() {
  return (
    <Loading className="flex flex-col gap-4">
      <Card className="overflow-hidden p-0">
        <div className="flex items-center gap-3 p-3">
          <Skeleton className="size-12 shrink-0 rounded-lg" />
          <div className="flex flex-col gap-2">
            <Skeleton className="h-5 w-48" />
            <Skeleton className="h-4 w-28" />
          </div>
        </div>
        <div className="border-t border-soft-border bg-soft-background px-3.5">
          {repeat(3, (index) => (
            <div
              key={index}
              className="flex min-h-11 items-center justify-between border-b border-soft-border last:border-b-0"
            >
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-4 w-32" />
            </div>
          ))}
        </div>
      </Card>
      {repeat(2, (index) => (
        <Card key={index} className="flex flex-col gap-3 p-4">
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-11 w-full rounded-lg" />
        </Card>
      ))}
    </Loading>
  );
}
