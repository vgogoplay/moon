// ==================== 💞 雙人合夥店連線管理鎖、街坊名冊與全服排行榜模組 (farm-house-coop.js) ====================
function rsBuildCoopRoomId(pidA, pidB) {
    const a = String(pidA || '').trim();
    const b = String(pidB || '').trim();
    if (!a || !b || a === b) return '';
    return [a, b].sort().join('__');
}

function rsGetFriendsList() {
    const selfId = String(farmState.playerId || '').trim();
    const list = [];
    const seen = new Set();
    const pushItem = (id, nickname) => {
        const pid = String(id || '').trim();
        if (!pid || pid === selfId || seen.has(pid)) return;
        seen.add(pid);
        list.push({ id: pid, nickname: String(nickname || `好友_${pid}`) });
    };

    if (Array.isArray(farmState.friends)) {
        farmState.friends.forEach(f => pushItem(f && f.id, f && f.nickname));
    }
    const ff = (farmState.myFarm && farmState.myFarm.farmFriends && typeof farmState.myFarm.farmFriends === 'object')
        ? farmState.myFarm.farmFriends
        : {};
    Object.values(ff).forEach(f => pushItem(f && f.id, f && f.nickname));
    ['friendId', 'partnerId', 'spouseId'].forEach(k => {
        const pid = String((farmState.myFarm && farmState.myFarm[k]) || '').trim();
        if (pid) pushItem(pid, (farmState.myFarm && (farmState.myFarm.partnerName || farmState.myFarm.friendName)) || '結緣搭檔');
    });
    return list;
}

const RS_GLOBAL_LEADERBOARD_CACHE_KEY = 'yuelao_streets_global_leaderboard_v2';
let rsGlobalLeaderboardState = {
    entries: [],
    fetchedAt: 0,
    nextRefreshAt: 0,
    loading: false
};
let _rsLastIndexSyncAt = 0;

// 每日固定 1 次全服更新時段：晚上 21:00
function rsGetLeaderboardWindowInfo(nowTs = Date.now()) {
    const now = new Date(nowTs);
    const t21 = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 21, 0, 0, 0).getTime();
    const y21 = t21 - 24 * 60 * 60 * 1000;
    const tm21 = t21 + 24 * 60 * 60 * 1000;

    if (nowTs < t21) {
        return {
            slotStartAt: y21,
            nextRefreshAt: t21,
            nextTimeLabel: '今日 21:00'
        };
    }
    return {
        slotStartAt: t21,
        nextRefreshAt: tm21,
        nextTimeLabel: '明日 21:00'
    };
}

function rsLoadCachedGlobalLeaderboard() {
    if (rsGlobalLeaderboardState.entries.length > 0) {
        return rsGlobalLeaderboardState;
    }
    try {
        const raw = localStorage.getItem(RS_GLOBAL_LEADERBOARD_CACHE_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && Array.isArray(parsed.entries)) {
                rsGlobalLeaderboardState.entries = parsed.entries;
                rsGlobalLeaderboardState.fetchedAt = Number(parsed.fetchedAt || 0);
                rsGlobalLeaderboardState.nextRefreshAt = Number(parsed.nextRefreshAt || 0);
            }
        }
    } catch (e) { /* ignore */ }
    return rsGlobalLeaderboardState;
}

async function rsRefreshGlobalLeaderboard(force = false) {
    const nowTs = Date.now();
    const winInfo = rsGetLeaderboardWindowInfo(nowTs);
    const cached = rsLoadCachedGlobalLeaderboard();

    // 優先檢查後台同步寫入的雲端快照 yuelao_streets_global_leaderboard
    if (!force && !rsGlobalLeaderboardState.loading && typeof fbGet === 'function') {
        try {
            const cloudSnap = await fbGet('yuelao_streets_global_leaderboard');
            const snapTs = Number((cloudSnap && (cloudSnap.updatedAt || cloudSnap.fetchedAt)) || 0);
            if (cloudSnap && Array.isArray(cloudSnap.entries) && cloudSnap.entries.length > 0 && snapTs > Number(cached.fetchedAt || 0)) {
                const selfIdLocal = String((typeof farmState !== 'undefined' && farmState.playerId) || '').trim();
                const friendSetLocal = new Set(rsGetFriendsList().map(f => String(f.id)));
                const hydrated = cloudSnap.entries.map((it, idx) => {
                    const pid = String((it && it.id) || '').trim();
                    const isCoop = Boolean(it && it.isCoopShop);
                    return {
                        ...it,
                        id: pid,
                        isFriend: friendSetLocal.has(pid),
                        isSelf: !isCoop && pid === selfIdLocal,
                        rank: Number((it && it.rank) || (idx + 1))
                    };
                });
                rsGlobalLeaderboardState = {
                    entries: hydrated,
                    fetchedAt: snapTs,
                    nextRefreshAt: winInfo.nextRefreshAt,
                    loading: false
                };
                try {
                    localStorage.setItem(RS_GLOBAL_LEADERBOARD_CACHE_KEY, JSON.stringify({
                        entries: hydrated,
                        fetchedAt: snapTs,
                        nextRefreshAt: winInfo.nextRefreshAt
                    }));
                } catch (e) {}
                return hydrated;
            }
        } catch (e) { /* fallback to local cache / index */ }
    }

    const isFresh = !force
        && cached.entries.length > 0
        && cached.fetchedAt >= winInfo.slotStartAt
        && nowTs < (cached.nextRefreshAt || winInfo.nextRefreshAt);

    if (isFresh || rsGlobalLeaderboardState.loading) {
        return cached.entries;
    }

    rsGlobalLeaderboardState.loading = true;
    try {
        const selfId = String((typeof farmState !== 'undefined' && farmState.playerId) || '').trim();
        const friendIdSet = new Set(rsGetFriendsList().map(f => String(f.id)));
        const playerMap = new Map();

        const hasVisitedTeahouseFront = (dataObj = {}) => {
            if (!dataObj || typeof dataObj !== 'object') return false;
            if (dataObj.teahouseVisited === true) return true;
            const cafe = (dataObj.streetsCafe && typeof dataObj.streetsCafe === 'object') ? dataObj.streetsCafe : null;
            if (!cafe) return false;
            if (cafe.visited === true) return true;
            const hasCustomShop = Boolean(String(cafe.shopName || '').trim());
            const hasProgress = Number(cafe.exp || 0) > 0 || Number(cafe.popularity || 100) !== 100 || Number(cafe.coins || 220) !== 220;
            return hasCustomShop || hasProgress;
        };

        const upsertPlayer = (pidRaw, dataObj = {}, allowUnvisited = false) => {
            const pid = String(pidRaw || '').trim();
            if (!pid || pid === '__GUEST_VIEWER__') return;
            if (!allowUnvisited && !hasVisitedTeahouseFront(dataObj)) return;
            const prev = playerMap.get(pid) || {
                id: pid,
                nickname: '',
                shopName: '',
                popularity: 0,
                exp: 0,
                lv: 1,
                coins: 0,
                isFriend: friendIdSet.has(pid),
                isSelf: pid === selfId
            };
            const cafe = (dataObj.streetsCafe && typeof dataObj.streetsCafe === 'object') ? dataObj.streetsCafe : null;
            const nick = String(
                dataObj.ownerName || dataObj.nickname || dataObj.name || prev.nickname || `茶屋店長_${pid.slice(-4)}`
            ).trim();
            const shop = String(
                (cafe && cafe.shopName) || dataObj.cafeShopName || dataObj.shopName || prev.shopName || `${nick}的茶屋`
            ).trim();
            const popVal = Math.max(
                prev.popularity,
                Number((cafe && cafe.popularity) ?? dataObj.cafePopularity ?? dataObj.popularity ?? 0)
            );
            const expVal = Math.max(
                prev.exp,
                Number((cafe && cafe.exp) ?? dataObj.cafeExp ?? dataObj.exp ?? 0)
            );
            const coinsVal = Math.max(
                prev.coins,
                Number((cafe && cafe.coins) ?? dataObj.cafeCoins ?? dataObj.coins ?? 0)
            );
            const stg = rsGetStageInfoByExp(expVal);
            playerMap.set(pid, {
                id: pid,
                nickname: nick,
                shopName: shop,
                popularity: Math.max(100, Math.round(popVal || 100)),
                exp: Math.max(0, Math.round(expVal)),
                lv: stg.lv,
                coins: Math.max(0, Math.round(coinsVal)),
                isFriend: friendIdSet.has(pid),
                isSelf: pid === selfId
            });
        };

        // 1. 優先讀取輕量級玩家索引節點，避免每次全量下載整個 FARM_ROOT_NODE 造成龐大流量
        let idxLoadedCount = 0;
        if (typeof fbGet === 'function' && typeof FARM_INDEX_NODE !== 'undefined') {
            try {
                const idxVal = await fbGet(FARM_INDEX_NODE);
                if (idxVal && typeof idxVal === 'object') {
                    Object.entries(idxVal).forEach(([k, v]) => {
                        if (v && typeof v === 'object') {
                            upsertPlayer(v.id || k, v);
                            idxLoadedCount += 1;
                        }
                    });
                }
            } catch (e) { /* fallback below */ }
        }
        // 嚴格僅讀取輕量索引節點與缺少的好友（絕不整棵讀取 FARM_ROOT_NODE，大幅節省 100+ 人下載頻寬）
        if (typeof fbGet === 'function' && typeof FARM_ROOT_NODE !== 'undefined') {
            const missingFriendIds = rsGetFriendsList()
                .map(f => String(f.id || '').trim())
                .filter(fid => fid && fid !== selfId && !playerMap.has(fid))
                .slice(0, 12);
            if (missingFriendIds.length > 0) {
                const friendSnaps = await Promise.allSettled(
                    missingFriendIds.map(fid => fbGet(`${FARM_ROOT_NODE}/${fid}`))
                );
                friendSnaps.forEach((res, i) => {
                    if (res.status === 'fulfilled' && res.value && typeof res.value === 'object') {
                        upsertPlayer(missingFriendIds[i], res.value);
                    }
                });
            }
        }

        // 2. 僅補齊有實際訪問茶屋的本地測試門店與本人資料（不將未訪問茶屋的農場好友強制塞入）
        rsGetLocalTestStrangersList().forEach(st => upsertPlayer(st.id, { ...st, teahouseVisited: true }, true));
        if (selfId && selfId !== '__GUEST_VIEWER__' && typeof farmState !== 'undefined' && farmState.myFarm) {
            const myCafe = rsNormalizeCafeDoc(farmState.myFarm.streetsCafe, true);
            upsertPlayer(selfId, {
                ownerName: farmState.nickname || farmState.myFarm.ownerName,
                teahouseVisited: true,
                streetsCafe: myCafe
            }, true);
        }

        // 2.5 納入所有獨立「雙人合夥店」（與單人店並列排行榜）
        if (typeof fbGet === 'function') {
            try {
                const coopRoot = await fbGet(RS_COOP_NODE);
                if (coopRoot && typeof coopRoot === 'object') {
                    Object.entries(coopRoot).forEach(([rKey, cDoc]) => {
                        if (!cDoc || typeof cDoc !== 'object') return;
                        const rid = String(cDoc.roomId || rKey).trim();
                        if (!rid) return;
                        const members = Array.isArray(cDoc.members) ? cDoc.members.map(m => String(m || '').trim()).filter(Boolean) : rid.split('__');
                        if (members.length < 2) return;
                        const normCoop = rsNormalizeCafeDoc(cDoc, false);
                        const p1Name = String(cDoc.member1Name || (playerMap.get(members[0]) && playerMap.get(members[0]).nickname) || `店長_${members[0].slice(-4)}`);
                        const p2Name = String(cDoc.member2Name || (playerMap.get(members[1]) && playerMap.get(members[1]).nickname) || `店長_${members[1].slice(-4)}`);
                        const dualPairNames = `${p1Name}×${p2Name}`;
                        const dualTitle = normCoop.shopName || `${dualPairNames} 雙人店`;
                        const stgCoop = rsGetStageInfoByExp(normCoop.exp);
                        const isMyDual = Boolean(selfId && members.includes(selfId));
                        const isFriendDual = members.some(m => friendIdSet.has(m));
                        playerMap.set(`coop__${rid}`, {
                            id: `coop__${rid}`,
                            roomId: rid,
                            members,
                            member1Name: p1Name,
                            member2Name: p2Name,
                            pairNames: dualPairNames,
                            nickname: dualTitle,
                            shopName: dualTitle,
                            popularity: Math.max(100, Math.round(normCoop.popularity || 100)),
                            exp: Math.max(0, Math.round(normCoop.exp || 0)),
                            lv: stgCoop.lv,
                            coins: Math.max(0, Math.round(normCoop.coins || 0)),
                            isFriend: isFriendDual,
                            isSelf: false,
                            isMyCoop: isMyDual,
                            isCoopShop: true
                        });
                    });
                }
            } catch (e) { /* ignore */ }
        }

        const sorted = Array.from(playerMap.values()).sort((a, b) => {
            if (b.popularity !== a.popularity) return b.popularity - a.popularity;
            if (b.exp !== a.exp) return b.exp - a.exp;
            if (b.lv !== a.lv) return b.lv - a.lv;
            return a.id.localeCompare(b.id);
        });

        sorted.forEach((item, idx) => {
            item.rank = idx + 1;
        });

        rsGlobalLeaderboardState = {
            entries: sorted,
            fetchedAt: nowTs,
            nextRefreshAt: winInfo.nextRefreshAt,
            loading: false
        };

        try {
            localStorage.setItem(RS_GLOBAL_LEADERBOARD_CACHE_KEY, JSON.stringify({
                entries: sorted,
                fetchedAt: nowTs,
                nextRefreshAt: winInfo.nextRefreshAt
            }));
        } catch (e) { /* ignore */ }

        const rsStage = document.getElementById('restaurantStreetsMainStage');
        if (rsStage && !rsStage.classList.contains('hidden')) {
            renderRestaurantStreetsMainStage();
        }
        return sorted;
    } catch (err) {
        console.warn('rsRefreshGlobalLeaderboard error:', err);
        rsGlobalLeaderboardState.loading = false;
        return rsGlobalLeaderboardState.entries;
    }
}

