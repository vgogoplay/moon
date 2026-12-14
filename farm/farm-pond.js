/* farm/farm-pond.js - 御花園錦鯉釣魚池（園主自訂魚數量1~10條・單條最高500元・扣10%手續費・防轉錢動態收費・釣中派發金幣並同步好友系統） */

const POND_MIN_FISH_COUNT = 1;
const POND_MAX_FISH_COUNT = 10;
const POND_MIN_STONES = 5;
const POND_MAX_STONES = 20;
const POND_MIN_FISH_PRIZE = 20;
const POND_MAX_FISH_PRIZE = 500; // 魚的最高獎金 500 元
const POND_MAX_TICKET_FEE = 500;
const POND_HANDLING_FEE_RATE = 0.10; // 放魚扣 10% 手續費（例如 100 元扣 110 元）
const POND_EARLY_CLOSE_WAIT_MS = 24 * 60 * 60 * 1000; // 開放釣魚滿 24 小時後，園主才可自行提早結束並重新設置
const POND_LOW_ODDS_EARLY_CLOSE_MAX_PCT = 16; // 剩餘 1 條魚且當前中獎率 <= 16% 時，園主免等 24 小時即可直接提早撤下
const POND_MAX_AD_SLOGAN_LEN = 10;
function sanitizePondAdSlogan(rawVal) {
    const cleaned = String(rawVal || '').replace(/[\r\n\t]+/g, ' ').trim();
    return Array.from(cleaned).slice(0, POND_MAX_AD_SLOGAN_LEN).join('');
}


const POND_LOCAL_BACKUP_PREFIX = 'yuelao_garden_pond_backup_v1_';
const POND_DIRECTORY_LOCAL_KEY = 'yuelao_farm_ponds_dir_v1';

const POND_DIRECTORY_PAGE_SIZE = 5;
let _pondModalActiveTab = 'current'; // 'current' | 'all' | 'giant'
let _pondModalViewingTarget = null; // 僅在魚池彈窗內預覽他人魚池（不切換背景御花園場景）
let _pondDirectoryList = [];
let _pondDirectoryPage = 1;
let _pondDirectoryLoadedMaxPage = 0;
let _pondDirectoryLoading = false;
let _pondDirectoryLastLoadedAt = 0;

function readLocalPondDirectoryMap() {
    try {
        const raw = localStorage.getItem(POND_DIRECTORY_LOCAL_KEY);
        const parsed = raw ? JSON.parse(raw) : {};
        return (parsed && typeof parsed === 'object') ? parsed : {};
    } catch (e) {
        return {};
    }
}

function writeLocalPondDirectoryMap(mapObj) {
    try {
        localStorage.setItem(POND_DIRECTORY_LOCAL_KEY, JSON.stringify(mapObj || {}));
    } catch (e) {}
}

// 同步至已授權的 yuelao_farm_index/{ownerId}/activePond（完全符合 Firebase 安全規則）
async function syncPondDirectoryEntry(ownerId, ownerName, pondStateObj, nowTs = Date.now()) {
    const oid = String(ownerId || '').trim();
    if (!oid || oid === '__GUEST_VIEWER__' || oid === '__LOCAL_TEST_POND_HOST__') return;
    const isActive = Boolean(
        pondStateObj &&
        pondStateObj.hasFish &&
        Number(pondStateObj.remainFish || 0) > 0 &&
        Number(pondStateObj.fishPrize || 0) > 0
    );
    const localMap = readLocalPondDirectoryMap();
    if (isActive) {
        const entry = {
            ownerId: oid,
            ownerName: String(ownerName || `玩家_${oid}`),
            hasFish: true,
            totalFish: Math.max(1, Math.floor(Number(pondStateObj.totalFish || 1))),
            remainFish: Math.max(1, Math.floor(Number(pondStateObj.remainFish || 1))),
            fishPrize: Math.max(POND_MIN_FISH_PRIZE, Math.floor(Number(pondStateObj.fishPrize || 100))),
            totalStones: Math.max(POND_MIN_STONES, Math.floor(Number(pondStateObj.totalStones || POND_MIN_STONES))),
            remainStones: Math.max(0, Math.floor(Number(pondStateObj.remainStones ?? pondStateObj.totalStones ?? POND_MIN_STONES))),
            ticketFee: Math.max(1, Math.floor(Number(pondStateObj.ticketFee || 15))),
            adSlogan: sanitizePondAdSlogan(pondStateObj.adSlogan || ''),
            stockedAt: Math.max(0, Math.floor(Number(pondStateObj.stockedAt || nowTs))),
            updatedAt: nowTs
        };
        localMap[oid] = entry;
        writeLocalPondDirectoryMap(localMap);
        const idx = _pondDirectoryList.findIndex(x => x.ownerId === oid);
        if (idx !== -1) _pondDirectoryList[idx] = entry;
        else _pondDirectoryList.unshift(entry);
        _pondDirectoryList.sort((a, b) => {
            const aHasAd = a && a.adSlogan ? 1 : 0;
            const bHasAd = b && b.adSlogan ? 1 : 0;
            if (bHasAd !== aHasAd) return bHasAd - aHasAd;
            return (Number(b.fishPrize || 0) - Number(a.fishPrize || 0)) || (Number(b.stockedAt || 0) - Number(a.stockedAt || 0));
        });
        if (typeof fbPatch === 'function' && typeof FARM_INDEX_NODE !== 'undefined') {
            await fbPatch(`${FARM_INDEX_NODE}/${oid}`, {
                id: oid,
                name: entry.ownerName,
                activePond: entry,
                updatedAt: nowTs
            }).catch(() => {});
        }
    } else {
        delete localMap[oid];
        writeLocalPondDirectoryMap(localMap);
        _pondDirectoryList = _pondDirectoryList.filter(x => x.ownerId !== oid);
        if (typeof fbPatch === 'function' && typeof FARM_INDEX_NODE !== 'undefined') {
            await fbPatch(`${FARM_INDEX_NODE}/${oid}`, {
                activePond: null
            }).catch(() => {});
        }
    }
}

async function loadAllActivePondsDirectory(forceRefresh = false, targetPage = 1) {
    const nowTs = Date.now();
    const desiredPage = Math.max(1, Math.floor(Number(targetPage) || 1));
    if (forceRefresh) {
        _pondDirectoryPage = 1;
        _pondDirectoryLoadedMaxPage = 0;
    } else {
        _pondDirectoryPage = desiredPage;
    }

    if (_pondDirectoryLoading) return _pondDirectoryList;
    const isFreshCache = !forceRefresh && _pondDirectoryLastLoadedAt > 0 && (nowTs - _pondDirectoryLastLoadedAt) < 20000 && _pondDirectoryList.length > 0;
    if (isFreshCache && _pondDirectoryLoadedMaxPage >= _pondDirectoryPage) {
        if (_pondModalActiveTab === 'all') renderGardenFishingPondModal();
        return _pondDirectoryList;
    }

    _pondDirectoryLoading = true;
    if (_pondModalActiveTab === 'all') {
        renderGardenFishingPondModal();
    }

    try {
        const mergedMap = { ...readLocalPondDirectoryMap() };

        // 單次讀取輕量索引 yuelao_farm_index 中的 activePond 摘要（避免未設 .indexOn 時觸發 400 報錯）
        const idxRaw = (typeof fbFetchWithAuthRaw === 'function' && !isFarmLocalSandboxMode())
            ? await fbFetchWithAuthRaw(FARM_INDEX_NODE, () => ({ method: 'GET', cache: 'no-store' })).catch(() => null)
            : (typeof fbGet === 'function' ? await fbGet(FARM_INDEX_NODE).catch(() => null) : null);

        if (idxRaw && typeof idxRaw === 'object') {
            const activeIds = new Set();
            Object.keys(idxRaw).forEach(k => {
                const item = idxRaw[k];
                if (!item || typeof item !== 'object') return;
                const oid = String(item.id || k).trim();
                if (!oid || oid === '__GUEST_VIEWER__') return;
                const ap = item.activePond;
                if (ap && typeof ap === 'object' && ap.hasFish && Number(ap.remainFish || 0) > 0 && Number(ap.fishPrize || 0) > 0) {
                    activeIds.add(oid);
                    mergedMap[oid] = {
                        ...ap,
                        ownerId: oid,
                        ownerName: String(ap.ownerName || item.name || item.nickname || `玩家_${oid}`)
                    };
                } else {
                    delete mergedMap[oid];
                }
            });
            Object.keys(mergedMap).forEach(oid => {
                if (!activeIds.has(oid) && oid !== String(farmState.playerId || '').trim()) {
                    delete mergedMap[oid];
                }
            });
        }

        // 同步合併自己與當前正在拜訪庭園的最新魚池狀態
        const syncLocalFarmDoc = (fdoc, fallbackId) => {
            if (!fdoc || typeof fdoc !== 'object') return;
            const oid = String(fdoc.ownerId || fallbackId || '').trim();
            if (!oid || oid === '__GUEST_VIEWER__' || oid === '__LOCAL_TEST_POND_HOST__') return;
            const norm = getNormalizedGardenPondState(fdoc, nowTs);
            if (norm.hasFish && norm.remainFish > 0 && norm.fishPrize > 0) {
                mergedMap[oid] = {
                    ownerId: oid,
                    ownerName: String(fdoc.ownerName || (mergedMap[oid] && mergedMap[oid].ownerName) || `玩家_${oid}`),
                    hasFish: true,
                    totalFish: norm.totalFish,
                    remainFish: norm.remainFish,
                    fishPrize: norm.fishPrize,
                    totalStones: norm.totalStones,
                    remainStones: norm.remainStones,
                    ticketFee: norm.ticketFee,
                    adSlogan: sanitizePondAdSlogan(norm.adSlogan || ''),
                    stockedAt: norm.stockedAt || nowTs,
                    updatedAt: nowTs
                };
            } else {
                delete mergedMap[oid];
            }
        };
        syncLocalFarmDoc(farmState.myFarm, farmState.playerId);
        if (farmState.viewingOwnerId && farmState.viewingFarm) {
            syncLocalFarmDoc(farmState.viewingFarm, farmState.viewingOwnerId);
        }

        const activeList = Object.values(mergedMap)
            .filter(item => item && item.hasFish && Number(item.remainFish || 0) > 0 && Number(item.fishPrize || 0) > 0)
            .map(item => {
                const remainFish = Math.max(1, Math.floor(Number(item.remainFish || 1)));
                const totalFish = Math.max(remainFish, Math.floor(Number(item.totalFish || remainFish)));
                const remainStones = Math.max(0, Math.floor(Number(item.remainStones ?? item.totalStones ?? POND_MIN_STONES)));
                const totalStones = Math.max(remainStones, Math.floor(Number(item.totalStones || remainStones)));
                const fishPrize = Math.max(POND_MIN_FISH_PRIZE, Math.floor(Number(item.fishPrize || 100)));
                const ticketFee = Math.max(1, Math.floor(Number(item.ticketFee || computePondMinTicketFee(totalFish, fishPrize, totalStones))));
                const totalSlots = remainFish + remainStones;
                const catchProbPct = totalSlots > 0 ? Number(((remainFish / totalSlots) * 100).toFixed(1)) : 0;
                return {
                    ownerId: String(item.ownerId),
                    ownerName: String(item.ownerName || `玩家_${item.ownerId}`),
                    hasFish: true,
                    totalFish,
                    remainFish,
                    fishPrize,
                    totalStones,
                    remainStones,
                    ticketFee,
                    totalPoolSlots: totalSlots,
                    catchProbPct,
                    adSlogan: sanitizePondAdSlogan(item.adSlogan || ''),
                    stockedAt: Number(item.stockedAt || 0),
                    updatedAt: Number(item.updatedAt || 0)
                };
            })
            .sort((a, b) => {
                const aHasAd = a.adSlogan ? 1 : 0;
                const bHasAd = b.adSlogan ? 1 : 0;
                if (bHasAd !== aHasAd) return bHasAd - aHasAd;
                return (b.fishPrize - a.fishPrize) || (b.stockedAt - a.stockedAt);
            });

        const cleanLocalMap = {};
        activeList.forEach(it => { cleanLocalMap[it.ownerId] = it; });
        writeLocalPondDirectoryMap(cleanLocalMap);

        _pondDirectoryList = activeList;
        const totalPages = Math.max(1, Math.ceil(activeList.length / POND_DIRECTORY_PAGE_SIZE));
        if (_pondDirectoryPage > totalPages) _pondDirectoryPage = totalPages;
        _pondDirectoryLoadedMaxPage = Math.max(_pondDirectoryLoadedMaxPage, _pondDirectoryPage);
        _pondDirectoryLastLoadedAt = Date.now();
        return activeList;
    } finally {
        _pondDirectoryLoading = false;
        if (_pondModalActiveTab === 'all') {
            renderGardenFishingPondModal();
        }
    }
}

function goToPondDirectoryPage(pageNum) {
    const target = Math.max(1, Math.floor(Number(pageNum) || 1));
    _pondDirectoryPage = target;
    loadAllActivePondsDirectory(false, target);
}

function switchGardenFishingPondTab(tabName) {
    _pondModalActiveTab = (tabName === 'all' || tabName === 'giant') ? tabName : 'current';
    if (_pondModalActiveTab === 'all') {
        _pondDirectoryPage = 1;
        renderGardenFishingPondModal();
        loadAllActivePondsDirectory(false, 1);
    } else if (_pondModalActiveTab === 'giant') {
        renderGardenFishingPondModal();
        refreshGiantKoiPondState(false);
    } else {
        renderGardenFishingPondModal();
    }
}

function resetPondModalPreviewToOwn() {
    _pondModalViewingTarget = null;
    _pondModalActiveTab = 'current';
    renderGardenFishingPondModal();
}

async function viewPondDetailFromDirectory(ownerId) {
    const targetId = String(ownerId || '').trim();
    if (!targetId) return;
    const myPid = String(farmState.playerId || '').trim();

    if (myPid && targetId === myPid) {
        _pondModalViewingTarget = null;
        _pondModalActiveTab = 'current';
        renderGardenFishingPondModal();
        return;
    }

    const bodyEl = document.getElementById('gardenFishingPondModalBody');
    if (bodyEl) {
        bodyEl.innerHTML = `<div class="p-8 text-center text-xs font-bold text-sky-800">⏳ 正在讀取該玩家的魚池資料...</div>`;
    }

    try {
        const dirItem = _pondDirectoryList.find(x => x.ownerId === targetId);
        const fallbackName = dirItem ? dirItem.ownerName : `玩家_${targetId}`;
        // 僅讀取該玩家的 fishingPond 節點（不下載整個御花園、也不切換背景花園場景，大幅節省流量與載入時間）
        const remotePond = (typeof fbGet === 'function')
            ? await fbGet(`${FARM_ROOT_NODE}/${targetId}/fishingPond`).catch(() => null)
            : null;
        const pondData = (remotePond && typeof remotePond === 'object')
            ? remotePond
            : (dirItem ? { ...dirItem } : null);
        if (!pondData) {
            showFarmToast('⚠️ 無法讀取該魚池', '找不到該玩家的魚池資料，請稍後再試！');
            _pondModalActiveTab = 'all';
            renderGardenFishingPondModal();
            return;
        }

        _pondModalViewingTarget = {
            ownerId: targetId,
            ownerName: String((dirItem && dirItem.ownerName) || fallbackName),
            fishingPond: pondData
        };
        _pondModalActiveTab = 'current';
        renderGardenFishingPondModal();
    } catch (err) {
        showFarmToast('⚠️ 連線異常', err.message || '讀取魚池詳細資料失敗');
        _pondModalActiveTab = 'all';
        renderGardenFishingPondModal();
    }
}

function savePondLocalBackup(ownerId, pondObj) {
    try {
        const oid = String(ownerId || '').trim();
        if (!oid || oid === '__GUEST_VIEWER__' || oid === '__LOCAL_TEST_POND_HOST__') return;
        localStorage.setItem(`${POND_LOCAL_BACKUP_PREFIX}${oid}`, JSON.stringify({
            pond: pondObj,
            savedAt: Date.now()
        }));
    } catch (e) {}
}

function loadPondLocalBackup(ownerId) {
    try {
        const oid = String(ownerId || '').trim();
        if (!oid || oid === '__GUEST_VIEWER__' || oid === '__LOCAL_TEST_POND_HOST__') return null;
        const raw = localStorage.getItem(`${POND_LOCAL_BACKUP_PREFIX}${oid}`);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        return (parsed && parsed.pond && typeof parsed.pond === 'object') ? parsed.pond : null;
    } catch (e) {
        return null;
    }
}

let _isPondActionInFlight = false;
let _pondDraftFishCount = 1;
let _pondDraftFishPrize = 100;
let _pondDraftStones = 5;
let _pondDraftTicketFee = 15;
let _pondDraftAdSlogan = '';
let _pondDraftInitialized = false;

// 防轉錢邏輯：最低單次收費依照「(總魚獎金 ÷ 總格數) × 0.9（下修 10%）」無條件進位計算（例如 5 魚 $500 + 5 石頭最低 225 元）
function computePondMinTicketFee(fishCount, fishPrize, stones) {
    const fc = Math.max(POND_MIN_FISH_COUNT, Math.min(POND_MAX_FISH_COUNT, Math.floor(Number(fishCount) || 1)));
    const fp = Math.max(POND_MIN_FISH_PRIZE, Math.min(POND_MAX_FISH_PRIZE, Math.floor(Number(fishPrize) || 100)));
    const st = Math.max(POND_MIN_STONES, Math.min(POND_MAX_STONES, Math.floor(Number(stones) || POND_MIN_STONES)));
    const totalPrize = fc * fp;
    const totalSlots = fc + st;
    return Math.max(1, Math.ceil((totalPrize / totalSlots) * 0.9));
}

// 計算放魚總扣款（含 10% 手續費）
function computePondStockTotalCost(fishCount, fishPrize) {
    const fc = Math.max(POND_MIN_FISH_COUNT, Math.min(POND_MAX_FISH_COUNT, Math.floor(Number(fishCount) || 1)));
    const fp = Math.max(POND_MIN_FISH_PRIZE, Math.min(POND_MAX_FISH_PRIZE, Math.floor(Number(fishPrize) || 100)));
    const baseTotal = fc * fp;
    const feeAmount = Math.round(baseTotal * POND_HANDLING_FEE_RATE);
    return {
        baseTotal,
        feeAmount,
        totalCost: baseTotal + feeAmount
    };
}

