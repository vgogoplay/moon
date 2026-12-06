/* backend/admin-shrine.js - 後台御花園（yuelao_farm）數據檢視、玩家數值調整與留言板審核刪除 */

const ADMIN_SHRINE_DB_URL = 'https://moon1-cb403-default-rtdb.asia-southeast1.firebasedatabase.app';

function getAdminShrineLevelStepExp(level) {
    const lv = Math.max(1, Math.floor(Number(level) || 1));
    if (lv <= 4) return 100;
    if (lv <= 9) return 100 + (lv - 4) * 50;
    if (lv <= 14) return 350 + (lv - 9) * 150;
    return 1100 + (lv - 14) * 250;
}

function computeAdminShrineLevelFromExp(expVal) {
    const totalExp = Math.max(0, Math.floor(Number(expVal) || 0));
    let level = 1;
    let spentExp = 0;
    while (true) {
        const stepNeed = getAdminShrineLevelStepExp(level);
        if (totalExp < spentExp + stepNeed) return level;
        spentExp += stepNeed;
        level += 1;
    }
}


let adminShrineFarmMapCache = {};

function escapeShrineAdminHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

async function ensureAdminShrineAuthToken(forceRefresh = false) {
    if (typeof yuelaoAuth === 'undefined' || !yuelaoAuth) return '';
    try {
        if (!forceRefresh && typeof yuelaoAuth.getIdTokenSync === 'function') {
            const existing = yuelaoAuth.getIdTokenSync();
            if (existing) return existing;
        }
        if (!forceRefresh && typeof yuelaoAuth.init === 'function') {
            await yuelaoAuth.init().catch(() => {});
            const afterInit = yuelaoAuth.getIdTokenSync();
            if (afterInit) return afterInit;
        }
        if (typeof yuelaoAuth.refreshSession === 'function') {
            try {
                const refreshed = await yuelaoAuth.refreshSession();
                if (refreshed && refreshed.idToken) return refreshed.idToken;
            } catch (e) {}
        }
        if (typeof yuelaoAuth.signInAnonymously === 'function') {
            const anon = await yuelaoAuth.signInAnonymously();
            if (anon && anon.idToken) return anon.idToken;
        }
    } catch (e) {}
    return '';
}

function encodeAdminShrinePath(path) {
    return String(path || '').split('/').filter(Boolean).map(seg => encodeURIComponent(seg)).join('/');
}

function isAdminShrineLocalSandbox() {
    try {
        if (typeof CloudSync !== 'undefined' && CloudSync && typeof CloudSync.isLocalSandboxMode === 'function') {
            return Boolean(CloudSync.isLocalSandboxMode());
        }
        const proto = String(window.location.protocol || '').toLowerCase();
        const host = String(window.location.hostname || '').toLowerCase();
        if (proto === 'file:' || !host) return true;
        if (host === 'localhost' || host === '127.0.0.1' || host === '0.0.0.0' || host === '::1') return true;
        if (/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host)) return true;
    } catch (e) {}
    return false;
}

function readAdminShrineLocalSandboxPath(path) {
    try {
        const raw = localStorage.getItem('yuelao_local_sandbox_farm_tree_v1');
        if (!raw) return null;
        let cur = JSON.parse(raw);
        const segs = String(path || '').split('/').filter(Boolean);
        for (const s of segs) {
            if (!cur || typeof cur !== 'object') return null;
            cur = cur[s];
        }
        return cur === undefined ? null : JSON.parse(JSON.stringify(cur));
    } catch (e) {
        return null;
    }
}

function writeAdminShrineLocalSandboxPath(path, payload, method = 'PATCH') {
    try {
        const raw = localStorage.getItem('yuelao_local_sandbox_farm_tree_v1');
        const tree = raw ? JSON.parse(raw) : {};
        const segs = String(path || '').split('/').filter(Boolean);
        if (segs.length === 0) return null;
        let cur = tree;
        for (let i = 0; i < segs.length - 1; i++) {
            const s = segs[i];
            if (!cur[s] || typeof cur[s] !== 'object') cur[s] = {};
            cur = cur[s];
        }
        const last = segs[segs.length - 1];
        if (method === 'DELETE' || payload === null) {
            delete cur[last];
        } else if (method === 'PATCH' && payload && typeof payload === 'object' && !Array.isArray(payload)) {
            if (!cur[last] || typeof cur[last] !== 'object') cur[last] = {};
            Object.keys(payload).forEach(k => {
                if (payload[k] === null) delete cur[last][k];
                else cur[last][k] = payload[k];
            });
        } else {
            cur[last] = payload;
        }
        localStorage.setItem('yuelao_local_sandbox_farm_tree_v1', JSON.stringify(tree));
        return true;
    } catch (e) {
        return false;
    }
}

async function adminShrineRequest(path, method = 'GET', payload = null) {
    if (isAdminShrineLocalSandbox()) {
        if (method === 'GET') {
            return readAdminShrineLocalSandboxPath(path);
        }
        writeAdminShrineLocalSandboxPath(path, payload, method);
        return payload;
    }
    const dbBase = (typeof CloudSync !== 'undefined' && CloudSync && CloudSync.dbUrl) ? CloudSync.dbUrl : ADMIN_SHRINE_DB_URL;
    const encoded = encodeAdminShrinePath(path);
    let token = await ensureAdminShrineAuthToken(false);

    const doFetch = (tk) => {
        const q = tk ? `?auth=${encodeURIComponent(tk)}` : '';
        const init = { method, cache: 'no-store' };
        if (payload !== null) {
            init.headers = { 'Content-Type': 'application/json' };
            init.body = JSON.stringify(payload);
        }
        return fetch(`${dbBase}/${encoded}.json${q}`, init);
    };

    let res = await doFetch(token);
    if (res.status === 401 || res.status === 403) {
        token = await ensureAdminShrineAuthToken(true);
        res = await doFetch(token);
    }
    if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
    }
    return await res.json();
}

