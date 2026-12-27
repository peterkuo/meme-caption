# 專案交接（meme-caption）

> **狀態：本機已驗收提交，待 GH 發布員單線建倉與 Pages 發布**

## 目標與使用情境
- **產品名稱**：迷因梗圖與電影台詞拼圖 / Meme & Subtitle（Top 100 #048｜攝影設計與繪畫工藝）
- **對標產品**：Mematic / 拼接字幕 / Kapwing
- **80/20 純淨核心**：免登入、零水印、零廣告、純前端離線 Canvas 2D。支援「電影台詞拼圖（Subtitle Stitch）」與「經典上下字迷因（Classic Meme）」，一鍵對齊字體、字級、顏色與黑邊。
- **當前版號**：`v001 · Beta`（`version.js` 為 `const RELEASE = 'v001';`，頁首純文字顯示 `v001 · Beta by TaiOne`）。

## 使用者已確認的偏好、專案例外及原因
- 使用者當次明確授權一次完成實作、驗收、本機 Git 首次提交、填妥 18 語系目錄名稱、登記 Local 清單與釋放鎖。
- **GH 單線發布解耦**：嚴禁本對話執行 `gh repo create`、空等冷卻或修改公開 `webApps`；交由常駐窗口「**GH 發布員**」單線排隊建倉、推送、啟用 Pages 與投遞 `directory-queue`。
- **Beta 期語系說明**：完整雙語 UI（`en` + `zh-TW`），其餘 16 語系保留範本已譯的說明／安裝／更新文案與英文工具標籤備援；`tools/directory-names.json` 已填妥完整 18 語系公開名稱。
- **分享按鈕配置（R053）**：屬成果／創作型工具，將「分享」按鈕置於主畫面操作列（支援原生分享圖檔，不支援時降級複製台詞摘要＋正式連結，R102）。
- **頂列減肥（R100）**：`#language` 語系選單收折於「？」說明頁頂端。

## 檔案分工、資料保存、版本與快取機制
- `index.html` / `style.css` / `app.js`：主應用（Warm paper + Matte darkroom 配色，無外部 CDN、無 emoji 圖示）。
- `locales.js`：18 語系殼層＋`en`/`zh-TW` 完整工具文案。
- `version.js`：`const RELEASE = 'v001';`。
- `sw.js` / `site.js` / `download.js` / `versions.js`：獨立瀏覽器／主畫面版雙快取隔離、GoatCounter（`/meme-caption/`，僅正式站啟用）、離線下載（`Ctrl+S`/`⌘S`）、按需歷史版本。
- `tools/icons.mjs`：純 Node 繪製 180 / 192 / 512 電影框＋台詞條 PNG 圖示。
- `tools/directory-names.json`：18 語系公開清單顯示名稱。
- `offline.html`：由 `node tools/prepare-preview.mjs` 產生的固定版本離線單檔。
- **資料保存**：文字與樣式設定以 `schemaVersion: 1` 存於本機 `localStorage`（`meme-caption:state`、`meme-caption:lang`，僅使用 `getItem`/`setItem`/`removeItem` 搭配 `try/catch`）；使用者上傳的圖片僅留在記憶體中，不上傳、不塞爆儲存配額。

## 單檔離線版產生與驗收、授權和素材來源
- `offline.html` 已由 `node tools/prepare-preview.mjs` 與來源同步建置。
- 內建 4 張電影感範例場景（黃昏高架、雨夜窗燈、海岸破曉、金色光影桌面）均為 `app.js` 程式即時繪製之原創漸層與膠片顆粒，無任何第三方圖片或版權素材。
- `LICENSE` 為 2026 TaiOne MIT 授權；`offline.html` 完整內嵌授權文字與 `otherApps` / `feedback` 白名單連結。

## 本次更新的通用偏好與範本同步狀態
- 建立基準：直接自 `../webapp-kit`（2026-12-26 版本）產生並保留 `.webapp-kit` 雜湊基準與 `docs/WEBAPP-RULES.md` 快照。
- 已對齊 R034、R042（`v001 · Beta by TaiOne` 純文字＋問號底部 `otherApps`）、意見許願箱入口、R053/R102、R098（`popover="manual"` Top Layer Toast）、R099（移除畫面／清空文字／重設設定皆含可點擊 Undo）、R100（`#language` 收進「？」頂端）。

