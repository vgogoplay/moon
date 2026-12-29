// =========================================================================
// 檢舉／失效回報（reports）、站長登入驗證、管理後台 4 子分頁與一鍵 JSON 備份
// =========================================================================
import { SEED_ITEMS, SEED_FORUM_POSTS, DEFAULT_SITE_CONFIG } from './seed-data.js';
import {
  state,
  LS_KEYS,
  SITE_OPTIONS,
  getLS,
  setLS,
  escapeHtml,
  escapeAttrJs,
  formatDateTime,
  isExpiredItem,
  getPostCommentCount,
  showToast,
  refreshIcons,
  checkCooldown,
  recordCooldown,
  applySiteConfigUI,
  openConfirmModal
} from './state.js';
import {
  listenReports,
  createReportDoc,
  adjustDocCounter,
  adminUpdateDoc,
  adminDeleteWorkCascade,
  adminDeletePostCascade,
  adminDeleteDoc,
  adminSaveSiteConfig,
  adminLoginWithEmail,
  adminLogoutToAnon,
  fetchAllForBackup
} from './firebase.js';
import { mergeAndRender, openDetailModal } from './gallery.js';
import { refreshForumAll, openPostModal } from './forum.js';

let currentAdminSubTab = 'overview';
let unsubReports = null;
let pendingReportTarget = null;

const REPORT_REASONS = {
  work: [
    'ibon 取件編號已過期或失效',
    '列印設定／說明資訊有誤',
    '疑似侵權／盜圖／商業營利販售',
    '其他問題'
  ],
  post: [
    '疑似詐騙／違規高價售票',
    '不實資訊／廣告洗版',
    '人身攻擊／不當內容',
    '其他問題'
  ]
};

// =========================================================================
// 1. 檢舉／失效回報彈窗（reports 集合）
// =========================================================================
export function openReportModal(targetType, targetId, targetTitle) {
  pendingReportTarget = { targetType, targetId, targetTitle };
  const badge = document.getElementById('rp-target-badge');
  const titleEl = document.getElementById('rp-target-title');
  const select = document.getElementById('rp-reason');
  const detail = document.getElementById('rp-detail');

  if (badge) badge.textContent = targetType === 'work' ? '回報應援作品' : '檢舉討論文章';
  if (titleEl) titleEl.textContent = targetTitle || targetId;
  if (select) {
    const reasons = REPORT_REASONS[targetType] || REPORT_REASONS.work;
    select.innerHTML = reasons.map((r) => `<option value="${escapeHtml(r)}">${escapeHtml(r)}</option>`).join('');
  }
  if (detail) detail.value = '';
  document.getElementById('report-modal')?.classList.remove('hidden');
  refreshIcons();
}

export function closeReportModal() {
  pendingReportTarget = null;
  document.getElementById('report-modal')?.classList.add('hidden');
}

export async function submitReport(e) {
  e.preventDefault();
  if (!pendingReportTarget) return;

  const cd = checkCooldown('report_submit', SITE_OPTIONS.COOLDOWN_REPORT_SEC);
  if (!cd.allowed) {
    showToast(`請稍候 ${cd.remaining} 秒後再提交回報`);
    return;
  }

  const reason = document.getElementById('rp-reason')?.value || '其他問題';
  const detail = (document.getElementById('rp-detail')?.value || '').trim();
  const { targetType, targetId, targetTitle } = pendingReportTarget;
  const btn = document.getElementById('rp-submit-btn');
  if (btn) {
    btn.disabled = true;
    btn.textContent = '送出中...';
  }

  try {
    const isCloudTarget = state.firebaseReady && !String(targetId).startsWith('local-') && !String(targetId).startsWith('fp-local-');
    if (isCloudTarget) {
      await createReportDoc({ targetType, targetId, targetTitle, reason, detail });
      const col = targetType === 'work' ? 'works' : 'posts';
      adjustDocCounter(col, targetId, 'reports', 1).catch(() => {});
    } else {
      const localReports = getLS(LS_KEYS.reportsLocal, []);
      localReports.unshift({
        id: `rp-local-${Date.now()}`,
        targetType,
        targetId,
        targetTitle,
        reason,
        detail,
        reporterUid: 'local',
        status: 'open',
        createdAtMs: Date.now()
      });
      setLS(LS_KEYS.reportsLocal, localReports);
      state.reportsList = localReports;
      updateOpenReportsBadge();
    }

    recordCooldown('report_submit');
    closeReportModal();
    showToast('感謝回報！站長已收到通知並會儘快處理', 'success');
  } catch (err) {
    console.error('Report failed:', err);
    showToast('回報送出失敗，請稍後再試', 'error');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = '送出回報';
    }
  }
}