function rsIsTopOneShowcaseOwner(ownerId) {
    // 開放全服前 3 名榜單玩家皆可直接拜訪與互動（不鎖純參觀）
    return false;
}

function rsBuildFriendRosterWithGlobalRanks(ctx) {
    const lbState = rsLoadCachedGlobalLeaderboard();
    const allRanked = lbState.entries || [];
    const rankById = new Map(allRanked.map(item => [String(item.id), item]));
    const selfIdStr = String((typeof farmState !== 'undefined' && farmState.playerId) || '').trim();
    const selfCafe = rsNormalizeCafeDoc((farmState.myFarm && farmState.myFarm.streetsCafe) || ctx.cafe, true);
    const selfNick = String(farmState.nickname || ctx.ownerName || '茶屋店長');
    const selfRankItem = rankById.get(selfIdStr);

    const selfLv = rsGetStageInfoByExp(selfCafe.exp).lv;
    const selfEntry = {
        id: selfIdStr || 'self',
        nickname: selfNick,
        lv: selfLv,
        popularity: selfRankItem ? Number(selfRankItem.popularity || selfCafe.popularity) : Number(selfCafe.popularity || 100),
        rank: selfRankItem ? Number(selfRankItem.rank) : null,
        isSelf: true,
        isFriend: false
    };

    const friends = rsGetFriendsList();
    const friendIdSet = new Set(friends.map(f => String(f.id || '').trim()).filter(Boolean));

    // 固定置頂：雙人前 2 名 ＋ 單人前 4 名（開放直接互動）
    const isCoopRankItem = (it) => Boolean(it && (it.isCoopShop || it.roomId || String(it.id || '').trim().startsWith('coop__')));
    const topCoopTwoRaw = allRanked.filter(it => it && String(it.id || '').trim() && isCoopRankItem(it)).slice(0, 2);
    const topSoloFourRaw = allRanked.filter(it => it && String(it.id || '').trim() && !isCoopRankItem(it)).slice(0, 4);
    const topThreeRaw = [
        ...topCoopTwoRaw.map((it, i) => ({ ...it, _pinnedCat: 'coop', _catRank: i + 1 })),
        ...topSoloFourRaw.map((it, i) => ({ ...it, _pinnedCat: 'solo', _catRank: i + 1 }))
    ];
    const pinnedTopThreeIds = new Set(topThreeRaw.map(item => String(item.id || '').trim()));
    const isSelfInTopThree = Boolean(selfIdStr && pinnedTopThreeIds.has(selfIdStr));
    const topThreeEntries = topThreeRaw.map((item, idx) => {
        const tid = String(item.id || '').trim();
        const rNum = Number(item.rank) > 0 ? Number(item.rank) : (idx + 1);
        const isMe = Boolean(selfIdStr && tid === selfIdStr);
        const isCoopIt = isCoopRankItem(item);
        return {
            id: tid,
            nickname: isMe ? selfNick : String(item.shopName || item.nickname || `全服第${rNum}名茶屋`),
            shopName: String(item.shopName || item.nickname || `全服第${rNum}名茶屋`),
            lv: isMe ? selfLv : Math.max(1, Math.floor(Number(item.lv || rsGetStageInfoByExp(Number(item.exp || 0)).lv || 1))),
            popularity: isMe ? selfEntry.popularity : Number(item.popularity || 100),
            rank: rNum,
            pinnedCategory: item._pinnedCat || (isCoopIt ? 'coop' : 'solo'),
            categoryRank: Number(item._catRank || 1),
            isSelf: isMe,
            isFriend: !isMe && friendIdSet.has(tid),
            isCoopShop: isCoopIt,
            pairNames: String(item.pairNames || (item.member1Name && item.member2Name ? `${item.member1Name}×${item.member2Name}` : '')).trim(),
            isTopThree: true,
            isTopOneShowcase: false
        };
    });
    const topOneEntry = topThreeEntries[0] || null;

    const friendEntries = friends
        .filter(f => !pinnedTopThreeIds.has(String(f.id || '').trim()))
        .map(f => {
            const fid = String(f.id);
            const rObj = rankById.get(fid);
            const fLv = rObj && Number(rObj.lv) > 0
                ? Math.floor(Number(rObj.lv))
                : Math.max(1, Math.floor(Number(f.lv || rsGetStageInfoByExp(Number(f.exp || 0)).lv || 1)));
            return {
                id: fid,
                nickname: String((rObj && rObj.nickname) || f.nickname || `好友_${fid.slice(-4)}`),
                lv: fLv,
                popularity: rObj ? Number(rObj.popularity || 100) : 100,
                rank: rObj ? Number(rObj.rank) : null,
                isSelf: false,
                isFriend: true
            };
        });

    // 將好友或本人參與的獨立雙人店也加入名冊卡片（排除已置頂的雙人第1名）
    const coopRosterEntries = allRanked
        .filter(item => item && isCoopRankItem(item) && (item.isMyCoop || item.isFriend) && !pinnedTopThreeIds.has(String(item.id || '').trim()))
        .map(item => ({
            id: String(item.id),
            nickname: String(item.shopName || item.nickname || '雙人結緣茶屋'),
            pairNames: String(item.pairNames || (item.member1Name && item.member2Name ? `${item.member1Name}×${item.member2Name}` : '')).trim(),
            lv: Math.max(1, Math.floor(Number(item.lv || rsGetStageInfoByExp(Number(item.exp || 0)).lv || 1))),
            popularity: Number(item.popularity || 100),
            rank: item.rank != null ? Number(item.rank) : null,
            isSelf: false,
            isFriend: true,
            isCoopShop: true
        }));

    const combinedOthers = [...coopRosterEntries, ...friendEntries].sort((a, b) => {
        const ra = a.rank != null ? a.rank : 999999;
        const rb = b.rank != null ? b.rank : 999999;
        if (ra !== rb) return ra - rb;
        return b.popularity - a.popularity;
    });

    // 排序順序：最前面固定為全服第 1～3 名，接著才是自己與好友名單
    const combinedRoster = isSelfInTopThree
        ? [...topThreeEntries, ...combinedOthers]
        : [...topThreeEntries, selfEntry, ...combinedOthers];

    return {
        allRanked,
        selfEntry,
        topOneEntry,
        topThreeEntries,
        friendEntries,
        combinedRoster
    };
}

