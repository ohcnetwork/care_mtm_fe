import { cn } from "@/lib/utils";

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
}

/**
 * Care FE's default tabs list as a toggle group: a grey track with the
 * selected option raised in white. With `allowClear`, pressing the selected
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
      className="grid auto-cols-fr grid-flow-col gap-0.5 rounded-lg bg-strong-background/60 p-0.5 ring ring-border"
    >
      {options.map((option) => {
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
              "min-h-11 rounded-md border border-transparent px-2 py-1 text-sm leading-tight font-semibold transition-all",
              "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
              "disabled:cursor-not-allowed disabled:opacity-60",
              selected
                ? "border-border bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
