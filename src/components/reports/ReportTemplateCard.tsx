import React, { useState, useEffect, useCallback, useRef } from "react";
import { useTranslation } from "react-i18next";
import {
  FileBarChart,
  MoreHorizontal,
  Edit2,
  Trash2,
  Copy,
  Globe,
  Lock,
  User,
  Calendar,
  Download,
  Play,
  GitBranch,
  ArrowUpDown,
  ChevronDown,
  AlertCircle,
  ArrowRight,
  Filter,
  FileText,
  Users,
  Building2,
  MapPin,
  BarChart3,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Modal, ModalBody, ModalHeader } from "@/components/ui";
import { Button } from "@/ui/button";
import { Input } from "@/components/form";
import type {
  ReportTemplate,
  ReportDataSource,
  ReportFilter,
  ReportSort,
  ReportQueryRequest,
} from "@/types";
import { saveAs } from "file-saver";
import FilterBuilder from "@/components/reports/FilterBuilder";
import SortingConfig from "@/components/reports/SortingConfig";
import { getFieldsForDataSource } from "@/constants/reportFields";
import { reportApi } from "@/api/admin";
import ReportPreview from "./ReportPreview";
import ExportDialog from "./ExportDialog";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import i18n from "@/i18n";
import { getValidFilters } from "@/utils/reportUtils";
import { useAuthStore } from "@/stores/authStore";

interface ReportTemplateCardProps {
  template: ReportTemplate;
  // eslint-disable-next-line no-unused-vars
  onEdit: (_template: ReportTemplate) => void;
  // eslint-disable-next-line no-unused-vars
  onDelete: (_template: ReportTemplate) => void;
  // eslint-disable-next-line no-unused-vars
  onDuplicate: (_template: ReportTemplate) => void;
  // eslint-disable-next-line no-unused-vars
  onExport?: (_template: ReportTemplate) => void;
  dynamicOptionsMap: Record<
    string,
    { value: string; label: string; children?: any[] }[]
  >;
  stateFields?: any[];
}

const iconMap: Record<string, React.ElementType> = {
  AlertCircle,
  FileText,
  Users,
  Building2,
  MapPin,
  GitBranch,
  BarChart3,
};

const dataSourceInfo: Record<
  ReportDataSource,
  { labelKey: string; icon: string; color: string }
