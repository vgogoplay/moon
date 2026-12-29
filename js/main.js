// =========================================================================
// 主程式入口：雙主題切換、2027-02-13 倒數計時、分頁路由、Hash 分享連結與啟動
// =========================================================================
import { DEFAULT_SITE_CONFIG } from './seed-data.js';
import {
  state,
  LS_KEYS,
  getLS,
  setLS,
  showToast,
  refreshIcons,
  applySiteConfigUI,
  closeConfirmModal
} from './state.js';
import { initFirebase } from './firebase.js';
import {
  renderCategoryPills,
  mergeAndRender,
  closeDetailModal,
  closeQrLightbox,
  closeQueueDrawer
} from './gallery.js';
import { initUploadDropzone, updateLivePreview } from './upload.js';
import {
  refreshForumAll,
  renderForumBoards,
  renderForumFeed,
  openPostModal,
  closePostModal,
  closeComposeModal
} from './forum.js';
import {
  syncAdminState,
  renderAdminAll,
  openAdminLoginModal,
  closeAdminLoginModal,
  closeReportModal
} from './admin.js';

// 1. 雙主題切換（Ver.1 Green / Ver.2 White）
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

// 2. 倒數計時（2027-02-13T18:30:00+08:00 台灣時間）
const TARGET_TIME = new Date('2027-02-13T18:30:00+08:00').getTime();

function updateCountdown() {
  const now = Date.now();
  let diff = Math.max(0, TARGET_TIME - now);
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  diff -= days * 1000 * 60 * 60 * 24;
  const hours = Math.floor(diff / (1000 * 60 * 60));
  diff -= hours * 1000 * 60 * 60;
  const mins = Math.floor(diff / (1000 * 60));
  diff -= mins * 1000 * 60;
  const secs = Math.floor(diff / 1000);

  const dEl = document.getElementById('cd-days');
  const hEl = document.getElementById('cd-hours');
  const mEl = document.getElementById('cd-mins');
  const sEl = document.getElementById('cd-secs');
  if (dEl) dEl.textContent = String(days);
  if (hEl) hEl.textContent = String(hours).padStart(2, '0');
  if (mEl) mEl.textContent = String(mins).padStart(2, '0');
  if (sEl) sEl.textContent = String(secs).padStart(2, '0');

  const fDays = document.getElementById('forum-cd-days');
  if (fDays) {
    fDays.textContent = String(days);
    const fH = document.getElementById('forum-cd-hours');
    const fM = document.getElementById('forum-cd-mins');
    if (fH) fH.textContent = String(hours).padStart(2, '0');
    if (fM) fM.textContent = String(mins).padStart(2, '0');
  }
}

// 3. 分頁切換
export function switchTab(tab) {
  if (tab === 'admin' && !state.isAdmin) {
    openAdminLoginModal();
    return;
  }
  state.currentTab = tab;
  ['gallery', 'forum', 'upload', 'guide', 'admin'].forEach((t) => {
    const el = document.getElementById(`tab-${t}`);
    if (el) el.classList.toggle('hidden', t !== tab);
  });
  document.getElementById('hero-section')?.classList.toggle('hidden', tab !== 'gallery');

  document.querySelectorAll('.nav-btn').forEach((btn) => {
    const active = btn.dataset.nav === tab;
    btn.classList.toggle('bg-white', active);
    btn.classList.toggle('shadow-sm', active);
    btn.style.color = active ? 'var(--secondary)' : 'var(--text-muted)';
    btn.style.fontWeight = active ? '700' : '500';
  });

  document.querySelectorAll('.mob-nav-btn').forEach((btn) => {
    const active = btn.dataset.mobNav === tab;
    btn.style.color = active ? 'var(--primary)' : 'var(--text-muted)';
  });

  window.scrollTo({ top: 0, behavior: 'smooth' });
  if (tab === 'upload') {
    initUploadDropzone();
    updateLivePreview();
    applySiteConfigUI();
  }
  if (tab === 'forum') {
    renderForumBoards();
    renderForumFeed();
  }
  if (tab === 'admin' && state.isAdmin) {
    renderAdminAll();
  }
  refreshIcons();
}

// 4. 處理分享網址 #post=<id> 或直達分頁 #upload / #forum / #guide / #gallery / #admin
let hashHandled = false;
function handleInitialHash() {
  if (hashHandled) return;
  const hash = window.location.hash || '';
  if (['#upload', '#forum', '#guide', '#gallery'].includes(hash)) {
    hashHandled = true;
    switchTab(hash.slice(1));
    return;
  }
  if (hash === '#admin') {
    hashHandled = true;
    if (state.isAdmin) switchTab('admin');
    else openAdminLoginModal();
    return;
  }
  const m = hash.match(/^#post=(.+)$/);
  if (!m) return;
  const postId = decodeURIComponent(m[1]);
  const exists = state.forumAllPosts.some((p) => p.id === postId);
  if (exists) {
    hashHandled = true;
    switchTab('forum');
    openPostModal(postId);
  }
}

// 5. ESC 鍵關閉最上層彈窗／燈箱／抽屜
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  const isVisible = (id) => {
    const el = document.getElementById(id);
    return el && !el.classList.contains('hidden');
  };
  if (isVisible('confirm-action-modal')) closeConfirmModal();
  else if (isVisible('qr-lightbox')) closeQrLightbox();
  else if (isVisible('forum-img-lightbox')) document.getElementById('forum-img-lightbox')?.classList.add('hidden');
  else if (isVisible('admin-login-modal')) closeAdminLoginModal();
  else if (isVisible('report-modal')) closeReportModal();
  else if (isVisible('compose-modal')) closeComposeModal();
  else if (isVisible('post-detail-modal')) closePostModal();
  else if (isVisible('detail-modal')) closeDetailModal();
  else if (isVisible('queue-drawer-backdrop')) closeQueueDrawer();
});

window.toggleTheme = toggleTheme;
window.switchTab = switchTab;

// 6. 啟動應用程式
applyTheme(getLS(LS_KEYS.theme, 'green'));
renderCategoryPills();
updateCountdown();
setInterval(updateCountdown, 1000);
mergeAndRender();
applySiteConfigUI();
switchTab('gallery');
initUploadDropzone();
handleInitialHash();
refreshIcons();

initFirebase({
  onSiteConfig: (cfg) => {
    state.siteConfig = { ...DEFAULT_SITE_CONFIG, ...cfg };
    applySiteConfigUI();
    mergeAndRender();
    refreshForumAll();
    if (state.currentTab === 'admin' && state.isAdmin) renderAdminAll();
  },
  onWorks: (items) => {
    state.remoteItems = items;
    mergeAndRender();
    if (state.currentTab === 'admin' && state.isAdmin) renderAdminAll();
  },
  onPosts: (items) => {
    state.forumRemotePosts = items;
    refreshForumAll();
    handleInitialHash();
    if (state.currentTab === 'admin' && state.isAdmin) renderAdminAll();
  },
  onAuthUpdate: () => {
    syncAdminState();
    if (state.isAdmin && state.currentTab === 'admin') renderAdminAll();
  },
  onFallback: () => {
    state.remoteItems = getLS(LS_KEYS.fallbackItems, []);
    state.forumRemotePosts = getLS(LS_KEYS.forumFallbackPosts, []);
    state.reportsList = getLS(LS_KEYS.reportsLocal, []);
    state.siteConfig = { ...DEFAULT_SITE_CONFIG, ...getLS(LS_KEYS.siteConfigLocal, {}) };
    mergeAndRender();
    refreshForumAll();
    applySiteConfigUI();
    handleInitialHash();
  }
});
