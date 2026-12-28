/* backend/teahouse-admin.js - 後台結緣茶屋等級排行榜與玩家茶屋金幣／經驗微調模組 */

const ADMIN_TEAHOUSE_LEVEL_EXP_REQ = [0, 1600, 2000, 4500, 6800, 9500, 13000, 17500, 23000, 30000, 38000];
const ADMIN_TEAHOUSE_STAGES = [
    { stage: 1, minLv: 1, title: '階段一：參道小茶攤' },
    { stage: 2, minLv: 3, title: '階段二：街角結緣屋' },
    { stage: 3, minLv: 5, title: '階段三：雅緻神社茶樓' },
    { stage: 4, minLv: 8, title: '階段四：名滿參道大茶莊' },
    { stage: 5, minLv: 10, title: '階段五：櫻花雅宴大茶樓' },
    { stage: 6, minLv: 13, title: '階段六：御膳御用名茶莊' }
];
const ADMIN_TEAHOUSE_COOP_NODE = 'yuelao_streets_coop_cafes';
const ADMIN_TEAHOUSE_FARM_NODE = 'yuelao_farm';
const ADMIN_TEAHOUSE_INDEX_NODE = 'yuelao_farm_index';

let adminTeahouseLeaderboardState = {
    allEntries: [],
    hasLoadedPersonal: false,
    hasLoadedCoop: false,
    typeFilter: '',   // 預設不選擇（''），不載入任何資料；可選 'ALL' | 'PERSONAL' | 'COOP'
    sortBy: 'level',
    keyword: '',
    page: 1,
    pageSize: '5',    // 預設每頁 5 筆（第一頁顯示 1~5 名，第二頁 6~10 名，以此類推）
    loading: false
};

let adminTeahouseTuneState = {
    mode: 'personal', // 'personal' | 'coop'
    targetId: '',     // playerId 或 coop roomId
    nickname: '',
    rawParentDoc: null,
    cafeDoc: null
};

function escapeTeahouseAdminHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function formatTeahouseAdminTime(tsVal) {
    const ts = Number(tsVal || 0);
    if (!ts || !Number.isFinite(ts)) return '--/-- --:--';
    const d = new Date(ts);
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const mi = String(d.getMinutes()).padStart(2, '0');
    return `${mm}/${dd} ${hh}:${mi}`;
}

function calcAdminTeahouseStageInfo(expVal) {
    let rem = Math.max(0, Math.floor(Number(expVal || 0)));
    let lv = 1;
    let nextReq = ADMIN_TEAHOUSE_LEVEL_EXP_REQ[1] || 1600;
    while (lv < 25) {
        const req = ADMIN_TEAHOUSE_LEVEL_EXP_REQ[lv] || (38000 + (lv - 10) * 10000);
        if (rem >= req) {
            rem -= req;
            lv += 1;
            nextReq = ADMIN_TEAHOUSE_LEVEL_EXP_REQ[lv] || (38000 + (lv - 10) * 10000);
        } else {
            nextReq = req;
            break;
        }
    }
    let stageObj = ADMIN_TEAHOUSE_STAGES[0];
    for (let i = 0; i < ADMIN_TEAHOUSE_STAGES.length; i++) {
        if (lv >= ADMIN_TEAHOUSE_STAGES[i].minLv) {
            stageObj = ADMIN_TEAHOUSE_STAGES[i];
        }
    }
    return {
        lv,
        xp: Math.max(0, Math.floor(Number(expVal || 0))),
        curLevelXp: rem,
        nextLevelReq: nextReq,
        stageTitle: stageObj.title
    };
}

function readLocalSandboxTeahouseData() {
    const farmMap = {};
    const indexMap = {};
    const coopMap = {};

    try {
        const rawTree = localStorage.getItem('yuelao_local_sandbox_farm_tree_v1');
        if (rawTree) {
            const parsed = JSON.parse(rawTree) || {};
            if (parsed.yuelao_farm && typeof parsed.yuelao_farm === 'object') {
                Object.assign(farmMap, parsed.yuelao_farm);
            }
            if (parsed.yuelao_farm_index && typeof parsed.yuelao_farm_index === 'object') {
                Object.assign(indexMap, parsed.yuelao_farm_index);
            }
            if (parsed.yuelao_streets_coop_cafes && typeof parsed.yuelao_streets_coop_cafes === 'object') {
                Object.assign(coopMap, parsed.yuelao_streets_coop_cafes);
            }
        }
    } catch (e) {}

    const ignoredKeyKeywords = ['leaderboard', 'index', 'session', 'random_visit', 'friends_lb', '_lb_', 'cache', 'snapshot', 'sandbox'];
    for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i) || '';
        if (k.startsWith('yuelao_farm_')) {
            const pid = k.slice('yuelao_farm_'.length).trim();
            const pidLower = pid.toLowerCase();
            if (!pid || pid === '__GUEST_VIEWER__' || ignoredKeyKeywords.some(kw => pidLower.includes(kw)) || /_v\d+$/i.test(pid)) {
                continue;
            }
            if (!farmMap[pid]) {
                try {
                    const doc = JSON.parse(localStorage.getItem(k) || 'null');
                    if (doc && typeof doc === 'object') farmMap[pid] = doc;
                } catch (e) {}
            }
        } else if (k.startsWith('yuelao_streets_autosave_v2_') && k.endsWith('_personal')) {
            const pid = k.slice('yuelao_streets_autosave_v2_'.length, -'_personal'.length).trim();
            if (pid && pid !== 'guest' && pid !== '__GUEST_VIEWER__') {
                try {
                    const cafeSnap = JSON.parse(localStorage.getItem(k) || 'null');
                    if (cafeSnap && typeof cafeSnap === 'object') {
                        if (!farmMap[pid]) farmMap[pid] = { ownerId: pid, ownerName: `茶屋店長_${pid.slice(-4)}`, streetsCafe: cafeSnap };
                        else if (!farmMap[pid].streetsCafe || Number(cafeSnap.updatedAt || 0) > Number(farmMap[pid].streetsCafe.updatedAt || 0)) {
                            farmMap[pid].streetsCafe = cafeSnap;
                        }
                    }
                } catch (e) {}
            }
        }
    }

    return { farmMap, indexMap, coopMap };
}

async function onAdminTeahouseTypeChange(nextType) {
    const val = ['ALL', 'PERSONAL', 'COOP'].includes(String(nextType)) ? String(nextType) : '';
    adminTeahouseLeaderboardState.typeFilter = val;
    adminTeahouseLeaderboardState.page = 1;

    if (!val) {
        renderAdminTeahouseLeaderboard();
        return;
    }

    const needPersonal = (val === 'ALL' || val === 'PERSONAL') && !adminTeahouseLeaderboardState.hasLoadedPersonal;
    const needCoop = (val === 'ALL' || val === 'COOP') && !adminTeahouseLeaderboardState.hasLoadedCoop;
    if (needPersonal || needCoop) {
        await refreshAdminTeahouseLeaderboard(false);
    } else {
        renderAdminTeahouseLeaderboard();
    }
}
window.onAdminTeahouseTypeChange = onAdminTeahouseTypeChange;

