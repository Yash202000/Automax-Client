import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import type { AxiosInstance, InternalAxiosRequestConfig } from "axios";
import axios from "axios";

/**
 * The auth-refresh response interceptor (CS-11).
 *
 * Two things shape this suite:
 *
 * 1. The interceptor is attached when the module is first imported, and it
 *    keeps module-level state (`isRefreshing`, the queue of waiting requests,
 *    `isLoggingOut`). A test that left any of that set would change the next
 *    one, so every test re-imports the module through `loadClient` after
 *    `vi.resetModules()`.
 * 2. The refresh call is made with the bare `axios.post`, not with
 *    `apiClient`, so stubbing `axios.post` controls the refresh without
 *    touching the request under test.
 *
 * Requests are driven through the instance's own adapter, which is replaced
 * with a stub: that exercises the real interceptor chain without a network.
 */

type Client = {
  apiClient: AxiosInstance;
  setLoggingOut: (value: boolean) => void;
  API_URL: string;
};

const loadClient = async (): Promise<Client> => {
  vi.resetModules();
  return (await import("./client")) as unknown as Client;
};

/**
 * An axios-shaped 401, rejected with the request's own config.
 *
 * The real config has to be carried through rather than a `{ url }` stub:
 * the interceptor writes the refreshed token onto `config.headers` before
 * replaying, and reads `config._retry`.
 */
const unauthorized = (config: InternalAxiosRequestConfig) => {
  const error = new Error("Unauthorized") as Error & {
    response?: { status: number };
    config: InternalAxiosRequestConfig;
    isAxiosError: boolean;
  };
  error.isAxiosError = true;
  error.response = { status: 401 };
  error.config = config;
  return error;
};

let locationHref: string;

