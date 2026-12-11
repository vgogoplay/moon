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

const POND_LOCAL_BACKUP_PREFIX = 'yuelao_garden_pond_backup_v1_';
const POND_DIRECTORY_LOCAL_KEY = 'yuelao_farm_ponds_dir_v1';

const POND_DIRECTORY_PAGE_SIZE = 5;
let _pondModalActiveTab = 'current'; // 'current' | 'all'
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
            stockedAt: Math.max(0, Math.floor(Number(pondStateObj.stockedAt || nowTs))),
            updatedAt: nowTs
        };
        localMap[oid] = entry;
        writeLocalPondDirectoryMap(localMap);
        const idx = _pondDirectoryList.findIndex(x => x.ownerId === oid);
        if (idx !== -1) _pondDirectoryList[idx] = entry;
        else _pondDirectoryList.unshift(entry);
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

        // 僅單次讀取輕量索引 yuelao_farm_index 中的 activePond 摘要（1 次請求即可完成）
        const idxRaw = (typeof fbFetchWithAuthRaw === 'function' && !isFarmLocalSandboxMode())
            ? await fbFetchWithAuthRaw(FARM_INDEX_NODE, () => ({ method: 'GET', cache: 'no-store' })).catch(() => null)
            : (typeof fbGet === 'function' ? await fbGet(FARM_INDEX_NODE).catch(() => null) : null);

        if (idxRaw && typeof idxRaw === 'object') {
            const seenIndexIds = new Set();
            Object.keys(idxRaw).forEach(k => {
                const item = idxRaw[k];
                if (!item || typeof item !== 'object') return;
                const oid = String(item.id || k).trim();
                if (!oid || oid === '__GUEST_VIEWER__') return;
                seenIndexIds.add(oid);
                const ap = item.activePond;
                if (ap && typeof ap === 'object' && ap.hasFish && Number(ap.remainFish || 0) > 0 && Number(ap.fishPrize || 0) > 0) {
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
                if (!seenIndexIds.has(oid) && oid !== String(farmState.playerId || '').trim()) {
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
                    stockedAt: Number(item.stockedAt || 0),
                    updatedAt: Number(item.updatedAt || 0)
                };
            })
            .sort((a, b) => (b.fishPrize - a.fishPrize) || (b.stockedAt - a.stockedAt));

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
    _pondModalActiveTab = (tabName === 'all') ? 'all' : 'current';
    if (_pondModalActiveTab === 'all') {
        _pondDirectoryPage = 1;
        renderGardenFishingPondModal();
        loadAllActivePondsDirectory(false, 1);
    } else {
        renderGardenFishingPondModal();
    }
}

async function viewPondDetailFromDirectory(ownerId) {
    const targetId = String(ownerId || '').trim();
    if (!targetId) return;
    const myPid = String(farmState.playerId || '').trim();

    if (myPid && targetId === myPid) {
        farmState.viewingOwnerId = '';
        farmState.viewingIsFriend = true;
        farmState.viewingFarm = farmState.myFarm;
        _pondModalActiveTab = 'current';
        if (typeof renderAllFarmUI === 'function') renderAllFarmUI();
        renderGardenFishingPondModal();
        return;
    }

    const bodyEl = document.getElementById('gardenFishingPondModalBody');
    if (bodyEl) {
        bodyEl.innerHTML = `<div class="p-8 text-center text-xs font-bold text-sky-800">⏳ 正在前往查看魚池詳細資料...</div>`;
    }

    try {
        const dirItem = _pondDirectoryList.find(x => x.ownerId === targetId);
        const fallbackName = dirItem ? dirItem.ownerName : `玩家_${targetId}`;
        const rawTarget = (typeof fbGet === 'function') ? await fbGet(`${FARM_ROOT_NODE}/${targetId}`) : null;
        if (!rawTarget || typeof rawTarget !== 'object') {
            showFarmToast('⚠️ 無法讀取該魚池', '找不到該玩家的庭園資料，請稍後再試！');
            _pondModalActiveTab = 'all';
            renderGardenFishingPondModal();
            return;
        }
        const normDoc = (typeof normalizeFarmDoc === 'function')
            ? normalizeFarmDoc(rawTarget, targetId, fallbackName)
            : { ...rawTarget, ownerId: targetId, ownerName: rawTarget.ownerName || fallbackName };
        normDoc.ownerId = targetId;
        normDoc.ownerName = normDoc.ownerName || fallbackName;

        const isFriend = Boolean(
            Array.isArray(farmState.friends) && farmState.friends.some(f => String(f && f.id).trim() === targetId)
        );
        farmState.viewingOwnerId = targetId;
        farmState.viewingIsFriend = isFriend;
        farmState.viewingFarm = normDoc;
        _pondModalActiveTab = 'current';

        if (typeof renderAllFarmUI === 'function') renderAllFarmUI();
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
    _pondModalActiveTab = (defaultTab === 'all') ? 'all' : 'current';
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
    const hostId = String(explicitHostId || farmState.viewingOwnerId || '').trim();
    if (!hostId || hostId === String(farmState.playerId || '').trim()) {
        showFarmToast('🎣 這是你自己的魚池', '魚池是設計給來訪的朋友與街坊玩家投幣釣魚的喔！');
        return;
    }

    _isPondActionInFlight = true;
    try {
        const nowTs = Date.now();
        const isMockHost = hostId === '__LOCAL_TEST_POND_HOST__';
        const isCurrentlyViewingThisHost = String(farmState.viewingOwnerId || '').trim() === hostId;
        const latestHostRaw = isMockHost ? farmState.viewingFarm : await fbGet(`${FARM_ROOT_NODE}/${hostId}`);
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

    const isVisiting = Boolean(farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId);
    const targetFarm = isVisiting ? farmState.viewingFarm : farmState.myFarm;
    if (!targetFarm) return;

    const nowTs = Date.now();
    const pond = getNormalizedGardenPondState(targetFarm, nowTs);
    const myCoins = farmState.myFarm ? Math.floor(Number(farmState.myFarm.coins || 0)) : 0;
    const hostName = String(targetFarm.ownerName || '園主');
    const myPid = String(farmState.playerId || '').trim();

    const topTabsHtml = `
        <div class="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-sky-100/90 border-2 border-sky-300 mb-3">
            <button type="button" onclick="switchGardenFishingPondTab('current')"
                class="py-2 px-2.5 rounded-xl text-xs font-black transition ${_pondModalActiveTab === 'current'
                    ? 'bg-[#1e3a8a] text-white shadow-xs'
                    : 'bg-white/75 text-[#1e3a8a] hover:bg-white'}">
                當前
            </button>
            <button type="button" onclick="switchGardenFishingPondTab('all')"
                class="py-2 px-2.5 rounded-xl text-xs font-black transition ${_pondModalActiveTab === 'all'
                    ? 'bg-[#1e3a8a] text-white shadow-xs'
                    : 'bg-white/75 text-[#1e3a8a] hover:bg-white'}">
                全部
            </button>
        </div>
    `;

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
                    const isMine = myPid && item.ownerId === myPid;
                    return `
                        <div class="px-3.5 py-2.5 rounded-2xl bg-gradient-to-r from-sky-50 to-blue-50/70 border-2 border-sky-300 flex items-center justify-between gap-2.5">
                            <div class="min-w-0 flex items-center gap-2 flex-wrap">
                                <span class="px-1.5 py-0.5 rounded-lg bg-[#1e3a8a] text-white text-[11px] font-black tabular-nums shrink-0">#${rankNo}</span>
                                <span class="font-jp-serif text-sm font-black text-[#1e3a8a] truncate">${escapeHtml(item.ownerName)} 的魚池</span>
                                <span class="px-2 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-xs font-black text-amber-900 shrink-0">剩 ${item.remainFish} 條魚</span>
                                <span class="px-2 py-0.5 rounded-full bg-emerald-100 border border-emerald-300 text-xs font-black text-emerald-800 shrink-0">🎯 ${item.catchProbPct}%</span>
                                ${isMine ? '<span class="px-1.5 py-0.2 rounded-full bg-sky-100 border border-sky-300 text-[10px] font-black text-sky-900 shrink-0">自己</span>' : ''}
                            </div>
                            <button type="button" onclick="viewPondDetailFromDirectory('${escapeHtml(item.ownerId)}')"
                                class="px-3.5 py-2 rounded-xl bg-gradient-to-b from-[#ffe27a] to-[#f4c44e] hover:opacity-95 border-2 border-[#593a28] text-xs font-black text-[#4a3228] shadow-2xs shrink-0 active:scale-95">
                                前往查看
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
                    <button type="button" onclick="loadAllActivePondsDirectory(true, 1)"
                        class="px-2.5 py-1 rounded-xl bg-white hover:bg-sky-50 border border-sky-300 text-[11px] font-black text-[#1e3a8a]">
                        ↻ 重新整理
                    </button>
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
            bodyEl.innerHTML = `${topTabsHtml}
                <div class="p-4 rounded-2xl bg-gradient-to-b from-sky-50 to-blue-50 border-2 border-sky-300 text-center space-y-2.5">
                    <div class="flex justify-center">${getPondSvgIllustration(true, pond.remainFish, pond.remainStones)}</div>
                    <h4 class="font-jp-serif text-base font-black text-[#1e3a8a]">${escapeHtml(hostName)} 的錦鯉釣魚池</h4>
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
            bodyEl.innerHTML = `${topTabsHtml}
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
                <div class="flex items-center justify-between">
                    <span class="px-2.5 py-0.5 rounded-full bg-emerald-600 text-white text-[11px] font-black">🐟 營業開放訪客釣魚中</span>
                    <span class="text-xs font-black text-[#1e3a8a]">已吸引投竿：${pond.castCount} 次</span>
                </div>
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
            <!-- 4 項核心參數調整 -->
            <div class="p-3.5 rounded-2xl bg-[#fffdf8] border-2 border-[#d4b895] space-y-3">
                <div>
                    <div class="flex items-center justify-between text-xs font-black text-[#5a3e2b] mb-1">
                        <span>🐟 1. 設定魚的數量（最少 1 條、最多 10 條）</span>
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
                        <span>💰 2. 設定單條魚獎金（最高 $500）</span>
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
                        <span>🪨 3. 設定池內石頭數量</span>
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
                        <span>🎫 4. 設定訪客每次釣魚收費（依照設置變化）</span>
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
