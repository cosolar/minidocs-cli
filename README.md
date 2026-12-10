# minidocs-cli

MiniDocs 生态的配套命令行工具。它服务于两个项目——如果你正在使用其中之一，这个 CLI 就是它的终端管理入口：

| 项目 | 它是什么 | 对应命令 |
| --- | --- | --- |
| [halo-plugin-minidocs](https://github.com/cosolar/halo-plugin-minidocs) | 运行在 [Halo](https://halo.run) 上的 MiniDocs 知识库插件 | `minidocs halo ...` |
| [minidocs](https://github.com/cosolar/minidocs) | 极简智库（应用平台）：可独立部署的开源 Markdown 知识库平台 | `minidocs app ...` |

> 不用打开网页后台，就能在本地或 CI 中创建知识库、批量导入 Markdown、读写文档、发布内容、迁移数据，也可以交给 AI Agent 通过 Skills 自动执行。

`minidocs` 一个命令包含两个命名空间，配置、凭据与环境变量完全隔离：

- `minidocs halo ...`：面向 Halo 插件版，基于 Halo Console REST API（`console.api.minidocs.halo.run/v1alpha1`）。
- `minidocs app ...`：面向极简智库（应用平台），基于其 Console / Portal API。

不想手动敲命令？仓库内置两个 Agent Skills，安装后可以让 Claude Code、Codex、TRAE 等智能体直接管理内容，见 [Agent Skills](#agent-skills)。

## 我该用哪一套命令？

| 你的情况 | 使用 |
| --- | --- |
| Halo 站点已安装 `halo-plugin-minidocs` | `minidocs halo` |
| 独立部署了 `cosolar/minidocs` | `minidocs app` |
| 两个都在用 | 两套命令共存，互不影响 |

### 两个平台能做什么

| 能力 | Halo 插件版 | 极简智库（应用服务平台） |
| --- | --- | --- |
| 知识库 | 多库、公开/私有、成员、分享 | 组织/租户、可见性、维护档位、维护名单 |
| 文档 | 树形结构、草稿/发布、移动排序 | 路径式目录、编辑锁、并发基线校验 |
| 批量内容 | Markdown 批量导入、ZIP 导出导入 | 文件夹/ZIP 批量导入、图片上传 |
| 认证 | Halo PAT / Basic Auth + 系统钥匙串 | `mdt_` 访问令牌 + 独立 `app.json` |
| 其它 | 标签、统计、分享链接 | 组织切换、全文检索、原始 API 调试 |

## 安装

```bash
npm install -g minidocs-cli
minidocs --version
```

要求 Node.js >= 22。

从源码开发：

```bash
pnpm install
pnpm build
npm link
pnpm dev -- --help     # 直接运行源码
```

## 快速开始

### Halo 平台（[halo-plugin-minidocs](https://github.com/cosolar/halo-plugin-minidocs)）

前提：Halo `>= 2.26.0`，站点已安装 `halo-plugin-minidocs`，并已在 Halo 后台创建个人访问令牌（PAT）。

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

### 极简智库平台（[cosolar/minidocs](https://github.com/cosolar/minidocs)）

前提：已部署 `cosolar/minidocs`，并拥有 `mdt_` 开头的读写访问令牌。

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
| `minidocs app --help` | 查看极简智库（应用平台）命令 |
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
| `minidocs-app` | 极简智库（应用平台） | [skills/minidocs-app](skills/minidocs-app) |

### 一句话让 Agent 自己安装

把下面这段话直接发给你的 AI 助手（Claude Code、Cursor、Codex、TRAE 等支持 Skills 的宿主），它会自己完成安装与验证：

```text
请帮我安装 minidocs-cli 的技能包：
1. 运行 npx skills add cosolar/minidocs-cli -g --all
   （如果只需要一个平台，改用 -s minidocs-halo 或 -s minidocs-app）
2. 确认用户级 skills 目录下存在 minidocs-halo/SKILL.md 与 minidocs-app/SKILL.md，
   且 frontmatter 里的 name 与目录名一致
3. 运行 minidocs --version、minidocs halo --help、minidocs app --help 验证 CLI
4. 报告安装路径与验证结果；不要读取或输出用户的访问令牌
```

也可以自己执行：

```bash
# 安装两个技能到当前宿主的用户级目录
npx skills add cosolar/minidocs-cli -g --all

# 只安装其中一个（宿主标识可用 -a 指定，如 claude-code / codex / cursor）
npx skills add cosolar/minidocs-cli -g -s minidocs-halo -y
npx skills add cosolar/minidocs-cli -g -s minidocs-app -y

# 只查看仓库里有哪些技能，不安装
npx skills add cosolar/minidocs-cli --list
```

> 如果拉取 GitHub 失败，先确认网络或代理；`npm install -g minidocs-cli` 的包里同样包含
> `skills/` 目录，也可以直接从全局 npm 包复制，避免访问 GitHub。

### 手动复制

```bash
cp -r skills/minidocs-halo ~/.claude/skills/
cp -r skills/minidocs-app  ~/.claude/skills/
```

两个技能都包含 `SKILL.md`、完整命令参考与错误排查，并按各自平台的概念、认证方式与安全规则编写。

## 配置与存储

- **Halo**：profile 保存在用户配置目录的 `config.json`，密码 / token 存入系统钥匙串；切换站点用 `minidocs halo auth profile use <name>`。
- **极简智库（应用平台）**：保存在同一配置目录下的 `app.json`（可用 `MINIDOCS_APP_CONF` 覆盖），支持 `MINIDOCS_APP_BASE` / `MINIDOCS_APP_TOKEN` / `MINIDOCS_APP_ORG` / `MINIDOCS_APP_KB` 环境变量。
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
