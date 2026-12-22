
const _rsActiveActionLocks = new Set();
async function rsRunWithActionLock(lockKey, asyncFn) {
    const key = String(lockKey || 'default');
    if (_rsActiveActionLocks.has(key)) return;
    _rsActiveActionLocks.add(key);
    try {
        return await asyncFn();
    } finally {
        _rsActiveActionLocks.delete(key);
    }
}

// ==================== 🏮 神社茶屋核心狀態、主舞台與抽屜介面模組 (farm-house.js) ====================
function rsResetPlacementSelectionState() {
    rsSelectedPlaceEquipId = '';
    rsSelectedPlacedUid = '';
    _rsConfirmRemoveUid = '';
    _rsConfirmStoreAll = false;
    rsMovingPlacedUid = '';
    if (typeof _rsDirectDragEquipState === 'object' && _rsDirectDragEquipState) {
        _rsDirectDragEquipState.active = false;
        _rsDirectDragEquipState.uid = '';
        _rsDirectDragEquipState.moved = false;
    }
}

function rsCancelEquipLongPress() {
    if (_rsLongPressTimer) {
        clearTimeout(_rsLongPressTimer);
        _rsLongPressTimer = null;
    }
    _rsLongPressTargetUid = '';
}

let _rsMoveModalState = {
    mode: 'move', // 'move' | 'buy'
    uid: '',
    buyEquipId: '',
    targetGx: -1,
    targetGy: -1
};

function findFirstValidCellForEquip(ctx, meta, excludeUid = '') {
    if (!ctx || !meta) return null;
    const gridSize = rsGetGridSize(ctx);
    const gridRows = rsGetGridRows(gridSize);
    const bounds = rsGetCoopZoneBounds(ctx);
    const items = (ctx.cafe && Array.isArray(ctx.cafe.layoutItems)) ? ctx.cafe.layoutItems : [];
    const occSet = new Set(items.filter(it => !excludeUid || it.uid !== excludeUid).map(it => `${Number(it.gx)}_${Number(it.gy)}`));
    for (let gy = 0; gy < gridRows; gy++) {
        const isKitchen = gy === RS_KITCHEN_ROW;
        const isPassBand = gy >= RS_PASS_START_ROW && gy <= RS_PASS_END_ROW;
        const isBlockedBand = rsIsBlockedRow(gy);
        const tileZone = isKitchen ? 'kitchen' : (isPassBand ? 'pass' : (isBlockedBand ? 'blocked' : 'dining'));
        if (isBlockedBand || meta.zone !== tileZone) continue;
        for (let gx = bounds.gxMin; gx <= bounds.gxMax; gx++) {
            if (occSet.has(`${gx}_${gy}`)) continue;
            if (rsEquipNeedsSpacing(meta) && rsHasAdjacentTableConflict(items, gx, gy, excludeUid, meta, bounds.isCoop)) continue;
            return { gx, gy };
        }
    }
    return null;
}


let rsSelectedDishId = 'roll_cake';
let rsFriendPageOffset = 0;
let rsFriendSearchQuery = '';
function rsToggleCoopFriendPicker() {
    rsCoopFriendPickerOpen = !rsCoopFriendPickerOpen;
    window._rsSelectDropdownOpenUntil = rsCoopFriendPickerOpen ? (Date.now() + 20000) : 0;
    renderRestaurantStreetsMainStage();
}
window.rsToggleCoopFriendPicker = rsToggleCoopFriendPicker;

function rsSelectCoopInviteFriend(fid, shouldRerender = true) {
    rsSelectedCoopInviteFriendId = String(fid || '').trim();
    rsCoopFriendPickerOpen = false;
    window._rsSelectDropdownOpenUntil = 0;
    if (shouldRerender) {
        renderRestaurantStreetsMainStage();
    }
}
window.rsSelectCoopInviteFriend = rsSelectCoopInviteFriend;

function rsSetFriendSearchQuery(val) {
    rsFriendSearchQuery = String(val || '').trim();
    rsFriendPageOffset = 0;
    renderRestaurantStreetsMainStage();
    setTimeout(() => {
        const inp = document.getElementById('rsFriendSearchInput');
        if (inp) {
            inp.focus();
            const len = inp.value.length;
            try { inp.setSelectionRange(len, len); } catch (e) {}
        }
    }, 0);
}
window.rsSetFriendSearchQuery = rsSetFriendSearchQuery;
let rsDraftPriceMultiplier = {};

const RS_LOCAL_AUTOSAVE_PREFIX = 'yuelao_streets_autosave_v2_';
const RS_LEGACY_AUTOSAVE_PREFIXES = ['yuelao_streets_autosave_v2_', 'yuelao_streets_autosave_v1_'];

function rsGetLocalAutoSaveKey() {
    const pid = String((typeof farmState !== 'undefined' && farmState.playerId) || 'guest').trim();
    if (rsActiveMode === 'coop' && rsCachedCoopRoomId) {
        return `${RS_LOCAL_AUTOSAVE_PREFIX}coop_${rsCachedCoopRoomId}`;
    }
    return `${RS_LOCAL_AUTOSAVE_PREFIX}${pid}_personal`;
}

function rsBuildCurrentSimStateObj() {
    const nowTs = Date.now();
    return {
        schemaVer: 3,
        savedAtMs: nowTs,
        paused: false,
        simSpeed: Number(rsRestaurantSim.simSpeed || 1),
        dayNumber: rsRestaurantSim.dayNumber,
        clockMinutes: Number(rsRestaurantSim.clockMinutes || 0),
        cleanliness: Math.round(rsRestaurantSim.cleanliness),
        securityLevel: rsRestaurantSim.securityLevel,
        promoDishId: rsRestaurantSim.promoDishId,
        priceMultiplier: { ...rsRestaurantSim.priceMultiplier },
        stock: { ...rsRestaurantSim.stock },
        shifts: JSON.parse(JSON.stringify(rsRestaurantSim.shifts)),
        pendingTipsCoins: Math.floor(rsRestaurantSim.pendingTipsCoins || 0),
        lastDailyReport: rsRestaurantSim.lastDailyReport,
        settledDayNumber: rsRestaurantSim.settledDayNumber,
        dailyStats: rsRestaurantSim.dailyStats ? JSON.parse(JSON.stringify(rsRestaurantSim.dailyStats)) : null,
        criticScheduleDay: Math.floor(rsRestaurantSim.criticScheduleDay || 0),
        criticScheduleMinutes: Array.isArray(rsRestaurantSim.criticScheduleMinutes)
            ? rsRestaurantSim.criticScheduleMinutes.map(m => Math.floor(Number(m) || 0))
            : [],
        criticSpawnedCountToday: Math.floor(rsRestaurantSim.criticSpawnedCountToday || 0),
        lastCriticSpawnDay: Math.floor(rsRestaurantSim.lastCriticSpawnDay || 0),
        lastCriticSpawnMinute: Math.floor(rsRestaurantSim.lastCriticSpawnMinute ?? -999),
        starPlaqueActive: Boolean(rsRestaurantSim.starPlaqueActive),
        starPlaqueExpiresDay: Math.floor(rsRestaurantSim.starPlaqueExpiresDay || 0),
        starPlaqueExpiresMinute: Math.floor(rsRestaurantSim.starPlaqueExpiresMinute || 0),
        tourGroupNextDay: Math.floor(rsRestaurantSim.tourGroupNextDay || 2),
        chefLevels: (() => {
            const cCafe = (typeof farmState !== 'undefined' && farmState.myFarm && farmState.myFarm.streetsCafe && rsActiveMode !== 'coop')
                ? farmState.myFarm.streetsCafe
                : (rsActiveMode === 'coop' && rsCachedCoopDoc ? rsCachedCoopDoc : null);
            return rsExtractStaffLevelsArray(cCafe && cCafe.chefLevels);
        })(),
        waiterLevels: (() => {
            const cCafe = (typeof farmState !== 'undefined' && farmState.myFarm && farmState.myFarm.streetsCafe && rsActiveMode !== 'coop')
                ? farmState.myFarm.streetsCafe
                : (rsActiveMode === 'coop' && rsCachedCoopDoc ? rsCachedCoopDoc : null);
            return rsExtractStaffLevelsArray(cCafe && cCafe.waiterLevels);
        })(),
        petLevels: (() => {
            const cCafe = (typeof farmState !== 'undefined' && farmState.myFarm && farmState.myFarm.streetsCafe && rsActiveMode !== 'coop')
                ? farmState.myFarm.streetsCafe
                : (rsActiveMode === 'coop' && rsCachedCoopDoc ? rsCachedCoopDoc : null);
            return rsExtractStaffLevelsArray(cCafe && cCafe.petLevels);
        })(),
        chefsEnergy: Array.isArray(rsRestaurantSim.chefs) ? rsRestaurantSim.chefs.map(c => Math.round(Number(c.energy ?? 100))) : [100, 100, 100],
        waitersEnergy: Array.isArray(rsRestaurantSim.waiters) ? rsRestaurantSim.waiters.map(w => Math.round(Number(w.energy ?? 100))) : [100, 100, 100]
    };
}

let _rsSnapMemCacheKey = '';
let _rsSnapMemCacheObj = null;
let _rsSnapMemCacheAt = 0;

function rsSaveLocalSnapshot(cafeDoc, preserveDocSimState = false) {
    try {
        if (!cafeDoc || typeof cafeDoc !== 'object') return;
        // 拜訪他人茶屋或處於「雙人合夥店」模式時，嚴禁將對方或雙人店獨立房間的金幣／經驗寫入個人本機快照
        const isVisitingOther = Boolean(
            typeof farmState !== 'undefined' &&
            farmState.viewingOwnerId &&
            String(farmState.viewingOwnerId).trim() !== String(farmState.playerId || '').trim()
        );
        const isCoopDocOrMode = Boolean(
            (typeof rsActiveMode !== 'undefined' && rsActiveMode === 'coop') ||
            cafeDoc.isCoopShop ||
            cafeDoc.roomId ||
            Array.isArray(cafeDoc.members)
        );
        if ((isVisitingOther || isCoopDocOrMode) && !preserveDocSimState) return;
        const nowTs = Date.now();
        const simStateObj = preserveDocSimState && cafeDoc.simState && typeof cafeDoc.simState === 'object'
            ? { ...cafeDoc.simState, savedAtMs: nowTs }
            : rsBuildCurrentSimStateObj();
        const safeChefE = preserveDocSimState
            ? Math.max(0, Math.min(100, Math.round(Number(cafeDoc.chefEnergy ?? 100))))
            : Math.max(0, Math.min(100, Math.round(rsRestaurantSim.chef.energy)));
        const safeWaiterE = preserveDocSimState
            ? Math.max(0, Math.min(100, Math.round(Number(cafeDoc.waiterEnergy ?? 100))))
            : Math.max(0, Math.min(100, Math.round(rsRestaurantSim.waiter.energy)));
        const payload = {
            ...cafeDoc,
            chefEnergy: safeChefE,
            waiterEnergy: safeWaiterE,
            simState: simStateObj,
            simSnapshot: {
                ...simStateObj,
                chefEnergy: safeChefE,
                waiterEnergy: safeWaiterE
            },
            updatedAt: Math.max(nowTs, Number(cafeDoc.updatedAt || 0)),
            savedAt: nowTs
        };
        const saveKey = rsGetLocalAutoSaveKey();
        _rsSnapMemCacheKey = saveKey;
        _rsSnapMemCacheObj = payload;
        _rsSnapMemCacheAt = nowTs;

        const serialized = JSON.stringify(payload);
        localStorage.setItem(saveKey, serialized);
        // 同步備份至無模式後綴舊鍵，確保未來無論怎麼升級代碼版本都讀得到最新存檔
        const pid = String((typeof farmState !== 'undefined' && farmState.playerId) || '').trim();
        if (pid && rsActiveMode !== 'coop') {
            localStorage.setItem(`${RS_LOCAL_AUTOSAVE_PREFIX}${pid}`, serialized);
        }
    } catch (e) { /* ignore quota error */ }
}

function rsLoadLocalSnapshot() {
    try {
        const saveKey = rsGetLocalAutoSaveKey();
        const nowTs = Date.now();
        if (_rsSnapMemCacheObj && _rsSnapMemCacheKey === saveKey && (nowTs - _rsSnapMemCacheAt) < 1500) {
            return _rsSnapMemCacheObj;
        }
        const pid = String((typeof farmState !== 'undefined' && farmState.playerId) || '').trim();
        const candidateKeys = [saveKey];
        if (pid && pid !== 'guest' && rsActiveMode !== 'coop') {
            RS_LEGACY_AUTOSAVE_PREFIXES.forEach(pref => {
                candidateKeys.push(`${pref}${pid}_personal`);
                candidateKeys.push(`${pref}${pid}`);
            });
            // 救援登入完成前短暫寫入 guest 鍵的進度（15 分鐘內）
            candidateKeys.push(`${RS_LOCAL_AUTOSAVE_PREFIX}guest_personal`);
        }
        let best = null;
        let maxSnapExp = 0;
        let maxSnapCoins = 0;
        let maxSnapGrid = 8;
        for (const k of candidateKeys) {
            const raw = localStorage.getItem(k);
            if (!raw) continue;
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === 'object') {
                // 個人模式快照嚴禁混入雙人合夥店（isCoopShop / roomId / members）快取資料
                if (rsActiveMode !== 'coop' && (parsed.isCoopShop || parsed.roomId || Array.isArray(parsed.members))) {
                    continue;
                }
                const isGuestKey = k.endsWith('guest_personal');
                const snapAge = nowTs - Number(parsed.savedAt || parsed.updatedAt || 0);
                if (isGuestKey && snapAge > 15 * 60 * 1000) continue;
                maxSnapExp = Math.max(maxSnapExp, Number(parsed.exp || 0));
                maxSnapCoins = Math.max(maxSnapCoins, Number(parsed.coins || 0));
                maxSnapGrid = Math.max(maxSnapGrid, Number(parsed.gridSize || 8));
                if (!best || Number(parsed.updatedAt || parsed.savedAt || 0) > Number(best.updatedAt || best.savedAt || 0)) {
                    best = parsed;
                }
            }
        }
        if (best) {
            best = {
                ...best,
                exp: Math.max(Number(best.exp || 0), maxSnapExp),
                coins: Math.max(Number(best.coins || 0), maxSnapCoins),
                gridSize: Math.max(Number(best.gridSize || 8), maxSnapGrid)
            };
        }
        _rsSnapMemCacheKey = saveKey;
        _rsSnapMemCacheObj = best;
        _rsSnapMemCacheAt = nowTs;
        return best;
    } catch (e) {
        return null;
    }
}

let rsAutoSaveTimer = null;
let _rsLastCloudPayloadSig = '';
let _rsLastCloudPushAt = 0;
let _rsLoadedCloudUpdatedAt = 0;

function rsScheduleAutoSave(immediate = false) {
    // 平時在線營業僅寫入本機 localStorage（零雲端寫入）；僅當 immediate=true（如離線結算/切換頁面/休眠）才立即同步雲端
    rsFlushLocalProgressNow(immediate, immediate);
    if (rsAutoSaveTimer) {
        clearTimeout(rsAutoSaveTimer);
        rsAutoSaveTimer = null;
    }
}



function rsExtractStaffLevelsArray(rawVal, fallbackSimVal = null) {
    const readSlot = (src, idx) => {
        if (!src || typeof src !== 'object') return 1;
        const v = Array.isArray(src) ? src[idx] : (src[idx] !== undefined ? src[idx] : src[String(idx)]);
        const n = Math.floor(Number(v ?? 1));
        return Number.isFinite(n) ? Math.max(1, Math.min(10, n)) : 1;
    };
    return [0, 1, 2, 3, 4].map(idx => Math.max(readSlot(rawVal, idx), readSlot(fallbackSimVal, idx)));
}

function rsMergeMonotonicDishes(dishesA, dishesB) {
    const a = (dishesA && typeof dishesA === 'object') ? dishesA : {};
    const b = (dishesB && typeof dishesB === 'object') ? dishesB : {};
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    const res = {};
    keys.forEach(k => {
        const da = (a[k] && typeof a[k] === 'object') ? a[k] : { level: 1, exp: 0 };
        const db = (b[k] && typeof b[k] === 'object') ? b[k] : { level: 1, exp: 0 };
        const la = Math.max(1, Math.min(15, Math.floor(Number(da.level || 1))));
        const lb = Math.max(1, Math.min(15, Math.floor(Number(db.level || 1))));
        const ea = Math.max(0, Math.floor(Number(da.exp || 0)));
        const eb = Math.max(0, Math.floor(Number(db.exp || 0)));
        if (la > lb) res[k] = { level: la, exp: ea };
        else if (lb > la) res[k] = { level: lb, exp: eb };
        else res[k] = { level: la, exp: Math.max(ea, eb) };
    });
    return res;
}

