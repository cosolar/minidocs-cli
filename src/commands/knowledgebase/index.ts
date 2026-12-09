import { input, select } from "@inquirer/prompts";
import axios from "axios";
import cac, { type CAC } from "cac";

import { tryRunCommandCliRoute } from "../../utils/command-router.js";
import { confirmDangerousAction } from "../../utils/confirmation.js";
import { CliError } from "../../utils/errors.js";
import {
  assertFileExists,
  readFileBuffer,
  resolveDefaultExportName,
  writeOutputFile,
} from "../../utils/files.js";
import {
  isInteractive,
  parsePositiveNumberOption,
} from "../../utils/options.js";
import { printJson } from "../../utils/output.js";
import { RuntimeContext, type MiniDocsClients } from "../../utils/runtime.js";
import {
  printKnowledgeBase,
  printKnowledgeBaseExportSuccess,
  printKnowledgeBaseImportPreview,
  printKnowledgeBaseImportResult,
  printKnowledgeBaseList,
  printKnowledgeBaseStats,
} from "./format.js";
import {
  buildKnowledgeBasePayload,
  normalizeSortBy,
  type KnowledgeBase,
  type KnowledgeBaseImportPreviewItem,
  type KnowledgeBaseImportResultItem,
  type KnowledgeBaseList,
  type KnowledgeBaseMutationOptions,
  type KnowledgeBaseStats,
} from "./types.js";

const CONSOLE_API_BASE = "/apis/console.api.minidocs.halo.run/v1alpha1";
const KNOWLEDGE_BASE_API = `${CONSOLE_API_BASE}/knowledgebases`;

interface KnowledgeBaseCommandOptions {
  profile?: string;
  json?: boolean;
}

interface KnowledgeBaseListOptions extends KnowledgeBaseCommandOptions {
  keyword?: string;
  publicVisible?: string;
  sortBy?: string;
  page?: string;
  size?: string;
}

interface KnowledgeBaseDeleteOptions extends KnowledgeBaseCommandOptions {
  force?: boolean;
}

interface KnowledgeBaseExportOptions extends KnowledgeBaseCommandOptions {
  names?: string;
  output?: string;
}

interface KnowledgeBaseCreateOptions
  extends KnowledgeBaseCommandOptions,
    KnowledgeBaseMutationOptions {}

interface KnowledgeBaseUpdateOptions
  extends KnowledgeBaseCommandOptions,
    KnowledgeBaseMutationOptions {}

interface KnowledgeBaseImportOptions extends KnowledgeBaseCommandOptions {
  file?: string;
  strategy?: string;
  force?: boolean;
}

interface KnowledgeBaseImportPreviewOptions extends KnowledgeBaseCommandOptions {
  file?: string;
}

async function promptForDisplayName(
  displayName: string | undefined,
  mode: "create" | "update",
): Promise<string | undefined> {
  if (displayName || !isInteractive()) {
    return displayName;
  }

  return input({
    message: mode === "create" ? "Knowledge base display name" : "Updated display name",
    validate: (value) => (value.trim().length > 0 ? true : "Display name is required."),
  });
}

function normalizeStrategy(value: string | undefined): "overwrite" | "skip" {
  const strategy = value?.trim().toLowerCase();
  if (!strategy || strategy === "overwrite") {
    return "overwrite";
  }

  if (strategy === "skip") {
    return "skip";
  }

  throw new CliError("Invalid --strategy value: expected `overwrite` or `skip`.");
}

export async function resolveKnowledgeBaseName(
  clients: MiniDocsClients,
  nameOrSlug: string,
): Promise<string> {
  const encoded = encodeURIComponent(nameOrSlug);
  try {
    await clients.axios.get(`${KNOWLEDGE_BASE_API}/${encoded}`);
    return nameOrSlug;
  } catch (error) {
    if (!axios.isAxiosError(error) || error.response?.status !== 404) {
      throw error;
    }
  }

  const response = await clients.axios.get<KnowledgeBaseList>(KNOWLEDGE_BASE_API, {
    params: { page: 1, size: 100 },
  });
  const matched = response.data.items.find((item) => item.spec.slug === nameOrSlug);
  if (!matched || !matched.metadata.name) {
    throw new CliError(
      `Knowledge base "${nameOrSlug}" not found. It must be either a metadata name or an exact slug.`,
    );
  }
  return matched.metadata.name;
}

