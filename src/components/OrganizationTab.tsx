import { useTranslation } from "react-i18next";

import { useArea } from "@/hooks/queries";

import { AreaView } from "./AreaView";
import { ConnectionNotice } from "./ConnectionNotice";
import { ErrorNotice } from "./ErrorNotice";
import Page from "./Page";
import { Spinner } from "./ui/basics";

/**
 * The "MTM survey" tab on a Care organization page. Care FE renders it inside
 * its own organization layout and passes the organization id as `contextId`.
 */
export default function OrganizationTab({ contextId }: { contextId: string }) {
  const { t } = useTranslation();
  const area = useArea(contextId);
  return (
    <Page>
      <div className="flex w-full max-w-2xl flex-col gap-4 py-2">
        <ConnectionNotice />
        {area.isLoading && <Spinner label={t("mtm__loading")} />}
        {area.error && (
          <ErrorNotice error={area.error} onRetry={() => area.refetch()} />
        )}
        {area.data && <AreaView area={area.data} />}
      </div>
    </Page>
  );
}
