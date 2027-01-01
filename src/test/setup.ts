import "@testing-library/jest-dom/vitest";
import { afterEach, vi } from "vitest";
import { cleanup } from "@testing-library/react";

/**
 * Runs before every test file (see vitest.config.ts `setupFiles`).
 *
 * Everything here is about isolation: a test that leaves a rendered tree, a
 * stored token or a stubbed function behind would change the result of the
 * next one, and that kind of failure is painful to track down.
 */

afterEach(() => {
  // Unmount anything rendered, so queries in the next test cannot find
  // leftover DOM and `document.body` starts empty.
  cleanup();
  // Drop stubs and spies, and restore original implementations.
  vi.restoreAllMocks();
  // The API client reads tokens straight from localStorage, so a token left
  // by one test would otherwise leak into the next.
  localStorage.clear();
  sessionStorage.clear();
});

/**
 * jsdom implements neither of these, and both are called during normal
 * rendering — `matchMedia` by anything responsive or theme-aware, and
 * `ResizeObserver` by charts and virtualised lists. Without them a component
 * test fails on a missing global rather than on its own behaviour.
 */
if (!window.matchMedia) {
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
}

if (!window.ResizeObserver) {
  window.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
}
