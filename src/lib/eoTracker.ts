/**
 * Types and helpers for the execution tracker.
 *
 * Separate from components/eo/EoExecutionTracker.tsx so that the component
 * file exports only its component (react-refresh/only-export-components) and
 * so that callers can shape rows without importing any UI.
 */

export type EoTrackerStatus =
  | "not_started"
  | "in_progress"
  | "done"
  | "overdue";

export interface EoTrackerRow {
  id: string;
  /** What has to happen — "Stage 1: Review terms". */
  item: string;
  /** Which register the commitment came from — "Media Appearances". */
  comesFrom: string;
  /** Who is responsible. Undefined renders as "—", never as a blank cell. */
  responsible?: string;
  /** ISO date or anything Date accepts; undefined renders as "—". */
  dueDate?: string | Date | null;
  status: EoTrackerStatus;
  /** 0–100. Undefined renders as "—" rather than a misleading 0%. */
  done?: number;
}

/**
 * A last-resort status when the caller has no rule of its own.
 *
 * ASSUMPTION, stated rather than hidden: an item is overdue when its due date
 * has passed AND it is not done. A caller that knows the record's workflow
 * state should decide for itself instead — a stalled item and a late one are
 * not the same thing, and this function cannot tell them apart.
 */
export function deriveTrackerStatus(
  dueDate: string | Date | null | undefined,
  done: number | undefined,
  now: Date = new Date(),
): EoTrackerStatus {
  if ((done ?? 0) >= 100) return "done";
  if (dueDate) {
    const d = dueDate instanceof Date ? dueDate : new Date(dueDate);
    if (!Number.isNaN(d.getTime()) && d.getTime() < now.getTime()) {
      return "overdue";
    }
  }
  return (done ?? 0) > 0 ? "in_progress" : "not_started";
}

/**
 * Placeholder rows for the tracker, shared by the Executive Tracker page and
 * the record detail tab so the two cannot drift apart.
 *
 * NOT A DATA SOURCE. No endpoint serves commitments across the registers yet
 * (AMAX-4717 is the executive report, and EO is not a reportable data source
 * today). Wiring a real query means deleting this constant and its two call
 * sites, and nothing else.
 */
export const SAMPLE_TRACKER_ROWS: EoTrackerRow[] = [
  {
    id: "stage-1",
    item: "Stage 1: Review terms",
    comesFrom: "Directive",
    responsible: "Sara",
    dueDate: "2026-11-10",
    status: "in_progress",
    done: 60,
  },
  {
    id: "stage-2",
    item: "Stage 2: Legal check",
    comesFrom: "Directive",
    responsible: "Khalid",
    dueDate: "2026-11-14",
    status: "not_started",
    done: 0,
  },
  {
    id: "media-figures",
    item: "Send figures to the broadcaster",
    comesFrom: "Media Appearances",
    responsible: "Faisal",
    dueDate: "2026-11-08",
    status: "overdue",
    done: 40,
  },
  {
    id: "site-briefing",
    item: "Prepare the site briefing",
    comesFrom: "Official Visits",
    responsible: "Khalid",
    dueDate: "2026-11-15",
    status: "in_progress",
    done: 20,
  },
  {
    id: "meeting-3-action-5",
    item: "Close action 5 from Meeting 3",
    comesFrom: "Committees",
    responsible: "Ahmed",
    dueDate: "2026-11-12",
    status: "not_started",
    done: 0,
  },
];