// =========================================================================
// 2. 站長登入／登出與狀態同步
// =========================================================================
export function syncAdminState() {
  const navBtn = document.getElementById('nav-admin-btn');
  const mobBtn = document.getElementById('mob-nav-admin');
  const dot = document.getElementById('header-admin-dot');
  const headerBtn = document.getElementById('header-admin-btn');
  const idLabel = document.getElementById('admin-identity-label');

  navBtn?.classList.toggle('hidden', !state.isAdmin);
  mobBtn?.classList.toggle('hidden', !state.isAdmin);
  dot?.classList.toggle('hidden', !state.isAdmin);

  if (headerBtn) {
    headerBtn.title = state.isAdmin ? '開啟站長管理後台' : '站長管理登入';
  }
  if (idLabel) {
    idLabel.textContent = state.isAdmin
      ? `${state.adminEmail || '站長'} (${state.currentUser?.uid || ''})`
      : '--';
  }

  if (state.isAdmin) {
    startAdminReportsListener();
    fillAdminConfigForm();
  } else {
    stopAdminReportsListener();
    if (state.currentTab === 'admin' && typeof window.switchTab === 'function') {
      window.switchTab('gallery');
    }
  }
  applySiteConfigUI();
}

export function startAdminReportsListener() {
  if (!state.firebaseReady || !state.isAdmin) return;
  stopAdminReportsListener();
  unsubReports = listenReports(
    (items) => {
      state.reportsList = items;
      updateOpenReportsBadge();
      if (state.currentTab === 'admin') {
        renderAdminOverview();
        renderAdminReportsList();
      }
    },
    (err) => {
      console.warn('Reports permission issue:', err);
    }
  );
}

export function stopAdminReportsListener() {
  if (unsubReports) {
    unsubReports();
    unsubReports = null;
  }
}

export function openAdminOrTab() {
  if (state.isAdmin) {
    if (typeof window.switchTab === 'function') window.switchTab('admin');
  } else {
    openAdminLoginModal();
  }
}

export function openAdminLoginModal() {
  const errBox = document.getElementById('admin-login-error');
  errBox?.classList.add('hidden');
  document.getElementById('admin-login-modal')?.classList.remove('hidden');
  refreshIcons();
}

export function closeAdminLoginModal() {
  document.getElementById('admin-login-modal')?.classList.add('hidden');
}

function mapAuthError(err) {
  const code = err?.code || '';
  if (code === 'NOT_ADMIN_UID') return err.message;
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return 'Email 或密碼不正確，請重新確認 Firebase Console → Authentication → Users 內的站長帳號。';
  }
  if (code === 'auth/too-many-requests') return '嘗試次數過多，請稍後幾分鐘再試。';
  if (code === 'auth/network-request-failed') return '網路連線異常，請檢查網路後重試。';
  if (code === 'auth/operation-not-allowed') return '請先到 Firebase Console → Authentication → Sign-in method 啟用 Email/Password 登入。';
  return err?.message || '登入失敗，請稍後再試。';
}

