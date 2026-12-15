import React from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useLocalizedField } from "../../hooks/useLocalizedField";
import { flattenRecordValues } from "../../lib/eoFields";
import { eoPercentOf } from "../../lib/eoProgress";
import { EoProgressMeter } from "./EoProgressSummary";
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

const headerCell =
  "px-4 py-2.5 whitespace-nowrap ltr:text-left rtl:text-right text-xs font-medium text-slate-500 dark:text-slate-400";

export const EoTaskProgressCards: React.FC<EoTaskProgressCardsProps> = ({
  tasks,
  stateMap,
}) => {
  const { t } = useTranslation();
  const localize = useLocalizedField();

  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead>
          <tr className="bg-slate-50 dark:bg-slate-800">
            <th className={headerCell}>
              {t("eo.table.reference", "Reference")}
            </th>
            <th className={headerCell}>{t("eo.table.taskName", "Task")}</th>
            <th className={headerCell}>{t("eo.table.state", "State")}</th>
            <th className={headerCell}>
              {t("eo.progress.planned", "Planned %")}
            </th>
            <th className={headerCell}>
              {t("eo.progress.actual", "Actual %")}
            </th>
            <th className={headerCell}>{t("eo.table.progress", "Progress")}</th>
          </tr>
        </thead>
        <tbody>
          {[...tasks]
            .sort(
              (a, b) =>
                Number(isRejected(a, stateMap)) -
                Number(isRejected(b, stateMap)),
            )
            .map((task) => {
              const rejected = isRejected(task, stateMap);
              const v = flattenRecordValues(task);
              const planned = eoPercentOf(v.planned_percent);
              const actual = eoPercentOf(v.completion_rate);
              const name =
                localize(
                  task as unknown as Record<string, unknown>,
                  "subject",
                ) ||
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
                    cls: "text-rose-700 dark:text-rose-400",
                  }
                : actual !== null && actual >= 100
                  ? {
                      text: t("eo.taskProgress.done", "Completed"),
                      cls: "text-emerald-700 dark:text-emerald-400",
                    }
                  : actual === null || actual === 0
                    ? {
                        text: t("eo.taskProgress.notStarted", "Not started"),
                        cls: "text-slate-600 dark:text-slate-400",
                      }
                    : gap !== null && gap < 0
                      ? {
                          text: t("eo.taskProgress.behind", {
                            n: fmt(-gap),
                            defaultValue: "Behind plan by {{n}}",
                          }),
                          cls: "text-amber-700 dark:text-amber-400",
                        }
                      : {
                          text: t("eo.taskProgress.onTrack", "On track"),
                          cls: "text-slate-700 dark:text-slate-300",
                        };
              return (
                <tr
                  key={task.id}
                  className={`border-b border-slate-100 dark:border-slate-700/30 ${rejected ? "opacity-60" : ""}`}
                >
                  <td className="px-4 py-2.5 whitespace-nowrap">
                    <Link
                      to={`/eo/eo_task/${task.id}`}
                      className="text-sm font-semibold text-blue-600 dark:text-blue-400 hover:underline tabular-nums"
                    >
                      {task.reference || task.id.slice(0, 8)}
                    </Link>
                  </td>
                  <td className="px-4 py-2.5 min-w-[14rem]">
                    <div className="text-sm text-slate-900 dark:text-white break-words">
                      {name}
                    </div>
                    {(stage || days !== null) && (
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {[
                          stage &&
                            t("eo.taskProgress.stage", {
                              name: stage,
                              defaultValue: "Stage: {{name}}",
                            }),
                          days !== null &&
                            t("eo.taskProgress.days", {
                              count: days,
                              defaultValue: "{{count}} day(s)",
                            }),
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-2.5">
                    <EoStateBadge
                      state={
                        task.state_id ? stateMap.get(task.state_id) : undefined
                      }
                    />
                  </td>
                  <td className="px-4 py-2.5 min-w-[9rem]">
                    <EoProgressMeter value={planned} />
                  </td>
                  <td className="px-4 py-2.5 min-w-[9rem]">
                    <EoProgressMeter value={actual} />
                  </td>
                  <td className={`px-4 py-2.5 text-sm ${status.cls}`}>
                    {status.text}
                  </td>
                </tr>
              );
            })}
        </tbody>
      </table>
    </div>
  );
};

export default EoTaskProgressCards;