function rsNormalizeCafeDoc(rawS, allowLocalSnap = false, scopeId = '') {
    const localSnap = allowLocalSnap ? rsLoadLocalSnapshot() : null;
    const baseObj = (rawS && typeof rawS === 'object') ? rawS : {};
    const localTs = Number((localSnap && (localSnap.updatedAt || localSnap.savedAt || (localSnap.simState && localSnap.simState.savedAtMs))) || 0);
    const cloudTs = Number(baseObj.updatedAt || (baseObj.simState && baseObj.simState.savedAtMs) || 0);
    const adminOverrideTs = Number(baseObj.adminOverrideAt || 0);
    const isAdminForcedLower = adminOverrideTs > 0 && adminOverrideTs >= localTs;
    const localHasSim = Boolean(localSnap && (localSnap.simState || localSnap.simSnapshot));
    const cloudHasSim = Boolean(baseObj && (baseObj.simState || baseObj.simSnapshot));
    const localExp = Number((localSnap && localSnap.exp) || 0);
    const cloudExp = Number(baseObj.exp || 0);
    const localTips = Number((localSnap && localSnap.simState && localSnap.simState.pendingTipsCoins) || 0);
    const cloudTips = Number((baseObj.simState && baseObj.simState.pendingTipsCoins) || 0);
    const useLocal = !isAdminForcedLower && Boolean(
        localSnap && localHasSim && (
            localTs > cloudTs ||
            !cloudHasSim ||
            (localTs >= cloudTs - 10000 && (localExp > cloudExp || localTips > cloudTips))
        )
    );
    const cloudPrank = (baseObj.prankSquatter && typeof baseObj.prankSquatter === 'object' && baseObj.prankSquatter.senderId && Number(baseObj.prankSquatter.expiresAt || 0) > Date.now())
        ? baseObj.prankSquatter
        : null;
    const localPrank = (localSnap && localSnap.prankSquatter && typeof localSnap.prankSquatter === 'object' && localSnap.prankSquatter.senderId && Number(localSnap.prankSquatter.expiresAt || 0) > Date.now())
        ? localSnap.prankSquatter
        : null;
    const resolvedPrank = (cloudPrank && (!localPrank || Number(cloudPrank.placedAt || 0) >= Number(localPrank.placedAt || 0)))
        ? cloudPrank
        : (localPrank && Number(localPrank.placedAt || 0) >= cloudTs ? localPrank : cloudPrank);
    const mergedRaw = useLocal
        ? { ...baseObj, ...localSnap, prankSquatter: resolvedPrank }
        : { ...baseObj, prankSquatter: resolvedPrank };
    // 若後台管理員有手動下修數值（adminOverrideAt >= localTs），直接採用後台設定值；否則等級經驗與店面擴建規模只升不降
    const s = isAdminForcedLower
        ? {
            ...mergedRaw,
            coins: Math.max(0, Math.floor(Number(baseObj.coins ?? mergedRaw.coins ?? 0))),
            exp: Math.max(0, Math.floor(Number(baseObj.exp ?? mergedRaw.exp ?? 0)))
        }
        : {
            ...mergedRaw,
            exp: Math.max(localExp, cloudExp, Number(mergedRaw.exp || 0)),
            gridSize: Math.max(
                Number((localSnap && localSnap.gridSize) || RS_BASE_GRID_SIZE),
                Number(baseObj.gridSize || RS_BASE_GRID_SIZE),
                Number(mergedRaw.gridSize || RS_BASE_GRID_SIZE)
            ),
            unlockedChefs: allowLocalSnap
                ? Math.max(
                    Number((localSnap && localSnap.unlockedChefs) || 1),
                    Number(baseObj.unlockedChefs || 1),
                    Number(mergedRaw.unlockedChefs || 1)
                )
                : Number(mergedRaw.unlockedChefs ?? 1),
            unlockedWaiters: allowLocalSnap
                ? Math.max(
                    Number((localSnap && localSnap.unlockedWaiters) || 1),
                    Number(baseObj.unlockedWaiters || 1),
                    Number(mergedRaw.unlockedWaiters || 1)
                )
                : Number(mergedRaw.unlockedWaiters ?? 1),
            unlockedPets: allowLocalSnap
                ? Math.max(
                    Number((localSnap && localSnap.unlockedPets) || 0),
                    Number(baseObj.unlockedPets || 0),
                    Number(mergedRaw.unlockedPets || 0)
                )
                : Number(mergedRaw.unlockedPets ?? 0),
            dishes: allowLocalSnap
                ? rsMergeMonotonicDishes(
                    mergedRaw.dishes,
                    useLocal ? baseObj.dishes : (localSnap && localSnap.dishes)
                )
                : mergedRaw.dishes,
            layoutItems: allowLocalSnap
                ? rsMergeMonotonicLayoutItems(
                    Array.isArray(mergedRaw.layoutItems) ? mergedRaw.layoutItems : (mergedRaw.layoutItems && typeof mergedRaw.layoutItems === 'object' ? Object.values(mergedRaw.layoutItems) : []),
                    useLocal
                        ? (Array.isArray(baseObj.layoutItems) ? baseObj.layoutItems : (baseObj.layoutItems && typeof baseObj.layoutItems === 'object' ? Object.values(baseObj.layoutItems) : []))
                        : (localSnap && Array.isArray(localSnap.layoutItems) ? localSnap.layoutItems : [])
                )
                : mergedRaw.layoutItems
        };

    const isCoopDoc = Boolean(
        s.isCoopShop || s.roomId || Array.isArray(s.members) || String(scopeId || '').startsWith('coop:')
    );
    const rawLayoutA = Array.isArray(s.layoutItemsA)
        ? s.layoutItemsA
        : (s.layoutItemsA && typeof s.layoutItemsA === 'object' ? Object.values(s.layoutItemsA) : []);
    const rawLayoutB = Array.isArray(s.layoutItemsB)
        ? s.layoutItemsB
        : (s.layoutItemsB && typeof s.layoutItemsB === 'object' ? Object.values(s.layoutItemsB) : []);
    const rawLayoutArr = Array.isArray(s.layoutItems) ? s.layoutItems : null;
    const rawLayoutLvSig = (rawLayoutArr || [...rawLayoutA, ...rawLayoutB]).map(it => `${(it && it.uid) || ''}:${(it && it.id) || ''}:${(it && it.gx) ?? ''},${(it && it.gy) ?? ''}:${(it && it.level) || 1}`).join(',');
    const rawNotesLen = Array.isArray(s.guestbookNotes) ? s.guestbookNotes.length : (s.guestbookNotes && typeof s.guestbookNotes === 'object' ? Object.keys(s.guestbookNotes).length : 0);
    const rawStoredArr = Array.isArray(s.storedItems)
        ? s.storedItems
        : (s.storedItems && typeof s.storedItems === 'object' ? Object.values(s.storedItems) : []);
    const rawPrank = (s.prankSquatter && typeof s.prankSquatter === 'object' && s.prankSquatter.senderId) ? s.prankSquatter : null;
    const prankSig = rawPrank ? `${rawPrank.senderId}:${rawPrank.placedAt || 0}` : '';
    const cheerExpSig = Number(s.coopCheerExpiresAtMs || 0);
    const rawDishesObj = (s.dishes && typeof s.dishes === 'object') ? s.dishes : {};
    const rawDishesSig = Object.keys(rawDishesObj).sort().map(k => {
        const d = rawDishesObj[k] || {};
        return `${k}:${Math.floor(Number(d.level || 1))}.${Math.floor(Number(d.exp || 0))}`;
    }).join(',');
    const normCacheKey = `${scopeId}|${allowLocalSnap ? 1 : 0}|${useLocal ? localTs : cloudTs}|${s.coins ?? 220}|${s.exp ?? 0}|${s.gridSize ?? 8}|${s.popularity ?? 100}|${s.likesCount ?? 1}|${rawNotesLen}|${s.unlockedChefs ?? (isCoopDoc ? 2 : 1)}|${s.unlockedWaiters ?? (isCoopDoc ? 2 : 1)}|${s.unlockedPets ?? 0}|${Array.isArray(s.petLevels) ? s.petLevels.join(',') : ''}|${s.shopName || ''}|${s.awningTheme || ''}|${rawLayoutArr ? rawLayoutArr.length : -1}:${rawLayoutA.length}:${rawLayoutB.length}|${rawStoredArr.length}|${rawLayoutLvSig}|${prankSig}|${cheerExpSig}|${rawDishesSig}`;
    if (normCacheKey === _rsNormDocCacheKey && _rsNormDocCacheVal) {
        return _rsNormDocCacheVal;
    }
    const rawCoopGrid = Math.max(RS_COOP_GRID_SIZE, Math.min(RS_COOP_MAX_GRID_SIZE, Math.floor(Number(s.gridSize || RS_COOP_GRID_SIZE))));
    const gridSize = isCoopDoc
        ? (rawCoopGrid % 2 === 0 ? rawCoopGrid : rawCoopGrid - 1)
        : Math.max(RS_BASE_GRID_SIZE, Math.min(RS_MAX_GRID_SIZE, Math.floor(Number(s.gridSize || RS_BASE_GRID_SIZE))));
    const rawDishes = (s.dishes && typeof s.dishes === 'object') ? s.dishes : {};
    const normDish = (d) => ({
        level: Math.max(1, Math.min(15, Math.floor(Number((d && d.level) || 1)))),
        exp: Math.max(0, Math.floor(Number((d && d.exp) || 0)))
    });

    // 單人起始 9×9；雙人合夥店固定 12×12（左側 gx=0..5 歸 A 玩家、右側 gx=6..11 歸 B 玩家）
    const starterLayout = isCoopDoc
        ? [
            { uid: 'st_coop_a_stove', id: 'grill_station', gx: 2, gy: 0, level: 1, rot: 0 },
            { uid: 'st_coop_a_counter', id: 'food_display_counter', gx: 2, gy: 3, level: 1, rot: 0 },
            { uid: 'st_coop_a_table', id: 'bistro_round_table', gx: 2, gy: 8, level: 1, rot: 0 },
            { uid: 'st_coop_b_stove', id: 'grill_station', gx: 9, gy: 0, level: 1, rot: 0 },
            { uid: 'st_coop_b_counter', id: 'food_display_counter', gx: 9, gy: 3, level: 1, rot: 0 },
            { uid: 'st_coop_b_table', id: 'bistro_round_table', gx: 9, gy: 8, level: 1, rot: 0 }
        ]
        : [
            { uid: 'st_stove_1', id: 'grill_station', gx: 2, gy: 0, level: 1, rot: 0 },
            { uid: 'st_counter_1', id: 'food_display_counter', gx: 4, gy: 3, level: 1, rot: 0 },
            { uid: 'st_table_1', id: 'bistro_round_table', gx: 4, gy: 7, level: 1, rot: 0 }
        ];
    const rawLayoutBase = Array.isArray(s.layoutItems)
        ? s.layoutItems
        : (s.layoutItems && typeof s.layoutItems === 'object' ? Object.values(s.layoutItems) : null);
    const hasSplitCoopArrays = isCoopDoc && (rawLayoutA.length > 0 || rawLayoutB.length > 0);
    const _normCoopHalf = Math.floor(gridSize / 2);
    const mergedSplitLayout = [
        ...rawLayoutA.filter(it => it && Math.floor(Number(it.gx || 0)) < _normCoopHalf),
        ...rawLayoutB.filter(it => it && Math.floor(Number(it.gx || 0)) >= _normCoopHalf)
    ];
    const rawLayout = hasSplitCoopArrays
        ? mergedSplitLayout
        : (Array.isArray(rawLayoutBase) && rawLayoutBase.length > 0 ? rawLayoutBase : mergedSplitLayout);
    const hasCustomLayout = Array.isArray(rawLayout) && rawLayout.length > 0 && Number(s.updatedAt || 0) > 0;
    const sourceLayout = hasCustomLayout ? rawLayout : starterLayout;
    const gridRows = rsGetGridRows(gridSize);
    // 偵測是否為舊版（雙 1 排禁止區，外場起點在 gy=4 或 5）存檔，若是則自動往下平移 2 排以完整保留所有既有家具
    const needsLegacyBandShift = hasCustomLayout && sourceLayout.some(it => {
        if (!it || typeof it !== 'object') return false;
        const m = RS_EQUIP_MAP[String(it.id || '').trim()];
        const rawY = Math.floor(Number(it.gy || 0));
        return (m && m.zone === 'pass' && rawY === 2) || (m && m.zone === 'dining' && (rawY === 4 || rawY === 5));
    });

    const usedCells = new Set();
    const cleanLayout = [];
    const findNearestFallbackCell = (preferGx, preferGy, zoneName) => {
        const minY = zoneName === 'kitchen' ? RS_KITCHEN_ROW : (zoneName === 'pass' ? RS_PASS_START_ROW : RS_DINING_START_ROW);
        const maxY = zoneName === 'kitchen' ? RS_KITCHEN_ROW : (zoneName === 'pass' ? RS_PASS_END_ROW : gridRows - 1);
        let best = null;
        let bestDist = 999999;
        for (let y = minY; y <= maxY; y++) {
            for (let x = 0; x < gridSize; x++) {
                if (usedCells.has(`${x}_${y}`)) continue;
                const d = Math.abs(x - preferGx) + Math.abs(y - preferGy);
                if (d < bestDist) {
                    bestDist = d;
                    best = { gx: x, gy: y };
                }
            }
        }
        return best;
    };

    sourceLayout
        .filter(it => it && typeof it === 'object' && it.id && Boolean(RS_EQUIP_MAP[String(it.id).trim()]))
        .forEach((it, idx) => {
            const eid = String(it.id).trim();
            const meta = RS_EQUIP_MAP[eid];
            let gx = Math.max(0, Math.min(gridSize - 1, Math.floor(Number(it.gx || 0))));
            let gy = Math.max(0, Math.min(gridRows - 1, Math.floor(Number(it.gy || 0))));
            if (meta && meta.zone === 'kitchen') {
                gy = RS_KITCHEN_ROW;
            } else if (meta && meta.zone === 'pass') {
                if (gy < RS_PASS_START_ROW || gy > RS_PASS_END_ROW) gy = RS_PASS_START_ROW;
            } else if (meta && meta.zone === 'dining') {
                if (needsLegacyBandShift) {
                    gy = Math.min(gridRows - 1, gy + 2);
                }
                if (gy < RS_DINING_START_ROW) {
                    gy = Math.min(gridRows - 1, RS_DINING_START_ROW);
                }
            } else if (rsIsBlockedRow(gy)) {
                gy = Math.min(gridRows - 1, RS_DINING_START_ROW);
            }
            let cellKey = `${gx}_${gy}`;
            if (usedCells.has(cellKey)) {
                const fb = findNearestFallbackCell(gx, gy, (meta && meta.zone) || 'dining');
                if (!fb) return;
                gx = fb.gx;
                gy = fb.gy;
                cellKey = `${gx}_${gy}`;
            }
            usedCells.add(cellKey);
            cleanLayout.push({
                uid: String(it.uid || `st_${idx}`),
                id: eid,
                gx,
                gy,
                level: Math.max(1, Math.min(5, Math.floor(Number(it.level || 1)))),
                rot: Math.max(0, Math.min(3, Math.floor(Number(it.rot || 0))))
            });
        });

    const rawNotes = Array.isArray(s.guestbookNotes)
        ? s.guestbookNotes
        : (s.guestbookNotes && typeof s.guestbookNotes === 'object' ? Object.values(s.guestbookNotes) : []);

    const normalizedRes = {
        shopName: String(s.shopName || '').trim(),
        awningTheme: String(s.awningTheme || 'bistro_red').trim(),
        gridSize,
        coins: Math.max(0, Math.floor(Number(s.coins ?? 220))),
        exp: Math.max(0, Math.floor(Number(s.exp ?? 0))),
        stamina: Math.max(0, Math.min(100, Math.floor(Number(s.stamina ?? 100)))),
        chefEnergy: Math.max(0, Math.min(100, Math.floor(Number(s.chefEnergy ?? 100)))),
        waiterEnergy: Math.max(0, Math.min(100, Math.floor(Number(s.waiterEnergy ?? 100)))),
        unlockedChefs: isCoopDoc
            ? Math.max(2, Math.min(5, Math.floor(Number(s.unlockedChefs ?? 2))))
            : Math.max(1, Math.min(5, Math.floor(Number(s.unlockedChefs ?? 1)))),
        unlockedPets: Math.max(0, Math.min(5, Math.floor(Number(s.unlockedPets ?? 0)))),
        petLevels: (() => {
            const curArr = rsExtractStaffLevelsArray(s.petLevels, s.simState && s.simState.petLevels);
            if (!allowLocalSnap) return curArr;
            const locArr = rsExtractStaffLevelsArray(localSnap && localSnap.petLevels, localSnap && localSnap.simState && localSnap.simState.petLevels);
            const cldArr = rsExtractStaffLevelsArray(baseObj.petLevels, baseObj.simState && baseObj.simState.petLevels);
            return [0, 1, 2, 3, 4].map(idx => Math.max(curArr[idx], locArr[idx], cldArr[idx]));
        })(),
        unlockedWaiters: isCoopDoc
            ? Math.max(2, Math.min(5, Math.floor(Number(s.unlockedWaiters ?? 2))))
            : Math.max(1, Math.min(5, Math.floor(Number(s.unlockedWaiters ?? 1)))),
        chefLevels: (() => {
            const curArr = rsExtractStaffLevelsArray(s.chefLevels, s.simState && s.simState.chefLevels);
            if (!allowLocalSnap) return curArr;
            const locArr = rsExtractStaffLevelsArray(localSnap && localSnap.chefLevels, localSnap && localSnap.simState && localSnap.simState.chefLevels);
            const cldArr = rsExtractStaffLevelsArray(baseObj.chefLevels, baseObj.simState && baseObj.simState.chefLevels);
            return [0, 1, 2, 3, 4].map(idx => Math.max(curArr[idx], locArr[idx], cldArr[idx]));
        })(),
        waiterLevels: (() => {
            const curArr = rsExtractStaffLevelsArray(s.waiterLevels, s.simState && s.simState.waiterLevels);
            if (!allowLocalSnap) return curArr;
            const locArr = rsExtractStaffLevelsArray(localSnap && localSnap.waiterLevels, localSnap && localSnap.simState && localSnap.simState.waiterLevels);
            const cldArr = rsExtractStaffLevelsArray(baseObj.waiterLevels, baseObj.simState && baseObj.simState.waiterLevels);
            return [0, 1, 2, 3, 4].map(idx => Math.max(curArr[idx], locArr[idx], cldArr[idx]));
        })(),
        staffMeals: (() => {
            const rm = (s.staffMeals && typeof s.staffMeals === 'object') ? s.staffMeals : {};
            return {
                onigiri_bento: Math.max(0, Math.floor(Number(rm.onigiri_bento || 0))),
                deluxe_feast: Math.max(0, Math.floor(Number(rm.deluxe_feast || 0))),
                pet_food: Math.max(0, Math.floor(Number(rm.pet_food || 0)))
            };
        })(),
        popularity: Math.max(0, Math.floor(Number(s.popularity ?? 100))),
        likesCount: Math.max(0, Math.floor(Number(s.likesCount ?? 1))),
        dishes: {
            roll_cake: normDish(rawDishes.roll_cake),
            wagyu_steak: normDish(rawDishes.wagyu_steak),
            rose_latte: normDish(rawDishes.rose_latte),
            truffle_pasta: normDish(rawDishes.truffle_pasta),
            matcha_parfait: normDish(rawDishes.matcha_parfait),
            sukiyaki_pot: normDish(rawDishes.sukiyaki_pot),
            salmon_don: normDish(rawDishes.salmon_don),
            sakura_wagashi_set: normDish(rawDishes.sakura_wagashi_set)
        },
        layoutItems: cleanLayout.slice(0, 140),
        ...(isCoopDoc ? {
            isCoopShop: true,
            layoutItemsA: cleanLayout.filter(it => Math.floor(Number(it.gx || 0)) < Math.floor(gridSize / 2)).slice(0, 70),
            layoutItemsB: cleanLayout.filter(it => Math.floor(Number(it.gx || 0)) >= Math.floor(gridSize / 2)).slice(0, 70)
        } : {}),
        storedItems: rawStoredArr
            .filter(it => it && typeof it === 'object' && it.id && Boolean(RS_EQUIP_MAP[String(it.id).trim()]))
            .map((it, idx) => ({
                uid: String(it.uid || `wh_${idx}_${Date.now()}`),
                id: String(it.id).trim(),
                level: Math.max(1, Math.min(5, Math.floor(Number(it.level || 1)))),
                rot: Math.max(0, Math.min(3, Math.floor(Number(it.rot || 0))))
            }))
            .slice(0, 200),
        simState: s.simState || s.simSnapshot || null,
        guestbookNotes: rawNotes.filter(n => n && typeof n === 'object' && n.text).slice(0, 12),
        prankSquatter: (rawPrank && Number(rawPrank.expiresAt || 0) > Date.now()) ? {
            senderId: String(rawPrank.senderId || '').trim(),
            senderName: String(rawPrank.senderName || '神秘好友').trim().slice(0, 16),
            sprite: String(rawPrank.sprite || 'customer_casual.png').trim(),
            line: String(rawPrank.line || '老闆不來聊天我就不走 ☕').trim().slice(0, 32),
            placedAt: Number(rawPrank.placedAt || Date.now()),
            expiresAt: Number(rawPrank.expiresAt || (Date.now() + 6 * 3600 * 1000))
        } : null,
        ...(isCoopDoc || Number(s.coopCheerExpiresAtMs || 0) > 0 ? {
            coopCheerExpiresAtMs: Math.max(0, Math.floor(Number(s.coopCheerExpiresAtMs || 0))),
            coopCheerById: String(s.coopCheerById || '').trim(),
            coopCheerByName: String(s.coopCheerByName || '').trim(),
            coopCheerAtMs: Math.max(0, Math.floor(Number(s.coopCheerAtMs || 0)))
        } : {}),
        updatedAt: Number(s.updatedAt || 0)
    };
    _rsNormDocCacheKey = normCacheKey;
    _rsNormDocCacheVal = normalizedRes;
    return normalizedRes;
}

function rsGetActiveContext() {
    const isVisiting = Boolean(farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId);
    if (isVisiting && farmState.viewingFarm) {
        const doc = farmState.viewingFarm;
        const rawVisitCafe = (doc.streetsCafe && typeof doc.streetsCafe === 'object') ? { ...doc.streetsCafe } : {};
        if (!rawVisitCafe.prankSquatter && doc.prankSquatter && typeof doc.prankSquatter === 'object') {
            rawVisitCafe.prankSquatter = doc.prankSquatter;
        }
        const cafe = rsNormalizeCafeDoc(rawVisitCafe, false, `visit:${farmState.viewingOwnerId}`);
        const isPureShowcase = Boolean(farmState.viewingPureShowcase || rsIsTopOneShowcaseOwner(farmState.viewingOwnerId));
        const myPersonalCafeV = rsNormalizeCafeDoc((farmState.myFarm && farmState.myFarm.streetsCafe) || {}, true, `personal:${farmState.playerId || ''}`);
        return {
            mode: 'visit',
            canEdit: false,
            isPureShowcase,
            ownerId: String(farmState.viewingOwnerId),
            ownerName: String(doc.ownerName || '街坊店長'),
            coins: cafe.coins,
            exp: cafe.exp,
            stageInfo: rsGetStageInfoByExp(cafe.exp),
            cafe,
            personalCafe: myPersonalCafeV
        };
    }

    if (rsActiveMode === 'coop' && rsSelectedPartnerId && rsCachedCoopDoc) {
        const partnerInfo = rsGetFriendsList().find(f => f.id === rsSelectedPartnerId);
        const myIdStr = String(farmState.playerId || '').trim();
        const partnerIdStr = String(rsSelectedPartnerId || '').trim();
        const sortedMembers = Array.isArray(rsCachedCoopDoc.members) && rsCachedCoopDoc.members.length >= 2
            ? rsCachedCoopDoc.members.map(m => String(m || '').trim())
            : [myIdStr, partnerIdStr].sort();
        const coopSide = sortedMembers[1] === myIdStr ? 'B' : 'A';
        const coopCafe = rsNormalizeCafeDoc({ ...rsCachedCoopDoc, isCoopShop: true }, false, `coop:${rsCachedCoopRoomId}`);
        const myNick = String(farmState.nickname || (farmState.myFarm && farmState.myFarm.ownerName) || '我方店長');
        const partnerNick = String(
            (rsMyCoopLock && rsMyCoopLock.partnerName)
            || (partnerInfo && partnerInfo.nickname)
            || '合夥主廚'
        );
        const member1Name = String(rsCachedCoopDoc.member1Name || (coopSide === 'A' ? myNick : partnerNick));
        const member2Name = String(rsCachedCoopDoc.member2Name || (coopSide === 'B' ? myNick : partnerNick));
        const myPersonalCafeC = rsNormalizeCafeDoc((farmState.myFarm && farmState.myFarm.streetsCafe) || {}, true, `personal:${myIdStr}`);
        return {
            mode: 'coop',
            canEdit: !farmState.isReadOnlyGuest && Boolean(farmState.myFarm),
            ownerId: myIdStr,
            ownerName: myNick,
            roomId: rsCachedCoopRoomId,
            partnerId: partnerIdStr,
            partnerName: partnerNick,
            members: sortedMembers,
            coopSide,
            member1Name,
            member2Name,
            coins: coopCafe.coins,
            exp: coopCafe.exp,
            stageInfo: rsGetStageInfoByExp(coopCafe.exp),
            cafe: coopCafe,
            personalCafe: myPersonalCafeC
        };
    }

    const myDoc = farmState.myFarm || {};
    const rawMyCafe = (myDoc.streetsCafe && typeof myDoc.streetsCafe === 'object') ? { ...myDoc.streetsCafe } : {};
    if (!rawMyCafe.prankSquatter && myDoc.prankSquatter && typeof myDoc.prankSquatter === 'object') {
        rawMyCafe.prankSquatter = myDoc.prankSquatter;
    }
    const myCafe = rsNormalizeCafeDoc(rawMyCafe, true, `personal:${farmState.playerId || ""}`);
    return {
        mode: 'personal',
        canEdit: !farmState.isReadOnlyGuest && Boolean(farmState.myFarm),
        ownerId: String(farmState.playerId || ''),
        ownerName: String(farmState.nickname || '茶屋店長'),
        coins: myCafe.coins,
        exp: myCafe.exp,
        stageInfo: rsGetStageInfoByExp(myCafe.exp),
        cafe: myCafe,
        personalCafe: myCafe
    };
}

// ==================== 等距座標轉換與精準家具／人物／餐盤渲染 ====================

function rsIsoPoint(gx, gy, ox, oy, tw, th) {
    return {
        x: ox + (gx - gy) * (tw / 2),
        y: oy + (gx + gy) * (th / 2)
    };
}

function rsClientToIsoGrid(clientX, clientY, ctx) {
    const svgEl = document.getElementById('rsMainViewportSvg');
    if (!svgEl || !ctx) return null;
    const gridSize = rsGetGridSize(ctx);
    const gridRows = rsGetGridRows(gridSize);
    const { svgW, svgH, ox, oy, tw, th } = rsGetIsoViewportMetrics(gridSize);
    let svgX = 0;
    let svgY = 0;
    const ctm = typeof svgEl.getScreenCTM === 'function' ? svgEl.getScreenCTM() : null;
    if (ctm && typeof ctm.inverse === 'function') {
        const pt = svgEl.createSVGPoint();
        pt.x = clientX;
        pt.y = clientY;
        const svgPt = pt.matrixTransform(ctm.inverse());
        svgX = svgPt.x;
        svgY = svgPt.y;
    } else {
        const rect = svgEl.getBoundingClientRect();
        if (!rect || rect.width <= 0 || rect.height <= 0) return null;
        svgX = ((clientX - rect.left) / rect.width) * svgW;
        svgY = ((clientY - rect.top) / rect.height) * svgH;
    }
    const worldX = (svgX - 480 - rsCameraState.panX) / rsCameraState.zoom + 480;
    const worldY = (svgY - 290 - rsCameraState.panY) / rsCameraState.zoom + 290;
    const halfW = tw / 2;
    const halfH = th / 2;
    const a = (worldX - ox) / halfW;
    const b = (worldY - oy) / halfH;
    const gx = Math.floor((a + b) / 2);
    const gy = Math.floor((b - a) / 2);
    return {
        gx,
        gy,
        inBounds: gx >= 0 && gx < gridSize && gy >= 0 && gy < gridRows
    };
}

function rsOnTilePointerUp(e, gx, gy) {
    const hadMoved = Boolean(rsCameraState && rsCameraState.dragMoved);
    if (rsCameraState) rsCameraState.isDragging = false;
    rsCancelEquipLongPress();
    if (hadMoved) return;
    if (Date.now() < _rsSuppressClickUntil) return;
    if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
    _rsSuppressClickUntil = Date.now() + 450;
    rsOnGridTileClick(gx, gy);
}

function rsRenderEquipIsoSvg(item, cx, cy, isSelected) {
    const meta = RS_EQUIP_MAP[item.id];
    const lv = Math.max(1, Math.min(5, Math.floor(Number(item.level || 1))));
    const selGlow = isSelected
        ? `<ellipse cx="0" cy="4" rx="28" ry="13" fill="rgba(232, 138, 147, 0.45)" stroke="#D94E4F" stroke-width="2.2"/>`
        : '';
    const lvBadge = `
        <g transform="translate(0, 13)" pointer-events="none">
            <rect x="-15" y="-7" width="30" height="13" rx="6.5" fill="${lv >= 2 ? '#D94E4F' : '#382826'}" stroke="#FFFDFB" stroke-width="1"/>
            <text x="0" y="2.5" text-anchor="middle" font-size="8.5" font-weight="900" fill="#FFE699">Lv.${lv}</text>
        </g>
    `;
    if (meta && meta.sprite) {
        return `
            <g transform="translate(${cx}, ${cy})">
                <ellipse cx="0" cy="-12" rx="34" ry="26" fill="rgba(0,0,0,0.001)"/>
                <ellipse cx="0" cy="4" rx="22" ry="9.5" fill="rgba(56, 40, 38, 0.16)"/>
                ${selGlow}
                <image href="${meta.sprite}" x="${meta.ox}" y="${meta.oy}" width="${meta.w}" height="${meta.h}" preserveAspectRatio="xMidYMax meet"/>
                ${lvBadge}
            </g>
        `;
    }
    return `
        <g transform="translate(${cx}, ${cy})">${selGlow}
            <polygon points="-16,2 0,10 16,2 0,-6" fill="#b88863"/>
            ${lvBadge}
        </g>
    `;
}




// [已拆分至 farm-house-camera.js]

// ==================== 互動操作與自動同步 ====================

function rsSyncTopHudMetrics() {
    const ctx = rsGetActiveContext();
    const coinsEl = document.getElementById('teahouseCoinsText');
    const lvBadgeEl = document.getElementById('teahouseLevelBadge');
    const expBarEl = document.getElementById('teahouseExpBar');
    const expTextEl = document.getElementById('teahouseExpText');

    let hudCoins = Number(ctx.coins || 0);
    let stg = ctx.stageInfo;
    if (ctx.mode === 'visit' && farmState && farmState.myFarm) {
        const myDoc = farmState.myFarm;
        const myCafe = rsNormalizeCafeDoc(myDoc.streetsCafe, true, `personal:${farmState.playerId || ''}`);
        hudCoins = Number(myCafe.coins || 0);
        stg = rsGetStageInfoByExp(myCafe.exp);
    }
    const pct = Math.min(100, Math.round((stg.curLevelXp / Math.max(1, stg.nextLevelReq)) * 100));

    if (coinsEl) coinsEl.textContent = hudCoins.toLocaleString();
    if (lvBadgeEl) lvBadgeEl.textContent = `Lv.${stg.lv}`;
    if (expBarEl) expBarEl.style.width = `${pct}%`;
    if (expTextEl) expTextEl.textContent = `${stg.curLevelXp}/${stg.nextLevelReq}`;
}