async function fetchAdminShrineFarmMap(limitLast = 0) {
    if (isAdminShrineLocalSandbox()) {
        const localMap = readAdminShrineLocalSandboxPath('yuelao_farm');
        return (localMap && typeof localMap === 'object') ? localMap : {};
    }
    if (limitLast > 0) {
        try {
            const dbBase = (typeof CloudSync !== 'undefined' && CloudSync && CloudSync.dbUrl) ? CloudSync.dbUrl : ADMIN_SHRINE_DB_URL;
            const tk = await ensureAdminShrineAuthToken(false);
            const q = `${tk ? `auth=${encodeURIComponent(tk)}&` : ''}orderBy=${encodeURIComponent('"updatedAt"')}&limitToLast=${Number(limitLast)}`;
            const res = await fetch(`${dbBase}/yuelao_farm.json?${q}`, { method: 'GET', cache: 'no-store' });
            if (res.ok) {
                const limitedData = await res.json();
                if (limitedData && typeof limitedData === 'object') return limitedData;
            }
        } catch (e) {}
    }
    const data = await adminShrineRequest('yuelao_farm', 'GET');
    return (data && typeof data === 'object') ? data : {};
}

async function patchAdminShrineNode(path, payload) {
    await adminShrineRequest(path, 'PATCH', payload);
}

let adminShrineGbState = {
    loaded: false,
    query: '',
    messages: [],
    page: 1,
    pageSize: 5
};

function extractGuestbookMessagesFromFarmMap(farmMap, filterQuery = '') {
    const q = String(filterQuery || '').trim().toUpperCase();
    const isAll = (!q || q === 'ALL' || q === '全站');
    const results = [];

    Object.keys(farmMap || {}).forEach(key => {
        const doc = farmMap[key];
        if (!doc || typeof doc !== 'object') return;
        const oid = String(doc.ownerId || key).trim();
        if (!oid || oid === '__GUEST_VIEWER__') return;
        const ownerName = String(doc.ownerName || `玩家_${oid}`);

        const gbArr = Array.isArray(doc.guestbook)
            ? doc.guestbook
            : (doc.guestbook && typeof doc.guestbook === 'object' ? Object.values(doc.guestbook) : []);
        gbArr.forEach(msg => {
            if (!msg || typeof msg !== 'object' || !msg.text) return;
            const authorId = String(msg.authorId || '').trim();
            if (!isAll) {
                const matchOwner = oid.toUpperCase() === q;
                const matchAuthor = authorId.toUpperCase() === q;
                if (!matchOwner && !matchAuthor) return;
            }
            results.push({
                ownerId: oid,
                ownerName,
                msgId: String(msg.id || ''),
                authorId,
                authorName: String(msg.authorName || '訪客'),
                isFriend: msg.isFriend !== false,
                pinned: Boolean(msg.pinned),
                text: String(msg.text || ''),
                time: String(msg.time || ''),
                ts: Number(msg.ts || 0),
                ownerReply: (msg.ownerReply && msg.ownerReply.text) ? msg.ownerReply : null
            });
        });
    });

    results.sort((a, b) => b.ts - a.ts);
    return results;
}

