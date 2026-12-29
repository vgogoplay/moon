/**
 * 2027 IU〈A Known Person〉高雄場 · 應援 ibon 共享站
 * Firebase 前端連線與網站選項設定檔
 *
 * 注意：
 * - Firebase Web 設定值原本就是設計給前端公開讀取的，可安心上傳 GitHub Pages。
 * - 真正保護資料安全與權限的是 firestore.rules 與 storage.rules。
 * - 若未升級 Blaze 方案啟用 Storage，請維持 USE_STORAGE: false（會自動改用 Canvas 壓縮圖存 Firestore）。
 */
window.IU_FIREBASE_CONFIG = {
  apiKey: "AIzaSyA_aJ5RC8YTjdp19POK30y8qIzNpknY1oI",
  authDomain: "iu-2027-kh-ibon.firebaseapp.com",
  projectId: "iu-2027-kh-ibon",
  storageBucket: "iu-2027-kh-ibon.firebasestorage.app",
  messagingSenderId: "929523793067",
  appId: "1:929523793067:web:2a2aaa110621ef032d0bee",
  measurementId: "G-Y4CCGG7CR7"
};

window.IU_SITE_OPTIONS = {
  // 是否啟用 Firebase Storage 儲存圖片（若已完成 Blaze 升級並發布 storage.rules 再改為 true）
  USE_STORAGE: false,

  // 防洗版冷卻秒數（站長登入後不受限制）
  COOLDOWN_WORK_SEC: 30,
  COOLDOWN_POST_SEC: 20,
  COOLDOWN_COMMENT_SEC: 5,
  COOLDOWN_REPORT_SEC: 10
};
