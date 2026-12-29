import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { ShieldOff } from "lucide-react";
import { EmptyState } from "@/components/common/EmptyState";

export function KpiNoAccess({ message }: { message?: string }) {
  const { t } = useTranslation();
  return (
    <EmptyState
      bare
      className="py-20"
      icon={<ShieldOff className="w-12 h-12 text-amber-500" />}
      title={t("kpi.noAccessTitle")}
      message={message ?? t("kpi.noAccessMessage")}
      action={
        <Link
          to="/goals/kpi/dictionary"
          className="text-sm text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
        >
          {t("kpi.backToDictionary")}
        </Link>
      }
    />
  );
}
