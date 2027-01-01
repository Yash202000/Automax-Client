import { classificationApi } from "@/api/admin";

import type { Workflow } from "@/types";
import { useQuery } from "@tanstack/react-query";

import {
  Copy,
  Download,
  Edit2,
  GitBranch,
  Settings2,
  Trash2,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { Button } from "@/ui/button";

interface WorkflowCardProps {
  workflow: Workflow;
  onEdit: (workflow: Workflow) => void;
  onDelete: (id: string) => void;
  onDuplicate: (id: string) => void;
  onExport: (id: string) => void;
}

export default function WorkflowCard({
  workflow,
  onEdit,
  onDelete,
  onDuplicate,
  onExport,
}: WorkflowCardProps) {
  const { data: classificationData } = useQuery({
    queryKey: ["admin", "classification", "tree", workflow.record_type],
    queryFn: () => classificationApi.getTree(workflow.record_type),
    enabled: !!workflow.record_type,
  });

  const classificationCount = classificationData?.data?.length || 0;
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();

  const stats = [
    { value: workflow.states_count || 0, label: t("workflows.states") },
    {
      value: workflow.transitions_count || 0,
      label: t("workflows.transitions"),
    },
    { value: classificationCount, label: t("workflows.classifications") },
  ];

  return (
    <div className="flex h-full flex-col gap-4 rounded-2xl border border-border bg-card p-5 transition-shadow duration-200 hover:shadow-lg hover:shadow-foreground/5">
      {/* Title */}
      <div className="flex items-center gap-3">
        <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <GitBranch className="size-5" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="truncate text-base font-semibold text-foreground">
              {i18n.language === "ar" && workflow.name_ar
                ? workflow.name_ar
                : workflow.name}
            </h3>
            {workflow.is_default && (
              <span className="rounded-md bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
                {t("workflows.default")}
              </span>
            )}
            {!workflow.is_active && (
              <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground">
                {t("workflows.inactive")}
              </span>
            )}
          </div>
          <p className="truncate font-mono text-xs text-muted-foreground">
            {workflow.code}
          </p>
        </div>
      </div>

      <p className="line-clamp-2 min-h-10 text-sm text-muted-foreground">
        {i18n.language === "ar" && workflow.description_ar
          ? workflow.description_ar
          : workflow.description || t("workflows.noDescription")}
      </p>

      {/* Metric tiles */}
      <div className="grid grid-cols-3 gap-2">
        {stats.map((s) => (
          <div
            key={s.label}
            className="rounded-xl border border-border/60 bg-muted/40 px-3 py-2.5"
          >
            <p className="text-xl font-semibold leading-6 text-foreground">
              {s.value}
            </p>
            <p className="truncate text-xs text-muted-foreground">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Actions */}
      <div className="mt-auto flex items-center justify-between gap-2 border-t border-border pt-3">
        <Button
          size="lg"
          className="px-3.5"
          icon={<Settings2 />}
          onClick={() => navigate(`/workflows/${workflow.id}`)}
        >
          {t("workflows.designWorkflow")}
        </Button>
        <div className="flex items-center">
          <Button
            variant="ghost"
            size="icon-lg"
            className="text-muted-foreground"
            aria-label={t("common.edit")}
            title={t("common.edit")}
            onClick={() => onEdit(workflow)}
          >
            <Edit2 />
          </Button>
          <Button
            variant="ghost"
            size="icon-lg"
            className="text-muted-foreground"
            aria-label={t("workflows.duplicateWorkflow")}
            title={t("workflows.duplicateWorkflow")}
            onClick={() => onDuplicate(workflow.id)}
          >
            <Copy />
          </Button>
          <Button
            variant="ghost"
            size="icon-lg"
            className="text-muted-foreground"
            aria-label={t("workflows.exportWorkflow")}
            title={t("workflows.exportWorkflow")}
            onClick={(e) => {
              e.stopPropagation();
              onExport(workflow.id);
            }}
          >
            <Download />
          </Button>
          <Button
            variant="ghost"
            size="icon-lg"
            className="text-destructive hover:bg-destructive/10 hover:text-destructive"
            aria-label={t("common.delete")}
            title={t("common.delete")}
            onClick={() => onDelete(workflow.id)}
          >
            <Trash2 />
          </Button>
        </div>
      </div>
    </div>
  );
}
