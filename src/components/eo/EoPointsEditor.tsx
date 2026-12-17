import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { Plus, Trash2 } from "lucide-react";

const pointsOf = (value: unknown): string[] =>
  typeof value === "string"
    ? value
        .split("\n")
        .map((line) => line.trim())
        .filter((line) => line !== "")
    : [];

const inputClasses =
  "w-full px-3 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))] transition-all disabled:opacity-60";

interface EoPointsEditorProps {
  label: string;
  required?: boolean;
  value: unknown;
  // eslint-disable-next-line no-unused-vars
  onChange: (value: string) => void;
  error?: string;
  disabled?: boolean;
}

export const EoPointsEditor: React.FC<EoPointsEditorProps> = ({
  label,
  required,
  value,
  onChange,
  error,
  disabled = false,
}) => {
  const { t } = useTranslation();
  const [rows, setRows] = useState<string[]>(() => {
    const points = pointsOf(value);
    return points.length ? points : [""];
  });

  const commit = (next: string[]) => {
    setRows(next);
    onChange(
      next
        .map((r) => r.trim())
        .filter((r) => r !== "")
        .join("\n"),
    );
  };
  const update = (index: number, text: string) => {
    const lines = text.split(/\r?\n/);
    commit([...rows.slice(0, index), ...lines, ...rows.slice(index + 1)]);
  };
  const remove = (index: number) => {
    const next = rows.filter((_, i) => i !== index);
    commit(next.length ? next : [""]);
  };

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-700/60 bg-white dark:bg-slate-800/80 shadow-xs p-4 lg:p-5 space-y-3">
      <div className="flex flex-wrap items-baseline gap-2">
        <h3 className="text-sm font-semibold text-[hsl(var(--foreground))]">
          {label}
          {required && <span className="text-red-500 ms-0.5">*</span>}
        </h3>
        <p className="text-sm text-[hsl(var(--muted-foreground))]">
          {t("eo.plan.points.hint", "Add one row per point.")}
        </p>
      </div>

      <div
        className={`rounded-lg border ${error ? "border-red-400" : "border-[hsl(var(--border))]"}`}
      >
        <table className="w-full text-sm">
          <tbody>
            {rows.map((row, i) => (
              <tr
                key={i}
                className="border-t first:border-t-0 border-[hsl(var(--border))]"
              >
                <td className="w-10 ps-3 py-2 text-slate-500 dark:text-slate-400 tabular-nums">
                  {i + 1}
                </td>
                <td className="px-3 py-2">
                  <input
                    type="text"
                    value={row}
                    disabled={disabled}
                    aria-label={`${label} ${i + 1}`}
                    onChange={(e) => update(i, e.target.value)}
                    onPaste={(e) => {
                      const text = e.clipboardData.getData("text").trim();
                      if (!text.includes("\n")) return;
                      e.preventDefault();
                      const { selectionStart, selectionEnd } = e.currentTarget;
                      update(
                        i,
                        row.slice(0, selectionStart ?? row.length) +
                          text +
                          row.slice(selectionEnd ?? row.length),
                      );
                    }}
                    className={inputClasses}
                  />
                </td>
                <td className="w-12 px-2 py-2 text-center">
                  <button
                    type="button"
                    onClick={() => remove(i)}
                    disabled={disabled}
                    title={t("eo.plan.points.remove", "Remove point")}
                    aria-label={t("eo.plan.points.remove", "Remove point")}
                    className="p-2 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 disabled:opacity-50"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
            <tr className="border-t border-[hsl(var(--border))]">
              <td colSpan={3} className="px-3 py-2">
                <button
                  type="button"
                  onClick={() => setRows([...rows, ""])}
                  disabled={disabled}
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400 disabled:opacity-50"
                >
                  <Plus className="w-4 h-4" />
                  {t("eo.plan.points.add", "Add point")}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      {error && (
        <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
      )}
    </div>
  );
};

export const EoPointsList: React.FC<{ value: unknown }> = ({ value }) => (
  <ul className="list-disc ps-5 space-y-1 text-sm text-[hsl(var(--foreground))] marker:text-slate-400">
    {pointsOf(value).map((point, i) => (
      <li key={i} className="break-words">
        {point}
      </li>
    ))}
  </ul>
);

export default EoPointsEditor;
