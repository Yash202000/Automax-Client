import React, { useMemo } from "react";
import { useTranslation } from "react-i18next";
import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { KpiSegmentGroup } from "../../../types/kpi";
// PARTIAL-QUARTER
import { partialParams } from "./kpiSegmentPartial";
// SEG-PERIOD (was segmentPeriodLabel from ./kpiSegmentMonth, SEG-MONTH)
import { periodLabel, periodSortKey } from "./kpiSegmentPeriod";

// Stacked column graph of the Segmentation screen (KPI Segmentation CR
// §1.4): one column per metric + period + dimension, column height = the
// metric Actual, one coloured part per segment and a grey Unallocated part.
// It draws the page of splits the list below shows (the list is paged).
//
// SEG-CHART (2026-12-17) fixes of the first version, which gave the whole
// chart 8 colours (so most segments folded into grey "Other" once there were
// more than 8 segment names), let x labels overlap and mixed the periods:
//   - Columns are grouped per KPI + metric, in time order inside a metric;
//     metric groups are told apart by alternating bands and a metric label.
//   - Colours restart for every metric: a segment keeps one colour in every
//     column of its metric, and only a metric with more than 8 segment names
//     uses "Other" (striped, so it never reads as Unallocated).
//   - No legend list below the chart (user request): the tooltip names
//     each column's segments. Columns have a fixed width and the chart
//     scrolls sideways, so labels never overlap.
// To revert: git checkout this file (the previous version is in the
// "KPI Segmentation-REQAMX-7" commit) and the SEG-CHART changes in
// KpiSegmentationPage.tsx, useKpi.ts and api/kpi.ts.
// The colours are the dataviz reference categorical palette in its fixed,
// CVD-validated order (light / dark steps).
const PALETTE_SIZE = 8;
const OTHER_KEY = "__other";
const UNALLOCATED_KEY = "__unallocated";
const SLOT_KEYS = Array.from({ length: PALETTE_SIZE }, (_, i) => `s${i + 1}`);
const COLUMN_WIDTH = 112;
// Characters of an x label that fit one column (11px text ≈ 6.5px a char).
const LABEL_CHARS = 16;
const OTHER_PATTERN = "seg-other-stripes";

const VIZ_STYLE = `
.seg-viz {
  --seg-surface: #ffffff;
  --seg-text: #191919;
  --seg-text-2: #666666;
  --seg-grid: #e5e5e5;
  --seg-band: #f6f7f9;
  --seg-1: #257de0; --seg-2: #f47230; --seg-3: #00b894; --seg-4: #f2a600;
  --seg-5: #ee7fac; --seg-6: #008a17; --seg-7: #6a4ce2; --seg-8: #ec4647;
  --seg-other: #6b6b6b;
  --seg-unallocated: #e2e2e2;
}
.dark .seg-viz {
  --seg-surface: #1e293b;
  --seg-text: #efefef;
  --seg-text-2: #9c9c9c;
  --seg-grid: #334155;
  --seg-band: #243248;
  --seg-1: #338ced; --seg-2: #e76624; --seg-3: #00a888; --seg-4: #d28e05;
  --seg-5: #e24d8b; --seg-6: #0aac23; --seg-7: #9887ef; --seg-8: #eb6263;
  --seg-other: #8a8a8a;
  --seg-unallocated: #475569;
}
`;

const segmentLabel = (name: string, zone?: string) =>
  zone ? `${name} (${zone})` : name;

const fmt = (v: number, precision: number) =>
  v.toLocaleString(undefined, {
    maximumFractionDigits: Math.max(precision, 2),
  });

const colorOf = (key: string) =>
  key === OTHER_KEY
    ? `url(#${OTHER_PATTERN})`
    : key === UNALLOCATED_KEY
      ? "var(--seg-unallocated)"
      : `var(--seg-${key.slice(1)})`;

interface Row {
  col: string; // unique x key
  period: string;
  dimension: string;
  metricLabel: string;
  kpiCode: string;
  metricName: string;
  kpiName: string; // SEG-CHART: shown in the tooltip
  firstOfMetric: boolean;
  precision: number;
  actual: number | null;
  partial: string;
  // slot key -> segment name in this column's metric
  names: Record<string, string>;
  others: { name: string; value: number }[];
  [key: string]: unknown;
}

interface Props {
  groups: KpiSegmentGroup[];
}

