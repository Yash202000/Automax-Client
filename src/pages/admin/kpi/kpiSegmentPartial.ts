// PARTIAL-QUARTER (CR change, 2026-12-16): helpers for a quarter Actual built
// from only some of its months (backend AllowPartialQuarter). To revert,
// delete this file, KpiSegmentPartialBadge.tsx and the code tagged
// PARTIAL-QUARTER (grep -rn PARTIAL-QUARTER src).
import { useTranslation } from "react-i18next";
import type { KpiSegmentationActual } from "../../../types/kpi";

const MONTHS = [
  "jan",
  "feb",
  "mar",
  "apr",
  "may",
  "jun",
  "jul",
  "aug",
  "sep",
  "oct",
  "nov",
  "dec",
];

// "Jan, Mar" in the UI language, from period codes such as ["jan", "mar"].
export function partialMonths(
  periods: string[] | undefined,
  language: string,
): string {
  return (periods ?? [])
    .map((c) => MONTHS.indexOf(c.toLowerCase()))
    .filter((i) => i >= 0)
    .map((i) =>
      new Date(2000, i, 1).toLocaleString(language, { month: "short" }),
    )
    .join(language.startsWith("ar") ? "، " : ", ");
}

// The partial-quarter message, or "" when the Actual is not partial.
export function usePartialText(
  actual: KpiSegmentationActual | undefined,
): string {
  const { t, i18n } = useTranslation();
  if (!actual?.partial) return "";
  return t("kpi.segmentation.partialNote", {
    approved: actual.approved_periods,
    required: actual.required_periods,
    months: partialMonths(actual.periods, i18n.language),
  });
}
