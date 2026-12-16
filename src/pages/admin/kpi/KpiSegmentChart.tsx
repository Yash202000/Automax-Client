import React, { useMemo } from "react";
import { useTranslation } from "react-i18next";
import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { KpiSegmentGroup } from "../../../types/kpi";
// PARTIAL-QUARTER
import { partialMonths } from "./kpiSegmentPartial";

// Stacked column graph of the Segmentation screen (KPI Segmentation CR
// §1.4): one column per metric + quarter + dimension, column height = the
// metric Actual, one coloured part per segment and a grey Unallocated part.
//
// Colours: the dataviz reference categorical palette in its fixed, CVD-
// validated order (light / dark steps). A segment name keeps one colour in
// every column. Only 8 colours exist, so they go first to the columns with
// the fewest segments (largest segment first): a column with 8 or fewer
// segments is then never folded because another column has many. Segments
// left without a colour fold into "Other" — the tooltip still names them.
const PALETTE_SIZE = 8;
const OTHER_KEY = "__other";
const UNALLOCATED_KEY = "__unallocated";

const VIZ_STYLE = `
.seg-viz {
  --seg-surface: #ffffff;
  --seg-text: #191919;
  --seg-text-2: #666666;
  --seg-grid: #e5e5e5;
  --seg-1: #257de0; --seg-2: #f47230; --seg-3: #00b894; --seg-4: #f2a600;
  --seg-5: #ee7fac; --seg-6: #008a17; --seg-7: #6a4ce2; --seg-8: #ec4647;
  --seg-other: #8a8a8a;
  --seg-unallocated: #e2e2e2;
}
.dark .seg-viz {
  --seg-surface: #1e293b;
  --seg-text: #efefef;
  --seg-text-2: #9c9c9c;
  --seg-grid: #334155;
  --seg-1: #338ced; --seg-2: #e76624; --seg-3: #00a888; --seg-4: #d28e05;
  --seg-5: #e24d8b; --seg-6: #0aac23; --seg-7: #9887ef; --seg-8: #eb6263;
  --seg-other: #7a7a7a;
  --seg-unallocated: #475569;
}
`;

const segmentLabel = (name: string, zone?: string) =>
  zone ? `${name} (${zone})` : name;

const fmt = (v: number, precision: number) =>
  Number(v).toLocaleString(undefined, {
    maximumFractionDigits: Math.max(precision, 2),
  });

interface Props {
  groups: KpiSegmentGroup[];
}

