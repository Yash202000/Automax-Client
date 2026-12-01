import React from "react";
import { EoExecutionTracker } from "../../components/eo/EoExecutionTracker";
import { SAMPLE_TRACKER_ROWS } from "../../lib/eoTracker";

/**
 * The Executive Tracker page.
 *
 * The heading, description and table all belong to EoExecutionTracker, so the
 * same view is dropped into the record detail page's Executive Tracker tab
 * without this page's layout coming with it.
 *
 * SAMPLE_TRACKER_ROWS is placeholder data shared with that tab, NOT a data
 * source: no endpoint serves commitments across the registers yet (AMAX-4717
 * is the executive report, and EO is not a reportable data source today).
 */
export const EoExecutiveTrackerPage: React.FC = () => (
  <div className="p-6 lg:p-8 max-w-[1600px] mx-auto">
    <EoExecutionTracker rows={SAMPLE_TRACKER_ROWS} />
  </div>
);
