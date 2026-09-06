import { CliError } from "./errors.js";

export function isInteractive(): boolean {
  return Boolean(process.stdin.isTTY && process.stdout.isTTY);
}

export function parseBooleanOption(value: unknown): boolean | undefined {
  if (typeof value === "boolean") {
    return value;
  }

  if (typeof value !== "string") {
    return undefined;
  }

  const normalized = value.trim().toLowerCase();
  if (["true", "1", "yes", "y"].includes(normalized)) {
    return true;
  }

  if (["false", "0", "no", "n"].includes(normalized)) {
    return false;
  }

  throw new CliError(`Invalid boolean value: ${value}`);
}

export function parseNumberOption(value: unknown): number | undefined {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : undefined;
  }

  if (typeof value !== "string" || value.trim().length === 0) {
    return undefined;
  }

  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    throw new CliError(`Invalid number value: ${value}`);
  }

  return parsed;
}

export function parseCsvOption(value: unknown): string[] | undefined {
  if (typeof value !== "string" || value.trim().length === 0) {
    return undefined;
  }

  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export function parsePositiveNumberOption(
  value: unknown,
  fallback: number,
  optionName: string,
): number {
  const parsed = parseNumberOption(value) ?? fallback;
  if (parsed <= 0) {
    throw new CliError(`\`${optionName}\` must be a positive number.`);
  }
  return parsed;
}