let _lastPondCloudHealAt = 0;
function getNormalizedGardenPondState(farmDoc, nowTs = Date.now()) {
    let raw = (farmDoc && farmDoc.fishingPond && typeof farmDoc.fishingPond === 'object')
        ? farmDoc.fishingPond
        : null;
    const oid = String((farmDoc && farmDoc.ownerId) || '').trim();
    if (oid && oid !== '__GUEST_VIEWER__' && oid !== '__LOCAL_TEST_POND_HOST__') {
        const backup = loadPondLocalBackup(oid);
        if (backup && typeof backup === 'object') {
            const rawStockedAt = Number((raw && raw.stockedAt) || 0);
            const backupStockedAt = Number(backup.stockedAt || 0);
            const shouldUseBackup = (!raw && backup.hasFish) || (backup.hasFish && backupStockedAt > rawStockedAt);
            if (shouldUseBackup) {
                raw = backup;
                farmDoc.fishingPond = backup;
                if (typeof fbPut === 'function' && (nowTs - _lastPondCloudHealAt) > 10000) {
                    _lastPondCloudHealAt = nowTs;
                    fbPut(`${FARM_ROOT_NODE}/${oid}/fishingPond`, backup).catch(() => {});
                    syncPondDirectoryEntry(oid, String(farmDoc.ownerName || `玩家_${oid}`), backup, nowTs).catch(() => {});
                }
            }
        }
    }
    if (!raw) raw = {};
    const rawTotalFish = Math.max(POND_MIN_FISH_COUNT, Math.min(POND_MAX_FISH_COUNT, Math.floor(Number(raw.totalFish || 1))));
    const rawRemainFish = raw.remainFish !== undefined
        ? Math.max(0, Math.min(rawTotalFish, Math.floor(Number(raw.remainFish))))
        : (raw.hasFish ? rawTotalFish : 0);

    const hasFish = Boolean(raw.hasFish && rawRemainFish > 0 && Number(raw.fishPrize || 0) > 0);
    const totalFish = hasFish ? rawTotalFish : 0;
    const remainFish = hasFish ? rawRemainFish : 0;
    const fishPrize = hasFish
        ? Math.max(POND_MIN_FISH_PRIZE, Math.min(POND_MAX_FISH_PRIZE, Math.floor(Number(raw.fishPrize || 100))))
        : 0;
    const totalStones = hasFish
        ? Math.max(POND_MIN_STONES, Math.min(POND_MAX_STONES, Math.floor(Number(raw.totalStones || POND_MIN_STONES))))
        : 0;
    const remainStones = hasFish
        ? Math.max(0, Math.min(totalStones, Math.floor(Number(raw.remainStones ?? totalStones))))
        : 0;

    const minAllowedFee = hasFish
        ? computePondMinTicketFee(totalFish, fishPrize, totalStones)
        : 1;
    const ticketFee = Math.max(minAllowedFee, Math.min(POND_MAX_TICKET_FEE, Math.floor(Number(raw.ticketFee || minAllowedFee))));

    const awaitingClose = Boolean(!hasFish && raw.awaitingClose);
    const totalPoolSlots = hasFish ? (remainFish + remainStones) : 0;
    const catchProbPct = totalPoolSlots > 0 ? Number(((remainFish / totalPoolSlots) * 100).toFixed(1)) : 0;

    const stockedAt = Math.max(0, Math.floor(Number(raw.stockedAt || 0)));
    const earlyCloseUnlockAt = (hasFish && stockedAt > 0) ? (stockedAt + POND_EARLY_CLOSE_WAIT_MS) : 0;
    const isLastFishLowOdds = Boolean(hasFish && remainFish === 1 && catchProbPct <= POND_LOW_ODDS_EARLY_CLOSE_MAX_PCT);
    const canEarlyClose = Boolean(hasFish && ((stockedAt > 0 && nowTs >= earlyCloseUnlockAt) || isLastFishLowOdds));
    const remainEarlyCloseMs = (hasFish && !canEarlyClose && earlyCloseUnlockAt > nowTs)
        ? (earlyCloseUnlockAt - nowTs)
        : 0;

    return {
        hasFish,
        awaitingClose,
        totalFish,
        remainFish,
        fishPrize,
        totalStones,
        remainStones,
        ticketFee,
        adSlogan: hasFish ? sanitizePondAdSlogan(raw.adSlogan || '') : '',
        lastStockCost: Math.max(0, Math.floor(Number(raw.lastStockCost || 0))),
        collectedFees: Math.max(0, Math.floor(Number(raw.collectedFees || 0))),
        castCount: Math.max(0, Math.floor(Number(raw.castCount || 0))),
        stockedAt,
        earlyCloseUnlockAt,
        canEarlyClose,
        remainEarlyCloseMs,
        cooldownUntil: 0,
        isCoolingDown: false,
        remainCooldownMs: 0,
        totalPoolSlots,
        catchProbPct,
        lastWinnerName: String(raw.lastWinnerName || ''),
        lastWinnerPrize: Math.max(0, Math.floor(Number(raw.lastWinnerPrize || 0))),
        lastCaughtAt: Math.max(0, Math.floor(Number(raw.lastCaughtAt || 0))),
        recentLogs: Array.isArray(raw.recentLogs) ? raw.recentLogs.slice(0, 8) : []
    };
}

function formatPondRemainTime(ms) {
    const totalSec = Math.max(0, Math.ceil(ms / 1000));
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    if (h > 0) return `${h}小時 ${m}分`;
    if (m > 0) return `${m}分 ${s}秒`;
    return `${s}秒`;
}

