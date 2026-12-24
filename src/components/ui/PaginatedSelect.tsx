import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Check, ChevronDown, Loader2, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useDebounce } from "@/hooks/useDebounce";
import {
  PICKER_DEBOUNCE_MS,
  PICKER_PAGE_SIZE,
  pickerTermFor,
} from "@/constants/pickers";

/** Max height of the dropdown panel, in px; matches `max-h-60` on the list. */
const PANEL_MAX_HEIGHT = 288;

/** One page of results, as the paginated list APIs return them. */
export interface PickerPage<T> {
  data: T[];
  page: number;
  total_pages: number;
}

export interface PaginatedSelectProps<T> {
  /** Stable key prefix for the search query, e.g. ["users", "assignee"]. */
  queryKey: readonly unknown[];
  /** Fetch one page of results for a (possibly empty) search term. */
  fetchPage: (args: {
    page: number;
    limit: number;
    search: string;
  }) => Promise<PickerPage<T>>;
  /** Identity of a record, used for selection and de-duplication. */
  getId: (item: T) => string;
  /** Text shown for a record in the list and in the closed control. */
  getLabel: (item: T) => string;
  /** Optional secondary line under the label. */
  getDescription?: (item: T) => string | undefined;

  /** Selected id(s). A string (or null) when single, an array when multiple. */
  value: string | null | string[];
  onChange: (value: string | null | string[], items: T[]) => void;
  /** Allow more than one selection. */
  multiple?: boolean;

  /**
   * Records already known to the caller for the current `value` — e.g. the
   * assignee a record was saved with. They keep their labels visible before
   * any search has run, and selections survive a term that excludes them.
   */
  selectedItems?: T[];
  /**
   * Ids to hide from the results, e.g. a user who is already picked in a
   * sibling field. Filtered from the rendered list, not from the request.
   */
  excludeIds?: string[];
  /**
   * Mark a record unselectable, e.g. crew already booked on the shift. It
   * still renders (greyed, with its `getDescription` line explaining why) so
   * the reason is visible rather than the record silently missing.
   */
  isOptionDisabled?: (item: T) => boolean;

  placeholder?: string;
  searchPlaceholder?: string;
  emptyMessage?: string;
  disabled?: boolean;
  error?: string;
  className?: string;
  /** Render the control full width (default) or inline. */
  allowClear?: boolean;
}

/**
 * Select for lists too large to download in full (FE-05).
 *
 * Searches on the server as you type (debounced) and pages results in on
 * scroll, so any record is reachable however large the list grows — rather
 * than silently showing only the first page. `UserPicker` wraps this for
 * users; pass a different `fetchPage` for departments, roles and so on.
 */