async function refreshAdminTeahouseLeaderboard(manualClick = false) {
    const selectedType = adminTeahouseLeaderboardState.typeFilter;
    if (!selectedType) {
        if (manualClick) {
            alert('請先在「🏮 類型」下拉選單選擇要檢視的門店類型！');
        }
        renderAdminTeahouseLeaderboard();
        return;
    }
    if (adminTeahouseLeaderboardState.loading) return;
    adminTeahouseLeaderboardState.loading = true;

    const btn = document.getElementById('adminTeahouseRefreshBtn');
    const badge = document.getElementById('adminTeahouseRankCountBadge');
    if (btn) {
        btn.disabled = true;
        btn.textContent = '⏳ 讀取中...';
    }
    if (badge) {
        badge.className = 'text-xs px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 font-bold';
        badge.textContent = '⏳ 載入排行榜資料中...';
    }

    try {
        const loadPersonal = selectedType === 'ALL' || selectedType === 'PERSONAL';
        const loadCoop = selectedType === 'ALL' || selectedType === 'COOP';

        const playerMap = new Map();
        // 保留先前已載入的另一類型資料，避免切換類型時重複下載
        adminTeahouseLeaderboardState.allEntries.forEach(item => {
            if (!item || !item.id) return;
            if (item.isCoop && !loadCoop) playerMap.set(item.id, item);
            if (!item.isCoop && !loadPersonal) playerMap.set(item.id, item);
        });

        const isSandbox = typeof CloudSync !== 'undefined' && CloudSync.isLocalSandboxMode();

        const hasVisitedTeahouse = (rawObj, isCoop) => {
            if (!rawObj || typeof rawObj !== 'object') return false;
            if (isCoop) return true;
            if (rawObj.teahouseVisited === true) return true;
            if (Number(rawObj.cafeExp || 0) > 0 || Boolean(String(rawObj.cafeShopName || '').trim())) return true;
            const cafe = (rawObj.streetsCafe && typeof rawObj.streetsCafe === 'object') ? rawObj.streetsCafe : null;
            if (!cafe) return false;
            if (cafe.visited === true) return true;
            const hasCustomShop = Boolean(String(cafe.shopName || '').trim());
            const hasProgress = Number(cafe.exp || 0) > 0 || Number(cafe.popularity || 100) !== 100 || Number(cafe.coins || 220) !== 220;
            return hasCustomShop || hasProgress;
        };

        const upsertEntry = (idKey, rawObj, isCoop = false) => {
            const idStr = String(idKey || '').trim();
            if (!idStr || idStr === '__GUEST_VIEWER__') return;
            if (!hasVisitedTeahouse(rawObj, isCoop)) return;
            const cafe = (!isCoop && rawObj && rawObj.streetsCafe && typeof rawObj.streetsCafe === 'object')
                ? rawObj.streetsCafe
                : (isCoop ? rawObj : null);

            const prev = playerMap.get(idStr) || {
                id: idStr,
                lookupQuery: idStr,
                isCoop,
                nickname: '',
                shopName: '',
                exp: 0,
                lv: 1,
                stageTitle: '階段一：參道小茶攤',
                popularity: 100,
                coins: 220,
                gridSize: 8,
                updatedAt: 0
            };

            const nick = isCoop
                ? String((rawObj && (rawObj.shopName || `${rawObj.member1Name || ''}×${rawObj.member2Name || ''} 雙人茶屋`)) || prev.nickname || '雙人結緣茶屋').trim()
                : String((rawObj && (rawObj.ownerName || rawObj.nickname || rawObj.name)) || prev.nickname || `茶屋店長_${idStr.slice(-4)}`).trim();

            const shopName = String(
                (cafe && cafe.shopName) || (rawObj && (rawObj.cafeShopName || rawObj.shopName)) || prev.shopName || (isCoop ? nick : `${nick}的茶屋`)
            ).trim();

            const rawExpNum = Math.floor(Number((cafe && cafe.exp) ?? (rawObj && (rawObj.cafeExp ?? rawObj.exp)) ?? 0));
            const rawCoinsNum = Math.floor(Number((cafe && cafe.coins) ?? (rawObj && (rawObj.cafeCoins ?? rawObj.coins)) ?? 220));
            const hasAdminOverride = Number((cafe && cafe.adminOverrideAt) || (rawObj && rawObj.adminOverrideAt) || 0) > 0;
            const expVal = hasAdminOverride ? Math.max(0, rawExpNum) : Math.max(prev.exp, rawExpNum);
            const rawPopNum = Math.floor(Number((cafe && cafe.popularity) ?? (rawObj && (rawObj.cafePopularity ?? rawObj.popularity)) ?? 100));
            const popVal = hasAdminOverride ? Math.max(0, rawPopNum) : Math.max(prev.popularity, rawPopNum);
            const coinsVal = hasAdminOverride ? Math.max(0, rawCoinsNum) : Math.max(prev.coins, rawCoinsNum);
            const gridVal = Math.max(
                prev.gridSize,
                Math.min(20, Math.floor(Number((cafe && cafe.gridSize) ?? (rawObj && rawObj.gridSize) ?? 8)))
            );
            const updatedAt = Math.max(
                prev.updatedAt,
                Number((cafe && cafe.updatedAt) ?? (rawObj && rawObj.updatedAt) ?? 0)
            );
            const stg = calcAdminTeahouseStageInfo(expVal);

            playerMap.set(idStr, {
                id: idStr,
                lookupQuery: idStr,
                isCoop,
                nickname: nick,
                shopName,
                exp: expVal,
                lv: stg.lv,
                stageTitle: stg.stageTitle,
                popularity: popVal,
                coins: coinsVal,
                gridSize: gridVal,
                updatedAt
            });
        };

        if (isSandbox) {
            const { farmMap, indexMap, coopMap } = readLocalSandboxTeahouseData();
            if (loadPersonal) {
                Object.entries(indexMap).forEach(([k, v]) => {
                    if (v && typeof v === 'object') upsertEntry(v.id || k, v, false);
                });
                Object.entries(farmMap).forEach(([k, v]) => {
                    if (v && typeof v === 'object') upsertEntry(v.ownerId || k, v, false);
                });
                adminTeahouseLeaderboardState.hasLoadedPersonal = true;
            }
            if (loadCoop) {
                Object.entries(coopMap).forEach(([k, v]) => {
                    if (v && typeof v === 'object') {
                        const rid = String(v.roomId || k).trim();
                        if (rid) upsertEntry(`coop__${rid}`, v, true);
                    }
                });
                adminTeahouseLeaderboardState.hasLoadedCoop = true;
            }
        } else if (typeof CloudSync !== 'undefined') {
            const tasks = [];
            if (loadPersonal) {
                tasks.push((async () => {
                    const fullFarmMap = await CloudSync.getNodeOnce(ADMIN_TEAHOUSE_FARM_NODE).catch(() => null);
                    if (fullFarmMap && typeof fullFarmMap === 'object' && Object.keys(fullFarmMap).length > 0) {
                        Object.entries(fullFarmMap).forEach(([k, v]) => {
                            if (v && typeof v === 'object') upsertEntry(v.ownerId || k, v, false);
                        });
                    } else {
                        const idxMap = await CloudSync.getNodeOnce(ADMIN_TEAHOUSE_INDEX_NODE).catch(() => null);
                        if (idxMap && typeof idxMap === 'object') {
                            Object.entries(idxMap).forEach(([k, v]) => {
                                if (v && typeof v === 'object') upsertEntry(v.id || k, v, false);
                            });
                        }
                    }
                    adminTeahouseLeaderboardState.hasLoadedPersonal = true;
                })());
            }
            if (loadCoop) {
                tasks.push((async () => {
                    const coopMap = await CloudSync.getNodeOnce(ADMIN_TEAHOUSE_COOP_NODE).catch(() => null);
                    if (coopMap && typeof coopMap === 'object') {
                        Object.entries(coopMap).forEach(([k, v]) => {
                            if (v && typeof v === 'object') {
                                const rid = String(v.roomId || k).trim();
                                if (rid) upsertEntry(`coop__${rid}`, v, true);
                            }
                        });
                    }
                    adminTeahouseLeaderboardState.hasLoadedCoop = true;
                })());
            }
            await Promise.all(tasks);
        }

        adminTeahouseLeaderboardState.allEntries = Array.from(playerMap.values());
        renderAdminTeahouseLeaderboard();
    } catch (err) {
        console.error('載入茶屋等級排行榜失敗', err);
        const tbody = document.getElementById('adminTeahouseRankTableBody');
        if (tbody) {
            tbody.innerHTML = `<tr><td colspan="10" class="py-6 text-center text-rose-600 font-bold">❌ 讀取茶屋排行榜失敗，請確認權限或稍後重試。</td></tr>`;
        }
    } finally {
        adminTeahouseLeaderboardState.loading = false;
        if (btn) {
            btn.disabled = false;
            btn.textContent = '↻ 刷新排行榜';
        }
    }
}
window.refreshAdminTeahouseLeaderboard = refreshAdminTeahouseLeaderboard;

