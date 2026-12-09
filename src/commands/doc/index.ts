import { input } from "@inquirer/prompts";
import cac, { type CAC } from "cac";

import { resolveKnowledgeBaseName } from "../knowledgebase/index.js";
import { tryRunCommandCliRoute } from "../../utils/command-router.js";
import { confirmDangerousAction } from "../../utils/confirmation.js";
import { CliError } from "../../utils/errors.js";
import {
  assertFileExists,
  readFileText,
  writeOutputFile,
} from "../../utils/files.js";
import {
  isInteractive,
  parsePositiveNumberOption,
} from "../../utils/options.js";
import { printJson } from "../../utils/output.js";
import { RuntimeContext } from "../../utils/runtime.js";
import {
  printDoc,
  printDocExportSuccess,
  printDocImportResult,
  printDocList,
  printDocMoveResult,
  printDocPublishResult,
  printDocTree,
} from "./format.js";
import {
  buildDocPayload,
  type DocTreeNode,
  type KnowledgeBaseDoc,
  type KnowledgeBaseDocList,
} from "./types.js";

const CONSOLE_API_BASE = "/apis/console.api.minidocs.halo.run/v1alpha1";

interface DocCommandOptions {
  profile?: string;
  json?: boolean;
}

interface DocListOptions extends DocCommandOptions {
  keyword?: string;
  phase?: string;
  page?: string;
  size?: string;
}

interface DocMutationOptions extends DocCommandOptions {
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
}

interface DocDeleteOptions extends DocCommandOptions {
  force?: boolean;
}

interface DocMoveOptions extends DocCommandOptions {
  parent?: string;
  priority?: string;
  before?: string;
  after?: string;
}

interface DocExportOptions extends DocCommandOptions {
  output?: string;
}

interface DocImportOptions extends DocCommandOptions {
  files?: string;
  parent?: string;
}

function docsApi(kbName: string): string {
  return `${CONSOLE_API_BASE}/knowledgebases/${encodeURIComponent(kbName)}/docs`;
}

function docApi(kbName: string, docName: string): string {
  return `${docsApi(kbName)}/${encodeURIComponent(docName)}`;
}

function normalizeDocPhaseFilter(value: string | undefined): string | undefined {
  if (!value?.trim()) {
    return undefined;
  }

  const normalized = value.trim().toLowerCase();
  if (normalized !== "draft" && normalized !== "published") {
    throw new CliError("Invalid --phase value: expected `draft` or `published`.");
  }

  return normalized;
}

async function promptForDocTitle(
  title: string | undefined,
  filePath: string | undefined,
  mode: "create" | "update",
): Promise<string | undefined> {
  if (title || filePath || !isInteractive()) {
    return title;
  }

  return input({
    message: mode === "create" ? "Document title" : "Updated title",
    validate: (value) => (value.trim().length > 0 ? true : "Title is required."),
  });
}

async function resolveDocRaw(
  raw: string | undefined,
  filePath: string | undefined,
): Promise<string | undefined> {
  if (filePath) {
    await assertFileExists(filePath, "--file");
    return readFileText(filePath);
  }

  return raw;
}

