import React from "react";
import { FileText } from "lucide-react";
import { EO_TYPE_ICONS } from "../../lib/eoTypeIcons";

interface EoTypeIconProps {
  typeKey?: string;
  icon?: React.ElementType;
}

export const EoTypeIcon: React.FC<EoTypeIconProps> = ({ typeKey, icon }) => {
  const Icon = icon ?? EO_TYPE_ICONS[typeKey ?? ""] ?? FileText;
  return (
    <span
      aria-hidden="true"
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-700 ring-1 ring-inset ring-blue-600/10 dark:bg-blue-500/15 dark:text-blue-300 dark:ring-blue-400/20"
    >
      <Icon className="h-5 w-5" />
    </span>
  );
};

export default EoTypeIcon;
