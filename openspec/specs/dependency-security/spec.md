# dependency-security Specification

## Purpose

定義 @mahudas/apollo4 套件相依的安全基準：發布的 lockfile 不得含有已知、且上游已提供修補版本的高風險弱點。

## Requirements

### Requirement: Lockfile 不含可修補的 CRITICAL/HIGH 弱點
對 `package-lock.json` 執行 `trivy fs` 掃描時，結果 SHALL NOT 包含任何 CRITICAL 或 HIGH 等級、且已有 Fixed Version 的弱點。

#### Scenario: 升級後重新掃描
- **WHEN** 完成相依套件升級後，以 `trivy fs --severity CRITICAL,HIGH` 掃描專案
- **THEN** 結果沒有任何已有 Fixed Version 的弱點

#### Scenario: 原報告中的 CRITICAL 弱點
- **WHEN** 檢查 form-data、koa、proxy-addr、sha.js 在 lockfile 中解析到的版本
- **THEN** 這些套件都不存在，或是版本不低於 trivy 報告列出的 Fixed Version

### Requirement: 掃描報告不納入版本控制
trivy 產出的 HTML 報告 SHALL 被 git 忽略，不得提交到版本庫。

#### Scenario: 產生報告
- **WHEN** 在專案根目錄產生 `trivy-fs-report.html`
- **THEN** `git status` 不會把該檔案列為 untracked