function formatPondUnlockDateTime(unlockTs) {
    const ts = Number(unlockTs || 0) || (Date.now() + POND_EARLY_CLOSE_WAIT_MS);
    const d = new Date(ts);
    const month = d.getMonth() + 1;
    const day = d.getDate();
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${month}/${day} ${hh}:${mm}`;
}

function getPondSvgIllustration(hasFish, remainFish = 1, remainStones = 0) {
    const fishCountToDraw = hasFish ? Math.max(1, Math.min(5, remainFish)) : 0;
    const stoneCountToDraw = hasFish ? Math.max(0, Math.min(12, remainStones)) : 0;
    const fishOffsets = [
        { x: 48, y: 38, scale: 0.95, rot: 0 },
        { x: 35, y: 33, scale: 0.74, rot: -12 },
        { x: 61, y: 42, scale: 0.74, rot: 14 },
        { x: 37, y: 45, scale: 0.68, rot: 8 },
        { x: 59, y: 31, scale: 0.68, rot: -10 }
    ];
    const stoneOffsets = [
        { x: 24, y: 39, rx: 4.2, ry: 2.8 },
        { x: 72, y: 39, rx: 4.2, ry: 2.8 },
        { x: 30, y: 48, rx: 3.8, ry: 2.5 },
        { x: 66, y: 48, rx: 3.8, ry: 2.5 },
        { x: 48, y: 51, rx: 4.0, ry: 2.6 },
        { x: 48, y: 26, rx: 3.8, ry: 2.5 },
        { x: 32, y: 28, rx: 3.5, ry: 2.3 },
        { x: 64, y: 28, rx: 3.5, ry: 2.3 },
        { x: 21, y: 44, rx: 3.3, ry: 2.2 },
        { x: 75, y: 44, rx: 3.3, ry: 2.2 },
        { x: 40, y: 52, rx: 3.2, ry: 2.1 },
        { x: 56, y: 52, rx: 3.2, ry: 2.1 }
    ];

    const stonesInWaterSvg = stoneOffsets.slice(0, stoneCountToDraw).map(s => `
        <ellipse cx="${s.x}" cy="${s.y}" rx="${s.rx}" ry="${s.ry}" fill="#cbd5e1" stroke="#475569" stroke-width="1.5"/>
    `).join('');

    const fishesSvg = fishOffsets.slice(0, fishCountToDraw).map(f => `
        <g transform="translate(${f.x}, ${f.y}) scale(${f.scale}) rotate(${f.rot})">
            <path d="M-11 0 C-5 -7, 6 -7, 12 0 C6 7, -5 7, -11 0 Z" fill="#ff6b6b" stroke="#7f1d1d" stroke-width="1.8"/>
            <path d="M11 0 L18 -6 L16 0 L18 6 Z" fill="#ffd166" stroke="#7f1d1d" stroke-width="1.6" stroke-linejoin="round"/>
            <circle cx="-5" cy="-1.5" r="1.5" fill="#ffffff"/>
            <circle cx="-5.3" cy="-1.5" r="0.8" fill="#1e293b"/>
            <path d="M-1 -3 C2 -4, 4 -2, 2 0 C0 1, -2 -1, -1 -3 Z" fill="#fff3bf"/>
        </g>
    `).join('');

    return `
        <svg width="78" height="58" viewBox="0 0 96 72" class="shrink-0 drop-shadow-xs">
            <ellipse cx="48" cy="40" rx="42" ry="24" fill="#8c6d53" stroke="#593a28" stroke-width="3"/>
            <ellipse cx="48" cy="39" rx="36" ry="19" fill="${hasFish ? '#4ecdc4' : '#7dd3fc'}" stroke="#2b6cb0" stroke-width="2"/>
            <path d="M24 36 Q36 31 48 36 T72 36" fill="none" stroke="rgba(255,255,255,0.75)" stroke-width="2" stroke-linecap="round"/>
            <path d="M28 45 Q40 41 52 45 T68 45" fill="none" stroke="rgba(255,255,255,0.55)" stroke-width="1.8" stroke-linecap="round"/>
            <ellipse cx="16" cy="24" rx="7" ry="5" fill="#cbd5e1" stroke="#475569" stroke-width="2"/>
            <ellipse cx="25" cy="21" rx="5" ry="3.5" fill="#94a3b8" stroke="#475569" stroke-width="1.8"/>
            <ellipse cx="78" cy="52" rx="7" ry="4.5" fill="#cbd5e1" stroke="#475569" stroke-width="2"/>
            ${hasFish ? `${stonesInWaterSvg}${fishesSvg}` : `
                <text x="48" y="43" text-anchor="middle" font-size="11" font-weight="900" fill="#1e3a8a">
                    🪨 空魚池
                </text>
            `}
        </svg>
    `;
}

// 渲染御花園主舞台上的「🎣 庭園錦鯉釣魚池」區塊（精簡卡片：僅顯示魚與石頭數量＋操作按鈕）
function renderGardenFishingPondSection() {
    const secEl = document.getElementById('gardenFishingPondSection');
    if (!secEl) return;

    const isVisiting = Boolean(farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId);
    const targetFarm = isVisiting ? farmState.viewingFarm : farmState.myFarm;
    if (!targetFarm) return;

    const nowTs = Date.now();
    const pond = getNormalizedGardenPondState(targetFarm, nowTs);
    if (!isVisiting && pond.hasFish && pond.remainFish > 0 && pond.fishPrize > 0 && !window._pondOwnIndexSynced) {
        window._pondOwnIndexSynced = true;
        const myPid = String(farmState.playerId || targetFarm.ownerId || '').trim();
        const myName = String(farmState.nickname || targetFarm.ownerName || `玩家_${myPid}`);
        if (myPid && myPid !== '__GUEST_VIEWER__') {
            syncPondDirectoryEntry(myPid, myName, pond, nowTs).catch(() => {});
        }
    }

    const countBadgesHtml = pond.hasFish
        ? `
            <div class="flex flex-wrap items-center gap-1.5">
                <span class="px-2 py-0.5 rounded-full bg-amber-100 border border-amber-400 text-[11px] font-black text-amber-900">
                    🐟 魚 ${pond.remainFish}/${pond.totalFish} 條（$${pond.fishPrize}）
                </span>
                <span class="px-2 py-0.5 rounded-full bg-slate-100 border border-slate-400 text-[11px] font-black text-slate-800">
                    🪨 石頭 ${pond.remainStones}/${pond.totalStones} 顆
                </span>
            </div>
        `
        : `
            <div class="flex flex-wrap items-center gap-1.5">
                <span class="px-2.5 py-0.5 rounded-full bg-white/90 border border-sky-300 text-[11px] font-black text-slate-700">
                    🐟 魚池沒有魚
                </span>
                ${!isVisiting && pond.awaitingClose ? `
                    <span class="px-2 py-0.5 rounded-full bg-amber-100 border border-amber-400 text-[11px] font-black text-amber-900">
                        📜 有釣魚紀錄待結束
                    </span>
                ` : ''}
            </div>
        `;

    const rightActionHtml = pond.hasFish
        ? (isVisiting
            ? `<button type="button" onclick="openGardenFishingPondModal()"
                class="px-3.5 py-2 rounded-xl bg-gradient-to-b from-[#ffe27a] to-[#f4c44e] border-2 border-[#593a28] text-xs font-black text-[#4a3228] shadow-2xs shrink-0 active:scale-95">
                🎣 投竿釣魚 ($${pond.ticketFee})
               </button>`
            : `<button type="button" onclick="openGardenFishingPondModal()"
                class="px-3.5 py-2 rounded-xl bg-white/95 border-2 border-[#593a28] text-xs font-black text-[#5a3e2b] shadow-2xs shrink-0">
                ⚙️ 管理魚池
               </button>`)
        : (isVisiting
            ? `<button type="button" onclick="openGardenFishingPondModal()"
                class="px-3.5 py-2 rounded-xl bg-white/90 border-2 border-[#593a28] text-xs font-black text-[#5a3e2b] shadow-2xs shrink-0">
                👀 查看魚池
               </button>`
            : (pond.awaitingClose
                ? `<button type="button" onclick="openGardenFishingPondModal()"
                    class="px-3.5 py-2 rounded-xl bg-gradient-to-b from-[#fde68a] to-[#fbbf24] border-2 border-[#78350f] text-xs font-black text-[#451a03] shadow-2xs shrink-0 active:scale-95">
                    📋 紀錄＆結束
                   </button>`
                : `<button type="button" onclick="openGardenFishingPondModal()"
                    class="px-3.5 py-2 rounded-xl bg-gradient-to-b from-[#7dd3fc] to-[#38bdf8] border-2 border-[#0c4a6e] text-xs font-black text-[#082f49] shadow-2xs shrink-0 active:scale-95">
                    🐟 買魚放池
                   </button>`));

    secEl.innerHTML = `
        <div onclick="openGardenFishingPondModal()"
            style="background: linear-gradient(180deg, #e0f2fe 0%, #bae6fd 58%, #93c5fd 100%); border: 3px solid #593a28; box-shadow: 0 4.5px 0 #4a2b1c, inset 0 1.5px 0 rgba(255,255,255,0.8);"
            class="rounded-2xl p-3 sm:p-3.5 cursor-pointer transition hover:brightness-[1.02]">
            <div class="flex items-center justify-between gap-2.5">
                <div class="flex items-center gap-2.5 min-w-0">
                    ${getPondSvgIllustration(pond.hasFish, pond.remainFish, pond.remainStones)}
                    <div class="min-w-0 space-y-1.5">
                        <div class="font-jp-serif text-sm sm:text-base font-black text-[#1e3a8a]">🎣 庭園釣魚池</div>
                        ${countBadgesHtml}
                    </div>
                </div>
                ${rightActionHtml}
            </div>
        </div>
    `;
}

function openGardenFishingPondModal(defaultTab = 'current') {
    _pondModalViewingTarget = null;
    _pondModalActiveTab = (defaultTab === 'all' || defaultTab === 'giant') ? defaultTab : 'current';
    if (!_pondDraftInitialized && farmState.myFarm) {
        const curPond = getNormalizedGardenPondState(farmState.myFarm, Date.now());
        _pondDraftFishCount = curPond.totalFish || 1;
        _pondDraftFishPrize = curPond.fishPrize || 100;
        _pondDraftStones = curPond.totalStones || 5;
        const minFee = computePondMinTicketFee(_pondDraftFishCount, _pondDraftFishPrize, _pondDraftStones);
        _pondDraftTicketFee = Math.max(minFee, curPond.ticketFee || minFee);
        _pondDraftInitialized = true;
    }
    renderGardenFishingPondModal();
    openModalPanel('gardenFishingPondModal');
}

// 園主調整設定參數（自動套用防轉錢動態收費邏輯）
function updatePondDraftConfig(field, value) {
    if (field === 'fishCount') {
        _pondDraftFishCount = Math.max(POND_MIN_FISH_COUNT, Math.min(POND_MAX_FISH_COUNT, Math.floor(Number(value) || 1)));
    } else if (field === 'fishPrize') {
        _pondDraftFishPrize = Math.max(POND_MIN_FISH_PRIZE, Math.min(POND_MAX_FISH_PRIZE, Math.floor(Number(value) || 100)));
    } else if (field === 'stones') {
        _pondDraftStones = Math.max(POND_MIN_STONES, Math.min(POND_MAX_STONES, Math.floor(Number(value) || POND_MIN_STONES)));
    } else if (field === 'ticketFee') {
        const minAllowed = computePondMinTicketFee(_pondDraftFishCount, _pondDraftFishPrize, _pondDraftStones);
        _pondDraftTicketFee = Math.max(minAllowed, Math.min(POND_MAX_TICKET_FEE, Math.floor(Number(value) || minAllowed)));
        renderGardenFishingPondModal();
        return;
    } else if (field === 'adSlogan') {
        _pondDraftAdSlogan = sanitizePondAdSlogan(value);
        const countEl = document.getElementById('pondDraftAdSloganCount');
        if (countEl) {
            countEl.textContent = `${Array.from(_pondDraftAdSlogan).length} / ${POND_MAX_AD_SLOGAN_LEN} 字`;
        }
        return;
    }

    const minAllowed = computePondMinTicketFee(_pondDraftFishCount, _pondDraftFishPrize, _pondDraftStones);
    if (_pondDraftTicketFee < minAllowed) {
        _pondDraftTicketFee = minAllowed;
    }
    renderGardenFishingPondModal();
}

// 園主花錢買魚放入魚池（扣 10% 手續費）
async function stockGardenFishingPond() {
    if (_isPondActionInFlight) return;
    if (farmState.isReadOnlyGuest || !farmState.myFarm) return;
    if (farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId) return;

    const nowTs = Date.now();
    const curPond = getNormalizedGardenPondState(farmState.myFarm, nowTs);
    if (curPond.hasFish) {
        showFarmToast('🐟 魚池裡還有魚喔', '請等池裡的魚全部被訪客釣走後，再放新的魚！');
        return;
    }

    const fishCount = Math.max(POND_MIN_FISH_COUNT, Math.min(POND_MAX_FISH_COUNT, Math.floor(Number(_pondDraftFishCount) || 1)));
    const fishPrize = Math.max(POND_MIN_FISH_PRIZE, Math.min(POND_MAX_FISH_PRIZE, Math.floor(Number(_pondDraftFishPrize) || 100)));
    const stones = Math.max(POND_MIN_STONES, Math.min(POND_MAX_STONES, Math.floor(Number(_pondDraftStones) || POND_MIN_STONES)));
    const minAllowedFee = computePondMinTicketFee(fishCount, fishPrize, stones);
    const ticketFee = Math.max(minAllowedFee, Math.min(POND_MAX_TICKET_FEE, Math.floor(Number(_pondDraftTicketFee) || minAllowedFee)));
    const adSlogan = sanitizePondAdSlogan(_pondDraftAdSlogan);

    const costInfo = computePondStockTotalCost(fishCount, fishPrize);
    const myCoins = Math.floor(Number(farmState.myFarm.coins || 0));
    if (myCoins < costInfo.totalCost) {
        showFarmToast(
            '💰 金幣不足',
            `放入 ${fishCount} 條 $${fishPrize} 錦鯉（獎金 $${costInfo.baseTotal} ＋ 10% 手續費 $${costInfo.feeAmount}）共需 $${costInfo.totalCost} 金幣（你目前有 $${myCoins}）！`
        );
        return;
    }

    _isPondActionInFlight = true;
    try {
        const nextCoins = myCoins - costInfo.totalCost;
        const nextPond = {
            hasFish: true,
            awaitingClose: false,
            lastStockCost: costInfo.totalCost,
            totalFish: fishCount,
            remainFish: fishCount,
            fishPrize,
            totalStones: stones,
            remainStones: stones,
            ticketFee,
            adSlogan,
            collectedFees: 0,
            castCount: 0,
            stockedAt: nowTs,
            cooldownUntil: 0,
            lastWinnerName: curPond.lastWinnerName || '',
            lastWinnerPrize: curPond.lastWinnerPrize || 0,
            lastCaughtAt: curPond.lastCaughtAt || 0,
            recentLogs: [
                {
                    text: `🐟 園主花 $${costInfo.totalCost}（含10%手續費）放入 ${fishCount} 條 $${fishPrize} 錦鯉與 ${stones} 顆石頭（單次 $${ticketFee}）`,
                    ts: nowTs
                },
                ...curPond.recentLogs
            ].slice(0, 8)
        };

        farmState.myFarm.coins = nextCoins;
        _pondDraftAdSlogan = '';
        farmState.myFarm.fishingPond = nextPond;
        farmState.myFarm.updatedAt = nowTs;
        savePondLocalBackup(farmState.playerId, nextPond);
        farmState.viewingFarm = farmState.myFarm;

        renderAllFarmUI();
        renderGardenFishingPondModal();

        await Promise.all([
            fbPut(`${FARM_ROOT_NODE}/${farmState.playerId}/fishingPond`, nextPond),
            fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
                coins: nextCoins,
                updatedAt: nowTs
            }),
            syncPondDirectoryEntry(
                farmState.playerId,
                String(farmState.nickname || farmState.myFarm.ownerName || `玩家_${farmState.playerId}`),
                nextPond,
                nowTs
            )
        ]);

        showFarmToast(
            '🐟 放魚成功！',
            `已扣除 $${costInfo.totalCost}（獎金 $${costInfo.baseTotal} ＋ 10% 手續費 $${costInfo.feeAmount}），放入 ${fishCount} 條魚＋${stones} 顆石頭，訪客每次釣魚 $${ticketFee}！`
        );
    } catch (err) {
        showFarmToast('⚠️ 放魚失敗', err.message || '請稍後再試');
    } finally {
        _isPondActionInFlight = false;
    }
}


// 園主在開放釣魚滿 24 小時後，自行提早結束本輪並清空魚池以重新設置（退回尚未被釣出的魚獎金本金）
async function closeGardenFishingPondEarly() {
    if (_isPondActionInFlight) return;
    if (farmState.isReadOnlyGuest || !farmState.myFarm) return;
    if (farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId) return;

    const nowTs = Date.now();
    const pond = getNormalizedGardenPondState(farmState.myFarm, nowTs);
    if (!pond.hasFish) {
        showFarmToast('💧 魚池目前沒有魚', '魚池已經是空的，可以直接買魚放池喔！');
        return;
    }
    if (!pond.canEarlyClose) {
        showFarmToast(
            '⏳ 尚未符合提早結束條件',
            `需開放釣魚滿 24 小時（還需 ${formatPondRemainTime(pond.remainEarlyCloseMs)}），或剩餘 1 條魚且中獎率 ≤ ${POND_LOW_ODDS_EARLY_CLOSE_MAX_PCT}% 時才可提早撤下！`
        );
        return;
    }

    const refundPrize = Math.max(0, pond.remainFish * pond.fishPrize);
    const nextCoins = Math.floor(Number(farmState.myFarm.coins || 0)) + refundPrize;

    _isPondActionInFlight = true;
    try {
        const nextPond = {
            hasFish: false,
            totalFish: 0,
            remainFish: 0,
            fishPrize: 0,
            totalStones: 0,
            remainStones: 0,
            ticketFee: pond.ticketFee,
            collectedFees: pond.collectedFees,
            castCount: pond.castCount,
            stockedAt: 0,
            cooldownUntil: 0,
            lastWinnerName: pond.lastWinnerName || '',
            lastWinnerPrize: pond.lastWinnerPrize || 0,
            lastCaughtAt: pond.lastCaughtAt || 0,
            recentLogs: [
                {
                    text: `🛑 園主已提早結束本輪魚池並重新設置（退回未釣出魚獎金 $${refundPrize}）`,
                    ts: nowTs
                },
                ...pond.recentLogs
            ].slice(0, 8)
        };

        farmState.myFarm.coins = nextCoins;
        _pondDraftAdSlogan = '';
        farmState.myFarm.fishingPond = nextPond;
        farmState.myFarm.updatedAt = nowTs;
        savePondLocalBackup(farmState.playerId, nextPond);
        farmState.viewingFarm = farmState.myFarm;

        renderAllFarmUI();
        renderGardenFishingPondModal();

        await Promise.all([
            fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
                coins: nextCoins,
                fishingPond: nextPond,
                updatedAt: nowTs
            }),
            syncPondDirectoryEntry(
                farmState.playerId,
                String(farmState.nickname || farmState.myFarm.ownerName || `玩家_${farmState.playerId}`),
                nextPond,
                nowTs
            )
        ]);

        showFarmToast(
            '🛑 已結束本輪魚池',
            `已清空魚池並退回未釣出魚獎金 $${refundPrize}，現在可以重新設定並放新魚囉！`
        );
    } catch (err) {
        showFarmToast('⚠️ 操作失敗', err.message || '請稍後再試');
    } finally {
        _isPondActionInFlight = false;
    }
}

// 當池裡的魚已被釣完（魚池沒有魚）時，園主查看紀錄後點擊「結束」即可清空本輪並重新設置魚池
async function finishAndResetGardenFishingPond() {
    if (_isPondActionInFlight) return;
    if (farmState.isReadOnlyGuest || !farmState.myFarm) return;
    if (farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId) return;

    const nowTs = Date.now();
    const pond = getNormalizedGardenPondState(farmState.myFarm, nowTs);
    if (pond.hasFish) {
        showFarmToast('🐟 魚池裡還有魚喔', '池內還有魚尚未釣完，無法直接結束！');
        return;
    }

    _isPondActionInFlight = true;
    try {
        const nextPond = {
            hasFish: false,
            awaitingClose: false,
            lastStockCost: 0,
            totalFish: 0,
            remainFish: 0,
            fishPrize: 0,
            totalStones: 0,
            remainStones: 0,
            ticketFee: pond.ticketFee,
            collectedFees: 0,
            castCount: 0,
            stockedAt: 0,
            cooldownUntil: 0,
            lastWinnerName: pond.lastWinnerName || '',
            lastWinnerPrize: pond.lastWinnerPrize || 0,
            lastCaughtAt: pond.lastCaughtAt || 0,
            recentLogs: [
                {
                    text: `✅ 園主已確認本輪釣魚紀錄並結束結算（本輪實收釣魚費 +$${pond.collectedFees}），重新開放設置魚池`,
                    ts: nowTs
                },
                ...pond.recentLogs
            ].slice(0, 8)
        };

        farmState.myFarm.fishingPond = nextPond;
        farmState.myFarm.updatedAt = nowTs;
        savePondLocalBackup(farmState.playerId, nextPond);
        farmState.viewingFarm = farmState.myFarm;

        renderAllFarmUI();
        renderGardenFishingPondModal();

        if (typeof fbPut === 'function' && farmState.playerId && farmState.playerId !== '__GUEST_VIEWER__') {
            await Promise.all([
                fbPut(`${FARM_ROOT_NODE}/${farmState.playerId}/fishingPond`, nextPond),
                fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, { updatedAt: nowTs }),
                syncPondDirectoryEntry(
                    farmState.playerId,
                    String(farmState.nickname || farmState.myFarm.ownerName || `玩家_${farmState.playerId}`),
                    nextPond,
                    nowTs
                )
            ]);
        }

        showFarmToast('✅ 已結束本輪魚池', '現在可以重新設定魚數量、獎金、石頭數並放新魚囉！');
    } catch (err) {
        showFarmToast('⚠️ 操作失敗', err.message || '請稍後再試');
    } finally {
        _isPondActionInFlight = false;
    }
}

// 成功釣到魚時同步通知好友系統（御花園好友動態 ＋ 好友聊天室系統訊息）
async function notifyFriendSystemOnFishCaught(hostId, hostName, visitorId, visitorName, fishPrize, ticketFee, nowTs) {
    const isPairedFriend = Boolean(
        farmState.viewingIsFriend ||
        (Array.isArray(farmState.friends) && farmState.friends.some(f => String(f && f.id).trim() === String(hostId).trim()))
    );
    if (!isPairedFriend) return;
    if (!hostId || !visitorId || hostId === visitorId || hostId === '__LOCAL_TEST_POND_HOST__') return;

    try {
        const pairKey = [String(hostId).trim(), String(visitorId).trim()].sort().join('__');
        const timeStr = new Date(nowTs).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' });
        const chatText = `🎣【御花園釣魚大獎】好友「${visitorName}」在「${hostName}」的錦鯉釣魚池成功釣起大錦鯉，獲得 $${fishPrize} 金幣！`;

        if (typeof fbPush === 'function' && typeof MAIN_CHATS_NODE !== 'undefined') {
            await fbPush(`${MAIN_CHATS_NODE}/${pairKey}`, {
                senderId: 'system',
                text: chatText,
                time: timeStr,
                ts: nowTs
            }).catch(() => {});
        }
        if (typeof fbPatch === 'function' && typeof MAIN_CHAT_META_NODE !== 'undefined') {
            await fbPatch(`${MAIN_CHAT_META_NODE}/${pairKey}`, {
                lastMsg: chatText,
                lastTs: nowTs,
                updatedAt: nowTs
            }).catch(() => {});
        }
    } catch (e) { /* ignore chat sync error */ }
}

// 訪客花錢投竿釣魚（支援當前拜訪庭園或從「全部魚池總覽」直接指定園主投竿）
async function castVisitorFishingRod(explicitHostId = '') {
    if (_isPondActionInFlight) return;
    if (farmState.isReadOnlyGuest || !farmState.myFarm) {
        showFarmToast('🔐 訪客模式無法釣魚', '請先登入自己的玩家通行碼再來釣魚喔！');
        return;
    }
    const hostId = String(explicitHostId || (_pondModalViewingTarget && _pondModalViewingTarget.ownerId) || farmState.viewingOwnerId || '').trim();
    if (!hostId || hostId === String(farmState.playerId || '').trim()) {
        showFarmToast('🎣 這是你自己的魚池', '魚池是設計給來訪的朋友與街坊玩家投幣釣魚的喔！');
        return;
    }

    _isPondActionInFlight = true;
    try {
        const nowTs = Date.now();
        const isMockHost = hostId === '__LOCAL_TEST_POND_HOST__';
        const isCurrentlyViewingThisHost = String(farmState.viewingOwnerId || '').trim() === hostId;
        let latestHostRaw = null;
        if (isMockHost) {
            latestHostRaw = farmState.viewingFarm;
        } else if (typeof fbGet === 'function') {
            const [remotePond, remoteCoins, remoteOwnerName, remoteLogs] = await Promise.all([
                fbGet(`${FARM_ROOT_NODE}/${hostId}/fishingPond`).catch(() => null),
                fbGet(`${FARM_ROOT_NODE}/${hostId}/coins`).catch(() => null),
                fbGet(`${FARM_ROOT_NODE}/${hostId}/ownerName`).catch(() => null),
                fbGet(`${FARM_ROOT_NODE}/${hostId}/logs`).catch(() => null)
            ]);
            if (remotePond && typeof remotePond === 'object') {
                const baseViewing = (isCurrentlyViewingThisHost && farmState.viewingFarm && typeof farmState.viewingFarm === 'object')
                    ? farmState.viewingFarm
                    : {};
                latestHostRaw = {
                    ...baseViewing,
                    fishingPond: remotePond,
                    coins: typeof remoteCoins === 'number' ? remoteCoins : Number(baseViewing.coins || 0),
                    ownerName: typeof remoteOwnerName === 'string' && remoteOwnerName ? remoteOwnerName : (baseViewing.ownerName || ''),
                    logs: Array.isArray(remoteLogs) ? remoteLogs : (baseViewing.logs || [])
                };
            }
        }
        const hostDoc = (latestHostRaw && typeof latestHostRaw === 'object')
            ? { ...latestHostRaw, ownerId: hostId }
            : (isCurrentlyViewingThisHost ? farmState.viewingFarm : null);
        if (!hostDoc) {
            showFarmToast('⚠️ 讀取魚池失敗', '請稍後再試');
            return;
        }

        const pond = getNormalizedGardenPondState(hostDoc, nowTs);
        if (!pond.hasFish || pond.remainFish <= 0 || pond.fishPrize <= 0) {
            if (isCurrentlyViewingThisHost) {
                farmState.viewingFarm = hostDoc;
                renderGardenFishingPondSection();
            }
            await syncPondDirectoryEntry(hostId, String(hostDoc.ownerName || `玩家_${hostId}`), pond, nowTs);
            renderGardenFishingPondModal();
            showFarmToast('💧 魚池裡的魚已被釣完', '該魚池目前沒有剩餘的魚囉！');
            return;
        }

        const fee = pond.ticketFee;
        const myCoins = Math.floor(Number(farmState.myFarm.coins || 0));
        if (myCoins < fee) {
            showFarmToast('💰 金幣不足', `在這裡釣魚一次需要 $${fee} 金幣（你目前有 $${myCoins} 金幣）！`);
            return;
        }

        // 抽籤計算：remainFish 條魚 + remainStones 顆石頭 => 中獎機率 = remainFish / (remainFish + remainStones)
        const totalSlots = pond.remainFish + pond.remainStones;
        const caughtFish = Math.floor(Math.random() * totalSlots) < pond.remainFish;

        const visitorId = String(farmState.playerId || '').trim();
        const visitorName = String(farmState.nickname || '熱心訪客');
        const hostName = String(hostDoc.ownerName || '園主');
        const timeStr = new Date(nowTs).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' });
        const isFriend = Boolean(
            farmState.viewingIsFriend ||
            (Array.isArray(farmState.friends) && farmState.friends.some(f => String(f && f.id).trim() === hostId))
        );

        let nextVisitorCoins = myCoins - fee;
        let nextHostCoins = Math.floor(Number(hostDoc.coins || 0)) + fee;
        const nextCollectedFees = pond.collectedFees + fee;
        const nextCastCount = pond.castCount + 1;

        let nextPond;
        let hostGardenLogObj;

        if (caughtFish) {
            // 派發魚的獎金金幣給成功釣到魚的玩家
            nextVisitorCoins += pond.fishPrize;
            const nextRemainFish = Math.max(0, pond.remainFish - 1);
            const allCaught = nextRemainFish <= 0;

            nextPond = {
                ...pond,
                hasFish: !allCaught,
                awaitingClose: allCaught,
                totalFish: allCaught ? 0 : pond.totalFish,
                remainFish: nextRemainFish,
                fishPrize: allCaught ? 0 : pond.fishPrize,
                remainStones: allCaught ? 0 : pond.remainStones,
                collectedFees: nextCollectedFees,
                castCount: nextCastCount,
                cooldownUntil: 0,
                lastWinnerName: visitorName,
                lastWinnerPrize: pond.fishPrize,
                lastCaughtAt: nowTs,
                recentLogs: [
                    {
                        text: allCaught
                            ? `🎉 ${visitorName} 花 $${fee} 釣走最後一條 $${pond.fishPrize} 錦鯉！`
                            : `🎉 ${visitorName} 花 $${fee} 釣走 1 條 $${pond.fishPrize} 錦鯉！（池內還剩 ${nextRemainFish} 條魚）`,
                        ts: nowTs
                    },
                    ...pond.recentLogs
                ].slice(0, 8)
            };

            // 釣到魚中獎紀錄統一歸類為「⚙️ 系統 (system)」類別
            hostGardenLogObj = {
                id: `LOG_${nowTs}_POND_SYS`,
                category: 'system',
                text: isFriend
                    ? `🎣 好友「${visitorName}」在你的釣魚池成功釣起錦鯉，獲得 $${pond.fishPrize} 金幣！`
                    : `🎣 ${visitorName} 在你的釣魚池幸運釣走了 $${pond.fishPrize} 錦鯉！`,
                time: timeStr,
                ts: nowTs
            };

            // 釣魚者自己的庭園手札也統一歸類為「⚙️ 系統 (system)」類別
            const myOwnLogObj = {
                id: `LOG_${nowTs}_MYPOND_SYS`,
                category: 'system',
                text: isFriend
                    ? `🎣 你在好友「${hostName}」的釣魚池成功釣起錦鯉，獲得 $${pond.fishPrize} 金幣！`
                    : `🎣 你在「${hostName}」的釣魚池成功釣起錦鯉，獲得 $${pond.fishPrize} 金幣！`,
                time: timeStr,
                ts: nowTs
            };
            const prevMyLogs = Array.isArray(farmState.myFarm.logs) ? farmState.myFarm.logs.slice(0, 19) : [];
            farmState.myFarm.logs = [myOwnLogObj, ...prevMyLogs];
        } else {
            const nextRemainStones = Math.max(0, pond.remainStones - 1);
            nextPond = {
                ...pond,
                remainStones: nextRemainStones,
                collectedFees: nextCollectedFees,
                castCount: nextCastCount,
                recentLogs: [
                    {
                        text: `🪨 ${visitorName} 花 $${fee} 釣起一顆大石頭（池內剩 ${pond.remainFish} 魚 + ${nextRemainStones} 石）`,
                        ts: nowTs
                    },
                    ...pond.recentLogs
                ].slice(0, 8)
            };
            hostGardenLogObj = {
                id: isFriend ? `LOG_${nowTs}_STONE_FRIEND` : `LOG_${nowTs}_STONE`,
                category: isFriend ? 'friend' : 'stranger',
                text: isFriend
                    ? `🪨 好友「${visitorName}」花 $${fee} 來釣魚，釣到一顆石頭！`
                    : `🪨 ${visitorName} 花 $${fee} 來釣魚，結果釣到一顆石頭！`,
                time: timeStr,
                ts: nowTs
            };
        }

        farmState.myFarm.coins = nextVisitorCoins;
        farmState.myFarm.updatedAt = nowTs;
        hostDoc.coins = nextHostCoins;
        hostDoc.fishingPond = nextPond;
        hostDoc.updatedAt = nowTs;
        const prevLogs = Array.isArray(hostDoc.logs) ? hostDoc.logs.slice(0, 19) : [];
        hostDoc.logs = [hostGardenLogObj, ...prevLogs];
        if (isCurrentlyViewingThisHost) {
            farmState.viewingFarm = hostDoc;
        }
        if (_pondModalViewingTarget && String(_pondModalViewingTarget.ownerId) === hostId) {
            _pondModalViewingTarget.fishingPond = nextPond;
        }

        renderAllFarmUI();
        if (!isMockHost) {
            await syncPondDirectoryEntry(hostId, hostName, nextPond, nowTs);
        }
        renderGardenFishingPondModal();

        const saveTasks = [
            fbPatch(`${FARM_ROOT_NODE}/${visitorId}`, {
                coins: nextVisitorCoins,
                logs: farmState.myFarm.logs,
                updatedAt: nowTs
            })
        ];
        if (!isMockHost) {
            saveTasks.push(fbPatch(`${FARM_ROOT_NODE}/${hostId}`, {
                coins: nextHostCoins,
                fishingPond: nextPond,
                logs: hostDoc.logs,
                updatedAt: nowTs
            }));
        }
        if (caughtFish && !isMockHost) {
            saveTasks.push(notifyFriendSystemOnFishCaught(hostId, hostName, visitorId, visitorName, pond.fishPrize, fee, nowTs));
        }
        await Promise.all(saveTasks);

        if (caughtFish) {
            const netGain = pond.fishPrize - fee;
            const extraMsg = nextPond.hasFish
                ? `池內還剩 ${nextPond.remainFish} 條魚！`
                : `池內錦鯉已全數被釣走！`;
            showFarmToast(
                `🎉 恭喜釣到大錦鯉！（獲得 $${pond.fishPrize}）`,
                `已派發 $${pond.fishPrize} 金幣至你的帳戶（淨賺 ${netGain >= 0 ? '+' : ''}$${netGain}）並同步顯示於好友系統！${extraMsg}`
            );
        } else {
            showFarmToast(
                '🪨 哎呀，釣到一顆石頭！',
                `本次花費 $${fee}（已付給 ${hostName}），池中還剩 ${nextPond.remainFish} 條魚與 ${nextPond.remainStones} 顆石頭（下一竿中獎率 ${nextPond.remainFish}/${nextPond.remainFish + nextPond.remainStones}）！`
            );
        }
    } catch (err) {
        showFarmToast('⚠️ 釣魚連線異常', err.message || '請稍後再試');
    } finally {
        _isPondActionInFlight = false;
    }
}

function renderGardenFishingPondModal() {
    const bodyEl = document.getElementById('gardenFishingPondModalBody');
    if (!bodyEl) return;

    const myPid = String(farmState.playerId || '').trim();
    const modalPreview = (_pondModalViewingTarget && String(_pondModalViewingTarget.ownerId || '').trim() && String(_pondModalViewingTarget.ownerId || '').trim() !== myPid)
        ? _pondModalViewingTarget
        : null;
    const isVisiting = Boolean(modalPreview || (farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId));
    const targetFarm = modalPreview
        ? { ownerId: modalPreview.ownerId, ownerName: modalPreview.ownerName, fishingPond: modalPreview.fishingPond }
        : (isVisiting ? farmState.viewingFarm : farmState.myFarm);
    if (!targetFarm) return;

    const nowTs = Date.now();
    const pond = getNormalizedGardenPondState(targetFarm, nowTs);
    const myCoins = farmState.myFarm ? Math.floor(Number(farmState.myFarm.coins || 0)) : 0;
    const hostName = String(targetFarm.ownerName || '園主');
    const modalPreviewReturnBarHtml = modalPreview ? `
        <div class="flex items-center justify-between gap-2 px-3 py-1.5 mb-2 rounded-xl bg-amber-50 border border-amber-300 text-xs">
            <span class="font-bold text-[#5a3e2b] truncate">👀 正在查看 <strong class="text-[#1e3a8a]">${escapeHtml(hostName)}</strong> 的魚池（花園維持在自己家）</span>
            <button type="button" onclick="resetPondModalPreviewToOwn()"
                class="px-2.5 py-0.5 rounded-lg bg-white hover:bg-amber-100 border border-amber-400 text-[11px] font-black text-[#5a3e2b] shrink-0 active:scale-95">
                ← 回自己魚池
            </button>
        </div>
    ` : '';

    const topTabsHtml = `
        <div class="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-sky-100/90 border-2 border-sky-300 mb-3">
            <button type="button" onclick="switchGardenFishingPondTab('current')"
                class="py-2 px-2 rounded-xl text-xs font-black transition ${_pondModalActiveTab === 'current'
                    ? 'bg-[#1e3a8a] text-white shadow-xs'
                    : 'bg-white/75 text-[#1e3a8a] hover:bg-white'}">
                當前
            </button>
            <button type="button" onclick="switchGardenFishingPondTab('all')"
                class="py-2 px-2 rounded-xl text-xs font-black transition ${_pondModalActiveTab === 'all'
                    ? 'bg-[#1e3a8a] text-white shadow-xs'
                    : 'bg-white/75 text-[#1e3a8a] hover:bg-white'}">
                全部
            </button>
            <button type="button" onclick="switchGardenFishingPondTab('giant')"
                class="py-2 px-2 rounded-xl text-xs font-black transition ${_pondModalActiveTab === 'giant'
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'bg-amber-50/90 text-amber-900 hover:bg-white'}">
                🐋 月老巨無霸
            </button>
        </div>
    `;

    if (_pondModalActiveTab === 'giant') {
        bodyEl.innerHTML = renderGiantKoiTabHtml(topTabsHtml, nowTs);
        return;
    }

    if (_pondModalActiveTab === 'all') {
        const totalCount = _pondDirectoryList.length;
        const totalPages = Math.max(1, Math.ceil(totalCount / POND_DIRECTORY_PAGE_SIZE));
        const curPage = Math.max(1, Math.min(totalPages, _pondDirectoryPage || 1));
        const startIdx = (curPage - 1) * POND_DIRECTORY_PAGE_SIZE;
        const pageSlice = _pondDirectoryList.slice(startIdx, startIdx + POND_DIRECTORY_PAGE_SIZE);
        const endNum = startIdx + pageSlice.length;

        const listBodyHtml = _pondDirectoryLoading
            ? `<div class="p-6 text-center text-xs font-bold text-sky-800">⏳ 正在載入第 ${curPage} 頁（第 ${startIdx + 1}～${startIdx + POND_DIRECTORY_PAGE_SIZE} 個）魚池...</div>`
            : (totalCount === 0
                ? `
                    <div class="p-6 rounded-2xl bg-slate-50 border-2 border-slate-200 text-center space-y-2">
                        <div class="text-2xl">💧</div>
                        <div class="text-xs font-black text-slate-700">目前沒有任何魚池還有剩餘的魚與獎金</div>
                        <div class="text-[11px] font-bold text-slate-500">只要有玩家買魚放池且魚獎金尚未被釣完，就會顯示在這裡喔！</div>
                    </div>
                `
                : pageSlice.map((item, idx) => {
                    const rankNo = startIdx + idx + 1;
                    return `
                        <div class="px-3.5 py-2.5 rounded-2xl bg-gradient-to-r from-sky-50 to-blue-50/70 border-2 border-sky-300 flex items-center justify-between gap-2.5">
                            <div class="min-w-0 flex-1 space-y-1.5">
                                <div class="flex items-center gap-1.5 min-w-0 flex-wrap">
                                    <span class="px-1.5 py-0.5 rounded-lg bg-[#1e3a8a] text-white text-[11px] font-black tabular-nums shrink-0">#${rankNo}</span>
                                    <span class="font-jp-serif text-sm font-black text-[#1e3a8a] truncate">${escapeHtml(item.ownerName)} 的魚池</span>
                                    ${item.adSlogan ? `<span class="px-2 py-0.5 rounded-full bg-sky-100 border border-sky-300 text-xs font-normal text-black shrink-0">${escapeHtml(item.adSlogan)}</span>` : ''}
                                </div>
                                <div class="flex items-center gap-1.5 flex-wrap">
                                    <span class="px-2 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-xs font-black text-amber-900 shrink-0">剩 ${item.remainFish} 條魚</span>
                                    <span class="px-2 py-0.5 rounded-full bg-emerald-100 border border-emerald-300 text-xs font-black text-emerald-800 shrink-0">🎯 ${item.catchProbPct}%</span>
                                </div>
                            </div>
                            <button type="button" onclick="viewPondDetailFromDirectory('${escapeHtml(item.ownerId)}')"
                                class="px-2.5 py-1.5 rounded-lg bg-gradient-to-b from-[#ffe27a] to-[#f4c44e] hover:opacity-95 border-2 border-[#593a28] text-[11px] font-black text-[#4a3228] shadow-2xs shrink-0 active:scale-95">
                                查看
                            </button>
                        </div>
                    `;
                }).join(''));

        const paginationHtml = (!_pondDirectoryLoading && totalCount > 0)
            ? `
                <div class="flex items-center justify-between gap-2 pt-1.5 border-t border-sky-200 text-xs font-black text-[#1e3a8a]">
                    <span>顯示第 ${startIdx + 1}～${endNum} 個（第 ${curPage} / ${totalPages} 頁）</span>
                    <div class="flex items-center gap-1.5">
                        <button type="button" onclick="goToPondDirectoryPage(${curPage - 1})" ${curPage <= 1 ? 'disabled' : ''}
                            class="px-2.5 py-1 rounded-xl bg-white border border-sky-300 text-[#1e3a8a] disabled:opacity-40">
                            ◀ 上一頁
                        </button>
                        <button type="button" onclick="goToPondDirectoryPage(${curPage + 1})" ${curPage >= totalPages ? 'disabled' : ''}
                            class="px-2.5 py-1 rounded-xl bg-white border border-sky-300 text-[#1e3a8a] disabled:opacity-40">
                            下一頁 ▶
                        </button>
                    </div>
                </div>
            `
            : '';

        bodyEl.innerHTML = `
            ${topTabsHtml}
            <div class="space-y-2.5">
                <div class="flex items-center justify-between gap-2 px-1">
                    <span class="text-xs font-black text-[#1e3a8a]">🐟 共 <strong>${totalCount}</strong> 座魚池（每頁 5 個）</span>
                    ${(() => {
                        const cdSec = getPondManualRefreshRemainSec('all');
                        return `<button type="button" onclick="manualRefreshPondDirectory()" ${cdSec > 0 ? 'disabled' : ''}
                            class="px-2.5 py-1 rounded-xl border text-[11px] font-black transition ${cdSec > 0
                                ? 'bg-slate-100 border-slate-300 text-slate-400 cursor-not-allowed tabular-nums'
                                : 'bg-white hover:bg-sky-50 border-sky-300 text-[#1e3a8a] active:scale-95'}">
                            ${cdSec > 0 ? `⏳ 冷卻 (${cdSec}s)` : '↻ 重新整理'}
                        </button>`;
                    })()}
                </div>
                <div class="space-y-2">
                    ${listBodyHtml}
                </div>
                ${paginationHtml}
            </div>
        `;
        return;
    }

    const logsHtml = pond.recentLogs.length > 0
        ? pond.recentLogs.map(lg => `
            <div class="px-2.5 py-1.5 rounded-lg bg-white/90 border border-sky-200 text-[11px] font-bold text-[#334155] flex items-center justify-between gap-2">
                <span>${escapeHtml(lg.text || '')}</span>
                <span class="text-[10px] text-slate-400 shrink-0">${lg.ts ? new Date(lg.ts).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' }) : ''}</span>
            </div>
        `).join('')
        : `<div class="text-xs text-slate-500 text-center py-2">尚無釣魚紀錄</div>`;

    // 訪客視角
    if (isVisiting) {
        if (pond.hasFish) {
            bodyEl.innerHTML = `${topTabsHtml}${modalPreviewReturnBarHtml}
                <div class="p-4 rounded-2xl bg-gradient-to-b from-sky-50 to-blue-50 border-2 border-sky-300 text-center space-y-2.5">
                    <div class="flex justify-center">${getPondSvgIllustration(true, pond.remainFish, pond.remainStones)}</div>
                    <h4 class="font-jp-serif text-base font-black text-[#1e3a8a]">${escapeHtml(hostName)} 的錦鯉釣魚池</h4>
                    ${pond.adSlogan ? `
                        <div class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-rose-100 via-amber-100 to-rose-100 border border-rose-300 text-xs font-black text-rose-900 shadow-2xs">
                            <span>📣</span>
                            <span>${escapeHtml(pond.adSlogan)}</span>
                        </div>
                    ` : ''}
                    <div class="grid grid-cols-3 gap-2 text-center pt-1">
                        <div class="p-2 rounded-xl bg-white border border-amber-300">
                            <div class="text-[10px] font-bold text-amber-700">🐟 單條魚獎金</div>
                            <div class="text-sm font-black text-amber-600">$${pond.fishPrize}（剩 ${pond.remainFish} 條）</div>
                        </div>
                        <div class="p-2 rounded-xl bg-white border border-slate-300">
                            <div class="text-[10px] font-bold text-slate-600">🪨 池內石頭</div>
                            <div class="text-sm font-black text-slate-700">剩 ${pond.remainStones} 顆</div>
                        </div>
                        <div class="p-2 rounded-xl bg-white border border-emerald-300">
                            <div class="text-[10px] font-bold text-emerald-700">🎯 當前中獎率</div>
                            <div class="text-sm font-black text-emerald-600">${pond.remainFish} / ${pond.totalPoolSlots} (${pond.catchProbPct}%)</div>
                        </div>
                    </div>
                    <p class="text-xs text-[#334155] font-bold leading-relaxed">
                        池中共有 <strong>${pond.remainFish} 條錦鯉</strong> 與 <strong>${pond.remainStones} 顆石頭</strong>，每次投竿花費 <strong>$${pond.ticketFee}</strong>。<br>
                        成功釣到魚立即派發 <strong>$${pond.fishPrize} 金幣</strong> 並顯示於好友系統！
                    </p>
                    <button type="button" onclick="castVisitorFishingRod()"
                        class="w-full py-3 rounded-2xl bg-gradient-to-b from-[#ffe27a] to-[#f4c44e] hover:opacity-95 border-2.5 border-[#593a28] text-sm font-black text-[#4a3228] shadow-md transition active:scale-95">
                        🎣 花費 $${pond.ticketFee} 投竿釣魚！
                    </button>
                </div>
                <div class="space-y-1.5">
                    <div class="text-xs font-black text-[#5a3e2b]">📜 魚池近期動態</div>
                    <div class="space-y-1 max-h-36 overflow-y-auto">${logsHtml}</div>
                </div>
            `;
        } else {
            bodyEl.innerHTML = `${topTabsHtml}${modalPreviewReturnBarHtml}
                <div class="p-4 rounded-2xl bg-slate-50 border-2 border-slate-200 text-center space-y-2.5">
                    <div class="flex justify-center">${getPondSvgIllustration(false, 0, 0)}</div>
                    <h4 class="font-jp-serif text-base font-black text-slate-700">
                        💧 園主目前尚未放魚
                    </h4>
                    <p class="text-xs text-slate-600 font-bold leading-relaxed">
                        ${pond.lastWinnerName
                            ? `上一輪錦鯉已被 <strong>${escapeHtml(pond.lastWinnerName)}</strong> 釣走（抱走 $${pond.lastWinnerPrize}），等待 ${escapeHtml(hostName)} 放入新魚中！`
                            : `${escapeHtml(hostName)} 的魚池目前是空的，等園主放入新魚後再來試試手氣吧！`}
                    </p>
                </div>
                <div class="space-y-1.5">
                    <div class="text-xs font-black text-[#5a3e2b]">📜 魚池近期動態</div>
                    <div class="space-y-1 max-h-36 overflow-y-auto">${logsHtml}</div>
                </div>
            `;
        }
        return;
    }

    // 園主自己視角：營業中
    if (pond.hasFish) {
        const totalBasePrize = pond.totalFish * pond.fishPrize;
        const paidWithFee = computePondStockTotalCost(pond.totalFish, pond.fishPrize).totalCost;
        bodyEl.innerHTML = `${topTabsHtml}
            <div class="p-4 rounded-2xl bg-gradient-to-b from-sky-50 to-blue-50 border-2 border-sky-300 space-y-2.5">
                <div class="flex items-center justify-between gap-2 flex-wrap">
                    <span class="px-2.5 py-0.5 rounded-full bg-emerald-600 text-white text-[11px] font-black">🐟 營業開放訪客釣魚中</span>
                    <span class="text-xs font-black text-[#1e3a8a]">已吸引投竿：${pond.castCount} 次</span>
                </div>
                ${pond.adSlogan ? `
                    <div class="px-3 py-1.5 rounded-xl bg-rose-50 border border-rose-300 text-xs font-black text-rose-900 flex items-center gap-1.5">
                        <span>📣 宣傳廣告：</span>
                        <span>${escapeHtml(pond.adSlogan)}</span>
                    </div>
                ` : ''}
                <div class="grid grid-cols-3 gap-2 text-center">
                    <div class="p-2 rounded-xl bg-white border border-amber-300">
                        <div class="text-[10px] font-bold text-amber-700">放入成本（含10%費）</div>
                        <div class="text-sm font-black text-amber-600">$${paidWithFee}</div>
                    </div>
                    <div class="p-2 rounded-xl bg-white border border-emerald-300">
                        <div class="text-[10px] font-bold text-emerald-700">已實收釣魚費</div>
                        <div class="text-sm font-black text-emerald-600">+$${pond.collectedFees}</div>
                    </div>
                    <div class="p-2 rounded-xl bg-white border border-slate-300">
                        <div class="text-[10px] font-bold text-slate-600">目前池內狀態</div>
                        <div class="text-sm font-black text-slate-800">${pond.remainFish} 魚 + ${pond.remainStones} 石</div>
                    </div>
                </div>
                <div class="p-2.5 rounded-xl bg-white/90 border border-sky-200 text-xs text-[#334155] font-bold leading-relaxed">
                    ・單條魚獎金：<strong>$${pond.fishPrize}</strong>（總獎金 $${totalBasePrize}）｜單次訪客釣魚費：<strong>$${pond.ticketFee}</strong><br>
                    ・下一竿中獎機率：<strong>${pond.remainFish} / ${pond.totalPoolSlots} (${pond.catchProbPct}%)</strong><br>
                    ・可持續放著讓訪客釣完為止；若想提早結束並重新設置，需<strong>開放釣魚滿 24 小時後</strong>（或<strong>剩 1 條魚且中獎率 ≤ 16%</strong>）即可提早撤下。
                </div>
                <div class="pt-0.5">
                    ${pond.canEarlyClose ? `
                        <button type="button" onclick="closeGardenFishingPondEarly()"
                            class="w-full py-2.5 px-3 rounded-xl bg-gradient-to-b from-[#fda4af] to-[#fb7185] hover:opacity-95 border-2 border-[#881337] text-xs font-black text-white shadow-xs transition active:scale-95">
                            🛑 提早結束本輪並重新設置（退回未釣出獎金 $${pond.remainFish * pond.fishPrize}）
                        </button>
                    ` : `
                        <button type="button" disabled
                            class="w-full py-2.5 px-3 rounded-xl bg-slate-200 border border-slate-300 text-xs font-black text-slate-500 cursor-not-allowed">
                            ⏳ 待${formatPondUnlockDateTime(pond.earlyCloseUnlockAt)}後才可提早結束
                        </button>
                    `}
                </div>
            </div>
            ${isPondLocalTestEnv() ? `
                <div class="p-3 rounded-2xl bg-amber-50 border-2 border-dashed border-amber-400 space-y-2">
                    <div class="text-[11px] font-black text-amber-900">🧪 地端測試專用工具（僅本機測試顯示）</div>
                    <div class="grid grid-cols-2 gap-2">
                        <button type="button" onclick="debugSimulateVisitorCastOnMyPond()"
                            class="py-2 px-2.5 rounded-xl bg-amber-400 hover:bg-amber-500 border border-amber-700 text-[11px] font-black text-[#382826]">
                            👤 模擬訪客來釣魚
                        </button>
                        <button type="button" onclick="debugVisitMockStrangerPond()"
                            class="py-2 px-2.5 rounded-xl bg-white hover:bg-amber-100 border border-amber-400 text-[11px] font-black text-amber-900">
                            🎣 去別人家釣魚測試
                        </button>
                        ${!pond.canEarlyClose ? `
                            <button type="button" onclick="debugFastForwardPond24h()"
                                class="col-span-2 py-2 px-2.5 rounded-xl bg-white hover:bg-amber-100 border border-amber-400 text-[11px] font-black text-amber-900">
                                ⏩ 模擬已開放滿 24 小時（解鎖提早結束按鈕）
                            </button>
                        ` : ''}
                    </div>
                </div>
            ` : ''}
            <div class="space-y-1.5">
                <div class="text-xs font-black text-[#5a3e2b]">📜 訪客釣魚紀錄</div>
                <div class="space-y-1 max-h-40 overflow-y-auto">${logsHtml}</div>
            </div>
        `;
        return;
    }

    // 園主自己視角：魚已全部被釣完（魚池沒有魚），顯示本輪結算與釣魚紀錄，點擊「結束」即可重新設置魚池
    if (pond.awaitingClose) {
        bodyEl.innerHTML = `${topTabsHtml}
            <div class="p-4 rounded-2xl bg-gradient-to-b from-amber-50 to-sky-50 border-2 border-amber-300 space-y-3">
                <div class="flex flex-col items-center text-center space-y-1.5">
                    ${getPondSvgIllustration(false, 0, 0)}
                    <h4 class="font-jp-serif text-base font-black text-[#1e3a8a]">🐟 魚池沒有魚（本輪錦鯉已全數被釣走）</h4>
                    <p class="text-xs font-bold text-[#5a3e2b]">檢視下方訪客釣魚紀錄後，點擊「結束」即可重新設置魚池！</p>
                </div>

                <div class="grid grid-cols-3 gap-2 text-center">
                    <div class="p-2 rounded-xl bg-white border border-amber-300">
                        <div class="text-[10px] font-bold text-amber-700">本輪放入成本</div>
                        <div class="text-sm font-black text-amber-600">$${pond.lastStockCost || 0}</div>
                    </div>
                    <div class="p-2 rounded-xl bg-white border border-emerald-300">
                        <div class="text-[10px] font-bold text-emerald-700">本輪實收釣魚費</div>
                        <div class="text-sm font-black text-emerald-600">+$${pond.collectedFees}</div>
                    </div>
                    <div class="p-2 rounded-xl bg-white border border-sky-300">
                        <div class="text-[10px] font-bold text-sky-700">總吸引投竿次數</div>
                        <div class="text-sm font-black text-[#1e3a8a]">${pond.castCount} 次</div>
                    </div>
                </div>

                <button type="button" onclick="finishAndResetGardenFishingPond()"
                    class="w-full py-3 rounded-2xl bg-gradient-to-b from-[#fde68a] to-[#f59e0b] hover:opacity-95 border-2.5 border-[#78350f] text-sm font-black text-[#451a03] shadow-md transition active:scale-95">
                    ✅ 結束本輪並重新設置魚池
                </button>
            </div>

            <div class="space-y-1.5 pt-1">
                <div class="text-xs font-black text-[#5a3e2b]">📜 訪客釣魚紀錄</div>
                <div class="space-y-1 max-h-44 overflow-y-auto">${logsHtml}</div>
            </div>
        `;
        return;
    }

    // 空池狀態：自訂設定面板
    const totalSlots = _pondDraftFishCount + _pondDraftStones;
    const probText = `${_pondDraftFishCount} / ${totalSlots} (${((_pondDraftFishCount / totalSlots) * 100).toFixed(1)}%)`;
    const costInfo = computePondStockTotalCost(_pondDraftFishCount, _pondDraftFishPrize);
    const minAllowedFee = computePondMinTicketFee(_pondDraftFishCount, _pondDraftFishPrize, _pondDraftStones);
    const effectiveFee = Math.max(minAllowedFee, _pondDraftTicketFee);

    bodyEl.innerHTML = `${topTabsHtml}
        <div class="space-y-3">
            <div class="px-3.5 py-2.5 rounded-2xl bg-sky-50 border border-sky-300 text-xs font-bold text-black leading-relaxed space-y-1">
                <div>花費金幣買魚＆設定石頭數量，放入魚池，設置訪客釣魚收費！</div>
                <div class="text-[11px] text-black">⏳ 放魚開放釣魚後，可持續放著讓訪客釣完為止；若想提早結束並重新設置，需<strong>開放滿 24 小時後</strong>（或<strong>僅剩 1 條魚且中獎率 ≤ 16%</strong>）即可提早撤下並退回未釣出魚獎金本金。</div>
            </div>
            <!-- 5 項核心參數調整（宣傳廣告置頂第 1 項） -->
            <div class="p-3.5 rounded-2xl bg-[#fffdf8] border-2 border-[#d4b895] space-y-3">
                <div class="pb-2.5 border-b border-dashed border-[#e5d3b3]">
                    <div class="flex items-center justify-between text-xs font-black text-[#5a3e2b] mb-1">
                        <span>📣 1. 魚池宣傳廣告（選填・限 10 字以內）</span>
                        <span id="pondDraftAdSloganCount" class="text-[11px] font-black text-rose-700 tabular-nums">${Array.from(_pondDraftAdSlogan || '').length} / ${POND_MAX_AD_SLOGAN_LEN} 字</span>
                    </div>
                    <input type="text" maxlength="${POND_MAX_AD_SLOGAN_LEN}" value="${escapeHtml(_pondDraftAdSlogan || '')}"
                        placeholder="例：大獎好釣快來搶！"
                        oninput="if (Array.from(this.value).length > ${POND_MAX_AD_SLOGAN_LEN}) { this.value = Array.from(this.value).slice(0, ${POND_MAX_AD_SLOGAN_LEN}).join(''); } updatePondDraftConfig('adSlogan', this.value)"
                        class="w-full px-3 py-2 rounded-xl bg-white border-2 border-[#d4b895] focus:border-rose-400 focus:outline-none text-xs font-black text-[#382826] placeholder:text-slate-400"/>
                </div>

                <div>
                    <div class="flex items-center justify-between text-xs font-black text-[#5a3e2b] mb-1">
                        <span>🐟 2. 設定魚的數量（最少 1 條、最多 10 條）</span>
                        <span class="text-rose-700 text-sm">${_pondDraftFishCount} 條</span>
                    </div>
                    <input type="range" min="${POND_MIN_FISH_COUNT}" max="${POND_MAX_FISH_COUNT}" step="1" value="${_pondDraftFishCount}"
                        oninput="updatePondDraftConfig('fishCount', this.value)"
                        class="w-full accent-rose-500 cursor-pointer"/>
                    <div class="flex justify-between text-[10px] text-slate-400 font-bold">
                        <span>最少 1 條</span>
                        <span>最多 10 條</span>
                    </div>
                </div>

                <div>
                    <div class="flex items-center justify-between text-xs font-black text-[#5a3e2b] mb-1">
                        <span>💰 3. 設定單條魚獎金（最高 $500）</span>
                        <span class="text-amber-700 text-sm">$${_pondDraftFishPrize} / 條</span>
                    </div>
                    <input type="range" min="${POND_MIN_FISH_PRIZE}" max="${POND_MAX_FISH_PRIZE}" step="10" value="${_pondDraftFishPrize}"
                        oninput="updatePondDraftConfig('fishPrize', this.value)"
                        class="w-full accent-amber-500 cursor-pointer"/>
                    <div class="flex justify-between text-[10px] text-slate-500 font-bold">
                        <span>最低 $${POND_MIN_FISH_PRIZE}</span>
                        <span>獎金 $${costInfo.baseTotal} ＋ 10%手續費 $${costInfo.feeAmount} ＝ 總扣款 $${costInfo.totalCost}</span>
                        <span>最高 $${POND_MAX_FISH_PRIZE}</span>
                    </div>
                </div>

                <div>
                    <div class="flex items-center justify-between text-xs font-black text-[#5a3e2b] mb-1">
                        <span>🪨 4. 設定池內石頭數量</span>
                        <span class="text-slate-700 text-sm">${_pondDraftStones} 顆（中獎率 ${probText}）</span>
                    </div>
                    <input type="range" min="${POND_MIN_STONES}" max="${POND_MAX_STONES}" step="1" value="${_pondDraftStones}"
                        oninput="updatePondDraftConfig('stones', this.value)"
                        class="w-full accent-slate-600 cursor-pointer"/>
                    <div class="flex justify-between text-[10px] text-slate-400 font-bold">
                        <span>最少 5 顆</span>
                        <span>最多 20 顆</span>
                    </div>
                </div>

                <div>
                    <div class="flex items-center justify-between text-xs font-black text-[#5a3e2b] mb-1">
                        <span>🎫 5. 設定訪客每次釣魚收費（依照設置變化）</span>
                        <span class="text-emerald-700 text-sm">$${effectiveFee} / 次</span>
                    </div>
                    <input type="range" min="${minAllowedFee}" max="${POND_MAX_TICKET_FEE}" step="1" value="${effectiveFee}"
                        oninput="updatePondDraftConfig('ticketFee', this.value)"
                        class="w-full accent-emerald-600 cursor-pointer"/>
                </div>
            </div>

            <button type="button" onclick="stockGardenFishingPond()"
                class="w-full py-3 rounded-2xl bg-gradient-to-b from-[#7dd3fc] to-[#38bdf8] hover:opacity-95 border-2.5 border-[#0c4a6e] text-sm font-black text-[#082f49] shadow-md transition active:scale-95">
                🐟 花費 $${costInfo.totalCost} 買 ${_pondDraftFishCount} 條魚放池（含 10% 手續費）
            </button>
            ${isPondLocalTestEnv() ? `
                <div class="p-3 rounded-2xl bg-amber-50 border-2 border-dashed border-amber-400 space-y-2">
                    <div class="text-[11px] font-black text-amber-900">🧪 地端測試專用工具（僅本機測試顯示）</div>
                    <div>
                        <button type="button" onclick="debugVisitMockStrangerPond()"
                            class="w-full py-2 px-2.5 rounded-xl bg-white hover:bg-amber-100 border border-amber-400 text-[11px] font-black text-amber-900">
                            🎣 去別人家釣魚測試
                        </button>
                    </div>
                </div>
            ` : ''}
        </div>
    `;
}


// ==================== 🧪 地端測試專用：模擬訪客來釣魚 / 切換去釣別人的魚 ====================
function isPondLocalTestEnv() {
    try {
        const h = String(window.location.hostname || '').toLowerCase();
        const p = String(window.location.protocol || '').toLowerCase();
        return p === 'file:' || h === 'localhost' || h === '127.0.0.1' || h === '0.0.0.0' || h.endsWith('.local');
    } catch (e) {
        return false;
    }
}

async function debugSimulateVisitorCastOnMyPond() {
    if (!isPondLocalTestEnv() || !farmState.myFarm) return;
    const nowTs = Date.now();
    const pond = getNormalizedGardenPondState(farmState.myFarm, nowTs);
    if (!pond.hasFish || pond.remainFish <= 0) {
        showFarmToast('🧪 地端測試提示', '你的魚池目前沒有魚喔！請先在上方買魚放進魚池，再按模擬訪客釣魚。');
        return;
    }

    const mockVisitors = ['小櫻', '阿翔', '柚子', '晴天娃娃', '柴犬店長'];
    const visitorName = mockVisitors[Math.floor(Math.random() * mockVisitors.length)];
    const fee = pond.ticketFee;
    const totalSlots = pond.remainFish + pond.remainStones;
    const caughtFish = Math.floor(Math.random() * totalSlots) < pond.remainFish;

    const nextHostCoins = Math.floor(Number(farmState.myFarm.coins || 0)) + fee;
    const nextCollectedFees = pond.collectedFees + fee;
    const nextCastCount = pond.castCount + 1;
    const timeStr = new Date(nowTs).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' });

    let nextPond;
    let gardenLogObj;

    if (caughtFish) {
        const nextRemainFish = Math.max(0, pond.remainFish - 1);
        const allCaught = nextRemainFish <= 0;
        nextPond = {
            ...pond,
            hasFish: !allCaught,
            awaitingClose: allCaught,
            totalFish: allCaught ? 0 : pond.totalFish,
            remainFish: nextRemainFish,
            fishPrize: allCaught ? 0 : pond.fishPrize,
            remainStones: allCaught ? 0 : pond.remainStones,
            collectedFees: nextCollectedFees,
            castCount: nextCastCount,
            cooldownUntil: 0,
            lastWinnerName: visitorName,
            lastWinnerPrize: pond.fishPrize,
            lastCaughtAt: nowTs,
            recentLogs: [
                {
                    text: allCaught
                        ? `🎉 [測試訪客] ${visitorName} 花 $${fee} 釣走最後一條 $${pond.fishPrize} 錦鯉！魚池已清空`
                        : `🎉 [測試訪客] ${visitorName} 花 $${fee} 釣走 1 條 $${pond.fishPrize} 錦鯉（剩 ${nextRemainFish} 條）`,
                    ts: nowTs
                },
                ...pond.recentLogs
            ].slice(0, 8)
        };
        gardenLogObj = {
            id: `LOG_${nowTs}_POND_SYS`,
            category: 'system',
            text: `🎣 好友「${visitorName}」在你的釣魚池成功釣起錦鯉，獲得 $${pond.fishPrize} 金幣！`,
            time: timeStr,
            ts: nowTs
        };
    } else {
        const nextRemainStones = Math.max(0, pond.remainStones - 1);
        nextPond = {
            ...pond,
            remainStones: nextRemainStones,
            collectedFees: nextCollectedFees,
            castCount: nextCastCount,
            recentLogs: [
                {
                    text: `🪨 [測試訪客] ${visitorName} 花 $${fee} 釣起一顆石頭（池內剩 ${pond.remainFish} 魚 + ${nextRemainStones} 石）`,
                    ts: nowTs
                },
                ...pond.recentLogs
            ].slice(0, 8)
        };
        gardenLogObj = {
            id: `LOG_${nowTs}_STONE_FRIEND`,
            category: 'friend',
            text: `🪨 好友「${visitorName}」花 $${fee} 來釣魚，釣到一顆石頭！`,
            time: timeStr,
            ts: nowTs
        };
    }

    farmState.myFarm.coins = nextHostCoins;
    farmState.myFarm.fishingPond = nextPond;
    farmState.myFarm.updatedAt = nowTs;
    savePondLocalBackup(farmState.playerId, nextPond);
    const prevLogs = Array.isArray(farmState.myFarm.logs) ? farmState.myFarm.logs.slice(0, 19) : [];
    farmState.myFarm.logs = [gardenLogObj, ...prevLogs];
    farmState.viewingFarm = farmState.myFarm;

    renderAllFarmUI();
    renderGardenFishingPondModal();

    if (typeof fbPatch === 'function' && farmState.playerId && farmState.playerId !== '__GUEST_VIEWER__') {
        await fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
            coins: nextHostCoins,
            fishingPond: nextPond,
            logs: farmState.myFarm.logs,
            updatedAt: nowTs
        }).catch(() => {});
    }

    if (caughtFish) {
        if (!nextPond.hasFish) {
            showFarmToast(
                `🧪 模擬結果：${visitorName} 釣走最後一條魚！`,
                `你收到釣魚費 +$${fee}，魚池已清空並同步記錄於好友動態，現在可隨時重新放魚！`
            );
        } else {
            showFarmToast(
                `🧪 模擬結果：${visitorName} 釣走 1 條魚！`,
                `你收到釣魚費 +$${fee}，池內還剩 ${nextPond.remainFish} 條魚與 ${nextPond.remainStones} 顆石頭！`
            );
        }
    } else {
        showFarmToast(
            `🧪 模擬結果：${visitorName} 釣到石頭！`,
            `你收到釣魚費 +$${fee}！池內石頭減為 ${nextPond.remainStones} 顆（下一竿中獎率 ${nextPond.remainFish}/${nextPond.remainFish + nextPond.remainStones}）。`
        );
    }
}

function debugVisitMockStrangerPond() {
    if (!isPondLocalTestEnv()) return;
    const nowTs = Date.now();
    const mockHostId = '__LOCAL_TEST_POND_HOST__';
    const mockHostName = '測試街坊・小葵';
    const baseDoc = (typeof normalizeFarmDoc === 'function')
        ? normalizeFarmDoc(null, mockHostId, mockHostName)
        : { ownerId: mockHostId, ownerName: mockHostName, coins: 500, exp: 300, plots: {}, logs: [], guestbook: [] };

    baseDoc.ownerId = mockHostId;
    baseDoc.ownerName = mockHostName;
    baseDoc.coins = 500;
    baseDoc.fishingPond = {
        hasFish: true,
        totalFish: 2,
        remainFish: 2,
        fishPrize: 200,
        totalStones: 5,
        remainStones: 5,
        ticketFee: 58,
        collectedFees: 0,
        castCount: 0,
        stockedAt: nowTs,
        cooldownUntil: 0,
        recentLogs: [
            { text: `🐟 小葵 剛放入 2 條 $200 錦鯉與 5 顆石頭（單次 $58）`, ts: nowTs }
        ]
    };

    farmState.viewingOwnerId = mockHostId;
    farmState.viewingIsFriend = true;
    farmState.viewingFarm = baseDoc;

    closeModalPanel('gardenFishingPondModal');
    renderAllFarmUI();
    showFarmToast(
        '🧪 已進入「測試街坊・小葵」的御花園',
        '上方魚池裡有 2 條 $200 錦鯉＋5 顆石頭，直接點「🎣 投竿釣魚 ($58)」就能體驗去別人家釣魚！'
    );
}


async function debugFastForwardPond24h() {
    if (!isPondLocalTestEnv() || !farmState.myFarm || !farmState.myFarm.fishingPond) return;
    const pastTs = Date.now() - POND_EARLY_CLOSE_WAIT_MS - 5000;
    farmState.myFarm.fishingPond.stockedAt = pastTs;
    savePondLocalBackup(farmState.playerId, farmState.myFarm.fishingPond);
    farmState.viewingFarm = farmState.myFarm;
    renderGardenFishingPondModal();
    if (typeof fbPatch === 'function' && farmState.playerId && farmState.playerId !== '__GUEST_VIEWER__') {
        await fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}/fishingPond`, {
            stockedAt: pastTs
        }).catch(() => {});
    }
    showFarmToast('🧪 已模擬經過 24 小時', '現在可以點擊上方「🛑 提早結束本輪並重新設置」按鈕囉！');
}

