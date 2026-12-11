import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";

import { AppLink } from "./AppLink";
import { ConnectionNotice } from "./ConnectionNotice";
import Page from "./Page";

/** The frame every MTM page shares: a back link, a title and one column. */
export function Screen({
  title,
  subtitle,
  back,
  children,
}: {
  title: string;
  subtitle?: ReactNode;
  back?: { to: string; label: string };
  children: ReactNode;
}) {
  return (
    <Page>
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 py-2 sm:py-4">
        <header className="flex flex-col gap-1">
          {back && (
            <AppLink
              to={back.to}
              className="-ml-2 inline-flex min-h-11 items-center gap-1.5 self-start rounded-md px-2 text-sm font-medium text-muted-foreground hover:bg-muted-background focus-visible:outline-2 focus-visible:outline-ring"
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
              {back.label}
            </AppLink>
          )}
          <h1 className="text-2xl leading-8 font-semibold tracking-tight text-foreground">
            {title}
          </h1>
          {subtitle && (
            <p className="text-sm text-muted-foreground">{subtitle}</p>
          )}
        </header>
        <ConnectionNotice />
        {children}
      </div>
    </Page>
  );
}
