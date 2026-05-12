# 发布 @jisuapi/mcp

本目录暂时位于主仓库（monorepo 风格）便于与网关规格同步迭代；正式 `npm publish` 前需迁出独立仓库 `jisuapi/mcp-server`，由独立 CI 发布。

---

## 0. 预检查（本地）

```bash
cd mcp
npm install
npm run lint:secrets       # 扫描仓库中是否有硬编码的 JISUAPI_KEY=
npm run build              # tsc 编译，确保无 TS 错误
JISUAPI_KEY=YOUR_APPKEY node dist/index.js   # 启动后等 stdin 即正常
```

把 stdin 关掉后进程应正常退出。再用一个真实的 MCP 客户端（Cursor / Claude Desktop）按 README 中的配置接入，跑通 `jisuapi_search` 与 `jisuapi_execute`。

## 1. 迁出独立仓库

```bash
# 在 jisuapi 主仓根目录
git subtree split --prefix=mcp -b mcp-export

# 推到新建的空仓库
git remote add mcp git@github.com:jisuapi/mcp-server.git
git push mcp mcp-export:main
git remote remove mcp

# 本地清理
git branch -D mcp-export
```

主仓 `mcp/` 目录后续仅保留 README + 指向独立仓库的链接（或彻底删除并在文档中指明地址）。

## 2. 独立仓库 CI

`.github/workflows/publish.yml`：

```yaml
name: publish
on:
  release:
    types: [published]

jobs:
  npm-publish:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          registry-url: 'https://registry.npmjs.org'
      - run: npm ci
      - run: npm run lint:secrets
      - run: npm run build
      - run: npm publish --access public
        env:
          NODE_AUTH_TOKEN: ${{ secrets.NPM_TOKEN }}
```

`secrets.NPM_TOKEN` 必须是带 `publish` 权限的 npm scoped token。

## 3. 版本号策略

- 跟随网关规格主版本：`v1.8.1` → `@jisuapi/mcp@1.8.x`
- 网关协议 breaking change（如 `params` 字段名变更）才升 minor；纯 bugfix 升 patch
- 当前阶段处于 P0 收口前，发布 `0.1.x` 系列；规格 §18 全部 P0 项落地后发 `1.0.0`

## 4. 发布后自检

```bash
# 任意干净目录
npx -y @jisuapi/mcp --help 2>/dev/null  # 应不报错（命令仅启动 stdio server，无 --help 时立刻挂起 stdin）
echo '{"jsonrpc":"2.0","id":1,"method":"tools/list"}' | JISUAPI_KEY=test npx -y @jisuapi/mcp
```

预期 stdout 输出 JSON-RPC 响应，列出 3 个 tool。

## 5. 回滚

```bash
npm unpublish @jisuapi/mcp@<version> --force   # 仅在发布后 72h 内可用
# 或
npm deprecate @jisuapi/mcp@<version> "use <newer> instead"
```
