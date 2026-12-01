import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { Search, ChevronLeft, ChevronRight } from "lucide-react";
import { useEoTrackerList } from "../../hooks/useEoTracker";
import { EoExecutionTracker } from "../../components/eo/EoExecutionTracker";

/**
 * /eo/executive-tracker — one list across every register: every Assignment
 * and Task the caller may see, sorted by due date. Backed by
 * GET /eo-records/tracker (AMAX-4709).
 */
export const EoExecutiveTrackerPage: React.FC = () => {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const limit = 25;

  const { data, isLoading, error, isFetching } = useEoTrackerList({
    page,
    limit,
    search: search.trim() || undefined,
  });

  const items = data?.data?.items ?? [];
  const total = data?.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / limit));

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            {t("eo.tracker.title", "Executive Tracker")}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {t(
              "eo.tracker.subtitle",
              "Every commitment under this office, sorted by due date.",
            )}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 px-3 py-2 text-sm">
          <span className="text-slate-500 dark:text-slate-400">
            {t("eo.tracker.count", "Count")}:
          </span>{" "}
          <span className="font-semibold text-slate-900 dark:text-white">
            {total}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder={t(
              "eo.tracker.searchPlaceholder",
              "Search by reference or subject…",
            )}
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      </div>

      <EoExecutionTracker rows={items} isLoading={isLoading} error={error} />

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
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1 || isFetching}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-4 h-4" />
              {t("common.previous", "Previous")}
            </button>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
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
