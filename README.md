# LINE Gemini 助理

這是 GPT AI Assistant 4.9.1 的自用改版。LINE Webhook 由 Vercel 上的 Express 處理，所有 AI 請求使用同一組 Google AI Studio 金鑰，送往 Gemini Developer API。

## 在 Vercel 啟用

1. 在 [Google AI Studio](https://aistudio.google.com/apikey) 建立 API 金鑰。在 LINE Developers 的 Messaging API 頻道取得 Channel Secret 和 Channel Access Token。
2. 將此專案目錄設為 Vercel 專案根目錄，使用 Node.js 22 或 24，不需前端建置命令。依 [.env.example](.env.example) 設定下表的環境變數。Vercel 上請留空 `APP_PORT`，不要上傳本機的 `.env`。
3. 部署後，將 LINE Webhook URL 設為 `https://你的網域/webhook`，執行 Verify 並啟用 Webhook。若 LINE 官方帳號也設定了自動回覆，請檢查是否重複回覆。
4. 傳送 `/info on`，再傳「你好」。正常會看到分類模型和實際回答模型。以 `/draw 貓` 確認生圖仍關閉。變更環境變數後重新部署。

| 環境變數 | 說明 |
| --- | --- |
| `GEMINI_API_KEY` | 必填，僅存於伺服器端 |
| `LINE_CHANNEL_SECRET` | 必填，用於驗證原始請求簽章 |
| `LINE_CHANNEL_ACCESS_TOKEN` | 必填，用於下載媒體及回覆訊息 |
| `GEMINI_IMAGE_ENABLED` | 預設 `false`。看圖、語音和文字功能不需要打開 |
| `APP_DEBUG` | 維持 `false`，避免在日誌輸出對話 |

日常聊天不需要 Vercel 管理權杖、Blob 或其他 AI 金鑰。舊版的搜尋指令是獨立的 SerpApi 查詢，只有另外設定 `SERPAPI_API_KEY` 才會送出搜尋字串。請勿為了聊天而設定部署掛鉤。

## 選擇模型

預設由 [Decision 2](https://ai.google.dev/gemini-api/docs/decisions) 以最新訊息及最近兩則訊息末尾合計至多 500 字元的背景判斷類別。Vercel 再向下表的模型提出第二次請求。圖片只傳給回答模型，語音則先由 Lite 轉錄，接著依文字分類。

| 分類 | 預設模型 | 環境變數 |
| --- | --- | --- |
| 分類器 | `gemini-decision-2` | `GEMINI_ROUTER_MODEL` |
| 聊天、翻譯、摘要 | `gemini-3.5-flash-lite` | `GEMINI_MODEL_SIMPLE` |
| 一般分析、比較 | `gemini-3.8-flash` | `GEMINI_MODEL_STANDARD` |
| 複雜推理、除錯 | `gemini-helium` | `GEMINI_MODEL_ADVANCED` |
| 生圖（關閉） | `gemini-3.1-flash-lite-image` | `GEMINI_MODEL_IMAGE` |

- `/model` 查看模式。用 `/model lite`、`/model flash`、`/model helium` 固定回答模型，`/model auto` 恢復分類。
- `/helium 分析這段程式` 只影響這次回覆，也可用 `/flash` 或 `/lite`。手動選擇會略過分類。
- `/info on` 顯示每次請求的輸入與輸出 Token（包含思考）及可估算的美元牌價。`/info off` 關閉。估算未扣免費額度或快取折扣，非實際帳單。費率見 [AI Studio 價格](https://ai.google.dev/gemini-api/docs/pricing)。
- 分類逾時（3 秒）、失敗或結果不在清單內時使用 Lite。進階文字模型遇到權限、額度或部分服務錯誤時，重試 Lite 一次。安全封鎖不會切換模型。
- 模式與對話只保留於目前的執行個體，Vercel 冷啟動或切換個體後可能重置。請勿用免費層傳送敏感資料。

## 選用生圖

預設不呼叫生圖 API，也不需要 Blob。若要開啟，先確認付費資格，建立 **公開** Vercel Blob 儲存區，設定 `BLOB_READ_WRITE_TOKEN` 和 `GEMINI_IMAGE_ENABLED=true`。此時明確繪圖指令及自動分類為生圖的請求都可能產生費用。圖片會轉成 JPEG 並使用隨機檔名供 LINE 讀取。持有網址的人都能查看，檔案不會自動刪除。

## 本機驗證

```sh
npm ci
npm run lint
npm test -- --runInBand
```

測試使用模擬 API 回覆，不需要金鑰。若要連接實際服務，從範本建立本機 `.env`，填入必要設定並設 `APP_PORT=3000`，執行 `npm start`。LINE 端需要可存取的 HTTPS 網址。更多原版資訊見 [翻新紀錄](RENEWAL.md)。

## 原專案

[GPT AI Assistant](https://github.com/japen0617/gpt-ai-assistant) · [MIT License](LICENSE)

## Credits

- [jayer95](https://github.com/jayer95) - Debugging and testing
- [kkdai](https://github.com/kkdai) - Idea of `sum` command
- [Dayu0815](https://github.com/Dayu0815) - Idea of `search` command
- [mics8128](https://github.com/mics8128) - Implementing new features
- [myh-st](https://github.com/myh-st) - Implementing new features
- [Jakevin](https://github.com/Jakevin) - Implementing new features
- [cdcd72](https://github.com/cdcd72) - Implementing new features
- [All other contributors](https://github.com/memochou1993/gpt-ai-assistant/graphs/contributors)