async function syncAdminTeahouseFrontLeaderboardSnapshot() {
    const btn = document.getElementById('adminTeahouseSyncFrontBtn');
    const originalText = btn ? btn.textContent : '🏆 同步刷新前台茶屋排行快照';
    if (btn) {
        btn.disabled = true;
        btn.textContent = '⏳ 同步中...';
    }
    try {
        // 若尚未載入「全部門店」，先自動切換為 ALL 並重新整理後台列表
        if (adminTeahouseLeaderboardState.typeFilter !== 'ALL') {
            adminTeahouseLeaderboardState.typeFilter = 'ALL';
            const typeSel = document.getElementById('adminTeahouseTypeFilter');
            if (typeSel) typeSel.value = 'ALL';
        }
        await refreshAdminTeahouseLeaderboard(false);

        // 將後台最新計算出的全部門店（個人＋雙人）排行快照直接寫回雲端，讓前台立即讀取到最新排名
        const allEntries = Array.isArray(adminTeahouseLeaderboardState.allEntries)
            ? adminTeahouseLeaderboardState.allEntries.slice()
            : [];
        allEntries.sort((a, b) => {
            if (Number(b.popularity || 0) !== Number(a.popularity || 0)) return Number(b.popularity || 0) - Number(a.popularity || 0);
            if (Number(b.exp || 0) !== Number(a.exp || 0)) return Number(b.exp || 0) - Number(a.exp || 0);
            if (Number(b.lv || 0) !== Number(a.lv || 0)) return Number(b.lv || 0) - Number(a.lv || 0);
            return String(a.id || '').localeCompare(String(b.id || ''));
        });

        const nowTs = Date.now();
        const frontEntries = allEntries.map((item, idx) => ({
            id: String(item.id || ''),
            roomId: item.isCoop ? String(item.id || '').replace(/^coop__/, '') : '',
            nickname: String(item.nickname || ''),
            shopName: String(item.shopName || ''),
            popularity: Math.max(100, Math.round(Number(item.popularity || 100))),
            exp: Math.max(0, Math.round(Number(item.exp || 0))),
            lv: Math.max(1, Math.round(Number(item.lv || 1))),
            coins: Math.max(0, Math.round(Number(item.coins || 0))),
            gridSize: Math.max(8, Math.round(Number(item.gridSize || 8))),
            isCoopShop: Boolean(item.isCoop),
            rank: idx + 1
        }));

        if (typeof CloudSync !== 'undefined' && typeof CloudSync.writeNode === 'function') {
            await CloudSync.writeNode('yuelao_streets_global_leaderboard', {
                updatedAt: nowTs,
                fetchedAt: nowTs,
                count: frontEntries.length,
                entries: frontEntries
            });
        } else if (typeof CloudSync !== 'undefined' && typeof CloudSync.patchNode === 'function') {
            await CloudSync.patchNode('yuelao_streets_global_leaderboard', {
                updatedAt: nowTs,
                fetchedAt: nowTs,
                count: frontEntries.length,
                entries: frontEntries
            });
        }

        // 清除本機茶屋排行快取（含新版 yuelao_streets_global_leaderboard_v2）
        try {
            const keysToClear = [];
            for (let i = 0; i < localStorage.length; i++) {
                const k = localStorage.key(i) || '';
                if (k && (k.includes('teahouse_lb') || k.includes('teahouse_rank') || k.includes('rs_global_lb') || k.includes('restaurant_lb') || k.includes('yuelao_streets_global_leaderboard'))) {
                    keysToClear.push(k);
                }
            }
            keysToClear.forEach(k => localStorage.removeItem(k));
        } catch (e) {}

        const count = frontEntries.length;
        const timeStr = new Date().toLocaleTimeString('zh-TW', { hour12: false });
        if (typeof showAdminToast === 'function') {
            showAdminToast(`🏆 已將茶屋排行榜快照寫回雲端（共 ${count} 間門店，${timeStr}）`);
        }
        alert(`🏆 已完成同步刷新並寫入雲端前台快照！\n\n目前共寫入 ${count} 間門店（更新時間：${timeStr}）。\n前台茶屋重新整理後將立即顯示最新排名。`);
    } catch (err) {
        console.error('同步刷新前台茶屋排行快照失敗', err);
        alert(`⚠️ 同步刷新失敗：${(err && err.message) || '連線錯誤'}`);
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.textContent = originalText;
        }
    }
}
window.syncAdminTeahouseFrontLeaderboardSnapshot = syncAdminTeahouseFrontLeaderboardSnapshot;


function onAdminTeahouseFilterChange() {
    const sortSel = document.getElementById('adminTeahouseSortBy');
    adminTeahouseLeaderboardState.sortBy = sortSel ? sortSel.value : 'level';
    adminTeahouseLeaderboardState.page = 1;
    renderAdminTeahouseLeaderboard();
}
window.onAdminTeahouseFilterChange = onAdminTeahouseFilterChange;