> = {
  incidents: {
    labelKey: "reports.dataSources.incidents",
    icon: "AlertCircle",
    color: "text-red-600 bg-red-100 dark:bg-red-900/30 dark:text-red-400",
  },
  requests: {
    labelKey: "reports.dataSources.requests",
    icon: "FileText",
    color: "text-blue-600 bg-blue-100 dark:bg-blue-900/30 dark:text-blue-400",
  },
  action_logs: {
    labelKey: "reports.dataSources.actionLogs",
    icon: "FileText",
    color: "text-blue-600 bg-blue-100 dark:bg-blue-900/30 dark:text-blue-400",
  },
  users: {
    labelKey: "reports.dataSources.users",
    icon: "Users",
    color:
      "text-green-600 bg-green-100 dark:bg-green-900/30 dark:text-green-400",
  },
  departments: {
    labelKey: "reports.dataSources.departments",
    icon: "Building2",
    color:
      "text-purple-600 bg-purple-100 dark:bg-purple-900/30 dark:text-purple-400",
  },
  locations: {
    labelKey: "reports.dataSources.locations",
    icon: "MapPin",
    color:
      "text-amber-600 bg-amber-100 dark:bg-amber-900/30 dark:text-amber-400",
  },
  locations_by_count: {
    labelKey: "reports.dataSources.locationsByCount",
    icon: "MapPin",
    color:
      "text-amber-600 bg-amber-100 dark:bg-amber-900/30 dark:text-amber-400",
  },
  locations_by_status: {
    labelKey: "reports.dataSources.locationsByStatus",
    icon: "MapPin",
    color:
      "text-amber-600 bg-amber-100 dark:bg-amber-900/30 dark:text-amber-400",
  },
  classifications_by_count: {
    labelKey: "reports.dataSources.classificationsByCount",
    icon: "Users",
    color:
      "text-amber-600 bg-amber-100 dark:bg-amber-900/30 dark:text-amber-400",
  },
  classifications_by_status: {
    labelKey: "reports.dataSources.classificationsByStatus",
    icon: "Users",
    color:
      "text-amber-600 bg-amber-100 dark:bg-amber-900/30 dark:text-amber-400",
  },
  users_performance: {
    labelKey: "reports.dataSources.usersPerformance",
    icon: "Users",
    color:
      "text-green-600 bg-green-100 dark:bg-green-900/30 dark:text-green-400",
  },
  workflows: {
    labelKey: "reports.dataSources.workflows",
    icon: "GitBranch",
    color:
      "text-indigo-600 bg-indigo-100 dark:bg-indigo-900/30 dark:text-indigo-400",
  },
  performance_department: {
    labelKey: "reports.dataSources.performance_department",
    icon: "BarChart3",
    color: "text-teal-600 bg-teal-100 dark:bg-teal-900/30 dark:text-teal-400",
  },
  performance_closure: {
    labelKey: "reports.dataSources.performance_closure",
    icon: "BarChart3",
    color: "text-teal-600 bg-teal-100 dark:bg-teal-900/30 dark:text-teal-400",
  },
  performance_sla: {
    labelKey: "reports.dataSources.performance_sla",
    icon: "BarChart3",
    color: "text-teal-600 bg-teal-100 dark:bg-teal-900/30 dark:text-teal-400",
  },
  performance_channel: {
    labelKey: "reports.dataSources.performance_channel",
    icon: "BarChart3",
    color: "text-teal-600 bg-teal-100 dark:bg-teal-900/30 dark:text-teal-400",
  },
};

