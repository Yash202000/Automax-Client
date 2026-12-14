import React from "react";
import { useTranslation } from "react-i18next";
import { GoalProgressBar } from "../goals/GoalProgressBar";
import { eoMilestoneNames } from "../../lib/eoAssignment";
import type { EoFieldDefinition } from "../../types/eoRecord";
import {
  EO_PROGRESS_LEVELS,
  EO_PROGRESS_TASK_LEVELS,
  eoPercentOf,
} from "../../lib/eoProgress";

interface EoProgressSummaryProps {
  typeKey: string | undefined;
  values: Record<string, unknown>;
  fields: EoFieldDefinition[];
}

export const EoProgressMeter: React.FC<{
  label?: string;
  value: number | null;
}> = ({ label, value }) => (
  <div className="min-w-[8rem] flex-1">
    <div className="flex items-baseline justify-between gap-3 mb-1">
      {label && (
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {label}
        </span>
      )}
      <span className="text-sm font-semibold tabular-nums text-slate-900 dark:text-white">
        {value === null ? "-" : `${Math.round(value * 100) / 100}%`}
      </span>
    </div>
    <GoalProgressBar progress={value ?? 0} size="sm" />
  </div>
);

export const EoProgressSummary: React.FC<EoProgressSummaryProps> = ({
  typeKey,
  values,
  fields,
}) => {
  const { t } = useTranslation();
  const isTask = typeKey === "eo_task";
  const levels = isTask
    ? EO_PROGRESS_TASK_LEVELS
    : typeKey
      ? EO_PROGRESS_LEVELS[typeKey]
      : undefined;
  if (!levels) return null;
  const shown = levels.filter((l) => fields.some((f) => f.key === l.key));
  if (shown.length === 0) return null;
  const stages =
    typeKey === "eo_execution_plan" ? eoMilestoneNames(values.milestones) : [];
  const stageProgress =
    values.milestone_progress && typeof values.milestone_progress === "object"
      ? (values.milestone_progress as Record<string, unknown>)
      : {};

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-700/60 bg-white dark:bg-slate-800/40 p-4 space-y-4">
      <div className="flex flex-wrap gap-6">
        {shown.map((l) => (
          <EoProgressMeter
            key={l.key}
            label={t(l.i18n, l.label)}
            value={eoPercentOf(values[l.key])}
          />
        ))}
      </div>
      {stages.length > 0 && (
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
            {t("eo.progress.stages", "Stage %")}
          </p>
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-3">
            {stages.map((name) => (
              <li key={name}>
                <EoProgressMeter
                  label={name}
                  value={eoPercentOf(stageProgress[name])}
                />
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="text-xs text-slate-500 dark:text-slate-400">
        {isTask
          ? t(
              "eo.progress.taskHint",
              "Actual % is typed on the task; every level above it is updated automatically.",
            )
          : t(
              "eo.progress.rolledUpHint",
              "Calculated by the system from the tasks' Actual %; it cannot be typed.",
            )}
      </p>
    </div>
  );
};

export default EoProgressSummary;