let _rsVisitingInFlight = false;
function rsSetVisitLoadingOverlay(show, label = '正在前往門店...') {
    try {
        let el = document.getElementById('rsVisitLoadingOverlay');
        if (!show) {
            if (el) el.remove();
            return;
        }
        if (!el) {
            el = document.createElement('div');
            el.id = 'rsVisitLoadingOverlay';
            el.className = 'fixed inset-0 z-[95] bg-[#2a1b14]/45 backdrop-blur-[2px] flex items-center justify-center pointer-events-auto';
            document.body.appendChild(el);
        }
        el.innerHTML = `<div class="px-4 py-2.5 rounded-2xl bg-[#FFFDFB] border-2 border-[#E88A93] shadow-lg text-xs font-black text-[#382826] flex items-center gap-2"><span class="animate-spin">🌸</span><span>${escapeHtml(label)}</span></div>`;
    } catch (e) {}
}

async function rsVisitAnyPlayerRestaurant(targetId, targetNick = '', isFriendFlag = false) {
    if (_rsVisitingInFlight) return;
    _rsVisitingInFlight = true;
    rsSetVisitLoadingOverlay(true, targetNick ? `正在前往「${targetNick}」...` : '正在前往門店...');
    try {
        return await _rsVisitAnyPlayerRestaurantImpl(targetId, targetNick, isFriendFlag);
    } finally {
        _rsVisitingInFlight = false;
        rsSetVisitLoadingOverlay(false);
    }
}

async function _rsVisitAnyPlayerRestaurantImpl(targetId, targetNick = '', isFriendFlag = false) {
    const pid = String(targetId || '').trim();
    if (!pid) return;
    const selfId = String((typeof farmState !== 'undefined' && farmState.playerId) || '').trim();
    if (pid === selfId) {
        if (typeof switchToMyFarm === 'function') switchToMyFarm();
        return;
    }
    if (typeof rsRememberHomeFloorBeforeVisit === 'function') rsRememberHomeFloorBeforeVisit();
    if (typeof rsCloseTransientFloorModals === 'function') rsCloseTransientFloorModals();
    else rsResetPlacementSelectionState();
    farmState.viewingPureShowcase = rsIsTopOneShowcaseOwner(pid);
    rsFlushLocalProgressNow();
    try {
        if (pid.startsWith('coop__')) {
            const roomId = pid.slice('coop__'.length);
            const rawCoop = await fbGet(`${RS_COOP_NODE}/${roomId}`);
            if (!rawCoop || typeof rawCoop !== 'object') {
                showFarmToast('找不到此雙人店', '該雙人合夥店可能尚未建立或已解散。');
                return;
            }
            const members = Array.isArray(rawCoop.members) ? rawCoop.members.map(m => String(m || '').trim()) : roomId.split('__');
            if (selfId && members.includes(selfId)) {
                if (typeof switchToMyFarm === 'function') switchToMyFarm();
                await rsSwitchMode('coop');
                return;
            }
            const normCoop = rsNormalizeCafeDoc({ ...rawCoop, isCoopShop: true }, false, `coop:${roomId}`);
            const displayTitle = targetNick || normCoop.shopName || '雙人結緣茶屋';
            const fakeFarmDoc = normalizeFarmDoc({
                ownerId: pid,
                ownerName: displayTitle,
                exp: normCoop.exp,
                streetsCafe: normCoop
            }, pid, displayTitle);
            fakeFarmDoc.streetsCafe = normCoop;
            farmState.viewingOwnerId = pid;
            farmState.viewingIsFriend = Boolean(isFriendFlag || members.some(m => rsGetFriendsList().some(f => f.id === m)));
            farmState.viewingFarm = fakeFarmDoc;
            rsActiveFloor = 1;
            _rsNormDocCacheKey = '';
            _rsNormDocCacheVal = null;
            rsRestaurantSim.hydratedFromSave = false;
            rsHydratedOwnerKey = '';
            rsActiveDrawer = 'none';
            renderRestaurantStreetsMainStage();
            if (typeof rsSyncTopHudMetrics === 'function') rsSyncTopHudMetrics();
            return;
        }
        const rawTarget = await fbGet(`${FARM_ROOT_NODE}/${pid}`);
        const fallbackNick = targetNick || `茶屋店長_${pid.slice(-4)}`;
        const normDoc = normalizeFarmDoc(rawTarget, pid, fallbackNick);
        normDoc.ownerName = normDoc.ownerName || fallbackNick;
        farmState.viewingOwnerId = pid;
        farmState.viewingIsFriend = Boolean(isFriendFlag || rsGetFriendsList().some(f => f.id === pid));
        farmState.viewingFarm = normDoc;
        rsActiveFloor = 1;
        _rsNormDocCacheKey = '';
        _rsNormDocCacheVal = null;
        rsRestaurantSim.hydratedFromSave = false;
        rsHydratedOwnerKey = '';
        rsActiveDrawer = 'none';
        renderRestaurantStreetsMainStage();
        if (typeof rsSyncTopHudMetrics === 'function') rsSyncTopHudMetrics();
    } catch (err) {
        showFarmToast('無法拜訪門店', (err && err.message) || '請稍後再試');
    }
}

const RS_LOCAL_STRANGERS_KEY = 'yuelao_streets_local_strangers_v1';

function rsGetLocalTestStrangersList() {
    try {
        const raw = localStorage.getItem(RS_LOCAL_STRANGERS_KEY);
        const arr = raw ? JSON.parse(raw) : [];
        return Array.isArray(arr) ? arr.filter(x => x && x.id) : [];
    } catch (e) {
        return [];
    }
}

async function rsVisitRandomStrangerCafe() {
    const btn = document.getElementById('randomStrangerVisitBtn');
    const prevBtnHtml = btn ? btn.innerHTML : '';
    const today = typeof getTodayDateStr === 'function' ? getTodayDateStr() : new Date().toISOString().slice(0, 10);
    const limit = (typeof DAILY_RANDOM_VISIT_LIMIT !== 'undefined' && Number(DAILY_RANDOM_VISIT_LIMIT) > 0) ? Number(DAILY_RANDOM_VISIT_LIMIT) : 20;
    const usedToday = (farmState.myFarm && farmState.myFarm.dailyRandomVisit && farmState.myFarm.dailyRandomVisit.date === today)
        ? Math.max(0, Number(farmState.myFarm.dailyRandomVisit.count || 0))
        : 0;
    if (usedToday >= limit) {
        showFarmToast(`🌙 今日隨機拜訪已達上限（${limit} 次）`, `每天最多可隨機串門子 ${limit} 次，明天 00:00 將自動重置次數喔！`);
        if (typeof updateRandomVisitBtnUi === 'function') updateRandomVisitBtnUi();
        return;
    }
    if (btn) {
        btn.disabled = true;
        btn.textContent = '🎲 尋找中...';
    }
    try {
        const selfId = String(farmState.playerId || '').trim();
        const friendIdSet = new Set(rsGetFriendsList().map(f => String(f.id)));
        friendIdSet.add(selfId);
        friendIdSet.add('__GUEST_VIEWER__');

        // 1. 先收集本機地端測試新增的陌生人（若有）
        const candidateMap = new Map();
        rsGetLocalTestStrangersList().forEach(st => {
            const sid = String(st.id || '').trim();
            if (sid && !friendIdSet.has(sid)) {
                candidateMap.set(sid, {
                    id: sid,
                    nickname: String(st.nickname || `神祕店長_${sid.slice(-4)}`),
                    exp: Number(st.exp || 0)
                });
            }
        });

        // 2. 讀取當日隨機拜訪快取池
        const today = typeof getTodayDateStr === 'function' ? getTodayDateStr() : new Date().toISOString().slice(0, 10);
        const poolKey = typeof RANDOM_VISIT_DAILY_LOCAL_KEY !== 'undefined' ? RANDOM_VISIT_DAILY_LOCAL_KEY : 'yuelao_farm_random_visit_daily_v1';
        try {
            const rawLocal = localStorage.getItem(poolKey);
            if (rawLocal) {
                const parsed = JSON.parse(rawLocal);
                const list = (parsed && Array.isArray(parsed.players)) ? parsed.players : [];
                list.forEach(p => {
                    const pid = String((p && p.id) || '').trim();
                    if (pid && !friendIdSet.has(pid) && !candidateMap.has(pid)) {
                        candidateMap.set(pid, {
                            id: pid,
                            nickname: String(p.nickname || p.name || `神祕店長_${pid.slice(-4)}`),
                            exp: Number(p.exp || 0)
                        });
                    }
                });
            }
        } catch (e1) {}

        // 3. 若候選名單仍為空，優先讀取「最近活躍前 50 名」輕量索引，避免整包下載 FARM_INDEX_NODE
        if (candidateMap.size === 0 && typeof fbGetRecentActiveFarmIndexTop50 === 'function') {
            try {
                const idxMap = await fbGetRecentActiveFarmIndexTop50();
                if (idxMap && typeof idxMap === 'object') {
                    Object.entries(idxMap).forEach(([k, item]) => {
                        if (!item || typeof item !== 'object') return;
                        const hasCafe = item.teahouseVisited === true || Boolean(String(item.cafeShopName || '').trim()) || Number(item.cafeExp || 0) > 0;
                        if (!hasCafe) return;
                        const pid = String(item.id || k).trim();
                        if (pid && !friendIdSet.has(pid) && !candidateMap.has(pid)) {
                            candidateMap.set(pid, {
                                id: pid,
                                nickname: String(item.nickname || item.ownerName || `神祕店長_${pid.slice(-4)}`),
                                exp: Number(item.cafeExp ?? item.exp ?? 0)
                            });
                        }
                    });
                }
            } catch (e2) {}
        }
        // 4. 備援：僅在連前 50 名都找不到有開茶屋的陌生人時，才讀取完整索引
        if (candidateMap.size === 0 && typeof fbGet === 'function' && typeof FARM_INDEX_NODE !== 'undefined') {
            try {
                const idxMap = await fbGet(FARM_INDEX_NODE);
                if (idxMap && typeof idxMap === 'object') {
                    Object.entries(idxMap).forEach(([k, item]) => {
                        if (!item || typeof item !== 'object') return;
                        const hasCafe = item.teahouseVisited === true || Boolean(String(item.cafeShopName || '').trim()) || Number(item.cafeExp || 0) > 0;
                        if (!hasCafe) return;
                        const pid = String(item.id || k).trim();
                        if (pid && !friendIdSet.has(pid) && !candidateMap.has(pid)) {
                            candidateMap.set(pid, {
                                id: pid,
                                nickname: String(item.nickname || item.ownerName || `神祕店長_${pid.slice(-4)}`),
                                exp: Number(item.cafeExp ?? item.exp ?? 0)
                            });
                        }
                    });
                }
            } catch (e0) {}
        }

        const candidates = Array.from(candidateMap.values());
        if (candidates.length === 0) {
            showFarmToast('🍃 暫無可拜訪的陌生人', '目前找不到其他非好友門店；若在地端測試，可點下方「➕ 新增其他陌生人」建立測試門店喔！');
            return;
        }

        // 若有多位陌生人，優先避開剛剛正在參觀的同一位
        const currentViewId = String(farmState.viewingOwnerId || '').trim();
        const filtered = candidates.length > 1
            ? candidates.filter(c => c.id !== currentViewId)
            : candidates;
        const picked = filtered[Math.floor(Math.random() * filtered.length)];

        if (typeof closeModalPanel === 'function') {
            closeModalPanel('friendsVisitModal');
        }

        // 若農場版 visitFriendFarm 存在則走完整同步；否則直接載入對方茶屋進入參觀模式
        if (typeof visitFriendFarm === 'function') {
            await visitFriendFarm(picked.id, picked.nickname, false);
        } else {
            const rawStranger = await fbGet(`${FARM_ROOT_NODE}/${picked.id}`);
            const normDoc = normalizeFarmDoc(rawStranger, picked.id, picked.nickname);
            normDoc.ownerName = normDoc.ownerName || picked.nickname;
            if (typeof rsRememberHomeFloorBeforeVisit === 'function') rsRememberHomeFloorBeforeVisit();
            if (typeof rsCloseTransientFloorModals === 'function') rsCloseTransientFloorModals();
            farmState.viewingOwnerId = picked.id;
            farmState.viewingIsFriend = false;
            farmState.viewingFarm = normDoc;
            rsActiveFloor = 1;
            _rsNormDocCacheKey = '';
            _rsNormDocCacheVal = null;
            rsRestaurantSim.hydratedFromSave = false;
            rsHydratedOwnerKey = '';
            rsActiveDrawer = 'none';
        }

        const nextDailyCount = usedToday + 1;
        farmState.lastRandomVisitAt = Date.now();
        if (farmState.myFarm) {
            farmState.myFarm.dailyRandomVisit = { date: today, count: nextDailyCount };
        }
        if (selfId && selfId !== '__GUEST_VIEWER__' && typeof fbPatch === 'function' && typeof FARM_ROOT_NODE !== 'undefined') {
            fbPatch(`${FARM_ROOT_NODE}/${selfId}`, {
                dailyRandomVisit: { date: today, count: nextDailyCount }
            }).catch(() => {});
        }
        if (typeof updateRandomVisitBtnUi === 'function') updateRandomVisitBtnUi();

        if (typeof renderRestaurantStreetsMainStage === 'function') {
            renderRestaurantStreetsMainStage();
        }
        showFarmToast('🎲 隨機拜訪陌生人', `已來到「${picked.nickname}」的門店，今日剩餘 ${Math.max(0, limit - nextDailyCount)}/${limit} 次！`);
    } catch (err) {
        showFarmToast('⚠️ 隨機拜訪異常', `請稍後再試（${(err && err.message) || '連線錯誤'}）`);
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = prevBtnHtml || '🎲 隨機拜訪（無冷卻・今日 0/20 次）';
        }
    }
}