function renderAdminShrineGuestbookPaginated() {
    const gbListEl = document.getElementById('adminShrineGuestbookList');
    const gbCountEl = document.getElementById('adminShrineGbCountBadge');
    const pagBarEl = document.getElementById('adminShrineGbPaginationBar');
    if (!gbListEl) return;

    if (!adminShrineGbState.loaded) {
        if (gbCountEl) gbCountEl.textContent = '尚未載入';
        if (pagBarEl) pagBarEl.classList.add('hidden');
        gbListEl.innerHTML = '<div class="p-3 rounded-xl bg-amber-50/70 border border-amber-200 text-xs text-amber-900 font-medium text-center">💡 預設不載入全站留言以節省雲端流量；請輸入「玩家 ID」查詢單一庭園，或點擊「🌐 全站」載入最新留言</div>';
        return;
    }

    const allMsgs = adminShrineGbState.messages;
    const totalCount = allMsgs.length;
    const scopeText = (adminShrineGbState.query === 'ALL') ? '全站' : `ID: ${adminShrineGbState.query}`;
    if (gbCountEl) gbCountEl.textContent = `${scopeText} 共 ${totalCount} 則`;

    if (totalCount === 0) {
        gbListEl.innerHTML = `<div class="p-3 rounded-xl bg-white border border-pink-100 text-center text-gray-400">查無符合「${escapeShrineAdminHtml(scopeText)}」的庭園留言紀錄</div>`;
        if (pagBarEl) pagBarEl.classList.add('hidden');
        return;
    }

    const isAllSize = (adminShrineGbState.pageSize === 'all');
    const perPage = isAllSize ? totalCount : Math.max(1, Number(adminShrineGbState.pageSize) || 5);
    const totalPages = Math.max(1, Math.ceil(totalCount / perPage));
    if (adminShrineGbState.page > totalPages) adminShrineGbState.page = totalPages;
    if (adminShrineGbState.page < 1) adminShrineGbState.page = 1;

    const startIdx = isAllSize ? 0 : (adminShrineGbState.page - 1) * perPage;
    const endIdx = isAllSize ? totalCount : Math.min(totalCount, startIdx + perPage);
    const pageItems = allMsgs.slice(startIdx, endIdx);

    gbListEl.innerHTML = pageItems.map(m => `
        <div class="p-3 rounded-xl bg-white border border-pink-200 flex items-start justify-between gap-3">
            <div class="min-w-0 space-y-1 flex-1">
                <div class="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span class="px-2 py-0.5 rounded-full bg-pink-50 border border-pink-200 text-[#8f4452] font-bold">
                        🏡 ${escapeShrineAdminHtml(m.ownerName)} 的庭園（ID: ${escapeShrineAdminHtml(m.ownerId)}）
                    </span>
                    <span class="font-bold text-gray-700">
                        留言者：${escapeShrineAdminHtml(m.authorName)}（ID: ${escapeShrineAdminHtml(m.authorId || '-')}）
                    </span>
                    ${m.pinned ? '<span class="px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 font-bold text-[10px]">📌 園主釘選</span>' : ''}
                    <span class="text-[10px] text-gray-400 font-mono">${escapeShrineAdminHtml(m.time)}</span>
                </div>
                <p class="text-xs text-gray-800 break-words leading-relaxed">${escapeShrineAdminHtml(m.text)}</p>
                ${m.ownerReply ? `<p class="text-[11px] text-[#8f4452] bg-rose-50/70 px-2.5 py-1 rounded-lg border-l-2 border-[#c96a7b]">🏡 園主回覆：${escapeShrineAdminHtml(m.ownerReply.text)}</p>` : ''}
            </div>
            <button type="button" onclick="deleteAdminShrineGuestbookMsg('${escapeShrineAdminHtml(m.ownerId)}', '${escapeShrineAdminHtml(m.msgId)}')"
                class="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-300 text-rose-700 text-[11px] font-bold shrink-0 transition">
                🗑️ 刪除
            </button>
        </div>
    `).join('');

    if (pagBarEl) {
        pagBarEl.classList.remove('hidden');
        const rangeLabel = `顯示第 ${startIdx + 1}～${endIdx} 則，共 ${totalCount} 則（第 ${adminShrineGbState.page} / ${totalPages} 頁，${isAllSize ? '全部顯示' : `每頁 ${perPage} 則`}）`;
        const sizeOptions = [
            { val: '5', label: '5 則' },
            { val: '10', label: '10 則' },
            { val: 'all', label: '全部' }
        ];
        const sizeBtnsHtml = sizeOptions.map(opt => {
            const active = String(adminShrineGbState.pageSize) === opt.val;
            return `<button type="button" onclick="changeAdminShrineGbPageSize('${opt.val}')"
                class="px-2.5 py-1 rounded-lg border text-xs font-bold transition ${active
                    ? 'bg-[#c96a7b] text-white border-[#c96a7b] shadow-2xs'
                    : 'bg-white text-[#8f4452] border-pink-200 hover:bg-pink-50'}">
                ${opt.label}
            </button>`;
        }).join('');

        const pageNums = [];
        for (let p = 1; p <= totalPages; p++) {
            if (totalPages <= 7 || p === 1 || p === totalPages || Math.abs(p - adminShrineGbState.page) <= 1) {
                pageNums.push(p);
            } else if (pageNums[pageNums.length - 1] !== '...') {
                pageNums.push('...');
            }
        }
        const pageBtnsHtml = pageNums.map(p => {
            if (p === '...') return '<span class="px-1 text-gray-400">...</span>';
            const isCur = (p === adminShrineGbState.page);
            return `<button type="button" onclick="goAdminShrineGbPage(${p})"
                class="min-w-[28px] h-7 px-2 rounded-lg border text-xs font-bold transition ${isCur
                    ? 'bg-[#8f4452] text-white border-[#8f4452] shadow-2xs'
                    : 'bg-white text-[#8f4452] border-pink-200 hover:bg-pink-50'}">
                ${p}
            </button>`;
        }).join('');

        pagBarEl.innerHTML = `
            <div class="flex flex-wrap items-center gap-2 text-gray-600 font-medium">
                <span>${rangeLabel}</span>
                <span class="text-gray-300">|</span>
                <span class="font-bold text-[#8f4452]">顯示則數：</span>
                <div class="inline-flex items-center gap-1">${sizeBtnsHtml}</div>
            </div>
            <div class="inline-flex items-center gap-1">
                <button type="button" onclick="goAdminShrineGbPage(${adminShrineGbState.page - 1})" ${adminShrineGbState.page <= 1 ? 'disabled' : ''}
                    class="px-2.5 py-1 rounded-lg border border-pink-200 bg-white text-[#8f4452] font-bold hover:bg-pink-50 disabled:opacity-40 disabled:cursor-not-allowed transition">
                    ◀ 上一頁
                </button>
                ${pageBtnsHtml}
                <button type="button" onclick="goAdminShrineGbPage(${adminShrineGbState.page + 1})" ${adminShrineGbState.page >= totalPages ? 'disabled' : ''}
                    class="px-2.5 py-1 rounded-lg border border-pink-200 bg-white text-[#8f4452] font-bold hover:bg-pink-50 disabled:opacity-40 disabled:cursor-not-allowed transition">
                    下一頁 ▶
                </button>
            </div>
        `;
    }
}