async function rsPersistState(nextCafe, nextCoins = null, nextExp = null, silent = false, forceCloud = !silent, releaseCoopManagerLock = false) {
    const nowTs = Date.now();
    nextCafe.updatedAt = nowTs;
    nextCafe.simState = rsBuildCurrentSimStateObj();
    nextCafe.chefEnergy = Math.max(0, Math.min(100, Math.round(rsRestaurantSim.chef.energy)));
    nextCafe.waiterEnergy = Math.max(0, Math.min(100, Math.round(rsRestaurantSim.waiter.energy)));
    if (typeof nextCoins === 'number') {
        nextCafe.coins = Math.max(0, Math.floor(nextCoins));
    }
    if (rsActiveMode === 'coop' && rsCachedCoopRoomId && rsCachedCoopDoc) {
        const activeRoomId = String(rsCachedCoopRoomId || '').trim();
        const myIdForCoop = String((typeof farmState !== 'undefined' && farmState.playerId) || '').trim();
        if (!rsMyCoopLock || String(rsMyCoopLock.roomId || '').trim() !== activeRoomId) {
            return;
        }
        const coopExistingExp = Math.max(0, Number(rsCachedCoopDoc.exp || 0));
        if (typeof nextExp === 'number') {
            nextCafe.exp = Math.max(coopExistingExp, Math.floor(nextExp));
        } else {
            nextCafe.exp = Math.max(coopExistingExp, Math.floor(Number(nextCafe.exp || 0)));
        }
        const _rawCoopSaveSize = Math.max(RS_COOP_GRID_SIZE, Math.min(RS_COOP_MAX_GRID_SIZE, Math.floor(Number(nextCafe.gridSize || (rsCachedCoopDoc && rsCachedCoopDoc.gridSize) || RS_COOP_GRID_SIZE))));
        nextCafe.gridSize = _rawCoopSaveSize % 2 === 0 ? _rawCoopSaveSize : _rawCoopSaveSize - 1;
        nextCafe.isCoopShop = true;

        const sortedMem = Array.isArray(rsCachedCoopDoc.members) && rsCachedCoopDoc.members.length >= 2
            ? rsCachedCoopDoc.members.map(m => String(m || '').trim())
            : activeRoomId.split('__');
        const mySide = sortedMem[1] === myIdForCoop ? 'B' : 'A';
        const allCoopItems = Array.isArray(nextCafe.layoutItems) ? nextCafe.layoutItems : [];
        const _coopHalf = Math.floor(nextCafe.gridSize / 2);
        const nextLayoutA = allCoopItems.filter(it => it && Math.floor(Number(it.gx || 0)) < _coopHalf);
        const nextLayoutB = allCoopItems.filter(it => it && Math.floor(Number(it.gx || 0)) >= _coopHalf);
        const mergedSideItems = [...nextLayoutA, ...nextLayoutB];
        nextCafe.layoutItems = mergedSideItems;

        const myNickForCoop = String(farmState.nickname || (farmState.myFarm && farmState.myFarm.ownerName) || `店長_${myIdForCoop.slice(-4)}`).trim();
        const mgrLastActive = releaseCoopManagerLock ? 0 : Math.max(_rsCoopMyLastActiveAt || 0, nowTs);
        const outMgrId = releaseCoopManagerLock ? '' : myIdForCoop;
        const outMgrName = releaseCoopManagerLock ? '' : myNickForCoop;
        const presenceField = mySide === 'A' ? 'presenceA' : 'presenceB';
        const preservedCheerFields = Number(rsCachedCoopDoc.coopCheerExpiresAtMs || 0) > Number(nextCafe.coopCheerExpiresAtMs || 0)
            ? {
                coopCheerExpiresAtMs: Number(rsCachedCoopDoc.coopCheerExpiresAtMs || 0),
                coopCheerById: String(rsCachedCoopDoc.coopCheerById || '').trim(),
                coopCheerByName: String(rsCachedCoopDoc.coopCheerByName || '').trim(),
                coopCheerAtMs: Number(rsCachedCoopDoc.coopCheerAtMs || 0)
            }
            : {};
        rsCachedCoopDoc = {
            ...rsCachedCoopDoc,
            ...nextCafe,
            ...preservedCheerFields,
            layoutItems: mergedSideItems,
            layoutItemsA: nextLayoutA,
            layoutItemsB: nextLayoutB,
            [presenceField]: nowTs,
            activeManagerId: outMgrId,
            activeManagerName: outMgrName,
            activeManagerLastActiveAt: mgrLastActive,
            updatedAt: nowTs
        };
        _rsNormDocCacheKey = '';
        _rsNormDocCacheVal = null;

        const { layoutItems: _omitFullLayout, ...sharedPatchFields } = nextCafe;
        const patchPayload = {
            ...sharedPatchFields,
            ...preservedCheerFields,
            layoutItems: mergedSideItems,
            layoutItemsA: nextLayoutA,
            layoutItemsB: nextLayoutB,
            [presenceField]: nowTs,
            activeManagerId: outMgrId,
            activeManagerName: outMgrName,
            activeManagerLastActiveAt: mgrLastActive,
            updatedAt: nowTs
        };

        if (!silent) renderRestaurantStreetsMainStage();
        else rsSyncTopHudMetrics();
        if (!forceCloud && (nowTs - _rsLastCloudPushAt) < 10000) return;
        _rsLastCloudPushAt = nowTs;

        // 寫入雲端前確認雙人店配對鎖仍在，防止已遭對方單方面解除的合作房間復活
        if (myIdForCoop && typeof fbGet === 'function') {
            const liveLock = await fbGet(`${RS_COOP_LOCKS_NODE}/${myIdForCoop}`).catch(() => null);
            if (!liveLock || String(liveLock.roomId || '').trim() !== activeRoomId) {
                rsMyCoopLock = null;
                rsCachedCoopDoc = null;
                rsCachedCoopRoomId = '';
                rsSelectedPartnerId = '';
                rsActiveMode = 'personal';
                rsRestaurantSim.hydratedFromSave = false;
                rsHydratedOwnerKey = '';
                renderRestaurantStreetsMainStage();
                if (typeof rsSyncTopHudMetrics === 'function') rsSyncTopHudMetrics();
                return;
            }
        }
        await fbPatch(`${RS_COOP_NODE}/${activeRoomId}`, patchPayload);
        return;
    }

    const curFarmCafe = (farmState.myFarm && farmState.myFarm.streetsCafe) || {};
    const existingHighExp = Number(curFarmCafe.adminOverrideAt || 0) > Number(nextCafe.adminOverrideAt || 0)
        ? 0
        : Math.max(0, Number(curFarmCafe.exp || 0));
    if (typeof nextExp === 'number') {
        nextCafe.exp = Math.max(existingHighExp, Math.floor(nextExp));
    } else {
        nextCafe.exp = Math.max(existingHighExp, Math.floor(Number(nextCafe.exp || 0)));
    }

    rsSaveLocalSnapshot(nextCafe);

    if (!farmState.myFarm) return;
    farmState.myFarm.streetsCafe = nextCafe;
    if (!silent) renderRestaurantStreetsMainStage();
    else rsSyncTopHudMetrics();
    const { updatedAt: _omitTs, guestbookNotes: _omitNotes, ...comparableCafe } = nextCafe;
    const payloadSig = JSON.stringify(comparableCafe);
    if (!forceCloud && (nowTs - _rsLastCloudPushAt) < 60000) {
        return;
    }
    if (silent && !forceCloud && payloadSig === _rsLastCloudPayloadSig) {
        return;
    }
    _rsLastCloudPayloadSig = payloadSig;
    _rsLastCloudPushAt = nowTs;
    // 雙裝置防覆蓋保護：若非靜默強制存檔，先檢查雲端是否有其他裝置剛寫入的較新進度（時間差 > 8 秒）
    if (!silent && _rsLoadedCloudUpdatedAt > 0 && typeof fbGet === 'function') {
        try {
            const remoteUpdated = Number(await fbGet(`${FARM_ROOT_NODE}/${farmState.playerId}/streetsCafe/updatedAt`) || 0);
            if (remoteUpdated > _rsLoadedCloudUpdatedAt + 8000) {
                const remoteCafe = await fbGet(`${FARM_ROOT_NODE}/${farmState.playerId}/streetsCafe`);
                if (remoteCafe && typeof remoteCafe === 'object') {
                    _rsLoadedCloudUpdatedAt = remoteUpdated;
                    nextCafe.coins = Math.max(Number(nextCafe.coins || 0), Number(remoteCafe.coins || 0));
                    nextCafe.exp = Math.max(Number(nextCafe.exp || 0), Number(remoteCafe.exp || 0));
                    nextCafe.gridSize = Math.max(Number(nextCafe.gridSize || RS_BASE_GRID_SIZE), Number(remoteCafe.gridSize || RS_BASE_GRID_SIZE));
                    if (remoteCafe.dishes && typeof remoteCafe.dishes === 'object') {
                        nextCafe.dishes = rsMergeMonotonicDishes(nextCafe.dishes, remoteCafe.dishes);
                    }
                    if (remoteCafe.prankSquatter && typeof remoteCafe.prankSquatter === 'object' && Number(remoteCafe.prankSquatter.placedAt || 0) > Number((curFarmCafe.prankSquatter && curFarmCafe.prankSquatter.placedAt) || 0)) {
                        nextCafe.prankSquatter = remoteCafe.prankSquatter;
                    }
                    if (Number(remoteCafe.friendGiftEnergyAt || 0) > Number(curFarmCafe.friendGiftEnergyAt || 0)) {
                        const giftedChefE = Math.max(Number(nextCafe.chefEnergy || 0), Number(remoteCafe.chefEnergy || 0));
                        const giftedWaiterE = Math.max(Number(nextCafe.waiterEnergy || 0), Number(remoteCafe.waiterEnergy || 0));
                        nextCafe.chefEnergy = giftedChefE;
                        nextCafe.waiterEnergy = giftedWaiterE;
                        nextCafe.stamina = giftedWaiterE;
                        nextCafe.friendGiftEnergyAt = Number(remoteCafe.friendGiftEnergyAt || 0);
                        rsRestaurantSim.chefs.forEach(c => { c.energy = Math.max(c.energy, giftedChefE); c.exhausted = c.energy <= 0; });
                        rsRestaurantSim.waiters.forEach(w => { w.energy = Math.max(w.energy, giftedWaiterE); w.exhausted = w.energy <= 0; });
                        rsRestaurantSim.chef.energy = rsRestaurantSim.chefs[0].energy;
                        rsRestaurantSim.waiter.energy = rsRestaurantSim.waiters[0].energy;
                        if (nextCafe.simState && typeof nextCafe.simState === 'object') {
                            nextCafe.simState.chefsEnergy = rsRestaurantSim.chefs.map(c => Math.round(c.energy));
                            nextCafe.simState.waitersEnergy = rsRestaurantSim.waiters.map(w => Math.round(w.energy));
                        }
                    }
                    const remoteItems = Array.isArray(remoteCafe.layoutItems)
                        ? remoteCafe.layoutItems
                        : (remoteCafe.layoutItems && typeof remoteCafe.layoutItems === 'object' ? Object.values(remoteCafe.layoutItems) : []);
                    if (Array.isArray(nextCafe.layoutItems) && remoteItems.length > 0) {
                        nextCafe.layoutItems = rsMergeMonotonicLayoutItems(nextCafe.layoutItems, remoteItems);
                    }
                }
            }
        } catch (eMerge) { /* ignore network hiccup and proceed */ }
    }
    _rsLoadedCloudUpdatedAt = nowTs;
    const preservedTopPrank = (nextCafe.prankSquatter === null && farmState.myFarm && farmState.myFarm.prankSquatter === null)
        ? null
        : (nextCafe.prankSquatter || (farmState.myFarm && farmState.myFarm.prankSquatter) || null);
    const cafeWithVisit = { ...nextCafe, prankSquatter: preservedTopPrank, visited: true };
    farmState.myFarm.streetsCafe = cafeWithVisit;
    const persistTasks = [fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, { streetsCafe: cafeWithVisit })];
    if (typeof FARM_INDEX_NODE !== 'undefined' && (nowTs - _rsLastIndexSyncAt) >= 60000) {
        _rsLastIndexSyncAt = nowTs;
        persistTasks.push(fbPatch(`${FARM_INDEX_NODE}/${farmState.playerId}`, {
            id: String(farmState.playerId),
            nickname: String(farmState.nickname || farmState.myFarm.ownerName || '茶屋店長'),
            cafeExp: Math.max(0, Math.floor(Number(cafeWithVisit.exp || 0))),
            cafePopularity: Math.max(100, Math.floor(Number(cafeWithVisit.popularity || 100))),
            cafeShopName: String(cafeWithVisit.shopName || ''),
            teahouseVisited: true,
            updatedAt: nowTs
        }));
    }
    await Promise.all(persistTasks);
}

async function rsExpandGridSize(targetSize) {
    const ctx = rsGetActiveContext();
    if (!ctx.canEdit) return;
    const isCoop = ctx.mode === 'coop';
    const curSize = rsGetGridSize(ctx);
    const expList = isCoop ? RS_COOP_GRID_EXPANSIONS : RS_GRID_EXPANSIONS;
    const step = isCoop ? 2 : 1;
    const exp = expList.find(x => x.size === targetSize);
    if (!exp) return;
    if (targetSize <= curSize) {
        showFarmToast('📐 已達此規模', `目前場地已經是 ${curSize}×${curSize} 囉！`);
        return;
    }
    if (targetSize > curSize + step) {
        showFarmToast('📐 請依序擴建場地', `請先解鎖 ${curSize + step}×${curSize + step} 擴建階段！`);
        return;
    }
    if (ctx.stageInfo.lv < exp.unlockLv) {
        showFarmToast('🔒 茶屋等級不足', `解鎖 ${exp.size}×${exp.size} 需達到茶屋 Lv.${exp.unlockLv}！`);
        return;
    }
    const myCoins = Math.max(0, Number(ctx.coins || 0));
    if (myCoins < exp.price) {
        showFarmToast('💵 茶屋資金不足', `解鎖 ${exp.size}×${exp.size} 需要 $${exp.price}！${rsGetInsufficientFundsHint()}`);
        return;
    }
    let nextLayoutItems = Array.isArray(ctx.cafe.layoutItems) ? [...ctx.cafe.layoutItems] : [];
    if (isCoop) {
        const oldHalf = Math.floor(curSize / 2);
        const newHalf = Math.floor(exp.size / 2);
        const shiftX = Math.max(0, newHalf - oldHalf);
        if (shiftX > 0) {
            nextLayoutItems = nextLayoutItems.map(it => {
                if (!it) return it;
                const gx = Math.floor(Number(it.gx || 0));
                return gx >= oldHalf ? { ...it, gx: gx + shiftX } : it;
            });
        }
    }
    const cafe = { ...ctx.cafe, gridSize: exp.size, layoutItems: nextLayoutItems };
    await rsPersistState(cafe, myCoins - exp.price);
    showFarmToast(`🎉 場地成功擴建至 ${exp.size}×${exp.size}！`, `內場 ${exp.size}×1・禁止區 ${exp.size}×2・出餐區 ${exp.size}×1・禁止區 ${exp.size}×2・外場 ${exp.size}×${exp.size - 6}，進度已自動保存！`);
}

function rsGetInsufficientFundsHint() {
    const pendingTips = Math.max(0, Math.round(Number((typeof rsRestaurantSim !== 'undefined' && rsRestaurantSim.pendingTipsCoins) || 0)));
    if (pendingTips > 0) {
        return `💡 櫃檯還有 $${pendingTips} 待領營業額，請點擊上方「老闆結帳+$${pendingTips}」領取資金！`;
    }
    return '💡 可點擊上方「老闆結帳+$」領取櫃檯營業額，或等待顧客結帳賺取茶屋資金！';
}

function rsSelectPlacedEquipByUid(uid) {
    const targetUid = String(uid || '').trim();
    if (!targetUid) return;
    rsSelectedPlacedUid = (rsSelectedPlacedUid === targetUid) ? '' : targetUid;
    rsMovingPlacedUid = '';
    renderRestaurantStreetsMainStage();
}

async function rsUpgradeEquipByUid(uid) {
    const targetUid = String(uid || '').trim();
    if (!targetUid) return;
    rsSelectedPlacedUid = targetUid; _rsConfirmRemoveUid = '';
    await rsUpgradeSelectedEquip();
}

async function rsUpgradeSelectedEquip() {
    return rsRunWithActionLock('equip_upgrade', async () => {
    const ctx = rsGetActiveContext();
    if (!ctx.canEdit || !rsSelectedPlacedUid) return;
    const cafe = { ...ctx.cafe, layoutItems: [...(ctx.cafe.layoutItems || [])] };
    const idx = cafe.layoutItems.findIndex(it => it.uid === rsSelectedPlacedUid);
    if (idx === -1) return;
    const target = cafe.layoutItems[idx];
    const meta = RS_EQUIP_MAP[target.id];
    if (!meta) return;
    const bonus = rsGetEquipLevelBonus(meta, target.level);
    if (bonus.lv >= 5) {
        showFarmToast('⭐ 已達最高等級', `「${meta.name}」已升級至 Lv.5 最高規格！`);
        return;
    }
    const myCoins = Math.max(0, Number(ctx.coins || 0));
    if (myCoins < bonus.upgradeCost) {
        showFarmToast('💵 茶屋資金不足', `升級「${meta.name}」至 Lv.${bonus.lv + 1} 需要 $${bonus.upgradeCost}！${rsGetInsufficientFundsHint()}`);
        return;
    }
    const nextLv = bonus.lv + 1;
    const nextBonus = rsGetEquipLevelBonus(meta, nextLv);
    cafe.layoutItems[idx] = { ...target, level: nextLv };
    cafe.popularity = Number(cafe.popularity || 0) + 2;
    rsSelectedPlacedUid = target.uid;
    await rsPersistState(cafe, myCoins - bonus.upgradeCost, null, false, true);
    showFarmToast(`⬆️ 「${meta.name}」升級至 Lv.${nextLv}！`, `最新效果：${nextBonus.label}（已即時同步雲端保存）`);
});
}

