import { useTranslation } from "react-i18next";

import type { VisitStatus } from "@/types";

import { Badge, type Tone } from "./ui/basics";

const TONE: Record<VisitStatus, Tone> = {
  verified: "ok",
  not_verified: "bad",
  not_visited: "neutral",
};

export function StatusBadge({ status }: { status: VisitStatus }) {
  const { t } = useTranslation();
  return <Badge tone={TONE[status]}>{t(`mtm__status_${status}`)}</Badge>;
}
