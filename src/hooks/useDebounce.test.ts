import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useDebounce } from "./useDebounce";

/**
 * Timers are faked so the suite runs in milliseconds instead of waiting out
 * real delays, and so each `advanceTimersByTime` is an exact assertion about
 * when the value is allowed to change.
 */
describe("useDebounce", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns the initial value straight away", () => {
    // No waiting on first render: a search box must show its starting value.
    const { result } = renderHook(() => useDebounce("first"));
    expect(result.current).toBe("first");
  });

  it("holds the old value until the delay has passed", () => {
    const { result, rerender } = renderHook(
      ({ value }) => useDebounce(value, 300),
      { initialProps: { value: "a" } },
    );

    rerender({ value: "b" });
    expect(result.current).toBe("a");

    act(() => {
      vi.advanceTimersByTime(299);
    });
    expect(result.current).toBe("a");

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current).toBe("b");
  });

  it("only emits the last value when changes come faster than the delay", () => {
    const { result, rerender } = renderHook(
      ({ value }) => useDebounce(value, 300),
      { initialProps: { value: "" } },
    );

    // Typing "abc": each keystroke restarts the timer, so the intermediate
    // values must never reach the consumer — this is what stops a request
    // per key press.
    for (const value of ["a", "ab", "abc"]) {
      rerender({ value });
      act(() => {
        vi.advanceTimersByTime(100);
      });
      expect(result.current).toBe("");
    }

    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(result.current).toBe("abc");
  });

  it("defaults to a 300ms delay", () => {
    const { result, rerender } = renderHook(({ value }) => useDebounce(value), {
      initialProps: { value: "a" },
    });

    rerender({ value: "b" });
    act(() => {
      vi.advanceTimersByTime(299);
    });
    expect(result.current).toBe("a");

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current).toBe("b");
  });

  it("honours a custom delay", () => {
    const { result, rerender } = renderHook(
      ({ value }) => useDebounce(value, 1000),
      { initialProps: { value: "a" } },
    );

    rerender({ value: "b" });
    act(() => {
      vi.advanceTimersByTime(999);
    });
    expect(result.current).toBe("a");

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current).toBe("b");
  });

  it("restarts the wait when the delay itself changes", () => {
    const { result, rerender } = renderHook(
      ({ value, delay }) => useDebounce(value, delay),
      { initialProps: { value: "a", delay: 300 } },
    );

    rerender({ value: "b", delay: 1000 });
    act(() => {
      vi.advanceTimersByTime(300);
    });
    // The effect depends on `delay` too, so the shorter timer was cleared.
    expect(result.current).toBe("a");

    act(() => {
      vi.advanceTimersByTime(700);
    });
    expect(result.current).toBe("b");
  });

  it("clears its timer on unmount", () => {
    const clearTimeoutSpy = vi.spyOn(globalThis, "clearTimeout");
    const { unmount, rerender } = renderHook(
      ({ value }) => useDebounce(value, 300),
      { initialProps: { value: "a" } },
    );

    rerender({ value: "b" });
    unmount();

    // A pending timer that outlives the component would set state on an
    // unmounted hook.
    expect(clearTimeoutSpy).toHaveBeenCalled();
  });

  it("works with values other than strings", () => {
    const first = { id: 1 };
    const second = { id: 2 };
    const { result, rerender } = renderHook(
      ({ value }) => useDebounce(value, 300),
      { initialProps: { value: first } },
    );

    rerender({ value: second });
    expect(result.current).toBe(first);

    act(() => {
      vi.advanceTimersByTime(300);
    });
    // Identity is preserved — the hook passes the value through untouched.
    expect(result.current).toBe(second);
  });

  it("emits a cleared value, so clearing a search restores the full list", () => {
    const { result, rerender } = renderHook(
      ({ value }) => useDebounce(value, 300),
      { initialProps: { value: "abc" } },
    );

    rerender({ value: "" });
    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(result.current).toBe("");
  });
});