beforeEach(() => {
  localStorage.clear();
  // jsdom refuses real navigation, so `window.location` is replaced with a
  // plain object whose `href` the redirect can write and the test can read.
  locationHref = "";
  Object.defineProperty(window, "location", {
    configurable: true,
    writable: true,
    value: {
      pathname: "/incidents",
      get href() {
        return locationHref;
      },
      set href(value: string) {
        locationHref = value;
      },
    },
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("request interceptor", () => {
  it("attaches the stored token as a bearer header", async () => {
    const { apiClient } = await loadClient();
    localStorage.setItem("token", "stored-token");

    const adapter = vi.fn().mockResolvedValue({
      status: 200,
      data: {},
      headers: {},
      config: {},
    });
    apiClient.defaults.adapter = adapter;

    await apiClient.get("/incidents");

    expect(adapter.mock.calls[0][0].headers.Authorization).toBe(
      "Bearer stored-token",
    );
  });

  it("sends no Authorization header when there is no token", async () => {
    const { apiClient } = await loadClient();

    const adapter = vi.fn().mockResolvedValue({
      status: 200,
      data: {},
      headers: {},
      config: {},
    });
    apiClient.defaults.adapter = adapter;

    await apiClient.get("/incidents");

    expect(adapter.mock.calls[0][0].headers.Authorization).toBeUndefined();
  });

  it("sends the current language, so the API can localise its errors", async () => {
    const { apiClient } = await loadClient();

    const adapter = vi.fn().mockResolvedValue({
      status: 200,
      data: {},
      headers: {},
      config: {},
    });
    apiClient.defaults.adapter = adapter;

    await apiClient.get("/incidents");

    expect(adapter.mock.calls[0][0].headers["Accept-Language"]).toBeTruthy();
  });
});

describe("response interceptor: refresh on 401", () => {
  it("refreshes, stores the new tokens and replays the request", async () => {
    const { apiClient } = await loadClient();
    localStorage.setItem("token", "expired-token");
    localStorage.setItem("refreshToken", "refresh-token");

    const postSpy = vi.spyOn(axios, "post").mockResolvedValue({
      data: { data: { token: "new-token", refresh_token: "new-refresh" } },
    });

    // Fail once with a 401, then succeed on the replay.
    let call = 0;
    apiClient.defaults.adapter = vi.fn(async (config) => {
      call += 1;
      if (call === 1) throw unauthorized(config);
      return {
        status: 200,
        data: { ok: true },
        headers: {},
        config,
      } as never;
    });

    const response = await apiClient.get("/incidents");

    expect(response.data).toEqual({ ok: true });
    expect(postSpy).toHaveBeenCalledTimes(1);
    // The refreshed pair is persisted for the next page load.
    expect(localStorage.getItem("token")).toBe("new-token");
    expect(localStorage.getItem("refreshToken")).toBe("new-refresh");
    expect(call).toBe(2);
  });

  it("passes remember_me through, so the new session keeps its lifetime", async () => {
    const { apiClient } = await loadClient();
    localStorage.setItem("refreshToken", "refresh-token");
    localStorage.setItem("rememberMe", "true");

    const postSpy = vi.spyOn(axios, "post").mockResolvedValue({
      data: { data: { token: "new-token" } },
    });

    let call = 0;
    apiClient.defaults.adapter = vi.fn(async (config) => {
      call += 1;
      if (call === 1) throw unauthorized(config);
      return { status: 200, data: {}, headers: {}, config } as never;
    });

    await apiClient.get("/incidents");

    expect(postSpy.mock.calls[0][1]).toMatchObject({
      refresh_token: "refresh-token",
      remember_me: true,
    });
  });

  it("keeps the old refresh token when the response omits a new one", async () => {
    const { apiClient } = await loadClient();
    localStorage.setItem("refreshToken", "original-refresh");

    vi.spyOn(axios, "post").mockResolvedValue({
      data: { data: { token: "new-token" } },
    });

    let call = 0;
    apiClient.defaults.adapter = vi.fn(async (config) => {
      call += 1;
      if (call === 1) throw unauthorized(config);
      return { status: 200, data: {}, headers: {}, config } as never;
    });

    await apiClient.get("/incidents");

    expect(localStorage.getItem("refreshToken")).toBe("original-refresh");
  });

  it("refreshes once for several 401s and replays them all", async () => {
    const { apiClient } = await loadClient();
    localStorage.setItem("refreshToken", "refresh-token");

    // Hold the refresh open so all three requests queue behind it.
    let releaseRefresh: (value: unknown) => void = () => {};
    const refreshPromise = new Promise((resolve) => {
      releaseRefresh = resolve;
    });
    const postSpy = vi.spyOn(axios, "post").mockImplementation(
      async () =>
        refreshPromise.then(() => ({
          data: { data: { token: "new-token" } },
        })) as never,
    );

    const seen = new Set<string>();
    apiClient.defaults.adapter = vi.fn(async (config) => {
      const url = config.url ?? "";
      if (!seen.has(url)) {
        seen.add(url);
        throw unauthorized(config);
      }
      return { status: 200, data: { url }, headers: {}, config } as never;
    });

    const pending = Promise.all([
      apiClient.get("/a"),
      apiClient.get("/b"),
      apiClient.get("/c"),
    ]);

    await Promise.resolve();
    releaseRefresh(undefined);
    const results = await pending;

    // One refresh for three failures is the point of the queue.
    expect(postSpy).toHaveBeenCalledTimes(1);
    expect(results.map((r) => r.data.url).sort()).toEqual(["/a", "/b", "/c"]);
  });

  it("rejects the queued requests when the refresh fails", async () => {
    const { apiClient } = await loadClient();
    localStorage.setItem("refreshToken", "refresh-token");

    let failRefresh: (reason: unknown) => void = () => {};
    const refreshPromise = new Promise((_resolve, reject) => {
      failRefresh = reject;
    });
    vi.spyOn(axios, "post").mockImplementation(
      async () => refreshPromise as never,
    );

    apiClient.defaults.adapter = vi.fn(async (config) => {
      throw unauthorized(config);
    });

    const first = apiClient.get("/a");
    const second = apiClient.get("/b");
    // Both must settle, or a failed refresh would leave requests hanging.
    const settled = Promise.allSettled([first, second]);

    await Promise.resolve();
    failRefresh(new Error("refresh failed"));

    const results = await settled;
    expect(results[0].status).toBe("rejected");
    expect(results[1].status).toBe("rejected");
  });
});

describe("response interceptor: when it must not refresh", () => {
  const expectNoRefresh = async (url: string) => {
    const { apiClient } = await loadClient();
    localStorage.setItem("refreshToken", "refresh-token");
    const postSpy = vi.spyOn(axios, "post");

    apiClient.defaults.adapter = vi.fn(async (config) => {
      throw unauthorized(config);
    });

    await expect(apiClient.get(url)).rejects.toThrow();
    expect(postSpy).not.toHaveBeenCalled();
  };

  it("leaves a failed logout alone", async () => {
    await expectNoRefresh("/auth/logout");
  });

  it("leaves an AD login alone, so a retry cannot spend another OTP attempt", async () => {
    await expectNoRefresh("/ldap/login");
  });

  it("leaves a Nafath login alone", async () => {
    await expectNoRefresh("/auth/nafath/status");
  });

  it("does not refresh while logging out", async () => {
    const { apiClient, setLoggingOut } = await loadClient();
    localStorage.setItem("refreshToken", "refresh-token");
    const postSpy = vi.spyOn(axios, "post");
    setLoggingOut(true);

    apiClient.defaults.adapter = vi.fn(async (config) => {
      throw unauthorized(config);
    });

    await expect(apiClient.get("/incidents")).rejects.toThrow();
    expect(postSpy).not.toHaveBeenCalled();

    // Reset, or the flag leaks into the next import of this module.
    setLoggingOut(false);
  });

  it("passes through errors that are not 401", async () => {
    const { apiClient } = await loadClient();
    localStorage.setItem("refreshToken", "refresh-token");
    const postSpy = vi.spyOn(axios, "post");

    apiClient.defaults.adapter = vi.fn(async (config) => {
      const error = new Error("Server error") as Error & {
        response?: { status: number };
        config: unknown;
        isAxiosError: boolean;
      };
      error.isAxiosError = true;
      error.response = { status: 500 };
      error.config = config;
      throw error;
    });

    await expect(apiClient.get("/incidents")).rejects.toThrow();
    expect(postSpy).not.toHaveBeenCalled();
  });

  it("does not retry a request that has already been retried", async () => {
    const { apiClient } = await loadClient();
    localStorage.setItem("refreshToken", "refresh-token");
    const postSpy = vi.spyOn(axios, "post");

    // `_retry` is set by the interceptor itself before it replays a request,
    // so it is marked here on the config the adapter receives rather than
    // passed to `request`, which would not reach `error.config`.
    apiClient.defaults.adapter = vi.fn(async (config) => {
      (config as unknown as { _retry: boolean })._retry = true;
      throw unauthorized(config);
    });

    await expect(apiClient.get("/incidents")).rejects.toThrow();
    expect(postSpy).not.toHaveBeenCalled();
  });
});

describe("response interceptor: sending the user back to login", () => {
  it("clears stored auth and redirects when there is no refresh token", async () => {
    const { apiClient } = await loadClient();
    localStorage.setItem("token", "expired-token");
    localStorage.setItem("user", '{"id":"1"}');
    localStorage.setItem("auth-storage", "{}");

    apiClient.defaults.adapter = vi.fn(async (config) => {
      throw unauthorized(config);
    });

    await expect(apiClient.get("/incidents")).rejects.toThrow();

    // Nothing identifying may survive, or the next load looks signed in.
    expect(localStorage.getItem("token")).toBeNull();
    expect(localStorage.getItem("user")).toBeNull();
    expect(localStorage.getItem("auth-storage")).toBeNull();
    expect(locationHref).toBe("/login");
  });

  it("redirects when the refresh request itself returns 401", async () => {
    const { apiClient } = await loadClient();
    localStorage.setItem("refreshToken", "refresh-token");

    apiClient.defaults.adapter = vi.fn(async (config) => {
      throw unauthorized(config);
    });

    await expect(apiClient.get("/auth/refresh")).rejects.toThrow();
    expect(locationHref).toBe("/login");
  });

  it("redirects when the refresh call fails", async () => {
    const { apiClient } = await loadClient();
    localStorage.setItem("refreshToken", "refresh-token");
    vi.spyOn(axios, "post").mockRejectedValue(new Error("refresh failed"));

    apiClient.defaults.adapter = vi.fn(async (config) => {
      throw unauthorized(config);
    });

    await expect(apiClient.get("/incidents")).rejects.toThrow();
    expect(localStorage.getItem("token")).toBeNull();
    expect(locationHref).toBe("/login");
  });

  it("does not redirect when already on the login page", async () => {
    const { apiClient } = await loadClient();
    (window.location as unknown as { pathname: string }).pathname = "/login";

    apiClient.defaults.adapter = vi.fn(async (config) => {
      throw unauthorized(config);
    });

    await expect(apiClient.get("/incidents")).rejects.toThrow();

    // Storage is still cleared; only the navigation is skipped, so a failed
    // sign-in does not reload the page out from under the user.
    expect(locationHref).toBe("");
  });
});
