# Tasks

## 1. 相依套件升級

- [x] 1.1 修改 `package.json`：
  - dependencies：`mahudas ^0.3.0`、`@apollo/server ^5.5.4`、`graphql ^16.11.0`（新增）、`@graphql-tools/merge ^10.0.10`、`@graphql-tools/load-files ^8.0.10`、`dataloader ^2.2.3`
  - devDependencies：`mocha ^12.0.3`、`nyc ^18.0.0`、`supertest ^7.3.2`、`eslint ^8.57.1`
  - 新增 `engines.node: ">=22.18.0"`，`version` 改為 `0.2.0`

  驗證：`node -e "require('./package.json')"` 可正常解析，且上述欄位與數值正確
- [x] 1.2 刪除 `package-lock.json` 與 `node_modules` 後重新執行 `npm install`。驗證：`npm ls --all` 沒有 invalid 或 missing；`npm ls koa express sha.js proxy-addr form-data` 顯示 koa >= 3、沒有 express，其餘套件不存在或版本不低於 Fixed Version
- [x] 1.3 如果 `npm ls` 仍顯示 trivy 報告中的套件低於 Fixed Version（例如 picomatch、qs、moment、@protobufjs/utf8），用 `npm update <pkg>` 或 `package.json` 的 `overrides` 補強。驗證：再次執行 `npm ls <pkg> --all`，所有版本都不低於 Fixed Version
- [x] 1.4 在 `package.json` 加上 `overrides`，將 `@apollo/server` 底下的 `@graphql-tools/utils` 強制升到 `^12.0.2`（修補實作時新發現的 GHSA-c4qx-w738-7hr3，見 D8）。驗證：`npm ls @graphql-tools/utils --all` 沒有低於 12.0.2 的版本，且 `npm audit --omit=dev` 沒有 HIGH 以上的弱點

## 2. 程式調整（Apollo 5 / koa 3 相容）

- [x] 2.1 `lib/server_middleware.js`：
  - 移除 `url.parse`，querystring 改用 `ctx.search`（D4）
  - headers 改用 `@apollo/server` 匯出的 `HeaderMap`（D5）
  - 在檔案最上方加上簡短的功能說明註解

  驗證：`npm test` 通過
- [x] 2.2 檢查 `lib/apollo_server.js` 與 `lib/plugin/useDataLoader.js` 在 Apollo 5 下的相容性（`ApolloServerPluginDrainHttpServer`、landing page plugins、`responseForOperation` hook）。有改動的檔案在最上方加上功能說明註解。驗證：`npm test` 通過，啟動時沒有 deprecation 警告（`NODE_OPTIONS=--throw-deprecation npm test`）
- [x] 2.3 在 `test/test.js` 補上 spec 的測試案例：
  - landing page 關閉時，GET 回應 404、POST 回應 200
  - GET 查詢字串轉送（需要 landingPage 開啟，並帶上 `apollo-require-preflight` 標頭）
  - 同一請求內的 `useDataLoader` 共用同一個實例（必要時在 `test/app/gql` 新增 resolver / typedef）

  驗證：`npm test` 全部通過
- [x] 2.4 執行 `npx eslint .`。驗證：沒有 error

## 3. CI、文件與版本控制設定

- [x] 3.1 `.github/workflows/npm-publish.yml`：`node-version` 改為 22，`actions/checkout`、`actions/setup-node` 升到 v4，並在檔案最上方加上中文功能說明。驗證：檢查 YAML 語法（例如 `npx yaml-lint` 或肉眼確認縮排），內容與 mahudas 0.3.0 的 workflow 一致
- [x] 3.2 `.gitignore` 加入 `trivy-*.html`。驗證：`git status --porcelain` 不再列出 `trivy-fs-report.html`
- [x] 3.3 更新 `README.md`：
  - 修正標題中的 Apollo 版本說明
  - 更新 Dependencies 清單
  - 新增「從 0.1.x 升級到 0.2.0」章節：Node >= 22.18、需要 mahudas 0.3.x、`path` 必須符合 path-to-regexp 8 語法（例如 `{*rest}`、`{/:id}`）、Apollo 4 → 5 遷移指南連結

  驗證：README 中的版本號與 `package.json` 一致

## 4. 整合驗證

- [x] 4.1 執行 `trivy fs --scanners vuln --severity CRITICAL,HIGH .`。本機目前沒有安裝 trivy，需要先 `brew install trivy`，或改用 `docker run aquasec/trivy`。驗證：沒有已有 Fixed Version 的 CRITICAL/HIGH 弱點；如果還有殘留，記錄套件名稱與無法修補的原因
- [x] 4.2 用完整的 trivy 掃描（含 MEDIUM/LOW）和原報告比對，並在本 change 中記下修補結果摘要（原有 37 筆 → 剩餘 N 筆）。驗證：摘要已寫入本檔案下方的「驗證結果」區塊

## 驗證結果

掃描日期：2026-12-07，工具：`aquasec/trivy:latest`（Docker），目標：`package-lock.json`

- **預設掃描（與原報告相同，不含 devDependencies）**：原有 37 筆（CRITICAL 4 / HIGH 14 / MEDIUM 12 / LOW 7）→ **剩餘 0 筆**。
- **實作時新發現**：GHSA-c4qx-w738-7hr3（`@graphql-tools/utils@12.0.1`，HIGH）不在原報告中，已用 `overrides` 修補（D8）。`npm audit --omit=dev` 結果為 0 vulnerabilities。
- **含 devDependencies（`--include-dev-deps`）**：剩餘 5 筆 MEDIUM，全部是開發工具的間接相依，不會打包進使用端。依使用者決定維持現狀：
  - glob 13.0.7（mocha 12、nyc 18）：CVE-2026-137196、CVE-2026-144291，修補版本是 14.0.6
  - glob 7.2.3（eslint 8 → flat-cache → rimraf 3）：CVE-2026-144291，需要 eslint 10 才能修補
  - minimatch 10.2.6（mocha 12、test-exclude）：CVE-2026-118764、CVE-2026-140006，修補版本是 11.0.8
- **測試**：`npm test` 6 passing；`npx eslint .` 無 error；`NODE_OPTIONS=--throw-deprecation` 沒有 deprecation。
