import { Loader2 } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";

import { cn } from "@/lib/utils";

import { Badge as CareBadge } from "./care/badge";
import { Card as CareCard } from "./care/card";

/** Care FE's card, with the padding every MTM card uses. */
export function Card({ className, ...props }: ComponentProps<typeof CareCard>) {
  return <CareCard className={cn("rounded-xl p-4", className)} {...props} />;
}

const BADGE_TONES = {
  neutral: "neutral",
  ok: "success",
  warn: "warning",
  bad: "destructive",
} as const;

/** Used where a surface takes the same colours as a badge. */
const TONE_SURFACES = {
  neutral: "border-border bg-muted-background text-foreground",
  ok: "border-ok-edge bg-ok-surface text-ok-text",
  warn: "border-warn-edge bg-warn-surface text-warn-text",
  bad: "border-bad-edge bg-bad-surface text-bad-text",
} as const;

export type Tone = keyof typeof BADGE_TONES;

/** Care FE's badge, named by this app's tones. */
export function Badge({
  tone = "neutral",
  ...props
}: Omit<ComponentProps<typeof CareBadge>, "variant"> & { tone?: Tone }) {
  return <CareBadge variant={BADGE_TONES[tone]} {...props} />;
}

/** A message box. `bad` and `warn` are announced to screen readers at once. */
export function Notice({
  tone = "neutral",
  title,
  children,
  className,
}: {
  tone?: Tone;
  title?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div
      role={tone === "bad" || tone === "warn" ? "alert" : "status"}
      className={cn(
        "rounded-lg border px-3 py-2.5 text-sm",
        tone === "neutral"
          ? "border-border bg-soft-background text-muted-foreground"
          : TONE_SURFACES[tone],
        className,
      )}
    >
      {title && <p className="font-semibold">{title}</p>}
      {children}
    </div>
  );
}

export function Spinner({ label }: { label: string }) {
  return (
    <div
      role="status"
      className="flex items-center justify-center gap-2 py-8 text-sm text-soft-foreground"
    >
      <Loader2 className="size-4 animate-spin" aria-hidden="true" />
      {label}
    </div>
  );
}

export function ProgressBar({
  value,
  total,
  label,
}: {
  value: number;
  total: number;
  label: string;
}) {
  const percent = total > 0 ? Math.round((value / total) * 100) : 0;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={value}
      className="h-2 w-full overflow-hidden rounded-full bg-muted-background"
    >
      <div
        className="h-2 rounded-full bg-primary"
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}

/** Care FE's input: 48px on a phone, 40px from md, with a soft focus ring. */
const FIELD_CLASS =
  "box-border w-full min-w-0 rounded-md border border-input bg-background px-3 text-base text-foreground shadow-2xs outline-none transition-[color,box-shadow] placeholder:text-placeholder-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:px-2.5 md:text-sm";

export const inputClass = cn(FIELD_CLASS, "min-h-12 md:min-h-10");
export const textareaClass = cn(FIELD_CLASS, "min-h-24 py-2.5");

export function Field({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string | null;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-foreground">
        {label}
      </label>
      {children}
      {hint && !error && (
        <p id={`${id}-hint`} className="text-xs text-soft-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-xs text-bad-text">
          {error}
        </p>
      )}
    </div>
  );
}
