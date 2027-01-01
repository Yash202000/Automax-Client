import React from "react";
import { render, type RenderOptions } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { I18nextProvider } from "react-i18next";
import { MemoryRouter } from "react-router-dom";
import i18next, { type i18n as I18nType } from "i18next";
import { initReactI18next } from "react-i18next";
import { resources } from "@/i18n";

/**
 * The shared test wrapper (CS-11): render a component with the providers it
 * would have in the real app, so a test never fails on a missing context.
 *
 * Re-exports everything from Testing Library, so a test file only needs
 * `import { render, screen } from "@/test/utils"`.
 */

/**
 * A fresh i18n instance per test file, built from the app's real translation
 * resources rather than stubs — a test that asserts on visible text then
 * checks the string users actually see, and a missing key fails the test
 * instead of silently rendering the key name.
 *
 * Separate from the app's singleton (src/i18n) on purpose: that one reads
 * localStorage and sets document direction, which would make tests depend on
 * each other's language changes.
 */
export const createTestI18n = (language = "en"): I18nType => {
  const instance = i18next.createInstance();
  instance.use(initReactI18next).init({
    lng: language,
    fallbackLng: "en",
    resources,
    interpolation: { escapeValue: false },
  });
  return instance;
};

/**
 * A query client with retries off and caching disabled.
 *
 * Retries are the important part: the app retries failed queries, so a test
 * for an error state would otherwise wait out several backoff delays before
 * the error ever reached the component, and usually time out instead.
 */
export const createTestQueryClient = (): QueryClient =>
  new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        gcTime: 0,
        staleTime: 0,
        refetchOnWindowFocus: false,
      },
      mutations: { retry: false },
    },
  });

interface WrapperOptions extends Omit<RenderOptions, "wrapper"> {
  /** Language for this render; "ar" to check right-to-left wording. */
  language?: string;
  /** Supply one to inspect or seed the cache from the test. */
  queryClient?: QueryClient;
  /**
   * Where the router starts. Set it for a component that reads route params
   * or renders differently per path; the default suits everything else.
   */
  route?: string;
}

/**
 * Render with the app's providers. Returns Testing Library's result plus the
 * `queryClient` and `i18n` in use, so a test can seed cache data or switch
 * language without rebuilding the wrapper itself.
 */
export const renderWithProviders = (
  ui: React.ReactElement,
  {
    language = "en",
    queryClient,
    route = "/",
    ...options
  }: WrapperOptions = {},
) => {
  const client = queryClient ?? createTestQueryClient();
  const i18n = createTestI18n(language);

  // MemoryRouter rather than BrowserRouter: it keeps history in memory, so
  // a test never touches the real URL and cannot leak navigation into the
  // next one.
  const Wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={client}>
      <I18nextProvider i18n={i18n}>
        <MemoryRouter initialEntries={[route]}>{children}</MemoryRouter>
      </I18nextProvider>
    </QueryClientProvider>
  );

  return {
    ...render(ui, { wrapper: Wrapper, ...options }),
    queryClient: client,
    i18n,
  };
};

/**
 * The same providers as a wrapper component, for `renderHook`, which takes a
 * wrapper rather than a rendered element.
 */
export const createWrapper = (options: WrapperOptions = {}) => {
  const client = options.queryClient ?? createTestQueryClient();
  const i18n = createTestI18n(options.language ?? "en");

  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={client}>
      <I18nextProvider i18n={i18n}>
        <MemoryRouter initialEntries={[options.route ?? "/"]}>
          {children}
        </MemoryRouter>
      </I18nextProvider>
    </QueryClientProvider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export * from "@testing-library/react";
export { renderWithProviders as render };