async function rsOnGridTileClick(gx, gy) {
    if (Date.now() < _rsSuppressClickUntil) return;
    if (rsCameraState && rsCameraState.dragMoved) return;
    const preCtx = rsGetActiveContext();
    const activeSq = rsGetActivePrankSquatter(preCtx);
    if (activeSq) {
        const sqSeat = rsGetPrankSquatterSeat(preCtx);
        if (sqSeat && Math.hypot(gx + 0.5 - sqSeat.chairGx, gy + 0.5 - sqSeat.chairGy) <= 1.6) {
            rsResolvePrankSquatter();
            return;
        }
    }
    if (rsRestaurantSim.activeEvent) {
        const ev = rsRestaurantSim.activeEvent;
        if (Math.hypot(gx + 0.5 - ev.gx, gy + 0.5 - ev.gy) <= 1.8) {
            rsResolveActiveStoreEvent();
            return;
        }
    }
    const ctx = rsGetActiveContext();
    if (!ctx.canEdit) return;

    const cafe = { ...ctx.cafe, layoutItems: [...(ctx.cafe.layoutItems || [])] };
    const clickBounds = rsGetCoopZoneBounds(ctx);
    const hitIdx = cafe.layoutItems.findIndex(it => Number(it.gx) === gx && Number(it.gy) === gy);
    if (hitIdx !== -1) {
        const hit = cafe.layoutItems[hitIdx];
        if (clickBounds.isCoop && !rsIsGxAllowedInCoop(ctx, hit.gx)) {
            const ownerLabel = rsGetCoopSideForGx(hit.gx) === 'A' ? clickBounds.member1Name : clickBounds.member2Name;
            showRsFloatingNotice(`🚧 這是「${ownerLabel}」半區的設備，僅能編輯己方 ${clickBounds.side} 區（第 ${clickBounds.gxMin + 1}～${clickBounds.gxMax + 1} 格）`, 'red');
            return;
        }
        const hitMeta = RS_EQUIP_MAP[hit.id];
        rsSelectedPlaceEquipId = '';
        if (rsSelectedPlacedUid === hit.uid) {
            rsSelectedPlacedUid = ''; _rsConfirmRemoveUid = '';
            rsMovingPlacedUid = '';
            renderRestaurantStreetsMainStage();
            return;
        }
        rsSelectedPlacedUid = hit.uid; _rsConfirmRemoveUid = '';
        rsMovingPlacedUid = '';
        renderRestaurantStreetsMainStage();
        if (hitMeta) {
            const hitBonus = rsGetEquipLevelBonus(hitMeta, hit.level);
            showRsFloatingNotice(`✨ 已選「${hitMeta.name}」Lv.${hitBonus.lv}・可拖曳或點綠格移動`, 'neutral');
        }
        return;
    }

    if (rsSelectedPlacedUid) {
        const moveIdx = cafe.layoutItems.findIndex(it => it.uid === rsSelectedPlacedUid);
        if (moveIdx !== -1) {
            const movingItem = cafe.layoutItems[moveIdx];
            if (clickBounds.isCoop && (!rsIsGxAllowedInCoop(ctx, movingItem.gx) || !rsIsGxAllowedInCoop(ctx, gx))) {
                showRsFloatingNotice(`🚧 不可跨越雙人店中線（限己方 ${clickBounds.side} 區 第 ${clickBounds.gxMin + 1}～${clickBounds.gxMax + 1} 格）`, 'red');
                return;
            }
            const meta = RS_EQUIP_MAP[movingItem.id];
            const isKitchen = gy === RS_KITCHEN_ROW;
            const isPassBand = gy >= RS_PASS_START_ROW && gy <= RS_PASS_END_ROW;
            const isBlockedBand = rsIsBlockedRow(gy);
            const tileZone = isKitchen ? 'kitchen' : (isPassBand ? 'pass' : (isBlockedBand ? 'blocked' : 'dining'));
            const inOwnZone = Boolean(meta && !isBlockedBand && meta.zone === tileZone);

            if (inOwnZone) {
                if (rsEquipNeedsSpacing(meta) && rsHasAdjacentTableConflict(cafe.layoutItems, gx, gy, movingItem.uid, meta, clickBounds.isCoop)) {
                    const reqGap = rsGetEquipRequiredSpacing(meta) || 1;
                    showRsFloatingNotice(`📏 同類桌子／爐台之間須隔開至少 ${reqGap} 格`, 'red');
                    return;
                }
                cafe.layoutItems[moveIdx] = { ...movingItem, gx, gy };
                rsSelectedPlacedUid = ''; _rsConfirmRemoveUid = '';
                rsMovingPlacedUid = '';
                await rsPersistState(cafe, null, null, false, true);
                showRsFloatingNotice(`✨ 已移動「${meta.name}」並保存`, 'green');
                return;
            }
        }
        rsSelectedPlacedUid = ''; _rsConfirmRemoveUid = '';
        rsMovingPlacedUid = '';
        renderRestaurantStreetsMainStage();
        return;
    }

    if (rsSelectedPlaceEquipId) {
        const meta = RS_EQUIP_MAP[rsSelectedPlaceEquipId];
        if (!meta) return;
        if (clickBounds.isCoop && !rsIsGxAllowedInCoop(ctx, gx)) {
            showRsFloatingNotice(`🚧 不可跨越雙人店中線（限己方 ${clickBounds.side} 區 第 ${clickBounds.gxMin + 1}～${clickBounds.gxMax + 1} 格）`, 'red');
            return;
        }
        if (rsIsBlockedRow(gy)) {
            showRsFloatingNotice('🚫 禁止區隔離走道不可擺放', 'red');
            return;
        }
        if (meta.zone === 'kitchen' && gy !== RS_KITCHEN_ROW) {
            showRsFloatingNotice(`🚫 「${meta.name}」限放內場區`, 'red');
            return;
        }
        if (meta.zone === 'pass' && (gy < RS_PASS_START_ROW || gy > RS_PASS_END_ROW)) {
            showRsFloatingNotice(`🚫 「${meta.name}」限放送餐區`, 'red');
            return;
        }
        if (meta.zone === 'dining' && gy < RS_DINING_START_ROW) {
            showRsFloatingNotice(`🚫 「${meta.name}」限放外場用餐區`, 'red');
            return;
        }
        if (rsEquipNeedsSpacing(meta) && rsHasAdjacentTableConflict(cafe.layoutItems, gx, gy, '', meta, clickBounds.isCoop)) {
            const reqGap = rsGetEquipRequiredSpacing(meta) || 1;
                    showRsFloatingNotice(`📏 同類桌子／爐台之間須隔開至少 ${reqGap} 格`, 'red');
            return;
        }
        if (ctx.stageInfo.lv < meta.unlockLv) {
            showRsFloatingNotice(`🔒 需達到 Lv.${meta.unlockLv} 才能購置`, 'red');
            return;
        }
        const myCoins = Math.max(0, Number(ctx.coins || 0));
        if (myCoins < meta.price) {
            showRsFloatingNotice(`💵 資金不足（需 $${meta.price}）`, 'red');
            return;
        }
        cafe.layoutItems.push({
            uid: `st_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            id: meta.id,
            gx,
            gy,
            level: 1
        });
        const nextCoins = myCoins - meta.price;
        if (nextCoins < meta.price || !findFirstValidCellForEquip({ ...ctx, cafe }, meta, '')) {
            rsSelectedPlaceEquipId = '';
        }
        await rsPersistState(cafe, nextCoins);
        showRsFloatingNotice(`✨ 已購置「${meta.name}」(-$${meta.price})`, 'gold');
    }
}

function rsClearSelectedEquip(forceBypassSuppress = false) {
    if (!forceBypassSuppress && Date.now() < _rsSuppressClickUntil) return;
    if (rsCameraState && rsCameraState.dragMoved) return;
    if (!rsSelectedPlacedUid && !rsMovingPlacedUid) return;
    rsSelectedPlacedUid = ''; _rsConfirmRemoveUid = '';
    rsMovingPlacedUid = '';
    if (rsActiveDrawer === 'layout') rsActiveDrawer = 'none';
    renderRestaurantStreetsMainStage();
}

function rsStartMoveSelectedEquip() {
    if (!rsSelectedPlacedUid) return;
    rsMovingPlacedUid = (rsMovingPlacedUid === rsSelectedPlacedUid) ? '' : rsSelectedPlacedUid;
    renderRestaurantStreetsMainStage();
    if (rsMovingPlacedUid && typeof showFarmToast === 'function') {
        showFarmToast('🚚 請點選目標空格', '點擊場上對應區域的空白格即可移動過去（或點其他空白處取消選取）！');
    }
}


function rsPromptRemoveSelectedEquip() {
    if (!rsSelectedPlacedUid) return;
    _rsConfirmRemoveUid = rsSelectedPlacedUid;
    renderRestaurantStreetsMainStage();
}

function rsCancelRemoveConfirm() {
    _rsConfirmRemoveUid = '';
    renderRestaurantStreetsMainStage();
}

async function rsStoreSelectedEquip() {
    const ctx = rsGetActiveContext();
    if (!ctx || !ctx.canEdit || !rsSelectedPlacedUid) return;
    const cafe = {
        ...ctx.cafe,
        layoutItems: [...(ctx.cafe.layoutItems || [])],
        storedItems: [...(ctx.cafe.storedItems || [])]
    };
    const idx = cafe.layoutItems.findIndex(it => it.uid === rsSelectedPlacedUid);
    if (idx === -1) return;
    const target = cafe.layoutItems[idx];
    const meta = RS_EQUIP_MAP[target.id];
    const lv = Math.max(1, Math.min(5, Math.floor(Number(target.level || 1))));
    cafe.layoutItems.splice(idx, 1);
    cafe.storedItems.push({
        uid: String(target.uid || `wh_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`),
        id: target.id,
        level: lv,
        rot: Math.max(0, Math.min(3, Math.floor(Number(target.rot || 0))))
    });
    rsSelectedPlacedUid = '';
    _rsConfirmRemoveUid = '';
    rsMovingPlacedUid = '';
    await rsPersistState(cafe, null, null, false, true);
    showFarmToast(
        `📦 已收進倉庫：「${meta ? meta.name : '家具'}」Lv.${lv}`,
        '完整保留原等級，隨時可至「🛒 商店 → 📦 家具倉庫」免費重新擺放！'
    );
}

function rsPromptStoreAllEquips() {
    _rsConfirmStoreAll = true;
    renderRestaurantStreetsMainStage();
}

function rsCancelStoreAllEquips() {
    _rsConfirmStoreAll = false;
    renderRestaurantStreetsMainStage();
}

async function rsStoreAllEquipsToWarehouse(confirmed = false) {
    const ctx = rsGetActiveContext();
    if (!ctx || !ctx.canEdit) return;
    const storeBounds = rsGetCoopZoneBounds(ctx);
    const allPlaced = Array.isArray(ctx.cafe.layoutItems) ? ctx.cafe.layoutItems : [];
    const placed = storeBounds.isCoop
        ? allPlaced.filter(it => rsIsGxAllowedInCoop(ctx, it.gx))
        : allPlaced;
    const keptPartnerPlaced = storeBounds.isCoop
        ? allPlaced.filter(it => !rsIsGxAllowedInCoop(ctx, it.gx))
        : [];
    if (placed.length === 0) {
        showFarmToast('己方區域已無擺放家具', '目前己方區域的家具都已經收在倉庫裡囉！');
        return;
    }
    if (!confirmed && !_rsConfirmStoreAll) {
        rsPromptStoreAllEquips();
        return;
    }
    const cafe = {
        ...ctx.cafe,
        layoutItems: keptPartnerPlaced,
        storedItems: [
            ...(Array.isArray(ctx.cafe.storedItems) ? ctx.cafe.storedItems : []),
            ...placed.map((it, idx) => ({
                uid: String(it.uid || `wh_${Date.now()}_${idx}`),
                id: it.id,
                level: Math.max(1, Math.min(5, Math.floor(Number(it.level || 1)))),
                rot: Math.max(0, Math.min(3, Math.floor(Number(it.rot || 0))))
            }))
        ]
    };
    _rsConfirmStoreAll = false;
    rsResetPlacementSelectionState();
    await rsPersistState(cafe, null, null, false, true);
    showFarmToast(
        `🧹 已將 ${placed.length} 件家具全部收進倉庫！`,
        '所有 Lv.1～Lv.5 等級皆完整保留，可至「📦 家具倉庫」自由重新排列！'
    );
}

async function rsRemoveSelectedEquip(confirmed = false) {
    const ctx = rsGetActiveContext();
    if (!ctx.canEdit || !rsSelectedPlacedUid) return;
    if (!confirmed && _rsConfirmRemoveUid !== rsSelectedPlacedUid) {
        rsPromptRemoveSelectedEquip();
        return;
    }
    const cafe = { ...ctx.cafe, layoutItems: [...(ctx.cafe.layoutItems || [])] };
    const idx = cafe.layoutItems.findIndex(it => it.uid === rsSelectedPlacedUid);
    if (idx === -1) return;
    const removed = cafe.layoutItems[idx];
    const meta = RS_EQUIP_MAP[removed.id];
    const lv = Math.max(1, Number(removed.level || 1));
    const refund = Math.floor((meta ? meta.price : 120) * (0.5 + (lv - 1) * 0.2));
    cafe.layoutItems.splice(idx, 1);
    rsSelectedPlacedUid = ''; _rsConfirmRemoveUid = '';
    const myCoins = Math.max(0, Number(ctx.coins || 0));
    await rsPersistState(cafe, myCoins + refund, null, false, true);
    if (typeof showRsFloatingNotice === 'function') {
        showRsFloatingNotice(`💰 已變賣「${meta ? meta.name : '設備'}」，退回 $${refund}`, 'gold');
    }
}

async function rsSwitchAwningTheme(themeId) {
    return rsRunWithActionLock('awning_theme', async () => {
    const ctx = rsGetActiveContext();
    if (!ctx.canEdit || !farmState.myFarm) return;
    const theme = RS_AWNING_STYLES.find(a => a.id === themeId);
    if (!theme || ctx.cafe.awningTheme === theme.id) return;
    if (ctx.stageInfo.lv < theme.unlockLv) {
        showFarmToast('🔒 尚未解鎖此裝潢風格', `「${theme.name}」需要茶屋達到 Lv.${theme.unlockLv} 才能切換喔！`);
        return;
    }
    const myCoins = Math.max(0, Number(ctx.coins || 0));
    if (theme.price > 0 && myCoins < theme.price) {
        showFarmToast('💵 茶屋資金不足', `更換「${theme.name}」需要 $${theme.price}！${rsGetInsufficientFundsHint()}`);
        return;
    }
    const cafe = { ...ctx.cafe, awningTheme: theme.id };
    await rsPersistState(cafe, theme.price > 0 ? myCoins - theme.price : myCoins);
    showFarmToast('🏠 餐廳裝潢已更新', `已切換為「${theme.name}」！`);
});
}

async function rsCookDish(dishId) {
    const ctx = rsGetActiveContext();
    if (!ctx.canEdit || !farmState.myFarm) return;
    const recipe = RS_DISH_RECIPES.find(r => r.id === dishId) || RS_DISH_RECIPES[0];
    if (ctx.stageInfo.lv < recipe.unlockLv) {
        showFarmToast('🔒 料理尚未解鎖', `「${recipe.name}」需要茶屋 Lv.${recipe.unlockLv} 才會開放喔！`);
        return;
    }

    const dishes = { ...(ctx.cafe.dishes || {}) };
    const stat = dishes[recipe.id] || { level: 1, exp: 0 };
    let nextLv = Number(stat.level || 1);
    let nextExp = Number(stat.exp || 0) + 35;
    const reqExp = nextLv * 100;
    let leveledUp = false;
    if (nextExp >= reqExp && nextLv < 15) {
        nextLv += 1;
        nextExp -= reqExp;
        leveledUp = true;
    }
    dishes[recipe.id] = { level: nextLv, exp: nextExp };

    const earned = Math.round(recipe.baseCoins * 0.5) + (nextLv - 1) * 2;
    const prevLv = ctx.stageInfo.lv;
    const cafe = {
        ...ctx.cafe,
        popularity: Number(ctx.cafe.popularity || 0) + 1,
        dishes
    };
    const nextCoins = Math.max(0, Number(ctx.coins || 0)) + earned;
    const nextTeahouseExp = Math.max(0, Number(ctx.exp || 0)) + recipe.expPerCook;
    _rsNormDocCacheKey = '';
    _rsNormDocCacheVal = null;
    await rsPersistState(cafe, nextCoins, nextTeahouseExp, false, true);

    const newStageInfo = rsGetStageInfoByExp(nextTeahouseExp);
    if (newStageInfo.lv > prevLv) {
        showFarmToast(`🎉 茶屋升級至 Lv.${newStageInfo.lv}！`, `解鎖「${newStageInfo.current.title}」：${newStageInfo.current.desc}`);
    } else if (leveledUp) {
        showFarmToast(`✨ 料理升級！${recipe.name} Lv.${nextLv}`, `出餐售價永久提升，獲得研發獎勵 +${earned} 金幣！`);
    } else {
        showFarmToast(`🍳 研發試作「${recipe.name}」`, `熟練度 +35，獲得試作獎勵 +${earned} 金幣！`);
    }
}

function rsQuickCookCurrentDish() {
    rsCookDish(rsSelectedDishId);
}

function rsGetStaffAbilityBonus(role, level) {
    const lv = Math.max(1, Math.min(10, Math.floor(Number(level || 1))));
    const baseCost = role === 'chef' ? 550 : (role === 'pet' ? 500 : 450);
    const upgradeCost = lv >= 10 ? 0 : Math.round(baseCost * (1 + (lv - 1) * 0.85));
    if (role === 'chef') {
        const speedPct = Number(((lv - 1) * 2).toFixed(1));
        const savePct = Number(((lv - 1) * 1.5).toFixed(1));
        const cookSpeedMult = 1 + (lv - 1) * 0.02; // 每級烹飪與移動 +2%（滿級 +18%）
        const energySaveMult = Math.max(0.80, 1 - (lv - 1) * 0.015); // 每級體力消耗 -1.5%（滿級省力 13.5%）
        return {
            lv,
            upgradeCost,
            cookSpeedMult,
            energySaveMult,
            summary: `烹飪+${speedPct}%・省力${savePct}%`
        };
    }
    if (role === 'pet') {
        const speedPct = Number(((lv - 1) * 2).toFixed(1));
        const moveSpeedMult = 1 + (lv - 1) * 0.02; // 每級移動與收盤 +2%（滿級 +18%）
        return {
            lv,
            upgradeCost,
            moveSpeedMult,
            tipBonus: 0,
            summary: `收盤速度+${speedPct}%`
        };
    }
    const speedPct = Number(((lv - 1) * 2).toFixed(1));
    const moveSpeedMult = 1 + (lv - 1) * 0.02; // 每級送餐與收盤 +2%（滿級 +18%）
    const tipBonus = Math.floor((lv - 1) / 3); // 每 3 級服務小費 +$1（滿級 +$3）
    return {
        lv,
        upgradeCost,
        moveSpeedMult,
        tipBonus,
        summary: `速度+${speedPct}%・小費+$${tipBonus}`
    };
}

async function rsUpgradeStaffAbility(role, slot) {
    return rsRunWithActionLock('upgrade_staff_ability', async () => {
    const ctx = rsGetActiveContext();
    if (!ctx || !ctx.canEdit) return;
    const idx = Math.max(0, Math.min(4, Math.floor(Number(slot || 1)) - 1));
    const unlockedCount = role === 'chef'
        ? Math.max(1, Math.min(5, Number(ctx.cafe.unlockedChefs || 1)))
        : (role === 'pet'
            ? Math.max(0, Math.min(5, Number(ctx.cafe.unlockedPets || 0)))
            : Math.max(1, Math.min(5, Number(ctx.cafe.unlockedWaiters || 1))));
    if (idx + 1 > unlockedCount) {
        showFarmToast('🔒 尚未解鎖此員工', '請先解鎖該名員工後再進行能力升級！');
        return;
    }
    const levelsKey = role === 'chef' ? 'chefLevels' : (role === 'pet' ? 'petLevels' : 'waiterLevels');
    const curLevels = Array.isArray(ctx.cafe[levelsKey]) ? [...ctx.cafe[levelsKey]] : [1, 1, 1, 1, 1];
    while (curLevels.length < 5) curLevels.push(1);
    const curLv = Math.max(1, Math.min(10, Math.floor(Number(curLevels[idx] || 1))));
    if (curLv >= 10) {
        showFarmToast('👑 已達最高能力等級（Lv.10）', '該員工已精通所有茶屋絕技！');
        return;
    }
    const bonus = rsGetStaffAbilityBonus(role, curLv);
    const myCoins = Math.max(0, Number(ctx.coins || 0));
    if (myCoins < bonus.upgradeCost) {
        showFarmToast('💵 茶屋資金不足', `升級需要 $${bonus.upgradeCost}（目前持有 $${myCoins}）！${rsGetInsufficientFundsHint()}`);
        return;
    }
    const nextLv = curLv + 1;
    curLevels[idx] = nextLv;
    const nextBonus = rsGetStaffAbilityBonus(role, nextLv);
    const staffName = role === 'chef' ? `主廚 ${idx + 1} 號` : (role === 'pet' ? `招財貓 ${idx + 1} 號` : `接待 ${idx + 1} 號`);
    const cafe = { ...ctx.cafe, [levelsKey]: curLevels };
    if (ctx.mode === 'coop' && rsCachedCoopDoc) {
        rsCachedCoopDoc = { ...rsCachedCoopDoc, [levelsKey]: curLevels };
    } else if (farmState && farmState.myFarm && farmState.myFarm.streetsCafe) {
        farmState.myFarm.streetsCafe = { ...farmState.myFarm.streetsCafe, [levelsKey]: curLevels };
    }
    await rsPersistState(cafe, myCoins - bonus.upgradeCost, null, false, true);
    showFarmToast(
        `⬆️ ${staffName} 升級至 Lv.${nextLv}！`,
        `能力提升：${nextBonus.summary}（花費 $${bonus.upgradeCost}）`
    );
});
}

let _rsCustomRestockDishId = '';
let _rsCustomRestockMode = 'single'; // 'single' | 'all'
function openRsCustomRestockModal(dishId) {
    const ctx = rsGetActiveContext();
    if (!ctx || !ctx.canEdit) return;
    const dish = RS_DISH_RECIPES.find(r => r.id === dishId) || RS_DISH_RECIPES[0];
    if (!dish) return;
    _rsCustomRestockMode = 'single';
    _rsCustomRestockDishId = dish.id;
    const modal = document.getElementById('rsCustomRestockModal');
    const titleEl = document.getElementById('rsCustomRestockTitle');
    const inputEl = document.getElementById('rsCustomRestockQtyInput');
    if (titleEl) titleEl.textContent = `📦 自訂進貨「${dish.name}」`;
    if (inputEl) inputEl.value = '20';
    syncRsCustomRestockPreview();
    if (modal) modal.classList.remove('hidden');
}

function openRsCustomRestockAllModal() {
    const ctx = rsGetActiveContext();
    if (!ctx || !ctx.canEdit) return;
    const unlockedList = RS_DISH_RECIPES.filter(r => ctx.stageInfo.lv >= r.unlockLv);
    if (unlockedList.length === 0) return;
    _rsCustomRestockMode = 'all';
    _rsCustomRestockDishId = '';
    const modal = document.getElementById('rsCustomRestockModal');
    const titleEl = document.getElementById('rsCustomRestockTitle');
    const inputEl = document.getElementById('rsCustomRestockQtyInput');
    if (titleEl) titleEl.textContent = `✨ 一鍵自訂全進貨（已解鎖 ${unlockedList.length} 項）`;
    if (inputEl) inputEl.value = '100';
    syncRsCustomRestockPreview();
    if (modal) modal.classList.remove('hidden');
}
window.openRsCustomRestockAllModal = openRsCustomRestockAllModal;

function closeRsCustomRestockModal() {
    const modal = document.getElementById('rsCustomRestockModal');
    if (modal) modal.classList.add('hidden');
    _rsCustomRestockDishId = '';
    _rsCustomRestockMode = 'single';
}

function setRsCustomRestockPreset(qty) {
    const inputEl = document.getElementById('rsCustomRestockQtyInput');
    if (!inputEl) return;
    inputEl.value = String(Math.max(1, Math.min(999, Math.floor(Number(qty) || 10))));
    syncRsCustomRestockPreview();
}

function syncRsCustomRestockPreview() {
    const inputEl = document.getElementById('rsCustomRestockQtyInput');
    const previewEl = document.getElementById('rsCustomRestockCostPreview');
    if (!inputEl || !previewEl) return;
    const qty = Math.max(1, Math.min(999, Math.floor(Number(inputEl.value) || 1)));
    if (_rsCustomRestockMode === 'all') {
        const ctx = rsGetActiveContext();
        const curLv = (ctx && ctx.stageInfo) ? ctx.stageInfo.lv : 1;
        const unlockedList = RS_DISH_RECIPES.filter(r => curLv >= r.unlockLv);
        const perUnitSum = unlockedList.reduce((sum, r) => sum + rsGetUnitCostPrice(r), 0);
        const totalCost = perUnitSum * qty;
        previewEl.textContent = `已解鎖 ${unlockedList.length} 項商品 × 各買 ${qty} 份（單輪成本 $${perUnitSum}）＝ 總計 $${totalCost.toLocaleString()}`;
        return;
    }
    const dish = RS_DISH_RECIPES.find(r => r.id === _rsCustomRestockDishId) || RS_DISH_RECIPES[0];
    if (!dish) return;
    const unitCost = rsGetUnitCostPrice(dish);
    const totalCost = unitCost * qty;
    const curStock = Math.max(0, Number(rsRestaurantSim.stock[dish.id] || 0));
    previewEl.textContent = `單份成本 $${unitCost} × ${qty} 份 ＝ 總計 $${totalCost.toLocaleString()}（進貨後庫存 ${curStock + qty} 份）`;
}

async function confirmRsCustomRestock() {
    const mode = _rsCustomRestockMode;
    const dishId = _rsCustomRestockDishId;
    const inputEl = document.getElementById('rsCustomRestockQtyInput');
    const qty = Math.max(1, Math.min(999, Math.floor(Number((inputEl && inputEl.value) || 10))));
    closeRsCustomRestockModal();
    if (mode === 'all') {
        await rsRestockAllItems(qty);
    } else if (dishId) {
        await rsRestockSingleItem(dishId, qty);
    }
}

async function rsUnlockStaffSlot(role, slot) {
    return rsRunWithActionLock('unlock_staff', async () => {
    const ctx = rsGetActiveContext();
    if (!ctx.canEdit) return;
    const tiers = rsGetStaffUnlockTiers(role, ctx.mode === 'coop');
    const tier = tiers.find(t => t.slot === slot);
    if (!tier) return;
    const curCount = role === 'chef'
        ? Math.max(1, Math.min(5, Number(ctx.cafe.unlockedChefs || 1)))
        : (role === 'pet'
            ? Math.max(0, Math.min(5, Number(ctx.cafe.unlockedPets || 0)))
            : Math.max(1, Math.min(5, Number(ctx.cafe.unlockedWaiters || 1))));
    if (curCount >= slot) return;
    if (ctx.stageInfo.lv < tier.unlockLv) {
        showFarmToast('🔒 等級尚未達標', `解鎖「${tier.name}」需要茶屋達到 Lv.${tier.unlockLv}！`);
        return;
    }
    const myCoins = Math.max(0, Number(ctx.coins || 0));
    if (myCoins < tier.price) {
        showFarmToast('💵 茶屋資金不足', `解鎖「${tier.name}」需要 $${tier.price}！${rsGetInsufficientFundsHint()}`);
        return;
    }
    const cafe = { ...ctx.cafe };
    if (role === 'chef') {
        cafe.unlockedChefs = slot;
        const chefLevels = Array.isArray(cafe.chefLevels) ? cafe.chefLevels.slice() : [1, 1, 1, 1, 1];
        while (chefLevels.length < 5) chefLevels.push(1);
        chefLevels[slot - 1] = 1;
        cafe.chefLevels = chefLevels;
        rsRestaurantSim.unlockedChefs = slot;
        if (rsRestaurantSim.chefs[slot - 1]) {
            rsRestaurantSim.chefs[slot - 1].energy = 100;
            rsRestaurantSim.chefs[slot - 1].exhausted = false;
        }
    } else if (role === 'pet') {
        cafe.unlockedPets = slot;
        const petLevels = Array.isArray(cafe.petLevels) ? cafe.petLevels.slice() : [1, 1, 1, 1, 1];
        while (petLevels.length < 5) petLevels.push(1);
        petLevels[slot - 1] = 1;
        cafe.petLevels = petLevels;
        if (typeof rsRestaurantSim !== 'undefined') {
            rsRestaurantSim.unlockedPets = slot;
            if (!Array.isArray(rsRestaurantSim.pets)) rsRestaurantSim.pets = [];
            while (rsRestaurantSim.pets.length < 5) {
                rsRestaurantSim.pets.push({ energy: 100, exhausted: false, statusBubble: '' });
            }
            rsRestaurantSim.pets[slot - 1].energy = 100;
            rsRestaurantSim.pets[slot - 1].exhausted = false;
        }
    } else {
        cafe.unlockedWaiters = slot;
        const waiterLevels = Array.isArray(cafe.waiterLevels) ? cafe.waiterLevels.slice() : [1, 1, 1, 1, 1];
        while (waiterLevels.length < 5) waiterLevels.push(1);
        waiterLevels[slot - 1] = 1;
        cafe.waiterLevels = waiterLevels;
        rsRestaurantSim.unlockedWaiters = slot;
        if (rsRestaurantSim.waiters[slot - 1]) {
            rsRestaurantSim.waiters[slot - 1].energy = 100;
            rsRestaurantSim.waiters[slot - 1].exhausted = false;
        }
    }
    await rsPersistState(cafe, myCoins - tier.price, null, false, true);
    showFarmToast(`🎉 已解鎖「${tier.name}」！`, `${tier.desc}，出餐與送餐效率大幅提升！`);
});
}

async function rsBuyStaffMeal(mealId = 'onigiri_bento') {
    return rsRunWithActionLock('buy_staff_meal', async () => {
    const ctx = rsGetActiveContext();
    if (!ctx.canEdit) return;
    const meal = RS_STAFF_MEALS.find(m => m.id === mealId) || RS_STAFF_MEALS[0];
    const mealPrice = typeof rsGetStaffMealPrice === 'function' ? rsGetStaffMealPrice(meal, ctx.stageInfo.lv) : meal.price;
    const myCoins = Math.max(0, Number(ctx.coins || 0));
    if (myCoins < mealPrice) {
        showFarmToast('💵 茶屋資金不足', `購買「${meal.name}」需要 $${mealPrice}！${rsGetInsufficientFundsHint()}`);
        return;
    }
    const prevMeals = (ctx.cafe.staffMeals && typeof ctx.cafe.staffMeals === 'object') ? ctx.cafe.staffMeals : {};
    const nextQty = Math.max(0, Math.floor(Number(prevMeals[meal.id] || 0))) + 1;
    const cafe = {
        ...ctx.cafe,
        staffMeals: {
            ...prevMeals,
            onigiri_bento: Math.max(0, Math.floor(Number(prevMeals.onigiri_bento || 0))),
            deluxe_feast: Math.max(0, Math.floor(Number(prevMeals.deluxe_feast || 0))),
            pet_food: Math.max(0, Math.floor(Number(prevMeals.pet_food || 0))),
            [meal.id]: nextQty
        }
    };
    await rsPersistState(cafe, myCoins - mealPrice, null, false, true);
    showFarmToast(
        `${meal.icon} 已購買「${meal.name}」+1（目前持有 ${nextQty} 份）`,
        '已存入員工餐庫存，需要補充體力時再點擊「🍽️ 使用」即可！'
    );
});
}

async function rsUseStaffMeal(mealId = 'onigiri_bento') {
    return rsRunWithActionLock('use_staff_meal', async () => {
    const ctx = rsGetActiveContext();
    if (!ctx.canEdit) return;
    const meal = RS_STAFF_MEALS.find(m => m.id === mealId) || RS_STAFF_MEALS[0];
    const prevMeals = (ctx.cafe.staffMeals && typeof ctx.cafe.staffMeals === 'object') ? ctx.cafe.staffMeals : {};
    const curQty = Math.max(0, Math.floor(Number(prevMeals[meal.id] || 0)));
    if (curQty <= 0) {
        showFarmToast(`📦 尚未持有「${meal.name}」`, `請先點擊「購買 $${meal.price}」囤貨後再使用！`);
        return;
    }

    const target = meal.target || 'all';
    if (target === 'all' || target === 'chef') {
        rsRestaurantSim.chefs.forEach(c => {
            c.energy = Math.min(100, Math.round(c.energy + meal.restoreAmount));
            c.exhausted = false;
            c.statusBubble = '😋 吃飽有精神！';
        });
    }
    if (target === 'all' || target === 'waiter') {
        rsRestaurantSim.waiters.forEach(w => {
            w.energy = Math.min(100, Math.round(w.energy + meal.restoreAmount));
            w.exhausted = false;
            w.statusBubble = '😋 吃飽有精神！';
        });
    }
    if (target === 'pet' && Array.isArray(rsRestaurantSim.pets)) {
        rsRestaurantSim.pets.forEach(pt => {
            pt.energy = Math.min(100, Math.round((pt.energy ?? 100) + meal.restoreAmount));
            pt.exhausted = false;
            pt.statusBubble = '😋 吃飽有活力！';
        });
    }
    rsRestaurantSim.chef.energy = rsRestaurantSim.chefs[0].energy;
    rsRestaurantSim.waiter.energy = rsRestaurantSim.waiters[0].energy;
    rsRestaurantSim.chef.exhausted = rsRestaurantSim.chefs[0].energy <= 0;
    rsRestaurantSim.waiter.exhausted = rsRestaurantSim.waiters[0].energy <= 0;

    const nextQty = curQty - 1;
    const targetLabel = target === 'pet' ? '招財貓寵物' : (target === 'chef' ? '內場廚師' : (target === 'waiter' ? '外場接待' : '全體員工'));
    const cafe = {
        ...ctx.cafe,
        staffMeals: {
            ...prevMeals,
            onigiri_bento: Math.max(0, Math.floor(Number(prevMeals.onigiri_bento || 0))),
            deluxe_feast: Math.max(0, Math.floor(Number(prevMeals.deluxe_feast || 0))),
            pet_food: Math.max(0, Math.floor(Number(prevMeals.pet_food || 0))),
            [meal.id]: nextQty
        },
        stamina: Math.round(rsRestaurantSim.waiter.energy),
        chefEnergy: Math.round(rsRestaurantSim.chef.energy),
        waiterEnergy: Math.round(rsRestaurantSim.waiter.energy)
    };
    await rsPersistState(cafe, null, null, false, true);
    showFarmToast(
        `${meal.icon} 已使用 1 份「${meal.name}」（剩餘 ${nextQty} 份）`,
        `${targetLabel}體力已補充恢復幹勁，繼續全力上工！`
    );
});
}

async function rsEatStaffMeal() {
    return rsUseStaffMeal('deluxe_feast');
}


function rsActivateStarPlaqueOneHour() {
    const curDay = Math.max(1, Math.floor(Number(rsRestaurantSim.dayNumber || 1)));
    const curMin = Math.floor(Number(rsRestaurantSim.clockMinutes || 0));
    let baseDay = curDay;
    let baseMin = curMin;
    if (rsRestaurantSim.starPlaqueActive) {
        baseDay = Math.max(curDay, Number(rsRestaurantSim.starPlaqueExpiresDay || curDay));
        baseMin = Number(rsRestaurantSim.starPlaqueExpiresMinute || curMin);
    }
    let expMin = baseMin + 60;
    let expDay = baseDay;
    if (expMin >= 24 * 60) {
        expDay += Math.floor(expMin / (24 * 60));
        expMin = expMin % (24 * 60);
    }
    rsRestaurantSim.starPlaqueActive = true;
    rsRestaurantSim.starPlaqueExpiresDay = expDay;
    rsRestaurantSim.starPlaqueExpiresMinute = expMin;
}

function rsTrySpawnVipCritic(ctx) {
    if (Array.isArray(rsRestaurantSim.guests) && rsRestaurantSim.guests.some(g => g.isVipCritic)) {
        return false;
    }
    const minsSinceLast = (rsRestaurantSim.lastCriticSpawnDay === rsRestaurantSim.dayNumber)
        ? (rsRestaurantSim.clockMinutes - Number(rsRestaurantSim.lastCriticSpawnMinute ?? -999))
        : ((rsRestaurantSim.dayNumber - Number(rsRestaurantSim.lastCriticSpawnDay || 0)) * 24 * 60 + rsRestaurantSim.clockMinutes - Number(rsRestaurantSim.lastCriticSpawnMinute ?? -999));
    if (minsSinceLast < 60) {
        return false;
    }
    const gridSize = rsGetGridSize(ctx);
    const freeSeat = rsFindFreeCleanSeat(ctx);
    if (!freeSeat) return false;
    const curLv = ctx.stageInfo.lv;
    const unlockedDishes = RS_DISH_RECIPES.filter(d => curLv >= d.unlockLv);
    const stockedDishes = unlockedDishes.filter(d => Math.max(0, Number(rsRestaurantSim.stock[d.id] ?? 0)) > 0);
    if (stockedDishes.length === 0) return false;
    const availableDish = stockedDishes[Math.floor(Math.random() * stockedDishes.length)];

    const curStock = Math.max(0, Number(rsRestaurantSim.stock[availableDish.id] ?? 0));
    rsRestaurantSim.stock[availableDish.id] = curStock - 1;
    const sellPrice = rsGetUnitSellPrice(ctx, availableDish);
    const { blocked } = rsComputeGridLayoutMetrics(ctx);
    const doorGx = gridSize - 0.8;
    const doorGy = rsGetGridRows(gridSize) - 1.0;
    const path = rsFindAStarPath(doorGx, doorGy, freeSeat.chairGx, freeSeat.chairGy, blocked, gridSize);

    const guestId = rsRestaurantSim.nextEntityId++;
    rsRestaurantSim.seatRegistry.set(freeSeat.seatKey, {
        state: 'occupied',
        guestId,
        dishIcon: '',
        dishSprite: ''
    });

    const criticProf = {
        id: 'vip_critic',
        name: '神秘美食評論家',
        sprite: `${rsGetAssetSrc('customer_business.png')}`,
        patienceBase: 22,
        maxPriceRatio: 1.35,
        preferredTags: ['精緻']
    };

    rsRestaurantSim.guests.push({
        id: guestId,
        profile: criticProf,
        isVipCritic: true,
        state: 'entering',
        gx: doorGx,
        gy: doorGy,
        path,
        seat: freeSeat,
        timer: 0,
        patience: 22,
        maxPatience: 22,
        dish: availableDish,
        unitPrice: sellPrice,
        impulseBonus: 0,
        walkCells: path.length,
        emotion: '🪶'
    });

    if (typeof showFarmToast === 'function') {
        showFarmToast(
            '🪶 神秘美食評論家駕到！',
            `點了「${availableDish.name}」（$${sellPrice}）！口味標準嚴格，若能讓他給出星級好評，將獲得 1 小時客流與小費加成！`
        );
    }
    return true;
}

function rsTrySpawnTourGroup(ctx) {
    const gridSize = rsGetGridSize(ctx);
    const curLv = ctx.stageInfo.lv;
    const groupSize = Math.random() < 0.5 ? 3 : 4;
    const allSeats = rsBuildSeatCatalog(ctx);
    const freeSeats = allSeats.filter(s => !rsRestaurantSim.seatRegistry.has(s.seatKey));
    if (freeSeats.length < groupSize) return false;

    const unlockedDishes = RS_DISH_RECIPES.filter(d => curLv >= d.unlockLv);
    const groupDish = unlockedDishes.find(d => Math.max(0, Number(rsRestaurantSim.stock[d.id] ?? 0)) >= groupSize);
    if (!groupDish) return false;

    rsRestaurantSim.stock[groupDish.id] = Math.max(0, Number(rsRestaurantSim.stock[groupDish.id] ?? 0)) - groupSize;
    const sellPrice = rsGetUnitSellPrice(ctx, groupDish);
    const { blocked } = rsComputeGridLayoutMetrics(ctx);
    const doorGx = gridSize - 0.8;
    const doorGy = rsGetGridRows(gridSize) - 1.0;

    const tourGroupId = `tg_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    rsRestaurantSim.tourGroups[tourGroupId] = {
        id: tourGroupId,
        total: groupSize,
        completed: 0,
        failed: false,
        dishName: groupDish.name
    };

    const chosenSeats = freeSeats.slice(0, groupSize);
    chosenSeats.forEach((seat, idx) => {
        const guestId = rsRestaurantSim.nextEntityId++;
        rsRestaurantSim.seatRegistry.set(seat.seatKey, {
            state: 'occupied',
            guestId,
            dishIcon: '',
            dishSprite: ''
        });
        const path = rsFindAStarPath(doorGx, doorGy, seat.chairGx, seat.chairGy, blocked, gridSize);
        const prof = rsPickWeightedCustomerProfile(ctx.stageInfo.current.stage);
        rsRestaurantSim.guests.push({
            id: guestId,
            profile: prof,
            tourGroupId,
            state: 'entering',
            gx: Math.max(0.5, doorGx - idx * 0.25),
            gy: doorGy,
            path,
            seat,
            timer: 0,
            patience: Math.max(24, prof.patienceBase + 4),
            dish: groupDish,
            unitPrice: sellPrice,
            impulseBonus: 0,
            walkCells: path.length,
            emotion: '🚩'
        });
    });

    if (typeof showFarmToast === 'function') {
        showFarmToast(
            `🚩 尖峰團客／家族聚餐（${groupSize} 人）入店！`,
            `全員同點「${groupDish.name}」，全數順利出餐可獲得大額紅包小費 +$${45 + groupSize * 10}！`
        );
    }
    return true;
}

function rsSpawnRoamingMascot(ctx) {
    const gridSize = rsGetGridSize(ctx);
    const gridRows = rsGetGridRows(gridSize);
    const isCat = Math.random() < 0.55;
    const startGx = 1.2 + Math.random() * (gridSize - 2.4);
    const startGy = RS_DINING_START_ROW + 0.5 + Math.random() * Math.max(1, gridRows - RS_DINING_START_ROW - 1.2);
    rsRestaurantSim.mascotPet = {
        type: isCat ? 'cat' : 'tanuki',
        name: isCat ? '招財三花貓' : '神社狸貓店長',
        emoji: isCat ? '🐈' : '🦝',
        gx: startGx,
        gy: startGy,
        targetGx: startGx,
        targetGy: startGy,
        timer: 20
    };
}

function rsPetRoamingMascot() {
    const pet = rsRestaurantSim.mascotPet;
    if (!pet) return;
    const roll = Math.random();
    if (roll < 0.36) {
        const bonus = 15 + Math.floor(Math.random() * 21);
        rsRestaurantSim.pendingTipsCoins += bonus;
        rsRestaurantSim.dailyStats.revenue += bonus;
        rsAddPopup(pet.gx, pet.gy, `🧧 招財紅包 +$${bonus}`, '#D97706');
        if (typeof showFarmToast === 'function') {
            showFarmToast(`🐾 撫摸了${pet.name}！`, `獲得神社招財小紅包 +$${bonus}（已存入收銀台）！`);
        }
    } else if (roll < 0.70) {
        rsRestaurantSim.cleanliness = 100;
        rsAddPopup(pet.gx, pet.gy, '✨ 全店整潔度 100%', '#5F8568');
        if (typeof showFarmToast === 'function') {
            showFarmToast(`🐾 ${pet.name}施展淨化魔法！`, '瞬間恢復全店整潔度至 100%！');
        }
    } else {
        const allStaff = [...rsRestaurantSim.chefs, ...rsRestaurantSim.waiters];
        const target = allStaff.sort((a, b) => a.energy - b.energy)[0] || rsRestaurantSim.chef;
        target.energy = Math.min(100, Math.round(target.energy + 15));
        target.exhausted = false;
        target.statusBubble = '🐾 治癒體力 +15%';
        rsRestaurantSim.chef.energy = rsRestaurantSim.chefs[0].energy;
        rsRestaurantSim.waiter.energy = rsRestaurantSim.waiters[0].energy;
        rsAddPopup(pet.gx, pet.gy, `⚡ ${target.name}體力 +15%`, '#2563EB');
        if (typeof showFarmToast === 'function') {
            showFarmToast(`🐾 ${pet.name}療癒了員工！`, `幫「${target.name}」回復 15% 體力！`);
        }
    }
    rsRestaurantSim.mascotPet = null;
    rsScheduleAutoSave(false);
}

function rsToggleVisitInteractMenu() {
    if (rsIsTopOneShowcaseOwner(farmState.viewingOwnerId) || farmState.viewingPureShowcase) {
        showFarmToast('👑 全服第 1 名僅供純參觀', '可以自由欣賞店面裝潢與擺設，但無法對第 1 名進行任何互動操作喔！');
        return;
    }
    rsRestaurantSim.visitInteractMenuOpen = !rsRestaurantSim.visitInteractMenuOpen;
    if (!rsRestaurantSim.visitInteractMenuOpen) {
        rsRestaurantSim.visitBuyMealOpen = false;
    rsRestaurantSim.visitInteractMenuOpen = false;
    }
    renderRestaurantStreetsMainStage();
}
window.rsToggleVisitInteractMenu = rsToggleVisitInteractMenu;

function rsToggleVisitBuyMeal() {
    if (rsIsTopOneShowcaseOwner(farmState.viewingOwnerId) || farmState.viewingPureShowcase) {
        showFarmToast('👑 全服第 1 名僅供純參觀', '可以自由欣賞店面裝潢與擺設，但無法對第 1 名進行任何互動操作喔！');
        return;
    }
    rsRestaurantSim.visitInteractMenuOpen = true;
    rsRestaurantSim.visitBuyMealOpen = !rsRestaurantSim.visitBuyMealOpen;
    renderRestaurantStreetsMainStage();
}


const RS_PRANK_SQUATTER_LINES = [
    '老闆不來聊天我就不走 ☕',
    '這張椅子被我包場啦～快理我！',
    '聽說店長很可愛，我賴著不走囉 💖',
    '不來找我聊天，我就在這一直喝茶 🍵'
];

function rsGetActivePrankSquatter(ctx) {
    const cafe = ctx && ctx.cafe ? ctx.cafe : null;
    const sq = cafe && cafe.prankSquatter && typeof cafe.prankSquatter === 'object' ? cafe.prankSquatter : null;
    if (!sq || !sq.senderId) return null;
    if (Number(sq.expiresAt || 0) > 0 && Date.now() > Number(sq.expiresAt)) return null;
    return sq;
}

function rsGetPrankSquatterSeat(ctx) {
    const sq = rsGetActivePrankSquatter(ctx);
    if (!sq) return null;
    const seats = rsBuildSeatCatalog(ctx);
    if (!seats || seats.length === 0) return null;
    const seedStr = String(sq.senderId || '0');
    let h = 0;
    for (let i = 0; i < seedStr.length; i++) {
        h = (h * 31 + seedStr.charCodeAt(i)) >>> 0;
    }
    return seats[h % seats.length];
}


function rsLocalTestResetPrankCooldown() {
    try {
        const toRemove = [];
        for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (k && k.startsWith('yuelao_prank_squatter_')) {
                toRemove.push(k);
            }
        }
        toRemove.forEach(k => localStorage.removeItem(k));
        showFarmToast('🔄 已重置賴著不走 CD', `已清除 ${toRemove.length} 筆本地冷卻紀錄，現在可以馬上再次派分身賴店！`);
    } catch (e) {}
}
window.rsLocalTestResetPrankCooldown = rsLocalTestResetPrankCooldown;

async function rsSendPrankSquatterToFriend() {
    if (farmState.isReadOnlyGuest || !farmState.myFarm || !farmState.viewingFarm) return;
    if (rsIsTopOneShowcaseOwner(farmState.viewingOwnerId) || farmState.viewingPureShowcase) {
        showFarmToast('👑 全服第 1 名僅供純參觀', '可以自由欣賞店面裝潢與擺設，但無法對第 1 名進行任何互動操作喔！');
        return;
    }
    const hostId = String(farmState.viewingOwnerId || '').trim();
    const myPid = String(farmState.playerId || '').trim();
    if (!hostId || !myPid || hostId === myPid) return;

    const cooldownKey = `yuelao_prank_squatter_${myPid}_${hostId}`;
    const isLocalTest = (typeof rsIsLocalTestEnv === 'function' && rsIsLocalTestEnv());
    const lastSentAt = Number(localStorage.getItem(cooldownKey) || 0);
    const cooldownMs = 2 * 60 * 60 * 1000;
    if (!isLocalTest && lastSentAt > 0 && (Date.now() - lastSentAt) < cooldownMs) {
        const remMin = Math.max(1, Math.ceil((cooldownMs - (Date.now() - lastSentAt)) / 60000));
        showFarmToast('🛋️ 分身還在賴店冷卻中', `再等約 ${remMin} 分鐘就能再次派分身去對方店裡賴著不走囉！`);
        return;
    }

    const nowTs = Date.now();
    const isCoopTarget = hostId.startsWith('coop__');
    const coopRoomId = isCoopTarget ? hostId.slice('coop__'.length) : '';
    const latestHostRaw = (typeof fbGet === 'function')
        ? await fbGet(isCoopTarget ? `${RS_COOP_NODE}/${coopRoomId}` : `${FARM_ROOT_NODE}/${hostId}`).catch(() => null)
        : null;
    const hostDoc = (latestHostRaw && typeof latestHostRaw === 'object')
        ? (isCoopTarget ? { ...farmState.viewingFarm, streetsCafe: latestHostRaw } : latestHostRaw)
        : farmState.viewingFarm;
    const rawHostCafe = (hostDoc.streetsCafe && typeof hostDoc.streetsCafe === 'object') ? { ...hostDoc.streetsCafe } : {};
    if (!rawHostCafe.prankSquatter && hostDoc.prankSquatter && typeof hostDoc.prankSquatter === 'object') {
        rawHostCafe.prankSquatter = hostDoc.prankSquatter;
    }
    const hostCafe = rsNormalizeCafeDoc(rawHostCafe, false);

    if (hostCafe.prankSquatter && Number(hostCafe.prankSquatter.expiresAt || 0) > nowTs) {
        showFarmToast('🛋️ 座位已經有人在賴店啦', `${hostCafe.prankSquatter.senderName} 的分身目前正賴在店裡，等店長安撫後再來！`);
        return;
    }

    const myName = String(farmState.nickname || '神秘好友').trim().slice(0, 16) || '神秘好友';
    const spriteChoice = 'prank_squatter.png';
    const lineChoice = RS_PRANK_SQUATTER_LINES[Math.floor(Math.random() * RS_PRANK_SQUATTER_LINES.length)];
    const prankObj = {
        senderId: myPid,
        senderName: myName,
        sprite: spriteChoice,
        line: lineChoice,
        placedAt: nowTs,
        expiresAt: nowTs + 6 * 3600 * 1000
    };

    const timeStr = new Date(nowTs).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' });
    const prevLogs = Array.isArray(hostDoc.logs) ? hostDoc.logs.slice(0, 19) : [];
    const nextLogs = [{
        text: `🛋️ ${myName} 的 Q 版分身跑進你的茶屋賴著不走：「${lineChoice}」（點擊分身安撫可獲雙倍小費！）`,
        time: timeStr,
        ts: nowTs
    }, ...prevLogs];

    hostDoc.prankSquatter = prankObj;
    hostDoc.streetsCafe = {
        ...hostCafe,
        prankSquatter: prankObj,
        updatedAt: nowTs
    };
    hostDoc.logs = nextLogs;
    farmState.viewingFarm = hostDoc;
    localStorage.setItem(cooldownKey, String(nowTs));

    renderRestaurantStreetsMainStage();
    showRsFloatingNotice(`🛋️ 已派出 Q 版分身賴在 ${hostDoc.ownerName || '對方'} 店裡啦！`, 'gold');

    if (typeof fbPatch === 'function') {
        if (isCoopTarget && coopRoomId) {
            await fbPatch(`${RS_COOP_NODE}/${coopRoomId}`, {
                prankSquatter: prankObj,
                updatedAt: nowTs
            }).catch(() => {});
        } else {
            await fbPatch(`${FARM_ROOT_NODE}/${hostId}`, {
                prankSquatter: prankObj,
                'streetsCafe/prankSquatter': prankObj,
                'streetsCafe/updatedAt': nowTs,
                logs: nextLogs,
                updatedAt: nowTs
            }).catch(() => {});
        }
    }
}

async function rsResolvePrankSquatter() {
    const ctx = rsGetActiveContext();
    const sq = rsGetActivePrankSquatter(ctx);
    if (!sq) return;

    if (!ctx.canEdit || ctx.mode === 'visit') {
        showFarmToast(`🛋️ ${sq.senderName} 正在賴著不走`, `「${sq.line}」——等店長本人點擊摸頭安撫後就會留下雙倍小費離開！`);
        return;
    }

    const seat = rsGetPrankSquatterSeat(ctx);
    const tipBonus = 25;
    const popGain = 2;
    rsRestaurantSim.pendingTipsCoins = Math.floor(Number(rsRestaurantSim.pendingTipsCoins || 0)) + tipBonus;
    const tipsSpan = document.getElementById('rsCounterTipsValue');
    if (tipsSpan) tipsSpan.textContent = String(rsRestaurantSim.pendingTipsCoins);

    if (seat) {
        rsAddPopup(seat.chairGx, seat.chairGy, `💖 安撫 ${sq.senderName} 雙倍小費 +$${tipBonus}!`, '#D97706');
    }
    showRsFloatingNotice(`💖 已摸頭安撫「${sq.senderName}」，收銀台小費 +$${tipBonus}、口碑 +${popGain}！`, 'gold');

    if (farmState.myFarm) {
        farmState.myFarm.prankSquatter = null;
    }
    const nextCafe = {
        ...ctx.cafe,
        popularity: Math.max(100, Math.floor(Number(ctx.cafe.popularity || 100))) + popGain,
        prankSquatter: null
    };
    await rsPersistState(nextCafe, null, null, false, true);
    if (typeof fbPatch === 'function') {
        if (ctx.mode === 'coop' && ctx.roomId) {
            await fbPatch(`${RS_COOP_NODE}/${ctx.roomId}`, { prankSquatter: null }).catch(() => {});
        } else if (farmState.playerId) {
            await fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
                prankSquatter: null,
                'streetsCafe/prankSquatter': null
            }).catch(() => {});
        }
    }
}

