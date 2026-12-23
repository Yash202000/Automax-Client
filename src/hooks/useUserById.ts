import { useQuery, useQueries } from "@tanstack/react-query";
import { userApi } from "../api/admin";
import type { User } from "../types";

/**
 * One user by id (FE-05).
 *
 * Where a screen only needs a user's name for an id it already holds — an
 * assignee, a reporter — it should fetch that user, not a whole list. Results
 * are cached per id under the ["users"] prefix, so invalidating that prefix
 * after an edit refreshes them too.
 */
export function useUserById(id: string | null | undefined) {
  const query = useQuery({
    queryKey: ["users", "byId", id],
    queryFn: async () => {
      const res = await userApi.getById(id!);
      return res.data;
    },
    enabled: !!id,
    staleTime: 5 * 60 * 1000,
  });

  return {
    user: query.data,
    isLoading: query.isLoading,
    error: query.error,
  };
}

/**
 * Several users by id, one request each, sharing the same cache entries as
 * `useUserById`. Use for a handful of ids (a table page's assignees), not as a
 * way to rebuild a full list.
 */
export function useUsersByIds(ids: Array<string | null | undefined>) {
  const unique = Array.from(new Set(ids.filter((x): x is string => !!x)));

  const results = useQueries({
    queries: unique.map((id) => ({
      queryKey: ["users", "byId", id],
      queryFn: async () => {
        const res = await userApi.getById(id);
        return res.data;
      },
      staleTime: 5 * 60 * 1000,
    })),
  });

  const byId = new Map<string, User>();
  results.forEach((r, i) => {
    if (r.data) byId.set(unique[i], r.data);
  });

  return {
    byId,
    isLoading: results.some((r) => r.isLoading),
  };
}
