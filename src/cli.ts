#!/usr/bin/env node

import cac, { type CAC } from "cac";

import packageJson from "../package.json" with { type: "json" };
import { runAppCli } from "./app/main.js";
import { registerAuthCommands, tryRunAuthCommand } from "./commands/auth/index.js";
import {
  registerDocCommands,
  tryRunDocCommand,
} from "./commands/doc/index.js";
import {
  registerKnowledgeBaseCommands,
  tryRunKnowledgeBaseCommand,
} from "./commands/knowledgebase/index.js";
import { renderRootHelp } from "./help.js";
import { getCompletionCandidates, renderCompletionScript } from "./utils/completion.js";
import { CliError, formatError } from "./utils/errors.js";
import { RuntimeContext } from "./utils/runtime.js";

const runtime = new RuntimeContext();

const commandModules = [
  {
    register: registerAuthCommands,
    tryRun: tryRunAuthCommand,
  },
  {
    register: registerKnowledgeBaseCommands,
    tryRun: tryRunKnowledgeBaseCommand,
  },
  {
    register: registerDocCommands,
    tryRun: tryRunDocCommand,
  },
] as const;

function createHaloCli(): CAC {
  const haloCli = cac("minidocs halo");
  for (const commandModule of commandModules) {
    commandModule.register(haloCli);
  }
  haloCli.help();
  return haloCli;
}

async function runHalo(args: string[]): Promise<void> {
  if (args.length === 0 || args[0] === "-h" || args[0] === "--help") {
    createHaloCli().outputHelp();
    return;
  }

  for (const commandModule of commandModules) {
    if (await commandModule.tryRun(args, runtime)) {
      return;
    }
  }

  throw new CliError(
    `Unknown halo command "${args[0]}". Run \`minidocs halo --help\` for available commands.`,
  );
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);

  if (args.length === 0 || args[0] === "-h" || args[0] === "--help") {
    process.stdout.write(renderRootHelp());
    return;
  }

  if (args[0] === "-v" || args[0] === "--version" || args[0] === "-V") {
    process.stdout.write(`minidocs/${packageJson.version}\n`);
    return;
  }

  if (args[0] === "__complete") {
    const current = process.env.MINIDOCS_COMP_CUR ?? "";
    process.stdout.write(`${getCompletionCandidates(args.slice(1), current).join("\n")}\n`);
    return;
  }

  if (args[0] === "completion") {
    const shell = args[1];
    if (!shell) {
      throw new CliError("`minidocs completion` requires a shell: bash or zsh.");
    }
    process.stdout.write(renderCompletionScript(shell));
    return;
  }

  if (args[0] === "halo") {
    await runHalo(args.slice(1));
    return;
  }

  if (args[0] === "app") {
    process.exitCode = await runAppCli(args.slice(1));
    return;
  }

  throw new CliError(`未知命令 "${args[0]}"。运行 \`minidocs --help\` 查看可用命令。`);
}

try {
  await main();
} catch (error) {
  process.stderr.write(`${formatError(error)}\n`);
  process.exitCode = 1;
}
