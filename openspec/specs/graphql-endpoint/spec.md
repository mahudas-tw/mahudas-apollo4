# graphql-endpoint Specification

## Purpose

定義 @mahudas/apollo4 plugin 如何在 Mahudas 應用程式上掛載 Apollo GraphQL endpoint，包括執行環境需求、路徑註冊、請求轉送與 landing page 開關。

## Requirements

### Requirement: 執行環境需求
plugin SHALL 在 package metadata 中宣告最低支援的 Node.js 版本為 22.18.0，並 SHALL 搭配 mahudas 0.3.x 運作。

#### Scenario: 宣告 Node.js 版本
- **WHEN** 使用者查看 plugin 的 package metadata
- **THEN** `engines.node` 為 `>=22.18.0`

#### Scenario: 在 mahudas 0.3.x 上啟動
- **WHEN** 以 mahudas 0.3.x 啟動已啟用此 plugin 的應用程式
- **THEN** server 正常啟動，且 GraphQL endpoint 可以接受請求

### Requirement: 依設定路徑註冊 endpoint
plugin SHALL 為 `config.apollo4` 的每一組設定（單一物件或陣列）在其 `path` 註冊 GraphQL endpoint。`path` MUST 符合 path-to-regexp 8 語法；不符合時，應用程式 SHALL 在啟動階段拋出錯誤，而不是默默略過。

#### Scenario: 單一路徑
- **WHEN** `config.apollo4.path` 為 `/gql`，並且收到一個合法的 GraphQL POST 請求
- **THEN** 回應狀態為 200，body 是該查詢的執行結果

#### Scenario: 多組設定
- **WHEN** `config.apollo4` 是包含兩組不同 `path` 的陣列
- **THEN** 兩個 path 都能各自處理 GraphQL 請求

#### Scenario: 使用舊語法的路徑
- **WHEN** `config.apollo4.path` 使用 path-to-regexp 8 不支援的舊語法，例如 `/gql/(.*)`
- **THEN** 應用程式在啟動階段拋出錯誤

### Requirement: 轉送 GET 請求的查詢字串
plugin SHALL 將 HTTP 請求的 querystring 原封不動地轉交給 GraphQL 執行，讓 GET 方式送出的查詢能被正確處理。

#### Scenario: GET 查詢
- **WHEN** landing page 為開啟狀態，並以 GET 送出 `?query={echo(msg:"hi"){msg}}`，且帶有 Apollo CSRF 防護要求的標頭
- **THEN** 回應狀態為 200，`data.echo.msg` 為 `"hi"`

### Requirement: Landing page 開關
plugin SHALL 依 `landingPage` 設定決定是否提供 landing page；未設定時，SHALL 只在 `NODE_ENV` 不是 `production` 時開啟。landing page 關閉時，對 endpoint 的 GET 請求 SHALL 回應 404。

#### Scenario: 關閉 landing page
- **WHEN** `landingPage` 為 `false`，並且對 endpoint 送出 GET 請求
- **THEN** 回應狀態為 404

#### Scenario: 關閉時仍可使用 POST
- **WHEN** `landingPage` 為 `false`，並且對 endpoint 送出 GraphQL POST 請求
- **THEN** 回應狀態為 200，body 是該查詢的執行結果

### Requirement: Resolver 間共用 DataLoader
在同一個 GraphQL 請求中，`ctx.gql.useDataLoader(name, fn)` SHALL 對相同的 `name` 回傳同一個 DataLoader 實例；不同請求之間 SHALL NOT 共用 DataLoader。

#### Scenario: 同一請求共用
- **WHEN** 同一個請求內的兩個 resolver 都以 `'users'` 呼叫 `useDataLoader`
- **THEN** 兩者拿到的是同一個 DataLoader 實例
