import React from "react";
import { useTranslation } from "react-i18next";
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
  <div className="min-w-[8rem]">
    {label && (
      <div className="mb-1 text-xs font-medium text-slate-500 dark:text-slate-400">
        {label}
      </div>
    )}
    <div className="flex items-center gap-2">
      <div className="h-1.5 flex-1 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
        <div
          className={`h-full rounded-full ${
            (value ?? 0) >= 100
              ? "bg-emerald-500"
              : "bg-blue-600 dark:bg-blue-500"
          }`}
          style={{ width: `${Math.min(100, Math.max(0, value ?? 0))}%` }}
        />
      </div>
      <span className="min-w-[2.75rem] text-sm tabular-nums ltr:text-right rtl:text-left text-slate-700 dark:text-slate-200">
        {value === null ? "-" : `${Math.round(value * 100) / 100}%`}
      </span>
    </div>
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
    <>
      <div className="min-w-[16rem] flex-1">
        <div
          className={`grid grid-cols-1 gap-x-8 gap-y-3 ${shown.length > 1 ? "sm:grid-cols-2 max-w-3xl" : "max-w-sm"}`}
        >
          {shown.map((l) => (
            <EoProgressMeter
              key={l.key}
              label={t(l.i18n, l.label)}
              value={eoPercentOf(values[l.key])}
            />
          ))}
        </div>
      </div>
      {stages.length > 0 && (
        <div className="basis-full">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
            {t("eo.progress.stages", "Stage %")}
          </p>
          <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-x-8 gap-y-3">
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
    </>
  );
};

export default EoProgressSummary;
