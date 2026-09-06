import { describe, expect, it } from "vitest";

import { CliError } from "../errors.js";
import {
  parseBooleanOption,
  parseCsvOption,
  parseNumberOption,
  parsePositiveNumberOption,
} from "../options.js";

describe("parseBooleanOption", () => {
  it("passes through native booleans", () => {
    expect(parseBooleanOption(true)).toBe(true);
    expect(parseBooleanOption(false)).toBe(false);
  });

  it("accepts truthy strings", () => {
    for (const value of ["true", "1", "yes", "y", " TRUE "]) {
      expect(parseBooleanOption(value)).toBe(true);
    }
  });

  it("accepts falsy strings", () => {
    for (const value of ["false", "0", "no", "n", " NO "]) {
      expect(parseBooleanOption(value)).toBe(false);
    }
  });

  it("returns undefined for non-string input", () => {
    expect(parseBooleanOption(undefined)).toBeUndefined();
    expect(parseBooleanOption(42)).toBeUndefined();
  });

  it("throws on invalid string", () => {
    expect(() => parseBooleanOption("maybe")).toThrow(CliError);
  });
});

describe("parseNumberOption", () => {
  it("passes through finite numbers", () => {
    expect(parseNumberOption(3)).toBe(3);
  });

  it("parses numeric strings", () => {
    expect(parseNumberOption("3.5")).toBe(3.5);
    expect(parseNumberOption(" 7 ")).toBe(7);
  });

  it("returns undefined for empty or missing input", () => {
    expect(parseNumberOption(undefined)).toBeUndefined();
    expect(parseNumberOption("")).toBeUndefined();
    expect(parseNumberOption("   ")).toBeUndefined();
  });

  it("throws on non-numeric strings", () => {
    expect(() => parseNumberOption("abc")).toThrow(CliError);
  });
});

describe("parseCsvOption", () => {
  it("splits and trims comma-separated values", () => {
    expect(parseCsvOption("a, b,,c")).toEqual(["a", "b", "c"]);
  });

  it("returns undefined for empty input", () => {
    expect(parseCsvOption(undefined)).toBeUndefined();
    expect(parseCsvOption("")).toBeUndefined();
  });
});

describe("parsePositiveNumberOption", () => {
  it("falls back to the default", () => {
    expect(parsePositiveNumberOption(undefined, 20, "--size")).toBe(20);
  });

  it("parses positive values", () => {
    expect(parsePositiveNumberOption("5", 20, "--size")).toBe(5);
  });

  it("throws on non-positive values", () => {
    expect(() => parsePositiveNumberOption("0", 20, "--size")).toThrow(CliError);
    expect(() => parsePositiveNumberOption("-1", 20, "--size")).toThrow(CliError);
  });
});