export const KpiSegmentChart: React.FC<Props> = ({ groups }) => {
  const { t, i18n } = useTranslation();

  const { data, series, maxValue } = useMemo(() => {
    const plotted = groups.filter((g) => !g.legacy);
    const slot = new Map<string, string>();
    const coloured: string[] = [];
    const allNames = new Set<string>();
    [...plotted]
      .sort((a, b) => a.segments.length - b.segments.length)
      .forEach((g) =>
        [...g.segments]
          .sort((a, b) => b.actual - a.actual)
          .forEach((s) => {
            const label = segmentLabel(s.segment_name, s.zone);
            allNames.add(label);
            if (!slot.has(label) && coloured.length < PALETTE_SIZE) {
              coloured.push(label);
              slot.set(label, `seg_${coloured.length}`);
            }
          }),
      );

    const max = plotted.reduce(
      (m, g) => Math.max(m, g.actual.actual ?? 0, g.allocated),
      0,
    );
    const rows = plotted.map((g) => {
      const row: Record<string, unknown> = {
        column: `${g.kpi_code} · ${g.metric_code || g.metric_name}`,
        period: `Q${g.quarter} ${g.year} · ${g.dimension_name}`,
        precision: g.decimal_precision ?? 0,
        unit: g.unit,
        others: [] as { name: string; value: number }[],
        // PARTIAL-QUARTER: tooltip note when only some months are approved.
        partial: g.actual.partial
          ? t("kpi.segmentation.partialNote", {
              approved: g.actual.approved_periods,
              required: g.actual.required_periods,
              months: partialMonths(g.actual.periods, i18n.language),
            })
          : "",
      };
      g.segments.forEach((s) => {
        const label = segmentLabel(s.segment_name, s.zone);
        const key = slot.get(label);
        if (key) {
          row[key] = ((row[key] as number) ?? 0) + s.actual;
        } else {
          row[OTHER_KEY] = ((row[OTHER_KEY] as number) ?? 0) + s.actual;
          (row.others as { name: string; value: number }[]).push({
            name: label,
            value: s.actual,
          });
        }
      });
      const unallocated = Math.max(g.remaining ?? 0, 0);
      if (unallocated > 0) row[UNALLOCATED_KEY] = unallocated;
      return row;
    });

    const s = coloured.map((n, i) => ({
      key: `seg_${i + 1}`,
      name: n,
      color: `var(--seg-${i + 1})`,
    }));
    if (allNames.size > coloured.length) {
      s.push({ key: OTHER_KEY, name: "Other", color: "var(--seg-other)" });
    }
    s.push({
      key: UNALLOCATED_KEY,
      name: t("kpi.segmentation.unallocated"),
      color: "var(--seg-unallocated)",
    });
    return { data: rows, series: s, maxValue: max };
  }, [groups, t, i18n.language]); // PARTIAL-QUARTER: i18n.language added

  if (data.length === 0) return null;

  // Labels only where the part is tall enough to hold one.
  const minLabelled = maxValue * 0.06;
  const columnWidth = 96;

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
          style={{ minWidth: Math.max(480, data.length * columnWidth + 120) }}
        >
          <ResponsiveContainer width="100%" height={340}>
            <BarChart
              data={data}
              margin={{ top: 8, right: 8, left: 0, bottom: 8 }}
              barCategoryGap="30%"
            >
              <CartesianGrid vertical={false} stroke="var(--seg-grid)" />
              <XAxis
                dataKey="column"
                axisLine={{ stroke: "var(--seg-grid)" }}
                tickLine={false}
                interval={0}
                height={44}
                tick={({ x, y, payload, index }) => (
                  // Two lines: KPI · metric, then quarter · dimension, so
                  // two quarters of one metric read apart.
                  <text
                    x={x}
                    y={Number(y) + 12}
                    textAnchor="middle"
                    fontSize={11}
                    fill="var(--seg-text-2)"
                  >
                    <tspan x={x}>{payload.value}</tspan>
                    <tspan x={x} dy={14}>
                      {String(data[index]?.period ?? "")}
                    </tspan>
                  </text>
                )}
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
                  const row = payload[0].payload as {
                    column: string;
                    period: string;
                    precision: number;
                    others: { name: string; value: number }[];
                    partial: string; // PARTIAL-QUARTER
                  };
                  return (
                    <div className="rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 text-xs shadow-lg">
                      <p className="font-semibold text-slate-900 dark:text-white">
                        {row.column}
                      </p>
                      <p className="text-slate-500 dark:text-slate-400 mb-1">
                        {row.period}
                      </p>
                      {/* PARTIAL-QUARTER */}
                      {row.partial && (
                        <p className="text-amber-700 dark:text-amber-300 mb-1 max-w-[16rem]">
                          {row.partial}
                        </p>
                      )}
                      {payload
                        .filter((p) => p.dataKey !== OTHER_KEY)
                        .map((p) => (
                          <div
                            key={String(p.dataKey)}
                            className="flex items-center gap-2"
                          >
                            <span
                              className="inline-block w-2.5 h-2.5 rounded-sm"
                              style={{ background: p.color }}
                            />
                            <span className="text-slate-700 dark:text-slate-300">
                              {p.name}
                            </span>
                            <span className="ms-auto ps-3 tabular-nums text-slate-900 dark:text-white">
                              {fmt(Number(p.value), row.precision)}
                            </span>
                          </div>
                        ))}
                      {row.others.map((o) => (
                        <div key={o.name} className="flex items-center gap-2">
                          <span
                            className="inline-block w-2.5 h-2.5 rounded-sm"
                            style={{ background: "var(--seg-other)" }}
                          />
                          <span className="text-slate-700 dark:text-slate-300">
                            {o.name}
                          </span>
                          <span className="ms-auto ps-3 tabular-nums text-slate-900 dark:text-white">
                            {fmt(o.value, row.precision)}
                          </span>
                        </div>
                      ))}
                    </div>
                  );
                }}
              />
              <Legend
                iconType="square"
                wrapperStyle={{ fontSize: 12, color: "var(--seg-text)" }}
                formatter={(value) => (
                  <span style={{ color: "var(--seg-text)" }}>{value}</span>
                )}
              />
              {series.map((s) => (
                <Bar
                  key={s.key}
                  dataKey={s.key}
                  name={s.name}
                  stackId="split"
                  fill={s.color}
                  stroke="var(--seg-surface)"
                  strokeWidth={2}
                  maxBarSize={56}
                  isAnimationActive={false}
                >
                  <LabelList
                    dataKey={s.key}
                    position="center"
                    fill={
                      s.key === UNALLOCATED_KEY ? "var(--seg-text)" : "#191919"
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
    </div>
  );
};
