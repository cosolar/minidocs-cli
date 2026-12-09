# minidocs-cli

一体化命令行工具，用一个 `minidocs` 命令管理两个平台的 MiniDocs 内容：

- `minidocs halo ...`：Halo 平台上的 [MiniDocs 插件](https://github.com)，基于 Halo Console REST API（`console.api.minidocs.halo.run/v1alpha1`）。
- `minidocs app ...`：MiniDocs 自建平台（独立部署版），基于其 Console / Portal API。

两个平台的配置、凭据与环境变量完全隔离，互不影响。

## 功能特性

- **双命名空间**：`halo` 与 `app` 各有一套完整命令，结构清晰，不会混淆。
- **多站点 profile（Halo）**：支持 `basic` / `bearer` 两种认证，凭据通过系统钥匙串安全存储。
- **自建平台账号（app）**：独立 `app.json` 配置与 `MINIDOCS_APP_*` 环境变量，支持组织切换、默认知识库。
- **知识库管理**：列表、详情、创建、更新、删除、统计、导入导出。
- **文档管理**：目录树、读取、新建、更新、移动、重命名、发布、删除、导入导出。
- **结构化输出**：所有命令支持 `--json`，便于脚本与 Agent 使用；危险操作默认二次确认。
- **Shell 补全**：内置 `completion bash|zsh`。

## 安装

```bash
pnpm install
pnpm build
npm link        # 或 npm install -g minidocs-cli

# 开发模式
pnpm dev -- --help
```

要求 Node.js >= 22。

## 快速开始

### Halo 平台

```bash
# 1. 登录并保存 profile
minidocs halo auth login \
  --profile my-site \
  --url https://example.halo.run \
  --auth-type bearer \
  --token <personal-access-token>

# 2. 查看当前 profile
minidocs halo auth current

# 3. 知识库与文档
minidocs halo kb list
minidocs halo kb create --display-name "我的知识库" --slug my-kb --public true
minidocs halo doc create my-kb --title "Hello" --file hello.md
minidocs halo doc publish my-kb <docName>
minidocs halo doc tree my-kb
```

### 自建平台

```bash
# 1. 登录（令牌只存本地）
minidocs app login --base https://docs.example.com --token mdt_xxx

# 2. 组织与知识库
minidocs app org list
minidocs app kb list
minidocs app kb create 产品手册 --visibility org --use

# 3. 目录树、文档与检索
minidocs app tree
minidocs app doc get 指南/入门.md
minidocs app doc put 指南/入门.md --file ./入门.md
minidocs app search 安装 --kb 产品手册
```

## 命令参考

### 全局

| 命令 | 说明 |
| --- | --- |
| `minidocs --help` | 查看平台总览 |
| `minidocs halo --help` | 查看 Halo 命令 |
| `minidocs app --help` | 查看自建平台命令 |
| `minidocs completion bash\|zsh` | 生成 shell 补全脚本 |

所有子命令都支持 `-h` / `--help` 查看自身用法。

### minidocs halo

#### auth

| 命令 | 说明 |
| --- | --- |
| `halo auth login` | 登录并保存 profile（`--profile` / `--url` / `--auth-type` / `--username` / `--password` / `--token`） |
| `halo auth current` | 显示当前激活的 profile |
| `halo auth profile list` | 列出所有 profile |
| `halo auth profile get <name>` | 显示指定 profile 详情 |
| `halo auth profile use <name>` | 切换激活的 profile |
| `halo auth profile delete <name>` | 删除 profile（连同钥匙串凭据） |
| `halo auth profile doctor` | 校验 profile 与凭据是否可用 |

#### kb（别名 knowledgebase）

| 命令 | 说明 |
| --- | --- |
| `halo kb list` | 分页列出知识库（`--keyword` / `--public-visible` / `--sort-by` / `--page` / `--size`） |
| `halo kb get <name>` | 知识库详情（name 或 slug） |
| `halo kb create` | 创建知识库（`--display-name` 必填） |
| `halo kb update <name>` | 更新知识库 |
| `halo kb delete <name>` | 删除知识库（级联删除文档） |
| `halo kb stats` | 聚合统计 |
| `halo kb export` | 按 `--names` 导出为 ZIP |
| `halo kb import` | 从 ZIP 导入（`--strategy overwrite\|skip`） |
| `halo kb import-preview` | 预览 ZIP 内容，不写数据 |

#### doc

| 命令 | 说明 |
| --- | --- |
| `halo doc list <kb>` | 分页列出文档 |
| `halo doc tree <kb>` | 文档层级树 |
| `halo doc get <kb> <doc>` | 文档详情 |
| `halo doc create <kb>` | 创建文档（`--title` 必填） |
| `halo doc update <kb> <doc>` | 更新文档 |
| `halo doc delete <kb> <doc>` | 删除文档（级联删除子树） |
| `halo doc publish <kb> <doc>` | 发布文档 |
| `halo doc unpublish <kb> <doc>` | 取消发布 |
| `halo doc move <kb> <doc>` | 移动 / 排序 |
| `halo doc export <kb> <doc>` | 导出为 Markdown |
| `halo doc import <kb>` | 批量导入 Markdown |

### minidocs app

#### 认证与组织

| 命令 | 说明 |
| --- | --- |
| `app login` | 保存地址与令牌（`--base` / `--token` / `--org` / `--no-verify`） |
| `app logout` | 清除令牌（`--all` 连同地址一起删） |
| `app whoami` | 当前账号与可切换的组织 |
| `app org list` | 我加入的组织 |
| `app org members` | 组织成员与用户 ID |
| `app org use <slug>` | 记住默认组织 |

#### kb

| 命令 | 说明 |
| --- | --- |
| `app kb list` | 列出知识库（`--keyword` / `--visibility` / `--page` / `--size`） |
| `app kb create <名称>` | 创建知识库（`--visibility` / `--description` / `--tags` / `--use`） |
| `app kb show [<slug>]` | 知识库详情 |
| `app kb update [<slug>]` | 修改名称、描述、标签、可见性 |
| `app kb cover set\|clear\|show` | 上传 / 外链 / 清空封面 |
| `app kb maintain <scope>` | 维护档位：`owner_only` / `members` / `org_all` |
| `app kb member list\|add\|remove` | 维护名单 |
| `app kb use <slug>` | 记住默认知识库 |
| `app kb rm [<slug>]` | 删除知识库（`--yes`） |

#### 文档与内容

| 命令 | 说明 |
| --- | --- |
| `app tree` | 目录树（`--depth` / `--refresh`） |
| `app doc get <路径>` | 读取原文（`--out` / `--meta`） |
| `app doc new <路径>` | 新建文档（`--content` / `--file`） |
| `app doc put <路径>` | 更新文档（`--content` / `--file` / `--stdin` / `--create` / `--dry-run`） |
| `app doc rm <路径...>` | 删除（`--yes` / `--dry-run`） |
| `app doc mv <路径> --to <目录>` | 移动（`--mkdir`） |
| `app doc rename <路径> --name <新名字>` | 重命名 |
| `app doc mkdir <目录...>` | 建目录（已存在视作成功） |
| `app doc lock\|unlock <路径>` | 查询 / 释放编辑锁 |
| `app import <目录\|zip\|文件...>` | 批量导入（`--target` / `--flatten` / `--dry-run`） |
| `app asset upload <图片>` | 上传图片并给出 Markdown 引用 |
| `app search <关键词>` | 全文检索（`--kb` / `--page` / `--size`） |
| `app api <METHOD> </api/...>` | 原始接口调试（`--data` / `--file`） |

## Agent Skills

仓库内置两个遵循 [Agent Skills 开放标准](https://agentskills.io) 的技能，按平台拆分：

| 技能 | 适用平台 | 目录 |
| --- | --- | --- |
| `minidocs-halo` | Halo + `halo-plugin-minidocs` | [skills/minidocs-halo](skills/minidocs-halo) |
| `minidocs-app` | 自建 / 独立部署的 MiniDocs | [skills/minidocs-app](skills/minidocs-app) |

```bash
# 安装到 Claude Code 用户级 skills 目录
cp -r skills/minidocs-halo ~/.claude/skills/
cp -r skills/minidocs-app  ~/.claude/skills/
```

两个技能都包含 `SKILL.md`、完整命令参考与错误排查，并按各自平台的概念、认证方式与安全规则编写。

## 配置与存储

- **Halo**：profile 保存在用户配置目录的 `config.json`，密码 / token 存入系统钥匙串；切换站点用 `minidocs halo auth profile use <name>`。
- **自建平台**：保存在同一配置目录下的 `app.json`（可用 `MINIDOCS_APP_CONF` 覆盖），支持 `MINIDOCS_APP_BASE` / `MINIDOCS_APP_TOKEN` / `MINIDOCS_APP_ORG` / `MINIDOCS_APP_KB` 环境变量。
- 两套配置互不读取、互不覆盖。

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
