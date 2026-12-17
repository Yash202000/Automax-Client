import type { Query, QueryClient } from "@tanstack/react-query";

export const EO_CHANGED_EVENT = "eo_changed";

const EO_LIVE_SCOPES = new Set([
  "list",
  "search",
  "my-assigned",
  "detail",
  "transitions",
  "children",
  "history",
  "files",
  "tracker",
]);

const EO_REFRESH_MS = 30 * 1000;

export const eoLiveQuery = {
  refetchOnWindowFocus: true,
  refetchInterval: (query: Pick<Query, "state">) =>
    query.state.status === "error" ? (false as const) : EO_REFRESH_MS,
};

export const refreshEoLive = (queryClient: QueryClient) =>
  queryClient.invalidateQueries({
    predicate: ({ queryKey }) =>
      queryKey[0] === "eo" && EO_LIVE_SCOPES.has(String(queryKey[1])),
  });
