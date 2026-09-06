import { access, readFile, writeFile } from "node:fs/promises";
import { basename } from "node:path";

import { CliError } from "./errors.js";

export async function assertFileExists(filePath: string, optionName: string): Promise<void> {
  try {
    await access(filePath);
  } catch {
    throw new CliError(`File "${filePath}" (${optionName}) does not exist.`);
  }
}

export async function readFileBuffer(filePath: string): Promise<Buffer> {
  try {
    return await readFile(filePath);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error.";
    throw new CliError(`Failed to read file "${filePath}": ${message}`);
  }
}

export async function readFileText(filePath: string): Promise<string> {
  const buffer = await readFileBuffer(filePath);
  if (buffer.length >= 3 && buffer[0] === 0xef && buffer[1] === 0xbb && buffer[2] === 0xbf) {
    return buffer.subarray(3).toString("utf8");
  }
  return buffer.toString("utf8");
}

export async function writeOutputFile(filePath: string, data: Buffer | string): Promise<void> {
  try {
    await writeFile(filePath, data);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error.";
    throw new CliError(`Failed to write file "${filePath}": ${message}`);
  }
}

export function basenameOf(filePath: string): string {
  return basename(filePath);
}

export function resolveTimestamp(): string {
  const now = new Date();
  const pad = (part: number) => String(part).padStart(2, "0");
  return `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
}

export function resolveDefaultExportName(prefix: string, extension = "zip"): string {
  return `${prefix}-${resolveTimestamp()}.${extension}`;
}
