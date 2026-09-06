import { CliError } from "./errors.js";

interface CompletionNode {
  flags?: string[];
  subcommands?: Record<string, CompletionNode>;
}

const HELP_FLAGS = ["-h", "--help"];
const ROOT_FLAGS = [...HELP_FLAGS, "-v", "--version"];
const PROFILE_JSON_FLAGS = ["--profile", "--json", ...HELP_FLAGS];
const FORCE_FLAGS = ["--force", ...PROFILE_JSON_FLAGS];

const COMPLETION_TREE: CompletionNode = {
  flags: ROOT_FLAGS,
  subcommands: {
    auth: {
      flags: HELP_FLAGS,
      subcommands: {
        login: {
          flags: [
            "--profile",
            "--url",
            "--auth-type",
            "--username",
            "--password",
            "--token",
            "--json",
            ...HELP_FLAGS,
          ],
        },
        current: {
          flags: ["--profile", "--json", ...HELP_FLAGS],
        },
        profile: {
          flags: HELP_FLAGS,
          subcommands: {
            list: { flags: ["--json", ...HELP_FLAGS] },
            current: { flags: ["--json", ...HELP_FLAGS] },
            get: { flags: ["--profile", "--json", ...HELP_FLAGS] },
            use: { flags: ["--profile", "--json", ...HELP_FLAGS] },
            delete: { flags: ["--profile", "--json", "--force", ...HELP_FLAGS] },
            doctor: { flags: ["--json", ...HELP_FLAGS] },
          },
        },
      },
    },
    knowledgebase: {
      flags: HELP_FLAGS,
      subcommands: {
        list: {
          flags: [
            ...PROFILE_JSON_FLAGS,
            "--keyword",
            "--public-visible",
            "--sort-by",
            "--page",
            "--size",
          ],
        },
        get: { flags: PROFILE_JSON_FLAGS },
        create: {
          flags: [
            ...PROFILE_JSON_FLAGS,
            "--display-name",
            "--slug",
            "--description",
            "--logo",
            "--cover",
            "--public",
            "--members",
            "--tags",
            "--priority",
            "--share-enabled",
            "--share-password",
            "--share-expires-at",
          ],
        },
        update: {
          flags: [
            ...PROFILE_JSON_FLAGS,
            "--display-name",
            "--slug",
            "--description",
            "--logo",
            "--cover",
            "--public",
            "--members",
            "--tags",
            "--priority",
            "--share-enabled",
            "--share-password",
            "--share-expires-at",
          ],
        },
        delete: { flags: FORCE_FLAGS },
        stats: { flags: PROFILE_JSON_FLAGS },
        export: { flags: [...PROFILE_JSON_FLAGS, "--names", "--output"] },
        import: {
          flags: [...PROFILE_JSON_FLAGS, "--file", "--strategy", "--force"],
        },
        "import-preview": { flags: [...PROFILE_JSON_FLAGS, "--file"] },
      },
    },
    doc: {
      flags: HELP_FLAGS,
      subcommands: {
        list: {
          flags: [...PROFILE_JSON_FLAGS, "--keyword", "--phase", "--page", "--size"],
        },
        get: { flags: PROFILE_JSON_FLAGS },
        create: {
          flags: [
            ...PROFILE_JSON_FLAGS,
            "--title",
            "--slug",
            "--raw",
            "--file",
            "--summary",
            "--cover",
            "--parent",
            "--priority",
            "--tags",
            "--phase",
          ],
        },
        update: {
          flags: [
            ...PROFILE_JSON_FLAGS,
            "--title",
            "--slug",
            "--raw",
            "--file",
            "--summary",
            "--cover",
            "--parent",
            "--priority",
            "--tags",
            "--phase",
          ],
        },
        delete: { flags: FORCE_FLAGS },
        publish: { flags: PROFILE_JSON_FLAGS },
        unpublish: { flags: PROFILE_JSON_FLAGS },
        move: {
          flags: [...PROFILE_JSON_FLAGS, "--parent", "--priority", "--before", "--after"],
        },
        tree: { flags: PROFILE_JSON_FLAGS },
        export: { flags: [...PROFILE_JSON_FLAGS, "--output"] },
        import: { flags: [...PROFILE_JSON_FLAGS, "--files", "--parent"] },
      },
    },
    completion: { flags: HELP_FLAGS },
  },
};

function resolveCompletionNode(path: string[]): CompletionNode {
  let node = COMPLETION_TREE;

  for (const token of path) {
    const next = node.subcommands?.[token];
    if (!next) {
      return node;
    }
    node = next;
  }

  return node;
}

function normalizeCommandPath(argsBeforeCurrent: string[]): string[] {
  const path: string[] = [];

  for (const token of argsBeforeCurrent) {
    if (token.startsWith("-")) {
      break;
    }
    path.push(token);
  }

  return path;
}

export function getCompletionCandidates(argsBeforeCurrent: string[], current: string): string[] {
  const path = normalizeCommandPath(argsBeforeCurrent);
  const node = resolveCompletionNode(path);
  const currentValue = current.trim();
  const includeFlags = currentValue.startsWith("-") || currentValue.length === 0;

  const candidates = new Set<string>();

  for (const name of Object.keys(node.subcommands ?? {})) {
    candidates.add(name);
  }

  if (includeFlags) {
    for (const flag of node.flags ?? []) {
      candidates.add(flag);
    }
  }

  return [...candidates].filter((item) => item.startsWith(currentValue)).sort();
}

export function renderBashCompletion(bin = "minidocs"): string {
  return `_${bin}_completion() {
  local cur
  cur="\${COMP_WORDS[COMP_CWORD]}"
  local -a args
  args=("\${COMP_WORDS[@]:1:COMP_CWORD}")

  local completions
  if ! completions=$(MINIDOCS_COMP_CUR="$cur" ${bin} __complete "\${args[@]}" 2>/dev/null); then
    return 0
  fi

  COMPREPLY=()
  while IFS= read -r line; do
    [[ -n "$line" ]] && COMPREPLY+=("$line")
  done <<< "$completions"
}

complete -F _${bin}_completion ${bin}
`;
}

export function renderZshCompletion(bin = "minidocs"): string {
  return `#compdef ${bin}

_${bin}_completion() {
  local cur
  cur="\${words[CURRENT]}"
  local -a args
  if (( CURRENT > 1 )); then
    args=("\${(@)words[2,CURRENT-1]}")
  else
    args=()
  fi

  local -a completions
  completions=("\${(@f)$(MINIDOCS_COMP_CUR="$cur" ${bin} __complete "\${args[@]}" 2>/dev/null)}")
  compadd -- "\${completions[@]}"
}

compdef _${bin}_completion ${bin}
`;
}

export function renderCompletionScript(shell: string, bin = "minidocs"): string {
  const normalized = shell.trim().toLowerCase();
  if (normalized === "bash") {
    return renderBashCompletion(bin);
  }
  if (normalized === "zsh") {
    return renderZshCompletion(bin);
  }
  throw new CliError(`Unsupported shell "${shell}". Supported shells: bash, zsh.`);
}
