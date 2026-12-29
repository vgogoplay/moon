// =========================================================================
// 獨立站長管理後台控制器（admin.html 專用）
// 支援：雲端正式管理 + 本機預覽模式 + 連線診斷 + 作品/文章線上編輯 + 單則留言審核刪除
//       + 檢舉佇列一鍵處置 + 公告與示範資料開關 + 6 集合 JSON 備份匯出
// =========================================================================
import {
  DEFAULT_SITE_CONFIG,
  SEED_ITEMS,
  SEED_FORUM_POSTS,
  SEED_FORUM_COMMENTS,
  SVG_VER1_GREEN
} from './seed-data.js';
import {
  state,
  LS_KEYS,
  SITE_OPTIONS,
  getLS,
  setLS,
  escapeHtml,
  escapeAttrJs,
  safeUrl,
  copyText,
  refreshIcons,
  formatDateTime,
  isExpiredItem,
  getPostCommentCount,
  showToast,
  openConfirmModal,
  closeConfirmModal,
  runConfirmAction
} from './state.js';
import {
  initFirebase,
  isValidFirebaseConfig,
  checkSiteConfigExists,
  listenWorks,
  listenPosts,
  listenSiteConfig,
  listenReports,
  listenAllWorkComments,
  listenAllPostComments,
  adminLoginWithEmail,
  adminLogoutToAnon,
  adminUpdateDoc,
  adminDeleteWorkCascade,
  adminDeletePostCascade,
  adminDeleteSingleWorkComment,
  adminDeleteSinglePostComment,
  adminDeleteDoc,
  adminSaveSiteConfig,
  fetchAllForBackup
} from './firebase.js';

const PANEL_META = {
  overview: { title: '總覽與系統診斷', subtitle: '掌握全站數據、檢查 Firebase 權限與初始化公告' },
  works: { title: '應援作品管理', subtitle: '搜尋、線上編輯、置頂、標記失效或刪除作品' },
  posts: { title: '討論文章管理', subtitle: '管理 Dcard 風格討論區文章、置頂與內容編輯' },
  comments: { title: '留言審核管理', subtitle: '統一檢視與刪除返圖留言及 B1/B2 樓層留言' },
  reports: { title: '檢舉與失效回報佇列', subtitle: '審核粉絲回報，可一鍵標記失效或刪除違規內容' },
  settings: { title: '全站公告與設定', subtitle: '控制頂部公告、示範資料顯示與緊急暫停上傳開關' }
};

const PRESET_SETTINGS = [
  '彩色', '黑白',
  '單面印列', '雙面印列',
  'A4 特殊用紙', 'A4 一般用紙', '4x6 明信片/相片紙', 'A3 特殊用紙', '貼紙用紙'
];

let isPreviewMode = false;
let currentPanel = 'overview';
let commentsSource = 'work';
let allWorkComments = [];
let allPostComments = [];
let lastWrongUid = '';
let unsubs = [];

function clearListeners() {
  unsubs.forEach((fn) => {
    try { if (typeof fn === 'function') fn(); } catch {}
  });
  unsubs = [];
}

// 1. 主題切換（與前台共用同一個 localStorage key）
function applyTheme(theme) {
  const safeTheme = theme === 'white' ? 'white' : 'green';
  document.documentElement.setAttribute('data-theme', safeTheme);
  setLS(LS_KEYS.theme, safeTheme);
  const label = document.getElementById('theme-label');
  const dot = document.getElementById('theme-dot');
  if (safeTheme === 'green') {
    if (label) label.textContent = 'Ver.1 Green';
    if (dot) dot.style.backgroundColor = '#C35E2C';
  } else {
    if (label) label.textContent = 'Ver.2 White';
    if (dot) dot.style.backgroundColor = '#6B5F40';
  }
}

export function toggleTheme() {
  const cur = document.documentElement.getAttribute('data-theme') || 'green';
  const next = cur === 'green' ? 'white' : 'green';
  applyTheme(next);
  showToast(next === 'green' ? '已切換至 Ver.1 Green 橘棕森林' : '已切換至 Ver.2 White 橄欖米白');
}

function updateModeBadge(mode, text) {
  const el = document.getElementById('admin-mode-badge');
  if (!el) return;
  el.classList.remove('hidden');
  el.classList.add('sm:inline-flex');
  if (mode === 'cloud') {
    el.innerHTML = `<span class="w-2 h-2 rounded-full bg-[#128050]"></span> ${escapeHtml(text || '雲端正式模式')}`;
  } else if (mode === 'preview') {
    el.innerHTML = `<span class="w-2 h-2 rounded-full bg-amber-500"></span> ${escapeHtml(text || '本機預覽模式')}`;
  } else {
    el.innerHTML = `<span class="w-2 h-2 rounded-full bg-amber-400"></span> ${escapeHtml(text || '待登入驗證')}`;
  }
}

// 2. 登入與視圖切換
function showGateView() {
  document.getElementById('admin-gate-view')?.classList.remove('hidden');
  document.getElementById('admin-dashboard-view')?.classList.add('hidden');
  document.getElementById('preview-mode-banner')?.classList.add('hidden');
  refreshIcons();
}

function showDashboardView() {
  document.getElementById('admin-gate-view')?.classList.add('hidden');
  document.getElementById('admin-dashboard-view')?.classList.remove('hidden');
  document.getElementById('preview-mode-banner')?.classList.toggle('hidden', !isPreviewMode);

  const emailEl = document.getElementById('dashboard-admin-email');
  if (emailEl) {
    emailEl.textContent = isPreviewMode
      ? '本機預覽模式（未連雲端）'
      : `${state.adminEmail || '站長'} (${state.currentUser?.uid || ''})`;
  }
  const logLabel1 = document.getElementById('sidebar-logout-label');
  const logLabel2 = document.getElementById('mob-logout-label');
  if (logLabel1) logLabel1.textContent = isPreviewMode ? '結束預覽' : '登出後台';
  if (logLabel2) logLabel2.textContent = isPreviewMode ? '離開' : '登出';

  fillSettingsForm();
  switchAdminPanel(currentPanel);
  refreshIcons();
}

function mapAuthError(err) {
  const code = err?.code || '';
  if (code === 'NOT_ADMIN_UID') return err.message;
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return 'Email 或密碼不正確，請重新確認 Firebase Console → Authentication → Users 內的站長帳號。';
  }
  if (code === 'auth/too-many-requests') return '嘗試次數過多，請稍等幾分鐘後再試。';
  if (code === 'auth/network-request-failed') return '網路連線異常，請檢查網路後再試一次。';
  if (code === 'auth/operation-not-allowed') return '請先到 Firebase Console → Authentication → Sign-in method 啟用 Email/Password 登入。';
  return err?.message || '登入失敗，請稍後再試。';
}

export async function handleGateLogin(e) {
  e.preventDefault();
  const email = (document.getElementById('gate-email')?.value || '').trim();
  const password = document.getElementById('gate-password')?.value || '';
  const errBox = document.getElementById('gate-login-error');
  const uidHelper = document.getElementById('gate-uid-helper');
  const btn = document.getElementById('gate-login-submit');

  errBox?.classList.add('hidden');
  uidHelper?.classList.add('hidden');
  lastWrongUid = '';

  if (btn) {
    btn.disabled = true;
    btn.textContent = '驗證站長權限中...';
  }

  try {
    if (!state.firebaseReady) {
      throw new Error('目前尚未連上 Firebase（可能是離線或 config.js 設定無效）。你也可以先點下方「預覽本機展示後台」。');
    }
    await adminLoginWithEmail(email, password);
    isPreviewMode = false;
    const pwdEl = document.getElementById('gate-password');
    if (pwdEl) pwdEl.value = '';
    updateModeBadge('cloud', '雲端正式模式');
    await attachCloudListeners();
    showDashboardView();
    showToast('已安全登入雲端站長後台！', 'success');
  } catch (err) {
    if (err?.code === 'NOT_ADMIN_UID') {
      const m = String(err.message || '').match(/UID：([A-Za-z0-9_-]+)/);
      if (m) {
        lastWrongUid = m[1];
        const wrongEl = document.getElementById('gate-wrong-uid');
        if (wrongEl) wrongEl.textContent = lastWrongUid;
        uidHelper?.classList.remove('hidden');
      }
    }
    if (errBox) {
      errBox.textContent = mapAuthError(err);
      errBox.classList.remove('hidden');
    }
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = '安全登入雲端後台';
    }
  }
}

