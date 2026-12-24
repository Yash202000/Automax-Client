import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { userApi } from "@/api/admin";
import type { User } from "@/types";
import { PaginatedSelect } from "./PaginatedSelect";

/**
 * Human-readable name for a user, falling back to username then email so a
 * record with no name set still renders something identifiable.
 */
const userDisplayName = (user: User): string => {
  const name = [user.first_name, user.last_name]
    .filter(Boolean)
    .join(" ")
    .trim();
  return name || user.username || user.email;
};

export interface UserPickerProps {
  /** Selected user id(s): a string/null when single, an array when multiple. */
  value: string | null | string[];
  onChange: (value: string | null | string[], users: User[]) => void;
  multiple?: boolean;
  /**
   * Users already known for the current `value` (e.g. a record's saved
   * assignee), so their names show before any search runs.
   */
  selectedUsers?: User[];
  /** Restrict results, e.g. to one department or role. */
  roleIds?: string[];
  departmentIds?: string[];
  /** Only active users. Defaults to true: inactive users can't take new work. */
  activeOnly?: boolean;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyMessage?: string;
  disabled?: boolean;
  error?: string;
  className?: string;
  allowClear?: boolean;
  /**
   * Override the option label, e.g. to prefix the call-availability dot.
   * Defaults to `userDisplayName`.
   */
  getLabel?: (user: User) => string;
  /** Ids to hide from the results, e.g. a user picked in a sibling field. */
  excludeIds?: string[];
  /**
   * Mark a user unselectable while still showing them, e.g. crew already
   * booked on the shift. Pair it with `getDescription` to say why.
   */
  isOptionDisabled?: (user: User) => boolean;
  /** Secondary line under a user's name in the list. */
  getDescription?: (user: User) => string | undefined;
}

/**
 * Async user picker (FE-05).
 *
 * Searches users on the server as you type and pages results in on scroll, so
 * every user in the organisation is reachable — replacing the fixed-limit
 * dropdowns that silently stopped at the first page.
 */
export function UserPicker({
  value,
  onChange,
  multiple = false,
  selectedUsers,
  roleIds,
  departmentIds,
  activeOnly = true,
  placeholder,
  searchPlaceholder,
  emptyMessage,
  disabled,
  error,
  className,
  allowClear,
  getLabel = userDisplayName,
  excludeIds,
  isOptionDisabled,
  getDescription,
}: UserPickerProps) {
  const { t } = useTranslation();

  // Join the filters to primitives so the memo below keeps a stable identity
  // across renders: a fresh [] or object literal each render would otherwise
  // rebuild fetchPage and the query key, refiring the search.
  const roleKey = (roleIds ?? []).join(",");
  const deptKey = (departmentIds ?? []).join(",");

  const fetchPage = useCallback(
    async ({
      page,
      limit,
      search,
    }: {
      page: number;
      limit: number;
      search: string;
    }) => {
      const res = await userApi.list(
        page,
        limit,
        search,
        roleKey ? roleKey.split(",") : [],
        deptKey ? deptKey.split(",") : [],
        [],
        [],
        undefined,
        undefined,
        undefined,
        activeOnly ? true : undefined,
      );
      return {
        data: res.data ?? [],
        page: res.page,
        total_pages: res.total_pages,
      };
    },
    // Reads the joined strings rather than the arrays, so the deps are
    // complete: a stale closure here would send the previous filters on the
    // refetch the changed query key triggers.
    [roleKey, deptKey, activeOnly],
  );

  return (
    <PaginatedSelect<User>
      queryKey={["users", "picker", roleKey, deptKey, activeOnly]}
      fetchPage={fetchPage}
      getId={(u) => u.id}
      getLabel={getLabel}
      getDescription={getDescription ?? ((u: User) => u.email || u.username)}
      value={value}
      onChange={(v, users) => onChange(v, users)}
      multiple={multiple}
      selectedItems={selectedUsers}
      excludeIds={excludeIds}
      isOptionDisabled={isOptionDisabled}
      placeholder={placeholder || t("users.selectUser", "Select user")}
      searchPlaceholder={
        searchPlaceholder || t("users.searchPlaceholder", "Search users…")
      }
      emptyMessage={emptyMessage || t("users.noUsersFound", "No users found")}
      disabled={disabled}
      error={error}
      className={className}
      allowClear={allowClear}
    />
  );
}

export default UserPicker;