window.debugSimulateVisitorCastOnMyPond = debugSimulateVisitorCastOnMyPond;
window.debugFastForwardPond24h = debugFastForwardPond24h;
window.closeGardenFishingPondEarly = closeGardenFishingPondEarly;
window.finishAndResetGardenFishingPond = finishAndResetGardenFishingPond;
window.debugVisitMockStrangerPond = debugVisitMockStrangerPond;

window.computePondMinTicketFee = computePondMinTicketFee;
window.computePondStockTotalCost = computePondStockTotalCost;
window.getNormalizedGardenPondState = getNormalizedGardenPondState;
window.renderGardenFishingPondSection = renderGardenFishingPondSection;
window.openGardenFishingPondModal = openGardenFishingPondModal;
window.updatePondDraftConfig = updatePondDraftConfig;
window.stockGardenFishingPond = stockGardenFishingPond;
window.castVisitorFishingRod = castVisitorFishingRod;
window.renderGardenFishingPondModal = renderGardenFishingPondModal;
window.switchGardenFishingPondTab = switchGardenFishingPondTab;
window.viewPondDetailFromDirectory = viewPondDetailFromDirectory;
window.loadAllActivePondsDirectory = loadAllActivePondsDirectory;
window.goToPondDirectoryPage = goToPondDirectoryPage;


