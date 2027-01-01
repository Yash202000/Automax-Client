import { describe, it, expect } from "vitest";
import {
  validateRequired,
  validateName,
  validateCode,
  validateRoleName,
  isSamePhoneNumber,
  getMobileNumberIssue,
} from "./validations";

describe("validateRequired", () => {
  it("accepts text", () => {
    expect(validateRequired("a")).toBe(true);
  });

  it.each([
    ["empty", ""],
    ["spaces", "   "],
    ["tab", "\t"],
    ["newline", "\n"],
  ])("rejects %s", (_label, value) => {
    expect(validateRequired(value)).toBe(false);
  });
});

describe("validateName", () => {
  it.each([
    ["letters and spaces", "Fire Station"],
    ["digits", "Station 12"],
    ["hyphen", "Al-Rajhi"],
    ["apostrophe", "O'Brien"],
    ["ampersand and parentheses", "Health & Safety (HQ)"],
    ["slash, comma, full stop", "Bldg. A/B, North"],
    ["double quote", 'The "Annex"'],
    // Trimmed before testing, so surrounding spaces do not matter.
    ["surrounding whitespace", "  Station  "],
  ])("accepts %s", (_label, value) => {
    expect(validateName(value)).toBe(true);
  });

  it.each([
    // The regex needs at least one character, and the trim empties these.
    ["empty", ""],
    ["only whitespace", "   "],
    ["underscore", "fire_station"],
    ["hash", "Station #1"],
    ["at sign", "ops@hq"],
    ["arabic letters", "محطة"],
  ])("rejects %s", (_label, value) => {
    expect(validateName(value)).toBe(false);
  });
});

describe("validateCode", () => {
  it.each([
    ["lowercase", "fire"],
    ["digits", "unit42"],
    ["underscore", "fire_unit"],
    ["hyphen", "fire-unit"],
  ])("accepts %s", (_label, value) => {
    expect(validateCode(value)).toBe(true);
  });

  it.each([
    ["uppercase", "Fire"],
    ["space", "fire unit"],
    ["empty", ""],
    ["full stop", "fire.unit"],
  ])("rejects %s", (_label, value) => {
    expect(validateCode(value)).toBe(false);
  });
});

describe("validateRoleName", () => {
  it.each([
    ["letters and spaces", "Station Officer"],
    ["ampersand", "Health & Safety"],
    ["parentheses", "Officer (Night)"],
    ["hyphen", "Sub-Officer"],
  ])("accepts %s", (_label, value) => {
    expect(validateRoleName(value)).toBe(true);
  });

  it.each([
    // Narrower than validateName: no apostrophe, comma, full stop or slash.
    ["apostrophe", "O'Brien"],
    ["comma", "Officer, Night"],
    ["full stop", "Sgt."],
    ["slash", "Officer/Driver"],
    ["empty", ""],
  ])("rejects %s", (_label, value) => {
    expect(validateRoleName(value)).toBe(false);
  });
});

describe("isSamePhoneNumber", () => {
  it("ignores formatting, comparing digits only", () => {
    expect(isSamePhoneNumber("+966 50 123 4567", "966-50-123-4567")).toBe(true);
    expect(isSamePhoneNumber("(050) 1234567", "0501234567")).toBe(true);
  });

  it("treats different digits as different numbers", () => {
    expect(isSamePhoneNumber("0501234567", "0501234568")).toBe(false);
  });

  it("is false when either side has no digits", () => {
    // Two blanks are not "the same number" — this guards a form that would
    // otherwise report a duplicate between two empty fields.
    expect(isSamePhoneNumber("", "")).toBe(false);
    expect(isSamePhoneNumber(undefined, undefined)).toBe(false);
    expect(isSamePhoneNumber("---", "---")).toBe(false);
    expect(isSamePhoneNumber("0501234567", "")).toBe(false);
  });

  it("handles missing arguments", () => {
    expect(isSamePhoneNumber("0501234567", undefined)).toBe(false);
    expect(isSamePhoneNumber()).toBe(false);
  });

  it("does not count the plus sign as a digit", () => {
    expect(isSamePhoneNumber("+966501234567", "966501234567")).toBe(true);
  });
});

describe("getMobileNumberIssue", () => {
  it("returns null for a valid number", () => {
    expect(getMobileNumberIssue("0501234567")).toBeNull();
    expect(getMobileNumberIssue("+966501234567")).toBeNull();
  });

  it("ignores spaces, dashes and parentheses", () => {
    expect(getMobileNumberIssue("+966 (50) 123-4567")).toBeNull();
  });

  it.each([
    ["letters", "05012345ab"],
    ["plus in the middle", "0501+234567"],
    ["symbol", "0501234567#"],
  ])("reports invalidFormat for %s", (_label, value) => {
    expect(getMobileNumberIssue(value)).toBe("invalidFormat");
  });

  it("reports tooShort below eight digits", () => {
    expect(getMobileNumberIssue("1234567")).toBe("tooShort");
    expect(getMobileNumberIssue("")).toBe("tooShort");
  });

  it("reports tooLong above fifteen digits", () => {
    expect(getMobileNumberIssue("1".repeat(16))).toBe("tooLong");
  });

  it("accepts the exact boundaries, matching the backend rule", () => {
    // 8 and 15 digits are both valid; the leading "+" is not counted.
    expect(getMobileNumberIssue("1".repeat(8))).toBeNull();
    expect(getMobileNumberIssue("1".repeat(15))).toBeNull();
    expect(getMobileNumberIssue(`+${"1".repeat(15)}`)).toBeNull();
  });
});
