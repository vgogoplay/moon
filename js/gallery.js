// =========================================================================
// 應援共享牆（補回缺失的第 8 節函式）、卡片、複製編號、按讚、列印清單、詳情彈窗、PNG 備忘卡與返圖留言
// =========================================================================
import { CATEGORIES, SEED_ITEMS, SVG_VER1_GREEN } from './seed-data.js';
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
  showToast,
  isExpiredItem,
  isUploadsBlocked,
  checkCooldown,
  recordCooldown,
  openConfirmModal,
  formatRelativeTime
} from './state.js';
import {
  adjustDocCounter,
  listenWorkComments,
  createWorkCommentDoc,
  adminDeleteWorkCascade
} from './firebase.js';

let unsubWorkComments = null;

// =========================================================================
// 第 8 節（補回缺失）：分類膠囊、篩選排序、重設篩選、捲動至應援牆
// =========================================================================
export function renderCategoryPills() {
  const wrap = document.getElementById('category-pills');
  if (!wrap) return;
  wrap.innerHTML = CATEGORIES.map((cat) => {
    const active = state.activeCategory === cat;
    const cls = active
      ? 'pill-active font-bold shadow-sm'
      : 'bg-white hover:opacity-85';
    const style = active
      ? ''
      : 'border-color: var(--border-subtle); color: var(--text-main);';
    return `<button type="button" onclick="setCategory('${escapeAttrJs(cat)}')" class="shrink-0 px-3.5 py-1.5 rounded-full text-xs border transition ${cls}" style="${style}">${escapeHtml(cat)}</button>`;
  }).join('');
}

window.setCategory = (cat) => {
  state.activeCategory = cat;
  renderCategoryPills();
  applyFilters();
};

