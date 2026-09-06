#!/usr/bin/env node

import cac from "cac";

import packageJson from "../package.json" with { type: "json" };
import { registerAuthCommands, tryRunAuthCommand } from "./commands/auth/index.js";
import {
  registerDocCommands,
  tryRunDocCommand,
} from "./commands/doc/index.js";
import {
  registerKnowledgeBaseCommands,
  tryRunKnowledgeBaseCommand,
} from "./commands/knowledgebase/index.js";
import { getCompletionCandidates, renderCompletionScript } from "./utils/completion.js";
import { CliError, formatError } from "./utils/errors.js";
import { RuntimeContext } from "./utils/runtime.js";

const cli = cac("minidocs");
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

for (const commandModule of commandModules) {
  commandModule.register(cli);
}

cli.command("completion <shell>", "Generate shell completion script").action((shell: string) => {
  process.stdout.write(renderCompletionScript(shell));
});

cli.help();
cli.version(packageJson.version);

async function main(): Promise<void> {
  const args = process.argv.slice(2);

  if (args.length === 0) {
    cli.outputHelp();
    return;
  }

  if (args[0] === "__complete") {
    const current = process.env.MINIDOCS_COMP_CUR ?? "";
    process.stdout.write(`${getCompletionCandidates(args.slice(1), current).join("\n")}\n`);
    return;
  }

  for (const commandModule of commandModules) {
    if (await commandModule.tryRun(args, runtime)) {
      return;
    }
  }

  cli.parse(process.argv, { run: false });
  if (!cli.matchedCommand && cli.args.length > 0) {
    throw new CliError(
      `Unknown command "${cli.args[0]}". Run \`minidocs --help\` for available commands.`,
    );
  }
  await cli.runMatchedCommand();
}

try {
  await main();
} catch (error) {
  process.stderr.write(`${formatError(error)}\n`);
  process.exitCode = 1;
}
