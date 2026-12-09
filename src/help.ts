import packageJson from "../package.json" with { type: "json" };

export function renderRootHelp(): string {
  return `minidocs ${packageJson.version} — MiniDocs 一体化命令行

用法:
  minidocs halo <命令> [参数]    Halo 平台（MiniDocs 插件）
  minidocs app <命令> [参数]     自建平台（MiniDocs 独立部署）

平台:
  halo    认证、知识库、文档管理（Halo Console API）
  app     登录、组织、知识库、目录树、文档、批量导入、检索等

其它:
  completion <bash|zsh>          生成 shell 补全脚本

全局参数:
  -h, --help                     查看帮助
  -v, --version                  查看版本

示例:
  minidocs halo auth login --profile my-site --url https://example.halo.run --auth-type bearer --token <PAT>
  minidocs halo kb list
  minidocs halo doc tree my-kb
  minidocs app login --base https://docs.example.com --token mdt_xxx
  minidocs app kb list
  minidocs app tree

提示:
  两个平台的配置相互隔离：
  - halo：profile 配置 + 系统钥匙串凭据
  - app：独立 app.json 配置 + MINIDOCS_APP_* 环境变量
`;
}