function rsMergeMonotonicLayoutItems(primaryList, secondaryList) {
    const pArr = Array.isArray(primaryList) ? primaryList : [];
    const sArr = Array.isArray(secondaryList) ? secondaryList : [];
    if (sArr.length === 0) return pArr;
    if (pArr.length === 0) return sArr;
    const secByUid = new Map();
    const secByKey = new Map();
    sArr.forEach(it => {
        if (!it || typeof it !== 'object' || !it.id) return;
        const lv = Math.max(1, Math.min(5, Math.floor(Number(it.level || 1))));
        if (it.uid) secByUid.set(String(it.uid), Math.max(lv, secByUid.get(String(it.uid)) || 1));
        const cellKey = `${String(it.id).trim()}_${Math.floor(Number(it.gx || 0))}_${Math.floor(Number(it.gy || 0))}`;
        secByKey.set(cellKey, Math.max(lv, secByKey.get(cellKey) || 1));
    });
    return pArr.map(it => {
        if (!it || typeof it !== 'object' || !it.id) return it;
        const curLv = Math.max(1, Math.min(5, Math.floor(Number(it.level || 1))));
        const byUidLv = it.uid ? (secByUid.get(String(it.uid)) || 1) : 1;
        const cellKey = `${String(it.id).trim()}_${Math.floor(Number(it.gx || 0))}_${Math.floor(Number(it.gy || 0))}`;
        const byKeyLv = secByKey.get(cellKey) || 1;
        const bestLv = Math.max(curLv, byUidLv, byKeyLv);
        return bestLv !== curLv ? { ...it, level: bestLv } : it;
    });
}

let _rsNormDocCacheKey = '';
let _rsNormDocCacheVal = null;



async function rsRefreshCoopMetaState(force = false) {
    const myId = String((typeof farmState !== 'undefined' && farmState.playerId) || '').trim();
    if (!myId || myId === '__GUEST_VIEWER__' || typeof fbGet !== 'function') return;
    const nowTs = Date.now();
    if (!force && nowTs - _rsLastCoopMetaRefreshAt < 4000) return;
    _rsLastCoopMetaRefreshAt = nowTs;

    try {
        const [lockVal, invVal] = await Promise.all([
            fbGet(`${RS_COOP_LOCKS_NODE}/${myId}`),
            fbGet(`${RS_COOP_INVITES_NODE}/${myId}`)
        ]);
        if (lockVal && typeof lockVal === 'object' && lockVal.roomId && lockVal.partnerId) {
            rsMyCoopLock = {
                roomId: String(lockVal.roomId).trim(),
                partnerId: String(lockVal.partnerId).trim(),
                partnerName: String(lockVal.partnerName || '合夥搭檔').trim(),
                lockedAt: Number(lockVal.lockedAt || nowTs)
            };
            rsSelectedPartnerId = rsMyCoopLock.partnerId;
            rsCachedCoopRoomId = rsMyCoopLock.roomId;
            // 同步檢查雙人店目前管理鎖與 1 小時加油冷卻狀態（A/B 任一方點擊後，雙方皆立即鎖定至冷卻結束）
            if (rsActiveMode !== 'coop') {
                const roomMeta = await fbGet(`${RS_COOP_NODE}/${rsMyCoopLock.roomId}`).catch(() => null);
                if (roomMeta && typeof roomMeta === 'object') {
                    if (Number(roomMeta.coopCheerExpiresAtMs || 0) > Date.now()) {
                        rsSaveLocalCoopCheer(rsMyCoopLock.roomId, roomMeta);
                    }
                    rsCachedCoopDoc = {
                        ...(rsCachedCoopDoc || {}),
                        roomId: rsMyCoopLock.roomId,
                        members: Array.isArray(roomMeta.members) ? roomMeta.members : [myId, rsMyCoopLock.partnerId].sort(),
                        member1Name: roomMeta.member1Name || '',
                        member2Name: roomMeta.member2Name || '',
                        activeManagerId: String(roomMeta.activeManagerId || '').trim(),
                        activeManagerName: String(roomMeta.activeManagerName || rsMyCoopLock.partnerName || '').trim(),
                        activeManagerLastActiveAt: Number(roomMeta.activeManagerLastActiveAt || 0),
                        coopCheerExpiresAtMs: Number(roomMeta.coopCheerExpiresAtMs || 0),
                        coopCheerById: String(roomMeta.coopCheerById || '').trim(),
                        coopCheerByName: String(roomMeta.coopCheerByName || '').trim(),
                        coopCheerAtMs: Number(roomMeta.coopCheerAtMs || 0)
                    };
                }
            }
        } else {
            // 若對方接受邀請時權限僅寫入房間節點而未寫入己方 lock，自動從雙人店房間列表補回配對鎖
            let recoveredLock = null;
            try {
                const allCoopRooms = await fbGet(RS_COOP_NODE).catch(() => null);
                if (allCoopRooms && typeof allCoopRooms === 'object') {
                    for (const [rKey, rDoc] of Object.entries(allCoopRooms)) {
                        if (!rDoc || typeof rDoc !== 'object') continue;
                        const rid = String(rDoc.roomId || rKey).trim();
                        const mems = Array.isArray(rDoc.members) ? rDoc.members.map(m => String(m || '').trim()) : rid.split('__');
                        if (mems.length >= 2 && mems.includes(myId)) {
                            const pId = mems.find(m => m && m !== myId) || '';
                            if (pId) {
                                const pName = String((mems[0] === pId ? rDoc.member1Name : rDoc.member2Name) || '合夥搭檔').trim();
                                recoveredLock = { roomId: rid, partnerId: pId, partnerName: pName, lockedAt: Number(rDoc.createdAt || nowTs) };
                                if (typeof fbPut === 'function') {
                                    fbPut(`${RS_COOP_LOCKS_NODE}/${myId}`, recoveredLock).catch(() => null);
                                }
                                break;
                            }
                        }
                    }
                }
            } catch (e) { /* ignore */ }

            if (recoveredLock) {
                rsMyCoopLock = recoveredLock;
                rsSelectedPartnerId = recoveredLock.partnerId;
                rsCachedCoopRoomId = recoveredLock.roomId;
            } else {
            const hadPrevCoop = Boolean(rsMyCoopLock && rsMyCoopLock.roomId);
            const prevPartnerName = (rsMyCoopLock && rsMyCoopLock.partnerName) || '合夥搭檔';
            rsMyCoopLock = null;
            rsCachedCoopDoc = null;
            rsCachedCoopRoomId = '';
            rsSelectedPartnerId = '';
            _rsConfirmDissolveCoop = false;
            if (hadPrevCoop && rsActiveMode === 'coop') {
                window._rsSavedCoopFloor = 1;
                rsActiveMode = 'personal';
                rsActiveFloor = (window._rsSavedPersonalFloor === 2) ? 2 : 1;
                if (typeof rsCloseTransientFloorModals === 'function') rsCloseTransientFloorModals();
                else rsResetPlacementSelectionState();
                _rsNormDocCacheKey = '';
                _rsNormDocCacheVal = null;
                rsRestaurantSim.hydratedFromSave = false;
                rsHydratedOwnerKey = '';
                renderRestaurantStreetsMainStage();
                if (typeof rsSyncTopHudMetrics === 'function') rsSyncTopHudMetrics();
                if (typeof showFarmToast === 'function') {
                    showFarmToast('💔 雙人合夥店已解散', `對方已單方面解除與「${prevPartnerName}」的合作並刪除雙人店資料，已自動返回個人茶屋。`);
                }
            }
            }
        }

        const list = [];
        if (invVal && typeof invVal === 'object') {
            Object.entries(invVal).forEach(([k, v]) => {
                if (v && typeof v === 'object' && v.status === 'pending' && v.fromId) {
                    list.push({
                        fromId: String(v.fromId || k).trim(),
                        fromName: String(v.fromName || `好友_${k.slice(-4)}`).trim(),
                        roomId: String(v.roomId || rsBuildCoopRoomId(myId, v.fromId || k)).trim(),
                        createdAt: Number(v.createdAt || 0)
                    });
                }
            });
        }
        list.sort((a, b) => b.createdAt - a.createdAt);
        rsIncomingCoopInvites = list;

        // 同步檢查己方發出的邀請是否仍在等待回應
        if (rsMyCoopLock && rsMyCoopLock.roomId) {
            rsOutgoingCoopInvite = null;
            rsSaveLocalOutgoingInvite(myId, null);
        } else {
            const curOut = rsOutgoingCoopInvite || rsLoadLocalOutgoingInvite(myId);
            if (curOut && curOut.toId) {
                const remoteOut = await fbGet(`${RS_COOP_INVITES_NODE}/${curOut.toId}/${myId}`).catch(() => undefined);
                if (remoteOut === null) {
                    // 對方已婉拒或邀請已失效
                    rsOutgoingCoopInvite = null;
                    rsSaveLocalOutgoingInvite(myId, null);
                } else if (remoteOut && typeof remoteOut === 'object') {
                    rsOutgoingCoopInvite = remoteOut;
                    rsSaveLocalOutgoingInvite(myId, remoteOut);
                } else {
                    rsOutgoingCoopInvite = curOut;
                }
            }
        }
    } catch (e) { /* ignore */ }
}