function onAdminTeahousePageSizeChange(val) {
    adminTeahouseLeaderboardState.pageSize = ['5', '10', '20', '50', 'all'].includes(String(val)) ? String(val) : '5';
    adminTeahouseLeaderboardState.page = 1;
    renderAdminTeahouseLeaderboard();
}
window.onAdminTeahousePageSizeChange = onAdminTeahousePageSizeChange;

function onAdminTeahouseRankSearch(val) {
    adminTeahouseLeaderboardState.keyword = String(val || '').trim();
    adminTeahouseLeaderboardState.page = 1;
    const clearBtn = document.getElementById('clearAdminTeahouseRankSearchBtn');
    if (clearBtn) clearBtn.classList.toggle('hidden', adminTeahouseLeaderboardState.keyword === '');
    renderAdminTeahouseLeaderboard();
}
window.onAdminTeahouseRankSearch = onAdminTeahouseRankSearch;

function clearAdminTeahouseRankSearch() {
    adminTeahouseLeaderboardState.keyword = '';
    adminTeahouseLeaderboardState.page = 1;
    const inp = document.getElementById('adminTeahouseRankSearchInput');
    if (inp) inp.value = '';
    const clearBtn = document.getElementById('clearAdminTeahouseRankSearchBtn');
    if (clearBtn) clearBtn.classList.add('hidden');
    renderAdminTeahouseLeaderboard();
}
window.clearAdminTeahouseRankSearch = clearAdminTeahouseRankSearch;

function goToAdminTeahouseRankPage(pageNum) {
    const target = parseInt(pageNum, 10);
    if (isNaN(target) || target < 1) return;
    adminTeahouseLeaderboardState.page = target;
    renderAdminTeahouseLeaderboard();
}
window.goToAdminTeahouseRankPage = goToAdminTeahouseRankPage;

function renderAdminTeahouseLeaderboard() {
    const tbody = document.getElementById('adminTeahouseRankTableBody');
    const badge = document.getElementById('adminTeahouseRankCountBadge');
    const pageBar = document.getElementById('adminTeahouseRankPagination');
    if (!tbody) return;

    const { allEntries, typeFilter, sortBy, keyword, pageSize } = adminTeahouseLeaderboardState;

    // 類型默認不選擇時，也不顯示任何資料
    if (!typeFilter) {
        if (badge) {
            badge.className = 'text-xs px-2.5 py-1 rounded-full bg-gray-100 text-gray-700 font-bold';
            badge.textContent = '尚未選擇類型（0 資料庫讀取）';
        }
        tbody.innerHTML = `<tr><td colspan="10" class="py-8 text-center text-gray-400">👆 請先於上方「🏮 類型」選擇門店類型，系統才會載入排行榜資料</td></tr>`;
        if (pageBar) pageBar.innerHTML = '';
        return;
    }

    let list = allEntries.slice();

    if (typeFilter === 'PERSONAL') {
        list = list.filter(item => !item.isCoop);
    } else if (typeFilter === 'COOP') {
        list = list.filter(item => item.isCoop);
    }

    if (keyword) {
        const kw = keyword.toLowerCase();
        list = list.filter(item =>
            item.id.toLowerCase().includes(kw) ||
            item.nickname.toLowerCase().includes(kw) ||
            item.shopName.toLowerCase().includes(kw)
        );
    }

    list.sort((a, b) => {
        if (sortBy === 'popularity') {
            if (b.popularity !== a.popularity) return b.popularity - a.popularity;
            if (b.lv !== a.lv) return b.lv - a.lv;
            return b.exp - a.exp;
        }
        if (sortBy === 'coins') {
            if (b.coins !== a.coins) return b.coins - a.coins;
            if (b.lv !== a.lv) return b.lv - a.lv;
            return b.exp - a.exp;
        }
        // 預設：等級優先（Lv → EXP → 人氣值）
        if (b.lv !== a.lv) return b.lv - a.lv;
        if (b.exp !== a.exp) return b.exp - a.exp;
        if (b.popularity !== a.popularity) return b.popularity - a.popularity;
        return a.id.localeCompare(b.id);
    });

    if (badge) {
        badge.className = 'text-xs px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 font-bold';
        badge.textContent = `共 ${list.length} 間茶屋`;
    }

    if (list.length === 0) {
        tbody.innerHTML = `<tr><td colspan="10" class="py-8 text-center text-gray-400">目前沒有符合篩選條件的茶屋紀錄</td></tr>`;
        if (pageBar) pageBar.innerHTML = '';
        return;
    }

    const totalCount = list.length;
    const perPage = pageSize === 'all' ? totalCount : Math.max(1, parseInt(pageSize, 10) || 5);
    const totalPages = Math.max(1, Math.ceil(totalCount / perPage));
    if (adminTeahouseLeaderboardState.page > totalPages) {
        adminTeahouseLeaderboardState.page = totalPages;
    }
    const curPage = adminTeahouseLeaderboardState.page;
    const startIdx = (curPage - 1) * perPage;
    const slice = list.slice(startIdx, startIdx + perPage);

    tbody.innerHTML = slice.map((item, idx) => {
        const rank = startIdx + idx + 1;
        const medal = rank === 1 ? '🥇 第 1 名' : (rank === 2 ? '🥈 第 2 名' : (rank === 3 ? '🥉 第 3 名' : `第 ${rank} 名`));
        const rankBadgeCls = rank === 1
            ? 'bg-amber-500 text-white'
            : (rank === 2 ? 'bg-slate-500 text-white' : (rank === 3 ? 'bg-amber-700 text-white' : 'bg-pink-100 text-[#8f4452]'));
        const typeTag = item.isCoop
            ? `<span class="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[11px] font-bold whitespace-nowrap">💞 雙人合夥</span>`
            : `<span class="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold whitespace-nowrap">👤 個人茶屋</span>`;

        return `
            <tr>
                <td class="py-2.5 px-3 text-center">
                    <span class="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold tabular-nums whitespace-nowrap ${rankBadgeCls}">${medal}</span>
                </td>
                <td class="py-2.5 px-3">${typeTag}</td>
                <td class="py-2.5 px-3">
                    <div class="font-bold text-[#4a3228]">${escapeTeahouseAdminHtml(item.nickname)}</div>
                    <div class="text-[10px] font-mono text-gray-400">ID: ${escapeTeahouseAdminHtml(item.id)}</div>
                </td>
                <td class="py-2.5 px-3 font-semibold text-[#8f4452]">${escapeTeahouseAdminHtml(item.shopName)}</td>
                <td class="py-2.5 px-3 text-center">
                    <span class="px-2 py-0.5 rounded-full bg-rose-500 text-white text-[11px] font-bold tabular-nums">Lv.${item.lv}</span>
                    <div class="text-[10px] text-gray-500 mt-0.5">${escapeTeahouseAdminHtml(item.stageTitle.replace(/^階段[一二三四]：/, ''))}</div>
                </td>
                <td class="py-2.5 px-3 text-right font-bold text-[#4a3228] tabular-nums">${item.exp.toLocaleString()}</td>
                <td class="py-2.5 px-3 text-right font-bold text-rose-600 tabular-nums">♥ ${item.popularity.toLocaleString()}</td>
                <td class="py-2.5 px-3 text-right font-bold text-amber-700 tabular-nums">$${item.coins.toLocaleString()}</td>
                <td class="py-2.5 px-3 text-center font-mono text-[11px] text-gray-600">${item.gridSize}×${item.gridSize}</td>
                <td class="py-2.5 px-3 text-center">
                    <button type="button" onclick="quickSelectTeahouseForTune('${escapeTeahouseAdminHtml(item.lookupQuery)}')"
                        class="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold shadow-[0_1px_1px_rgba(0,0,0,0.05)] transition whitespace-nowrap">
                        ✏️ 查詢微調
                    </button>
                </td>
            </tr>
        `;
    }).join('');

    if (pageBar) {
        if (totalPages <= 1) {
            pageBar.innerHTML = `<span>顯示第 1 ～ ${totalCount} 名（共 ${totalCount} 名）</span>`;
        } else {
            pageBar.innerHTML = `
                <span>顯示第 ${startIdx + 1} ～ ${Math.min(totalCount, startIdx + perPage)} 名（共 ${totalCount} 名，第 ${curPage} / ${totalPages} 頁）</span>
                <div class="flex items-center gap-1.5">
                    <button type="button" onclick="goToAdminTeahouseRankPage(${curPage - 1})" ${curPage <= 1 ? 'disabled' : ''}
                        class="px-2.5 py-1 rounded-lg bg-white border border-pink-200 font-bold text-[#8f4452] disabled:opacity-40">◀ 上一頁</button>
                    <button type="button" onclick="goToAdminTeahouseRankPage(${curPage + 1})" ${curPage >= totalPages ? 'disabled' : ''}
                        class="px-2.5 py-1 rounded-lg bg-white border border-pink-200 font-bold text-[#8f4452] disabled:opacity-40">下一頁 ▶</button>
                </div>
            `;
        }
    }
}