export const KpiSegmentChart: React.FC<Props> = ({ groups }) => {
  const { t, i18n } = useTranslation();

  const { rows, bands, maxValue } = useMemo(() => {
    const byMetric = new Map<string, KpiSegmentGroup[]>();
    groups
      .filter((g) => !g.legacy && g.metric_id)
      .forEach((g) => {
        const k = `${g.kpi_type}|${g.kpi_code}|${g.metric_id}`;
        byMetric.set(k, [...(byMetric.get(k) ?? []), g]);
      });

    const rows: Row[] = [];
    const bands: { x1: string; x2: string }[] = [];
    let max = 0;

    [...byMetric.values()]
      .map((list) => {
        const g = list[0];
        const metric = g.metric_code || g.metric_name;
        const kpiName =
          i18n.language?.startsWith("ar") && g.kpi_name_ar
            ? g.kpi_name_ar
            : g.kpi_name_en;
        return {
          list,
          label: `${g.kpi_code} · ${metric}`,
          kpiCode: g.kpi_code,
          metricName: metric,
          kpiName,
        };
      })
      .sort((a, b) => a.label.localeCompare(b.label))
      .forEach(({ list, label, kpiCode, metricName, kpiName }, metricIndex) => {
        // Time order inside the metric: year, quarter, whole quarter first.
        const cols = [...list].sort(
          (a, b) =>
            a.year - b.year ||
            // SEG-PERIOD: by period start, the longer period first
            periodSortKey(a.period_code) - periodSortKey(b.period_code) ||
            a.dimension_name.localeCompare(b.dimension_name),
        );

        // Colours restart per metric: first 8 names (column order, largest
        // first) get a slot; the rest fold into "Other".
        const slot = new Map<string, string>();
        cols.forEach((g) =>
          [...g.segments]
            .sort((a, b) => b.actual - a.actual)
            .forEach((s) => {
              const name = segmentLabel(s.segment_name, s.zone);
              if (!slot.has(name) && slot.size < PALETTE_SIZE) {
                slot.set(name, SLOT_KEYS[slot.size]);
              }
            }),
        );
        const names: Record<string, string> = {};
        slot.forEach((key, name) => (names[key] = name));
        const showDimension =
          new Set(cols.map((g) => g.dimension_name.toLowerCase())).size > 1;

        const first = rows.length;
        cols.forEach((g, i) => {
          const row: Row = {
            col: `c${rows.length}`,
            period:
              periodLabel(g.period_code, g.year, i18n.language) + // SEG-PERIOD
              (showDimension ? ` · ${g.dimension_name}` : ""),
            dimension: g.dimension_name,
            metricLabel: label,
            kpiCode,
            metricName,
            kpiName,
            firstOfMetric: i === 0,
            precision: g.decimal_precision ?? 0,
            actual: g.actual.actual,
            partial: g.actual.partial
              ? t(
                  "kpi.segmentation.partialNote",
                  partialParams(g.actual, t, i18n.language),
                )
              : "",
            names,
            others: [],
          };
          g.segments.forEach((s) => {
            const name = segmentLabel(s.segment_name, s.zone);
            const key = slot.get(name);
            if (key) {
              row[key] = ((row[key] as number) ?? 0) + s.actual;
            } else {
              row[OTHER_KEY] = ((row[OTHER_KEY] as number) ?? 0) + s.actual;
              row.others.push({ name, value: s.actual });
            }
          });
          const unallocated = Math.max(g.remaining ?? 0, 0);
          if (unallocated > 0) {
            row[UNALLOCATED_KEY] = unallocated;
          }
          max = Math.max(max, g.actual.actual ?? 0, g.allocated);
          rows.push(row);
        });

        if (metricIndex % 2 === 1) {
          bands.push({ x1: rows[first].col, x2: rows[rows.length - 1].col });
        }
      });

    return { rows, bands, maxValue: max };
  }, [groups, t, i18n.language]);

  if (rows.length === 0) return null;

  // Labels only where the part is tall enough to hold one.
  const minLabelled = maxValue * 0.06;
  const seriesKeys = [...SLOT_KEYS, OTHER_KEY, UNALLOCATED_KEY];

  return (
    <div className="seg-viz rounded-xl border border-slate-200 dark:border-slate-700/60 bg-white dark:bg-slate-800 p-5">
      <style>{VIZ_STYLE}</style>
      <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
        {t("kpi.segmentation.chartTitle")}
      </h3>
      <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
        {t("kpi.segmentation.chartHint")}
      </p>
      <div className="overflow-x-auto" dir="ltr">
        <div
          style={{ minWidth: Math.max(480, rows.length * COLUMN_WIDTH + 64) }}
        >
          <ResponsiveContainer width="100%" height={340}>
            <BarChart
              data={rows}
              margin={{ top: 8, right: 8, left: 0, bottom: 8 }}
              barCategoryGap="30%"
            >
              <defs>
                <pattern
                  id={OTHER_PATTERN}
                  width="6"
                  height="6"
                  patternUnits="userSpaceOnUse"
                  patternTransform="rotate(45)"
                >
                  <rect width="6" height="6" fill="var(--seg-other)" />
                  <line
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="6"
                    stroke="var(--seg-surface)"
                    strokeWidth="2"
                  />
                </pattern>
              </defs>
              {bands.map((b) => (
                <ReferenceArea
                  key={b.x1}
                  x1={b.x1}
                  x2={b.x2}
                  fill="var(--seg-band)"
                  fillOpacity={1}
                  stroke="none"
                />
              ))}
              <CartesianGrid vertical={false} stroke="var(--seg-grid)" />
              <XAxis
                dataKey="col"
                axisLine={{ stroke: "var(--seg-grid)" }}
                tickLine={false}
                interval={0}
                height={58}
                tick={({ x, y, index }) => {
                  const r = rows[index];
                  if (!r) return <g />;
                  // Line 1: the period. Lines 2-3: KPI code and metric, on
                  // every column (SEG-CHART: was the metric's first column
                  // only), each cut to fit one column so neighbouring
                  // labels never overlap.
                  const fit = (v: string) =>
                    v.length > LABEL_CHARS
                      ? `${v.slice(0, LABEL_CHARS - 1)}…`
                      : v;
                  return (
                    <text
                      x={x}
                      y={Number(y) + 12}
                      textAnchor="middle"
                      fontSize={11}
                      fill="var(--seg-text-2)"
                    >
                      <tspan x={x}>{fit(r.period)}</tspan>
                      <tspan
                        x={x}
                        dy={14}
                        fontWeight={600}
                        fill="var(--seg-text)"
                      >
                        {fit(r.kpiCode)}
                      </tspan>
                      <tspan x={x} dy={13} fill="var(--seg-text)">
                        {fit(r.metricName)}
                      </tspan>
                    </text>
                  );
                }}
              />
              <YAxis
                tick={{ fill: "var(--seg-text-2)", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={56}
              />
              <Tooltip
                cursor={{ fill: "var(--seg-grid)", opacity: 0.4 }}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const row = payload[0].payload as Row;
                  const parts = seriesKeys
                    .filter(
                      (k) => k !== OTHER_KEY && typeof row[k] === "number",
                    )
                    .map((k) => ({
                      key: k,
                      name:
                        k === UNALLOCATED_KEY
                          ? t("kpi.segmentation.unallocated")
                          : row.names[k],
                      value: row[k] as number,
                    }));
                  return (
                    <div className="rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 text-xs shadow-lg max-w-[18rem]">
                      <p className="font-semibold text-slate-900 dark:text-white">
                        {row.metricLabel}
                      </p>
                      {row.kpiName && (
                        <p className="text-slate-600 dark:text-slate-300">
                          {row.kpiName}
                        </p>
                      )}
                      <p className="text-slate-500 dark:text-slate-400 mb-1">
                        {row.period} · {row.dimension} ·{" "}
                        {t("kpi.segmentation.actual")}:{" "}
                        {row.actual !== null
                          ? fmt(row.actual, row.precision)
                          : "—"}
                      </p>
                      {row.partial && (
                        <p className="text-amber-700 dark:text-amber-300 mb-1">
                          {row.partial}
                        </p>
                      )}
                      {[
                        ...parts,
                        ...row.others.map((o) => ({
                          key: OTHER_KEY,
                          name: o.name,
                          value: o.value,
                        })),
                      ].map((p, i) => (
                        <div
                          key={`${p.key}-${i}`}
                          className="flex items-center gap-2"
                        >
                          <svg
                            width="10"
                            height="10"
                            className="shrink-0"
                            aria-hidden="true"
                          >
                            <rect
                              width="10"
                              height="10"
                              rx="2"
                              fill={colorOf(p.key)}
                            />
                          </svg>
                          <span className="text-slate-700 dark:text-slate-300">
                            {p.name}
                          </span>
                          <span className="ms-auto ps-3 tabular-nums text-slate-900 dark:text-white">
                            {fmt(p.value, row.precision)}
                          </span>
                        </div>
                      ))}
                    </div>
                  );
                }}
              />
              {seriesKeys.map((key) => (
                <Bar
                  key={key}
                  dataKey={key}
                  stackId="split"
                  fill={colorOf(key)}
                  stroke="var(--seg-surface)"
                  strokeWidth={2}
                  maxBarSize={56}
                  isAnimationActive={false}
                >
                  <LabelList
                    dataKey={key}
                    position="center"
                    fill={
                      key === UNALLOCATED_KEY ? "var(--seg-text)" : "#191919"
                    }
                    fontSize={11}
                    formatter={(v: unknown) =>
                      typeof v === "number" && v >= minLabelled ? fmt(v, 2) : ""
                    }
                  />
                </Bar>
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* SEG-CHART: no legend list below the chart (user request,
          2026-12-17) — segment names show in the tooltip on hover. */}
    </div>
  );
};
