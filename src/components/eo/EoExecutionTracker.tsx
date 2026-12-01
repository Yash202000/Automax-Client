import React from "react";
import { useTranslation } from "react-i18next";
import type { EoTrackerRow, EoTrackerStatus } from "../../lib/eoTracker";

/**
 * The execution tracker: stages, dates and who is responsible, in one table.
 *
 * Presentational and data-source agnostic ON PURPOSE. The tracker is shown in
 * more than one place — the Executive Tracker page lists every commitment,
 * while a single Directive or Execution Plan shows only its own — so the rows
 * are passed in and this component never fetches. Give it `rows` from
 * whichever query the caller already runs.
 *
 * Status is NOT derived here either. "Overdue" is a decision about a due date
 * and the record's state that belongs to the caller (or, in time, the server);
 * computing it from `dueDate < today` inside a presentational component would
 * mark a finished item overdue and hide the real rule. Callers that have no
 * rule yet can use `deriveTrackerStatus` below, which states its assumption.
 */

interface EoExecutionTrackerProps {
  rows: EoTrackerRow[];
  title?: string;
  description?: string;
  /** Hides the heading block when the caller supplies its own. */
  showHeader?: boolean;
  /** Shown in place of the table when `rows` is empty. */
  emptyMessage?: string;
  className?: string;
}

const STATUS_CLASSES: Record<EoTrackerStatus, string> = {
  not_started:
    "bg-slate-100 text-slate-600 dark:bg-slate-700/60 dark:text-slate-300",
  in_progress: "bg-blue-500/10 text-blue-700 dark:text-blue-300",
  done: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  overdue:
    "bg-amber-500/20 text-amber-800 dark:bg-amber-400/15 dark:text-amber-300",
};

export const EoExecutionTracker: React.FC<EoExecutionTrackerProps> = ({
  rows,
  title,
  description,
  showHeader = true,
  emptyMessage,
  className = "",
}) => {
  const { t, i18n } = useTranslation();

  const statusLabel: Record<EoTrackerStatus, string> = {
    not_started: t("eo.tracker.status.notStarted", "Not started"),
    in_progress: t("eo.tracker.status.inProgress", "In progress"),
    done: t("eo.tracker.status.done", "Done"),
    overdue: t("eo.tracker.status.overdue", "Overdue"),
  };

  const headerCell =
    "px-6 py-3 ltr:text-left rtl:text-right text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider";
  const bodyCell = "px-6 py-4 text-sm text-slate-700 dark:text-slate-200";
  const dash = "—";

  const formatDate = (v?: string | Date | null) => {
    if (!v) return dash;
    const d = v instanceof Date ? v : new Date(v);
    if (Number.isNaN(d.getTime())) return dash;
    return d.toLocaleDateString(i18n.language, {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  return (
    <section className={className}>
      {showHeader && (
        <div className="mb-5">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            {title ?? t("eo.tracker.title", "Execution tracker")}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-3xl leading-relaxed">
            {description ??
              t(
                "eo.tracker.description",
                "Stages, dates and who is responsible. Commitments from Media Appearances, Official Visits and Committees show in the same tracker.",
              )}
          </p>
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        {rows.length === 0 ? (
          <p className="px-6 py-12 text-center text-sm text-slate-500 dark:text-slate-400">
            {emptyMessage ??
              t("eo.tracker.noItems", "Nothing is being tracked yet.")}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800">
                  <th className={headerCell}>{t("eo.tracker.item", "Item")}</th>
                  <th className={headerCell}>
                    {t("eo.tracker.comesFrom", "Comes from")}
                  </th>
                  <th className={headerCell}>
                    {t("eo.tracker.responsible", "Responsible")}
                  </th>
                  <th className={headerCell}>
                    {t("eo.tracker.dueDate", "Due date")}
                  </th>
                  <th className={headerCell}>
                    {t("eo.tracker.status.label", "Status")}
                  </th>
                  <th className={headerCell}>{t("eo.tracker.done", "Done")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {rows.map((row) => (
                  <tr
                    key={row.id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                  >
                    <td className={`${bodyCell} font-medium`}>{row.item}</td>
                    <td className={bodyCell}>
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-700 dark:bg-slate-700/60 dark:text-slate-200 whitespace-nowrap">
                        {row.comesFrom}
                      </span>
                    </td>
                    <td className={bodyCell}>{row.responsible || dash}</td>
                    <td className={`${bodyCell} whitespace-nowrap`}>
                      {formatDate(row.dueDate)}
                    </td>
                    <td className={bodyCell}>
                      <span
                        data-status={row.status}
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap ${STATUS_CLASSES[row.status]}`}
                      >
                        {statusLabel[row.status]}
                      </span>
                    </td>
                    <td className={bodyCell}>
                      {row.done === undefined
                        ? dash
                        : `${Math.round(row.done)}%`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
};

export default EoExecutionTracker;