export async function copyWrongUid() {
  if (!lastWrongUid) return;
  await copyText(lastWrongUid);
  showToast('已複製 UID，請貼到 firestore.rules 第 16 行並 Publish', 'success');
}

// 本機預覽模式：載入 localStorage 資料（若空則加上示範資料供檢視，不寫入雲端）
function loadLocalPreviewData() {
  const localWorks = getLS(LS_KEYS.fallbackItems, []);
  state.remoteItems = localWorks.length ? localWorks : SEED_ITEMS.map((x) => ({ ...x, isSeed: false }));

  const localPosts = getLS(LS_KEYS.forumFallbackPosts, []);
  state.forumRemotePosts = localPosts.length ? localPosts : SEED_FORUM_POSTS.map((x) => ({ ...x, isSeed: false }));

  const wcMap = getLS(LS_KEYS.fallbackComments, {});
  allWorkComments = [];
  Object.entries(wcMap).forEach(([workId, arr]) => {
    (arr || []).forEach((c, idx) => {
      allWorkComments.push({
        id: c.id || `wc-local-${workId}-${idx}`,
        workId,
        author: c.author || 'UAENA',
        text: c.text || '',
        likes: Number(c.likes || 0),
        createdAtMs: Number(c.createdAtMs || Date.now())
      });
    });
  });

  const pcMap = getLS(LS_KEYS.forumFallbackComments, {});
  allPostComments = [];
  const mergedPc = { ...SEED_FORUM_COMMENTS, ...pcMap };
  Object.entries(mergedPc).forEach(([postId, arr]) => {
    (arr || []).forEach((c, idx) => {
      allPostComments.push({
        id: c.id || `pc-local-${postId}-${idx}`,
        postId,
        floor: Number(c.floor || idx + 1),
        authorName: c.authorName || '匿名 UAENA',
        isOp: Boolean(c.isOp),
        session: c.session || '',
        text: c.text || '',
        likes: Number(c.likes || 0),
        createdAtMs: Number(c.createdAtMs || Date.now())
      });
    });
  });
  allPostComments.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));

  state.reportsList = getLS(LS_KEYS.reportsLocal, []);
  state.siteConfig = { ...DEFAULT_SITE_CONFIG, ...getLS(LS_KEYS.siteConfigLocal, {}) };
}

export function enterLocalPreview() {
  clearListeners();
  isPreviewMode = true;
  loadLocalPreviewData();
  updateModeBadge('preview', '本機預覽模式');
  showDashboardView();
  showToast('已進入本機預覽模式（不影響雲端資料）');
}

async function attachCloudListeners() {
  clearListeners();
  await checkSiteConfigExists();

  unsubs.push(listenSiteConfig((cfg) => {
    state.siteConfig = { ...DEFAULT_SITE_CONFIG, ...cfg };
    fillSettingsForm();
    renderAll();
  }));
  unsubs.push(listenWorks((items) => {
    state.remoteItems = items;
    renderAll();
  }));
  unsubs.push(listenPosts((items) => {
    state.forumRemotePosts = items;
    renderAll();
  }));
  unsubs.push(listenAllWorkComments((items) => {
    allWorkComments = items;
    renderAll();
  }));
  unsubs.push(listenAllPostComments((items) => {
    allPostComments = items;
    renderAll();
  }));
  unsubs.push(listenReports((items) => {
    state.reportsList = items;
    renderAll();
  }));
}

export async function signOutOrExitPreview() {
  clearListeners();
  if (isPreviewMode) {
    isPreviewMode = false;
    updateModeBadge('idle', state.firebaseReady ? '待登入驗證' : '本機展示');
    showGateView();
    showToast('已離開本機預覽模式');
    return;
  }
  try {
    await adminLogoutToAnon();
    state.reportsList = [];
    allWorkComments = [];
    allPostComments = [];
    updateModeBadge('idle', '已登出');
    showGateView();
    showToast('已安全登出站長帳號');
  } catch (err) {
    console.error(err);
    showToast('登出發生問題，請重新整理頁面', 'error');
  }
}

export async function refreshAllData() {
  if (isPreviewMode) {
    loadLocalPreviewData();
    renderAll();
    showToast('已重新載入本機預覽資料', 'success');
    return;
  }
  if (state.firebaseReady && state.isAdmin) {
    await attachCloudListeners();
    showToast('已重新連線並同步最新雲端資料', 'success');
  }
}