async function rsLoadCoopRoom(partnerId, forceCloudSync = true) {
    const myId = String((typeof farmState !== 'undefined' && farmState.playerId) || '').trim();
    if (!myId) return;
    await rsRefreshCoopMetaState(forceCloudSync);

    if (!rsMyCoopLock || !rsMyCoopLock.roomId) {
        rsCachedCoopDoc = null;
        rsCachedCoopRoomId = '';
        renderRestaurantStreetsMainStage();
        return;
    }

    const lockedPartnerId = rsMyCoopLock.partnerId;
    const roomId = rsMyCoopLock.roomId;
    rsSelectedPartnerId = lockedPartnerId;
    rsCachedCoopRoomId = roomId;

    const raw = await fbGet(`${RS_COOP_NODE}/${roomId}`);
    if (raw && typeof raw === 'object') {
        const loadLockCheck = rsGetCoopManagerLockInfo(raw);
        if (loadLockCheck.isLockedByPartner) {
            rsCachedCoopDoc = {
                ...(rsCachedCoopDoc || {}),
                roomId,
                activeManagerId: loadLockCheck.managerId,
                activeManagerName: loadLockCheck.managerName,
                activeManagerLastActiveAt: Number(raw.activeManagerLastActiveAt || 0)
            };
            rsActiveMode = 'personal';
            renderRestaurantStreetsMainStage();
            showFarmToast(
                `🔒 ${loadLockCheck.managerName} 正在線上管理中`,
                `目前由「${loadLockCheck.managerName}」正在線上管理雙人店，除非被釋放或無人管理，否則無法進入！`
            );
            return;
        }
        const norm = rsNormalizeCafeDoc({ ...raw, isCoopShop: true }, false, `coop:${roomId}`);
        if (Number(norm.coopCheerExpiresAtMs || 0) > Date.now()) {
            rsSaveLocalCoopCheer(roomId, norm);
        }
        rsCachedCoopDoc = {
            roomId,
            members: Array.isArray(raw.members) ? raw.members : [myId, lockedPartnerId].sort(),
            member1Name: raw.member1Name || '',
            member2Name: raw.member2Name || '',
            ...norm
        };
        rsActiveFloor = (norm.floor2Unlocked && window._rsSavedCoopFloor === 2) ? 2 : 1;
    } else {
        rsCachedCoopDoc = null;
        rsActiveFloor = 1;
    }
    _rsNormDocCacheKey = '';
    _rsNormDocCacheVal = null;
    rsRestaurantSim.hydratedFromSave = false;
    rsHydratedOwnerKey = '';
    renderRestaurantStreetsMainStage();
    if (typeof rsSyncTopHudMetrics === 'function') rsSyncTopHudMetrics();
}

let _rsLastPresenceTouchAt = 0;
async function rsTouchCoopPresenceOnly() {
    if (rsActiveMode !== 'coop' || !rsCachedCoopRoomId || !rsMyCoopLock || typeof fbPatch !== 'function') return;
    const nowTs = Date.now();
    if (nowTs - _rsLastPresenceTouchAt < 9000) return;
    _rsLastPresenceTouchAt = nowTs;
    const myId = String((typeof farmState !== 'undefined' && farmState.playerId) || '').trim();
    const sortedMem = (rsCachedCoopDoc && Array.isArray(rsCachedCoopDoc.members) && rsCachedCoopDoc.members.length >= 2)
        ? rsCachedCoopDoc.members.map(m => String(m || '').trim())
        : String(rsCachedCoopRoomId).split('__');
    const presenceField = sortedMem[1] === myId ? 'presenceB' : 'presenceA';
    if (rsCachedCoopDoc) rsCachedCoopDoc[presenceField] = nowTs;
    await fbPatch(`${RS_COOP_NODE}/${rsCachedCoopRoomId}`, { [presenceField]: nowTs }).catch(() => {});
}

async function rsSyncActiveCoopDocNow() {
    if (rsActiveMode !== 'coop' || !rsCachedCoopRoomId || typeof fbGet !== 'function') return;
    try {
        const raw = await fbGet(`${RS_COOP_NODE}/${rsCachedCoopRoomId}`);
        if (!raw || typeof raw !== 'object') {
            rsMyCoopLock = null;
            rsCachedCoopDoc = null;
            rsCachedCoopRoomId = '';
            rsSelectedPartnerId = '';
            _rsConfirmDissolveCoop = false;
            if (rsActiveMode === 'coop') {
                window._rsSavedCoopFloor = 1;
                rsActiveMode = 'personal';
                rsActiveFloor = (window._rsSavedPersonalFloor === 2) ? 2 : 1;
                if (typeof rsCloseTransientFloorModals === 'function') rsCloseTransientFloorModals();
                else rsResetPlacementSelectionState();
                _rsNormDocCacheKey = '';
                _rsNormDocCacheVal = null;
                rsRestaurantSim.hydratedFromSave = false;
                rsHydratedOwnerKey = '';
                renderRestaurantStreetsMainStage();
                if (typeof rsSyncTopHudMetrics === 'function') rsSyncTopHudMetrics();
                if (typeof showFarmToast === 'function') {
                    showFarmToast('💔 雙人合夥店已解散', '雙人店房間資料已刪除，已自動返回個人茶屋。');
                }
            }
            return;
        }
        const lockCheck = rsGetCoopManagerLockInfo(raw);
        if (lockCheck.isLockedByPartner) {
            rsCachedCoopDoc = {
                ...(rsCachedCoopDoc || {}),
                activeManagerId: lockCheck.managerId,
                activeManagerName: lockCheck.managerName,
                activeManagerLastActiveAt: Number(raw.activeManagerLastActiveAt || 0)
            };
            window._rsSavedCoopFloor = (rsActiveFloor === 2) ? 2 : 1;
            rsActiveMode = 'personal';
            rsActiveFloor = (window._rsSavedPersonalFloor === 2) ? 2 : 1;
            if (typeof rsCloseTransientFloorModals === 'function') rsCloseTransientFloorModals();
            else rsResetPlacementSelectionState();
            _rsNormDocCacheKey = '';
            _rsNormDocCacheVal = null;
            rsRestaurantSim.hydratedFromSave = false;
            rsHydratedOwnerKey = '';
            renderRestaurantStreetsMainStage();
            if (typeof rsSyncTopHudMetrics === 'function') rsSyncTopHudMetrics();
            if (typeof showFarmToast === 'function') {
                showFarmToast(`🔒 已由「${lockCheck.managerName}」接手管理`, '你先前閒置超時已釋放管理權，目前已切回個人茶屋。');
            }
            return;
        }
        const remoteUpdatedAt = Number(raw.updatedAt || 0);
        const localUpdatedAt = Number((rsCachedCoopDoc && rsCachedCoopDoc.updatedAt) || 0);
        if (remoteUpdatedAt > localUpdatedAt) {
            const _safeArr = (v) => (typeof rsToArray === 'function') ? rsToArray(v) : (Array.isArray(v) ? v : []);
            const _f2SigOf = (doc) => {
                if (!doc) return '';
                const f2 = (doc.floor2 && typeof doc.floor2 === 'object') ? doc.floor2 : {};
                return `${doc.floor2Unlocked ? 1 : 0}|${f2.gridSize || 12}|${f2.f2BoughtChairs ?? 2}|${_safeArr(f2.f2ChairLevels).join(',')}|${f2.f2BeltSlots || 4}|${f2.f2BigTableLv || 1}|${f2.f2BeltAbilityLv || 1}|${_safeArr(f2.f2UnlockedDishes).join(',')}|${_safeArr(f2.f2UnlockedEquips).join(',')}|${JSON.stringify(_safeArr(f2.layoutItems))}`;
            };
            const prevLayoutSig = JSON.stringify((rsCachedCoopDoc && rsCachedCoopDoc.layoutItems) || []) + '||' + _f2SigOf(rsCachedCoopDoc);
            const norm = rsNormalizeCafeDoc({ ...raw, isCoopShop: true }, false, `coop:${rsCachedCoopRoomId}`);
            if (Number(norm.coopCheerExpiresAtMs || 0) > Date.now()) {
                rsSaveLocalCoopCheer(rsCachedCoopRoomId, norm);
            }
            rsCachedCoopDoc = {
                ...rsCachedCoopDoc,
                ...norm
            };
            if (rsActiveFloor === 2 && !norm.floor2Unlocked) {
                rsActiveFloor = 1;
                window._rsSavedCoopFloor = 1;
            }
            _rsNormDocCacheKey = '';
            _rsNormDocCacheVal = null;
            const nextLayoutSig = JSON.stringify(norm.layoutItems || []) + '||' + _f2SigOf(norm);
            if (prevLayoutSig !== nextLayoutSig) {
                renderRestaurantStreetsMainStage();
            }
            if (typeof rsSyncTopHudMetrics === 'function') rsSyncTopHudMetrics();
        }
    } catch (e) { /* ignore */ }
}