// ==================== 🐋 月老魚池：巨無霸錦鯉（每週三、五、日 21:00 結算・1~5人合力拉竿） ====================
const GIANT_KOI_GLOBAL_NODE = 'yuelao_global_torii/giantKoiPond';
const GIANT_KOI_TICKET_FEE = 100;
const GIANT_KOI_BASE_PRIZE = 1500;
const GIANT_KOI_BASE_EXP = 100;
const GIANT_KOI_ROLLOVER_BONUS = 500;
const GIANT_KOI_MAX_PRIZE_POOL = 5000;
const GIANT_KOI_INCOMPLETE_PENALTY = 0.05; // 隊伍未湊滿目標人數時，依實際人數檔位機率再扣減 5%
const GIANT_KOI_PULL_ODDS_BY_SIZE = {
    1: 0.08, // 1人獨拉：8%（單人全拿 $1500 & 100 EXP）
    2: 0.16, // 2人合力：16%（每人 $750 & 50 EXP）
    3: 0.24, // 3人合力：24%（每人 $500 & 33 EXP）
    4: 0.32, // 4人合力：32%（每人 $375 & 25 EXP）
    5: 0.40  // 5人滿編：40%（每人 $300 & 20 EXP）
};

function computeGiantKoiTeamOdds(targetSize, actualMembersCount) {
    const tSize = Math.max(1, Math.min(5, Math.floor(Number(targetSize) || 1)));
    const aSize = Math.max(1, Math.min(5, Math.floor(Number(actualMembersCount) || 1)));
    const baseRate = GIANT_KOI_PULL_ODDS_BY_SIZE[aSize] || 0.08;
    const isIncomplete = aSize < tSize;
    const penalty = isIncomplete ? GIANT_KOI_INCOMPLETE_PENALTY : 0;
    const finalRate = Math.max(0.01, Number((baseRate - penalty).toFixed(4)));
    return {
        targetSize: tSize,
        effectiveSize: aSize,
        basePct: Math.round(baseRate * 100),
        penaltyPct: isIncomplete ? 5 : 0,
        finalRate,
        finalPct: Math.round(finalRate * 100),
        isIncomplete
    };
}

let _giantKoiCache = {
    isLoading: false,
    loadedAt: 0,
    data: null
};
let _giantKoiSelectedSeasonId = '';
let _giantKoiDraftTargetSize = 3;
let _isGiantKoiActionBusy = false;
let _isDistributingGiantKoiPrizes = false;

function getGiantKoiTaipeiClock(nowMs = Date.now()) {
    const taipeiMs = nowMs + 8 * 60 * 60 * 1000;
    const d = new Date(taipeiMs);
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, '0');
    const day = String(d.getUTCDate()).padStart(2, '0');
    return {
        taipeiMs,
        dateStr: `${y}-${m}-${day}`,
        dayOfWeek: d.getUTCDay(), // 0=日, 1=一, 2=二, 3=三, 4=四, 5=五, 6=六
        hour: d.getUTCHours(),
        minute: d.getUTCMinutes(),
        second: d.getUTCSeconds()
    };
}

function makeGiantKoiTaipeiEpochMs(dateStr, hour, minute, second = 0) {
    const [y, m, d] = String(dateStr).split('-').map(Number);
    return Date.UTC(y, m - 1, d, hour - 8, minute, second, 0);
}

function giantKoiHashSeed(str) {
    let h = 2166136261 >>> 0;
    const s = String(str || '');
    for (let i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i);
        h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
}

function createGiantKoiRng(seedStr) {
    let state = giantKoiHashSeed(seedStr) || 987654321;
    return () => {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
        return state / 4294967296;
    };
}

function buildGiantKoiScheduleForDate(dateObjUtcTaipei, nowMs = Date.now()) {
    const y = dateObjUtcTaipei.getUTCFullYear();
    const m = dateObjUtcTaipei.getUTCMonth() + 1;
    const d = dateObjUtcTaipei.getUTCDate();
    const dow = dateObjUtcTaipei.getUTCDay(); // 3=週三, 5=週五, 0=週日
    const dStr = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const dayTagMap = { 3: 'WED', 5: 'FRI', 0: 'SUN' };
    const weekLabelMap = { 3: '週三', 5: '週五', 0: '週日' };
    const dayTag = dayTagMap[dow] || 'WED';
    const weekLabel = weekLabelMap[dow] || '週三';
    const seasonId = `${dStr}_${dayTag}`;
    const regCloseMs = makeGiantKoiTaipeiEpochMs(dStr, 21, 55, 0);
    const settleMs = makeGiantKoiTaipeiEpochMs(dStr, 22, 0, 0);
    let phase = 'open';
    if (nowMs >= settleMs) {
        phase = 'settled';
    } else if (nowMs >= regCloseMs) {
        phase = 'closed_waiting';
    }
    return {
        seasonId,
        dateStr: dStr,
        monthDayStr: `${m}/${d}`,
        dow,
        weekLabel,
        title: `${m}/${d}（${weekLabel}）22:00 巨無霸錦鯉`,
        regCloseMs,
        settleMs,
        phase
    };
}

// 取得當週（週一～週日）全部 3 場月老巨無霸魚池排程（週三、週五、週日 22:00）
function getWeeklyGiantKoiScheduleList(nowMs = Date.now()) {
    const tp = getGiantKoiTaipeiClock(nowMs);
    const daysSinceMonday = (tp.dayOfWeek + 6) % 7;
    const mondayMs = tp.taipeiMs - daysSinceMonday * 24 * 60 * 60 * 1000;
    const targetOffsets = [2, 4, 6]; // +2=週三(3), +4=週五(5), +6=週日(0)
    return targetOffsets.map(offset => {
        const dObj = new Date(mondayMs + offset * 24 * 60 * 60 * 1000);
        return buildGiantKoiScheduleForDate(dObj, nowMs);
    });
}

function getCurrentGiantKoiSchedule(nowMs = Date.now()) {
    const weekly = getWeeklyGiantKoiScheduleList(nowMs);
    if (_giantKoiSelectedSeasonId) {
        const picked = weekly.find(w => w.seasonId === _giantKoiSelectedSeasonId);
        if (picked) return picked;
    }
    const nextOpen = weekly.find(w => nowMs < w.settleMs);
    return nextOpen || weekly[weekly.length - 1];
}

function selectGiantKoiSeason(seasonId) {
    _giantKoiSelectedSeasonId = String(seasonId || '').trim();
    renderGardenFishingPondModal();
}

function selectGiantKoiDraftSize(sizeVal) {
    const s = Math.max(1, Math.min(5, Math.floor(Number(sizeVal) || 1)));
    _giantKoiDraftTargetSize = s;
    renderGardenFishingPondModal();
}

function getNormalizedGiantKoiTeams(seasonDoc) {
    const rawTeams = (seasonDoc && seasonDoc.teams && typeof seasonDoc.teams === 'object') ? seasonDoc.teams : {};
    return Object.entries(rawTeams)
        .filter(([, t]) => t && typeof t === 'object' && Array.isArray(t.members) && t.members.length > 0)
        .map(([teamId, t]) => {
            const members = t.members
                .filter(m => m && m.pid)
                .map(m => ({
                    pid: String(m.pid).trim(),
                    name: String(m.name || `玩家_${m.pid}`),
                    joinedAt: Number(m.joinedAt || 0)
                }));
            const targetSize = Math.max(1, Math.min(5, Math.floor(Number(t.targetSize || members.length || 1))));
            return {
                teamId: String(t.teamId || teamId),
                leaderId: String(t.leaderId || (members[0] && members[0].pid) || ''),
                leaderName: String(t.leaderName || (members[0] && members[0].name) || '隊長'),
                targetSize,
                members,
                createdAt: Number(t.createdAt || 0)
            };
        })
        .filter(t => t.members.length > 0)
        .sort((a, b) => a.createdAt - b.createdAt);
}