export async function handleAdminLogin(e) {
  e.preventDefault();
  const email = (document.getElementById('admin-email')?.value || '').trim();
  const password = document.getElementById('admin-password')?.value || '';
  const errBox = document.getElementById('admin-login-error');
  const btn = document.getElementById('admin-login-submit');

  if (errBox) errBox.classList.add('hidden');
  if (btn) {
    btn.disabled = true;
    btn.textContent = '驗證中...';
  }

  try {
    if (!state.firebaseReady) {
      throw new Error('目前為本機模式（尚未連上 Firebase），請先確認 config.js 設定與網路連線。');
    }
    await adminLoginWithEmail(email, password);
    const pwdInput = document.getElementById('admin-password');
    if (pwdInput) pwdInput.value = '';
    closeAdminLoginModal();
    syncAdminState();
    showToast('已登入站長管理後台', 'success');
    if (typeof window.switchTab === 'function') window.switchTab('admin');
  } catch (err) {
    if (errBox) {
      errBox.textContent = mapAuthError(err);
      errBox.classList.remove('hidden');
    }
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = '登入後台';
    }
  }
}

export async function adminSignOut() {
  try {
    stopAdminReportsListener();
    await adminLogoutToAnon();
    state.reportsList = [];
    syncAdminState();
    showToast('已安全登出站長帳號');
  } catch (err) {
    console.error(err);
    showToast('登出時發生問題，請重新整理頁面', 'error');
  }
}

// =========================================================================
// 3. 後台子分頁與畫面渲染
// =========================================================================
export function setAdminSubTab(sub) {
  currentAdminSubTab = sub;
  ['overview', 'works', 'posts', 'moderation'].forEach((k) => {
    document.getElementById(`admin-panel-${k}`)?.classList.toggle('hidden', k !== sub);
  });
  document.querySelectorAll('.admin-sub-btn').forEach((btn) => {
    const active = btn.dataset.adminSub === sub;
    btn.classList.toggle('admin-subtab-active', active);
    btn.classList.toggle('theme-soft', !active);
  });
  renderAdminAll();
}

export function renderAdminAll() {
  updateOpenReportsBadge();
  renderAdminOverview();
  renderAdminWorksTable();
  renderAdminPostsTable();
  renderAdminReportsList();
  fillAdminConfigForm();
  refreshIcons();
}

export function refreshAdminData() {
  if (state.firebaseReady && state.isAdmin) {
    startAdminReportsListener();
  }
  renderAdminAll();
  showToast('已同步最新管理資料', 'success');
}

function updateOpenReportsBadge() {
  const openCount = state.reportsList.filter((r) => (r.status || 'open') === 'open').length;
  const badge = document.getElementById('admin-open-reports-badge');
  if (!badge) return;
  badge.textContent = String(openCount);
  badge.classList.toggle('hidden', openCount === 0);
}

