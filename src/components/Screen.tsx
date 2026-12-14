import { useRouter } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

import { AppLink } from "./AppLink";
import { ConnectionNotice } from "./ConnectionNotice";
import Page from "./Page";

/**
 * The frame every MTM page shares: a back link, a title and one column. Care
 * FE's sidebar is the app's navigation. A page that draws its own heading
 * leaves out `title`.
 */
export function Screen({
  title,
  subtitle,
  back,
  actions,
  wide = false,
  className,
  children,
}: {
  title?: ReactNode;
  subtitle?: ReactNode;
  back?: { to: string; label: string };
  actions?: ReactNode;
  wide?: boolean;
  /** Overrides the column width, such as a wider `max-w-*`. */
  className?: string;
  children: ReactNode;
}) {
  const router = useRouter();
  return (
    <Page>
      <div
        className={cn(
          "mx-auto flex w-full flex-col gap-4 py-2 sm:py-4",
          wide ? "max-w-none" : "max-w-2xl",
          className,
        )}
      >
        {(back || title) && (
          <header className="flex flex-col gap-1">
            {back && (
              <AppLink
                to={back.to}
                onClick={(event) => {
                  // As Care FE's goBack: back in history keeps the list's
                  // search, filters and page; the link is the fallback.
                  if (
                    router.history.canGoBack() &&
                    !event.metaKey &&
                    !event.ctrlKey &&
                    !event.shiftKey
                  ) {
                    event.preventDefault();
                    router.history.back();
                  }
                }}
                className="-ml-2 inline-flex min-h-11 items-center gap-1.5 self-start rounded-md px-2 text-sm font-semibold text-foreground hover:bg-muted-background focus-visible:outline-2 focus-visible:outline-ring"
              >
                <ChevronLeft className="size-4" aria-hidden="true" />
                {back.label}
              </AppLink>
            )}
            {title && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <h1 className="text-2xl leading-8 font-bold tracking-tight text-foreground">
                  {title}
                </h1>
                {actions && (
                  <div className="ml-auto flex items-center gap-2">
                    {actions}
                  </div>
                )}
              </div>
            )}
            {subtitle && (
              <p className="text-sm text-muted-foreground">{subtitle}</p>
            )}
          </header>
        )}
        <ConnectionNotice />
        {children}
      </div>
    </Page>
  );
}
