import apiClient from "./client";
import type { ApiResponse } from "../types";
import type {
  EoRecordTrackerResponse,
  EoTrackerListFilter,
  EoTrackerListResponse,
  EoTreeResponse,
} from "../types/eoTracker";

const buildTrackerListParams = (f: EoTrackerListFilter): URLSearchParams => {
  const params = new URLSearchParams();
  if (f.page) params.append("page", String(f.page));
  if (f.limit) params.append("limit", String(f.limit));
  if (f.search) params.append("search", f.search);
  return params;
};

export const eoTrackerApi = {
  /**
   * GET /eo-records/tracker — paginated list of every commitment (Assignment
   * or Task) the caller can see, sorted by due date. AMAX-4709.
   */
  list: async (
    filter: EoTrackerListFilter = {},
  ): Promise<ApiResponse<EoTrackerListResponse>> => {
    const res = await apiClient.get(
      `/eo-records/tracker?${buildTrackerListParams(filter)}`,
    );
    return res.data;
  },

  /**
   * GET /eo-records/:id/tracker — tracker for one Directive / Execution Plan
   * / Assignment: its plan, stages (with computed dates), assignments and
   * their tasks.
   */
  getForRecord: async (
    recordId: string,
  ): Promise<ApiResponse<EoRecordTrackerResponse>> => {
    const res = await apiClient.get(`/eo-records/${recordId}/tracker`);
    return res.data;
  },

  /**
   * GET /eo-records/:id/tree — the record's descendant tree, up to `depth`
   * levels. AMAX-4707.
   */
  getTree: async (
    recordId: string,
    depth = 6,
  ): Promise<ApiResponse<EoTreeResponse>> => {
    const res = await apiClient.get(
      `/eo-records/${recordId}/tree?depth=${depth}`,
    );
    return res.data;
  },
};
