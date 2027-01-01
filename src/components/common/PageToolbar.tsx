import type * as React from "react";
import { Filter, RefreshCw, Search, X } from "lucide-react";
import { InputGroupButton } from "@/ui/input-group";
import { cn } from "@/lib/utils";
import { Input } from "@/components/form";
import { Button } from "@/ui/button";

export interface PageToolbarProps {
  search?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
  /** Shows an X in the search box that empties it. */
  clearable?: boolean;
  /** Controls right of the search: FilterToggle, selects, RefreshButton. */
  children?: React.ReactNode;
  /** Expanded filter panel, shown under the bar. */
  panel?: React.ReactNode;
  className?: string;
}

/** Standard search + filter card that sits under PageHeader. */
export function PageToolbar({
  search,
  onSearchChange,
  searchPlaceholder,
  clearable,
  children,
  panel,
  className,
}: PageToolbarProps) {
  return (
    <div
      className={cn(
        "rounded-xl border border-border bg-card shadow-sm",
        className,
      )}
    >
      <div className="flex flex-col gap-4 p-4 sm:flex-row">
        {onSearchChange && (
          <div className="min-w-0 flex-1">
            <Input
              groupClassName="rounded-lg bg-muted/50 focus-within:bg-background"
              className="md:text-sm"
              leftIcon={<Search />}
              rightIcon={
                clearable && search ? (
                  <InputGroupButton
                    size="icon-xs"
                    className="text-muted-foreground/80 hover:bg-transparent hover:text-foreground"
                    aria-label="Clear search"
                    onClick={() => onSearchChange("")}
                  >
                    <X />
                  </InputGroupButton>
                ) : undefined
              }
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              value={search ?? ""}
              onChange={(e) => onSearchChange(e.target.value)}
            />
          </div>
        )}
        {children && (
          <div className="flex flex-wrap items-center gap-2">{children}</div>
        )}
      </div>
      {panel && <div className="border-t border-border p-5">{panel}</div>}
    </div>
  );
}

export interface FilterToggleProps {
  open: boolean;
  activeCount: number;
  onToggle: () => void;
  onClear?: () => void;
  /** When Clear shows. Defaults to activeCount > 0. */
  clearVisible?: boolean;
  label: React.ReactNode;
  clearLabel: React.ReactNode;
}

/** "Filter (n)" toggle with an optional "Clear" next to it. */
export function FilterToggle({
  open,
  activeCount,
  onToggle,
  onClear,
  clearVisible = activeCount > 0,
  label,
  clearLabel,
}: FilterToggleProps) {
  const active = open || activeCount > 0;
  return (
    <>
      <Button
        variant="outline"
        size="lg"
        onClick={onToggle}
        aria-expanded={open}
        icon={<Filter />}
        className={cn(
          "border px-3 font-medium",
          active &&
            "border-primary/30 bg-primary/10 text-primary hover:border-primary/30 hover:bg-primary/10 aria-expanded:bg-primary/10",
        )}
      >
        {label}
        {activeCount > 0 && (
          <span className="flex size-5 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
            {activeCount}
          </span>
        )}
      </Button>
      {clearVisible && onClear && (
        <Button
          variant="ghost"
          size="lg"
          onClick={onClear}
          icon={<X className="size-3.5" />}
          className="px-3 font-medium text-destructive hover:bg-destructive/10 hover:text-destructive"
        >
          {clearLabel}
        </Button>
      )}
    </>
  );
}

export interface RefreshButtonProps {
  onClick: () => void;
  loading?: boolean;
  label: React.ReactNode;
}

/** Muted "Refresh" text button for the toolbar. */
export function RefreshButton({ onClick, loading, label }: RefreshButtonProps) {
  return (
    <Button
      variant="ghost"
      size="lg"
      className="text-muted-foreground"
      onClick={onClick}
      loading={loading}
      icon={!loading ? <RefreshCw /> : undefined}
    >
      {label}
    </Button>
  );
}