function rsGetPersonalCafeDoc() {
    const myDoc = (typeof farmState !== 'undefined' && farmState.myFarm) ? farmState.myFarm : {};
    const rawMyCafe = (myDoc.streetsCafe && typeof myDoc.streetsCafe === 'object') ? { ...myDoc.streetsCafe } : {};
    if (!rawMyCafe.prankSquatter && myDoc.prankSquatter && typeof myDoc.prankSquatter === 'object') {
        rawMyCafe.prankSquatter = myDoc.prankSquatter;
    }
    const pid = String((typeof farmState !== 'undefined' && farmState.playerId) || '');
    return rsNormalizeCafeDoc(rawMyCafe, true, `personal:${pid}`);
}

let _rsSendingCoopInvite = false;
function rsSaveLocalOutgoingInvite(myId, invObj) {
    try {
        const key = `yuelao_streets_coop_outgoing_${myId}`;
        if (invObj) localStorage.setItem(key, JSON.stringify(invObj));
        else localStorage.removeItem(key);
    } catch (e) {}
}
function rsLoadLocalOutgoingInvite(myId) {
    try {
        const raw = localStorage.getItem(`yuelao_streets_coop_outgoing_${myId}`);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        return (parsed && parsed.toId && parsed.fromId === myId) ? parsed : null;
    } catch (e) { return null; }
}

async function rsCancelCoopInvite() {
    const myId = String((typeof farmState !== 'undefined' && farmState.playerId) || '').trim();
    if (!myId) return;
    const outInv = rsOutgoingCoopInvite || rsLoadLocalOutgoingInvite(myId);
    const targetId = String((outInv && outInv.toId) || '').trim();
    const targetName = String((outInv && outInv.toName) || '好友').trim();
    rsOutgoingCoopInvite = null;
    rsSaveLocalOutgoingInvite(myId, null);
    renderRestaurantStreetsMainStage();
    if (targetId && typeof fbDelete === 'function') {
        await fbDelete(`${RS_COOP_INVITES_NODE}/${targetId}/${myId}`).catch(() => null);
    }
    if (typeof showFarmToast === 'function') {
        showFarmToast('🗑️ 已取消雙人開店邀請', `已收回發送給「${targetName}」的雙人合夥邀請，現在可重新選擇其他好友。`);
    }
}
window.rsCancelCoopInvite = rsCancelCoopInvite;

async function rsSendCoopInvite(targetFriendId) {
    if (_rsSendingCoopInvite) return;
    const myId = String((typeof farmState !== 'undefined' && farmState.playerId) || '').trim();
    const targetId = String(targetFriendId || '').trim();
    if (!myId || !targetId || myId === targetId) return;
    if (rsOutgoingCoopInvite && rsOutgoingCoopInvite.status === 'pending') {
        showFarmToast('⏳ 目前已有邀請中', `正在等待「${rsOutgoingCoopInvite.toName}」回應，若要改邀他人請先按「取消邀請」。`);
        return;
    }
    _rsSendingCoopInvite = true;
    try {

    const myPersonalCafe = rsGetPersonalCafeDoc();
    const myLv = rsGetStageInfoByExp((myPersonalCafe && myPersonalCafe.exp) || 0).lv;
    if (myLv < RS_COOP_UNLOCK_LV) {
        showFarmToast(
            `🔒 需茶屋 Lv.${RS_COOP_UNLOCK_LV} 才可申請`,
            `你的個人茶屋目前為 Lv.${myLv}，需先升級至 Lv.${RS_COOP_UNLOCK_LV} 才能解鎖雙人合作夥伴並向好友發送申請喔！`
        );
        return;
    }

    const friends = rsGetFriendsList();
    const targetFriend = friends.find(f => String(f.id) === targetId);
    if (!targetFriend) {
        showFarmToast('⚠️ 僅限邀請好友', '只能邀請你的七日紅線好友一起開設雙人合夥店！');
        return;
    }

    // 檢查對方好友的個人茶屋是否也已達 Lv.4
    try {
        const targetFarm = await fbGet(`${FARM_ROOT_NODE}/${targetId}`);
        const targetCafeExp = Number((targetFarm && targetFarm.streetsCafe && targetFarm.streetsCafe.exp) || 0);
        const targetLv = rsGetStageInfoByExp(targetCafeExp).lv;
        if (targetLv < RS_COOP_UNLOCK_LV) {
            showFarmToast(
                `🔒 對方尚未達 Lv.${RS_COOP_UNLOCK_LV}`,
                `好友「${targetFriend.nickname}」的個人茶屋目前為 Lv.${targetLv}，需雙方皆達 Lv.${RS_COOP_UNLOCK_LV} 才能申請雙人合夥開店喔！`
            );
            return;
        }
    } catch (e) { /* ignore */ }

    await rsRefreshCoopMetaState(true);

    // 互斥檢查 1：我方是否已經跟別人開店（例如 A 與 B 已開店，B 就不能再邀 C）
    if (rsMyCoopLock && rsMyCoopLock.roomId) {
        showFarmToast(
            '🔒 已有雙人合夥店',
            `你目前已與「${rsMyCoopLock.partnerName}」共同經營雙人店，每位玩家同時只能經營 1 間雙人店！`
        );
        return;
    }

    // 互斥檢查 2：對方好友是否已經跟別人開店（例如 A 與 B 已開店，C 就不能邀請 B）
    try {
        const targetLock = await fbGet(`${RS_COOP_LOCKS_NODE}/${targetId}`);
        if (targetLock && typeof targetLock === 'object' && targetLock.roomId) {
            showFarmToast(
                '🔒 對方已與其他好友開店',
                `「${targetFriend.nickname}」目前已與其他好友共同經營雙人店，無法重複邀請喔！`
            );
            return;
        }
    } catch (e) { /* ignore */ }

    const nowTs = Date.now();
    const myNick = String(farmState.nickname || (farmState.myFarm && farmState.myFarm.ownerName) || `店長_${myId.slice(-4)}`);
    const roomId = rsBuildCoopRoomId(myId, targetId);
    const invitePayload = {
        fromId: myId,
        fromName: myNick,
        toId: targetId,
        toName: targetFriend.nickname,
        roomId,
        status: 'pending',
        createdAt: nowTs
    };

    await fbPut(`${RS_COOP_INVITES_NODE}/${targetId}/${myId}`, invitePayload);
    rsOutgoingCoopInvite = invitePayload;
    rsSaveLocalOutgoingInvite(myId, invitePayload);
    rsCoopFriendPickerOpen = false;
    renderRestaurantStreetsMainStage();
    showFarmToast(
        '💌 已送出雙人開店邀請！',
        `已邀請「${targetFriend.nickname}」一起開設雙人結緣茶屋，目前顯示「邀請中」（可隨時點「取消邀請」收回）。`
    );
    } finally {
        _rsSendingCoopInvite = false;
    }
}

