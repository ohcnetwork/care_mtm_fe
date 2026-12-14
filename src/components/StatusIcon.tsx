import { Badge, BadgeAlert, BadgeCheck } from "lucide-react";
import { useTranslation } from "react-i18next";

import { cn } from "@/lib/utils";
import type { VisitStatus } from "@/types";

const ICONS = {
  verified: { Icon: BadgeCheck, className: "fill-ok-surface text-ok-text" },
  not_verified: {
    Icon: BadgeAlert,
    className: "fill-warn-surface text-warn-text",
  },
  not_visited: {
    Icon: Badge,
    className: "fill-muted-background text-soft-foreground",
  },
} as const;

/** The visit status as a light badge icon, labelled for screen readers. */
export function StatusIcon({
  status,
  className,
}: {
  status: VisitStatus;
  className?: string;
}) {
  const { t } = useTranslation();
  const { Icon, className: tone } = ICONS[status];
  const label = t(`mtm__status_${status}`);
  return (
    <span role="img" aria-label={label} title={label} className="inline-flex">
      <Icon
        aria-hidden="true"
        strokeWidth={1.75}
        className={cn("size-5 shrink-0", tone, className)}
      />
    </span>
  );
}
