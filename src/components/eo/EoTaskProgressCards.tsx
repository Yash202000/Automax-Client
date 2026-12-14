import React from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Flag, Timer } from "lucide-react";
import { useLocalizedField } from "../../hooks/useLocalizedField";
import { flattenRecordValues } from "../../lib/eoFields";
import { eoPercentOf } from "../../lib/eoProgress";
import { EoStateBadge } from "./EoStateBadge";
import type { EoRecord, EoWorkflowState } from "../../types/eoRecord";

interface EoTaskProgressCardsProps {
  tasks: EoRecord[];
  stateMap: Map<string, EoWorkflowState>;
}

const isRejected = (
  task: EoRecord,
  stateMap: Map<string, EoWorkflowState>,
): boolean =>
  !!task.state_id && stateMap.get(task.state_id)?.code === "rejected";

const fmt = (v: number | null) =>
  v === null ? "-" : `${Math.round(v * 100) / 100}%`;

const Bar: React.FC<{
  label: string;
  value: number | null;
  tone: string;
}> = ({ label, value, tone }) => (
  <div>
    <div className="flex items-baseline justify-between mb-1">
      <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
        {label}
      </span>
      <span className="text-sm font-semibold tabular-nums text-slate-900 dark:text-white">
        {fmt(value)}
      </span>
    </div>
    <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-700/60 overflow-hidden">
      <div
        className={`h-full rounded-full transition-all ${tone}`}
        style={{ width: `${Math.min(100, Math.max(0, value ?? 0))}%` }}
      />
    </div>
  </div>
);

export const EoTaskProgressCards: React.FC<EoTaskProgressCardsProps> = ({
  tasks,
  stateMap,
}) => {
  const { t } = useTranslation();
  const localize = useLocalizedField();

  return (
    <ul className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {[...tasks]
        .sort(
          (a, b) =>
            Number(isRejected(a, stateMap)) - Number(isRejected(b, stateMap)),
        )
        .map((task) => {
          const rejected = isRejected(task, stateMap);
          const v = flattenRecordValues(task);
          const planned = eoPercentOf(v.planned_percent);
          const actual = eoPercentOf(v.completion_rate);
          const name =
            localize(task as unknown as Record<string, unknown>, "subject") ||
            task.subject_en ||
            task.subject_ar ||
            (typeof v.task_text === "string" ? v.task_text : "") ||
            task.reference;
          const stage = typeof v.milestone === "string" ? v.milestone : "";
          const days = eoPercentOf(v.time_standard_days);
          const gap =
            planned !== null && actual !== null ? actual - planned : null;
          const status = rejected
            ? {
                text: t(
                  "eo.taskProgress.rejected",
                  "Rejected with its plan — not counted in progress",
                ),
                cls: "bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300",
              }
            : actual !== null && actual >= 100
              ? {
                  text: t("eo.taskProgress.done", "Completed"),
                  cls: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300",
                }
              : actual === null || actual === 0
                ? {
                    text: t("eo.taskProgress.notStarted", "Not started"),
                    cls: "bg-slate-100 text-slate-700 dark:bg-slate-700/60 dark:text-slate-300",
                  }
                : gap !== null && gap < 0
                  ? {
                      text: t("eo.taskProgress.behind", {
                        n: fmt(-gap),
                        defaultValue: "Behind plan by {{n}}",
                      }),
                      cls: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300",
                    }
                  : {
                      text: t("eo.taskProgress.onTrack", "On track"),
                      cls: "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300",
                    };
          return (
            <li
              key={task.id}
              className={`rounded-xl border border-slate-200 dark:border-slate-700/60 bg-white dark:bg-slate-800/40 p-4 shadow-sm hover:shadow-md transition-shadow ${
                rejected ? "opacity-60" : ""
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <Link
                    to={`/eo/eo_task/${task.id}`}
                    className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline tabular-nums"
                  >
                    {task.reference || task.id.slice(0, 8)}
                  </Link>
                  <p className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-white break-words">
                    {name}
                  </p>
                </div>
                <EoStateBadge
                  state={
                    task.state_id ? stateMap.get(task.state_id) : undefined
                  }
                />
              </div>

              {(stage || days !== null) && (
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                  {stage && (
                    <span className="inline-flex items-center gap-1">
                      <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                      {t("eo.taskProgress.stage", {
                        name: stage,
                        defaultValue: "Stage: {{name}}",
                      })}
                    </span>
                  )}
                  {days !== null && (
                    <span className="inline-flex items-center gap-1">
                      <Timer className="w-3.5 h-3.5" aria-hidden="true" />
                      {t("eo.taskProgress.days", {
                        count: days,
                        defaultValue: "{{count}} day(s)",
                      })}
                    </span>
                  )}
                </div>
              )}

              <div className="mt-4 space-y-3">
                <Bar
                  label={t("eo.progress.planned", "Planned %")}
                  value={planned}
                  tone="bg-slate-400 dark:bg-slate-500"
                />
                <Bar
                  label={t("eo.progress.actual", "Actual %")}
                  value={actual}
                  tone={
                    actual !== null && actual >= 100
                      ? "bg-emerald-500"
                      : gap !== null && gap < 0
                        ? "bg-amber-500"
                        : "bg-blue-500"
                  }
                />
              </div>

              <div className="mt-3">
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${status.cls}`}
                >
                  {status.text}
                </span>
              </div>
            </li>
          );
        })}
    </ul>
  );
};

export default EoTaskProgressCards;
