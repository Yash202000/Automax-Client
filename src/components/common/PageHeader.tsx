import type * as React from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/ui/button";

export interface PageHeaderProps {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  /** Page-level buttons, right side. Use `@/ui/button` size "xl". */
  actions?: React.ReactNode;
  /**
   * Back control: a route (`to`) or a handler (`onClick`).
   * `showLabel` renders a "← label" text link above the title (for pages
   * whose back link showed text); otherwise an arrow button before the title.
   */
  back?: {
    to?: string;
    onClick?: () => void;
    label: string;
    showLabel?: boolean;
  };
  /** Badges etc. shown inline after the title. */
  titleExtra?: React.ReactNode;
  className?: string;
}

function BackControl({ back }: { back: NonNullable<PageHeaderProps["back"]> }) {
  const arrow = <ArrowLeft className="rtl:-rotate-180" />;
  const props = back.showLabel
    ? {
        variant: "link" as const,
        size: "sm" as const,
        className: "h-auto px-0 text-muted-foreground hover:text-foreground",
      }
    : {
        variant: "outline" as const,
        size: "icon-lg" as const,
        className: "border",
        "aria-label": back.label,
        title: back.label,
      };
  const content = back.showLabel ? (
    <>
      {arrow}
      {back.label}
    </>
  ) : (
    arrow
  );
  return back.to ? (
    <Button asChild {...props}>
      <Link to={back.to}>{content}</Link>
    </Button>
  ) : (
    <Button {...props} onClick={back.onClick}>
      {content}
    </Button>
  );
}

/** Standard page title row: title + subtitle on the left, actions on the right. */
export function PageHeader({
  title,
  subtitle,
  actions,
  back,
  titleExtra,
  className,
}: PageHeaderProps) {
  const labelledBack = back?.showLabel;
  return (
    <div className={cn("space-y-3", className)}>
      {back && labelledBack && <BackControl back={back} />}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 items-center gap-4">
          {back && !labelledBack && <BackControl back={back} />}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold text-foreground">{title}</h1>
              {titleExtra}
            </div>
            {subtitle && (
              <p className="mt-1 text-muted-foreground">{subtitle}</p>
            )}
          </div>
        </div>
        {actions && (
          <div className="flex flex-wrap items-center gap-3 lg:justify-end">
            {actions}
          </div>
        )}
      </div>
    </div>
  );
}
