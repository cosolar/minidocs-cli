import MarkdownIt from "markdown-it";

import { CliError } from "../../utils/errors.js";

export const KNOWLEDGE_BASE_DOC_API_VERSION = "minidocs.halo.run/v1alpha1";
export const KNOWLEDGE_BASE_DOC_KIND = "KnowledgeBaseDoc";

const markdownIt = new MarkdownIt({
  html: true,
  linkify: true,
  breaks: false,
});

export function renderMarkdownHtml(raw: string): string {
  return markdownIt.render(raw);
}

export type KnowledgeBaseDocPhase = "draft" | "published";

export interface KnowledgeBaseDocMetadata {
  name?: string;
  generateName?: string;
  creationTimestamp?: string;
  deletionTimestamp?: string;
  labels?: Record<string, string>;
  annotations?: Record<string, string>;
  [key: string]: unknown;
}

export interface KnowledgeBaseDocSpec {
  knowledgeBaseName: string;
  title: string;
  slug?: string;
  author?: string;
  creationTime?: string;
  cover?: string;
  summary?: string;
  updateTime?: string;
  raw?: string;
  content?: string;
  parentName?: string;
  priority?: number;
  tags?: string[];
  phase?: KnowledgeBaseDocPhase;
  publishTime?: string;
  [key: string]: unknown;
}

export interface KnowledgeBaseDoc {
  apiVersion: string;
  kind: string;
  metadata: KnowledgeBaseDocMetadata;
  spec: KnowledgeBaseDocSpec;
}

export interface KnowledgeBaseDocList {
  items: KnowledgeBaseDoc[];
  total: number;
  page?: number;
  size?: number;
  last?: boolean;
  totalPages?: number;
  hasNext?: boolean;
  hasPrevious?: boolean;
  [key: string]: unknown;
}

export interface DocTreeNode {
  name: string;
  title: string;
  slug?: string;
  phase?: string;
  publishTime?: string;
  priority?: number;
  parentName?: string;
  children?: DocTreeNode[];
  [key: string]: unknown;
}

export interface KnowledgeBaseDocMutationOptions {
  title?: string;
  slug?: string;
  raw?: string;
  file?: string;
  summary?: string;
  cover?: string;
  parent?: string;
  priority?: string;
  tags?: string;
  phase?: string;
  [key: string]: unknown;
}

export function normalizeDocPhase(value: string | undefined): KnowledgeBaseDocPhase | undefined {
  if (!value?.trim()) {
    return undefined;
  }

  const normalized = value.trim().toLowerCase();
  if (normalized !== "draft" && normalized !== "published") {
    throw new CliError("Invalid --phase value: expected `draft` or `published`.");
  }

  return normalized;
}

function resolveRawContent(
  raw: string | undefined,
  existingRaw: string | undefined,
): { raw?: string; content?: string } {
  if (raw !== undefined) {
    return {
      raw,
      content: renderMarkdownHtml(raw),
    };
  }

  return {
    raw: existingRaw,
  };
}

export function buildDocPayload(
  kbName: string,
  options: KnowledgeBaseDocMutationOptions,
  mode: "create" | "update",
  existing?: KnowledgeBaseDoc,
): KnowledgeBaseDoc {
  const title = options.title?.trim();

  if (mode === "create") {
    if (!title) {
      throw new CliError("`minidocs halo doc create` requires --title.");
    }

    const { raw, content } = resolveRawContent(options.raw, undefined);
    const spec: KnowledgeBaseDocSpec = {
      knowledgeBaseName: kbName,
      title,
      slug: options.slug?.trim() || undefined,
      summary: options.summary?.trim() || undefined,
      cover: options.cover?.trim() || undefined,
      parentName: options.parent?.trim() || undefined,
      priority: options.priority !== undefined ? Number(options.priority) : undefined,
      tags: parseDocTags(options.tags),
      phase: normalizeDocPhase(options.phase) ?? "draft",
      raw,
      content,
    };

    return {
      apiVersion: KNOWLEDGE_BASE_DOC_API_VERSION,
      kind: KNOWLEDGE_BASE_DOC_KIND,
      metadata: {
        generateName: "doc-",
      },
      spec,
    };
  }

  if (!existing) {
    throw new CliError("Internal error: existing document is required for update.");
  }

  const existingSpec = existing.spec ?? {};
  const { raw, content } = resolveRawContent(options.raw, existingSpec.raw);
  const existingPhase = normalizeDocPhase(existingSpec.phase) ?? "draft";
  const phase = normalizeDocPhase(options.phase) ?? existingPhase;

  return {
    ...existing,
    spec: {
      ...existingSpec,
      knowledgeBaseName: kbName,
      title: title ?? existingSpec.title,
      slug: options.slug !== undefined ? options.slug.trim() || undefined : existingSpec.slug,
      summary:
        options.summary !== undefined
          ? options.summary.trim() || undefined
          : existingSpec.summary,
      cover: options.cover !== undefined ? options.cover.trim() || undefined : existingSpec.cover,
      parentName:
        options.parent !== undefined ? options.parent.trim() || undefined : existingSpec.parentName,
      priority:
        options.priority !== undefined ? Number(options.priority) : existingSpec.priority,
      tags: parseDocTags(options.tags) ?? existingSpec.tags,
      phase,
      raw,
      content: content !== undefined ? content : existingSpec.content,
    },
  };
}

function parseDocTags(value: string | undefined): string[] | undefined {
  if (value === undefined || value.trim().length === 0) {
    return undefined;
  }

  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}