export function applyFilters() {
  const q = (document.getElementById('search-input')?.value || '').trim().toLowerCase();
  const sessionFilter = document.getElementById('session-filter')?.value || '全部';
  const sortMode = document.getElementById('sort-select')?.value || 'newest';

  let list = state.allItems.filter((item) => {
    if (state.activeCategory !== '全部' && item.category !== state.activeCategory) return false;

    if (sessionFilter === 'ibon 無期限') {
      if (!(item.shareMode === 'ibon' && item.expiryMode === 'unlimited')) return false;
    } else if (sessionFilter === '限時列印') {
      if (!(item.shareMode === 'ibon' && item.expiryMode === 'date')) return false;
    } else if (sessionFilter === '僅顯示有效') {
      if (isExpiredItem(item)) return false;
    } else if (sessionFilter !== '全部') {
      const s = String(item.session || '');
      if (!s.includes(sessionFilter.replace('場', ''))) return false;
    }

    if (q) {
      const hay = [
        item.title,
        item.creator,
        item.handle,
        item.category,
        item.version,
        item.ibonCode,
        item.notes,
        item.session,
        ...(item.settings || [])
      ].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  // 置頂優先，其次依選定排序
  list.sort((a, b) => {
    const pinDiff = (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0);
    if (pinDiff !== 0) return pinDiff;
    if (sortMode === 'likes') return (b.likes || 0) - (a.likes || 0);
    if (sortMode === 'copies') return (b.copies || 0) - (a.copies || 0);
    return (b.createdAtMs || 0) - (a.createdAtMs || 0);
  });

  const countEl = document.getElementById('result-count');
  if (countEl) countEl.textContent = String(list.length);

  const grid = document.getElementById('gallery-grid');
  const empty = document.getElementById('gallery-empty');
  if (!grid || !empty) return;

  if (list.length === 0) {
    grid.innerHTML = '';
    grid.classList.add('hidden');
    empty.classList.remove('hidden');
  } else {
    grid.classList.remove('hidden');
    empty.classList.add('hidden');
    grid.innerHTML = list.map((item) => buildCardHTML(item, false)).join('');
  }
  refreshIcons();
}

export function resetFilters() {
  state.activeCategory = '全部';
  const si = document.getElementById('search-input');
  const sf = document.getElementById('session-filter');
  const ss = document.getElementById('sort-select');
  if (si) si.value = '';
  if (sf) sf.value = '全部';
  if (ss) ss.value = 'newest';
  renderCategoryPills();
  applyFilters();
}

export function scrollToWall() {
  if (state.currentTab !== 'gallery' && typeof window.switchTab === 'function') {
    window.switchTab('gallery');
  }
  const el = document.getElementById('wall-anchor');
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

export function mergeAndRender() {
  const showSeeds = state.siteConfig?.showSeedWorks !== false;
  state.allItems = showSeeds ? [...state.remoteItems, ...SEED_ITEMS] : [...state.remoteItems];
  applyFilters();
  updateQueueUI();
}

// =========================================================================
// 卡片 HTML 建構（同時供即時預覽使用）
// =========================================================================
export function buildCardHTML(item, isPreview = false) {
  const liked = state.likedIds.has(item.id);
  const inQueue = state.printQueue.some((q) => q.id === item.id);
  const expired = isExpiredItem(item);
  const imgSrc = safeUrl(item.imageUrl, SVG_VER1_GREEN);
  const safeId = escapeAttrJs(item.id);
  const safeCode = escapeAttrJs(item.ibonCode || '');

  const expiryBadge = expired
    ? `<span class="expired-badge px-2 py-0.5 rounded-full text-[10px] font-bold shadow-sm">編號已失效/過期</span>`
    : item.shareMode === 'ibon'
      ? (item.expiryMode === 'unlimited'
          ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold text-white shadow-sm" style="background-color: var(--ibon-green);">ibon 無期限</span>`
          : `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-600 text-white shadow-sm">期限至 ${escapeHtml(item.expiryDate || '限時')}</span>`)
      : `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-gray-800/80 text-white shadow-sm">原圖下載</span>`;

  const codeBlock = item.shareMode === 'ibon' && item.ibonCode
    ? `<div class="rounded-xl p-2.5 flex items-center justify-between gap-2 border" style="background-color: ${expired ? '#F3F4F6' : 'var(--ibon-soft)'}; border-color: ${expired ? '#D1D5DB' : 'rgba(18,128,80,0.2)'};">
         <div class="min-w-0">
           <div class="text-[10px] font-bold uppercase tracking-wider" style="color: ${expired ? '#6B7280' : 'var(--ibon-green)'};">${expired ? '取件編號（已失效）' : 'ibon 取件編號'}</div>
           <div class="font-mono-code text-sm sm:text-base font-extrabold truncate ${expired ? 'line-through text-gray-500' : ''}" style="${expired ? '' : 'color: #0D5C39;'}">${escapeHtml(item.ibonCode)}</div>
         </div>
         <button type="button" ${isPreview ? 'disabled' : `onclick="event.stopPropagation(); copyIbonCode('${safeId}', '${safeCode}')"`} class="shrink-0 px-3 py-2 rounded-lg text-xs font-bold text-white transition active:scale-95 hover:opacity-90" style="background-color: ${expired ? '#6B7280' : 'var(--ibon-green)'};">
           ${expired ? '仍要複製' : '複製編號'}
         </button>
       </div>`
    : `<div class="rounded-xl p-2.5 flex items-center justify-between gap-2 theme-soft">
         <span class="text-xs font-semibold" style="color: var(--text-muted);">開放原圖下載自印</span>
         <span class="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-white border" style="border-color: var(--border-subtle); color: var(--secondary);">查看詳情</span>
       </div>`;

  return `
    <article ${isPreview ? '' : `onclick="openDetailModal('${safeId}')"`} class="theme-surface rounded-2xl overflow-hidden flex flex-col ${isPreview ? '' : 'card-hover cursor-pointer'} ${expired ? 'card-expired' : ''}">
      <div class="preview-img-wrap relative aspect-[10/7] bg-gray-100 overflow-hidden">
        <img src="${imgSrc}" alt="${escapeHtml(item.title)}" class="w-full h-full object-cover" loading="lazy" />
        <div class="absolute top-2.5 left-2.5 flex flex-wrap gap-1.5">
          ${item.pinned ? `<span class="pin-badge px-2 py-0.5 rounded-full text-[10px] font-bold shadow-sm inline-flex items-center gap-0.5">📌 置頂</span>` : ''}
          <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/95 shadow-sm" style="color: var(--secondary);">${escapeHtml(item.category || '應援')}</span>
          ${item.version ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-black/60 text-white backdrop-blur-sm">${escapeHtml(item.version)}</span>` : ''}
        </div>
        <div class="absolute top-2.5 right-2.5 flex flex-col items-end gap-1">
          ${expiryBadge}
          ${item.badgeNote ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 text-amber-800 border border-amber-300 shadow-sm">${escapeHtml(item.badgeNote)}</span>` : ''}
        </div>
      </div>

      <div class="p-4 flex-1 flex flex-col gap-3">
        <div class="space-y-1">
          <h3 class="font-serif-tc font-bold text-base leading-snug line-clamp-2" style="color: var(--secondary);">${escapeHtml(item.title || '未命名應援作品')}</h3>
          <div class="flex items-center gap-1.5 text-xs" style="color: var(--text-muted);">
            <i data-lucide="user" class="w-3.5 h-3.5 shrink-0"></i>
            <span class="font-medium truncate">${escapeHtml(item.creator || '匿名 UAENA')}</span>
            ${item.handle ? `<span class="opacity-70 truncate">${escapeHtml(item.handle)}</span>` : ''}
          </div>
          <p class="text-xs line-clamp-2 leading-relaxed pt-0.5" style="color: var(--text-muted);">${escapeHtml(item.notes || '點擊查看完整列印設定與說明')}</p>
        </div>

        <div class="flex flex-wrap gap-1.5">
          ${(item.settings || []).slice(0, 4).map((s) => `<span class="px-2 py-0.5 rounded-md text-[10px] font-semibold" style="background-color: var(--bg-soft); color: var(--secondary);">${escapeHtml(s)}</span>`).join('')}
        </div>

        <div class="mt-auto">${codeBlock}</div>

        <div class="pt-2 border-t flex items-center justify-between text-xs" style="border-color: var(--border-subtle);">
          <div class="flex items-center gap-3">
            <button type="button" ${isPreview ? 'disabled' : `onclick="event.stopPropagation(); toggleLike('${safeId}')"`} class="inline-flex items-center gap-1 font-semibold transition hover:opacity-80 ${liked ? 'text-rose-500' : ''}" style="${liked ? '' : 'color: var(--text-muted);'}">
              <i data-lucide="heart" class="w-4 h-4 ${liked ? 'fill-rose-500' : ''}"></i>
              <span>${item.likes || 0}</span>
            </button>
            <span class="inline-flex items-center gap-1" style="color: var(--text-muted);" title="複製列印次數">
              <i data-lucide="copy" class="w-3.5 h-3.5"></i>
              <span>${item.copies || 0}</span>
            </span>
          </div>
          <button type="button" ${isPreview ? 'disabled' : `onclick="event.stopPropagation(); toggleQueue('${safeId}')"`} class="inline-flex items-center gap-1 font-semibold px-2.5 py-1 rounded-full transition" style="${inQueue ? 'background-color: var(--primary-soft); color: var(--primary);' : 'color: var(--text-muted);'}">
            <i data-lucide="${inQueue ? 'bookmark-check' : 'bookmark-plus'}" class="w-4 h-4"></i>
            <span>${inQueue ? '已加清單' : '列印清單'}</span>
          </button>
        </div>
      </div>
    </article>
  `;
}

// =========================================================================
// 複製編號、按讚、我的列印清單
// =========================================================================
export async function copyIbonCode(id, code) {
  await copyText(code);
  showToast(`已複製取件編號：${code}`, 'success');

  const item = state.allItems.find((i) => i.id === id);
  if (item) {
    item.copies = (item.copies || 0) + 1;
    applyFilters();
    if (state.firebaseReady && !item.isSeed && !String(id).startsWith('local-')) {
      try {
        await adjustDocCounter('works', id, 'copies', 1);
      } catch (err) {
        console.warn('copy counter update skipped:', err);
      }
    }
  }
}

export async function toggleLike(id) {
  const item = state.allItems.find((i) => i.id === id);
  if (!item) return;
  const already = state.likedIds.has(id);
  if (already) {
    state.likedIds.delete(id);
    item.likes = Math.max(0, (item.likes || 0) - 1);
  } else {
    state.likedIds.add(id);
    item.likes = (item.likes || 0) + 1;
  }
  setLS(LS_KEYS.likes, [...state.likedIds]);
  applyFilters();

  if (state.firebaseReady && !item.isSeed && !String(id).startsWith('local-')) {
    try {
      await adjustDocCounter('works', id, 'likes', already ? -1 : 1);
    } catch (err) {
      console.warn('like counter update skipped:', err);
    }
  }
}

export function toggleQueue(id) {
  const item = state.allItems.find((i) => i.id === id);
  if (!item) return;
  const idx = state.printQueue.findIndex((q) => q.id === id);
  if (idx >= 0) {
    state.printQueue.splice(idx, 1);
    showToast('已從列印清單移除');
  } else {
    state.printQueue.unshift({
      id: item.id,
      title: item.title,
      ibonCode: item.ibonCode || '',
      imageUrl: safeUrl(item.imageUrl, SVG_VER1_GREEN),
      settings: item.settings || [],
      done: false
    });
    showToast('已加入「我的列印清單」', 'success');
  }
  setLS(LS_KEYS.queue, state.printQueue);
  updateQueueUI();
  applyFilters();
}

export function toggleQueueDone(id) {
  const q = state.printQueue.find((x) => x.id === id);
  if (q) {
    q.done = !q.done;
    setLS(LS_KEYS.queue, state.printQueue);
    updateQueueUI();
  }
}

export function clearCompletedQueue() {
  state.printQueue = state.printQueue.filter((q) => !q.done);
  setLS(LS_KEYS.queue, state.printQueue);
  updateQueueUI();
  applyFilters();
}

export function updateQueueUI() {
  const total = state.printQueue.length;
  const doneCount = state.printQueue.filter((q) => q.done).length;
  const b1 = document.getElementById('queue-count-badge');
  const b2 = document.getElementById('mob-queue-badge');
  const pt = document.getElementById('queue-progress-text');
  const pb = document.getElementById('queue-progress-bar');
  if (b1) b1.textContent = String(total);
  if (b2) b2.textContent = String(total);
  if (pt) pt.textContent = `已完成 ${doneCount} / ${total} 件`;
  if (pb) pb.style.width = total > 0 ? `${Math.round((doneCount / total) * 100)}%` : '0%';

  const container = document.getElementById('queue-list-container');
  if (!container) return;

  if (total === 0) {
    container.innerHTML = `
      <div class="text-center py-12 px-4 space-y-2">
        <div class="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center bg-white border" style="border-color: var(--border-subtle); color: var(--text-muted);">
          <i data-lucide="bookmark" class="w-6 h-6"></i>
        </div>
        <p class="text-sm font-bold">清單目前是空的</p>
        <p class="text-xs" style="color: var(--text-muted);">在應援牆點擊「列印清單」收藏想印的票夾與小卡，去 7-11 時就能一次核對！</p>
      </div>`;
  } else {
    container.innerHTML = state.printQueue.map((q) => {
      const qId = escapeAttrJs(q.id);
      const qCode = escapeAttrJs(q.ibonCode || '');
      const qImg = safeUrl(q.imageUrl, SVG_VER1_GREEN);
      return `
        <div class="bg-white rounded-2xl p-3 border flex gap-3 items-start ${q.done ? 'opacity-65' : ''}" style="border-color: var(--border-subtle);">
          <input type="checkbox" ${q.done ? 'checked' : ''} onchange="toggleQueueDone('${qId}')" class="w-4 h-4 mt-1 rounded accent-[#128050] cursor-pointer" />
          <img src="${qImg}" alt="" class="w-14 h-14 rounded-xl object-cover shrink-0 bg-gray-100" />
          <div class="flex-1 min-w-0 space-y-1">
            <div class="text-xs font-bold truncate ${q.done ? 'line-through' : ''}" style="color: var(--secondary);">${escapeHtml(q.title)}</div>
            ${q.ibonCode ? `
              <div class="flex items-center justify-between gap-2 bg-[#128050]/10 px-2 py-1 rounded-lg">
                <span class="font-mono-code text-xs font-extrabold text-[#0D5C39] truncate">${escapeHtml(q.ibonCode)}</span>
                <button type="button" onclick="copyIbonCode('${qId}', '${qCode}')" class="text-[10px] font-bold text-white bg-[#128050] px-2 py-0.5 rounded">複製</button>
              </div>` : `<div class="text-[10px]" style="color: var(--text-muted);">原圖下載自印</div>`}
            <div class="flex flex-wrap gap-1">
              ${(q.settings || []).slice(0, 3).map((s) => `<span class="text-[9px] px-1.5 py-0.5 rounded bg-gray-100 text-gray-600">${escapeHtml(s)}</span>`).join('')}
            </div>
          </div>
          <button type="button" onclick="toggleQueue('${qId}')" class="text-gray-400 hover:text-red-500 p-1" title="移出清單">
            <i data-lucide="trash-2" class="w-4 h-4"></i>
          </button>
        </div>
      `;
    }).join('');
  }
  refreshIcons();
}

export function openQueueDrawer() {
  document.getElementById('queue-drawer-backdrop')?.classList.remove('hidden');
  document.getElementById('queue-drawer')?.classList.remove('translate-x-full');
  updateQueueUI();
}

export function closeQueueDrawer() {
  document.getElementById('queue-drawer-backdrop')?.classList.add('hidden');
  document.getElementById('queue-drawer')?.classList.add('translate-x-full');
}

// =========================================================================
// 詳情彈窗 + QR 燈箱 + PNG 備忘卡 + 返圖留言（work_comments）
// =========================================================================
export function openDetailModal(id) {
  const item = state.allItems.find((i) => i.id === id);
  if (!item) return;
  state.currentDetailItemId = id;
  const expired = isExpiredItem(item);
  const canDelete = !item.isSeed && (state.isAdmin || String(id).startsWith('local-'));
  const imgSrc = safeUrl(item.imageUrl, SVG_VER1_GREEN);
  const qrSrc = safeUrl(item.qrUrl, '');
  const safeId = escapeAttrJs(item.id);
  const safeCode = escapeAttrJs(item.ibonCode || '');
  const safeQrAttr = escapeAttrJs(qrSrc);
  const safeDownloadName = escapeHtml(String(item.fileName || item.title || 'iu-fanart').replace(/[\\/:*?"<>|]/g, '_'));

  const body = document.getElementById('detail-modal-body');
  if (!body) return;

  body.innerHTML = `
    <div class="grid md:grid-cols-12 gap-6 items-start">
      <div class="md:col-span-6 space-y-3">
        ${qrSrc ? `
          <div class="flex gap-2 p-1 rounded-xl theme-soft">
            <button type="button" onclick="switchModalMedia('preview')" id="mm-btn-preview" class="flex-1 py-1.5 rounded-lg text-xs font-bold bg-white shadow-sm">預覽圖</button>
            <button type="button" onclick="switchModalMedia('qr')" id="mm-btn-qr" class="flex-1 py-1.5 rounded-lg text-xs font-bold opacity-70">官方 QR Code</button>
          </div>` : ''}
        <div class="rounded-2xl overflow-hidden bg-gray-100 border" style="border-color: var(--border-subtle);">
          <img id="modal-media-preview" src="${imgSrc}" alt="${escapeHtml(item.title)}" class="w-full h-auto max-h-[420px] object-contain mx-auto" />
          ${qrSrc ? `
            <div id="modal-media-qr" class="hidden p-6 bg-white text-center space-y-3">
              <img src="${qrSrc}" alt="官方 ibon QR Code" onclick="openQrLightbox('${safeQrAttr}', '${safeCode}')" class="max-h-64 mx-auto cursor-zoom-in border rounded-xl p-2" />
              <p class="text-xs font-semibold text-[#128050]">點擊官方 QR Code 截圖可全螢幕放大掃描</p>
            </div>` : ''}
        </div>
        <div class="flex flex-wrap gap-2">
          <button type="button" onclick="downloadMemoCard('${safeId}')" class="flex-1 py-2.5 px-3 rounded-xl text-xs font-bold border inline-flex items-center justify-center gap-1.5 bg-white hover:bg-gray-50" style="border-color: var(--border-subtle); color: var(--secondary);">
            <i data-lucide="smartphone" class="w-4 h-4" style="color: var(--primary);"></i>下載 7-11 存圖備忘卡 (PNG)
          </button>
          ${item.allowDownload ? `
            <a href="${imgSrc}" download="${safeDownloadName}.png" class="py-2.5 px-4 rounded-xl text-xs font-bold btn-secondary inline-flex items-center gap-1.5">
              <i data-lucide="download" class="w-4 h-4"></i>下載原圖
            </a>` : ''}
        </div>
      </div>

      <div class="md:col-span-6 space-y-4">
        <div class="flex flex-wrap gap-1.5">
          ${item.pinned ? `<span class="pin-badge px-2.5 py-0.5 rounded-full text-xs font-bold">📌 置頂</span>` : ''}
          ${expired ? `<span class="expired-badge px-2.5 py-0.5 rounded-full text-xs font-bold">已標記失效／過期</span>` : ''}
          <span class="px-2.5 py-0.5 rounded-full text-xs font-bold" style="background-color: var(--primary-soft); color: var(--primary);">${escapeHtml(item.category)}</span>
          <span class="px-2.5 py-0.5 rounded-full text-xs font-semibold theme-soft">${escapeHtml(item.session || '高雄場')}</span>
          ${item.version ? `<span class="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-gray-100">${escapeHtml(item.version)}</span>` : ''}
          ${item.badgeNote ? `<span class="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800">${escapeHtml(item.badgeNote)}</span>` : ''}
        </div>

        <div>
          <h2 class="font-serif-tc text-xl sm:text-2xl font-bold leading-snug" style="color: var(--secondary);">${escapeHtml(item.title)}</h2>
          <p class="text-xs mt-1" style="color: var(--text-muted);">創作者：<strong>${escapeHtml(item.creator)}</strong> ${item.handle ? `(${escapeHtml(item.handle)})` : ''}</p>
        </div>

        ${item.shareMode === 'ibon' && item.ibonCode ? `
          <div class="rounded-2xl p-4 border-2 space-y-2" style="background-color: ${expired ? '#F3F4F6' : 'var(--ibon-soft)'}; border-color: ${expired ? '#9CA3AF' : 'var(--ibon-green)'};">
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs font-bold" style="color: ${expired ? '#4B5563' : '#128050'};">7-ELEVEN ibon 取件編號</span>
              <span class="text-[11px] font-bold text-white px-2 py-0.5 rounded-full" style="background-color: ${expired ? '#7C2D12' : '#128050'};">${expired ? '已失效/過期' : (item.expiryMode === 'unlimited' ? '無期限' : `期限 ${escapeHtml(item.expiryDate)}`)}</span>
            </div>
            <div class="font-mono-code text-2xl sm:text-3xl font-extrabold break-all ${expired ? 'line-through text-gray-500' : 'text-[#0D5C39]'}">${escapeHtml(item.ibonCode)}</div>
            ${item.fileName ? `<div class="text-[11px] text-gray-600">檔案資訊：${escapeHtml(item.fileName)}</div>` : ''}
            <button type="button" onclick="copyIbonCode('${safeId}', '${safeCode}')" class="w-full py-2.5 rounded-xl text-sm font-bold text-white hover:opacity-95 transition" style="background-color: ${expired ? '#6B7280' : '#128050'};">
              一鍵複製取件編號
            </button>
          </div>` : ''}

        <div class="rounded-2xl p-4 bg-amber-50 border border-amber-200 space-y-2">
          <div class="text-xs font-bold text-amber-900 flex items-center gap-1.5">
            <i data-lucide="alert-circle" class="w-4 h-4"></i>重要！建議列印設定
          </div>
          <div class="flex flex-wrap gap-1.5">
            ${(item.settings || []).map((s) => `<span class="px-2.5 py-1 rounded-lg bg-white border border-amber-200 text-xs font-bold text-amber-900">${escapeHtml(s)}</span>`).join('')}
          </div>
          <p class="text-xs leading-relaxed text-amber-950/85 whitespace-pre-line pt-1">${escapeHtml(item.notes || '')}</p>
        </div>

        <div class="flex flex-wrap items-center gap-3 text-xs">
          ${!item.isSeed ? `
            <button type="button" onclick="openReportModal('work', '${safeId}', '${escapeAttrJs(item.title)}')" class="font-semibold text-amber-700 hover:underline inline-flex items-center gap-1">
              <i data-lucide="flag" class="w-3.5 h-3.5"></i>回報編號失效 / 檢舉
            </button>` : ''}
          ${canDelete ? `
            <button type="button" onclick="confirmDeleteWork('${safeId}')" class="font-bold text-red-600 hover:underline inline-flex items-center gap-1">
              <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>${state.isAdmin ? '站長刪除作品' : '刪除本機作品'}
            </button>` : ''}
        </div>

        <div class="pt-4 border-t space-y-3" style="border-color: var(--border-subtle);">
          <h4 class="font-serif-tc font-bold text-sm" style="color: var(--secondary);">返圖／感謝留言區</h4>
          <div id="modal-comments-list" class="space-y-2 max-h-48 overflow-y-auto pr-1">
            <p class="text-xs" style="color: var(--text-muted);">載入留言中...</p>
          </div>
          <form onsubmit="submitComment(event, '${safeId}')" class="flex gap-2">
            <input id="comment-input" type="text" required maxlength="300" placeholder="${isUploadsBlocked() ? '目前暫停新增留言' : '謝謝太太！已去印出來超有質感 💛'}" ${isUploadsBlocked() ? 'disabled' : ''} class="flex-1 px-3 py-2 rounded-xl text-xs border outline-none disabled:opacity-60" style="background-color: var(--bg-paper); border-color: var(--border-subtle);" />
            <button type="submit" ${isUploadsBlocked() ? 'disabled' : ''} class="btn-primary px-4 py-2 rounded-xl text-xs font-bold shrink-0 disabled:opacity-50">送出</button>
          </form>
        </div>
      </div>
    </div>
  `;

  document.getElementById('detail-modal')?.classList.remove('hidden');
  refreshIcons();
  loadComments(id);
}

export function closeDetailModal() {
  if (unsubWorkComments) {
    unsubWorkComments();
    unsubWorkComments = null;
  }
  document.getElementById('detail-modal')?.classList.add('hidden');
  state.currentDetailItemId = null;
}

export function switchModalMedia(mode) {
  const p = document.getElementById('modal-media-preview');
  const q = document.getElementById('modal-media-qr');
  const bp = document.getElementById('mm-btn-preview');
  const bq = document.getElementById('mm-btn-qr');
  if (!p || !q || !bp || !bq) return;
  if (mode === 'qr') {
    p.classList.add('hidden'); q.classList.remove('hidden');
    bq.classList.add('bg-white', 'shadow-sm'); bq.classList.remove('opacity-70');
    bp.classList.remove('bg-white', 'shadow-sm'); bp.classList.add('opacity-70');
  } else {
    q.classList.add('hidden'); p.classList.remove('hidden');
    bp.classList.add('bg-white', 'shadow-sm'); bp.classList.remove('opacity-70');
    bq.classList.remove('bg-white', 'shadow-sm'); bq.classList.add('opacity-70');
  }
}

export function openQrLightbox(url, code) {
  const img = document.getElementById('qr-lightbox-img');
  const cd = document.getElementById('qr-lightbox-code');
  if (img) img.src = safeUrl(url, '');
  if (cd) cd.textContent = code || '';
  document.getElementById('qr-lightbox')?.classList.remove('hidden');
}

export function closeQrLightbox() {
  document.getElementById('qr-lightbox')?.classList.add('hidden');
}

// Canvas 生成 7-11 存圖備忘卡 PNG（不含任何偽造條碼）
export function downloadMemoCard(id) {
  const item = state.allItems.find((i) => i.id === id);
  if (!item) return;

  const canvas = document.createElement('canvas');
  canvas.width = 720;
  canvas.height = 1080;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#FAF6F0';
  ctx.fillRect(0, 0, 720, 1080);

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.roundRect(40, 40, 640, 1000, 36);
  ctx.fill();
  ctx.strokeStyle = '#E5DDD0';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = '#C35E2C';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('2027 IU WORLD TOUR CONCERT', 360, 105);

  ctx.fillStyle = '#1E3526';
  ctx.font = 'bold 34px serif';
  ctx.fillText('〈A Known Person〉高雄場', 360, 152);

  ctx.fillStyle = '#2D2620';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText(String(item.title || '').slice(0, 26), 360, 640);

  ctx.fillStyle = '#6C5F54';
  ctx.font = '18px sans-serif';
  ctx.fillText(`創作者：${item.creator || 'UAENA'}`, 360, 678);

  ctx.fillStyle = 'rgba(18, 128, 80, 0.1)';
  ctx.beginPath();
  ctx.roundRect(85, 718, 550, 130, 24);
  ctx.fill();
  ctx.strokeStyle = '#128050';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = '#128050';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('7-ELEVEN ibon 取件編號', 360, 758);

  ctx.fillStyle = '#0D5C39';
  ctx.font = 'bold 44px monospace';
  ctx.fillText(item.ibonCode || '請下載原圖自印', 360, 818);

  ctx.fillStyle = '#2D2620';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(`列印設定：${(item.settings || []).join(' / ').slice(0, 32)}`, 360, 910);

  ctx.fillStyle = '#6C5F54';
  ctx.font = '16px sans-serif';
  ctx.fillText('2027.02.13 – 02.14 高雄國家體育場 · 應援 ibon 共享站', 360, 990);

  const exportPng = () => {
    try {
      const link = document.createElement('a');
      link.download = `IU2027_ibon備忘卡_${item.ibonCode || 'card'}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
      showToast('已下載 7-11 存圖備忘卡 PNG！', 'success');
    } catch {
      showToast('圖片因跨網域限制無法匯出預覽，請改用螢幕截圖保存', 'error');
    }
  };

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(90, 185, 540, 405, 24);
    ctx.clip();
    ctx.drawImage(img, 90, 185, 540, 405);
    ctx.restore();
    exportPng();
  };
  img.onerror = () => exportPng();
  img.src = safeUrl(item.imageUrl, SVG_VER1_GREEN);
}

function loadComments(workId) {
  if (unsubWorkComments) {
    unsubWorkComments();
    unsubWorkComments = null;
  }
  const listEl = document.getElementById('modal-comments-list');
  if (!listEl) return;

  if (state.firebaseReady && !String(workId).startsWith('seed-') && !String(workId).startsWith('local-')) {
    unsubWorkComments = listenWorkComments(workId, (items) => {
      renderComments(items);
    });
  } else {
    const all = getLS(LS_KEYS.fallbackComments, {});
    renderComments(all[workId] || []);
  }
}

function renderComments(comments) {
  const list = document.getElementById('modal-comments-list');
  if (!list) return;
  if (!comments.length) {
    list.innerHTML = `<p class="text-xs py-2" style="color: var(--text-muted);">還沒有留言，快來留下一句感謝給創作者吧！</p>`;
    return;
  }
  list.innerHTML = comments.map((c) => `
    <div class="rounded-xl px-3 py-2 theme-soft text-xs space-y-0.5">
      <div class="flex items-center justify-between gap-2">
        <span class="font-bold" style="color: var(--secondary);">${escapeHtml(c.author || 'UAENA')}</span>
        <span class="text-[10px]" style="color: var(--text-muted);">${formatRelativeTime(c.createdAtMs)}</span>
      </div>
      <div class="whitespace-pre-line" style="color: var(--text-main);">${escapeHtml(c.text)}</div>
    </div>
  `).join('');
}

export async function submitComment(e, workId) {
  e.preventDefault();
  if (isUploadsBlocked()) {
    showToast('站長目前已暫停新增留言，請稍後再試', 'error');
    return;
  }
  const cd = checkCooldown('work_comment', SITE_OPTIONS.COOLDOWN_COMMENT_SEC);
  if (!cd.allowed) {
    showToast(`留言太快囉，請等待 ${cd.remaining} 秒後再送出`);
    return;
  }
  const input = document.getElementById('comment-input');
  const text = (input?.value || '').trim();
  if (!text) return;

  const isCloudWork = state.firebaseReady && !String(workId).startsWith('seed-') && !String(workId).startsWith('local-');
  const payload = { author: 'UAENA', text, createdAtMs: Date.now() };

  try {
    if (isCloudWork) {
      await createWorkCommentDoc({ workId, author: 'UAENA', text });
      try {
        await adjustDocCounter('works', workId, 'commentsCount', 1);
      } catch {}
      recordCooldown('work_comment');
      if (input) input.value = '';
      showToast('感謝留言已送出！', 'success');
    } else {
      const all = getLS(LS_KEYS.fallbackComments, {});
      all[workId] = [payload, ...(all[workId] || [])];
      setLS(LS_KEYS.fallbackComments, all);
      recordCooldown('work_comment');
      if (input) input.value = '';
      renderComments(all[workId]);
      showToast('已送出留言（本機／示範模式）', 'success');
    }
  } catch (err) {
    console.error(err);
    showToast('留言送出失敗，請確認是否已暫停開放或稍後再試', 'error');
  }
}

export function confirmDeleteWork(id) {
  openConfirmModal({
    title: '確定要刪除這件作品嗎？',
    message: '刪除後將一併移除底下的返圖留言，且無法復原。',
    confirmText: '確認刪除',
    onConfirm: async () => {
      try {
        if (state.firebaseReady && !String(id).startsWith('local-')) {
          await adminDeleteWorkCascade(id);
        } else {
          const next = getLS(LS_KEYS.fallbackItems, []).filter((x) => x.id !== id);
          setLS(LS_KEYS.fallbackItems, next);
          state.remoteItems = next;
          mergeAndRender();
        }
        closeDetailModal();
        showToast('已刪除作品');
      } catch (err) {
        console.error(err);
        showToast('刪除失敗（僅站長可刪除雲端作品）', 'error');
      }
    }
  });
}

// 綁定至 window（支援 HTML inline event）
window.renderCategoryPills = renderCategoryPills;
window.applyFilters = applyFilters;
window.resetFilters = resetFilters;
window.scrollToWall = scrollToWall;
window.copyIbonCode = copyIbonCode;
window.toggleLike = toggleLike;
window.toggleQueue = toggleQueue;
window.toggleQueueDone = toggleQueueDone;
window.clearCompletedQueue = clearCompletedQueue;
window.openQueueDrawer = openQueueDrawer;
window.closeQueueDrawer = closeQueueDrawer;
window.openDetailModal = openDetailModal;
window.closeDetailModal = closeDetailModal;
window.switchModalMedia = switchModalMedia;
window.openQrLightbox = openQrLightbox;
window.closeQrLightbox = closeQrLightbox;
window.downloadMemoCard = downloadMemoCard;
window.submitComment = submitComment;
window.confirmDeleteWork = confirmDeleteWork;
