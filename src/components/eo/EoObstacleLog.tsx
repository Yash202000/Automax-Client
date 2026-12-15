import React, { useMemo } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useEoEffectiveFields } from "../../hooks/useEoRecords";
import { flattenRecordValues } from "../../lib/eoFields";
import { EoFieldValue } from "./EoFieldValue";
import { EoStateBadge } from "./EoStateBadge";
import type { EoRecord, EoWorkflowState } from "../../types/eoRecord";

interface EoObstacleLogProps {
  obstacles: EoRecord[];
  obstacleTypeId: string;
  assignments: EoRecord[];
  stateMap: Map<string, EoWorkflowState>;
}

const headerCell =
  "px-4 py-2.5 whitespace-nowrap ltr:text-left rtl:text-right text-xs font-medium text-slate-500 dark:text-slate-400";

export const EoObstacleLog: React.FC<EoObstacleLogProps> = ({
  obstacles,
  obstacleTypeId,
  assignments,
  stateMap,
}) => {
  const { t } = useTranslation();
  const { fields } = useEoEffectiveFields(obstacleTypeId);
  const fieldByKey = useMemo(
    () => new Map(fields.map((f) => [f.key, f])),
    [fields],
  );
  const assignmentById = useMemo(
    () => new Map(assignments.map((a) => [a.id, a])),
    [assignments],
  );
  const showAssignment = assignments.length > 0;

  const cell = (
    record: EoRecord,
    values: Record<string, unknown>,
    key: string,
  ) => {
    const field = fieldByKey.get(key);
    const value = values[key];
    if (!field || value === undefined || value === null || value === "")
      return "-";
    return (
      <EoFieldValue field={field} value={value} compact recordId={record.id} />
    );
  };

  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead>
          <tr className="bg-slate-50 dark:bg-slate-800">
            <th className={headerCell}>
              {t("eo.table.reference", "Reference")}
            </th>
            {showAssignment && (
              <th className={headerCell}>
                {t("eo.create.assignment", "Assignment")}
              </th>
            )}
            <th className={headerCell}>{t("eo.table.type", "Type")}</th>
            <th className={headerCell}>{t("eo.obstacle.reason", "Reason")}</th>
            <th className={headerCell}>{t("eo.obstacle.impact", "Impact")}</th>
            <th className={headerCell}>{t("eo.table.state", "State")}</th>
            <th className={headerCell}>
              {t("eo.obstacle.raisedOn", "Raised on")}
            </th>
            <th className={headerCell}>
              {t("eo.obstacle.actionTaken", "Action Taken")}
            </th>
            <th className={headerCell}>
              {t("eo.obstacle.actionDate", "Action Date")}
            </th>
          </tr>
        </thead>
        <tbody>
          {obstacles.map((obstacle) => {
            const values = flattenRecordValues(obstacle);
            const assignment = obstacle.parent_record_id
              ? assignmentById.get(obstacle.parent_record_id)
              : undefined;
            return (
              <tr
                key={obstacle.id}
                className="border-b border-slate-100 dark:border-slate-700/30 text-sm text-slate-700 dark:text-slate-300"
              >
                <td className="px-4 py-2.5 whitespace-nowrap">
                  <Link
                    to={`/eo/eo_obstacle/${obstacle.id}`}
                    className="font-semibold text-blue-600 dark:text-blue-400 hover:underline tabular-nums"
                  >
                    {obstacle.reference || obstacle.id.slice(0, 8)}
                  </Link>
                </td>
                {showAssignment && (
                  <td className="px-4 py-2.5 whitespace-nowrap">
                    {assignment ? (
                      <Link
                        to={`/eo/eo_assignment/${assignment.id}`}
                        className="text-blue-600 dark:text-blue-400 hover:underline tabular-nums"
                      >
                        {assignment.reference}
                      </Link>
                    ) : (
                      "-"
                    )}
                  </td>
                )}
                <td className="px-4 py-2.5 whitespace-nowrap">
                  {cell(obstacle, values, "obstacle_type")}
                </td>
                <td className="px-4 py-2.5">
                  {cell(obstacle, values, "delay_reason")}
                </td>
                <td className="px-4 py-2.5">
                  {cell(obstacle, values, "blocker_impact")}
                </td>
                <td className="px-4 py-2.5">
                  <EoStateBadge
                    state={
                      obstacle.state_id
                        ? stateMap.get(obstacle.state_id)
                        : undefined
                    }
                  />
                </td>
                <td className="px-4 py-2.5 whitespace-nowrap">
                  {cell(obstacle, values, "raised_on")}
                </td>
                <td className="px-4 py-2.5">
                  {cell(obstacle, values, "action_taken")}
                </td>
                <td className="px-4 py-2.5 whitespace-nowrap">
                  {cell(obstacle, values, "actioned_on")}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};

export default EoObstacleLog;
