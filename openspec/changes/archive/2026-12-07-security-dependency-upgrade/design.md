# Design

## Context

升級動機見 proposal.md 的 Why。影響設計的現況如下：

- 弱點來源：
  - `@apollo/server@4.10.4` 帶入 express 4 這一整串間接相依（body-parser、proxy-addr、send、cookie、qs、path-to-regexp 0.1）、sha.js、uuid 9、@types/node-fetch → form-data 3。
  - `mahudas@0.2.0` 帶入 koa 2.15、koa-router → path-to-regexp 6，以及 winston-daily-rotate-file 4 → moment 2.29。
  - `@graphql-tools/merge@9.0.4` 帶入 utils 10 → dset。
  - `@graphql-tools/load-files@7` 帶入 globby 11 → micromatch、braces、picomatch。
  - devDeps：mocha 10（chokidar → braces、picomatch）、nyc 15（uuid 8）、supertest 6（superagent 8 → form-data 4.0.0、qs）。
- mahudas 0.3.0 的變更：koa 3、`@koa/router@15`（path-to-regexp 8）、`engines.node >= 20`。本 plugin 只透過 `app.router.get/all(path, mw)` 註冊路由，並讀取 `ctx.headers`、`ctx.method`、`ctx.url`、`ctx.request.body`（由 koa-bodyparser 提供，0.3.0 沒有更動），沒有用到 koa 3 移除的 API。
- 已檢查 `@apollo/server@5.5.4` 的內容：`executeHTTPGraphQLRequest`、`ApolloServerPluginDrainHttpServer`、landing page plugins、`requestDidStart` / `responseForOperation` hooks 都還在；`graphql` 改成 peer dependency（`^16.11.0`）；不再相依 express。
- `@graphql-tools/merge@10`、`load-files@8` 要求 Node >= 22.18，比 mahudas 0.3.0 的 Node >= 20 更嚴格，因此整個 plugin 的最低版本由前者決定。

## Goals / Non-Goals

**Goals:**
- 消除 trivy 報告中所有已有修補版本的 CRITICAL/HIGH 弱點；可順帶修補的 MEDIUM/LOW 也一併處理。
- 對使用端維持相同的設定格式與 `ctx.gql` 擴充 API。

**Non-Goals:**
- 不將 eslint 遷移到 9 以上的 flat config，也不替換 airbnb 規則。
- 不支援 `@defer` / incremental delivery（graphql 16 不支援）。
- 不另外新增 CI 的 PR 測試 workflow。

## Decisions

### D1：Apollo Server 升級到 5.5.4，而不是 4.13
4.13 只修補 CVE-2026-23897。GHSA-9q82-xgwf-vj6h 只在 5.5.0 以上修補，而且 v4 已 EOL。5.x 不再相依 express，可以一次移除約 20 筆間接弱點。本專案用到的 API 在 5.x 都相容，遷移成本低。

### D2：`graphql` 改為直接相依（`^16.11.0`）
Apollo 5 把 graphql 改成 peer dependency。雖然 npm 7 以上會自動安裝 peer，明確宣告可以避免版本漂移，也能確保 lockfile 解析到已修補 CVE-2023-26144 的版本。不採用 graphql 17：它不符合 Apollo 5 的 peer 範圍。

### D3：@graphql-tools 採用最新的 major（merge 10 / load-files 8）
這是使用者的決定。代價是 `engines.node` 必須提高到 `>=22.18.0`。替代方案是 merge 9.2.8 + load-files 7.0.1（可支援 Node 20）：弱點修補效果相同，但 load-files 7 仍然綁在 globby 11 上，長期還會累積弱點。

另外，Apollo 5.5.4 內部會用 `@graphql-tools/utils <12.0.2` 與 `schema 10.1.x`，這和本專案直接使用的 utils 13 是兩套獨立安裝。兩者都已修補 CVE-2026-104852，所以可以接受重複安裝。