async function buildKnowledgeBaseDocCli(runtime: RuntimeContext): Promise<CAC> {
  const docCli = cac("minidocs halo doc");

  docCli
    .command("list <kb>", "List documents in a knowledge base")
    .option("--profile <name>", "MiniDocs profile name")
    .option("--json", "Output JSON")
    .option("--keyword <keyword>", "Filter by title keyword")
    .option("--phase <phase>", "Filter by phase: draft or published")
    .option("--page <number>", "Page number", { default: 1 })
    .option("--size <number>", "Page size", { default: 20 })
    .action(async (kbName: string, options: DocListOptions) => {
      const { clients } = await runtime.getClientsForOptions(options);
      const resolvedKbName = await resolveKnowledgeBaseName(clients, kbName);
      const response = await clients.axios.get<KnowledgeBaseDocList>(docsApi(resolvedKbName), {
        params: {
          keyword: options.keyword || undefined,
          phase: normalizeDocPhaseFilter(options.phase),
          page: parsePositiveNumberOption(options.page, 1, "--page"),
          size: parsePositiveNumberOption(options.size, 20, "--size"),
        },
      });
      printDocList(kbName, response.data, options.json);
    });

  docCli
    .command("tree <kb>", "Show the document tree of a knowledge base")
    .option("--profile <name>", "MiniDocs profile name")
    .option("--json", "Output JSON")
    .action(async (kbName: string, options: DocCommandOptions) => {
      const { clients } = await runtime.getClientsForOptions(options);
      const resolvedKbName = await resolveKnowledgeBaseName(clients, kbName);
      const response = await clients.axios.get<DocTreeNode[]>(
        `${CONSOLE_API_BASE}/knowledgebases/${encodeURIComponent(resolvedKbName)}/tree`,
      );
      printDocTree(response.data, options.json);
    });

  docCli
    .command("get <kb> <doc>", "Show document details")
    .option("--profile <name>", "MiniDocs profile name")
    .option("--json", "Output JSON")
    .action(async (kbName: string, docName: string, options: DocCommandOptions) => {
      const { clients } = await runtime.getClientsForOptions(options);
      const resolvedKbName = await resolveKnowledgeBaseName(clients, kbName);
      const response = await clients.axios.get<KnowledgeBaseDoc>(docApi(resolvedKbName, docName));
      printDoc(response.data, options.json);
    });

  docCli
    .command("create <kb>", "Create a document in a knowledge base")
    .option("--profile <name>", "MiniDocs profile name")
    .option("--json", "Output JSON")
    .option("--title <title>", "Document title")
    .option("--slug <slug>", "URL-friendly alias")
    .option("--raw <markdown>", "Markdown content passed inline")
    .option("--file <file>", "Markdown file to read content from")
    .option("--summary <text>", "Document summary")
    .option("--cover <url>", "Cover image URL")
    .option("--parent <docName>", "Parent document name")
    .option("--priority <number>", "Sort priority (lower comes first)")
    .option("--tags <tags>", "Comma-separated tags")
    .option("--phase <phase>", "Phase: draft (default) or published")
    .action(async (kbName: string, options: DocMutationOptions) => {
      const { clients } = await runtime.getClientsForOptions(options);
      const resolvedKbName = await resolveKnowledgeBaseName(clients, kbName);
      const title = await promptForDocTitle(options.title, options.file, "create");
      const raw = await resolveDocRaw(options.raw, options.file);
      const payload = buildDocPayload(resolvedKbName, { ...options, title, raw }, "create");
      const response = await clients.axios.post<KnowledgeBaseDoc>(docsApi(resolvedKbName), payload);
      printDoc(response.data, options.json);
    });

  docCli
    .command("update <kb> <doc>", "Update a document")
    .option("--profile <name>", "MiniDocs profile name")
    .option("--json", "Output JSON")
    .option("--title <title>", "Document title")
    .option("--slug <slug>", "URL-friendly alias")
    .option("--raw <markdown>", "Markdown content passed inline")
    .option("--file <file>", "Markdown file to read content from")
    .option("--summary <text>", "Document summary")
    .option("--cover <url>", "Cover image URL")
    .option("--parent <docName>", "Parent document name")
    .option("--priority <number>", "Sort priority (lower comes first)")
    .option("--tags <tags>", "Comma-separated tags")
    .option("--phase <phase>", "Phase: draft or published")
    .action(async (kbName: string, docName: string, options: DocMutationOptions) => {
      const { clients } = await runtime.getClientsForOptions(options);
      const resolvedKbName = await resolveKnowledgeBaseName(clients, kbName);
      const existingResponse = await clients.axios.get<KnowledgeBaseDoc>(
        docApi(resolvedKbName, docName),
      );
      const existing = existingResponse.data;
      const title = await promptForDocTitle(options.title, options.file, "update");
      const raw = await resolveDocRaw(options.raw, options.file);
      const payload = buildDocPayload(resolvedKbName, { ...options, title, raw }, "update", existing);
      const response = await clients.axios.put<KnowledgeBaseDoc>(
        docApi(resolvedKbName, docName),
        payload,
      );
      printDoc(response.data, options.json);
    });

  docCli
    .command("delete <kb> <doc>", "Delete a document (cascades to its subtree)")
    .option("--profile <name>", "MiniDocs profile name")
    .option("--json", "Output JSON")
    .option("--force", "Delete without confirmation")
    .action(async (kbName: string, docName: string, options: DocDeleteOptions) => {
      const { clients } = await runtime.getClientsForOptions(options);
      const resolvedKbName = await resolveKnowledgeBaseName(clients, kbName);

      if (
        !(await confirmDangerousAction(
          {
            commandPath: "minidocs halo doc delete",
            actionLabel: "Delete",
            resourceLabel: "document",
            resourceName: docName,
            cancellationVerb: "deleting",
          },
          options,
        ))
      ) {
        return;
      }

      await clients.axios.delete(docApi(resolvedKbName, docName));

      if (options.json) {
        printJson({ deleted: true, knowledgeBaseName: kbName, docName });
        return;
      }

      process.stdout.write(`Deleted document ${docName} from knowledge base ${kbName}.\n`);
    });

  docCli
    .command("publish <kb> <doc>", "Publish a document")
    .option("--profile <name>", "MiniDocs profile name")
    .option("--json", "Output JSON")
    .action(async (kbName: string, docName: string, options: DocCommandOptions) => {
      const { clients } = await runtime.getClientsForOptions(options);
      const resolvedKbName = await resolveKnowledgeBaseName(clients, kbName);
      await clients.axios.post(`${docApi(resolvedKbName, docName)}/publish`);
      printDocPublishResult(kbName, docName, true, options.json);
    });

  docCli
    .command("unpublish <kb> <doc>", "Unpublish a document")
    .option("--profile <name>", "MiniDocs profile name")
    .option("--json", "Output JSON")
    .action(async (kbName: string, docName: string, options: DocCommandOptions) => {
      const { clients } = await runtime.getClientsForOptions(options);
      const resolvedKbName = await resolveKnowledgeBaseName(clients, kbName);
      await clients.axios.post(`${docApi(resolvedKbName, docName)}/unpublish`);
      printDocPublishResult(kbName, docName, false, options.json);
    });

  docCli
    .command("move <kb> <doc>", "Move or reorder a document")
    .option("--profile <name>", "MiniDocs profile name")
    .option("--json", "Output JSON")
    .option("--parent <docName>", "New parent document name (omit to move to top level)")
    .option("--priority <number>", "Sort priority within the sibling list")
    .option("--before <docName>", "Insert before the given sibling")
    .option("--after <docName>", "Insert after the given sibling")
    .action(async (kbName: string, docName: string, options: DocMoveOptions) => {
      const { clients } = await runtime.getClientsForOptions(options);
      const resolvedKbName = await resolveKnowledgeBaseName(clients, kbName);
      const body: Record<string, unknown> = {};
      if (options.parent !== undefined) {
        body.parentName = options.parent.trim() || null;
      }
      if (options.priority !== undefined) {
        const priority = Number(options.priority);
        if (!Number.isFinite(priority)) {
          throw new CliError("Invalid --priority value: expected a number.");
        }
        body.priority = priority;
      }
      if (options.before !== undefined) {
        body.beforeName = options.before.trim() || undefined;
      }
      if (options.after !== undefined) {
        body.afterName = options.after.trim() || undefined;
      }

      await clients.axios.post(`${docApi(resolvedKbName, docName)}/move`, body);
      printDocMoveResult(kbName, docName, options.json);
    });

  docCli
    .command("export <kb> <doc>", "Export a document as Markdown")
    .option("--profile <name>", "MiniDocs profile name")
    .option("--json", "Output JSON")
    .option("--output <file>", "Output Markdown path")
    .action(async (kbName: string, docName: string, options: DocExportOptions) => {
      const { clients } = await runtime.getClientsForOptions(options);
      const resolvedKbName = await resolveKnowledgeBaseName(clients, kbName);
      const response = await clients.axios.get<string>(
        `${docApi(resolvedKbName, docName)}/export`,
        {
          responseType: "text",
        },
      );

      const outputPath =
        options.output?.trim() || `${docName.replace(/[^a-zA-Z0-9._-]/g, "-")}.md`;
      await writeOutputFile(outputPath, response.data);
      printDocExportSuccess(kbName, docName, outputPath, options.json);
    });

  docCli
    .command("import <kb>", "Import Markdown files as documents")
    .option("--profile <name>", "MiniDocs profile name")
    .option("--json", "Output JSON")
    .option("--files <files>", "Comma-separated Markdown file paths")
    .option("--parent <docName>", "Parent document name for imported docs")
    .action(async (kbName: string, options: DocImportOptions) => {
      const { clients } = await runtime.getClientsForOptions(options);
      const resolvedKbName = await resolveKnowledgeBaseName(clients, kbName);
      const files = (options.files ?? "")
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);

      if (files.length === 0) {
        throw new CliError("`minidocs halo doc import` requires --files <files>.");
      }

      const form = new FormData();
      for (const filePath of files) {
        await assertFileExists(filePath, "--files");
        const buffer = await readFileText(filePath);
        form.append("files", new Blob([buffer], { type: "text/markdown" }), filePath.split(/[\\/]/).pop() ?? "doc.md");
      }
      if (options.parent?.trim()) {
        form.append("parentName", options.parent.trim());
      }

      const response = await clients.axios.post<{ count: number }>(
        `${docsApi(resolvedKbName)}/import`,
        form,
      );
      printDocImportResult(kbName, response.data.count ?? 0, files.length, options.json);
    });

  docCli.usage("<command> [flags]");
  docCli.example((bin) => `${bin} list my-kb`);
  docCli.example((bin) => `${bin} tree my-kb`);
  docCli.example((bin) => `${bin} get my-kb my-doc`);
  docCli.example((bin) => `${bin} create my-kb --title "Hello" --file hello.md`);
  docCli.example((bin) => `${bin} update my-kb my-doc --title "New title"`);
  docCli.example((bin) => `${bin} delete my-kb my-doc --force`);
  docCli.example((bin) => `${bin} publish my-kb my-doc`);
  docCli.example((bin) => `${bin} unpublish my-kb my-doc`);
  docCli.example((bin) => `${bin} move my-kb my-doc --parent other-doc --priority 1`);
  docCli.example((bin) => `${bin} export my-kb my-doc --output doc.md`);
  docCli.example((bin) => `${bin} import my-kb --files a.md,b.md --parent my-doc`);
  docCli.help();

  return docCli;
}

export async function tryRunDocCommand(args: string[], runtime: RuntimeContext): Promise<boolean> {
  return tryRunCommandCliRoute({
    command: "doc",
    cliName: "minidocs halo doc",
    args,
    buildCli: () => buildKnowledgeBaseDocCli(runtime),
  });
}

export function registerDocCommands(cli: CAC): void {
  cli.command("doc", "Document management commands");
}
