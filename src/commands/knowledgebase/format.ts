import stringWidth from "string-width";

import { printDetailObject, printJson, printPaginationFooter, printTable } from "../../utils/output.js";
import type {
  KnowledgeBase,
  KnowledgeBaseImportPreviewItem,
  KnowledgeBaseImportResultItem,
  KnowledgeBaseList,
  KnowledgeBaseStats,
} from "./types.js";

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

export function formatTimestamp(value: string | undefined): string {
  if (!value) {
    return "";
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  const pad = (part: number) => String(part).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function getKnowledgeBaseListWidths(): number[] {
  const width = resolveTerminalWidth();
  const nameWidth = 26;
  const displayNameWidth = Math.min(Math.max(20, Math.floor(width * 0.22)), 32);
  const slugWidth = 16;
  const visibleWidth = 8;
  const docsWidth = 6;
  const updatedWidth = 17;
  const reservedWidth =
    nameWidth + displayNameWidth + slugWidth + visibleWidth + docsWidth + updatedWidth + 12;
  const tagsWidth = Math.min(Math.max(14, width - reservedWidth), 26);
  return [nameWidth, displayNameWidth, slugWidth, visibleWidth, docsWidth, tagsWidth, updatedWidth];
}

export function printKnowledgeBaseList(list: KnowledgeBaseList, json = false): void {
  if (json) {
    printJson(list);
    return;
  }

  const widths = getKnowledgeBaseListWidths();
  const rows = list.items.map((item) => [
    item.metadata.name ?? "",
    truncateDisplayText(item.spec.displayName ?? "", widths[1]!),
    item.spec.slug ?? "",
    item.spec.publicVisible ? "public" : "private",
    String(item.status?.docCount ?? 0),
    truncateDisplayText((item.spec.tags ?? []).join(", "), widths[5]!),
    formatTimestamp(item.spec.updateTime),
  ]);

  printTable(["NAME", "DISPLAY NAME", "SLUG", "VISIBLE", "DOCS", "TAGS", "UPDATED"], rows, widths);
  printPaginationFooter({
    page: list.page,
    size: list.size,
    total: list.total,
    totalPages: list.totalPages,
    hasNext: list.hasNext,
    hasPrevious: list.hasPrevious,
    itemLabel: "knowledge base",
  });
}

export function printKnowledgeBase(knowledgeBase: KnowledgeBase, json = false): void {
  if (json) {
    printJson(knowledgeBase);
    return;
  }

  printDetailObject({
    ...knowledgeBase,
    spec: {
      ...knowledgeBase.spec,
    },
  } as unknown as Record<string, unknown>);
}

export function printKnowledgeBaseStats(stats: KnowledgeBaseStats, json = false): void {
  if (json) {
    printJson(stats);
    return;
  }

  printDetailObject({
    total: stats.total ?? 0,
    publicCount: stats.publicCount ?? 0,
    privateCount: stats.privateCount ?? 0,
    docCount: stats.docCount ?? 0,
    kbGrowth: stats.kbGrowth ?? 0,
    docGrowth: stats.docGrowth ?? 0,
    publicRatio: stats.publicRatio ?? "",
  });
}

export function printKnowledgeBaseExportSuccess(
  filePath: string,
  names: string[],
  json = false,
): void {
  if (json) {
    printJson({ exported: true, names, output: filePath });
    return;
  }

  process.stdout.write(
    `Exported ${names.length} knowledge base(s) to ${filePath}. Use \`minidocs halo knowledgebase import --file ${filePath}\` to restore them.\n`,
  );
}

export function printKnowledgeBaseImportPreview(
  items: KnowledgeBaseImportPreviewItem[],
  json = false,
): void {
  if (json) {
    printJson(items);
    return;
  }

  if (items.length === 0) {
    process.stdout.write("No importable knowledge bases found in the ZIP file.\n");
    return;
  }

  const rows = items.map((item) => [
    item.displayName,
    String(item.docCount),
    item.exists ? "yes (will overwrite)" : "no (will create)",
  ]);

  printTable(["DISPLAY NAME", "DOCS", "EXISTS"], rows, [36, 10, 24], false);
}

export function printKnowledgeBaseImportResult(
  items: KnowledgeBaseImportResultItem[],
  json = false,
): void {
  if (json) {
    printJson(items);
    return;
  }

  if (items.length === 0) {
    process.stdout.write("No knowledge bases were imported.\n");
    return;
  }

  const rows = items.map((item) => [
    item.displayName,
    item.imported ? "imported" : "skipped/failed",
    item.message ?? "",
  ]);

  printTable(["DISPLAY NAME", "RESULT", "MESSAGE"], rows, [36, 16, 56]);
}
