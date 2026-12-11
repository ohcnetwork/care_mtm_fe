import { useTranslation } from "react-i18next";

import { ApiError, isForbidden, isNotFound, isOffline } from "@/utils/api";

import { Notice } from "./ui/basics";
import { Button } from "./ui/button";

/** Turns a failed request into a plain message, with a retry when it helps. */
export function ErrorNotice({
  error,
  onRetry,
  forbidden,
  serverDetail,
}: {
  error: unknown;
  onRetry?: () => void;
  /** Message for a 403, where the default is too general. */
  forbidden?: string;
  /** A safe diagnostic from a server error with a recognized response shape. */
  serverDetail?: string;
}) {
  const { t } = useTranslation();
  let message: string;
  let canRetry = !!onRetry;
  if (isOffline(error)) {
    message = t("mtm__error_offline");
  } else if (isForbidden(error)) {
    message = forbidden ?? t("mtm__error_forbidden");
    canRetry = false;
  } else if (isNotFound(error)) {
    message = t("mtm__error_not_found");
    canRetry = false;
  } else if (error instanceof ApiError && error.status === 401) {
    message = t("mtm__error_signed_out");
    canRetry = false;
  } else if (error instanceof ApiError && error.status < 500) {
    message = error.message;
    canRetry = false;
  } else {
    message = serverDetail ?? t("mtm__error_server");
  }
  return (
    <Notice tone="bad">
      <p>{message}</p>
      {canRetry && (
        <Button variant="outline" size="sm" className="mt-2" onClick={onRetry}>
          {t("mtm__retry")}
        </Button>
      )}
    </Notice>
  );
}
