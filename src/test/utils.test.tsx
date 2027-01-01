import { describe, it, expect } from "vitest";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router-dom";
import { render, renderHook, screen, waitFor, createWrapper } from "./utils";

/**
 * The wrapper itself (CS-11), so a broken provider setup fails here with an
 * obvious message rather than in every test that depends on it.
 */

const Translated = () => {
  const { t } = useTranslation();
  return <p>{t("common.emptyState.retry")}</p>;
};

const Fetching = () => {
  const { data, isLoading } = useQuery({
    queryKey: ["wrapper-smoke"],
    queryFn: async () => "loaded",
  });
  return <p>{isLoading ? "loading" : data}</p>;
};

describe("test wrapper", () => {
  it("renders real translations, not key names", async () => {
    render(<Translated />);
    // The English value from the app's own en.json.
    expect(await screen.findByText("Retry")).toBeInTheDocument();
  });

  it("renders Arabic when asked, so RTL wording can be asserted", async () => {
    render(<Translated />, { language: "ar" });
    expect(await screen.findByText("إعادة المحاولة")).toBeInTheDocument();
  });

  it("provides a query client", async () => {
    render(<Fetching />);
    await waitFor(() => expect(screen.getByText("loaded")).toBeInTheDocument());
  });

  it("exposes the query client, so a test can seed the cache", async () => {
    const { queryClient } = render(<Fetching />);
    await waitFor(() =>
      expect(queryClient.getQueryData(["wrapper-smoke"])).toBe("loaded"),
    );
  });

  it("gives each render its own client, so cache cannot leak between tests", async () => {
    const first = render(<Fetching />);
    await waitFor(() =>
      expect(first.queryClient.getQueryData(["wrapper-smoke"])).toBe("loaded"),
    );
    first.unmount();

    const second = render(<Fetching />);
    expect(second.queryClient).not.toBe(first.queryClient);
    expect(second.queryClient.getQueryData(["wrapper-smoke"])).toBeUndefined();
  });

  it("works with renderHook via createWrapper", async () => {
    const { result } = renderHook(
      () =>
        useQuery({
          queryKey: ["hook-smoke"],
          queryFn: async () => 42,
        }),
      { wrapper: createWrapper() },
    );

    await waitFor(() => expect(result.current.data).toBe(42));
  });

  it("provides a router, so components using Link render", () => {
    render(<Link to="/incidents">Incidents</Link>);
    expect(screen.getByRole("link", { name: "Incidents" })).toBeInTheDocument();
  });

  it("starts at the route the test asks for", () => {
    const ShowPath = () => <p>{useLocation().pathname}</p>;
    render(<ShowPath />, { route: "/incidents/42" });
    expect(screen.getByText("/incidents/42")).toBeInTheDocument();
  });

  it("does not retry failed queries, so error states resolve at once", async () => {
    const { result } = renderHook(
      () =>
        useQuery({
          queryKey: ["failing"],
          queryFn: async () => {
            throw new Error("nope");
          },
        }),
      { wrapper: createWrapper() },
    );

    // With the app's retry settings this would take several seconds.
    await waitFor(() => expect(result.current.isError).toBe(true));
  });
});