function findPlayerGiantKoiTeam(teamsList, playerId) {
    const pid = String(playerId || '').trim();
    if (!pid) return null;
    return teamsList.find(t => t.members.some(m => m.pid === pid)) || null;
}

// 22:00 自動結算指定場次的巨無霸錦鯉（每支隊伍依人數獨立判定拉起機率；若無人拉到則流局並累積滾存獎金至下一期）
async function settleGiantKoiSeasonIfNeeded(seasonId, seasonDoc, prizePoolAmount) {
    if (!seasonDoc || seasonDoc.settled) return seasonDoc;
    const teams = getNormalizedGiantKoiTeams(seasonDoc);
    const rng = createGiantKoiRng(`GIANT_KOI_${seasonId}`);
    const poolPrize = Math.max(GIANT_KOI_BASE_PRIZE, Math.floor(Number(prizePoolAmount || seasonDoc.prizePool || GIANT_KOI_BASE_PRIZE)));
    const poolExp = Math.max(GIANT_KOI_BASE_EXP, Math.floor(Number(seasonDoc.expPool || GIANT_KOI_BASE_EXP)));

    const winningTeams = [];
    const evaluatedTeams = teams.map(t => {
        const oddsInfo = computeGiantKoiTeamOdds(t.targetSize, t.members.length);
        const roll = rng();
        const isWinner = roll < oddsInfo.finalRate;
        const info = {
            teamId: t.teamId,
            leaderId: t.leaderId,
            leaderName: t.leaderName,
            targetSize: oddsInfo.targetSize,
            effectiveSize: oddsInfo.effectiveSize,
            isIncomplete: oddsInfo.isIncomplete,
            basePct: oddsInfo.basePct,
            penaltyPct: oddsInfo.penaltyPct,
            winRatePct: oddsInfo.finalPct,
            members: t.members,
            isWinner,
            teamPrize: 0,
            perMemberPrize: 0,
            teamExp: 0,
            perMemberExp: 0
        };
        if (isWinner) winningTeams.push(info);
        return info;
    });

    if (winningTeams.length > 0) {
        const perTeamPrize = Math.floor(poolPrize / winningTeams.length);
        const perTeamExp = Math.floor(poolExp / winningTeams.length);
        winningTeams.forEach(wt => {
            wt.teamPrize = perTeamPrize;
            wt.perMemberPrize = Math.max(1, Math.floor(perTeamPrize / wt.members.length));
            wt.teamExp = perTeamExp;
            wt.perMemberExp = Math.max(1, Math.floor(perTeamExp / wt.members.length));
        });
    }

    const settledDoc = {
        ...seasonDoc,
        seasonId,
        settled: true,
        settledAt: Date.now(),
        prizePool: poolPrize,
        expPool: poolExp,
        totalTeams: teams.length,
        totalParticipants: teams.reduce((acc, t) => acc + t.members.length, 0),
        isRollover: winningTeams.length === 0,
        winningTeams,
        evaluatedTeams,
        claimedBy: (seasonDoc.claimedBy && typeof seasonDoc.claimedBy === 'object') ? seasonDoc.claimedBy : {}
    };

    if (typeof fbPut === 'function') {
        await fbPut(`${GIANT_KOI_GLOBAL_NODE}/seasons/${seasonId}`, settledDoc).catch(() => {});
        await fbPut(`${GIANT_KOI_GLOBAL_NODE}/latestSettledSeasonId`, seasonId).catch(() => {});
        // 更新滾存獎池：若本期流局（無人拉起）則獎金 +$500 滾存至下一期（最高 $5000）；若有人拉起則重置為基本 $1000
        const nextPool = winningTeams.length === 0
            ? Math.min(GIANT_KOI_MAX_PRIZE_POOL, poolPrize + GIANT_KOI_ROLLOVER_BONUS)
            : GIANT_KOI_BASE_PRIZE;
        await fbPut(`${GIANT_KOI_GLOBAL_NODE}/currentRolloverPool`, nextPool).catch(() => {});
    }

    return settledDoc;
}

// 派發巨無霸錦鯉得獎獎金（具備 claimedBy 原子檢查，確保每位得獎者只會領一次）
async function distributeGiantKoiPrizesIfNeeded(settledDoc) {
    if (_isDistributingGiantKoiPrizes) return;
    if (!settledDoc || !settledDoc.settled || !Array.isArray(settledDoc.winningTeams) || settledDoc.winningTeams.length === 0) {
        return;
    }
    const seasonId = String(settledDoc.seasonId || '').trim();
    if (!seasonId || typeof fbGet !== 'function' || typeof fbPut !== 'function') return;

    _isDistributingGiantKoiPrizes = true;
    try {
        const remoteClaimed = await fbGet(`${GIANT_KOI_GLOBAL_NODE}/seasons/${seasonId}/claimedBy`).catch(() => null);
        const claimedMap = (remoteClaimed && typeof remoteClaimed === 'object')
            ? { ...remoteClaimed }
            : ((settledDoc.claimedBy && typeof settledDoc.claimedBy === 'object') ? { ...settledDoc.claimedBy } : {});

        const nowTs = Date.now();
        const timeStr = new Date(nowTs).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' });
        const myPid = String(farmState.playerId || '').trim();

        for (const wt of settledDoc.winningTeams) {
            if (!wt || !Array.isArray(wt.members)) continue;
            const shareCoins = Math.max(1, Math.floor(Number(wt.perMemberPrize || 0)));
            const shareExp = Math.max(1, Math.floor(Number(wt.perMemberExp || Math.floor(GIANT_KOI_BASE_EXP / Math.max(1, wt.members.length)))));
            const teamLabel = wt.members.length === 1
                ? `${wt.leaderName}（單人獨拉）`
                : `${wt.leaderName} 等 ${wt.members.length} 人合力拉竿`;

            for (const m of wt.members) {
                const pid = String(m.pid || '').trim();
                if (!pid || claimedMap[pid]) continue;
                claimedMap[pid] = nowTs;
                await fbPut(`${GIANT_KOI_GLOBAL_NODE}/seasons/${seasonId}/claimedBy/${pid}`, nowTs).catch(() => {});

                const logEntry = {
                    id: `LOG_${nowTs}_GIANT_KOI_WIN_${pid}`,
                    category: 'system',
                    text: `🐋 恭喜！你在月老魚池（${seasonId}）與「${teamLabel}」成功拉起巨無霸錦鯉，分得獎金 $${shareCoins} ＆ +${shareExp} EXP！`,
                    time: timeStr,
                    ts: nowTs
                };

                if (myPid && pid === myPid && farmState.myFarm) {
                    farmState.myFarm.coins = Math.floor(Number(farmState.myFarm.coins || 0)) + shareCoins;
                    farmState.myFarm.exp = Math.floor(Number(farmState.myFarm.exp || 0)) + shareExp;
                    farmState.myFarm.logs = [logEntry, ...(Array.isArray(farmState.myFarm.logs) ? farmState.myFarm.logs : [])].slice(0, 30);
                    farmState.myFarm.updatedAt = nowTs;
                    await fbPatch(`${FARM_ROOT_NODE}/${pid}`, {
                        coins: farmState.myFarm.coins,
                        exp: farmState.myFarm.exp,
                        logs: farmState.myFarm.logs,
                        updatedAt: nowTs
                    }).catch(() => {});
                    if (typeof syncFarmLightIndex === 'function') {
                        syncFarmLightIndex(pid, farmState.nickname, farmState.myFarm.exp, true, nowTs);
                    }
                    if (typeof renderAllFarmUI === 'function') renderAllFarmUI();
                    showFarmToast(
                        '🐋 巨無霸錦鯉拉起大獎！',
                        `太神啦！你所屬的「${teamLabel}」在月老魚池成功拉起巨無霸錦鯉，獲得獎金 $${shareCoins} ＆ +${shareExp} EXP！`
                    );
                } else {
                    const targetRaw = await fbGet(`${FARM_ROOT_NODE}/${pid}`).catch(() => null);
                    if (targetRaw && typeof targetRaw === 'object') {
                        const nextCoins = Math.floor(Number(targetRaw.coins || 0)) + shareCoins;
                        const nextExp = Math.floor(Number(targetRaw.exp || 0)) + shareExp;
                        const prevLogs = Array.isArray(targetRaw.logs) ? targetRaw.logs : [];
                        const nextLogs = [logEntry, ...prevLogs].slice(0, 30);
                        await fbPatch(`${FARM_ROOT_NODE}/${pid}`, {
                            coins: nextCoins,
                            exp: nextExp,
                            logs: nextLogs,
                            updatedAt: nowTs
                        }).catch(() => {});
                        if (typeof syncFarmLightIndex === 'function') {
                            syncFarmLightIndex(pid, targetRaw.ownerName || m.name, nextExp, true, nowTs);
                        }
                    }
                }
            }
        }
        settledDoc.claimedBy = claimedMap;
    } finally {
        _isDistributingGiantKoiPrizes = false;
    }
}

// 僅在玩家點開「🐋 月老巨無霸」分頁時才讀取該節點（1 次輕量 GET，完全不影響進場速度）
async function refreshGiantKoiPondState(forceRefresh = false) {
    if (_giantKoiCache.isLoading) return;
    if (!forceRefresh && _giantKoiCache.data && (Date.now() - _giantKoiCache.loadedAt) < 10000) {
        return;
    }
    _giantKoiCache.isLoading = true;
    if (_pondModalActiveTab === 'giant') {
        renderGardenFishingPondModal();
    }

    try {
        const nowMs = Date.now();
        const weeklyList = getWeeklyGiantKoiScheduleList(nowMs);
        let currentRolloverPool = GIANT_KOI_BASE_PRIZE;
        let latestSettledId = '';
        const seasonsMap = {};
        if (typeof fbGet === 'function') {
            const [poolVal, settledIdVal, ...weeklyDocs] = await Promise.all([
                fbGet(`${GIANT_KOI_GLOBAL_NODE}/currentRolloverPool`).catch(() => null),
                fbGet(`${GIANT_KOI_GLOBAL_NODE}/latestSettledSeasonId`).catch(() => null),
                ...weeklyList.map(w => fbGet(`${GIANT_KOI_GLOBAL_NODE}/seasons/${w.seasonId}`).catch(() => null))
            ]);
            currentRolloverPool = Math.max(
                GIANT_KOI_BASE_PRIZE,
                Math.min(GIANT_KOI_MAX_PRIZE_POOL, Math.floor(Number(poolVal || GIANT_KOI_BASE_PRIZE)))
            );
            latestSettledId = String(settledIdVal || '').trim();
            weeklyList.forEach((w, idx) => {
                if (weeklyDocs[idx] && typeof weeklyDocs[idx] === 'object') {
                    seasonsMap[w.seasonId] = weeklyDocs[idx];
                }
            });
            if (latestSettledId && !seasonsMap[latestSettledId]) {
                const settledDoc = await fbGet(`${GIANT_KOI_GLOBAL_NODE}/seasons/${latestSettledId}`).catch(() => null);
                if (settledDoc && typeof settledDoc === 'object') {
                    seasonsMap[latestSettledId] = settledDoc;
                }
            }
        }
        let latestSettledDoc = (latestSettledId && seasonsMap[latestSettledId] && seasonsMap[latestSettledId].settled)
            ? seasonsMap[latestSettledId]
            : null;

        // 自動結算當週已過 22:00 的場次（週三、五、日 22:00）
        for (const wItem of weeklyList) {
            const existing = seasonsMap[wItem.seasonId];
            if (nowMs >= wItem.settleMs) {
                if (existing && !existing.settled) {
                    const done = await settleGiantKoiSeasonIfNeeded(wItem.seasonId, existing, existing.prizePool || currentRolloverPool);
                    seasonsMap[wItem.seasonId] = done;
                    currentRolloverPool = done.isRollover
                        ? Math.min(GIANT_KOI_MAX_PRIZE_POOL, (done.prizePool || currentRolloverPool) + GIANT_KOI_ROLLOVER_BONUS)
                        : GIANT_KOI_BASE_PRIZE;
                    if (!latestSettledDoc || wItem.seasonId >= String(latestSettledDoc.seasonId || '')) {
                        latestSettledDoc = done;
                    }
                } else if (existing && existing.settled) {
                    if (!latestSettledDoc || wItem.seasonId > String(latestSettledDoc.seasonId || '')) {
                        latestSettledDoc = existing;
                    }
                }
            }
        }

        if (latestSettledDoc && latestSettledDoc.settled) {
            await distributeGiantKoiPrizesIfNeeded(latestSettledDoc);
        }

        _giantKoiCache.data = {
            weeklyList,
            seasonsMap,
            currentRolloverPool,
            latestSettled: latestSettledDoc
        };
        _giantKoiCache.loadedAt = Date.now();
    } finally {
        _giantKoiCache.isLoading = false;
        if (_pondModalActiveTab === 'giant') {
            renderGardenFishingPondModal();
        }
    }
}

// 發起新的拉竿隊伍（選擇 1~5 人拉竿，先付 $100 門票建立隊伍）
async function createGiantKoiTeam() {
    if (_isGiantKoiActionBusy) return;
    if (farmState.isReadOnlyGuest || !farmState.myFarm || !farmState.playerId) {
        showFarmToast('👀 純訪客模式', '請先登入自己的御花園帳號再報名月老魚池喔！');
        return;
    }

    const nowMs = Date.now();
    const sched = getCurrentGiantKoiSchedule(nowMs);
    if (sched.phase !== 'open') {
        showFarmToast('⏰ 本期已截止報名', '每週三、五、日 21:55 截止報名並於 22:00 開獎，請切換到下一期場次報名！');
        return;
    }

    const myCoins = Math.floor(Number(farmState.myFarm.coins || 0));
    if (myCoins < GIANT_KOI_TICKET_FEE) {
        showFarmToast('💸 金幣不足', `參加月老巨無霸魚池需要 $${GIANT_KOI_TICKET_FEE} 門票（目前持有 $${myCoins}）！`);
        return;
    }

    const targetSize = Math.max(1, Math.min(5, Math.floor(Number(_giantKoiDraftTargetSize) || 1)));
    const myPid = String(farmState.playerId).trim();
    const myName = String(farmState.nickname || `玩家_${myPid}`);

    _isGiantKoiActionBusy = true;
    try {
        const remoteSeason = (typeof fbGet === 'function')
            ? await fbGet(`${GIANT_KOI_GLOBAL_NODE}/seasons/${sched.seasonId}`).catch(() => null)
            : null;
        const seasonDoc = (remoteSeason && typeof remoteSeason === 'object')
            ? remoteSeason
            : {
                seasonId: sched.seasonId,
                title: sched.title,
                prizePool: (_giantKoiCache.data && _giantKoiCache.data.currentRolloverPool) || GIANT_KOI_BASE_PRIZE,
                settled: false,
                teams: {}
            };

        if (seasonDoc.settled) {
            await refreshGiantKoiPondState(true);
            return;
        }

        const teamsList = getNormalizedGiantKoiTeams(seasonDoc);
        const existingTeam = findPlayerGiantKoiTeam(teamsList, myPid);
        if (existingTeam) {
            showFarmToast('🔒 本期已報名', `你已經在「${existingTeam.leaderName}」的 ${existingTeam.targetSize} 人拉竿隊伍中囉！`);
            await refreshGiantKoiPondState(true);
            return;
        }

        const teamId = `T_${myPid}_${nowMs}`;
        const teamPayload = {
            teamId,
            leaderId: myPid,
            leaderName: myName,
            targetSize,
            createdAt: nowMs,
            members: [
                { pid: myPid, name: myName, joinedAt: nowMs }
            ]
        };

        const nextCoins = myCoins - GIANT_KOI_TICKET_FEE;
        const timeStr = new Date(nowMs).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' });
        const logEntry = {
            id: `LOG_${nowMs}_GIANT_KOI_CREATE`,
            category: 'system',
            text: `🐋 花費 $${GIANT_KOI_TICKET_FEE} 報名月老魚池（${sched.monthDayStr} ${sched.weekLabel}），發起「${targetSize} 人合力拉竿」隊伍！`,
            time: timeStr,
            ts: nowMs
        };

        farmState.myFarm.coins = nextCoins;
        farmState.myFarm.logs = [logEntry, ...(Array.isArray(farmState.myFarm.logs) ? farmState.myFarm.logs : [])].slice(0, 30);
        farmState.myFarm.updatedAt = nowMs;

        if (!seasonDoc.prizePool) {
            await fbPut(`${GIANT_KOI_GLOBAL_NODE}/seasons/${sched.seasonId}/prizePool`, (_giantKoiCache.data && _giantKoiCache.data.currentRolloverPool) || GIANT_KOI_BASE_PRIZE).catch(() => {});
            await fbPut(`${GIANT_KOI_GLOBAL_NODE}/seasons/${sched.seasonId}/title`, sched.title).catch(() => {});
        }
        await fbPut(`${GIANT_KOI_GLOBAL_NODE}/seasons/${sched.seasonId}/teams/${teamId}`, teamPayload);
        await fbPatch(`${FARM_ROOT_NODE}/${myPid}`, {
            coins: nextCoins,
            logs: farmState.myFarm.logs,
            updatedAt: nowMs
        }).catch(() => {});

        if (typeof renderAllFarmUI === 'function') renderAllFarmUI();
        await refreshGiantKoiPondState(true);
        showFarmToast(
            targetSize === 1 ? '🎣 已報名 1 人獨拉！' : `🤝 已發起 ${targetSize} 人拉竿隊伍！`,
            targetSize === 1
                ? `已扣除 $${GIANT_KOI_TICKET_FEE} 門票，靜待 ${sched.monthDayStr}（${sched.weekLabel}）22:00 開獎！`
                : `已扣除 $${GIANT_KOI_TICKET_FEE} 門票，快招呼好友一起點進「🐋 月老巨無霸」加入你的隊伍合力拉竿！`
        );
    } finally {
        _isGiantKoiActionBusy = false;
    }
}

// 加入其他玩家的招募中隊伍（同樣支付 $100 門票加入合力拉竿）
async function joinGiantKoiTeam(teamId) {
    if (_isGiantKoiActionBusy) return;
    const tid = String(teamId || '').trim();
    if (!tid) return;
    if (farmState.isReadOnlyGuest || !farmState.myFarm || !farmState.playerId) {
        showFarmToast('👀 純訪客模式', '請先登入自己的御花園帳號再加入拉竿隊伍喔！');
        return;
    }

    const nowMs = Date.now();
    const sched = getCurrentGiantKoiSchedule(nowMs);
    if (sched.phase !== 'open') {
        showFarmToast('⏰ 本期已截止報名', '每週三、五、日 21:55 截止報名並於 22:00 開獎喔！');
        return;
    }

    const myCoins = Math.floor(Number(farmState.myFarm.coins || 0));
    if (myCoins < GIANT_KOI_TICKET_FEE) {
        showFarmToast('💸 金幣不足', `加入拉竿隊伍需要支付 $${GIANT_KOI_TICKET_FEE} 門票（目前持有 $${myCoins}）！`);
        return;
    }

    const myPid = String(farmState.playerId).trim();
    const myName = String(farmState.nickname || `玩家_${myPid}`);

    _isGiantKoiActionBusy = true;
    try {
        const remoteSeason = (typeof fbGet === 'function')
            ? await fbGet(`${GIANT_KOI_GLOBAL_NODE}/seasons/${sched.seasonId}`).catch(() => null)
            : null;
        if (!remoteSeason || remoteSeason.settled) {
            await refreshGiantKoiPondState(true);
            return;
        }

        const teamsList = getNormalizedGiantKoiTeams(remoteSeason);
        const alreadyIn = findPlayerGiantKoiTeam(teamsList, myPid);
        if (alreadyIn) {
            showFarmToast('🔒 本期已報名', `你已經在「${alreadyIn.leaderName}」的拉竿隊伍中囉！`);
            await refreshGiantKoiPondState(true);
            return;
        }

        const targetTeam = teamsList.find(t => t.teamId === tid);
        if (!targetTeam) {
            showFarmToast('⚠️ 隊伍不存在', '該隊伍可能已解散，請重新整理看看！');
            await refreshGiantKoiPondState(true);
            return;
        }
        if (targetTeam.members.length >= targetTeam.targetSize) {
            showFarmToast('🚫 隊伍已滿員', '這支拉竿隊伍剛剛已經滿員囉，你可以加入其他隊伍或自己發起一隊！');
            await refreshGiantKoiPondState(true);
            return;
        }

        const nextMembers = [
            ...targetTeam.members,
            { pid: myPid, name: myName, joinedAt: nowMs }
        ];
        const nextCoins = myCoins - GIANT_KOI_TICKET_FEE;
        const timeStr = new Date(nowMs).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' });
        const logEntry = {
            id: `LOG_${nowMs}_GIANT_KOI_JOIN`,
            category: 'system',
            text: `🤝 花費 $${GIANT_KOI_TICKET_FEE} 加入「${targetTeam.leaderName}」的月老巨無霸拉竿隊伍（目前 ${nextMembers.length}/${targetTeam.targetSize} 人）！`,
            time: timeStr,
            ts: nowMs
        };

        farmState.myFarm.coins = nextCoins;
        farmState.myFarm.logs = [logEntry, ...(Array.isArray(farmState.myFarm.logs) ? farmState.myFarm.logs : [])].slice(0, 30);
        farmState.myFarm.updatedAt = nowMs;

        await fbPut(`${GIANT_KOI_GLOBAL_NODE}/seasons/${sched.seasonId}/teams/${tid}/members`, nextMembers);
        await fbPatch(`${FARM_ROOT_NODE}/${myPid}`, {
            coins: nextCoins,
            logs: farmState.myFarm.logs,
            updatedAt: nowMs
        }).catch(() => {});

        if (typeof renderAllFarmUI === 'function') renderAllFarmUI();
        await refreshGiantKoiPondState(true);
        const joinedOdds = computeGiantKoiTeamOdds(targetTeam.targetSize, nextMembers.length);
        showFarmToast(
            '🤝 成功加入拉竿隊伍！',
            `已付 $${GIANT_KOI_TICKET_FEE} 加入「${targetTeam.leaderName}」的隊伍（${nextMembers.length}/${targetTeam.targetSize} 人），當前開獎機率為 ${joinedOdds.finalPct}%${joinedOdds.isIncomplete ? `（${joinedOdds.basePct}% - 5% 未滿員扣減）` : '（已滿員無扣減）'}！`
        );
    } finally {
        _isGiantKoiActionBusy = false;
    }
}

