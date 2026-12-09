import { CliError } from "../../utils/errors.js";
import { parseBooleanOption, parseCsvOption, parseNumberOption } from "../../utils/options.js";

export const KNOWLEDGE_BASE_API_VERSION = "minidocs.halo.run/v1alpha1";
export const KNOWLEDGE_BASE_KIND = "KnowledgeBase";

export interface KnowledgeBaseMetadata {
  name?: string;
  generateName?: string;
  creationTimestamp?: string;
  deletionTimestamp?: string;
  labels?: Record<string, string>;
  annotations?: Record<string, string>;
  [key: string]: unknown;
}

export interface KnowledgeBaseSpec {
  displayName: string;
  slug?: string;
  description?: string;
  publicVisible?: boolean;
  members?: string[];
  tags?: string[];
  priority?: number;
  creatorName?: string;
  creationTime?: string;
  logo?: string;
  cover?: string;
  updateTime?: string;
  accessCount?: number;
  likeCount?: number;
  likedUsers?: string[];
  shareEnabled?: boolean;
  shareToken?: string;
  sharePassword?: string;
  shareExpiresAt?: string;
  [key: string]: unknown;
}

export interface KnowledgeBaseStatus {
  docCount?: number;
  lastPublishTime?: string;
  kbGrowth?: number;
  docGrowth?: number;
  [key: string]: unknown;
}

export interface KnowledgeBase {
  apiVersion: string;
  kind: string;
  metadata: KnowledgeBaseMetadata;
  spec: KnowledgeBaseSpec;
  status?: KnowledgeBaseStatus;
}

export interface KnowledgeBaseList {
  items: KnowledgeBase[];
  total: number;
  page?: number;
  size?: number;
  last?: boolean;
  totalPages?: number;
  hasNext?: boolean;
  hasPrevious?: boolean;
  [key: string]: unknown;
}

export interface KnowledgeBaseStats {
  total?: number;
  publicCount?: number;
  privateCount?: number;
  docCount?: number;
  kbGrowth?: number;
  docGrowth?: number;
  publicRatio?: string;
  [key: string]: unknown;
}

export interface KnowledgeBaseImportPreviewItem {
  displayName: string;
  docCount: number;
  exists: boolean;
  [key: string]: unknown;
}

export interface KnowledgeBaseImportResultItem {
  displayName: string;
  imported: boolean;
  message: string;
  [key: string]: unknown;
}

export interface KnowledgeBaseMutationOptions {
  displayName?: string;
  slug?: string;
  description?: string;
  logo?: string;
  cover?: string;
  public?: string;
  members?: string;
  tags?: string;
  priority?: string;
  shareEnabled?: string;
  sharePassword?: string;
  shareExpiresAt?: string;
  [key: string]: unknown;
}

export function buildKnowledgeBasePayload(
  options: KnowledgeBaseMutationOptions,
  mode: "create" | "update",
  existing?: KnowledgeBase,
): KnowledgeBase {
  const displayName = options.displayName?.trim();

  if (mode === "create") {
    if (!displayName) {
      throw new CliError("`minidocs halo knowledgebase create` requires --display-name.");
    }

    const spec: KnowledgeBaseSpec = {
      displayName,
      slug: options.slug?.trim() || undefined,
      description: options.description?.trim() || undefined,
      logo: options.logo?.trim() || undefined,
      cover: options.cover?.trim() || undefined,
      publicVisible: parseBooleanOption(options.public),
      members: parseCsvOption(options.members),
      tags: parseCsvOption(options.tags),
      priority: parseNumberOption(options.priority),
      shareEnabled: parseBooleanOption(options.shareEnabled),
      sharePassword: options.sharePassword?.trim() || undefined,
      shareExpiresAt: options.shareExpiresAt?.trim() || undefined,
    };

    return {
      apiVersion: KNOWLEDGE_BASE_API_VERSION,
      kind: KNOWLEDGE_BASE_KIND,
      metadata: {
        generateName: "knowledgebase-",
      },
      spec,
    };
  }

  if (!existing) {
    throw new CliError("Internal error: existing knowledge base is required for update.");
  }

  const existingSpec = existing.spec ?? {};
  return {
    ...existing,
    spec: {
      ...existingSpec,
      displayName: displayName ?? existingSpec.displayName,
      slug: options.slug !== undefined ? options.slug.trim() || undefined : existingSpec.slug,
      description:
        options.description !== undefined
          ? options.description.trim() || undefined
          : existingSpec.description,
      logo: options.logo !== undefined ? options.logo.trim() || undefined : existingSpec.logo,
      cover: options.cover !== undefined ? options.cover.trim() || undefined : existingSpec.cover,
      publicVisible: parseBooleanOption(options.public) ?? existingSpec.publicVisible,
      members: parseCsvOption(options.members) ?? existingSpec.members,
      tags: parseCsvOption(options.tags) ?? existingSpec.tags,
      priority: parseNumberOption(options.priority) ?? existingSpec.priority,
      shareEnabled: parseBooleanOption(options.shareEnabled) ?? existingSpec.shareEnabled,
      sharePassword:
        options.sharePassword !== undefined
          ? options.sharePassword.trim() || undefined
          : existingSpec.sharePassword,
      shareExpiresAt:
        options.shareExpiresAt !== undefined
          ? options.shareExpiresAt.trim() || undefined
          : existingSpec.shareExpiresAt,
    },
  };
}

export const KNOWLEDGE_BASE_SORT_BY_CHOICES = [
  "updateTime",
  "name",
  "priority",
  "createTime",
  "docCount",
] as const;

export type KnowledgeBaseSortBy = (typeof KNOWLEDGE_BASE_SORT_BY_CHOICES)[number];

export function normalizeSortBy(value: string | undefined): string {
  if (!value?.trim()) {
    return "updateTime";
  }

  const normalized = value.trim().toLowerCase();
  const canonical = KNOWLEDGE_BASE_SORT_BY_CHOICES.find(
    (choice) => choice.toLowerCase() === normalized,
  );
  if (!canonical) {
    throw new CliError(
      `Invalid --sort-by value: ${value}. Supported values: ${KNOWLEDGE_BASE_SORT_BY_CHOICES.join(", ")}.`,
    );
  }

  return canonical;
}