function renderAdminOverview() {
  const wrap = document.getElementById('admin-panel-overview');
  if (!wrap) return;

  const works = state.remoteItems;
  const posts = state.forumRemotePosts;
  const totalCopies = works.reduce((s, x) => s + Number(x.copies || 0), 0);
  const totalLikes = works.reduce((s, x) => s + Number(x.likes || 0), 0);
  const expiredCount = works.filter((x) => isExpiredItem(x)).length;
  const openReports = state.reportsList.filter((r) => (r.status || 'open') === 'open').length;
  const paused = Boolean(state.siteConfig?.uploadsPaused);

  wrap.innerHTML = `
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
      <div class="theme-surface rounded-2xl p-5 space-y-1">
        <div class="text-xs font-semibold" style="color: var(--text-muted);">真實投稿作品</div>
        <div class="font-mono-code text-3xl font-extrabold" style="color: var(--secondary);">${works.length}</div>
        <div class="text-[11px]" style="color: var(--text-muted);">另含 ${SEED_ITEMS.length} 件前端示範 · 失效 ${expiredCount} 件</div>
      </div>
      <div class="theme-surface rounded-2xl p-5 space-y-1">
        <div class="text-xs font-semibold" style="color: var(--text-muted);">累計複製／按讚</div>
        <div class="font-mono-code text-3xl font-extrabold" style="color: var(--ibon-green);">${totalCopies}</div>
        <div class="text-[11px]" style="color: var(--text-muted);">作品總愛心數：${totalLikes}</div>
      </div>
      <div class="theme-surface rounded-2xl p-5 space-y-1">
        <div class="text-xs font-semibold" style="color: var(--text-muted);">討論區文章數</div>
        <div class="font-mono-code text-3xl font-extrabold" style="color: var(--secondary);">${posts.length}</div>
        <div class="text-[11px]" style="color: var(--text-muted);">另含 ${SEED_FORUM_POSTS.length} 篇示範貼文</div>
      </div>
      <div class="theme-surface rounded-2xl p-5 space-y-1">
        <div class="text-xs font-semibold" style="color: var(--text-muted);">待審核檢舉／回報</div>
        <div class="font-mono-code text-3xl font-extrabold ${openReports > 0 ? 'text-red-600' : ''}" style="${openReports > 0 ? '' : 'color: var(--secondary);'}">${openReports}</div>
        <div class="text-[11px]" style="color: var(--text-muted);">全部紀錄共 ${state.reportsList.length} 筆</div>
      </div>
    </div>

    <div class="grid md:grid-cols-2 gap-4">
      <div class="theme-surface rounded-2xl p-5 space-y-2">
        <h3 class="font-serif-tc font-bold text-base" style="color: var(--secondary);">系統連線狀態</h3>
        <div class="text-xs space-y-1.5" style="color: var(--text-muted);">
          <div>資料庫模式：<strong class="text-gray-900">${state.firebaseReady ? 'Firebase Firestore 正式雲端模式' : '本機展示模式'}</strong></div>
          <div>圖片儲存模式：<strong class="text-gray-900">${SITE_OPTIONS.USE_STORAGE ? 'Firebase Storage（Blaze）' : 'Canvas 壓縮圖存 Firestore（免費 Spark 友善）'}</strong></div>
          <div>新增上傳狀態：<strong class="${paused ? 'text-red-600' : 'text-[#128050]'}">${paused ? '已暫停開放（維護中）' : '正常開放中'}</strong></div>
        </div>
      </div>
      <div class="theme-surface rounded-2xl p-5 space-y-3">
        <h3 class="font-serif-tc font-bold text-base" style="color: var(--secondary);">快速維護操作</h3>
        <div class="flex flex-wrap gap-2">
          <a href="./admin.html" class="px-3.5 py-2 rounded-xl text-xs font-bold btn-primary inline-flex items-center gap-1">前往獨立後台（編輯／留言審核／診斷）</a>
          <button type="button" onclick="setAdminSubTab('moderation')" class="px-3.5 py-2 rounded-xl text-xs font-bold theme-soft">編輯公告／暫停開關</button>
          <button type="button" onclick="exportSiteBackup()" class="px-3.5 py-2 rounded-xl text-xs font-bold theme-soft">下載完整 JSON 備份</button>
        </div>
      </div>
    </div>
  `;
}

