import React from "react";
import { useEoChildren } from "../../hooks/useEoRecords";
import { useLocalizedField } from "../../hooks/useLocalizedField";
import type { EoRecordType } from "../../types/eoRecord";

interface Props {
  recordId: string;
  childType: EoRecordType;
  active: boolean;
  className: string;
  onClick: () => void;
  count?: number;
  label?: string;
}

/**
 * A tab for one child type, badged with the server's own total.
 */
export const EoChildTabButton: React.FC<Props> = ({
  recordId,
  childType,
  active,
  className,
  onClick,
  count,
  label,
}) => {
  const localize = useLocalizedField();
  const direct = useEoChildren(recordId, 1, childType.id).data?.total_items;
  const total = count ?? direct;
  const name =
    label ||
    localize(childType as unknown as Record<string, unknown>, "name") ||
    childType.name;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      data-child-type={childType.key}
      className={className}
    >
      {name}
      {typeof total === "number" && total > 0 && (
        <span className="inline-flex min-w-[1.25rem] justify-center items-center px-1.5 rounded-full bg-slate-500/10 text-xs tabular-nums">
          {total}
        </span>
      )}
    </button>
  );
};

export default EoChildTabButton;
