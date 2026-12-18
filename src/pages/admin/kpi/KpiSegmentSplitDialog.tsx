import React, { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Loader2, Plus, Trash2, AlertTriangle } from "lucide-react";
import { Modal } from "../../../components/ui/Modal";
// PARTIAL-QUARTER
import { usePartialText } from "./kpiSegmentPartial";
// SEG-PERIOD (was monthName, quarterMonths from ./kpiSegmentMonth, SEG-MONTH)
import {
  allowedPeriodTypes,
  currentPeriod,
  periodCodesOf,
  periodLabel, // SEG-REASON-PERIOD
  periodName,
  periodTypeOf,
  type SegPeriodType,
} from "./kpiSegmentPeriod";
import { Button } from "../../../components/ui/Button";
import {
  useKpiMetrics,
  useKpiSegmentSplit,
  useSaveKpiSegmentSplit,
} from "../../../hooks/useKpi";
import type {
  KPIType,
  KpiSegmentGroup,
  KpiSegmentSplitKey,
} from "../../../types/kpi";

// Add / Edit Segment dialog (KPI Segmentation CR §1.5). Edits the whole
// split of one KPI + metric + quarter + dimension: the metric Actual is shown
// read-only, the status line updates as the user types, and Save is enabled
// only when the segments total at most the Actual (SEG-EXACT; before it was
// "not more than the Actual, unless the change lowers the total").

const EPS = 1e-6;
const round = (v: number) => Math.round(v * 1e6) / 1e6;

export interface KpiCardOption {
  id: string;
  code: string;
  type: string;
  label: string;
  frequency?: string; // SEG-PERIOD: the KPI's reporting frequency
}

interface Row {
  key: string;
  id?: string;
  version?: number;
  // Kept from the saved segment and sent back, so a save never clears it.
  department_id?: string | null;
  segment_name: string;
  zone: string;
  actual: string;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  // Set when editing an existing split: its key is then fixed.
  editKey?: KpiSegmentSplitKey;
  cards: KpiCardOption[];
  dimensions: { id: string; name_en: string; name_ar?: string }[];
}

let rowSeq = 0;
const newRow = (): Row => ({
  key: `new-${++rowSeq}`,
  segment_name: "",
  zone: "",
  actual: "",
});