// 截止前（21:55 前）退出或解散隊伍（不退還 $100 門票，需二次確認防誤觸）
async function leaveOrDisbandGiantKoiTeam(teamId) {
    if (_isGiantKoiActionBusy) return;
    const tid = String(teamId || '').trim();
    if (!tid || farmState.isReadOnlyGuest || !farmState.myFarm || !farmState.playerId) return;

    const nowMs = Date.now();
    const sched = getCurrentGiantKoiSchedule(nowMs);
    if (sched.phase !== 'open') {
        showFarmToast('🔒 已進入開獎鎖定', '21:55 後已鎖定名單等待 22:00 開獎，無法退出囉！');
        return;
    }

    if (typeof window !== 'undefined' && typeof window.confirm === 'function') {
        const ok = window.confirm(`確定要退出本期拉竿隊伍嗎？\n⚠️ 注意：退出隊伍「不會退還」已繳交的 $${GIANT_KOI_TICKET_FEE} 門票錢喔！`);
        if (!ok) return;
    }

    const myPid = String(farmState.playerId).trim();
    _isGiantKoiActionBusy = true;
    try {
        const remoteSeason = (typeof fbGet === 'function')
            ? await fbGet(`${GIANT_KOI_GLOBAL_NODE}/seasons/${sched.seasonId}`).catch(() => null)
            : null;
        if (!remoteSeason || remoteSeason.settled) {
            await refreshGiantKoiPondState(true);
            return;
        }

        const teamsList = getNormalizedGiantKoiTeams(remoteSeason);
        const targetTeam = teamsList.find(t => t.teamId === tid);
        if (!targetTeam || !targetTeam.members.some(m => m.pid === myPid)) {
            await refreshGiantKoiPondState(true);
            return;
        }

        // 若是隊長且隊裡還有其他隊員，轉讓隊長給下一位隊員；若只剩自己一人則移除整支隊伍
        const remaining = targetTeam.members.filter(m => m.pid !== myPid);
        if (remaining.length === 0) {
            await fbPut(`${GIANT_KOI_GLOBAL_NODE}/seasons/${sched.seasonId}/teams/${tid}`, null);
        } else {
            const nextLeader = remaining[0];
            await fbPatch(`${GIANT_KOI_GLOBAL_NODE}/seasons/${sched.seasonId}/teams/${tid}`, {
                leaderId: nextLeader.pid,
                leaderName: nextLeader.name,
                members: remaining
            });
        }

        const timeStr = new Date(nowMs).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' });
        const logEntry = {
            id: `LOG_${nowMs}_GIANT_KOI_LEAVE`,
            category: 'system',
            text: `↩️ 已退出月老魚池（${sched.monthDayStr} ${sched.weekLabel}）拉竿隊伍（$${GIANT_KOI_TICKET_FEE} 門票不退還）`,
            time: timeStr,
            ts: nowMs
        };
        farmState.myFarm.logs = [logEntry, ...(Array.isArray(farmState.myFarm.logs) ? farmState.myFarm.logs : [])].slice(0, 30);
        farmState.myFarm.updatedAt = nowMs;

        await fbPatch(`${FARM_ROOT_NODE}/${myPid}`, {
            logs: farmState.myFarm.logs,
            updatedAt: nowMs
        }).catch(() => {});

        if (typeof renderAllFarmUI === 'function') renderAllFarmUI();
        await refreshGiantKoiPondState(true);
        showFarmToast('↩️ 已退出隊伍', `已退出拉竿隊伍（已繳交的 $${GIANT_KOI_TICKET_FEE} 門票不予退還）。`);
    } finally {
        _isGiantKoiActionBusy = false;
    }
}

function renderGiantKoiTabHtml(topTabsHtml, nowTs) {
    if (!_giantKoiCache.data && !_giantKoiCache.isLoading) {
        refreshGiantKoiPondState(false);
    }

    const sched = getCurrentGiantKoiSchedule(nowTs);
    const cacheData = _giantKoiCache.data;
    const weeklyList = (cacheData && Array.isArray(cacheData.weeklyList))
        ? cacheData.weeklyList
        : getWeeklyGiantKoiScheduleList(nowTs);
    const seasonsMap = (cacheData && cacheData.seasonsMap) ? cacheData.seasonsMap : {};
    const latestSettled = (cacheData && cacheData.latestSettled) ? cacheData.latestSettled : null;
    const curSeasonDoc = seasonsMap[sched.seasonId] || {
        seasonId: sched.seasonId,
        title: sched.title,
        prizePool: (cacheData && cacheData.currentRolloverPool) || GIANT_KOI_BASE_PRIZE,
        settled: false,
        teams: {}
    };
    const displayPrizePool = Math.max(
        GIANT_KOI_BASE_PRIZE,
        Math.floor(Number(curSeasonDoc.prizePool || (cacheData && cacheData.currentRolloverPool) || GIANT_KOI_BASE_PRIZE))
    );
    const isRolloverBoosted = displayPrizePool > GIANT_KOI_BASE_PRIZE;
    const teamsList = getNormalizedGiantKoiTeams(curSeasonDoc);
    const myPid = String(farmState.playerId || '').trim();
    const myTeam = findPlayerGiantKoiTeam(teamsList, myPid);

    let latestWinnerBannerHtml = '';
    if (latestSettled && latestSettled.settled) {
        const lwList = Array.isArray(latestSettled.winningTeams) ? latestSettled.winningTeams : [];
        const lTitle = String(latestSettled.title || latestSettled.seasonId || '上一期');
        if (lwList.length > 0) {
            const winnerSummaries = lwList.map(wt => {
                const memberNames = Array.isArray(wt.members) ? wt.members.map(m => escapeHtml(m.name)).join('、') : escapeHtml(wt.leaderName);
                const memExp = Math.max(1, Math.floor(Number(wt.perMemberExp || Math.floor(GIANT_KOI_BASE_EXP / Math.max(1, wt.members.length)))));
                return `<strong>${escapeHtml(wt.leaderName)} 隊</strong>（${wt.effectiveSize}/${wt.targetSize}人・機率 ${wt.winRatePct}%｜隊員：${memberNames}｜每人得 $${wt.perMemberPrize} ＆ +${memExp} EXP）`;
            }).join('；');
            latestWinnerBannerHtml = `
                <div class="p-3 rounded-2xl bg-gradient-to-r from-rose-50 via-amber-50 to-yellow-50 border-2 border-rose-300 space-y-1">
                    <div class="flex items-center justify-between gap-2">
                        <span class="text-xs font-black text-rose-800">🏆 最新一期開獎獲勝隊伍（${escapeHtml(lTitle)}）</span>
                        <span class="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-black">獎池 $${Number(latestSettled.prizePool || GIANT_KOI_BASE_PRIZE)}</span>
                    </div>
                    <div class="text-[11px] font-bold text-[#5a3e2b] leading-relaxed">${winnerSummaries}</div>
                </div>
            `;
        } else {
            latestWinnerBannerHtml = `
                <div class="p-3 rounded-2xl bg-slate-100 border-2 border-slate-300 space-y-0.5">
                    <div class="text-xs font-black text-slate-700">🌊 最新一期開獎結果（${escapeHtml(lTitle)}）：無人拉起（流局滾存 +$${GIANT_KOI_ROLLOVER_BONUS}）</div>
                    <div class="text-[11px] font-bold text-slate-600">本期共 ${Number(latestSettled.totalTeams || 0)} 隊挑戰失敗，獎金已累積至下一期獎池！</div>
                </div>
            `;
        }
    }

    const weekBtnsHtml = weeklyList.map(w => {
        const isSel = w.seasonId === sched.seasonId;
        const sDoc = seasonsMap[w.seasonId];
        const statusTag = (sDoc && sDoc.settled) || w.phase === 'settled' ? '已開獎' : '報名中';
        return `
            <button type="button" onclick="selectGiantKoiSeason('${w.seasonId}')"
                class="py-1.5 px-2 rounded-xl border-2 text-[11px] font-black transition ${isSel
                    ? 'bg-amber-500 text-white border-amber-700 shadow-xs'
                    : 'bg-white text-[#5a3e2b] border-[#d4b895] hover:bg-amber-50'}">
                <div>${w.monthDayStr}（${w.weekLabel}）</div>
                <div class="text-[10px] ${isSel ? 'text-amber-100' : 'text-slate-500'}">${statusTag}</div>
            </button>
        `;
    }).join('');

    const draftRatePct = Math.round((GIANT_KOI_PULL_ODDS_BY_SIZE[_giantKoiDraftTargetSize] || 0.08) * 100);
    const draftSharePrize = Math.floor(displayPrizePool / _giantKoiDraftTargetSize);
    const draftShareExp = Math.max(1, Math.floor(GIANT_KOI_BASE_EXP / _giantKoiDraftTargetSize));

    const sizeSelectorHtml = [1, 2, 3, 4, 5].map(sz => {
        const pct = Math.round((GIANT_KOI_PULL_ODDS_BY_SIZE[sz] || 0.08) * 100);
        const active = _giantKoiDraftTargetSize === sz;
        return `
            <button type="button" onclick="selectGiantKoiDraftSize(${sz})"
                class="py-2 px-1 rounded-xl border-2 text-center transition ${active
                    ? 'bg-gradient-to-b from-amber-400 to-amber-500 text-white border-amber-800 shadow-xs scale-[1.02]'
                    : 'bg-white text-[#5a3e2b] border-[#d4b895] hover:bg-amber-50'}">
                <div class="text-xs font-black">${sz} 人拉竿</div>
                <div class="text-[10px] font-bold ${active ? 'text-amber-50' : 'text-emerald-700'}">機率 ${pct}%</div>
            </button>
        `;
    }).join('');

    let actionAreaHtml = '';
    if (curSeasonDoc.settled || sched.phase === 'settled') {
        const winners = Array.isArray(curSeasonDoc.winningTeams) ? curSeasonDoc.winningTeams : [];
        const evalTeams = Array.isArray(curSeasonDoc.evaluatedTeams) ? curSeasonDoc.evaluatedTeams : [];
        actionAreaHtml = `
            <div class="p-3.5 rounded-2xl border-2 ${winners.length > 0 ? 'bg-amber-50 border-amber-400' : 'bg-slate-100 border-slate-300'} space-y-2">
                <div class="flex items-center justify-between">
                    <span class="text-xs font-black ${winners.length > 0 ? 'text-amber-900' : 'text-slate-700'}">
                        ${winners.length > 0 ? `🎉 本期共有 ${winners.length} 支隊伍成功拉起巨無霸！` : '🌊 本期巨無霸掙脫魚線（流局滾存！）'}
                    </span>
                    <span class="text-[11px] font-black text-slate-500">共 ${evalTeams.length} 隊參加</span>
                </div>
                ${winners.length > 0 ? winners.map(wt => `
                    <div class="p-2.5 rounded-xl bg-white border border-amber-300 text-xs space-y-0.5">
                        <div class="font-black text-amber-900">🏆 ${escapeHtml(wt.leaderName)} 隊（實到 ${wt.effectiveSize}/${wt.targetSize} 人・開獎機率 ${wt.winRatePct}%${wt.isIncomplete ? ' 含未滿員 -5%' : ''}）</div>
                        <div class="text-[11px] font-bold text-emerald-700">
                            隊員：${wt.members.map(m => escapeHtml(m.name)).join('、')}（每人分得 $${wt.perMemberPrize} ＆ +${Math.max(1, Math.floor(Number(wt.perMemberExp || Math.floor(GIANT_KOI_BASE_EXP / Math.max(1, wt.members.length)))))} EXP）
                        </div>
                    </div>
                `).join('') : `
                    <div class="text-[11px] font-bold text-slate-600 leading-relaxed">
                        本期所有隊伍（各自獨立判定機率）都差一點點沒拉起來！本期獎金已自動加碼 <strong>+$${GIANT_KOI_ROLLOVER_BONUS}</strong> 滾存至下一期月老魚池！
                    </div>
                `}
            </div>
        `;
    } else if (myTeam) {
        const myOdds = computeGiantKoiTeamOdds(myTeam.targetSize, myTeam.members.length);
        const estShare = Math.floor(displayPrizePool / myOdds.effectiveSize);
        const estShareExp = Math.max(1, Math.floor(GIANT_KOI_BASE_EXP / myOdds.effectiveSize));
        const isFull = !myOdds.isIncomplete;
        const oddsDetailText = myOdds.isIncomplete
            ? `<strong>${myOdds.finalPct}%</strong>（人數未滿 ${myTeam.targetSize} 人，依 ${myOdds.effectiveSize} 人檔位 ${myOdds.basePct}% 再扣 5% 懲罰）`
            : `<strong>${myOdds.finalPct}%</strong>（已滿員無扣減）`;
        actionAreaHtml = `
            <div class="p-3.5 rounded-2xl bg-emerald-50 border-2 border-emerald-400 space-y-2.5">
                <div class="flex items-center justify-between gap-2">
                    <span class="text-xs font-black text-emerald-900">
                        ✅ 你已加入「${escapeHtml(myTeam.leaderName)}」的 ${myTeam.targetSize} 人拉竿隊伍
                    </span>
                    <span class="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[11px] font-black">
                        ${isFull ? '已滿員' : `招募中 ${myOdds.effectiveSize}/${myTeam.targetSize} 人`}
                    </span>
                </div>
                <div class="text-[11px] font-bold text-emerald-800 leading-relaxed">
                    目前成員：${myTeam.members.map(m => escapeHtml(m.name)).join('、')}<br>
                    目前開獎機率：${oddsDetailText}<br>
                    若成功拉起，目前<span class="text-rose-600 font-black">每人預計分得：$${estShare} 元 ＆ +${estShareExp} EXP！</span>
                </div>
                ${sched.phase === 'open' ? `
                    <button type="button" onclick="leaveOrDisbandGiantKoiTeam('${myTeam.teamId}')"
                        class="w-full py-2 px-3 rounded-xl bg-white hover:bg-rose-50 border border-rose-300 text-[11px] font-black text-rose-700 transition">
                        ↩️ 退出隊伍（不退還 $${GIANT_KOI_TICKET_FEE} 門票・21:55 前可退隊）
                    </button>
                ` : `
                    <div class="text-[11px] font-black text-amber-800 text-center">🔒 已過 21:55 鎖定名單，靜待 22:00 準時開獎！</div>
                `}
            </div>
        `;
    } else if (sched.phase === 'closed_waiting') {
        actionAreaHtml = `
            <div class="p-3.5 rounded-2xl bg-amber-50 border-2 border-amber-300 text-center text-xs font-black text-amber-900">
                ⏳ 本期已於 21:55 截止報名，將於 22:00 準時開獎結算！
            </div>
        `;
    } else {
        actionAreaHtml = `
            <div class="p-3.5 rounded-2xl bg-[#fffdf8] border-2 border-[#d4b895] space-y-2.5">
                <div class="flex items-center justify-between">
                    <span class="text-xs font-black text-[#5a3e2b]">🎣 發起拉竿隊伍（選擇幾人合力拉竿）</span>
                    <span class="text-[11px] font-black text-rose-700">門票 $${GIANT_KOI_TICKET_FEE} / 人</span>
                </div>
                <div class="grid grid-cols-5 gap-1.5">
                    ${sizeSelectorHtml}
                </div>
                <div class="p-2.5 rounded-xl bg-amber-50/90 border border-amber-300 text-[11px] font-bold text-amber-950 leading-relaxed">
                    ・選擇 <strong>${_giantKoiDraftTargetSize} 人拉竿</strong>：每人支付 <strong>$${GIANT_KOI_TICKET_FEE}</strong>，滿員時拉起機率 <strong>${draftRatePct}%</strong>，成功拉起<span class="text-rose-600 font-black">每人預計分得 $${draftSharePrize} 元 ＆ +${draftShareExp} EXP！</span><br>
                    ・⚠️ 若開獎時隊伍<strong>未湊滿 ${_giantKoiDraftTargetSize} 人</strong>，將降為「實際人數檔位機率 <strong>再減 5%</strong>」（例如 5 人隊僅 3 人報名 → 24% - 5% = 19%）。
                </div>
                <button type="button" onclick="createGiantKoiTeam()"
                    class="w-full py-2.5 px-4 rounded-2xl bg-gradient-to-b from-[#fbbf24] to-[#d97706] hover:opacity-95 border-3 border-[#78350f] text-sm font-black text-white shadow-[0_3px_0_#78350f] transition active:translate-y-0.5">
                    🐋 付 $${GIANT_KOI_TICKET_FEE} 發起「${_giantKoiDraftTargetSize} 人拉竿」隊伍
                </button>
            </div>
        `;
    }

    const teamsBoardHtml = teamsList.length === 0
        ? `<div class="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-center text-xs font-bold text-slate-500">目前尚無隊伍報名，快來搶頭香發起第一支拉竿隊伍吧！</div>`
        : teamsList.map((t, idx) => {
            const tOdds = computeGiantKoiTeamOdds(t.targetSize, t.members.length);
            const isFull = !tOdds.isIncomplete;
            const targetPct = Math.round((GIANT_KOI_PULL_ODDS_BY_SIZE[t.targetSize] || 0.08) * 100);
            const canJoin = Boolean(!curSeasonDoc.settled && sched.phase === 'open' && !myTeam && !isFull);
            const oddsBadge = isFull
                ? `開獎機率 ${tOdds.finalPct}%`
                : `目前機率 ${tOdds.finalPct}%（${tOdds.basePct}%-5%｜滿員 ${targetPct}%）`;
            return `
                <div class="p-3 rounded-2xl bg-gradient-to-r from-amber-50/80 to-orange-50/60 border-2 ${isFull ? 'border-emerald-300' : 'border-amber-300'} flex items-center justify-between gap-2.5">
                    <div class="min-w-0 space-y-1">
                        <div class="flex items-center gap-1.5 flex-wrap">
                            <span class="px-1.5 py-0.5 rounded-md bg-amber-800 text-white text-[10px] font-black">#${idx + 1}</span>
                            <span class="text-xs font-black text-[#5a3e2b] truncate">${escapeHtml(t.leaderName)} 的 ${t.targetSize} 人隊</span>
                            <span class="px-2 py-0.5 rounded-full text-[10px] font-black ${isFull ? 'bg-emerald-100 text-emerald-800 border border-emerald-300' : 'bg-rose-100 text-rose-800 border border-rose-300'}">
                                ${isFull ? `已滿員 (${tOdds.effectiveSize}/${t.targetSize})` : `缺 ${t.targetSize - tOdds.effectiveSize} 人 (${tOdds.effectiveSize}/${t.targetSize})`}
                            </span>
                        </div>
                        <div class="text-[11px] font-bold text-slate-600 leading-snug">
                            隊員：${t.members.map(m => escapeHtml(m.name)).join('、')}<br>
                            機率：${oddsBadge}
                        </div>
                    </div>
                    ${canJoin ? `
                        <button type="button" onclick="joinGiantKoiTeam('${t.teamId}')"
                            class="px-3 py-2 rounded-xl bg-gradient-to-b from-[#34d399] to-[#059669] hover:opacity-95 border-2 border-[#064e3b] text-xs font-black text-white shadow-xs shrink-0 transition active:scale-95">
                            🤝 付 $100 加入
                        </button>
                    ` : ''}
                </div>
            `;
        }).join('');

    return `
        ${topTabsHtml}
        ${latestWinnerBannerHtml}
        <div class="p-3.5 rounded-2xl bg-gradient-to-r from-amber-100 via-yellow-50 to-orange-100 border-2 border-amber-400 space-y-2">
            <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-2">
                    <span class="text-2xl">🐋</span>
                    <div>
                        <div class="font-jp-serif text-sm font-black text-amber-950">月老魚池・巨無霸錦鯉</div>
                        <div class="text-[11px] font-bold text-amber-800">每週三、五、日 22:00 準時開獎結算（21:55 截止）</div>
                    </div>
                </div>
                ${(() => {
                    const cdSec = getPondManualRefreshRemainSec('giant');
                    return `<button type="button" onclick="manualRefreshGiantKoiPond()" ${cdSec > 0 ? 'disabled' : ''}
                        class="px-2.5 py-1 rounded-xl border text-[11px] font-black shrink-0 transition ${cdSec > 0
                            ? 'bg-slate-100 border-slate-300 text-slate-400 cursor-not-allowed tabular-nums'
                            : 'bg-white/90 hover:bg-white border-amber-400 text-amber-900 active:scale-95'}">
                        ${cdSec > 0 ? `⏳ 冷卻 (${cdSec}s)` : '↻ 刷新'}
                    </button>`;
                })()}
            </div>
            <div class="flex items-center justify-between px-3 py-2 rounded-xl bg-white/85 border border-amber-300">
                <span class="text-xs font-black text-[#5a3e2b]">💰 本期巨無霸總獎池</span>
                <span class="text-sm sm:text-base font-black text-rose-700 tabular-nums">
                    $${displayPrizePool} ＆ ${GIANT_KOI_BASE_EXP} EXP ${isRolloverBoosted ? '<span class="text-[10px] px-1.5 py-0.5 rounded-full bg-rose-100 border border-rose-300 text-rose-700">🔥 流局滾存加碼</span>' : ''}
                </span>
            </div>
            <div class="grid grid-cols-3 gap-1.5">
                ${weekBtnsHtml}
            </div>
        </div>

        ${_giantKoiCache.isLoading ? `<div class="p-4 text-center text-xs font-bold text-amber-900">⏳ 正在同步月老魚池最新拉竿隊伍...</div>` : actionAreaHtml}

        <div class="space-y-1.5">
            <div class="flex items-center justify-between">
                <span class="text-xs font-black text-[#5a3e2b]">🚣 本期已報名拉竿隊伍（共 ${teamsList.length} 隊）</span>
                <span class="text-[10px] font-bold text-slate-500">每隊獨立判定機率・無人拉起則獎金滾存</span>
            </div>
            <div class="space-y-2 max-h-56 overflow-y-auto pr-0.5">
                ${teamsBoardHtml}
            </div>
        </div>
        ${isPondLocalTestEnv() ? `
            <div class="p-3 rounded-2xl bg-amber-50 border-2 border-dashed border-amber-400 space-y-2">
                <div class="text-[11px] font-black text-amber-900">🧪 地端專用：月老巨無霸錦鯉模擬工具（僅本機顯示）</div>
                <div class="grid grid-cols-2 gap-1.5">
                    <button type="button" onclick="debugGiantKoiAddBotMember()"
                        class="py-2 px-2.5 rounded-xl bg-amber-400 hover:bg-amber-500 border border-amber-700 text-[11px] font-black text-amber-950">
                        ➕ 幫我加 1 名隊友（測人數/機率變化）
                    </button>
                    <button type="button" onclick="debugGiantKoiAddSampleTeams()"
                        class="py-2 px-2.5 rounded-xl bg-sky-100 hover:bg-sky-200 border border-sky-400 text-[11px] font-black text-sky-900">
                        👥 新增 5 支示範隊伍（滿員/未滿員）
                    </button>
                    <button type="button" onclick="debugGiantKoiSimulateSettle('force_my_win')"
                        class="py-2 px-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 border border-emerald-800 text-[11px] font-black text-white">
                        🏆 模擬 22:00 開獎（我方隊伍拉起）
                    </button>
                    <button type="button" onclick="debugGiantKoiSimulateSettle('force_rollover')"
                        class="py-2 px-2.5 rounded-xl bg-rose-100 hover:bg-rose-200 border border-rose-400 text-[11px] font-black text-rose-900">
                        🌊 模擬 22:00 開獎（全滅流局 +$500）
                    </button>
                    <button type="button" onclick="debugGiantKoiSimulateSettle('random')"
                        class="py-2 px-2.5 rounded-xl bg-white hover:bg-amber-100 border border-amber-400 text-[11px] font-black text-amber-900">
                        🎲 模擬 22:00 開獎（依各隊真實機率隨機）
                    </button>
                    <button type="button" onclick="debugGiantKoiResetSeason()"
                        class="py-2 px-2.5 rounded-xl bg-slate-200 hover:bg-slate-300 border border-slate-400 text-[11px] font-black text-slate-800">
                        🔄 重置本場測試資料
                    </button>
                </div>
            </div>
        ` : ''}
    `;
}