async function buildKnowledgeBaseCli(runtime: RuntimeContext): Promise<CAC> {
  const knowledgeBaseCli = cac("minidocs halo knowledgebase");

  knowledgeBaseCli
    .command("list", "List knowledge bases")
    .option("--profile <name>", "MiniDocs profile name")
    .option("--json", "Output JSON")
    .option("--keyword <keyword>", "Filter by keyword")
    .option("--public-visible <boolean>", "Filter by visibility")
    .option("--sort-by <sortBy>", "Sort field: updateTime, name, priority, createTime, docCount")
    .option("--page <number>", "Page number", { default: 1 })
    .option("--size <number>", "Page size", { default: 20 })
    .action(async (options: KnowledgeBaseListOptions) => {
      const { clients } = await runtime.getClientsForOptions(options);
      const response = await clients.axios.get<KnowledgeBaseList>(KNOWLEDGE_BASE_API, {
        params: {
          keyword: options.keyword || undefined,
          publicVisible: options.publicVisible || undefined,
          sortBy: normalizeSortBy(options.sortBy),
          page: parsePositiveNumberOption(options.page, 1, "--page"),
          size: parsePositiveNumberOption(options.size, 20, "--size"),
        },
      });

      printKnowledgeBaseList(response.data, options.json);
    });

  knowledgeBaseCli
    .command("get <name>", "Show knowledge base details")
    .option("--profile <name>", "MiniDocs profile name")
    .option("--json", "Output JSON")
    .action(async (name: string, options: KnowledgeBaseCommandOptions) => {
      const { clients } = await runtime.getClientsForOptions(options);
      const resolvedName = await resolveKnowledgeBaseName(clients, name);
      const response = await clients.axios.get<KnowledgeBase>(
        `${KNOWLEDGE_BASE_API}/${encodeURIComponent(resolvedName)}`,
      );
      printKnowledgeBase(response.data, options.json);
    });

  knowledgeBaseCli
    .command("create", "Create a knowledge base")
    .option("--profile <name>", "MiniDocs profile name")
    .option("--json", "Output JSON")
    .option("--display-name <name>", "Knowledge base display name")
    .option("--slug <slug>", "URL-friendly alias")
    .option("--description <text>", "Knowledge base description")
    .option("--logo <url>", "Logo URL")
    .option("--cover <url>", "Cover image URL")
    .option("--public <boolean>", "Whether the knowledge base is publicly visible")
    .option("--members <users>", "Comma-separated member usernames")
    .option("--tags <tags>", "Comma-separated tags")
    .option("--priority <number>", "Sort priority (lower comes first)")
    .option("--share-enabled <boolean>", "Enable external share link")
    .option("--share-password <password>", "Share access password")
    .option("--share-expires-at <datetime>", "Share expiry in ISO-8601 format")
    .action(async (options: KnowledgeBaseCreateOptions) => {
      const { clients } = await runtime.getClientsForOptions(options);
      const displayName = await promptForDisplayName(options.displayName, "create");
      const payload = buildKnowledgeBasePayload(
        { ...options, displayName },
        "create",
      );
      const response = await clients.axios.post<KnowledgeBase>(KNOWLEDGE_BASE_API, payload);
      printKnowledgeBase(response.data, options.json);
    });

  knowledgeBaseCli
    .command("update <name>", "Update a knowledge base")
    .option("--profile <name>", "MiniDocs profile name")
    .option("--json", "Output JSON")
    .option("--display-name <name>", "Knowledge base display name")
    .option("--slug <slug>", "URL-friendly alias")
    .option("--description <text>", "Knowledge base description")
    .option("--logo <url>", "Logo URL")
    .option("--cover <url>", "Cover image URL")
    .option("--public <boolean>", "Whether the knowledge base is publicly visible")
    .option("--members <users>", "Comma-separated member usernames")
    .option("--tags <tags>", "Comma-separated tags")
    .option("--priority <number>", "Sort priority (lower comes first)")
    .option("--share-enabled <boolean>", "Enable external share link")
    .option("--share-password <password>", "Share access password")
    .option("--share-expires-at <datetime>", "Share expiry in ISO-8601 format")
    .action(async (name: string, options: KnowledgeBaseUpdateOptions) => {
      const { clients } = await runtime.getClientsForOptions(options);
      const resolvedName = await resolveKnowledgeBaseName(clients, name);
      const existingResponse = await clients.axios.get<KnowledgeBase>(
        `${KNOWLEDGE_BASE_API}/${encodeURIComponent(resolvedName)}`,
      );
      const existing = existingResponse.data;
      const displayName = await promptForDisplayName(options.displayName, "update");
      const payload = buildKnowledgeBasePayload(
        { ...options, displayName },
        "update",
        existing,
      );
      const response = await clients.axios.put<KnowledgeBase>(
        `${KNOWLEDGE_BASE_API}/${encodeURIComponent(resolvedName)}`,
        payload,
      );
      printKnowledgeBase(response.data, options.json);
    });

  knowledgeBaseCli
    .command("delete <name>", "Delete a knowledge base (cascades to its documents)")
    .option("--profile <name>", "MiniDocs profile name")
    .option("--json", "Output JSON")
    .option("--force", "Delete without confirmation")
    .action(async (name: string, options: KnowledgeBaseDeleteOptions) => {
      const { clients } = await runtime.getClientsForOptions(options);
      const resolvedName = await resolveKnowledgeBaseName(clients, name);

      if (
        !(await confirmDangerousAction(
          {
            commandPath: "minidocs halo knowledgebase delete",
            actionLabel: "Delete",
            resourceLabel: "knowledge base",
            resourceName: name,
            cancellationVerb: "deleting",
          },
          options,
        ))
      ) {
        return;
      }

      await clients.axios.delete(`${KNOWLEDGE_BASE_API}/${encodeURIComponent(resolvedName)}`);

      if (options.json) {
        printJson({ deleted: true, name });
        return;
      }

      process.stdout.write(`Deleted knowledge base ${name}.\n`);
    });

  knowledgeBaseCli
    .command("stats", "Show aggregated knowledge base statistics")
    .option("--profile <name>", "MiniDocs profile name")
    .option("--json", "Output JSON")
    .action(async (options: KnowledgeBaseCommandOptions) => {
      const { clients } = await runtime.getClientsForOptions(options);
      const response = await clients.axios.get<KnowledgeBaseStats>(
        `${KNOWLEDGE_BASE_API}/stats`,
      );
      printKnowledgeBaseStats(response.data, options.json);
    });

  knowledgeBaseCli
    .command("export", "Export knowledge bases as a ZIP archive")
    .option("--profile <name>", "MiniDocs profile name")
    .option("--json", "Output JSON")
    .option("--names <names>", "Comma-separated knowledge base names or slugs")
    .option("--output <file>", "Output ZIP path")
    .action(async (options: KnowledgeBaseExportOptions) => {
      const { clients } = await runtime.getClientsForOptions(options);
      const names = (options.names ?? "")
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);

      if (names.length === 0) {
        throw new CliError("`minidocs halo knowledgebase export` requires --names <names>.");
      }

      const resolvedNames: string[] = [];
      for (const name of names) {
        resolvedNames.push(await resolveKnowledgeBaseName(clients, name));
      }

      const response = await clients.axios.post<ArrayBuffer>(
        `${KNOWLEDGE_BASE_API}/export`,
        { names: resolvedNames },
        { responseType: "arraybuffer" },
      );

      const outputPath =
        options.output?.trim() || resolveDefaultExportName("minidocs-export", "zip");
      await writeOutputFile(outputPath, Buffer.from(response.data));
      printKnowledgeBaseExportSuccess(outputPath, names, options.json);
    });

  knowledgeBaseCli
    .command("import", "Import knowledge bases from a ZIP archive")
    .option("--profile <name>", "MiniDocs profile name")
    .option("--json", "Output JSON")
    .option("--file <file>", "ZIP file to import")
    .option("--strategy <strategy>", "Conflict strategy: overwrite (default) or skip")
    .option("--force", "Import without confirmation")
    .action(async (options: KnowledgeBaseImportOptions) => {
      const { clients } = await runtime.getClientsForOptions(options);
      const filePath = options.file?.trim();

      if (!filePath) {
        throw new CliError("`minidocs halo knowledgebase import` requires --file <file>.");
      }

      await assertFileExists(filePath, "--file");
      const strategy = normalizeStrategy(options.strategy);

      if (strategy === "overwrite" && !options.force) {
        if (!isInteractive()) {
          throw new CliError(
            "Importing with the overwrite strategy requires confirmation in interactive mode or use --force. Use --strategy skip to skip existing knowledge bases.",
          );
        }

        const confirmed = await select({
          message:
            "Import may overwrite knowledge bases with the same name (safe overwrite with rollback). Continue?",
          choices: [
            { name: "Yes, overwrite same-name knowledge bases", value: true },
            { name: "No, cancel", value: false },
          ],
        });

        if (!confirmed) {
          if (options.json) {
            printJson({ cancelled: true, file: filePath });
          } else {
            process.stdout.write("Cancelled importing knowledge bases.\n");
          }
          return;
        }
      }

      const fileBuffer = await readFileBuffer(filePath);
      const form = new FormData();
      form.append("file", new Blob([fileBuffer], { type: "application/zip" }), "knowledge-bases.zip");
      form.append("strategy", strategy);

      const response = await clients.axios.post<KnowledgeBaseImportResultItem[]>(
        `${KNOWLEDGE_BASE_API}/import`,
        form,
      );
      printKnowledgeBaseImportResult(response.data, options.json);
    });

  knowledgeBaseCli
    .command("import-preview", "Preview knowledge base import without writing data")
    .option("--profile <name>", "MiniDocs profile name")
    .option("--json", "Output JSON")
    .option("--file <file>", "ZIP file to preview")
    .action(async (options: KnowledgeBaseImportPreviewOptions) => {
      const { clients } = await runtime.getClientsForOptions(options);
      const filePath = options.file?.trim();

      if (!filePath) {
        throw new CliError("`minidocs halo knowledgebase import-preview` requires --file <file>.");
      }

      await assertFileExists(filePath, "--file");
      const fileBuffer = await readFileBuffer(filePath);
      const form = new FormData();
      form.append("file", new Blob([fileBuffer], { type: "application/zip" }), "knowledge-bases.zip");

      const response = await clients.axios.post<KnowledgeBaseImportPreviewItem[]>(
        `${KNOWLEDGE_BASE_API}/import/preview`,
        form,
      );
      printKnowledgeBaseImportPreview(response.data, options.json);
    });

  knowledgeBaseCli.usage("<command> [flags]");
  knowledgeBaseCli.example((bin) => `${bin} list --page 1 --size 20`);
  knowledgeBaseCli.example((bin) => `${bin} get my-kb`);
  knowledgeBaseCli.example(
    (bin) => `${bin} create --display-name "我的知识库" --slug my-kb --public true`,
  );
  knowledgeBaseCli.example(
    (bin) => `${bin} update my-kb --display-name "新名称" --members alice,bob`,
  );
  knowledgeBaseCli.example((bin) => `${bin} delete my-kb --force`);
  knowledgeBaseCli.example((bin) => `${bin} stats`);
  knowledgeBaseCli.example((bin) => `${bin} export --names my-kb,other-kb --output kbs.zip`);
  knowledgeBaseCli.example((bin) => `${bin} import --file kbs.zip --strategy skip`);
  knowledgeBaseCli.example((bin) => `${bin} import-preview --file kbs.zip`);
  knowledgeBaseCli.help();

  return knowledgeBaseCli;
}

export async function tryRunKnowledgeBaseCommand(
  args: string[],
  runtime: RuntimeContext,
): Promise<boolean> {
  const normalizedArgs = args[0] === "kb" ? ["knowledgebase", ...args.slice(1)] : args;
  return tryRunCommandCliRoute({
    command: "knowledgebase",
    cliName: "minidocs halo knowledgebase",
    args: normalizedArgs,
    buildCli: () => buildKnowledgeBaseCli(runtime),
  });
}

export function registerKnowledgeBaseCommands(cli: CAC): void {
  cli.command("knowledgebase", "Knowledge base management commands (alias: kb)");
  cli.command("kb", "Knowledge base management commands (alias of knowledgebase)");
}