function quickSelectTeahouseForTune(queryId) {
    const inp = document.getElementById('adminTeahouseLookupInput');
    if (inp) inp.value = String(queryId || '').trim();
    const anchor = document.getElementById('adminTeahouseTuneAnchor');
    if (anchor && typeof anchor.scrollIntoView === 'function') {
        anchor.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    adminLookupPlayerTeahouse();
}
window.quickSelectTeahouseForTune = quickSelectTeahouseForTune;

function buildDefaultNormalizedTeahouseDoc(rawCafe, fallbackExp = 0) {
    const c = (rawCafe && typeof rawCafe === 'object') ? rawCafe : {};
    return {
        ...c,
        coins: Math.max(0, Math.floor(Number(c.coins ?? 220))),
        exp: Math.max(0, Math.floor(Number(c.exp ?? fallbackExp ?? 0))),
        updatedAt: Number(c.updatedAt || 0)
    };
}

async function adminLookupPlayerTeahouse(e) {
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    const inp = document.getElementById('adminTeahouseLookupInput');
    const btn = document.getElementById('adminTeahouseLookupBtn');
    const badge = document.getElementById('adminTeahouseTuneStatusBadge');
    const bodyEl = document.getElementById('adminTeahouseTuneBody');
    const rawQuery = inp ? inp.value.trim() : '';

    if (!rawQuery) {
        alert('請先輸入玩家 ID、5 碼通行碼、暱稱關鍵字或 coop__房間ID！');
        return;
    }

    if (btn) {
        btn.disabled = true;
        btn.textContent = '⏳ 查詢中...';
    }

    try {
        const isSandbox = typeof CloudSync !== 'undefined' && CloudSync.isLocalSandboxMode();

        // 支援直接查詢雙人合夥店（coop__房間ID）
        if (rawQuery.startsWith('coop__')) {
            const roomId = rawQuery.slice('coop__'.length).trim();
            let coopDoc = null;
            if (isSandbox) {
                const { coopMap } = readLocalSandboxTeahouseData();
                coopDoc = coopMap[roomId] || null;
            } else if (typeof CloudSync !== 'undefined') {
                coopDoc = await CloudSync.getNodeOnce(`${ADMIN_TEAHOUSE_COOP_NODE}/${roomId}`);
            }

            if (!coopDoc || typeof coopDoc !== 'object') {
                if (badge) badge.textContent = '查無雙人合夥店';
                if (bodyEl) bodyEl.classList.add('hidden');
                alert(`查無房間 ID 為「${roomId}」的雙人合夥店資料。`);
                return;
            }

            const title = String(coopDoc.shopName || `${coopDoc.member1Name || ''}×${coopDoc.member2Name || ''} 雙人茶屋`).trim();
            adminTeahouseTuneState = {
                mode: 'coop',
                targetId: roomId,
                nickname: title,
                rawParentDoc: coopDoc,
                cafeDoc: buildDefaultNormalizedTeahouseDoc(coopDoc, 0)
            };
            renderAdminTeahouseTuneForm();
            return;
        }

        // 查詢個人玩家茶屋
        let targetPid = '';
        let targetNickname = '';
        let farmDoc = null;

        if (isSandbox) {
            const { farmMap } = readLocalSandboxTeahouseData();
            if (farmMap[rawQuery]) {
                targetPid = rawQuery;
                farmDoc = farmMap[rawQuery];
                targetNickname = String(farmDoc.ownerName || farmDoc.nickname || `茶屋店長_${rawQuery}`);
            } else {
                const kwLower = rawQuery.toLowerCase();
                for (const [pid, fdoc] of Object.entries(farmMap)) {
                    if (!fdoc || typeof fdoc !== 'object') continue;
                    const nick = String(fdoc.ownerName || fdoc.nickname || '').toLowerCase();
                    const shop = String((fdoc.streetsCafe && fdoc.streetsCafe.shopName) || '').toLowerCase();
                    if (pid.toLowerCase() === kwLower || nick.includes(kwLower) || shop.includes(kwLower)) {
                        targetPid = pid;
                        farmDoc = fdoc;
                        targetNickname = String(fdoc.ownerName || fdoc.nickname || `茶屋店長_${pid}`);
                        break;
                    }
                }
            }
        } else if (typeof CloudSync !== 'undefined') {
            // 1. 先嘗試直接以玩家 ID 查詢 yuelao_farm/{rawQuery}
            const directFarm = await CloudSync.getNodeOnce(`${ADMIN_TEAHOUSE_FARM_NODE}/${rawQuery}`);
            if (directFarm && typeof directFarm === 'object') {
                targetPid = rawQuery;
                farmDoc = directFarm;
                targetNickname = String(directFarm.ownerName || directFarm.nickname || `茶屋店長_${rawQuery}`);
            } else {
                // 2. 從主站成員索引（yuelao_user_index / yuelao_users）與茶屋索引比對 ID、5 碼通行碼或暱稱
                const [usersIdx, farmIdx] = await Promise.all([
                    CloudSync.getNodeOnce('yuelao_user_index').catch(() => null),
                    CloudSync.getNodeOnce(ADMIN_TEAHOUSE_INDEX_NODE).catch(() => null)
                ]);
                const kwLower = rawQuery.toLowerCase();
                const searchSources = [usersIdx, farmIdx].filter(x => x && typeof x === 'object');
                for (const srcMap of searchSources) {
                    if (targetPid) break;
                    for (const [uid, udoc] of Object.entries(srcMap)) {
                        if (!udoc || typeof udoc !== 'object') continue;
                        const idStr = String(udoc.id || uid).trim();
                        const nickStr = String(udoc.nickname || udoc.ownerName || '').trim();
                        const codeStr = String(udoc.passcode || udoc.backupCode || udoc.code || '').trim();
                        const shopStr = String(udoc.cafeShopName || '').trim();
                        if (
                            idStr === rawQuery ||
                            (codeStr && codeStr.toLowerCase() === kwLower) ||
                            nickStr.toLowerCase() === kwLower ||
                            (kwLower.length >= 2 && (nickStr.toLowerCase().includes(kwLower) || shopStr.toLowerCase().includes(kwLower)))
                        ) {
                            targetPid = idStr;
                            targetNickname = nickStr || `茶屋店長_${idStr}`;
                            break;
                        }
                    }
                }
            }
        }

        if (!targetPid) {
            if (badge) badge.textContent = '查無此玩家';
            if (bodyEl) bodyEl.classList.add('hidden');
            alert(`查無符合「${rawQuery}」的玩家資料，請確認玩家 ID、5 碼通行碼或暱稱是否正確。`);
            return;
        }

        if (!farmDoc && !isSandbox && typeof CloudSync !== 'undefined') {
            farmDoc = await CloudSync.getNodeOnce(`${ADMIN_TEAHOUSE_FARM_NODE}/${targetPid}`);
        }

        if (!farmDoc || typeof farmDoc !== 'object') {
            if (badge) badge.textContent = '尚未開啟茶屋／庭園';
            if (bodyEl) bodyEl.classList.add('hidden');
            alert(`玩家「${targetNickname}（ID: ${targetPid}）」尚未建立茶屋／御花園存檔。`);
            return;
        }

        const rawCafeObj = (farmDoc.streetsCafe && typeof farmDoc.streetsCafe === 'object') ? farmDoc.streetsCafe : null;
        const hasCafeRecord = Boolean(
            rawCafeObj && (
                rawCafeObj.visited === true ||
                Boolean(String(rawCafeObj.shopName || '').trim()) ||
                Number(rawCafeObj.exp || 0) > 0 ||
                Number(rawCafeObj.popularity || 100) !== 100 ||
                Number(rawCafeObj.coins || 220) !== 220
            )
        );
        if (!hasCafeRecord) {
            if (badge) badge.textContent = '尚未訪問茶屋';
            if (bodyEl) bodyEl.classList.add('hidden');
            alert(`玩家「${targetNickname}（ID: ${targetPid}）」尚未訪問過結緣茶屋，尚未建立茶屋資料。`);
            return;
        }
        const cafeObj = buildDefaultNormalizedTeahouseDoc(rawCafeObj, 0);
        adminTeahouseTuneState = {
            mode: 'personal',
            targetId: targetPid,
            nickname: String(farmDoc.ownerName || farmDoc.nickname || targetNickname || `茶屋店長_${targetPid}`),
            rawParentDoc: farmDoc,
            cafeDoc: cafeObj
        };

        renderAdminTeahouseTuneForm();
    } catch (err) {
        console.error('查詢玩家茶屋失敗', err);
        alert('❌ 查詢玩家茶屋失敗，請稍後再試。');
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.textContent = '🔍 查詢玩家茶屋';
        }
    }
}
window.adminLookupPlayerTeahouse = adminLookupPlayerTeahouse;

