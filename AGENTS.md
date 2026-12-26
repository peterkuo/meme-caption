# meme-caption 專案規則

此為獨立的 GitHub Pages 靜態 Web App（**迷因梗圖與電影台詞拼圖 Meme & Subtitle**，Top 100 #048）。先讀相鄰的 `../webapp-kit/AGENTS.md` 及其共用章節；無法存取時，讀 [完整規則快照](docs/WEBAPP-RULES.md)。使用繁體中文（台灣）溝通。

- 每次施工先依共用開工流程檢查規範更新，再依序閱讀 `README.md`、`docs/HANDOFF.md`、`docs/KNOWLEDGE.md`、`docs/RIGHTS.md` 與 Git 狀態；預設嚴格隔離不讀其他專案。
- `Beta` 發表標記：目前為 `v001 · Beta`（`version.js` 維持純 `v001`，頁首低調顯示 `v001 · Beta by TaiOne`）。
- 產品定位與紅線：
  - 100% 純前端靜態網頁（零後端、零外部 CDN、免登入、無水印、無廣告、3 秒即開）。
  - 專為**電影台詞多圖疊加字幕（Subtitle Stitch）**與**經典上下字迷因（Classic Meme）**設計，提供一鍵對齊字體與黑邊。
  - 嚴防 iOS Safari 記憶體崩潰：匯入圖片上限邊長 `1600px`、最多 `12` 張畫面、輸出畫布總像素上限 `12,000,000 px`（低於 Safari ~16.7MP 上限），並即時釋放 `ImageBitmap`／Object URL。
  - 嚴格遵守 `history.mjs` 隔離規範：`app.js` 內僅使用 `localStorage.getItem(`／`setItem(`／`removeItem(`，不存大量圖片 Base64。
  - R053 分享歸類：屬**成果／創作型工具**，分享按鈕置於主畫面操作列；支援 Web Share 分享圖檔或複製摘要＋連結（R102）。
  - R100 頂列減肥：`#language` 語言選單收於「？」說明頁頂端。
  - Beta 期語系：`en` + `zh-TW` 完整雙語介面（其餘 16 語系保留範本已譯說明／更新／安裝文字＋英文工具標籤備援）；`tools/directory-names.json` 已填妥完整 18 語系名稱。
- 常用指令（於本專案根目錄執行）：
  - `node tools/icons.mjs`（重新生成 180/192/512 圖示）
  - `node tools/prepare-preview.mjs`（編預覽版號並產生 `offline.html`）
  - `node --test tools/verify.mjs`（執行完整靜態與單元驗證）
  - `node tools/preview.mjs`（本機預覽，預設 port `4173`）
- **新 App 首發 GH 單線解耦**：本機完成驗收與首次 `git commit` 後，禁止於開發對話自行執行 `gh repo create` 或推送；統一交由常駐窗口「**GH 發布員**」單線排隊建倉、啟用 Pages 與投遞 `directory-queue`。
