# 2027 IU〈A Known Person〉高雄場 · 應援 ibon 共享站（含獨立站長後台 · 14 檔包）

此壓縮包為**免打包工具**版本（純 HTML / CSS / 原生 ES Modules），可直接覆蓋上傳至 **GitHub Pages**（`vgogoplay/iu-2027-kh`），並完整對齊 `firestore.rules` 的頂層 6 集合。

* **前台公開網址**：`https://vgogoplay.github.io/iu-2027-kh/`
* **獨立站長後台網址**：`https://vgogoplay.github.io/iu-2027-kh/admin.html`（建議加入瀏覽器書籤！）

---

## 檔案清單（共 14 檔）

| 檔案路徑 | 用途 |
| :--- | :--- |
| `index.html` | 前台主頁（應援牆、討論區、上傳表單、ibon 教學、內建站長簡易分頁） |
| `admin.html` | **獨立站長管理後台**（總覽診斷、作品／文章編輯、留言審核、檢舉佇列、公告設定） |
| `config.js` | Firebase 公開設定與 `window.IU_SITE_OPTIONS`（預設 `USE_STORAGE: false`） |
| `README.md` | 本說明與 GitHub 覆蓋上傳／驗收步驟 |
| `css/styles.css` | 雙主題色票（`Ver.1 Green` / `Ver.2 White`）、紙質感與後台專用樣式 |
| `js/seed-data.js` | 4 組內嵌 SVG、4 筆示範作品、8 看板、6 標籤、7 篇示範文章與留言 |
| `js/state.js` | 共用狀態、`localStorage`、安全跳脫、Toast、圖片壓縮、冷卻防洗版、確認彈窗 |
| `js/firebase.js` | Firebase 11.6.1 初始化、頂層 6 集合 CRUD、Transaction 計數、診斷與選用 Storage |
| `js/gallery.js` | 應援牆、篩選排序、列印清單、詳情彈窗、QR 燈箱、PNG 備忘卡、返圖留言 |
| `js/upload.js` | 上傳表單、拖曳上傳、即時預覽、體積防護與冷卻 |
| `js/forum.js` | Dcard 三欄討論區、文章彈窗、B1/B2 樓層留言、發文彈窗、燈箱 |
| `js/admin.js` | 前台檢舉／失效回報彈窗、站長登入與內建簡易後台分頁 |
| `js/admin-page.js` | 獨立站長後台 `admin.html` 完整邏輯（含本機預覽模式） |
| `js/main.js` | 主題切換、2027-02-13 倒數計時、分頁路由、`#post=`／`#upload` 等直達連結 |

---

## 免指令覆蓋上傳 GitHub 步驟（保留資料夾結構）

1. **先解壓縮**這個 ZIP 檔，打開裡面的 `iu-2027-kh-site` 資料夾，會看到 **6 個項目**：`index.html`、`admin.html`、`config.js`、`README.md`、`css` 資料夾、`js` 資料夾。
2. 用瀏覽器打開 GitHub 儲存庫 `https://github.com/vgogoplay/iu-2027-kh`（確認左上角分支為 **`main`**）。
3. 點擊右上方 **`Add file` → `Upload files`**。
4. **一次框選那 6 個項目**，拖曳進 GitHub 上傳框。
   - ⚠️ **不要**把外層 `iu-2027-kh-site` 資料夾整個拖進去（網址會多一層資料夾）。
   - ⚠️ **不要**拆開只拖單獨 `.js` 檔（會失去 `css/`、`js/` 路徑）。
5. 確認清單看得到 `admin.html`、`css/styles.css`、`js/admin-page.js` 等正確路徑後，點最下方綠色 **`Commit changes`**。
6. 等約 1～2 分鐘部署完成，用無痕視窗打開前台與後台：
   - 前台：`https://vgogoplay.github.io/iu-2027-kh/`
   - 後台：`https://vgogoplay.github.io/iu-2027-kh/admin.html`

---

## 站長後台常見設定核對

* **`firestore.rules`**：你先前上傳的後台包第 16 行已填入站長 UID **`qkI7seRgjveZ0yXT3T5mOG3CWXO2`**，請到 Firebase Console → **Firestore Database → Rules** 確認已貼上並按下 **Publish**。
* **`storage.rules`**：第 13 行仍為 `'REPLACE_WITH_ADMIN_UID'`。**未升級 Blaze 方案前**維持 `config.js` 內的 `USE_STORAGE: false` 即可；未來啟用 Storage 再替換 UID、Publish 並改為 `true`。
* **一鍵建立公告文件**：登入 `admin.html` 後，在「總覽與系統診斷」若看到 `site_config/public` 尚未建立，直接點 **「一鍵建立預設公告」**（或到「全站公告與設定」按儲存）即可自動寫入。
* **本機預覽模式**：在 `admin.html` 登入畫面按 **「先預覽本機展示後台」**，可免密碼先體驗所有操作介面，異動只存於瀏覽器本機，不影響正式雲端資料庫。