function onAdminTeahouseExpInputChange(val) {
    const expNum = Math.max(0, Math.floor(Number(val || 0)));
    const stg = calcAdminTeahouseStageInfo(expNum);
    const previewEl = document.getElementById('adminTeahouseLiveLevelPreview');
    if (previewEl) {
        previewEl.textContent = `預覽等級：Lv.${stg.lv}（${stg.stageTitle}｜本級進度 ${stg.curLevelXp}/${stg.nextLevelReq}）`;
    }
}
window.onAdminTeahouseExpInputChange = onAdminTeahouseExpInputChange;

function adminPresetTeahouseExp(targetExp) {
    const expInp = document.getElementById('adminTeahouseEditExp');
    if (expInp) {
        expInp.value = String(Math.max(0, Math.floor(Number(targetExp || 0))));
        onAdminTeahouseExpInputChange(expInp.value);
    }
}
window.adminPresetTeahouseExp = adminPresetTeahouseExp;

function renderAdminTeahouseTuneForm() {
    const { mode, targetId, nickname, cafeDoc } = adminTeahouseTuneState;
    const badge = document.getElementById('adminTeahouseTuneStatusBadge');
    const bodyEl = document.getElementById('adminTeahouseTuneBody');
    const headerEl = document.getElementById('adminTeahousePlayerHeader');
    const subEl = document.getElementById('adminTeahousePlayerSub');
    if (!cafeDoc || !bodyEl) return;

    const isCoop = mode === 'coop';
    if (badge) badge.textContent = `已載入：${nickname}`;
    bodyEl.classList.remove('hidden');

    const stg = calcAdminTeahouseStageInfo(cafeDoc.exp);
    if (headerEl) {
        headerEl.textContent = isCoop
            ? `💞 雙人合夥店：${nickname}（房間 ID：${targetId}）`
            : `🍵 ${nickname}（玩家 ID：${targetId}）`;
    }
    if (subEl) {
        const updatedText = cafeDoc.updatedAt ? formatTeahouseAdminTime(cafeDoc.updatedAt) : '--/-- --:--';
        const popDisplay = Math.max(0, Math.floor(Number(cafeDoc.popularity ?? 100)));
        subEl.textContent = `最後存檔時間：${updatedText} ｜ 茶屋 Lv.${stg.lv}（EXP ${cafeDoc.exp.toLocaleString()}）・資金 $${cafeDoc.coins.toLocaleString()}・人氣 ♥ ${popDisplay.toLocaleString()}`;
    }

    onAdminTeahouseExpInputChange(cafeDoc.exp);

    const coinsInp = document.getElementById('adminTeahouseEditCoins');
    const expInp = document.getElementById('adminTeahouseEditExp');
    const popInp = document.getElementById('adminTeahouseEditPopularity');
    if (coinsInp) coinsInp.value = String(cafeDoc.coins);
    if (expInp) expInp.value = String(cafeDoc.exp);
    if (popInp) popInp.value = String(Math.max(0, Math.floor(Number(cafeDoc.popularity ?? 100))));
}


