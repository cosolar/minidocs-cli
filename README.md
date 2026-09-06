# minidocs-cli

命令行工具，用于在 Halo 平台上管理 [MiniDocs 插件](https://github.com) 的知识库与文档。

`minidocs-cli` 基于 [Halo](https://halo.run) 的 Console REST API（`console.api.minidocs.halo.run/v1alpha1`）与 MiniDocs 插件交互，支持知识库的增删改查、导入导出、统计，以及文档的目录树、发布、移动、批量导入等操作。

## 功能特性

- **多配置文件**：可保存多个 Halo 站点 profile，支持 `basic` / `bearer` 两种认证方式，凭据通过系统钥匙串安全存储。
- **知识库管理**：`list` / `get` / `create` / `update` / `delete` / `stats` / `export` / `import` / `import-preview`。
- **文档管理**：`list` / `tree` / `get` / `create` / `update` / `delete` / `publish` / `unpublish` / `move` / `export` / `import`。
- **结构化输出**：所有命令支持 `--json` 输出，便于脚本化；危险操作默认二次确认（`--force` 跳过）。
- **Shell 补全**：内置 `completion bash|zsh` 命令生成补全脚本。

## 安装

```bash
# 全局安装（从源码构建后链接到 PATH）
pnpm install
pnpm build
npm link

# 或者直接运行源码（开发模式）
pnpm dev -- --help
```

要求 Node.js >= 22。

## 快速开始

```bash
# 1. 登录并保存 profile（交互式）
minidocs auth login

# 2. 查看当前 profile
minidocs auth current

# 3. 创建知识库
minidocs knowledgebase create --display-name "我的知识库" --slug my-kb --public true

# 4. 在知识库下创建文档（读取本地 Markdown 文件）
minidocs doc create my-kb --title "Hello" --file hello.md

# 5. 发布文档
minidocs doc publish my-kb <docName>

# 6. 查看知识库文档树
minidocs doc tree my-kb
```

非交互模式（脚本/CI）需要显式传入全部参数：

```bash
minidocs auth login \
  --profile local \
  --url http://127.0.0.1:8090 \
  --auth-type bearer \
  --token <personal-access-token>
```

## 命令参考

所有命令都支持 `--profile <name>`（指定 profile，默认使用激活的 profile）与 `--json`（输出 JSON）。

### auth

| 命令 | 说明 |
| --- | --- |
| `auth login` | 登录并保存 profile（`--url` / `--auth-type` / `--username` / `--password` / `--token`） |
| `auth current` | 显示当前激活的 profile |
| `auth profile list` | 列出所有已保存的 profile |
| `auth profile get <name>` | 显示指定 profile 详情 |
| `auth profile use <name>` | 切换激活的 profile |
| `auth profile delete <name>` | 删除 profile（连同钥匙串凭据） |
| `auth profile doctor` | 校验已保存的 profile 与凭据是否可用 |

### knowledgebase

| 命令 | 说明 |
| --- | --- |
| `knowledgebase list` | 分页列出知识库（`--keyword` / `--public-visible` / `--sort-by` / `--page` / `--size`） |
| `knowledgebase get <name>` | 显示知识库详情（`name` 支持 name 或 slug） |
| `knowledgebase create` | 创建知识库（`--display-name` 必填） |
| `knowledgebase update <name>` | 更新知识库 |
| `knowledgebase delete <name>` | 删除知识库（级联删除其文档，需确认或 `--force`） |
| `knowledgebase stats` | 显示聚合统计（总数、公开/私有数、文档数、增长量等） |
| `knowledgebase export` | 按 `--names` 导出知识库为 ZIP |
| `knowledgebase import` | 从 ZIP 导入知识库（`--strategy overwrite\|skip`，overwrite 需确认或 `--force`） |
| `knowledgebase import-preview` | 预览 ZIP 中的可导入项，不写数据 |

创建/更新知识库可选字段：`--display-name`、`--slug`、`--description`、`--logo`、`--cover`、`--public`、`--members`、`--tags`、`--priority`、`--share-enabled`、`--share-password`、`--share-expires-at`。

### doc

| 命令 | 说明 |
| --- | --- |
| `doc list <kb>` | 分页列出文档（`--keyword` / `--phase` / `--page` / `--size`） |
| `doc tree <kb>` | 以缩进树展示文档层级（`●` 已发布，`○` 草稿） |
| `doc get <kb> <doc>` | 显示文档详情（`doc` 为文档 metadata.name） |
| `doc create <kb>` | 创建文档（`--title` 必填） |
| `doc update <kb> <doc>` | 更新文档 |
| `doc delete <kb> <doc>` | 删除文档（级联删除子树，需确认或 `--force`） |
| `doc publish <kb> <doc>` | 发布文档 |
| `doc unpublish <kb> <doc>` | 取消发布 |
| `doc move <kb> <doc>` | 移动/排序文档（`--parent` / `--priority` / `--before` / `--after`） |
| `doc export <kb> <doc>` | 导出单篇文档为 Markdown（`--output` 指定路径） |
| `doc import <kb>` | 批量导入 Markdown 文件为文档（`--files a.md,b.md`，可选 `--parent`） |

创建/更新文档可选字段：`--title`、`--slug`、`--raw`（内联 Markdown）、`--file`（从文件读取）、`--summary`、`--cover`、`--parent`、`--priority`、`--tags`、`--phase`（`draft` / `published`）。

> `--file` 与 `--raw` 同时给出时 `--file` 优先；`doc import` 以文件名（去掉 `.md`）作为文档标题，保留 UTF-8 BOM 剥离。

### completion

```bash
eval "$(minidocs completion bash)"    # bash
eval "$(minidocs completion zsh)"     # zsh
```

## 配置与存储

- 配置文件保存在用户配置目录（`~/.minidocs/` 下，具体随平台而变），profile 中不含明文密码/token。
- 凭据（密码、token）通过系统钥匙串（`@napi-rs/keyring`）安全存储。
- 切换站点时使用 `minidocs auth profile use <name>`。

## 开发

```bash
pnpm install
pnpm dev -- --help          # tsx 直接运行源码
pnpm typecheck              # tsc --noEmit
pnpm test                   # vitest run
pnpm build                  # tsc 输出到 dist/
pnpm check                  # typecheck + test + build
```

## License

MIT
