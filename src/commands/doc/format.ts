import stringWidth from "string-width";

import {
  printDetailObject,
  printJson,
  printPaginationFooter,
  printTable,
} from "../../utils/output.js";
import type { DocTreeNode, KnowledgeBaseDoc, KnowledgeBaseDocList } from "./types.js";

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

function getDocListWidths(): number[] {
  const width = resolveTerminalWidth();
  const nameWidth = 24;
  const titleWidth = Math.min(Math.max(24, Math.floor(width * 0.26)), 40);
  const phaseWidth = 10;
  const priorityWidth = 8;
  const updatedWidth = 17;
  const reservedWidth = nameWidth + titleWidth + phaseWidth + priorityWidth + updatedWidth + 12;
  const slugWidth = Math.min(Math.max(12, width - reservedWidth), 22);
  return [nameWidth, titleWidth, slugWidth, phaseWidth, priorityWidth, updatedWidth];
}

export function printDocList(
  kbName: string,
  list: KnowledgeBaseDocList,
  json = false,
): void {
  if (json) {
    printJson(list);
    return;
  }

  const widths = getDocListWidths();
  const rows = list.items.map((item) => [
    item.metadata.name ?? "",
    truncateDisplayText(item.spec.title ?? "", widths[1]!),
    item.spec.slug ?? "",
    item.spec.phase ?? "draft",
    item.spec.priority !== undefined ? String(item.spec.priority) : "",
    formatTimestamp(item.spec.updateTime),
  ]);

  printTable(
    ["NAME", "TITLE", "SLUG", "PHASE", "PRIORITY", "UPDATED"],
    rows,
    widths,
  );
  printPaginationFooter({
    page: list.page,
    size: list.size,
    total: list.total,
    totalPages: list.totalPages,
    hasNext: list.hasNext,
    hasPrevious: list.hasPrevious,
    itemLabel: "document",
  });

  if (kbName) {
    process.stdout.write(`\nUse \`minidocs halo doc tree ${kbName}\` to view the document tree.\n`);
  }
}

export function printDoc(doc: KnowledgeBaseDoc, json = false): void {
  if (json) {
    printJson(doc);
    return;
  }

  printDetailObject({
    ...doc,
    spec: {
      ...doc.spec,
    },
  } as unknown as Record<string, unknown>);
}

export function printDocTree(nodes: DocTreeNode[], json = false): void {
  if (json) {
    printJson(nodes);
    return;
  }

  if (nodes.length === 0) {
    process.stdout.write("No documents in this knowledge base.\n");
    return;
  }

  const lines: string[] = [];

  function walk(node: DocTreeNode, depth: number): void {
    const indent = "  ".repeat(depth);
    const phaseMark = node.phase === "published" ? "●" : "○";
    const line = `${indent}${phaseMark} ${node.title}${node.slug ? ` (${node.slug})` : ""}`;
    lines.push(line);
    for (const child of node.children ?? []) {
      walk(child, depth + 1);
    }
  }

  for (const node of nodes) {
    walk(node, 0);
  }

  process.stdout.write(`${lines.join("\n")}\n`);
}

export function printDocPublishResult(
  kbName: string,
  docName: string,
  published: boolean,
  json = false,
): void {
  if (json) {
    printJson({ published, knowledgeBaseName: kbName, docName });
    return;
  }

  const verb = published ? "Published" : "Unpublished";
  process.stdout.write(`${verb} document ${docName} in knowledge base ${kbName}.\n`);
}

export function printDocMoveResult(kbName: string, docName: string, json = false): void {
  if (json) {
    printJson({ moved: true, knowledgeBaseName: kbName, docName });
    return;
  }

  process.stdout.write(`Moved document ${docName} in knowledge base ${kbName}.\n`);
}

export function printDocExportSuccess(
  kbName: string,
  docName: string,
  filePath: string,
  json = false,
): void {
  if (json) {
    printJson({ exported: true, knowledgeBaseName: kbName, docName, output: filePath });
    return;
  }

  process.stdout.write(`Exported document ${docName} from ${kbName} to ${filePath}.\n`);
}

export function printDocImportResult(
  kbName: string,
  importedCount: number,
  totalCount: number,
  json = false,
): void {
  if (json) {
    printJson({ imported: importedCount, total: totalCount, knowledgeBaseName: kbName });
    return;
  }

  process.stdout.write(
    `Imported ${importedCount} of ${totalCount} Markdown file(s) into knowledge base ${kbName}.\n`,
  );
}