function isAdminStorageQuotaError(err) {
    return Boolean(
        err && (
            err.name === 'QuotaExceededError' ||
            err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
            err.code === 22 ||
            err.code === 1014
        )
    );
}

function slimAdminCafeForStorage(cafeObj) {
    if (!cafeObj || typeof cafeObj !== 'object') return cafeObj;
    const { simSnapshot: _omitDupSnap, ...slimRoot } = cafeObj;
    if (slimRoot.floor2 && typeof slimRoot.floor2 === 'object' && 'simSnapshot' in slimRoot.floor2) {
        const { simSnapshot: _omitF2DupSnap, ...slimF2 } = slimRoot.floor2;
        slimRoot.floor2 = slimF2;
    }
    return slimRoot;
}

function pruneObsoleteAdminTeahouseAutosaves() {
    try {
        const keysToDrop = [];
        for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i) || '';
            if (
                k.startsWith('yuelao_rs_autosave_') ||
                k.startsWith('yuelao_streets_autosave_v1_') ||
                (k.startsWith('yuelao_streets_autosave_v2_') && !k.endsWith('_personal') && !k.includes('coop_'))
            ) {
                keysToDrop.push(k);
            }
        }
        keysToDrop.forEach(k => localStorage.removeItem(k));
    } catch (e) {}
}

function safeAdminSetLocalItem(key, valueStr) {
    try {
        localStorage.setItem(key, valueStr);
        return true;
    } catch (err) {
        if (isAdminStorageQuotaError(err)) {
            pruneObsoleteAdminTeahouseAutosaves();
            try {
                localStorage.setItem(key, valueStr);
                return true;
            } catch (retryErr) {
                console.warn('略過後台本機快取寫入（localStorage 空間已滿）：', key, retryErr);
                return false;
            }
        }
        console.warn('後台本機快取寫入失敗：', key, err);
        return false;
    }
}

async function adminSavePlayerTeahouseTune() {
    const { mode, targetId, nickname, rawParentDoc, cafeDoc } = adminTeahouseTuneState;
    if (!targetId || !cafeDoc) {
        alert('請先查詢並載入茶屋資料！');
        return;
    }

    const saveBtn = document.getElementById('adminTeahouseSaveBtn');
    const getNum = (id, minVal, maxVal = Infinity, fallback = 0) => {
        const el = document.getElementById(id);
        const n = el ? Number(el.value) : fallback;
        if (!Number.isFinite(n)) return fallback;
        return Math.max(minVal, Math.min(maxVal, Math.floor(n)));
    };

    const nextCoins = getNum('adminTeahouseEditCoins', 0, 999999999, 0);
    const nextExp = getNum('adminTeahouseEditExp', 0, 999999999, 0);
    const nextPopularity = getNum('adminTeahouseEditPopularity', 0, 999999999, 100);

    const overrideTs = Date.now();
    const updatedCafeFields = {
        coins: nextCoins,
        exp: nextExp,
        popularity: nextPopularity,
        adminOverrideAt: overrideTs,
        updatedAt: overrideTs
    };

    if (saveBtn) {
        saveBtn.disabled = true;
        saveBtn.textContent = '⏳ 儲存中...';
    }

    try {
        const isSandbox = typeof CloudSync !== 'undefined' && CloudSync.isLocalSandboxMode();
        const isCoop = mode === 'coop';

        if (isCoop) {
            if (!isSandbox && typeof CloudSync !== 'undefined') {
                await CloudSync.patchNode(`${ADMIN_TEAHOUSE_COOP_NODE}/${targetId}`, updatedCafeFields);
            } else {
                const rawTree = localStorage.getItem('yuelao_local_sandbox_farm_tree_v1');
                const tree = rawTree ? (JSON.parse(rawTree) || {}) : {};
                if (!tree.yuelao_streets_coop_cafes) tree.yuelao_streets_coop_cafes = {};
                tree.yuelao_streets_coop_cafes[targetId] = slimAdminCafeForStorage({ ...(rawParentDoc || {}), ...updatedCafeFields });
                safeAdminSetLocalItem('yuelao_local_sandbox_farm_tree_v1', JSON.stringify(tree));
            }
        } else {
            const mergedCafe = slimAdminCafeForStorage({ ...cafeDoc, ...updatedCafeFields });
            if (!isSandbox && typeof CloudSync !== 'undefined') {
                // 僅寫入該玩家自己的 yuelao_farm/{pid}/streetsCafe 的 coins 與 exp 欄位
                await CloudSync.patchNode(`${ADMIN_TEAHOUSE_FARM_NODE}/${targetId}/streetsCafe`, {
                    ...updatedCafeFields,
                    visited: true
                });
                await CloudSync.patchNode(`${ADMIN_TEAHOUSE_INDEX_NODE}/${targetId}`, {
                    id: targetId,
                    nickname,
                    cafeExp: nextExp,
                    cafeCoins: nextCoins,
                    cafePopularity: nextPopularity,
                    adminOverrideAt: overrideTs,
                    updatedAt: overrideTs,
                    teahouseVisited: true
                }).catch(() => {});
            } else {
                const mergedFarm = { ...(rawParentDoc || {}), streetsCafe: mergedCafe };
                try {
                    const rawTree = localStorage.getItem('yuelao_local_sandbox_farm_tree_v1');
                    const tree = rawTree ? (JSON.parse(rawTree) || {}) : {};
                    if (!tree.yuelao_farm) tree.yuelao_farm = {};
                    tree.yuelao_farm[targetId] = mergedFarm;
                    safeAdminSetLocalItem('yuelao_local_sandbox_farm_tree_v1', JSON.stringify(tree));
                } catch (e) {}
                pruneObsoleteAdminTeahouseAutosaves();
                const _farmLocalOk = safeAdminSetLocalItem(`yuelao_farm_${targetId}`, JSON.stringify(mergedFarm));
                const _autoLocalOk = safeAdminSetLocalItem(`yuelao_streets_autosave_v2_${targetId}_personal`, JSON.stringify(mergedCafe));
                if (!_farmLocalOk && !_autoLocalOk) {
                    console.warn('localStorage 已滿，無法寫入本機沙盒快取；建議先清除舊帳號快取。');
                }
            }
        }

        adminTeahouseTuneState.cafeDoc = { ...cafeDoc, ...updatedCafeFields };
        renderAdminTeahouseTuneForm();
        if (adminTeahouseLeaderboardState.typeFilter) {
            await refreshAdminTeahouseLeaderboard(false);
        }

        const nextStg = calcAdminTeahouseStageInfo(nextExp);
        if (typeof appendLog === 'function') {
            appendLog(`<span class="text-emerald-300">[茶屋數值微調]</span> 已微調「<strong>${escapeTeahouseAdminHtml(nickname)}</strong>（${isCoop ? '雙人店' : 'ID'}: ${escapeTeahouseAdminHtml(targetId)}）」茶屋數值（Lv.${nextStg.lv} / EXP ${nextExp} / 資金 $${nextCoins} / 人氣 ♥ ${nextPopularity}）。`);
        }
        alert(`✅ 已成功儲存「${nickname}」的茶屋數值微調！\n目前等級：Lv.${nextStg.lv}（EXP ${nextExp.toLocaleString()}）｜資金 $${nextCoins.toLocaleString()}｜人氣 ♥ ${nextPopularity.toLocaleString()}`);
    } catch (err) {
        console.error('儲存玩家茶屋數值微調失敗', err);
        alert('❌ 儲存失敗，請檢查網路或管理員權限後再試。');
    } finally {
        if (saveBtn) {
            saveBtn.disabled = false;
            saveBtn.textContent = '💾 儲存數值微調';
        }
    }
}
window.adminSavePlayerTeahouseTune = adminSavePlayerTeahouseTune;


