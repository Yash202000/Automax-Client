import React from "react";
import { useTranslation } from "react-i18next";
import { useLocalizedField } from "../../hooks/useLocalizedField";
import type { EoWorkflowState } from "../../types/eoRecord";

interface EoStateBadgeProps {
  state?: EoWorkflowState;
}

const REFUSED_CODES = new Set(["rejected", "cancelled", "canceled"]);

/**
 * EO records carry only `state_id`; the caller resolves it through
 * useEoStateMap and passes the state in. When the lookup is unavailable (the
 * states endpoint belongs to the workflows module and may be refused) the
 * badge degrades to a neutral "unknown state" pill rather than disappearing.
 */
export const EoStateBadge: React.FC<EoStateBadgeProps> = ({ state }) => {
  const { t } = useTranslation();
  const localize = useLocalizedField();

  if (!state) {
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-600 dark:bg-slate-700/60 dark:text-slate-300">
        {t("eo.table.unknownState", "—")}
      </span>
    );
  }

  const name =
    localize(state as unknown as Record<string, unknown>, "name") || state.code;

  const DESIGNER_DEFAULT = "#6366f1";
  const custom =
    state.color && state.color.toLowerCase() !== DESIGNER_DEFAULT
      ? state.color
      : undefined;
  const tones = {
    waiting: {
      pill: "text-slate-700 bg-slate-100 dark:text-slate-200 dark:bg-slate-700/60",
      dot: "bg-slate-400",
    },
    moving: {
      pill: "text-blue-700 bg-blue-50 dark:text-blue-300 dark:bg-blue-500/15",
      dot: "bg-blue-500",
    },
    blocked: {
      pill: "text-amber-800 bg-amber-50 dark:text-amber-300 dark:bg-amber-500/15",
      dot: "bg-amber-500",
    },
    done: {
      pill: "text-emerald-700 bg-emerald-50 dark:text-emerald-300 dark:bg-emerald-500/15",
      dot: "bg-emerald-500",
    },
    refused: {
      pill: "text-rose-700 bg-rose-50 dark:text-rose-300 dark:bg-rose-500/15",
      dot: "bg-rose-500",
    },
  };
  const tone = REFUSED_CODES.has(state.code)
    ? tones.refused
    : state.code === "obstacles"
      ? tones.blocked
      : state.state_type === "initial"
        ? tones.waiting
        : state.state_type === "terminal"
          ? tones.done
          : tones.moving;

  return (
    <span
      data-state-type={state.state_type}
      className={`inline-flex items-center gap-1.5 whitespace-nowrap px-2.5 py-0.5 rounded-full text-xs font-medium ${custom ? "" : tone.pill}`}
      style={
        custom
          ? {
              color: custom,
              backgroundColor: `${custom}1a`,
            }
          : undefined
      }
    >
      <span
        className={`w-1.5 h-1.5 rounded-full ${custom ? "" : tone.dot}`}
        style={custom ? { backgroundColor: custom } : undefined}
      />
      {name}
    </span>
  );
};

export default EoStateBadge;
