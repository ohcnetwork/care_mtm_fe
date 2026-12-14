import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from "lucide-react";
import { useTranslation } from "react-i18next";

import { FrameFooter } from "./ui/care/frame";
import { Button } from "./ui/button";

/** Pages shown either side of the current one. */
const SPREAD = 2;

/**
 * Care FE's list pagination: first, previous, page numbers, next and last on
 * wide screens; previous and next at either end on a phone. Hidden when
 * everything fits on one page.
 */
export function Pagination({
  page,
  pageSize,
  total,
  onChange,
  summary,
}: {
  page: number;
  pageSize: number;
  total: number;
  onChange: (page: number) => void;
  /** Shown between previous and next on a phone. */
  summary?: React.ReactNode;
}) {
  const { t } = useTranslation();
  const last = Math.max(1, Math.ceil(total / pageSize));
  if (last <= 1) return null;

  const start = Math.max(1, Math.min(page - SPREAD, last - SPREAD * 2));
  const end = Math.min(last, start + SPREAD * 2);
  const pages = Array.from({ length: end - start + 1 }, (_, i) => start + i);

  const nav = (
    target: number,
    label: string,
    icon: React.ReactNode,
    className?: string,
  ) => (
    <Button
      variant="ghost"
      size="icon"
      className={className}
      aria-label={label}
      title={label}
      disabled={target < 1 || target > last || target === page}
      onClick={() => onChange(target)}
    >
      {icon}
    </Button>
  );

  return (
    <nav
      aria-label={t("mtm__pagination")}
      className="flex w-full items-center justify-between gap-1 sm:w-auto sm:justify-center"
    >
      {nav(
        1,
        t("mtm__page_first"),
        <ChevronsLeft aria-hidden="true" />,
        "hidden sm:inline-flex",
      )}
      {nav(
        page - 1,
        t("mtm__page_previous"),
        <ChevronLeft aria-hidden="true" />,
      )}
      {summary && <span className="sm:hidden">{summary}</span>}
      {pages.map((number) => (
        <Button
          key={number}
          variant={number === page ? "outline" : "ghost"}
          size="icon"
          className="hidden tabular-nums sm:inline-flex"
          aria-label={t("mtm__page_go", { page: number })}
          aria-current={number === page ? "page" : undefined}
          onClick={() => onChange(number)}
        >
          {number}
        </Button>
      ))}
      {nav(page + 1, t("mtm__page_next"), <ChevronRight aria-hidden="true" />)}
      {nav(
        last,
        t("mtm__page_last"),
        <ChevronsRight aria-hidden="true" />,
        "hidden sm:inline-flex",
      )}
    </nav>
  );
}

/**
 * A list's footer: how many rows are shown out of all of them, then the
 * pagination when there is more than one page.
 */
export function ListFooter({
  page,
  pageSize,
  total,
  shown,
  onChange,
}: {
  page: number;
  pageSize: number;
  total: number;
  /** Rows on this page. */
  shown: number;
  onChange: (page: number) => void;
}) {
  const { t } = useTranslation();
  if (shown === 0) return null;
  const from = (page - 1) * pageSize + 1;
  const count = (
    <span className="text-xs text-muted-foreground tabular-nums">
      {t("mtm__showing_range", { from, to: from + shown - 1, total })}
    </span>
  );
  const paged = total > pageSize;
  return (
    // On a phone the count sits between previous and next, or centred alone.
    <FrameFooter className="flex-row items-center justify-center sm:justify-between">
      <span className={paged ? "hidden sm:inline" : undefined}>{count}</span>
      <Pagination
        page={page}
        pageSize={pageSize}
        total={total}
        onChange={onChange}
        summary={count}
      />
    </FrameFooter>
  );
}