async function rsLikeVisitedFriend() {
    if (farmState.isReadOnlyGuest || !farmState.myFarm || !farmState.viewingFarm) return;
    if (rsIsTopOneShowcaseOwner(farmState.viewingOwnerId) || farmState.viewingPureShowcase) {
        showFarmToast('👑 全服第 1 名僅供純參觀', '可以自由欣賞店面裝潢與擺設，但無法對第 1 名進行任何互動操作喔！');
        return;
    }
    const hostId = String(farmState.viewingOwnerId || '').trim();
    if (!hostId || hostId === String(farmState.playerId || '').trim()) return;

    const todayKey = new Date().toISOString().slice(0, 10);
    const localKey = `yuelao_streets_like_${farmState.playerId}_${hostId}_${todayKey}`;
    if (localStorage.getItem(localKey) === '1') {
        showFarmToast('👍 今日已幫對方按過讚囉', '每天可以幫同一位好友／陌生人門店按讚衝人氣 1 次！');
        return;
    }

    const nowTs = Date.now();
    const latestHostRaw = await fbGet(`${FARM_ROOT_NODE}/${hostId}`);
    const hostDoc = (latestHostRaw && typeof latestHostRaw === 'object') ? latestHostRaw : farmState.viewingFarm;
    const hostCafe = rsNormalizeCafeDoc(hostDoc.streetsCafe, false);
    const popGain = 15;
    const nextPop = Math.max(0, Number(hostCafe.popularity || 100)) + popGain;
    const nextLikes = Math.max(0, Number(hostCafe.likesCount || 0)) + 1;
    const timeStr = new Date(nowTs).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' });

    hostDoc.streetsCafe = {
        ...hostCafe,
        popularity: nextPop,
        likesCount: nextLikes,
        updatedAt: nowTs
    };
    farmState.viewingFarm = hostDoc;
    localStorage.setItem(localKey, '1');

    renderRestaurantStreetsMainStage();

    const prevLogs = Array.isArray(hostDoc.logs) ? hostDoc.logs.slice(0, 19) : [];
    await fbPatch(`${FARM_ROOT_NODE}/${hostId}`, {
        'streetsCafe/popularity': nextPop,
        'streetsCafe/likesCount': nextLikes,
        'streetsCafe/updatedAt': nowTs,
        logs: [{ text: `👍 ${farmState.nickname} 幫你的門店按讚推薦，人氣 +${popGain}！`, time: timeStr, ts: nowTs }, ...prevLogs],
        updatedAt: nowTs
    });

    showFarmToast('👍 按讚衝人氣成功！', `已幫對方門店人氣 +${popGain}（目前人氣 ${nextPop}）！`);
}