window.selectGiantKoiSeason = selectGiantKoiSeason;
window.selectGiantKoiDraftSize = selectGiantKoiDraftSize;
window.refreshGiantKoiPondState = refreshGiantKoiPondState;
window.createGiantKoiTeam = createGiantKoiTeam;
window.joinGiantKoiTeam = joinGiantKoiTeam;
window.leaveOrDisbandGiantKoiTeam = leaveOrDisbandGiantKoiTeam;


// ==================== 🧪 地端專用：月老巨無霸錦鯉測試工具（僅本機測試環境顯示） ====================
async function debugGiantKoiAddBotMember() {
    if (!isPondLocalTestEnv()) return;
    const nowMs = Date.now();
    const sched = getCurrentGiantKoiSchedule(nowMs);
    const myPid = String(farmState.playerId || '').trim();
    const myName = String(farmState.nickname || `玩家_${myPid}`);
    if (!myPid) return;

    const remoteSeason = (typeof fbGet === 'function')
        ? await fbGet(`${GIANT_KOI_GLOBAL_NODE}/seasons/${sched.seasonId}`).catch(() => null)
        : null;
    const seasonDoc = (remoteSeason && typeof remoteSeason === 'object')
        ? remoteSeason
        : {
            seasonId: sched.seasonId,
            title: sched.title,
            prizePool: (_giantKoiCache.data && _giantKoiCache.data.currentRolloverPool) || GIANT_KOI_BASE_PRIZE,
            settled: false,
            teams: {}
        };

    if (seasonDoc.settled) {
        showFarmToast('⚠️ 本期已開獎', '請先點「🔄 重置本場測試資料」或切換到尚未開獎的場次再加入測試隊員喔！');
        return;
    }

    const teamsList = getNormalizedGiantKoiTeams(seasonDoc);
    let myTeam = findPlayerGiantKoiTeam(teamsList, myPid);
    const botNames = ['小葵', '阿甘', '海藻', '烏醋', '橘子貓', '閃電兔', '祈願守衛', '桃花園丁'];

    if (!myTeam) {
        const targetSize = Math.max(2, Math.min(5, Math.floor(Number(_giantKoiDraftTargetSize) || 5)));
        const teamId = `T_${myPid}_${nowMs}`;
        const botName = botNames[Math.floor(Math.random() * botNames.length)];
        const members = [
            { pid: myPid, name: myName, joinedAt: nowMs },
            { pid: `BOT_${nowMs}_1`, name: `測試隊友・${botName}`, joinedAt: nowMs + 1 }
        ];
        await fbPut(`${GIANT_KOI_GLOBAL_NODE}/seasons/${sched.seasonId}/prizePool`, seasonDoc.prizePool || GIANT_KOI_BASE_PRIZE).catch(() => {});
        await fbPut(`${GIANT_KOI_GLOBAL_NODE}/seasons/${sched.seasonId}/title`, sched.title).catch(() => {});
        await fbPut(`${GIANT_KOI_GLOBAL_NODE}/seasons/${sched.seasonId}/teams/${teamId}`, {
            teamId,
            leaderId: myPid,
            leaderName: myName,
            targetSize,
            createdAt: nowMs,
            members
        });
        await refreshGiantKoiPondState(true);
        const odds = computeGiantKoiTeamOdds(targetSize, members.length);
        showFarmToast(
            '🧪 已建立測試隊伍並加入 1 名隊友',
            `目前 ${members.length}/${targetSize} 人，開獎機率為 ${odds.finalPct}%${odds.isIncomplete ? `（${odds.basePct}% - 5% 未滿員扣減）` : '（已滿員無扣減）'}！`
        );
        return;
    }

    if (myTeam.members.length >= myTeam.targetSize) {
        showFarmToast('✅ 你的隊伍已滿員', `目前已達 ${myTeam.targetSize}/${myTeam.targetSize} 人，開獎機率已達滿編 ${computeGiantKoiTeamOdds(myTeam.targetSize, myTeam.members.length).finalPct}%！`);
        return;
    }

    const nextIdx = myTeam.members.length + 1;
    const botName = botNames[(nextIdx + Math.floor(Math.random() * 4)) % botNames.length];
    const nextMembers = [
        ...myTeam.members,
        { pid: `BOT_${nowMs}_${nextIdx}`, name: `測試隊友・${botName}`, joinedAt: nowMs }
    ];
    await fbPut(`${GIANT_KOI_GLOBAL_NODE}/seasons/${sched.seasonId}/teams/${myTeam.teamId}/members`, nextMembers);
    await refreshGiantKoiPondState(true);
    const odds = computeGiantKoiTeamOdds(myTeam.targetSize, nextMembers.length);
    showFarmToast(
        `🧪 已加入第 ${nextMembers.length} 位隊友！`,
        `目前隊伍 ${nextMembers.length}/${myTeam.targetSize} 人，開獎機率更新為 ${odds.finalPct}%${odds.isIncomplete ? `（${odds.basePct}% - 5% 未滿員扣減）` : '（🎉 已滿員無扣減！）'}！`
    );
}

async function debugGiantKoiAddSampleTeams() {
    if (!isPondLocalTestEnv()) return;
    const nowMs = Date.now();
    const sched = getCurrentGiantKoiSchedule(nowMs);
    const remoteSeason = (typeof fbGet === 'function')
        ? await fbGet(`${GIANT_KOI_GLOBAL_NODE}/seasons/${sched.seasonId}`).catch(() => null)
        : null;
    if (remoteSeason && remoteSeason.settled) {
        showFarmToast('⚠️ 本期已開獎', '請先點「🔄 重置本場測試資料」再新增示範隊伍喔！');
        return;
    }

    const presets = [
        { leader: '月老書童', target: 5, count: 5, names: ['月老書童', '小花喵', '雪球兔', '黑糖柴', '竹林隱士'] },
        { leader: '櫻花掌櫃', target: 5, count: 3, names: ['櫻花掌櫃', '星夜占卜師', '晴空牧場主'] },
        { leader: '紅線匠人', target: 4, count: 4, names: ['紅線匠人', '桃花園丁', '祈願守衛', '茶屋娘'] },
        { leader: '海藻釣客', target: 2, count: 1, names: ['海藻釣客'] },
        { leader: '孤狼釣神', target: 1, count: 1, names: ['孤狼釣神'] }
    ];

    if (!remoteSeason || !remoteSeason.prizePool) {
        await fbPut(`${GIANT_KOI_GLOBAL_NODE}/seasons/${sched.seasonId}/prizePool`, (_giantKoiCache.data && _giantKoiCache.data.currentRolloverPool) || GIANT_KOI_BASE_PRIZE).catch(() => {});
        await fbPut(`${GIANT_KOI_GLOBAL_NODE}/seasons/${sched.seasonId}/title`, sched.title).catch(() => {});
    }

    for (let i = 0; i < presets.length; i++) {
        const p = presets[i];
        const tid = `T_BOT_${nowMs}_${i}`;
        const members = p.names.map((nm, mIdx) => ({
            pid: `NPC_KOI_${i}_${mIdx}`,
            name: nm,
            joinedAt: nowMs + i * 10 + mIdx
        }));
        await fbPut(`${GIANT_KOI_GLOBAL_NODE}/seasons/${sched.seasonId}/teams/${tid}`, {
            teamId: tid,
            leaderId: members[0].pid,
            leaderName: p.leader,
            targetSize: p.target,
            createdAt: nowMs + i * 10,
            members
        });
    }

    await refreshGiantKoiPondState(true);
    showFarmToast('🧪 已新增 5 支示範隊伍', '包含滿員 5 人隊（40%）、未滿員 5 人隊實到 3 人（19%）、4 人滿員隊（32%）等，可直接測試開獎或加入！');
}

async function debugGiantKoiSimulateSettle(mode = 'random') {
    if (!isPondLocalTestEnv()) return;
    const nowMs = Date.now();
    const sched = getCurrentGiantKoiSchedule(nowMs);
    const remoteSeason = (typeof fbGet === 'function')
        ? await fbGet(`${GIANT_KOI_GLOBAL_NODE}/seasons/${sched.seasonId}`).catch(() => null)
        : null;
    const seasonDoc = (remoteSeason && typeof remoteSeason === 'object')
        ? { ...remoteSeason, settled: false, claimedBy: {} }
        : {
            seasonId: sched.seasonId,
            title: sched.title,
            prizePool: (_giantKoiCache.data && _giantKoiCache.data.currentRolloverPool) || GIANT_KOI_BASE_PRIZE,
            settled: false,
            teams: {}
        };

    const teams = getNormalizedGiantKoiTeams(seasonDoc);
    if (teams.length === 0) {
        showFarmToast('⚠️ 尚無隊伍報名', '請先自己報名隊伍或點「新增 5 支示範隊伍」再模擬 22:00 開獎喔！');
        return;
    }

    const poolPrize = Math.max(GIANT_KOI_BASE_PRIZE, Math.floor(Number(seasonDoc.prizePool || (_giantKoiCache.data && _giantKoiCache.data.currentRolloverPool) || GIANT_KOI_BASE_PRIZE)));
    const myPid = String(farmState.playerId || '').trim();
    const rng = createGiantKoiRng(`DEBUG_KOI_${sched.seasonId}_${nowMs}`);

    const winningTeams = [];
    const evaluatedTeams = teams.map(t => {
        const oddsInfo = computeGiantKoiTeamOdds(t.targetSize, t.members.length);
        const hasMe = myPid && t.members.some(m => m.pid === myPid);
        let isWinner = false;
        if (mode === 'force_my_win') {
            isWinner = Boolean(hasMe);
        } else if (mode === 'force_rollover') {
            isWinner = false;
        } else {
            isWinner = rng() < oddsInfo.finalRate;
        }
        const info = {
            teamId: t.teamId,
            leaderId: t.leaderId,
            leaderName: t.leaderName,
            targetSize: oddsInfo.targetSize,
            effectiveSize: oddsInfo.effectiveSize,
            isIncomplete: oddsInfo.isIncomplete,
            basePct: oddsInfo.basePct,
            penaltyPct: oddsInfo.penaltyPct,
            winRatePct: oddsInfo.finalPct,
            members: t.members,
            isWinner,
            teamPrize: 0,
            perMemberPrize: 0,
            teamExp: 0,
            perMemberExp: 0
        };
        if (isWinner) winningTeams.push(info);
        return info;
    });

    if (winningTeams.length > 0) {
        const perTeamPrize = Math.floor(poolPrize / winningTeams.length);
        const perTeamExp = Math.floor(GIANT_KOI_BASE_EXP / winningTeams.length);
        winningTeams.forEach(wt => {
            wt.teamPrize = perTeamPrize;
            wt.perMemberPrize = Math.max(1, Math.floor(perTeamPrize / wt.members.length));
            wt.teamExp = perTeamExp;
            wt.perMemberExp = Math.max(1, Math.floor(perTeamExp / wt.members.length));
        });
    }

    const settledDoc = {
        ...seasonDoc,
        seasonId: sched.seasonId,
        title: sched.title,
        settled: true,
        settledAt: nowMs,
        prizePool: poolPrize,
        totalTeams: teams.length,
        totalParticipants: teams.reduce((acc, t) => acc + t.members.length, 0),
        isRollover: winningTeams.length === 0,
        winningTeams,
        evaluatedTeams,
        claimedBy: {}
    };

    await fbPut(`${GIANT_KOI_GLOBAL_NODE}/seasons/${sched.seasonId}`, settledDoc);
    await fbPut(`${GIANT_KOI_GLOBAL_NODE}/latestSettledSeasonId`, sched.seasonId);
    const nextPool = winningTeams.length === 0
        ? Math.min(GIANT_KOI_MAX_PRIZE_POOL, poolPrize + GIANT_KOI_ROLLOVER_BONUS)
        : GIANT_KOI_BASE_PRIZE;
    await fbPut(`${GIANT_KOI_GLOBAL_NODE}/currentRolloverPool`, nextPool);

    await distributeGiantKoiPrizesIfNeeded(settledDoc);
    await refreshGiantKoiPondState(true);
}

async function debugGiantKoiResetSeason() {
    if (!isPondLocalTestEnv()) return;
    const sched = getCurrentGiantKoiSchedule(Date.now());
    await fbPut(`${GIANT_KOI_GLOBAL_NODE}/seasons/${sched.seasonId}`, null).catch(() => {});
    await refreshGiantKoiPondState(true);
    showFarmToast('🔄 已重置本場測試資料', `${sched.title} 已恢復為尚未報名狀態，可重新測試不同人數與開獎結果！`);
}


window.debugGiantKoiAddBotMember = debugGiantKoiAddBotMember;
window.debugGiantKoiAddSampleTeams = debugGiantKoiAddSampleTeams;
window.debugGiantKoiSimulateSettle = debugGiantKoiSimulateSettle;
window.debugGiantKoiResetSeason = debugGiantKoiResetSeason;


// ==================== ⏱️ 魚池手動刷新按鈕 30 秒冷卻倒數（全部 ＆ 月老巨無霸共用） ====================
const POND_MANUAL_REFRESH_CD_MS = 30 * 1000;
let _pondAllRefreshCdUntil = 0;
let _giantKoiRefreshCdUntil = 0;
let _pondRefreshCdTimerId = null;

function getPondManualRefreshRemainSec(type) {
    const until = type === 'giant' ? _giantKoiRefreshCdUntil : _pondAllRefreshCdUntil;
    const diff = until - Date.now();
    return diff > 0 ? Math.ceil(diff / 1000) : 0;
}

function ensurePondManualRefreshCdTicker() {
    if (_pondRefreshCdTimerId !== null) return;
    _pondRefreshCdTimerId = setInterval(() => {
        const remAll = getPondManualRefreshRemainSec('all');
        const remGiant = getPondManualRefreshRemainSec('giant');
        if (remAll <= 0 && remGiant <= 0) {
            clearInterval(_pondRefreshCdTimerId);
            _pondRefreshCdTimerId = null;
        }
        const modalEl = document.getElementById('gardenFishingPondModal');
        if (modalEl && !modalEl.classList.contains('hidden')) {
            if (_pondModalActiveTab === 'all' || _pondModalActiveTab === 'giant') {
                renderGardenFishingPondModal();
            }
        }
    }, 1000);
}

async function manualRefreshPondDirectory() {
    const rem = getPondManualRefreshRemainSec('all');
    if (rem > 0) {
        showFarmToast('⏳ 刷新冷卻中', `請稍候 ${rem} 秒後再重新整理魚池清單喔！`);
        return;
    }
    _pondAllRefreshCdUntil = Date.now() + POND_MANUAL_REFRESH_CD_MS;
    ensurePondManualRefreshCdTicker();
    renderGardenFishingPondModal();
    await loadAllActivePondsDirectory(true, 1);
}

async function manualRefreshGiantKoiPond() {
    const rem = getPondManualRefreshRemainSec('giant');
    if (rem > 0) {
        showFarmToast('⏳ 刷新冷卻中', `請稍候 ${rem} 秒後再刷新月老巨無霸資料喔！`);
        return;
    }
    _giantKoiRefreshCdUntil = Date.now() + POND_MANUAL_REFRESH_CD_MS;
    ensurePondManualRefreshCdTicker();
    renderGardenFishingPondModal();
    await refreshGiantKoiPondState(true);
}


window.manualRefreshPondDirectory = manualRefreshPondDirectory;
window.manualRefreshGiantKoiPond = manualRefreshGiantKoiPond;
