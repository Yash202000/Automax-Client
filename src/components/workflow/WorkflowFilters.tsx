import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { FilterToggle, PageToolbar } from "@/components/common/PageToolbar";
import { Select } from "@/components/form";
import type { WorkflowFilter, User } from "../../types";
import { useQuery } from "@tanstack/react-query";
import { userApi } from "@/api/admin";
import { PERMISSIONS } from "@/constants/permissions";
import { usePermissions } from "@/hooks/usePermissions";

export interface WorkflowFilterProps {
  filter: WorkflowFilter;
  onFilterChange: <K extends keyof WorkflowFilter>(
    key: K,
    value: WorkflowFilter[K],
  ) => void;
  onClearFilters: () => void;
  hasActiveFilters: boolean;
}

const WorkflowFilters: React.FC<WorkflowFilterProps> = ({
  filter,
  onFilterChange,
  onClearFilters,
  hasActiveFilters,
}) => {
  const { t } = useTranslation();
  const [showFilters, setShowFilters] = useState(false);
  const { hasPermission } = usePermissions();

  const { data: usersData } = useQuery({
    queryKey: ["admin", "users", 1, 100],
    queryFn: () => userApi.list(1, 100),
  });

  const RECORD_TYPE_PERMISSION_MAP = [
    {
      permission: PERMISSIONS.DASHBOARD_INCIDENTS,
      value: "incident",
      label: t("common.incident", "Incident"),
    },
    {
      permission: PERMISSIONS.DASHBOARD_REQUESTS,
      value: "request",
      label: t("common.request", "Request"),
    },
    {
      permission: PERMISSIONS.DASHBOARD_COMPLAINTS,
      value: "complaint",
      label: t("common.complaint", "Complaint"),
    },
    {
      permission: PERMISSIONS.DASHBOARD_QUERIES,
      value: "query",
      label: t("common.query", "Query"),
    },
    {
      permission: PERMISSIONS.DASHBOARD_GOALS,
      value: "goal",
      label: t("common.goal", "Goal"),
    },
  ] as const;

  const activeFilterCount = (
    [
      "status",
      "record_type",
      "created_by",
      "created_from",
      "created_to",
      "modified_from",
      "modified_to",
    ] as const
  ).filter((key) => !!filter[key]).length;

  const recordTypeOptions = RECORD_TYPE_PERMISSION_MAP.filter(
    ({ permission }) => hasPermission(permission),
  );

  return (
    <PageToolbar
      search={filter.search ?? ""}
      onSearchChange={(value) => onFilterChange("search", value)}
      searchPlaceholder={t(
        "workflows.searchPlaceholder",
        "Search workflow name...",
      )}
      panel={
        showFilters && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {/* Status */}
              <div>
                <label className="block text-xs font-medium text-[hsl(var(--muted-foreground))] mb-1.5">
                  {t("common.status")}
                </label>
                <Select
                  size="default"
                  value={filter.status ?? ""}
                  onChange={(v) => onFilterChange("status", v)}
                  options={[
                    {
                      value: "",
                      label: t("common.allStatuses", "All Statuses"),
                    },
                    { value: "active", label: t("common.active", "Active") },
                    {
                      value: "inactive",
                      label: t("common.inactive", "Inactive"),
                    },
                  ]}
                />
              </div>

              {/* Module */}
              <div>
                <label className="block text-xs font-medium text-[hsl(var(--muted-foreground))] mb-1.5">
                  {t("workflows.recordType", "Record Type")}
                </label>
                <Select
                  size="default"
                  value={filter.record_type ?? ""}
                  onChange={(v) =>
                    onFilterChange(
                      "record_type",
                      v as WorkflowFilter["record_type"],
                    )
                  }
                  options={[
                    {
                      value: "",
                      label: t("workflows.recordTypeAllDesc", "All Records"),
                    },
                    ...recordTypeOptions.map((option) => ({
                      value: option.value,
                      label: option.label,
                    })),
                  ]}
                />
              </div>

              {/* Created By */}
              <div>
                <label className="block text-xs font-medium text-[hsl(var(--muted-foreground))] mb-1.5">
                  {t("common.createdBy", "Created By")}
                </label>
                <Select
                  size="default"
                  value={filter.created_by ?? ""}
                  onChange={(v) => onFilterChange("created_by", v)}
                  options={[
                    { value: "", label: t("common.allUsers", "All Users") },
                    ...(usersData?.data?.map((user: User) => ({
                      value: String(user.id),
                      label: user.first_name
                        ? `${user.first_name} ${user.last_name || ""}`
                        : user.username,
                    })) ?? []),
                  ]}
                />
              </div>

              {/* Created From */}
              <div>
                <label className="block text-xs font-medium text-[hsl(var(--muted-foreground))] mb-1.5">
                  {t("common.createdFrom", "Created From")}
                </label>
                <input
                  type="date"
                  className="w-full px-3 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))]"
                  value={filter.created_from ?? ""}
                  onChange={(e) =>
                    onFilterChange("created_from", e.target.value)
                  }
                />
              </div>

              {/* Created To */}
              <div>
                <label className="block text-xs font-medium text-[hsl(var(--muted-foreground))] mb-1.5">
                  {t("common.createdTo", "Created To")}
                </label>
                <input
                  type="date"
                  value={filter.created_to ?? ""}
                  onChange={(e) => onFilterChange("created_to", e.target.value)}
                  className="w-full px-3 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))]"
                />
              </div>

              {/* Last Modified From */}
              <div>
                <label className="block text-xs font-medium text-[hsl(var(--muted-foreground))] mb-1.5">
                  {t("common.modifiedFrom", "Last Modified From")}
                </label>
                <input
                  type="date"
                  className="w-full px-3 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))]"
                  value={filter.modified_from ?? ""}
                  onChange={(e) =>
                    onFilterChange("modified_from", e.target.value)
                  }
                />
              </div>

              {/* Last Modified To */}
              <div>
                <label className="block text-xs font-medium text-[hsl(var(--muted-foreground))] mb-1.5">
                  {t("common.modifiedTo", "Last Modified To")}
                </label>
                <input
                  type="date"
                  value={filter.modified_to ?? ""}
                  onChange={(e) =>
                    onFilterChange("modified_to", e.target.value)
                  }
                  className="w-full px-3 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))]"
                />
              </div>
            </div>
          </div>
        )
      }
    >
      <FilterToggle
        open={showFilters}
        activeCount={activeFilterCount}
        onToggle={() => setShowFilters((prev) => !prev)}
        onClear={onClearFilters}
        clearVisible={hasActiveFilters}
        label={t("common.filters")}
        clearLabel={t("common.clear")}
      />
    </PageToolbar>
  );
};

export default WorkflowFilters;
