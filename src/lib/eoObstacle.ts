import type { EoRecord } from "../types/eoRecord";

export const EO_OBSTACLE_TYPE_KEY = "eo_obstacle";
export const EO_OBSTACLE_ACTION_CODE = "record_action";

const OBSTACLE_OPEN_ASSIGNMENT_STATES = new Set(["active", "obstacles"]);

export const eoTakesObstacle = (
  assignmentStateCode: string | undefined,
): boolean =>
  !!assignmentStateCode &&
  OBSTACLE_OPEN_ASSIGNMENT_STATES.has(assignmentStateCode);

export const eoObstacleClosed = (
  typeKey: string | undefined,
  record: Pick<EoRecord, "closed_at"> | undefined,
  stateCode?: string,
): boolean =>
  typeKey === EO_OBSTACLE_TYPE_KEY &&
  (!!record?.closed_at || stateCode === "closed");
