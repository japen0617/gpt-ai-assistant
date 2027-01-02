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

日常聊天不需要 Vercel 管理權杖、Blob 或其他 AI 金鑰。建議先設定使用者名單，再將機器人加入群組。

## 管理員與使用者

1. 私訊機器人 `/whoami`，複製回覆中的 LINE userId。未授權者也能查自己的 ID。在群組中執行只會收到私訊提示。
2. 在 Vercel 的環境變數填入 **同一個 Messaging API 頻道** 所收到的 userId，大小寫須完全一致。多個 ID 用英文逗號分隔。不要使用顯示名稱、LINE 帳號或群組 ID。
3. 重新部署，私訊 `/whoami` 核對角色。名單由伺服器設定管理，無法在聊天中自行升級。

| 變數 | 留空時 | 設定後 |
| --- | --- | --- |
| `LINE_ADMIN_IDS` | 無管理員，無人可重新部署或操作群組共用設定 | 名單內的人具管理權，也能使用一般功能 |
| `LINE_ALLOWED_USER_IDS` | 所有具有 userId 的使用者都能使用一般功能，包括可能計費的 AI | 僅允許名單內的使用者及管理員 |

**只供自己使用**時，把自己的 userId 同時填入兩個欄位。只填管理員欄位仍會開放一般功能。首次部署若要先限制使用，可先將使用者欄位填為 `pending`，用私訊取回 ID 後再換成正式名單。

| 操作 | 一般使用者 | 管理員 |
| --- | --- | --- |
| 聊天、摘要、翻譯、模型設定及已啟用的媒體功能 | 可 | 可 |
| 私訊搜尋、開關自己的自動回覆、清除自己的對話 | 可 | 可 |
| 群組開關自動回覆、清除群組共用歷史 | 不可 | 可 |
| 以文字私訊重新部署 | 不可 | 另需部署掛鉤 |

機器人依通過 LINE 簽章驗證的事件來源判斷身分。未授權訊息不會註冊、下載媒體、呼叫 AI 或寫入聊天歷史。權限控制誰能操作機器人，群組裡的其他成員仍可閱讀群組回覆。請勿在群組傳送密鑰或私密資料。

## LINE 指令與快捷選單

