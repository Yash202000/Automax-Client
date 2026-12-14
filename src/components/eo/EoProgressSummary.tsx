import React from "react";
import { useTranslation } from "react-i18next";
import { GoalProgressBar } from "../goals/GoalProgressBar";
import { useLocalizedField } from "../../hooks/useLocalizedField";
import { eoMilestoneNames } from "../../lib/eoAssignment";
import type { EoFieldDefinition } from "../../types/eoRecord";

interface EoProgressSummaryProps {
  typeKey: string | undefined;
  values: Record<string, unknown>;
  fields: EoFieldDefinition[];
}

const percentOf = (v: unknown): number | null => {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isNaN(n) ? null : n;
};

const LEVELS: Record<string, { key: string; label: string; i18n: string }[]> = {
  eo_directive: [
    {
      key: "completion_rate",
      label: "Overall %",
      i18n: "eo.progress.overall",
    },
  ],
  eo_assignment: [
    {
      key: "completion_rate",
      label: "Assignment %",
      i18n: "eo.progress.assignment",
    },
  ],
  eo_execution_plan: [
    { key: "progress_percent", label: "Plan %", i18n: "eo.progress.plan" },
  ],
  eo_task: [
    {
      key: "planned_percent",
      label: "Planned %",
      i18n: "eo.progress.planned",
    },
    { key: "completion_rate", label: "Actual %", i18n: "eo.progress.actual" },
  ],
};

const Meter: React.FC<{ label: string; value: number | null }> = ({
  label,
  value,
}) => (
  <div className="min-w-[10rem] flex-1">
    <div className="flex items-baseline justify-between gap-3 mb-1">
      <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
        {label}
      </span>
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
  const localize = useLocalizedField();
  const levels = typeKey ? LEVELS[typeKey] : undefined;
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
        {shown.map((l) => {
          const field = fields.find((f) => f.key === l.key);
          const label =
            typeKey === "eo_task" && field
              ? localize(
                  field as unknown as Record<string, unknown>,
                  "label",
                ) || t(l.i18n, l.label)
              : t(l.i18n, l.label);
          return (
            <Meter key={l.key} label={label} value={percentOf(values[l.key])} />
          );
        })}
      </div>
      {stages.length > 0 && (
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
            {t("eo.progress.stages", "Stage %")}
          </p>
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-3">
            {stages.map((name) => (
              <li key={name}>
                <Meter label={name} value={percentOf(stageProgress[name])} />
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="text-xs text-slate-500 dark:text-slate-400">
        {typeKey === "eo_task"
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
