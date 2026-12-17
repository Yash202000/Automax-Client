import React, { useMemo, useState } from "react";
import { EoTypeIcon } from "../../components/eo/EoTypeIcon";
import { LineChart } from "lucide-react";
import { useTranslation } from "react-i18next";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEoTrackerList } from "../../hooks/useEoTracker";
import { useDebounce } from "../../hooks/useDebounce";
import { EoExecutionTracker } from "../../components/eo/EoExecutionTracker";
import { EoTrackerFilters } from "../../components/eo/EoTrackerFilters";
import {
  hasEoTrackerFilters,
  isEoDueRangeInverted,
} from "../../lib/eoTrackerFilters";
import type { EoTrackerListFilter } from "../../types/eoTracker";

const PAGE_SIZE = 25;

/**
 * /eo/executive-tracker — one list across every register: every Assignment
 * and Task the caller may see, sorted by due date. Backed by
 * GET /eo-records/tracker (AMAX-4709).
 */
export const EoExecutiveTrackerPage: React.FC = () => {
  const { t } = useTranslation();
  const [filters, setFilters] = useState<EoTrackerListFilter>({
    page: 1,
    limit: PAGE_SIZE,
  });
  const page = filters.page ?? 1;
  const limit = filters.limit ?? PAGE_SIZE;
  const setPage = (next: number) => setFilters((f) => ({ ...f, page: next }));

  // The search box is debounced so typing does not fire a request per key;
  // every other filter applies at once. A backwards date range is dropped
  // rather than sent (the filter bar explains why).
  const debouncedSearch = useDebounce(filters.search ?? "", 300);
  const query = useMemo<EoTrackerListFilter>(() => {
    const inverted = isEoDueRangeInverted(filters);
    return {
      ...filters,
      search: debouncedSearch.trim() || undefined,
      due_from: inverted ? undefined : filters.due_from,
      due_to: inverted ? undefined : filters.due_to,
    };
  }, [filters, debouncedSearch]);

  const { data, isLoading, error, isFetching } = useEoTrackerList(query);

  const items = data?.data?.items ?? [];
  const total = data?.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / limit));

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <EoTypeIcon icon={LineChart} />
        <h1 className="text-xl font-semibold text-slate-900 dark:text-white">
          {t("eo.tracker.title", "Executive Tracker")}
        </h1>
        <span className="rounded-full bg-slate-200/70 px-2 py-0.5 text-xs font-medium tabular-nums text-slate-600 dark:bg-slate-700/60 dark:text-slate-300">
          {total}
        </span>
      </div>

      <EoTrackerFilters filters={filters} onChange={setFilters} />

      <EoExecutionTracker
        rows={items}
        isLoading={isLoading}
        error={error}
        emptyMessage={
          hasEoTrackerFilters(filters)
            ? t(
                "eo.tracker.filters.noMatch",
                "No commitments match these filters.",
              )
            : undefined
        }
      />

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-slate-600 dark:text-slate-300">
          <div>
            {t("eo.tracker.pageOf", {
              page,
              totalPages,
              defaultValue: `Page ${page} of ${totalPages}`,
            })}
            {isFetching && (
              <span className="ml-2 text-xs text-slate-400">
                {t("common.updating", "Updating…")}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage(Math.max(1, page - 1))}
              disabled={page <= 1 || isFetching}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-4 h-4" />
              {t("common.previous", "Previous")}
            </button>
            <button
              onClick={() => setPage(Math.min(totalPages, page + 1))}
              disabled={page >= totalPages || isFetching}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {t("common.next", "Next")}
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default EoExecutiveTrackerPage;