export const ReportTemplateCard: React.FC<ReportTemplateCardProps> = ({
  template,
  onEdit,
  onDelete,
  onDuplicate,
  onExport,
  dynamicOptionsMap,
  stateFields = [],
}) => {
  const { t } = useTranslation();
  const [activeMenu, setActiveMenu] = useState(false);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [filters, setFilters] = useState<ReportFilter[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [sorting, setSorting] = useState<ReportSort[]>([]);
  const [showSorting, setShowSorting] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [displayPage, setDisplayPage] = useState(1);
  const [reportTotalCount, setReportTotalCount] = useState(0);
  const [reportTotalPages, setReportTotalPages] = useState(1);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [previewData, setPreviewData] = useState<any[]>([]);
  const [showExportDialog, setShowExportDialog] = useState(false);
  const [dateError, setDateError] = useState<string | null>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const { user } = useAuthStore();
  const DISPLAY_SIZE = 50;
  const displayTotalPages = reportTotalPages;
  const displayData = previewData;

  const canGenerate =
    template.data_source && template.config.columns.length > 0;

  // Initialize filters from template config
  useEffect(() => {
    if (template.config.filters) {
      setFilters(
        template.config.filters.map((f, i) => ({ ...f, id: i.toString() })),
      );
    }
    if (template.config.sorting) {
      setSorting(template.config.sorting);
    }
  }, [template.id]);

  const sourceInfo = dataSourceInfo[template.data_source];
  const Icon = iconMap[sourceInfo.icon] || FileBarChart;

  const getFields = (dataSource: ReportDataSource) => {
    const baseFields = dataSource ? getFieldsForDataSource(dataSource) : [];
    const isByStatus =
      dataSource === "classifications_by_status" ||
      dataSource === "locations_by_status";

    const allFields = isByStatus ? [...baseFields, ...stateFields] : baseFields;
    const n = allFields.map((field) => {
      const fieldClone = { ...field };
      if (
        !user?.is_super_admin &&
        fieldClone.field === "workflow_transition_id"
      ) {
        fieldClone.hidden = true;
      }
      if (
        fieldClone.dynamicOptions &&
        dynamicOptionsMap[fieldClone.dynamicOptions]
      ) {
        return {
          ...fieldClone,
          options: dynamicOptionsMap[fieldClone.dynamicOptions],
        };
      }
      return fieldClone;
    });
    return n;
  };

  const validateDates = useCallback(() => {
    if ((fromDate && !toDate) || (!fromDate && toDate)) {
      const msg = t("reports.errors.invalidDateRange");
      setDateError(msg);
      return false;
    }
    if (fromDate && toDate && new Date(fromDate) > new Date(toDate)) {
      const msg = t("reports.errors.fromDateAfterToDate");
      setDateError(msg);
      return false;
    }
    setDateError(null);
    return true;
  }, [fromDate, toDate, t]);

  // Clear error when dates change
  useEffect(() => {
    if (dateError) setDateError(null);
  }, [fromDate, toDate]);

  const buildFilters = () => {
    let updatedFilters: ReportFilter[] = [...filters];

    if (fromDate && toDate) {
      updatedFilters = updatedFilters.filter(
        (f) => f.field !== (template?.timestamp_key || "created_at"),
      );
      // Send datetime-local values as-is (no UTC conversion) so the backend
      // can display them in the user's timezone without date-shift issues.
      updatedFilters.push({
        id: template?.timestamp_key || "created_at",
        field: template?.timestamp_key || "created_at",
        operator: "between",
        value: {
          from: fromDate,
          to: toDate,
        },
      });
    }

    return getValidFilters(updatedFilters).map(
      ({ field, operator, value }) => ({
        field,
        operator,
        value,
      }),
    );
  };

  // Generate report — fetches page-scoped rows with server pagination
  const fetchReportData = async (page = 1) => {
    const request: ReportQueryRequest = {
      data_source: template.data_source,
      columns: template.config.columns,
      filters: buildFilters(),
      sorting: sorting,
      page,
      limit: DISPLAY_SIZE,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    };

    const response = await reportApi.query(request);
    return response;
  };

  const generateReport = useCallback(async () => {
    if (!template.data_source || template.config.columns.length === 0) return;

    if (!validateDates()) {
      toast.error(dateError || t("reports.errors.invalidDateRange"));
      return;
    }

    setIsGenerating(true);
    setDisplayPage(1);
    try {
      const response = await fetchReportData(1);
      if (response && response.data) {
        setShowPreview(true);
        setPreviewData(response.data || []);
        setReportTotalCount(response.total_items || 0);
        setReportTotalPages(
          response.total_pages ||
            Math.max(1, Math.ceil((response.total_items || 0) / DISPLAY_SIZE)),
        );
      } else {
        toast.error("No data found for the selected filters");
        setShowPreview(false);
        setPreviewData([]);
        setReportTotalCount(0);
        setReportTotalPages(1);
      }
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error("Failed to generate report:", error);
    } finally {
      setIsGenerating(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    template.data_source,
    template.config.columns,
    sorting,
    filters,
    fromDate,
    toDate,
    dateError,
    validateDates,
  ]);

  const handlePageChange = useCallback(
    async (page: number) => {
      if (page < 1 || page === displayPage || page > reportTotalPages) return;

      setIsGenerating(true);
      try {
        const response = await fetchReportData(page);
        if (response && response.data) {
          setPreviewData(response.data || []);
          setDisplayPage(page);
          setReportTotalCount(response.total_items || 0);
          setReportTotalPages(
            response.total_pages ||
              Math.max(
                1,
                Math.ceil((response.total_items || 0) / DISPLAY_SIZE),
              ),
          );
        }
      } catch (error) {
        // eslint-disable-next-line no-console
        console.error("Failed to change report page:", error);
      } finally {
        setIsGenerating(false);
      }
    },
    [
      displayPage,
      reportTotalPages,
      template.data_source,
      template.config.columns,
      sorting,
      filters,
      fromDate,
      toDate,
    ],
  );

  // Export mutation
  const exportMutation = useMutation({
    mutationFn: async ({
      format,
      options,
    }: {
      format: "xlsx" | "pdf";
      options: {
        title: string;
        includeFilters: boolean;
        includeTimestamp: boolean;
      };
    }) => {
      if (!template.data_source) throw new Error("No data source selected");

      if (!validateDates()) {
        const errorMsg = dateError || t("reports.errors.invalidDateRange");
        toast.error(errorMsg);
        throw new Error(errorMsg);
      }

      const language = i18n.language;
      const response = await reportApi.export(
        {
          data_source: template.data_source,
          columns: template.config.columns,
          filters: buildFilters(),
          sorting: sorting,
          format,
          options: {
            ...options,
            title:
              language === "ar" && template?.name_ar
                ? template.name_ar
                : template?.name || "Report",
            timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          },
        },
        language,
      );

      const blob = response;

      const filename = `${(template.name || "Report").replace(/[^a-z0-9]/gi, "_")}_${
        new Date().toISOString().split("T")[0]
      }.${format}`;

      saveAs(blob, filename);
    },

    onSuccess: () => {
      setShowExportDialog(false);
    },
  });

  const visibleFilterCount = filters.filter((f) => {
    const fieldDef = getFields(template.data_source).find(
      (fd) => fd.field === f.field,
    );
    return !fieldDef?.hidden && !f.hidden;
  }).length;

  const menuItem =
    "w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm text-foreground hover:bg-muted transition-colors";

  return (
    <div className="flex h-full flex-col gap-4 rounded-2xl border border-border bg-card p-5 transition-shadow duration-200 hover:shadow-lg hover:shadow-foreground/5">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Icon className="size-5" />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="line-clamp-1 text-base font-semibold text-foreground">
            {i18n.language === "ar" && template.name_ar
              ? template.name_ar
              : template.name}
          </h3>
          <span className="mt-0.5 inline-block rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
            {t(sourceInfo.labelKey)}
          </span>
        </div>

        <div className="relative">
          <Button
            variant="ghost"
            size="icon-lg"
            className="text-muted-foreground"
            aria-label={t("common.moreActions", {
              defaultValue: "More Actions",
            })}
            title={t("common.moreActions", { defaultValue: "More Actions" })}
            onClick={() => setActiveMenu(!activeMenu)}
          >
            <MoreHorizontal />
          </Button>

          {activeMenu && (
            <>
              <div
                className="fixed inset-0 z-10"
                onClick={() => setActiveMenu(false)}
              />
              <div className="absolute ltr:right-0 rtl:left-0 mt-2 w-52 bg-card border border-border rounded-xl shadow-xl z-20 p-1.5 animate-in fade-in zoom-in-95 duration-200">
                <button
                  onClick={() => {
                    onEdit(template);
                    setActiveMenu(false);
                  }}
                  className={menuItem}
                >
                  <Edit2 className="size-4 text-muted-foreground" />
                  {t("reports.edit")}
                </button>
                <button
                  onClick={() => {
                    onDuplicate(template);
                    setActiveMenu(false);
                  }}
                  className={menuItem}
                >
                  <Copy className="size-4 text-muted-foreground" />
                  {t("reports.duplicate")}
                </button>
                {onExport && (
                  <button
                    onClick={() => {
                      onExport(template);
                      setActiveMenu(false);
                    }}
                    className={menuItem}
                  >
                    <Download className="size-4 text-muted-foreground" />
                    {t("reports.exportWithTemplate")}
                  </button>
                )}
                <hr className="my-1 border-border" />
                <button
                  onClick={() => {
                    onDelete(template);
                    setActiveMenu(false);
                  }}
                  className={cn(
                    menuItem,
                    "text-destructive hover:bg-destructive/10",
                  )}
                >
                  <Trash2 className="size-4" />
                  {t("reports.delete")}
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {template.description && (
        <p className="-mt-1 line-clamp-2 text-sm text-muted-foreground">
          {template.description}
        </p>
      )}

      {/* Date range */}
      <div className="grid grid-cols-2 gap-3">
        <Input
          id={`from-${template.id}`}
          type="datetime-local"
          size="default"
          className="h-10"
          label={t("reports.filterBuilder.from")}
          value={fromDate}
          onChange={(e) => setFromDate(e.target.value)}
        />
        <Input
          id={`to-${template.id}`}
          type="datetime-local"
          size="default"
          className="h-10"
          label={t("reports.filterBuilder.to")}
          value={toDate}
          onChange={(e) => setToDate(e.target.value)}
        />
      </div>

      {dateError && (
        <div className="-mt-1 flex items-center gap-2 rounded-lg bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive animate-in fade-in slide-in-from-top-1 duration-200">
          <AlertCircle className="size-3.5" />
          {dateError}
        </div>
      )}

      {/* Filters / Sorting */}
      <div className="grid grid-cols-2 gap-3">
        <button
          onClick={() => setShowFilters(!showFilters)}
          aria-expanded={showFilters}
          className={cn(
            "flex h-10 items-center justify-between gap-2 rounded-lg border border-border bg-background px-3 text-sm font-medium text-foreground transition-colors hover:bg-muted",
            showFilters && "border-primary/40 bg-primary/5",
          )}
        >
          <span className="flex min-w-0 items-center gap-2">
            <Filter className="size-4 shrink-0 text-primary" />
            <span className="truncate">{t("reports.filters")}</span>
            {visibleFilterCount > 0 && (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-bold text-primary-foreground">
                {visibleFilterCount}
              </span>
            )}
          </span>
          <span className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
            {showFilters ? t("common.hide") : t("common.view")}
            <ChevronDown
              className={cn(
                "size-3.5 transition-transform duration-200",
                showFilters && "rotate-180",
              )}
            />
          </span>
        </button>

        <button
          onClick={() => setShowSorting(!showSorting)}
          aria-expanded={showSorting}
          className={cn(
            "flex h-10 items-center justify-between gap-2 rounded-lg border border-border bg-background px-3 text-sm font-medium text-foreground transition-colors hover:bg-muted",
            showSorting && "border-primary/40 bg-primary/5",
          )}
        >
          <span className="flex min-w-0 items-center gap-2">
            <ArrowUpDown className="size-4 shrink-0 text-primary" />
            <span className="truncate">{t("reports.sorting")}</span>
            {sorting.length > 0 && (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-bold text-primary-foreground">
                {sorting.length}
              </span>
            )}
          </span>
          <span className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
            {showSorting ? t("common.hide") : t("common.view")}
            <ChevronDown
              className={cn(
                "size-3.5 transition-transform duration-200",
                showSorting && "rotate-180",
              )}
            />
          </span>
        </button>
      </div>

      {showFilters && (
        <div className="rounded-xl border border-dashed border-border bg-muted/30 p-4 animate-in slide-in-from-top-2 duration-300">
          <FilterBuilder
            fields={getFields(template.data_source)}
            filters={filters}
            onChange={setFilters}
            enableAddFilter={false}
            onTimestampKeyChange={() => {}}
            showTimestampKey={false}
          />
        </div>
      )}

      {showSorting && (
        <div className="rounded-xl border border-dashed border-border bg-muted/30 p-4 animate-in slide-in-from-top-2 duration-300">
          <SortingConfig
            fields={getFields(template.data_source)}
            sorting={sorting}
            onChange={(s) => {
              setSorting(s);
            }}
            canAddRemove={false}
            canChangeField={false}
          />
        </div>
      )}

      {/* Actions */}
      <div className="mt-auto grid grid-cols-2 gap-3">
        <Button
          onClick={generateReport}
          disabled={!canGenerate || isGenerating}
          loading={isGenerating}
          size="xl"
          icon={!isGenerating && <Play className="size-3.5 fill-current" />}
        >
          {t("reports.generateReport")}
        </Button>
        <Button
          onClick={() => setShowExportDialog(true)}
          disabled={isGenerating}
          variant="outline"
          loading={isGenerating}
          size="xl"
          className="border"
          icon={!isGenerating && <Download />}
        >
          {t("reports.export")}
        </Button>
      </div>

      {/* Footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
        <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
          {template.is_public ? (
            <span className="flex items-center gap-1.5 text-blue-600 dark:text-blue-400">
              <Globe className="size-3.5" />
              {t("reports.public")}
            </span>
          ) : (
            <span className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400">
              <Lock className="size-3.5" />
              {t("reports.private")}
            </span>
          )}
          {template.created_by && (
            <span className="flex items-center gap-1.5">
              <User className="size-3.5" />
              {template.created_by.username}
            </span>
          )}
          <span className="flex items-center gap-1.5">
            <Calendar className="size-3.5" />
            {new Date(template.created_at).toLocaleDateString()}
          </span>
        </div>
        <Button
          variant="link"
          size="sm"
          className="h-auto px-0"
          onClick={() => onEdit(template)}
        >
          {t("reports.openReportBuilder")}
          <ArrowRight className="size-3.5 rtl:-rotate-180" />
        </Button>
      </div>
      <Modal
        isOpen={showPreview}
        onClose={() => setShowPreview(false)}
        onOpenChange={setShowPreview}
        className="max-h-[95vh] w-[95vw]"
        size="full"
      >
        <ModalHeader className="px-8 py-5 flex items-center justify-between bg-gradient-to-r from-[hsl(var(--primary)/0.05)] to-transparent">
          <div className="flex items-center gap-4">
            <div className={cn("p-2.5 rounded-xl shadow-sm", sourceInfo.color)}>
              <Icon className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-[hsl(var(--foreground))]">
                {i18n.language === "ar" && template.name_ar
                  ? template.name_ar
                  : template.name}
              </h2>
              <p className="text-sm text-[hsl(var(--muted-foreground))] mt-0.5 font-medium">
                {t("reports.previewResults")}
              </p>
            </div>
          </div>
        </ModalHeader>
        <ModalBody className="p-8">
          {template.data_source && previewData.length > 0 && (
            <div
              ref={previewRef}
              className="bg-[hsl(var(--card))] border border-[hsl(var(--border))] rounded-2xl shadow-sm overflow-hidden flex flex-col h-full"
            >
              <div className="px-6 py-4 bg-[hsl(var(--muted)/0.3)] border-b border-[hsl(var(--border))] flex items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                  <span className="text-xs font-bold text-[hsl(var(--foreground))] uppercase tracking-widest">
                    {t("reports.livePreview")}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <div className="px-3 py-1 rounded-full bg-[hsl(var(--background))] border border-[hsl(var(--border))] text-xs font-bold">
                    {reportTotalCount.toLocaleString()}{" "}
                    <span className="text-[hsl(var(--muted-foreground))] font-medium">
                      {t("reports.recordsFound")}
                    </span>
                  </div>
                </div>
              </div>
              <div className="p-6 flex-1 overflow-auto">
                <ReportPreview
                  data={displayData}
                  columns={template.config.columns}
                  fields={getFields(template.data_source)}
                  isLoading={false}
                  page={displayPage}
                  limit={DISPLAY_SIZE}
                  totalItems={reportTotalCount}
                  totalPages={displayTotalPages}
                  onPageChange={handlePageChange}
                />
              </div>
            </div>
          )}
        </ModalBody>
      </Modal>

      {/* Export Dialog */}
      <ExportDialog
        isOpen={showExportDialog}
        onClose={() => setShowExportDialog(false)}
        onExport={(format, options) =>
          exportMutation.mutateAsync({ format, options })
        }
        isExporting={exportMutation.isPending}
        dataSourceLabel={template.data_source}
        recordCount={previewData.length}
        previewData={previewData}
        columns={template.config.columns}
        fields={getFields(template.data_source)}
      />
    </div>
  );
};