export function renderAdminWorksTable() {
  const wrap = document.getElementById('admin-works-list');
  if (!wrap) return;
  const q = (document.getElementById('admin-works-search')?.value || '').trim().toLowerCase();
  const list = state.remoteItems
    .filter((w) => {
      if (!q) return true;
      return [w.title, w.creator, w.ibonCode, w.category].join(' ').toLowerCase().includes(q);
    })
    .sort((a, b) => ((b.pinned ? 1 : 0) - (a.pinned ? 1 : 0)) || ((b.createdAtMs || 0) - (a.createdAtMs || 0)));

  if (list.length === 0) {
    wrap.innerHTML = `<p class="text-xs py-8 text-center" style="color: var(--text-muted);">目前沒有真實投稿作品（前端 4 件示範卡片不會寫入資料庫）。</p>`;
    return;
  }

  wrap.innerHTML = list.map((w) => {
    const safeId = escapeAttrJs(w.id);
    const expired = Boolean(w.expired || w.isExpired);
    return `
      <div class="p-3.5 rounded-2xl border bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3" style="border-color: var(--border-subtle);">
        <div class="min-w-0 space-y-1">
          <div class="flex flex-wrap items-center gap-1.5">
            ${w.pinned ? `<span class="pin-badge px-2 py-0.5 rounded-full text-[10px] font-bold">置頂</span>` : ''}
            ${expired ? `<span class="expired-badge px-2 py-0.5 rounded-full text-[10px] font-bold">已標記失效</span>` : ''}
            <span class="px-2 py-0.5 rounded-full text-[10px] font-semibold theme-soft">${escapeHtml(w.category || '應援')}</span>
            <strong class="text-sm truncate max-w-[360px]" style="color: var(--secondary);">${escapeHtml(w.title)}</strong>
          </div>
          <div class="text-[11px] flex flex-wrap items-center gap-x-3 gap-y-0.5" style="color: var(--text-muted);">
            <span>作者：${escapeHtml(w.creator || '匿名')}</span>
            ${w.ibonCode ? `<span class="font-mono-code font-bold text-[#128050]">${escapeHtml(w.ibonCode)}</span>` : '<span>原圖下載</span>'}
            <span>讚 ${w.likes || 0} / 複製 ${w.copies || 0} / 回報 ${w.reports || 0}</span>
            <span>${formatDateTime(w.createdAtMs)}</span>
          </div>
        </div>
        <div class="flex flex-wrap items-center gap-1.5 shrink-0">
          <button type="button" onclick="openDetailModal('${safeId}')" class="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold theme-soft">查看</button>
          <button type="button" onclick="adminToggleWorkPin('${safeId}', ${w.pinned ? 'false' : 'true'})" class="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border hover:bg-gray-50" style="border-color: var(--border-subtle);">${w.pinned ? '取消置頂' : '置頂'}</button>
          <button type="button" onclick="adminToggleWorkExpired('${safeId}', ${expired ? 'false' : 'true'})" class="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border hover:bg-amber-50 text-amber-800 border-amber-200">${expired ? '恢復有效' : '標記失效'}</button>
          <button type="button" onclick="adminDeleteWork('${safeId}', '${escapeAttrJs(w.title)}')" class="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-red-50 text-red-700 border border-red-200 hover:bg-red-100">刪除</button>
        </div>
      </div>
    `;
  }).join('');
}

export function renderAdminPostsTable() {
  const wrap = document.getElementById('admin-posts-list');
  if (!wrap) return;
  const q = (document.getElementById('admin-posts-search')?.value || '').trim().toLowerCase();
  const list = state.forumRemotePosts
    .filter((p) => {
      if (!q) return true;
      return [p.title, p.board, p.authorName].join(' ').toLowerCase().includes(q);
    })
    .sort((a, b) => ((b.pinned ? 1 : 0) - (a.pinned ? 1 : 0)) || ((b.createdAtMs || 0) - (a.createdAtMs || 0)));

  if (list.length === 0) {
    wrap.innerHTML = `<p class="text-xs py-8 text-center" style="color: var(--text-muted);">目前沒有真實討論區文章（前端 7 篇示範文章不會寫入資料庫）。</p>`;
    return;
  }

  wrap.innerHTML = list.map((p) => {
    const safeId = escapeAttrJs(p.id);
    return `
      <div class="p-3.5 rounded-2xl border bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3" style="border-color: var(--border-subtle);">
        <div class="min-w-0 space-y-1">
          <div class="flex flex-wrap items-center gap-1.5">
            ${p.pinned ? `<span class="pin-badge px-2 py-0.5 rounded-full text-[10px] font-bold">置頂</span>` : ''}
            <span class="px-2 py-0.5 rounded-full text-[10px] font-semibold theme-soft">${escapeHtml(p.board)}</span>
            <strong class="text-sm truncate max-w-[360px]" style="color: var(--secondary);">${escapeHtml(p.title)}</strong>
          </div>
          <div class="text-[11px] flex flex-wrap items-center gap-x-3 gap-y-0.5" style="color: var(--text-muted);">
            <span>作者：${escapeHtml(p.authorName || '匿名 UAENA')}</span>
            <span>讚 ${p.likes || 0} / 留言 ${getPostCommentCount(p)} / 檢舉 ${p.reports || 0}</span>
            <span>${formatDateTime(p.createdAtMs)}</span>
          </div>
        </div>
        <div class="flex flex-wrap items-center gap-1.5 shrink-0">
          <button type="button" onclick="openPostModal('${safeId}')" class="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold theme-soft">查看</button>
          <button type="button" onclick="adminTogglePostPin('${safeId}', ${p.pinned ? 'false' : 'true'})" class="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border hover:bg-gray-50" style="border-color: var(--border-subtle);">${p.pinned ? '取消置頂' : '置頂'}</button>
          <button type="button" onclick="adminDeletePost('${safeId}', '${escapeAttrJs(p.title)}')" class="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-red-50 text-red-700 border border-red-200 hover:bg-red-100">刪除</button>
        </div>
      </div>
    `;
  }).join('');
}