function changeAdminShrineGbPageSize(newSize) {
    adminShrineGbState.pageSize = (newSize === 'all') ? 'all' : (Number(newSize) || 5);
    adminShrineGbState.page = 1;
    renderAdminShrineGuestbookPaginated();
}

function goAdminShrineGbPage(targetPage) {
    adminShrineGbState.page = Number(targetPage) || 1;
    renderAdminShrineGuestbookPaginated();
}

async function searchAdminShrineGuestbook(forcedMode = '') {
    const inp = document.getElementById('adminShrineGbSearchInput');
    const gbListEl = document.getElementById('adminShrineGuestbookList');
    let rawQuery = forcedMode ? String(forcedMode).trim() : (inp ? inp.value.trim() : '');

    if (!rawQuery) {
        alert('請輸入要查詢的「玩家 ID」，或點擊「🌐 全站」載入全站留言！');
        return;
    }

    const isAll = (rawQuery.toUpperCase() === 'ALL' || rawQuery === '全站');
    const normalizedQuery = isAll ? 'ALL' : rawQuery;
    if (inp && isAll) inp.value = 'ALL';

    if (gbListEl) {
        gbListEl.innerHTML = `<div class="p-3 rounded-xl bg-white border border-pink-100 text-center text-gray-400">⏳ 正在載入${isAll ? '全站' : `玩家 ${escapeShrineAdminHtml(normalizedQuery)} 的`}庭園留言...</div>`;
    }

    try {
        let farmMapToUse = adminShrineFarmMapCache;
        if (!farmMapToUse || Object.keys(farmMapToUse).length === 0) {
            if (!isAll && /^\d+$/.test(normalizedQuery)) {
                // 若只查單一數字 ID 且尚未快取全站資料，先單點讀取該玩家庭園節點（極省流量）
                const singleDoc = await adminShrineRequest(`yuelao_farm/${normalizedQuery}`, 'GET');
                if (singleDoc && typeof singleDoc === 'object') {
                    farmMapToUse = { [normalizedQuery]: singleDoc };
                } else {
                    farmMapToUse = await fetchAdminShrineFarmMap();
                    adminShrineFarmMapCache = farmMapToUse;
                }
            } else {
                farmMapToUse = await fetchAdminShrineFarmMap(40);
                adminShrineFarmMapCache = { ...adminShrineFarmMapCache, ...farmMapToUse };
            }
        }

        const matchedMsgs = extractGuestbookMessagesFromFarmMap(farmMapToUse, normalizedQuery);
        adminShrineGbState.loaded = true;
        adminShrineGbState.query = normalizedQuery;
        adminShrineGbState.messages = matchedMsgs;
        adminShrineGbState.page = 1;
        renderAdminShrineGuestbookPaginated();
    } catch (err) {
        if (gbListEl) {
            gbListEl.innerHTML = `<div class="p-3 rounded-xl bg-rose-50 border border-rose-200 text-center text-rose-600">載入留言失敗：${escapeShrineAdminHtml(err.message || '連線錯誤')}</div>`;
        }
    }
}

