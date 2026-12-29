// =========================================================================
// UAENA 討論區（Dcard 風格三欄、看板篩選、文章彈窗、B1/B2 留言、發文彈窗、燈箱）
// 完全對齊頂層集合：posts, post_comments
// =========================================================================
import {
  FORUM_BOARDS,
  HOT_TAGS,
  SEED_FORUM_POSTS,
  SEED_FORUM_COMMENTS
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
  formatRelativeTime,
  getPostCommentCount,
  showToast,
  compressImage,
  isUploadsBlocked,
  checkCooldown,
  recordCooldown,
  openConfirmModal
} from './state.js';
import {
  adjustDocCounter,
  listenPostComments,
  createPostDoc,
  createPostCommentDoc,
  uploadImageIfEnabled,
  adminDeletePostCascade
} from './firebase.js';

let composeTags = [];
let composeImageBase64 = '';
let unsubPostComments = null;
const viewedPostIds = new Set();

export function refreshForumAll() {
  const showSeeds = state.siteConfig?.showSeedPosts !== false;
  state.forumAllPosts = showSeeds ? [...state.forumRemotePosts, ...SEED_FORUM_POSTS] : [...state.forumRemotePosts];
  if (state.currentTab === 'forum') {
    renderForumBoards();
    renderForumFeed();
  }
}

export function renderForumBoards() {
  const counts = {
    all: state.forumAllPosts.length,
    saved: state.forumAllPosts.filter((p) => state.forumSavedPosts.has(p.id)).length
  };
  state.forumAllPosts.forEach((p) => {
    counts[p.board] = (counts[p.board] || 0) + 1;
  });

  const desk = document.getElementById('forum-desktop-boards');
  if (desk) {
    desk.innerHTML = FORUM_BOARDS.map((b) => {
      const active = state.forumBoard === b.id && !state.forumTag;
      return `
        <button type="button" onclick="setForumBoard('${escapeAttrJs(b.id)}')" class="w-full px-3 py-2 rounded-xl flex items-center justify-between transition ${active ? 'board-item-active' : 'hover:bg-black/5'}" style="${active ? '' : 'color: var(--text-main);'}">
          <span class="flex items-center gap-2.5 truncate">
            <i data-lucide="${escapeHtml(b.icon)}" class="w-4 h-4 shrink-0" style="color: ${active ? 'var(--primary)' : b.color};"></i>
            <span class="truncate">${escapeHtml(b.name)}</span>
          </span>
          <span class="text-[11px] font-mono-code opacity-70">${counts[b.id] || 0}</span>
        </button>
      `;
    }).join('');
  }

  const mob = document.getElementById('forum-mobile-boards');
  if (mob) {
    mob.innerHTML = FORUM_BOARDS.map((b) => {
      const active = state.forumBoard === b.id && !state.forumTag;
      return `
        <button type="button" onclick="setForumBoard('${escapeAttrJs(b.id)}')" class="shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold border transition ${active ? 'pill-active' : 'bg-white'}" style="${active ? '' : 'border-color: var(--border-subtle); color: var(--text-main);'}">
          ${escapeHtml(b.name)}
        </button>
      `;
    }).join('');
  }

  const tagsWrap = document.getElementById('forum-hot-tags');
  if (tagsWrap) {
    tagsWrap.innerHTML = HOT_TAGS.map((t) => {
      const active = state.forumTag === t;
      return `
        <button type="button" onclick="setForumTag('${escapeAttrJs(t)}')" class="px-2.5 py-1 rounded-full text-[11px] font-semibold border transition ${active ? 'pill-active' : 'hover:opacity-80'}" style="${active ? '' : 'background-color: var(--bg-paper); border-color: var(--border-subtle); color: var(--secondary);'}">
          #${escapeHtml(t)}
        </button>
      `;
    }).join('');
  }
  refreshIcons();
}

export function setForumBoard(boardId) {
  state.forumBoard = boardId;
  state.forumTag = '';
  renderForumBoards();
  renderForumFeed();
}

export function setForumTag(tag) {
  state.forumTag = state.forumTag === tag ? '' : tag;
  renderForumBoards();
  renderForumFeed();
}

export function setForumSort(sort) {
  state.forumSort = sort;
  const hotBtn = document.getElementById('forum-sort-hot');
  const latestBtn = document.getElementById('forum-sort-latest');
  if (hotBtn && latestBtn) {
    if (sort === 'hot') {
      hotBtn.classList.add('forum-tab-active');
      hotBtn.style.color = '';
      latestBtn.classList.remove('forum-tab-active');
      latestBtn.style.color = 'var(--text-muted)';
    } else {
      latestBtn.classList.add('forum-tab-active');
      latestBtn.style.color = '';
      hotBtn.classList.remove('forum-tab-active');
      hotBtn.style.color = 'var(--text-muted)';
    }
  }
  renderForumFeed();
}