傳送 `指令` 或 `/command`。選單會依私訊、群組、操作權限及功能開關調整。點「選擇模型」或「用量設定」可再點選模式。點「網路搜尋」只顯示用法，送出關鍵字才會查詢。生圖啟用後點繪圖示例會直接送出繪圖請求。[LINE 快速回覆](https://developers.line.biz/en/docs/messaging-api/using-quick-reply/)每則上限 13 個。

以下以預設繁體中文介面為例。英文指令不分大小寫，結尾可以有句號、問號或驚嘆號。除提問、繪圖、搜尋和模型設定等需要參數的指令外，請單獨傳送指令。英文指令和參數之間請留空格。

| 中文輸入 | 英文輸入 | 操作 |
| --- | --- | --- |
| 指令 | `/command` | 顯示選單 |
| 請問、呼叫 | `/talk 問題` | 即使關閉自動回覆也可提問，亦可用「AI 你好」呼叫 |
| 開啟自動回覆、說話、開始說話 | `/activate` | 開啟目前私訊或群組的自動回答 |
| 關閉自動回覆、閉嘴、停止說話 | `/deactivate` | 停止一般訊息的自動回答，仍接受指令 |
| 忘記、重來 | `/forget` | 清除自己的當前模型上下文和目前聊天室共用歷史，不刪 LINE 訊息或其他人的個人上下文 |
| 繼續、重試 | `/continue`、`/retry` | 接續回答、重新生成上一個一般回答 |
| 查詢、搜尋、查找 | `/search 關鍵字` | 查詢網路，詳見下節 |
| 請畫、畫、描繪 | `/draw 描述` | 產生圖片，預設關閉 |
| 版本、文件、回報 | `/version`、`/doc`、`/report` | 比對上游版本、開啟[原版文件](https://memochou1993.github.io/gpt-ai-assistant-docs/)或取得原作者的 Issues 連結，不會自動送出問題 |
| 重新啟動 | `/restart` | 觸發 Vercel 重新部署，僅限管理員文字私訊。未設定 `VERCEL_DEPLOY_HOOK_URL` 時不會執行 |

### 摘要、分析與翻譯

先送出內容，再另送下表的指令。例如先關閉自動回覆，貼上會議內容後傳送 `/sum`。摘要和分析使用近期聊天室記錄，翻譯只取上一則記錄，也可能是 AI 的回答。若要分析新內容，可直接傳送「請分析這段內容……」。

| 功能 | 中文指令 | 對應英文指令 |
| --- | --- | --- |
| 摘要與意見 | 總結、建議 | `/sum`、`/advise` |
| 情境回應 | 道歉、安慰、鼓勵 | `/apologize`、`/comfort`、`/encourage` |
| 情境回應 | 抱怨、譴責、嘲諷 | `/complain`、`/blame`、`/laugh` |
| 一般、文學、數學 | 分析、文學分析、數學分析 | `/analyze`、`/analyze-literarily`、`/analyze-mathematically` |
| 其他觀點 | 心理學分析、哲學分析、命理學分析 | `/analyze-psychologically`、`/analyze-philosophically`、`/analyze-numerologically` |
| 翻譯 | 上一句翻成英文、上一句翻成日文 | `/translate-to-en`、`/translate-to-ja` |

### 群組、語音、圖片與個人化

- 私訊與每個群組的個人模型上下文分開。群組摘要和翻譯使用群組共用歷史。關閉自動回覆仍會處理授權成員的訊息、轉錄語音並保留近期紀錄，可能產生費用。
- 傳送 LINE 語音會先轉成文字，再交給指令或聊天處理。自動回覆開啟時，直接傳圖片可請模型描述圖片。歷史摘要只保留圖片占位文字。未支援檔案附件或影片。
- `APP_LANG` 預設 `zh_TW`，原版語系另有 `zh_CN`、`zh`、`en`、`ja`。新增的權限與模型設定提示採繁體中文。
- `BOT_NAME` 預設 `AI`，`BOT_DEACTIVATED=true` 讓新聊天室預設保持安靜。可用 `BOT_TONE` 指定語氣，`APP_INIT_PROMPT` 設定系統提示，`HUMAN_NAME`、`HUMAN_INIT_PROMPT`、`BOT_INIT_PROMPT` 設定起始角色和對話。
- `APP_MAX_USERS` 和 `APP_MAX_GROUPS` 預設各 1000。個人上下文的 `APP_MAX_PROMPT_MESSAGES` 預設 20，`APP_MAX_PROMPT_TOKENS` 預設 8192，Token 以本機估算。共用歷史各取一半，預設最多約 10 則。
- 未設定 Vercel 管理權杖時，開關只在目前執行個體有效。舊版選用的 `VERCEL_ACCESS_TOKEN` 搭配 `VERCEL_PROJECT_NAME`、`VERCEL_TEAM_ID` 可將來源和開關寫入 `APP_STORAGE`，不會永久保存完整對話。一般使用建議留空。

## Gemini 網路搜尋

私訊 `/search 台北今天的天氣` 或 `搜尋台北今天的天氣`。一般聊天不會自動上網。切換 `SEARCH_PROVIDER` 後需重新部署。

| 值 | 行為 |
| --- | --- |
| `gemini` | 使用現有 `GEMINI_API_KEY` 和 Google Search 工具。自動模式直接使用 `GEMINI_MODEL_STANDARD`，手動模式使用所選模型。只送這次的關鍵字，不附上過往聊天 |
| `serpapi` | 相容舊版。另設 `SERPAPI_API_KEY`，可選 `SERPAPI_LOCATION` 和 `SERPAPI_TIMEOUT`。由 SerpApi 取得摘要再交給 AI，可在群組使用 |
| `off` | 停用搜尋並隱藏按鈕 |

未指定提供者時，既有 SerpApi 金鑰會沿用原服務，否則使用 Gemini。搜尋失敗不會自動送往另一家服務。Gemini 搜尋可能額外計費，`/info` 只估算模型 Token。請先核對[模型支援與費用](https://ai.google.dev/gemini-api/docs/google-search)。

依 [Google 搜尋結果使用條款](https://ai.google.dev/gemini-api/terms)，本版僅在私訊回覆 Gemini 搜尋結果。LINE 文字訊息會列出來源，並將回傳的搜尋建議以標籤與直接連結顯示。缺少可核對的來源、無法解析建議或結果過長時會提示重試。搜尋答案不加入模型上下文或摘要，想重新搜尋請再次輸入 `/search 關鍵字`。正式上線前請用實際帳戶確認來源及建議在 LINE 的呈現。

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
