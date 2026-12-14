export const EO_PROGRESS_LEVELS: Record<
  string,
  { key: string; label: string; i18n: string }[]
> = {
  eo_directive: [
    { key: "completion_rate", label: "Overall %", i18n: "eo.progress.overall" },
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
};

export const EO_PROGRESS_TASK_LEVELS = [
  { key: "planned_percent", label: "Planned %", i18n: "eo.progress.planned" },
  { key: "completion_rate", label: "Actual %", i18n: "eo.progress.actual" },
];

const EO_PROGRESS_KEY: Record<string, string> = {
  eo_directive: "completion_rate",
  eo_assignment: "completion_rate",
  eo_execution_plan: "progress_percent",
  eo_task: "completion_rate",
};

export const eoPercentOf = (v: unknown): number | null => {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isNaN(n) ? null : n;
};

export const eoProgressOf = (
  typeKey: string | undefined,
  values: Record<string, unknown>,
): number | null => {
  const key = typeKey ? EO_PROGRESS_KEY[typeKey] : undefined;
  return key ? eoPercentOf(values[key]) : null;
};
