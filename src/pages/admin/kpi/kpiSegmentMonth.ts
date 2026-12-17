// UNUSED since SEG-PERIOD (2026-12-17): replaced by kpiSegmentPeriod.ts. Kept only
// so the SEG-MONTH version can be restored; safe to delete otherwise.
// SEG-MONTH (CR change, 2026-12-17): optional month of a split. month 0 =
// the whole quarter; 1-12 = one month of it (monthly metrics only). To
// revert, delete this file and the code tagged SEG-MONTH
// (grep -rn SEG-MONTH src).

// The months (1-12) of quarter (1-4).
export function quarterMonths(quarter: number): number[] {
  const first = (quarter - 1) * 3 + 1;
  return [first, first + 1, first + 2];
}

// "Jan" in the UI language.
export function monthName(month: number, language: string): string {
  return new Date(2000, month - 1, 1).toLocaleString(language, {
    month: "short",
  });
}

// "Q1 2026", or "Jan 2026 (Q1)" for a month split.
export function segmentPeriodLabel(
  year: number,
  quarter: number,
  month: number | undefined,
  language: string,
): string {
  if (month && month >= 1 && month <= 12) {
    return `${monthName(month, language)} ${year} (Q${quarter})`;
  }
  return `Q${quarter} ${year}`;
}