export const KpiSegmentSplitDialog: React.FC<Props> = ({
  isOpen,
  onClose,
  editKey,
  cards,
  dimensions,
}) => {
  const { t, i18n } = useTranslation();
  const isAr = i18n.language?.startsWith("ar");
  const defaultDimension =
    dimensions.find((d) => d.name_en.toLowerCase() === "department")?.name_en ??
    dimensions[0]?.name_en ??
    "Department";

  const [kpiCode, setKpiCode] = useState("");
  const [kpiType, setKpiType] = useState<KPIType>("strategic");
  const [metricId, setMetricId] = useState("");
  const [year, setYear] = useState(new Date().getFullYear());
  // SEG-PERIOD: period type + period code (was quarter + optional month).
  const [periodType, setPeriodType] = useState<SegPeriodType>("quarter");
  const [period, setPeriod] = useState(currentPeriod("quarter"));
  const [dimension, setDimension] = useState(defaultDimension);
  const [rows, setRows] = useState<Row[]>([newRow()]);
  const loadedFor = useRef<string>("");

  // Reset whenever the dialog opens.
  useEffect(() => {
    if (!isOpen) return;
    loadedFor.current = "";
    if (editKey) {
      setKpiCode(editKey.kpi_code);
      setKpiType(editKey.kpi_type);
      setMetricId(editKey.metric_id);
      setYear(editKey.year);
      setPeriodType(periodTypeOf(editKey.period_code) || "quarter"); // SEG-PERIOD
      setPeriod(editKey.period_code);
      setDimension(editKey.dimension_name);
    } else {
      setKpiCode("");
      setMetricId("");
      setDimension(defaultDimension);
    }
    setRows([newRow()]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, editKey]);

  const card = cards.find((c) => c.code === kpiCode && c.type === kpiType);
  const { data: metrics, isLoading: metricsLoading } = useKpiMetrics(
    card ? kpiType : "",
    card?.id ?? "",
  );

  // SEG-PERIOD: the metric is segmented by its own period or a longer one.
  // Its frequency (a metric with none inherits the KPI's) decides which.
  const metric = (metrics ?? []).find((m) => m.id === metricId);
  const frequency = metric?.reporting_frequency || card?.frequency || "";
  const allowed = allowedPeriodTypes(frequency);
  useEffect(() => {
    if (editKey || !metricId || allowed.length === 0) return;
    if (!allowed.includes(periodType)) {
      setPeriodType(allowed[0]);
      setPeriod(currentPeriod(allowed[0]));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [metricId, frequency, editKey]);

  const key: KpiSegmentSplitKey | undefined =
    kpiCode &&
    metricId &&
    year &&
    period &&
    (!!editKey || allowed.includes(periodType)) &&
    dimension
      ? {
          kpi_code: kpiCode,
          kpi_type: kpiType,
          metric_id: metricId,
          year,
          period_code: period, // SEG-PERIOD
          dimension_name: dimension,
        }
      : undefined;
  const keyString = key ? JSON.stringify(key) : "";
  const { data: split, isFetching: splitLoading } = useKpiSegmentSplit(
    isOpen ? key : undefined,
  );
  const save = useSaveKpiSegmentSplit();

  // Load the split's saved segments into the rows once per key — only from a
  // finished fetch, never from a stale cache entry (a segment deleted on the
  // page since would come back and fail the save).
  useEffect(() => {
    if (!split || splitLoading || !keyString || loadedFor.current === keyString)
      return;
    loadedFor.current = keyString;
    setRows(
      split.segments.length
        ? split.segments.map((s) => ({
            key: s.id,
            id: s.id,
            version: s.version,
            department_id: s.department_id ?? null,
            segment_name: s.segment_name,
            zone: s.zone ?? "",
            actual: String(s.actual),
          }))
        : [newRow()],
    );
  }, [split, splitLoading, keyString]);

  const view = useMemo(() => evaluate(rows, split ?? undefined), [rows, split]);

  const updateRow = (k: string, patch: Partial<Row>) =>
    setRows((rs) => rs.map((r) => (r.key === k ? { ...r, ...patch } : r)));

  const handleSave = async () => {
    if (!key || !view.canSave) return;
    try {
      await save.mutateAsync({
        ...key,
        segments: view.filled.map((r) => ({
          id: r.id,
          version: r.version,
          ...(r.id ? { department_id: r.department_id ?? "" } : {}),
          segment_name: r.segment_name.trim(),
          zone: r.zone.trim() || undefined,
          actual: Number(r.actual),
        })),
      });
      onClose();
    } catch {
      // The error toast is shown by the mutation; keep the dialog open.
    }
  };

  const precision = split?.decimal_precision ?? 0;
  const fmt = (v: number) =>
    v.toLocaleString(undefined, {
      maximumFractionDigits: Math.max(precision, 2),
    });
  const actual = split?.actual.actual ?? null;
  const reason =
    split && !split.actual.available ? split.actual.reason : undefined;
  // PARTIAL-QUARTER: note shown when the Actual covers only some months.
  const partialText = usePartialText(split?.actual);

  const inputCls =
    "w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white disabled:bg-slate-100 dark:disabled:bg-slate-700/50 disabled:text-slate-500";
  const labelCls =
    "block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1";

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="2xl">
      <div className="p-6 space-y-4">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
          {editKey
            ? t("kpi.segmentation.editSplit")
            : t("kpi.segmentation.addSegment")}
        </h2>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>{t("kpi.segmentation.kpi")}</label>
            <select
              value={kpiCode ? `${kpiType}|${kpiCode}` : ""}
              disabled={!!editKey}
              onChange={(e) => {
                const [type, ...code] = e.target.value.split("|");
                setKpiType((type || "strategic") as KPIType);
                setKpiCode(code.join("|"));
                setMetricId("");
              }}
              className={inputCls}
            >
              <option value="">-- {t("kpi.segmentation.selectKpi")} --</option>
              {cards.map((c) => (
                <option
                  key={`${c.type}|${c.code}`}
                  value={`${c.type}|${c.code}`}
                >
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>{t("kpi.segmentation.metric")}</label>
            <select
              value={metricId}
              disabled={!!editKey || !card}
              onChange={(e) => setMetricId(e.target.value)}
              className={inputCls}
            >
              <option value="">
                {metricsLoading
                  ? "…"
                  : `-- ${t("kpi.segmentation.selectMetric")} --`}
              </option>
              {(metrics ?? []).map((m) => (
                <option key={m.id} value={m.id}>
                  {m.metric_code ? `${m.metric_code} — ${m.name}` : m.name}
                  {m.reporting_frequency ? ` (${m.reporting_frequency})` : ""}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>{t("kpi.segmentation.year")}</label>
            <input
              type="number"
              value={year}
              disabled={!!editKey}
              onChange={(e) => setYear(Number(e.target.value))}
              className={inputCls}
            />
          </div>
          {/* SEG-PERIOD: period type (the metric's own period or longer) and
              the period — replaces Quarter + optional Month (SEG-MONTH) */}
          <div>
            <label className={labelCls}>
              {t("kpi.segmentation.periodType")}
            </label>
            <select
              value={periodType}
              disabled={!!editKey || allowed.length === 0}
              onChange={(e) => {
                const type = e.target.value as SegPeriodType;
                setPeriodType(type);
                setPeriod(currentPeriod(type));
              }}
              className={inputCls}
            >
              {(allowed.length ? allowed : [periodType]).map((pt) => (
                <option key={pt} value={pt}>
                  {t(`kpi.segmentation.periodTypes.${pt}`)}
                </option>
              ))}
            </select>
            {metricId && (
              <p className="mt-1 text-xs text-slate-500">
                {allowed.length
                  ? t("kpi.segmentation.periodTypeHint")
                  : t("kpi.segmentation.noPeriodTypes")}
              </p>
            )}
          </div>
          <div>
            <label className={labelCls}>
              {t("kpi.segmentation.periodPick")}
            </label>
            <select
              value={period}
              disabled={!!editKey || periodType === "year"}
              onChange={(e) => setPeriod(e.target.value)}
              className={inputCls}
            >
              {periodCodesOf(periodType).map((c) => (
                <option key={c} value={c}>
                  {periodName(c, i18n.language, t("kpi.segmentation.fullYear"))}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>
              {t("kpi.segmentation.dimension")}
            </label>
            <select
              value={dimension}
              disabled={!!editKey}
              onChange={(e) => setDimension(e.target.value)}
              className={inputCls}
            >
              {!dimensions.some((d) => d.name_en === dimension) && (
                <option value={dimension}>{dimension}</option>
              )}
              {dimensions.map((d) => (
                <option key={d.id} value={d.name_en}>
                  {isAr && d.name_ar ? d.name_ar : d.name_en}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>
              {t("kpi.segmentation.actualToDivide")}
            </label>
            <div className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-700/50 text-slate-900 dark:text-white tabular-nums min-h-[38px] flex items-center gap-2">
              {splitLoading ? (
                <Loader2 className="w-4 h-4 animate-spin text-slate-400" />
              ) : actual !== null ? (
                <>
                  {fmt(actual)}
                  {split?.unit ? (
                    <span className="text-xs text-slate-500">{split.unit}</span>
                  ) : null}
                </>
              ) : (
                <span className="text-slate-400">—</span>
              )}
            </div>
          </div>
        </div>

        {reason && (
          <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 dark:border-amber-700 dark:bg-amber-900/20 px-3 py-2 text-sm text-amber-800 dark:text-amber-300">
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
            {t(`kpi.segmentation.reason.${reason}`, {
              approved: split?.actual.approved_periods,
              required: split?.actual.required_periods,
              // SEG-REASON-PERIOD: the chosen period, e.g. "Mar 2026" (the
              // no_actual text said "this quarter" for every period type).
              period: periodLabel(period, year, i18n.language),
            })}
          </div>
        )}

        {/* PARTIAL-QUARTER */}
        {partialText && (
          <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 dark:border-amber-700 dark:bg-amber-900/20 px-3 py-2 text-sm text-amber-800 dark:text-amber-300">
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
            {partialText}
          </div>
        )}

        {key && split && (
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-white mb-2">
              {t("kpi.segmentation.segments")}
            </p>
            <div className="grid grid-cols-[1fr_1fr_8rem_2rem] gap-2 text-xs text-slate-500 mb-1">
              <span>{t("kpi.segmentation.segment")}</span>
              <span>{t("kpi.segmentation.zoneOptional")}</span>
              <span className="text-end">{t("kpi.segmentation.actual")}</span>
              <span />
            </div>
            <div className="space-y-2">
              {rows.map((r) => (
                <div
                  key={r.key}
                  className="grid grid-cols-[1fr_1fr_8rem_2rem] gap-2 items-center"
                >
                  <input
                    value={r.segment_name}
                    onChange={(e) =>
                      updateRow(r.key, { segment_name: e.target.value })
                    }
                    placeholder={t("kpi.segmentation.segmentPlaceholder")}
                    maxLength={255}
                    className={inputCls}
                  />
                  <input
                    value={r.zone}
                    onChange={(e) => updateRow(r.key, { zone: e.target.value })}
                    placeholder={t("kpi.segmentation.zonePlaceholder")}
                    maxLength={100}
                    className={inputCls}
                  />
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={r.actual}
                    onChange={(e) =>
                      updateRow(r.key, { actual: e.target.value })
                    }
                    className={`${inputCls} text-end tabular-nums`}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setRows((rs) => rs.filter((x) => x.key !== r.key))
                    }
                    className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20"
                    title={t("kpi.segmentation.removeRow")}
                    aria-label={t("kpi.segmentation.removeRow")}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
              {rows.length === 0 && (
                <p className="text-sm text-slate-500">
                  {t("kpi.segmentation.noRows")}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setRows((rs) => [...rs, newRow()])}
              className="mt-2 inline-flex items-center gap-1 text-sm text-blue-600 dark:text-blue-400 hover:underline"
            >
              <Plus className="w-4 h-4" />
              {t("kpi.segmentation.addRow")}
            </button>

            {/* Status line */}
            <div className="mt-4 rounded-lg bg-slate-50 dark:bg-slate-900/40 px-3 py-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-700 dark:text-slate-300 tabular-nums">
                  {actual !== null
                    ? t("kpi.segmentation.allocatedOf", {
                        allocated: fmt(view.total),
                        actual: fmt(actual),
                      })
                    : fmt(view.total)}
                </span>
                {actual !== null && (
                  <span
                    role="status"
                    className={`font-medium ${
                      view.status === "over"
                        ? "text-red-600 dark:text-red-400"
                        : view.status === "full"
                          ? "text-green-600 dark:text-green-400"
                          : "text-slate-600 dark:text-slate-300"
                    }`}
                  >
                    {view.status === "over"
                      ? t("kpi.segmentation.statusOver", {
                          value: fmt(-view.remaining!),
                        })
                      : view.status === "full"
                        ? t("kpi.segmentation.statusFull")
                        : t("kpi.segmentation.statusRemaining", {
                            value: fmt(view.remaining!),
                          })}
                    {/* SEG-EXACT v2: a partial total can be saved, so the
                        "statusRemainingMustEqual" text is no longer shown. */}
                  </span>
                )}
              </div>
              {actual !== null && actual > 0 && (
                <div className="mt-2 h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                  <div
                    className={`h-full ${
                      view.status === "over"
                        ? "bg-red-500"
                        : view.status === "full"
                          ? "bg-green-600"
                          : "bg-blue-500"
                    }`}
                    style={{
                      width: `${Math.min(100, (view.total / actual) * 100)}%`,
                    }}
                  />
                </div>
              )}
            </div>
            {view.problem && (
              <p className="mt-2 text-xs text-red-600 dark:text-red-400">
                {t(`kpi.segmentation.${view.problem}`)}
              </p>
            )}
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              {t("kpi.segmentation.footnote")}
            </p>
          </div>
        )}

        <div className="flex justify-end gap-3 pt-2">
          <Button variant="outline" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button
            onClick={handleSave}
            disabled={!view.canSave || save.isPending}
          >
            {save.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              t("common.save")
            )}
          </Button>
        </div>
      </div>
    </Modal>
  );
};

// evaluate works out the dialog's totals, status and whether Save is allowed
// — the same rule the server enforces (services.CheckSegmentAllocation).
function evaluate(rows: Row[], split?: KpiSegmentGroup) {
  const filled = rows.filter(
    (r) => r.segment_name.trim() !== "" || r.actual !== "",
  );
  const total = round(
    filled.reduce((sum, r) => sum + (Number(r.actual) || 0), 0),
  );
  const savedTotal = round(
    (split?.segments ?? []).reduce((sum, s) => sum + s.actual, 0),
  );
  const actual = split?.actual.actual ?? null;
  const remaining = actual !== null ? round(actual - total) : null;
  const status =
    remaining === null
      ? "unavailable"
      : remaining > EPS
        ? "remaining"
        : remaining < -EPS
          ? "over"
          : "full";

  let problem: "enterValue" | "duplicateRow" | undefined;
  const invalid = filled.some(
    (r) =>
      r.segment_name.trim() === "" ||
      r.actual === "" ||
      Number(r.actual) < 0 ||
      Number.isNaN(Number(r.actual)),
  );
  const names = filled.map(
    (r) =>
      `${r.segment_name.trim().toLowerCase()}|${r.zone.trim().toLowerCase()}`,
  );
  if (new Set(names).size !== names.length) problem = "duplicateRow";

  const hadSegments = (split?.segments.length ?? 0) > 0;
  if (!filled.length && !hadSegments) problem = problem ?? "enterValue";

  // SEG-EXACT: Save only when the segments total at most the metric Actual —
  // never over, even when lowering an over split; clearing is still allowed.
  // Revert: restore `(withinActual || lowersTotal)` below.
  //   const lowersTotal = total <= savedTotal + EPS;
  //   const withinActual = !!split?.actual.available && actual !== null && total <= round(actual) + EPS;
  void savedTotal;
  // SEG-EXACT v2 ("equal and less than equal both allow"): total <= Actual.
  // For an exact total use: Math.abs(total - round(actual)) <= EPS
  const equalsActual =
    !!split?.actual.available &&
    actual !== null &&
    total <= round(actual) + EPS;
  const clearing = !filled.length && hadSegments;

  const canSave =
    !!split &&
    !split.legacy &&
    !invalid &&
    !problem &&
    (equalsActual || clearing);

  return { filled, total, remaining, status, canSave, problem };
}