async function rsBuyStaffMealForFriend(mealId) {
    return rsRunWithActionLock('buy_friend_meal', async () => {
    if (farmState.isReadOnlyGuest || !farmState.myFarm || !farmState.viewingFarm) return;
    if (rsIsTopOneShowcaseOwner(farmState.viewingOwnerId) || farmState.viewingPureShowcase) {
        showFarmToast('👑 全服第 1 名僅供純參觀', '可以自由欣賞店面裝潢與擺設，但無法對第 1 名進行任何互動操作喔！');
        return;
    }
    const hostId = String(farmState.viewingOwnerId || '').trim();
    if (!hostId || hostId === String(farmState.playerId || '').trim()) return;

    const meal = RS_STAFF_MEALS.find(m => m.id === mealId) || RS_STAFF_MEALS[0];
    // 幫別人買食物價錢是 2 倍
    const doublePrice = meal.price * 2;
    const myCafe = rsNormalizeCafeDoc(farmState.myFarm.streetsCafe, true);
    const myCoins = Math.max(0, Number(myCafe.coins ?? farmState.myFarm.coins ?? 0));
    if (myCoins < doublePrice) {
        showFarmToast('💵 茶屋資金不足', `幫對方購買「${meal.name}」需花費 2 倍價格 $${doublePrice}！${rsGetInsufficientFundsHint()}`);
        return;
    }

    const nowTs = Date.now();
    const latestHostRaw = await fbGet(`${FARM_ROOT_NODE}/${hostId}`);
    const hostDoc = (latestHostRaw && typeof latestHostRaw === 'object') ? latestHostRaw : farmState.viewingFarm;
    const hostCafe = rsNormalizeCafeDoc(hostDoc.streetsCafe, false);

    const hostSimState = (hostCafe.simState && typeof hostCafe.simState === 'object') ? hostCafe.simState : {};
    const cloudChefE = Math.max(0, Math.min(100, Math.round(Number(
        (Array.isArray(hostSimState.chefsEnergy) && typeof hostSimState.chefsEnergy[0] === 'number')
            ? hostSimState.chefsEnergy[0]
            : (hostCafe.chefEnergy ?? 100)
    ))));
    const cloudWaiterE = Math.max(0, Math.min(100, Math.round(Number(
        (Array.isArray(hostSimState.waitersEnergy) && typeof hostSimState.waitersEnergy[0] === 'number')
            ? hostSimState.waitersEnergy[0]
            : (hostCafe.waiterEnergy ?? 100)
    ))));
    const simChefE = Math.max(0, Math.min(100, Math.round(Number(rsRestaurantSim.chef.energy ?? cloudChefE))));
    const simWaiterE = Math.max(0, Math.min(100, Math.round(Number(rsRestaurantSim.waiter.energy ?? cloudWaiterE))));
    const curChefE = Math.max(cloudChefE, simChefE);
    const curWaiterE = Math.max(cloudWaiterE, simWaiterE);

    const target = meal.target || 'all';
    const nextChefE = (target === 'all' || target === 'chef') ? Math.min(100, curChefE + meal.restoreAmount) : curChefE;
    const nextWaiterE = (target === 'all' || target === 'waiter') ? Math.min(100, curWaiterE + meal.restoreAmount) : curWaiterE;
    const nextChefsEnergyArr = [nextChefE, nextChefE, nextChefE];
    const nextWaitersEnergyArr = [nextWaiterE, nextWaiterE, nextWaiterE];
    const nextHostSimState = {
        ...hostSimState,
        chefsEnergy: nextChefsEnergyArr,
        waitersEnergy: nextWaitersEnergyArr,
        savedAtMs: nowTs
    };
    const timeStr = new Date(nowTs).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' });

    // 扣除自己的金幣（2倍價錢），完整保留自家原本的 simState（庫存與體力），絕不混入對方的模擬狀態
    const remainCoins = myCoins - doublePrice;
    myCafe.coins = remainCoins;
    myCafe.updatedAt = nowTs;
    farmState.myFarm.streetsCafe = myCafe;
    farmState.myFarm.coins = remainCoins;
    rsSaveLocalSnapshot(myCafe, true);

    // 同步更新對方角色體力（包含外層 chefEnergy/waiterEnergy 與內層 simState.chefsEnergy/waitersEnergy）
    hostDoc.streetsCafe = {
        ...hostCafe,
        stamina: nextWaiterE,
        chefEnergy: nextChefE,
        waiterEnergy: nextWaiterE,
        simState: nextHostSimState,
        updatedAt: nowTs
    };
    farmState.viewingFarm = hostDoc;

    rsRestaurantSim.chefs.forEach(c => {
        c.energy = nextChefE;
        c.exhausted = nextChefE <= 0;
        if (target === 'all' || target === 'chef') c.statusBubble = `😋 收到${meal.name}！`;
    });
    rsRestaurantSim.waiters.forEach(w => {
        w.energy = nextWaiterE;
        w.exhausted = nextWaiterE <= 0;
        if (target === 'all' || target === 'waiter') w.statusBubble = `😋 收到${meal.name}！`;
    });
    rsRestaurantSim.chef.energy = nextChefE;
    rsRestaurantSim.waiter.energy = nextWaiterE;
    rsRestaurantSim.chef.exhausted = nextChefE <= 0;
    rsRestaurantSim.waiter.exhausted = nextWaiterE <= 0;

    renderRestaurantStreetsMainStage();

    const prevLogs = Array.isArray(hostDoc.logs) ? hostDoc.logs.slice(0, 19) : [];
    await Promise.all([
        fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
            coins: remainCoins,
            'streetsCafe/coins': remainCoins,
            'streetsCafe/updatedAt': nowTs,
            updatedAt: nowTs
        }),
        fbPatch(`${FARM_ROOT_NODE}/${hostId}`, {
            'streetsCafe/stamina': nextWaiterE,
            'streetsCafe/chefEnergy': nextChefE,
            'streetsCafe/waiterEnergy': nextWaiterE,
            'streetsCafe/simState/chefsEnergy': nextChefsEnergyArr,
            'streetsCafe/simState/waitersEnergy': nextWaitersEnergyArr,
            'streetsCafe/simState/savedAtMs': nowTs,
            'streetsCafe/friendGiftEnergyAt': nowTs,
            'streetsCafe/updatedAt': nowTs,
            logs: [{ text: `🍱 ${farmState.nickname} 花費 $${doublePrice} 請你的員工吃了「${meal.name}」！`, time: timeStr, ts: nowTs }, ...prevLogs],
            updatedAt: nowTs
        })
    ]);

    showFarmToast(
        `🍱 已請對方員工吃「${meal.name}」（-$${doublePrice}）！`,
        `幫別人買食物為 2 倍價錢；對方廚師體力 ${nextChefE}%、接待體力 ${nextWaiterE}%！`
    );
});
}

async function rsFeedVisitedFriend() {
    if (farmState.isReadOnlyGuest || !farmState.myFarm || !farmState.viewingFarm) return;
    if (rsIsTopOneShowcaseOwner(farmState.viewingOwnerId) || farmState.viewingPureShowcase) {
        showFarmToast('👑 全服第 1 名僅供純參觀', '可以自由欣賞店面裝潢與擺設，但無法對第 1 名進行任何互動操作喔！');
        return;
    }
    const hostId = String(farmState.viewingOwnerId || '').trim();
    if (!hostId || hostId === String(farmState.playerId || '').trim()) return;

    const todayKey = new Date().toISOString().slice(0, 10);
    const localKey = `yuelao_streets_feed_${farmState.playerId}_${hostId}_${todayKey}`;
    if (localStorage.getItem(localKey) === '1') {
        showFarmToast('⚡ 今日已幫對方加過體力囉', '每天可以去同一位好友／陌生人的門店加體力 1 次！');
        return;
    }

    const nowTs = Date.now();
    const latestHostRaw = await fbGet(`${FARM_ROOT_NODE}/${hostId}`);
    const hostDoc = (latestHostRaw && typeof latestHostRaw === 'object') ? latestHostRaw : farmState.viewingFarm;
    const hostCafe = rsNormalizeCafeDoc(hostDoc.streetsCafe, false);
    const hostSimState = (hostCafe.simState && typeof hostCafe.simState === 'object') ? hostCafe.simState : {};
    const cloudChefE = Math.max(0, Math.min(100, Math.round(Number(
        (Array.isArray(hostSimState.chefsEnergy) && typeof hostSimState.chefsEnergy[0] === 'number')
            ? hostSimState.chefsEnergy[0]
            : (hostCafe.chefEnergy ?? 100)
    ))));
    const cloudWaiterE = Math.max(0, Math.min(100, Math.round(Number(
        (Array.isArray(hostSimState.waitersEnergy) && typeof hostSimState.waitersEnergy[0] === 'number')
            ? hostSimState.waitersEnergy[0]
            : (hostCafe.waiterEnergy ?? 100)
    ))));
    const curChefE = Math.max(cloudChefE, Math.round(Number(rsRestaurantSim.chef.energy ?? cloudChefE)));
    const curWaiterE = Math.max(cloudWaiterE, Math.round(Number(rsRestaurantSim.waiter.energy ?? cloudWaiterE)));
    const nextChefE = Math.min(100, curChefE + 50);
    const nextWaiterE = Math.min(100, curWaiterE + 50);
    const nextChefsEnergyArr = [nextChefE, nextChefE, nextChefE];
    const nextWaitersEnergyArr = [nextWaiterE, nextWaiterE, nextWaiterE];
    const nextHostSimState = {
        ...hostSimState,
        chefsEnergy: nextChefsEnergyArr,
        waitersEnergy: nextWaitersEnergyArr,
        savedAtMs: nowTs
    };
    const timeStr = new Date(nowTs).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' });

    hostDoc.streetsCafe = {
        ...hostCafe,
        stamina: nextWaiterE,
        chefEnergy: nextChefE,
        waiterEnergy: nextWaiterE,
        simState: nextHostSimState,
        updatedAt: nowTs
    };
    farmState.viewingFarm = hostDoc;
    localStorage.setItem(localKey, '1');

    // 同步更新畫面上正在運作的角色體力與氣泡
    rsRestaurantSim.chefs.forEach(c => {
        c.energy = nextChefE;
        c.exhausted = nextChefE <= 0;
        c.statusBubble = '⚡ 體力 +50%！';
    });
    rsRestaurantSim.waiters.forEach(w => {
        w.energy = nextWaiterE;
        w.exhausted = nextWaiterE <= 0;
        w.statusBubble = '⚡ 體力 +50%！';
    });
    rsRestaurantSim.chef.energy = nextChefE;
    rsRestaurantSim.waiter.energy = nextWaiterE;
    rsRestaurantSim.chef.exhausted = nextChefE <= 0;
    rsRestaurantSim.waiter.exhausted = nextWaiterE <= 0;

    renderRestaurantStreetsMainStage();

    const prevLogs = Array.isArray(hostDoc.logs) ? hostDoc.logs.slice(0, 19) : [];
    await fbPatch(`${FARM_ROOT_NODE}/${hostId}`, {
        'streetsCafe/stamina': nextWaiterE,
        'streetsCafe/chefEnergy': nextChefE,
        'streetsCafe/waiterEnergy': nextWaiterE,
        'streetsCafe/simState/chefsEnergy': nextChefsEnergyArr,
        'streetsCafe/simState/waitersEnergy': nextWaitersEnergyArr,
        'streetsCafe/simState/savedAtMs': nowTs,
        'streetsCafe/friendGiftEnergyAt': nowTs,
        'streetsCafe/updatedAt': nowTs,
        logs: [{ text: `⚡ ${farmState.nickname} 來你的門店幫忙補充體力，全員體力 +50%！`, time: timeStr, ts: nowTs }, ...prevLogs],
        updatedAt: nowTs
    });

    showFarmToast('⚡ 幫對方加體力成功（+50%）！', `對方廚師體力 ${curChefE}%→${nextChefE}%、接待體力 ${curWaiterE}%→${nextWaiterE}%（無額外經驗值）。`);
}

function rsVisitFriendRestaurant(friendId) {
    const idStr = String(friendId || '').trim();
    if (!idStr) return;
    if (idStr.startsWith('coop__')) {
        rsVisitAnyPlayerRestaurant(idStr, '', true);
        return;
    }
    if (typeof switchToFriendFarm !== 'function') return;
    switchToFriendFarm(idStr);
}

function rsToggleDrawer(drawerName) {
    rsCoopFriendPickerOpen = false;
    const nextDrawer = (rsActiveDrawer === drawerName) ? 'none' : drawerName;
    if (nextDrawer === 'menu') {
        rsDraftPriceMultiplier = { ...rsRestaurantSim.priceMultiplier };
    } else if (rsActiveDrawer === 'menu') {
        rsDraftPriceMultiplier = {};
    }
    rsActiveDrawer = nextDrawer;
    renderRestaurantStreetsMainStage();
}

function rsCancelDirectPlaceMode() {
    rsSelectedPlaceEquipId = '';
    rsSelectedPlacedUid = ''; _rsConfirmRemoveUid = '';
    rsMovingPlacedUid = '';
    renderRestaurantStreetsMainStage();
}

function rsSelectPlaceEquip(equipId) {
    openRsBuyPlaceEquipModal(equipId);
}



let rsShowClassicGarden = false;
function toggleRestaurantStreetsMainView(forceMode = null) {
    const rsStage = document.getElementById('restaurantStreetsMainStage');
    if (forceMode === 'garden' || (!rsStage && forceMode !== 'restaurant')) {
        rsNavigateWithPlayerSession('index.html');
        return;
    }
    rsShowClassicGarden = false;
    const stageWrap = document.querySelector('.shrine-garden-stage');
    const btnLabel = document.getElementById('rsSwitchViewLabel');
    if (stageWrap) stageWrap.classList.add('rs-mode-active');
    if (rsStage) rsStage.classList.remove('hidden');
    if (btnLabel) btnLabel.textContent = '御花園';
    renderRestaurantStreetsMainStage();
}

function openCozyHouseModal() {
    toggleRestaurantStreetsMainView('restaurant');
}

(function hookRestaurantStreetsIntoFarmUI() {
    const origRender = window.renderAllFarmUI;
    window.renderAllFarmUI = function () {
        if (typeof origRender === 'function') {
            origRender.apply(this, arguments);
        }
        const mainSec = document.getElementById('farmMainSection');
        if (mainSec && !mainSec.classList.contains('hidden')) {
            toggleRestaurantStreetsMainView(rsShowClassicGarden ? 'garden' : 'restaurant');
        }
    };
})();

window.toggleRestaurantStreetsMainView = toggleRestaurantStreetsMainView;
window.openCozyHouseModal = openCozyHouseModal;
window.renderRestaurantStreetsMainStage = renderRestaurantStreetsMainStage;
window.rsOnGridTileClick = rsOnGridTileClick;
window.rsOnTilePointerUp = rsOnTilePointerUp;
window.rsStartEquipLongPress = rsStartEquipLongPress;
window.openRsMoveEquipModal = openRsMoveEquipModal;
window.openRsBuyPlaceEquipModal = openRsBuyPlaceEquipModal;
window.closeRsMoveEquipModal = closeRsMoveEquipModal;
window.selectRsMoveTargetCell = selectRsMoveTargetCell;
window.confirmSaveRsMoveEquipModal = confirmSaveRsMoveEquipModal;
window.rsCancelEquipLongPress = rsCancelEquipLongPress;
window.rsClearSelectedEquip = rsClearSelectedEquip;
window.rsRemoveSelectedEquip = rsRemoveSelectedEquip;
window.rsStoreSelectedEquip = rsStoreSelectedEquip;
window.rsStoreAllEquipsToWarehouse = rsStoreAllEquipsToWarehouse;
window.rsPromptStoreAllEquips = rsPromptStoreAllEquips;
window.rsCancelStoreAllEquips = rsCancelStoreAllEquips;
window.openRsPlaceStoredEquipModal = openRsPlaceStoredEquipModal;
window.rsUpgradeSelectedEquip = rsUpgradeSelectedEquip;
window.rsSelectPlacedEquipByUid = rsSelectPlacedEquipByUid;
window.rsUpgradeEquipByUid = rsUpgradeEquipByUid;

window.rsBatchUpgradePanelOpen = false;
function rsToggleBatchUpgradePanel() {
    window.rsBatchUpgradePanelOpen = !window.rsBatchUpgradePanelOpen;
    renderRestaurantStreetsMainStage();
}
window.rsToggleBatchUpgradePanel = rsToggleBatchUpgradePanel;

async function rsBatchUpgradePlacedEquips(targetLevel) {
    return rsRunWithActionLock('batch_equip_upgrade', async () => {
        const ctx = rsGetActiveContext();
        if (!ctx || !ctx.canEdit) return;
        const targetLv = Math.max(2, Math.min(5, Math.floor(Number(targetLevel || 2))));
        const cafe = { ...ctx.cafe, layoutItems: [...(ctx.cafe.layoutItems || [])] };
        const upgradePlan = [];
        let totalCost = 0;

        for (let i = 0; i < cafe.layoutItems.length; i++) {
            const it = cafe.layoutItems[i];
            if (!it) continue;
            const meta = RS_EQUIP_MAP[it.id];
            if (!meta) continue;
            let curLv = Math.max(1, Math.min(5, Math.floor(Number(it.level || 1))));
            if (curLv >= targetLv) continue;
            let itemCost = 0;
            while (curLv < targetLv) {
                const b = rsGetEquipLevelBonus(meta, curLv);
                itemCost += Number(b.upgradeCost || 0);
                curLv++;
            }
            upgradePlan.push({ idx: i, fromLv: Math.floor(Number(it.level || 1)), itemCost });
            totalCost += itemCost;
        }

        if (upgradePlan.length === 0) {
            showFarmToast('✨ 無可升級設備', `目前所有已擺放設備都已經達到 Lv.${targetLv} 或以上囉！`);
            return;
        }

        const myCoins = Math.max(0, Number(ctx.coins || 0));
        if (myCoins < totalCost) {
            showFarmToast(
                '💵 茶屋資金不足',
                `一鍵將 ${upgradePlan.length} 件設備升至 Lv.${targetLv} 需要 $${totalCost.toLocaleString()}（目前持有 $${myCoins.toLocaleString()}）！${rsGetInsufficientFundsHint()}`
            );
            return;
        }

        let popAdd = 0;
        upgradePlan.forEach(p => {
            const orig = cafe.layoutItems[p.idx];
            cafe.layoutItems[p.idx] = { ...orig, level: targetLv };
            popAdd += Math.max(0, targetLv - p.fromLv) * 2;
        });
        cafe.popularity = Number(cafe.popularity || 0) + popAdd;
        window.rsBatchUpgradePanelOpen = false;
        await rsPersistState(cafe, myCoins - totalCost, null, false, true);
        showFarmToast(
            `⚡ 已一鍵升級 ${upgradePlan.length} 件設備至 Lv.${targetLv}！`,
            `共花費 $${totalCost.toLocaleString()}，人氣 +${popAdd}（已同步雲端保存）`
        );
    });
}
window.rsBatchUpgradePlacedEquips = rsBatchUpgradePlacedEquips;

window.rsBatchStaffUpgradePanelOpen = false;
function rsToggleBatchStaffUpgradePanel() {
    window.rsBatchStaffUpgradePanelOpen = !window.rsBatchStaffUpgradePanelOpen;
    renderRestaurantStreetsMainStage();
}
window.rsToggleBatchStaffUpgradePanel = rsToggleBatchStaffUpgradePanel;

async function rsBatchUpgradeStaffAbility(targetLevel) {
    return rsRunWithActionLock('batch_staff_upgrade', async () => {
        const ctx = rsGetActiveContext();
        if (!ctx || !ctx.canEdit) return;
        const targetLv = Math.max(2, Math.min(10, Math.floor(Number(targetLevel || 2))));
        const curChefs = Math.max(1, Math.min(5, Number(ctx.cafe.unlockedChefs || 1)));
        const curWaiters = Math.max(1, Math.min(5, Number(ctx.cafe.unlockedWaiters || 1)));
        const curPets = Math.max(0, Math.min(5, Number(ctx.cafe.unlockedPets || 0)));

        const nextChefLevels = Array.isArray(ctx.cafe.chefLevels) ? [...ctx.cafe.chefLevels] : [1, 1, 1, 1, 1];
        const nextWaiterLevels = Array.isArray(ctx.cafe.waiterLevels) ? [...ctx.cafe.waiterLevels] : [1, 1, 1, 1, 1];
        const nextPetLevels = Array.isArray(ctx.cafe.petLevels) ? [...ctx.cafe.petLevels] : [1, 1, 1, 1, 1];
        while (nextChefLevels.length < 5) nextChefLevels.push(1);
        while (nextWaiterLevels.length < 5) nextWaiterLevels.push(1);
        while (nextPetLevels.length < 5) nextPetLevels.push(1);

        let totalCost = 0;
        let upgradeCount = 0;

        const planRole = (role, count, arr) => {
            for (let i = 0; i < count; i++) {
                let curLv = Math.max(1, Math.min(10, Math.floor(Number(arr[i] || 1))));
                if (curLv >= targetLv) continue;
                upgradeCount++;
                while (curLv < targetLv) {
                    const b = rsGetStaffAbilityBonus(role, curLv);
                    totalCost += Number(b.upgradeCost || 0);
                    curLv++;
                }
                arr[i] = targetLv;
            }
        };

        planRole('chef', curChefs, nextChefLevels);
        planRole('waiter', curWaiters, nextWaiterLevels);
        planRole('pet', curPets, nextPetLevels);

        if (upgradeCount === 0) {
            showFarmToast('✨ 無可升級員工', `目前所有已解鎖的主廚、接待與招財貓都已經達到 Lv.${targetLv} 或以上囉！`);
            return;
        }

        const myCoins = Math.max(0, Number(ctx.coins || 0));
        if (myCoins < totalCost) {
            showFarmToast(
                '💵 茶屋資金不足',
                `一鍵將 ${upgradeCount} 位員工／招財貓升至 Lv.${targetLv} 需要 $${totalCost.toLocaleString()}（目前持有 $${myCoins.toLocaleString()}）！${rsGetInsufficientFundsHint()}`
            );
            return;
        }

        const cafe = {
            ...ctx.cafe,
            chefLevels: nextChefLevels,
            waiterLevels: nextWaiterLevels,
            petLevels: nextPetLevels
        };
        if (ctx.mode === 'coop' && rsCachedCoopDoc) {
            rsCachedCoopDoc = {
                ...rsCachedCoopDoc,
                chefLevels: nextChefLevels,
                waiterLevels: nextWaiterLevels,
                petLevels: nextPetLevels
            };
        } else if (farmState && farmState.myFarm && farmState.myFarm.streetsCafe) {
            farmState.myFarm.streetsCafe = {
                ...farmState.myFarm.streetsCafe,
                chefLevels: nextChefLevels,
                waiterLevels: nextWaiterLevels,
                petLevels: nextPetLevels
            };
        }
        window.rsBatchStaffUpgradePanelOpen = false;
        await rsPersistState(cafe, myCoins - totalCost, null, false, true);
        showFarmToast(
            `⚡ 已一鍵升級 ${upgradeCount} 位員工／招財貓至 Lv.${targetLv}！`,
            `共花費 $${totalCost.toLocaleString()}（已同步雲端保存）`
        );
    });
}
window.rsBatchUpgradeStaffAbility = rsBatchUpgradeStaffAbility;


window.rsExpandGridSize = rsExpandGridSize;
window.rsSwitchAwningTheme = rsSwitchAwningTheme;
window.rsCookDish = rsCookDish;
window.rsQuickCookCurrentDish = rsQuickCookCurrentDish;
window.rsEatStaffMeal = rsEatStaffMeal;
window.rsBuyStaffMeal = rsBuyStaffMeal;
window.rsUseStaffMeal = rsUseStaffMeal;
window.rsUnlockStaffSlot = rsUnlockStaffSlot;
window.rsFeedVisitedFriend = rsFeedVisitedFriend;
window.rsVisitFriendRestaurant = rsVisitFriendRestaurant;
window.rsToggleDrawer = rsToggleDrawer;
window.rsToggleShopCatalog = rsToggleShopCatalog;
window.rsSelectPlaceEquip = rsSelectPlaceEquip;
window.rsSwitchMode = rsSwitchMode;
window.rsSelectCoopPartner = rsSelectCoopPartner;
window.rsShiftFriendPage = rsShiftFriendPage;
window.rsCollectCounterTips = rsCollectCounterTips;
window.rsCleanDirtySeat = rsCleanDirtySeat;
window.rsCleanAllDirtyTables = rsCleanAllDirtyTables;
window.rsCyclePopupNoticeMode = rsCyclePopupNoticeMode;
window.rsSendPrankSquatterToFriend = rsSendPrankSquatterToFriend;
window.rsResolvePrankSquatter = rsResolvePrankSquatter;
window.rsOnGuestClick = rsOnGuestClick;
window.rsZoomStep = rsZoomStep;

// ==================== 🏪 核心經營互動控制函式 ====================

function rsTogglePauseSim() {
    rsRestaurantSim.paused = false;
    renderRestaurantStreetsMainStage();
}

function rsCycleSimSpeed() {
    rsRestaurantSim.simSpeed = rsRestaurantSim.simSpeed === 1 ? 2 : 1;
    renderRestaurantStreetsMainStage();
}