// 3. 面板切換與總計徽章
export function switchAdminPanel(panel) {
  currentPanel = PANEL_META[panel] ? panel : 'overview';
  Object.keys(PANEL_META).forEach((k) => {
    document.getElementById(`panel-${k}`)?.classList.toggle('hidden', k !== currentPanel);
  });
  document.querySelectorAll('.admin-nav-btn').forEach((btn) => {
    const active = btn.dataset.panel === currentPanel;
    btn.classList.toggle('admin-nav-active', active);
    if (!btn.classList.contains('admin-nav-item')) {
      btn.classList.toggle('theme-soft', !active);
    }
  });
  const t = document.getElementById('panel-title');
  const s = document.getElementById('panel-subtitle');
  if (t) t.textContent = PANEL_META[currentPanel].title;
  if (s && currentPanel !== 'overview') {
    s.textContent = PANEL_META[currentPanel].subtitle;
  } else if (s) {
    s.innerHTML = `登入帳號：<span id="dashboard-admin-email" class="font-mono-code font-semibold">${escapeHtml(isPreviewMode ? '本機預覽模式（未連雲端）' : `${state.adminEmail || '站長'} (${state.currentUser?.uid || ''})`)}</span>`;
  }
  renderAll();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function updateNavCounters() {
  const wc = document.getElementById('nav-works-count');
  const pc = document.getElementById('nav-posts-count');
  const cc = document.getElementById('nav-comments-count');
  if (wc) wc.textContent = String(state.remoteItems.length);
  if (pc) pc.textContent = String(state.forumRemotePosts.length);
  if (cc) cc.textContent = String(allWorkComments.length + allPostComments.length);

  const openReports = state.reportsList.filter((r) => (r.status || 'open') === 'open').length;
  document.querySelectorAll('.nav-reports-badge').forEach((badge) => {
    badge.textContent = String(openReports);
    badge.classList.toggle('hidden', openReports === 0);
  });
}

function renderAll() {
  updateNavCounters();
  if (currentPanel === 'overview') renderOverviewPanel();
  if (currentPanel === 'works') renderWorksPanel();
  if (currentPanel === 'posts') renderPostsPanel();
  if (currentPanel === 'comments') renderCommentsPanel();
  if (currentPanel === 'reports') renderReportsPanel();
  refreshIcons();
}

// 4. PANEL 1：總覽與系統診斷
function renderOverviewPanel() {
  const wrap = document.getElementById('panel-overview');
  if (!wrap) return;

  const works = state.remoteItems;
  const posts = state.forumRemotePosts;
  const totalCopies = works.reduce((s, x) => s + Number(x.copies || 0), 0);
  const totalLikes = works.reduce((s, x) => s + Number(x.likes || 0), 0);
  const expiredCount = works.filter((x) => isExpiredItem(x)).length;
  const openReports = state.reportsList.filter((r) => (r.status || 'open') === 'open').length;
  const paused = Boolean(state.siteConfig?.uploadsPaused);

  const cfgOk = isValidFirebaseConfig(window.IU_FIREBASE_CONFIG);
  const diagItems = [
    {
      level: cfgOk ? 'ok' : 'err',
      label: 'config.js 連線設定',
      detail: cfgOk ? `專案 ID：${window.IU_FIREBASE_CONFIG.projectId}` : '尚未填入有效的 Firebase 設定值'
    },
    {
      level: isPreviewMode ? 'warn' : (state.firebaseReady ? 'ok' : 'err'),
      label: 'Firebase 雲端連線',
      detail: isPreviewMode ? '目前為本機預覽模式，未連線正式資料庫' : (state.firebaseReady ? '已成功連線 Firebase SDK 11.6.1' : (state.firebaseInitError || '連線失敗'))
    },
    {
      level: isPreviewMode ? 'warn' : (state.isAdmin ? 'ok' : 'err'),
      label: '站長身分與規則驗證',
      detail: isPreviewMode ? '預覽模式略過權限驗證' : (state.isAdmin ? `已通過 firestore.rules isAdmin() 驗證（${state.currentUser?.uid || ''}）` : '尚未通過站長權限驗證')
    },
    {
      level: isPreviewMode ? 'warn' : (state.siteConfigExists === true ? 'ok' : 'warn'),
      label: '全站設定文件 site_config/public',
      detail: isPreviewMode
        ? '預覽模式使用本機設定'
        : (state.siteConfigExists === true ? '文件已建立，公告與緊急開關正常同步' : '尚未在 Firestore 建立此文件（可點下方按鈕一鍵建立）')
    },
    {
      level: SITE_OPTIONS.USE_STORAGE ? 'ok' : 'warn',
      label: '圖片儲存模式 (USE_STORAGE)',
      detail: SITE_OPTIONS.USE_STORAGE
        ? '已啟用 Firebase Storage（確認 storage.rules 已填 UID 並 Publish）'
        : '目前為 false（Canvas 壓縮存 Firestore，免費 Spark 方案可直接運作）'
    }
  ];

  const topWorks = [...works]
    .sort((a, b) => Number(b.copies || 0) - Number(a.copies || 0))
    .slice(0, 5);

  wrap.innerHTML = `
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
      <div class="admin-stat-card rounded-2xl p-5 space-y-1">
        <div class="text-xs font-semibold" style="color: var(--text-muted);">應援作品總數</div>
        <div class="font-mono-code text-3xl font-extrabold" style="color: var(--secondary);">${works.length}</div>
        <div class="text-[11px]" style="color: var(--text-muted);">失效 ${expiredCount} 件 · 示範${state.siteConfig?.showSeedWorks !== false ? '顯示中' : '已隱藏'}</div>
      </div>
      <div class="admin-stat-card rounded-2xl p-5 space-y-1">
        <div class="text-xs font-semibold" style="color: var(--text-muted);">ibon 累計複製次數</div>
        <div class="font-mono-code text-3xl font-extrabold" style="color: var(--ibon-green);">${totalCopies}</div>
        <div class="text-[11px]" style="color: var(--text-muted);">作品總愛心數：${totalLikes}</div>
      </div>
      <div class="admin-stat-card rounded-2xl p-5 space-y-1">
        <div class="text-xs font-semibold" style="color: var(--text-muted);">討論文章／總留言</div>
        <div class="font-mono-code text-3xl font-extrabold" style="color: var(--secondary);">${posts.length}</div>
        <div class="text-[11px]" style="color: var(--text-muted);">返圖 ${allWorkComments.length} 則 · 樓層 ${allPostComments.length} 則</div>
      </div>
      <div class="admin-stat-card rounded-2xl p-5 space-y-1">
        <div class="text-xs font-semibold" style="color: var(--text-muted);">待處理檢舉回報</div>
        <div class="font-mono-code text-3xl font-extrabold ${openReports > 0 ? 'text-red-600' : ''}" style="${openReports > 0 ? '' : 'color: var(--secondary);'}">${openReports}</div>
        <div class="text-[11px]" style="color: var(--text-muted);">上傳狀態：<strong class="${paused ? 'text-red-600' : 'text-[#128050]'}">${paused ? '維護暫停中' : '開放中'}</strong></div>
      </div>
    </div>

    <div class="grid lg:grid-cols-12 gap-5">
      <!-- Diagnostics -->
      <div class="lg:col-span-7 theme-surface rounded-3xl p-5 space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 class="font-serif-tc text-base font-bold" style="color: var(--secondary);">系統連線與 Firebase 健檢清單</h3>
            <p class="text-[11px]" style="color: var(--text-muted);">確認前台與後台規則皆已正常對接</p>
          </div>
          ${(!isPreviewMode && state.isAdmin && state.siteConfigExists !== true) ? `
            <button type="button" onclick="initDefaultSiteConfig()" class="px-3 py-1.5 rounded-xl text-xs font-bold btn-primary">
              一鍵建立預設公告
            </button>` : ''}
        </div>
        <div class="space-y-2">
          ${diagItems.map((d) => {
            const cls = d.level === 'ok' ? 'diag-ok' : d.level === 'err' ? 'diag-err' : 'diag-warn';
            const icon = d.level === 'ok' ? 'check-circle-2' : d.level === 'err' ? 'x-circle' : 'alert-circle';
            return `
              <div class="flex items-start gap-2.5 p-3 rounded-2xl border ${cls}">
                <i data-lucide="${icon}" class="w-4 h-4 shrink-0 mt-0.5"></i>
                <div class="min-w-0 text-xs">
                  <div class="font-bold">${escapeHtml(d.label)}</div>
                  <div class="opacity-90 break-all mt-0.5">${escapeHtml(d.detail)}</div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>

      <!-- Top Works + Shortcuts -->
      <div class="lg:col-span-5 space-y-5">
        <div class="theme-surface rounded-3xl p-5 space-y-3">
          <h3 class="font-serif-tc text-base font-bold" style="color: var(--secondary);">熱門列印作品 Top 5</h3>
          ${topWorks.length === 0 ? `<p class="text-xs py-4 text-center" style="color: var(--text-muted);">目前尚無真實投稿作品</p>` : `
            <div class="space-y-2">
              ${topWorks.map((w, i) => `
                <div class="flex items-center justify-between gap-2 p-2.5 rounded-xl theme-soft text-xs">
                  <div class="min-w-0 flex items-center gap-2">
                    <span class="font-mono-code font-extrabold w-5 text-center" style="color: var(--primary);">#${i + 1}</span>
                    <span class="font-semibold truncate">${escapeHtml(w.title)}</span>
                  </div>
                  <span class="shrink-0 font-mono-code font-bold text-[#128050]">${w.copies || 0} 次</span>
                </div>
              `).join('')}
            </div>
          `}
        </div>

        <div class="theme-surface rounded-3xl p-5 space-y-2.5">
          <h3 class="font-serif-tc text-base font-bold" style="color: var(--secondary);">站長快速操作</h3>
          <div class="grid grid-cols-2 gap-2">
            <button type="button" onclick="switchAdminPanel('works')" class="p-2.5 rounded-xl text-xs font-bold theme-soft hover:opacity-85">編輯／管理作品</button>
            <button type="button" onclick="switchAdminPanel('comments')" class="p-2.5 rounded-xl text-xs font-bold theme-soft hover:opacity-85">審核／刪除留言</button>
            <button type="button" onclick="switchAdminPanel('reports')" class="p-2.5 rounded-xl text-xs font-bold theme-soft hover:opacity-85">處理檢舉佇列</button>
            <button type="button" onclick="switchAdminPanel('settings')" class="p-2.5 rounded-xl text-xs font-bold btn-primary">公告／暫停開關</button>
          </div>
        </div>
      </div>
    </div>
  `;
}

export async function initDefaultSiteConfig() {
  try {
    await adminSaveSiteConfig(DEFAULT_SITE_CONFIG);
    state.siteConfig = { ...DEFAULT_SITE_CONFIG };
    state.siteConfigExists = true;
    fillSettingsForm();
    renderOverviewPanel();
    showToast('已建立 Firestore site_config/public 預設公告文件！', 'success');
  } catch (err) {
    console.error(err);
    showToast('建立失敗，請確認站長 UID 與規則已 Publish', 'error');
  }
}

// 5. PANEL 2：應援作品管理（含線上編輯）
export function renderWorksPanel() {
  const wrap = document.getElementById('works-table-wrap');
  if (!wrap) return;
  const q = (document.getElementById('works-search')?.value || '').trim().toLowerCase();
  const filter = document.getElementById('works-filter')?.value || 'all';

  const list = state.remoteItems
    .filter((w) => {
      const exp = isExpiredItem(w);
      if (filter === 'valid' && exp) return false;
      if (filter === 'expired' && !exp) return false;
      if (filter === 'pinned' && !w.pinned) return false;
      if (filter === 'download' && w.shareMode !== 'download') return false;
      if (q) {
        const hay = [w.title, w.creator, w.handle, w.ibonCode, w.category, w.version].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => ((b.pinned ? 1 : 0) - (a.pinned ? 1 : 0)) || ((b.createdAtMs || 0) - (a.createdAtMs || 0)));

  if (!list.length) {
    wrap.innerHTML = `<p class="text-xs py-10 text-center" style="color: var(--text-muted);">目前沒有符合條件的應援作品。</p>`;
    return;
  }

  wrap.innerHTML = list.map((w) => {
    const safeId = escapeAttrJs(w.id);
    const thumb = safeUrl(w.imageUrl, SVG_VER1_GREEN);
    const exp = Boolean(w.expired || w.isExpired);
    const autoExp = isExpiredItem(w);
    return `
      <div class="p-3.5 rounded-2xl border bg-white flex flex-col md:flex-row md:items-center justify-between gap-3" style="border-color: var(--border-subtle);">
        <div class="flex items-start gap-3 min-w-0">
          <img src="${thumb}" alt="" class="w-16 h-12 rounded-xl object-cover shrink-0 bg-gray-100 border" style="border-color: var(--border-subtle);" />
          <div class="min-w-0 space-y-1">
            <div class="flex flex-wrap items-center gap-1.5">
              ${w.pinned ? `<span class="pin-badge px-2 py-0.5 rounded-full text-[10px] font-bold">置頂</span>` : ''}
              ${autoExp ? `<span class="expired-badge px-2 py-0.5 rounded-full text-[10px] font-bold">${exp ? '站長標記失效' : '已逾到期日'}</span>` : ''}
              <span class="px-2 py-0.5 rounded-full text-[10px] font-semibold theme-soft">${escapeHtml(w.category || '應援')}</span>
              <strong class="text-sm truncate max-w-[340px]" style="color: var(--secondary);">${escapeHtml(w.title)}</strong>
            </div>
            <div class="text-[11px] flex flex-wrap items-center gap-x-3 gap-y-0.5" style="color: var(--text-muted);">
              <span>作者：${escapeHtml(w.creator || '匿名')}</span>
              ${w.shareMode === 'ibon' && w.ibonCode ? `<span class="font-mono-code font-bold text-[#128050]">${escapeHtml(w.ibonCode)}</span>` : '<span>原圖下載</span>'}
              <span>讚 ${w.likes || 0} · 複製 ${w.copies || 0} · 留言 ${w.commentsCount ?? w.commentCount ?? 0} · 回報 ${w.reports || 0}</span>
              <span>${formatDateTime(w.createdAtMs)}</span>
            </div>
          </div>
        </div>
        <div class="flex flex-wrap items-center gap-1.5 shrink-0">
          <button type="button" onclick="previewWork('${safeId}')" class="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold theme-soft">預覽</button>
          <button type="button" onclick="openEditWorkModal('${safeId}')" class="px-2.5 py-1.5 rounded-lg text-[11px] font-bold border hover:bg-gray-50" style="border-color: var(--primary); color: var(--primary);">編輯</button>
          <button type="button" onclick="toggleWorkPin('${safeId}', ${w.pinned ? 'false' : 'true'})" class="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border hover:bg-gray-50" style="border-color: var(--border-subtle);">${w.pinned ? '取消置頂' : '置頂'}</button>
          <button type="button" onclick="toggleWorkExpired('${safeId}', ${exp ? 'false' : 'true'})" class="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border border-amber-200 text-amber-800 hover:bg-amber-50">${exp ? '恢復有效' : '標記失效'}</button>
          <button type="button" onclick="confirmDeleteWorkAdmin('${safeId}', '${escapeAttrJs(w.title)}')" class="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-red-50 text-red-700 border border-red-200 hover:bg-red-100">刪除</button>
        </div>
      </div>
    `;
  }).join('');
}

export function openEditWorkModal(id) {
  const w = state.remoteItems.find((x) => x.id === id);
  if (!w) return;
  document.getElementById('ew-id').value = w.id;
  document.getElementById('ew-title').value = w.title || '';
  document.getElementById('ew-creator').value = w.creator || '';
  document.getElementById('ew-handle').value = w.handle || '';
  document.getElementById('ew-category').value = w.category || '票夾';
  document.getElementById('ew-session').value = w.session || '高雄雙日通用';
  document.getElementById('ew-version').value = w.version || '';
  document.getElementById('ew-share-mode').value = w.shareMode || 'ibon';
  document.getElementById('ew-ibon-code').value = w.ibonCode || '';
  document.getElementById('ew-filename').value = w.fileName || '';
  document.getElementById('ew-expiry-mode').value = w.expiryMode || 'unlimited';
  document.getElementById('ew-expiry-date').value = w.expiryDate || '';
  document.getElementById('ew-notes').value = w.notes || '';
  document.getElementById('ew-allow-download').checked = Boolean(w.allowDownload);
  document.getElementById('ew-pinned').checked = Boolean(w.pinned);
  document.getElementById('ew-expired').checked = Boolean(w.expired || w.isExpired);

  const settings = Array.isArray(w.settings) ? w.settings : [];
  document.querySelectorAll('.ew-setting-cb').forEach((cb) => {
    cb.checked = settings.includes(cb.value);
  });
  const extras = settings.filter((s) => !PRESET_SETTINGS.includes(s));
  document.getElementById('ew-extra-settings').value = extras.join(', ');

  toggleEditWorkShareMode();
  document.getElementById('edit-work-modal')?.classList.remove('hidden');
  refreshIcons();
}

export function closeEditWorkModal() {
  document.getElementById('edit-work-modal')?.classList.add('hidden');
}

export function toggleEditWorkShareMode() {
  const mode = document.getElementById('ew-share-mode')?.value || 'ibon';
  document.getElementById('ew-ibon-box')?.classList.toggle('hidden', mode !== 'ibon');
}

export async function submitEditWork(e) {
  e.preventDefault();
  const id = document.getElementById('ew-id').value;
  if (!id) return;

  const shareMode = document.getElementById('ew-share-mode').value;
  const checked = [...document.querySelectorAll('.ew-setting-cb:checked')].map((el) => el.value);
  const extras = String(document.getElementById('ew-extra-settings').value || '')
    .split(/[,，]/)
    .map((s) => s.trim())
    .filter(Boolean);
  const settings = [...new Set([...checked, ...extras])];

  const expiryMode = shareMode === 'ibon' ? document.getElementById('ew-expiry-mode').value : 'unlimited';
  const patch = {
    title: document.getElementById('ew-title').value.trim(),
    creator: document.getElementById('ew-creator').value.trim(),
    handle: document.getElementById('ew-handle').value.trim(),
    category: document.getElementById('ew-category').value,
    session: document.getElementById('ew-session').value.trim(),
    version: document.getElementById('ew-version').value.trim(),
    shareMode,
    ibonCode: shareMode === 'ibon' ? document.getElementById('ew-ibon-code').value.trim().toUpperCase() : '',
    fileName: document.getElementById('ew-filename').value.trim(),
    expiryMode,
    expiryDate: shareMode === 'ibon' && expiryMode === 'date' ? document.getElementById('ew-expiry-date').value : '',
    settings,
    notes: document.getElementById('ew-notes').value.trim(),
    allowDownload: Boolean(document.getElementById('ew-allow-download').checked),
    pinned: Boolean(document.getElementById('ew-pinned').checked),
    expired: Boolean(document.getElementById('ew-expired').checked)
  };

  const btn = document.getElementById('ew-submit-btn');
  if (btn) { btn.disabled = true; btn.textContent = '儲存中...'; }

  try {
    if (isPreviewMode) {
      const idx = state.remoteItems.findIndex((x) => x.id === id);
      if (idx >= 0) state.remoteItems[idx] = { ...state.remoteItems[idx], ...patch };
      setLS(LS_KEYS.fallbackItems, state.remoteItems);
      renderWorksPanel();
    } else {
      await adminUpdateDoc('works', id, patch);
    }
    closeEditWorkModal();
    showToast('已儲存作品修改！', 'success');
  } catch (err) {
    console.error(err);
    showToast('儲存失敗，請確認站長權限', 'error');
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = '儲存作品修改'; }
  }
}

export async function toggleWorkPin(id, pinned) {
  try {
    if (isPreviewMode) {
      const w = state.remoteItems.find((x) => x.id === id);
      if (w) w.pinned = pinned;
      setLS(LS_KEYS.fallbackItems, state.remoteItems);
      renderWorksPanel();
    } else {
      await adminUpdateDoc('works', id, { pinned });
    }
    showToast(pinned ? '已置頂該作品' : '已取消置頂', 'success');
  } catch (err) {
    console.error(err);
    showToast('操作失敗', 'error');
  }
}

export async function toggleWorkExpired(id, expired) {
  try {
    if (isPreviewMode) {
      const w = state.remoteItems.find((x) => x.id === id);
      if (w) w.expired = expired;
      setLS(LS_KEYS.fallbackItems, state.remoteItems);
      renderWorksPanel();
    } else {
      await adminUpdateDoc('works', id, { expired });
    }
    showToast(expired ? '已標記編號失效／過期' : '已恢復作品有效狀態', 'success');
  } catch (err) {
    console.error(err);
    showToast('操作失敗', 'error');
  }
}

export function confirmDeleteWorkAdmin(id, title) {
  openConfirmModal({
    title: '永久刪除應援作品',
    message: `確定要刪除「${title}」與底下的所有返圖留言嗎？此動作無法復原。`,
    confirmText: '確認刪除',
    onConfirm: async () => {
      try {
        if (isPreviewMode) {
          state.remoteItems = state.remoteItems.filter((x) => x.id !== id);
          allWorkComments = allWorkComments.filter((c) => c.workId !== id);
          setLS(LS_KEYS.fallbackItems, state.remoteItems);
          renderAll();
        } else {
          await adminDeleteWorkCascade(id);
        }
        showToast('已刪除作品與相關留言');
      } catch (err) {
        console.error(err);
        showToast('刪除失敗，請確認站長權限', 'error');
      }
    }
  });
}

// 6. PANEL 3：討論文章管理（含線上編輯）
export function renderPostsPanel() {
  const wrap = document.getElementById('posts-table-wrap');
  if (!wrap) return;
  const q = (document.getElementById('posts-search')?.value || '').trim().toLowerCase();
  const boardFilter = document.getElementById('posts-board-filter')?.value || 'all';

  const list = state.forumRemotePosts
    .filter((p) => {
      if (boardFilter !== 'all' && p.board !== boardFilter) return false;
      if (q) {
        const hay = [p.title, p.content, p.authorName, p.board, ...(p.tags || [])].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => ((b.pinned ? 1 : 0) - (a.pinned ? 1 : 0)) || ((b.createdAtMs || 0) - (a.createdAtMs || 0)));

  if (!list.length) {
    wrap.innerHTML = `<p class="text-xs py-10 text-center" style="color: var(--text-muted);">目前沒有符合條件的討論文章。</p>`;
    return;
  }

  wrap.innerHTML = list.map((p) => {
    const safeId = escapeAttrJs(p.id);
    return `
      <div class="p-3.5 rounded-2xl border bg-white flex flex-col md:flex-row md:items-center justify-between gap-3" style="border-color: var(--border-subtle);">
        <div class="min-w-0 space-y-1">
          <div class="flex flex-wrap items-center gap-1.5">
            ${p.pinned ? `<span class="pin-badge px-2 py-0.5 rounded-full text-[10px] font-bold">置頂</span>` : ''}
            <span class="px-2 py-0.5 rounded-full text-[10px] font-semibold theme-soft">${escapeHtml(p.board)}</span>
            <strong class="text-sm truncate max-w-[380px]" style="color: var(--secondary);">${escapeHtml(p.title)}</strong>
          </div>
          <div class="text-[11px] flex flex-wrap items-center gap-x-3 gap-y-0.5" style="color: var(--text-muted);">
            <span>作者：${escapeHtml(p.authorName || '匿名 UAENA')}</span>
            <span>讚 ${p.likes || 0} · 留言 ${getPostCommentCount(p)} · 檢舉 ${p.reports || 0}</span>
            <span>${formatDateTime(p.createdAtMs)}</span>
          </div>
        </div>
        <div class="flex flex-wrap items-center gap-1.5 shrink-0">
          <button type="button" onclick="previewPost('${safeId}')" class="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold theme-soft">預覽</button>
          <button type="button" onclick="openEditPostModal('${safeId}')" class="px-2.5 py-1.5 rounded-lg text-[11px] font-bold border hover:bg-gray-50" style="border-color: var(--primary); color: var(--primary);">編輯</button>
          <button type="button" onclick="togglePostPin('${safeId}', ${p.pinned ? 'false' : 'true'})" class="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border hover:bg-gray-50" style="border-color: var(--border-subtle);">${p.pinned ? '取消置頂' : '置頂'}</button>
          <button type="button" onclick="confirmDeletePostAdmin('${safeId}', '${escapeAttrJs(p.title)}')" class="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-red-50 text-red-700 border border-red-200 hover:bg-red-100">刪除</button>
        </div>
      </div>
    `;
  }).join('');
}

export function openEditPostModal(id) {
  const p = state.forumRemotePosts.find((x) => x.id === id);
  if (!p) return;
  document.getElementById('ep-id').value = p.id;
  document.getElementById('ep-board').value = p.board || '應援物討論';
  document.getElementById('ep-session').value = p.session || '';
  document.getElementById('ep-author').value = p.authorName || '匿名 UAENA';
  document.getElementById('ep-title').value = p.title || '';
  document.getElementById('ep-content').value = p.content || '';
  document.getElementById('ep-tags').value = (p.tags || []).join(', ');
  document.getElementById('ep-pinned').checked = Boolean(p.pinned);
  document.getElementById('edit-post-modal')?.classList.remove('hidden');
  refreshIcons();
}

export function closeEditPostModal() {
  document.getElementById('edit-post-modal')?.classList.add('hidden');
}

export async function submitEditPost(e) {
  e.preventDefault();
  const id = document.getElementById('ep-id').value;
  if (!id) return;

  const tags = String(document.getElementById('ep-tags').value || '')
    .split(/[,，]/)
    .map((s) => s.replace(/#/g, '').trim())
    .filter(Boolean)
    .slice(0, 5);

  const patch = {
    board: document.getElementById('ep-board').value,
    session: document.getElementById('ep-session').value.trim(),
    authorName: document.getElementById('ep-author').value.trim() || '匿名 UAENA',
    title: document.getElementById('ep-title').value.trim(),
    content: document.getElementById('ep-content').value.trim(),
    tags,
    pinned: Boolean(document.getElementById('ep-pinned').checked)
  };

  const btn = document.getElementById('ep-submit-btn');
  if (btn) { btn.disabled = true; btn.textContent = '儲存中...'; }

  try {
    if (isPreviewMode) {
      const idx = state.forumRemotePosts.findIndex((x) => x.id === id);
      if (idx >= 0) state.forumRemotePosts[idx] = { ...state.forumRemotePosts[idx], ...patch };
      setLS(LS_KEYS.forumFallbackPosts, state.forumRemotePosts);
      renderPostsPanel();
    } else {
      await adminUpdateDoc('posts', id, patch);
    }
    closeEditPostModal();
    showToast('已儲存文章修改！', 'success');
  } catch (err) {
    console.error(err);
    showToast('儲存失敗，請確認站長權限', 'error');
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = '儲存文章修改'; }
  }
}

export async function togglePostPin(id, pinned) {
  try {
    if (isPreviewMode) {
      const p = state.forumRemotePosts.find((x) => x.id === id);
      if (p) p.pinned = pinned;
      setLS(LS_KEYS.forumFallbackPosts, state.forumRemotePosts);
      renderPostsPanel();
    } else {
      await adminUpdateDoc('posts', id, { pinned });
    }
    showToast(pinned ? '已置頂該篇文章' : '已取消置頂', 'success');
  } catch (err) {
    console.error(err);
    showToast('操作失敗', 'error');
  }
}

export function confirmDeletePostAdmin(id, title) {
  openConfirmModal({
    title: '永久刪除討論文章',
    message: `確定要刪除「${title}」與底下的樓層留言嗎？此動作無法復原。`,
    confirmText: '確認刪除',
    onConfirm: async () => {
      try {
        if (isPreviewMode) {
          state.forumRemotePosts = state.forumRemotePosts.filter((x) => x.id !== id);
          allPostComments = allPostComments.filter((c) => c.postId !== id);
          setLS(LS_KEYS.forumFallbackPosts, state.forumRemotePosts);
          renderAll();
        } else {
          await adminDeletePostCascade(id);
        }
        showToast('已刪除文章與相關留言');
      } catch (err) {
        console.error(err);
        showToast('刪除失敗，請確認站長權限', 'error');
      }
    }
  });
}

// 7. PANEL 4：留言審核管理（work_comments & post_comments）
export function setCommentsSource(src) {
  commentsSource = src === 'post' ? 'post' : 'work';
  const tw = document.getElementById('cm-tab-work');
  const tp = document.getElementById('cm-tab-post');
  if (tw && tp) {
    tw.classList.toggle('admin-nav-active', commentsSource === 'work');
    tp.classList.toggle('admin-nav-active', commentsSource === 'post');
    tw.style.color = commentsSource === 'work' ? '' : 'var(--text-muted)';
    tp.style.color = commentsSource === 'post' ? '' : 'var(--text-muted)';
  }
  renderCommentsPanel();
}

export function renderCommentsPanel() {
  const wrap = document.getElementById('comments-list-wrap');
  if (!wrap) return;
  const q = (document.getElementById('comments-search')?.value || '').trim().toLowerCase();

  if (commentsSource === 'work') {
    const workMap = new Map(state.remoteItems.map((w) => [w.id, w.title]));
    SEED_ITEMS.forEach((w) => { if (!workMap.has(w.id)) workMap.set(w.id, w.title); });

    const list = allWorkComments.filter((c) => {
      if (!q) return true;
      const parentTitle = workMap.get(c.workId) || c.workId || '';
      return [c.text, c.author, parentTitle].join(' ').toLowerCase().includes(q);
    });

    if (!list.length) {
      wrap.innerHTML = `<p class="text-xs py-10 text-center" style="color: var(--text-muted);">目前沒有作品返圖留言紀錄。</p>`;
      return;
    }

    wrap.innerHTML = list.map((c) => {
      const parentTitle = workMap.get(c.workId) || `作品 ID：${c.workId}`;
      return `
        <div class="p-3.5 rounded-2xl border bg-white flex flex-col sm:flex-row sm:items-start justify-between gap-3" style="border-color: var(--border-subtle);">
          <div class="min-w-0 space-y-1 flex-1">
            <div class="flex flex-wrap items-center gap-2 text-xs">
              <strong style="color: var(--secondary);">${escapeHtml(c.author || 'UAENA')}</strong>
              <span class="px-2 py-0.5 rounded-full theme-soft text-[10px] truncate max-w-[260px]">作品：${escapeHtml(parentTitle)}</span>
              <span class="text-[11px]" style="color: var(--text-muted);">${formatDateTime(c.createdAtMs)}</span>
            </div>
            <p class="text-sm whitespace-pre-line break-words" style="color: var(--text-main);">${escapeHtml(c.text)}</p>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            <button type="button" onclick="previewWork('${escapeAttrJs(c.workId)}')" class="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold theme-soft">看作品</button>
            <button type="button" onclick="confirmDeleteComment('work', '${escapeAttrJs(c.id)}', '${escapeAttrJs(c.workId)}')" class="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-red-50 text-red-700 border border-red-200 hover:bg-red-100">刪除留言</button>
          </div>
        </div>
      `;
    }).join('');
  } else {
    const postMap = new Map(state.forumRemotePosts.map((p) => [p.id, p.title]));
    SEED_FORUM_POSTS.forEach((p) => { if (!postMap.has(p.id)) postMap.set(p.id, p.title); });

    const list = allPostComments.filter((c) => {
      if (!q) return true;
      const parentTitle = postMap.get(c.postId) || c.postId || '';
      return [c.text, c.authorName, `B${c.floor}`, parentTitle].join(' ').toLowerCase().includes(q);
    });

    if (!list.length) {
      wrap.innerHTML = `<p class="text-xs py-10 text-center" style="color: var(--text-muted);">目前沒有討論區樓層留言紀錄。</p>`;
      return;
    }

    wrap.innerHTML = list.map((c) => {
      const parentTitle = postMap.get(c.postId) || `文章 ID：${c.postId}`;
      return `
        <div class="p-3.5 rounded-2xl border bg-white flex flex-col sm:flex-row sm:items-start justify-between gap-3" style="border-color: var(--border-subtle);">
          <div class="min-w-0 space-y-1 flex-1">
            <div class="flex flex-wrap items-center gap-1.5 text-xs">
              <span class="font-mono-code font-bold" style="color: var(--primary);">B${escapeHtml(c.floor || '?')}</span>
              <strong style="color: var(--secondary);">${escapeHtml(c.authorName || '匿名 UAENA')}</strong>
              ${c.isOp ? `<span class="op-badge px-1.5 py-0.2 rounded text-[10px] font-bold">原PO</span>` : ''}
              <span class="px-2 py-0.5 rounded-full theme-soft text-[10px] truncate max-w-[260px]">文章：${escapeHtml(parentTitle)}</span>
              <span class="text-[11px]" style="color: var(--text-muted);">${formatDateTime(c.createdAtMs)}</span>
            </div>
            <p class="text-sm whitespace-pre-line break-words" style="color: var(--text-main);">${escapeHtml(c.text)}</p>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            <button type="button" onclick="previewPost('${escapeAttrJs(c.postId)}')" class="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold theme-soft">看文章</button>
            <button type="button" onclick="confirmDeleteComment('post', '${escapeAttrJs(c.id)}', '${escapeAttrJs(c.postId)}')" class="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-red-50 text-red-700 border border-red-200 hover:bg-red-100">刪除留言</button>
          </div>
        </div>
      `;
    }).join('');
  }
}

export function confirmDeleteComment(type, commentId, parentId) {
  openConfirmModal({
    title: '刪除單則留言',
    message: '確定要永久刪除此則留言嗎？刪除後會自動更新計數。',
    confirmText: '確認刪除',
    onConfirm: async () => {
      try {
        if (isPreviewMode) {
          if (type === 'work') allWorkComments = allWorkComments.filter((c) => c.id !== commentId);
          else allPostComments = allPostComments.filter((c) => c.id !== commentId);
          renderAll();
        } else {
          if (type === 'work') await adminDeleteSingleWorkComment(commentId, parentId);
          else await adminDeleteSinglePostComment(commentId, parentId);
        }
        showToast('已刪除該則留言');
      } catch (err) {
        console.error(err);
        showToast('刪除失敗，請確認站長權限', 'error');
      }
    }
  });
}

// 8. PANEL 5：檢舉佇列（含一鍵標記失效／刪除並結案）
export function renderReportsPanel() {
  const wrap = document.getElementById('reports-list-wrap');
  if (!wrap) return;
  const filter = document.getElementById('reports-status-filter')?.value || 'open';
  const list = state.reportsList.filter((r) => filter === 'all' || (r.status || 'open') === filter);

  if (!list.length) {
    wrap.innerHTML = `<p class="text-xs py-10 text-center" style="color: var(--text-muted);">目前沒有符合條件的檢舉／失效回報紀錄 🎉</p>`;
    return;
  }

  wrap.innerHTML = list.map((r) => {
    const safeId = escapeAttrJs(r.id);
    const tType = escapeAttrJs(r.targetType || 'work');
    const tId = escapeAttrJs(r.targetId || '');
    const tTitle = escapeAttrJs(r.targetTitle || r.targetId || '');
    const st = r.status || 'open';
    const pillClass = st === 'resolved' ? 'status-pill-resolved' : st === 'dismissed' ? 'status-pill-dismissed' : 'status-pill-open';
    const pillText = st === 'resolved' ? '已處理' : st === 'dismissed' ? '已忽略' : '待處理';
    return `
      <div class="p-4 rounded-2xl border bg-white space-y-3" style="border-color: var(--border-subtle);">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap items-center gap-1.5 text-xs">
            <span class="px-2 py-0.5 rounded-full font-bold ${pillClass}">${pillText}</span>
            <span class="px-2 py-0.5 rounded-full theme-soft font-semibold">${r.targetType === 'work' ? '應援作品' : '討論文章'}</span>
            <span class="font-bold text-amber-800">${escapeHtml(r.reason)}</span>
          </div>
          <span class="text-[11px]" style="color: var(--text-muted);">${formatDateTime(r.createdAtMs)}</span>
        </div>
        <div class="space-y-1">
          <div class="text-sm font-bold" style="color: var(--secondary);">${escapeHtml(r.targetTitle || r.targetId)}</div>
          ${r.detail ? `<p class="text-xs rounded-xl p-2.5 theme-soft whitespace-pre-line">${escapeHtml(r.detail)}</p>` : ''}
        </div>
        <div class="flex flex-wrap items-center gap-1.5 pt-1">
          <button type="button" onclick="inspectReportTarget('${tType}', '${tId}')" class="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold theme-soft">預覽目標</button>
          ${(r.targetType === 'work' && st === 'open') ? `
            <button type="button" onclick="markExpiredAndResolve('${safeId}', '${tId}')" class="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-300 hover:bg-amber-200">標記失效並結案</button>` : ''}
          ${st === 'open' ? `
            <button type="button" onclick="deleteTargetAndResolve('${safeId}', '${tType}', '${tId}', '${tTitle}')" class="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-red-50 text-red-700 border border-red-200 hover:bg-red-100">刪除內容並結案</button>` : ''}
          ${st !== 'resolved' ? `<button type="button" onclick="updateReportStatus('${safeId}', 'resolved')" class="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">標記已處理</button>` : ''}
          ${st !== 'dismissed' ? `<button type="button" onclick="updateReportStatus('${safeId}', 'dismissed')" class="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border hover:bg-gray-50" style="border-color: var(--border-subtle);">忽略</button>` : ''}
          <button type="button" onclick="confirmDeleteReport('${safeId}')" class="px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-red-600 hover:bg-red-50 ml-auto">刪除此紀錄</button>
        </div>
      </div>
    `;
  }).join('');
}

export async function updateReportStatus(id, status) {
  try {
    if (isPreviewMode) {
      const r = state.reportsList.find((x) => x.id === id);
      if (r) r.status = status;
      setLS(LS_KEYS.reportsLocal, state.reportsList);
      renderAll();
    } else {
      await adminUpdateDoc('reports', id, { status });
    }
    showToast(status === 'resolved' ? '已標記為已處理' : '已忽略此回報', 'success');
  } catch (err) {
    console.error(err);
    showToast('更新狀態失敗', 'error');
  }
}

export async function markExpiredAndResolve(reportId, workId) {
  try {
    if (isPreviewMode) {
      const w = state.remoteItems.find((x) => x.id === workId);
      if (w) w.expired = true;
      const r = state.reportsList.find((x) => x.id === reportId);
      if (r) r.status = 'resolved';
      setLS(LS_KEYS.fallbackItems, state.remoteItems);
      setLS(LS_KEYS.reportsLocal, state.reportsList);
      renderAll();
    } else {
      await adminUpdateDoc('works', workId, { expired: true });
      await adminUpdateDoc('reports', reportId, { status: 'resolved' });
    }
    showToast('已將作品標記為失效並結案！', 'success');
  } catch (err) {
    console.error(err);
    showToast('處理失敗，可能該作品已不存在', 'error');
  }
}

export function deleteTargetAndResolve(reportId, targetType, targetId, targetTitle) {
  openConfirmModal({
    title: '刪除違規內容並結案',
    message: `確定要永久刪除「${targetTitle}」並將此檢舉標記為已處理嗎？`,
    confirmText: '刪除並結案',
    onConfirm: async () => {
      try {
        if (isPreviewMode) {
          if (targetType === 'work') {
            state.remoteItems = state.remoteItems.filter((x) => x.id !== targetId);
            setLS(LS_KEYS.fallbackItems, state.remoteItems);
          } else {
            state.forumRemotePosts = state.forumRemotePosts.filter((x) => x.id !== targetId);
            setLS(LS_KEYS.forumFallbackPosts, state.forumRemotePosts);
          }
          const r = state.reportsList.find((x) => x.id === reportId);
          if (r) r.status = 'resolved';
          setLS(LS_KEYS.reportsLocal, state.reportsList);
          renderAll();
        } else {
          if (targetType === 'work') await adminDeleteWorkCascade(targetId);
          else await adminDeletePostCascade(targetId);
          await adminUpdateDoc('reports', reportId, { status: 'resolved' });
        }
        showToast('已刪除內容並完成結案！', 'success');
      } catch (err) {
        console.error(err);
        showToast('操作失敗，請確認目標是否仍存在', 'error');
      }
    }
  });
}

export function confirmDeleteReport(id) {
  openConfirmModal({
    title: '刪除回報紀錄',
    message: '確定要刪除此筆檢舉／回報紀錄嗎？',
    confirmText: '確認刪除',
    onConfirm: async () => {
      try {
        if (isPreviewMode) {
          state.reportsList = state.reportsList.filter((x) => x.id !== id);
          setLS(LS_KEYS.reportsLocal, state.reportsList);
          renderAll();
        } else {
          await adminDeleteDoc('reports', id);
        }
        showToast('已刪除回報紀錄');
      } catch (err) {
        console.error(err);
        showToast('刪除失敗', 'error');
      }
    }
  });
}

// 9. PANEL 6：全站設定與公告
function fillSettingsForm() {
  const cfg = state.siteConfig || DEFAULT_SITE_CONFIG;
  const en = document.getElementById('cfg-ann-enabled');
  const txt = document.getElementById('cfg-ann-text');
  const venue = document.getElementById('cfg-venue');
  const sw = document.getElementById('cfg-show-seed-works');
  const sp = document.getElementById('cfg-show-seed-posts');
  const paused = document.getElementById('cfg-uploads-paused');

  if (en) en.checked = Boolean(cfg.announcementEnabled);
  if (txt && document.activeElement !== txt) txt.value = String(cfg.announcement || '');
  if (venue && document.activeElement !== venue) venue.value = String(cfg.venue || '高雄國家體育場（世運主場館）');
  if (sw) sw.checked = cfg.showSeedWorks !== false;
  if (sp) sp.checked = cfg.showSeedPosts !== false;
  if (paused) paused.checked = Boolean(cfg.uploadsPaused);
  updateSettingsPreview();
}

export function updateSettingsPreview() {
  const en = Boolean(document.getElementById('cfg-ann-enabled')?.checked);
  const txt = (document.getElementById('cfg-ann-text')?.value || '').trim();
  const bar = document.getElementById('cfg-preview-bar');
  const textEl = document.getElementById('cfg-preview-text');
  if (textEl) textEl.textContent = txt || '（目前尚未填寫公告內容）';
  if (bar) bar.style.opacity = en ? '1' : '0.4';
}

export async function saveSettingsForm(e) {
  e.preventDefault();
  const nextCfg = {
    ...state.siteConfig,
    announcementEnabled: Boolean(document.getElementById('cfg-ann-enabled')?.checked),
    announcement: (document.getElementById('cfg-ann-text')?.value || '').trim(),
    venue: (document.getElementById('cfg-venue')?.value || '').trim() || '高雄國家體育場（世運主場館）',
    showSeedWorks: Boolean(document.getElementById('cfg-show-seed-works')?.checked),
    showSeedPosts: Boolean(document.getElementById('cfg-show-seed-posts')?.checked),
    uploadsPaused: Boolean(document.getElementById('cfg-uploads-paused')?.checked)
  };

  const btn = document.getElementById('cfg-save-btn');
  if (btn) { btn.disabled = true; btn.textContent = '儲存中...'; }

  try {
    if (isPreviewMode) {
      setLS(LS_KEYS.siteConfigLocal, nextCfg);
    } else {
      await adminSaveSiteConfig(nextCfg);
      state.siteConfigExists = true;
    }
    state.siteConfig = nextCfg;
    setLS(LS_KEYS.dismissedNotice, '');
    renderAll();
    showToast(isPreviewMode ? '已儲存本機預覽設定！' : '已同步更新全站設定至雲端！', 'success');
  } catch (err) {
    console.error(err);
    showToast('儲存設定失敗，請確認站長權限', 'error');
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = '儲存全站設定'; }
  }
}

// 10. 快速預覽彈窗（免跳離後台）
export function previewWork(id) {
  const w = state.remoteItems.find((x) => x.id === id) || SEED_ITEMS.find((x) => x.id === id);
  if (!w) { showToast('找不到該作品，可能已被刪除'); return; }
  document.getElementById('preview-modal-title').textContent = '預覽應援作品';
  const img = safeUrl(w.imageUrl, SVG_VER1_GREEN);
  const qr = safeUrl(w.qrUrl, '');
  document.getElementById('preview-modal-body').innerHTML = `
    <img src="${img}" alt="" class="w-full max-h-72 object-contain rounded-2xl bg-gray-100 border" style="border-color: var(--border-subtle);" />
    <div class="space-y-2">
      <div class="flex flex-wrap gap-1.5 text-xs">
        <span class="px-2 py-0.5 rounded-full theme-soft font-semibold">${escapeHtml(w.category || '應援')}</span>
        <span class="px-2 py-0.5 rounded-full theme-soft">${escapeHtml(w.session || '')}</span>
        ${w.ibonCode ? `<span class="font-mono-code font-bold px-2 py-0.5 rounded-full bg-[#128050]/10 text-[#128050]">${escapeHtml(w.ibonCode)}</span>` : ''}
      </div>
      <h4 class="font-serif-tc text-lg font-bold" style="color: var(--secondary);">${escapeHtml(w.title)}</h4>
      <p class="text-xs" style="color: var(--text-muted);">創作者：${escapeHtml(w.creator || '匿名')} ${w.handle ? `(${escapeHtml(w.handle)})` : ''}</p>
      <div class="flex flex-wrap gap-1">${(w.settings || []).map((s) => `<span class="text-[11px] px-2 py-0.5 rounded bg-amber-50 text-amber-900 border border-amber-200">${escapeHtml(s)}</span>`).join('')}</div>
      <p class="text-xs leading-relaxed whitespace-pre-line">${escapeHtml(w.notes || '')}</p>
      ${qr ? `<div class="pt-2"><div class="text-xs font-bold mb-1">官方 QR Code 截圖：</div><img src="${qr}" class="max-h-48 border rounded-xl p-1" /></div>` : ''}
    </div>
  `;
  document.getElementById('admin-preview-modal')?.classList.remove('hidden');
  refreshIcons();
}

export function previewPost(id) {
  const p = state.forumRemotePosts.find((x) => x.id === id) || SEED_FORUM_POSTS.find((x) => x.id === id);
  if (!p) { showToast('找不到該文章，可能已被刪除'); return; }
  document.getElementById('preview-modal-title').textContent = '預覽討論文章';
  const img = safeUrl(p.imageUrl, '');
  document.getElementById('preview-modal-body').innerHTML = `
    <div class="space-y-3">
      <div class="flex flex-wrap items-center gap-1.5 text-xs">
        <span class="px-2 py-0.5 rounded-full theme-soft font-semibold">${escapeHtml(p.board)}</span>
        <span style="color: var(--text-muted);">${escapeHtml(p.authorName || '匿名 UAENA')} · ${formatDateTime(p.createdAtMs)}</span>
      </div>
      <h4 class="font-serif-tc text-xl font-bold" style="color: var(--secondary);">${escapeHtml(p.title)}</h4>
      <p class="text-sm leading-relaxed whitespace-pre-line">${escapeHtml(p.content)}</p>
      ${img ? `<img src="${img}" class="w-full max-h-72 object-contain rounded-2xl border bg-gray-50" style="border-color: var(--border-subtle);" />` : ''}
      ${(p.tags || []).length ? `<div class="flex flex-wrap gap-1.5">${p.tags.map((t) => `<span class="px-2 py-0.5 rounded-full text-xs font-semibold" style="background-color: var(--primary-soft); color: var(--primary);">#${escapeHtml(t)}</span>`).join('')}</div>` : ''}
    </div>
  `;
  document.getElementById('admin-preview-modal')?.classList.remove('hidden');
  refreshIcons();
}

export function closePreviewModal() {
  document.getElementById('admin-preview-modal')?.classList.add('hidden');
}

export function inspectReportTarget(targetType, targetId) {
  if (targetType === 'work') previewWork(targetId);
  else previewPost(targetId);
}

// 11. 匯出 6 集合 JSON 備份
export async function exportFullBackup() {
  try {
    showToast('正在產生 6 集合 JSON 備份檔...');
    const collections = isPreviewMode
      ? {
          works: state.remoteItems,
          work_comments: allWorkComments,
          posts: state.forumRemotePosts,
          post_comments: allPostComments,
          reports: state.reportsList,
          site_config: [state.siteConfig]
        }
      : await fetchAllForBackup();

    const payload = {
      exportedAt: new Date().toISOString(),
      mode: isPreviewMode ? 'local-preview' : 'firebase-cloud',
      project: window.IU_FIREBASE_CONFIG?.projectId || 'local',
      collections
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `iu-2027-kh-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('已下載完整 JSON 備份！', 'success');
  } catch (err) {
    console.error(err);
    showToast('匯出備份失敗，請確認站長權限', 'error');
  }
}

// 綁定全域事件（供 HTML inline handler 呼叫）
window.toggleTheme = toggleTheme;
window.handleGateLogin = handleGateLogin;
window.copyWrongUid = copyWrongUid;
window.enterLocalPreview = enterLocalPreview;
window.signOutOrExitPreview = signOutOrExitPreview;
window.refreshAllData = refreshAllData;
window.switchAdminPanel = switchAdminPanel;
window.initDefaultSiteConfig = initDefaultSiteConfig;
window.renderWorksPanel = renderWorksPanel;
window.openEditWorkModal = openEditWorkModal;
window.closeEditWorkModal = closeEditWorkModal;
window.toggleEditWorkShareMode = toggleEditWorkShareMode;
window.submitEditWork = submitEditWork;
window.toggleWorkPin = toggleWorkPin;
window.toggleWorkExpired = toggleWorkExpired;
window.confirmDeleteWorkAdmin = confirmDeleteWorkAdmin;
window.renderPostsPanel = renderPostsPanel;
window.openEditPostModal = openEditPostModal;
window.closeEditPostModal = closeEditPostModal;
window.submitEditPost = submitEditPost;
window.togglePostPin = togglePostPin;
window.confirmDeletePostAdmin = confirmDeletePostAdmin;
window.setCommentsSource = setCommentsSource;
window.renderCommentsPanel = renderCommentsPanel;
window.confirmDeleteComment = confirmDeleteComment;
window.renderReportsPanel = renderReportsPanel;
window.updateReportStatus = updateReportStatus;
window.markExpiredAndResolve = markExpiredAndResolve;
window.deleteTargetAndResolve = deleteTargetAndResolve;
window.confirmDeleteReport = confirmDeleteReport;
window.updateSettingsPreview = updateSettingsPreview;
window.saveSettingsForm = saveSettingsForm;
window.previewWork = previewWork;
window.previewPost = previewPost;
window.closePreviewModal = closePreviewModal;
window.inspectReportTarget = inspectReportTarget;
window.exportFullBackup = exportFullBackup;
window.closeConfirmModal = closeConfirmModal;
window.runConfirmAction = runConfirmAction;

// ESC 鍵關閉彈窗
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  const vis = (id) => {
    const el = document.getElementById(id);
    return el && !el.classList.contains('hidden');
  };
  if (vis('confirm-action-modal')) closeConfirmModal();
  else if (vis('edit-work-modal')) closeEditWorkModal();
  else if (vis('edit-post-modal')) closeEditPostModal();
  else if (vis('admin-preview-modal')) closePreviewModal();
});

// 啟動
applyTheme(getLS(LS_KEYS.theme, 'green'));
refreshIcons();

initFirebase({
  onSiteConfig: () => {},
  onWorks: () => {},
  onPosts: () => {},
  onAuthUpdate: async () => {
    if (state.isAdmin) {
      isPreviewMode = false;
      updateModeBadge('cloud', '雲端正式模式');
      await attachCloudListeners();
      showDashboardView();
    } else {
      updateModeBadge('idle', '待登入驗證');
      showGateView();
    }
  },
  onFallback: () => {
    updateModeBadge('preview', '尚未連上 Firebase');
    showGateView();
  }
});