export function renderAdminReportsList() {
  const wrap = document.getElementById('admin-reports-list');
  if (!wrap) return;
  const filter = document.getElementById('admin-reports-filter')?.value || 'open';
  const list = state.reportsList.filter((r) => filter === 'all' || (r.status || 'open') === filter);

  if (list.length === 0) {
    wrap.innerHTML = `<p class="text-xs py-8 text-center" style="color: var(--text-muted);">目前沒有符合條件的檢舉／失效回報紀錄。</p>`;
    return;
  }

  wrap.innerHTML = list.map((r) => {
    const safeId = escapeAttrJs(r.id);
    const st = r.status || 'open';
    const pillClass = st === 'resolved' ? 'status-pill-resolved' : st === 'dismissed' ? 'status-pill-dismissed' : 'status-pill-open';
    const pillText = st === 'resolved' ? '已處理' : st === 'dismissed' ? '已忽略' : '待處理';
    return `
      <div class="p-4 rounded-2xl border bg-white space-y-2.5" style="border-color: var(--border-subtle);">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-1.5 text-xs">
            <span class="px-2 py-0.5 rounded-full font-bold ${pillClass}">${pillText}</span>
            <span class="px-2 py-0.5 rounded-full theme-soft font-semibold">${r.targetType === 'work' ? '應援作品' : '討論文章'}</span>
            <span class="font-bold text-amber-800">${escapeHtml(r.reason)}</span>
          </div>
          <span class="text-[11px]" style="color: var(--text-muted);">${formatDateTime(r.createdAtMs)}</span>
        </div>
        <div class="text-sm font-bold" style="color: var(--secondary);">${escapeHtml(r.targetTitle || r.targetId)}</div>
        ${r.detail ? `<p class="text-xs rounded-xl p-2.5 theme-soft whitespace-pre-line">${escapeHtml(r.detail)}</p>` : ''}
        <div class="flex flex-wrap items-center gap-1.5 pt-1">
          <button type="button" onclick="adminInspectReportTarget('${escapeAttrJs(r.targetType)}', '${escapeAttrJs(r.targetId)}')" class="px-2.5 py-1 rounded-lg text-[11px] font-semibold theme-soft">前往查看</button>
          ${st !== 'resolved' ? `<button type="button" onclick="adminUpdateReportStatus('${safeId}', 'resolved')" class="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">標記已處理</button>` : ''}
          ${st !== 'dismissed' ? `<button type="button" onclick="adminUpdateReportStatus('${safeId}', 'dismissed')" class="px-2.5 py-1 rounded-lg text-[11px] font-semibold border hover:bg-gray-50" style="border-color: var(--border-subtle);">忽略</button>` : ''}
          <button type="button" onclick="adminDeleteReport('${safeId}')" class="px-2.5 py-1 rounded-lg text-[11px] font-bold text-red-600 hover:bg-red-50 ml-auto">刪除紀錄</button>
        </div>
      </div>
    `;
  }).join('');
}