function rsAdjustItemMargin(dishId, dollarDelta) {
    const ctx = rsGetActiveContext();
    const dish = RS_DISH_RECIPES.find(r => r.id === dishId);
    if (!dish) return;
    const { cost, minSell, maxSell, lvBonus } = rsGetDishPriceBounds(ctx, dish);
    const baseMult = (rsDraftPriceMultiplier && typeof rsDraftPriceMultiplier[dishId] === 'number')
        ? rsDraftPriceMultiplier[dishId]
        : Number(rsRestaurantSim.priceMultiplier[dishId] || 1.0);
    const curSell = rsGetUnitSellPrice(ctx, dish, baseMult);
    const step = dollarDelta >= 0 ? 1 : -1;
    const targetSell = Math.max(minSell, Math.min(maxSell, curSell + step));
    const baseRef = Math.max(1, Math.round(cost * 1.50));
    const nextMult = Math.max(0.5, Math.min(2.2, (targetSell - lvBonus) / baseRef));
    if (!rsDraftPriceMultiplier || typeof rsDraftPriceMultiplier !== 'object') {
        rsDraftPriceMultiplier = {};
    }
    rsDraftPriceMultiplier[dishId] = Number(nextMult.toFixed(4));
    renderRestaurantStreetsMainStage();
}

function rsSaveItemMargin(dishId) {
    const ctx = rsGetActiveContext();
    const dish = RS_DISH_RECIPES.find(r => r.id === dishId);
    if (!dish) return;
    const draftMult = (rsDraftPriceMultiplier && typeof rsDraftPriceMultiplier[dishId] === 'number')
        ? rsDraftPriceMultiplier[dishId]
        : Number(rsRestaurantSim.priceMultiplier[dishId] || 1.0);
    rsRestaurantSim.priceMultiplier[dishId] = Number(draftMult.toFixed(4));
    const savedPrice = rsGetUnitSellPrice(ctx, dish);
    rsScheduleAutoSave(true);
    renderRestaurantStreetsMainStage();
    if (typeof showFarmToast === 'function') {
        showFarmToast('💾 定價已保存生效！', `「${dish.name}」最新售價已更新為 $${savedPrice}！`);
    }
}

function rsSetPromoItem(dishId) {
    rsRestaurantSim.promoDishId = dishId;
    const recipe = RS_DISH_RECIPES.find(r => r.id === dishId);
    rsScheduleAutoSave(false);
    renderRestaurantStreetsMainStage();
    if (typeof showFarmToast === 'function' && recipe) {
        showFarmToast(`🏷️ 門口促銷架已設為「${recipe.name}」`, '特價 85 折將大幅提升路人進店與衝動加購機率！');
    }
}

async function rsRestockSingleItem(dishId, qty = 10) {
    return rsRunWithActionLock('restock_single', async () => {
    const ctx = rsGetActiveContext();
    if (!ctx.canEdit || !farmState.myFarm) return;
    const addQty = Math.max(1, Math.floor(Number(qty) || 10));
    const dish = RS_DISH_RECIPES.find(r => r.id === dishId) || RS_DISH_RECIPES[0];
    const unitCost = rsGetUnitCostPrice(dish);
    const totalCost = unitCost * addQty;
    const myCoins = Math.max(0, Number(ctx.coins || 0));
    if (myCoins < totalCost) {
        showFarmToast('💵 茶屋資金不足', `補貨「${dish.name}」+${addQty} 份需要 $${totalCost}（單份成本 $${unitCost}）！${rsGetInsufficientFundsHint()}`);
        return;
    }
    rsRestaurantSim.stock[dishId] = Math.max(0, Number(rsRestaurantSim.stock[dishId] || 0)) + addQty;
    await rsPersistState(ctx.cafe, myCoins - totalCost);
    showFarmToast(`📦 補貨完成（+${addQty} 份）`, `花費 $${totalCost}（單份成本 $${unitCost}），已補充「${dish.name}」庫存！`);
});
}

async function rsRestockAllItems(qty = 10) {
    return rsRunWithActionLock('restock_all', async () => {
    const ctx = rsGetActiveContext();
    if (!ctx.canEdit || !farmState.myFarm) return;
    const addQty = Math.max(1, Math.min(999, Math.floor(Number(qty) || 10)));
    const unlockedList = RS_DISH_RECIPES.filter(r => ctx.stageInfo.lv >= r.unlockLv);
    if (unlockedList.length === 0) return;
    const cost = unlockedList.reduce((sum, r) => sum + rsGetUnitCostPrice(r) * addQty, 0);
    const myCoins = Math.max(0, Number(ctx.coins || 0));
    if (myCoins < cost) {
        showFarmToast('💵 資金不足', `補貨已解鎖商品（${unlockedList.length} 項各 +${addQty} 份）需要 $${cost.toLocaleString()}`);
        return;
    }
    unlockedList.forEach(r => {
        rsRestaurantSim.stock[r.id] = Math.max(0, Number(rsRestaurantSim.stock[r.id] || 0)) + addQty;
    });
    await rsPersistState(ctx.cafe, myCoins - cost);
    showFarmToast(
        `📦 已補貨 ${unlockedList.length} 項已解鎖商品（各 +${addQty} 份）！`,
        `共花費 $${cost.toLocaleString()}，未解鎖商品不會補貨，進度已自動保存！`
    );
});
}

async function rsUpgradeSecurity() {
    return rsRunWithActionLock('upgrade_security', async () => {
    const ctx = rsGetActiveContext();
    if (!ctx.canEdit || !farmState.myFarm) return;
    if (rsRestaurantSim.securityLevel >= 3) {
        showFarmToast('📹 防盜監視器已達最高等級（Lv.3）', '店內已具備最高規格防盜系統！');
        return;
    }
    const myCoins = Math.max(0, Number(ctx.coins || 0));
    if (myCoins < 40) {
        showFarmToast('💵 資金不足', '升級防盜監視器需要 $40');
        return;
    }
    rsRestaurantSim.securityLevel += 1;
    await rsPersistState(ctx.cafe, myCoins - 40);
    showFarmToast(`📹 防盜監視器升級至 Lv.${rsRestaurantSim.securityLevel}！`, '大幅降低小偷扒手成功率與失竊風險！');
});
}

async function rsHireShiftStaff(shiftKey) {
    return rsRunWithActionLock('hire_shift_staff', async () => {
    const ctx = rsGetActiveContext();
    const sh = rsRestaurantSim.shifts[shiftKey];
    if (!ctx.canEdit || !sh || sh.hired) return;
    if (ctx.stageInfo.lv < sh.unlockLv) {
        showFarmToast('🔒 尚未解鎖', `需達到 Lv.${sh.unlockLv} 才能聘僱此班次員工！`);
        return;
    }
    const myCoins = Math.max(0, Number(ctx.coins || 0));
    if (myCoins < 30) {
        showFarmToast('💵 資金不足', '聘僱簽約金需要 $30');
        return;
    }
    sh.hired = true;
    sh.active = true;
    await rsPersistState(ctx.cafe, myCoins - 90);
    showFarmToast(`🎉 已聘僱「${sh.label}」`, `每日結算將支付日薪 $${sh.wage}，服務效率大幅提升！`);
});
}

function rsToggleShiftActive(shiftKey) {
    const sh = rsRestaurantSim.shifts[shiftKey];
    if (!sh || !sh.hired) return;
    sh.active = !sh.active;
    rsScheduleAutoSave(true);
    renderRestaurantStreetsMainStage();
}

function rsIsLocalTestEnv() {
    try {
        const h = String(window.location && window.location.hostname || '').toLowerCase();
        const p = String(window.location && window.location.protocol || '').toLowerCase();
        return p === 'file:' || h === 'localhost' || h === '127.0.0.1' || h === '0.0.0.0' || h.endsWith('.local');
    } catch (e) {
        return false;
    }
}

async function rsLocalTestAdjustStats(coinDelta, expDelta, setExact = false) {
    if (!rsIsLocalTestEnv()) return;
    const ctx = rsGetActiveContext();
    if (!ctx.canEdit) {
        showFarmToast('🧪 地端測試', '目前為參觀或唯讀模式，請先切換回本人門店再調整數值！');
        return;
    }
    const curCoins = Math.max(0, Number(ctx.coins || 0));
    const curExp = Math.max(0, Number(ctx.exp || 0));
    const nextCoins = setExact ? Math.max(0, Math.floor(Number(coinDelta))) : Math.max(0, Math.floor(curCoins + Number(coinDelta || 0)));
    const nextExp = setExact ? Math.max(0, Math.floor(Number(expDelta))) : Math.max(0, Math.floor(curExp + Number(expDelta || 0)));

    await rsPersistState(ctx.cafe, nextCoins, nextExp);
    const nextStg = rsGetStageInfoByExp(nextExp);
    showFarmToast('🧪 地端測試數值已套用', `金幣：$${nextCoins.toLocaleString()}｜等級：Lv.${nextStg.lv}（總經驗 ${nextExp.toLocaleString()}）`);
}

async function rsLocalTestApplyCustomInputs() {
    const coinsInput = document.getElementById('rsLocalTestCoinsInput');
    const expInput = document.getElementById('rsLocalTestExpInput');
    const ctx = rsGetActiveContext();
    const rawCoins = coinsInput && coinsInput.value !== '' ? Number(coinsInput.value) : Number(ctx.coins || 0);
    const rawExp = expInput && expInput.value !== '' ? Number(expInput.value) : Number(ctx.exp || 0);
    await rsLocalTestAdjustStats(
        Number.isFinite(rawCoins) ? rawCoins : 0,
        Number.isFinite(rawExp) ? rawExp : 0,
        true
    );
}


function rsToggleStaffRoster() {
    rsStaffRosterExpanded = !rsStaffRosterExpanded;
    renderRestaurantStreetsMainStage();
}

function rsToggleShopExpansion() {
    rsShopExpansionExpanded = !rsShopExpansionExpanded;
    renderRestaurantStreetsMainStage();
}

function rsToggleShopCatalog() {
    rsShopCatalogExpanded = !rsShopCatalogExpanded;
    renderRestaurantStreetsMainStage();
}

function rsSetShopSubTab(tabId) {
    const allowed = ['kitchen', 'dining', 'other', 'warehouse', 'upgrade', 'expand'];
    const valid = allowed.includes(tabId) ? tabId : 'kitchen';
    rsShopSubTab = valid;
    rsShopCatalogExpanded = false;
    renderRestaurantStreetsMainStage();
}
window.rsSetShopSubTab = rsSetShopSubTab;

function rsSetStaffSubTab(tabId) {
    window.rsStaffSubTab = tabId === 'staff' ? 'staff' : 'food';
    renderRestaurantStreetsMainStage();
}
window.rsSetStaffSubTab = rsSetStaffSubTab;

function rsTogglePlacedUpgradeList() {
    rsPlacedUpgradeExpanded = !rsPlacedUpgradeExpanded;
    renderRestaurantStreetsMainStage();
}
window.rsTogglePlacedUpgradeList = rsTogglePlacedUpgradeList;

async function rsLocalTestAddFriend() {
    if (!rsIsLocalTestEnv() || !farmState.myFarm) return;
    const nowTs = Date.now();
    const randNum = Math.floor(100 + Math.random() * 900);
    const friendNames = ['結緣櫻花亭', '月老紅線軒', '千本鳥居茶屋', '伏見甘味堂', '嵐山楓葉庵', '金閣抹茶舖', '鴨川和菓子屋'];
    const baseName = friendNames[Math.floor(Math.random() * friendNames.length)];
    const friendId = `local_friend_${nowTs}_${randNum}`;
    const friendNick = `${baseName}_${randNum}`;
    const friendExp = Math.floor(1200 + Math.random() * 8000);

    const friendCafe = rsNormalizeCafeDoc({
        shopName: friendNick,
        coins: 560,
        exp: friendExp,
        stamina: 30,
        chefEnergy: 25,
        waiterEnergy: 20,
        popularity: Math.floor(220 + Math.random() * 520),
        likesCount: Math.floor(10 + Math.random() * 50),
        updatedAt: nowTs
    }, false);

    const friendDoc = normalizeFarmDoc({
        ownerId: friendId,
        ownerName: friendNick,
        exp: friendExp,
        updatedAt: nowTs,
        streetsCafe: friendCafe
    }, friendId, friendNick);
    friendDoc.streetsCafe = friendCafe;

    try {
        await fbPut(`${FARM_ROOT_NODE}/${friendId}`, friendDoc);
    } catch (e) {}

    if (!farmState.myFarm.farmFriends || typeof farmState.myFarm.farmFriends !== 'object') {
        farmState.myFarm.farmFriends = {};
    }
    farmState.myFarm.farmFriends[friendId] = {
        id: friendId,
        nickname: friendNick,
        addedAt: nowTs
    };
    if (!Array.isArray(farmState.friends)) {
        farmState.friends = [];
    }
    if (!farmState.friends.some(f => String(f && f.id) === friendId)) {
        farmState.friends.unshift({ id: friendId, nickname: friendNick });
    }

    try {
        await fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
            [`farmFriends/${friendId}`]: { id: friendId, nickname: friendNick, addedAt: nowTs },
            updatedAt: nowTs
        });
    } catch (e2) {}

    const badgeEl = document.getElementById('farmFriendCountBadge');
    if (badgeEl) badgeEl.textContent = String(rsGetFriendsList().length);

    showFarmToast('➕ 已新增測試好友！', `「${friendNick}」已加入街坊門店名冊（目前員工體力偏低），點擊木牌即可拜訪並幫對方加體力！`);
    renderRestaurantStreetsMainStage();
}

async function rsLocalTestAddStranger() {
    if (!rsIsLocalTestEnv()) return;
    const nowTs = Date.now();
    const randNum = Math.floor(100 + Math.random() * 900);
    const strangerNames = ['京都抹茶屋', '嵐山竹林茶寮', '祇園花見亭', '鴨川夕照軒', '宇治玉露庵', '清水坂甘味處', '伏見稻荷小館'];
    const baseName = strangerNames[Math.floor(Math.random() * strangerNames.length)];
    const strangerId = `local_stranger_${nowTs}_${randNum}`;
    const strangerNick = `${baseName}_${randNum}`;
    const strangerExp = Math.floor(800 + Math.random() * 6000);

    const strangerCafe = rsNormalizeCafeDoc({
        shopName: strangerNick,
        coins: 480,
        exp: strangerExp,
        stamina: 35,
        chefEnergy: 30,
        waiterEnergy: 25,
        popularity: Math.floor(180 + Math.random() * 450),
        likesCount: Math.floor(5 + Math.random() * 40),
        updatedAt: nowTs
    }, false);

    const strangerDoc = normalizeFarmDoc({
        ownerId: strangerId,
        ownerName: strangerNick,
        exp: strangerExp,
        updatedAt: nowTs,
        streetsCafe: strangerCafe
    }, strangerId, strangerNick);
    strangerDoc.streetsCafe = strangerCafe;

    try {
        await fbPut(`${FARM_ROOT_NODE}/${strangerId}`, strangerDoc);
        if (typeof FARM_INDEX_NODE !== 'undefined') {
            await fbPatch(`${FARM_INDEX_NODE}/${strangerId}`, {
                id: strangerId,
                nickname: strangerNick,
                exp: strangerExp,
                updatedAt: nowTs
            });
        }
    } catch (e) {}

    // 寫入本機地端測試陌生人名單與當日活躍陌生人池
    try {
        const curList = rsGetLocalTestStrangersList();
        curList.unshift({ id: strangerId, nickname: strangerNick, exp: strangerExp, updatedAt: nowTs });
        localStorage.setItem(RS_LOCAL_STRANGERS_KEY, JSON.stringify(curList.slice(0, 30)));

        const today = typeof getTodayDateStr === 'function' ? getTodayDateStr() : new Date().toISOString().slice(0, 10);
        const poolKey = typeof RANDOM_VISIT_DAILY_LOCAL_KEY !== 'undefined' ? RANDOM_VISIT_DAILY_LOCAL_KEY : 'yuelao_farm_random_visit_daily_v1';
        let poolObj = { date: today, players: [] };
        const rawLocal = localStorage.getItem(poolKey);
        if (rawLocal) {
            const parsed = JSON.parse(rawLocal);
            if (parsed && parsed.date === today && Array.isArray(parsed.players)) {
                poolObj = parsed;
            }
        }
        poolObj.players.unshift({ id: strangerId, nickname: strangerNick, exp: strangerExp, updatedAt: nowTs });
        localStorage.setItem(poolKey, JSON.stringify(poolObj));
        if (typeof _dailyRandomVisitPoolCache !== 'undefined' && _dailyRandomVisitPoolCache) {
            _dailyRandomVisitPoolCache = poolObj;
        }
    } catch (e2) {}

    showFarmToast('➕ 已新增測試陌生人！', `「${strangerNick}」（目前員工體力偏低），點擊「🎲 隨機訪問陌生人」即可前往幫對方加體力！`);
    renderRestaurantStreetsMainStage();
}


window.rsLocalTestAdjustStats = rsLocalTestAdjustStats;
window.rsLocalTestApplyCustomInputs = rsLocalTestApplyCustomInputs;

function rsShowZeroGuestAlert(e) {
    if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
    const ctx = rsGetActiveContext();
    const reason = rsRestaurantSim.zeroGuestReason || rsDiagnoseZeroGuestReason(ctx);
    showFarmToast('⚠️ 茶屋營業提醒', reason);
}
window.rsShowZeroGuestAlert = rsShowZeroGuestAlert;

function rsForceDailySettlement() {
    if (rsActiveDrawer === 'report') {
        rsToggleDrawer('none');
        return;
    }
    rsActiveDrawer = 'report';
    renderRestaurantStreetsMainStage();
}

window.rsResetCameraView = rsResetCameraView;
window.rsTogglePauseSim = rsTogglePauseSim;
window.rsCycleSimSpeed = rsCycleSimSpeed;
window.rsAdjustItemMargin = rsAdjustItemMargin;
window.rsSaveItemMargin = rsSaveItemMargin;
window.rsSetPromoItem = rsSetPromoItem;
window.rsRestockSingleItem = rsRestockSingleItem;
window.rsRestockAllItems = rsRestockAllItems;
window.rsUpgradeSecurity = rsUpgradeSecurity;
window.rsHireShiftStaff = rsHireShiftStaff;
window.rsToggleShiftActive = rsToggleShiftActive;
window.rsResolveActiveStoreEvent = rsResolveActiveStoreEvent;
window.rsCloseDailySettlement = rsCloseDailySettlement;
window.rsForceDailySettlement = rsForceDailySettlement;

function rsNavigateWithPlayerSession(targetUrl) {
    rsScheduleAutoSave(true);
    const pid = String((typeof farmState !== 'undefined' && farmState.playerId) || '').trim();
    const nick = String((typeof farmState !== 'undefined' && farmState.nickname) || '').trim();
    const isGuest = !pid || pid === '__GUEST_VIEWER__' || Boolean(typeof farmState !== 'undefined' && farmState.isReadOnlyGuest);
    let visitId = String((typeof farmState !== 'undefined' && farmState.viewingOwnerId) || '').trim();
    let visitName = String((typeof farmState !== 'undefined' && farmState.viewingFarm && farmState.viewingFarm.ownerName) || '').trim();
    if (!visitId && isGuest) {
        try {
            const rawTop1 = localStorage.getItem('yuelao_weekly_top1_cache_v1');
            if (rawTop1) {
                const parsedTop1 = JSON.parse(rawTop1);
                if (parsedTop1 && parsedTop1.ownerId) {
                    visitId = String(parsedTop1.ownerId).trim();
                    visitName = visitName || String(parsedTop1.ownerName || '御花園第一名').trim();
                }
            }
        } catch (err) {}
    }
    try {
        if (!isGuest) {
            const payload = JSON.stringify({
                yuelao_farm_handoff_pid: pid,
                yuelao_farm_handoff_nick: nick,
                ts: Date.now()
            });
            window.name = payload;
            sessionStorage.setItem('yuelao_farm_handoff_payload', payload);
            if (typeof MAIN_TAB_PLAYER_ID_KEY !== 'undefined') {
                sessionStorage.setItem(MAIN_TAB_PLAYER_ID_KEY, pid);
            }
            if (typeof FARM_SESSION_KEY !== 'undefined') {
                localStorage.setItem(FARM_SESSION_KEY, JSON.stringify({ playerId: pid, nickname: nick, ts: Date.now() }));
            }
        } else if (visitId) {
            const guestPayload = JSON.stringify({
                yuelao_farm_handoff_pid: '',
                yuelao_farm_guest: '1',
                yuelao_farm_visit_id: visitId,
                yuelao_farm_visit_name: visitName,
                ts: Date.now()
            });
            window.name = guestPayload;
            sessionStorage.setItem('yuelao_farm_handoff_payload', guestPayload);
            sessionStorage.removeItem('yuelao_tab_player_id');
        }
    } catch (err) { /* ignore */ }
    window.location.href = targetUrl;
}