async function loadAdminShrineGardenData(showAlert = false) {
    const badgeEl = document.getElementById('adminShrineStatsBadge');
    const rankListEl = document.getElementById('adminShrineTopRankList');

    if (rankListEl) {
        rankListEl.innerHTML = '<div class="p-3 rounded-xl bg-white border border-pink-100 text-center text-gray-400">⏳ 讀取御花園資料中...</div>';
    }

    try {
        // 優先讀取輕量索引 yuelao_farm_index，僅針對前 5 名單點讀取完整庭園明細（大幅減少下載流量）
        let idxMap = null;
        try {
            idxMap = await adminShrineRequest('yuelao_farm_index', 'GET');
        } catch (e0) {}

        const players = [];
        if (idxMap && typeof idxMap === 'object' && Object.keys(idxMap).length > 0) {
            Object.keys(idxMap).forEach(key => {
                const item = idxMap[key];
                if (!item || typeof item !== 'object') return;
                const oid = String(item.id || key).trim();
                if (!oid || oid === '__GUEST_VIEWER__') return;
                const ownerName = String(item.name || `玩家_${oid}`);
                const exp = Math.max(0, Number(item.exp || 0));
                const level = computeAdminShrineLevelFromExp(exp);
                const cachedDoc = adminShrineFarmMapCache[oid];
                const coins = cachedDoc ? Math.max(0, Number(cachedDoc.coins || 0)) : null;
                const plotsObj = (cachedDoc && cachedDoc.plots && typeof cachedDoc.plots === 'object') ? cachedDoc.plots : null;
                const unlockedPots = plotsObj ? (Object.values(plotsObj).filter(p => p && p.unlocked).length || 3) : null;
                const sceneryObj = (cachedDoc && cachedDoc.unlockedScenery && typeof cachedDoc.unlockedScenery === 'object') ? cachedDoc.unlockedScenery : null;
                const unlockedSceneryCount = sceneryObj ? Object.keys(sceneryObj).filter(k => sceneryObj[k]).length : null;
                players.push({ id: oid, name: ownerName, coins, exp, level, unlockedPots, unlockedSceneryCount });
            });
            players.sort((a, b) => (b.level - a.level) || (b.exp - a.exp));

            // 僅對前 5 名單點補齊金幣、花盆與景觀數
            const top5Players = players.slice(0, 5);
            await Promise.all(top5Players.map(async (p) => {
                try {
                    const detailDoc = await adminShrineRequest(`yuelao_farm/${p.id}`, 'GET');
                    if (detailDoc && typeof detailDoc === 'object') {
                        adminShrineFarmMapCache[p.id] = detailDoc;
                        p.coins = Math.max(0, Number(detailDoc.coins || 0));
                        const plotsObj = (detailDoc.plots && typeof detailDoc.plots === 'object') ? detailDoc.plots : {};
                        p.unlockedPots = Object.values(plotsObj).filter(x => x && x.unlocked).length || 3;
                        const sceneryObj = (detailDoc.unlockedScenery && typeof detailDoc.unlockedScenery === 'object') ? detailDoc.unlockedScenery : { torii: true };
                        p.unlockedSceneryCount = Object.keys(sceneryObj).filter(k => sceneryObj[k]).length;
                    }
                } catch (eSub) {}
            }));
        } else {
            const farmMap = await fetchAdminShrineFarmMap();
            adminShrineFarmMapCache = (farmMap && typeof farmMap === 'object') ? farmMap : {};
            Object.keys(adminShrineFarmMapCache).forEach(key => {
                const doc = adminShrineFarmMapCache[key];
                if (!doc || typeof doc !== 'object') return;
                const oid = String(doc.ownerId || key).trim();
                if (!oid || oid === '__GUEST_VIEWER__') return;
                const ownerName = String(doc.ownerName || `玩家_${oid}`);
                const coins = Math.max(0, Number(doc.coins || 0));
                const exp = Math.max(0, Number(doc.exp || 0));
                const level = computeAdminShrineLevelFromExp(exp);
                const plotsObj = (doc.plots && typeof doc.plots === 'object') ? doc.plots : {};
                const unlockedPots = Object.values(plotsObj).filter(p => p && p.unlocked).length || 3;
                const sceneryObj = (doc.unlockedScenery && typeof doc.unlockedScenery === 'object') ? doc.unlockedScenery : { torii: true };
                const unlockedSceneryCount = Object.keys(sceneryObj).filter(k => sceneryObj[k]).length;
                players.push({ id: oid, name: ownerName, coins, exp, level, unlockedPots, unlockedSceneryCount });
            });
            players.sort((a, b) => (b.level - a.level) || (b.exp - a.exp) || ((b.coins || 0) - (a.coins || 0)));
        }

        if (badgeEl) badgeEl.textContent = `開通 ${players.length} 人`;

        if (rankListEl) {
            if (players.length === 0) {
                rankListEl.innerHTML = '<div class="p-3 rounded-xl bg-white border border-pink-100 text-center text-gray-400">目前尚無玩家開通御花園</div>';
            } else {
                const medals = ['🥇', '🥈', '🥉', '4️⃣', '5️⃣'];
                const rankTitles = ['種花比脫單還認真', '沒對象只好先種田', '用澆水代替談戀愛', '邊種花邊等紅線', '剛進花園找緣分'];
                rankListEl.innerHTML = players.slice(0, 5).map((p, idx) => `
                    <div onclick="selectAdminShrinePlayer('${escapeShrineAdminHtml(p.id)}')"
                        class="p-2.5 rounded-xl bg-white hover:bg-pink-50 border border-pink-200 flex items-center justify-between gap-2 cursor-pointer transition">
                        <div class="min-w-0">
                            <div class="font-bold text-[#8f4452] truncate flex flex-wrap items-center gap-1">
                                <span>${medals[idx] || `#${idx + 1}`} ${escapeShrineAdminHtml(p.name)}</span>
                                <span class="text-[10px] px-1.5 py-0.2 rounded-full bg-pink-50 border border-pink-200 text-[#a84a5c] font-bold">${rankTitles[idx] || ''}</span>
                                <span class="text-[10px] text-gray-400 font-mono">(ID: ${escapeShrineAdminHtml(p.id)})</span>
                            </div>
                            <div class="text-[10px] text-gray-500 mt-0.5">
                                🪙 ${p.coins !== null ? p.coins : '-'} 金幣 ｜ 🪴 ${p.unlockedPots !== null ? p.unlockedPots : '-'}/6 花盆 ｜ 🏯 ${p.unlockedSceneryCount !== null ? p.unlockedSceneryCount : '-'}/5 景觀
                            </div>
                        </div>
                        <span class="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-300 text-amber-900 font-mono font-bold shrink-0">
                            Lv.${p.level} (${p.exp} EXP)
                        </span>
                    </div>
                `).join('');
            }
        }

        // 若管理員先前已查詢過留言，同步刷新目前查詢結果；否則維持預設不載入留言
        if (adminShrineGbState.loaded) {
            if (adminShrineGbState.query === 'ALL') {
                const freshRecent = await fetchAdminShrineFarmMap(40);
                adminShrineFarmMapCache = { ...adminShrineFarmMapCache, ...freshRecent };
            }
            adminShrineGbState.messages = extractGuestbookMessagesFromFarmMap(adminShrineFarmMapCache, adminShrineGbState.query);
            renderAdminShrineGuestbookPaginated();
        }

        if (showAlert && typeof showAdminToast === 'function') {
            showAdminToast(`✅ 已同步御花園排行榜資料（共 ${players.length} 位園丁）`);
        }
    } catch (err) {
        if (rankListEl) {
            rankListEl.innerHTML = `<div class="p-3 rounded-xl bg-rose-50 border border-rose-200 text-center text-rose-600">讀取失敗：${escapeShrineAdminHtml(err.message || '連線錯誤')}</div>`;
        }
    }
}

async function selectAdminShrinePlayer(ownerId) {
    const oid = String(ownerId || '').trim();
    if (!oid) return;
    let doc = adminShrineFarmMapCache[oid];
    if (!doc) {
        try {
            const fetched = await adminShrineRequest(`yuelao_farm/${oid}`, 'GET');
            if (fetched && typeof fetched === 'object') {
                adminShrineFarmMapCache[oid] = fetched;
                doc = fetched;
            }
        } catch (e) {}
    }
    if (!doc) return;

    const editorBox = document.getElementById('adminShrinePlayerEditorBox');
    const titleEl = document.getElementById('adminShrineEditTargetTitle');
    const metaEl = document.getElementById('adminShrineEditTargetMeta');
    const idInp = document.getElementById('adminShrineEditOwnerId');
    const coinsInp = document.getElementById('adminShrineEditCoinsInput');
    const expInp = document.getElementById('adminShrineEditExpInput');

    const coins = Math.max(0, Number(doc.coins || 0));
    const exp = Math.max(0, Number(doc.exp || 0));
    const level = computeAdminShrineLevelFromExp(exp);

    if (idInp) idInp.value = oid;
    if (titleEl) titleEl.textContent = `玩家：${doc.ownerName || oid}（ID: ${oid}）`;
    if (metaEl) metaEl.textContent = `目前等級：Lv.${level}`;
    if (coinsInp) coinsInp.value = String(coins);
    if (expInp) expInp.value = String(exp);
    if (editorBox) editorBox.classList.remove('hidden');
}

async function searchAdminShrinePlayer() {
    const raw = (document.getElementById('adminShrineSearchInput')?.value || '').trim();
    const q = raw.toLowerCase();
    if (!q) {
        alert('請先輸入玩家 ID 或暱稱再查詢！');
        return;
    }

    // 若輸入為純數字 ID，優先單點讀取 yuelao_farm/{id}，無需下載全站節點
    if (/^\d+$/.test(raw)) {
        try {
            const singleDoc = await adminShrineRequest(`yuelao_farm/${raw}`, 'GET');
            if (singleDoc && typeof singleDoc === 'object') {
                adminShrineFarmMapCache[raw] = singleDoc;
                await selectAdminShrinePlayer(raw);
                return;
            }
        } catch (e) {}
    }

    // 若輸入暱稱，優先從輕量索引 yuelao_farm_index 比對 ID 再單點讀取
    try {
        const idxMap = await adminShrineRequest('yuelao_farm_index', 'GET');
        if (idxMap && typeof idxMap === 'object') {
            const matchedId = Object.keys(idxMap).find(k => {
                const item = idxMap[k];
                if (!item || typeof item !== 'object') return false;
                const oid = String(item.id || k).toLowerCase();
                const name = String(item.name || '').toLowerCase();
                return oid === q || name.includes(q);
            });
            if (matchedId) {
                await selectAdminShrinePlayer(matchedId);
                return;
            }
        }
    } catch (e2) {}

    alert('找不到符合此 ID 或暱稱的御花園資料！');
}

async function saveAdminShrinePlayerEdit() {
    const oid = (document.getElementById('adminShrineEditOwnerId')?.value || '').trim();
    if (!oid || !adminShrineFarmMapCache[oid]) return;

    const nextCoins = Math.max(0, Math.floor(Number(document.getElementById('adminShrineEditCoinsInput')?.value || 0)));
    const nextExp = Math.max(0, Math.floor(Number(document.getElementById('adminShrineEditExpInput')?.value || 0)));

    const nextLevel = computeAdminShrineLevelFromExp(nextExp);
    const ownerName = String(adminShrineFarmMapCache[oid].ownerName || `玩家_${oid}`);
    await Promise.all([
        patchAdminShrineNode(`yuelao_farm/${oid}`, {
            coins: nextCoins,
            exp: nextExp,
            updatedAt: Date.now()
        }),
        patchAdminShrineNode(`yuelao_farm_index/${oid}`, {
            id: oid,
            name: ownerName,
            level: nextLevel,
            exp: nextExp,
            updatedAt: Date.now()
        })
    ]);

    adminShrineFarmMapCache[oid].coins = nextCoins;
    adminShrineFarmMapCache[oid].exp = nextExp;
    selectAdminShrinePlayer(oid);
    await loadAdminShrineGardenData(false);
    alert(`✅ 已更新玩家 ${oid} 的御花園數值（金幣：${nextCoins}、經驗值：${nextExp}）！`);
}

async function deleteAdminShrineGuestbookMsg(ownerId, msgId) {
    const oid = String(ownerId || '').trim();
    const mid = String(msgId || '').trim();
    if (!oid || !mid) return;
    if (!confirm('確定要刪除這則庭園留言嗎？刪除後前台將不再顯示。')) return;

    let doc = await adminShrineRequest(`yuelao_farm/${oid}`, 'GET');
    if (!doc || typeof doc !== 'object') {
        doc = adminShrineFarmMapCache[oid];
    }
    if (!doc) return;

    const rawGb = Array.isArray(doc.guestbook)
        ? doc.guestbook
        : (doc.guestbook && typeof doc.guestbook === 'object' ? Object.values(doc.guestbook) : []);
    const nextGb = rawGb.filter(m => m && String(m.id) !== mid);

    await patchAdminShrineNode(`yuelao_farm/${oid}`, {
        guestbook: nextGb,
        updatedAt: Date.now()
    });

    if (adminShrineFarmMapCache[oid]) {
        adminShrineFarmMapCache[oid].guestbook = nextGb;
    }
    adminShrineGbState.messages = adminShrineGbState.messages.filter(m => !(m.ownerId === oid && m.msgId === mid));
    renderAdminShrineGuestbookPaginated();
    alert('🗑️ 已成功刪除該則庭園留言！');
}

function getAdminTaipei8HourSlotKey() {
    const taipeiMs = Date.now() + 8 * 3600 * 1000;
    const d = new Date(taipeiMs);
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, '0');
    const day = String(d.getUTCDate()).padStart(2, '0');
    const slotIndex = Math.floor(d.getUTCHours() / 8);
    return `${y}-${m}-${day}_S${slotIndex}`;
}

async function putAdminShrineNode(path, payload) {
    await adminShrineRequest(path, 'PUT', payload);
}

async function forceRefreshFrontendLeaderboard() {
    const btn = document.getElementById('adminRefreshFrontendRankBtn');
    const origText = btn ? btn.textContent : '🏆 刷新前台排行榜';
    if (btn) {
        btn.disabled = true;
        btn.textContent = '⏳ 刷新中...';
    }

    try {
        // 直接從完整御花園節點 yuelao_farm 與雙人同心花盆節點 yuelao_coop_pots 計算全站最新等級榜與雙人榜排名
        const [farmMap, coopMap] = await Promise.all([
            fetchAdminShrineFarmMap(),
            adminShrineRequest('yuelao_coop_pots', 'GET').catch(() => ({}))
        ]);
        adminShrineFarmMapCache = (farmMap && typeof farmMap === 'object') ? farmMap : {};

        const list = [];
        const indexPatch = {};
        const nowTs = Date.now();

        Object.keys(adminShrineFarmMapCache).forEach(k => {
            const doc = adminShrineFarmMapCache[k];
            if (!doc || typeof doc !== 'object') return;
            const oid = String(doc.ownerId || k).trim();
            if (!oid || oid === '__GUEST_VIEWER__') return;
            const exp = Math.max(0, Number(doc.exp || 0));
            const level = computeAdminShrineLevelFromExp(exp);
            const name = String(doc.ownerName || `玩家_${oid}`);
            list.push({ id: oid, name, level, exp });
            indexPatch[oid] = {
                id: oid,
                name,
                level,
                exp,
                updatedAt: nowTs
            };
        });

        list.sort((a, b) => (b.level - a.level) || (b.exp - a.exp));
        const top10 = list.slice(0, 10);
        const top5 = top10.slice(0, 5);

        const coopPairs = [];
        if (coopMap && typeof coopMap === 'object') {
            Object.keys(coopMap).forEach(pk => {
                const cdoc = coopMap[pk];
                if (!cdoc || typeof cdoc !== 'object') return;
                const count = Math.max(0, Math.floor(Number(cdoc.completedCount || 0)));
                if (count <= 0) return;
                const usersObj = (cdoc.users && typeof cdoc.users === 'object') ? cdoc.users : {};
                const uids = Object.keys(usersObj).filter(Boolean);
                let idA = uids[0] || '';
                let idB = uids[1] || '';
                if ((!idA || !idB) && pk.includes('__')) {
                    const parts = pk.split('__');
                    idA = idA || parts[0] || '';
                    idB = idB || parts[1] || '';
                }
                if (!idA || !idB) return;
                const nameA = String((usersObj[idA] && usersObj[idA].name) || `玩家_${idA}`);
                const nameB = String((usersObj[idB] && usersObj[idB].name) || `玩家_${idB}`);
                coopPairs.push({
                    pairKey: pk,
                    idA,
                    nameA,
                    idB,
                    nameB,
                    completedCount: count,
                    updatedAt: Number(cdoc.updatedAt || 0)
                });
            });
        }
        coopPairs.sort((a, b) => (b.completedCount - a.completedCount) || (b.updatedAt - a.updatedAt));
        const coopTop10 = coopPairs.slice(0, 10);
        const coopTop5 = coopTop10.slice(0, 5);

        const slotKey = getAdminTaipei8HourSlotKey();

        const friendsLevelTop10 = top10.map(p => ({
            id: String(p.id || '').trim(),
            nickname: String(p.name || `玩家_${p.id}`).trim(),
            level: Math.max(1, Number(p.level || 1)),
            exp: Math.max(0, Number(p.exp || 0))
        }));
        const friendsCoopTop10 = coopTop10.map(c => ({
            pairKey: String(c.pairKey || '').trim(),
            idA: String(c.idA || '').trim(),
            idB: String(c.idB || '').trim(),
            nameA: String(c.nameA || `玩家_${c.idA}`).trim(),
            nameB: String(c.nameB || `玩家_${c.idB}`).trim(),
            coopCount: Math.max(0, Math.floor(Number(c.completedCount || 0))),
            updatedAt: Number(c.updatedAt || nowTs)
        }));

        const writeTasks = [
            putAdminShrineNode('yuelao_farm_leaderboard_8h', {
                slotKey,
                top5,
                top10,
                coopTop5,
                coopTop10,
                forceRefreshedAt: nowTs,
                updatedAt: nowTs
            }),
            putAdminShrineNode('yuelao_farm_friends_leaderboard_8h', {
                levelTop5: friendsLevelTop10.slice(0, 5),
                levelTop10: friendsLevelTop10,
                coopTop5: friendsCoopTop10.slice(0, 5),
                coopTop10: friendsCoopTop10,
                forceRefreshedAt: nowTs,
                updatedAt: nowTs
            })
        ];
        if (Object.keys(indexPatch).length > 0) {
            writeTasks.push(patchAdminShrineNode('yuelao_farm_index', indexPatch).catch(() => {}));
        }
        await Promise.all(writeTasks);

        try {
            localStorage.removeItem('yuelao_shrine_leaderboard_8h_v1');
            localStorage.removeItem('yuelao_shrine_leaderboard_8h_v2');
            localStorage.removeItem('yuelao_farm_friends_lb_8h_v2');
            localStorage.removeItem('yuelao_farm_friends_lb_8h_v3');
        } catch (e) {}

        const summaryLines = top10.length > 0
            ? top10.map((p, idx) => `${idx + 1}. ${p.name}（Lv.${p.level} / ${p.exp} EXP）`).join('\n')
            : '（目前尚無庭園紀錄）';

        if (typeof showAdminToast === 'function') {
            showAdminToast('🏆 已立即刷新前台與御花園 Top10 排行榜！');
        }
        alert(`🏆 已立即更新雲端前台與御花園 Top10 排行榜！\n\n目前最新前 10 名：\n${summaryLines}`);
    } catch (err) {
        alert(`⚠️ 刷新前台排行榜失敗：${(err && err.message) || '連線錯誤'}`);
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.textContent = origText;
        }
    }
}

async function deleteAdminShrineNode(path) {
    await adminShrineRequest(path, 'DELETE');
}

async function resetAllShrineGardenData() {
    const firstCheck = confirm('⚠️ 確定要清空全站御花園的所有測試資料嗎？\n\n此操作將會把雲端資料庫的：\n1. 所有玩家庭園紀錄（yuelao_farm）\n2. 御花園等級索引（yuelao_farm_index）\n3. 前台排行榜快照（yuelao_farm_leaderboard_8h）\n\n全部歸零清空（不影響主站會員帳號與好友聊天紀錄），讓正式服玩家重新開通起算！');
    if (!firstCheck) return;

    const secondCheck = prompt('請輸入「RESET」確認執行清空御花園資料：');
    if (String(secondCheck || '').trim().toUpperCase() !== 'RESET') {
        alert('已取消清空操作。');
        return;
    }

    const btn = document.getElementById('adminResetAllShrineBtn');
    const origText = btn ? btn.textContent : '🧹 清空御花園測試資料';
    if (btn) {
        btn.disabled = true;
        btn.textContent = '⏳ 清空中...';
    }

    try {
        await Promise.all([
            deleteAdminShrineNode('yuelao_farm'),
            deleteAdminShrineNode('yuelao_farm_index'),
            deleteAdminShrineNode('yuelao_farm_leaderboard_8h'),
            deleteAdminShrineNode('yuelao_farm_friends_leaderboard_8h').catch(() => {})
        ]);

        adminShrineFarmMapCache = {};
        adminShrineGbState = {
            loaded: false,
            query: '',
            messages: [],
            page: 1,
            pageSize: 5
        };

        try {
            localStorage.removeItem('yuelao_shrine_leaderboard_8h_v1');
            localStorage.removeItem('yuelao_farm_player_session_v1');
        } catch (e) {}

        const badgeEl = document.getElementById('adminShrineStatsBadge');
        if (badgeEl) badgeEl.textContent = '開通 0 人';
        const rankListEl = document.getElementById('adminShrineTopRankList');
        if (rankListEl) {
            rankListEl.innerHTML = '<div class="p-3 rounded-xl bg-white border border-pink-100 text-center text-gray-400">已清空所有測試資料，等待線上玩家重新開通 🌸</div>';
        }
        const editorBox = document.getElementById('adminShrinePlayerEditorBox');
        if (editorBox) editorBox.classList.add('hidden');
        renderAdminShrineGuestbookPaginated();

        if (typeof showAdminToast === 'function') {
            showAdminToast('🧹 已清空全站御花園測試資料，正式服已歸零重新開始！');
        }
        alert('✅ 已成功清空所有御花園測試資料！\n\n現在雲端御花園已完全歸零，線上正式玩家進入御花園時將從頭開通並重新累計排行榜。');
    } catch (err) {
        alert(`⚠️ 清空失敗：${(err && err.message) || '連線錯誤'}`);
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.textContent = origText;
        }
    }
}

// 改為按需手動點擊「🔄 讀取御花園資料」按鈕才載入整包資料，避免每次開啟後台自動下載造成流量負擔
document.addEventListener('DOMContentLoaded', () => {
    renderAdminShrineGuestbookPaginated();
});
