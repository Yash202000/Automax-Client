import { describe, expect, it } from "vitest";
import {
  calculateHaversineDistanceMeters,
  formatDistance,
} from "./geoDistance";

describe("geoDistance", () => {
  it("returns 0 for identical points", () => {
    expect(calculateHaversineDistanceMeters(24.7, 46.7, 24.7, 46.7)).toBe(0);
  });

  it("computes ~111 km per degree of latitude", () => {
    const d = calculateHaversineDistanceMeters(0, 0, 1, 0);
    expect(d).toBeGreaterThan(111_000);
    expect(d).toBeLessThan(111_400);
  });

  it("formats meters and kilometers", () => {
    expect(formatDistance(450)).toBe("450 m");
    expect(formatDistance(1200)).toBe("1.2 km");
  });
});
