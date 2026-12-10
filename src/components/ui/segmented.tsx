import { cn } from "@/lib/utils";

import type { Tone } from "./basics";

const ON: Record<Tone, string> = {
  neutral: "bg-muted-background text-foreground font-semibold",
  ok: "bg-ok-surface text-ok-text font-semibold",
  warn: "bg-warn-surface text-warn-text font-semibold",
  bad: "bg-bad-surface text-bad-text font-semibold",
};

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  tone?: Tone;
}

/**
 * A row of joined toggle buttons. With `allowClear`, pressing the selected
 * option again calls `onChange(null)`.
 */
export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
  allowClear = false,
  disabled = false,
}: {
  label: string;
  options: SegmentOption<T>[];
  value: T | null;
  onChange: (value: T | null) => void;
  allowClear?: boolean;
  disabled?: boolean;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="grid auto-cols-fr grid-flow-col overflow-hidden rounded-md border border-input shadow-xs"
    >
      {options.map((option, index) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={selected}
            disabled={disabled}
            onClick={() =>
              onChange(
                selected ? (allowClear ? null : option.value) : option.value,
              )
            }
            className={cn(
              "min-h-11 px-2 py-1.5 text-sm leading-tight text-muted-foreground transition-colors",
              "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
              "disabled:cursor-not-allowed disabled:opacity-60",
              index > 0 && "border-l border-input",
              selected
                ? ON[option.tone ?? "ok"]
                : "bg-background hover:bg-muted-background",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