## 共用 webApps.html 與 GitHub 公開 webApps 目錄各自的登記及驗收狀態
- Local `catalog.local`：已登記 `meme-caption`（顯示名稱 `迷因台詞拼圖`）。執行 `--refresh` 時因 `127.0.0.1:4417` 清單服務未啟動，待服務啟動或下次自動刷新後即會出現在 `webApps.html`。
- GitHub 公開 `webApps` 目錄：**待 GH 發布員單線建倉、啟用 Pages 後投遞 `directory-queue`**。

## 本機預覽、測試、建置及發布指令
```sh
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```
（待 GH 發布員完成遠端建倉 `peterkuo/meme-caption` 與 Pages 設定後再依 `publishing.md` 執行發布與目錄同步。）

## GitHub 儲存庫、分支、Pages 來源、正式網址
- 預期儲存庫：`peterkuo/meme-caption`（尚未建立 — **待 GH 發布員處理**）
- 本機分支：`main`（無遠端 `origin`）
- 預計 Pages 來源：`main` 根目錄
- 預計正式網址：`https://peterkuo.github.io/meme-caption/`
- GoatCounter 統計路徑：`/meme-caption/`（端點 `https://taione.goatcounter.com/count`，僅正式站連線啟用）

## 如何查核線上版本與本機待發布內容
- 目前尚未推上 GitHub，全部 `v001 · Beta` 內容僅存於本機 `main` 首次提交。

## 統計、搜尋驗證及索引狀態
- GoatCounter：程式已接入（模擬請求通過 `verify.mjs`），尚未上線。
- Google Search Console / Sitemap：待 GH 發布員上線後按流程處理。

## 已測項目與結果、實機待測項目
- **自動化驗證（2026-12-26）**：
  - `node tools/prepare-preview.mjs`：`Preview v001`，`offline.html` 與來源同步建置。
  - `node --check`（`app.js`、`locales.js`、`site.js`、`download.js`、`versions.js`、`sw.js`）：全部通過，零語法錯誤。
  - `node --test tools/verify.mjs`：**20 / 20 PASS**（含 18 語系 `directory-names.json`、單檔離線與 MIT 授權白名單、GoatCounter `/meme-caption/` 模擬、無重複 `id`、無孤兒互動控件、快取與歷史版本隔離）。
  - `node ../webapp-kit/tools/stability-lint.mjs meme-caption`：**PASS（0 error, 0 warn）**。
  - 無頭瀏覽器（Playwright + Edge）實測：桌面 `1280×800` 與手機 `390×844` 均 0 `console.error` / 0 `pageerror` / 0 失敗請求 / 0 水平溢位；主要按鈕通過 Hit-Test 與手機觸控高度檢查且首屏可見；走通台詞編輯與重整保留、字幕裁切高度滑桿、刪除畫面與 Top-Layer Undo、多圖上傳、切換經典迷因 `1:1` + `Impact` 樣式、PNG 無水印下載、清空文字 Undo、`zh-TW` / `de` / `ar` RTL 切換、`localStorage` 損毀復原，以及 `file://` 直開 `offline.html` 互動驗證。
  - 暫存驗證腳本與截圖置於對話 scratch 目錄並已清理，未進入專案儲存庫。
- **待實機項目**：iPhone / iPad Safari 實際加入主畫面、高解析多圖上傳記憶體壓力實測、Android Chrome 剪貼簿複製圖片與 Web Share 分享 PNG 圖檔、安裝版手動更新流程。

## 已知限制與下一步
- Beta 期：16 個非英繁語系暫以英文工具標籤備援（轉正前可補齊完整 18 語系翻譯並執行 5 角色黑盒假人驗貨 Persona QA）。
- 上傳之圖片不會寫入 `localStorage`，重新整理後會回到內建範例場景（屬保護手機儲存空間與隱私之刻意取捨）。
- 下一步：由常駐窗口「**GH 發布員**」排隊建立 `peterkuo/meme-caption`、推送 `main`、啟用 Pages、線上驗收並投遞 `directory-queue`。

## GitHub 發布紀錄（GH 發布員）
- **發布時間**：2026-12-26T17:30:06.661Z
- **GitHub 儲存庫**：https://github.com/peterkuo/meme-caption（Public，分支 `main`）
- **Pages 來源**：`main` 根目錄（`/`）
- **正式網址**：https://peterkuo.github.io/meme-caption/
- **發布版號**：v001
- **公關佇列**：已透過 `publish-app.mjs meme-caption --sync --queue` 投遞至 `webApps` 待合批收錄。

- 2026-12-27 (v002): 依 R105/R154 補齊 `[hidden] { display: none !important; }` / `#toast:not(:popover-open):not(.show)` 防護，`stability-lint` 0 錯誤與 `stability-smoke` 8/8 通過。
