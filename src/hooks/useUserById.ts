import { useQuery, useQueries } from "@tanstack/react-query";
import { userApi } from "../api/admin";
import { useAuthStore } from "../stores/authStore";
import type { User } from "../types";

/**
 * One user by id (FE-05).
 *
 * Where a screen only needs a user's name for an id it already holds — an
 * assignee, a reporter — it should fetch that user, not a whole list. Results
 * are cached per id under the ["users"] prefix, so invalidating that prefix
 * after an edit refreshes them too.
 *
 * The signed-in user is served straight from `authStore`, which already holds
 * the full record: forms that default an owner or assignee to "me" would
 * otherwise re-request a user the app has had since login.
 */
export function useUserById(id: string | null | undefined) {
  const currentUser = useAuthStore((s) => s.user);
  const isCurrentUser = !!id && currentUser?.id === id;

  const query = useQuery({
    queryKey: ["users", "byId", id],
    queryFn: async () => {
      const res = await userApi.getById(id!);
      return res.data;
    },
    enabled: !!id && !isCurrentUser,
    staleTime: 5 * 60 * 1000,
  });

  return {
    user: isCurrentUser ? currentUser : query.data,
    // The store answer is immediate, and a disabled query never resolves.
    isLoading: isCurrentUser ? false : query.isLoading,
    error: query.error,
  };
}

/**
 * Several users by id, one request each, sharing the same cache entries as
 * `useUserById`. Use for a handful of ids (a table page's assignees), not as a
 * way to rebuild a full list.
 */
export function useUsersByIds(ids: Array<string | null | undefined>) {
  const currentUser = useAuthStore((s) => s.user);
  const unique = Array.from(new Set(ids.filter((x): x is string => !!x)));
  // The signed-in user comes from the store, as in `useUserById`.
  const toFetch = unique.filter((id) => id !== currentUser?.id);

  const results = useQueries({
    queries: toFetch.map((id) => ({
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
    if (r.data) byId.set(toFetch[i], r.data);
  });
  if (currentUser && unique.includes(currentUser.id)) {
    byId.set(currentUser.id, currentUser);
  }

  return {
    byId,
    isLoading: results.some((r) => r.isLoading),
  };
}