async function clearAllAdminTeahouseData() {
    const firstOk = confirm(
        '⚠️ 確定要「一鍵清除所有結緣茶屋資料」嗎？\n\n' +
        '清除範圍：\n' +
        '1. 所有玩家的個人茶屋存檔與排行紀錄（保留御花園農田／寵物資料）\n' +
        '2. 所有雙人合夥茶屋與邀請紀錄\n\n' +
        '清除後，只有之後實際訪問茶屋的玩家才會重新建立資料！'
    );
    if (!firstOk) return;

    const secondOk = confirm('🚨 再次確認：清除後無法復原，確定要立即清空所有茶屋資料嗎？');
    if (!secondOk) return;

    const clearBtn = document.getElementById('adminTeahouseClearAllBtn');
    if (clearBtn) {
        clearBtn.disabled = true;
        clearBtn.textContent = '⏳ 清除中...';
    }

    try {
        const isSandbox = typeof CloudSync !== 'undefined' && CloudSync.isLocalSandboxMode();

        if (isSandbox) {
            try {
                const rawTree = localStorage.getItem('yuelao_local_sandbox_farm_tree_v1');
                if (rawTree) {
                    const tree = JSON.parse(rawTree) || {};
                    if (tree.yuelao_farm && typeof tree.yuelao_farm === 'object') {
                        Object.values(tree.yuelao_farm).forEach(doc => {
                            if (doc && typeof doc === 'object') delete doc.streetsCafe;
                        });
                    }
                    if (tree.yuelao_farm_index && typeof tree.yuelao_farm_index === 'object') {
                        Object.values(tree.yuelao_farm_index).forEach(idx => {
                            if (idx && typeof idx === 'object') {
                                delete idx.teahouseVisited;
                                delete idx.cafeCoins;
                                delete idx.cafeExp;
                                delete idx.cafePopularity;
                                delete idx.cafeShopName;
                            }
                        });
                    }
                    delete tree.yuelao_streets_coop_cafes;
                    delete tree.yuelao_streets_global_leaderboard;
                    safeAdminSetLocalItem('yuelao_local_sandbox_farm_tree_v1', JSON.stringify(tree));
                }
            } catch (e) {}

            const keysToRemove = [];
            for (let i = 0; i < localStorage.length; i++) {
                const k = localStorage.key(i) || '';
                if (k.startsWith('yuelao_streets_')) {
                    keysToRemove.push(k);
                } else if (k.startsWith('yuelao_farm_')) {
                    try {
                        const doc = JSON.parse(localStorage.getItem(k) || 'null');
                        if (doc && typeof doc === 'object' && doc.streetsCafe) {
                            delete doc.streetsCafe;
                            safeAdminSetLocalItem(k, JSON.stringify(doc));
                        }
                    } catch (e) {}
                }
            }
            keysToRemove.forEach(k => localStorage.removeItem(k));
        } else if (typeof CloudSync !== 'undefined') {
            const [fullFarmMap, idxMap] = await Promise.all([
                CloudSync.getNodeOnce(ADMIN_TEAHOUSE_FARM_NODE).catch(() => null),
                CloudSync.getNodeOnce(ADMIN_TEAHOUSE_INDEX_NODE).catch(() => null)
            ]);

            const patchTasks = [];
            if (fullFarmMap && typeof fullFarmMap === 'object') {
                Object.keys(fullFarmMap).forEach(pid => {
                    if (fullFarmMap[pid] && typeof fullFarmMap[pid] === 'object' && fullFarmMap[pid].streetsCafe) {
                        patchTasks.push(CloudSync.patchNode(`${ADMIN_TEAHOUSE_FARM_NODE}/${pid}`, { streetsCafe: null }));
                    }
                });
            }
            if (idxMap && typeof idxMap === 'object') {
                Object.keys(idxMap).forEach(pid => {
                    if (idxMap[pid] && typeof idxMap[pid] === 'object') {
                        patchTasks.push(CloudSync.patchNode(`${ADMIN_TEAHOUSE_INDEX_NODE}/${pid}`, {
                            teahouseVisited: null,
                            cafeCoins: null,
                            cafeExp: null,
                            cafePopularity: null,
                            cafeShopName: null
                        }));
                    }
                });
            }

            patchTasks.push(
                CloudSync.putNode(ADMIN_TEAHOUSE_COOP_NODE, null).catch(() => {}),
                CloudSync.putNode('yuelao_streets_coop_invites', null).catch(() => {}),
                CloudSync.putNode('yuelao_streets_coop_locks', null).catch(() => {}),
                CloudSync.putNode('yuelao_streets_global_leaderboard', null).catch(() => {})
            );

            await Promise.all(patchTasks);
        }

        adminTeahouseLeaderboardState.allEntries = [];
        adminTeahouseLeaderboardState.hasLoadedPersonal = false;
        adminTeahouseLeaderboardState.hasLoadedCoop = false;
        adminTeahouseLeaderboardState.page = 1;

        const tuneBody = document.getElementById('adminTeahouseTuneBody');
        const tuneBadge = document.getElementById('adminTeahouseTuneStatusBadge');
        if (tuneBody) tuneBody.classList.add('hidden');
        if (tuneBadge) tuneBadge.textContent = '尚未查詢茶屋';

        renderAdminTeahouseLeaderboard();

        if (typeof appendLog === 'function') {
            appendLog('<span class="text-rose-300">[茶屋資料清除]</span> 已執行一鍵清除所有結緣茶屋資料（含個人茶屋與雙人合夥店），後續僅訪問茶屋者才會建立資料。');
        }
        alert('✅ 已成功清空所有茶屋資料！\n之後只有實際訪問茶屋的玩家才會建立資料。');
    } catch (err) {
        console.error('一鍵清除茶屋資料失敗', err);
        alert('❌ 清除茶屋資料失敗，請檢查網路或管理員權限後再試。');
    } finally {
        if (clearBtn) {
            clearBtn.disabled = false;
            clearBtn.textContent = '🗑️ 一鍵清除資料';
        }
    }
}
window.clearAllAdminTeahouseData = clearAllAdminTeahouseData;

// 預設不自動載入資料，僅初始化空白提示畫面，待管理員選擇「類型」後再載入
setTimeout(() => {
    renderAdminTeahouseLeaderboard();
}, 100);
