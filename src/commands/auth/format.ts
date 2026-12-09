import type { DetailedUser } from "@halo-dev/api-client";
import stringWidth from "string-width";

import type { StoredMiniDocsProfile } from "../../shared/profile.js";
import type { ProfileCredentialDoctorReport } from "../../utils/config-store.js";
import { printDetailObject, printJson, printTable } from "../../utils/output.js";

function resolveTerminalWidth(): number {
  return process.stdout.columns && process.stdout.columns > 0 ? process.stdout.columns : 120;
}

function truncateDisplayText(value: string, maxWidth: number): string {
  if (maxWidth <= 0) {
    return "";
  }

  if (stringWidth(value) <= maxWidth) {
    return value;
  }

  if (maxWidth <= 3) {
    return ".".repeat(maxWidth);
  }

  let result = "";
  let width = 0;
  for (const character of value) {
    const nextWidth = stringWidth(character);
    if (width + nextWidth > maxWidth - 3) {
      break;
    }

    result += character;
    width += nextWidth;
  }

  return `${result}...`;
}

function getProfileListWidths(): number[] {
  const width = resolveTerminalWidth();
  const baseUrlWidth = Math.min(Math.max(28, Math.floor(width * 0.4)), 56);
  return [18, baseUrlWidth, 10, 6];
}

export function printAuthLoginSuccess(
  profile: StoredMiniDocsProfile,
  user: DetailedUser,
  json = false,
): void {
  if (json) {
    printJson({
      profile: profile.name,
      baseUrl: profile.baseUrl,
      user,
    });
    return;
  }

  process.stdout.write(
    `Logged in to ${profile.baseUrl} as ${user.user.spec.displayName ?? user.user.metadata.name} using profile ${profile.name}.\n`,
  );
}

export function printProfileList(
  activeProfile: string | undefined,
  profiles: StoredMiniDocsProfile[],
  json = false,
): void {
  if (json) {
    printJson({ activeProfile, profiles });
    return;
  }

  if (profiles.length === 0) {
    process.stdout.write("No MiniDocs profiles configured. Run `minidocs halo auth login` first.\n");
    return;
  }

  const rows = profiles.map((profile) => [
    profile.name,
    truncateDisplayText(profile.baseUrl, getProfileListWidths()[1]!),
    profile.auth.type,
    activeProfile === profile.name ? "*" : "",
  ]);

  printTable(["NAME", "BASE URL", "AUTH", "ACTIVE"], rows, getProfileListWidths(), false);
}

export function printStoredProfile(profile: StoredMiniDocsProfile, json = false): void {
  if (json) {
    printJson(profile);
    return;
  }

  printDetailObject(profile as unknown as Record<string, unknown>);
}

export function printProfileUseSuccess(profile: StoredMiniDocsProfile, json = false): void {
  if (json) {
    printJson({ activeProfile: profile.name, profile });
    return;
  }

  process.stdout.write(`Active profile set to ${profile.name}.\n`);
}

export function printProfileDeleteSuccess(
  name: string,
  activeProfile: string | undefined,
  json = false,
): void {
  if (json) {
    printJson({ deleted: true, name, activeProfile });
    return;
  }

  const activeMessage = activeProfile
    ? ` Active profile remains ${activeProfile}.`
    : " No active profile is selected now.";
  process.stdout.write(
    `Deleted profile ${name} and removed its saved credentials.${activeMessage}\n`,
  );
}

function formatDoctorStatus(
  status: ProfileCredentialDoctorReport["profiles"][number]["status"],
): string {
  if (status === "missing-credentials") {
    return "missing credentials";
  }

  if (status === "auth-type-mismatch") {
    return "auth type mismatch";
  }

  return "ok";
}

export function printProfileDoctorReport(
  report: ProfileCredentialDoctorReport,
  json = false,
): void {
  if (json) {
    printJson(report);
    return;
  }

  if (report.profiles.length === 0) {
    process.stdout.write("No MiniDocs profiles configured. Run `minidocs halo auth login` first.\n");
    return;
  }

  const rows = report.profiles.map((profile) => [
    profile.name,
    truncateDisplayText(profile.baseUrl, getProfileListWidths()[1]!),
    profile.authType,
    formatDoctorStatus(profile.status),
    report.activeProfile === profile.name ? "*" : "",
  ]);

  printTable(
    ["NAME", "BASE URL", "AUTH", "STATUS", "ACTIVE"],
    rows,
    [18, getProfileListWidths()[1]!, 10, 22, 6],
    false,
  );

  if (report.ok) {
    process.stdout.write("Profile credential check passed.\n");
    return;
  }

  process.stdout.write(
    "Profile credential issues detected. Run `minidocs halo auth login --profile <name>` to restore missing or mismatched credentials.\n",
  );
}