async function bootStandaloneTeahousePage() {
    const isStandaloneTeahouse = Boolean(document.getElementById('teahouseCoinsText'));
    if (!isStandaloneTeahouse) return;

    const loadingMask = document.getElementById('farmInitLoadingMask');
    const loginSec = document.getElementById('farmLoginSection');
    const mainSec = document.getElementById('farmMainSection');

    const getAutoDetectedPlayerInfo = () => {
        let pid = '';
        let nick = '';
        try {
            const params = new URLSearchParams(window.location.search || '');
            pid = String(params.get('pid') || params.get('playerId') || params.get('id') || params.get('code') || '').trim();
        } catch (e) {}

        try {
            if (!pid && window.name && window.name.startsWith('{')) {
                const wn = JSON.parse(window.name);
                if (wn && (Date.now() - Number(wn.ts || 0) < 1800000)) {
                    const hPid = String(wn.yuelao_farm_handoff_pid || wn.yuelao_farm_handoff_code || wn.playerId || '').trim();
                    if (hPid && hPid !== '__GUEST_VIEWER__') {
                        pid = hPid;
                        nick = String(wn.yuelao_farm_handoff_nick || wn.nickname || '').trim();
                    }
                }
            }
        } catch (e) {}

        try {
            if (!pid && typeof sessionStorage !== 'undefined') {
                const rawHandoff = sessionStorage.getItem('yuelao_farm_handoff_payload');
                if (rawHandoff) {
                    const hp = JSON.parse(rawHandoff);
                    if (hp && hp.yuelao_farm_handoff_pid && (Date.now() - Number(hp.ts || 0) < 1800000)) {
                        pid = String(hp.yuelao_farm_handoff_pid).trim();
                        nick = nick || String(hp.yuelao_farm_handoff_nick || '').trim();
                    }
                }
                if (!pid && typeof MAIN_TAB_PLAYER_ID_KEY !== 'undefined') {
                    const tabPid = String(sessionStorage.getItem(MAIN_TAB_PLAYER_ID_KEY) || '').trim();
                    if (tabPid && tabPid !== '__GUEST_VIEWER__') pid = tabPid;
                }
            }
        } catch (e) {}

        try {
            if (!pid && typeof MAIN_FRONTEND_STATE_KEY !== 'undefined') {
                const rawMain = localStorage.getItem(MAIN_FRONTEND_STATE_KEY);
                if (rawMain) {
                    const parsedMain = JSON.parse(rawMain);
                    const mainPid = String(
                        (parsedMain && parsedMain.playerId) || (parsedMain && parsedMain.profile && parsedMain.profile.id) || ''
                    ).trim();
                    if (mainPid && mainPid !== '__GUEST_VIEWER__') {
                        pid = mainPid;
                        nick = nick || String((parsedMain && parsedMain.profile && parsedMain.profile.nickname) || '').trim();
                    }
                }
            }
        } catch (e) {}

        try {
            if (!pid && typeof FARM_SESSION_KEY !== 'undefined') {
                const rawSess = localStorage.getItem(FARM_SESSION_KEY);
                if (rawSess) {
                    const parsed = JSON.parse(rawSess);
                    if (parsed && parsed.playerId && parsed.playerId !== '__GUEST_VIEWER__') {
                        pid = String(parsed.playerId).trim();
                        nick = nick || String(parsed.nickname || '').trim();
                    }
                }
            }
        } catch (e) {}

        try {
            if (!pid && typeof detectMainSiteLoggedInPlayerId === 'function') {
                const detected = String(detectMainSiteLoggedInPlayerId() || '').trim();
                if (detected && detected !== '__GUEST_VIEWER__') pid = detected;
            }
        } catch (e) {}

        let backupCode = '';
        if (pid && pid !== '__GUEST_VIEWER__' && typeof deriveFixedBackupCode === 'function') {
            try {
                backupCode = String(deriveFixedBackupCode(pid) || '').trim();
            } catch (e) {}
        }
        return { pid, nick, backupCode };
    };

    const syncPlayerSessionStorage = (resolvedPid, resolvedNick) => {
        if (!resolvedPid || resolvedPid === '__GUEST_VIEWER__') return;
        try {
            const handoffPayload = JSON.stringify({
                yuelao_farm_handoff_pid: resolvedPid,
                yuelao_farm_handoff_nick: resolvedNick,
                ts: Date.now()
            });
            if (typeof FARM_SESSION_KEY !== 'undefined') {
                localStorage.setItem(FARM_SESSION_KEY, JSON.stringify({
                    playerId: resolvedPid,
                    nickname: resolvedNick,
                    ts: Date.now()
                }));
            }
            if (typeof MAIN_TAB_PLAYER_ID_KEY !== 'undefined') {
                sessionStorage.setItem(MAIN_TAB_PLAYER_ID_KEY, resolvedPid);
            }
            sessionStorage.setItem('yuelao_farm_handoff_payload', handoffPayload);
            window.name = handoffPayload;
            // 同步清除網址列上的 ?pid= 參數，保持乾淨網址（.../farm/restaurant.html）
            if (window.history && typeof window.history.replaceState === 'function' && window.location.search) {
                const cleanParams = new URLSearchParams(window.location.search);
                ['pid', 'playerId', 'id', 'code'].forEach(k => cleanParams.delete(k));
                const nextSearch = cleanParams.toString();
                const cleanUrl = window.location.pathname + (nextSearch ? `?${nextSearch}` : '') + (window.location.hash || '');
                window.history.replaceState(null, '', cleanUrl);
            }
        } catch (e) { /* ignore */ }
    };

    const showTeahouseMain = (hadPriorVisit = true) => {
        if (loadingMask) loadingMask.classList.add('hidden');
        if (loginSec) loginSec.classList.add('hidden');
        if (mainSec) mainSec.classList.remove('hidden');
        const badgeEl = document.getElementById('farmFriendCountBadge');
        if (badgeEl) badgeEl.textContent = String(rsGetFriendsList().length);
        rsRefreshCoopMetaState(true).then(() => {
            renderRestaurantStreetsMainStage();
        });
        if (!hadPriorVisit) {
            try { localStorage.removeItem(RS_GLOBAL_LEADERBOARD_CACHE_KEY); } catch (e) {}
            rsGlobalLeaderboardState = { entries: [], fetchedAt: 0, nextRefreshAt: 0, loading: false };
        }
        rsRefreshGlobalLeaderboard(!hadPriorVisit);
        toggleRestaurantStreetsMainView('restaurant');
    };

    const showTeahouseLogin = (prefillCode = '') => {
        if (loadingMask) loadingMask.classList.add('hidden');
        if (mainSec) mainSec.classList.add('hidden');
        if (loginSec) loginSec.classList.remove('hidden');
        const inputEl = document.getElementById('farmLoginCodeInput');
        if (inputEl && prefillCode && !String(inputEl.value || '').trim()) {
            inputEl.value = String(prefillCode).trim().toUpperCase();
        }
    };

    window.loginFarmByCodeOrId = async function () {
        const inputEl = document.getElementById('farmLoginCodeInput');
        const errEl = document.getElementById('farmLoginErrorMsg');
        const rawCode = String((inputEl && inputEl.value) || '').trim().toUpperCase();
        if (!rawCode) {
            if (errEl) {
                errEl.textContent = '請輸入你的專屬 5 碼通行碼或玩家 ID 喔！';
                errEl.classList.remove('hidden');
            }
            return;
        }
        if (errEl) errEl.classList.add('hidden');
        try {
            let resolvedPid = rawCode;
            let resolvedNick = '';
            if (typeof resolvePlayerFromMainDb === 'function') {
                const userDoc = await resolvePlayerFromMainDb(rawCode);
                if (userDoc && userDoc.id) {
                    resolvedPid = String(userDoc.id).trim();
                    resolvedNick = String(userDoc.nickname || userDoc.name || '').trim();
                }
            }
            const rawDoc = await fbGet(`${FARM_ROOT_NODE}/${resolvedPid}`);
            const hadPriorVisit = Boolean(rawDoc && rawDoc.streetsCafe && rawDoc.streetsCafe.visited === true);
            const normalized = normalizeFarmDoc(rawDoc, resolvedPid, resolvedNick);
            farmState.playerId = resolvedPid;
            farmState.nickname = normalized.ownerName || resolvedNick || `茶屋店長_${resolvedPid.slice(-4)}`;
            farmState.isReadOnlyGuest = false;
            farmState.myFarm = normalized;
            farmState.viewingOwnerId = null;
            farmState.viewingFarm = null;
            syncPlayerSessionStorage(resolvedPid, farmState.nickname);
            const needsInitialSimState = !(rawDoc && rawDoc.streetsCafe && rawDoc.streetsCafe.simState && rawDoc.streetsCafe.simState.savedAtMs);
            if (normalized && normalized.streetsCafe) {
                normalized.streetsCafe.visited = true;
                if (needsInitialSimState) {
                    const initNow = Date.now();
                    normalized.streetsCafe.updatedAt = initNow;
                    normalized.streetsCafe.simState = {
                        schemaVer: 3,
                        savedAtMs: initNow,
                        dayNumber: 1,
                        clockMinutes: 8 * 60,
                        cleanliness: 96,
                        pendingTipsCoins: 0,
                        stock: { roll_cake: 16, wagyu_steak: 12, truffle_pasta: 12, rose_latte: 12 },
                        priceMultiplier: { roll_cake: 1.0, wagyu_steak: 1.0, truffle_pasta: 1.0, rose_latte: 1.0 }
                    };
                }
            }
            if (!rawDoc) {
                await fbPut(`${FARM_ROOT_NODE}/${resolvedPid}`, normalized);
            } else if (needsInitialSimState) {
                await fbPatch(`${FARM_ROOT_NODE}/${resolvedPid}`, {
                    streetsCafe: normalized.streetsCafe
                }).catch(() => {});
            } else {
                await fbPatch(`${FARM_ROOT_NODE}/${resolvedPid}/streetsCafe`, {
                    visited: true
                }).catch(() => {});
            }
            if (typeof FARM_INDEX_NODE !== 'undefined') {
                await fbPatch(`${FARM_INDEX_NODE}/${resolvedPid}`, {
                    id: String(resolvedPid),
                    nickname: farmState.nickname,
                    teahouseVisited: true,
                    updatedAt: Date.now()
                }).catch(() => {});
            }
            showTeahouseMain(hadPriorVisit);
            showFarmToast('🏮 歡迎回到結緣茶屋！', `已自動載入「${farmState.nickname}」的營業進度！`);
        } catch (err) {
            if (errEl) {
                errEl.textContent = `連線失敗：${err.message || '請稍後再試'}`;
                errEl.classList.remove('hidden');
            }
        }
    };

    window.enterFarmAsReadOnlyGuest = function () {
        farmState.playerId = '__GUEST_VIEWER__';
        farmState.nickname = '參道訪客';
        farmState.isReadOnlyGuest = true;
        farmState.myFarm = normalizeFarmDoc(null, '__GUEST_VIEWER__', '參道訪客');
        showTeahouseMain(true);
    };

    window.switchToFriendFarm = async function (friendId) {
        const fid = String(friendId || '').trim();
        if (!fid) return;
        farmState.viewingPureShowcase = rsIsTopOneShowcaseOwner(fid);
        rsResetPlacementSelectionState();
        rsFlushLocalProgressNow();
        try {
            const rawFriend = await fbGet(`${FARM_ROOT_NODE}/${fid}`);
            const fObj = rsGetFriendsList().find(x => x.id === fid);
            const fallbackNick = (fObj && fObj.nickname) || `街坊_${fid}`;
            farmState.viewingOwnerId = fid;
            farmState.viewingIsFriend = true;
            farmState.viewingFarm = normalizeFarmDoc(rawFriend, fid, fallbackNick);
            rsHydratedOwnerKey = '';
            rsActiveDrawer = 'none';
            renderRestaurantStreetsMainStage();
            if (typeof rsSyncTopHudMetrics === 'function') rsSyncTopHudMetrics();
        } catch (err) {
            showFarmToast('無法拜訪門店', err.message || '請稍後再試');
        }
    };

    window.switchToMyFarm = function () {
        farmState.viewingPureShowcase = false;
        rsResetPlacementSelectionState();
        rsHydratedOwnerKey = '';
        _rsNormDocCacheKey = '';
        _rsSnapMemCacheKey = '';
        farmState.viewingOwnerId = '';
        farmState.viewingIsFriend = true;
        farmState.viewingFarm = farmState.myFarm || null;
        rsActiveDrawer = 'none';
        renderRestaurantStreetsMainStage();
        if (typeof rsSyncTopHudMetrics === 'function') rsSyncTopHudMetrics();
    };

    window.visitRandomStrangerGarden = rsVisitRandomStrangerCafe;

    const detected = getAutoDetectedPlayerInfo();
    const pid = detected.pid;
    const nick = detected.nick;
    const prefillCode = detected.backupCode || pid;

    // 偵測是否為「純訪客參觀第一名（或其他對象）茶屋」的 handoff 參數
    const getGuestVisitHandoff = () => {
        const tryParse = (raw) => {
            if (!raw) return null;
            try {
                const obj = typeof raw === 'string' ? JSON.parse(raw) : raw;
                if (obj && (Date.now() - Number(obj.ts || 0) < 1800000)) {
                    const isGuest = String(obj.yuelao_farm_guest || '') === '1';
                    const visitId = String(obj.yuelao_farm_visit_id || '').trim();
                    const visitName = String(obj.yuelao_farm_visit_name || '').trim();
                    if (isGuest && visitId) {
                        return { visitId, visitName };
                    }
                }
            } catch (e) {}
            return null;
        };

        try {
            const fromSs = tryParse(sessionStorage.getItem('yuelao_farm_handoff_payload'));
            if (fromSs) return fromSs;
        } catch (e) {}

        try {
            if (window.name && window.name.startsWith('{')) {
                const fromWn = tryParse(window.name);
                if (fromWn) return fromWn;
            }
        } catch (e) {}

        return null;
    };

    const guestVisit = (!pid || pid === '__GUEST_VIEWER__') ? getGuestVisitHandoff() : null;
    if (guestVisit && guestVisit.visitId) {
        try {
            farmState.playerId = '__GUEST_VIEWER__';
            farmState.nickname = '參道訪客';
            farmState.isReadOnlyGuest = true;
            farmState.myFarm = normalizeFarmDoc(null, '__GUEST_VIEWER__', '參道訪客');

            const rawVisitDoc = await fbGet(`${FARM_ROOT_NODE}/${guestVisit.visitId}`);
            const visitNick = guestVisit.visitName || (rawVisitDoc && rawVisitDoc.ownerName) || '茶屋第一名';
            farmState.viewingOwnerId = guestVisit.visitId;
            farmState.viewingIsFriend = true;
            farmState.viewingPureShowcase = true; // 純參觀模式，禁止互動
            farmState.viewingFarm = normalizeFarmDoc(rawVisitDoc, guestVisit.visitId, visitNick);

            rsHydratedOwnerKey = '';
            rsActiveDrawer = 'none';
            showTeahouseMain(true);
            return;
        } catch (err) {
            console.warn('Guest visit teahouse load fallback:', err);
        }
    }

    if (pid && pid !== '__GUEST_VIEWER__') {
        try {
            let resolvedPid = pid;
            let resolvedNick = nick;
            if (typeof resolvePlayerFromMainDb === 'function') {
                const userDoc = await resolvePlayerFromMainDb(pid);
                if (userDoc && userDoc.id) {
                    resolvedPid = String(userDoc.id).trim();
                    const uNick = String(userDoc.nickname || userDoc.name || '').trim();
                    if (uNick) resolvedNick = uNick;
                }
            }
            const rawDoc = await fbGet(`${FARM_ROOT_NODE}/${resolvedPid}`);
            const hadPriorVisit = Boolean(rawDoc && rawDoc.streetsCafe && rawDoc.streetsCafe.visited === true);
            const normalized = normalizeFarmDoc(rawDoc, resolvedPid, resolvedNick);
            farmState.playerId = resolvedPid;
            farmState.nickname = normalized.ownerName || resolvedNick || `茶屋店長_${resolvedPid.slice(-4)}`;
            farmState.isReadOnlyGuest = false;
            farmState.myFarm = normalized;
            const needsInitialSimState = !(rawDoc && rawDoc.streetsCafe && rawDoc.streetsCafe.simState && rawDoc.streetsCafe.simState.savedAtMs);
            if (normalized && normalized.streetsCafe) {
                normalized.streetsCafe.visited = true;
                if (needsInitialSimState) {
                    const initNow = Date.now();
                    normalized.streetsCafe.updatedAt = initNow;
                    normalized.streetsCafe.simState = {
                        schemaVer: 3,
                        savedAtMs: initNow,
                        dayNumber: 1,
                        clockMinutes: 8 * 60,
                        cleanliness: 96,
                        pendingTipsCoins: 0,
                        stock: { roll_cake: 16, wagyu_steak: 12, truffle_pasta: 12, rose_latte: 12 },
                        priceMultiplier: { roll_cake: 1.0, wagyu_steak: 1.0, truffle_pasta: 1.0, rose_latte: 1.0 }
                    };
                }
            }
            if (!rawDoc) {
                await fbPut(`${FARM_ROOT_NODE}/${resolvedPid}`, normalized);
            } else if (needsInitialSimState) {
                await fbPatch(`${FARM_ROOT_NODE}/${resolvedPid}`, {
                    streetsCafe: normalized.streetsCafe
                }).catch(() => {});
            } else {
                await fbPatch(`${FARM_ROOT_NODE}/${resolvedPid}/streetsCafe`, {
                    visited: true
                }).catch(() => {});
            }
            if (typeof FARM_INDEX_NODE !== 'undefined') {
                await fbPatch(`${FARM_INDEX_NODE}/${resolvedPid}`, {
                    id: String(resolvedPid),
                    nickname: farmState.nickname,
                    teahouseVisited: true,
                    updatedAt: Date.now()
                }).catch(() => {});
            }
            syncPlayerSessionStorage(resolvedPid, farmState.nickname);
            showTeahouseMain(hadPriorVisit);
            return;
        } catch (err) {
            console.warn('Standalone teahouse auto-boot fallback:', err);
        }
    }
    showTeahouseLogin(prefillCode);
}

function rsFlushLocalProgressNow(alsoPushCloud = false, forceCloud = false, releaseCoopManagerLock = false) {
    try {
        const ctx = rsGetActiveContext();
        if (ctx && ctx.canEdit && ctx.mode !== 'visit') {
            let nextCoins = Number(ctx.coins || 0);
            let nextExp = Number(ctx.exp || 0);
            let nextPop = Number(ctx.cafe.popularity || 100);
            // 離開或重新整理頁面強制上雲時，自動結算尚未點擊「老闆結帳+$」的收銀台累積營業額與經驗，避免掛機進度遺失
            if (alsoPushCloud && forceCloud && Math.floor(rsRestaurantSim.pendingTipsCoins || 0) > 0) {
                const pendingGain = Math.floor(rsRestaurantSim.pendingTipsCoins || 0);
                rsRestaurantSim.pendingTipsCoins = 0;
                nextCoins += pendingGain;
                const flushExpRate = (ctx.stageInfo && ctx.stageInfo.lv <= 3) ? 0.22 : 0.12;
                nextExp += Math.max(2, Math.floor(pendingGain * flushExpRate));
                nextPop += Math.max(1, Math.floor(pendingGain / 35));
            }
            const snapCafe = {
                ...ctx.cafe,
                coins: Math.max(0, Math.floor(nextCoins)),
                exp: Math.max(0, Math.floor(nextExp)),
                popularity: Math.max(100, Math.floor(nextPop)),
                chefEnergy: Math.round(rsRestaurantSim.chef.energy),
                waiterEnergy: Math.round(rsRestaurantSim.waiter.energy),
                simState: rsBuildCurrentSimStateObj()
            };
            if (ctx.mode !== 'coop') {
                rsSaveLocalSnapshot(snapCafe);
            }
            if (alsoPushCloud || ctx.mode === 'coop') {
                rsPersistState(snapCafe, snapCafe.coins, snapCafe.exp, true, forceCloud, releaseCoopManagerLock);
            }
        }
    } catch (e) { /* ignore */ }
}

window.addEventListener('beforeunload', () => rsFlushLocalProgressNow(true, true, true));
window.addEventListener('pagehide', () => rsFlushLocalProgressNow(true, true, true));
document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
        rsFlushLocalProgressNow(true, true);
    }
});

// 純本機背景自動存檔：每 12 秒僅寫入本機 localStorage（在線掛機 0 雲端寫入），僅關鍵操作與離開／休眠時才上雲
setInterval(() => {
    if (document.hidden || window._farmIsSleeping) return;
    const sleepMask = document.getElementById('farmIdleSleepMask');
    if (sleepMask && !sleepMask.classList.contains('hidden')) return;
    const rsStage = document.getElementById('restaurantStreetsMainStage');
    if (!rsStage || rsStage.classList.contains('hidden')) return;
    if (typeof rsRestaurantSim !== 'undefined' && !rsRestaurantSim.animId && typeof rsStartCrowdLoop === 'function') {
        rsStartCrowdLoop();
    }
    rsFlushLocalProgressNow(false, false);
}, 12000);

window.rsVisitAnyPlayerRestaurant = rsVisitAnyPlayerRestaurant;
window.rsRefreshGlobalLeaderboard = rsRefreshGlobalLeaderboard;
window.rsSendCoopInvite = rsSendCoopInvite;
window.rsRespondCoopInvite = rsRespondCoopInvite;
window.rsRefreshCoopMetaState = rsRefreshCoopMetaState;

setInterval(() => {
    if (document.hidden) return;
    const sleepMask = document.getElementById('farmIdleSleepMask');
    if (sleepMask && !sleepMask.classList.contains('hidden')) return;
    const cached = rsLoadCachedGlobalLeaderboard();
    if (!cached.nextRefreshAt || Date.now() >= cached.nextRefreshAt) {
        rsRefreshGlobalLeaderboard(false);
    }
}, 60000);

let _rsLastCoopPollAt = 0;
setInterval(() => {
    if (document.hidden || window._farmIsSleeping) return;
    const sleepMask = document.getElementById('farmIdleSleepMask');
    if (sleepMask && !sleepMask.classList.contains('hidden')) return;
    const rsStage = document.getElementById('restaurantStreetsMainStage');
    if (!rsStage || rsStage.classList.contains('hidden')) return;

    // 僅在「雙人店模式」或「打開員工抽屜」時維持 8 秒輪詢；平時降頻為每 45 秒檢查一次，節省 85% 讀取流量
    const isHighFreqNeeded = (rsActiveMode === 'coop' || rsActiveDrawer === 'staff');
    const minIntervalMs = isHighFreqNeeded ? 8000 : 45000;
    if (Date.now() - _rsLastCoopPollAt < minIntervalMs) return;
    _rsLastCoopPollAt = Date.now();

    const prevInvCount = rsIncomingCoopInvites.length;
    const prevLockId = rsMyCoopLock ? rsMyCoopLock.roomId : '';
    rsRefreshCoopMetaState(false).then(() => {
        const newInvCount = rsIncomingCoopInvites.length;
        const newLockId = rsMyCoopLock ? rsMyCoopLock.roomId : '';
        if (newInvCount !== prevInvCount || newLockId !== prevLockId) {
            const dropdownBusy = Date.now() < Number(window._rsSelectDropdownOpenUntil || 0);
            if (!dropdownBusy && (Date.now() - _rsLastUserInteractionAt) > 1200) {
                renderRestaurantStreetsMainStage();
            }
        }
        if (rsActiveMode === 'coop') {
            rsSyncActiveCoopDocNow();
        }
    });
}, 8000);

// 手機端點擊保護與全域防護：避免背景重繪吞掉點擊、確保提示窗✕與休眠遮罩永遠可正常關閉
let _rsLastUserInteractionAt = 0;
if (typeof window !== 'undefined') {
    const recordUserInteraction = () => {
        const nowInteract = Date.now();
        _rsLastUserInteractionAt = nowInteract;
        if (typeof rsActiveMode !== 'undefined' && rsActiveMode === 'coop') {
            _rsCoopMyLastActiveAt = nowInteract;
            if (rsCachedCoopDoc) {
                rsCachedCoopDoc.activeManagerLastActiveAt = nowInteract;
            }
            // 每 15 秒同步刷新一次雲端活躍時間戳，避免正在操作時被誤判為閒置
            if (nowInteract - _rsCoopManagerHeartbeatAt >= 15000 && rsCachedCoopRoomId && typeof fbPatch === 'function') {
                _rsCoopManagerHeartbeatAt = nowInteract;
                const myIdHb = String((typeof farmState !== 'undefined' && farmState.playerId) || '').trim();
                const myNickHb = String(farmState.nickname || (farmState.myFarm && farmState.myFarm.ownerName) || `店長_${myIdHb.slice(-4)}`).trim();
                fbPatch(`${RS_COOP_NODE}/${rsCachedCoopRoomId}`, {
                    activeManagerId: myIdHb,
                    activeManagerName: myNickHb,
                    activeManagerLastActiveAt: nowInteract
                }).catch(() => {});
            }
        }
    };
    ['pointerdown', 'touchstart', 'click'].forEach(evt => {
        window.addEventListener(evt, recordUserInteraction, { passive: true, capture: true });
    });

    window.closeFarmToast = function (e) {
        if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
        const box = document.getElementById('farmToastBox');
        if (box) box.classList.add('hidden');
        clearTimeout(window._farmToastTimer);
    };

    const RS_IDLE_SLEEP_TIMEOUT_MS = 60000; // 比照御花園：閒置 1 分鐘進入零流量省電休眠模式
    let _rsIdleSleepLastActiveAt = Date.now();
    let _rsIdleSleepEnteredAt = 0;

    const enterTeahouseSleepMode = () => {
        if (window._farmIsSleeping) return;
        const isTeahousePage = Boolean(document.getElementById('teahouseCoinsText'));
        if (!isTeahousePage) return;
        const mainSec = document.getElementById('farmMainSection');
        if (!mainSec || mainSec.classList.contains('hidden')) return;

        // 進入休眠前先將當下營業進度完整存檔至本機與雲端；若在雙人店模式則同步釋放管理鎖並切回個人茶屋
        if (typeof rsActiveMode !== 'undefined' && rsActiveMode === 'coop' && typeof rsReleaseCoopManagerAndReturnPersonal === 'function') {
            rsReleaseCoopManagerAndReturnPersonal();
        } else {
            rsFlushLocalProgressNow(true, true);
        }
        window._farmIsSleeping = true;
        _rsIdleSleepEnteredAt = Date.now();

        const mask = document.getElementById('farmIdleSleepMask');
        if (mask) {
            mask.classList.remove('hidden');
            mask.classList.add('flex');
        }
    };

    window.wakeFarmFromSleepMode = function (e) {
        if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
        const wasSleeping = Boolean(window._farmIsSleeping);
        window._farmIsSleeping = false;
        _rsIdleSleepLastActiveAt = Date.now();
        _rsLastUserInteractionAt = Date.now();

        const mask = document.getElementById('farmIdleSleepMask');
        if (mask) {
            mask.classList.add('hidden');
            mask.classList.remove('flex');
        }

        // 喚醒時若曾經進入休眠，依休眠時間自動補算期間營業額與扣貨（比照離線掛機結算）
        if (wasSleeping && _rsIdleSleepEnteredAt > 0) {
            _rsIdleSleepEnteredAt = 0;
            const ctx = rsGetActiveContext();
            if (ctx && ctx.cafe) {
                rsRestaurantSim.hydratedFromSave = false;
                rsHydratedOwnerKey = '';
                rsHydrateSimFromContext(ctx);
                rsScheduleAutoSave(true);
            }
        }
        if (typeof renderRestaurantStreetsMainStage === 'function') {
            renderRestaurantStreetsMainStage();
        }
    };

    // 監聽任何操作即重置 2 分鐘閒置計時器
    ['pointerdown', 'touchstart', 'keydown', 'scroll', 'click'].forEach(evt => {
        window.addEventListener(evt, () => {
            if (!window._farmIsSleeping) {
                _rsIdleSleepLastActiveAt = Date.now();
            }
        }, { passive: true, capture: true });
    });

    // 雙人店管理員 1 分鐘無操作自動存檔並切回個人茶屋，釋放管理權讓搭檔接手
    setInterval(() => {
        if (typeof rsActiveMode !== 'undefined' && rsActiveMode === 'coop' && _rsCoopMyLastActiveAt > 0) {
            if (Date.now() - _rsCoopMyLastActiveAt >= RS_COOP_MANAGER_IDLE_TIMEOUT_MS) {
                rsReleaseCoopManagerAndReturnPersonal(
                    '⏰ 雙人店閒置滿 1 分鐘已自動交班',
                    '已自動保存雙人店進度並切回個人茶屋，搭檔現在可以接手管理雙人店囉！'
                );
            }
        }
    }, 3000);

    // 切換分頁或離開頁面時若正在管理雙人店，立即保存並釋放管理鎖
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden' && typeof rsActiveMode !== 'undefined' && rsActiveMode === 'coop') {
            rsReleaseCoopManagerAndReturnPersonal();
        }
    });

    // 每 5 秒檢查是否閒置超過 1 分鐘（僅在獨立茶屋頁面執行，避免與御花園 farm.js 衝突）
    if (Boolean(document.getElementById('teahouseCoinsText'))) {
        setInterval(() => {
            if (document.hidden || window._farmIsSleeping) return;
            if (Date.now() - _rsIdleSleepLastActiveAt >= RS_IDLE_SLEEP_TIMEOUT_MS) {
                enterTeahouseSleepMode();
            }
        }, 10000);
    }
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootStandaloneTeahousePage);
} else {
    bootStandaloneTeahousePage();
}



// [已拆分至 farm-house-mobile.js]
