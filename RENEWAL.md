# GPT AI Assistant 自用翻新紀錄

從 [japen0617/gpt-ai-assistant](https://github.com/japen0617/gpt-ai-assistant) 的 `main` 匯入，起點為 `d84c806b8368ded9d790067235827cdac32a23ab`，本機分支為 `renew/baseline`。授權為 MIT。與 2024-07-10 的 v4.9.1 提交 `9263770` 相比，僅 README 有變更。

## 重現原版（切換至上述原始提交後適用）

本機使用 Node.js 23.9.0、npm 11.3.0。Dockerfile 指定 Node.js 18，尚未驗證容器。專案直接執行 JavaScript，沒有建置步驟。

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm test -- --runInBand
node_modules/.bin/eslint app api config constants middleware services storage tests utils
```

- Jest 共 10 項通過。其中 9 項可離線執行，另 1 項連網重跑通過。離線時可用 `npm test -- --runInBand --testPathIgnorePatterns=version.test.js`。ESLint 僅提示未安裝 React。
- 在本機以測試密鑰送出空事件陣列，`POST /webhook` 對錯誤簽章回傳 403，正確簽章回傳 200。測試未連接真實 LINE、OpenAI、SerpApi 或 Vercel 帳號。
- 若需本機測試，使用 `NODE_ENV=test APP_PORT=3000 LINE_CHANNEL_SECRET=local-test npm start`。此模式讀取 `.env.test`，文字與繪圖使用模擬結果。服務未限制監聽介面，請在隔離環境使用。按 Ctrl+C 停止。

## AI Studio 改版

已在本機替換原版 OpenAI 介面。Vercel 使用同一組 AI Studio 金鑰進行分類、生成與語音轉錄。詳細設定及指令見 [README](README.md)。SQLite、文件問答及個人知識庫仍暫緩。

- 已驗證乾淨安裝、ESLint、Jest 和本機 HTTP Webhook。缺少簽章和錯誤簽章均回覆 403，正確簽章回覆 200。使用模擬服務驗證 Decision 2 選擇 Helium 並交由 LINE 回覆。
- 預設關閉生圖。另以測試圖檔驗證選用功能的 JPEG 轉換與 LINE 訊息格式。上傳及遠端 API 皆為模擬。
- 尚待驗證實際帳戶的模型權限、配額、延遲、繁中分類品質、LINE 媒體格式及 Vercel 雲端部署。未使用個人金鑰或發送真實訊息。