let _rsRespondingCoopInvite = false;
async function rsRespondCoopInvite(fromId, accept) {
    if (_rsRespondingCoopInvite) return;
    const myId = String((typeof farmState !== 'undefined' && farmState.playerId) || '').trim();
    const inviterId = String(fromId || '').trim();
    if (!myId || !inviterId) return;

    _rsRespondingCoopInvite = true;
    try {
    if (accept && typeof showRsFloatingNotice === 'function') {
        showRsFloatingNotice('⏳ 正在確認雙人開店配對...', 'neutral', true);
    }
    await rsRefreshCoopMetaState(true);
    const inv = rsIncomingCoopInvites.find(x => x.fromId === inviterId);
    const inviterName = (inv && inv.fromName)
        || (rsGetFriendsList().find(f => String(f.id) === inviterId) || {}).nickname
        || `好友_${inviterId.slice(-4)}`;

    if (!accept) {
        await fbDelete(`${RS_COOP_INVITES_NODE}/${myId}/${inviterId}`);
        rsIncomingCoopInvites = rsIncomingCoopInvites.filter(x => x.fromId !== inviterId);
        renderRestaurantStreetsMainStage();
        showFarmToast('已婉拒邀請', `已婉拒「${inviterName}」的雙人開店邀請。`);
        return;
    }

    // 接受前檢查自身個人茶屋是否已達 Lv.4 解鎖門檻
    const myPersonalCafeForAccept = rsGetPersonalCafeDoc();
    const myLvForAccept = rsGetStageInfoByExp((myPersonalCafeForAccept && myPersonalCafeForAccept.exp) || 0).lv;
    if (myLvForAccept < RS_COOP_UNLOCK_LV) {
        showFarmToast(
            `🔒 需茶屋 Lv.${RS_COOP_UNLOCK_LV} 才可開啟雙人店`,
            `你的個人茶屋目前為 Lv.${myLvForAccept}，需先升級至 Lv.${RS_COOP_UNLOCK_LV} 才能接受雙人合作夥伴邀請喔！`
        );
        return;
    }

    // 接受前再次執行雙方互斥鎖檢查（避免同時接受多位好友邀請）
    if (rsMyCoopLock && rsMyCoopLock.roomId) {
        await fbDelete(`${RS_COOP_INVITES_NODE}/${myId}/${inviterId}`);
        rsIncomingCoopInvites = rsIncomingCoopInvites.filter(x => x.fromId !== inviterId);
        renderRestaurantStreetsMainStage();
        showFarmToast('🔒 無法接受邀請', `你目前已與「${rsMyCoopLock.partnerName}」開設雙人店，無法同時與兩位好友開店！`);
        return;
    }

    const inviterLock = await fbGet(`${RS_COOP_LOCKS_NODE}/${inviterId}`);
    if (inviterLock && typeof inviterLock === 'object' && inviterLock.roomId) {
        await fbDelete(`${RS_COOP_INVITES_NODE}/${myId}/${inviterId}`);
        rsIncomingCoopInvites = rsIncomingCoopInvites.filter(x => x.fromId !== inviterId);
        renderRestaurantStreetsMainStage();
        showFarmToast('🔒 對方已與其他好友開店', `「${inviterName}」已先與其他好友完成開店配對，此邀請已失效。`);
        return;
    }

    const nowTs = Date.now();
    const myNick = String(farmState.nickname || (farmState.myFarm && farmState.myFarm.ownerName) || `店長_${myId.slice(-4)}`);
    const roomId = rsBuildCoopRoomId(myId, inviterId);
    const sortedMembers = [myId, inviterId].sort();
    const m1Name = sortedMembers[0] === myId ? myNick : inviterName;
    const m2Name = sortedMembers[1] === myId ? myNick : inviterName;

    // 雙人店正式成立：初始 Lv.1（exp: 0）、金幣 100（coins: 100），並作為獨立店面納入排行榜
    const initCoopCafe = rsNormalizeCafeDoc({
        shopName: `${m1Name}×${m2Name} 雙人茶屋`,
        awningTheme: 'sakura_cafe',
        isCoopShop: true,
        gridSize: RS_COOP_GRID_SIZE,
        unlockedChefs: 2,
        unlockedWaiters: 2,
        coins: 100,
        exp: 0,
        popularity: 120,
        likesCount: 2,
        updatedAt: nowTs
    }, false, `coop:${roomId}`);
    const initCoopDoc = {
        ...initCoopCafe,
        layoutItemsA: (initCoopCafe.layoutItems || []).filter(it => Math.floor(Number(it.gx || 0)) < 6),
        layoutItemsB: (initCoopCafe.layoutItems || []).filter(it => Math.floor(Number(it.gx || 0)) >= 6),
        presenceA: sortedMembers[0] === myId ? nowTs : 0,
        presenceB: sortedMembers[1] === myId ? nowTs : 0,
        activeManagerId: myId,
        activeManagerName: myNick,
        activeManagerLastActiveAt: nowTs,
        roomId,
        members: sortedMembers,
        member1Name: m1Name,
        member2Name: m2Name,
        createdAt: nowTs,
        updatedAt: nowTs
    };

    await fbPut(`${RS_COOP_NODE}/${roomId}`, initCoopDoc);
    await Promise.all([
        fbPut(`${RS_COOP_LOCKS_NODE}/${myId}`, {
            roomId,
            partnerId: inviterId,
            partnerName: inviterName,
            lockedAt: nowTs
        }).catch(() => null),
        fbPut(`${RS_COOP_LOCKS_NODE}/${inviterId}`, {
            roomId,
            partnerId: myId,
            partnerName: myNick,
            lockedAt: nowTs
        }).catch(() => null),
        fbDelete(`${RS_COOP_INVITES_NODE}/${myId}/${inviterId}`).catch(() => null)
    ]);

    rsMyCoopLock = {
        roomId,
        partnerId: inviterId,
        partnerName: inviterName,
        lockedAt: nowTs
    };
    rsIncomingCoopInvites = rsIncomingCoopInvites.filter(x => x.fromId !== inviterId);
    rsSelectedPartnerId = inviterId;
    rsCachedCoopRoomId = roomId;
    rsCachedCoopDoc = initCoopDoc;
    _rsCoopMyLastActiveAt = nowTs;
    _rsCoopManagerHeartbeatAt = nowTs;
    window._rsSavedPersonalFloor = (rsActiveFloor === 2) ? 2 : 1;
    window._rsSavedCoopFloor = 1;
    rsActiveMode = 'coop';
    rsActiveFloor = 1;
    if (typeof rsCloseTransientFloorModals === 'function') rsCloseTransientFloorModals();
    _rsNormDocCacheKey = '';
    _rsNormDocCacheVal = null;
    rsRestaurantSim.hydratedFromSave = false;
    rsHydratedOwnerKey = '';

    renderRestaurantStreetsMainStage();
    if (typeof rsSyncTopHudMetrics === 'function') rsSyncTopHudMetrics();
    rsRefreshGlobalLeaderboard(true);
    showFarmToast(
        '🎉 雙人合夥店正式開幕！',
        `你與「${inviterName}」已成功開設獨立雙人茶屋（初始 Lv.1・金幣 $100），雙方將即時共享等級、金幣與排行榜排名！`
    );
    } catch (err) {
        console.warn('rsRespondCoopInvite error:', err);
        if (typeof showFarmToast === 'function') {
            showFarmToast('⚠️ 操作未能完成', '網路或權限異常，請稍後再試一次「接受」！');
        }
    } finally {
        _rsRespondingCoopInvite = false;
    }
}

function rsPromptDissolveCoop() {
    _rsConfirmDissolveCoop = true;
    renderRestaurantStreetsMainStage();
}
window.rsPromptDissolveCoop = rsPromptDissolveCoop;

function rsCancelDissolveCoop() {
    _rsConfirmDissolveCoop = false;
    renderRestaurantStreetsMainStage();
}
window.rsCancelDissolveCoop = rsCancelDissolveCoop;

async function rsDissolveCoopPartnership(confirmed = false) {
    const myId = String((typeof farmState !== 'undefined' && farmState.playerId) || '').trim();
    if (!myId || !rsMyCoopLock || !rsMyCoopLock.roomId) return;

    if (!confirmed) {
        _rsConfirmDissolveCoop = true;
        rsActiveDrawer = 'staff';
        renderRestaurantStreetsMainStage();
        showFarmToast('⚠️ 確認解除雙人合作？', '請在下方「員工與合夥」面板點擊「確認解除並刪除」，雙人店所有資料將一併清空！');
        return;
    }

    const roomId = String(rsMyCoopLock.roomId || '').trim();
    const partnerId = String(rsMyCoopLock.partnerId || '').trim();
    const partnerName = String(rsMyCoopLock.partnerName || '合夥搭檔').trim();
    const docMembers = (rsCachedCoopDoc && Array.isArray(rsCachedCoopDoc.members))
        ? rsCachedCoopDoc.members.map(m => String(m || '').trim()).filter(Boolean)
        : [];
    const allMemberIds = Array.from(new Set([myId, partnerId, ...docMembers].filter(Boolean)));

    try {
        if (typeof fbDelete === 'function') {
            const delTasks = [
                fbDelete(`${RS_COOP_NODE}/${roomId}`).catch(() => {})
            ];
            allMemberIds.forEach(mid => {
                delTasks.push(fbDelete(`${RS_COOP_LOCKS_NODE}/${mid}`).catch(() => {}));
            });
            if (partnerId) {
                delTasks.push(fbDelete(`${RS_COOP_INVITES_NODE}/${myId}/${partnerId}`).catch(() => {}));
                delTasks.push(fbDelete(`${RS_COOP_INVITES_NODE}/${partnerId}/${myId}`).catch(() => {}));
            }
            await Promise.all(delTasks);
        }
    } catch (e) { /* ignore */ }

    // Purge the deleted co-op shop from local leaderboard cache so it disappears immediately
    try {
        const coopShopKey = `coop__${roomId}`;
        if (Array.isArray(rsGlobalLeaderboardState.entries)) {
            rsGlobalLeaderboardState.entries = rsGlobalLeaderboardState.entries
                .filter(row => String(row && row.id) !== coopShopKey)
                .map((row, idx) => ({ ...row, rank: idx + 1 }));
        }
        const rawCache = localStorage.getItem(RS_GLOBAL_LEADERBOARD_CACHE_KEY);
        if (rawCache) {
            const parsed = JSON.parse(rawCache);
            if (parsed && Array.isArray(parsed.entries)) {
                parsed.entries = parsed.entries
                    .filter(row => String(row && row.id) !== coopShopKey)
                    .map((row, idx) => ({ ...row, rank: idx + 1 }));
                localStorage.setItem(RS_GLOBAL_LEADERBOARD_CACHE_KEY, JSON.stringify(parsed));
            }
        }
    } catch (e) { /* ignore */ }

    try {
        if (rsCachedCoopRoomId) localStorage.removeItem(`yuelao_rs_f2_unlocked_coop_${rsCachedCoopRoomId}`);
    } catch (e) {}
    window._rsSavedCoopFloor = 1;
    rsMyCoopLock = null;
    rsCachedCoopDoc = null;
    rsCachedCoopRoomId = '';
    rsSelectedPartnerId = '';
    _rsConfirmDissolveCoop = false;
    if (typeof rsCloseTransientFloorModals === 'function') rsCloseTransientFloorModals();
    else rsResetPlacementSelectionState();
    rsActiveMode = 'personal';
    rsActiveFloor = (window._rsSavedPersonalFloor === 2) ? 2 : 1;
    _rsNormDocCacheKey = '';
    _rsNormDocCacheVal = null;
    const personalResetCtx = rsGetActiveContext();
    rsRestaurantSim.unlockedChefs = Math.max(1, Math.min(5, Math.floor(Number((personalResetCtx.cafe && personalResetCtx.cafe.unlockedChefs) || 1))));
    rsRestaurantSim.unlockedWaiters = Math.max(1, Math.min(5, Math.floor(Number((personalResetCtx.cafe && personalResetCtx.cafe.unlockedWaiters) || 1))));
    rsRestaurantSim.hydratedFromSave = false;
    rsHydratedOwnerKey = '';

    renderRestaurantStreetsMainStage();
    if (typeof rsSyncTopHudMetrics === 'function') rsSyncTopHudMetrics();
    if (typeof rsRefreshGlobalLeaderboard === 'function') rsRefreshGlobalLeaderboard(true);
    showFarmToast(
        '💔 已解除雙人合夥並刪除雙人店資料',
        `已結束與「${partnerName}」的雙人店合作並清空房間資料，目前已切回你的個人茶屋！`
    );
}
window.rsDissolveCoopPartnership = rsDissolveCoopPartnership;