### D4：querystring 改從 `ctx.search` 取得
`url.parse` 已被 Node 棄用（DEP0169）。koa 的 `ctx.search` 會回傳含 `?` 的 querystring，沒有 querystring 時回傳空字串，與原本 `parse(ctx.url).search || ''` 的語意相同，而且不需要額外引入模組。

### D5：headers 改用 Apollo 匯出的 `HeaderMap`
Apollo 文件規定 `httpGraphQLRequest.headers` 必須是 `HeaderMap`。目前的實作傳入普通的 `Map`，在 5.5.4 下仍然可以運作，但這是依賴未公開的行為。改用 `HeaderMap`（它本身就是會把 key 轉成小寫的 Map）可以避免未來的小版本更新導致失效，改動也只有一行。

### D6：devDeps 只升級測試工具，eslint 留在 8.57.x
mocha 12、nyc 18、supertest 7.3.2 可以修補 dev 端的 braces、picomatch、uuid、form-data、qs 弱點，而且測試寫法相容（mocha BDD 介面、supertest API 都沒有變）。eslint 9 以上需要遷移 flat config，而 airbnb-base 沒有官方支援，不在本次範圍內。eslint 8 的相依目前沒有出現在 trivy 報告中。

### D7：套件版本升到 0.2.0
Node 版本需求、mahudas 與 Apollo 的 major 升級都是 breaking change。在 0.x 階段，依慣例提升 minor 版本。

### D8：以 `overrides` 強制 Apollo 內部的 `@graphql-tools/utils` 升到 12.0.2 以上（實作時新增）
實作時 npm audit 抓到新公布的 GHSA-c4qx-w738-7hr3（HIGH，影響 utils 10.10.1–12.0.1）。`@apollo/server@5.5.4`（目前最新穩定版）把 utils 鎖定在 `<12.0.2`，所以只能用 `overrides` 處理。Apollo 的程式只 import `@graphql-tools/schema`，沒有直接使用 utils，因此超出它宣告的範圍風險很低，並以既有測試驗證。等 Apollo 放寬範圍後就移除這個 override。

替代方案是記為已知例外、不處理：雖然實際上用不到，但掃描結果會持續出現 HIGH，也不符合 dependency-security spec，因此不採用。

dev 端剩下的 MODERATE 弱點（eslint 8 的 file-entry-cache / flat-cache / rimraf / glob 7，以及 mocha 12、nyc 18 內部的 glob 13 / minimatch 10）只影響開發環境，維持現狀並記錄在 tasks 的驗證結果中。

## Risks / Trade-offs

- [使用端還在 Node 20 或 22.18 以下] → README 的升級說明會清楚標示最低版本；`engines` 宣告讓 npm 在安裝時發出警告。
- [使用端在 `options.plugins` 放了 Apollo 4 專用的 plugin，或用了 v5 移除的選項] → README 會附上 Apollo 官方的 v4 → v5 遷移指南連結。
- [Apollo 5 的部分預設行為改變，例如變數型別錯誤的狀態碼改成 400] → 這是 Apollo 的預期行為，在 README 中說明；既有的 echo 測試會驗證主要流程。
- [回應 body 的格式是 chunked（incremental delivery）時，`body.string` 會是 undefined] → graphql 16 不會產生 chunked 回應，維持現狀；列為 Non-Goal。
- [重建 lockfile 後仍有個別間接相依還沒修補] → 實作完成後重新執行 trivy。如果還有殘留，用 `overrides` 補強，或在 tasks 中記錄原因。

## Migration Plan

1. 在 Node 22.18 以上的環境更新 `package.json`，刪除 `package-lock.json` 與 `node_modules` 後重新 `npm install`。
2. 調整程式與 CI，執行 `npm test`、`npx eslint .`。
3. 執行 `trivy fs --scanners vuln .` 驗證。
4. 發布 0.2.0。回滾方式：使用端可以將 `@mahudas/apollo4` 鎖定在 `0.1.0`。