export function PaginatedSelect<T>({
  queryKey,
  fetchPage,
  getId,
  getLabel,
  getDescription,
  value,
  onChange,
  multiple = false,
  selectedItems,
  excludeIds,
  isOptionDisabled,
  placeholder,
  searchPlaceholder,
  emptyMessage,
  disabled = false,
  error,
  className,
  allowClear = true,
}: PaginatedSelectProps<T>) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const selectedIds = useMemo(
    () => (Array.isArray(value) ? value : value ? [value] : []),
    [value],
  );

  // Labels for the current selection come from `selectedItems` plus whatever
  // the open list holds. `onChange` hands the chosen records back to the
  // caller, so the caller can pass them straight back as `selectedItems` and
  // a selection keeps its label even once the search no longer returns it.
  // Deriving this rather than caching it keeps the component free of state
  // that could fall out of step with `value`.
  // Records the user has picked in this session. Choosing from search results
  // clears the term, and the default results that come back need not contain
  // that record — without remembering it here its label would fall back to a
  // raw id. Keyed by id, so it never grows beyond the records picked.
  const pickedRef = useRef(new Map<string, T>());

  const known = useMemo(() => {
    const merged = new Map<string, T>(pickedRef.current);
    for (const item of selectedItems ?? []) merged.set(getId(item), item);
    return merged;
  }, [selectedItems, getId]);

  const debouncedSearch = useDebounce(search, PICKER_DEBOUNCE_MS);
  const searchTerm = pickerTermFor(debouncedSearch);

  const {
    data,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isLoading,
    isError,
  } = useInfiniteQuery({
    // The term is part of the key, so react-query discards superseded
    // responses: an older reply belongs to a different key and can never
    // overwrite a newer search's results.
    queryKey: [...queryKey, searchTerm],
    queryFn: ({ pageParam = 1 }) =>
      fetchPage({
        page: pageParam,
        limit: PICKER_PAGE_SIZE,
        search: searchTerm,
      }),
    getNextPageParam: (lastPage) =>
      lastPage.page < lastPage.total_pages ? lastPage.page + 1 : undefined,
    initialPageParam: 1,
    enabled: open && !disabled,
    // Reopening the dropdown must not refetch the pages already loaded: with
    // the defaults, every loaded page is refetched at once when the list
    // reopens, so scrolling to page 3, closing and reopening fires three
    // requests before the user has done anything.
    //
    // `staleTime` is what prevents that here. This select is never unmounted
    // between opens — `enabled` toggles with `open` instead — and going from
    // disabled to enabled refetches every page that has gone stale, which
    // `refetchOnMount` does not cover because no mount takes place.
    //
    // An explicit invalidation of the ["users"] key (after a user is added or
    // edited) still refetches immediately: invalidation marks the data stale
    // and refetches regardless of this window. What it suppresses is only the
    // automatic re-request on reopen.
    staleTime: 5 * 60 * 1000,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
  });

  const excludeKey = (excludeIds ?? []).join(",");
  const items = useMemo(() => {
    const all = data?.pages.flatMap((p) => p.data) ?? [];
    if (!excludeKey) return all;
    const hidden = new Set(excludeKey.split(","));
    return all.filter((item) => !hidden.has(getId(item)));
    // `excludeKey` stands in for `excludeIds` so a fresh array each render
    // does not rebuild this list.
  }, [data, excludeKey, getId]);

  // What the dropdown actually lists: the current selection first, then
  // everything else.
  //
  // Only while the search box is empty. Once the user is searching, pinning
  // a selected record that does not match what they typed would push the
  // real matches down the list, so results stay in the server's order.
  //
  // Selected records are taken from `known` (the caller's `selectedItems`)
  // rather than from the loaded pages, so a selection still appears at the
  // top when it sits on a page that has not been fetched.
  //
  // The order is fixed when the dropdown opens and held until it closes:
  // `pinnedIds` is a snapshot, not the live selection. Sorting on the live
  // selection would make a row jump to the top the instant it is ticked,
  // pulling the next row under the pointer, so a second click would land on
  // the wrong record. Picking several users in a row has to be safe, so the
  // list stays still while it is open and re-sorts on the next open.
  const [pinnedIds, setPinnedIds] = useState<string[]>([]);

  useEffect(() => {
    if (open) setPinnedIds(selectedIds);
    // Deliberately keyed on `open` alone: re-running this when the selection
    // changes is exactly the jumping behaviour described above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const pinnedKey = pinnedIds.join(",");
  const isPinning = !searchTerm && pinnedIds.length > 0;
  const visibleItems = useMemo(() => {
    if (searchTerm) return items;
    if (pinnedIds.length === 0) return items;

    const pinned: T[] = [];
    const seen = new Set<string>();
    // Pinned records come from `known`, which never passes through the
    // `excludeIds` filter applied to `items` — without this check an excluded
    // id that happens to be selected would still be listed.
    const hidden = new Set(excludeKey ? excludeKey.split(",") : []);
    for (const id of pinnedIds) {
      if (hidden.has(id)) continue;
      const item = known.get(id) ?? items.find((x) => getId(x) === id);
      if (item && !seen.has(id)) {
        pinned.push(item);
        seen.add(id);
      }
    }
    const rest = items.filter((item) => !seen.has(getId(item)));
    return [...pinned, ...rest];
    // `pinnedKey` stands in for `pinnedIds` so a fresh array each render
    // does not rebuild this list.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, known, searchTerm, pinnedKey, excludeKey, getId]);

  // Fetch the next page when the user scrolls to the end of the list.
  //
  // `requestedPageRef` is what stops a runaway loop: while a page is loading
  // the list is still scrolled to the bottom, so the handler fires again on
  // the next scroll event (and React Query re-renders during the fetch).
  // Recording the page we have already asked for makes a second request for
  // it a no-op, so each page is fetched exactly once however often this runs.
  const requestedPageRef = useRef(1);

  // Reset on close AND on a new term: a new search starts from one loaded
  // page, so a guard left at the old term's page number would block its
  // page 2 (`requestedPageRef.current >= nextPage`).
  useEffect(() => {
    requestedPageRef.current = 1;
  }, [open, searchTerm]);

  const handleListScroll = useCallback(
    (e: React.UIEvent<HTMLDivElement>) => {
      if (!hasNextPage || isFetchingNextPage) return;
      const { scrollTop, scrollHeight, clientHeight } = e.currentTarget;
      if (scrollHeight <= clientHeight) return;
      if (scrollTop + clientHeight < scrollHeight - 24) return;

      const loadedPages = data?.pages.length ?? 1;
      const nextPage = loadedPages + 1;
      if (requestedPageRef.current >= nextPage) return;
      requestedPageRef.current = nextPage;
      fetchNextPage();
    },
    [hasNextPage, isFetchingNextPage, fetchNextPage, data],
  );

  // The panel is portalled to <body> so a scrollable ancestor (every modal
  // body is `overflow-y-auto`) cannot clip it. That means positioning it
  // against the viewport by hand, and re-measuring whenever anything moves.
  const [panelRect, setPanelRect] = useState<{
    top: number;
    left: number;
    width: number;
    openUp: boolean;
  } | null>(null);

  useEffect(() => {
    if (!open) {
      setPanelRect(null);
      return;
    }
    const measure = () => {
      const el = containerRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      // Flip above the control when there is not room below for the panel.
      const below = window.innerHeight - r.bottom;
      const openUp = below < PANEL_MAX_HEIGHT && r.top > below;
      setPanelRect({
        top: openUp ? r.top : r.bottom,
        left: r.left,
        width: r.width,
        openUp,
      });
    };
    measure();
    // `true` for the capture phase: catches scrolling of any ancestor, which
    // is what moves the trigger inside a modal body.
    window.addEventListener("scroll", measure, true);
    window.addEventListener("resize", measure);
    return () => {
      window.removeEventListener("scroll", measure, true);
      window.removeEventListener("resize", measure);
    };
  }, [open]);

  // Exclusions are applied after the fetch, so a page can arrive fully hidden
  // (every id excluded). The list then has nothing to scroll, the scroll
  // handler never fires, and paging stalls with results still unseen. Pull the
  // next page until something is visible or the list runs out.
  useEffect(() => {
    if (!open || !hasNextPage || isFetchingNextPage) return;
    if (items.length > 0) return;
    const loadedPages = data?.pages.length ?? 0;
    if (loadedPages === 0) return;
    const nextPage = loadedPages + 1;
    if (requestedPageRef.current >= nextPage) return;
    requestedPageRef.current = nextPage;
    fetchNextPage();
  }, [
    open,
    items.length,
    hasNextPage,
    isFetchingNextPage,
    data,
    fetchNextPage,
  ]);

  // Close on outside click. The panel lives outside `containerRef` now, so it
  // has to be checked separately or every click inside it would close it.
  const panelRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (containerRef.current?.contains(target)) return;
      if (panelRef.current?.contains(target)) return;
      setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  // Focus the search box once the dropdown has mounted. Not a debounce: it
  // waits for the element to exist before focusing it.
  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => searchRef.current?.focus(), 50);
    return () => clearTimeout(timer);
  }, [open]);

  const itemsForIds = useCallback(
    (ids: string[]) => {
      const pool = new Map<string, T>(known);
      for (const item of items) pool.set(getId(item), item);
      return ids
        .map((id) => pool.get(id))
        .filter((x): x is T => x !== undefined);
    },
    [known, items, getId],
  );

  const handleSelect = (item: T) => {
    if (isOptionDisabled?.(item)) return;
    const id = getId(item);
    // Remember it so its label survives the search being cleared.
    pickedRef.current.set(id, item);
    if (multiple) {
      const next = selectedIds.includes(id)
        ? selectedIds.filter((x) => x !== id)
        : [...selectedIds, id];
      onChange(next, itemsForIds(next));
    } else {
      const next = selectedIds[0] === id ? null : id;
      onChange(next, next ? itemsForIds([next]) : []);
      setOpen(false);
      setSearch("");
    }
  };

  const clearAll = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange(multiple ? [] : null, []);
  };

  const selectedLabels = useMemo(() => {
    // Read `pickedRef` here rather than relying on `known`: that memo keys on
    // `selectedItems`, so a pick made in this session would not rebuild it,
    // and the label would fall back to a raw id once the results changed.
    const pool = new Map<string, T>(pickedRef.current);
    for (const [id, item] of known) pool.set(id, item);
    for (const item of items) pool.set(getId(item), item);
    return selectedIds.map((id) => {
      const item = pool.get(id);
      return item ? getLabel(item) : id;
    });
  }, [selectedIds, known, items, getId, getLabel]);

  const summary =
    selectedLabels.length === 0
      ? ""
      : selectedLabels.length === 1
        ? selectedLabels[0]
        : t("pickers.nSelected", "{{count}} selected", {
            count: selectedLabels.length,
          });

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-sm text-start transition-colors",
          "bg-[hsl(var(--background))] border-[hsl(var(--border))]",
          "focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))]",
          disabled && "opacity-50 cursor-not-allowed",
          error && "border-red-500",
        )}
      >
        <span
          className={cn(
            "truncate",
            !summary && "text-[hsl(var(--muted-foreground))]",
          )}
        >
          {summary || placeholder || t("common.select", "Select")}
        </span>
        <span className="flex items-center gap-1 shrink-0">
          {allowClear && selectedIds.length > 0 && !disabled && (
            <X
              className="w-4 h-4 text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))]"
              onClick={clearAll}
            />
          )}
          <ChevronDown className="w-4 h-4 text-[hsl(var(--muted-foreground))]" />
        </span>
      </button>

      {error && <p className="mt-1 text-xs text-red-500">{error}</p>}

      {open &&
        panelRect &&
        createPortal(
          <div
            ref={panelRef}
            style={{
              position: "fixed",
              top: panelRect.openUp ? undefined : panelRect.top + 4,
              bottom: panelRect.openUp
                ? window.innerHeight - panelRect.top + 4
                : undefined,
              left: panelRect.left,
              width: panelRect.width,
            }}
            // Above the modal layer (z-[1001]); matches the portalled
            // mention dropdown, which sits at the same level.
            className="z-[9999] rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--background))] shadow-lg"
          >
            <div className="relative p-2 border-b border-[hsl(var(--border))]">
              <Search className="absolute start-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[hsl(var(--muted-foreground))]" />
              <input
                ref={searchRef}
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={
                  searchPlaceholder || t("common.searchPlaceholder", "Search…")
                }
                className="w-full ps-8 pe-2 py-1.5 text-sm bg-[hsl(var(--muted)/0.5)] border border-[hsl(var(--border))] rounded-md focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)]"
              />
            </div>

            <div
              ref={listRef}
              onScroll={handleListScroll}
              className="max-h-60 overflow-y-auto py-1"
            >
              {isLoading ? (
                <div className="flex items-center justify-center gap-2 py-6 text-sm text-[hsl(var(--muted-foreground))]">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {t("common.loading", "Loading…")}
                </div>
              ) : isError ? (
                <div className="py-6 text-center text-sm text-red-500">
                  {t("common.errorOccurred", "Something went wrong")}
                </div>
              ) : visibleItems.length === 0 ? (
                <div className="py-6 text-center text-sm text-[hsl(var(--muted-foreground))]">
                  {emptyMessage || t("common.noResults", "No results")}
                </div>
              ) : (
                <>
                  {visibleItems.map((item, index) => {
                    const id = getId(item);
                    const isSelected = selectedIds.includes(id);
                    const description = getDescription?.(item);
                    // Rule off the pinned block so it reads as a group rather
                    // than as the first few results.
                    // The rule sits under the pinned block, which is the
                    // snapshot taken on open — not the live selection.
                    const next = visibleItems[index + 1];
                    const isPinned = pinnedIds.includes(id);
                    const endsPinnedBlock =
                      isPinning &&
                      isPinned &&
                      next !== undefined &&
                      !pinnedIds.includes(getId(next));
                    const optionDisabled = isOptionDisabled?.(item) ?? false;
                    return (
                      <button
                        key={id}
                        type="button"
                        disabled={optionDisabled}
                        onClick={() => handleSelect(item)}
                        className={cn(
                          "w-full flex items-start justify-between gap-2 px-3 py-2 text-sm text-start transition-colors",
                          optionDisabled
                            ? "opacity-50 cursor-not-allowed"
                            : isSelected
                              ? "bg-[hsl(var(--primary)/0.12)] hover:bg-[hsl(var(--primary)/0.18)]"
                              : "hover:bg-[hsl(var(--muted)/0.6)]",
                          endsPinnedBlock &&
                            "border-b border-[hsl(var(--border))]",
                        )}
                      >
                        <span className="min-w-0">
                          <span
                            className={cn(
                              "block truncate",
                              isSelected
                                ? "font-medium text-[hsl(var(--primary))]"
                                : "text-[hsl(var(--foreground))]",
                            )}
                          >
                            {getLabel(item)}
                          </span>
                          {description && (
                            <span className="block truncate text-xs text-[hsl(var(--muted-foreground))]">
                              {description}
                            </span>
                          )}
                        </span>
                        {isSelected && (
                          <Check className="w-4 h-4 shrink-0 text-[hsl(var(--primary))]" />
                        )}
                      </button>
                    );
                  })}
                  {isFetchingNextPage && (
                    <div className="flex items-center justify-center gap-2 py-2 text-xs text-[hsl(var(--muted-foreground))]">
                      <Loader2 className="w-3 h-3 animate-spin" />
                      {t("common.loading", "Loading…")}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}

export default PaginatedSelect;