async function rsReleaseCoopManagerAndReturnPersonal(reasonToastTitle = '', reasonToastDesc = '') {
    const wasCoop = rsActiveMode === 'coop';
    const roomId = String(rsCachedCoopRoomId || (rsMyCoopLock && rsMyCoopLock.roomId) || '').trim();
    const myId = String((typeof farmState !== 'undefined' && farmState.playerId) || '').trim();
    rsResetPlacementSelectionState();

    if (wasCoop && roomId && rsCachedCoopDoc) {
        try {
            // 先保存雙人店最新營業與家具進度至雲端，再清空管理員鎖定讓搭檔可立即接手
            await rsFlushLocalProgressNow(true, true, false, false);
            if (typeof fbPatch === 'function') {
                const liveRoom = await fbGet(`${RS_COOP_NODE}/${roomId}`).catch(() => null);
                if (liveRoom && typeof liveRoom === 'object') {
                    const curMgr = String(liveRoom.activeManagerId || '').trim();
                    if (!curMgr || curMgr === myId) {
                        await fbPatch(`${RS_COOP_NODE}/${roomId}`, {
                            activeManagerId: '',
                            activeManagerName: '',
                            activeManagerLastActiveAt: 0
                        }).catch(() => {});
                    }
                }
            }
        } catch (e) { /* ignore */ }
    }

    if (rsCachedCoopDoc && (!rsCachedCoopDoc.activeManagerId || rsCachedCoopDoc.activeManagerId === myId)) {
        rsCachedCoopDoc = {
            ...rsCachedCoopDoc,
            activeManagerId: '',
            activeManagerName: '',
            activeManagerLastActiveAt: 0
        };
    }
    if (wasCoop) {
        window._rsSavedCoopFloor = (rsActiveFloor === 2) ? 2 : 1;
    }
    _rsCoopMyLastActiveAt = 0;
    _rsCoopManagerHeartbeatAt = 0;
    if (typeof rsCloseTransientFloorModals === 'function') rsCloseTransientFloorModals();
    rsActiveMode = 'personal';
    rsActiveFloor = (window._rsSavedPersonalFloor === 2) ? 2 : 1;
    _rsNormDocCacheKey = '';
    _rsNormDocCacheVal = null;
    rsRestaurantSim.hydratedFromSave = false;
    rsHydratedOwnerKey = '';
    renderRestaurantStreetsMainStage();
    if (typeof rsSyncTopHudMetrics === 'function') rsSyncTopHudMetrics();
    if (reasonToastTitle && typeof showFarmToast === 'function') {
        showFarmToast(reasonToastTitle, reasonToastDesc);
    }
}
window.rsReleaseCoopManagerAndReturnPersonal = rsReleaseCoopManagerAndReturnPersonal;

async function rsSwitchMode(mode) {
    const nextMode = mode === 'coop' ? 'coop' : 'personal';
    rsResetPlacementSelectionState();
    if (nextMode === 'personal') {
        await rsReleaseCoopManagerAndReturnPersonal();
        return;
    }

    await rsRefreshCoopMetaState(true);
    if (rsMyCoopLock && rsMyCoopLock.roomId && rsMyCoopLock.partnerId) {
        const roomId = String(rsMyCoopLock.roomId || '').trim();
        const myId = String((typeof farmState !== 'undefined' && farmState.playerId) || '').trim();
        const myNick = String(farmState.nickname || (farmState.myFarm && farmState.myFarm.ownerName) || `店長_${myId.slice(-4)}`).trim();
        const raw = (typeof fbGet === 'function')
            ? await fbGet(`${RS_COOP_NODE}/${roomId}`).catch(() => null)
            : null;
        if (!raw || typeof raw !== 'object') {
            rsMyCoopLock = null;
            rsCachedCoopDoc = null;
            rsCachedCoopRoomId = '';
            rsActiveMode = 'personal';
            renderRestaurantStreetsMainStage();
            showFarmToast('💔 雙人合夥店已解散', '找不到該雙人店房間資料，對方可能已解除合作。');
            return;
        }
        const lockInfo = rsGetCoopManagerLockInfo(raw);
        if (lockInfo.isLockedByPartner) {
            rsCachedCoopDoc = {
                ...(rsCachedCoopDoc || {}),
                roomId,
                activeManagerId: lockInfo.managerId,
                activeManagerName: lockInfo.managerName,
                activeManagerLastActiveAt: Number(raw.activeManagerLastActiveAt || 0)
            };
            rsActiveMode = 'personal';
            renderRestaurantStreetsMainStage();
            if (typeof showRsFloatingNotice === 'function') {
                showRsFloatingNotice(`🔒 ${lockInfo.managerName} 正在線上管理中（約剩 ${lockInfo.remainingSec} 秒釋放）`, 'gold', true);
            }
            showFarmToast(
                `🔒 ${lockInfo.managerName} 正在線上管理中`,
                `目前由「${lockInfo.managerName}」正在線上管理雙人店，除非對方切回個人釋放管理或閒置滿 1 分鐘（約剩 ${lockInfo.remainingSec} 秒）變為無人管理，否則無法進入喔！`
            );
            return;
        }

        const nowTs = Date.now();
        _rsCoopMyLastActiveAt = nowTs;
        _rsCoopManagerHeartbeatAt = nowTs;
        if (typeof fbPatch === 'function') {
            await fbPatch(`${RS_COOP_NODE}/${roomId}`, {
                activeManagerId: myId,
                activeManagerName: myNick,
                activeManagerLastActiveAt: nowTs
            }).catch(() => {});
            // 寫入後再次確認管理鎖歸屬（防止雙方同毫秒搶點進入）
            const verifyRaw = await fbGet(`${RS_COOP_NODE}/${roomId}`).catch(() => null);
            const verifyLock = rsGetCoopManagerLockInfo(verifyRaw);
            if (verifyLock.isLockedByPartner) {
                _rsCoopMyLastActiveAt = 0;
                _rsCoopManagerHeartbeatAt = 0;
                rsCachedCoopDoc = {
                    ...(rsCachedCoopDoc || {}),
                    roomId,
                    activeManagerId: verifyLock.managerId,
                    activeManagerName: verifyLock.managerName,
                    activeManagerLastActiveAt: Number((verifyRaw && verifyRaw.activeManagerLastActiveAt) || 0)
                };
                rsActiveMode = 'personal';
                renderRestaurantStreetsMainStage();
                if (typeof showRsFloatingNotice === 'function') {
                    showRsFloatingNotice(`🔒 ${verifyLock.managerName} 正在線上管理中`, 'gold', true);
                }
                showFarmToast(
                    `🔒 ${verifyLock.managerName} 正在線上管理中`,
                    `「${verifyLock.managerName}」已先一步進入管理雙人店，待對方釋放或無人管理時即可接手！`
                );
                return;
            }
        }
        if (rsActiveMode === 'personal') {
            window._rsSavedPersonalFloor = (rsActiveFloor === 2) ? 2 : 1;
            if (typeof rsFlushLocalProgressNow === 'function') {
                rsFlushLocalProgressNow(true, true, false, false);
            }
        }
        if (typeof rsCloseTransientFloorModals === 'function') rsCloseTransientFloorModals();
        rsActiveMode = 'coop';
        await rsLoadCoopRoom(rsMyCoopLock.partnerId, true);
        showFarmToast(
            '💞 已進入管理雙人合夥店',
            '你目前正在線上管理雙人店（切回個人店或閒置滿 1 分鐘將自動釋放管理權）。'
        );
        return;
    }

    // 尚未建立雙人店時，先展開員工抽屜中的「雙人開店邀請」面板讓玩家邀請好友或接受好友邀請
    rsActiveMode = 'personal';
    rsActiveDrawer = 'staff';
    renderRestaurantStreetsMainStage();
    showFarmToast(
        '💌 雙人合夥店需先邀請好友並獲接受',
        '請在下方「💞 雙人合夥店邀請」選擇一位好友送出邀請（或接受好友寄來的邀請），雙方確認後即可正式開店！'
    );
}

function rsSelectCoopPartner(pid) {
    rsSelectedPartnerId = String(pid || '').trim();
    if (rsSelectedPartnerId) rsSwitchMode('coop');
}



let _rsCheeringCoopInFlight = false;
async function rsTriggerCoopCheer() {
    if (_rsCheeringCoopInFlight) return;
    if (typeof rsActiveMode === 'undefined' || rsActiveMode !== 'coop') return;
    const localCheerCheck = (typeof rsGetCoopCheerInfo === 'function') ? rsGetCoopCheerInfo() : { active: false };
    if (localCheerCheck.active) return;
    const myId = String((typeof farmState !== 'undefined' && farmState.playerId) || '').trim();
    if (!myId || !rsMyCoopLock || !rsMyCoopLock.roomId) return;
    const roomId = String(rsMyCoopLock.roomId).trim();
    const myNick = String(farmState.nickname || (farmState.myFarm && farmState.myFarm.ownerName) || `店長_${myId.slice(-4)}`).trim();

    _rsCheeringCoopInFlight = true;
    try {
        const latestRoom = (typeof fbGet === 'function')
            ? await fbGet(`${RS_COOP_NODE}/${roomId}`).catch(() => null)
            : null;
        if (!latestRoom || typeof latestRoom !== 'object') {
            showFarmToast('💔 雙人合夥店已解散', '找不到該雙人店資料，請重新確認雙人合夥狀態。');
            return;
        }
        const nowTs = Date.now();
        const curExp = Number(latestRoom.coopCheerExpiresAtMs || 0);
        if (curExp > nowTs) {
            const byWho = String(latestRoom.coopCheerByName || '合夥搭檔').trim();
            const syncedPayload = {
                coopCheerExpiresAtMs: curExp,
                coopCheerById: String(latestRoom.coopCheerById || '').trim(),
                coopCheerByName: byWho,
                coopCheerAtMs: Number(latestRoom.coopCheerAtMs || 0)
            };
            rsSaveLocalCoopCheer(roomId, syncedPayload);
            rsCachedCoopDoc = {
                ...(rsCachedCoopDoc || {}),
                ...latestRoom,
                ...syncedPayload
            };
            renderRestaurantStreetsMainStage();
            return;
        }

        const nextExp = nowTs + RS_COOP_CHEER_DURATION_MS;
        const cheerPatch = {
            coopCheerExpiresAtMs: nextExp,
            coopCheerById: myId,
            coopCheerByName: myNick,
            coopCheerAtMs: nowTs,
            updatedAt: nowTs
        };
        rsSaveLocalCoopCheer(roomId, cheerPatch);
        if (typeof fbPatch === 'function') {
            await fbPatch(`${RS_COOP_NODE}/${roomId}`, cheerPatch);
        }
        rsCachedCoopDoc = {
            ...(rsCachedCoopDoc || {}),
            ...latestRoom,
            ...cheerPatch
        };
        renderRestaurantStreetsMainStage();
        if (typeof rsSyncTopHudMetrics === 'function') rsSyncTopHudMetrics();
        if (typeof showFarmToast === 'function') {
            showFarmToast(
                '📣 雙人店加油成功！評論家星級推薦啟動（1小時）',
                `「${myNick}」為雙人合夥店加油打氣！接下來 60 分鐘內雙人店享有評論家星級推薦加成（客流量 +45%、小費與單價收益 +25%）！`
            );
        }
    } catch (err) {
        console.warn('rsTriggerCoopCheer error:', err);
        if (typeof showFarmToast === 'function') {
            showFarmToast('⚠️ 加油操作失敗', '網路連線異常，請稍後再點一次「📣 加油」！');
        }
    } finally {
        _rsCheeringCoopInFlight = false;
    }
}
window.rsTriggerCoopCheer = rsTriggerCoopCheer;
