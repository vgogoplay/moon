
let rsActiveFloor = 1; // 1 = 1F 神社茶屋, 2 = 2F 迴轉壽司
window._rsSavedHomeFloorBeforeVisit = null;
window._rsSavedPersonalFloor = 1;
window._rsSavedCoopFloor = 1;

function rsCloseTransientFloorModals() {
    try {
        if (typeof rsResetPlacementSelectionState === 'function') rsResetPlacementSelectionState();
        ['rsMoveEquipModal', 'rsCustomRestockModal'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.classList.add('hidden');
        });
        const f2Modal = document.getElementById('rsFloor2UnlockModal');
        if (f2Modal) f2Modal.remove();
        if (typeof rsActiveDrawer !== 'undefined' && rsActiveDrawer === 'layout') {
            rsActiveDrawer = 'none';
        }
    } catch (e) {}
}

function rsRememberHomeFloorBeforeVisit() {
    const isAlreadyVisiting = Boolean(
        typeof farmState !== 'undefined' &&
        farmState &&
        farmState.viewingOwnerId &&
        String(farmState.viewingOwnerId).trim() !== String(farmState.playerId || '').trim()
    );
    if (!isAlreadyVisiting) {
        window._rsSavedHomeFloorBeforeVisit = (rsActiveFloor === 2) ? 2 : 1;
    }
}

function rsRestoreHomeFloorAfterVisit() {
    if (window._rsSavedHomeFloorBeforeVisit === 1 || window._rsSavedHomeFloorBeforeVisit === 2) {
        rsActiveFloor = window._rsSavedHomeFloorBeforeVisit;
    }
    window._rsSavedHomeFloorBeforeVisit = null;
}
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
        const isPassBand = (typeof rsIsPassRowForFloor === 'function') ? rsIsPassRowForFloor(gy, ctx.isFloor2) : (gy >= RS_PASS_START_ROW && gy <= RS_PASS_END_ROW);
        const isBlockedBand = (typeof rsIsBlockedRowForFloor === 'function') ? rsIsBlockedRowForFloor(gy, ctx.isFloor2) : rsIsBlockedRow(gy);
        const tileZone = isKitchen ? 'kitchen' : (isPassBand ? 'pass' : (isBlockedBand ? 'blocked' : 'dining'));
        if (isBlockedBand || meta.zone !== tileZone) continue;
        const _f2BlkCheckFF = ctx.isFloor2 ? (typeof rsF2IsBigTableOrChairZone === 'function' ? rsF2IsBigTableOrChairZone : (typeof rsF2IsInsideBigTable === 'function' ? rsF2IsInsideBigTable : null)) : null;
        for (let gx = bounds.gxMin; gx <= bounds.gxMax; gx++) {
            if (_f2BlkCheckFF && _f2BlkCheckFF(gx, gy, gridSize)) continue;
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

function rsBuildCurrentSimStateObj(isF2Override = null) {
    const _rootForSim = (rsActiveMode === 'coop' && rsCachedCoopDoc)
        ? rsCachedCoopDoc
        : ((typeof farmState !== 'undefined' && farmState && farmState.myFarm && farmState.myFarm.streetsCafe) ? farmState.myFarm.streetsCafe : null);
    const _isF2Sim = (isF2Override !== null)
        ? Boolean(isF2Override)
        : Boolean(typeof rsActiveFloor !== 'undefined' && rsActiveFloor === 2 && _rootForSim && _rootForSim.floor2Unlocked);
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
        f2StackedPlates: _isF2Sim
            ? Math.max(0, Math.floor(Number(rsRestaurantSim.f2StackedPlates || 0)))
            : 0,
        conveyorPlates: (_isF2Sim && Array.isArray(rsRestaurantSim.conveyorPlates))
            ? rsRestaurantSim.conveyorPlates.slice(0, 16).map(p => ({
                uid: String(p.uid || ''),
                dishId: String(p.dishId || 'f2_tamago'),
                dishIcon: String(p.dishIcon || '🍣'),
                dishName: String(p.dishName || '特選壽司'),
                tier: String(p.tier || 'white'),
                progress: Number(Number(p.progress || 0).toFixed(4)),
                isSpecial: Boolean(p.isSpecial)
            }))
            : [],
        conveyorPlateSeq: _isF2Sim
            ? Math.max(1, Math.floor(Number(rsRestaurantSim.conveyorPlateSeq || 1)))
            : 1,
        f2SpecialTimer: _isF2Sim
            ? Math.max(1, Number(Number(rsRestaurantSim.f2SpecialTimer ?? 28).toFixed(1)))
            : 28,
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
            const rootCafe = (typeof farmState !== 'undefined' && farmState.myFarm && farmState.myFarm.streetsCafe && rsActiveMode !== 'coop')
                ? farmState.myFarm.streetsCafe
                : (rsActiveMode === 'coop' && rsCachedCoopDoc ? rsCachedCoopDoc : null);
            const cCafe = (_isF2Sim && rootCafe && rootCafe.floor2) ? rootCafe.floor2 : rootCafe;
            return rsExtractStaffLevelsArray(cCafe && cCafe.chefLevels);
        })(),
        waiterLevels: (() => {
            const rootCafe = (typeof farmState !== 'undefined' && farmState.myFarm && farmState.myFarm.streetsCafe && rsActiveMode !== 'coop')
                ? farmState.myFarm.streetsCafe
                : (rsActiveMode === 'coop' && rsCachedCoopDoc ? rsCachedCoopDoc : null);
            const cCafe = (_isF2Sim && rootCafe && rootCafe.floor2) ? rootCafe.floor2 : rootCafe;
            return rsExtractStaffLevelsArray(cCafe && cCafe.waiterLevels);
        })(),
        petLevels: (() => {
            const rootCafe = (typeof farmState !== 'undefined' && farmState.myFarm && farmState.myFarm.streetsCafe && rsActiveMode !== 'coop')
                ? farmState.myFarm.streetsCafe
                : (rsActiveMode === 'coop' && rsCachedCoopDoc ? rsCachedCoopDoc : null);
            const cCafe = (_isF2Sim && rootCafe && rootCafe.floor2) ? rootCafe.floor2 : rootCafe;
            return rsExtractStaffLevelsArray(cCafe && cCafe.petLevels);
        })(),
        chefsEnergy: Array.isArray(rsRestaurantSim.chefs) ? rsRestaurantSim.chefs.map(c => Math.round(Number(c.energy ?? 100))) : [100, 100, 100],
        waitersEnergy: Array.isArray(rsRestaurantSim.waiters) ? rsRestaurantSim.waiters.map(w => Math.round(Number(w.energy ?? 100))) : [100, 100, 100],
        petsEnergy: [0, 1, 2, 3, 4].map(idx => {
            const pt = (Array.isArray(rsRestaurantSim.pets) && rsRestaurantSim.pets[idx]) ? rsRestaurantSim.pets[idx] : null;
            const e = pt && typeof pt.energy === 'number' && Number.isFinite(pt.energy) ? pt.energy : 100;
            return Math.max(0, Math.min(100, Math.round(e)));
        })
    };
}

let _rsSnapMemCacheKey = '';
let _rsSnapMemCacheObj = null;
let _rsSnapMemCacheAt = 0;

function rsIsStorageQuotaError(err) {
    return Boolean(
        err && (
            err.name === 'QuotaExceededError' ||
            err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
            err.code === 22 ||
            err.code === 1014
        )
    );
}

function rsIsAnyAutosaveKey(key) {
    const k = String(key || '');
    if (k.startsWith('yuelao_rs_autosave_')) return true;
    return RS_LEGACY_AUTOSAVE_PREFIXES.some(pref => k.startsWith(pref));
}