function fillAdminConfigForm() {
  const cfg = state.siteConfig || DEFAULT_SITE_CONFIG;
  const en = document.getElementById('ac-announcement-enabled');
  const txt = document.getElementById('ac-announcement-text');
  const venue = document.getElementById('ac-venue');
  const paused = document.getElementById('ac-uploads-paused');
  const sw = document.getElementById('ac-show-seed-works');
  const sp = document.getElementById('ac-show-seed-posts');
  if (en) en.checked = Boolean(cfg.announcementEnabled);
  if (txt && document.activeElement !== txt) txt.value = String(cfg.announcement || '');
  if (venue && document.activeElement !== venue) venue.value = String(cfg.venue || '高雄國家體育場（世運主場館）');
  if (paused) paused.checked = Boolean(cfg.uploadsPaused);
  if (sw) sw.checked = cfg.showSeedWorks !== false;
  if (sp) sp.checked = cfg.showSeedPosts !== false;
}

// =========================================================================
// 4. 站長管理動作
// =========================================================================
export async function adminToggleWorkPin(id, pinned) {
  try {
    await adminUpdateDoc('works', id, { pinned });
    showToast(pinned ? '已置頂該作品' : '已取消置頂', 'success');
  } catch (err) {
    console.error(err);
    showToast('更新失敗，請確認站長權限', 'error');
  }
}

export async function adminToggleWorkExpired(id, expired) {
  try {
    await adminUpdateDoc('works', id, { expired });
    showToast(expired ? '已標記編號失效／過期' : '已恢復作品有效狀態', 'success');
  } catch (err) {
    console.error(err);
    showToast('更新失敗，請確認站長權限', 'error');
  }
}

export function adminDeleteWork(id, title) {
  openConfirmModal({
    title: '刪除應援作品',
    message: `確定要永久刪除「${title}」與底下的返圖留言嗎？`,
    confirmText: '確認刪除',
    onConfirm: async () => {
      try {
        await adminDeleteWorkCascade(id);
        showToast('已刪除作品與留言');
      } catch (err) {
        console.error(err);
        showToast('刪除失敗，請確認站長權限', 'error');
      }
    }
  });
}

export async function adminTogglePostPin(id, pinned) {
  try {
    await adminUpdateDoc('posts', id, { pinned });
    showToast(pinned ? '已置頂該篇文章' : '已取消置頂', 'success');
  } catch (err) {
    console.error(err);
    showToast('更新失敗，請確認站長權限', 'error');
  }
}

export function adminDeletePost(id, title) {
  openConfirmModal({
    title: '刪除討論文章',
    message: `確定要永久刪除「${title}」與底下的樓層留言嗎？`,
    confirmText: '確認刪除',
    onConfirm: async () => {
      try {
        await adminDeletePostCascade(id);
        showToast('已刪除文章與留言');
      } catch (err) {
        console.error(err);
        showToast('刪除失敗，請確認站長權限', 'error');
      }
    }
  });
}

export async function saveAdminSiteConfig(e) {
  e.preventDefault();
  const nextCfg = {
    ...state.siteConfig,
    announcementEnabled: Boolean(document.getElementById('ac-announcement-enabled')?.checked),
    announcement: (document.getElementById('ac-announcement-text')?.value || '').trim(),
    venue: (document.getElementById('ac-venue')?.value || '').trim() || '高雄國家體育場（世運主場館）',
    uploadsPaused: Boolean(document.getElementById('ac-uploads-paused')?.checked),
    showSeedWorks: document.getElementById('ac-show-seed-works') ? Boolean(document.getElementById('ac-show-seed-works').checked) : (state.siteConfig?.showSeedWorks !== false),
    showSeedPosts: document.getElementById('ac-show-seed-posts') ? Boolean(document.getElementById('ac-show-seed-posts').checked) : (state.siteConfig?.showSeedPosts !== false)
  };
  const btn = document.getElementById('ac-save-btn');
  if (btn) {
    btn.disabled = true;
    btn.textContent = '儲存中...';
  }
  try {
    if (state.firebaseReady && state.isAdmin) {
      await adminSaveSiteConfig(nextCfg);
    } else {
      setLS(LS_KEYS.siteConfigLocal, nextCfg);
    }
    state.siteConfig = nextCfg;
    setLS(LS_KEYS.dismissedNotice, '');
    applySiteConfigUI();
    mergeAndRender();
    refreshForumAll();
    renderAdminOverview();
    showToast('已更新全站公告與維護設定！', 'success');
  } catch (err) {
    console.error(err);
    showToast('儲存設定失敗，請確認站長權限與規則', 'error');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = '儲存公告與設定';
    }
  }
}

