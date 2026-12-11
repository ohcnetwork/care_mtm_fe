import { useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";

import { Notice } from "./ui/basics";

function subscribe(notify: () => void) {
  window.addEventListener("online", notify);
  window.addEventListener("offline", notify);
  return () => {
    window.removeEventListener("online", notify);
    window.removeEventListener("offline", notify);
  };
}

const readConnection = () => navigator.onLine;
const readServerConnection = () => true;

export function ConnectionNotice() {
  const { t } = useTranslation();
  const online = useSyncExternalStore(
    subscribe,
    readConnection,
    readServerConnection,
  );
  return online ? null : (
    <Notice tone="warn">{t("mtm__survey_offline")}</Notice>
  );
}
