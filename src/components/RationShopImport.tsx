import { type FormEvent, useId, useState } from "react";
import { useTranslation } from "react-i18next";

import { useImportRationShop } from "@/hooks/queries";
import { ApiError, readHouseholdProviderError } from "@/utils/api";

import { ErrorNotice } from "./ErrorNotice";
import { Card, Field, Notice, inputClass } from "./ui/basics";
import { Button } from "./ui/button";

export function RationShopImport({
  areaId,
  areaName,
}: {
  areaId: string;
  areaName: string;
}) {
  const { t } = useTranslation();
  const inputId = useId();
  const [shopCode, setShopCode] = useState("");
  const [invalid, setInvalid] = useState(false);
  const preview = useImportRationShop(areaId, true);
  const apply = useImportRationShop(areaId, false);
  const busy = preview.isPending || apply.isPending;
  const result = apply.data ?? preview.data;
  const error = apply.error ?? preview.error;
  const reviewedShopCode = preview.variables;

  function previewImport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || result) return;
    const trimmedCode = shopCode.trim();
    setInvalid(!trimmedCode);
    if (trimmedCode) preview.mutate(trimmedCode);
  }

  return (
    <Card className="py-3">
      <details>
        <summary className="min-h-9 cursor-pointer py-2 text-sm font-medium text-foreground focus-visible:outline-2 focus-visible:outline-ring">
          {t("mtm__ration_shop_import")}
        </summary>
        <div className="mt-2 flex flex-col gap-3">
          <p className="text-sm text-muted-foreground">
            {t("mtm__ration_shop_destination", { name: areaName })}
          </p>
          <form
            className="flex flex-col gap-3"
            onSubmit={previewImport}
            noValidate
          >
            <Field
              id={inputId}
              label={t("mtm__ration_shop_code")}
              error={invalid ? t("mtm__ration_shop_required") : null}
            >
              <input
                id={inputId}
                className={inputClass}
                value={shopCode}
                maxLength={64}
                autoComplete="off"
                required
                disabled={busy}
                aria-invalid={invalid}
                aria-describedby={invalid ? `${inputId}-error` : undefined}
                onChange={(event) => {
                  setShopCode(event.target.value);
                  setInvalid(false);
                  preview.reset();
                  apply.reset();
                }}
              />
            </Field>
            {!result && (
              <Button type="submit" variant="outline" disabled={busy}>
                {t(
                  preview.isPending
                    ? "mtm__ration_shop_previewing"
                    : "mtm__ration_shop_preview",
                )}
              </Button>
            )}
          </form>
          {result && (
            <Notice tone={apply.data ? "ok" : "neutral"}>
              <p>
                {t(
                  apply.data
                    ? "mtm__ration_shop_imported"
                    : "mtm__ration_shop_preview_result",
                  {
                    fetched: result.fetched,
                    created: result.created,
                    skipped: result.skipped,
                  },
                )}
              </p>
            </Notice>
          )}
          {error && (
            <ErrorNotice
              error={error}
              forbidden={error instanceof ApiError ? error.message : undefined}
              serverDetail={readHouseholdProviderError(error, "nhm")}
            />
          )}
          {preview.data &&
            reviewedShopCode &&
            preview.data.created > 0 &&
            !apply.data && (
              <Button disabled={busy} onClick={() => apply.mutate(reviewedShopCode)}>
                {t(
                  apply.isPending
                    ? "mtm__ration_shop_importing"
                    : "mtm__ration_shop_confirm",
                )}
              </Button>
            )}
        </div>
      </details>
    </Card>
  );
}
