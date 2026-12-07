# Proposal

## Why

`trivy fs` 掃描 `package-lock.json` 找到 37 筆弱點，其中 4 筆 CRITICAL（form-data、koa、proxy-addr、sha.js）、14 筆 HIGH。這些弱點主要來自已 EOL 的 `@apollo/server@4.10.4`（間接相依 express 4）、`mahudas@0.2.0`（koa 2、koa-router），以及舊版的 `@graphql-tools/*`。上游已發布 `mahudas@0.3.0` 修補這些相依套件，因此現在一併升級，消除這些風險。

## What Changes

- **BREAKING** 將 `mahudas` 升到 `^0.3.0`（koa 3、`@koa/router` 15 / path-to-regexp 8）。`config.apollo4.path` 必須符合 path-to-regexp 8 的語法。
- **BREAKING** 將 `@apollo/server` 從 `4.10.4` 升到 `^5.5.4`，並把 `graphql`（`^16.11.0`）列為直接相依，以滿足 Apollo 5 的 peer dependency。
- **BREAKING** 將 `@graphql-tools/merge` 升到 `^10.0.10`、`@graphql-tools/load-files` 升到 `^8.0.10`。這兩個版本要求 Node.js >= 22.18，因此 `package.json` 新增 `engines.node: ">=22.18.0"`。
- 將 `dataloader` 升到 `^2.2.3`。
- devDependencies：`mocha` 升到 `^12`、`nyc` 升到 `^18`、`supertest` 升到 `^7.3.2`。`eslint` 維持 8 系列（升到 8.57.x），不遷移到 flat config。
- 重建 `package-lock.json`，讓間接相依的套件都解析到已修補的版本。
- `lib/server_middleware.js`：querystring 改從 koa 的 `ctx.search` 取得，不再使用已棄用的 `url.parse`。
- GitHub Actions `npm-publish.yml`：Node 16 改為 22，`actions/checkout`、`actions/setup-node` 升到 v4。
- README：更新相依版本，並補充 0.1.x → 0.2.0 的升級說明（Node 版本、path 語法）。
- `.gitignore`：加入 trivy 產出的 HTML 報告。
- 套件版本由 `0.1.0` 升到 `0.2.0`。

## Capabilities

### New Capabilities
- `graphql-endpoint`：plugin 在 Mahudas 上掛載 Apollo GraphQL endpoint 的行為，包括執行環境需求、路徑註冊、GET/POST 請求轉送，以及 landing page 開關。
- `dependency-security`：套件相依的安全基準，也就是發布前 lockfile 不得含有已知且已有修補版本的 CRITICAL/HIGH 弱點。

### Modified Capabilities
（無，`openspec/specs/` 目前沒有既有的 spec）

## Impact

- **相依套件**：`package.json`、`package-lock.json`。
- **程式**：`lib/server_middleware.js`。另外需要驗證 `lib/apollo_server.js` 與 `lib/plugin/useDataLoader.js` 在 Apollo 5 下仍然相容。
- **CI**：`.github/workflows/npm-publish.yml`。
- **文件**：`README.md`。
- **使用端（breaking）**：使用此 plugin 的專案必須：
  - 使用 Node.js >= 22.18；
  - 一併升級到 mahudas 0.3.x；
  - 確認自訂的 Apollo `options`（例如 plugins）與 Apollo Server 5 相容；
  - 確認 `apollo4.path` 符合 path-to-regexp 8 語法。