export function resetForumFilters() {
  state.forumBoard = 'all';
  state.forumTag = '';
  const si = document.getElementById('forum-search-input');
  if (si) si.value = '';
  renderForumBoards();
  renderForumFeed();
}

export function renderForumFeed() {
  const q = (document.getElementById('forum-search-input')?.value || '').trim().toLowerCase();
  let list = state.forumAllPosts.filter((p) => {
    if (state.forumBoard === 'saved' && !state.forumSavedPosts.has(p.id)) return false;
    if (state.forumBoard !== 'all' && state.forumBoard !== 'saved' && p.board !== state.forumBoard) return false;
    if (state.forumTag && !(p.tags || []).includes(state.forumTag)) return false;
    if (q) {
      const hay = [p.title, p.content, p.authorName, p.board, ...(p.tags || [])].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  // 置頂文章永遠排在最前面
  list.sort((a, b) => {
    const pinDiff = (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0);
    if (pinDiff !== 0) return pinDiff;
    if (state.forumSort === 'hot') {
      const scoreB = (b.likes || 0) + getPostCommentCount(b) * 2;
      const scoreA = (a.likes || 0) + getPostCommentCount(a) * 2;
      return scoreB - scoreA;
    }
    return (b.createdAtMs || 0) - (a.createdAtMs || 0);
  });

  const clearBtn = document.getElementById('forum-clear-filter-btn');
  const filterBar = document.getElementById('forum-active-filter-bar');
  const hasFilter = state.forumBoard !== 'all' || Boolean(state.forumTag) || Boolean(q);
  if (clearBtn) clearBtn.classList.toggle('hidden', !hasFilter);
  if (filterBar) {
    if (hasFilter) {
      filterBar.classList.remove('hidden');
      filterBar.innerHTML = `
        <span>篩選中：</span>
        ${state.forumBoard !== 'all' ? `<span class="px-2 py-0.5 rounded-full bg-white border font-semibold" style="border-color: var(--border-subtle);">${state.forumBoard === 'saved' ? '我的收藏' : escapeHtml(state.forumBoard)}</span>` : ''}
        ${state.forumTag ? `<span class="px-2 py-0.5 rounded-full font-semibold" style="background-color: var(--primary-soft); color: var(--primary);">#${escapeHtml(state.forumTag)}</span>` : ''}
        <span class="ml-auto">共 ${list.length} 篇</span>
      `;
    } else {
      filterBar.classList.add('hidden');
    }
  }

  const container = document.getElementById('forum-post-list');
  const empty = document.getElementById('forum-empty-state');
  if (!container || !empty) return;

  if (list.length === 0) {
    container.innerHTML = '';
    container.classList.add('hidden');
    empty.classList.remove('hidden');
  } else {
    container.classList.remove('hidden');
    empty.classList.add('hidden');
    container.innerHTML = list.map((p) => {
      const liked = state.forumLikedPosts.has(p.id);
      const saved = state.forumSavedPosts.has(p.id);
      const avatarBg = p.isAnonymous ? 'var(--secondary)' : 'var(--primary)';
      const avatarTxt = String(p.authorName || 'U').slice(0, 1).toUpperCase();
      const safeId = escapeAttrJs(p.id);
      const thumb = safeUrl(p.imageUrl, '');
      const cCount = getPostCommentCount(p);

      return `
        <article onclick="openPostModal('${safeId}')" class="p-4 sm:p-5 bg-white hover:bg-[#FAF6F0]/60 transition cursor-pointer">
          <div class="flex items-center justify-between gap-2 mb-2">
            <div class="flex items-center gap-2 min-w-0 text-xs">
              <div class="w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold text-white shrink-0" style="background-color: ${avatarBg};">${escapeHtml(avatarTxt)}</div>
              <span class="font-semibold truncate" style="color: var(--text-main);">${escapeHtml(p.authorName || '匿名 UAENA')}</span>
              ${p.session ? `<span class="px-1.5 py-0.5 rounded text-[10px] font-semibold shrink-0" style="background-color: var(--bg-soft); color: var(--secondary);">${escapeHtml(p.session)}</span>` : ''}
              <span class="opacity-40">·</span>
              <span class="truncate" style="color: var(--text-muted);">${escapeHtml(p.board)}</span>
            </div>
            <span class="text-[11px] shrink-0" style="color: var(--text-muted);">${formatRelativeTime(p.createdAtMs)}</span>
          </div>

          <div class="flex gap-3 sm:gap-4 items-start">
            <div class="flex-1 min-w-0 space-y-1">
              <h3 class="font-bold text-[15px] sm:text-base leading-snug" style="color: var(--secondary);">
                ${p.pinned ? `<span class="pin-badge inline-block px-1.5 py-0.2 rounded text-[10px] font-bold mr-1 align-middle">置頂</span>` : ''}${escapeHtml(p.title)}
              </h3>
              <p class="text-xs sm:text-sm line-clamp-2 leading-relaxed" style="color: var(--text-muted);">${escapeHtml(String(p.content || '').replace(/\n+/g, ' '))}</p>
            </div>
            ${thumb ? `<img src="${thumb}" alt="附圖縮圖" class="w-16 h-16 sm:w-20 sm:h-20 rounded-xl object-cover shrink-0 border" style="border-color: var(--border-subtle);" loading="lazy" />` : ''}
          </div>

          <div class="mt-3 flex items-center justify-between gap-2 text-xs">
            <div class="flex items-center gap-3.5">
              <button type="button" onclick="event.stopPropagation(); toggleForumPostLike('${safeId}')" class="inline-flex items-center gap-1 font-semibold transition ${liked ? 'text-rose-500' : ''}" style="${liked ? '' : 'color: var(--text-muted);'}">
                <i data-lucide="heart" class="w-4 h-4 ${liked ? 'fill-rose-500' : ''}"></i>
                <span>${p.likes || 0}</span>
              </button>
              <span class="inline-flex items-center gap-1" style="color: var(--text-muted);">
                <i data-lucide="message-circle" class="w-4 h-4"></i>
                <span>${cCount}</span>
              </span>
              <button type="button" onclick="event.stopPropagation(); toggleForumPostSave('${safeId}')" class="inline-flex items-center gap-1 transition" style="${saved ? 'color: var(--primary);' : 'color: var(--text-muted);'}" title="收藏文章">
                <i data-lucide="bookmark" class="w-4 h-4 ${saved ? 'fill-current' : ''}"></i>
              </button>
            </div>
            <div class="flex items-center gap-1 overflow-hidden">
              ${(p.tags || []).slice(0, 2).map((t) => `
                <button type="button" onclick="event.stopPropagation(); setForumTag('${escapeAttrJs(t)}')" class="px-2 py-0.5 rounded-full text-[10px] font-semibold hover:opacity-80 truncate" style="background-color: var(--primary-soft); color: var(--primary);">#${escapeHtml(t)}</button>
              `).join('')}
            </div>
          </div>
        </article>
      `;
    }).join('');
  }
  refreshIcons();
}

export async function toggleForumPostLike(postId) {
  const p = state.forumAllPosts.find((x) => x.id === postId);
  if (!p) return;
  const already = state.forumLikedPosts.has(postId);
  if (already) {
    state.forumLikedPosts.delete(postId);
    p.likes = Math.max(0, (p.likes || 0) - 1);
  } else {
    state.forumLikedPosts.add(postId);
    p.likes = (p.likes || 0) + 1;
  }
  setLS(LS_KEYS.forumLikedPosts, [...state.forumLikedPosts]);
  renderForumFeed();
  if (state.currentPostId === postId) renderPostModalContent(p);

  if (state.firebaseReady && !p.isSeed && !String(postId).startsWith('fp-local-')) {
    try {
      await adjustDocCounter('posts', postId, 'likes', already ? -1 : 1);
    } catch (err) {
      console.warn('post like skipped:', err);
    }
  }
}

export function toggleForumPostSave(postId) {
  if (state.forumSavedPosts.has(postId)) {
    state.forumSavedPosts.delete(postId);
    showToast('已取消收藏文章');
  } else {
    state.forumSavedPosts.add(postId);
    showToast('已加入「我的收藏」', 'success');
  }
  setLS(LS_KEYS.forumSavedPosts, [...state.forumSavedPosts]);
  renderForumBoards();
  renderForumFeed();
  if (state.currentPostId === postId) {
    const p = state.forumAllPosts.find((x) => x.id === postId);
    if (p) renderPostModalContent(p);
  }
}

export function openPostModal(postId) {
  const p = state.forumAllPosts.find((x) => x.id === postId);
  if (!p) return false;
  state.currentPostId = postId;
  state.forumCommentSort = 'hot';

  const savedNick = getLS(LS_KEYS.forumUserNick, '');
  const cmNick = document.getElementById('cm-nickname');
  if (cmNick && savedNick) cmNick.value = savedNick;

  const hb = document.getElementById('pm-header-board');
  if (hb) hb.textContent = p.board;
  document.getElementById('post-detail-modal')?.classList.remove('hidden');

  renderPostModalContent(p);
  loadForumComments(postId);

  // 雲端文章每次瀏覽計數 +1（單次工作階段不重複灌水）
  if (state.firebaseReady && !p.isSeed && !String(postId).startsWith('fp-local-') && !viewedPostIds.has(postId)) {
    viewedPostIds.add(postId);
    adjustDocCounter('posts', postId, 'views', 1).catch(() => {});
  }
  return true;
}

export function closePostModal() {
  if (unsubPostComments) {
    unsubPostComments();
    unsubPostComments = null;
  }
  document.getElementById('post-detail-modal')?.classList.add('hidden');
  state.currentPostId = null;
}

export async function shareCurrentPost() {
  if (!state.currentPostId) return;
  const url = `${window.location.origin}${window.location.pathname}#post=${encodeURIComponent(state.currentPostId)}`;
  await copyText(url);
  showToast('已複製討論串分享連結！', 'success');
}

function renderPostModalContent(p) {
  const body = document.getElementById('pm-scroll-body');
  if (!body) return;
  const liked = state.forumLikedPosts.has(p.id);
  const saved = state.forumSavedPosts.has(p.id);
  const canDelete = !p.isSeed && (state.isAdmin || String(p.id).startsWith('fp-local-'));
  const avatarBg = p.isAnonymous ? 'var(--secondary)' : 'var(--primary)';
  const safeId = escapeAttrJs(p.id);
  const imgSrc = safeUrl(p.imageUrl, '');
  const cCount = Math.max(getPostCommentCount(p), state.currentPostComments.length);

  body.innerHTML = `
    <div class="space-y-4">
      <div class="flex items-center justify-between gap-2">
        <div class="flex items-center gap-2.5">
          <div class="w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold text-white" style="background-color: ${avatarBg};">
            ${escapeHtml(String(p.authorName || 'U').slice(0, 1).toUpperCase())}
          </div>
          <div>
            <div class="flex items-center gap-1.5 text-sm font-bold flex-wrap" style="color: var(--secondary);">
              <span>${escapeHtml(p.authorName || '匿名 UAENA')}</span>
              ${p.pinned ? `<span class="pin-badge px-1.5 py-0.2 rounded text-[10px] font-bold">置頂</span>` : ''}
              ${p.session ? `<span class="px-1.5 py-0.5 rounded text-[10px] font-semibold" style="background-color: var(--bg-soft); color: var(--secondary);">${escapeHtml(p.session)}</span>` : ''}
            </div>
            <div class="text-xs" style="color: var(--text-muted);">${escapeHtml(p.board)} · ${formatRelativeTime(p.createdAtMs)}</div>
          </div>
        </div>
        <div class="flex items-center gap-2.5 text-xs shrink-0">
          ${!p.isSeed ? `
            <button type="button" onclick="openReportModal('post', '${safeId}', '${escapeAttrJs(p.title)}')" class="font-semibold text-amber-700 hover:underline inline-flex items-center gap-1">
              <i data-lucide="flag" class="w-3.5 h-3.5"></i>檢舉
            </button>` : ''}
          ${canDelete ? `
            <button type="button" onclick="openConfirmDelete('${safeId}')" class="font-semibold text-red-600 hover:underline inline-flex items-center gap-1">
              <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>刪除
            </button>` : ''}
        </div>
      </div>

      <h2 class="font-serif-tc text-xl sm:text-2xl font-bold leading-snug" style="color: var(--secondary);">${escapeHtml(p.title)}</h2>
      <div class="text-sm sm:text-[15px] leading-relaxed whitespace-pre-line" style="color: var(--text-main);">${escapeHtml(p.content)}</div>

      ${imgSrc ? `
        <div class="rounded-2xl overflow-hidden border bg-gray-50" style="border-color: var(--border-subtle);">
          <img src="${imgSrc}" alt="文章附圖" onclick="openForumImgLightbox('${escapeAttrJs(imgSrc)}')" class="w-full max-h-[420px] object-contain mx-auto cursor-zoom-in" />
        </div>` : ''}

      ${(p.tags || []).length ? `
        <div class="flex flex-wrap gap-1.5 pt-1">
          ${p.tags.map((t) => `<button type="button" onclick="closePostModal(); setForumTag('${escapeAttrJs(t)}')" class="px-3 py-1 rounded-full text-xs font-semibold hover:opacity-80" style="background-color: var(--primary-soft); color: var(--primary);">#${escapeHtml(t)}</button>`).join('')}
        </div>` : ''}

      <div class="py-3 border-y flex items-center justify-between" style="border-color: var(--border-subtle);">
        <div class="flex items-center gap-4">
          <button type="button" onclick="toggleForumPostLike('${safeId}')" class="inline-flex items-center gap-1.5 text-sm font-bold ${liked ? 'text-rose-500' : ''}" style="${liked ? '' : 'color: var(--text-muted);'}">
            <i data-lucide="heart" class="w-5 h-5 ${liked ? 'fill-rose-500' : ''}"></i>
            <span>${p.likes || 0}</span>
          </button>
          <span class="inline-flex items-center gap-1.5 text-sm font-semibold" style="color: var(--text-muted);">
            <i data-lucide="message-circle" class="w-5 h-5"></i>
            <span id="pm-comment-count">${cCount}</span>
          </span>
        </div>
        <button type="button" onclick="toggleForumPostSave('${safeId}')" class="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full border transition" style="${saved ? 'background-color: var(--primary-soft); border-color: var(--primary); color: var(--primary);' : 'border-color: var(--border-subtle); color: var(--text-muted);'}">
          <i data-lucide="bookmark" class="w-4 h-4 ${saved ? 'fill-current' : ''}"></i>
          <span>${saved ? '已收藏' : '收藏'}</span>
        </button>
      </div>

      <div class="flex items-center justify-between">
        <h3 class="font-serif-tc font-bold text-sm" style="color: var(--secondary);">全部留言</h3>
        <div class="flex items-center gap-1 text-xs">
          <button type="button" onclick="setForumCommentSort('hot')" class="px-2.5 py-1 rounded-full ${state.forumCommentSort === 'hot' ? 'pill-active font-bold' : 'theme-soft'}">熱門留言</button>
          <button type="button" onclick="setForumCommentSort('old')" class="px-2.5 py-1 rounded-full ${state.forumCommentSort === 'old' ? 'pill-active font-bold' : 'theme-soft'}">由舊到新</button>
          <button type="button" onclick="setForumCommentSort('new')" class="px-2.5 py-1 rounded-full ${state.forumCommentSort === 'new' ? 'pill-active font-bold' : 'theme-soft'}">由新到舊</button>
        </div>
      </div>

      <div id="pm-comments-list" class="divide-y" style="border-color: var(--border-subtle);"></div>
    </div>
  `;
  renderForumComments();
  refreshIcons();
}

export function setForumCommentSort(sort) {
  state.forumCommentSort = sort;
  const p = state.forumAllPosts.find((x) => x.id === state.currentPostId);
  if (p) renderPostModalContent(p);
}

function loadForumComments(postId) {
  if (unsubPostComments) {
    unsubPostComments();
    unsubPostComments = null;
  }
  const seed = SEED_FORUM_COMMENTS[postId] || [];
  if (state.firebaseReady && !String(postId).startsWith('fp-seed-') && !String(postId).startsWith('fp-local-')) {
    unsubPostComments = listenPostComments(postId, (items) => {
      state.currentPostComments = items;
      renderForumComments();
    });
  } else {
    const allLocal = getLS(LS_KEYS.forumFallbackComments, {});
    state.currentPostComments = [...seed, ...(allLocal[postId] || [])];
    renderForumComments();
  }
}

function renderForumComments(highlightFloor = null) {
  const wrap = document.getElementById('pm-comments-list');
  if (!wrap) return;
  const countEl = document.getElementById('pm-comment-count');
  if (countEl) countEl.textContent = String(state.currentPostComments.length);

  if (state.currentPostComments.length === 0) {
    wrap.innerHTML = `<p class="text-xs py-6 text-center" style="color: var(--text-muted);">目前還沒有留言，快來搶頭香成為 B1 吧！</p>`;
    return;
  }

  const maxLikes = Math.max(...state.currentPostComments.map((c) => c.likes || 0));
  const sorted = [...state.currentPostComments];
  if (state.forumCommentSort === 'hot') sorted.sort((a, b) => (b.likes || 0) - (a.likes || 0));
  else if (state.forumCommentSort === 'new') sorted.sort((a, b) => (b.floor || 0) - (a.floor || 0));
  else sorted.sort((a, b) => (a.floor || 0) - (b.floor || 0));

  wrap.innerHTML = sorted.map((c) => {
    const liked = state.forumLikedComments.has(c.id);
    const isHot = maxLikes >= 15 && (c.likes || 0) === maxLikes;
    const fl = highlightFloor === c.floor ? 'floor-highlight' : '';
    const cId = escapeAttrJs(c.id);
    return `
      <div id="comment-floor-${c.floor}" class="py-3.5 space-y-1.5 ${fl}">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-1.5 flex-wrap text-xs">
            <span class="font-bold" style="color: var(--secondary);">${escapeHtml(c.authorName || '匿名 UAENA')}</span>
            ${c.isOp ? `<span class="op-badge px-1.5 py-0.5 rounded text-[10px] font-bold">原PO</span>` : ''}
            ${isHot ? `<span class="hot-badge px-1.5 py-0.5 rounded text-[10px] font-bold">熱門</span>` : ''}
            ${c.session ? `<span class="px-1.5 py-0.5 rounded text-[10px]" style="background-color: var(--bg-soft); color: var(--text-muted);">${escapeHtml(c.session)}</span>` : ''}
          </div>
          <button type="button" onclick="toggleCommentLike('${cId}')" class="inline-flex items-center gap-1 text-xs ${liked ? 'text-rose-500 font-bold' : ''}" style="${liked ? '' : 'color: var(--text-muted);'}">
            <i data-lucide="heart" class="w-3.5 h-3.5 ${liked ? 'fill-rose-500' : ''}"></i>
            <span>${c.likes || 0}</span>
          </button>
        </div>
        <p class="text-sm leading-relaxed whitespace-pre-line" style="color: var(--text-main);">${escapeHtml(c.text)}</p>
        <div class="flex items-center gap-3 text-[11px]" style="color: var(--text-muted);">
          <span class="font-mono-code font-bold" style="color: var(--primary);">B${escapeHtml(c.floor)}</span>
          <span>${formatRelativeTime(c.createdAtMs)}</span>
          <button type="button" onclick="replyToFloor(${Number(c.floor || 1)})" class="font-semibold hover:underline" style="color: var(--secondary);">回覆</button>
        </div>
      </div>
    `;
  }).join('');
  refreshIcons();
}

export function toggleCommentIdentity() {
  const isAnon = Boolean(document.getElementById('cm-anon-toggle')?.checked);
  document.getElementById('cm-nickname')?.classList.toggle('hidden', isAnon);
}

export function replyToFloor(floor) {
  const ta = document.getElementById('cm-text');
  if (!ta) return;
  const prefix = `B${floor} `;
  if (!ta.value.startsWith(prefix)) ta.value = prefix + ta.value;
  ta.focus();
}

export async function toggleCommentLike(commentId) {
  const c = state.currentPostComments.find((x) => x.id === commentId);
  if (!c) return;
  const already = state.forumLikedComments.has(commentId);
  if (already) {
    state.forumLikedComments.delete(commentId);
    c.likes = Math.max(0, (c.likes || 0) - 1);
  } else {
    state.forumLikedComments.add(commentId);
    c.likes = (c.likes || 0) + 1;
  }
  setLS(LS_KEYS.forumLikedComments, [...state.forumLikedComments]);
  renderForumComments();

  if (state.firebaseReady && state.currentPostId && !String(state.currentPostId).startsWith('fp-seed-') && !String(commentId).startsWith('fc-')) {
    try {
      await adjustDocCounter('post_comments', commentId, 'likes', already ? -1 : 1);
    } catch (err) {
      console.warn('comment like skipped:', err);
    }
  }
}

export async function submitForumComment(e) {
  e.preventDefault();
  if (!state.currentPostId) return;
  if (isUploadsBlocked()) {
    showToast('站長目前已暫停新增留言，請稍後再試', 'error');
    return;
  }
  const cd = checkCooldown('post_comment', SITE_OPTIONS.COOLDOWN_COMMENT_SEC);
  if (!cd.allowed) {
    showToast(`留言太快囉，請等待 ${cd.remaining} 秒後再送出`);
    return;
  }

  const ta = document.getElementById('cm-text');
  const text = (ta?.value || '').trim();
  if (!text) return;

  const isAnon = Boolean(document.getElementById('cm-anon-toggle')?.checked);
  const nickInput = (document.getElementById('cm-nickname')?.value || '').trim();
  if (!isAnon && nickInput) setLS(LS_KEYS.forumUserNick, nickInput);

  const post = state.forumAllPosts.find((p) => p.id === state.currentPostId);
  const isOpManual = Boolean(document.getElementById('cm-as-op')?.checked);
  const isOp = isOpManual || Boolean(state.currentUser && post?.authorUid && post.authorUid === state.currentUser.uid);

  const nextFloor = state.currentPostComments.reduce((m, c) => Math.max(m, Number(c.floor || 0)), 0) + 1;
  const authorName = isAnon ? '匿名 UAENA' : (nickInput || 'UAENA');
  const session = document.getElementById('cm-session')?.value || '';
  const isCloudPost = state.firebaseReady && !String(state.currentPostId).startsWith('fp-seed-') && !String(state.currentPostId).startsWith('fp-local-');

  try {
    if (isCloudPost) {
      await createPostCommentDoc({
        postId: state.currentPostId,
        floor: nextFloor,
        authorName,
        isOp,
        session,
        text
      });
      try {
        await adjustDocCounter('posts', state.currentPostId, 'commentsCount', 1);
      } catch {}
    } else {
      const localComment = {
        id: `fc-local-${Date.now()}`,
        postId: state.currentPostId,
        floor: nextFloor,
        authorName,
        isOp,
        session,
        text,
        likes: 0,
        createdAtMs: Date.now()
      };
      const allLocal = getLS(LS_KEYS.forumFallbackComments, {});
      allLocal[state.currentPostId] = [...(allLocal[state.currentPostId] || []), localComment];
      setLS(LS_KEYS.forumFallbackComments, allLocal);
      state.currentPostComments.push(localComment);
      renderForumComments(nextFloor);
    }

    if (ta) {
      ta.value = '';
      ta.style.height = 'auto';
    }
    if (post) {
      post.commentsCount = getPostCommentCount(post) + 1;
      post.commentCount = post.commentsCount;
    }
    recordCooldown('post_comment');
    renderForumFeed();
    showToast(`已留言至 B${nextFloor}！`, 'success');
    setTimeout(() => {
      document.getElementById(`comment-floor-${nextFloor}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 150);
  } catch (err) {
    console.error(err);
    showToast('留言送出失敗，請稍後再試', 'error');
  }
}

export function openForumImgLightbox(url) {
  const img = document.getElementById('forum-img-lightbox-src');
  if (img) img.src = safeUrl(url, '');
  document.getElementById('forum-img-lightbox')?.classList.remove('hidden');
}

// =========================================================================
// 發文彈窗
// =========================================================================
export function openComposeModal() {
  const savedNick = getLS(LS_KEYS.forumUserNick, '');
  const cpNick = document.getElementById('cp-nickname');
  if (cpNick && savedNick) cpNick.value = savedNick;
  document.getElementById('compose-modal')?.classList.remove('hidden');
  refreshIcons();
}

export function closeComposeModal() {
  document.getElementById('compose-modal')?.classList.add('hidden');
}

export function toggleComposeIdentity() {
  const val = document.querySelector('input[name="cpIdentity"]:checked')?.value || 'anon';
  document.getElementById('cp-nickname')?.classList.toggle('hidden', val !== 'card');
}

export function insertTemplate(type) {
  const ta = document.getElementById('cp-content');
  if (!ta) return;
  const map = {
    review: '【列印設定】彩色 / 單面 / A4 特殊用紙\n【色差與紙質心得】\n【裁切與折法小撇步】\n【卡冊收納尺寸實測】',
    meetup: '【場次】2/13 或 2/14\n【預計集合時間】\n【地點與識別物】\n【預計行程】領小卡 / 大合照 / 聊天',
    safety: '【溫馨提醒】\n換票／讓票請務必確認對方訂單真偽，建議官方管道或當面確認，切勿提前匯款！'
  };
  ta.value = map[type] || '';
  ta.focus();
}

export function handleTagInputKey(e) {
  if (e.key === 'Enter' || e.key === ',') {
    e.preventDefault();
    const input = e.target;
    const val = String(input.value || '').replace(/[#,\s]/g, '').trim().slice(0, 16);
    if (!val) return;
    if (composeTags.length >= 5) {
      showToast('最多只能新增 5 個標籤喔');
      return;
    }
    if (!composeTags.includes(val)) {
      composeTags.push(val);
      renderComposeTags();
    }
    input.value = '';
  }
}

export function removeComposeTag(idx) {
  composeTags.splice(idx, 1);
  renderComposeTags();
}

function renderComposeTags() {
  const wrap = document.getElementById('cp-tags-list');
  if (!wrap) return;
  wrap.innerHTML = composeTags.map((t, i) => `
    <span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold" style="background-color: var(--primary-soft); color: var(--primary);">
      #${escapeHtml(t)}
      <button type="button" onclick="removeComposeTag(${i})" class="hover:opacity-70">×</button>
    </span>
  `).join('');
}

export async function handleForumImageUpload(e) {
  const file = e.target?.files?.[0];
  if (!file) return;
  try {
    composeImageBase64 = await compressImage(file, 960, 0.78, 560000);
    const preview = document.getElementById('cp-image-preview');
    if (preview) preview.src = composeImageBase64;
    document.getElementById('cp-image-preview-wrap')?.classList.remove('hidden');
  } catch {
    showToast('圖片處理失敗，請更換檔案', 'error');
  }
}

export function clearForumImage() {
  composeImageBase64 = '';
  const input = document.getElementById('cp-image-input');
  if (input) input.value = '';
  document.getElementById('cp-image-preview-wrap')?.classList.add('hidden');
}

export async function submitNewPost(e) {
  e.preventDefault();
  if (isUploadsBlocked()) {
    showToast('站長目前已暫停開放發文，請稍後再試', 'error');
    return;
  }
  const cd = checkCooldown('post_create', SITE_OPTIONS.COOLDOWN_POST_SEC);
  if (!cd.allowed) {
    showToast(`發文太頻繁，請等待 ${cd.remaining} 秒後再試`);
    return;
  }

  const title = (document.getElementById('cp-title')?.value || '').trim();
  const content = (document.getElementById('cp-content')?.value || '').trim();
  if (!title || !content) return;

  const idMode = document.querySelector('input[name="cpIdentity"]:checked')?.value || 'anon';
  const nick = (document.getElementById('cp-nickname')?.value || '').trim();
  if (idMode === 'card' && nick) setLS(LS_KEYS.forumUserNick, nick);

  const btn = document.getElementById('cp-submit-btn');
  if (btn) {
    btn.disabled = true;
    btn.textContent = '發布中...';
  }

  try {
    const finalImageUrl = composeImageBase64
      ? await uploadImageIfEnabled(composeImageBase64, 'posts', 'post')
      : '';

    const newPost = {
      board: document.getElementById('cp-board')?.value || '應援物討論',
      title,
      content,
      authorName: idMode === 'anon' ? '匿名 UAENA' : (nick || 'UAENA'),
      isAnonymous: idMode === 'anon',
      session: document.getElementById('cp-session')?.value || '',
      tags: [...composeTags],
      imageUrl: finalImageUrl
    };

    if (state.firebaseReady) {
      await createPostDoc(newPost);
    } else {
      const localList = getLS(LS_KEYS.forumFallbackPosts, []);
      localList.unshift({
        id: `fp-local-${Date.now()}`,
        ...newPost,
        pinned: false,
        likes: 0,
        commentsCount: 0,
        views: 0,
        reports: 0,
        authorUid: 'local',
        createdAtMs: Date.now()
      });
      setLS(LS_KEYS.forumFallbackPosts, localList);
      state.forumRemotePosts = localList;
      refreshForumAll();
    }

    recordCooldown('post_create');

    document.getElementById('compose-form')?.reset();
    composeTags = [];
    renderComposeTags();
    clearForumImage();
    const tc = document.getElementById('cp-title-count');
    if (tc) tc.textContent = '0 / 50';
    closeComposeModal();
    setForumSort('latest');
    renderForumBoards();
    renderForumFeed();
    showToast('文章已發布至討論區！💛', 'success');
  } catch (err) {
    console.error('Submit post failed:', err);
    showToast('發布失敗，請稍後再試', 'error');
  } finally {
    if (btn) {
      btn.disabled = isUploadsBlocked();
      btn.textContent = '發布文章至討論區';
    }
  }
}

export function openConfirmDelete(id) {
  openConfirmModal({
    title: '確定要刪除這篇文章嗎？',
    message: '刪除後將無法復原，底下的留言也會一併移除。',
    confirmText: '確認刪除',
    onConfirm: async () => {
      try {
        if (state.firebaseReady && !String(id).startsWith('fp-local-')) {
          await adminDeletePostCascade(id);
        } else {
          const localList = getLS(LS_KEYS.forumFallbackPosts, []).filter((p) => p.id !== id);
          setLS(LS_KEYS.forumFallbackPosts, localList);
          state.forumRemotePosts = localList;
          refreshForumAll();
        }
        closePostModal();
        showToast('已刪除文章');
      } catch (err) {
        console.error(err);
        showToast('刪除失敗（僅站長可刪除雲端文章）', 'error');
      }
    }
  });
}

window.setForumBoard = setForumBoard;
window.setForumTag = setForumTag;
window.setForumSort = setForumSort;
window.resetForumFilters = resetForumFilters;
window.renderForumFeed = renderForumFeed;
window.toggleForumPostLike = toggleForumPostLike;
window.toggleForumPostSave = toggleForumPostSave;
window.openPostModal = openPostModal;
window.closePostModal = closePostModal;
window.shareCurrentPost = shareCurrentPost;
window.setForumCommentSort = setForumCommentSort;
window.toggleCommentIdentity = toggleCommentIdentity;
window.replyToFloor = replyToFloor;
window.toggleCommentLike = toggleCommentLike;
window.submitForumComment = submitForumComment;
window.openForumImgLightbox = openForumImgLightbox;
window.openComposeModal = openComposeModal;
window.closeComposeModal = closeComposeModal;
window.toggleComposeIdentity = toggleComposeIdentity;
window.insertTemplate = insertTemplate;
window.handleTagInputKey = handleTagInputKey;
window.removeComposeTag = removeComposeTag;
window.handleForumImageUpload = handleForumImageUpload;
window.clearForumImage = clearForumImage;
window.submitNewPost = submitNewPost;
window.openConfirmDelete = openConfirmDelete;