export async function adminUpdateReportStatus(id, status) {
  try {
    await adminUpdateDoc('reports', id, { status });
    showToast(status === 'resolved' ? '已標記為已處理' : '已忽略此回報', 'success');
  } catch (err) {
    console.error(err);
    showToast('更新狀態失敗', 'error');
  }
}

export function adminDeleteReport(id) {
  openConfirmModal({
    title: '刪除回報紀錄',
    message: '確定要刪除此筆檢舉／失效回報紀錄嗎？',
    confirmText: '確認刪除',
    onConfirm: async () => {
      try {
        await adminDeleteDoc('reports', id);
        showToast('已刪除回報紀錄');
      } catch (err) {
        console.error(err);
        showToast('刪除失敗', 'error');
      }
    }
  });
}

export function adminInspectReportTarget(targetType, targetId) {
  if (targetType === 'work') {
    const exists = state.allItems.some((x) => x.id === targetId);
    if (!exists) {
      showToast('該作品可能已被刪除');
      return;
    }
    openDetailModal(targetId);
  } else {
    const ok = openPostModal(targetId);
    if (!ok) showToast('該文章可能已被刪除');
  }
}

export async function exportSiteBackup() {
  try {
    showToast('正在產生 JSON 備份檔...');
    let data = null;
    if (state.firebaseReady && state.isAdmin) {
      data = await fetchAllForBackup();
    } else {
      data = {
        works: state.remoteItems,
        work_comments: getLS(LS_KEYS.fallbackComments, {}),
        posts: state.forumRemotePosts,
        post_comments: getLS(LS_KEYS.forumFallbackComments, {}),
        reports: state.reportsList,
        site_config: [state.siteConfig]
      };
    }
    const payload = {
      exportedAt: new Date().toISOString(),
      project: window.IU_FIREBASE_CONFIG?.projectId || 'local-mode',
      collections: data
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dateStr = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `iu-2027-kh-backup-${dateStr}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('已匯出完整 JSON 備份！', 'success');
  } catch (err) {
    console.error(err);
    showToast('匯出失敗，請確認站長權限', 'error');
  }
}

// 綁定至 window
window.openReportModal = openReportModal;
window.closeReportModal = closeReportModal;
window.submitReport = submitReport;
window.openAdminOrTab = openAdminOrTab;
window.openAdminLoginModal = openAdminLoginModal;
window.closeAdminLoginModal = closeAdminLoginModal;
window.handleAdminLogin = handleAdminLogin;
window.adminSignOut = adminSignOut;
window.setAdminSubTab = setAdminSubTab;
window.refreshAdminData = refreshAdminData;
window.exportSiteBackup = exportSiteBackup;
window.renderAdminWorksTable = renderAdminWorksTable;
window.renderAdminPostsTable = renderAdminPostsTable;
window.renderAdminReportsList = renderAdminReportsList;
window.adminToggleWorkPin = adminToggleWorkPin;
window.adminToggleWorkExpired = adminToggleWorkExpired;
window.adminDeleteWork = adminDeleteWork;
window.adminTogglePostPin = adminTogglePostPin;
window.adminDeletePost = adminDeletePost;
window.saveAdminSiteConfig = saveAdminSiteConfig;
window.adminUpdateReportStatus = adminUpdateReportStatus;
window.adminDeleteReport = adminDeleteReport;
window.adminInspectReportTarget = adminInspectReportTarget;