function rsPruneRedundantAutosaveKeys(keepKey = '', aggressive = false) {
    try {
        const toDelete = [];
        for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (!k || k === keepKey) continue;
            if (!rsIsAnyAutosaveKey(k)) continue;
            if (aggressive) {
                toDelete.push(k);
            } else if (
                k.startsWith('yuelao_rs_autosave_') ||
                k.startsWith('yuelao_streets_autosave_v1_') ||
                (k.startsWith(RS_LOCAL_AUTOSAVE_PREFIX) && !k.endsWith('_personal') && !k.includes('coop_'))
            ) {
                toDelete.push(k);
            }
        }
        toDelete.forEach(k => localStorage.removeItem(k));
    } catch (e) {}
}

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
            ? { ...cafeDoc.simState }
            : rsBuildCurrentSimStateObj();
        const safeChefE = preserveDocSimState
            ? Math.max(0, Math.min(100, Math.round(Number(cafeDoc.chefEnergy ?? 100))))
            : Math.max(0, Math.min(100, Math.round(rsRestaurantSim.chef.energy)));
        const safeWaiterE = preserveDocSimState
            ? Math.max(0, Math.min(100, Math.round(Number(cafeDoc.waiterEnergy ?? 100))))
            : Math.max(0, Math.min(100, Math.round(rsRestaurantSim.waiter.energy)));
        // 瘦身：移除重複的 simSnapshot（僅保留 simState 單一來源），同步清理 floor2 內可能殘留的舊 simSnapshot
        const { simSnapshot: _omitDupSimSnap, ...slimCafeDoc } = cafeDoc;
        if (slimCafeDoc.floor2 && typeof slimCafeDoc.floor2 === 'object' && 'simSnapshot' in slimCafeDoc.floor2) {
            const { simSnapshot: _omitF2DupSnap, ...slimF2 } = slimCafeDoc.floor2;
            slimCafeDoc.floor2 = slimF2;
        }
        const payload = {
            ...slimCafeDoc,
            chefEnergy: safeChefE,
            waiterEnergy: safeWaiterE,
            simState: simStateObj,
            updatedAt: Math.max(nowTs, Number(cafeDoc.updatedAt || 0)),
            savedAt: nowTs
        };
        const saveKey = rsGetLocalAutoSaveKey();
        _rsSnapMemCacheKey = saveKey;
        _rsSnapMemCacheObj = payload;
        _rsSnapMemCacheAt = nowTs;

        // 僅寫入單一主要快照鍵，不再重複雙寫無後綴舊備份鍵
        const serialized = JSON.stringify(payload);
        try {
            localStorage.setItem(saveKey, serialized);
            // 成功寫入後順手清掉舊版備份鍵與重複無後綴鍵，釋放瀏覽器 localStorage 空間
            rsPruneRedundantAutosaveKeys(saveKey, false);
        } catch (storageErr) {
            if (rsIsStorageQuotaError(storageErr)) {
                rsPruneRedundantAutosaveKeys(saveKey, true);
                try {
                    localStorage.setItem(saveKey, serialized);
                } catch (retryErr) {
                    console.warn('略過茶屋本機快照寫入（localStorage 已滿）：', saveKey, retryErr);
                }
            } else {
                console.warn('寫入茶屋本機快照失敗：', saveKey, storageErr);
            }
        }
    } catch (e) {
        console.warn('建立茶屋本機快照失敗：', e);
    }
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
        for (const k of Array.from(new Set(candidateKeys))) {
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

// 🍣 2F 雙人店不使用 1F 預設雙人圓桌（3,9＝gx:2,gy:8 與 10,9＝gx:9,gy:8）
function rsIsLegacyF2CoopTableItem(it) {
    if (!it || typeof it !== 'object') return false;
    const uid = String(it.uid || '').trim();
    if (uid === 'st_coop_a_table' || uid === 'f2_st_coop_a_table' || uid === 'st_coop_b_table' || uid === 'f2_st_coop_b_table') {
        return true;
    }
    const eid = String(it.id || '').trim();
    const gx = Math.floor(Number(it.gx ?? -1));
    const gy = Math.floor(Number(it.gy ?? -1));
    return eid === 'bistro_round_table' && gy === 8 && (gx === 2 || gx === 9);
}

function rsStripLegacyF2CoopTablesFromDoc(f2Doc) {
    if (!f2Doc || typeof f2Doc !== 'object') return f2Doc;
    const next = { ...f2Doc };
    if (next.layoutItems !== undefined) {
        next.layoutItems = rsToArray(next.layoutItems).filter(it => it && !rsIsLegacyF2CoopTableItem(it));
    }
    if (next.layoutItemsA !== undefined) {
        next.layoutItemsA = rsToArray(next.layoutItemsA).filter(it => it && !rsIsLegacyF2CoopTableItem(it));
    }
    if (next.layoutItemsB !== undefined) {
        next.layoutItemsB = rsToArray(next.layoutItemsB).filter(it => it && !rsIsLegacyF2CoopTableItem(it));
    }
    if (next.storedItems !== undefined) {
        next.storedItems = rsToArray(next.storedItems).filter(it => it && !rsIsLegacyF2CoopTableItem(it));
    }
    return next;
}

function rsMergeFloor2Monotonic(objs, isCoopF2 = false) {
    const list = objs.filter(o => o && typeof o === 'object');
    if (list.length === 0) return null;
    // Choose the object with the latest updatedAt as the structural base
    let pickBase = list[0];
    for (let i = 1; i < list.length; i++) {
        if (Number(list[i].updatedAt || 0) >= Number(pickBase.updatedAt || 0)) {
            pickBase = list[i];
        }
    }
    const merged = Object.assign({}, ...list, pickBase);
    const clampMaxField = (getter, minVal, maxVal, fallback) => {
        let best = minVal;
        for (const o of list) {
            const raw = getter(o);
            const n = Number(raw);
            const val = Number.isFinite(n) ? n : fallback;
            if (val > best) best = val;
        }
        return Math.max(minVal, Math.min(maxVal, Math.floor(best)));
    };
    merged.gridSize = clampMaxField(o => o.gridSize || 12, 12, 20, 12);
    merged.f2BoughtChairs = clampMaxField(o => o.f2BoughtChairs ?? 2, 0, 24, 2);
    const mergedChairLvs = [];
    for (let ci = 0; ci < merged.f2BoughtChairs; ci++) {
        let bestLv = 1;
        for (const o of list) {
            const oChairArr = rsToArray(o.f2ChairLevels);
            if (oChairArr.length > ci) {
                const v = Math.floor(Number(oChairArr[ci] || 1));
                if (Number.isFinite(v) && v > bestLv) bestLv = Math.min(5, v);
            }
        }
        mergedChairLvs.push(bestLv);
    }
    merged.f2ChairLevels = mergedChairLvs;
    merged.f2BigTableLv = clampMaxField(o => o.f2BigTableLv || 1, 1, 5, 1);
    merged.f2BeltSlots = clampMaxField(o => o.f2BeltSlots || 4, 4, 12, 4);
    merged.f2BeltAbilityLv = clampMaxField(o => o.f2BeltAbilityLv || 1, 1, 5, 1);
    merged.f2BeltTargetCount = merged.f2BeltSlots;
    merged.unlockedChefs = clampMaxField(o => o.unlockedChefs || 1, 1, 5, 1);
    merged.unlockedWaiters = clampMaxField(o => o.unlockedWaiters || 1, 1, 5, 1);
    merged.unlockedPets = clampMaxField(o => o.unlockedPets || 0, 0, 5, 0);
    const mergeStaffLvArr = (field) => [0, 1, 2, 3, 4].map(idx => {
        let m = 1;
        for (const o of list) {
            const arr = rsExtractStaffLevelsArray(o[field], o.simState && o.simState[field]);
            if (arr[idx] > m) m = arr[idx];
        }
        return m;
    });
    merged.chefLevels = mergeStaffLvArr('chefLevels');
    merged.waiterLevels = mergeStaffLvArr('waiterLevels');
    merged.petLevels = mergeStaffLvArr('petLevels');
    let mergedDishes = {};
    for (const o of list) {
        if (o.dishes && typeof o.dishes === 'object') {
            mergedDishes = rsMergeMonotonicDishes(mergedDishes, o.dishes);
        }
    }
    merged.dishes = mergedDishes;
    const dishSet = new Set(['f2_tamago']);
    for (const o of list) {
        rsToArray(o.f2UnlockedDishes).forEach(id => { if (id) dishSet.add(String(id)); });
    }
    merged.f2UnlockedDishes = Array.from(dishSet);
    const eqSet = new Set(['f2_grill_station', 'f2_food_display_counter']);
    for (const o of list) {
        rsToArray(o.f2UnlockedEquips).forEach(id => { if (id) eqSet.add(String(id)); });
    }
    merged.f2UnlockedEquips = Array.from(eqSet);
    if (isCoopF2 || merged.isCoopShop || rsToArray(merged.layoutItemsA).length > 0 || rsToArray(merged.layoutItemsB).length > 0) {
        return rsStripLegacyF2CoopTablesFromDoc(merged);
    }
    return merged;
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
            dishes: (allowLocalSnap && !isAdminForcedLower)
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
    const _isF2Key = String(scopeId || '').endsWith(':f2');
    const _f2UnlockDishSig = rsToArray(s.f2UnlockedDishes).filter(Boolean).map(String).sort().join(',');
    const _f2UnlockEquipSig = rsToArray(s.f2UnlockedEquips).filter(Boolean).map(String).sort().join(',');
    const _f2ExtraSig = `${s.f2BoughtChairs ?? 2}:${rsToArray(s.f2ChairLevels).map(v => Math.floor(Number(v || 1))).join(',')}:${s.f2BigTableLv ?? 1}:${s.f2BeltSlots ?? 4}:${s.f2BeltAbilityLv ?? 1}:${_f2UnlockDishSig}:${_f2UnlockEquipSig}`;
    const normCacheKey = `${scopeId}|${allowLocalSnap ? 1 : 0}|${useLocal ? localTs : cloudTs}|${s.coins ?? 220}|${s.exp ?? 0}|${s.gridSize ?? 8}|${s.popularity ?? 100}|${s.likesCount ?? 1}|${rawNotesLen}|${s.unlockedChefs ?? (isCoopDoc && !_isF2Key ? 2 : 1)}|${s.unlockedWaiters ?? (isCoopDoc && !_isF2Key ? 2 : 1)}|${s.unlockedPets ?? 0}|${Array.isArray(s.petLevels) ? s.petLevels.join(',') : ''}|${s.shopName || ''}|${s.awningTheme || ''}|${rawLayoutArr ? rawLayoutArr.length : -1}:${rawLayoutA.length}:${rawLayoutB.length}|${rawStoredArr.length}|${rawLayoutLvSig}|${prankSig}|${cheerExpSig}|${rawDishesSig}|f2:${s.floor2Unlocked ? 1 : 0}:${(s.floor2 && s.floor2.updatedAt) || 0}|${_f2ExtraSig}`;
    if (normCacheKey === _rsNormDocCacheKey && _rsNormDocCacheVal) {
        return _rsNormDocCacheVal;
    }
    const rawCoopGrid = Math.max(RS_COOP_GRID_SIZE, Math.min(RS_COOP_MAX_GRID_SIZE, Math.floor(Number(s.gridSize || RS_COOP_GRID_SIZE))));
    const _baseMinGrid = _isF2Key ? 12 : RS_BASE_GRID_SIZE;
    const gridSize = isCoopDoc
        ? (rawCoopGrid % 2 === 0 ? rawCoopGrid : rawCoopGrid - 1)
        : Math.max(_baseMinGrid, Math.min(RS_MAX_GRID_SIZE, Math.floor(Number(s.gridSize || _baseMinGrid))));
    const rawDishes = (s.dishes && typeof s.dishes === 'object') ? s.dishes : {};
    const normDish = (d) => ({
        level: Math.max(1, Math.min(15, Math.floor(Number((d && d.level) || 1)))),
        exp: Math.max(0, Math.floor(Number((d && d.exp) || 0)))
    });

    // 單人起始 9×9；雙人合夥店固定 12×12（左側 gx=0..5 歸 A 玩家、右側 gx=6..11 歸 B 玩家）
    const isF2Scope = String(scopeId || '').endsWith(':f2');
    const uidPrefix = isF2Scope ? 'f2_' : '';
    const starterLayout = isCoopDoc
        ? (isF2Scope
            ? [
                { uid: `${uidPrefix}st_coop_a_stove`, id: 'grill_station', gx: 2, gy: 0, level: 1, rot: 0 },
                { uid: `${uidPrefix}st_coop_a_counter`, id: 'food_display_counter', gx: 2, gy: 3, level: 1, rot: 0 },
                { uid: `${uidPrefix}st_coop_b_stove`, id: 'grill_station', gx: 9, gy: 0, level: 1, rot: 0 },
                { uid: `${uidPrefix}st_coop_b_counter`, id: 'food_display_counter', gx: 9, gy: 3, level: 1, rot: 0 }
            ]
            : [
                { uid: `${uidPrefix}st_coop_a_stove`, id: 'grill_station', gx: 2, gy: 0, level: 1, rot: 0 },
                { uid: `${uidPrefix}st_coop_a_counter`, id: 'food_display_counter', gx: 2, gy: 3, level: 1, rot: 0 },
                { uid: `${uidPrefix}st_coop_a_table`, id: 'bistro_round_table', gx: 2, gy: 8, level: 1, rot: 0 },
                { uid: `${uidPrefix}st_coop_b_stove`, id: 'grill_station', gx: 9, gy: 0, level: 1, rot: 0 },
                { uid: `${uidPrefix}st_coop_b_counter`, id: 'food_display_counter', gx: 9, gy: 3, level: 1, rot: 0 },
                { uid: `${uidPrefix}st_coop_b_table`, id: 'bistro_round_table', gx: 9, gy: 8, level: 1, rot: 0 }
            ])
        : [
            { uid: `${uidPrefix}st_stove_1`, id: 'grill_station', gx: 2, gy: 0, level: 1, rot: 0 },
            { uid: `${uidPrefix}st_counter_1`, id: 'food_display_counter', gx: 4, gy: 3, level: 1, rot: 0 },
            { uid: `${uidPrefix}st_table_1`, id: 'bistro_round_table', gx: 4, gy: 7, level: 1, rot: 0 }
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
    const sourceLayout = isF2Scope ? (Array.isArray(rawLayout) ? rawLayout : []) : (hasCustomLayout ? rawLayout : starterLayout);
    const gridRows = rsGetGridRows(gridSize);
    // 偵測是否為舊版（雙 1 排禁止區，外場起點在 gy=4 或 5）存檔，若是則自動往下平移 2 排以完整保留所有既有家具
    const needsLegacyBandShift = !isF2Scope && hasCustomLayout && sourceLayout.some(it => {
        if (!it || typeof it !== 'object') return false;
        const m = RS_EQUIP_MAP[String(it.id || '').trim()];
        const rawY = Math.floor(Number(it.gy || 0));
        return (m && m.zone === 'pass' && rawY === 2) || (m && m.zone === 'dining' && (rawY === 4 || rawY === 5));
    });

    const usedCells = new Set();
    const cleanLayout = [];
    const findNearestFallbackCell = (preferGx, preferGy, zoneName) => {
        const minY = zoneName === 'kitchen' ? RS_KITCHEN_ROW : (zoneName === 'pass' ? (isF2Scope ? 2 : RS_PASS_START_ROW) : RS_DINING_START_ROW);
        const maxY = zoneName === 'kitchen' ? RS_KITCHEN_ROW : (zoneName === 'pass' ? (isF2Scope ? 3 : RS_PASS_END_ROW) : gridRows - 1);
        const _fbHalf = Math.floor(gridSize / 2);
        const minX = (isCoopDoc && preferGx >= _fbHalf) ? _fbHalf : 0;
        const maxX = (isCoopDoc && preferGx < _fbHalf) ? Math.max(0, _fbHalf - 1) : (gridSize - 1);
        let best = null;
        let bestDist = 999999;
        for (let y = minY; y <= maxY; y++) {
            for (let x = minX; x <= maxX; x++) {
                if (isF2Scope && ((typeof rsF2IsBigTableOrChairZone === 'function' && rsF2IsBigTableOrChairZone(x, y, gridSize)) || (typeof rsF2IsInsideBigTable === 'function' && rsF2IsInsideBigTable(x, y, gridSize)))) continue;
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
        .filter(it => !(isF2Scope && isCoopDoc && rsIsLegacyF2CoopTableItem(it)))
        .forEach((it, idx) => {
            const eid = String(it.id).trim();
            const meta = RS_EQUIP_MAP[eid];
            let gx = Math.max(0, Math.min(gridSize - 1, Math.floor(Number(it.gx || 0))));
            let gy = Math.max(0, Math.min(gridRows - 1, Math.floor(Number(it.gy || 0))));
            if (meta && meta.zone === 'kitchen') {
                gy = RS_KITCHEN_ROW;
            } else if (meta && meta.zone === 'pass') {
                if (isF2Scope) {
                    if (gy !== 2 && gy !== 3) gy = 2;
                } else if (gy < RS_PASS_START_ROW || gy > RS_PASS_END_ROW) {
                    gy = RS_PASS_START_ROW;
                }
            } else if (meta && meta.zone === 'dining') {
                if (needsLegacyBandShift) {
                    gy = Math.min(gridRows - 1, gy + 2);
                }
                if (gy < RS_DINING_START_ROW) {
                    gy = Math.min(gridRows - 1, RS_DINING_START_ROW);
                }
            } else if ((typeof rsIsBlockedRowForFloor === 'function' ? rsIsBlockedRowForFloor(gy, isF2Scope) : rsIsBlockedRow(gy))) {
                gy = Math.min(gridRows - 1, RS_DINING_START_ROW);
            }
            let cellKey = `${gx}_${gy}`;
            const _collidesF2BigTbl = Boolean(isF2Scope && meta && meta.zone === 'dining' && ((typeof rsF2IsBigTableOrChairZone === 'function' && rsF2IsBigTableOrChairZone(gx, gy, gridSize)) || (typeof rsF2IsInsideBigTable === 'function' && rsF2IsInsideBigTable(gx, gy, gridSize))));
            if (usedCells.has(cellKey) || _collidesF2BigTbl) {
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
        unlockedChefs: (isCoopDoc && !isF2Scope)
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
        unlockedWaiters: (isCoopDoc && !isF2Scope)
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
            sakura_wagashi_set: normDish(rawDishes.sakura_wagashi_set),
            f2_tamago: normDish(rawDishes.f2_tamago),
            f2_salmon_nigiri: normDish(rawDishes.f2_salmon_nigiri),
            f2_shrimp_handroll: normDish(rawDishes.f2_shrimp_handroll),
            f2_chawanmushi: normDish(rawDishes.f2_chawanmushi),
            f2_scallop_aburi: normDish(rawDishes.f2_scallop_aburi),
            f2_unagi_sushi: normDish(rawDishes.f2_unagi_sushi),
            f2_otoro_nigiri: normDish(rawDishes.f2_otoro_nigiri),
            f2_uni_gunkan: normDish(rawDishes.f2_uni_gunkan)
        },
        layoutItems: cleanLayout.slice(0, 140),
        ...(isCoopDoc ? {
            isCoopShop: true,
            ...(s.roomId ? { roomId: String(s.roomId).trim() } : {}),
            ...(Array.isArray(s.members) && s.members.length > 0 ? { members: s.members.map(m => String(m || '').trim()).filter(Boolean) } : {}),
            layoutItemsA: cleanLayout.filter(it => Math.floor(Number(it.gx || 0)) < Math.floor(gridSize / 2)).slice(0, 70),
            layoutItemsB: cleanLayout.filter(it => Math.floor(Number(it.gx || 0)) >= Math.floor(gridSize / 2)).slice(0, 70)
        } : {}),
        storedItems: rawStoredArr
            .filter(it => it && typeof it === 'object' && it.id && Boolean(RS_EQUIP_MAP[String(it.id).trim()]))
            .filter(it => !(isF2Scope && isCoopDoc && rsIsLegacyF2CoopTableItem(it)))
            .map((it, idx) => ({
                uid: String(it.uid || `wh_${idx}_${Date.now()}`),
                id: String(it.id).trim(),
                level: Math.max(1, Math.min(5, Math.floor(Number(it.level || 1)))),
                rot: Math.max(0, Math.min(3, Math.floor(Number(it.rot || 0))))
            }))
            .slice(0, 200),
        simState: s.simState || s.simSnapshot || null,
        floor2Unlocked: Boolean(s.floor2Unlocked),
        floor2: (() => {
            if (isAdminForcedLower && !baseObj.floor2) return null;
            const bF2 = (baseObj && baseObj.floor2 && typeof baseObj.floor2 === 'object') ? baseObj.floor2 : null;
            const lF2 = (localSnap && localSnap.floor2 && typeof localSnap.floor2 === 'object') ? localSnap.floor2 : null;
            const sF2 = (s && s.floor2 && typeof s.floor2 === 'object') ? s.floor2 : null;
            if (!bF2 && !lF2 && !sF2) return null;
            const bF2Override = Number((bF2 && bF2.adminOverrideAt) || 0);
            const lF2Updated = Number((lF2 && lF2.updatedAt) || 0);
            if (bF2Override > 0 && bF2Override >= lF2Updated) {
                return isCoopDoc ? rsStripLegacyF2CoopTablesFromDoc(bF2) : { ...bF2 };
            }
            return rsMergeFloor2Monotonic([bF2, lF2, sF2], isCoopDoc);
        })(),
        f2BoughtChairs: Math.max(0, Math.min(24, Math.floor(Number(s.f2BoughtChairs ?? 2)))),
        f2ChairLevels: (() => {
            const cnt = Math.max(0, Math.min(24, Math.floor(Number(s.f2BoughtChairs ?? 2))));
            const rawArr = rsToArray(s.f2ChairLevels);
            const res = [];
            for (let i = 0; i < cnt; i++) {
                res.push(Math.max(1, Math.min(5, Math.floor(Number(rawArr[i] || 1)))));
            }
            return res;
        })(),
        f2BeltSlots: Math.max(4, Math.min(12, Math.floor(Number(s.f2BeltSlots ?? 4)))),
        f2BigTableLv: Math.max(1, Math.min(5, Math.floor(Number(s.f2BigTableLv ?? 1)))),
        f2BeltAbilityLv: Math.max(1, Math.min(5, Math.floor(Number(s.f2BeltAbilityLv ?? 1)))),
        f2BeltTargetCount: Math.max(4, Math.min(12, Math.floor(Number(s.f2BeltSlots ?? 4)))),
        f2UnlockedDishes: (() => {
            const set = new Set(['f2_tamago']);
            rsToArray(s.f2UnlockedDishes).forEach(x => { const v = String(x || '').trim(); if (v) set.add(v); });
            return Array.from(set);
        })(),
        f2UnlockedEquips: (() => {
            const set = new Set(['f2_grill_station', 'f2_food_display_counter']);
            rsToArray(s.f2UnlockedEquips).forEach(x => { const v = String(x || '').trim(); if (v) set.add(v); });
            return Array.from(set);
        })(),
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

function rsResolveFloorCafeView(rootCafe, scopeId, isCoopDoc = false) {
    if (rsActiveFloor !== 2) return rootCafe;
    const rawF2 = (rootCafe && rootCafe.floor2 && typeof rootCafe.floor2 === 'object') ? { ...rootCafe.floor2 } : {};
    // 2F 僅共用 coins、exp（以及雙人店房間識別資訊），其餘所有擺設、倉庫、擴建、員工、食譜與模擬狀態皆獨立
    rawF2.coins = Number((rootCafe && rootCafe.coins) || 0);
    rawF2.exp = Number((rootCafe && rootCafe.exp) || 0);
    rawF2.floor2Unlocked = true;
    if (isCoopDoc) {
        rawF2.isCoopShop = true;
        if (rootCafe && rootCafe.roomId) rawF2.roomId = rootCafe.roomId;
        if (rootCafe && Array.isArray(rootCafe.members)) rawF2.members = rootCafe.members;
        if (rootCafe && rootCafe.coopCheerExpiresAtMs) {
            rawF2.coopCheerExpiresAtMs = rootCafe.coopCheerExpiresAtMs;
            rawF2.coopCheerById = rootCafe.coopCheerById;
            rawF2.coopCheerByName = rootCafe.coopCheerByName;
            rawF2.coopCheerAtMs = rootCafe.coopCheerAtMs;
        }
    }
    const f2Norm = rsNormalizeCafeDoc(rawF2, false, `${scopeId}:f2`);
    f2Norm.floor2Unlocked = true;
    return f2Norm;
}

function rsGetActiveContext() {
    const isVisiting = Boolean(farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId);
    if (isVisiting && farmState.viewingFarm) {
        const doc = farmState.viewingFarm;
        const rawVisitCafe = (doc.streetsCafe && typeof doc.streetsCafe === 'object') ? { ...doc.streetsCafe } : {};
        if (!rawVisitCafe.prankSquatter && doc.prankSquatter && typeof doc.prankSquatter === 'object') {
            rawVisitCafe.prankSquatter = doc.prankSquatter;
        }
        const isVisitCoop = Boolean(
            String(farmState.viewingOwnerId || '').startsWith('coop__')
            || rawVisitCafe.isCoopShop
        );
        const rootVisitCafe = rsNormalizeCafeDoc(rawVisitCafe, false, `visit:${farmState.viewingOwnerId}`);
        const effVisitF2 = Boolean(rsActiveFloor === 2 && rootVisitCafe.floor2Unlocked);
        const cafe = effVisitF2
            ? rsResolveFloorCafeView(rootVisitCafe, `visit:${farmState.viewingOwnerId}`, isVisitCoop)
            : rootVisitCafe;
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
            personalCafe: myPersonalCafeV,
            floor: effVisitF2 ? 2 : 1,
            isFloor2: effVisitF2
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
        const rootCoopCafe = rsNormalizeCafeDoc({ ...rsCachedCoopDoc, isCoopShop: true }, false, `coop:${rsCachedCoopRoomId}`);
        const effCoopF2 = Boolean(rsActiveFloor === 2 && rootCoopCafe.floor2Unlocked);
        const coopCafe = effCoopF2
            ? rsResolveFloorCafeView(rootCoopCafe, `coop:${rsCachedCoopRoomId}`, true)
            : rootCoopCafe;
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
            personalCafe: myPersonalCafeC,
            floor: effCoopF2 ? 2 : 1,
            isFloor2: effCoopF2
        };
    }

    const myDoc = farmState.myFarm || {};
    const rawMyCafe = (myDoc.streetsCafe && typeof myDoc.streetsCafe === 'object') ? { ...myDoc.streetsCafe } : {};
    if (!rawMyCafe.prankSquatter && myDoc.prankSquatter && typeof myDoc.prankSquatter === 'object') {
        rawMyCafe.prankSquatter = myDoc.prankSquatter;
    }
    const rootMyCafe = rsNormalizeCafeDoc(rawMyCafe, true, `personal:${farmState.playerId || ""}`);
    const effPersonalF2 = Boolean(rsActiveFloor === 2 && rootMyCafe.floor2Unlocked);
    const myCafe = effPersonalF2
        ? rsResolveFloorCafeView(rootMyCafe, `personal:${farmState.playerId || ""}`, false)
        : rootMyCafe;
    return {
        mode: 'personal',
        canEdit: !farmState.isReadOnlyGuest && Boolean(farmState.myFarm),
        ownerId: String(farmState.playerId || ''),
        ownerName: String(farmState.nickname || '茶屋店長'),
        coins: myCafe.coins,
        exp: myCafe.exp,
        stageInfo: rsGetStageInfoByExp(myCafe.exp),
        cafe: myCafe,
        personalCafe: myCafe,
        floor: effPersonalF2 ? 2 : 1,
        isFloor2: effPersonalF2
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
        const vb = svgEl && svgEl.viewBox && svgEl.viewBox.baseVal;
        const vbX = (vb && vb.width > 0) ? vb.x : 0;
        const vbY = (vb && vb.height > 0) ? vb.y : 0;
        const vbW = (vb && vb.width > 0) ? vb.width : svgW;
        const vbH = (vb && vb.height > 0) ? vb.height : svgH;
        svgX = vbX + ((clientX - rect.left) / rect.width) * vbW;
        svgY = vbY + ((clientY - rect.top) / rect.height) * vbH;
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
    const _preExistingRoot = (rsActiveMode === 'coop' && rsCachedCoopDoc)
        ? rsCachedCoopDoc
        : ((farmState && farmState.myFarm && farmState.myFarm.streetsCafe && typeof farmState.myFarm.streetsCafe === 'object')
            ? farmState.myFarm.streetsCafe
            : null);
    const isSavingFloor2 = Boolean(
        rsActiveFloor === 2 &&
        _preExistingRoot &&
        _preExistingRoot.floor2Unlocked &&
        !(nextCafe && nextCafe.floor2Unlocked === false)
    );
    if (isSavingFloor2) {
        // 2F 獨立存檔：把 2F 所有擺設、倉庫、員工、擴建、食譜與模擬狀態完整寫進 root.floor2，
        // 1F 主物件只同步共用的 coins、exp 與 floor2Unlocked，絕不覆蓋 1F 任何擺設與物品！
        const {
            floor2: _omitNestedF2,
            floor2Unlocked: _omitF2Flag,
            guestbookNotes: _omitF2Notes,
            prankSquatter: _omitF2Prank,
            ...f2PayloadRaw
        } = (nextCafe && typeof nextCafe === 'object') ? nextCafe : {};
        const f2Payload = {
            ...f2PayloadRaw,
            simState: rsBuildCurrentSimStateObj(true),
            chefEnergy: Math.max(0, Math.min(100, Math.round(rsRestaurantSim.chef.energy))),
            waiterEnergy: Math.max(0, Math.min(100, Math.round(rsRestaurantSim.waiter.energy))),
            updatedAt: nowTs
        };
        if (rsActiveMode === 'coop') {
            const _f2Grid = Math.max(12, Math.floor(Number(f2Payload.gridSize || 12)));
            const _f2EvenGrid = _f2Grid % 2 === 0 ? _f2Grid : _f2Grid - 1;
            const _f2Half = Math.floor(_f2EvenGrid / 2);
            const _f2All = rsToArray(f2Payload.layoutItems).filter(it => it && !rsIsLegacyF2CoopTableItem(it));
            f2Payload.gridSize = _f2EvenGrid;
            f2Payload.isCoopShop = true;
            f2Payload.layoutItemsA = _f2All.filter(it => it && Math.floor(Number(it.gx || 0)) < _f2Half);
            f2Payload.layoutItemsB = _f2All.filter(it => it && Math.floor(Number(it.gx || 0)) >= _f2Half);
            f2Payload.layoutItems = [...f2Payload.layoutItemsA, ...f2Payload.layoutItemsB];
            if (f2Payload.storedItems !== undefined) {
                f2Payload.storedItems = rsToArray(f2Payload.storedItems).filter(it => it && !rsIsLegacyF2CoopTableItem(it));
            }
        }
        const existingRoot = (rsActiveMode === 'coop' && rsCachedCoopDoc)
            ? { ...rsCachedCoopDoc }
            : ((farmState && farmState.myFarm && farmState.myFarm.streetsCafe && typeof farmState.myFarm.streetsCafe === 'object')
                ? { ...farmState.myFarm.streetsCafe }
                : {});
        const resolvedCoins = (typeof nextCoins === 'number')
            ? Math.max(0, Math.floor(nextCoins))
            : Math.max(0, Math.floor(Number(nextCafe.coins ?? existingRoot.coins ?? 0)));
        const resolvedExp = (typeof nextExp === 'number')
            ? Math.max(Number(existingRoot.exp || 0), Math.floor(nextExp))
            : Math.max(Number(existingRoot.exp || 0), Math.floor(Number(nextCafe.exp || 0)));
        nextCafe = {
            ...existingRoot,
            coins: resolvedCoins,
            exp: resolvedExp,
            floor2Unlocked: true,
            floor2: f2Payload,
            updatedAt: nowTs
        };
    } else {
        nextCafe.updatedAt = nowTs;
        nextCafe.simState = rsBuildCurrentSimStateObj(false);
        nextCafe.chefEnergy = Math.max(0, Math.min(100, Math.round(rsRestaurantSim.chef.energy)));
        nextCafe.waiterEnergy = Math.max(0, Math.min(100, Math.round(rsRestaurantSim.waiter.energy)));
        if (typeof nextCoins === 'number') {
            nextCafe.coins = Math.max(0, Math.floor(nextCoins));
        }
    }
    if (rsActiveMode === 'coop' && rsCachedCoopRoomId && rsCachedCoopDoc) {
        const activeRoomId = String(rsCachedCoopRoomId || '').trim();
        const myIdForCoop = String((typeof farmState !== 'undefined' && farmState.playerId) || '').trim();
        if (!rsMyCoopLock || String(rsMyCoopLock.roomId || '').trim() !== activeRoomId) {
            return false;
        }
        const coopExistingExp = Math.max(0, Number(rsCachedCoopDoc.exp || 0));
        if (typeof nextExp === 'number') {
            nextCafe.exp = Math.max(coopExistingExp, Math.floor(nextExp));
        } else {
            nextCafe.exp = Math.max(coopExistingExp, Math.floor(Number(nextCafe.exp || 0)));
        }

        const sortedMem = Array.isArray(rsCachedCoopDoc.members) && rsCachedCoopDoc.members.length >= 2
            ? rsCachedCoopDoc.members.map(m => String(m || '').trim())
            : activeRoomId.split('__');
        const mySide = sortedMem[1] === myIdForCoop ? 'B' : 'A';
        const myNickForCoop = String(farmState.nickname || (farmState.myFarm && farmState.myFarm.ownerName) || `店長_${myIdForCoop.slice(-4)}`).trim();
        const mgrLastActive = releaseCoopManagerLock ? 0 : Math.max(_rsCoopMyLastActiveAt || 0, nowTs);
        const outMgrId = releaseCoopManagerLock ? '' : myIdForCoop;
        const outMgrName = releaseCoopManagerLock ? '' : myNickForCoop;
        const presenceField = mySide === 'A' ? 'presenceA' : 'presenceB';

        let patchPayload;
        if (isSavingFloor2) {
            // 雙人店 2F 僅同步 coins/exp/floor2/presence/管理鎖，絕不覆寫搭檔的 1F 佈局或 cheer
            rsCachedCoopDoc = {
                ...rsCachedCoopDoc,
                coins: nextCafe.coins,
                exp: nextCafe.exp,
                floor2Unlocked: true,
                floor2: nextCafe.floor2,
                [presenceField]: nowTs,
                activeManagerId: outMgrId,
                activeManagerName: outMgrName,
                activeManagerLastActiveAt: mgrLastActive,
                updatedAt: nowTs
            };
            patchPayload = {
                coins: nextCafe.coins,
                exp: nextCafe.exp,
                floor2Unlocked: true,
                floor2: nextCafe.floor2,
                [presenceField]: nowTs,
                activeManagerId: outMgrId,
                activeManagerName: outMgrName,
                activeManagerLastActiveAt: mgrLastActive,
                updatedAt: nowTs
            };
        } else {
            const _rawCoopSaveSize = Math.max(RS_COOP_GRID_SIZE, Math.min(RS_COOP_MAX_GRID_SIZE, Math.floor(Number(nextCafe.gridSize || (rsCachedCoopDoc && rsCachedCoopDoc.gridSize) || RS_COOP_GRID_SIZE))));
            nextCafe.gridSize = _rawCoopSaveSize % 2 === 0 ? _rawCoopSaveSize : _rawCoopSaveSize - 1;
            nextCafe.isCoopShop = true;
            const allCoopItems = Array.isArray(nextCafe.layoutItems) ? nextCafe.layoutItems : [];
            const _coopHalf = Math.floor(nextCafe.gridSize / 2);
            const nextLayoutA = allCoopItems.filter(it => it && Math.floor(Number(it.gx || 0)) < _coopHalf);
            const nextLayoutB = allCoopItems.filter(it => it && Math.floor(Number(it.gx || 0)) >= _coopHalf);
            const mergedSideItems = [...nextLayoutA, ...nextLayoutB];
            nextCafe.layoutItems = mergedSideItems;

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
            const { layoutItems: _omitFullLayout, ...sharedPatchFields } = nextCafe;
            patchPayload = {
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
        }
        _rsNormDocCacheKey = '';
        _rsNormDocCacheVal = null;

        if (!silent) renderRestaurantStreetsMainStage();
        else rsSyncTopHudMetrics();
        if (!forceCloud && (nowTs - _rsLastCloudPushAt) < 10000) return true;
        _rsLastCloudPushAt = nowTs;

        // 寫入雲端前確認雙人店配對鎖仍在，防止已遭對方單方面解除的合作房間復活
        if (myIdForCoop && typeof fbGet === 'function') {
            const liveLock = await fbGet(`${RS_COOP_LOCKS_NODE}/${myIdForCoop}`).catch(() => null);
            if (!liveLock || String(liveLock.roomId || '').trim() !== activeRoomId) {
                rsMyCoopLock = null;
                rsCachedCoopDoc = null;
                rsCachedCoopRoomId = '';
                rsSelectedPartnerId = '';
                window._rsSavedCoopFloor = 1;
                rsActiveMode = 'personal';
                rsActiveFloor = (window._rsSavedPersonalFloor === 2) ? 2 : 1;
                if (typeof rsCloseTransientFloorModals === 'function') rsCloseTransientFloorModals();
                else rsResetPlacementSelectionState();
                rsRestaurantSim.hydratedFromSave = false;
                rsHydratedOwnerKey = '';
                renderRestaurantStreetsMainStage();
                if (typeof rsSyncTopHudMetrics === 'function') rsSyncTopHudMetrics();
                return false;
            }
        }
        await fbPatch(`${RS_COOP_NODE}/${activeRoomId}`, patchPayload);
        return true;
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

    if (nextCafe && typeof nextCafe === 'object' && 'simSnapshot' in nextCafe) { delete nextCafe.simSnapshot; }
    rsSaveLocalSnapshot(nextCafe, isSavingFloor2);

    if (!farmState.myFarm) return false;
    farmState.myFarm.streetsCafe = nextCafe;
    if (!silent) renderRestaurantStreetsMainStage();
    else rsSyncTopHudMetrics();
    const { updatedAt: _omitTs, guestbookNotes: _omitNotes, ...comparableCafe } = nextCafe;
    const payloadSig = JSON.stringify(comparableCafe);
    if (!forceCloud && (nowTs - _rsLastCloudPushAt) < 60000) {
        return true;
    }
    if (silent && !forceCloud && payloadSig === _rsLastCloudPayloadSig) {
        return true;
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
                    if (remoteCafe.floor2 && typeof remoteCafe.floor2 === 'object') {
                        const _rootOverrideAt = Number(nextCafe.adminOverrideAt || 0);
                        const _remoteF2BlockedByReset = Boolean(
                            nextCafe.floor2Unlocked === false &&
                            nextCafe.floor2 === null &&
                            _rootOverrideAt > 0 &&
                            _rootOverrideAt >= Number(remoteCafe.floor2.updatedAt || 0)
                        );
                        const curF2 = (nextCafe.floor2 && typeof nextCafe.floor2 === 'object') ? nextCafe.floor2 : {};
                        const curF2Override = Number(curF2.adminOverrideAt || 0);
                        if (_remoteF2BlockedByReset) {
                            nextCafe.floor2 = null;
                            nextCafe.floor2Unlocked = false;
                        } else if (curF2Override > 0 && curF2Override >= Number(remoteCafe.floor2.updatedAt || 0)) {
                            nextCafe.floor2 = curF2;
                        } else {
                            nextCafe.floor2 = rsMergeFloor2Monotonic([remoteCafe.floor2, curF2]);
                        }
                    }
                    if (remoteCafe.dishes && typeof remoteCafe.dishes === 'object') {
                        nextCafe.dishes = rsMergeMonotonicDishes(nextCafe.dishes, remoteCafe.dishes);
                    }
                    if (remoteCafe.prankSquatter && typeof remoteCafe.prankSquatter === 'object' && Number(remoteCafe.prankSquatter.placedAt || 0) > Number((curFarmCafe.prankSquatter && curFarmCafe.prankSquatter.placedAt) || 0)) {
                        nextCafe.prankSquatter = remoteCafe.prankSquatter;
                    }
                    const _localGiftSrc = isSavingFloor2
                        ? ((curFarmCafe.floor2 && typeof curFarmCafe.floor2 === 'object') ? curFarmCafe.floor2 : {})
                        : curFarmCafe;
                    const _remoteGiftSrc = isSavingFloor2
                        ? ((remoteCafe.floor2 && typeof remoteCafe.floor2 === 'object') ? remoteCafe.floor2 : null)
                        : remoteCafe;
                    const _targetGiftDst = isSavingFloor2
                        ? ((nextCafe.floor2 && typeof nextCafe.floor2 === 'object') ? nextCafe.floor2 : null)
                        : nextCafe;
                    if (_remoteGiftSrc && _targetGiftDst && Number(_remoteGiftSrc.friendGiftEnergyAt || 0) > Number(_localGiftSrc.friendGiftEnergyAt || 0)) {
                        const giftedChefE = Math.max(Number(_targetGiftDst.chefEnergy || 0), Number(_remoteGiftSrc.chefEnergy || 0));
                        const giftedWaiterE = Math.max(Number(_targetGiftDst.waiterEnergy || 0), Number(_remoteGiftSrc.waiterEnergy || 0));
                        _targetGiftDst.chefEnergy = giftedChefE;
                        _targetGiftDst.waiterEnergy = giftedWaiterE;
                        _targetGiftDst.stamina = giftedWaiterE;
                        _targetGiftDst.friendGiftEnergyAt = Number(_remoteGiftSrc.friendGiftEnergyAt || 0);
                        rsRestaurantSim.chefs.forEach(c => { c.energy = Math.max(c.energy, giftedChefE); c.exhausted = c.energy <= 0; });
                        rsRestaurantSim.waiters.forEach(w => { w.energy = Math.max(w.energy, giftedWaiterE); w.exhausted = w.energy <= 0; });
                        rsRestaurantSim.chef.energy = rsRestaurantSim.chefs[0].energy;
                        rsRestaurantSim.waiter.energy = rsRestaurantSim.waiters[0].energy;
                        const _remotePetEArr = (_remoteGiftSrc.simState && _remoteGiftSrc.simState.petsEnergy) ? rsToArray(_remoteGiftSrc.simState.petsEnergy) : null;
                        if (_remotePetEArr && Array.isArray(rsRestaurantSim.pets)) {
                            rsRestaurantSim.pets.forEach((pt, idx) => {
                                if (pt && typeof _remotePetEArr[idx] === 'number' && Number.isFinite(_remotePetEArr[idx])) {
                                    pt.energy = Math.max(Number(pt.energy || 0), Math.min(100, Math.round(_remotePetEArr[idx])));
                                    pt.exhausted = pt.energy <= 0;
                                }
                            });
                        }
                        if (_targetGiftDst.simState && typeof _targetGiftDst.simState === 'object') {
                            _targetGiftDst.simState.chefsEnergy = rsRestaurantSim.chefs.map(c => Math.round(c.energy));
                            _targetGiftDst.simState.waitersEnergy = rsRestaurantSim.waiters.map(w => Math.round(w.energy));
                            if (Array.isArray(rsRestaurantSim.pets)) {
                                _targetGiftDst.simState.petsEnergy = [0, 1, 2, 3, 4].map(idx => {
                                    const pt = rsRestaurantSim.pets[idx];
                                    const e = pt && typeof pt.energy === 'number' && Number.isFinite(pt.energy) ? pt.energy : 100;
                                    return Math.max(0, Math.min(100, Math.round(e)));
                                });
                            }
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
            cafeCoins: Math.max(0, Math.floor(Number(cafeWithVisit.coins || 0))),
            cafeExp: Math.max(0, Math.floor(Number(cafeWithVisit.exp || 0))),
            cafePopularity: Math.max(100, Math.floor(Number(cafeWithVisit.popularity || 100))),
            cafeShopName: String(cafeWithVisit.shopName || ''),
            teahouseVisited: true,
            updatedAt: nowTs
        }));
    }
    await Promise.all(persistTasks);
    return true;
}

async function rsExpandGridSize(targetSize) {
    const ctx = rsGetActiveContext();
    if (!ctx.canEdit) return;
    const isCoop = ctx.mode === 'coop';
    const curSize = rsGetGridSize(ctx);
    const expList = (typeof rsGetActiveGridExpansions === 'function') ? rsGetActiveGridExpansions(ctx) : (isCoop ? RS_COOP_GRID_EXPANSIONS : RS_GRID_EXPANSIONS);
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
        showFarmToast('🔒 等級不足', `解鎖 ${exp.size}×${exp.size} 需達到 Lv.${exp.unlockLv}（解鎖費 $${exp.price.toLocaleString()}）！`);
        return;
    }
    const myCoins = Math.max(0, Number(ctx.coins || 0));
    if (myCoins < exp.price) {
        showFarmToast('💵 資金不足', `解鎖 ${exp.size}×${exp.size} 需要 $${exp.price.toLocaleString()}！${rsGetInsufficientFundsHint()}`);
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
    if (typeof _rsNormDocCacheKey !== 'undefined') {
        _rsNormDocCacheKey = '';
        _rsNormDocCacheVal = null;
    }
    await rsPersistState(cafe, myCoins - exp.price, null, false, true);
    showFarmToast(
        `🎉 場地成功擴建至 ${exp.size}×${exp.size}！`,
        ctx.isFloor2
            ? `2F 迴轉大桌與外圍空間已同步擴大，進度已自動保存！`
            : `內場 ${exp.size}×1・禁止區 ${exp.size}×2・出餐區 ${exp.size}×1・禁止區 ${exp.size}×2・外場 ${exp.size}×${exp.size - 6}，進度已自動保存！`
    );
}

function rsGetInsufficientFundsHint() {
    const _hCtx = (typeof rsGetActiveContext === 'function') ? rsGetActiveContext() : null;
    const _isF2Hint = Boolean(_hCtx && _hCtx.isFloor2);
    const _btnLabel = _isF2Hint ? '疊盤' : '老闆結帳';
    const pendingTips = Math.max(0, Math.round(Number((typeof rsRestaurantSim !== 'undefined' && rsRestaurantSim.pendingTipsCoins) || 0)));
    if (pendingTips > 0) {
        return `💡 櫃檯還有 $${pendingTips} 待領營業額，請點擊上方「${_btnLabel}+$${pendingTips}」領取資金！`;
    }
    return `💡 可點擊上方「${_btnLabel}+$」領取櫃檯營業額，或等待顧客結帳賺取資金！`;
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
    const _upBounds = rsGetCoopZoneBounds(ctx);
    if (_upBounds.isCoop && !rsIsGxAllowedInCoop(ctx, target.gx)) {
        showFarmToast('🚧 無法操作對方設備', `你只能升級己方 ${_upBounds.side} 區（第 ${_upBounds.gxMin + 1}～${_upBounds.gxMax + 1} 格）的設備！`);
        return;
    }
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
            const _clickGridSize = rsGetGridSize(ctx);
            const isKitchen = gy === RS_KITCHEN_ROW;
            const isPassBand = (typeof rsIsPassRowForFloor === 'function') ? rsIsPassRowForFloor(gy, ctx.isFloor2) : (gy >= RS_PASS_START_ROW && gy <= RS_PASS_END_ROW);
            const _inF2BigTableClick = Boolean(ctx.isFloor2 && ((typeof rsF2IsBigTableOrChairZone === 'function' && rsF2IsBigTableOrChairZone(gx, gy, _clickGridSize)) || (typeof rsF2IsInsideBigTable === 'function' && rsF2IsInsideBigTable(gx, gy, _clickGridSize))));
            const isBlockedBand = ((typeof rsIsBlockedRowForFloor === 'function') ? rsIsBlockedRowForFloor(gy, ctx.isFloor2) : rsIsBlockedRow(gy)) || _inF2BigTableClick;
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
        const _placeGridSize = rsGetGridSize(ctx);
        const _isBlkPlace = (typeof rsIsBlockedRowForFloor === 'function') ? rsIsBlockedRowForFloor(gy, ctx.isFloor2) : rsIsBlockedRow(gy);
        const _inF2BigTablePlace = Boolean(ctx.isFloor2 && ((typeof rsF2IsBigTableOrChairZone === 'function' && rsF2IsBigTableOrChairZone(gx, gy, _placeGridSize)) || (typeof rsF2IsInsideBigTable === 'function' && rsF2IsInsideBigTable(gx, gy, _placeGridSize))));
        if (_isBlkPlace || _inF2BigTablePlace) {
            showRsFloatingNotice(_inF2BigTablePlace ? '🚫 迴轉大桌與吧台椅範圍不可擺放' : '🚫 禁止區隔離走道不可擺放', 'red');
            return;
        }
        if (meta.zone === 'kitchen' && gy !== RS_KITCHEN_ROW) {
            showRsFloatingNotice(`🚫 「${meta.name}」限放內場區`, 'red');
            return;
        }
        const _isPassPlace = (typeof rsIsPassRowForFloor === 'function') ? rsIsPassRowForFloor(gy, ctx.isFloor2) : (gy >= RS_PASS_START_ROW && gy <= RS_PASS_END_ROW);
        if (meta.zone === 'pass' && !_isPassPlace) {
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
            showRsFloatingNotice(`🔒 需達到 Lv.${meta.unlockLv} 才能解鎖`, 'red');
            return;
        }
        if (typeof rsIsEquipUnlockedForCtx === 'function' && !rsIsEquipUnlockedForCtx(ctx, meta)) {
            showRsFloatingNotice(`🔒 請先於商店花費 $${Number(meta.unlockPrice || 0).toLocaleString()} 解鎖「${meta.name}」`, 'red');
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
    const _stBounds = rsGetCoopZoneBounds(ctx);
    if (_stBounds.isCoop && !rsIsGxAllowedInCoop(ctx, target.gx)) {
        showFarmToast('🚧 無法收起對方設備', `你只能收納己方 ${_stBounds.side} 區（第 ${_stBounds.gxMin + 1}～${_stBounds.gxMax + 1} 格）的設備！`);
        return;
    }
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
    const _rmBounds = rsGetCoopZoneBounds(ctx);
    if (_rmBounds.isCoop && !rsIsGxAllowedInCoop(ctx, removed.gx)) {
        showFarmToast('🚧 無法變賣對方設備', `你只能變賣己方 ${_rmBounds.side} 區（第 ${_rmBounds.gxMin + 1}～${_rmBounds.gxMax + 1} 格）的設備！`);
        return;
    }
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

// 已停用舊版無消耗研發介面，避免透過 Console 無限刷取金幣／經驗／熟練度
async function rsCookDish() { return; }
function rsQuickCookCurrentDish() { return; }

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
    if (!ctx.isFloor2) {
        if (ctx.mode === 'coop' && rsCachedCoopDoc) {
            rsCachedCoopDoc = { ...rsCachedCoopDoc, [levelsKey]: curLevels };
        } else if (farmState && farmState.myFarm && farmState.myFarm.streetsCafe) {
            farmState.myFarm.streetsCafe = { ...farmState.myFarm.streetsCafe, [levelsKey]: curLevels };
        }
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
    const _actR1 = rsGetActiveDishRecipes(ctx);
    const dish = _actR1.find(r => r.id === dishId) || _actR1[0];
    if (!dish) return;
    if (typeof rsIsDishUnlockedForCtx === 'function' && !rsIsDishUnlockedForCtx(ctx, dish)) {
        showFarmToast('🔒 尚未解鎖此食材', ctx.stageInfo.lv < dish.unlockLv ? `「${dish.name}」需達 Lv.${dish.unlockLv}！` : `請先花費 $${Number(dish.unlockPrice || 0).toLocaleString()} 解鎖「${dish.name}」！`);
        return;
    }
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
    const unlockedList = (typeof rsGetUnlockedDishRecipes === 'function') ? rsGetUnlockedDishRecipes(ctx) : rsGetActiveDishRecipes(ctx).filter(r => ctx.stageInfo.lv >= r.unlockLv);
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
    const ctx = rsGetActiveContext();
    const qty = Math.max(1, Math.min(999, Math.floor(Number(inputEl.value) || 1)));
    if (_rsCustomRestockMode === 'all') {
        const unlockedList = (typeof rsGetUnlockedDishRecipes === 'function') ? rsGetUnlockedDishRecipes(ctx) : rsGetActiveDishRecipes(ctx).filter(r => ((ctx && ctx.stageInfo) ? ctx.stageInfo.lv : 1) >= r.unlockLv);
        const perUnitSum = unlockedList.reduce((sum, r) => sum + rsGetUnitCostPrice(r), 0);
        const totalCost = perUnitSum * qty;
        previewEl.textContent = `已解鎖 ${unlockedList.length} 項商品 × 各買 ${qty} 份（單輪成本 $${perUnitSum}）＝ 總計 $${totalCost.toLocaleString()}`;
        return;
    }
    const _actRecsC = rsGetActiveDishRecipes(ctx);
    const dish = _actRecsC.find(r => r.id === _rsCustomRestockDishId) || _actRecsC[0];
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
    const tiers = rsGetStaffUnlockTiers(role, ctx.mode === 'coop', ctx.isFloor2);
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
    if (target === 'pet') {
        const curUnlockedPets = Math.max(0, Math.min(5, Math.floor(Number(ctx.cafe.unlockedPets || 0))));
        if (curUnlockedPets <= 0) {
            showFarmToast('🐾 尚未解鎖招財貓', `目前${ctx.isFloor2 ? ' 2F 迴轉壽司' : ' 1F 茶屋'}尚未解鎖招財貓寵物，無法使用「${meal.name}」（未消耗）。`);
            return;
        }
    }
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
    const unlockedDishes = (typeof rsGetUnlockedDishRecipes === 'function') ? rsGetUnlockedDishRecipes(ctx) : rsGetActiveDishRecipes(ctx).filter(d => curLv >= d.unlockLv);
    let availableDish = null;
    if (ctx.isFloor2) {
        const beltPlatesC = Array.isArray(rsRestaurantSim.conveyorPlates) ? rsRestaurantSim.conveyorPlates : [];
        if (beltPlatesC.length === 0) return false;
        const pickPl = beltPlatesC[Math.floor(Math.random() * beltPlatesC.length)];
        availableDish = unlockedDishes.find(d => d.id === pickPl.dishId) || unlockedDishes[0];
        if (!availableDish) return false;
    } else {
        const stockedDishes = unlockedDishes.filter(d => Math.max(0, Number(rsRestaurantSim.stock[d.id] ?? 0)) > 0);
        if (stockedDishes.length === 0) return false;
        availableDish = stockedDishes[Math.floor(Math.random() * stockedDishes.length)];
        const curStock = Math.max(0, Number(rsRestaurantSim.stock[availableDish.id] ?? 0));
        rsRestaurantSim.stock[availableDish.id] = curStock - 1;
    }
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

    const unlockedDishes = (typeof rsGetUnlockedDishRecipes === 'function') ? rsGetUnlockedDishRecipes(ctx) : rsGetActiveDishRecipes(ctx).filter(d => curLv >= d.unlockLv);
    let groupDish = null;
    if (ctx.isFloor2) {
        const beltPlatesT = Array.isArray(rsRestaurantSim.conveyorPlates) ? rsRestaurantSim.conveyorPlates : [];
        if (beltPlatesT.length < Math.min(2, groupSize)) return false;
        const pickPl = beltPlatesT[Math.floor(Math.random() * beltPlatesT.length)];
        groupDish = unlockedDishes.find(d => d.id === pickPl.dishId) || unlockedDishes[0];
        if (!groupDish) return false;
    } else {
        const eligibleGroupDishes = unlockedDishes.filter(d => Math.max(0, Number(rsRestaurantSim.stock[d.id] ?? 0)) >= groupSize);
        if (eligibleGroupDishes.length === 0) return false;
        groupDish = (typeof rsPickWeightedDishForGuest === 'function')
            ? rsPickWeightedDishForGuest(eligibleGroupDishes, null)
            : eligibleGroupDishes[Math.floor(Math.random() * eligibleGroupDishes.length)];
        if (!groupDish) return false;
        rsRestaurantSim.stock[groupDish.id] = Math.max(0, Number(rsRestaurantSim.stock[groupDish.id] ?? 0)) - groupSize;
    }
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
    const isF2Mascot = Boolean(ctx && ctx.isFloor2);
    let startGx = isF2Mascot ? 1.5 : (1.2 + Math.random() * (gridSize - 2.4));
    let startGy = isF2Mascot ? 4.35 : (RS_DINING_START_ROW + 0.5 + Math.random() * Math.max(1, gridRows - RS_DINING_START_ROW - 1.2));
    if (isF2Mascot) {
        for (let attempt = 0; attempt < 10; attempt++) {
            const tx = 0.8 + Math.random() * (gridSize - 1.6);
            const ty = 4.2 + Math.random() * Math.max(1, gridRows - 4.8);
            if (typeof rsF2IsInsideBigTable !== 'function' || !rsF2IsInsideBigTable(tx, ty, gridSize)) {
                startGx = tx;
                startGy = ty;
                break;
            }
        }
    }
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
    if (typeof rsIsLocalTestEnv === 'function' && !rsIsLocalTestEnv()) return;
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
if (typeof rsIsLocalTestEnv === 'function' && rsIsLocalTestEnv()) {
    window.rsLocalTestResetPrankCooldown = rsLocalTestResetPrankCooldown;
}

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
    const isCoopTarget = hostId.startsWith('coop__');
    const coopRoomId = isCoopTarget ? hostId.slice('coop__'.length) : '';
    const latestHostRaw = await fbGet(isCoopTarget ? `${RS_COOP_NODE}/${coopRoomId}` : `${FARM_ROOT_NODE}/${hostId}`);
    const hostDoc = (latestHostRaw && typeof latestHostRaw === 'object')
        ? (isCoopTarget ? { ...farmState.viewingFarm, streetsCafe: latestHostRaw } : latestHostRaw)
        : farmState.viewingFarm;
    const hostCafe = rsNormalizeCafeDoc(hostDoc.streetsCafe, false, isCoopTarget ? `coop:${coopRoomId}` : `visit:${hostId}`);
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

    if (isCoopTarget && coopRoomId) {
        await fbPatch(`${RS_COOP_NODE}/${coopRoomId}`, {
            popularity: nextPop,
            likesCount: nextLikes,
            updatedAt: nowTs
        });
    } else {
        const prevLogs = Array.isArray(hostDoc.logs) ? hostDoc.logs.slice(0, 19) : [];
        await fbPatch(`${FARM_ROOT_NODE}/${hostId}`, {
            'streetsCafe/popularity': nextPop,
            'streetsCafe/likesCount': nextLikes,
            'streetsCafe/updatedAt': nowTs,
            logs: [{ text: `👍 ${farmState.nickname} 幫你的門店按讚推薦，人氣 +${popGain}！`, time: timeStr, ts: nowTs }, ...prevLogs],
            updatedAt: nowTs
        });
    }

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
    const _isCoopTargetMeal = hostId.startsWith('coop__');
    const _coopRoomIdMeal = _isCoopTargetMeal ? hostId.slice('coop__'.length) : '';
    const _visitCtxMeal = rsGetActiveContext();
    const _isHostF2Meal = Boolean(_visitCtxMeal && _visitCtxMeal.mode === 'visit' && _visitCtxMeal.isFloor2);
    const latestHostRaw = await fbGet(_isCoopTargetMeal ? `${RS_COOP_NODE}/${_coopRoomIdMeal}` : `${FARM_ROOT_NODE}/${hostId}`);
    const hostDoc = (latestHostRaw && typeof latestHostRaw === 'object')
        ? (_isCoopTargetMeal ? { ...farmState.viewingFarm, streetsCafe: latestHostRaw } : latestHostRaw)
        : farmState.viewingFarm;
    const hostRootCafe = rsNormalizeCafeDoc(hostDoc.streetsCafe, false, _isCoopTargetMeal ? `coop:${_coopRoomIdMeal}` : `visit:${hostId}`);
    const hostCafe = (_isHostF2Meal && hostRootCafe.floor2 && typeof hostRootCafe.floor2 === 'object') ? hostRootCafe.floor2 : hostRootCafe;

    const target = meal.target || 'all';
    const hostUnlockedPets = Math.max(0, Math.min(5, Math.floor(Number(hostCafe.unlockedPets || 0))));
    if (target === 'pet' && hostUnlockedPets <= 0) {
        showFarmToast('🐾 對方尚未解鎖招財貓', `對方${_isHostF2Meal ? ' 2F 迴轉壽司' : ' 1F 茶屋'}目前尚未解鎖招財貓寵物，無法餵食「${meal.name}」（未扣款）。`);
        return;
    }

    const hostSimState = (hostCafe.simState && typeof hostCafe.simState === 'object') ? hostCafe.simState : {};
    const _mChefsEArr = rsToArray(hostSimState.chefsEnergy);
    const _mWaitersEArr = rsToArray(hostSimState.waitersEnergy);
    const _mPetsEArr = rsToArray(hostSimState.petsEnergy);
    const cloudChefE = Math.max(0, Math.min(100, Math.round(Number(
        (typeof _mChefsEArr[0] === 'number')
            ? _mChefsEArr[0]
            : (hostCafe.chefEnergy ?? 100)
    ))));
    const cloudWaiterE = Math.max(0, Math.min(100, Math.round(Number(
        (typeof _mWaitersEArr[0] === 'number')
            ? _mWaitersEArr[0]
            : (hostCafe.waiterEnergy ?? 100)
    ))));
    const simChefE = Math.max(0, Math.min(100, Math.round(Number(rsRestaurantSim.chef.energy ?? cloudChefE))));
    const simWaiterE = Math.max(0, Math.min(100, Math.round(Number(rsRestaurantSim.waiter.energy ?? cloudWaiterE))));
    const curChefE = Math.max(cloudChefE, simChefE);
    const curWaiterE = Math.max(cloudWaiterE, simWaiterE);

    const nextChefE = (target === 'all' || target === 'chef') ? Math.min(100, curChefE + meal.restoreAmount) : curChefE;
    const nextWaiterE = (target === 'all' || target === 'waiter') ? Math.min(100, curWaiterE + meal.restoreAmount) : curWaiterE;
    const nextChefsEnergyArr = [nextChefE, nextChefE, nextChefE, nextChefE, nextChefE];
    const nextWaitersEnergyArr = [nextWaiterE, nextWaiterE, nextWaiterE, nextWaiterE, nextWaiterE];
    const nextPetsEnergyArr = [0, 1, 2, 3, 4].map(idx => {
        const cloudP = (typeof _mPetsEArr[idx] === 'number' && Number.isFinite(_mPetsEArr[idx])) ? Math.round(_mPetsEArr[idx]) : 100;
        const simPt = (Array.isArray(rsRestaurantSim.pets) && rsRestaurantSim.pets[idx]) ? rsRestaurantSim.pets[idx] : null;
        const simP = (simPt && typeof simPt.energy === 'number' && Number.isFinite(simPt.energy)) ? Math.round(simPt.energy) : cloudP;
        const baseP = Math.max(0, Math.min(100, Math.max(cloudP, simP)));
        return target === 'pet' ? Math.min(100, baseP + meal.restoreAmount) : baseP;
    });
    const nextHostSimState = {
        ...hostSimState,
        chefsEnergy: nextChefsEnergyArr,
        waitersEnergy: nextWaitersEnergyArr,
        petsEnergy: nextPetsEnergyArr,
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

    // 同步更新對方對應樓層（1F 或 2F）的角色體力
    if (_isHostF2Meal) {
        hostDoc.streetsCafe = {
            ...hostRootCafe,
            floor2: {
                ...hostCafe,
                stamina: nextWaiterE,
                chefEnergy: nextChefE,
                waiterEnergy: nextWaiterE,
                simState: nextHostSimState,
                updatedAt: nowTs
            },
            updatedAt: nowTs
        };
    } else {
        hostDoc.streetsCafe = {
            ...hostCafe,
            stamina: nextWaiterE,
            chefEnergy: nextChefE,
            waiterEnergy: nextWaiterE,
            simState: nextHostSimState,
            updatedAt: nowTs
        };
    }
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
    if (target === 'pet' && Array.isArray(rsRestaurantSim.pets)) {
        rsRestaurantSim.pets.forEach((pt, idx) => {
            if (!pt) return;
            pt.energy = nextPetsEnergyArr[idx] ?? 100;
            pt.exhausted = pt.energy <= 0;
            pt.statusBubble = `😋 收到${meal.name}！`;
        });
    }
    rsRestaurantSim.chef.energy = nextChefE;
    rsRestaurantSim.waiter.energy = nextWaiterE;
    rsRestaurantSim.chef.exhausted = nextChefE <= 0;
    rsRestaurantSim.waiter.exhausted = nextWaiterE <= 0;

    renderRestaurantStreetsMainStage();

    const prevLogs = Array.isArray(hostDoc.logs) ? hostDoc.logs.slice(0, 19) : [];
    const _mealHostPatchTask = (_isCoopTargetMeal && _coopRoomIdMeal)
        ? (() => {
            const _coopPref = _isHostF2Meal ? 'floor2/' : '';
            return fbPatch(`${RS_COOP_NODE}/${_coopRoomIdMeal}`, {
                [`${_coopPref}stamina`]: nextWaiterE,
                [`${_coopPref}chefEnergy`]: nextChefE,
                [`${_coopPref}waiterEnergy`]: nextWaiterE,
                [`${_coopPref}simState/chefsEnergy`]: nextChefsEnergyArr,
                [`${_coopPref}simState/waitersEnergy`]: nextWaitersEnergyArr,
                [`${_coopPref}simState/petsEnergy`]: nextPetsEnergyArr,
                [`${_coopPref}simState/savedAtMs`]: nowTs,
                [`${_coopPref}friendGiftEnergyAt`]: nowTs,
                ...(_isHostF2Meal ? { [`${_coopPref}updatedAt`]: nowTs } : {}),
                updatedAt: nowTs
            });
        })()
        : (() => {
            const _mealHostBasePath = _isHostF2Meal ? 'streetsCafe/floor2' : 'streetsCafe';
            return fbPatch(`${FARM_ROOT_NODE}/${hostId}`, {
                [`${_mealHostBasePath}/stamina`]: nextWaiterE,
                [`${_mealHostBasePath}/chefEnergy`]: nextChefE,
                [`${_mealHostBasePath}/waiterEnergy`]: nextWaiterE,
                [`${_mealHostBasePath}/simState/chefsEnergy`]: nextChefsEnergyArr,
                [`${_mealHostBasePath}/simState/waitersEnergy`]: nextWaitersEnergyArr,
                [`${_mealHostBasePath}/simState/petsEnergy`]: nextPetsEnergyArr,
                [`${_mealHostBasePath}/simState/savedAtMs`]: nowTs,
                [`${_mealHostBasePath}/friendGiftEnergyAt`]: nowTs,
                [`${_mealHostBasePath}/updatedAt`]: nowTs,
                'streetsCafe/updatedAt': nowTs,
                logs: [{ text: target === 'pet'
                    ? `🐟 ${farmState.nickname} 花費 $${doublePrice} 餵你的${_isHostF2Meal ? '2F 迴轉壽司' : ''}招財貓吃了「${meal.name}」（HP +${meal.restoreAmount}%）！`
                    : `🍱 ${farmState.nickname} 花費 $${doublePrice} 請你的${_isHostF2Meal ? '2F 迴轉壽司' : ''}員工吃了「${meal.name}」！`, time: timeStr, ts: nowTs }, ...prevLogs],
                updatedAt: nowTs
            });
        })();
    await Promise.all([
        fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
            coins: remainCoins,
            'streetsCafe/coins': remainCoins,
            'streetsCafe/updatedAt': nowTs,
            updatedAt: nowTs
        }),
        _mealHostPatchTask
    ]);

    showFarmToast(
        target === 'pet'
            ? `🐟 已餵對方招財貓吃「${meal.name}」（-$${doublePrice}）！`
            : `🍱 已請對方員工吃「${meal.name}」（-$${doublePrice}）！`,
        target === 'pet'
            ? `幫別人買寵物食品為 2 倍價錢；對方招財貓體力已補至 ${nextPetsEnergyArr[0]}%！`
            : `幫別人買食物為 2 倍價錢；對方廚師體力 ${nextChefE}%、接待體力 ${nextWaiterE}%！`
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
    const _isCoopTargetFeed = hostId.startsWith('coop__');
    const _coopRoomIdFeed = _isCoopTargetFeed ? hostId.slice('coop__'.length) : '';
    const _visitCtxFeed = rsGetActiveContext();
    const _isHostF2Feed = Boolean(_visitCtxFeed && _visitCtxFeed.mode === 'visit' && _visitCtxFeed.isFloor2);
    const latestHostRaw = await fbGet(_isCoopTargetFeed ? `${RS_COOP_NODE}/${_coopRoomIdFeed}` : `${FARM_ROOT_NODE}/${hostId}`);
    const hostDoc = (latestHostRaw && typeof latestHostRaw === 'object')
        ? (_isCoopTargetFeed ? { ...farmState.viewingFarm, streetsCafe: latestHostRaw } : latestHostRaw)
        : farmState.viewingFarm;
    const hostRootCafe = rsNormalizeCafeDoc(hostDoc.streetsCafe, false, _isCoopTargetFeed ? `coop:${_coopRoomIdFeed}` : `visit:${hostId}`);
    const hostCafe = (_isHostF2Feed && hostRootCafe.floor2 && typeof hostRootCafe.floor2 === 'object') ? hostRootCafe.floor2 : hostRootCafe;
    const hostSimState = (hostCafe.simState && typeof hostCafe.simState === 'object') ? hostCafe.simState : {};
    const _fChefsEArr = rsToArray(hostSimState.chefsEnergy);
    const _fWaitersEArr = rsToArray(hostSimState.waitersEnergy);
    const cloudChefE = Math.max(0, Math.min(100, Math.round(Number(
        (typeof _fChefsEArr[0] === 'number')
            ? _fChefsEArr[0]
            : (hostCafe.chefEnergy ?? 100)
    ))));
    const cloudWaiterE = Math.max(0, Math.min(100, Math.round(Number(
        (typeof _fWaitersEArr[0] === 'number')
            ? _fWaitersEArr[0]
            : (hostCafe.waiterEnergy ?? 100)
    ))));
    const curChefE = Math.max(cloudChefE, Math.round(Number(rsRestaurantSim.chef.energy ?? cloudChefE)));
    const curWaiterE = Math.max(cloudWaiterE, Math.round(Number(rsRestaurantSim.waiter.energy ?? cloudWaiterE)));
    const nextChefE = Math.min(100, curChefE + 50);
    const nextWaiterE = Math.min(100, curWaiterE + 50);
    const nextChefsEnergyArr = [nextChefE, nextChefE, nextChefE, nextChefE, nextChefE];
    const nextWaitersEnergyArr = [nextWaiterE, nextWaiterE, nextWaiterE, nextWaiterE, nextWaiterE];
    const nextHostSimState = {
        ...hostSimState,
        chefsEnergy: nextChefsEnergyArr,
        waitersEnergy: nextWaitersEnergyArr,
        savedAtMs: nowTs
    };
    const timeStr = new Date(nowTs).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' });

    if (_isHostF2Feed) {
        hostDoc.streetsCafe = {
            ...hostRootCafe,
            floor2: {
                ...hostCafe,
                stamina: nextWaiterE,
                chefEnergy: nextChefE,
                waiterEnergy: nextWaiterE,
                simState: nextHostSimState,
                updatedAt: nowTs
            },
            updatedAt: nowTs
        };
    } else {
        hostDoc.streetsCafe = {
            ...hostCafe,
            stamina: nextWaiterE,
            chefEnergy: nextChefE,
            waiterEnergy: nextWaiterE,
            simState: nextHostSimState,
            updatedAt: nowTs
        };
    }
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
    if (_isCoopTargetFeed && _coopRoomIdFeed) {
        const _coopFeedPref = _isHostF2Feed ? 'floor2/' : '';
        await fbPatch(`${RS_COOP_NODE}/${_coopRoomIdFeed}`, {
            [`${_coopFeedPref}stamina`]: nextWaiterE,
            [`${_coopFeedPref}chefEnergy`]: nextChefE,
            [`${_coopFeedPref}waiterEnergy`]: nextWaiterE,
            [`${_coopFeedPref}simState/chefsEnergy`]: nextChefsEnergyArr,
            [`${_coopFeedPref}simState/waitersEnergy`]: nextWaitersEnergyArr,
            [`${_coopFeedPref}simState/savedAtMs`]: nowTs,
            [`${_coopFeedPref}friendGiftEnergyAt`]: nowTs,
            ...(_isHostF2Feed ? { [`${_coopFeedPref}updatedAt`]: nowTs } : {}),
            updatedAt: nowTs
        });
    } else {
        const _feedHostBasePath = _isHostF2Feed ? 'streetsCafe/floor2' : 'streetsCafe';
        await fbPatch(`${FARM_ROOT_NODE}/${hostId}`, {
            [`${_feedHostBasePath}/stamina`]: nextWaiterE,
            [`${_feedHostBasePath}/chefEnergy`]: nextChefE,
            [`${_feedHostBasePath}/waiterEnergy`]: nextWaiterE,
            [`${_feedHostBasePath}/simState/chefsEnergy`]: nextChefsEnergyArr,
            [`${_feedHostBasePath}/simState/waitersEnergy`]: nextWaitersEnergyArr,
            [`${_feedHostBasePath}/simState/savedAtMs`]: nowTs,
            [`${_feedHostBasePath}/friendGiftEnergyAt`]: nowTs,
            [`${_feedHostBasePath}/updatedAt`]: nowTs,
            'streetsCafe/updatedAt': nowTs,
            logs: [{ text: `⚡ ${farmState.nickname} 來你的${_isHostF2Feed ? '2F 迴轉壽司' : '門店'}幫忙補充體力，全員體力 +50%！`, time: timeStr, ts: nowTs }, ...prevLogs],
            updatedAt: nowTs
        });
    }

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
    if (nextDrawer === 'recipes') {
        rsDraftPriceMultiplier = { ...rsRestaurantSim.priceMultiplier };
    } else if (rsActiveDrawer === 'recipes') {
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
        const _bBounds = rsGetCoopZoneBounds(ctx);
        const cafe = { ...ctx.cafe, layoutItems: [...(ctx.cafe.layoutItems || [])] };
        const upgradePlan = [];
        let totalCost = 0;

        for (let i = 0; i < cafe.layoutItems.length; i++) {
            const it = cafe.layoutItems[i];
            if (!it) continue;
            if (_bBounds.isCoop && !rsIsGxAllowedInCoop(ctx, it.gx)) continue;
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
            showFarmToast('✨ 無可升級設備', _bBounds.isCoop ? `目前己方 ${_bBounds.side} 區所有已擺放設備都已經達到 Lv.${targetLv} 或以上囉！` : `目前所有已擺放設備都已經達到 Lv.${targetLv} 或以上囉！`);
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
        if (!ctx.isFloor2) {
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
    if (!ctx || !ctx.canEdit) return;
    const dish = rsGetActiveDishRecipes(ctx).find(r => r.id === dishId);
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
    if (!ctx || !ctx.canEdit) return;
    const dish = rsGetActiveDishRecipes(ctx).find(r => r.id === dishId);
    if (!dish) return;
    const draftMult = (rsDraftPriceMultiplier && typeof rsDraftPriceMultiplier[dishId] === 'number')
        ? rsDraftPriceMultiplier[dishId]
        : Number(rsRestaurantSim.priceMultiplier[dishId] || 1.0);
    rsRestaurantSim.priceMultiplier[dishId] = Number(draftMult.toFixed(4));
    const savedPrice = rsGetUnitSellPrice(ctx, dish);
    // 僅同步最新定價上雲，不自動領取並清空待領營收／2F 疊盤獎金
    rsFlushLocalProgressNow(true, true, false, false);
    renderRestaurantStreetsMainStage();
    if (typeof showFarmToast === 'function') {
        showFarmToast('💾 定價已保存生效！', `「${dish.name}」最新售價已更新為 $${savedPrice}！`);
    }
}

function rsSetPromoItem(dishId) {
    const ctx = rsGetActiveContext();
    if (!ctx || !ctx.canEdit) return;
    rsRestaurantSim.promoDishId = dishId;
    const recipe = rsGetActiveDishRecipes(ctx).find(r => r.id === dishId);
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
    const _actR2 = rsGetActiveDishRecipes(ctx);
    const dish = _actR2.find(r => r.id === dishId) || _actR2[0];
    if (!dish) return;
    if (typeof rsIsDishUnlockedForCtx === 'function' && !rsIsDishUnlockedForCtx(ctx, dish)) {
        showFarmToast('🔒 尚未解鎖此食材', ctx.stageInfo.lv < dish.unlockLv ? `「${dish.name}」需達 Lv.${dish.unlockLv}！` : `請先花費 $${Number(dish.unlockPrice || 0).toLocaleString()} 解鎖「${dish.name}」！`);
        return;
    }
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
    const unlockedList = (typeof rsGetUnlockedDishRecipes === 'function') ? rsGetUnlockedDishRecipes(ctx) : rsGetActiveDishRecipes(ctx).filter(r => ctx.stageInfo.lv >= r.unlockLv);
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
    const hireFee = 90;
    const myCoins = Math.max(0, Number(ctx.coins || 0));
    if (myCoins < hireFee) {
        showFarmToast('💵 資金不足', `聘僱簽約金需要 $${hireFee}`);
        return;
    }
    sh.hired = true;
    sh.active = true;
    await rsPersistState(ctx.cafe, myCoins - hireFee);
    showFarmToast(`🎉 已聘僱「${sh.label}」`, `每日結算將支付日薪 $${sh.wage}，服務效率大幅提升！`);
});
}

function rsToggleShiftActive(shiftKey) {
    const ctx = rsGetActiveContext();
    if (!ctx || !ctx.canEdit) return;
    const sh = rsRestaurantSim.shifts[shiftKey];
    if (!sh || !sh.hired) return;
    sh.active = !sh.active;
    rsFlushLocalProgressNow(true, true, false, false);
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


if (typeof rsIsLocalTestEnv === 'function' && rsIsLocalTestEnv()) {
    window.rsLocalTestAdjustStats = rsLocalTestAdjustStats;
    window.rsLocalTestApplyCustomInputs = rsLocalTestApplyCustomInputs;
}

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
                        stock: { roll_cake: 12, wagyu_steak: 12, truffle_pasta: 12, rose_latte: 12 },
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
        rsRememberHomeFloorBeforeVisit();
        rsCloseTransientFloorModals();
        rsFlushLocalProgressNow();
        farmState.viewingPureShowcase = rsIsTopOneShowcaseOwner(fid);
        try {
            const rawFriend = await fbGet(`${FARM_ROOT_NODE}/${fid}`);
            const fObj = rsGetFriendsList().find(x => x.id === fid);
            const fallbackNick = (fObj && fObj.nickname) || `街坊_${fid}`;
            farmState.viewingOwnerId = fid;
            farmState.viewingIsFriend = true;
            farmState.viewingFarm = normalizeFarmDoc(rawFriend, fid, fallbackNick);
            rsActiveFloor = 1;
            _rsNormDocCacheKey = '';
            _rsNormDocCacheVal = null;
            rsRestaurantSim.hydratedFromSave = false;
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
        rsCloseTransientFloorModals();
        rsRestoreHomeFloorAfterVisit();
        rsRestaurantSim.hydratedFromSave = false;
        rsHydratedOwnerKey = '';
        _rsNormDocCacheKey = '';
        _rsNormDocCacheVal = null;
        _rsSnapMemCacheKey = '';
        _rsSnapMemCacheObj = null;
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
            rsActiveFloor = 1;
            _rsNormDocCacheKey = '';
            _rsNormDocCacheVal = null;
            rsRestaurantSim.hydratedFromSave = false;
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
                        stock: { roll_cake: 12, wagyu_steak: 12, truffle_pasta: 12, rose_latte: 12 },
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

function rsFlushLocalProgressNow(alsoPushCloud = false, forceCloud = false, releaseCoopManagerLock = false, forceClaimPending = null) {
    try {
        const ctx = rsGetActiveContext();
        if (ctx && ctx.canEdit && ctx.mode !== 'visit') {
            let nextCoins = Number(ctx.coins || 0);
            let nextExp = Number(ctx.exp || 0);
            let nextPop = Number(ctx.cafe.popularity || 100);
            // 關閉/重新整理頁面強制上雲時，自動結算當前樓層尚未點擊領取的營業額與 2F 疊盤獎金，避免進度遺失；僅切換分頁時保留待領額
            const isF2Flush = Boolean(ctx.isFloor2);
            const flushStackCnt = isF2Flush ? Math.max(0, Math.floor(Number(rsRestaurantSim.f2StackedPlates || 0))) : 0;
            const flushStackUnit = (typeof RS_F2_STACK_BONUS_PER_PLATE === 'number') ? RS_F2_STACK_BONUS_PER_PLATE : 5;
            const flushStackBonus = flushStackCnt * flushStackUnit;
            const rawPendingGain = Math.floor(rsRestaurantSim.pendingTipsCoins || 0) + flushStackBonus;
            const shouldAutoClaim = (forceClaimPending === null) ? Boolean(alsoPushCloud && forceCloud) : Boolean(forceClaimPending);
            if (shouldAutoClaim && rawPendingGain > 0) {
                rsRestaurantSim.pendingTipsCoins = 0;
                if (isF2Flush) {
                    rsRestaurantSim.f2StackedPlates = 0;
                    if (flushStackBonus > 0 && rsRestaurantSim.dailyStats) {
                        rsRestaurantSim.dailyStats.revenue = Number(rsRestaurantSim.dailyStats.revenue || 0) + flushStackBonus;
                    }
                }
                nextCoins += rawPendingGain;
                const flushExpRate = isF2Flush
                    ? ((typeof RS_F2_EXP_RATE === 'number') ? RS_F2_EXP_RATE : 0.09)
                    : ((ctx.stageInfo && ctx.stageInfo.lv <= 3) ? 0.22 : 0.12);
                nextExp += Math.max(2, Math.floor(rawPendingGain * flushExpRate));
                nextPop += Math.max(1, Math.floor(rawPendingGain / 35));
            }
            const snapCafe = {
                ...ctx.cafe,
                coins: Math.max(0, Math.floor(nextCoins)),
                exp: Math.max(0, Math.floor(nextExp)),
                popularity: Math.max(100, Math.floor(nextPop)),
                chefEnergy: Math.round(rsRestaurantSim.chef.energy),
                waiterEnergy: Math.round(rsRestaurantSim.waiter.energy),
                simState: rsBuildCurrentSimStateObj(isF2Flush)
            };
            if (ctx.mode !== 'coop') {
                if (isF2Flush) {
                    const existingRootFlush = (typeof farmState !== 'undefined' && farmState.myFarm && farmState.myFarm.streetsCafe && typeof farmState.myFarm.streetsCafe === 'object')
                        ? { ...farmState.myFarm.streetsCafe }
                        : {};
                    const {
                        floor2: _omitNestedF2Fl,
                        floor2Unlocked: _omitF2FlagFl,
                        guestbookNotes: _omitF2NotesFl,
                        prankSquatter: _omitF2PrankFl,
                        ...f2SnapPayload
                    } = snapCafe;
                    f2SnapPayload.updatedAt = Date.now();
                    const mergedRootFlush = {
                        ...existingRootFlush,
                        coins: snapCafe.coins,
                        exp: Math.max(Number(existingRootFlush.exp || 0), snapCafe.exp),
                        floor2Unlocked: true,
                        floor2: f2SnapPayload
                    };
                    if (typeof farmState !== 'undefined' && farmState.myFarm) {
                        farmState.myFarm.streetsCafe = mergedRootFlush;
                    }
                    rsSaveLocalSnapshot(mergedRootFlush, true);
                } else {
                    rsSaveLocalSnapshot(snapCafe);
                }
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
        if (typeof rsActiveMode !== 'undefined' && rsActiveMode === 'coop' && typeof rsReleaseCoopManagerAndReturnPersonal === 'function') {
            rsReleaseCoopManagerAndReturnPersonal();
        } else {
            rsFlushLocalProgressNow(true, true, false, false);
        }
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
            rsFlushLocalProgressNow(true, true, false, false);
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


// ==================== 🍣 2F 迴轉壽司：樓層切換、解鎖彈窗與音效 ====================
function rsF2GetUnlockCacheKey(ctx) {
    const scope = (ctx && ctx.mode === 'coop')
        ? `coop_${ctx.roomId || ''}`
        : `personal_${(ctx && ctx.ownerId) || (typeof farmState !== 'undefined' && farmState && farmState.playerId) || ''}`;
    return `yuelao_rs_f2_unlocked_${scope}`;
}

function rsIsFloor2Unlocked(ctxOverride = null) {
    const ctx = ctxOverride || rsGetActiveContext();
    if (!ctx || !ctx.cafe) return false;
    return Boolean(ctx.cafe.floor2Unlocked);
}

let _rsF2SharedAudioCtx = null;
function rsF2PlayChime(baseFreq = 660, count = 1) {
    try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        if (!_rsF2SharedAudioCtx || _rsF2SharedAudioCtx.state === 'closed') {
            _rsF2SharedAudioCtx = new AudioCtx();
        }
        const audio = _rsF2SharedAudioCtx;
        if (audio.state === 'suspended' && typeof audio.resume === 'function') {
            audio.resume().catch(() => {});
        }
        const steps = Math.max(1, Math.min(6, Number(count || 1)));
        for (let i = 0; i < steps; i++) {
            const osc = audio.createOscillator();
            const gain = audio.createGain();
            const t0 = audio.currentTime + i * 0.055;
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(baseFreq + i * 90, t0);
            gain.gain.setValueAtTime(0.08, t0);
            gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.09);
            osc.connect(gain);
            gain.connect(audio.destination);
            osc.start(t0);
            osc.stop(t0 + 0.095);
        }
    } catch (e) {}
}

function rsSaveCurrentFloorSimSnapshot(ctx) {
    if (!ctx || !ctx.canEdit || ctx.mode === 'visit' || !ctx.cafe || typeof rsBuildCurrentSimStateObj !== 'function') return;
    const snap = rsBuildCurrentSimStateObj(Boolean(ctx.isFloor2));
    const targetDoc = (ctx.mode === 'coop' && typeof rsCachedCoopDoc === 'object' && rsCachedCoopDoc)
        ? rsCachedCoopDoc
        : ((typeof farmState !== 'undefined' && farmState && farmState.myFarm && farmState.myFarm.streetsCafe) ? farmState.myFarm.streetsCafe : null);
    if (!targetDoc) return;
    if (ctx.isFloor2) {
        const { floor2: _omitF2, simSnapshot: _omitSnapF2, ...f2Base } = ctx.cafe;
        const prevF2 = (targetDoc.floor2 && typeof targetDoc.floor2 === 'object') ? { ...targetDoc.floor2 } : {};
        delete prevF2.simSnapshot;
        targetDoc.floor2 = {
            ...prevF2,
            ...f2Base,
            simState: snap,
            chefEnergy: Math.max(0, Math.min(100, Math.round(rsRestaurantSim.chef.energy))),
            waiterEnergy: Math.max(0, Math.min(100, Math.round(rsRestaurantSim.waiter.energy))),
            updatedAt: Date.now()
        };
    } else {
        delete targetDoc.simSnapshot;
        targetDoc.simState = snap;
        targetDoc.chefEnergy = Math.max(0, Math.min(100, Math.round(rsRestaurantSim.chef.energy)));
        targetDoc.waiterEnergy = Math.max(0, Math.min(100, Math.round(rsRestaurantSim.waiter.energy)));
    }
}

function rsSwitchFloor(targetFloor) {
    const nextFloor = targetFloor === 2 ? 2 : 1;
    const ctx = rsGetActiveContext();
    if (nextFloor === 2 && !rsIsFloor2Unlocked(ctx)) {
        if (ctx && ctx.mode === 'visit') {
            if (typeof showRsFloatingNotice === 'function') showRsFloatingNotice('🔒 對方尚未解鎖 2F 迴轉壽司店', 'neutral');
            return;
        }
        rsOpenFloor2UnlockModal();
        return;
    }
    const curEffF2 = Boolean(ctx && ctx.isFloor2);
    if (rsActiveFloor === nextFloor && curEffF2 === (nextFloor === 2)) return;

    if (ctx && ctx.canEdit && ctx.mode !== 'visit') {
        rsSaveCurrentFloorSimSnapshot(ctx);
    }
    rsCloseTransientFloorModals();
    rsActiveFloor = nextFloor;
    if (ctx && ctx.mode !== 'visit') {
        if (ctx.mode === 'coop') window._rsSavedCoopFloor = nextFloor;
        else window._rsSavedPersonalFloor = nextFloor;
    }
    if (typeof _rsNormDocCacheKey !== 'undefined') {
        _rsNormDocCacheKey = '';
        _rsNormDocCacheVal = null;
    }
    rsRestaurantSim.hydratedFromSave = false;
    rsHydratedOwnerKey = '';
    rsF2PlayChime(nextFloor === 2 ? 740 : 520, 2);
    if (typeof renderRestaurantStreetsMainStage === 'function') {
        renderRestaurantStreetsMainStage();
    }
    if (typeof showRsFloatingNotice === 'function') {
        showRsFloatingNotice(
            nextFloor === 2 ? '🍣 已切換至 2F 迴轉壽司店！' : '🏯 已返回 1F 神社茶屋！',
            'gold'
        );
    }
}

function rsOpenFloor2UnlockModal() {
    const old = document.getElementById('rsFloor2UnlockModal');
    if (old) old.remove();
    const ctx = rsGetActiveContext();
    const lv = (ctx && ctx.stageInfo) ? Number(ctx.stageInfo.lv || 1) : 1;
    const coins = ctx ? Number(ctx.coins || 0) : 0;
    const lvOk = lv >= RS_F2_UNLOCK_LV;
    const coinsOk = coins >= RS_F2_UNLOCK_PRICE;
    const canUnlock = Boolean(ctx && ctx.canEdit && lvOk && coinsOk);

    const el = document.createElement('div');
    el.id = 'rsFloor2UnlockModal';
    el.className = 'fixed inset-0 z-[9990] flex items-center justify-center bg-black/55 p-4';
    el.innerHTML = `
        <div class="w-full max-w-md rounded-2xl border-2 border-[#D97706] bg-[#FFFDFB] p-5 shadow-2xl">
            <div class="flex items-start justify-between gap-2">
                <div>
                    <span class="inline-block rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[11px] font-black text-[#92400E]">🍣 2F 獨立樓層解鎖</span>
                    <h3 class="mt-1 font-jp-serif text-lg font-black text-[#382826]">2F 迴轉壽司店</h3>
                    <p class="text-xs text-[#7A6563]">獨立擺設、倉庫、員工與擴建，僅共用金幣與經驗值</p>
                </div>
                <button type="button" onclick="document.getElementById('rsFloor2UnlockModal').remove()" class="rounded-lg px-2 py-1 text-[#7A6563] hover:bg-[#F8EFEA]">✕</button>
            </div>
            <ul class="mt-3 space-y-1 rounded-xl bg-[#F8EFEA] p-3 text-xs text-[#382826]">
                <li>• <strong>正方形回字形吧台</strong>：中央內場料理＋四邊迴轉軌道＋外圍木質吧台桌椅</li>
                <li>• <strong>顏色盤子分級</strong>：白 / 藍 / 紅 / 金盤不同售價倍率</li>
                <li>• <strong>自動拿盤與疊盤結帳</strong>：點擊結帳觸發清脆音效＋疊盤獎金</li>
                <li>• <strong>限時金盤搖鈴</strong>：主廚定時放出稀有金盤，享雙倍經驗</li>
            </ul>
            <div class="mt-3 grid grid-cols-2 gap-2 text-xs">
                <div class="rounded-xl p-2.5 ${lvOk ? 'bg-[#DCFCE7] text-[#166534]' : 'bg-[#FEE2E2] text-[#991B1B]'}">
                    <div class="font-black">等級條件</div>
                    <div>需 Lv.${RS_F2_UNLOCK_LV}（目前 Lv.${lv}）</div>
                </div>
                <div class="rounded-xl p-2.5 ${coinsOk ? 'bg-[#DCFCE7] text-[#166534]' : 'bg-[#FEE2E2] text-[#991B1B]'}">
                    <div class="font-black">解鎖費用</div>
                    <div>${RS_F2_UNLOCK_PRICE.toLocaleString()} 金幣</div>
                </div>
            </div>
            <div class="mt-4 flex gap-2">
                <button type="button" onclick="document.getElementById('rsFloor2UnlockModal').remove()" class="flex-1 rounded-xl border border-[#DFC9C2] bg-white py-2.5 text-xs font-bold text-[#382826] hover:bg-[#F8EFEA]">先逛 1F</button>
                <button type="button" onclick="rsConfirmUnlockFloor2()" ${canUnlock ? '' : 'disabled'}
                    class="flex-1 rounded-xl py-2.5 text-xs font-black text-white shadow ${canUnlock ? 'bg-[#D97706] hover:bg-[#B45309]' : 'bg-[#A8A29E] cursor-not-allowed'}">
                    立即解鎖 2F
                </button>
            </div>
        </div>
    `;
    document.body.appendChild(el);
}

async function rsConfirmUnlockFloor2() {
    await rsRunWithActionLock('unlock_floor2', async () => {
        const ctx = rsGetActiveContext();
        if (!ctx || !ctx.canEdit || !ctx.cafe) return;
        const lv = Number((ctx.stageInfo && ctx.stageInfo.lv) || 1);
        const coins = Number(ctx.coins || 0);
        if (lv < RS_F2_UNLOCK_LV) {
            if (typeof showRsFloatingNotice === 'function') showRsFloatingNotice(`🔒 需達 Lv.${RS_F2_UNLOCK_LV} 才可解鎖 2F（目前 Lv.${lv}）`, 'warn');
            return;
        }
        if (coins < RS_F2_UNLOCK_PRICE) {
            if (typeof showRsFloatingNotice === 'function') showRsFloatingNotice(`💰 金幣不足，需 ${RS_F2_UNLOCK_PRICE.toLocaleString()} 金幣`, 'warn');
            return;
        }
        const nextCoins = Math.max(0, coins - RS_F2_UNLOCK_PRICE);
        const isCoop = ctx.mode === 'coop';
        const _f2InitA = isCoop
            ? [
                { uid: 'f2_st_coop_a_stove', id: 'f2_grill_station', gx: 3, gy: 0, level: 1, rot: 0 },
                { uid: 'f2_st_coop_a_pass', id: 'f2_food_display_counter', gx: 3, gy: 2, level: 1, rot: 0 }
            ]
            : [
                { uid: 'f2_st_stove_1', id: 'f2_grill_station', gx: 3, gy: 0, level: 1, rot: 0 },
                { uid: 'f2_st_pass_1', id: 'f2_food_display_counter', gx: 3, gy: 2, level: 1, rot: 0 }
            ];
        const _f2InitB = isCoop
            ? [
                { uid: 'f2_st_coop_b_stove', id: 'f2_grill_station', gx: 8, gy: 0, level: 1, rot: 0 },
                { uid: 'f2_st_coop_b_pass', id: 'f2_food_display_counter', gx: 8, gy: 2, level: 1, rot: 0 }
            ]
            : [];
        const defaultF2Init = {
            createdAt: Date.now(),
            updatedAt: Date.now(),
            shopName: isCoop ? '2F 雙人迴轉壽司' : '2F 迴轉壽司店',
            awningTheme: 'bistro_red',
            gridSize: 12,
            f2BoughtChairs: 2,
            f2ChairLevels: [1, 1],
            f2BigTableLv: 1,
            f2BeltSlots: 4,
            f2BeltAbilityLv: 1,
            f2BeltTargetCount: 4,
            f2UnlockedDishes: ['f2_tamago'],
            f2UnlockedEquips: ['f2_grill_station', 'f2_food_display_counter'],
            unlockedChefs: 1,
            unlockedWaiters: 1,
            unlockedPets: 0,
            chefLevels: [1, 1, 1, 1, 1],
            waiterLevels: [1, 1, 1, 1, 1],
            petLevels: [1, 1, 1, 1, 1],
            storedItems: [],
            layoutItems: [..._f2InitA, ..._f2InitB],
            ...(isCoop ? { isCoopShop: true, layoutItemsA: _f2InitA, layoutItemsB: _f2InitB } : {})
        };
        const _existingF2Clean = (ctx.cafe.floor2 && typeof ctx.cafe.floor2 === 'object')
            ? (isCoop ? rsStripLegacyF2CoopTablesFromDoc(ctx.cafe.floor2) : ctx.cafe.floor2)
            : null;
        const nextCafe = {
            ...ctx.cafe,
            floor2Unlocked: true,
            floor2: (_existingF2Clean && rsToArray(_existingF2Clean.layoutItems).length > 0)
                ? _existingF2Clean
                : defaultF2Init
        };
        const _savedOk = await rsPersistState(nextCafe, nextCoins, Number(ctx.exp || 0), false, true);
        if (_savedOk === false) {
            if (typeof showRsFloatingNotice === 'function') {
                showRsFloatingNotice('⚠️ 解鎖存檔失敗（可能連線異常或雙人店鎖定變更），請稍後再試', 'warn');
            }
            return;
        }
        try {
            localStorage.setItem(rsF2GetUnlockCacheKey(ctx), '1');
        } catch (e) {}
        const modal = document.getElementById('rsFloor2UnlockModal');
        if (modal) modal.remove();
        rsF2PlayChime(780, 3);
        if (typeof showRsFloatingNotice === 'function') {
            showRsFloatingNotice('🎉 已解鎖「2F 迴轉壽司店」！歡迎切換上樓營業', 'gold');
        }
        rsSwitchFloor(2);
    });
}


// ==================== 🍣 2F 獨立吧台椅購買 & 迴轉大桌食材控制 ====================
async function rsF2BuyBarChair() {
    await rsRunWithActionLock('f2_buy_chair', async () => {
        const ctx = rsGetActiveContext();
        if (!ctx || !ctx.canEdit || !ctx.isFloor2 || !ctx.cafe) return;
        const maxChairs = (typeof rsF2GetChairMaxForGrid === 'function') ? rsF2GetChairMaxForGrid(rsGetGridSize(ctx)) : RS_F2_CHAIR_MAX;
        const cur = Math.max(0, Math.min(maxChairs, Math.floor(Number(ctx.cafe.f2BoughtChairs ?? 2))));
        if (cur >= maxChairs) {
            if (typeof showRsFloatingNotice === 'function') showRsFloatingNotice(`🪑 2F 大桌 ${maxChairs} 張吧台椅已全數買滿！`, 'neutral');
            return;
        }
        const nextChairPrice = (typeof rsF2GetNextChairPrice === 'function') ? rsF2GetNextChairPrice(cur) : RS_F2_CHAIR_PRICE;
        const coins = Math.max(0, Number(ctx.coins || 0));
        if (coins < nextChairPrice) {
            if (typeof showRsFloatingNotice === 'function') showRsFloatingNotice(`💰 金幣不足，購買第 ${cur + 1} 張吧台椅需 $${nextChairPrice.toLocaleString()}`, 'warn');
            return;
        }
        const curLvs = [...rsToArray(ctx.cafe.f2ChairLevels)];
        while (curLvs.length < cur) curLvs.push(1);
        curLvs.push(1); // 新購買的椅子固定從 Lv.1 開始
        const nextCafe = { ...ctx.cafe, f2BoughtChairs: cur + 1, f2ChairLevels: curLvs };
        await rsPersistState(nextCafe, coins - nextChairPrice, null, false, true);
        if (typeof rsF2PlayChime === 'function') rsF2PlayChime(760, 2);
        if (typeof showRsFloatingNotice === 'function') {
            showRsFloatingNotice(`🪑 已加購第 ${cur + 1}/${maxChairs} 張 2F 吧台椅！座位數 +1`, 'gold');
        }
    });
}

async function rsF2UpgradeBarChair(chairIdx) {
    await rsRunWithActionLock(`f2_up_chair_${chairIdx}`, async () => {
        const ctx = rsGetActiveContext();
        if (!ctx || !ctx.canEdit || !ctx.isFloor2 || !ctx.cafe) return;
        const idx = Math.floor(Number(chairIdx));
        const maxChairs = (typeof rsF2GetChairMaxForGrid === 'function') ? rsF2GetChairMaxForGrid(rsGetGridSize(ctx)) : RS_F2_CHAIR_MAX;
        const bought = Math.max(0, Math.min(maxChairs, Math.floor(Number(ctx.cafe.f2BoughtChairs ?? 2))));
        if (idx < 0 || idx >= bought) return;
        const curLvs = [...rsToArray(ctx.cafe.f2ChairLevels)];
        while (curLvs.length < bought) curLvs.push(1);
        const curLv = Math.max(1, Math.min(5, Math.floor(Number(curLvs[idx] || 1))));
        if (curLv >= 5) {
            if (typeof showRsFloatingNotice === 'function') showRsFloatingNotice(`🪑 吧台椅 #${idx + 1} 已達最高 Lv.5！`, 'neutral');
            return;
        }
        const cost = (typeof RS_F2_CHAIR_UPGRADE_COSTS !== 'undefined' && RS_F2_CHAIR_UPGRADE_COSTS[curLv]) || 1600;
        const coins = Math.max(0, Number(ctx.coins || 0));
        if (coins < cost) {
            if (typeof showRsFloatingNotice === 'function') showRsFloatingNotice(`💰 金幣不足，升級吧台椅 #${idx + 1} 需 $${cost.toLocaleString()}`, 'warn');
            return;
        }
        curLvs[idx] = curLv + 1;
        const nextCafe = { ...ctx.cafe, f2ChairLevels: curLvs };
        await rsPersistState(nextCafe, coins - cost, null, false, true);
        if (typeof rsF2PlayChime === 'function') rsF2PlayChime(820, 2);
        if (typeof showRsFloatingNotice === 'function') {
            const _cM = (typeof RS_F2_CHAIR_COIN_MULTS !== 'undefined' && RS_F2_CHAIR_COIN_MULTS[curLv + 1]) || 1.0;
            const _cT = (typeof RS_F2_CHAIR_TIP_BONUS !== 'undefined' && RS_F2_CHAIR_TIP_BONUS[curLv + 1]) || 0;
            showRsFloatingNotice(`⬆️ 吧台椅 #${idx + 1} 升級至 Lv.${curLv + 1}！費用 +${Math.round((_cM - 1) * 100)}%（×${_cM.toFixed(2)}）・小費 +$${_cT}`, 'gold');
        }
    });
}
window.rsF2UpgradeBarChair = rsF2UpgradeBarChair;

// ==================== 🍣 2F 貨品／商店手動花金幣解鎖（個人與雙人店共用） ====================
async function rsF2UnlockDish(dishId) {
    await rsRunWithActionLock(`f2_unlock_dish_${dishId}`, async () => {
        const ctx = rsGetActiveContext();
        if (!ctx || !ctx.canEdit || !ctx.isFloor2 || !ctx.cafe) return;
        const dish = RS_F2_DISH_RECIPES.find(r => r.id === dishId);
        if (!dish) return;
        if (rsIsDishUnlockedForCtx(ctx, dish)) {
            if (typeof showRsFloatingNotice === 'function') showRsFloatingNotice(`✅ 「${dish.name}」已經解鎖囉！`, 'neutral');
            return;
        }
        const lv = Number((ctx.stageInfo && ctx.stageInfo.lv) || 1);
        const price = Math.max(0, Math.floor(Number(dish.unlockPrice || 0)));
        if (lv < Number(dish.unlockLv || 1)) {
            if (typeof showRsFloatingNotice === 'function') showRsFloatingNotice(`🔒 「${dish.name}」需達 Lv.${dish.unlockLv} 才能解鎖（解鎖費 $${price.toLocaleString()}）`, 'warn');
            return;
        }
        const coins = Math.max(0, Number(ctx.coins || 0));
        if (coins < price) {
            if (typeof showRsFloatingNotice === 'function') showRsFloatingNotice(`💰 金幣不足，解鎖「${dish.name}」需 $${price.toLocaleString()}`, 'warn');
            return;
        }
        const curList = rsToArray(ctx.cafe.f2UnlockedDishes).filter(Boolean);
        const nextList = Array.from(new Set(['f2_tamago', ...curList, dish.id]));
        const nextCafe = { ...ctx.cafe, f2UnlockedDishes: nextList };
        if (typeof _rsNormDocCacheKey !== 'undefined') {
            _rsNormDocCacheKey = '';
            _rsNormDocCacheVal = null;
        }
        await rsPersistState(nextCafe, coins - price, null, false, true);
        if (typeof rsF2PlayChime === 'function') rsF2PlayChime(780, 2);
        if (typeof showRsFloatingNotice === 'function') {
            showRsFloatingNotice(`🔓 已解鎖「${dish.icon} ${dish.name}」！現在可以進貨並隨機上架迴轉盤`, 'gold');
        }
    });
}

async function rsF2UnlockEquip(equipId) {
    await rsRunWithActionLock(`f2_unlock_equip_${equipId}`, async () => {
        const ctx = rsGetActiveContext();
        if (!ctx || !ctx.canEdit || !ctx.isFloor2 || !ctx.cafe) return;
        const meta = RS_EQUIP_MAP[String(equipId || '').trim()];
        if (!meta) return;
        if (rsIsEquipUnlockedForCtx(ctx, meta)) {
            if (typeof showRsFloatingNotice === 'function') showRsFloatingNotice(`✅ 「${meta.name}」已經解鎖囉！`, 'neutral');
            return;
        }
        const lv = Number((ctx.stageInfo && ctx.stageInfo.lv) || 1);
        const price = Math.max(0, Math.floor(Number(meta.unlockPrice || 0)));
        if (lv < Number(meta.unlockLv || 1)) {
            if (typeof showRsFloatingNotice === 'function') showRsFloatingNotice(`🔒 「${meta.name}」需達 Lv.${meta.unlockLv} 才能解鎖（解鎖費 $${price.toLocaleString()}）`, 'warn');
            return;
        }
        const coins = Math.max(0, Number(ctx.coins || 0));
        if (coins < price) {
            if (typeof showRsFloatingNotice === 'function') showRsFloatingNotice(`💰 金幣不足，解鎖「${meta.name}」需 $${price.toLocaleString()}`, 'warn');
            return;
        }
        const curList = rsToArray(ctx.cafe.f2UnlockedEquips).filter(Boolean);
        const nextList = Array.from(new Set(['f2_grill_station', 'f2_food_display_counter', ...curList, meta.id]));
        const nextCafe = { ...ctx.cafe, f2UnlockedEquips: nextList };
        if (typeof _rsNormDocCacheKey !== 'undefined') {
            _rsNormDocCacheKey = '';
            _rsNormDocCacheVal = null;
        }
        await rsPersistState(nextCafe, coins - price, null, false, true);
        if (typeof rsF2PlayChime === 'function') rsF2PlayChime(820, 2);
        if (typeof showRsFloatingNotice === 'function') {
            showRsFloatingNotice(`🔓 已解鎖「${meta.name}」！現在可以在商店購買擺放`, 'gold');
        }
    });
}


// ==================== 🍣 2F 數量盤解鎖／能力升級 & 地端重置商店/員工 ====================
async function rsF2BuyBeltSlot() {
    await rsRunWithActionLock('f2_buy_belt_slot', async () => {
        const ctx = rsGetActiveContext();
        if (!ctx || !ctx.canEdit || !ctx.isFloor2 || !ctx.cafe) return;
        const curSlots = Math.max(4, Math.min(12, Math.floor(Number(ctx.cafe.f2BeltSlots ?? 4))));
        if (curSlots >= 12) {
            if (typeof showRsFloatingNotice === 'function') showRsFloatingNotice('🍣 數量盤已達最高 12 盤！', 'neutral');
            return;
        }
        const nextSlots = curSlots + 1;
        const cost = (typeof RS_F2_BELT_SLOT_PRICES !== 'undefined' && RS_F2_BELT_SLOT_PRICES[nextSlots]) || 2200;
        const coins = Math.max(0, Number(ctx.coins || 0));
        if (coins < cost) {
            if (typeof showRsFloatingNotice === 'function') showRsFloatingNotice(`💰 金幣不足，解鎖第 ${nextSlots} 盤需 $${cost.toLocaleString()}`, 'warn');
            return;
        }
        const nextCafe = { ...ctx.cafe, f2BeltSlots: nextSlots, f2BeltTargetCount: nextSlots };
        await rsPersistState(nextCafe, coins - cost, null, false, true);
        if (typeof rsF2PlayChime === 'function') rsF2PlayChime(780, 2);
        if (typeof showRsFloatingNotice === 'function') {
            showRsFloatingNotice(`🍣 已解鎖數量盤至 ${nextSlots} 盤！迴轉大桌可同時放 ${nextSlots} 盤壽司`, 'gold');
        }
    });
}

async function rsF2UpgradeBeltAbility() {
    await rsRunWithActionLock('f2_up_belt_ability', async () => {
        const ctx = rsGetActiveContext();
        if (!ctx || !ctx.canEdit || !ctx.isFloor2 || !ctx.cafe) return;
        const curSlots = Math.max(4, Math.min(12, Math.floor(Number(ctx.cafe.f2BeltSlots ?? 4))));
        if (curSlots < 6) {
            if (typeof showRsFloatingNotice === 'function') showRsFloatingNotice('🔒 需先將數量盤解鎖至 6 盤才可進行能力升級！', 'warn');
            return;
        }
        const curLv = Math.max(1, Math.min(5, Math.floor(Number(ctx.cafe.f2BeltAbilityLv ?? 1))));
        if (curLv >= 5) {
            if (typeof showRsFloatingNotice === 'function') showRsFloatingNotice('✨ 數量盤能力已達最高 Lv.5！', 'neutral');
            return;
        }
        const cost = (typeof RS_F2_BELT_ABILITY_COSTS !== 'undefined' && RS_F2_BELT_ABILITY_COSTS[curLv]) || 3500;
        const coins = Math.max(0, Number(ctx.coins || 0));
        if (coins < cost) {
            if (typeof showRsFloatingNotice === 'function') showRsFloatingNotice(`💰 金幣不足，升級數量盤能力需 $${cost.toLocaleString()}`, 'warn');
            return;
        }
        const nextLv = curLv + 1;
        const nextCafe = { ...ctx.cafe, f2BeltAbilityLv: nextLv };
        await rsPersistState(nextCafe, coins - cost, null, false, true);
        if (typeof rsF2PlayChime === 'function') rsF2PlayChime(880, 3);
        if (typeof showRsFloatingNotice === 'function') {
            const _pM = (typeof RS_F2_BELT_ABILITY_COIN_MULTS !== 'undefined' && RS_F2_BELT_ABILITY_COIN_MULTS[nextLv]) || 1.0;
            showRsFloatingNotice(`⬆️ 數量盤費用升級至 Lv.${nextLv}！每盤費用 +${Math.round((_pM - 1) * 100)}%（×${_pM.toFixed(2)}）`, 'gold');
        }
    });
}

async function rsLocalTestResetShopAndStaff() {
    if (typeof rsIsLocalTestEnv === 'function' && !rsIsLocalTestEnv()) return;
    const ctx = rsGetActiveContext();
    if (!ctx || !ctx.canEdit || !ctx.cafe) return;
    const isF2 = Boolean(ctx.isFloor2);
    const isCoop = ctx.mode === 'coop';
    const resetNow = Date.now();

    // 清除目前模式（個人店／雙人店）的 2F 解鎖本機快取，確保 2F 恢復為未解鎖狀態
    try {
        if (typeof rsF2GetUnlockCacheKey === 'function') {
            localStorage.removeItem(rsF2GetUnlockCacheKey(ctx));
        }
        if (!isCoop) {
            const _pid = String((typeof farmState !== 'undefined' && farmState && farmState.playerId) || (ctx && ctx.ownerId) || '').trim();
            localStorage.removeItem(`yuelao_rs_f2_unlocked_personal_${_pid}`);
        }
    } catch (e) {}

    // 清空目前樓層進貨食材庫存、定價倍率與料理熟練度準備
    const floorRecipes = (typeof rsGetActiveDishRecipes === 'function') ? rsGetActiveDishRecipes(ctx) : RS_DISH_RECIPES;
    const resetStock = {};
    const resetPriceMult = {};
    const nextDishes = { ...(ctx.cafe.dishes && typeof ctx.cafe.dishes === 'object' ? ctx.cafe.dishes : {}) };
    floorRecipes.forEach(r => {
        resetStock[r.id] = 0;
        resetPriceMult[r.id] = 1.0;
        nextDishes[r.id] = { level: 1, exp: 0 };
    });

    // 若目前位於 2F：不覆蓋 1F 既有的擺設／庫存／體力，直接把 floor2 清空並設回未解鎖，切回 1F
    if (isF2) {
        const existingRoot = (isCoop && rsCachedCoopDoc)
            ? { ...rsCachedCoopDoc }
            : ((typeof farmState !== 'undefined' && farmState && farmState.myFarm && farmState.myFarm.streetsCafe && typeof farmState.myFarm.streetsCafe === 'object')
                ? { ...farmState.myFarm.streetsCafe }
                : {});
        const nextCoins = Math.max(0, Math.floor(Number(ctx.coins ?? existingRoot.coins ?? 0)));
        const nextExp = Math.max(Number(existingRoot.exp || 0), Math.floor(Number(ctx.exp ?? existingRoot.exp ?? 0)));
        const nextRoot = {
            ...existingRoot,
            coins: nextCoins,
            exp: nextExp,
            floor2Unlocked: false,
            floor2: null,
            adminOverrideAt: resetNow,
            updatedAt: resetNow
        };

        // 清空記憶體中的 2F 動態狀態
        if (typeof rsRestaurantSim === 'object' && rsRestaurantSim) {
            rsRestaurantSim.conveyorPlates = [];
            rsRestaurantSim.f2InitialPlatesSeeded = false;
            rsRestaurantSim.f2StackedPlates = 0;
            rsRestaurantSim.f2SpecialTimer = 28;
            rsRestaurantSim.orders = [];
            rsRestaurantSim.guests = [];
            if (rsRestaurantSim.seatRegistry && typeof rsRestaurantSim.seatRegistry.clear === 'function') {
                rsRestaurantSim.seatRegistry.clear();
            }
            rsRestaurantSim.pendingTipsCoins = 0;
            rsRestaurantSim.cleanliness = 100;
            if (typeof rsDraftPriceMultiplier === 'object' && rsDraftPriceMultiplier) {
                floorRecipes.forEach(r => { rsDraftPriceMultiplier[r.id] = 1.0; });
            }
        }

        // 切回 1F 並更新快照與快取，避免 rsPersistState 用 2F 的 simState 蓋掉 1F
        rsActiveFloor = 1;
        if (isCoop) window._rsSavedCoopFloor = 1;
        else window._rsSavedPersonalFloor = 1;
        if (typeof _rsNormDocCacheKey !== 'undefined') {
            _rsNormDocCacheKey = '';
            _rsNormDocCacheVal = null;
        }
        if (typeof _rsSnapMemCacheKey !== 'undefined') {
            _rsSnapMemCacheKey = '';
            _rsSnapMemCacheObj = null;
        }
        rsRestaurantSim.hydratedFromSave = false;
        rsHydratedOwnerKey = '';
        _rsLastCloudPayloadSig = '';
        _rsLastCloudPushAt = resetNow;

        if (isCoop && rsCachedCoopRoomId && rsCachedCoopDoc) {
            rsCachedCoopDoc = nextRoot;
            if (typeof fbPatch === 'function' && rsMyCoopLock && String(rsMyCoopLock.roomId || '').trim() === String(rsCachedCoopRoomId || '').trim()) {
                await fbPatch(`${RS_COOP_NODE}/${rsCachedCoopRoomId}`, {
                    coins: nextCoins,
                    exp: nextExp,
                    floor2Unlocked: false,
                    floor2: null,
                    adminOverrideAt: resetNow,
                    updatedAt: resetNow
                }).catch(() => {});
            }
        } else {
            if (typeof farmState !== 'undefined' && farmState && farmState.myFarm) {
                farmState.myFarm.streetsCafe = nextRoot;
            }
            rsPruneRedundantAutosaveKeys('', true);
            rsSaveLocalSnapshot(nextRoot, true);
            _rsLoadedCloudUpdatedAt = resetNow;
            if (typeof fbPatch === 'function' && typeof farmState !== 'undefined' && farmState && farmState.playerId) {
                await fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}/streetsCafe`, {
                    coins: nextCoins,
                    exp: nextExp,
                    floor2Unlocked: false,
                    floor2: null,
                    adminOverrideAt: resetNow,
                    updatedAt: resetNow
                }).catch(() => {});
            }
        }

        if (typeof renderRestaurantStreetsMainStage === 'function') {
            renderRestaurantStreetsMainStage();
        }
        if (typeof showRsFloatingNotice === 'function') {
            showRsFloatingNotice('🔄 已重置 2F 迴轉壽司並恢復為未解鎖狀態！已返回 1F', 'gold');
        }
        return;
    }

    // 目前位於 1F：重置 1F 商店、員工、進貨食材，並同步將 2F 恢復為未解鎖（floor2Unlocked: false, floor2: null）
    const resetBase = {
        gridSize: isCoop ? RS_COOP_GRID_SIZE : RS_BASE_GRID_SIZE,
        layoutItems: isCoop ? [
            { uid: 'st_coop_a_stove', id: 'grill_station', gx: 2, gy: 0, level: 1, rot: 0 },
            { uid: 'st_coop_a_counter', id: 'food_display_counter', gx: 2, gy: 3, level: 1, rot: 0 },
            { uid: 'st_coop_a_table', id: 'bistro_round_table', gx: 2, gy: 8, level: 1, rot: 0 },
            { uid: 'st_coop_b_stove', id: 'grill_station', gx: 9, gy: 0, level: 1, rot: 0 },
            { uid: 'st_coop_b_counter', id: 'food_display_counter', gx: 9, gy: 3, level: 1, rot: 0 },
            { uid: 'st_coop_b_table', id: 'bistro_round_table', gx: 9, gy: 8, level: 1, rot: 0 }
        ] : [
            { uid: 'st_stove_1', id: 'grill_station', gx: 2, gy: 0, level: 1, rot: 0 },
            { uid: 'st_counter_1', id: 'food_display_counter', gx: 4, gy: 3, level: 1, rot: 0 },
            { uid: 'st_table_1', id: 'bistro_round_table', gx: 4, gy: 7, level: 1, rot: 0 }
        ],
        storedItems: [],
        dishes: nextDishes,
        floor2Unlocked: false,
        floor2: null,
        unlockedChefs: isCoop ? 2 : 1,
        unlockedWaiters: isCoop ? 2 : 1,
        unlockedPets: 0,
        chefLevels: [1, 1, 1, 1, 1],
        waiterLevels: [1, 1, 1, 1, 1],
        petLevels: [1, 1, 1, 1, 1],
        chefEnergy: 100,
        waiterEnergy: 100,
        staffMeals: { onigiri_bento: 0, deluxe_feast: 0, pet_food: 0 },
        adminOverrideAt: resetNow
    };

    // 先清空記憶體中的模擬狀態，避免 rsPersistState 寫入舊的 stock/priceMultiplier
    if (typeof rsRestaurantSim === 'object' && rsRestaurantSim) {
        rsRestaurantSim.stock = { ...resetStock };
        rsRestaurantSim.priceMultiplier = { ...resetPriceMult };
        if (typeof rsDraftPriceMultiplier === 'object' && rsDraftPriceMultiplier) {
            floorRecipes.forEach(r => { rsDraftPriceMultiplier[r.id] = 1.0; });
        }
        rsRestaurantSim.conveyorPlates = [];
        rsRestaurantSim.f2InitialPlatesSeeded = false;
        rsRestaurantSim.f2StackedPlates = 0;
        rsRestaurantSim.f2SpecialTimer = 28;
        rsRestaurantSim.orders = [];
        rsRestaurantSim.guests = [];
        if (rsRestaurantSim.seatRegistry && typeof rsRestaurantSim.seatRegistry.clear === 'function') {
            rsRestaurantSim.seatRegistry.clear();
        }
        rsRestaurantSim.pendingTipsCoins = 0;
        rsRestaurantSim.cleanliness = 100;
        if (Array.isArray(rsRestaurantSim.chefs)) {
            rsRestaurantSim.chefs.forEach(c => { c.energy = 100; c.exhausted = false; c.state = 'idle'; c.activeOrderId = null; c.carryingDishIcon = ''; c.statusBubble = ''; });
        }
        if (Array.isArray(rsRestaurantSim.waiters)) {
            rsRestaurantSim.waiters.forEach(w => { w.energy = 100; w.exhausted = false; w.state = 'idle'; w.activeOrderId = null; w.activeSeatKey = ''; w.carryingDishIcon = ''; w.statusBubble = ''; w._f2Path = null; });
        }
        if (Array.isArray(rsRestaurantSim.pets)) {
            rsRestaurantSim.pets.forEach(pt => { if (pt) { pt.energy = 100; pt.exhausted = false; pt.state = 'idle'; pt.activeSeatKey = ''; pt.statusBubble = ''; } });
        }
        if (rsRestaurantSim.chef) { rsRestaurantSim.chef.energy = 100; rsRestaurantSim.chef.exhausted = false; }
        if (rsRestaurantSim.waiter) { rsRestaurantSim.waiter.energy = 100; rsRestaurantSim.waiter.exhausted = false; }
    }

    // 清除所有版本本機自動存檔快取（修正先前誤寫 yuelao_rs_autosave_ 漏清 yuelao_streets_autosave_v2_/v1_）
    rsPruneRedundantAutosaveKeys('', true);

    rsActiveFloor = 1;
    const nextCafe = { ...ctx.cafe, ...resetBase, adminOverrideAt: resetNow };
    if (typeof _rsNormDocCacheKey !== 'undefined') {
        _rsNormDocCacheKey = '';
        _rsNormDocCacheVal = null;
    }
    rsRestaurantSim.hydratedFromSave = false;
    rsHydratedOwnerKey = '';
    await rsPersistState(nextCafe, ctx.coins, ctx.exp, false, true);
    if (typeof showRsFloatingNotice === 'function') {
        showRsFloatingNotice('🔄 已重置 1F 商店／員工／食材，並將 2F 恢復為未解鎖！', 'gold');
    }
}


// ==================== 🍣 2F 大桌升級（增加迴轉軌道速度） ====================
async function rsF2UpgradeBigTable() {
    await rsRunWithActionLock('f2_up_big_table', async () => {
        const ctx = rsGetActiveContext();
        if (!ctx || !ctx.canEdit || !ctx.isFloor2 || !ctx.cafe) return;
        const curLv = Math.max(1, Math.min(5, Math.floor(Number(ctx.cafe.f2BigTableLv ?? 1))));
        if (curLv >= 5) {
            if (typeof showRsFloatingNotice === 'function') showRsFloatingNotice('🌀 大桌轉速已達最高 Lv.5！', 'neutral');
            return;
        }
        const cost = (typeof RS_F2_BIG_TABLE_UPGRADE_COSTS !== 'undefined' && RS_F2_BIG_TABLE_UPGRADE_COSTS[curLv]) || 2600;
        const coins = Math.max(0, Number(ctx.coins || 0));
        if (coins < cost) {
            if (typeof showRsFloatingNotice === 'function') showRsFloatingNotice(`💰 金幣不足，升級大桌轉速需 $${cost.toLocaleString()}`, 'warn');
            return;
        }
        const nextLv = curLv + 1;
        const nextCafe = { ...ctx.cafe, f2BigTableLv: nextLv };
        await rsPersistState(nextCafe, coins - cost, null, false, true);
        if (typeof rsF2PlayChime === 'function') rsF2PlayChime(840, 2);
        if (typeof showRsFloatingNotice === 'function') {
            const _sM = (typeof RS_F2_BIG_TABLE_SPEED_MULTS !== 'undefined' && RS_F2_BIG_TABLE_SPEED_MULTS[nextLv]) || 1.0;
            const _sec = (1 / ((typeof RS_F2_BASE_LOOP_SPEED === 'number' ? RS_F2_BASE_LOOP_SPEED : 0.055) * _sM)).toFixed(1);
            showRsFloatingNotice(`🌀 大桌 Lv.${nextLv}｜速度 +${Math.round((_sM - 1) * 100)}%（×${_sM.toFixed(2)}）`, 'gold');
        }
    });
}
